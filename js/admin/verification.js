import { initializePage, badge } from "../shared/app.js";
import { DATABASE_KEY, getDatabase, saveDatabase } from "../shared/storage.js";
import { openOverlay, closeOverlay, bindOverlayClosers } from "../shared/modal.js";
import { getRegistrationDocument, createDocumentUrl, deleteRegistrationDocument } from "../shared/document-storage.js";
initializePage("ADMIN");bindOverlayClosers();

function ensureAppDialog() {
  let overlay=document.getElementById('appMessageOverlay');
  if(overlay)return overlay;
  overlay=document.createElement('div');
  overlay.className='app-message-overlay hidden';
  overlay.id='appMessageOverlay';
  overlay.innerHTML=`<section class="app-message-dialog" role="dialog" aria-modal="true" aria-labelledby="appMessageTitle"><div class="app-message-icon" id="appMessageIcon">!</div><h2 id="appMessageTitle">Message</h2><p id="appMessageText"></p><div class="app-message-actions"><button class="btn" id="appMessageCancel" type="button">Cancel</button><button class="btn btn-primary" id="appMessageConfirm" type="button">OK</button></div></section>`;
  document.body.append(overlay);
  return overlay;
}
function showAppMessage({title='Message',message,type='error',confirmText='OK',cancelText='',onConfirm=null}={}) {
  const overlay=ensureAppDialog(),icon=overlay.querySelector('#appMessageIcon'),titleNode=overlay.querySelector('#appMessageTitle'),text=overlay.querySelector('#appMessageText'),confirmButton=overlay.querySelector('#appMessageConfirm'),cancelButton=overlay.querySelector('#appMessageCancel');
  icon.textContent=type==='success'?'✓':type==='confirm'?'?':'!';
  icon.className=`app-message-icon ${type}`;
  titleNode.textContent=title;text.textContent=message;confirmButton.textContent=confirmText;cancelButton.textContent=cancelText||'Cancel';cancelButton.classList.toggle('hidden',!cancelText);
  const close=()=>{overlay.classList.add('hidden');confirmButton.onclick=null;cancelButton.onclick=null};
  confirmButton.onclick=()=>{close();if(onConfirm)onConfirm()};cancelButton.onclick=close;
  overlay.classList.remove('hidden');confirmButton.focus();
}

