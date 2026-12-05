/* دواوين الوفرة – الخدمات وأصحاب الحرف.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- services directory ---------- */
const CRAFTS=["صحي (سباك)","كهربائي","نجار","حداد","ألمنيوم وزجاج","صباغ","ديكور","تكييف وتبريد","بلاط وسيراميك","حدائق وزراعة","تنظيف","ستلايت ودش","نقل عفش","مكافحة حشرات","ميكانيكي سيارات","تناكر ماي"];
const SV_COLS=["الاسم","المهنة","الهاتف","يخدم مناطق","ملاحظات","رابط الموقع"];
const SV_TITLE="طلب إضافة خدمة – دواوين الوفرة";
state.svFilter="all";
const svKey=v=>evKey("sv"+v.phone,v.name);
const splitCrafts=t=>String(t||"").split(/[،,]/).map(x=>x.trim()).filter(x=>x&&x!=="أخرى");
function rowToSv(r){const crafts=splitCrafts(r[1]);return{name:r[0]||"",crafts,craft:crafts.join("، "),phone:toLatin(r[2]).replace(/[^\d+]/g,""),areas:r[3]||"",notes:r[4]||"",mapUrl:r[5]||"",photo:r[6]||"",_row:r._row,_id:r._id,raw:Array.from({length:7},(_,k)=>r[k]||"")}}
const allCrafts=()=>CRAFTS.concat([...new Set(state.sv.flatMap(v=>v.crafts))].filter(c=>!CRAFTS.includes(c)));
/* one phone number = one entry; same number in another section needs a second press */
const phoneKey=p=>{let d=toLatin(p).replace(/\D/g,"");if(d.startsWith("00"))d=d.slice(2);if(d.length>8&&d.startsWith("965"))d=d.slice(3);return d};
const SECT={services:"الخدمات",ads:"الإعلانات",diwaniyas:"الدواوين",restaurants:"المطاعم",cafes:"الكافيهات والعصائر",pharmacies:"الصيدليات",mosques:"المساجد",salons:"الصالونات",rentals:"العقارات للإيجار",offices:"المكاتب العقارية"};
function phoneOwner(phone,exceptRec){const k=phoneKey(phone);if(k.length<7)return null;
  const pools=[["services",state.sv,x=>x.phone,x=>x.name],["ads",state.ads,x=>x.phone,x=>x.title],["diwaniyas",state.diw,x=>x.phone,x=>x.name]].concat(["restaurants","cafes","pharmacies","salons","offices"].map(k=>[k,state["dir_"+k]||[],x=>x.phone,x=>DIRS[k].heading(x)]));
  for(const [sec,list,ph,nm] of pools)for(const x of list)if(x!==exceptRec&&phoneKey(ph(x))===k)return{sec,name:nm(x),rec:x};return null}
let dupAck=null;
function dupGate(section,phone,exceptRec,msgEl){const o=phoneOwner(phone,exceptRec);if(!o){msgEl.hidden=true;return true}
  const where="«"+o.name+"» في قسم "+SECT[o.sec];
  if(o.sec===section&&!admin.on){msgEl.textContent="هذا الرقم مسجّل مسبقاً باسم "+where+". لتعديل بياناته أو إضافة مهنة، تواصل معنا على ‎+965 6000 8341.";msgEl.hidden=false;return false}
  if(!admin.on){msgEl.hidden=true;return true}
  /* the admin is warned, not blocked: a shared family or shop number is legitimate (stage 6) */
  const key=section+"|"+phoneKey(phone);if(dupAck===key){msgEl.hidden=true;return true}
  dupAck=key;msgEl.textContent="تنبيه: هذا الرقم مسجّل مسبقاً باسم "+where+". "+(o.sec===section?"لإضافة مهنة لنفس الشخص افتح بطاقته واضغط «تعديل». ":"")+"إذا كان رقماً مشتركاً صحيحاً اضغط الحفظ مرة أخرى.";msgEl.hidden=false;return false}
function waNum(p){let d=String(p||"").replace(/\D/g,"");if(d.startsWith("00"))d=d.slice(2);if(d.length===8)d="965"+d;return d}
function svText(v){const L=["🛠️ "+v.crafts.join("، ")+": "+v.name,"📞 "+v.phone];if(v.areas)L.push("يخدم: "+v.areas);if(v.notes)L.push(v.notes);
  if(safeUrl(v.mapUrl))L.push("الموقع: "+v.mapUrl);L.push("","📲 دليل خدمات الوفرة:",SITE+"/#sv-"+svKey(v));return L.join("\n")}
