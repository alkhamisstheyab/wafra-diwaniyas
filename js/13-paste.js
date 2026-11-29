/* دواوين الوفرة – لصق طلب واتساب (الإدارة).
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- paste a WhatsApp request (admin) ---------- */
let pending=null;
function openPaste(){$("#paste-in").value="";$("#pasteErr").hidden=true;openSheet("لصق طلب من واتساب","i")}
$("#pasteEvent").addEventListener("click",openPaste);$("#pasteAd").addEventListener("click",openPaste);$("#pasteSv").addEventListener("click",openPaste);$("#pasteDiw").addEventListener("click",openPaste);
function readPairs(text){const m={};text.split(/\r?\n/).forEach(l=>{const i=l.indexOf(":");if(i>0)m[l.slice(0,i).replace(/[*_]/g,"").trim()]=l.slice(i+1).trim()});return m}
$("#pasteGo").addEventListener("click",()=>{const t=$("#paste-in").value;const kv=readPairs(t);let kind=null,cols=null,note="";
  if(/طلب إلغاء اعتذار/.test(t)&&kv["اسم الديوان"])kind="cancel";
  else if(/طلب اعتذار/.test(t)&&kv["اسم الديوان"])kind="apology";
  else if(/طلب إضافة مناسبة/.test(t)&&kv["الاسم"]){kind="events";cols=EV_COLS}
  else if(/طلب إضافة ديوان/.test(t)&&kv["اسم الديوان"]){kind="diwaniyas";cols=DIW_COLS}
  else if(/طلب إضافة إعلان/.test(t)&&kv["العنوان"]){kind="ads";cols=AD_COLS}
  else if(/طلب إضافة خدمة/.test(t)&&kv["الاسم"]&&kv["الهاتف"]){kind="services";cols=SV_COLS}
  if(!kind){for(const [key,D] of Object.entries(DIRS)){if(t.includes(D.req)){const pre={};D.fields.forEach(f=>{if(kv[f.l]!=null)pre[f.k]=kv[f.l]});location.hash=tabOfDir(key);
      if(tabOfDir(key)==="realestate")document.querySelector('#reSeg [data-re="'+key+'"]').click();openDirForm(key,null,pre);return}}}
  if(!kind){$("#pasteErr").hidden=false;return}
  if(kind==="services"){openSvForm(null,{name:kv["الاسم"],crafts:splitCrafts(kv["المهنة"]),phone:kv["الهاتف"],areas:kv["يخدم مناطق"],notes:kv["ملاحظات"],mapUrl:kv["رابط الموقع"]});return}
  const box=$("#reviewFields");box.replaceChildren();const add=(label,val,i)=>{const id="rv-"+i;box.append(el("label",{for:id,text:label}),Object.assign(el("input",{id,dir:/رابط|تاريخ|الهاتف/.test(label)?"ltr":"auto"}),{value:val||""}))};
  if(kind==="events"||kind==="diwaniyas"||kind==="ads"||kind==="services"){cols.forEach((c,i)=>add(c,kv[c],i));add("رابط الصورة","",cols.length);if(kind==="ads")add("رابط الفيديو",kv["رابط الفيديو"],cols.length+1);if(kind==="events"){add("سبب الدعوة",kv["سبب الدعوة"]||kv["سبب العشاء"],cols.length+1);add("الدفن",kv["الدفن"],cols.length+2)}note=kind==="events"?"طلب مناسبة. راجع البيانات، ويمكنك إضافة رابط صورة.":kind==="ads"?"طلب إعلان. راجع البيانات، والتواريخ بصيغة 2026-11-06 أو «دائم» في «إلى تاريخ»، ويمكنك اختيار صورة الإعلان.":kind==="services"?"طلب خدمة. راجع الاسم والمهنة والرقم قبل الحفظ.":"طلب ديوان. راجع البيانات، ويمكنك إضافة رابط صورة."}
  else{add("اسم الديوان",kv["اسم الديوان"],0);
    if(kind==="apology"){const v=kv["اعتذار"]||"";const dt=(toLatin(v).match(/\d{4}-\d{2}-\d{2}/)||[""])[0];add("اعتذار",/متوقف/.test(v)?"متوقف":dt,1);add("سبب الاعتذار",kv["سبب الاعتذار"],2);note="طلب اعتذار. اكتب التاريخ بصيغة 2026-11-06 أو كلمة متوقف."}
    else note="طلب إلغاء اعتذار: سيُمسح الاعتذار ويعود الديوان طبيعياً."}
  pending=kind;$("#reviewDel").hidden=true;$("#delConfirm").hidden=true;$("#rv-file").value="";$("#rv-logo").value="";$("#rv-logoRow").hidden=kind!=="diwaniyas";$("#rv-vfile").value="";$("#rv-vRow").hidden=kind!=="ads";$("#rv-file").closest(".field").hidden=!(kind==="events"||kind==="diwaniyas"||kind==="ads"||kind==="services");$("#reviewNote").textContent=note;openSheet("مراجعة الطلب","r")});
