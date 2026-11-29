/* دواوين الوفرة – منطق الواجهة (كان مضمّناً في index.html، وفُصل لتطبيق سياسة CSP صارمة) */
(function(){
/* ====== الإعدادات: روابط النشر من Google Sheets ====== */
const CONFIG={
  
  
  ownerWhatsApp:"96560008341",
  
};
/* ===================================================== */
const DAYS=["الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
const $=s=>document.querySelector(s);
const state={events:[],diw:[],filter:"all",tab:"events",loaded:{e:false,d:false},kind:"condolence"};
const pad=n=>String(n).padStart(2,"0");
/* Kuwait wall-clock time (UTC+3, no daylight saving), whatever the visitor's phone time zone is */
const kwNow=()=>{const d=new Date();return new Date(d.getTime()+(d.getTimezoneOffset()+180)*60000)};
const todayStr=()=>{const d=kwNow();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const parse=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d,12)};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
let fmtLong,fmtMonth,fmtHijri;
try{fmtLong=new Intl.DateTimeFormat("ar-KW-u-nu-latn",{weekday:"long",day:"numeric",month:"long"});}catch(e){fmtLong={format:d=>d.toDateString()}}
try{fmtMonth=new Intl.DateTimeFormat("ar-KW-u-nu-latn",{month:"long"});}catch(e){fmtMonth={format:d=>d.getMonth()+1}}
try{fmtHijri=new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"long",year:"numeric"});}catch(e){fmtHijri=null}
const hijri=s=>fmtHijri?fmtHijri.format(parse(s)):"";
/* prayer times for Al-Wafra, Kuwait (Fajr 18°, Isha 17.5°, standard Asr); minutes after local midnight */
function prayerTimes(iso){const [Y,M,D]=iso.split("-").map(Number);const lat=28.605,lng=48.02,tz=3;
  const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI,fix=(a,b)=>{a=a-b*Math.floor(a/b);return a<0?a+b:a};
  const sin=x=>Math.sin(rad(x)),cos=x=>Math.cos(rad(x)),tan=x=>Math.tan(rad(x)),asin=x=>deg(Math.asin(x)),acos=x=>deg(Math.acos(Math.max(-1,Math.min(1,x)))),atan2=(y,x)=>deg(Math.atan2(y,x)),acot=x=>deg(Math.atan(1/x));
  let y=Y,m=M;if(m<=2){y-=1;m+=12}const A=Math.floor(y/100),B=2-A+Math.floor(A/4);const jd=Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+D+B-1524.5-lng/(15*24);
  const sun=t=>{const d=jd+t-2451545.0,g=fix(357.529+0.98560028*d,360),q=fix(280.459+0.98564736*d,360),L=fix(q+1.915*sin(g)+0.020*sin(2*g),360),e=23.439-0.00000036*d;
    const RA=atan2(cos(e)*sin(L),cos(L))/15;return{decl:asin(sin(e)*sin(L)),eqt:q/15-fix(RA,24)}};
  const noon=t=>fix(12-sun(t).eqt,24);
  const angleT=(a,t,ccw)=>{const dc=sun(t).decl,T=acos((-sin(a)-sin(dc)*sin(lat))/(cos(dc)*cos(lat)))/15;return noon(t)+(ccw?-T:T)};
  const asrT=t=>{const dc=sun(t).decl;return angleT(-acot(1+tan(Math.abs(lat-dc))),t)};
  const h={fajr:angleT(18,5/24,true),sunrise:angleT(0.833,6/24,true),dhuhr:noon(12/24),asr:asrT(13/24),maghrib:angleT(0.833,18/24),isha:angleT(17.5,18/24)};
  const out={};for(const k in h)out[k]=Math.round((h[k]+tz-lng/15)*60);return out}
const PT_CACHE={};const ptOf=d=>PT_CACHE[d]||(PT_CACHE[d]=prayerTimes(d));
/* a one-time invitation ends when the next prayer after its time begins (minutes after midnight) */
function inviteEndMin(ev){const p=ptOf(ev.startDate);const segs=[ev.menTime,ev.womenTime].join(" و").split(/ و/).map(x=>x.trim()).filter(Boolean);
  if(!segs.length)return 24*60;let end=0;
  for(const g of segs){const to=(toLatin(g).match(/إلى\s+(\d{1,2})/)||[])[1];let e;
    if(/الفجر/.test(g))e=p.dhuhr;else if(/الظهر/.test(g))e=p.asr;else if(/بعد صلاة العصر/.test(g))e=p.maghrib;else if(/المغرب/.test(g))e=p.isha;else if(/العشاء/.test(g))e=24*60;
    else if(/صباح/.test(g))e=to?(+to===12?720:+to*60):p.dhuhr;else if(/عصر|مساء/.test(g))e=to?((+to<12?+to+12:+to)*60):p.maghrib;else e=24*60;end=Math.max(end,e)}
  return end||24*60}
function inviteOver(ev){const t=todayStr();if(ev.startDate<t)return true;if(ev.startDate>t)return false;const n=kwNow();return n.getHours()*60+n.getMinutes()>=inviteEndMin(ev)}
function status(ev){const t=todayStr();if(ev.kind==="dinner"&&ev.startDate){if(inviteOver(ev))return"past";return ev.startDate===t?"now":"soon"}
  const end=ev.endDate||ev.startDate;if(end<t)return"past";if(ev.startDate<=t)return"now";return"soon"}
const itypeOf=ev=>ev.itype||"عشاء";
const inviteWord=t=>/^(ال|ريوق العيد|غداء العيد|عشاء العيد)/.test(t)?t:"ال"+t;
$("#todayLine").textContent=fmtLong.format(kwNow())+(fmtHijri?" · "+fmtHijri.format(kwNow()):"");

const PERIODS=[["fajr","بعد صلاة الفجر"],["am","صباحاً"],["dhuhr","بعد صلاة الظهر"],["asr","بعد صلاة العصر"],["pm","عصراً"],["maghrib","بعد صلاة المغرب"],["isha","بعد صلاة العشاء"]];
const PL=Object.fromEntries(PERIODS);const hasHour=p=>p==="am"||p==="pm";
function fmtSlot(x){if(!x||!x.p)return"";let t=PL[x.p]||"";if(hasHour(x.p)&&x.from)t+=x.to?" من الساعة "+x.from+" إلى "+x.to:" الساعة "+x.from;return t}
const fmtSlots=a=>(a||[]).map(fmtSlot).filter(Boolean).join(" و");

function el(tag,attrs,...kids){const e=document.createElement(tag);if(attrs)for(const k in attrs){if(k==="class")e.className=attrs[k];else if(k==="text")e.textContent=attrs[k];else if(k.startsWith("on"))e.addEventListener(k.slice(2),attrs[k]);else e.setAttribute(k,attrs[k])}for(const c of kids){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(c))}return e}
let toastT;function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)}
async function copy(text,btn){try{await navigator.clipboard.writeText(text);toast("تم النسخ")}catch(e){const ta=el("textarea",{class:"search",readonly:""});ta.value=text;ta.style.minHeight="120px";btn.closest(".actions").after(ta);ta.select();toast("حدّد النص وانسخه يدوياً")}}
function imgUrl(u){u=(u||"").trim();if(!/^https:\/\//i.test(u))return null;
  const m=u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/)||u.match(/[?&]id=([\w-]{20,})/);
  if(m&&/google\.com/.test(u))return"/img?id="+m[1]+"&w=640";return u}
/* the proxy serves published photos only, sized and cached at the edge; anything else falls back to Google once */
function imgFallback(im,u){im.addEventListener("error",()=>{const m=String(im.src).match(/\/img\?id=([\w-]{20,})/);if(m&&!im.dataset.fb){im.dataset.fb="1";im.src="https://drive.google.com/thumbnail?id="+m[1]+"&sz=w640"}else im.remove()})}
function photoEl(u,alt){const src=imgUrl(u);if(!src)return null;const im=el("img",{class:"photo",src,alt,loading:"lazy",decoding:"async",width:"640",height:"480",referrerpolicy:"no-referrer",role:"button",tabindex:"0","aria-label":"تكبير الصورة"});
  imgFallback(im,u);const open=()=>openPhoto(u,alt);im.addEventListener("click",open);im.addEventListener("keydown",e=>{if(e.key==="Enter")open()});return im}
function logoEl(d){const src=imgUrl(d.logo);if(!src)return null;const im=el("img",{class:"dlogo",src:src.replace(/&w=\d+$/,"&w=160"),alt:"شعار "+d.name,loading:"lazy",decoding:"async",width:"52",height:"52",referrerpolicy:"no-referrer"});
  imgFallback(im,d.logo);im.addEventListener("click",()=>openPhoto(d.logo,d.name));return im}
function openPhoto(u,alt){const big=(imgUrl(u)||"").replace(/&w=\d+$/,"&w=1600");const box=$("#lightbox");$("#lbImg").src=big;$("#lbImg").alt=alt||"";
  const orig=/drive\.google\.com/.test(u)?u:big;$("#lbOpen").href=orig;box.hidden=false}
function closePhoto(){$("#lightbox").hidden=true;$("#lbImg").src=""}
const safeUrl=u=>/^https:\/\//i.test(u||"")?u:null;
function setNote(msg){const n=$("#statusNote");n.textContent=msg||"";n.hidden=!msg}

/* ---------- CSV ---------- */
function csv(text){const rows=[];let row=[],f="",q=false;for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===","){row.push(f);f=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(f);rows.push(row);row=[];f=""}else f+=c}
  if(f!==""||row.length){row.push(f);rows.push(row)}return rows.map(r=>r.map(x=>x.trim()))}
const toLatin=s=>String(s||"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d));
function normDate(s){s=toLatin(s).trim();let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);if(m)return m[1]+"-"+pad(m[2])+"-"+pad(m[3]);
  m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);if(m){let a=+m[1],b=+m[2];const[dd,mm]=a>12?[a,b]:b>12?[b,a]:[a,b];if(mm<1||mm>12||dd<1||dd>31)return"";return m[3]+"-"+pad(mm)+"-"+pad(dd)}return""}
const normAr=s=>String(s||"").replace(/[إأآ]/g,"ا");
/* search matching: ignores hamza forms, ta marbuta/ha, alif maqsura/ya, diacritics, tatweel, Arabic digits and case */
const searchKey=s=>toLatin(String(s||"")).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[إأآٱ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/\s+/g," ").trim();
function parseDays(t){t=normAr(t);if(/يومي|كل الايام|طوال الاسبوع/.test(t))return[0,1,2,3,4,5,6];return DAYS.map((d,i)=>t.includes(normAr(d).replace("ال",""))?i:-1).filter(i=>i>=0)}

/* ---------- announcement ---------- */
/* stable short key per event, shared with functions/e/[id].js */
function evKey(start,person){const t=String(start||"")+"|"+String(person||"").trim();let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(36)}
/* share links point to the official site; a preview copy (branch.wafra-diwaniyas.pages.dev) links to itself so it can be tested */
const SITE=/\.wafra-diwaniyas\.pages\.dev$/.test(location.hostname)?location.origin:"https://wafra-diwaniyas.pages.dev";
const evLink=ev=>SITE+"/e/"+(ev._id||evKey(ev.startDate,ev.person));
function driveId(u){const m=String(u||"").match(/(?:\/file\/d\/|[?&]id=)([\w-]{20,})/);return m?m[1]:null}
const dwKey=d=>evKey("dw",d.name);
const dwLink=d=>SITE+"/d/"+(d._id||dwKey(d));
function diwInvite(d){const L=["☕ حياكم ب"+d.name];
  if(d.owner)L.push("صاحب الديوان: "+d.owner);
  const addr=[d.block?"قطعة "+d.block:"",d.street].filter(Boolean).join(" · ");L.push("المكان: مدينة الوفرة السكنية"+(addr?" · "+addr:""));
  if(d.days.length)L.push("أيام الاستقبال: "+(d.days.length===7?"يومياً":[...d.days].sort((a,b)=>a-b).map(i=>DAYS[i]).join("، ")));
  if(d.hours)L.push("الوقت: "+d.hours);
  if(d.paused)L.push("⚠️ الديوان معتذر حالياً عن الاستقبال حتى إشعار آخر");
  else if(d.offDates.length)L.push("⚠️ معتذر يوم "+d.offDates.slice(0,3).map(x=>fmtLong.format(parse(x))).join("، "));
  if(d.phone)L.push("للتواصل: "+d.phone);if(safeUrl(d.mapUrl))L.push("الموقع: "+d.mapUrl);if(d.notes)L.push(d.notes);
  L.push("حيّاكم الله ويا هلا بالجميع 🤍","","📲 التفاصيل في تطبيق دواوين الوفرة:",dwLink(d));return L.join("\n")}
async function shareText(text,photo,fname){const id=driveId(photo);
  if(id&&navigator.canShare){try{const r=await fetch("/img?id="+id);if(r.ok){const blob=await r.blob();const file=new File([blob],fname,{type:blob.type||"image/jpeg"});
      if(navigator.canShare({files:[file]})){await navigator.share({files:[file],text});return}}}catch(e){if(e&&e.name==="AbortError")return}}
  if(navigator.share&&!id){try{await navigator.share({text});return}catch(e){if(e&&e.name==="AbortError")return}}
  location.href="https://wa.me/?text="+encodeURIComponent(text)}
/* short invitations in the owner's own style */
function diwNextDay(d){const t=todayStr();for(let i=0;i<14;i++){const day=addDays(t,i);const wd=parse(day).getDay();
    if((!d.days.length||d.days.includes(wd))&&!d.offDates.includes(day))return i===0?"اليوم":i===1?"غداً":"يوم "+DAYS[wd]}return"اليوم"}
function diwShort(d,mode){const when=diwNextDay(d),time=d.hours?" "+d.hours:"";
  const L=mode==="back"?["السادة رواد "+d.name+" الكرام","","نعاود استقبالكم في ديوانكم "+when+time]:["حياكم "+when+" الديوانية"+time];
  if(d.owner)L.push("","أخوكم",d.owner);if(safeUrl(d.mapUrl))L.push("",d.mapUrl);return L.join("\n")}