function svCard(v){return el("article",{class:"dcard",id:"sv-"+svKey(v)},
    el("div",{class:"dhead"},v.photo?logoEl({logo:v.photo,name:v.name}):null,el("div",{class:"js-3922d3"},el("h3",{text:v.name}),el("div",{class:"row js-96ad60"},...v.crafts.map(c=>el("span",{class:"chip now",text:c}))))),
    el("div",{class:"mono js-b5d358",text:v.phone}),
    v.areas?el("div",{class:"hijri",text:"يخدم: "+v.areas}):null,v.notes?el("div",{class:"ad-details",text:v.notes}):null,
    el("div",{class:"actions"},el("a",{class:"btn sm primary call",href:"tel:"+v.phone},ic("phone"),"اتصال"),
      el("a",{class:"btn sm wa",href:"https://wa.me/"+waNum(v.phone),target:"_blank",rel:"noopener"},ic("whatsapp"),"واتساب"),
      el("button",{class:"btn sm",type:"button",onclick:e=>copy(v.phone,e.currentTarget)},ic("copy"),"نسخ الرقم"),
      el("button",{class:"btn sm share",type:"button",onclick:()=>shareText(svText(v),"","")},ic("share"),"مشاركة"),
      safeUrl(v.mapUrl)?el("a",{class:"btn sm map",href:v.mapUrl,target:"_blank",rel:"noopener"},ic("pin"),"الموقع"):null,
      admin.on&&v._row?el("button",{class:"btn sm ghost edit",onclick:()=>openSvForm(v)},ic("edit"),"تعديل"):null,
      admin.on&&v._row?el("button",{class:"btn sm ghost",type:"button",onclick:e=>pickMove(e.currentTarget,"services",v)},"نقل إلى قسم آخر"):null))}
function listShareBar(title,emoji,blocks){const n=blocks.length;
  const text=emoji+" *"+title+"*\n"+"العدد: "+n+" · من دليل دواوين الوفرة\n\n"+blocks.map(b=>b.filter(Boolean).join("\n")).join("\n\n")+SIGN;
  const b=el("button",{type:"button",class:"btn sm share"},ic("whatsapp"),"مشاركة القائمة ("+n+") بالواتساب");b.addEventListener("click",()=>shareText(text));
  return el("div",{class:"listshare"},el("span",{class:"hijri",text:title}),b)}