let editing=null;
const DIW_EDIT=DIW_COLS.concat(["اعتذار","سبب الاعتذار","رابط الصورة","رابط الشعار"]),EV_EDIT=EV_COLS.concat(["رابط الصورة","سبب الدعوة","الدفن"]);
const AD_EDIT=AD_COLS.concat(["رابط الصورة","رابط الفيديو"]),SV_EDIT=SV_COLS.concat(["رابط الصورة"]);const colsOf=sheet=>sheet==="events"?EV_EDIT:sheet==="ads"?AD_EDIT:sheet==="services"?SV_EDIT:DIW_EDIT;
function openEdit(sheet,rec){editing={sheet,rec};pending="edit";const cols=colsOf(sheet);const box=$("#reviewFields");box.replaceChildren();
  cols.forEach((c,i)=>{const id="rv-"+i;box.append(el("label",{for:id,text:c}),Object.assign(el("input",{id,dir:/رابط|تاريخ|الهاتف|اعتذار$/.test(c)?"ltr":"auto"}),{value:(rec.raw&&rec.raw[i])||""}))});
  $("#rv-file").value="";$("#rv-file").closest(".field").hidden=false;$("#rv-logo").value="";$("#rv-logoRow").hidden=sheet!=="diwaniyas";$("#rv-vfile").value="";$("#rv-vRow").hidden=sheet!=="ads";$("#reviewDel").hidden=false;$("#delConfirm").hidden=true;
  $("#reviewNote").textContent=sheet==="events"?"عدّل ما تريد ثم اضغط حفظ. التواريخ بصيغة 2026-11-06، والنوع «عزاء» أو «فرح».":sheet==="ads"?"عدّل ما تريد ثم اضغط حفظ. التواريخ بصيغة 2026-11-06، ولإعلان دائم اكتب «دائم» في «إلى تاريخ».":sheet==="services"?"عدّل ما تريد ثم اضغط حفظ.":"عدّل ما تريد ثم اضغط حفظ. الأيام مفصولة بفاصلة أو «يومياً»، والاعتذار تاريخ أو «متوقف».";
  openSheet(sheet==="events"?"تعديل المناسبة":sheet==="ads"?"تعديل الإعلان":sheet==="services"?"تعديل الخدمة":"تعديل الديوان","r")}
function keyOf(sheet,rec){return sheet==="events"?rec.raw[1]:rec.raw[0]}
function changedErr(err){if(err&&err.code==="changed"){toast("تغيّر الجدول منذ فتح الصفحة، حدّث الصفحة ثم حاول");return true}return false}
$("#reviewDel").addEventListener("click",()=>{$("#delConfirm").hidden=false});
$("#delNo").addEventListener("click",()=>{$("#delConfirm").hidden=true});
$("#delYes").addEventListener("click",async()=>{if(!editing)return;const {sheet,rec}=editing;const b=$("#delYes");b.disabled=true;
  try{await api({action:"delete",sheet,id:rec._id,rowNum:rec._row,expect:keyOf(sheet,rec),...meta(sheet)});const list=listOf(sheet);const k=list.indexOf(rec);if(k>=0)list.splice(k,1);
    list.forEach(x=>{if(x._row>rec._row)x._row--});closeSheet();renderAll();toast("تم الحذف")}
  catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}});
