/* دواوين الوفرة – النوافذ والنماذج: المناسبات والدواوين والإرسال.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- forms ---------- */
const overlay=$("#overlay");
function openSheet(title,form){$("#sheetTitle").textContent=title;const P={e:"#eventForm",d:"#diwForm",f:"#adForm",v:"#svForm",g:"#gForm",o:"#greetPanel",s:"#sendPanel",a:"#apologyForm",p:"#pinForm",i:"#pastePanel",r:"#reviewPanel",t:"#trashPanel",x:"#secPanel",k:"#pickPanel"};
  for(const k in P)$(P[k]).hidden=k!==form;overlay.hidden=false;const f={e:"#e-person",d:"#d-name",f:"#a-title",v:"#s-name",p:"#pin-in",i:"#paste-in"}[form];if(f)setTimeout(()=>$(f).focus(),50)}
function closeSheet(){overlay.hidden=true;if(typeof clearUnclear==="function")clearUnclear()}
overlay.addEventListener("click",e=>{if(e.target===overlay||e.target.hasAttribute("data-close"))closeSheet()});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(!$("#lightbox").hidden){closePhoto();return}if(!overlay.hidden)closeSheet()});
$("#lbClose").addEventListener("click",closePhoto);$("#lightbox").addEventListener("click",e=>{if(e.target.id==="lightbox")closePhoto()});
function setKind(k){state.kind=k;document.querySelectorAll("#kindSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.k===k)));
  const c=k==="condolence",dn=k==="dinner";$("#e-person-l").textContent=c?"اسم المتوفى":dn?"صاحب الدعوة":"اسم العريس (أو المناسبة)";
  $("#e-venue-l").textContent=c?"اسم مكان العزاء (ديوان أو صالة أو منزل)":dn?"مكان الدعوة":"مكان الحفل";$("#e-itypeRow").hidden=!dn;$("#e-inviteNote").hidden=!dn;$("#e-mentime-l").textContent=c?"وقت العزاء للرجال":dn?"وقت الدعوة":"وقت الحفل للرجال";$("#e-reasonRow").hidden=!dn;
  document.querySelector('label[for="e-start"]').textContent=c?"أول أيام العزاء (يظهر ثلاثة أيام)":"من تاريخ";$("#e-end").closest(".field").hidden=c||dn;document.querySelector('label[for="e-end"]').textContent=c?"إلى":"إلى تاريخ";
  $("#e-burialBox").hidden=!c;$("#e-menPlaceRow").hidden=!c;syncMenPlace()}
function syncMenPlace(){$("#e-venueBox").hidden=state.kind==="condolence"&&$("#e-mp1").checked}
function syncBurial(){$("#e-bset").hidden=$("#e-b2").checked;$("#e-bcemOtherRow").hidden=$("#e-bcem").value!=="other"}
document.querySelectorAll('input[name="e-mplace"]').forEach(x=>x.addEventListener("change",syncMenPlace));
document.querySelectorAll('input[name="e-bmode"]').forEach(x=>x.addEventListener("change",syncBurial));
$("#e-bcem").addEventListener("change",syncBurial);
$("#e-itype").addEventListener("change",()=>{$("#e-itypeOtherRow").hidden=$("#e-itype").value!=="other"});
document.querySelectorAll("#kindSeg button").forEach(b=>b.addEventListener("click",()=>{setKind(b.dataset.k);const st=$("#e-start");if(b.dataset.k!=="condolence"&&st.value===todayStr())st.value="";if(b.dataset.k==="condolence"&&!st.value)st.value=todayStr()}));
function slotEditor(box){box.replaceChildren();const id=box.id;let n=0;
  const addRow=()=>{const i=n++;const opt=(v,t)=>el("option",{value:v,text:t});
    const sp=el("select",{class:"sel-p",id:id+"-p"+i,"aria-label":"الفترة"},opt("","— اختر الفترة —"),...PERIODS.map(([k,t])=>opt(k,t)));
    const hours=f=>[opt("",f),...Array.from({length:12},(_,h)=>opt(String(h+1),String(h+1)))];
    const sf=el("select",{id:id+"-f"+i,"aria-label":"الساعة"},...hours("الساعة")),st=el("select",{id:id+"-t"+i,"aria-label":"إلى الساعة"},...hours("إلى (اختياري)"));
    const hw=el("span",{class:"slot"},sf,st);const sync=()=>{hw.hidden=!hasHour(sp.value)};sp.addEventListener("change",sync);sync();
    const row=el("div",{class:"slot"},sp,hw,el("button",{type:"button",class:"btn sm ghost danger","aria-label":"إزالة الفترة",onclick:()=>{row.remove();if(!box.querySelector(".slot"))addRow()}},"×"));box.insertBefore(row,addBtn)};
  const addBtn=el("button",{type:"button",class:"btn sm addslot",onclick:addRow},"+ فترة أخرى");box.append(addBtn);addRow()}
function readSlots(box){return[...box.querySelectorAll(":scope > .slot")].map(r=>{const [p,f,t]=r.querySelectorAll("select");const x={p:p.value};if(hasHour(x.p)&&f.value){x.from=Number(f.value);if(t.value)x.to=Number(t.value)}return x}).filter(x=>x.p)}
function buildDayPick(){$("#d-days").replaceChildren(...DAYS.map((n,i)=>el("label",{},el("input",{type:"checkbox",id:"dd-"+i,value:String(i)}),n)))}
let evEditing=null;
let evPrefill={};
function openEventForm(ev){evEditing=ev||null;evPrefill={};$("#e-itypeOtherRow").hidden=true;$("#eventForm").reset();$("#e-delConfirm").hidden=true;
  setKind(ev?ev.kind:(state.filter==="wedding"||state.filter==="dinner"?state.filter:"condolence"));slotEditor($("#e-menSlots"));slotEditor($("#e-womenSlots"));
  $("#e-start").value=state.kind==="condolence"?todayStr():"";$("#e-bdate").value=todayStr();$("#e-oldTimes").hidden=true;
  if(ev){const set=(id,v)=>{$("#e-"+id).value=v||""};set("person",ev.person);set("family",ev.family);set("start",ev.startDate);set("end",ev.endDate);
    set("wvenue",ev.womenVenue);set("contact",ev.contact);set("map",ev.mapUrl);set("notes",ev.notes);set("reason",ev.reason);set("photo",ev.photo);
    if(ev.kind==="dinner"){const it=itypeOf(ev);if([...$("#e-itype").options].some(o=>o.value===it))$("#e-itype").value=it;else{$("#e-itype").value="other";$("#e-itypeOther").value=it}}
    if(ev.kind==="condolence"&&/مقبرة/.test(ev.venue)&&!ev.area){$("#e-mp1").checked=true}else{set("venue",ev.venue);set("area",ev.area)}
    const b=parseBurial(ev.burial);if(b.wait)$("#e-b2").checked=true;if(b.date)$("#e-bdate").value=b.date;$("#e-btime").value=b.time;
    if(b.cem){if(CEMS.includes(b.cem))$("#e-bcem").value=b.cem;else{$("#e-bcem").value="other";$("#e-bcemOther").value=b.cem}}
    if(ev.menTime||ev.womenTime){$("#e-oldTimes").textContent="الوقت الحالي: "+[ev.menTime?"الرجال "+ev.menTime:"",ev.womenTime?"النساء "+ev.womenTime:""].filter(Boolean).join(" · ")+". اترك الوقت فارغاً للإبقاء عليه.";$("#e-oldTimes").hidden=false}}
  syncMenPlace();syncBurial();$("#e-del").hidden=!(ev&&admin.on);openSheet(ev?"تعديل المناسبة":admin.on?"مناسبة جديدة":"أرسل مناسبة","e")}
$("#addEvent").addEventListener("click",()=>openEventForm(null));
$("#e-del").addEventListener("click",()=>{$("#e-delConfirm").hidden=false});
$("#e-delNo").addEventListener("click",()=>{$("#e-delConfirm").hidden=true});
$("#e-delYes").addEventListener("click",async()=>{const rec=evEditing;if(!rec)return;const b=$("#e-delYes");b.disabled=true;
  try{await api({action:"delete",sheet:"events",id:rec._id,rowNum:rec._row,expect:rec.raw[1]});const k=state.events.indexOf(rec);if(k>=0)state.events.splice(k,1);
    state.events.forEach(x=>{if(x._row>rec._row)x._row--});evEditing=null;closeSheet();renderEvents();toast("تم الحذف")}
  catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}});
let diwPrefillHours="";
$("#addDiw").addEventListener("click",()=>{diwPrefillHours="";$("#diwForm").reset();dupAck=null;$("#d-dup").hidden=true;buildDayPick();slotEditor($("#d-slots"));openSheet("أرسل ديوانك","d")});

/* message lines and sheet rows share one column order */
const DIW_COLS=["اسم الديوان","صاحب الديوان","القطعة","الشارع / المنزل","الأيام","وقت الاستقبال","الهاتف","رابط الموقع","ملاحظات"];
const EV_COLS=["النوع","الاسم","العائلة","من تاريخ","إلى تاريخ","مكان الرجال","العنوان","وقت الرجال","مكان النساء","وقت النساء","الهاتف","رابط الموقع","ملاحظات"];
const DIW_TITLE="طلب إضافة ديوان – دواوين الوفرة",EV_TITLE="طلب إضافة مناسبة – دواوين الوفرة";
const linesFor=(title,cols,row)=>[title,""].concat(cols.map((c,i)=>c+": "+(row[i]||"")));