const shareDiw=(d,mode)=>shareText(mode==="full"?diwInvite(d):diwShort(d,mode),d.photo||d.logo,"دعوة ديوان.jpg");
function pickDiwShare(btn,d){const box=btn.closest(".actions");const old=box.parentNode.querySelector(".msgpick");if(old){old.remove();return}
  const go=m=>{p.remove();shareDiw(d,m)};
  const p=el("div",{class:"confirm msgpick"},"نوع الدعوة:",
    el("button",{class:"btn sm",type:"button",onclick:()=>go("weekly")},"حياكم ("+diwNextDay(d)+")"),
    el("button",{class:"btn sm",type:"button",onclick:()=>go("back")},"عودة بعد الاعتذار"),
    el("button",{class:"btn sm",type:"button",onclick:()=>go("full")},"التفاصيل كاملة"),
    el("button",{class:"btn sm ghost",type:"button",onclick:()=>p.remove()},"إلغاء"));box.after(p)}
async function shareEvent(ev,mode){return shareText(announce(ev,mode),ev.photo,"دعوة.jpg")}
/* family line and burial text for condolences */
const famPhrase=f=>{f=String(f||"").trim();if(!f)return"";return /^(آل|ال\s|عائلة|أسرة)/.test(f)?f:"عائلة "+f};
const BURIAL_TIMES=["صباحاً","بعد صلاة العصر","بعد صلاة العشاء"],CEMS=["الصليبخات","صبحان","الجهراء"];
const isWaiting=b=>/بانتظار/.test(String(b||""));
function parseBurial(t){t=String(t||"");const m=t.match(/مقبرة\s+([^·]+)/);return{wait:isWaiting(t),date:(toLatin(t).match(/\d{4}-\d{2}-\d{2}/)||[""])[0],time:BURIAL_TIMES.find(x=>t.includes(x))||"",cem:m?m[1].trim():""}}
function prettyBurial(t){if(isWaiting(t))return"الوفاة خارج الكويت، والدفن بعد وصول الجثمان، وسيُعلن موعده لاحقاً";return String(t||"").replace(/\d{4}-\d{2}-\d{2}/,d=>fmtLong.format(parse(d)))}
function whenPhrase(ev){const t=todayStr();
  if(ev.startDate>t){const n=daysBetween(t,ev.startDate);return n===1?"غداً، "+fmtLong.format(parse(ev.startDate)):"يوم "+fmtLong.format(parse(ev.startDate))}
  if(ev.endDate<t)return"";
  if(ev.kind==="condolence")return "";
  return ev.startDate===t?"اليوم":"مستمر حتى "+fmtLong.format(parse(ev.endDate))}
