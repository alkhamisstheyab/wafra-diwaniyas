/* دواوين الوفرة – بدء التشغيل: تحميل البيانات، والنسخة المحفوظة، وService Worker.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* every card gets the report button; the cards are defined across the earlier files, so this runs here */
eventCard=withReport(eventCard,()=>"المناسبات",ev=>[({condolence:"عزاء",wedding:"فرح",dinner:"دعوة"})[ev.kind],ev.person,ev.family].filter(Boolean).join(" "));
diwCard=withReport(diwCard,()=>"الدواوين",d=>d.name);
adCard=withReport(adCard,()=>"الإعلانات",a=>a.title);
svCard=withReport(svCard,()=>"الخدمات",v=>v.name);
dirCard=withReport(dirCard,k=>DIRS[k].title,(k,x)=>DIRS[k].heading(x));
/* ---------- load ---------- */
function rowToDiw(r){return{name:r[0]||"",owner:r[1]||"",block:toLatin(r[2]),street:r[3]||"",days:parseDays(r[4]),hours:r[5]||"",phone:toLatin(r[6]),mapUrl:r[7]||"",notes:r[8]||"",...parseApology(r[9],r[10]),photo:r[11]||"",logo:r[12]||"",_row:r._row,_id:r._id,raw:Array.from({length:13},(_,k)=>r[k]||"")}}
function rowToEvent(r){const s=normDate(r[3]);let e=normDate(r[4])||s;if(e<s)e=s;
  if(/عزا/.test(r[0]||"")&&s)e=addDays(s,2); /* condolences always run three days */
  const k0=String(r[0]||"").trim();const isInv=/^دعوة|عشا|عزيم|غدا|ريوق|قهو/.test(k0)&&!/عزا/.test(k0);
  return{kind:/عزا/.test(k0)?"condolence":isInv?"dinner":"wedding",itype:isInv?(k0.replace(/^دعوة\s*/,"").trim()||"عشاء"):"",reason:r[14]||"",person:r[1]||"",family:r[2]||"",startDate:s,endDate:e,venue:r[5]||"",area:r[6]||"",menTime:r[7]||"",womenVenue:r[8]||"",womenTime:r[9]||"",contact:toLatin(r[10]),mapUrl:r[11]||"",notes:r[12]||"",photo:r[13]||"",burial:r[15]||"",_row:r._row,_id:r._id,raw:Array.from({length:16},(_,k)=>r[k]||"")}}
state.ads=[];state.sv=[];state.loaded.a=state.loaded.v=false;applyAdmin();renderAll();/* pull down at the top of the page to reload */
(function(){const ptr=$("#ptr"),icon=$("#ptrIcon"),txt=$("#ptrText");let y0=null,dy=0,busy=false;const LIM=80;
  const show=(d)=>{const k=Math.min(d,LIM*1.3);ptr.style.transform="translate(-50%,"+(k-70)+"px)";ptr.style.opacity=String(Math.min(1,d/LIM))};
  window.addEventListener("touchstart",e=>{if(busy||window.scrollY>0||!overlay.hidden||!$("#lightbox").hidden||e.touches.length!==1){y0=null;return}y0=e.touches[0].clientY;dy=0},{passive:true});
  window.addEventListener("touchmove",e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;if(dy<=0||window.scrollY>0){show(0);return}
    show(dy*.6);const ready=dy*.6>=LIM;icon.textContent=ready?"↻":"↓";txt.textContent=ready?"أفلت للتحديث":"اسحب للتحديث"},{passive:true});
  window.addEventListener("touchend",()=>{if(y0==null)return;y0=null;if(dy*.6>=LIM){busy=true;ptr.classList.add("spin");icon.textContent="↻";txt.textContent="جارٍ التحديث…";show(LIM);setTimeout(()=>location.reload(),150)}else show(0)});})();
