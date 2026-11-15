import { seedDatabase } from "../data/mock-data.js";
import { getDatabase, saveDatabase } from "../shared/storage.js";
import { saveRegistrationDocument, getRegistrationDocument } from "../shared/document-storage.js";
seedDatabase();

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

const form=document.getElementById('registrationForm'),sections=[...form.querySelectorAll('[data-step]')],steps=[...document.querySelectorAll('.registration-step')],documentUploadBox=document.getElementById('documentUploadBox'),documentFile=document.getElementById('documentFile'),documentInfo=document.getElementById('documentInfo'),documentRow=document.getElementById('documentRow'),documentName=document.getElementById('documentName');
const questions=["What was the laboratory's original registered name?","In which city was the laboratory first established?"];
let step=1,highest=1,selectedDocument=null;
const resubmitMode=new URLSearchParams(location.search).get('resubmit')==='1';
let editingRegistration=null;
securityQuestions.innerHTML=questions.map((q,i)=>`<div class="form-group"><label class="required" for="q${i+1}">${q}</label><input class="form-control" id="q${i+1}" name="q${i+1}" maxlength="100"><div class="field-error" id="q${i+1}Error"></div></div>`).join('');
const field=n=>form.elements.namedItem(n),clean=v=>String(v??'').trim(),same=v=>/^(\d)\1+$/.test(v),seq=v=>['0123456789','1234567890','9876543210','0987654321'].includes(v);
const lens={'+91':10,'+1':10,'+44':10,'+61':9,'+65':8,'+971':9,'+49':11,'+33':9,'+81':10,'+86':11};
function mobileLengthLimit(){
 const code=locationValue("countryCode"),knownLength=lens[code];
 return knownLength||Math.max(4,15-(code.match(/\d/g)||[]).length);
}
const indiaCities={
 "Andhra Pradesh":["Guntur","Tirupati","Vijayawada","Visakhapatnam"],
 "Arunachal Pradesh":["Itanagar","Naharlagun","Pasighat"],
 "Assam":["Dibrugarh","Guwahati","Silchar"],
 "Bihar":["Gaya","Muzaffarpur","Patna"],
 "Chhattisgarh":["Bhilai","Bilaspur","Raipur"],
 "Goa":["Margao","Panaji","Vasco da Gama"],
 "Gujarat":["Ahmedabad","Rajkot","Surat","Vadodara"],
 "Haryana":["Faridabad","Gurugram","Hisar","Panipat"],
 "Himachal Pradesh":["Dharamshala","Mandi","Shimla"],
 "Jharkhand":["Dhanbad","Jamshedpur","Ranchi"],
 "Karnataka":["Bengaluru","Hubballi","Mangaluru","Mysuru"],
 "Kerala":["Kochi","Kozhikode","Thiruvananthapuram","Thrissur"],
 "Madhya Pradesh":["Bhopal","Gwalior","Indore","Jabalpur"],
 "Maharashtra":["Mumbai","Nagpur","Nashik","Pune"],
 "Manipur":["Imphal","Thoubal"],
 "Meghalaya":["Shillong","Tura"],
 "Mizoram":["Aizawl","Lunglei"],
 "Nagaland":["Dimapur","Kohima"],
 "Odisha":["Bhubaneswar","Cuttack","Rourkela"],
 "Punjab":["Amritsar","Jalandhar","Ludhiana"],
 "Rajasthan":["Jaipur","Jodhpur","Kota","Udaipur"],
 "Sikkim":["Gangtok","Namchi"],
 "Tamil Nadu":["Chennai","Coimbatore","Madurai","Tiruchirappalli"],
 "Telangana":["Hyderabad","Karimnagar","Warangal"],
 "Tripura":["Agartala"],
 "Uttar Pradesh":["Kanpur","Lucknow","Varanasi"],
 "Uttarakhand":["Dehradun","Haridwar","Rishikesh"],
 "West Bengal":["Howrah","Kolkata","Siliguri"],
 "Andaman and Nicobar Islands":["Port Blair"],
 "Chandigarh":["Chandigarh"],
 "Dadra and Nagar Haveli and Daman and Diu":["Daman","Silvassa"],
 "Delhi":["New Delhi"],
 "Jammu and Kashmir":["Jammu","Srinagar"],
 "Ladakh":["Kargil","Leh"],
 "Lakshadweep":["Kavaratti"],
 "Puducherry":["Puducherry"]
};
const locationsByCountry={
 India:{states:Object.keys(indiaCities),cities:[...new Set(Object.values(indiaCities).flat())]},
 "United States":{
  states:["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming","District of Columbia"],
  cities:["Atlanta","Austin","Boston","Chicago","Dallas","Denver","Houston","Los Angeles","Miami","New York City","Philadelphia","Phoenix","San Diego","San Francisco","Seattle","Washington"]
 },
 Canada:{
  states:["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Northwest Territories","Nova Scotia","Nunavut","Ontario","Prince Edward Island","Quebec","Saskatchewan","Yukon"],
  cities:["Calgary","Edmonton","Halifax","Montreal","Ottawa","Quebec City","Toronto","Vancouver","Victoria","Winnipeg"]
 },
 "United Kingdom":{
  states:["England","Northern Ireland","Scotland","Wales"],
  cities:["Belfast","Birmingham","Bristol","Cardiff","Edinburgh","Glasgow","Leeds","Liverpool","London","Manchester"]
 },
 Australia:{
  states:["Australian Capital Territory","New South Wales","Northern Territory","Queensland","South Australia","Tasmania","Victoria","Western Australia"],
  cities:["Adelaide","Brisbane","Canberra","Darwin","Hobart","Melbourne","Perth","Sydney"]
 },
 Singapore:{
  states:["Central Region","East Region","North Region","North-East Region","West Region"],
  cities:["Bedok","Bishan","Downtown Core","Hougang","Jurong East","Pasir Ris","Punggol","Queenstown","Tampines","Woodlands"]
 },
 "United Arab Emirates":{
  states:["Abu Dhabi","Ajman","Dubai","Fujairah","Ras Al Khaimah","Sharjah","Umm Al Quwain"],
  cities:["Abu Dhabi","Ajman","Al Ain","Dubai","Fujairah","Ras Al Khaimah","Sharjah"]
 },
 Germany:{
  states:["Baden-Wuerttemberg","Bavaria","Berlin","Brandenburg","Bremen","Hamburg","Hesse","Mecklenburg-Vorpommern","Lower Saxony","North Rhine-Westphalia","Rhineland-Palatinate","Saarland","Saxony","Saxony-Anhalt","Schleswig-Holstein","Thuringia"],
  cities:["Berlin","Bremen","Cologne","Dresden","Duesseldorf","Frankfurt","Hamburg","Hanover","Leipzig","Munich","Stuttgart"]
 },
 France:{
  states:["Auvergne-Rhone-Alpes","Bourgogne-Franche-Comte","Brittany","Centre-Val de Loire","Corsica","Grand Est","Hauts-de-France","Ile-de-France","Normandy","Nouvelle-Aquitaine","Occitanie","Pays de la Loire","Provence-Alpes-Cote d'Azur","French Guiana","Guadeloupe","Martinique","Mayotte","Reunion"],
  cities:["Ajaccio","Bordeaux","Lille","Lyon","Marseille","Montpellier","Nantes","Nice","Paris","Rennes","Strasbourg","Toulouse"]
 },
 Japan:{
  states:["Aichi","Akita","Aomori","Chiba","Ehime","Fukui","Fukuoka","Fukushima","Gifu","Gunma","Hiroshima","Hokkaido","Hyogo","Ibaraki","Ishikawa","Iwate","Kagawa","Kagoshima","Kanagawa","Kochi","Kumamoto","Kyoto","Mie","Miyagi","Miyazaki","Nagano","Nagasaki","Nara","Niigata","Oita","Okayama","Okinawa","Osaka","Saga","Saitama","Shiga","Shimane","Shizuoka","Tochigi","Tokushima","Tokyo","Tottori","Toyama","Wakayama","Yamagata","Yamaguchi","Yamanashi"],
  cities:["Fukuoka","Hiroshima","Kobe","Kyoto","Nagoya","Naha","Osaka","Sapporo","Sendai","Tokyo","Yokohama"]
 },
 China:{
  states:["Anhui","Beijing","Chongqing","Fujian","Gansu","Guangdong","Guangxi","Guizhou","Hainan","Hebei","Heilongjiang","Henan","Hubei","Hunan","Inner Mongolia","Jiangsu","Jiangxi","Jilin","Liaoning","Macao","Ningxia","Qinghai","Shaanxi","Shandong","Shanghai","Shanxi","Sichuan","Tianjin","Tibet","Xinjiang","Yunnan","Zhejiang","Hong Kong"],
  cities:["Beijing","Chengdu","Chongqing","Guangzhou","Hangzhou","Hong Kong","Nanjing","Shanghai","Shenzhen","Tianjin","Wuhan","Xi'an"]
 }
};
const locationFields=new Set(["country","state","city"]);
const inlineOtherFields=new Set(["countryCode","country","state","city","authority"]);
const locationValue=name=>inlineOtherFields.has(name)&&field(name).value==="OTHER"?clean(field(`${name}Other`).value):clean(field(name).value);
const validationField=name=>inlineOtherFields.has(name)&&field(name).value==="OTHER"?field(`${name}Other`):field(name);
function showOtherEntry(name,focus=false){
 field(name).classList.add("hidden");
 document.getElementById(`${name}OtherEntry`).classList.remove("hidden");
 const label=form.querySelector(`label[for="${name}"]`);
 if(label)label.htmlFor=`${name}Other`;
 if(focus)field(`${name}Other`).focus();
}
function showSelectEntry(name){
 field(name).classList.remove("hidden");
 document.getElementById(`${name}OtherEntry`).classList.add("hidden");
 const label=form.querySelector(`label[for="${name}Other"]`);
 if(label)label.htmlFor=name;
}
function setDropdownSelection(name,value){
 const select=field(name),other=field(`${name}Other`),match=[...select.options].some(option=>option.value===value&&value!=="OTHER");
 if(match){
  select.value=value;
  other.value="";
  showSelectEntry(name);
 }else if(clean(value)){
  select.value="OTHER";
  other.value=clean(value);
  showOtherEntry(name);
 }else{
  select.value="";
  other.value="";
  showSelectEntry(name);
 }
}
function setOptions(select,placeholder,values){
 select.replaceChildren(new Option(placeholder,""),...values.map(value=>new Option(value,value)),new Option("Other","OTHER"));
}
function refreshCityOptions(){
 const countryValue=locationValue("country"),stateValue=locationValue("state"),cityValue=locationValue("city"),city=field("city");
 const cities=countryValue==="India"?(indiaCities[stateValue]||[]):locationsByCountry[countryValue]?.cities||[];
 setOptions(city,"Select city",cities);
 city.disabled=!stateValue;
 setDropdownSelection("city",cityValue);
}
function refreshLocationOptions(){
 const countryValue=locationValue("country"),stateValue=locationValue("state"),state=field("state");
 setOptions(state,"Select state / province / region",locationsByCountry[countryValue]?.states||[]);
 state.disabled=!countryValue;
 setDropdownSelection("state",stateValue);
 refreshCityOptions();
}
function bindOtherDropdown(name,{change=()=>{},input=()=>{}}={}){
 const select=field(name),other=field(`${name}Other`),returnButton=form.querySelector(`[data-return-to-list="${name}"]`);
 select.addEventListener("change",()=>{
  if(select.value==="OTHER")showOtherEntry(name,true);
  else{other.value="";showSelectEntry(name)}
  change();
 });
 other.addEventListener("input",input);
 returnButton.addEventListener("click",()=>{
  select.value="";
  other.value="";
  showSelectEntry(name);
  select.focus();
  change();
 });
}
const rules={
 contact:v=>!clean(v)?'Contact person name is required.':clean(v).length<3?'Enter at least 3 letters.':!/^[\p{L}]+(?: [\p{L}]+)*$/u.test(clean(v))?'Use letters and single spaces only.':'',
 labName:v=>!clean(v)?'Laboratory / organization name is required.':clean(v).length<2||clean(v).length>100?'Enter 2 to 100 characters.':!/^[\p{L}][\p{L}\p{N} &.-]*$/u.test(clean(v))?'Start with a letter. Use only letters, numbers, spaces, &, hyphen, or period.':'',
 email:v=>!clean(v)?'Email address is required.':/\s/.test(v)||!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(v)||v.includes('..')?'Enter a valid email address without spaces.':'',
 countryCode:v=>!v?'Select a country code.':!/^\+\d{1,4}$/.test(v)?'Enter a valid country calling code, such as +123.':'',
 mobile:v=>{if(!v)return'Mobile number is required.';const countryCode=locationValue('countryCode'),knownLength=lens[countryCode],maximum=mobileLengthLimit();if(!/^\d+$/.test(v))return'Only digits are allowed.';if(knownLength?v.length!==knownLength:v.length<4||v.length>maximum)return knownLength?`Enter exactly ${knownLength} digits for this country code.`:`Enter 4 to ${maximum} digits for this country code.`;if(same(v)||seq(v))return'Enter a valid mobile number, not a repeated or sequential number.';if(countryCode==='+91'&&!/^[6-9]\d{9}$/.test(v))return'Indian mobile number must begin with 6, 7, 8, or 9.';return''},
 role:v=>v?'':'Select a user type.',
 country:v=>!clean(v)?'Country is required.':clean(v).length<2?'Enter a valid country.':'',
 state:v=>!clean(v)?'State or province is required.':clean(v).length<2?'Enter a valid state or province.':'',
 city:v=>!clean(v)?'City is required.':clean(v).length<2?'Enter a valid city.':'',
 pincode:v=>!clean(v)?'Postal / PIN code is required.':!/^[\p{L}\p{N}][\p{L}\p{N} -]{0,10}[\p{L}\p{N}]$/u.test(clean(v))?'Enter a valid postal / PIN code.':'',
 address:v=>!clean(v)?'Laboratory address is required.':clean(v).split(/\s+/).filter(x=>/[\p{L}\p{N}]/u.test(x)).length<3?'Enter an address containing at least 3 meaningful words.':'',
 licence:v=>{const x=clean(v).toUpperCase();if(!x)return'Licence number is required.';if(x.length<3||x.length>50)return'Licence number must contain 3 to 50 characters.';if(!/^[A-Z0-9/-]+$/.test(x))return'Use only letters, numbers, hyphens, and forward slashes.';if(/^[-/]|[-/]$|[-/]{2}/.test(x))return'Hyphen or slash must appear only between groups.';if(locationValue('authority')==='NABL'&&!(/^NABL[TCMPRB]\d{4}(?:[A-Z]{2}|GL)\d{5}(?:\(I\))?$/.test(x)||/^(?:TC|CC|MC|PC|RC|BC)-\d{4,6}$/.test(x)))return'Enter a valid NABL number, such as NABLT0426DL20001 or TC-9653.';return''},
 authority:v=>v?'':'Select an issuing authority.',
 issue:v=>!v?'Issue date is required.':new Date(`${v}T00:00:00`)>new Date()?'Issue date cannot be in the future.':'',
 expiry:v=>!v?'':!issue.value?'Select the issue date first.':v<=issue.value?'Expiry date must be later than the issue date.':new Date(`${v}T00:00:00`)<=new Date(new Date().toDateString())?'Expiry date must be in the future.':'',
 password:v=>!v?'Password is required.':v.length<8?'Password must contain at least 8 characters.':!(/[A-Z]/.test(v)&&/[a-z]/.test(v)&&/\d/.test(v)&&/[^A-Za-z0-9]/.test(v))?'Include uppercase, lowercase, number, and special character.':'',
 confirm:v=>!v?'Confirm the password.':v!==registrationPassword.value?'Passwords do not match.':'',
 q1:v=>clean(v).replace(/\s/g,'').length<3?'Enter at least 3 meaningful characters.':'',q2:v=>clean(v).replace(/\s/g,'').length<3?'Enter at least 3 meaningful characters.':''
};
function validate(name,empty=true){const value=inlineOtherFields.has(name)?locationValue(name):field(name).value;if(!empty&&!clean(value)){set(name,'');return true}const m=rules[name](value);set(name,m);return !m}function set(name,msg){const el=validationField(name),err=document.getElementById(name+'Error');err.textContent=msg;el.classList.toggle('is-invalid',!!msg);el.classList.toggle('is-valid',!msg&&!!clean(el.value));el.setAttribute('aria-invalid',String(!!msg))}
const names=n=>n===1?['contact','labName','email','countryCode','mobile','role','country','state','city','pincode','address']:n===2?['licence','authority','issue','expiry']:['password','confirm','q1','q2'];
function updateDocumentDisplay(message=''){
 const hasDocument=!!selectedDocument;
 documentUploadBox.classList.toggle('has-document',hasDocument);
 documentRow.classList.toggle('hidden',!hasDocument);
 documentName.textContent=selectedDocument?.name||'';
 documentName.title=selectedDocument?.name||'';
 documentInfo.textContent=message;
 documentInfo.classList.toggle('hidden',!message);
 documentInfo.classList.toggle('field-error',!!message);
 [previewDocument,replaceDocument,removeDocument].forEach(button=>button.disabled=!hasDocument);
}
function validStep(n){let ok=names(n).map(x=>validate(x)).every(Boolean);if(n===2&&!selectedDocument){updateDocumentDisplay('Choose a PDF, JPG, JPEG or PNG document up to 5 MB.');ok=false}if(n===3&&!confirmRegistration.checked){registrationMessage.innerHTML='<div class="notice error">Confirm that the entered information is correct.</div>';ok=false}return ok}
Object.keys(rules).forEach(n=>{if(locationFields.has(n)||inlineOtherFields.has(n))return;const el=field(n),ev=el.tagName==='SELECT'||el.type==='date'?'change':'input';el.addEventListener(ev,()=>{validate(n,false);if(n==='issue')validate('expiry',false);if(n==='password'&&registrationConfirmPassword.value)validate('confirm')});el.addEventListener('blur',()=>validate(n))});
bindOtherDropdown("countryCode",{change:()=>{validate("countryCode",false);validate("mobile",false);configureMobile()},input:()=>{validate("countryCode",false);validate("mobile",false);configureMobile()}});
bindOtherDropdown("country",{change:()=>{setDropdownSelection("state","");setDropdownSelection("city","");refreshLocationOptions();validate("country",false)},input:()=>{refreshLocationOptions();validate("country",false)}});
bindOtherDropdown("state",{change:()=>{setDropdownSelection("city","");refreshCityOptions();validate("state",false)},input:()=>{refreshCityOptions();validate("state",false)}});
bindOtherDropdown("city",{change:()=>validate("city",false),input:()=>validate("city",false)});
bindOtherDropdown("authority",{change:()=>{validate("authority",false);validate("licence",false)},input:()=>{validate("authority",false);validate("licence",false)}});
refreshLocationOptions();
function blocked(name,message){set(name,message)}
function configureMobile(){
  const limit=mobileLengthLimit();
  mobile.maxLength=limit;
  const cleaned=mobile.value.replace(/\D/g,'').slice(0,limit);
  if(cleaned!==mobile.value) blocked('mobile','Only digits are allowed.');
  mobile.value=cleaned;
  if(cleaned) validate('mobile');
}

