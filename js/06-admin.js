/* دواوين الوفرة – الإدارة: الطلبات للخادم، والدخول، والإحصائيات، والمحذوفات والسجل، والأمان.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- admin ---------- */
const admin={pin:null};
/* the old version kept the PIN in this browser: remove it everywhere */
try{localStorage.removeItem("wafra-admin-pin")}catch(e){}
const apiReady=()=>true;
/* every admin action goes through the site's own gateway; the session cookie is HttpOnly and never visible here */
async function post(path,body){return fetch(path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Wafra":"1"},body:JSON.stringify(body||{})})}
/* every save carries an operation number; a retry after a timeout reuses it, so the server never saves twice */
const WRITES=new Set(["append","update","delete","restore","apology"]);
const opId=()=>{try{return crypto.randomUUID()}catch(e){return Date.now().toString(36)+Math.random().toString(36).slice(2,12)}};
/* the version each record had when this screen loaded it: a save from an out-of-date screen is refused by the server */
const VERS={};
async function api(body){if(WRITES.has(body.action)&&!body.opId)body.opId=opId();
  if(["update","delete","apology"].includes(body.action)&&body.id&&body.ver===undefined&&VERS[body.id])body.ver=VERS[body.id];
  let r;for(let i=0;;i++){try{r=await post("/api/admin",body);if(WRITES.has(body.action)&&[502,503,504].includes(r.status)&&i<2){await new Promise(z=>setTimeout(z,2000));continue}break}
    catch(e){if(WRITES.has(body.action)&&i<2){await new Promise(z=>setTimeout(z,2000));continue}throw e}}
  const t=await r.text();let j;try{j=JSON.parse(t)}catch(x){const m=t.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();const err=new Error("server");err.detail=(m.match(/(Exception|Error|خطأ)[^.]{0,140}/)||[m.slice(0,140)])[0];throw err}
  /* a likely duplicate: the admin decides; a confirmed one is saved with the same operation number */
  if(!j.ok&&j.error==="duplicate"&&body.action==="append"&&!body.allowDup&&confirm((j.reason||"يوجد سجل مشابه.")+"\n\nهل تريد إضافته على أي حال؟"))return api(Object.assign({},body,{allowDup:true}));
  if(!j.ok){const err=new Error(j.error||"fail");err.code=j.error;if(typeof j.got==="number")err.got=j.got;if(j.detail)err.detail=j.detail;if(j.field)err.field=j.field;if(j.reason)err.reason=j.reason;if(j.ref)err.ref=j.ref;throw err}
  if(j.id&&j.ver)VERS[j.id]=j.ver;
  if(j.mediaWarning)setNote("تم الحفظ، لكن تعذّر تعديل مشاركة "+j.mediaWarning+" من الصور. التفاصيل في ورقة «سجل الأخطاء».");
  if(j.logWarning)toast("تم الحفظ، لكن تعذّر تسجيل العملية في السجل الآن وسيُسجَّل لاحقاً");else if(j.replayed)toast("كان قد حُفظ من المحاولة السابقة، ولم يتكرر");return j}
function applyAdmin(){const on=!!admin.on;$("#secBtn").hidden=!on;if(on)loadStats();else $("#adminStats").hidden=true;document.querySelectorAll(".admin-only").forEach(x=>x.hidden=!on);$("#adminBar").hidden=!on;$("#adminIn").hidden=on;
  $("#addEvent").textContent=on?"+ إضافة مناسبة":"أرسل مناسبة";$("#addDiw").textContent=on?"+ إضافة ديوان":"أرسل ديوانك";$("#addAd").textContent=on?"+ إضافة إعلان":"أرسل إعلان";$("#addSv").textContent=on?"+ إضافة خدمة":"أضف خدمتك";Object.entries(DIRS).forEach(([k,D])=>{$("#add-"+k).textContent=on?"+ إضافة "+D.one:D.add});$("#s-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";$("#a-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";
  $("#e-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";$("#d-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";
  const ap=$("#apologyForm button[type=submit]");if(ap)ap.textContent=on?"حفظ مباشرة":"متابعة للإرسال";renderDiw()}
async function loadStats(){const box=$("#adminStats");if(!admin.on){box.hidden=true;return}
  try{const j=await api({action:"stats"});if(!Array.isArray(j.days)){const e=new Error("raw");e.detail="رد الجدول: "+JSON.stringify(j).slice(0,120);throw e}const week=j.days.reduce((a,x)=>a+x.n,0);const today=j.days[j.days.length-1].n;
    const short=d=>{try{return new Intl.DateTimeFormat("ar-KW-u-nu-latn",{weekday:"short"}).format(parse(d))}catch(e){return d.slice(5)}};
    box.replaceChildren("👁️ الزيارات (كل اتصال يُعدّ مرة كل نصف ساعة): اليوم "+today+" · آخر 7 أيام "+week+" · الإجمالي "+j.views+" · متصفحات جديدة "+j.devices,
      el("div",{class:"stat-days"},...j.days.map(x=>el("span",{text:short(x.d)+" "+x.n}))));box.hidden=false}catch(e){if(e&&e.code==="auth"){adminFail(e);return}box.textContent="👁️ العدّاد لا يعمل بعد ("+((e&&(e.code||e.detail||e.message))||"خطأ")+"). تأكد من تحديث كود الجدول ونشر نسخة جديدة.";box.hidden=false}}
function adminFail(e){if(e&&(e.code==="auth"||e.code==="pin")){admin.on=false;applyAdmin();closeSheet();toast("انتهت جلسة الإدارة، ادخل مرة أخرى")}
  else if(e&&e.code==="invalid"){setNote("لم يُحفظ: "+(e.field?"«"+e.field+"» ":"")+(e.reason||"بيانات غير صحيحة")+".");toast("راجع البيانات")}
  else if(e&&(e.code==="filetype"||e.code==="filesize"||e.code==="filecorrupt")){setNote(e.code==="filetype"?"نوع الملف غير مسموح. الصور: JPEG أو PNG أو WebP، والفيديو: MP4 أو MOV.":e.code==="filesize"?"الملف أكبر من المسموح (الصورة 5 ميغابايت، الفيديو 150).":"الملف تالف أو ليس من النوع المذكور.");toast("تعذّر رفع الملف")}
  else if(e&&e.code==="server"){setNote("حدث خطأ في الخادم. رقم الخطأ للمتابعة: "+(e.ref||"غير متوفر"));toast("تعذّر الحفظ")}
  else if(e&&e.code==="forbidden"){setNote("رُفض الطلب لأسباب أمنية. حدّث الصفحة وحاول مرة أخرى.");toast("تعذّر الحفظ")}
  else if(e&&e.code==="ambiguous"){closeSheet();toast("يوجد أكثر من ديوان بهذا الاسم. سجّل الاعتذار من بطاقة الديوان نفسه.")}
  else if(e&&e.code==="conflict"){setNote(e.reason||"هذا السجل تغيّر من جهاز آخر بعد أن فتحته. أعد تحميل البيانات وراجع التعديل قبل الحفظ.");toast("لم يُحفظ: السجل تغيّر من جهاز آخر")}
  else if(e&&e.code==="duplicate"){toast("لم يُضف: يوجد سجل مشابه")}
  else if(e&&e.code==="maintenance"){setNote(e.reason||"يجري استرجاع نسخة احتياطية الآن. أعد المحاولة بعد دقائق.");toast("الحفظ متوقف مؤقتاً")}
  else if(e&&(e.code==="changed"||e.code==="notfound")){setNote("لم يُحفظ: السجل لم يعد موجوداً أو تغيّر. أعد تحميل البيانات.");toast("لم يُحفظ")}
  else if(e&&e.code==="opconflict"){setNote("لم يُحفظ: تعارض في رقم العملية. أعد المحاولة.");toast("لم يُحفظ")}
  else if(e&&e.code==="locked"){setNote("أُوقف الحفظ مؤقتاً بسبب محاولات رمز خاطئة كثيرة. حاول بعد 15 دقيقة.");toast("الحفظ موقوف مؤقتاً")}
  else if(e&&e.message==="img")toast("تعذّر قراءة الصورة، جرّب صورة أخرى");else if(e&&e.message==="vidtype"){setNote("الفيديو يجب أن يكون بصيغة MP4 أو MOV (فيديو الآيفون).");toast("صيغة الفيديو غير مدعومة")}else if(e&&e.message==="big"){setNote("الفيديو أكبر من "+VIDEO_MAX_MB+" ميغابايت. صوّره بدقة 1080p بدل 4K، أو قصّه، أو ارفعه على يوتيوب أو إنستغرام وألصق الرابط.");toast("الفيديو كبير")}else if(e&&e.message==="vidlong"){setNote("الفيديو مدته "+e.sec+" ثانية، والحد "+e.max+" ثانية. قصّه من تطبيق الصور (Edit) ثم اختره من جديد.");toast("الفيديو أطول من المسموح")}else if(e&&(e.code==="expired"||e.code==="upload")){setNote("تعذّر إكمال رفع الفيديو. تأكد من الاتصال ثم احفظ مرة ثانية؛ الرفع يبدأ من جديد.");toast("تعذّر رفع الفيديو")}else if(e&&e.code==="migrate"){setNote(e.reason);toast("لم يُحفظ")}else if(e&&e.detail){setNote("تعذّر الحفظ. رسالة الجدول: "+e.detail);closeSheet();toast("تعذّر الحفظ، انظر الملاحظة أعلى الصفحة")}
  else if(e&&/Load failed|Failed to fetch|NetworkError/i.test(e.message||"")){setNote("تعذّر الحفظ: لم يصل رد من الجدول. إن كان مع صورة، جرّب صورة أصغر أو أعد نشر الكود.");toast("تعذّر الحفظ")}
  else{setNote("تعذّر الحفظ: "+((e&&(e.code||e.message))||"خطأ غير معروف"));toast("تعذّر الحفظ")}}
$("#adminIn").addEventListener("click",()=>{if(!apiReady()){toast("وضع الإدارة لم يُفعّل بعد");return}$("#pinForm").reset();$("#pinErr").hidden=true;openSheet("دخول الإدارة","p")});
async function openTrash(){const tl=$("#trashList"),lg=$("#logList");tl.replaceChildren(el("div",{class:"empty"},el("strong",{text:"جارٍ التحميل…"})));lg.replaceChildren();openSheet("المحذوفات والسجل","t");
  try{const [t,l]=await Promise.all([api({action:"trash"}),api({action:"log"})]);if(l.pending)toast("عمليات بانتظار التسجيل في السجل: "+l.pending);
    tl.replaceChildren(...(t.items||[]).length?t.items.map(it=>{const b=el("button",{class:"btn sm primary",type:"button"},"استرجاع");
      b.addEventListener("click",async()=>{b.disabled=true;b.textContent="جارٍ الاسترجاع…";try{await api(it.trashId?{action:"restore",trashId:it.trashId}:{action:"restore",trashRow:it.row,expect:it.time});toast("تم الاسترجاع إلى «"+it.sheet+"»");setTimeout(()=>location.reload(),900)}
        catch(err){b.disabled=false;b.textContent="استرجاع";if(err.code==="changed"){toast("تغيّرت القائمة، أعد فتحها");openTrash()}else adminFail(err)}});
      return el("div",{class:"tp-item"},el("div",{},el("b",{text:it.label||"(بدون اسم)"}),el("small",{text:it.sheet+" · حُذف \u2066"+it.time+"\u2069"})),b)}):[el("div",{class:"empty"},el("strong",{text:"لا يوجد شيء محذوف"}))]);
    lg.replaceChildren(...(l.items||[]).length?l.items.map(x=>el("div",{},el("b",{text:x.action}),"  "+x.sheet+" · "+(x.label||"")+" · \u2066"+x.time+"\u2069")):[el("div",{text:"لا توجد عمليات مسجّلة بعد."})])}
  catch(err){if(err.code==="bad"){tl.replaceChildren(el("div",{class:"empty"},el("strong",{text:"هذه الميزة تحتاج تحديث كود الجدول."})));return}tl.replaceChildren();closeSheet();adminFail(err)}}
$("#trashBtn").addEventListener("click",openTrash);
async function openSecurity(){$("#pinChange").reset();$("#pcErr").hidden=true;$("#secInfo").textContent="جارٍ التحميل…";openSheet("الأمان","x");
  try{const j=await api({action:"sessions"});$("#secInfo").textContent="الأجهزة الداخلة الآن بوضع الإدارة: "+j.count+". الجلسة تنتهي بعد 12 ساعة بلا استخدام، وبعد 7 أيام في كل الأحوال."}catch(e){if(e.code==="auth")adminFail(e);else $("#secInfo").textContent=""}}
$("#secBtn").addEventListener("click",openSecurity);
$("#pinChange").addEventListener("submit",async e=>{e.preventDefault();const o=$("#pc-old").value,n=$("#pc-new").value,n2=$("#pc-new2").value;const err=t=>{$("#pcErr").textContent=t;$("#pcErr").hidden=false};
  if(n!==n2)return err("الرمز الجديد وتأكيده غير متطابقين.");if(n.length<10)return err("الرمز الجديد يجب أن يكون 10 خانات على الأقل.");
  const b=$("#pcGo");b.disabled=true;try{await api({action:"changePin",oldPin:o,newPin:n});$("#pinChange").reset();admin.on=false;applyAdmin();closeSheet();toast("تم تغيير الرمز. ادخل بالرمز الجديد");setTimeout(()=>location.reload(),900)}
  catch(x){if(x.code==="pin")err("الرمز الحالي غير صحيح.");else if(x.code==="invalid")err(x.reason||"الرمز الجديد غير مقبول.");else if(x.code==="auth")adminFail(x);else err("تعذّر التغيير"+(x.ref?" (رقم الخطأ "+x.ref+")":"")+".")}finally{b.disabled=false}});
$("#logoutAll").addEventListener("click",async()=>{try{await api({action:"logoutAll"})}catch(e){}admin.on=false;applyAdmin();closeSheet();toast("خرجت كل الأجهزة من وضع الإدارة");setTimeout(()=>location.reload(),700)});
$("#adminOut").addEventListener("click",async()=>{try{await post("/api/logout")}catch(e){}admin.on=false;applyAdmin();toast("تم الخروج من وضع الإدارة");setTimeout(()=>location.reload(),600)});
$("#pinForm").addEventListener("submit",async e=>{e.preventDefault();const pin=$("#pin-in").value.trim();if(!pin)return;const btn=$("#pinGo");btn.disabled=true;
  try{const r=await post("/api/login",{pin});const j=await r.json().catch(()=>({}));$("#pin-in").value="";
    /* a likely duplicate: the admin decides; a confirmed one is saved with the same operation number */
  if(!j.ok&&j.error==="duplicate"&&body.action==="append"&&!body.allowDup&&confirm((j.reason||"يوجد سجل مشابه.")+"\n\nهل تريد إضافته على أي حال؟"))return api(Object.assign({},body,{allowDup:true}));
  if(!j.ok){const err=new Error(j.error||"fail");err.code=j.error;err.retryAfter=j.retryAfter;err.ref=j.ref;throw err}
    admin.on=true;applyAdmin();closeSheet();toast("مرحباً، وضع الإدارة مفعّل");setTimeout(()=>location.reload(),700)}
  catch(err){admin.on=false;const mins=Math.max(1,Math.ceil((err.retryAfter||60)/60));
    $("#pinErr").textContent=err.code==="pin"?"الرمز غير صحيح.":err.code==="wait"?"محاولات خاطئة كثيرة من هذا الاتصال. حاول بعد "+mins+" دقيقة.":err.code==="forbidden"?"رُفض الطلب لأسباب أمنية، حدّث الصفحة.":"تعذّر الاتصال، حاول مرة أخرى"+(err.ref?" (رقم الخطأ "+err.ref+")":"")+".";$("#pinErr").hidden=false}finally{btn.disabled=false}});
/* every card offers a report / correction / removal request by WhatsApp (same channel as requests) */
function reportBtn(section,title){const txt=["⚑ بلاغ أو طلب تعديل أو إزالة – دواوين الوفرة","القسم: "+section,"السجل: "+(title||""),"المطلوب: (رقم خاطئ / تعديل / إزالة) …"].join("\n");
  return el("a",{class:"btn sm ghost report",href:"https://wa.me/"+CONFIG.ownerWhatsApp+"?text="+encodeURIComponent(txt),target:"_blank",rel:"noopener","aria-label":"إبلاغ أو طلب تعديل: "+(title||section)},ic("flag"),"إبلاغ")}
function withReport(fn,sectionOf,titleOf){return function(...a){const c=fn.apply(this,a);try{const acts=c&&c.querySelector&&c.querySelector(".actions");if(acts&&!admin.on)acts.append(reportBtn(sectionOf(...a),titleOf(...a)))}catch(e){}return c}}
const listOf=sheet=>sheet==="events"?state.events:sheet==="ads"?state.ads:sheet==="services"?state.sv:state["dir_"+sheet]||state.diw;
const mapRow=(sheet,r)=>sheet==="events"?rowToEvent(r):sheet==="ads"?rowToAd(r):sheet==="services"?rowToSv(r):rowToDiw(r);
/* sheets the script may create on first use; the script stays generic */
const SHEET_META={ads:{title:"الإعلانات",headers:["العنوان","الجهة","من تاريخ","إلى تاريخ","المكان","الوقت","التفاصيل","رابط","الهاتف","رابط الموقع","صورة","فيديو"],keyCol:1},
  services:{title:"الخدمات",headers:["الاسم","المهنة","الهاتف","يخدم مناطق","ملاحظات","رابط الموقع","صورة"],keyCol:1}};
const meta=sheet=>SHEET_META[sheet]||(DIRS[sheet]?dirMeta(sheet):{});
const renderAll=()=>{renderEvents();renderDiw();renderAds();renderSv();Object.keys(DIRS).forEach(renderDir);if(typeof renderHome==="function")renderHome()};
