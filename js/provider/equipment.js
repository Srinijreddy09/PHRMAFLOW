import { initProvider, toast } from "./provider-common.js";
import { getDatabase, saveDatabase } from "../shared/storage.js";
import { openOverlay, closeOverlay, bindOverlayClosers } from "../shared/modal.js";
import { saveEquipmentImage, getEquipmentImage, imageUrl } from "../shared/equipment-image-storage.js";
import { formatMoney, badge } from "../shared/app.js";
import { showCustomConfirm } from "../shared/dialogs.js";

const session = initProvider();
bindOverlayClosers();

const byId = id => document.getElementById(id);
const elements = {
  search: byId('search'), statusFilter: byId('statusFilter'), sort: byId('sort'), applyFilters: byId('applyFilters'), clearFilters: byId('clearFilters'),
  addEquipment: byId('addEquipment'), equipmentList: byId('equipmentList'), equipmentForm: byId('equipmentForm'),
  equipmentDrawerTitle: byId('equipmentDrawerTitle'), equipmentName: byId('equipmentName'), equipmentModel: byId('equipmentModel'),
  equipmentDescription: byId('equipmentDescription'), equipmentStatus: byId('equipmentStatus'), wizardSteps: byId('wizardSteps'), wizardPagination: byId('wizardPagination'), equipmentCount: byId('equipmentCount'),
  serviceRows: byId('serviceRows'), addService: byId('addService'), pricingRows: byId('pricingRows'),
  equipmentImage: byId('equipmentImage'), chooseImage: byId('chooseImage'), equipmentImagePreview: byId('equipmentImagePreview'),
  equipmentImagePlaceholder: byId('equipmentImagePlaceholder'), slotService: byId('slotService'), slotDate: byId('slotDate'),
  slotStart: byId('slotStart'), slotEnd: byId('slotEnd'), addSlot: byId('addSlot'), slotServiceFilter: byId('slotServiceFilter'),
  slotStatusFilter: byId('slotStatusFilter'), slotDateFilter: byId('slotDateFilter'), applySlotFilters: byId('applySlotFilters'), clearSlotFilters: byId('clearSlotFilters'),
  slotSummary: byId('slotSummary'), slotRows: byId('slotRows'), wizardMessage: byId('wizardMessage'),
  saveDraft: byId('saveDraft'), previousStep: byId('previousStep'), nextStep: byId('nextStep'), publish: byId('publish')
};

let currentStep = 1;
let editingId = null;
let selectedImage = null;
let previewObjectUrl = null;
let wizard = { services: [], slots: [] };
// Filters take effect only when Apply is clicked.
const appliedFilters = { search: '', status: 'ALL', sort: 'UPDATED' };
const appliedSlotFilters = { service: 'ALL', status: 'ALL', date: '' };

const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const todayLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
// Validation and error messages are shown as toast notifications (empty calls are ignored).
const showMessage = (message, type = 'warning') => { if (message) toast[type](message); };