contact.addEventListener('beforeinput',e=>{if(e.data&&/[^\p{L} ]/u.test(e.data)){e.preventDefault();blocked('contact','Only letters and spaces are allowed.')}});
contact.addEventListener('input',()=>{
  const original=contact.value;
  contact.value=original.replace(/[^\p{L} ]/gu,'').replace(/\s{2,}/g,' ').replace(/^\s/,'');
  if(contact.value!==original){blocked('contact','Only letters and spaces are allowed.');return}
  validate('contact',false);
});

labName.addEventListener('beforeinput',e=>{
  if(!e.data)return;
  if(/[^\p{L}\p{N} &.\-]/u.test(e.data)){e.preventDefault();blocked('labName','Only letters, numbers, spaces, &, hyphen, and period are allowed.');return}
  if((labName.selectionStart??0)===0&&!/^\p{L}/u.test(e.data)){e.preventDefault();blocked('labName','Laboratory / organization name must start with a letter.')}
});
labName.addEventListener('input',()=>{
  const original=labName.value;
  let cleaned=original.replace(/[^\p{L}\p{N} &.\-]/gu,'').replace(/\s{2,}/g,' ').replace(/^\s+/,'').slice(0,100);
  if(cleaned&&!/^\p{L}/u.test(cleaned)) cleaned=cleaned.replace(/^[^\p{L}]+/u,'');
  labName.value=cleaned;
  if(cleaned!==original){blocked('labName',original&& !/^\p{L}/u.test(original)?'Laboratory / organization name must start with a letter.':'Only letters, numbers, spaces, &, hyphen, and period are allowed.');return}
  validate('labName',false);
});

