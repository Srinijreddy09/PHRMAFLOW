import { initializePage } from "../shared/app.js";
import { getDatabase } from "../shared/storage.js";
export function initProvider(){const session=initializePage("PROVIDER");if(!session)return null;document.querySelectorAll('[data-user-email]').forEach(el=>el.textContent=session.email);const db=getDatabase();const bookings=db.bookings.filter(b=>b.providerLabId===session.labId);const counts={"Booking Requests":bookings.filter(b=>b.status==="PENDING_PROVIDER_APPROVAL").length,"Testing Management":bookings.filter(b=>["SAMPLE_DISPATCHED","SAMPLE_RECEIVED","TESTING_IN_PROGRESS","TESTING_COMPLETED"].includes(b.status)).length};document.querySelectorAll('[data-count-for]').forEach(el=>el.textContent=counts[el.dataset.countFor]||"");return session;}
export function equipmentFor(db,id){return db.equipment.find(e=>e.id===id);}
export function serviceFor(db,id){for(const equipment of db.equipment){const service=equipment.services.find(s=>s.id===id);if(service)return service;}return null;}
export function stars(value){return '★'.repeat(value)+'☆'.repeat(5-value);}
