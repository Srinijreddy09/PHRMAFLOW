
import { initializePage, badge } from "../shared/app.js";
import { getDatabase, saveDatabase } from "../shared/storage.js";
import { openOverlay, closeOverlay, bindOverlayClosers } from "../shared/modal.js";
import { getRegistrationDocument, createDocumentUrl } from "../shared/document-storage.js";

initializePage("ADMIN"); bindOverlayClosers(); let currentId = null; let filteredData = [], currentPage = 1, pageSize = 8;
let currentDocumentRecord = null;
let currentDocumentUrl = null;
function todayDate(){const today=new Date();return`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`}
function updateDateConstraints(){fromDate.max=todayDate();toDate.min=fromDate.value;if(fromDate.value&&toDate.value&&toDate.value<fromDate.value)toDate.value=fromDate.value}
function dateMatches(item){const approved=String(item.approved||item.registrationDate||"").slice(0,10),from=fromDate.value,to=toDate.value;if((from||to)&&!approved)return false;if(from&&!to)return approved===from;return(!from||approved>=from)&&(!to||approved<=to)}
function filterRecords(){filterMessage.innerHTML="";if(fromDate.value>todayDate()){filterMessage.innerHTML='<div class="notice error">From date cannot be in the future.</div>';return}if(fromDate.value&&toDate.value&&toDate.value<fromDate.value){filterMessage.innerHTML='<div class="notice error">To date cannot be earlier than From date.</div>';return}const db=getDatabase(),query=search.value.trim().toLowerCase();filteredData=db.laboratories.filter(item=>item.verified&&item.approved&&(!query||[db.users.find(user=>user.labId===item.id)?.id,item.name,item.email,item.licence].some(value=>String(value||"").toLowerCase().includes(query)))&&(roleFilter.value==="ALL"||item.type===roleFilter.value)&&(accountFilter.value==="ALL"||item.status===accountFilter.value)&&dateMatches(item));currentPage=1;renderRows()}
function updatePageSize(){const table=document.querySelector(".laboratory-table-wrap"),header=table.querySelector("thead");pageSize=Math.max(1,Math.floor((table.clientHeight-header.getBoundingClientRect().height)/44));currentPage=Math.min(currentPage,Math.max(1,Math.ceil(filteredData.length/pageSize)))}
function renderPagination(){const totalPages=Math.max(1,Math.ceil(filteredData.length/pageSize)),firstRangePage=currentPage<=2?1:currentPage-1,lastRangePage=currentPage<=2?Math.min(totalPages,3):Math.min(totalPages,currentPage+1),pageNumbers=new Set([1,totalPages]);for(let page=firstRangePage;page<=lastRangePage;page++)pageNumbers.add(page);const sortedPages=[...pageNumbers].sort((a,b)=>a-b);let items=`<button class="laboratory-page-button" type="button" data-page="${currentPage-1}" aria-label="Previous page"${currentPage===1?" disabled":""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;let previous=0;for(const page of sortedPages){if(page-previous>1)items+='<span class="laboratory-page-ellipsis" aria-hidden="true">…</span>';items+=`<button class="laboratory-page-button" type="button" data-page="${page}" aria-label="Page ${page}"${page===currentPage?' aria-current="page"':''}>${page}</button>`;previous=page}items+=`<button class="laboratory-page-button" type="button" data-page="${currentPage+1}" aria-label="Next page"${currentPage===totalPages?" disabled":""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;pagination.innerHTML=items}
function renderRows(){updatePageSize();const db=getDatabase(),start=(currentPage-1)*pageSize,pageRecords=filteredData.slice(start,start+pageSize);rows.innerHTML=pageRecords.length?pageRecords.map(item=>`<tr><td>${db.users.find(user=>user.labId===item.id)?.id||"-"}</td><td>${item.name}</td><td>${item.type==="PROVIDER"?"Service Provider":"Requester"}</td><td>${new Date(item.approved||item.registrationDate).toLocaleDateString("en-IN")}</td><td>${badge(item.status)}</td><td><button class="btn btn-small" type="button" data-id="${item.id}">Review</button></td></tr>`).join(""):'<tr class="laboratory-empty-row"><td colspan="6">No approved laboratory accounts match the selected filters.</td></tr>';rows.querySelectorAll("[data-id]").forEach(button=>button.onclick=()=>showDetails(button.dataset.id));renderPagination()}
function revokeCurrentDocumentUrl() {
  if (currentDocumentUrl) URL.revokeObjectURL(currentDocumentUrl);
  currentDocumentUrl = null;
}

async function renderApprovedDocument(laboratory, registration) {
  revokeCurrentDocumentUrl();
  currentDocumentRecord = registration
    ? await getRegistrationDocument(registration.documentId || registration.id)
    : null;

  approvedDocumentName.textContent = currentDocumentRecord?.name
    || registration?.documentName
    || laboratory.documentName
    || "Document unavailable";

  if (!currentDocumentRecord) {
    approvedDocumentPreview.innerHTML = `
      <div class="document-unavailable">
        <strong>Document unavailable</strong>
        <p>The original uploaded document is not available in this browser document store.</p>
      </div>
    `;
    downloadApprovedDocument.disabled = true;
    openApprovedPreview.disabled = true;
    return;
  }

  currentDocumentUrl = createDocumentUrl(currentDocumentRecord);
  downloadApprovedDocument.disabled = false;
  openApprovedPreview.disabled = false;

  const isPdf = currentDocumentRecord.type === "application/pdf"
    || currentDocumentRecord.name.toLowerCase().endsWith(".pdf");

  approvedDocumentPreview.innerHTML = isPdf
    ? `<iframe class="actual-document-frame" src="${currentDocumentUrl}#toolbar=0" title="${currentDocumentRecord.name}"></iframe>`
    : `<img class="actual-document-image" src="${currentDocumentUrl}" alt="Uploaded approved licence document">`;
}

function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function detail(label,value,full=false){return `<div class="detail-item ${full?"full":""}"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(value||"-")}</span></div>`;}
function locationDetails(item,registration){
 const streetAddress=item.streetAddress||registration?.streetAddress;
 const address=item.address||registration?.address;
 const city=item.city||registration?.city,state=item.state||registration?.state,pincode=item.pincode||registration?.pincode,country=item.country||registration?.country;
 if(![streetAddress,country,state,city,pincode].some(Boolean))return detail("Laboratory Address",address,true);
 return `${detail("Building and Street Address",streetAddress||address,true)}${detail("City",city)}${detail("State / Province / Region",state)}${detail("Postal / PIN Code",pincode)}${detail("Country",country)}`;
}
async function showDetails(id){
 currentId=id;
 const db=getDatabase(),item=db.laboratories.find(record=>record.id===id);
 if(!item)return;
 const user=db.users.find(record=>record.labId===id),registration=db.registrations.find(record=>record.labId===item.id);
 await renderApprovedDocument(item,registration);
 detailBody.innerHTML=`<section class="review-card"><h3>Registered Account Details</h3><div class="detail-grid">${detail("User ID",user?.id)}${detail("User Type",item.type==="PROVIDER"?"Service Provider":"Requester")}${detail("Contact Person Name",item.contact)}${detail("Laboratory / Organization Name",item.name)}${detail("Email Address",item.email||user?.email)}${detail("Country Code and Mobile",`${item.countryCode||registration?.countryCode||"+91"} ${item.mobile||"-"}`)}${locationDetails(item,registration)}${detail("Registration Date",new Date(item.registrationDate).toLocaleDateString("en-IN"))}${detail("Approval Date",new Date(item.approved).toLocaleDateString("en-IN"))}</div></section><section class="review-card"><h3>Licence and Verification Details</h3><div class="detail-grid">${detail("Licence / Registration Number",item.licence||registration?.licence)}${detail("Issuing Authority",item.authority||registration?.authority)}${detail("Issue Date",item.issue||registration?.issue)}${detail("Expiry Date",item.expiry||registration?.expiry||"Not specified")}${detail("Verification Status","Approved")}${detail("Account Status",item.status)}</div></section><section class="review-card"><h3>Account History</h3><p>Registration submitted on ${new Date(item.registrationDate).toLocaleDateString("en-IN")}.</p><p>Approved on ${new Date(item.approved).toLocaleDateString("en-IN")} by PharmaFlow Administrator.</p>${item.lastStatusReason?`<p>Last status change: ${item.lastStatusReason}</p>`:""}</section>`;
 toggleStatus.textContent=item.status==="ACTIVE"?"Deactivate Laboratory":"Activate Laboratory";
 toggleStatus.className=item.status==="ACTIVE"?"btn btn-danger":"btn btn-primary";
 openOverlay("detailOverlay");
}
toggleStatus.onclick=()=>{const item=getDatabase().laboratories.find(record=>record.id===currentId);statusTitle.textContent=item.status==="ACTIVE"?"Deactivate Laboratory":"Activate Laboratory";statusInstruction.textContent=item.status==="ACTIVE"?"Deactivation blocks login while preserving the approved laboratory record.":"Activation restores account access for the approved laboratory.";confirmStatus.textContent=item.status==="ACTIVE"?"Confirm Deactivation":"Confirm Activation";confirmStatus.className=item.status==="ACTIVE"?"btn btn-danger":"btn btn-primary";statusReason.value="";openOverlay("statusOverlay");};
statusForm.onsubmit=event=>{event.preventDefault();const reason=statusReason.value.trim();if(reason.length<10){statusForm.querySelector(".field-error").textContent="Enter a clear reason of at least 10 characters.";return;}const db=getDatabase();const item=db.laboratories.find(record=>record.id===currentId);item.status=item.status==="ACTIVE"?"INACTIVE":"ACTIVE";item.lastStatusReason=reason;item.lastStatusChange=new Date().toISOString();const user=db.users.find(record=>record.labId===item.id);if(user)user.status=item.status==="ACTIVE"?"APPROVED":"INACTIVE";saveDatabase(db);closeOverlay("statusOverlay");closeOverlay("detailOverlay");filterRecords();};
downloadApprovedDocument.addEventListener("click", () => {
  if (!currentDocumentRecord || !currentDocumentUrl) return;
  const link = document.createElement("a");
  link.href = currentDocumentUrl;
  link.download = currentDocumentRecord.name;
  link.click();
});
openApprovedPreview.addEventListener("click", () => {
  if (currentDocumentUrl) window.open(currentDocumentUrl, "_blank", "noopener");
});
search.addEventListener("input",filterRecords);
roleFilter.addEventListener("change",filterRecords);
accountFilter.addEventListener("change",filterRecords);
fromDate.addEventListener("change",()=>{updateDateConstraints();filterRecords()});
toDate.addEventListener("change",filterRecords);
clearFilters.addEventListener("click",()=>{search.value="";roleFilter.value="ALL";accountFilter.value="ALL";fromDate.value="";toDate.value="";updateDateConstraints();filterRecords()});
pagination.addEventListener("click",event=>{const button=event.target.closest("[data-page]");if(!button||button.disabled)return;currentPage=Number(button.dataset.page);renderRows()});
window.addEventListener("resize",renderRows);
updateDateConstraints();
filterRecords();
