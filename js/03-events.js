/* دواوين الوفرة – المناسبات: البطاقات والقائمة.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- events ---------- */
function eventCard(ev){const st=evStatus(ev);const d=parse(ev.startDate);const isC=ev.kind==="condolence",isD=ev.kind==="dinner";
  const facts=el("dl",{class:"facts"});const add=(k,v,cls)=>{if(!v)return;facts.append(el("dt",{text:k}),el("dd",cls?{class:cls,text:v}:{text:v}))};
  if(isC&&ev.burial)add("الدفن",prettyBurial(ev.burial));
  if(!isC)add("التاريخ",ev.endDate&&ev.endDate!==ev.startDate?fmtLong.format(d)+" ← "+fmtLong.format(parse(ev.endDate)):fmtLong.format(d));
  add(isC?"الرجال":"المكان",[ev.venue,ev.area].filter(Boolean).join("، ")+(ev.menTime?" · "+ev.menTime:""));
  add("النساء",[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "));add("التواصل",ev.contact,"mono");add("ملاحظات",ev.notes);
  const chips=el("div",{class:"row"},el("span",{class:"chip kind",text:isC?"عزاء":isD?"دعوة "+itypeOf(ev):"فرح"}),
    st==="now"?el("span",{class:"chip now",text:ev.startDate===todayStr()&&ev.endDate===ev.startDate?"اليوم":"جارٍ الآن"}):null,
    st==="soon"?el("span",{class:"chip soft",text:"قادم"}):null,st==="past"?el("span",{class:"chip soft",text:"انتهى"}):null,
    isC&&isWaiting(ev.burial)?el("span",{class:"chip soft",text:"بانتظار وصول الجثمان"}):null,
    ev.family?el("span",{class:"chip soft",text:famPhrase(ev.family)}):null);
  const pick=(btn,act)=>{const box=btn.closest(".actions");const old=box.parentNode.querySelector(".msgpick");if(old){old.remove();if(old.dataset.act===act)return}
    /* weddings: the name of the host who invites, typed when sharing (not saved in the sheet; remembered on this phone for this wedding) */
    const isW=ev.kind==="wedding",hk="wafra-host-"+(ev._id||evKey(ev.startDate,ev.person));let saved="";try{saved=localStorage.getItem(hk)||""}catch(e){}
    const hostIn=isW?el("input",{class:"search host-in",type:"text",maxlength:"80",placeholder:"اسم الداعي (اختياري)، مثل: سالم فرج الدوسري","aria-label":"اسم الداعي"}):null;if(hostIn)hostIn.value=saved;
    if(act==="share")prepPhoto(ev.photo,"دعوة.jpg");
    const go=mode=>{const host=hostIn?hostIn.value.trim():"";try{host?localStorage.setItem(hk,host):localStorage.removeItem(hk)}catch(e){}
      p.remove();act==="copy"?copy(announce(ev,mode,host),btn):shareEvent(ev,mode,host)};
    const p=el("div",{class:"confirm msgpick","data-act":act},hostIn,act==="copy"?"نسخ كـ:":"مشاركة كـ:",
      el("button",{class:"btn sm",type:"button",onclick:()=>go("announce")},"إعلان"),
      st!=="past"?el("button",{class:"btn sm",type:"button",onclick:()=>go("remind")},"🔔 تذكير"):null,
      el("button",{class:"btn sm ghost",type:"button",onclick:()=>p.remove()},"إلغاء"));box.after(p)};
  const actions=el("div",{class:"actions"},el("button",{class:"btn sm",type:"button",onclick:e=>pick(e.currentTarget,"copy")},ic("copy"),"نسخ"),
    el("button",{class:"btn sm share",type:"button",onclick:e=>pick(e.currentTarget,"share")},ic("whatsapp"),"مشاركة واتساب"),
    safeUrl(ev.mapUrl)?el("a",{class:"btn sm map",href:ev.mapUrl,target:"_blank",rel:"noopener"},ic("pin"),"الموقع"):null,
    admin.on&&ev._row?el("button",{class:"btn sm ghost edit",onclick:()=>openEventForm(ev)},ic("edit"),"تعديل"):null);
  return el("article",{class:"card "+(isC?"k-condolence":isD?"k-dinner":"k-wedding")+(st==="past"?" past":""),id:"ev-"+(ev._id||evKey(ev.startDate,ev.person)),"data-k":"ev-"+evKey(ev.startDate,ev.person)},
    photoEl(ev.photo,ev.person),
    el("div",{class:"datebox"},el("b",{text:String(d.getDate())}),el("span",{text:fmtMonth.format(d)})),
    el("div",{class:"body"},chips,el("h3",{text:(isC?"عزاء المرحوم/ة ":isD?"دعوة "+itypeOf(ev)+": ":"زواج ")+ev.person}),isC?el("div",{class:"verse",text:"إنا لله وإنا إليه راجعون"}):null,isD&&ev.reason?el("div",{class:"reason",text:"بمناسبة "+ev.reason}):null,
      el("div",{class:"hijri",text:hijri(ev.startDate)}),facts,actions))}
function renderEvents(){const out=$("#eventsOut");out.replaceChildren();const t=todayStr(),R=state.retain||{wedding:14,condolence:14},keep=e=>e.kind==="condolence"?R.condolence:R.wedding;
  const list=state.events.filter(e=>state.filter==="all"||e.kind===state.filter);
  const now=list.filter(e=>evStatus(e)==="now").sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const soon=list.filter(e=>evStatus(e)==="soon").sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const past=list.filter(e=>e.kind!=="dinner"&&evStatus(e)==="past"&&e.endDate>=addDays(t,-keep(e))).sort((a,b)=>b.startDate.localeCompare(a.startDate));
  $("#nEvents").textContent=state.events.filter(e=>evStatus(e)!=="past").length;
  if(!state.loaded.e){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ تحميل المناسبات…"})));return}
  if(!now.length&&!soon.length&&!past.length){out.append(el("div",{class:"empty"},el("strong",{text:state.filter==="wedding"?"لا توجد أفراح مسجّلة":state.filter==="dinner"?"لا توجد دعوات عشاء مسجّلة":state.filter==="condolence"?"لا توجد تعازي مسجّلة":"لا توجد مناسبات حالياً"}),"لإضافة عزاء أو فرح أو دعوة عشاء، اضغط «أرسل مناسبة» وستُضاف بعد المراجعة."));return}
  const group=(title,arr)=>{if(!arr.length)return;out.append(el("div",{class:"group"},el("h2",{text:title}),el("div",{class:"list"},...arr.map(eventCard))))};
  group("اليوم والجارية",now);group("القادمة",soon);group(R.wedding===14&&R.condolence===14?"انتهت خلال الأسبوعين الماضيين":"انتهت مؤخراً",past)}