renderGreetBanner();try{$("#yr").textContent=String(Math.max(2026,kwNow().getFullYear()))}catch(e){}
async function sessionCheck(){try{const r=await fetch("/api/session",{credentials:"same-origin",cache:"no-store"});const j=await r.json();admin.on=!!j.ok}catch(e){admin.on=false}applyAdmin()}
const toRows=list=>(list||[]).map(x=>{const r=(x.v||[]).map(v=>String(v==null?"":v).trim());r._row=x.row;r._id=x.id||"";if(x.id&&x.ver)VERS[x.id]=x.ver;return r}).filter(r=>r.some(Boolean));
const splitData=j=>({diw:toRows(j.diwaniyas),ev:toRows(j.events),ads:toRows(j.ads),sv:toRows(j.services),dirs:Object.fromEntries(Object.keys(DIRS).map(k=>[k,toRows(j[k])])),at:j.at,stale:j.stale,savedAt:j.savedAt,retain:j.retain,raw:j});
/* the copy kept on this phone is public data only, and is not shown when older than 7 days */
const LOCAL_MAX=7*864e5;
const kwTime=ms=>{try{return new Intl.DateTimeFormat("ar-KW",{timeZone:"Asia/Kuwait",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}).format(new Date(ms))}catch(e){return ""}};
const atMs=at=>at?Date.parse(String(at).replace(" ","T")+"+03:00"):0;
/* photos of records that are no longer published are removed from the phone's photo store */
async function purgePhotos(j){try{if(!("caches" in window))return;const keep=new Set();Object.keys(j).forEach(k=>{if(Array.isArray(j[k]))j[k].forEach(r=>(r.v||[]).forEach(v=>{const m=String(v).match(/(?:\/file\/d\/|[?&]id=)([\w-]{20,})/);if(m)keep.add(m[1])}))});
  if(!(await caches.has("wafra-img-v1")))return;const c=await caches.open("wafra-img-v1");for(const req of await c.keys()){const id=new URL(req.url).searchParams.get("id");if(id&&!keep.has(id))await c.delete(req)}}catch(e){}}
/* visitors read the filtered public copy through the gateway; admins read the full sheet with row numbers */
async function fetchPublic(){const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),20000);
  try{let q="?t="+Date.now();let wasAdmin=false;try{wasAdmin=localStorage.getItem("wafra-was-admin")==="1"}catch(x){}if(!wasAdmin)q+="&hit=1";try{if(!localStorage.getItem("wafra-seen")){q+="&nv=1";localStorage.setItem("wafra-seen","1")}}catch(x){}
    const r=await fetch("/api/public"+q,{signal:ctl.signal,credentials:"same-origin"});const j=await r.json();if(!j.ok)throw new Error(j.error||"bad");
    /* only public data is kept on the device, to show something if the server is unreachable next time */
    try{j.keptAt=Date.now();localStorage.setItem("wafra-public-cache",JSON.stringify(j))}catch(x){}
    return splitData(j)}finally{clearTimeout(t)}}
/* visitors use the public copy requested at start-up (in parallel with the session check); admins read the full sheet */
async function loadLive(pubP){if(admin.on)return splitData(await api({action:"data"}));return pubP||fetchPublic()}
function cachedPublic(){let j=null;try{j=JSON.parse(localStorage.getItem("wafra-public-cache")||"null")}catch(e){}if(!j||!j.ok)throw new Error("nocache");
  const when=j.keptAt||atMs(j.at);if(!when||Date.now()-when>LOCAL_MAX){try{localStorage.removeItem("wafra-public-cache")}catch(e){}throw new Error("expired")}
  const d=splitData(j);d.keptAt=when;return d}
function useRows(diwRows,evRows){state.diw=diwRows.map(rowToDiw).filter(d=>d.name);
  const bad=[];state.events=evRows.map(r=>{const e=rowToEvent(r);if(!(e.person&&e.startDate))bad.push(e);return e}).filter(e=>e.person&&e.startDate);
  state.badRows=bad}