async function renderList() {
  const db = getDatabase();
  const q = appliedFilters.search;
  let data = db.equipment.filter(e => e.labId === session.labId).filter(e => {
    const services = Array.isArray(e.services) ? e.services : [];
    const matchesQuery = !q || String(e.name || '').toLowerCase().includes(q) || services.some(s => String(s.name || '').toLowerCase().includes(q));
    const matchesStatus = appliedFilters.status === 'ALL' ||
      (appliedFilters.status === 'DRAFT' && e.draft) ||
      (appliedFilters.status === 'PUBLISHED' && !e.draft && e.status === 'ACTIVE') ||
      (appliedFilters.status === 'INACTIVE' && e.status === 'INACTIVE');
    return matchesQuery && matchesStatus;
  });
  data.sort(appliedFilters.sort === 'NAME' ? (a, b) => String(a.name).localeCompare(String(b.name)) : (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const totalEquipment = db.equipment.filter(e => e.labId === session.labId).length;
  elements.equipmentCount.textContent = totalEquipment ? `Showing ${data.length} of ${totalEquipment} equipment` : '';
  elements.equipmentList.replaceChildren();
  if (!data.length) {
    elements.equipmentList.innerHTML = totalEquipment
      ? '<div class="empty">No equipment matches the selected filters. Try a different search or status, or click <strong>Clear Filters</strong>.</div>'
      : '<div class="empty"><strong>No equipment added yet</strong><p>Click <strong>+ Add Equipment</strong> to set up your first instrument, its testing services, pricing and availability.</p></div>';
    return;
  }

  for (const e of data) {
    const image = await getEquipmentImage(e.id);
    const url = image ? imageUrl(image) : null;
    const services = Array.isArray(e.services) ? e.services : [];
    const currentDb = getDatabase();
    const activeServices = services.filter(service => service.status !== 'INACTIVE');
    const servicePreview = activeServices.length
      ? activeServices.slice(0, 1).map(service => `<li><span>${escapeHtml(service.name)}</span><strong>${Number(service.price) > 0 ? formatMoney(Number(service.price)) : 'Price not set'}</strong></li>`).join('')
      : '<li class="equipment-empty-service">No active services added</li>';
    const extraServices = Math.max(activeServices.length - 1, 0);
    const card = document.createElement('article');
    card.className = 'equipment-card';
    card.innerHTML = `
      <div class="equipment-visual">
        ${url ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(e.name)}">` : '<div class="equipment-image-empty"><span>＋</span><small>Image not added</small></div>'}
        <div class="equipment-status">${badge(e.draft ? 'DRAFT' : e.status === 'ACTIVE' ? 'PUBLISHED' : 'INACTIVE')}</div>
      </div>
      <div class="equipment-content">
        <div class="equipment-title">
          <h3>${escapeHtml(e.name)}</h3>
          <p class="equipment-model">${escapeHtml(e.model || 'Model not entered')}</p>
          <p class="equipment-description">${escapeHtml(e.description)}</p>
        </div>
        ${e.draft ? '<div class="equipment-draft-note">Draft setup is incomplete</div>' : ''}
        <div class="equipment-service-preview">
          <div class="equipment-section-label">Services & pricing</div>
          <ul>${servicePreview}</ul>
          ${extraServices ? `<div class="equipment-more-services">+${extraServices} more service${extraServices === 1 ? '' : 's'}</div>` : ''}
        </div>
        <div class="equipment-card-actions">
          <button class="btn equipment-manage-btn" type="button" data-edit="${escapeHtml(e.id)}">${e.draft ? 'Continue Setup' : 'Manage'}</button>
          <button class="btn equipment-status-btn ${e.status === 'ACTIVE' ? 'btn-danger' : ''}" type="button" data-toggle="${escapeHtml(e.id)}">${e.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>
        </div>
      </div>`;
    elements.equipmentList.append(card);
  }
  elements.equipmentList.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openWizard(b.dataset.edit)));
  elements.equipmentList.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => toggleEquipment(b.dataset.toggle)));
}

function serviceCard(service = {}, index = 0) {
  return `<article class="service-card" data-index="${index}"><div class="section-head"><h4>Service ${index + 1}</h4><button class="btn btn-small btn-danger remove-service" type="button">Remove</button></div><div class="form-grid"><div class="form-group"><label class="required">Service Name</label><input class="form-control" data-field="name" maxlength="120" placeholder="Example: Assay by HPLC" value="${escapeHtml(service.name)}"><p class="help">The test requesters will book.</p></div><div class="form-group"><label class="required">Accepted Sample Type</label><input class="form-control" data-field="sampleType" maxlength="120" placeholder="Example: Tablet, powder, liquid" value="${escapeHtml(service.sampleType)}"><p class="help">The kind of sample you can test.</p></div><div class="form-group"><label class="required">Minimum Quantity</label><input class="form-control" data-field="minimum" type="number" min="0.01" step="0.01" value="${escapeHtml(service.minimum)}"><p class="help">The smallest sample amount you accept.</p></div><div class="form-group"><label class="required">Quantity Unit</label><input class="form-control" data-field="unit" maxlength="30" placeholder="Example: mg, ml, g" value="${escapeHtml(service.unit)}"><p class="help">Unit for the minimum quantity.</p></div><div class="form-group"><label class="required">Testing Duration</label><input class="form-control" data-field="duration" maxlength="80" placeholder="Example: 2 working days" value="${escapeHtml(service.duration)}"></div><div class="form-group"><label class="required">Service Status</label><select class="form-control" data-field="status"><option value="ACTIVE" ${service.status !== 'INACTIVE' ? 'selected' : ''}>Active</option><option value="INACTIVE" ${service.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option></select><p class="help">Inactive services are hidden from requesters.</p></div><div class="form-group full"><label class="required">Service Description</label><textarea class="form-control" data-field="description" maxlength="1000" placeholder="Explain what this test measures and what requesters will receive">${escapeHtml(service.description)}</textarea></div></div></article>`;
}

function collectServices() {
  elements.serviceRows.querySelectorAll('.service-card').forEach((row, index) => {
    wizard.services[index] = wizard.services[index] || {};
    row.querySelectorAll('[data-field]').forEach(field => { wizard.services[index][field.dataset.field] = field.dataset.field === 'minimum' ? Number(field.value) : field.value.trim(); });
  });
}

async function openWizard(id = null) {
  editingId = id; selectedImage = null; showMessage('');
  if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
  const db = getDatabase();
  const equipment = db.equipment.find(x => x.id === id);
  elements.equipmentDrawerTitle.textContent = equipment ? 'Manage Equipment & Services' : 'Add Equipment';
  elements.equipmentName.value = equipment?.name || ''; elements.equipmentModel.value = equipment?.model || '';
  elements.equipmentDescription.value = equipment?.description || ''; elements.equipmentStatus.value = equipment?.status || 'ACTIVE';
  wizard.services = (equipment?.services?.length ? equipment.services : [{ status: 'ACTIVE' }]).map(x => ({ ...x }));
  wizard.slots = db.slots.filter(slot => slot.equipmentId === id).map(slot => ({ ...slot, serviceIndex: (equipment?.services || []).findIndex(s => s.id === slot.serviceId), tempId: slot.id }));
  const img = equipment ? await getEquipmentImage(equipment.id) : null; const url = img ? imageUrl(img) : null;
  elements.equipmentImagePreview.classList.toggle('hidden', !url); elements.equipmentImagePlaceholder.classList.toggle('hidden', Boolean(url));
  if (url) elements.equipmentImagePreview.src = url; else elements.equipmentImagePreview.removeAttribute('src');
  elements.equipmentImage.value = ''; currentStep = equipment?.draft ? Math.min(Math.max(equipment.draftStep || 1, 1), 4) : 1;
  renderWizard(); openOverlay('equipmentOverlay');
}

function renderWizard() {
  [...elements.equipmentForm.querySelectorAll('[data-step]')].forEach(section => section.classList.toggle('hidden', Number(section.dataset.step) !== currentStep));
  const stepLabels = ['Equipment', 'Services', 'Pricing', 'Availability'];
  const stepTitles = ['Equipment Details', 'Testing Services', 'Price per Service', 'Service Availability'];
  elements.wizardSteps.innerHTML = `<div class="wizard-progress-top"><div><span class="wizard-progress-count">Step ${currentStep} of 4</span><strong class="wizard-progress-title">${stepTitles[currentStep - 1]}</strong></div><span class="wizard-progress-next">${currentStep < 4 ? `Next: ${stepLabels[currentStep]}` : 'Final step: review and publish'}</span></div><div class="wizard-progress-bar" role="progressbar" aria-label="Setup progress" aria-valuemin="1" aria-valuemax="4" aria-valuenow="${currentStep}"><span style="width:${currentStep * 25}%"></span></div>`;
  elements.wizardPagination.innerHTML = stepLabels.map((label, index) => {
    const step = index + 1;
    const stateClass = step === currentStep ? 'active' : step < currentStep ? 'completed' : '';
    return `<button class="wizard-page ${stateClass}" type="button" data-go-step="${step}" title="${label}" aria-label="Step ${step} of 4: ${label}" ${step === currentStep ? 'aria-current="step"' : ''}>${step}</button>`;
  }).join('');
  if (currentStep === 2) {
    elements.serviceRows.innerHTML = wizard.services.map(serviceCard).join('');
    elements.serviceRows.querySelectorAll('.remove-service').forEach((button, index) => button.addEventListener('click', () => { if (wizard.services.length === 1) { showMessage('At least one service is required.'); return; } wizard.services.splice(index, 1); renderWizard(); }));
  }
  if (currentStep === 3) {
    elements.pricingRows.innerHTML = wizard.services.map((s, index) => `<article class="pricing-card"><div class="form-grid"><div class="form-group"><label>Service</label><input class="form-control read-only" value="${escapeHtml(s.name)}" readonly></div><div class="form-group"><label class="required">Price in INR</label><input class="form-control service-price" data-index="${index}" type="number" min="0.01" step="0.01" value="${Number(s.price) > 0 ? escapeHtml(s.price) : ''}"><p class="help">Required for every active service.</p></div></div></article>`).join('');
    elements.pricingRows.querySelectorAll('.service-price').forEach(i => i.addEventListener('input', () => { wizard.services[Number(i.dataset.index)].price = Number(i.value); }));
  }
  if (currentStep === 4) renderSlots();
  elements.previousStep.disabled = currentStep === 1; elements.nextStep.classList.toggle('hidden', currentStep === 4); elements.publish.classList.toggle('hidden', currentStep !== 4);
}

function renderSlots() {
  const serviceOptions = wizard.services.map((s, i) => `<option value="${i}">${escapeHtml(s.name || `Service ${i + 1}`)}</option>`).join('');
  const previousService = elements.slotService.value; const previousFilter = appliedSlotFilters.service || 'ALL';
  elements.slotService.innerHTML = serviceOptions; elements.slotServiceFilter.innerHTML = '<option value="ALL">All Services</option>' + serviceOptions;
  if ([...elements.slotService.options].some(o => o.value === previousService)) elements.slotService.value = previousService;
  if ([...elements.slotServiceFilter.options].some(o => o.value === previousFilter)) elements.slotServiceFilter.value = previousFilter; else { elements.slotServiceFilter.value = 'ALL'; appliedSlotFilters.service = 'ALL'; }
  const sf = appliedSlotFilters.service, st = appliedSlotFilters.status, dt = appliedSlotFilters.date;
  const shown = wizard.slots.filter(s => (sf === 'ALL' || String(s.serviceIndex) === sf) && (st === 'ALL' || s.status === st) && (!dt || s.date === dt)).sort((a,b) => `${a.date}T${a.start}`.localeCompare(`${b.date}T${b.start}`));
  elements.slotSummary.innerHTML = ['AVAILABLE','HELD','BOOKED','BLOCKED'].map(status => `<div class="slot-summary-card"><strong>${wizard.slots.filter(s => s.status === status).length}</strong><span>${status}</span></div>`).join('');
  elements.slotRows.innerHTML = shown.length ? shown.map(s => `<tr><td><strong>${escapeHtml(s.date)}</strong><br><small>${escapeHtml(s.start)}–${escapeHtml(s.end)}</small></td><td>${escapeHtml(wizard.services[s.serviceIndex]?.name || '-')}</td><td>${badge(s.status)}</td><td>${escapeHtml(s.bookingId || 'Not assigned')}</td><td>${['AVAILABLE','BLOCKED'].includes(s.status) ? `<button class="btn btn-small" type="button" data-status="${escapeHtml(s.tempId)}">${s.status === 'AVAILABLE' ? 'Block' : 'Reopen'}</button> <button class="btn btn-small btn-danger" type="button" data-remove="${escapeHtml(s.tempId)}">Remove</button>` : s.status === 'HELD' ? '<a class="btn btn-small" href="booking-requests.html">Review Request</a>' : '<a class="btn btn-small" href="testing-management.html">View Booking</a>'}</td></tr>`).join('') : '<tr><td colspan="5"><div class="empty">No slots match the selected filters.</div></td></tr>';
  elements.slotRows.querySelectorAll('[data-status]').forEach(b => b.addEventListener('click', () => { const slot = wizard.slots.find(x => x.tempId === b.dataset.status); if (slot && ['AVAILABLE','BLOCKED'].includes(slot.status)) { slot.status = slot.status === 'AVAILABLE' ? 'BLOCKED' : 'AVAILABLE'; renderSlots(); } }));
  elements.slotRows.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', async () => { const slot = wizard.slots.find(x => x.tempId === b.dataset.remove); if (!slot || !['AVAILABLE','BLOCKED'].includes(slot.status)) return; const confirmed = await showCustomConfirm({ title: 'Remove Slot?', message: 'Remove this available slot?', confirmText: 'Remove Slot', cancelText: 'Keep Slot', danger: true }); if (!confirmed) return; wizard.slots = wizard.slots.filter(x => x.tempId !== b.dataset.remove); renderSlots(); toast.info('Slot removed. Save or publish to keep your changes.'); }));
}

function validStep() {
  showMessage('');
  if (currentStep === 1 && (!elements.equipmentName.value.trim() || elements.equipmentDescription.value.trim().length < 10)) { showMessage('Equipment name and a description of at least 10 characters are required.'); return false; }
  if (currentStep === 2) {
    collectServices();
    if (wizard.services.some(s => !s.name || !s.description || !s.sampleType || !(Number(s.minimum) > 0) || !s.unit || !s.duration)) { showMessage('Complete all required fields for every service.'); return false; }
    const names = wizard.services.map(s => s.name.trim().toLowerCase()); if (new Set(names).size !== names.length) { showMessage('Duplicate service names are not allowed.'); return false; }
  }
  if (currentStep === 3 && wizard.services.some(s => s.status === 'ACTIVE' && !(Number(s.price) > 0))) { showMessage('Enter a positive price for every active service.'); return false; }
  if (currentStep === 4 && elements.equipmentStatus.value === 'ACTIVE' && !wizard.slots.some(s => s.status === 'AVAILABLE' && s.date >= todayLocal())) { showMessage('At least one future Available slot is required to publish active equipment.'); return false; }
  return true;
}

function saveVisibleStepValues() {
  if (currentStep === 2) collectServices();
}

function validateSpecificStep(step) {
  const originalStep = currentStep;
  currentStep = step;
  const valid = validStep();
  currentStep = originalStep;
  return valid;
}

function goToStep(targetStep) {
  const target = Math.min(4, Math.max(1, Number(targetStep)));
  if (!Number.isInteger(target) || target === currentStep) return;

  saveVisibleStepValues();

  if (target > currentStep) {
    for (let step = currentStep; step < target; step += 1) {
      if (!validateSpecificStep(step)) {
        currentStep = step;
        renderWizard();
        return;
      }
    }
  } else {
    showMessage('');
  }

  currentStep = target;
  renderWizard();
  elements.wizardSteps.closest('.overlay-body')?.scrollTo({ top: 0 });
}

function addMinutes(time, minutes) { const [h,m] = time.split(':').map(Number); const total = h * 60 + m + minutes; if (total >= 1440) return ''; return `${String(Math.floor(total / 60)).padStart(2,'0')}:${String(total % 60).padStart(2,'0')}`; }

elements.chooseImage.addEventListener('click', () => elements.equipmentImage.click());
elements.equipmentImage.addEventListener('change', () => { const file = elements.equipmentImage.files[0]; if (!file) return; if (!['image/jpeg','image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) { showMessage('Use JPG, JPEG, or PNG up to 5 MB.', 'error'); elements.equipmentImage.value = ''; return; } selectedImage = file; if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = URL.createObjectURL(file); elements.equipmentImagePreview.src = previewObjectUrl; elements.equipmentImagePreview.classList.remove('hidden'); elements.equipmentImagePlaceholder.classList.add('hidden'); showMessage(''); });
elements.addEquipment.addEventListener('click', () => openWizard());
elements.addService.addEventListener('click', () => { collectServices(); wizard.services.push({ status: 'ACTIVE' }); renderWizard(); });
elements.wizardPagination.addEventListener('click', event => { const stepButton = event.target.closest('[data-go-step]'); if (stepButton) goToStep(stepButton.dataset.goStep); });
elements.nextStep.addEventListener('click', () => goToStep(currentStep + 1));
elements.previousStep.addEventListener('click', () => goToStep(currentStep - 1));
document.querySelectorAll('[data-duration]').forEach(b => b.addEventListener('click', () => { if (!elements.slotStart.value) { showMessage('Select Start Time first.'); return; } const end = addMinutes(elements.slotStart.value, Number(b.dataset.duration)); if (!end) { showMessage('The selected duration cannot continue past midnight.'); return; } elements.slotEnd.value = end; showMessage(''); }));
elements.addSlot.addEventListener('click', () => { const serviceIndex = Number(elements.slotService.value), date = elements.slotDate.value, start = elements.slotStart.value, end = elements.slotEnd.value; if (!Number.isInteger(serviceIndex) || !date || !start || !end || date < todayLocal() || end <= start) { showMessage('Use a current or future date and an End Time later than Start Time.'); return; } const overlap = wizard.slots.some(s => s.serviceIndex === serviceIndex && s.date === date && start < s.end && end > s.start); if (overlap) { showMessage('Duplicate or overlapping slots are not allowed for the same service.'); return; } wizard.slots.push({ tempId: `TMP-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, serviceIndex, date, start, end, status: 'AVAILABLE' }); elements.slotStart.value = ''; elements.slotEnd.value = ''; renderSlots(); toast.success('Slot added. Save or publish to keep your changes.'); });
function applyCurrentSlotFilters() { appliedSlotFilters.service = elements.slotServiceFilter.value || 'ALL'; appliedSlotFilters.status = elements.slotStatusFilter.value || 'ALL'; appliedSlotFilters.date = elements.slotDateFilter.value || ''; renderSlots(); }
elements.applySlotFilters.addEventListener('click', () => { applyCurrentSlotFilters(); if (elements.slotRows.querySelector('.empty')) toast.info('No slots match the selected filters.'); });
elements.clearSlotFilters.addEventListener('click', () => { elements.slotServiceFilter.value = 'ALL'; elements.slotStatusFilter.value = 'ALL'; elements.slotDateFilter.value = ''; applyCurrentSlotFilters(); toast.info('Slot filters cleared.'); });
elements.saveDraft.addEventListener('click', () => saveEquipment(true));
elements.publish.addEventListener('click', () => { if (validStep()) saveEquipment(false); });

async function saveEquipment(draft) {
  if (currentStep === 2) collectServices();
  if (!draft && !validStep()) return;
  const db = getDatabase(); const id = editingId || `EQ-${Date.now()}`; const existing = db.equipment.find(e => e.id === id);
  const services = wizard.services.map((s, i) => ({ ...s, id: s.id || `SVC-${Date.now()}-${i}`, price: Number(s.price) || 0, status: s.status || 'ACTIVE' }));
  const equipment = { id, labId: session.labId, name: elements.equipmentName.value.trim(), model: elements.equipmentModel.value.trim(), description: elements.equipmentDescription.value.trim(), status: elements.equipmentStatus.value, draft, draftStep: currentStep, updatedAt: new Date().toISOString(), publishedAt: draft ? (existing?.publishedAt || null) : (existing?.publishedAt || new Date().toISOString()), services };
  const index = db.equipment.findIndex(e => e.id === id); if (index >= 0) db.equipment[index] = equipment; else db.equipment.push(equipment);
  const managedIds = new Set(wizard.slots.map(s => s.tempId).filter(idValue => !String(idValue).startsWith('TMP-')));
  db.slots = db.slots.filter(s => s.equipmentId !== id || ['HELD','BOOKED'].includes(s.status) || managedIds.has(s.id));
  wizard.slots.filter(s => ['AVAILABLE','BLOCKED'].includes(s.status)).forEach((s, i) => {
    const record = { id: String(s.tempId).startsWith('TMP-') ? `SL-${Date.now()}-${i}` : s.tempId, labId: session.labId, equipmentId: id, serviceId: services[s.serviceIndex]?.id, date: s.date, start: s.start, end: s.end, status: s.status, bookingId: s.bookingId || null };
    const slotIndex = db.slots.findIndex(x => x.id === record.id); if (slotIndex >= 0) db.slots[slotIndex] = record; else db.slots.push(record);
  });
  saveDatabase(db); if (selectedImage) await saveEquipmentImage(id, selectedImage); closeOverlay('equipmentOverlay'); await renderList();
  if (draft) toast.success('Draft saved. You can continue the setup later.');
  else toast.success(`${equipment.name} saved and published successfully.`);
}

function toggleEquipment(id) { const db = getDatabase(); const equipment = db.equipment.find(x => x.id === id); if (!equipment) return; equipment.status = equipment.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'; equipment.updatedAt = new Date().toISOString(); saveDatabase(db); renderList(); toast.success(`${equipment.name} ${equipment.status === 'ACTIVE' ? 'activated' : 'deactivated'} successfully.`); }
async function applyCurrentFilters() { appliedFilters.search = elements.search.value.trim().toLowerCase(); appliedFilters.status = elements.statusFilter.value; appliedFilters.sort = elements.sort.value; await renderList(); }
elements.applyFilters.addEventListener('click', async () => { await applyCurrentFilters(); if (elements.equipmentList.querySelector('.empty') && getDatabase().equipment.some(e => e.labId === session.labId)) toast.info('No equipment matches the selected filters.'); });
elements.search.addEventListener('keydown', event => { if (event.key === 'Enter') elements.applyFilters.click(); });
elements.clearFilters.addEventListener('click', async () => { elements.search.value = ''; elements.statusFilter.value = 'ALL'; elements.sort.value = 'UPDATED'; await applyCurrentFilters(); toast.info('Filters cleared.'); });
elements.slotDate.min = todayLocal();
renderList();