const clip=(v,n=90)=>{v=String(v||"").replace(/\s+/g," ").trim();return v.length>n?v.slice(0,n-1)+"…":v};
function renderSv(){const out=$("#svOut");out.replaceChildren();$("#nSv").textContent=state.sv.length;
  const present=allCrafts().filter(c=>state.sv.some(v=>v.crafts.includes(c)));
  if(state.svFilter!=="all"&&!present.includes(state.svFilter))state.svFilter="all";
  const bar=$("#svCrafts");bar.replaceChildren(...["all",...present].map(c=>{const b=el("button",{type:"button","aria-pressed":String(state.svFilter===c)},c==="all"?"الكل":c);b.addEventListener("click",()=>{state.svFilter=c;renderSv()});return b}));bar.hidden=!present.length;
  if(!state.loaded.v){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ تحميل الخدمات…"})));return}
  const q=searchKey($("#sq").value);
  const list=state.sv.filter(v=>(state.svFilter==="all"||v.crafts.includes(state.svFilter))&&(!q||searchKey([v.name,v.craft,(v.crafts||[]).join(" "),v.areas,v.notes,v.phone].join(" ")).includes(q)))
    .sort((a,b)=>(a.crafts[0]||"").localeCompare(b.crafts[0]||"","ar")||a.name.localeCompare(b.name,"ar"));
  if(!list.length){out.append(el("div",{class:"empty"},el("strong",{text:state.sv.length?"لا نتائج مطابقة":"لا توجد خدمات مسجّلة بعد"}),state.sv.length?"جرّب كلمة أخرى أو اختر «الكل».":"إذا كنت صاحب حرفة أو تعرف رقماً موثوقاً، اضغط «أضف خدمتك»."));return}
  const svT=(state.svFilter==="all"?"أصحاب الحرف والخدمات":state.svFilter)+" في مدينة الوفرة السكنية"+(q?" (بحث: "+$("#sq").value.trim()+")":"");
  out.append(listShareBar(svT,"🛠️",list.map(v=>["▪️ *"+(v.name||v.crafts.join("، "))+"*",v.name&&state.svFilter==="all"?"🔧 "+v.crafts.join("، "):"",v.phone?"📞 "+v.phone:"",v.areas?"📍 "+clip(v.areas):"",v.mapUrl?"🗺️ "+v.mapUrl:""])),...list.map(svCard))}
$("#sq").addEventListener("input",renderSv);
let svEditing=null;
function buildCraftPick(sel){$("#s-crafts").replaceChildren(...allCrafts().map((c,i)=>el("label",{},Object.assign(el("input",{type:"checkbox",id:"sc-"+i,value:c}),{checked:(sel||[]).includes(c)}),c)))}
function openSvForm(v,prefill){svEditing=v||null;dupAck=null;$("#svForm").reset();$("#s-dup").hidden=true;$("#s-delConfirm").hidden=true;
  const d=v||prefill||{};$("#s-name").value=d.name||"";$("#s-phone").value=d.phone||"";$("#s-areas").value=d.areas||"";$("#s-notes").value=d.notes||"";$("#s-map").value=d.mapUrl||"";$("#s-photo").value=d.photo||"";
  const cr=d.crafts||[];const known=allCrafts();buildCraftPick(cr);$("#s-newcraft").value=cr.filter(c=>!known.includes(c)).join("، ");
  $("#s-del").hidden=!(v&&admin.on);openSheet(v?"تعديل الخدمة":admin.on?"خدمة جديدة":"أضف خدمتك","v")}
$("#addSv").addEventListener("click",()=>openSvForm(null));
$("#s-phone").addEventListener("input",()=>{dupAck=null;$("#s-dup").hidden=true});
$("#svForm").addEventListener("submit",async e=>{e.preventDefault();backTo="v";const g=f=>$("#s-"+f).value.trim();
  const crafts=[...new Set([...document.querySelectorAll("#s-crafts input:checked")].map(x=>x.value).concat(splitCrafts(g("newcraft"))))];
  if(!crafts.length){toast("اختر مهنة واحدة على الأقل");return}
  const phone=toLatin(g("phone")).replace(/[^\d+]/g,"");if(phone.replace(/\D/g,"").length<7){toast("اكتب رقم هاتف صحيح");return}
  if(!dupGate("services",phone,svEditing,$("#s-dup")))return;
  const row=[g("name"),crafts.join("، "),phone,g("areas"),g("notes"),g("map")];
  if(admin.on){const b=$("#s-save");b.disabled=true;try{row.push(await photoFrom($("#s-file"),g("photo")));
      if(svEditing){const rec=svEditing;await api({action:"update",sheet:"services",id:rec._id,rowNum:rec._row,expect:rec.raw[0],row,...meta("services")});
        const rr=row.slice();rr._row=rec._row;rr._id=rec._id;const k=state.sv.indexOf(rec);if(k>=0)state.sv[k]=rowToSv(rr);svEditing=null;closeSheet();renderSv();toast("تم حفظ التعديل")}
      else await saveRow("services",row)}
    catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}return}
  showSend(linesFor(SV_TITLE,SV_COLS,row))});
$("#s-del").addEventListener("click",()=>{$("#s-delConfirm").hidden=false});
$("#s-delNo").addEventListener("click",()=>{$("#s-delConfirm").hidden=true});
$("#s-delYes").addEventListener("click",async()=>{const rec=svEditing;if(!rec)return;const b=$("#s-delYes");b.disabled=true;
  try{await api({action:"delete",sheet:"services",id:rec._id,rowNum:rec._row,expect:rec.raw[0],...meta("services")});const k=state.sv.indexOf(rec);if(k>=0)state.sv.splice(k,1);
    state.sv.forEach(x=>{if(x._row>rec._row)x._row--});svEditing=null;closeSheet();renderSv();toast("تم الحذف")}
  catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}});