function sanitizeEmailValue(value) {
  let result = String(value || '').replace(/\s/g, '').replace(/[^A-Za-z0-9.!#$%&'*+/=?^_`{|}~@-]/g, '');
  result = result.replace(/^[^A-Za-z0-9]+/, '');
  const at = result.indexOf('@');
  if (at >= 0) {
    result = result.slice(0, at + 1) + result.slice(at + 1).replace(/@/g, '');
    const local = result.slice(0, at).replace(/\.{2,}/g, '.').replace(/\.$/, '');
    let domain = result.slice(at + 1).replace(/[^A-Za-z0-9.-]/g, '').replace(/\.{2,}/g, '.').replace(/-{2,}/g, '-');
    domain = domain.replace(/^[.-]+/, '').replace(/([.-])[.-]+/g, '$1');
    result = `${local}@${domain}`;
  } else {
    result = result.replace(/\.{2,}/g, '.');
  }
  return result.slice(0, 254);
}
email.addEventListener('beforeinput', event => {
  if (!event.data) return;
  const start = email.selectionStart ?? email.value.length;
  const end = email.selectionEnd ?? start;
  const proposed = email.value.slice(0, start) + event.data + email.value.slice(end);
  const sanitized = sanitizeEmailValue(proposed);
  if (sanitized !== proposed) {
    event.preventDefault();
    blocked('email', start === 0 ? 'Email must start with a letter or number.' : 'Enter a valid email pattern, for example labadmin@example.com.');
  }
});
email.addEventListener('input', () => {
  const original = email.value;
  const sanitized = sanitizeEmailValue(original);
  email.value = sanitized;
  if (sanitized !== original) {
    blocked('email', original && !/^[A-Za-z0-9]/.test(original) ? 'Email must start with a letter or number.' : 'Invalid email characters or pattern were removed. Use a format such as labadmin@example.com.');
    return;
  }
  validate('email', false);
});

mobile.addEventListener('beforeinput',e=>{
  if(e.data&&/\D/.test(e.data)){e.preventDefault();blocked('mobile','Only digits are allowed.');return}
  const limit=mobileLengthLimit();
  if(e.data&&mobile.selectionStart===mobile.selectionEnd&&mobile.value.length>=limit){e.preventDefault();blocked('mobile',`Maximum ${limit} digits are allowed for the selected country.`)}
});
mobile.addEventListener('input',()=>{
  const original=mobile.value,limit=mobileLengthLimit();
  mobile.value=original.replace(/\D/g,'').slice(0,limit);
  if(mobile.value!==original){blocked('mobile',/\D/.test(original)?'Only digits are allowed.':`Maximum ${limit} digits are allowed for the selected country.`);return}
  validate('mobile',false);
});

licence.addEventListener('beforeinput',e=>{
  if(!e.data)return;
  if(/[^A-Za-z0-9\/-]/.test(e.data)){e.preventDefault();blocked('licence','Only letters, numbers, hyphens, and forward slashes are allowed.');return}
  const position=licence.selectionStart;
  if((e.data==='-'||e.data==='/')&&(position===0||/[-/]$/.test(licence.value.slice(0,position)))){e.preventDefault();blocked('licence','A hyphen or slash is allowed only between letter or number groups.');return}
  if(licence.selectionStart===licence.selectionEnd&&licence.value.length>=50){e.preventDefault();blocked('licence','Licence number cannot exceed 50 characters.')}
});
licence.addEventListener('input',()=>{
  const original=licence.value;
  let cleaned=original.replace(/[^A-Za-z0-9\/-]/g,'').replace(/^[-/]+/,'').replace(/[-/]{2,}/g,match=>match[0]).slice(0,50).toUpperCase();
  licence.value=cleaned;
  if(cleaned!==original.toUpperCase()){blocked('licence',/^[-/]/.test(original)||/[-/]{2}/.test(original)?'A hyphen or slash is allowed only between letter or number groups.':'Only letters, numbers, hyphens, and forward slashes are allowed.');return}
  validate('licence',false);
});

function blockInvalidCharacters(input, pattern, message) {
  input.addEventListener('beforeinput', event => {
    if (event.data && pattern.test(event.data)) {
      event.preventDefault();
      set(input.name, message);
    }
  });
}
address.addEventListener('input',()=>{const original=address.value;address.value=original.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').slice(0,500);if(address.value!==original){blocked('address','Unsupported control characters are not allowed.');return}validate('address',false)});
registrationPassword.addEventListener('input',()=>{validate('password',false);if(registrationConfirmPassword.value)validate('confirm')});
registrationConfirmPassword.addEventListener('input',()=>validate('confirm',false));
['q1','q2'].forEach(name=>field(name).addEventListener('input',()=>{const input=field(name),original=input.value;input.value=original.replace(/[\u0000-\u001F]/g,'').replace(/\s{2,}/g,' ').slice(0,100);if(input.value!==original){set(name,'Unsupported characters were removed.');return}validate(name,false)}));
role.addEventListener('change',()=>validate('role'));
authority.addEventListener('change',()=>{validate('authority');validate('licence',false)});
issue.addEventListener('change',()=>{validate('issue');if(expiry.value)validate('expiry')});
expiry.addEventListener('change',()=>validate('expiry'));

function show(){sections.forEach(x=>x.classList.toggle('hidden',+x.dataset.step!==step));steps.forEach((b,i)=>{const n=i+1;b.disabled=n>highest;b.classList.toggle('active',n===step);b.classList.toggle('completed',n<step);b.setAttribute('aria-current',n===step?'step':'false')});next.classList.toggle('hidden',step===3);register.classList.toggle('hidden',step!==3);registrationMessage.innerHTML=''}
next.addEventListener('click',()=>{if(validStep(step)){highest=Math.max(highest,step+1);step++;show()}});steps.forEach(b=>b.addEventListener('click',()=>{const t=+b.dataset.stepTarget;if(t<=highest){step=t;show()}}));
documentFile.addEventListener('change',()=>{
 const file=documentFile.files[0];
 if(!file){
  selectedDocument=null;
  updateDocumentDisplay('Choose a PDF, JPG, JPEG or PNG document up to 5 MB.');
  return;
 }
 const extension=file.name.split('.').pop().toLowerCase(),allowedTypes=['application/pdf','image/jpeg','image/png'];
 if(!['pdf','jpg','jpeg','png'].includes(extension)||file.size<=0||file.size>5242880||(file.type&&!allowedTypes.includes(file.type))){
  selectedDocument=null;
  documentFile.value='';
  updateDocumentDisplay('Use a non-empty PDF, JPG, JPEG or PNG file up to 5 MB.');
  return;
 }
 selectedDocument=file;
 updateDocumentDisplay();
});
previewDocument.onclick=()=>{if(selectedDocument){const u=URL.createObjectURL(selectedDocument);window.open(u,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(u),1000)}};
replaceDocument.onclick=()=>documentFile.click();
removeDocument.onclick=()=>{
 selectedDocument=null;
 documentFile.value='';
 updateDocumentDisplay('Choose a PDF, JPG, JPEG or PNG document up to 5 MB.');
};
const eye='<svg viewBox="0 0 24 24"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.75"></circle></svg>';function eyeSetup(input,b){b.innerHTML=eye;b.onclick=()=>{input.type=input.type==='password'?'text':'password';input.focus()}}eyeSetup(registrationPassword,toggleRegistrationPassword);eyeSetup(registrationConfirmPassword,toggleRegistrationConfirmPassword);
confirmRegistration.addEventListener('change',()=>registrationMessage.innerHTML=confirmRegistration.checked?'':'<div class="notice error">Confirm that the entered information is correct.</div>');closeRegistration.onclick=()=>showAppMessage({title:'Close Registration?',message:'All unsaved registration information will be discarded.',type:'confirm',confirmText:'Discard and Close',cancelText:'Continue Editing',onConfirm:()=>{location.href='../../index.html'}});
resetForm.addEventListener('click',event=>{event.preventDefault();showAppMessage({title:'Reset Registration?',message:'All unsaved values in this registration form will be cleared.',type:'confirm',confirmText:'Reset Form',cancelText:'Keep Editing',onConfirm:()=>{form.reset();inlineOtherFields.forEach(showSelectEntry);selectedDocument=null;documentFile.value='';updateDocumentDisplay();step=highest=1;form.querySelectorAll('.field-error').forEach(x=>x.textContent='');form.querySelectorAll('.is-valid,.is-invalid').forEach(x=>x.classList.remove('is-valid','is-invalid'));refreshLocationOptions();configureMobile();show()}})});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!validStep(3))return;
 const d=new FormData(form),db=getDatabase(),mail=clean(d.get('email')).toLowerCase();
 const currentId=editingRegistration?.id||null;
 if((db.users||[]).some(u=>String(u.email).toLowerCase()===mail&&u.id!==editingRegistration?.userId)){step=1;show();set('email','Email is already registered for an active or pending account.');return}
 const duplicate=(db.registrations||[]).find(r=>r.id!==currentId&&r.status!=='REJECTED'&&(String(r.labName||'').trim().toLowerCase()===clean(d.get('labName')).toLowerCase()||String(r.licence||'').trim().toUpperCase()===clean(d.get('licence')).toUpperCase()||(String(r.countryCode||'')===locationValue('countryCode')&&String(r.mobile||'')===String(d.get('mobile')))));
 if(duplicate){if(String(duplicate.labName||'').trim().toLowerCase()===clean(d.get('labName')).toLowerCase()){step=1;show();set('labName','Laboratory / organization name is already registered.')}else if(String(duplicate.countryCode||'')===locationValue('countryCode')&&String(duplicate.mobile||'')===String(d.get('mobile'))){step=1;show();set('mobile','Mobile number is already registered.')}else{step=2;highest=Math.max(highest,2);show();set('licence','Licence number is already registered.')}return}
 if(editingRegistration&&editingRegistration.status!=='REJECTED'){registrationMessage.innerHTML='<div class="notice error">Only a rejected registration can be resubmitted.</div>';return}
 const previousAttempt=editingRegistration?Math.max(1,Number(editingRegistration.verificationAttempts)||1):0;
 if(previousAttempt>=3){step=1;show();set('email','This registration has reached the maximum of 3 submissions.');return}
 const suffix=Date.now(),registrationId=editingRegistration?.id||`REG-${suffix}`,userId=editingRegistration?.userId||`USR-${suffix}`,labId=editingRegistration?.labId||`LAB-${suffix}`,submissionAttempt=previousAttempt+1;
 db.users=db.users||[];db.registrations=db.registrations||[];
 db.users=db.users.filter(u=>u.id!==userId&&u.labId!==labId);
 db.users.push({id:userId,name:clean(d.get('contact')),email:mail,password:d.get('password'),role:d.get('role'),status:'PENDING',labId,security:questions.map((q,i)=>({question:q,answer:clean(d.get(`q${i+1}`)).toLowerCase()}))});
 const streetAddress=clean(d.get('address')),country=locationValue('country'),state=locationValue('state'),city=locationValue('city'),pincode=clean(d.get('pincode'));
 const address=[streetAddress,city,state,pincode,country].filter(Boolean).join(', ');
 const record={id:registrationId,userId,labId,contact:clean(d.get('contact')),labName:clean(d.get('labName')),type:d.get('role'),email:mail,countryCode:locationValue('countryCode'),mobile:d.get('mobile'),streetAddress,address,country,state,city,pincode,licence:clean(d.get('licence')),authority:locationValue('authority'),issue:d.get('issue'),expiry:d.get('expiry'),documentName:selectedDocument.name,documentType:selectedDocument.type||'application/octet-stream',documentSize:selectedDocument.size,documentId:registrationId,status:'PENDING',remark:'',verificationAttempts:submissionAttempt,maxVerificationAttempts:3,canResubmit:false,submitted:new Date().toISOString(),history:Array.isArray(editingRegistration?.history)?editingRegistration.history:[]};
 record.history.push({status:'PENDING',at:record.submitted,by:'Laboratory',remark:editingRegistration?'Corrected registration resubmitted.':'Registration submitted.'});
 const index=db.registrations.findIndex(r=>r.id===registrationId);if(index>=0)db.registrations[index]=record;else db.registrations.push(record);
 try{await saveRegistrationDocument(registrationId,selectedDocument)}catch{registrationMessage.innerHTML='<div class="notice error">The licence document could not be stored. Please retry.</div>';return}
 db.registrationAttempts=(db.registrationAttempts||[]).filter(x=>x.email!==mail);
 saveDatabase(db);sessionStorage.setItem('registrationId',registrationId);location.href='registration-status.html';
});

async function loadRejectedRegistration(){
 if(!resubmitMode)return;
 const db=getDatabase(),registrationId=sessionStorage.getItem('registrationId');
 editingRegistration=(db.registrations||[]).find(r=>r.id===registrationId&&r.status==='REJECTED')||null;
 if(!editingRegistration)return;
 if((Number(editingRegistration.verificationAttempts)||1)>=3){registrationMessage.innerHTML='<div class="notice error">The maximum of three submissions has been reached.</div>';next.disabled=true;return}
 const values={contact:editingRegistration.contact,labName:editingRegistration.labName,email:editingRegistration.email,mobile:editingRegistration.mobile,pincode:editingRegistration.pincode,address:editingRegistration.streetAddress||editingRegistration.address,licence:editingRegistration.licence,issue:editingRegistration.issue,expiry:editingRegistration.expiry};
 Object.entries(values).forEach(([name,value])=>{if(field(name))field(name).value=value||''});
 setDropdownSelection("countryCode",editingRegistration.countryCode||"");
 setDropdownSelection("authority",editingRegistration.authority||"");
 setDropdownSelection("country",editingRegistration.country||"");
 refreshLocationOptions();
 setDropdownSelection("state",editingRegistration.state||"");
 refreshCityOptions();
 setDropdownSelection("city",editingRegistration.city||"");
 const stored=await getRegistrationDocument(editingRegistration.documentId||editingRegistration.id);
 if(stored){selectedDocument={name:stored.name,type:stored.type,size:stored.size,arrayBuffer:async()=>stored.data};updateDocumentDisplay()}
 registrationMessage.innerHTML=`<div class="notice">Submission attempt ${(Number(editingRegistration.verificationAttempts)||1)+1} of 3. Update only the rejected information. A new password and security answers are required.</div>`;
 configureMobile();
}
issue.max=new Date().toISOString().slice(0,10);configureMobile();show();loadRejectedRegistration();
