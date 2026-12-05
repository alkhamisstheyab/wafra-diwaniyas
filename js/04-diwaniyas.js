/* دواوين الوفرة – الدواوين: البطاقات والقائمة.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- diwaniyas ---------- */
function parseApology(raw,reason){raw=toLatin(raw||"").trim();const out={paused:false,offDates:[],reason:(reason||"").trim()};
  if(!raw)return out;if(/متوقف|مغلق|حتى اشعار|حتى إشعار/.test(raw))out.paused=true;
  out.offDates=raw.split(/[،,;\s]+/).map(normDate).filter(Boolean).filter(x=>x>=todayStr()).sort();return out}
const offToday=d=>d.paused||d.offDates.includes(todayStr());
function weekOff(d){/* weekday indexes cancelled within the next 7 days */const t=todayStr(),lim=addDays(t,6);return d.offDates.filter(x=>x<=lim).map(x=>parse(x).getDay())}
function diwCard(d){const today=kwNow().getDay();
  const off=weekOff(d);
  const daily=d.days.length===7;
  const days=d.days.length?el("div",{class:"days"},...(daily?[el("span",{class:"day on"+(d.paused||off.includes(today)?" off":""),text:"يومياً"})]
    :[...d.days].sort((x,y)=>x-y).map(i=>el("span",{class:"day on"+(d.paused||off.includes(i)?" off":""),text:DAYS[i]}))),
    !d.paused&&d.days.includes(today)&&!off.includes(today)?el("span",{class:"open-now",text:"● يستقبل اليوم"}):null):null;
  let ap=null;
  if(d.paused)ap=el("div",{class:"apology"},el("b",{text:"الديوان معتذر مؤقتاً عن الاستقبال"}),d.reason?el("span",{text:d.reason}):null,el("span",{text:"سيعود الاستقبال عند إعلان صاحب الديوان"}));
  else if(d.offDates.length){const first=d.offDates[0];
    ap=el("div",{class:"apology"},el("b",{text:first===todayStr()?"معتذر اليوم عن الاستقبال":"اعتذار يوم "+fmtLong.format(parse(first))}),
      d.offDates.length>1?el("span",{text:"وأيضاً: "+d.offDates.slice(1,4).map(x=>fmtLong.format(parse(x))).join("، ")}):null,
      d.reason?el("span",{text:d.reason}):null)}
  const addr=[d.block?"قطعة "+d.block:"",d.street].filter(Boolean).join(" · ");
  return el("article",{class:"dcard"+(offToday(d)?" closed":""),id:"dw-"+(d._id||dwKey(d)),"data-k":"dw-"+dwKey(d)},photoEl(d.photo,d.name),el("div",{class:"dhead"},logoEl(d),el("h3",{text:d.name})),
    d.owner||addr?el("div",{class:"hijri",text:[d.owner,addr].filter(Boolean).join(" — ")}):null,ap,days,
    d.hours?el("div",{text:"الاستقبال: "+d.hours}):null,d.notes?el("div",{class:"hijri",text:d.notes}):null,
    el("div",{class:"actions"},d.phone?el("button",{class:"btn sm",onclick:e=>copy(d.phone,e.currentTarget)},ic("phone"),el("span",{class:"mono",text:d.phone})," · نسخ"):null,
      el("button",{class:"btn sm share",type:"button",onclick:e=>pickDiwShare(e.currentTarget,d)},ic("whatsapp"),"دعوة واتساب"),
      safeUrl(d.mapUrl)?el("a",{class:"btn sm map",href:d.mapUrl,target:"_blank",rel:"noopener"},ic("pin"),"الموقع"):null,
      admin.on&&d._row?el("button",{class:"btn sm ghost edit",onclick:()=>openEdit("diwaniyas",d)},ic("edit"),"تعديل"):null,
      el("button",{class:"btn sm ghost",onclick:()=>openApology(d)},d.paused||d.offDates.length?"تعديل الاعتذار":(admin.on?"تسجيل اعتذار":"اعتذار عن الاستقبال"))))}
/* diwaniyas always listed first, in this order */
/* matched after dropping the word «ديوان» or «ديوانية», so either spelling works */
const PINNED_DIW=["الخميس","الشرافي"];
const pinRank=d=>{const k=normAr(d.name).replace(/^\s*(ال)?ديوان(ية|يه)?\s+/,"").replace(/\s+/g," ").trim();const i=PINNED_DIW.indexOf(k);return i<0?PINNED_DIW.length:i};
function renderDiw(){const out=$("#diwOut");out.replaceChildren();$("#nDiw").textContent=state.diw.length;
  $("#diwList").replaceChildren(...state.diw.map(d=>el("option",{value:d.name})));
  if(!state.loaded.d){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ تحميل الدواوين…"})));return}
  const q=searchKey($("#q").value);const onlyToday=$("#openToday").checked;const today=kwNow().getDay();
  const list=state.diw.filter(d=>(!q||searchKey([d.name,d.owner,d.block,d.street,d.phone].join(" ")).includes(q))&&(!onlyToday||(d.days.includes(today)&&!offToday(d)))).sort((a,b)=>pinRank(a)-pinRank(b)||a.name.localeCompare(b.name,"ar"));
  if(!list.length){out.append(el("div",{class:"empty"},el("strong",{text:state.diw.length?"لا نتائج مطابقة":"لا توجد دواوين مسجّلة بعد"}),state.diw.length?"جرّب كلمة بحث أخرى أو ألغِ فلتر «المفتوحة اليوم».":"اضغط «أرسل ديوانك» لتسجيل ديوانك وأيام استقباله."));return}
  out.append(...list.map(diwCard))}
