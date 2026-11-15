
import { initializePage } from "../shared/app.js";
import { getDatabase, saveDatabase, setSession } from "../shared/storage.js";
import { validators } from "../shared/validation.js";

const session = initializePage("ADMIN");
const database = getDatabase();
const admin = database.users.find(user => user.id === session.id);
adminId.value = admin.id; adminName.value = admin.name; adminEmail.value = admin.email; adminMobile.value = admin.mobile || "";
const original = { name: admin.name, email: admin.email, mobile: admin.mobile || "" };
function resetFields(){adminName.value=original.name;adminEmail.value=original.email;adminMobile.value=original.mobile;currentPassword.value=newPassword.value=confirmPassword.value="";passwordSection.classList.add("hidden");profileMessage.innerHTML="";passwordMessage.innerHTML="";}
cancelChanges.onclick=resetFields;
togglePasswordSection.onclick=()=>{passwordSection.classList.toggle("hidden");togglePasswordSection.textContent=passwordSection.classList.contains("hidden")?"Change Password":"Hide Password Fields";};
profileForm.onsubmit=event=>{event.preventDefault();profileMessage.innerHTML="";passwordMessage.innerHTML="";if(!validators.name(adminName.value)){profileMessage.innerHTML='<div class="notice error">Enter a valid Admin Name.</div>';return;}if(!validators.email(adminEmail.value)){profileMessage.innerHTML='<div class="notice error">Enter a valid Admin Email Address.</div>';return;}if(adminMobile.value&&!validators.mobile(adminMobile.value)){profileMessage.innerHTML='<div class="notice error">Enter a 10-digit Mobile Number.</div>';return;}if(!passwordSection.classList.contains("hidden")){if(currentPassword.value!==admin.password){passwordMessage.innerHTML='<div class="notice error">Current Password is incorrect.</div>';return;}if(!validators.password(newPassword.value)){passwordMessage.innerHTML='<div class="notice error">New Password must contain uppercase, lowercase, number, special character, and at least 8 characters.</div>';return;}if(newPassword.value!==confirmPassword.value){passwordMessage.innerHTML='<div class="notice error">New Password and Confirm Password do not match.</div>';return;}admin.password=newPassword.value;}
admin.name=adminName.value.trim();admin.email=adminEmail.value.trim();admin.mobile=adminMobile.value.trim();saveDatabase(database);setSession({...session,name:admin.name,email:admin.email});document.querySelectorAll("[data-user-name]").forEach(element=>element.textContent=admin.name);profileMessage.innerHTML='<div class="notice success">Profile settings updated successfully.</div>';};
