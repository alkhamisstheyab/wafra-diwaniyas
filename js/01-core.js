/* دواوين الوفرة – الإعدادات والأدوات المشتركة: التواريخ، والعناصر، والصور، والبحث العربي، وقراءة CSV.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ====== الإعدادات: روابط النشر من Google Sheets ====== */
const CONFIG={
  
  
  ownerWhatsApp:"96560008341",
  
};
/* ===================================================== */
const DAYS=["الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
const $=s=>document.querySelector(s);
const state={events:[],diw:[],filter:"all",tab:"home",loaded:{e:false,d:false},kind:"condolence"};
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
function evStatus(ev){const t=todayStr();if(ev.kind==="dinner"&&ev.startDate){if(inviteOver(ev))return"past";return ev.startDate===t?"now":"soon"}
  const end=ev.endDate||ev.startDate;if(end<t)return"past";if(ev.startDate<=t)return"now";return"soon"}
const itypeOf=ev=>ev.itype||"عشاء";
const inviteWord=t=>/^(ال|ريوق العيد|غداء العيد|عشاء العيد)/.test(t)?t:"ال"+t;
$("#todayLine").textContent=fmtLong.format(kwNow())+(fmtHijri?" · "+fmtHijri.format(kwNow()):"");

const PERIODS=[["fajr","بعد صلاة الفجر"],["am","صباحاً"],["dhuhr","بعد صلاة الظهر"],["asr","بعد صلاة العصر"],["pm","عصراً"],["maghrib","بعد صلاة المغرب"],["isha","بعد صلاة العشاء"]];
const PL=Object.fromEntries(PERIODS);const hasHour=p=>p==="am"||p==="pm";
function fmtSlot(x){if(!x||!x.p)return"";let t=PL[x.p]||"";if(hasHour(x.p)&&x.from)t+=x.to?" من الساعة "+x.from+" إلى "+x.to:" الساعة "+x.from;return t}
const fmtSlots=a=>(a||[]).map(fmtSlot).filter(Boolean).join(" و");

function el(tag,attrs,...kids){const e=document.createElement(tag);if(attrs)for(const k in attrs){if(k==="class")e.className=attrs[k];else if(k==="text")e.textContent=attrs[k];else if(k.startsWith("on"))e.addEventListener(k.slice(2),attrs[k]);else e.setAttribute(k,attrs[k])}for(const c of kids){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(c))}return e}
/* an icon from the sprite in index.html (v1.1): ic("share") */
const SVGNS="http://www.w3.org/2000/svg";
function ic(name,cls){const s=document.createElementNS(SVGNS,"svg");s.setAttribute("class",cls||"ic");s.setAttribute("aria-hidden","true");s.setAttribute("focusable","false");
  const u=document.createElementNS(SVGNS,"use");u.setAttribute("href","#i-"+name);s.append(u);return s}
let toastT;function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)}
async function copy(text,btn){try{await navigator.clipboard.writeText(text);toast("تم النسخ")}catch(e){const ta=el("textarea",{class:"search",readonly:""});ta.value=text;ta.style.minHeight="120px";btn.closest(".actions").after(ta);ta.select();toast("حدّد النص وانسخه يدوياً")}}
function imgUrl(u){u=(u||"").trim();if(!/^https:\/\//i.test(u))return null;
  const m=u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/)||u.match(/googleusercontent\.com\/d\/([\w-]{20,})/)||u.match(/[?&]id=([\w-]{20,})/);
  if(m&&/google(?:usercontent)?\.com/.test(u))return"/img?id="+m[1]+"&w=640";return u}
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