$("#reviewSave").addEventListener("click",async()=>{const vals=[...$("#reviewFields").querySelectorAll("input")].map(x=>x.value.trim());const b=$("#reviewSave");
  {const sec=pending==="edit"?editing.sheet:pending;const pi={ads:8,diwaniyas:6}[sec];if(pi!=null&&vals[pi]){const o=phoneOwner(vals[pi],pending==="edit"?editing.rec:null);
    if(o&&o.sec===sec){setNote("الرقم "+vals[pi]+" مسجّل مسبقاً باسم «"+o.name+"» في قسم "+SECT[o.sec]+"، فلم أحفظه مكرراً.");toast("الرقم مكرر");return}}}
  b.disabled=true;
  try{if(pending==="edit"){const {sheet,rec}=editing;const row=vals.slice();const cols=colsOf(sheet);const pi=cols.indexOf("رابط الصورة");row[pi]=await photoFrom($("#rv-file"),row[pi]);
      const li=cols.indexOf("رابط الشعار");if(li>=0)row[li]=await photoFrom($("#rv-logo"),row[li]);
      const vi=cols.indexOf("رابط الفيديو");if(vi>=0)row[vi]=await videoFrom($("#rv-vfile"),row[vi]);
      if(sheet==="events"){row[3]=normDate(row[3])||row[3];row[4]=normDate(row[4])||row[4]}
      if(sheet==="ads"){row[2]=normDate(row[2])||row[2];row[3]=isPerm(row[3])?"دائم":(normDate(row[3])||row[3])}
      await api({action:"update",sheet,id:rec._id,rowNum:rec._row,expect:keyOf(sheet,rec),row,...meta(sheet)});const rr=row.slice();rr._row=rec._row;rr._id=rec._id;
      const list=listOf(sheet);const k=list.indexOf(rec);if(k>=0)list[k]=mapRow(sheet,rr);
      closeSheet();renderAll();toast("تم حفظ التعديل")}
    else if(pending==="events"){const row=vals.slice(0,13);row[3]=normDate(row[3])||row[3];row[4]=normDate(row[4])||row[4];row.push(await photoFrom($("#rv-file"),vals[13]),vals[14]||"",vals[15]||"");await saveRow("events",row)}
    else if(pending==="diwaniyas"){const row=vals.slice(0,9);row.push("","",await photoFrom($("#rv-file"),vals[9]),await photoFrom($("#rv-logo"),""));await saveRow("diwaniyas",row)}
    else if(pending==="services"){const row=vals.slice(0,6);row[2]=toLatin(row[2]).replace(/[^\d+]/g,"");row.push(await photoFrom($("#rv-file"),vals[6]));await saveRow("services",row)}
    else if(pending==="ads"){const row=vals.slice(0,10);row[2]=normDate(row[2])||row[2];row[3]=isPerm(row[3])?"دائم":(normDate(row[3])||row[2]);if(!row[2])row[2]=todayStr();row.push(await photoFrom($("#rv-file"),vals[10]),await videoFrom($("#rv-vfile"),vals[11]||""));await saveRow("ads",row)}
    else if(pending==="apology"){const v=vals[1];await saveApology(vals[0],/متوقف/.test(v)?"pause":"date",normDate(v),vals[2])}
    else await saveApology(vals[0],"cancel","","")}
  catch(err){if(err.code==="notfound")toast("لم أجد ديواناً بهذا الاسم في الجدول");else if(err.code==="ambiguous")toast("يوجد أكثر من ديوان بهذا الاسم. سجّل الاعتذار من بطاقة الديوان نفسه.");else if(!changedErr(err))adminFail(err)}finally{b.disabled=false}});
