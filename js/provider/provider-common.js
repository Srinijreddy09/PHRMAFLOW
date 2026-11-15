import { initializePage } from "../shared/app.js";
import { getDatabase } from "../shared/storage.js";
export function initProvider(){const session=initializePage("PROVIDER");if(!session)return null;document.querySelectorAll('[data-user-email]').forEach(el=>el.textContent=session.email);const db=getDatabase();const bookings=db.bookings.filter(b=>b.providerLabId===session.labId);const counts={"Booking Requests":bookings.filter(b=>b.status==="PENDING_PROVIDER_APPROVAL").length,"Testing Management":bookings.filter(b=>["SAMPLE_DISPATCHED","SAMPLE_RECEIVED","TESTING_IN_PROGRESS","TESTING_COMPLETED"].includes(b.status)).length};document.querySelectorAll('[data-count-for]').forEach(el=>el.textContent=counts[el.dataset.countFor]||"");setupSidebarToggle();return session;}
export function equipmentFor(db,id){return db.equipment.find(e=>e.id===id);}
export function serviceFor(db,id){for(const equipment of db.equipment){const service=equipment.services.find(s=>s.id===id);if(service)return service;}return null;}
export function stars(value){return '★'.repeat(value)+'☆'.repeat(5-value);}

const SIDEBAR_STORAGE_KEY="pharmaflow-provider-sidebar-collapsed";
function setupSidebarToggle(){
  const toggles=document.querySelectorAll("[data-sidebar-toggle]");
  if(!toggles.length)return;
  const root=document.documentElement;
  const mobile=window.matchMedia("(max-width: 900px)");
  const isOpen=()=>mobile.matches?root.classList.contains("provider-sidebar-open"):!root.classList.contains("provider-sidebar-collapsed");
  const sync=()=>{
    const open=isOpen();
    const label=open?"Close sidebar":"Open sidebar";
    toggles.forEach(toggle=>{
      toggle.setAttribute("aria-expanded",String(open));
      toggle.setAttribute("aria-label",label);
      toggle.setAttribute("title",label);
    });
  };
  const setOpen=open=>{
    if(mobile.matches){
      root.classList.toggle("provider-sidebar-open",open);
    }else{
      root.classList.toggle("provider-sidebar-collapsed",!open);
      try{sessionStorage.setItem(SIDEBAR_STORAGE_KEY,String(!open));}catch(e){}
    }
    sync();
  };
  toggles.forEach(toggle=>toggle.addEventListener("click",()=>setOpen(!isOpen())));
  document.querySelector(".sidebar-backdrop")?.addEventListener("click",()=>setOpen(false));
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&mobile.matches&&isOpen()){setOpen(false);document.querySelector(".topbar-toggle")?.focus();}
  });
  mobile.addEventListener("change",()=>{root.classList.remove("provider-sidebar-open");sync();});
  sync();
}


/* ===== Table pagination (shared by Booking Requests and Testing Management) =====
   Shows PAGE_SIZE rows per page. The bar is always visible; buttons are disabled when there is only one page. */
export const PAGE_SIZE=10;
export function createPagination({anchor,onChange,pageSize=PAGE_SIZE}){
  const host=document.createElement("nav");
  host.className="provider-pagination";
  host.setAttribute("aria-label","Table pagination");
  anchor.after(host);
  let page=1,pages=1;
  const go=n=>{const next=Math.min(Math.max(1,n),pages);if(next===page)return;page=next;onChange();anchor.scrollIntoView({block:"nearest",behavior:"smooth"});};
  host.addEventListener("click",event=>{
    const button=event.target.closest("[data-page]");
    if(!button||button.disabled)return;
    const value=button.dataset.page;
    go(value==="prev"?page-1:value==="next"?page+1:Number(value));
  });
  const pageList=()=>{
    if(pages<=7)return Array.from({length:pages},(_,i)=>i+1);
    const list=[1];
    const start=Math.max(2,page-1),end=Math.min(pages-1,page+1);
    if(start>2)list.push("…");
    for(let i=start;i<=end;i++)list.push(i);
    if(end<pages-1)list.push("…");
    list.push(pages);
    return list;
  };
  return {
    reset(){page=1;},
    apply(items){
      const total=items.length;
      pages=Math.max(1,Math.ceil(total/pageSize));
      if(page>pages)page=pages;
      const from=(page-1)*pageSize;
      const slice=items.slice(from,from+pageSize);
      const info=total?`Showing ${from+1}–${from+slice.length} of ${total}`:"Showing 0 of 0";
      host.innerHTML=`<span class="provider-pagination-info">${info}</span><div class="provider-pagination-controls"><button class="provider-page-btn provider-page-nav" type="button" data-page="prev" ${page===1?"disabled":""} aria-label="Previous page">&lsaquo; Previous</button>${pageList().map(item=>item==="…"?'<span class="provider-page-gap" aria-hidden="true">…</span>':`<button class="provider-page-btn${item===page?" active":""}" type="button" data-page="${item}" ${item===page?'aria-current="page"':""} aria-label="Page ${item}">${item}</button>`).join("")}<button class="provider-page-btn provider-page-nav" type="button" data-page="next" ${page===pages?"disabled":""} aria-label="Next page">Next &rsaquo;</button></div>`;
      return slice;
    }
  };
}


