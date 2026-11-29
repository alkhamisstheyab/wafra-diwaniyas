/* دواوين الوفرة – اعتذار الديوان.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- apology ---------- */
let apDiw=null;
function openApology(d){apDiw=d;$("#apologyForm").reset();$("#ap-name").textContent=d.name;$("#ap-date").value=todayStr();
  $("#ap-cancelRow").hidden=!(d.paused||d.offDates.length);syncAp();openSheet("اعتذار عن الاستقبال","a")}
function syncAp(){const m=document.querySelector('input[name="ap-mode"]:checked').value;$("#ap-dateRow").hidden=m!=="date";$("#ap-reasonRow").hidden=m==="cancel"}
document.querySelectorAll('input[name="ap-mode"]').forEach(x=>x.addEventListener("change",syncAp));
async function saveApology(name,mode,date,reason,rowNum,id){const r=await api({action:"apology",name,mode,date,reason,rowNum:rowNum||"",id:id||""});
  const d=state.diw.find(x=>x._row===r.row&&x.name===name)||state.diw.find(x=>x.name===name);if(d){Object.assign(d,parseApology(r.value||"",mode==="cancel"?"":reason));if(d.raw){d.raw[9]=r.value||"";d.raw[10]=mode==="cancel"?"":reason}}
  closeSheet();renderDiw();toast(mode==="cancel"?"تم إلغاء الاعتذار":"تم حفظ الاعتذار")}
$("#apologyForm").addEventListener("submit",async e=>{e.preventDefault();backTo="a";const m=document.querySelector('input[name="ap-mode"]:checked').value;
  const reason=$("#ap-reason").value.trim();const d=apDiw;const dt=$("#ap-date").value;
  if(m==="date"&&!dt){toast("اختر تاريخ الاعتذار");return}
  if(admin.on){const b=$("#apologyForm button[type=submit]");b.disabled=true;try{await saveApology(d.name,m,dt,reason,d._row,d._id)}catch(err){adminFail(err)}finally{b.disabled=false}return}
  if(m==="date")showSend(["طلب اعتذار ديوان – دواوين الوفرة","","اسم الديوان: "+d.name,"اعتذار: "+dt+" ("+fmtLong.format(parse(dt))+")","سبب الاعتذار: "+reason]);
  else if(m==="pause")showSend(["طلب اعتذار ديوان – دواوين الوفرة","","اسم الديوان: "+d.name,"اعتذار: متوقف حتى إشعار آخر","سبب الاعتذار: "+reason]);
  else showSend(["طلب إلغاء اعتذار – دواوين الوفرة","","اسم الديوان: "+d.name,"عاد الديوان للاستقبال، يرجى مسح خانة الاعتذار."])});