function useSv(rows){state.sv=(rows||[]).map(rowToSv).filter(v=>v.name&&v.phone)}
function useAds(rows){state.ads=(rows||[]).map(rowToAd).filter(a=>a.title&&a.startDate)}
function adminChecks(){if(!admin.on||!state.badRows||!state.badRows.length)return;const n=$("#statusNote");
  n.replaceChildren("في ورقة المناسبات صفوف لا تظهر في التطبيق لأن الاسم أو التاريخ ناقص أو مكتوب بصيغة غير مفهومة. اضغط على الصف لإصلاحه:",
    el("div",{class:"actions js-8a77e5"},...state.badRows.map(e=>{const what=!e.person?"الاسم ناقص":"التاريخ ناقص";
      return el("button",{class:"btn sm",type:"button",onclick:()=>{if(!e.startDate)e.startDate="";openEventForm(e)}},"الصف "+e._row+" · "+(e.person||e.raw[0]||"بدون اسم")+" · "+what)})));n.hidden=false}
/* the sheet can be slow to wake up: give it a second try before using the backup copy */
const slowNote=setTimeout(()=>{if(!state.loaded.e)toast("جارٍ تحميل البيانات…")},4000);
const applyData=(d,src)=>{clearTimeout(slowNote);state.src=src;if(d.retain)state.retain=d.retain;useRows(d.diw,d.ev);useAds(d.ads);useSv(d.sv);Object.keys(DIRS).forEach(k=>{state["dir_"+k]=(d.dirs[k]||[]).map(r=>rowToDir(k,r)).filter(x=>x[DIRS[k].fields[0].k])})};
const markLoaded=()=>{state.loaded.d=state.loaded.e=state.loaded.a=state.loaded.v=true;renderAll()};
/* 1. show the copy saved on this phone at once; 2. fetch the fresh copy and the session together; 3. replace quietly */
try{const d=cachedPublic();applyData(d,"cache");markLoaded();focusEv();
  const age=d.at?Date.now()-Date.parse(d.at.replace(" ","T")+"+03:00"):0;if(age>12*3600e3)setNote("جارٍ تحديث البيانات…")}catch(e){}
const pubP=fetchPublic();pubP.catch(()=>{});
sessionCheck().then(()=>{try{localStorage.setItem("wafra-was-admin",admin.on?"1":"0")}catch(x){}return loadLive(pubP)})
  .catch(e=>{if(e&&e.code==="auth"){admin.on=false;applyAdmin()}return loadLive(pubP)})
  .then(d=>{applyData(d,"live");setNote(d.stale?"الخادم لا يستجيب الآن، فتعرض الصفحة آخر نسخة محفوظة لديه (آخر تحديث: "+kwTime(d.savedAt||atMs(d.at))+")، وقد لا تشمل آخر التحديثات.":"");if(!d.stale&&!admin.on&&d.raw)purgePhotos(d.raw)})
  .catch(()=>{const d=cachedPublic();applyData(d,"cache");setNote("تعذّر الاتصال الآن، فتعرض الصفحة آخر نسخة حُفظت على جهازك (آخر تحديث: "+kwTime(d.keptAt)+"). اسحب للأسفل للمحاولة مرة أخرى.")})
  .catch(()=>{state.events=[];state.diw=[];state.ads=[];state.sv=[];setNote("البيانات غير متاحة الآن. حاول لاحقاً.")})
  .finally(()=>{markLoaded();focusEv();adminChecks()}); /* the cards were rebuilt: mark the linked one again */
/* the installed app opens without a connection; updates still arrive on the first visit after they are published */
if("serviceWorker" in navigator&&location.protocol==="https:")window.addEventListener("load",async()=>{try{
  /* after the emergency switch in sw.js, wait a week before looking again */
  const off=await caches.match("/sw-off",{cacheName:"wafra-sw-off"});if(off&&Date.now()-Number(await off.text())<7*864e5)return;if(off)await caches.delete("wafra-sw-off");
  await navigator.serviceWorker.register("/sw.js")}catch(e){}});
setInterval(()=>{renderEvents();renderAds();renderPrayer()},60000);renderPrayer();