function announce(ev,mode){const L=[];
  if(mode==="remind"){const w=whenPhrase(ev);L.push("🔔 "+(ev.kind==="condolence"?"تذكير بالعزاء":ev.kind==="dinner"?"تذكير بدعوة "+inviteWord(itypeOf(ev)):"تذكير بحفل الزواج")+(w?" — "+w:""),"")}const range=ev.endDate&&ev.endDate!==ev.startDate?("من "+fmtLong.format(parse(ev.startDate))+" إلى "+fmtLong.format(parse(ev.endDate))):fmtLong.format(parse(ev.startDate));
  const who=ev.person+(ev.family&&!ev.person.includes(ev.family)?" "+ev.family:"");
  if(ev.kind==="condolence"){const fp=famPhrase(ev.family);if(fp)L.push("🤲 عزاء "+fp);L.push("انتقل إلى رحمة الله تعالى: "+ev.person);
    if(ev.burial)L.push((isWaiting(ev.burial)?"":"الدفن: ")+prettyBurial(ev.burial));
    if(ev.venue||ev.area)L.push("العزاء للرجال: "+[ev.venue,ev.area].filter(Boolean).join("، "));if(ev.menTime)L.push("الوقت: "+ev.menTime);if(ev.womenVenue||ev.womenTime)L.push("العزاء للنساء: "+[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "))}
  else if(ev.kind==="dinner"){L.push((/قهو/.test(itypeOf(ev))?"☕":"🍽️")+" يتشرف "+who+" بدعوتكم لحضور "+inviteWord(itypeOf(ev))+(ev.reason?" بمناسبة "+ev.reason:""));L.push("المكان: "+[ev.venue,ev.area].filter(Boolean).join("، "));L.push(range+(ev.menTime?" · "+ev.menTime:""));if(ev.womenVenue||ev.womenTime)L.push("النساء: "+[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "))}
  else{L.push("حفل زواج: "+who);L.push("المكان: "+[ev.venue,ev.area].filter(Boolean).join("، "));L.push(range+(ev.menTime?" · الرجال: "+ev.menTime:""));if(ev.womenVenue||ev.womenTime)L.push("النساء: "+[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "))}
  if(ev.contact)L.push("للتواصل: "+ev.contact);if(safeUrl(ev.mapUrl))L.push("الموقع: "+ev.mapUrl);if(ev.notes)L.push(ev.notes);
  L.push(ev.kind==="condolence"?"إنا لله وإنا إليه راجعون":ev.kind==="dinner"?"حيّاكم الله 🤍":"بارك الله لهما وبارك عليهما وجمع بينهما في خير");
  L.push("","📲 التفاصيل في تطبيق دواوين الوفرة:",evLink(ev));return L.join("\n")}

/* ---------- events ---------- */
function eventCard(ev){const st=status(ev);const d=parse(ev.startDate);const isC=ev.kind==="condolence",isD=ev.kind==="dinner";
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
    const go=mode=>{p.remove();act==="copy"?copy(announce(ev,mode),btn):shareEvent(ev,mode)};
    const p=el("div",{class:"confirm msgpick","data-act":act},act==="copy"?"نسخ كـ:":"مشاركة كـ:",
      el("button",{class:"btn sm",type:"button",onclick:()=>go("announce")},"إعلان"),
      st!=="past"?el("button",{class:"btn sm",type:"button",onclick:()=>go("remind")},"🔔 تذكير"):null,
      el("button",{class:"btn sm ghost",type:"button",onclick:()=>p.remove()},"إلغاء"));box.after(p)};
  const actions=el("div",{class:"actions"},el("button",{class:"btn sm",type:"button",onclick:e=>pick(e.currentTarget,"copy")},"نسخ"),
    el("button",{class:"btn sm",type:"button",onclick:e=>pick(e.currentTarget,"share")},"مشاركة واتساب"),
    safeUrl(ev.mapUrl)?el("a",{class:"btn sm",href:ev.mapUrl,target:"_blank",rel:"noopener"},"الموقع"):null,
    admin.on&&ev._row?el("button",{class:"btn sm ghost",onclick:()=>openEventForm(ev)},"تعديل"):null);
  return el("article",{class:"card "+(isC?"k-condolence":isD?"k-dinner":"k-wedding")+(st==="past"?" past":""),id:"ev-"+(ev._id||evKey(ev.startDate,ev.person)),"data-k":"ev-"+evKey(ev.startDate,ev.person)},
    photoEl(ev.photo,ev.person),
    el("div",{class:"datebox"},el("b",{text:String(d.getDate())}),el("span",{text:fmtMonth.format(d)})),
    el("div",{class:"body"},chips,el("h3",{text:(isC?"عزاء المرحوم/ة ":isD?"دعوة "+itypeOf(ev)+": ":"زواج ")+ev.person}),isC?el("div",{class:"verse",text:"إنا لله وإنا إليه راجعون"}):null,isD&&ev.reason?el("div",{class:"reason",text:"بمناسبة "+ev.reason}):null,
      el("div",{class:"hijri",text:hijri(ev.startDate)}),facts,actions))}
function renderEvents(){const out=$("#eventsOut");out.replaceChildren();const t=todayStr(),cut=addDays(t,-14);
  const list=state.events.filter(e=>state.filter==="all"||e.kind===state.filter);
  const now=list.filter(e=>status(e)==="now").sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const soon=list.filter(e=>status(e)==="soon").sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const past=list.filter(e=>e.kind!=="dinner"&&status(e)==="past"&&e.endDate>=cut).sort((a,b)=>b.startDate.localeCompare(a.startDate));
  $("#nEvents").textContent=state.events.filter(e=>status(e)!=="past").length;
  if(!state.loaded.e){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ تحميل المناسبات…"})));return}
  if(!now.length&&!soon.length&&!past.length){out.append(el("div",{class:"empty"},el("strong",{text:state.filter==="wedding"?"لا توجد أفراح مسجّلة":state.filter==="dinner"?"لا توجد دعوات عشاء مسجّلة":state.filter==="condolence"?"لا توجد تعازي مسجّلة":"لا توجد مناسبات حالياً"}),"لإضافة عزاء أو فرح أو دعوة عشاء، اضغط «أرسل مناسبة» وستُضاف بعد المراجعة."));return}
  const group=(title,arr)=>{if(!arr.length)return;out.append(el("div",{class:"group"},el("h2",{text:title}),el("div",{class:"list"},...arr.map(eventCard))))};
  group("اليوم والجارية",now);group("القادمة",soon);group("انتهت خلال الأسبوعين الماضيين",past)}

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
    el("div",{class:"actions"},d.phone?el("button",{class:"btn sm",onclick:e=>copy(d.phone,e.currentTarget)},el("span",{class:"mono",text:d.phone})," · نسخ"):null,
      el("button",{class:"btn sm",type:"button",onclick:e=>pickDiwShare(e.currentTarget,d)},"دعوة واتساب"),
      safeUrl(d.mapUrl)?el("a",{class:"btn sm",href:d.mapUrl,target:"_blank",rel:"noopener"},"الموقع"):null,
      admin.on&&d._row?el("button",{class:"btn sm ghost",onclick:()=>openEdit("diwaniyas",d)},"تعديل"):null,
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

/* ---------- forms ---------- */
const overlay=$("#overlay");
function openSheet(title,form){$("#sheetTitle").textContent=title;const P={e:"#eventForm",d:"#diwForm",f:"#adForm",v:"#svForm",g:"#gForm",o:"#greetPanel",s:"#sendPanel",a:"#apologyForm",p:"#pinForm",i:"#pastePanel",r:"#reviewPanel",t:"#trashPanel",x:"#secPanel"};
  for(const k in P)$(P[k]).hidden=k!==form;overlay.hidden=false;const f={e:"#e-person",d:"#d-name",f:"#a-title",v:"#s-name",p:"#pin-in",i:"#paste-in"}[form];if(f)setTimeout(()=>$(f).focus(),50)}
function closeSheet(){overlay.hidden=true}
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
async function api(body){if(WRITES.has(body.action)&&!body.opId)body.opId=opId();
  let r;for(let i=0;;i++){try{r=await post("/api/admin",body);if(WRITES.has(body.action)&&[502,503,504].includes(r.status)&&i<2){await new Promise(z=>setTimeout(z,2000));continue}break}
    catch(e){if(WRITES.has(body.action)&&i<2){await new Promise(z=>setTimeout(z,2000));continue}throw e}}
  const t=await r.text();let j;try{j=JSON.parse(t)}catch(x){const m=t.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();const err=new Error("server");err.detail=(m.match(/(Exception|Error|خطأ)[^.]{0,140}/)||[m.slice(0,140)])[0];throw err}
  if(!j.ok){const err=new Error(j.error||"fail");err.code=j.error;if(j.detail)err.detail=j.detail;if(j.field)err.field=j.field;if(j.reason)err.reason=j.reason;if(j.ref)err.ref=j.ref;throw err}
  if(j.logWarning)toast("تم الحفظ، لكن تعذّر تسجيل العملية في السجل الآن وسيُسجَّل لاحقاً");else if(j.replayed)toast("كان قد حُفظ من المحاولة السابقة، ولم يتكرر");return j}
function applyAdmin(){const on=!!admin.on;$("#secBtn").hidden=!on;if(on)loadStats();else $("#adminStats").hidden=true;document.querySelectorAll(".admin-only").forEach(x=>x.hidden=!on);$("#adminBar").hidden=!on;$("#adminIn").hidden=on;
  $("#addEvent").textContent=on?"+ إضافة مناسبة":"أرسل مناسبة";$("#addDiw").textContent=on?"+ إضافة ديوان":"أرسل ديوانك";$("#addAd").textContent=on?"+ إضافة إعلان":"أرسل إعلان";$("#addSv").textContent=on?"+ إضافة خدمة":"أضف خدمتك";Object.entries(DIRS).forEach(([k,D])=>{$("#add-"+k).textContent=on?"+ إضافة "+D.one:D.add});$("#s-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";$("#a-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";
  $("#e-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";$("#d-save").textContent=on?"حفظ مباشرة":"متابعة للإرسال";
  const ap=$("#apologyForm button[type=submit]");if(ap)ap.textContent=on?"حفظ مباشرة":"متابعة للإرسال";renderDiw()}
async function loadStats(){const box=$("#adminStats");if(!admin.on){box.hidden=true;return}
  try{const j=await api({action:"stats"});if(!Array.isArray(j.days)){const e=new Error("raw");e.detail="رد الجدول: "+JSON.stringify(j).slice(0,120);throw e}const week=j.days.reduce((a,x)=>a+x.n,0);const today=j.days[j.days.length-1].n;
    const short=d=>{try{return new Intl.DateTimeFormat("ar-KW-u-nu-latn",{weekday:"short"}).format(parse(d))}catch(e){return d.slice(5)}};
    box.replaceChildren("👁️ الزيارات: اليوم "+today+" · آخر 7 أيام "+week+" · الإجمالي "+j.views+" · أجهزة مختلفة "+j.devices,
      el("div",{class:"stat-days"},...j.days.map(x=>el("span",{text:short(x.d)+" "+x.n}))));box.hidden=false}catch(e){if(e&&e.code==="auth"){adminFail(e);return}box.textContent="👁️ العدّاد لا يعمل بعد ("+((e&&(e.code||e.detail||e.message))||"خطأ")+"). تأكد من تحديث كود الجدول ونشر نسخة جديدة.";box.hidden=false}}
function adminFail(e){if(e&&(e.code==="auth"||e.code==="pin")){admin.on=false;applyAdmin();closeSheet();toast("انتهت جلسة الإدارة، ادخل مرة أخرى")}
  else if(e&&e.code==="invalid"){setNote("لم يُحفظ: "+(e.field?"«"+e.field+"» ":"")+(e.reason||"بيانات غير صحيحة")+".");toast("راجع البيانات")}
  else if(e&&(e.code==="filetype"||e.code==="filesize"||e.code==="filecorrupt")){setNote(e.code==="filetype"?"نوع الملف غير مسموح. الصور: JPEG أو PNG أو WebP، والفيديو: MP4.":e.code==="filesize"?"الملف أكبر من المسموح (الصورة 5 ميغابايت، الفيديو 25).":"الملف تالف أو ليس من النوع المذكور.");toast("تعذّر رفع الملف")}
  else if(e&&e.code==="server"){setNote("حدث خطأ في الخادم. رقم الخطأ للمتابعة: "+(e.ref||"غير متوفر"));toast("تعذّر الحفظ")}
  else if(e&&e.code==="forbidden"){setNote("رُفض الطلب لأسباب أمنية. حدّث الصفحة وحاول مرة أخرى.");toast("تعذّر الحفظ")}
  else if(e&&e.code==="ambiguous"){closeSheet();toast("يوجد أكثر من ديوان بهذا الاسم. سجّل الاعتذار من بطاقة الديوان نفسه.")}
  else if(e&&e.code==="locked"){setNote("أُوقف الحفظ مؤقتاً بسبب محاولات رمز خاطئة كثيرة. حاول بعد 15 دقيقة.");toast("الحفظ موقوف مؤقتاً")}
  else if(e&&e.message==="img")toast("تعذّر قراءة الصورة، جرّب صورة أخرى");else if(e&&e.message==="vidtype"){setNote("الفيديو يجب أن يكون بصيغة MP4.");toast("صيغة الفيديو غير مدعومة")}else if(e&&e.message==="big"){setNote("الفيديو أكبر من 25 ميغابايت. اقطع منه جزءاً أقصر، أو ارفعه على يوتيوب أو إنستغرام وألصق الرابط.");toast("الفيديو كبير")}else if(e&&e.detail){setNote("تعذّر الحفظ. رسالة الجدول: "+e.detail);closeSheet();toast("تعذّر الحفظ، انظر الملاحظة أعلى الصفحة")}
  else if(e&&/Load failed|Failed to fetch|NetworkError/i.test(e.message||"")){setNote("تعذّر الحفظ: لم يصل رد من الجدول. إن كان مع صورة، جرّب صورة أصغر أو أعد نشر الكود.");toast("تعذّر الحفظ")}
  else{setNote("تعذّر الحفظ: "+((e&&(e.code||e.message))||"خطأ غير معروف"));toast("تعذّر الحفظ")}}
$("#adminIn").addEventListener("click",()=>{if(!apiReady()){toast("وضع الإدارة لم يُفعّل بعد");return}$("#pinForm").reset();$("#pinErr").hidden=true;openSheet("دخول الإدارة","p")});
async function openTrash(){const tl=$("#trashList"),lg=$("#logList");tl.replaceChildren(el("div",{class:"empty"},el("strong",{text:"جارٍ التحميل…"})));lg.replaceChildren();openSheet("المحذوفات والسجل","t");
  try{const [t,l]=await Promise.all([api({action:"trash"}),api({action:"log"})]);if(l.pending)toast("عمليات بانتظار التسجيل في السجل: "+l.pending);
    tl.replaceChildren(...(t.items||[]).length?t.items.map(it=>{const b=el("button",{class:"btn sm primary",type:"button"},"استرجاع");
      b.addEventListener("click",async()=>{b.disabled=true;b.textContent="جارٍ الاسترجاع…";try{await api({action:"restore",trashRow:it.row,expect:it.time});toast("تم الاسترجاع إلى «"+it.sheet+"»");setTimeout(()=>location.reload(),900)}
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
    if(!j.ok){const err=new Error(j.error||"fail");err.code=j.error;err.retryAfter=j.retryAfter;err.ref=j.ref;throw err}
    admin.on=true;applyAdmin();closeSheet();toast("مرحباً، وضع الإدارة مفعّل");setTimeout(()=>location.reload(),700)}
  catch(err){admin.on=false;const mins=Math.max(1,Math.ceil((err.retryAfter||60)/60));
    $("#pinErr").textContent=err.code==="pin"?"الرمز غير صحيح.":err.code==="wait"?"محاولات خاطئة كثيرة من هذا الاتصال. حاول بعد "+mins+" دقيقة.":err.code==="forbidden"?"رُفض الطلب لأسباب أمنية، حدّث الصفحة.":"تعذّر الاتصال، حاول مرة أخرى"+(err.ref?" (رقم الخطأ "+err.ref+")":"")+".";$("#pinErr").hidden=false}finally{btn.disabled=false}});
/* every card offers a report / correction / removal request by WhatsApp (same channel as requests) */
function reportBtn(section,title){const txt=["⚑ بلاغ أو طلب تعديل أو إزالة – دواوين الوفرة","القسم: "+section,"السجل: "+(title||""),"المطلوب: (رقم خاطئ / تعديل / إزالة) …"].join("\n");
  return el("a",{class:"btn sm ghost report",href:"https://wa.me/"+CONFIG.ownerWhatsApp+"?text="+encodeURIComponent(txt),target:"_blank",rel:"noopener","aria-label":"إبلاغ أو طلب تعديل: "+(title||section)},"⚑ إبلاغ")}
function withReport(fn,sectionOf,titleOf){return function(...a){const c=fn.apply(this,a);try{const acts=c&&c.querySelector&&c.querySelector(".actions");if(acts&&!admin.on)acts.append(reportBtn(sectionOf(...a),titleOf(...a)))}catch(e){}return c}}
eventCard=withReport(eventCard,()=>"المناسبات",ev=>[({condolence:"عزاء",wedding:"فرح",dinner:"دعوة"})[ev.kind],ev.person,ev.family].filter(Boolean).join(" "));
diwCard=withReport(diwCard,()=>"الدواوين",d=>d.name);
adCard=withReport(adCard,()=>"الإعلانات",a=>a.title);
svCard=withReport(svCard,()=>"الخدمات",v=>v.name);
dirCard=withReport(dirCard,k=>DIRS[k].title,(k,x)=>DIRS[k].heading(x));
const listOf=sheet=>sheet==="events"?state.events:sheet==="ads"?state.ads:sheet==="services"?state.sv:state["dir_"+sheet]||state.diw;
const mapRow=(sheet,r)=>sheet==="events"?rowToEvent(r):sheet==="ads"?rowToAd(r):sheet==="services"?rowToSv(r):rowToDiw(r);
/* sheets the script may create on first use; the script stays generic */
const SHEET_META={ads:{title:"الإعلانات",headers:["العنوان","الجهة","من تاريخ","إلى تاريخ","المكان","الوقت","التفاصيل","رابط","الهاتف","رابط الموقع","صورة","فيديو"],keyCol:1},
  services:{title:"الخدمات",headers:["الاسم","المهنة","الهاتف","يخدم مناطق","ملاحظات","رابط الموقع","صورة"],keyCol:1}};
const meta=sheet=>SHEET_META[sheet]||(DIRS[sheet]?dirMeta(sheet):{});
const renderAll=()=>{renderEvents();renderDiw();renderAds();renderSv();Object.keys(DIRS).forEach(renderDir)};

/* ---------- directory sections (restaurants, rentals, real-estate offices) ----------
   One engine: each section lists its columns in sheet order; the sheet is created on first save. */
const tabOfDir=k=>k==="rentals"||k==="offices"?"realestate":k;
const DIRS={
 restaurants:{title:"المطاعم",one:"مطعم",add:"أضف مطعمك",req:"طلب إضافة مطعم",prefix:"rs",emoji:"🍽️",filterK:"type",
  fields:[{k:"name",l:"اسم المطعم",req:1},{k:"type",l:"النوع",t:"select",opts:["مأكولات شعبية","مشويات","مأكولات بحرية","هندي وباكستاني","عربي ولبناني","وجبات سريعة","بيتزا ومعجنات","مخبز وحلويات","أخرى"]},
   {k:"phone",l:"الهاتف",t:"tel"},{k:"delivery",l:"التوصيل",ph:"مثال: طلبات، كيتا، توصيل من المطعم"},{k:"hours",l:"ساعات العمل",ph:"مثال: يومياً من 12 ظهراً إلى 12 ليلاً"},
   {k:"address",l:"العنوان",ph:"قطعة، شارع، مجمع"},{k:"map",l:"رابط الموقع",t:"url"},{k:"link",l:"حساب إنستغرام أو رابط",t:"url"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة أو شعار",t:"photo"}],
  heading:x=>x.name,show:[["hours","ساعات العمل"],["delivery","التوصيل"],["address","العنوان"]],logo:true},
 cafes:{title:"الكافيهات والعصائر",one:"كافيه",add:"أضف كافيهك",req:"طلب إضافة كافيه",prefix:"cf",emoji:"☕",filterK:"type",
  fields:[{k:"name",l:"اسم الكافيه",req:1},{k:"type",l:"النوع",t:"select",opts:["قهوة مختصة","كافيه","كرك وشاي","عصائر وكوكتيل","آيس كريم وحلويات","أخرى"]},
   {k:"phone",l:"الهاتف",t:"tel"},{k:"delivery",l:"التوصيل",ph:"مثال: طلبات، كيتا، توصيل من الكافيه"},{k:"hours",l:"ساعات العمل",ph:"مثال: يومياً من 7 صباحاً إلى 1 ليلاً"},
   {k:"address",l:"العنوان",ph:"قطعة، شارع، مجمع"},{k:"map",l:"رابط الموقع",t:"url"},{k:"link",l:"حساب إنستغرام أو رابط",t:"url"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة أو شعار",t:"photo"}],
  heading:x=>x.name,show:[["hours","ساعات العمل"],["delivery","التوصيل"],["address","العنوان"]],logo:true},
 pharmacies:{title:"الصيدليات",one:"صيدلية",add:"أضف صيدليتك",req:"طلب إضافة صيدلية",prefix:"ph",emoji:"💊",
  fields:[{k:"name",l:"اسم الصيدلية",req:1},{k:"phone",l:"الهاتف",t:"tel"},{k:"hours",l:"ساعات العمل",ph:"مثال: 24 ساعة، أو من 8 صباحاً إلى 12 ليلاً"},{k:"delivery",l:"التوصيل",ph:"مثال: توصيل مجاني داخل الوفرة"},
   {k:"address",l:"العنوان",ph:"قطعة، شارع، مجمع"},{k:"map",l:"رابط الموقع",t:"url"},{k:"link",l:"حساب إنستغرام أو رابط",t:"url"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة أو شعار",t:"photo"}],
  heading:x=>x.name,show:[["hours","ساعات العمل"],["delivery","التوصيل"],["address","العنوان"]],logo:true,badge:x=>/24/.test(toLatin(x.hours))?"24 ساعة":""},
 mosques:{title:"المساجد",one:"مسجد",add:"أضف مسجداً",req:"طلب إضافة مسجد",prefix:"mq",emoji:"🕌",filterK:"type",
  fields:[{k:"name",l:"اسم المسجد",req:1},{k:"type",l:"النوع",t:"select",opts:["جامع (تقام فيه الجمعة)","مسجد"]},{k:"block",l:"القطعة",t:"number"},{k:"imam",l:"الإمام"},
   {k:"services",l:"المرافق والأنشطة",t:"multi",opts:["مصلى نساء","تحفيظ قرآن","دروس ومحاضرات","صلاة العيد","مواقف واسعة"]},{k:"address",l:"العنوان"},{k:"map",l:"رابط الموقع",t:"url"},
   {k:"phone",l:"هاتف (اختياري)",t:"tel"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة المسجد",t:"photo"}],
  heading:x=>x.name,show:[["block","القطعة"],["imam","الإمام"],["services","المرافق"],["address","العنوان"]]},
 salons:{title:"الصالونات",one:"صالون",add:"أضف صالونك",req:"طلب إضافة صالون",prefix:"sl",emoji:"💈",filterK:"type",
  fields:[{k:"name",l:"اسم الصالون",req:1},{k:"type",l:"النوع",t:"select",opts:["صالون رجالي","صالون نسائي","صالون أطفال"]},{k:"phone",l:"الهاتف",t:"tel"},{k:"hours",l:"أوقات العمل",ph:"مثال: من 9 صباحاً إلى 11 ليلاً"},
   {k:"services",l:"الخدمات",t:"multi",opts:["حلاقة","تشذيب اللحية","صبغة","قص وتصفيف","عناية بالبشرة","مكياج","حناء","أظافر","حمام مغربي","خدمة منزلية","حجز مسبق"]},
   {k:"address",l:"العنوان",ph:"قطعة، شارع، مجمع"},{k:"map",l:"رابط الموقع",t:"url"},{k:"link",l:"حساب إنستغرام أو رابط",t:"url"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة أو شعار",t:"photo"}],
  heading:x=>x.name,show:[["hours","أوقات العمل"],["services","الخدمات"],["address","العنوان"]],logo:true},
 rentals:{title:"عقارات للإيجار",one:"عقار",add:"أعلن عن عقار",req:"طلب إعلان عقار للإيجار",prefix:"rn",emoji:"🏠",filterK:"type",
  fields:[{k:"type",l:"نوع العقار",t:"select",req:1,opts:["بيت كامل","دور","شقة","ملحق","محل","أخرى"]},{k:"block",l:"القطعة",t:"number"},{k:"rent",l:"الإيجار الشهري (د.ك)",t:"number"},
   {k:"rooms",l:"عدد الغرف",t:"number"},{k:"baths",l:"عدد الحمامات",t:"number"},{k:"details",l:"التفاصيل",t:"area",ph:"مثال: مدخل خاص، مكيف مركزي، قريب من المسجد"},
   {k:"phone",l:"هاتف المعلن",t:"tel",req:1},{k:"owner",l:"اسم المعلن",ph:"المالك أو المكتب"},{k:"map",l:"رابط الموقع",t:"url"},{k:"photo",l:"صورة العقار",t:"photo"},
   {k:"posted",l:"تاريخ الإضافة",t:"auto"},{k:"status",l:"الحالة",t:"status",opts:["متاح","تم التأجير"]}],
  heading:x=>(x.type||"عقار")+" للإيجار"+(x.block?" – قطعة "+x.block:""),show:[["rooms","الغرف"],["baths","الحمامات"],["owner","المعلن"]],newest:true},
 offices:{title:"المكاتب العقارية",one:"مكتب",add:"أضف مكتبك",req:"طلب إضافة مكتب عقاري",prefix:"ro",emoji:"🏢",
  fields:[{k:"name",l:"اسم المكتب",req:1},{k:"contact",l:"المسؤول"},{k:"phone",l:"الهاتف",t:"tel",req:1},{k:"services",l:"الخدمات",t:"multi",opts:["تأجير","بيع وشراء","إدارة أملاك","تقييم عقاري"]},
   {k:"address",l:"العنوان"},{k:"map",l:"رابط الموقع",t:"url"},{k:"link",l:"حساب إنستغرام أو رابط",t:"url"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة أو شعار",t:"photo"}],
  heading:x=>x.name,show:[["contact","المسؤول"],["services","الخدمات"],["address","العنوان"]],logo:true}};
Object.entries(DIRS).forEach(([key,D])=>{D.key=key;state["dir_"+key]=[];state["dirF_"+key]="all"});
const dirMeta=key=>({title:DIRS[key].title,headers:DIRS[key].fields.map(f=>f.l),keyCol:1});
const dirKey=(key,x)=>evKey(DIRS[key].prefix+(x.phone||""),DIRS[key].heading(x));
function rowToDir(key,r){const D=DIRS[key],x={_row:r._row,_id:r._id,raw:D.fields.map((_,i)=>r[i]||"")};D.fields.forEach((f,i)=>{x[f.k]=String(r[i]||"").trim()});
  x.phone=toLatin(x.phone).replace(/[^\d+]/g,"");x.list=D.fields.find(f=>f.t==="multi")?splitCrafts(x[D.fields.find(f=>f.t==="multi").k]):[];return x}
const dirVisible=(key,x)=>!(key==="rentals"&&/أجير|مؤجر/.test(x.status||"")&&!admin.on);
function dirText(key,x){const D=DIRS[key],L=[D.emoji+" "+D.heading(x)];
  if(key==="rentals"){if(x.rent)L.push("الإيجار: "+x.rent+" د.ك شهرياً");const rb=[x.rooms?x.rooms+" غرف":"",x.baths?x.baths+" حمامات":""].filter(Boolean).join(" · ");if(rb)L.push(rb);if(x.details)L.push(x.details)}
  D.show.forEach(([k,l])=>{if(x[k]&&!(key==="rentals"&&(k==="rooms"||k==="baths")))L.push(l+": "+x[k])});if(x.notes)L.push(x.notes);
  if(x.phone)L.push("📞 "+x.phone);if(safeUrl(x.link))L.push(x.link);if(safeUrl(x.map))L.push("الموقع: "+x.map);
  L.push("","📲 دليل الوفرة:",SITE+"/#"+D.prefix+"-"+dirKey(key,x));return L.join("\n")}
function dirCard(key,x){const D=DIRS[key];const facts=el("dl",{class:"facts"});
  D.show.forEach(([k,l])=>{if(x[k])facts.append(el("dt",{text:l}),el("dd",{text:x[k]}))});
  const rented=key==="rentals"&&/أجير|مؤجر/.test(x.status||"");
  const head=el("div",{class:"dhead"},D.logo&&x.photo?logoEl({logo:x.photo,name:D.heading(x)}):null,el("div",{style:"min-width:0"},el("h3",{text:D.heading(x)}),
    el("div",{class:"row",style:"margin-top:4px"},D.filterK&&x[D.filterK]&&key!=="rentals"?el("span",{class:"chip now",text:x[D.filterK]}):null,D.badge&&D.badge(x)?el("span",{class:"chip now",text:D.badge(x)}):null,rented?el("span",{class:"chip soft",text:"تم التأجير"}):null,
      key==="rentals"&&x.posted?el("span",{class:"chip soft",text:ageText(x.posted)}):null)));
  return el("article",{class:"dcard",id:D.prefix+"-"+dirKey(key,x)},!D.logo?photoEl(x.photo,D.heading(x)):null,head,
    key==="rentals"&&x.rent?el("div",{class:"price",text:x.rent+" د.ك شهرياً"}):null,
    key==="rentals"&&x.details?el("div",{class:"ad-details",text:x.details}):null,facts,x.notes?el("div",{class:"ad-details",text:x.notes}):null,
    x.phone?el("div",{class:"mono",style:"font-size:17px;font-weight:600",text:x.phone}):null,
    el("div",{class:"actions"},x.phone?el("a",{class:"btn sm primary",href:"tel:"+x.phone},"اتصال"):null,
      x.phone?el("a",{class:"btn sm",href:"https://wa.me/"+waNum(x.phone),target:"_blank",rel:"noopener"},"واتساب"):null,
      safeUrl(x.map)?el("a",{class:"btn sm",href:x.map,target:"_blank",rel:"noopener"},"الموقع"):null,
      safeUrl(x.link)?el("a",{class:"btn sm",href:x.link,target:"_blank",rel:"noopener"},"الحساب"):null,
      el("button",{class:"btn sm",type:"button",onclick:()=>shareText(dirText(key,x),x.photo,D.one+".jpg")},"مشاركة"),
      admin.on&&x._row?el("button",{class:"btn sm ghost",type:"button",onclick:()=>openDirForm(key,x)},"تعديل"):null,
      admin.on&&x._row?el("button",{class:"btn sm ghost",type:"button",onclick:e=>pickMove(e.currentTarget,key,x)},"نقل إلى قسم آخر"):null))}
function renderPrayer(){const box=$("#prayerBox");if(!box)return;const t=todayStr(),p=ptOf(t);const n=kwNow(),now=n.getHours()*60+n.getMinutes();
  const list=[["fajr","الفجر"],["sunrise","الشروق"],["dhuhr","الظهر"],["asr","العصر"],["maghrib","المغرب"],["isha","العشاء"]];
  const next=list.find(([k])=>k!=="sunrise"&&p[k]>now);const fmt=m=>{const h=Math.floor(m/60)%24,mm=m%60;return(h%12||12)+":"+pad(mm)};
  const left=next?p[next[0]]-now:0;const leftTxt=next?(left>=60?Math.floor(left/60)+" س "+(left%60)+" د":left+" دقيقة"):"";
  box.replaceChildren(el("h3",{text:"🕌 مواقيت الصلاة في الوفرة"+(next?" · باقي "+leftTxt+" على "+next[1]:(()=>{const d=new Date(n.getTime()+864e5),iso=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()),l=ptOf(iso).fajr+1440-now;return " · باقي "+(l>=60?Math.floor(l/60)+" س "+(l%60)+" د":l+" دقيقة")+" على الفجر"})())}),
    el("div",{class:"ptimes"},...list.map(([k,l])=>el("div",{class:next&&next[0]===k?"next":""},el("b",{text:fmt(p[k])}),l))),
    el("div",{class:"prow"},el("div",{class:"hijri",style:"font-size:11px",text:"مواقيت تقريبية لمدينة الوفرة، قد تختلف دقيقة أو دقيقتين عن تقويم الأوقاف."}),
      el("button",{type:"button",class:"btn sm",onclick:e=>sharePrayer(e.currentTarget)},next?"📤 مشاركة مواقيت اليوم":"📤 مشاركة مواقيت الغد")))}
const PR_LIST=[["fajr","الفجر","🌅"],["sunrise","الشروق","☀️"],["dhuhr","الظهر","🕛"],["asr","العصر","🌤️"],["maghrib","المغرب","🌇"],["isha","العشاء","🌙"]];
const prFmt=m=>{const h=Math.floor(m/60)%24,mm=m%60;return(h%12||12)+":"+pad(mm)};const prAmPm=m=>Math.floor(m/60)%24<12?"ص":"م";
function prayerDay(){const n=kwNow(),now=n.getHours()*60+n.getMinutes(),t=todayStr();return ptOf(t).isha>now?t:addDays(t,1)}
function prayerText(day){const p=ptOf(day),d=parse(day);
  return "🕌 *مواقيت الصلاة في مدينة الوفرة السكنية*\n\n📅 "+DAYS[d.getDay()]+" "+fmtLong.format(d).replace(/^[^،]*،\s*/,"")+" "+d.getFullYear()+"م\n🗓️ "+hijri(day)+"\n\n━━━━━━━━━━\n"+
    PR_LIST.map(([k,l,e])=>e+" *"+l+"* : "+prFmt(p[k])+" "+prAmPm(p[k])).join("\n")+"\n━━━━━━━━━━\n\n﴿حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ﴾"+SIGN}
async function prayerImage(day){const p=ptOf(day),d=parse(day),W=1080,H=1350,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  try{await Promise.all(['700 80px "Reem Kufi"','600 40px "IBM Plex Sans Arabic"'].map(f=>document.fonts.load(f)))}catch(e){}
  const K='"Reem Kufi","IBM Plex Sans Arabic",Tahoma,sans-serif',B='"IBM Plex Sans Arabic",Tahoma,sans-serif';
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#1E5A4C");g.addColorStop(1,"#0F3a31");x.fillStyle=g;x.fillRect(0,0,W,H);
  x.fillStyle="rgba(255,255,255,.05)";for(let i=0;i<W;i+=60){x.beginPath();x.moveTo(i,0);x.lineTo(i+30,30);x.lineTo(i+60,0);x.fill();x.beginPath();x.moveTo(i,H);x.lineTo(i+30,H-30);x.lineTo(i+60,H);x.fill()}
  try{const im=new Image();im.src="icon-192.png";await im.decode();x.save();x.beginPath();x.arc(W/2,150,70,0,7);x.fillStyle="#fff";x.fill();x.clip();x.drawImage(im,W/2-60,90,120,120);x.restore()}catch(e){}
  x.direction="rtl";x.textAlign="center";x.fillStyle="#fff";x.font="700 76px "+K;x.fillText("مواقيت الصلاة",W/2,300);
  x.font="500 38px "+B;x.fillStyle="#CFE5DD";x.fillText("مدينة الوفرة السكنية",W/2,360);
  x.font="600 36px "+B;x.fillStyle="#F3D9A4";x.fillText(DAYS[d.getDay()]+" · "+fmtLong.format(d).replace(/^[^،]*،\s*/,"")+" "+d.getFullYear(),W/2,430);
  x.fillStyle="#CFE5DD";x.font="500 32px "+B;x.fillText(hijri(day),W/2,478);
  const top=525,rh=100,gap=14;PR_LIST.forEach(([k,l],i)=>{const y=top+i*(rh+gap);
    x.fillStyle=k==="sunrise"?"rgba(255,255,255,.08)":"#F7F3E8";x.beginPath();x.roundRect?x.roundRect(90,y,W-180,rh,28):x.rect(90,y,W-180,rh);x.fill();
    const ink=k==="sunrise"?"#E8F1ED":"#163F36";x.fillStyle=ink;x.textAlign="right";x.font="700 50px "+K;x.fillText(l,W-140,y+rh/2+18);
    x.textAlign="left";x.direction="ltr";x.font="600 54px "+B;const t=prFmt(p[k]);x.fillText(t,140,y+rh/2+20);const tw=x.measureText(t).width;
    x.font="500 34px "+B;x.fillStyle=k==="sunrise"?"#CFE5DD":"#6B7F78";x.fillText(prAmPm(p[k]),150+tw,y+rh/2+18);x.direction="rtl"});
  x.textAlign="center";x.fillStyle="#CFE5DD";x.font="500 30px "+B;x.fillText("دواوين الوفرة 🌿",W/2,H-100);x.direction="ltr";x.font="500 28px "+B;x.fillText(SITE.replace(/^https?:\/\//,""),W/2,H-58);
  return new Promise(r=>c.toBlob(r,"image/png"))}
async function sharePrayer(btn){const day=prayerDay(),text=prayerText(day);const old=btn.textContent;btn.disabled=true;btn.textContent="جارٍ التجهيز…";
  try{if(navigator.canShare){const blob=await prayerImage(day);const file=new File([blob],"مواقيت الصلاة "+day+".png",{type:"image/png"});
      if(blob&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text});return}}
    if(navigator.share){await navigator.share({text});return}
    location.href="https://wa.me/?text="+encodeURIComponent(text)}catch(e){if(!(e&&e.name==="AbortError"))location.href="https://wa.me/?text="+encodeURIComponent(text)}
  finally{btn.disabled=false;btn.textContent=old}}
function ageText(d){const n=daysBetween(normDate(d)||todayStr(),todayStr());return n<=0?"أُضيف اليوم":n===1?"أُضيف أمس":"أُضيف قبل "+dayWord(n)}
function renderDir(key){const D=DIRS[key],out=$("#out-"+key);if(!out)return;out.replaceChildren();const all=state["dir_"+key].filter(x=>dirVisible(key,x));
  const nEl=$("#n-"+key);if(nEl)nEl.textContent=tabOfDir(key)===key?all.length:all.length?"("+all.length+")":"";
  if(key==="rentals"||key==="offices"){const t=state.dir_rentals.filter(x=>dirVisible("rentals",x)).length+state.dir_offices.length;$("#n-realestate").textContent=t}
  const chips=$("#chips-"+key);if(D.filterK&&chips){const present=D.fields.find(f=>f.k===D.filterK).opts.filter(o=>all.some(x=>x[D.filterK]===o)).concat([...new Set(all.map(x=>x[D.filterK]))].filter(o=>o&&!D.fields.find(f=>f.k===D.filterK).opts.includes(o)));
    if(state["dirF_"+key]!=="all"&&!present.includes(state["dirF_"+key]))state["dirF_"+key]="all";
    chips.replaceChildren(...["all",...present].map(c=>{const b=el("button",{type:"button","aria-pressed":String(state["dirF_"+key]===c)},c==="all"?"الكل":c);b.addEventListener("click",()=>{state["dirF_"+key]=c;renderDir(key)});return b}));chips.hidden=!present.length}
  if(!state.loaded.v){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ التحميل…"})));return}
  if(key==="mosques"&&admin.on){const have=new Set(all.map(x=>normAr(x.name||"")));const left=MOSQUE_SEED.filter(o=>!have.has(normAr(o.name))).length;
    if(left){const b=el("button",{type:"button",class:"btn primary"},"🕌 إضافة "+left+" مسجداً من خرائط Google دفعة واحدة");b.addEventListener("click",()=>importMosques(b));
      out.append(el("div",{class:"note",style:"margin-bottom:10px"},"قائمة مساجد الوفرة السكنية جاهزة (الاسم والموقع). اضغط للإضافة، ثم عدّل أي مسجد لإكمال القطعة والإمام. ",b))}}
  const q=searchKey($("#q-"+key).value);const F=state["dirF_"+key];
  let list=all.filter(x=>(F==="all"||x[D.filterK]===F)&&(!q||searchKey(D.fields.map(f=>x[f.k]).join(" ")).includes(q)));
  list=D.newest?list.sort((a,b)=>(normDate(b.posted)||"").localeCompare(normDate(a.posted)||"")):list.sort((a,b)=>D.heading(a).localeCompare(D.heading(b),"ar"));
  if(!list.length){out.append(el("div",{class:"empty"},el("strong",{text:all.length?"لا نتائج مطابقة":"لا يوجد شيء مسجّل بعد"}),all.length?"جرّب كلمة أخرى أو اختر «الكل».":"اضغط «"+D.add+"» لإضافة أول "+D.one+"."));return}
  const dT=(F==="all"?D.title:F)+" في مدينة الوفرة السكنية"+(q?" (بحث: "+$("#q-"+key).value.trim()+")":"");
  out.append(listShareBar(dT,D.emoji||"📋",list.map(x=>{const ph=D.fields.find(f=>f.t==="tel"),mp=D.fields.find(f=>f.k==="map");
    return["▪️ *"+D.heading(x)+"*",...(D.show||[]).map(([k,l])=>x[k]?"• "+l+": "+clip(x[k]):""),ph&&x[ph.k]?"📞 "+x[ph.k]:"",mp&&x[mp.k]?"🗺️ "+x[mp.k]:""]})),...list.map(x=>dirCard(key,x)))}
const MOSQUE_SEED=[{"name": "مسجد أبي هريرة", "map": "https://www.google.com/maps/search/?api=1&query=28.608549,48.0146977&query_place_id=ChIJP92l7Btezj8RUB40Vybsf-E", "services": "مواقف واسعة"}, {"name": "مسجد أبو دجانة الأنصاري", "block": "6", "map": "https://www.google.com/maps/search/?api=1&query=28.6002441,48.0279833&query_place_id=ChIJPyGgufxhzj8RAIZQ9zMN0l0", "notes": "تصميم دائري مميز، ومبنى خارجي للوضوء ودورات المياه."}, {"name": "مسجد أحمد سعود الخالد", "map": "https://www.google.com/maps/search/?api=1&query=28.6111162,48.0092786&query_place_id=ChIJ9QK8kQ9ezj8R2IfJ0qNWjJM"}, {"name": "مسجد نورة هادي العجمي", "map": "https://www.google.com/maps/search/?api=1&query=28.6135259,48.0143032&query_place_id=ChIJ2ejy7BBezj8RhglF6wbOfmM", "phone": "94479627"}, {"name": "مسجد التوحيد", "map": "https://www.google.com/maps/search/?api=1&query=28.5954409,48.0084292&query_place_id=ChIJFU3pDgBhzj8Ra6qdFcqRxkk"}, {"name": "مسجد توسعة الوفرة الجديدة (الإمام صالح بن كيسان المدني)", "block": "7", "map": "https://www.google.com/maps/search/?api=1&query=28.5961709,48.0149709&query_place_id=ChIJwW0ZVUthzj8R_AHi1DRA-xc"}, {"name": "مسجد قطعة 7 (قرب فرع الجمعية)", "block": "7", "map": "https://www.google.com/maps/search/?api=1&query=28.5939077,48.0202&query_place_id=ChIJUbVTb71gzj8RCudxFEY_NS0", "phone": "50726222", "notes": "تذكر التقييمات أنه للمرحوم راجس عبيد الدوسري."}, {"name": "مسجد قطعة 5", "block": "5", "map": "https://www.google.com/maps/search/?api=1&query=28.6164433,48.0285556&query_place_id=ChIJpZkfPgBfzj8RcXWxAKA1ju0"}, {"name": "مسجد قطعة 4", "block": "4", "map": "https://www.google.com/maps/search/?api=1&query=28.6030516,48.0096012&query_place_id=ChIJC2Ez5wJezj8RtmY4REznuZM"}, {"name": "مسجد قطعة 4 (شارع 401)", "block": "4", "address": "شارع 401", "map": "https://www.google.com/maps/search/?api=1&query=28.6018902,48.0120131&query_place_id=ChIJ97DfBABfzj8RLwC4tI5Mibo"}, {"name": "مسجد صناعية الوفرة السكنية", "address": "المنطقة الصناعية", "map": "https://www.google.com/maps/search/?api=1&query=28.6031565,48.0392267&query_place_id=ChIJAY5fK8Rhzj8RwMWPE1WWYXQ"}];
async function importMosques(btn){const have=new Set(state.dir_mosques.map(x=>normAr(x.name||"")));const todo=MOSQUE_SEED.filter(o=>!have.has(normAr(o.name)));
  btn.disabled=true;let n=0;for(const o of todo){btn.textContent="جارٍ الإضافة… "+(n+1)+" من "+todo.length;const row=DIRS.mosques.fields.map(f=>o[f.k]||"");
    try{const j=await api({action:"append",sheet:"mosques",row,...dirMeta("mosques")});const rr=row.slice();rr._row=j.row;rr._id=j.id||"";state.dir_mosques.push(rowToDir("mosques",rr));n++}catch(e){toast("توقفت الإضافة: "+(e.detail||e.message));break}}
  renderDir("mosques");if(n)toast("أُضيف "+n+" مسجداً، راجعها وأكمل الناقص")}
/* form */
let dirEditing=null,dirCur=null;
let moveFrom=null;
/* move an ad or a service card into one of the directory sections */
function moveMap(sheet,x,to){
  if(DIRS[sheet]){const o={};DIRS[to].fields.forEach(f=>{if(x[f.k]!=null&&f.k!=="type"&&f.t!=="auto"&&f.t!=="status")o[f.k]=x[f.k]});
    if(to==="rentals"&&!o.details)o.details=[x.name,x.notes].filter(Boolean).join("\n");if(to==="rentals"&&!o.owner)o.owner=x.name||x.contact;return o}
  const shop=t=>t==="restaurants"||t==="cafes"||t==="pharmacies"||t==="mosques"||t==="salons";
  if(sheet==="ads"){const base={name:x.title,phone:x.phone,map:x.mapUrl,link:x.link,photo:x.photo};
    if(shop(to))return Object.assign(base,{hours:x.time,address:x.place,notes:x.details});
    if(to==="offices")return Object.assign(base,{contact:x.org,address:x.place,notes:x.details});
    return{details:[x.title,x.details].filter(Boolean).join("\n"),phone:x.phone,owner:x.org,map:x.mapUrl,photo:x.photo}}
  const base={name:x.name,phone:x.phone,map:x.mapUrl,photo:x.photo};
  if(shop(to)||to==="offices")return Object.assign(base,{address:x.areas,notes:x.notes});
  return{details:x.notes,phone:x.phone,owner:x.name,map:x.mapUrl,photo:x.photo}}

function pickMove(btn,sheet,x){const box=btn.closest(".actions");const old=box.parentNode.querySelector(".msgpick");if(old){old.remove();return}
  const go=to=>{p.remove();location.hash=tabOfDir(to);if(tabOfDir(to)==="realestate")document.querySelector('#reSeg [data-re="'+to+'"]').click();
    openDirForm(to,null,moveMap(sheet,x,to),{sheet,rec:x});toast("راجع البيانات ثم احفظ، ويُحذف من مكانه السابق تلقائياً")};
  const p=el("div",{class:"confirm msgpick"},"نقل إلى:",...["restaurants","cafes","pharmacies","mosques","salons","offices","rentals"].filter(k=>k!==sheet).map(k=>el("button",{class:"btn sm",type:"button",onclick:()=>go(k)},DIRS[k].title)),
    el("button",{class:"btn sm ghost",type:"button",onclick:()=>p.remove()},"إلغاء"));box.after(p)}
function openDirForm(key,rec,prefill,from){const D=DIRS[key];dirCur=key;dirEditing=rec||null;moveFrom=from||null;dupAck=null;const box=$("#gFields");box.replaceChildren();$("#g-dup").hidden=true;$("#g-delConfirm").hidden=true;
  const src=rec||prefill||{};
  D.fields.forEach((f,i)=>{const id="gf-"+f.k,val=src[f.k]||"";
    if(f.t==="auto")return;if(f.t==="status"&&!rec)return;
    if(f.t==="photo"){if(!admin.on)return;box.append(el("div",{class:"field"},el("label",{for:"gfile"},f.l+" (اختياري)"),el("input",{id:"gfile",type:"file",accept:"image/*"}),Object.assign(el("input",{id,type:"url",dir:"ltr",placeholder:"أو الصق رابط صورة https://..."}),{value:val})));return}
    if(f.t==="multi"){const sel=splitCrafts(val);box.append(el("div",{class:"field"},el("span",{class:"lbl"},f.l),el("div",{class:"daypick",id},...f.opts.map((o,j)=>el("label",{},Object.assign(el("input",{type:"checkbox",id:id+"-"+j,value:o}),{checked:sel.includes(o)}),o)))));return}
    let inp;
    if(f.t==="select"||f.t==="status"){inp=el("select",{id},el("option",{value:"",text:"— اختر —"}),...f.opts.map(o=>el("option",{value:o,text:o})));if(val&&!f.opts.includes(val))inp.append(el("option",{value:val,text:val}));inp.value=val||(f.t==="status"?f.opts[0]:"")}
    else if(f.t==="area"){inp=el("textarea",{id,placeholder:f.ph||""});inp.value=val}
    else{inp=el("input",{id,type:f.t==="tel"?"tel":f.t==="url"?"url":"text",inputmode:f.t==="number"?"numeric":f.t==="tel"?"tel":"text",dir:f.t==="tel"||f.t==="url"?"ltr":"auto",placeholder:f.ph||(f.t==="url"?"https://...":"")});inp.value=val}
    if(f.req)inp.required=true;box.append(el("div",{class:"field"},el("label",{for:id},f.l),inp))});
  $("#g-del").hidden=!(rec&&admin.on);$("#g-save").textContent=admin.on?"حفظ مباشرة":"متابعة للإرسال";
  openSheet(rec?"تعديل "+D.one:admin.on?D.one+" جديد":D.add,"g")}
function dirRowFromForm(key){const D=DIRS[key];return D.fields.map(f=>{const g=id=>{const e=document.getElementById(id);return e?e.value.trim():""};
  if(f.t==="multi")return[...document.querySelectorAll("#gf-"+f.k+" input:checked")].map(x=>x.value).join("، ");
  if(f.t==="auto")return dirEditing?(dirEditing[f.k]||todayStr()):todayStr();
  if(f.t==="status")return dirEditing?(g("gf-"+f.k)||"متاح"):"متاح";
  if(f.k==="phone")return toLatin(g("gf-phone")).replace(/[^\d+]/g,"");
  if(f.t==="number")return toLatin(g("gf-"+f.k));return g("gf-"+f.k)})}
$("#gForm").addEventListener("submit",async e=>{e.preventDefault();const key=dirCur,D=DIRS[key];backTo="g";const row=dirRowFromForm(key);
  const pi=D.fields.findIndex(f=>f.k==="phone");if(pi>=0&&row[pi]&&!dupGate(key,row[pi],dirEditing||(moveFrom&&moveFrom.rec),$("#g-dup")))return; /* the card being moved is not a duplicate */
  const phIdx=D.fields.findIndex(f=>f.t==="photo");
  if(admin.on){const b=$("#g-save");b.disabled=true;try{row[phIdx]=await photoFrom($("#gfile"),row[phIdx]);
      if(dirEditing){const rec=dirEditing;await api({action:"update",sheet:key,id:rec._id,rowNum:rec._row,expect:rec.raw[0],row,...dirMeta(key)});const rr=row.slice();rr._row=rec._row;rr._id=rec._id;const L=state["dir_"+key];L[L.indexOf(rec)]=rowToDir(key,rr);dirEditing=null;closeSheet();renderDir(key);toast("تم حفظ التعديل")}
      else{const res=await api({action:"append",sheet:key,row,...dirMeta(key)});const rr=row.slice();rr._row=res.row;rr._id=res.id||"";state["dir_"+key].push(rowToDir(key,rr));closeSheet();
        if(moveFrom){const m=moveFrom;moveFrom=null;try{await api({action:"delete",sheet:m.sheet,id:m.rec._id,rowNum:m.rec._row,expect:m.rec.raw[0],...meta(m.sheet)});const L=listOf(m.sheet);L.splice(L.indexOf(m.rec),1);L.forEach(x=>{if(x._row>m.rec._row)x._row--});renderAll();toast("تم النقل إلى "+D.title)}
          catch(err){renderAll();setNote("حُفظ في قسم "+D.title+"، لكن تعذّر حذفه من مكانه السابق. احذفه من هناك بزر «تعديل» ثم «حذف».")}}
        else{renderDir(key);toast("تم الحفظ")}}}
    catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}return}
  showSend(["طلب "+D.req.replace(/^طلب\s*/,"")+" – دواوين الوفرة",""].concat(D.fields.filter(f=>f.t!=="photo"&&f.t!=="auto"&&f.t!=="status").map(f=>f.l+": "+(row[D.fields.indexOf(f)]||""))).concat(["","يمكنك إرسال الصور بعد هذه الرسالة."]))});
$("#g-del").addEventListener("click",()=>{$("#g-delConfirm").hidden=false});
$("#g-delNo").addEventListener("click",()=>{$("#g-delConfirm").hidden=true});
$("#g-delYes").addEventListener("click",async()=>{const rec=dirEditing,key=dirCur;if(!rec)return;const b=$("#g-delYes");b.disabled=true;
  try{await api({action:"delete",sheet:key,id:rec._id,rowNum:rec._row,expect:rec.raw[0],...dirMeta(key)});const L=state["dir_"+key];L.splice(L.indexOf(rec),1);L.forEach(x=>{if(x._row>rec._row)x._row--});dirEditing=null;closeSheet();renderDir(key);toast("تم الحذف")}
  catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}});
Object.keys(DIRS).forEach(key=>{$("#add-"+key).addEventListener("click",()=>openDirForm(key,null));$("#q-"+key).addEventListener("input",()=>renderDir(key))});
document.querySelectorAll("#reSeg button").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("#reSeg button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));$("#re-rentals").hidden=b.dataset.re!=="rentals";$("#re-offices").hidden=b.dataset.re!=="offices"}));
async function saveRow(sheet,row){const res=await api({action:"append",sheet,row,...meta(sheet)});const rr=row.slice();rr._row=res.row;rr._id=res.id||"";
  listOf(sheet).push(mapRow(sheet,rr));closeSheet();renderAll();toast("تم الحفظ، يظهر للجميع خلال دقائق")}

/* ---------- ads (festivals, offers) ---------- */
const AD_COLS=["العنوان","الجهة","من تاريخ","إلى تاريخ","المكان","الوقت","التفاصيل","رابط","الهاتف","رابط الموقع"];
const AD_TITLE="طلب إضافة إعلان – دواوين الوفرة";
const adKey=a=>evKey("ad"+a.startDate,a.title);
const adLink=a=>SITE+"/a/"+(a._id||adKey(a));
const isPerm=v=>/دائم/.test(String(v||""));
function rowToAd(r){const perm=isPerm(r[3])||isPerm(r[2]);const s=normDate(r[2])||(perm?"2000-01-01":"");let e=perm?"9999-12-31":(normDate(r[3])||s);if(e<s)e=s;
  return{perm,title:r[0]||"",org:r[1]||"",startDate:s,endDate:e,place:r[4]||"",time:r[5]||"",details:r[6]||"",link:r[7]||"",phone:toLatin(r[8]),mapUrl:r[9]||"",photo:r[10]||"",video:r[11]||"",_row:r._row,_id:r._id,raw:Array.from({length:12},(_,k)=>r[k]||"")}}
function daysBetween(a,b){return Math.round((parse(b)-parse(a))/864e5)}
const dayWord=n=>n===2?"يومين":n<=10?n+" أيام":n+" يوماً";
function adWhen(a){if(a.perm)return"إعلان دائم";const t=todayStr();const one=a.startDate===a.endDate;
  const range=one?fmtLong.format(parse(a.startDate)):"من "+fmtLong.format(parse(a.startDate))+" إلى "+fmtLong.format(parse(a.endDate));
  let tail="";if(status(a)==="now"){const left=daysBetween(t,a.endDate);tail=left===0?" · آخر يوم اليوم":left===1?" · ينتهي غداً":" · باقي "+dayWord(left+1)}
  else{const until=daysBetween(t,a.startDate);tail=until===1?" · يبدأ غداً":" · يبدأ بعد "+dayWord(until)}return range+tail}
/* video: YouTube and Drive play inside the card; other sites open in their app */
function videoEl(u){u=String(u||"").trim();if(!safeUrl(u))return null;let m;
  const frame=(src,tall)=>el("div",{class:"vid"+(tall?" tall":"")},el("iframe",{src,loading:"lazy",allow:"autoplay; encrypted-media; picture-in-picture; fullscreen",allowfullscreen:"",referrerpolicy:"strict-origin-when-cross-origin",title:"فيديو"}));
  if((m=u.match(/youtube\.com\/shorts\/([\w-]{6,})/)))return frame("https://www.youtube-nocookie.com/embed/"+m[1],true);
  if((m=u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|live\/))([\w-]{6,})/)))return frame("https://www.youtube-nocookie.com/embed/"+m[1],false);
  if(/drive\.google\.com/.test(u)&&(m=u.match(/(?:\/file\/d\/|[?&]id=)([\w-]{20,})/)))return frame("https://drive.google.com/file/d/"+m[1]+"/preview",false);
  if(/\.(mp4|webm|mov)(\?|$)/i.test(u))return el("div",{class:"vid"},el("video",{src:u,controls:"",preload:"metadata",playsinline:""}));
  return el("a",{class:"btn sm primary",href:u,target:"_blank",rel:"noopener",style:"align-self:flex-start"},"▶️ شاهد الفيديو")}
async function videoFrom(fileInput,urlValue){const f=fileInput&&fileInput.files&&fileInput.files[0];if(!f)return urlValue||"";
  if(f.type&&f.type!=="video/mp4"){throw new Error("vidtype")}
  if(f.size>25*1024*1024){const e=new Error("big");throw e}
  toast("جارٍ رفع الفيديو… قد يستغرق دقيقة، لا تغلق الصفحة");
  const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=()=>rej(new Error("vid"));r.readAsDataURL(f)});
  const r=await api({action:"upload",data,type:"video/mp4"});return r.url}
function adText(a){const L=["📢 "+a.title];if(a.org)L.push("الجهة: "+a.org);if(!a.perm)L.push("📅 "+adWhen(a).replace(/ · .*/,""));
  if(a.time)L.push("🕒 "+a.time);if(a.place)L.push("📍 "+a.place);if(a.details)L.push("",a.details,"");
  if(a.phone)L.push("للتواصل: "+a.phone);if(safeUrl(a.link))L.push(a.link);if(safeUrl(a.video))L.push("🎬 الفيديو: "+a.video);if(safeUrl(a.mapUrl))L.push("الموقع: "+a.mapUrl);
  L.push("","📲 التفاصيل في تطبيق دواوين الوفرة:",adLink(a));return L.join("\n")}
function adCard(a){const st=status(a);const facts=el("dl",{class:"facts"});const add=(k,v,cls)=>{if(!v)return;facts.append(el("dt",{text:k}),el("dd",cls?{class:cls,text:v}:{text:v}))};
  add("الوقت",a.time);add("المكان",a.place);add("التواصل",a.phone,"mono");
  return el("article",{class:"dcard",id:"ad-"+(a._id||adKey(a)),"data-k":"ad-"+adKey(a)},photoEl(a.photo,a.title),videoEl(a.video),
    el("div",{class:"row"},el("span",{class:"chip "+(a.perm||st==="now"?"now":"soon"),text:a.perm?"دائم":st==="now"?"جارٍ الآن":"قادم"}),a.org?el("span",{class:"chip soft",text:a.org}):null),
    el("h3",{text:a.title}),a.perm?null:el("div",{class:"ad-when",text:adWhen(a)}),facts,a.details?el("div",{class:"ad-details",text:a.details}):null,
    el("div",{class:"actions"},el("button",{class:"btn sm",type:"button",onclick:()=>shareText(adText(a),a.photo,"إعلان.jpg")},"مشاركة واتساب"),
      safeUrl(a.link)?el("a",{class:"btn sm",href:a.link,target:"_blank",rel:"noopener"},"الرابط"):null,
      safeUrl(a.mapUrl)?el("a",{class:"btn sm",href:a.mapUrl,target:"_blank",rel:"noopener"},"الموقع"):null,
      admin.on&&a._row?el("button",{class:"btn sm ghost",onclick:()=>openEdit("ads",a)},"تعديل"):null,
      admin.on&&a._row?el("button",{class:"btn sm ghost",type:"button",onclick:e=>pickMove(e.currentTarget,"ads",a)},"نقل إلى قسم آخر"):null))}
function renderAds(){const out=$("#adOut");out.replaceChildren();const list=state.ads.filter(a=>a.perm||status(a)!=="past").sort((x,y)=>x.startDate.localeCompare(y.startDate));
  $("#nAds").textContent=list.length;
  if(!state.loaded.a){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ تحميل الإعلانات…"})));return}
  if(!list.length){out.append(el("div",{class:"empty"},el("strong",{text:"لا توجد إعلانات حالياً"}),"للإعلان عن مهرجان أو عرض، أو عن محل دائم مثل صيدلية أو مطعم، اضغط «أرسل إعلان»."));return}
  const now=list.filter(a=>!a.perm&&status(a)==="now"),soon=list.filter(a=>!a.perm&&status(a)==="soon"),perm=list.filter(a=>a.perm).sort((x,y)=>x.title.localeCompare(y.title,"ar"));
  const group=(t,arr)=>{if(arr.length)out.append(el("div",{class:"group"},el("h2",{text:t}),el("div",{class:"list"},...arr.map(adCard))))};
  group("جارية الآن",now);group("قادمة",soon);group("إعلانات دائمة",perm)}
$("#a-perm").addEventListener("change",syncPerm);
function syncPerm(){const on=$("#a-perm").checked;$("#a-dates").hidden=on;$("#a-start").required=!on}
$("#addAd").addEventListener("click",()=>{$("#adForm").reset();dupAck=null;$("#a-dup").hidden=true;syncPerm();openSheet(admin.on?"إعلان جديد":"أرسل إعلان","f")});
$("#adForm").addEventListener("submit",async e=>{e.preventDefault();backTo="f";const g=f=>$("#a-"+f).value.trim();
  const perm=$("#a-perm").checked;let start=perm?todayStr():g("start"),end=perm?"دائم":(g("end")||start);if(!perm&&end<start)end=start;
  if(g("phone")&&!dupGate("ads",g("phone"),null,$("#a-dup")))return;
  const row=[g("title"),g("org"),start,end,g("place"),g("time"),g("details"),g("link"),g("phone"),g("map")];
  if(admin.on&&state.ads.some(x=>x.title.trim()===row[0]&&(perm?x.perm:x.startDate===start))){closeSheet();setNote("إعلان «"+row[0]+"» مسجّل مسبقاً بنفس التاريخ. لتغييره استخدم زر «تعديل».");toast("الإعلان موجود مسبقاً");return}
  if(admin.on){const b=$("#a-save");b.disabled=true;try{row.push(await photoFrom($("#a-file"),g("photo")),await videoFrom($("#a-vfile"),g("video")));await saveRow("ads",row)}catch(err){adminFail(err)}finally{b.disabled=false}return}
  const ls=linesFor(AD_TITLE,AD_COLS,row);if(g("video"))ls.push("رابط الفيديو: "+g("video"));showSend(ls.concat(["","يمكنك إرسال صورة الإعلان أو الفيديو بعد هذه الرسالة."]))});

function shrink(file,maxSide){return new Promise((res,rej)=>{const url=URL.createObjectURL(file);const im=new Image();
  im.onload=()=>{const max=maxSide||1280;let w=im.naturalWidth,h=im.naturalHeight;const k=Math.min(1,max/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
    const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(im,0,0,w,h);URL.revokeObjectURL(url);
    res(c.toDataURL("image/jpeg",0.8).split(",")[1])};im.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};im.src=url})}
async function photoFrom(fileInput,urlValue){const f=fileInput&&fileInput.files&&fileInput.files[0];if(!f)return urlValue||"";
  toast("جارٍ رفع الصورة…");const data=await shrink(f);const r=await api({action:"upload",data,type:"image/jpeg"});return r.url}
let lastSend="";
function showSend(lines){lastSend=lines.filter(x=>x!=null).join("\n");$("#sendText").textContent=lastSend;$("#sendConsent").checked=false;syncConsent();openSheet("إرسال الطلب","s")}
function syncConsent(){const ok=$("#sendConsent").checked;const L=$("#sendLink");L.setAttribute("aria-disabled",String(!ok));L.classList.toggle("disabled",!ok);
  L.href=ok?"https://wa.me/"+CONFIG.ownerWhatsApp+"?text="+encodeURIComponent(lastSend+"\n\n✅ موافق على نشر بيانات التواصل المرسلة"):"#"}
$("#sendConsent").addEventListener("change",syncConsent);
let backTo="d";
$("#eventForm").addEventListener("submit",async e=>{e.preventDefault();backTo="e";const g=f=>$("#e-"+f).value.trim();
  let start=g("start"),end=g("end");if(state.kind==="condolence")end=addDays(start,2);else if(!end)end=start;if(end<start)end=start;
  const itype=$("#e-itype").value==="other"?g("itypeOther"):g("itype");if(state.kind==="dinner"&&!itype){toast("اختر نوع الدعوة");return}if(state.kind==="dinner")end=start;
  const kindLabel={condolence:"عزاء",wedding:"فرح",dinner:"دعوة "+itype}[state.kind];const reason=state.kind==="dinner"?g("reason"):"";
  let burial="",cem="";
  if(state.kind==="condolence"){if($("#e-b2").checked)burial="بانتظار وصول الجثمان (الوفاة خارج الكويت)";
    else{cem=$("#e-bcem").value==="other"?g("bcemOther"):g("bcem");burial=[g("bdate"),g("btime"),cem?"مقبرة "+cem:""].filter(Boolean).join(" · ")}}
  const atCem=state.kind==="condolence"&&$("#e-mp1").checked;
  const venue=atCem?(cem?"في مقبرة "+cem:"في المقبرة"):g("venue"),area=atCem?"":g("area");
  const old=evEditing;const menT=fmtSlots(readSlots($("#e-menSlots")))||(old?old.menTime:evPrefill.men||""),womenT=fmtSlots(readSlots($("#e-womenSlots")))||(old?old.womenTime:evPrefill.women||"");
  const row=[kindLabel,g("person"),g("family"),start,end,venue,area,menT,g("wvenue"),womenT,g("contact"),g("map"),g("notes")];
  if(admin.on&&state.events.some(x=>x!==old&&x.person.trim()===row[1].trim()&&x.startDate===row[3])){setNote("«"+row[1]+"» مسجّلة مسبقاً بنفس التاريخ "+row[3]+"، فلم أكررها. لتغيير شيء فيها استخدم زر «تعديل» في بطاقتها.");closeSheet();toast("المناسبة موجودة مسبقاً");return}
  if(admin.on){const b=$("#e-save");b.disabled=true;try{row.push(await photoFrom($("#e-file"),g("photo")),reason,burial);
      if(old){await api({action:"update",sheet:"events",id:old._id,rowNum:old._row,expect:old.raw[1],row});const rr=row.slice();rr._row=old._row;rr._id=old._id;const k=state.events.indexOf(old);if(k>=0)state.events[k]=rowToEvent(rr);evEditing=null;closeSheet();renderEvents();toast("تم حفظ التعديل")}
      else await saveRow("events",row)}
    catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}return}
  const lines=linesFor(EV_TITLE,EV_COLS,row);if(reason)lines.push("سبب الدعوة: "+reason);if(burial)lines.push("الدفن: "+burial);showSend(lines)});
$("#diwForm").addEventListener("submit",async e=>{e.preventDefault();backTo="d";const g=f=>$("#d-"+f).value.trim();
  const days=[...document.querySelectorAll("#d-days input:checked")].map(x=>DAYS[Number(x.value)]);
  if(g("phone")&&!dupGate("diwaniyas",g("phone"),null,$("#d-dup")))return;
  const row=[g("name"),g("owner"),g("block"),g("street"),days.length===7?"يومياً":days.join("، "),fmtSlots(readSlots($("#d-slots")))||diwPrefillHours,g("phone"),g("map"),g("notes")];
  if(admin.on){const b=$("#d-save");b.disabled=true;try{row.push("","",await photoFrom($("#d-file"),g("photo")),await photoFrom($("#d-logofile"),""));await saveRow("diwaniyas",row)}catch(err){adminFail(err)}finally{b.disabled=false}return}
  showSend(linesFor(DIW_TITLE,DIW_COLS,row))});
$("#sendCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(lastSend);toast("تم النسخ")}catch(e){const r=document.createRange();r.selectNodeContents($("#sendText"));const s=getSelection();s.removeAllRanges();s.addRange(r);toast("النص محدد، انسخه يدوياً")}});
$("#sendBack").addEventListener("click",()=>openSheet(backTo==="e"?"أرسل مناسبة":backTo==="a"?"اعتذار عن الاستقبال":backTo==="f"?"أرسل إعلان":backTo==="v"?"أضف خدمتك":"أرسل ديوانك",backTo));
$("#sendLink").addEventListener("click",e=>{if(!$("#sendConsent").checked){e.preventDefault();toast("ضع علامة الموافقة أولاً");$("#sendConsent").focus();return}setTimeout(()=>{closeSheet();toast("شكراً، سيُضاف بعد المراجعة")},400)});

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
  if(o.sec===section){msgEl.textContent="هذا الرقم مسجّل مسبقاً باسم "+where+". "+(admin.on?"لإضافة مهنة أو تغيير البيانات، افتح بطاقته واضغط «تعديل».":"لتعديل بياناته أو إضافة مهنة، تواصل معنا على ‎+965 6000 8341.");msgEl.hidden=false;return false}
  if(!admin.on){msgEl.hidden=true;return true}
  const key=section+"|"+phoneKey(phone);if(dupAck===key){msgEl.hidden=true;return true}
  dupAck=key;msgEl.textContent="تنبيه: هذا الرقم مسجّل مسبقاً باسم "+where+". إذا كان صحيحاً اضغط الحفظ مرة أخرى.";msgEl.hidden=false;return false}
function waNum(p){let d=String(p||"").replace(/\D/g,"");if(d.startsWith("00"))d=d.slice(2);if(d.length===8)d="965"+d;return d}
function svText(v){const L=["🛠️ "+v.crafts.join("، ")+": "+v.name,"📞 "+v.phone];if(v.areas)L.push("يخدم: "+v.areas);if(v.notes)L.push(v.notes);
  if(safeUrl(v.mapUrl))L.push("الموقع: "+v.mapUrl);L.push("","📲 دليل خدمات الوفرة:",SITE+"/#sv-"+svKey(v));return L.join("\n")}
function svCard(v){return el("article",{class:"dcard",id:"sv-"+svKey(v)},
    el("div",{class:"dhead"},v.photo?logoEl({logo:v.photo,name:v.name}):null,el("div",{style:"min-width:0"},el("h3",{text:v.name}),el("div",{class:"row",style:"margin-top:4px"},...v.crafts.map(c=>el("span",{class:"chip now",text:c}))))),
    el("div",{class:"mono",style:"font-size:18px;font-weight:600",text:v.phone}),
    v.areas?el("div",{class:"hijri",text:"يخدم: "+v.areas}):null,v.notes?el("div",{class:"ad-details",text:v.notes}):null,
    el("div",{class:"actions"},el("a",{class:"btn sm primary",href:"tel:"+v.phone},"اتصال"),
      el("a",{class:"btn sm",href:"https://wa.me/"+waNum(v.phone),target:"_blank",rel:"noopener"},"واتساب"),
      el("button",{class:"btn sm",type:"button",onclick:e=>copy(v.phone,e.currentTarget)},"نسخ الرقم"),
      el("button",{class:"btn sm",type:"button",onclick:()=>shareText(svText(v),"","")},"مشاركة"),
      safeUrl(v.mapUrl)?el("a",{class:"btn sm",href:v.mapUrl,target:"_blank",rel:"noopener"},"الموقع"):null,
      admin.on&&v._row?el("button",{class:"btn sm ghost",onclick:()=>openSvForm(v)},"تعديل"):null,
      admin.on&&v._row?el("button",{class:"btn sm ghost",type:"button",onclick:e=>pickMove(e.currentTarget,"services",v)},"نقل إلى قسم آخر"):null))}
function listShareBar(title,emoji,blocks){const n=blocks.length;
  const text=emoji+" *"+title+"*\n"+"العدد: "+n+" · من دليل دواوين الوفرة\n\n"+blocks.map(b=>b.filter(Boolean).join("\n")).join("\n\n")+SIGN;
  const b=el("button",{type:"button",class:"btn sm"},"📤 مشاركة القائمة ("+n+") بالواتساب");b.addEventListener("click",()=>shareText(text));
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

/* ---------- read an invitation image (admin) ---------- */
function attachFile(input,file){try{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files}catch(e){}}
const pickDay=t=>{t=normAr(String(t||""));return DAYS.findIndex(d=>t.includes(normAr(d).replace("ال","")))};
$("#readImg").addEventListener("click",()=>{$("#readImgFile").value="";$("#readImgFile").click()});
$("#readImgFile").addEventListener("change",async()=>{const f=$("#readImgFile").files[0];if(!f)return;const btn=$("#readImg");btn.disabled=true;
  const t0=Date.now();const tick=()=>setNote("📷 جارٍ قراءة الصورة… "+Math.round((Date.now()-t0)/1000)+" ثانية. لا تغلق الصفحة، قد تستغرق القراءة حتى دقيقة.");tick();const ticker=setInterval(tick,1000);
  const withTimeout=(pr,ms)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>{const e=new Error("timeout");e.code="timeout";rej(e)},ms))]);
  try{const data=await shrink(f,1280);
    /* the reading service is sometimes busy for a few seconds: retry quietly before giving up */
    const busy=e=>e&&e.code==="ai"&&/demand|overload|unavailable|try again|503|429|exhaust|rate/i.test(e.detail||"");
    let r;for(let i=0;i<4;i++){try{r=await withTimeout(api({action:"extract",data,type:"image/jpeg",today:todayStr()}),100000);break}
      catch(e){if(!busy(e)||i===3)throw e;toast("خدمة القراءة مزدحمة، أعيد المحاولة ("+(i+2)+" من 4)…");await new Promise(z=>setTimeout(z,4000*(i+1)))}}
    let d=r&&r.data;if(Array.isArray(d))d=d[0];if(d&&d.data&&!d.section)d=d.data;d=d||{};const v=k=>String(d[k]==null?"":d[k]).trim();
    clearInterval(ticker);setNote("");
    const fx=(d.fields&&typeof d.fields==="object")?d.fields:{};
    if(!["person","title","name","venue","startDate","phone","details"].some(k=>v(k))&&!Object.values(fx).some(x=>String(x||"").trim())){setNote("قُرئت الصورة لكن لم أجد فيها بيانات واضحة. جرّب صورة الإعلان نفسه بدقة أعلى، بدون قص لأطرافه.");return}
    const sec=d.section;
    if(DIRS[sec]){const D=DIRS[sec],pre={};
      D.fields.forEach(F=>{let x=fx[F.k];if(x==null||x==="")x=F.k==="map"?d.mapUrl:F.k==="address"?(d.area||d.place):d[F.k];if(Array.isArray(x))x=x.join("، ");x=String(x==null?"":x).trim();
        if(F.opts&&F.t==="select"&&x&&!F.opts.includes(x))x=F.opts.find(o=>searchKey(o).includes(searchKey(x))||searchKey(x).includes(searchKey(o)))||"";if(x)pre[F.k]=x});
      if(sec==="rentals"&&!pre.status)pre.status="متاح";
      location.hash=tabOfDir(sec);if(sec==="rentals"||sec==="offices"){const sb=document.querySelector('#reSeg [data-re="'+sec+'"]');if(sb)sb.click()}
      openDirForm(sec,null,pre);setTimeout(()=>{const g=$("#gfile");if(g)attachFile(g,f)},50)}
    else if(sec==="ads"){location.hash="ads";$("#addAd").click();const set=(id,k)=>{$("#a-"+id).value=v(k)};
      set("title","title");set("org","org");set("place","place");set("time","time");set("details","details");set("link","link");set("phone","phone");set("map","mapUrl");
      if(d.permanent){$("#a-perm").checked=true}else{$("#a-start").value=normDate(v("startDate"));$("#a-end").value=normDate(v("endDate"))}syncPerm();attachFile($("#a-file"),f)}
    else if(sec==="diwaniyas"){location.hash="diwaniyas";$("#addDiw").click();["name","owner","block","street","phone","notes"].forEach(k=>{$("#d-"+k).value=v(k)});$("#d-map").value=v("mapUrl");
      (Array.isArray(d.days)?d.days:String(d.days||"").split(/[،,]/)).forEach(x=>{const i=pickDay(x);if(i>=0)$("#dd-"+i).checked=true});
      if(/يومي/.test(String(d.days)))DAYS.forEach((_,i)=>$("#dd-"+i).checked=true);diwPrefillHours=v("hours");attachFile($("#d-file"),f)}
    else if(sec==="services"){location.hash="services";openSvForm(null,{name:v("name"),crafts:Array.isArray(d.crafts)?d.crafts:splitCrafts(v("crafts")),phone:v("phone"),areas:v("areas"),notes:v("notes"),mapUrl:v("mapUrl")});attachFile($("#s-file"),f)}
    else{location.hash="events";openEventForm(null);const k=["condolence","wedding","dinner"].includes(d.kind)?d.kind:"condolence";setKind(k);
      const set=(id,key)=>{$("#e-"+id).value=v(key)};set("person","person");set("family","family");set("wvenue","womenVenue");set("contact","contact");set("map","mapUrl");set("notes","notes");set("reason","reason");
      $("#e-start").value=normDate(v("startDate"))||(k==="condolence"?todayStr():"");$("#e-end").value=normDate(v("endDate"));
      if(k==="condolence"){if(d.burialWaiting)$("#e-b2").checked=true;else{$("#e-bdate").value=normDate(v("burialDate"))||$("#e-start").value;$("#e-btime").value=BURIAL_TIMES.find(x=>v("burialTime").includes(x.replace("صلاة ","")))||"";
          const c=v("cemetery").replace(/^مقبرة\s*/,"");if(c){const hit=CEMS.find(x=>c.includes(x));if(hit)$("#e-bcem").value=hit;else{$("#e-bcem").value="other";$("#e-bcemOther").value=c}}}
        if(d.menAtCemetery)$("#e-mp1").checked=true;else{set("venue","venue");set("area","area")}}
      else{set("venue","venue");set("area","area")}
      evPrefill={men:v("menTime"),women:v("womenTime")};
      if(evPrefill.men||evPrefill.women){$("#e-oldTimes").textContent="الوقت من الصورة: "+[evPrefill.men?"الرجال "+evPrefill.men:"",evPrefill.women?"النساء "+evPrefill.women:""].filter(Boolean).join(" · ")+". اختر وقتاً آخر إذا أردت تغييره.";$("#e-oldTimes").hidden=false}
      syncMenPlace();syncBurial();attachFile($("#e-file"),f)}
    toast("تمت تعبئة البيانات من الصورة. راجعها ثم اضغط حفظ")}
  catch(err){if(err&&err.code==="nokey")setNote("قراءة الصور تحتاج مفتاح Gemini في كود الجدول. أضفه بحسب الخطوات ثم حاول مرة أخرى.");
    else if(err&&err.code==="ai"&&/demand|overload|unavailable|try again|503|429|exhaust|rate/i.test(err.detail||""))setNote("خدمة القراءة من Google مزدحمة حالياً، وأعدت المحاولة 4 مرات. حاول مرة أخرى بعد دقائق، والمشكلة ليست في الصورة.");
    else if(err&&err.code==="ai")setNote("تعذّرت قراءة الصورة: "+(err.detail||"")+". جرّب صورة أوضح.");
    else if(err&&err.code==="timeout")setNote("مرّت أكثر من دقيقة ونصف ولم يصل رد القراءة من Google. حاول مرة أخرى بعد قليل، وأبقِ الشاشة مفتوحة أثناء القراءة.");
    else if(err&&err.code==="pin")adminFail(err);
    else setNote("تعذّرت قراءة الصورة: "+((err&&(err.detail||err.code||err.message))||"خطأ غير معروف")+". صوّر هذه الرسالة وأرسلها لمن يتابع التطبيق.")}
  finally{clearInterval(ticker);btn.disabled=false;$("#readImgFile").value=""}});

/* ---------- official occasions: greeting banner + ready messages ---------- */
let hijriFmt=null;try{hijriFmt=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"numeric",year:"numeric"})}catch(e){}
function hijriOf(d){if(!hijriFmt)return null;const p=hijriFmt.formatToParts(d);const g=t=>Number((p.find(x=>x.type===t)||{}).value);return{d:g("day"),m:g("month"),y:g("year")}}
const SIGN="\n\nدواوين الوفرة 🌿\n"+SITE;
const OFFICIAL=[
 {id:"ramadan",name:"شهر رمضان المبارك",hijri:[9,1],days:3,emoji:"🌙",banner:"مبارك عليكم الشهر",
  msg:()=>"🌙 مبارك عليكم الشهر\n\nبمناسبة حلول شهر رمضان المبارك، نتقدم لأهالي مدينة الوفرة السكنية بأطيب التهاني، سائلين الله أن يتقبل منا ومنكم الصيام والقيام وصالح الأعمال.\n\nوكل عام وأنتم بخير"},
 {id:"fitr",name:"عيد الفطر المبارك",hijri:[10,1],days:3,emoji:"🎉",banner:"عيدكم مبارك، وعساكم من عواده",
  msg:()=>"🎉 عيدكم مبارك\n\nبمناسبة عيد الفطر المبارك، نتقدم لأهالي مدينة الوفرة السكنية بخالص التهاني والتبريكات.\nتقبّل الله منا ومنكم صالح الأعمال، وأعاده علينا وعليكم بالخير واليمن والبركات.\n\nعساكم من عواده"},
 {id:"adha",name:"عيد الأضحى المبارك",hijri:[12,10],days:4,emoji:"🐑",banner:"عيدكم مبارك، وعساكم من عواده",
  msg:()=>"🎉 عيدكم مبارك\n\nبمناسبة عيد الأضحى المبارك، نتقدم لأهالي مدينة الوفرة السكنية بخالص التهاني والتبريكات.\nتقبّل الله منا ومنكم ومن حجاج بيت الله الحرام، وأعاده علينا وعليكم بالخير واليمن والبركات.\n\nعساكم من عواده"},
 {id:"hijri",name:"رأس السنة الهجرية",hijri:[1,1],days:1,emoji:"🌙",banner:"كل عام وأنتم بخير",
  msg:d=>"🌙 كل عام وأنتم بخير\n\nبمناسبة حلول العام الهجري الجديد "+((hijriOf(d)||{}).y||"")+" هـ، نتقدم لأهالي مدينة الوفرة السكنية بأطيب التهاني، سائلين الله أن يجعله عام خير وبركة وأمن وأمان على الكويت وأهلها."},
 {id:"mawlid",name:"ذكرى المولد النبوي الشريف",hijri:[3,12],days:1,emoji:"🕌",banner:"اللهم صلِّ وسلم على نبينا محمد",
  msg:()=>"🕌 بمناسبة ذكرى المولد النبوي الشريف\n\nنتقدم لأهالي مدينة الوفرة السكنية بالتهنئة، سائلين الله أن يعيد هذه الذكرى على الأمة الإسلامية بالخير واليمن والبركات.\n\nاللهم صلِّ وسلم على نبينا محمد"},
 {id:"national",name:"العيد الوطني وعيد التحرير",greg:[2,25],days:2,emoji:"🇰🇼",banner:"كل عام والكويت بخير",
  msg:d=>{const y=d.getFullYear();return"🇰🇼 كل عام والكويت بخير\n\nبمناسبة العيد الوطني الـ "+(y-1961)+" وعيد التحرير الـ "+(y-1991)+"، نرفع أسمى آيات التهاني والتبريكات إلى مقام حضرة صاحب السمو أمير البلاد، وسمو ولي العهد، وإلى الشعب الكويتي الكريم، سائلين الله أن يحفظ الكويت وأهلها من كل مكروه.\n\nدام عزّك يا كويت"}}];
function occStart(o,from){/* first day of the occasion on or after `from`, including a running one */
  for(let i=-(o.days-1);i<=400;i++){const d=new Date(from);d.setHours(12,0,0,0);d.setDate(d.getDate()+i);
    if(o.greg){if(d.getMonth()+1===o.greg[0]&&d.getDate()===o.greg[1])return d}else{const h=hijriOf(d);if(h&&h.m===o.hijri[0]&&h.d===o.hijri[1])return d}}return null}
const isoOf=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
function occList(){const now=kwNow();return OFFICIAL.map(o=>{const st=occStart(o,now);if(!st)return null;const end=new Date(st);end.setDate(end.getDate()+o.days-1);
  return{o,start:isoOf(st),end:isoOf(end),date:st,active:isoOf(st)<=todayStr()&&todayStr()<=isoOf(end)}}).filter(Boolean).sort((a,b)=>a.start.localeCompare(b.start))}
function renderGreetBanner(){const box=$("#greetBanner");const a=occList().find(x=>x.active);if(!a){box.hidden=true;return}
  box.replaceChildren(el("div",{style:"flex:1 1 200px;min-width:0"},el("b",{text:a.o.emoji+" "+a.o.banner}),el("div",{},el("span",{text:"بمناسبة "+a.o.name}))),
    el("button",{class:"btn sm primary",type:"button",onclick:()=>shareText(a.o.msg(a.date)+SIGN,"","")},"مشاركة التهنئة"));box.hidden=false}
$("#greetBtn").addEventListener("click",()=>{const list=$("#greetList");list.replaceChildren(...occList().map((x,i)=>{
    const h=hijriFmt?(()=>{try{return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"long",year:"numeric"}).format(x.date)}catch(e){return""}})():"";
    const ta=el("textarea",{id:"greet-"+i});ta.value=x.o.msg(x.date)+SIGN;
    return el("div",{class:"dcard greet-item"},el("h3",{text:x.o.emoji+" "+x.o.name}),
      el("div",{class:"hijri",text:(x.active?"الآن · ":"")+fmtLong.format(x.date)+(h?" · "+h:"")}),ta,
      el("div",{class:"actions"},el("button",{class:"btn sm",type:"button",onclick:e=>copy(ta.value,e.currentTarget)},"نسخ"),
        el("button",{class:"btn sm primary",type:"button",onclick:()=>shareText(ta.value,"","")},"مشاركة واتساب")))}));
  openSheet("رسائل المناسبات الرسمية","o")});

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

/* ---------- tabs ---------- */
function showTab(t){state.tab=t;["events","diwaniyas","ads","services","restaurants","cafes","pharmacies","mosques","salons","realestate"].forEach(k=>{$("#tab-"+k).setAttribute("aria-selected",String(t===k));$("#view-"+k).hidden=t!==k})}
$("#tab-events").addEventListener("click",()=>{location.hash="events"});$("#tab-restaurants").addEventListener("click",()=>{location.hash="restaurants"});$("#tab-cafes").addEventListener("click",()=>{location.hash="cafes"});$("#tab-pharmacies").addEventListener("click",()=>{location.hash="pharmacies"});$("#tab-mosques").addEventListener("click",()=>{location.hash="mosques"});$("#tab-salons").addEventListener("click",()=>{location.hash="salons"});$("#tab-realestate").addEventListener("click",()=>{location.hash="realestate"});$("#tab-ads").addEventListener("click",()=>{location.hash="ads"});$("#tab-services").addEventListener("click",()=>{location.hash="services"});$("#tab-diwaniyas").addEventListener("click",()=>{location.hash="diwaniyas"});
const fromHash=()=>{const h=location.hash;showTab(/^#(diwaniyas|dw-)/.test(h)?"diwaniyas":/^#(ads|ad-)/.test(h)?"ads":/^#(services|sv-)/.test(h)?"services":/^#(restaurants|rs-)/.test(h)?"restaurants":/^#(cafes|cf-)/.test(h)?"cafes":/^#(pharmacies|ph-)/.test(h)?"pharmacies":/^#(mosques|mq-)/.test(h)?"mosques":/^#(salons|sl-)/.test(h)?"salons":/^#(realestate|rn-|ro-)/.test(h)?"realestate":"events");if(/^#ro-/.test(h))document.querySelector('#reSeg [data-re="offices"]').click();focusEv()};
function focusEv(){const h=location.hash;if(!/^#(ev|dw|ad|sv|rs|cf|ph|mq|sl|rn|ro)-/.test(h))return;const c=document.getElementById(h.slice(1))||document.querySelector('[data-k="'+h.slice(1).replace(/[^\w-]/g,"")+'"]');if(c){c.scrollIntoView({block:"center"});c.classList.add("focus")}}window.addEventListener("hashchange",fromHash);fromHash();
document.querySelectorAll("#view-events .seg button").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.f;document.querySelectorAll("#view-events .seg button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));renderEvents()}));
$("#q").addEventListener("input",renderDiw);$("#openToday").addEventListener("change",renderDiw);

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
const toRows=list=>(list||[]).map(x=>{const r=(x.v||[]).map(v=>String(v==null?"":v).trim());r._row=x.row;r._id=x.id||"";return r}).filter(r=>r.some(Boolean));
const splitData=j=>({diw:toRows(j.diwaniyas),ev:toRows(j.events),ads:toRows(j.ads),sv:toRows(j.services),dirs:Object.fromEntries(Object.keys(DIRS).map(k=>[k,toRows(j[k])])),at:j.at,stale:j.stale});
/* visitors read the filtered public copy through the gateway; admins read the full sheet with row numbers */
async function fetchPublic(){const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),20000);
  try{let q="?t="+Date.now();let wasAdmin=false;try{wasAdmin=localStorage.getItem("wafra-was-admin")==="1"}catch(x){}if(!wasAdmin)q+="&hit=1";try{if(!localStorage.getItem("wafra-seen")){q+="&nv=1";localStorage.setItem("wafra-seen","1")}}catch(x){}
    const r=await fetch("/api/public"+q,{signal:ctl.signal,credentials:"same-origin"});const j=await r.json();if(!j.ok)throw new Error(j.error||"bad");
    /* only public data is kept on the device, to show something if the server is unreachable next time */
    try{localStorage.setItem("wafra-public-cache",JSON.stringify(j))}catch(x){}
    return splitData(j)}finally{clearTimeout(t)}}
/* visitors use the public copy requested at start-up (in parallel with the session check); admins read the full sheet */
async function loadLive(pubP){if(admin.on)return splitData(await api({action:"data"}));return pubP||fetchPublic()}
function cachedPublic(){let j=null;try{j=JSON.parse(localStorage.getItem("wafra-public-cache")||"null")}catch(e){}if(!j||!j.ok)throw new Error("nocache");return splitData(j)}
function useRows(diwRows,evRows){state.diw=diwRows.map(rowToDiw).filter(d=>d.name);
  const bad=[];state.events=evRows.map(r=>{const e=rowToEvent(r);if(!(e.person&&e.startDate))bad.push(e);return e}).filter(e=>e.person&&e.startDate);
  state.badRows=bad}
function useSv(rows){state.sv=(rows||[]).map(rowToSv).filter(v=>v.name&&v.phone)}
function useAds(rows){state.ads=(rows||[]).map(rowToAd).filter(a=>a.title&&a.startDate)}
function adminChecks(){if(!admin.on||!state.badRows||!state.badRows.length)return;const n=$("#statusNote");
  n.replaceChildren("في ورقة المناسبات صفوف لا تظهر في التطبيق لأن الاسم أو التاريخ ناقص أو مكتوب بصيغة غير مفهومة. اضغط على الصف لإصلاحه:",
    el("div",{class:"actions",style:"margin-top:8px"},...state.badRows.map(e=>{const what=!e.person?"الاسم ناقص":"التاريخ ناقص";
      return el("button",{class:"btn sm",type:"button",onclick:()=>{if(!e.startDate)e.startDate="";openEventForm(e)}},"الصف "+e._row+" · "+(e.person||e.raw[0]||"بدون اسم")+" · "+what)})));n.hidden=false}
/* the sheet can be slow to wake up: give it a second try before using the backup copy */
const slowNote=setTimeout(()=>{if(!state.loaded.e)toast("جارٍ تحميل البيانات…")},4000);
const applyData=(d,src)=>{clearTimeout(slowNote);state.src=src;useRows(d.diw,d.ev);useAds(d.ads);useSv(d.sv);Object.keys(DIRS).forEach(k=>{state["dir_"+k]=(d.dirs[k]||[]).map(r=>rowToDir(k,r)).filter(x=>x[DIRS[k].fields[0].k])})};
const markLoaded=()=>{state.loaded.d=state.loaded.e=state.loaded.a=state.loaded.v=true;renderAll()};
/* 1. show the copy saved on this phone at once; 2. fetch the fresh copy and the session together; 3. replace quietly */
try{const d=cachedPublic();applyData(d,"cache");markLoaded();focusEv();
  const age=d.at?Date.now()-Date.parse(d.at.replace(" ","T")+"+03:00"):0;if(age>12*3600e3)setNote("جارٍ تحديث البيانات…")}catch(e){}
const pubP=fetchPublic();pubP.catch(()=>{});
sessionCheck().then(()=>{try{localStorage.setItem("wafra-was-admin",admin.on?"1":"0")}catch(x){}return loadLive(pubP)})
  .catch(e=>{if(e&&e.code==="auth"){admin.on=false;applyAdmin()}return loadLive(pubP)})
  .then(d=>{applyData(d,"live");setNote(d.stale?"تعرض هذه الصفحة آخر نسخة محفوظة لدى الخادم، وقد لا تشمل آخر التحديثات.":"")})
  .catch(()=>{const d=cachedPublic();applyData(d,"cache");setNote("تعذّر الاتصال الآن، فتعرض الصفحة آخر نسخة حُفظت على جهازك"+(d.at?" ("+d.at.slice(0,16)+")":"")+". اسحب للأسفل للمحاولة مرة أخرى.")})
  .catch(()=>setNote("تعذّر تحميل البيانات حالياً، حاول لاحقاً."))
  .finally(()=>{markLoaded();focusEv();adminChecks()}); /* the cards were rebuilt: mark the linked one again */
/* the installed app opens without a connection; updates still arrive on the first visit after they are published */
if("serviceWorker" in navigator&&location.protocol==="https:")window.addEventListener("load",async()=>{try{
  /* after the emergency switch in sw.js, wait a week before looking again */
  const off=await caches.match("/sw-off",{cacheName:"wafra-sw-off"});if(off&&Date.now()-Number(await off.text())<7*864e5)return;if(off)await caches.delete("wafra-sw-off");
  await navigator.serviceWorker.register("/sw.js")}catch(e){}});
setInterval(()=>{renderEvents();renderAds();renderPrayer()},60000);renderPrayer();
})();