let currentId=null,filteredData=[],currentDocumentRecord=null,currentDocumentUrl=null,currentPage=1,pageSize=8;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function normalizedRegistrationStatus(item){const n=String(item.status||"PENDING").trim().toUpperCase().replaceAll(" ","_");return({PENDING_VERIFICATION:"PENDING",VERIFIED:"APPROVED",DECLINED:"REJECTED"}[n]||n)}
function todayDate(){const today=new Date();return`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`}
function updateDateConstraints(){fromDate.max=todayDate();toDate.min=fromDate.value;if(fromDate.value&&toDate.value&&toDate.value<fromDate.value)toDate.value=fromDate.value}
function dateMatches(item){const date=String(item.submitted||"").slice(0,10),from=fromDate.value,to=toDate.value;if((from||to)&&!date)return false;if(from&&!to)return date===from;return(!from||date>=from)&&(!to||date<=to)}
function filterRecords(showMessage=false){filterMessage.innerHTML="";if(fromDate.value>todayDate()){filterMessage.innerHTML='<div class="notice error">From date cannot be in the future.</div>';return}if(fromDate.value&&toDate.value&&toDate.value<fromDate.value){filterMessage.innerHTML='<div class="notice error">To date cannot be earlier than From date.</div>';return}const db=getDatabase(),q=search.value.trim().toLowerCase();filteredData=(db.registrations||[]).filter(item=>(!q||[item.userId,item.contact,item.labName,item.email,item.licence].some(v=>String(v||"").toLowerCase().includes(q)))&&(statusFilter.value==="ALL"||normalizedRegistrationStatus(item)===statusFilter.value)&&(roleFilter.value==="ALL"||item.type===roleFilter.value)&&dateMatches(item)).sort((a,b)=>String(b.decisionAt||b.submitted||"").localeCompare(String(a.decisionAt||a.submitted||"")));if(showMessage)filterMessage.innerHTML=`<div class="notice">${filteredData.length} registration(s) match the selected filters.</div>`;currentPage=1;renderRows()}
const safeDate=item=>item.submitted?new Date(item.submitted).toLocaleDateString("en-IN"):"-";
function updatePageSize(){
  const table=document.querySelector(".verification-table-wrap");
  if(table.hidden)return;
  const header=table.querySelector("thead");
  const availableHeight=table.clientHeight-header.getBoundingClientRect().height;
  pageSize=Math.max(1,Math.floor(availableHeight/50));
  currentPage=Math.min(currentPage,Math.max(1,Math.ceil(filteredData.length/pageSize)));
}
function renderPagination(){
  const totalPages=Math.max(1,Math.ceil(filteredData.length/pageSize));
  const firstRangePage=currentPage<=2?1:currentPage-1;
  const lastRangePage=currentPage<=2?Math.min(totalPages,3):Math.min(totalPages,currentPage+1);
  const pageNumbers=new Set([1,totalPages]);
  for(let page=firstRangePage;page<=lastRangePage;page++)pageNumbers.add(page);
  const sortedPages=[...pageNumbers].sort((a,b)=>a-b);
  let items=`<button class="verification-page-button" type="button" data-page="${currentPage-1}" aria-label="Previous page"${currentPage===1?" disabled":""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  let previous=0;
  for(const page of sortedPages){
    if(page-previous>1)items+='<span class="verification-page-ellipsis" aria-hidden="true">…</span>';
    items+=`<button class="verification-page-button" type="button" data-page="${page}" aria-label="Page ${page}"${page===currentPage?' aria-current="page"':''}>${page}</button>`;
    previous=page;
  }
  items+=`<button class="verification-page-button" type="button" data-page="${currentPage+1}" aria-label="Next page"${currentPage===totalPages?" disabled":""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  pagination.innerHTML=items;
}
function renderRows(){
  updatePageSize();
  const start=(currentPage-1)*pageSize;
  const pageRecords=filteredData.slice(start,start+pageSize);
  document.querySelector(".verification-table-wrap").classList.toggle("has-results",pageRecords.length>0);
  rows.innerHTML=pageRecords.length?pageRecords.map(item=>`<tr><td>${esc(item.userId||"-")}</td><td>${esc(item.labName||"-")}</td><td>${item.type==="PROVIDER"?"Service Provider":"Requester"}</td><td>${safeDate(item)}</td><td>${badge(normalizedRegistrationStatus(item))}</td><td><button class="btn btn-small" type="button" data-id="${esc(item.id)}">Review</button></td></tr>`).join(""):'<tr class="verification-empty-row"><td colspan="6">No verification requests match the selected filters.</td></tr>';
  rows.querySelectorAll('[data-id]').forEach(button=>button.addEventListener('click',()=>showReview(button.dataset.id)));
  renderPagination();
}
function revokeUrl(){if(currentDocumentUrl)URL.revokeObjectURL(currentDocumentUrl);currentDocumentUrl=null}
async function renderDocument(item){revokeUrl();currentDocumentRecord=await getRegistrationDocument(item.documentId||item.id);documentFileName.textContent=currentDocumentRecord?.name||item.documentName||"Document unavailable";if(!currentDocumentRecord){documentPreview.innerHTML='<div class="document-unavailable"><strong>Document unavailable</strong><p>The uploaded document is unavailable in this browser document store.</p></div>';downloadDocument.disabled=openFullPreview.disabled=true;return}downloadDocument.disabled=openFullPreview.disabled=false;currentDocumentUrl=createDocumentUrl(currentDocumentRecord);const pdf=currentDocumentRecord.type==="application/pdf"||currentDocumentRecord.name.toLowerCase().endsWith('.pdf');documentPreview.innerHTML=pdf?`<iframe class="actual-document-frame" src="${currentDocumentUrl}#toolbar=0" title="Licence document"></iframe>`:`<img class="actual-document-image" src="${currentDocumentUrl}" alt="Uploaded licence document">`}
const detail=(label,value,full=false)=>`<div class="detail-item ${full?'full':''}"><strong>${esc(label)}</strong><span>${esc(value||'-')}</span></div>`;
async function showReview(id){currentId=id;const item=(getDatabase().registrations||[]).find(x=>x.id===id);if(!item)return;await renderDocument(item);reviewBody.innerHTML=`<section class="review-card"><h3>Entered Laboratory Details</h3><div class="detail-grid">${detail('User ID',item.userId)}${detail('User Type',item.type==='PROVIDER'?'Service Provider':'Requester')}${detail('Contact Person',item.contact)}${detail('Email',item.email)}${detail('Mobile',item.mobile)}${detail('Laboratory',item.labName)}${detail('Address',item.address,true)}${detail('Submission Attempt',`${item.verificationAttempts||1} of 3`,true)}</div></section><section class="review-card"><h3>Entered Licence Details</h3><div class="detail-grid">${detail('Licence Number',item.licence)}${detail('Issuing Authority',item.authority)}${detail('Issue Date',item.issue)}${detail('Expiry Date',item.expiry||'Not specified')}</div></section><section class="review-card"><h3>Cross-check Result</h3><div class="cross-check"><label><input type="checkbox" data-crosscheck> Laboratory name matches the document</label><label><input type="checkbox" data-crosscheck> Licence number and issuing authority match</label><label><input type="checkbox" data-crosscheck> Address and validity dates match</label></div></section>`;reviewActions.classList.toggle('hidden',normalizedRegistrationStatus(item)!=='PENDING');openOverlay('reviewOverlay')}
function approveRegistration(){const checks=[...reviewBody.querySelectorAll('[data-crosscheck]')];if(!checks.length||checks.some(x=>!x.checked)){showAppMessage({title:'Cross-checks Required',message:'Complete all document cross-checks before approval.'});return}showAppMessage({title:'Approve Registration?',message:'This will activate the laboratory account and allow the user to log in.',type:'confirm',confirmText:'Approve',cancelText:'Cancel',onConfirm:()=>decide('APPROVED')})}
async function decide(status,remark=''){
  const db=getDatabase();
  const registration=(db.registrations||[]).find(x=>x.id===currentId);
  if(!registration)return;
  const at=new Date().toISOString();
  const email=String(registration.email||'').trim().toLowerCase();

  registration.decisionAt=at;
  registration.decisionBy='PharmaFlow Administrator';
  registration.history=Array.isArray(registration.history)?registration.history:[];
  registration.history.push({status,at,by:registration.decisionBy,remark});

  if(status==='APPROVED'){
    registration.status='APPROVED';
    registration.remark='';
    const user=(db.users||[]).find(x=>x.id===registration.userId);
    if(user)user.status='APPROVED';
    const data={id:registration.labId,name:registration.labName,type:registration.type,address:registration.address,streetAddress:registration.streetAddress||registration.address,country:registration.country,state:registration.state,city:registration.city,pincode:registration.pincode,licence:registration.licence,authority:registration.authority,issue:registration.issue,expiry:registration.expiry,status:'ACTIVE',verified:true,approvalState:'APPROVED',approved:at,registrationDate:registration.submitted,contact:registration.contact,countryCode:registration.countryCode||'+91',mobile:registration.mobile,email:registration.email,documentName:registration.documentName,documentId:registration.documentId||registration.id,documentType:registration.documentType,documentSize:registration.documentSize};
    const index=(db.laboratories||[]).findIndex(x=>x.id===registration.labId);
    if(index>=0)db.laboratories[index]={...db.laboratories[index],...data};else db.laboratories.push(data);
    db.registrationAttempts=(db.registrationAttempts||[]).filter(x=>x.email!==email);
  }else{
    registration.status='REJECTED';
    registration.remark=String(remark).slice(0,500);
    registration.verificationAttempts=Math.min(3,Math.max(1,Number(registration.verificationAttempts)||1));
    registration.maxVerificationAttempts=3;
    registration.canResubmit=registration.verificationAttempts<3;
    // Remove only login/account and active laboratory records. Keep the rejected
    // registration and document so Admin can review it and the user can edit it.
    db.users=(db.users||[]).filter(x=>x.id!==registration.userId&&x.labId!==registration.labId);
    db.laboratories=(db.laboratories||[]).filter(x=>x.id!==registration.labId);
  }

  saveDatabase(db);
  closeOverlay('reviewOverlay');
  closeOverlay('rejectOverlay');
  statusFilter.value=status;
  filterRecords(true);
  updateNavCount();
}
function updateNavCount(){const count=(getDatabase().registrations||[]).filter(x=>normalizedRegistrationStatus(x)==='PENDING').length;document.querySelectorAll('[data-nav-count="verification"]').forEach(x=>x.textContent=count||'')}
approve.addEventListener('click',approveRegistration);
reject.addEventListener('click',()=>{rejectRemark.value='';remarkCount.textContent='0';rejectForm.querySelector('.field-error').textContent='';openOverlay('rejectOverlay')});
rejectRemark.addEventListener('input',()=>{remarkCount.textContent=rejectRemark.value.length;rejectForm.querySelector('.field-error').textContent=''});
rejectForm.addEventListener('submit',event=>{event.preventDefault();const reason=rejectRemark.value.trim();if(reason.length<15){rejectForm.querySelector('.field-error').textContent='Enter a clear reason of at least 15 characters.';return}decide('REJECTED',reason)});
downloadDocument.addEventListener('click',()=>{if(!currentDocumentRecord||!currentDocumentUrl)return;const link=document.createElement('a');link.href=currentDocumentUrl;link.download=currentDocumentRecord.name;link.click()});
openFullPreview.addEventListener('click',()=>{if(currentDocumentUrl)window.open(currentDocumentUrl,'_blank','noopener')});
search.addEventListener('input',()=>filterRecords());
statusFilter.addEventListener('change',()=>filterRecords());
roleFilter.addEventListener('change',()=>filterRecords());
fromDate.addEventListener('change',()=>{updateDateConstraints();filterRecords()});
toDate.addEventListener('change',()=>filterRecords());
clearFilters.addEventListener('click',()=>{search.value='';statusFilter.value='ALL';roleFilter.value='ALL';fromDate.value='';toDate.value='';updateDateConstraints();filterRecords()});
pagination.addEventListener('click',event=>{const button=event.target.closest('[data-page]');if(!button||button.disabled)return;currentPage=Number(button.dataset.page);renderRows()});
window.addEventListener('resize',()=>{updatePageSize();renderRows()});
window.addEventListener("storage",event=>{
  if(event.key!==DATABASE_KEY||!event.newValue)return;
  filterRecords();
  updateNavCount();
});
statusFilter.value='ALL';
updateDateConstraints();
filterRecords();
updateNavCount();