/* ===== Toast notifications (shared by all Provider pages) =====
   Usage: showToast("Message", "success" | "error" | "warning" | "info")
   An identical message that is already on screen is not shown twice; its timer is restarted instead. */
const TOAST_ICONS={success:"\u2713",error:"!",warning:"!",info:"i"};
const TOAST_TITLES={success:"Success",error:"Error",warning:"Warning",info:"Information"};
const TOAST_DURATION={success:4000,info:4000,warning:5500,error:6500};
const MAX_TOASTS=4;
function toastRegion(){
  let region=document.getElementById("providerToastRegion");
  if(!region){
    region=document.createElement("div");
    region.id="providerToastRegion";
    region.className="provider-toast-region";
    region.setAttribute("aria-live","polite");
    region.setAttribute("aria-atomic","false");
    document.body.appendChild(region);
  }
  return region;
}
function dismissToast(toast){
  if(!toast||toast.dataset.closing)return;
  toast.dataset.closing="true";
  clearTimeout(toast._timer);
  toast.classList.remove("show");
  setTimeout(()=>toast.remove(),220);
}
export function showToast(message,type="info"){
  const text=String(message||"").trim();
  if(!text)return null;
  const kind=TOAST_ICONS[type]?type:"info";
  const region=toastRegion();
  const existing=[...region.children].find(t=>!t.dataset.closing&&t.dataset.type===kind&&t.dataset.message===text);
  const arm=toast=>{clearTimeout(toast._timer);toast._timer=setTimeout(()=>dismissToast(toast),TOAST_DURATION[kind]);};
  if(existing){arm(existing);return existing;}
  const toast=document.createElement("div");
  toast.className=`provider-toast provider-toast-${kind}`;
  toast.dataset.type=kind;
  toast.dataset.message=text;
  toast.setAttribute("role",kind==="error"||kind==="warning"?"alert":"status");
  const icon=document.createElement("span");
  icon.className="provider-toast-icon";
  icon.setAttribute("aria-hidden","true");
  icon.textContent=TOAST_ICONS[kind];
  const body=document.createElement("div");
  body.className="provider-toast-body";
  const title=document.createElement("strong");
  title.textContent=TOAST_TITLES[kind];
  const copy=document.createElement("span");
  copy.textContent=text;
  body.append(title,copy);
  const close=document.createElement("button");
  close.type="button";
  close.className="provider-toast-close";
  close.setAttribute("aria-label","Dismiss notification");
  close.innerHTML="&times;";
  close.addEventListener("click",()=>dismissToast(toast));
  toast.append(icon,body,close);
  toast.addEventListener("mouseenter",()=>clearTimeout(toast._timer));
  toast.addEventListener("mouseleave",()=>arm(toast));
  region.appendChild(toast);
  while(region.children.length>MAX_TOASTS)region.firstElementChild.remove();
  requestAnimationFrame(()=>toast.classList.add("show"));
  arm(toast);
  return toast;
}
export const toast={
  success:message=>showToast(message,"success"),
  error:message=>showToast(message,"error"),
  warning:message=>showToast(message,"warning"),
  info:message=>showToast(message,"info")
};
