export const DATABASE_KEY = "pharmaflow-db-v2";
const SESSION_KEY = "pharmaflow-session-v2";
const SCHEMA_VERSION = 5;
const LEGACY_SECURITY_QUESTIONS = ["What was the name of your first school?","What is your favourite sport?","In which city were you born?","What is your favourite food?","What is the name of a memorable place?"];
function normalizeStatus(value,fallback="PENDING"){const n=String(value||"").trim().toUpperCase().replaceAll(" ","_");return({PENDING_VERIFICATION:"PENDING",VERIFIED:"APPROVED",ACTIVE:"APPROVED",DECLINED:"REJECTED"}[n]||n||fallback)}
function isGenericSecurityQuestion(q){if(!q)return true;const n=String(q).trim().toLowerCase();return /^security question \d+/.test(n)||n.includes("legacy account")||n.includes("question text was stored")}
function migrateSecurityQuestions(user){if(!Array.isArray(user.security))return;user.security=user.security.map((entry,index)=>{const fallback=LEGACY_SECURITY_QUESTIONS[index]||`Security Question ${index+1}`;return entry&&typeof entry==="object"?{question:isGenericSecurityQuestion(entry.question)?fallback:String(entry.question).trim(),answer:String(entry.answer||"").trim().toLowerCase()}:{question:fallback,answer:String(entry||"").trim().toLowerCase()}})}
function migrateRegistrationStatus(database,registration){
 const user=database.users.find(x=>x.id===registration.userId),lab=database.laboratories.find(x=>x.id===registration.labId);
 let status=normalizeStatus(registration.status);
 const userStatus=normalizeStatus(user?.status,"");
 const laboratoryInactive=String(lab?.status||"ACTIVE").toUpperCase()==="INACTIVE";
 const deactivated=userStatus==="INACTIVE"||laboratoryInactive;
 const approved=userStatus==="APPROVED"&&!deactivated&&lab?.verified===true&&(Boolean(lab.approved)||lab.approvalState==="APPROVED"||Boolean(registration.decisionAt));
 if(status!=="REJECTED"&&approved)status="APPROVED";
 if(userStatus==="REJECTED")status="REJECTED";
 registration.status=status;
 if(status==="APPROVED"){
  if(user)user.status=deactivated?"INACTIVE":"APPROVED";
  if(lab){lab.verified=true;lab.approvalState="APPROVED";lab.approved||=registration.decisionAt||new Date().toISOString();lab.registrationDate||=registration.submitted}
 }
}
function migrateDatabase(database){if(!database||typeof database!=="object")return database;for(const key of ["users","laboratories","registrations","registrationAttempts","equipment","slots","bookings","ratings"])database[key]||=[];database.users.forEach(user=>{user.status=normalizeStatus(user.status,"PENDING");migrateSecurityQuestions(user)});database.laboratories.forEach(lab=>{lab.status=String(lab.status||"ACTIVE").toUpperCase();const user=database.users.find(x=>x.labId===lab.id);if(!lab.approved&&user?.status==="APPROVED"&&lab.verified)lab.approvalState="APPROVED"});database.registrations.forEach(r=>migrateRegistrationStatus(database,r));database.registrationAttempts=database.registrationAttempts.filter(x=>x&&x.email).map(x=>({email:String(x.email).trim().toLowerCase(),role:x.role||"REQUESTER",rejectedAttempts:Math.min(3,Math.max(0,Number(x.rejectedAttempts)||0)),maxAttempts:3,lastRegistrationId:x.lastRegistrationId||null,lastRejectedAt:x.lastRejectedAt||null,lastRemark:String(x.lastRemark||"").slice(0,500)}));database.schemaVersion=SCHEMA_VERSION;return database}
export function getDatabase(){const raw=localStorage.getItem(DATABASE_KEY);if(!raw)return null;const db=migrateDatabase(JSON.parse(raw));localStorage.setItem(DATABASE_KEY,JSON.stringify(db));return db}
export function saveDatabase(database){localStorage.setItem(DATABASE_KEY,JSON.stringify(migrateDatabase(database)))}
export function getSession(){return JSON.parse(localStorage.getItem(SESSION_KEY)||"null")}
export function setSession(user){localStorage.setItem(SESSION_KEY,JSON.stringify(user))}
export function clearSession(){localStorage.removeItem(SESSION_KEY)}
export function resetPrototype(){localStorage.removeItem(DATABASE_KEY);clearSession()}
