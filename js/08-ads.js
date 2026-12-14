/* دواوين الوفرة – الإعلانات.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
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
  let tail="";if(evStatus(a)==="now"){const left=daysBetween(t,a.endDate);tail=left===0?" · آخر يوم اليوم":left===1?" · ينتهي غداً":" · باقي "+dayWord(left+1)}
  else{const until=daysBetween(t,a.startDate);tail=until===1?" · يبدأ غداً":" · يبدأ بعد "+dayWord(until)}return range+tail}
/* video: YouTube and Drive play inside the card; other sites open in their app */
function videoEl(u){u=String(u||"").trim();if(!safeUrl(u))return null;let m;
  const frame=(src,tall)=>el("div",{class:"vid"+(tall?" tall":"")},el("iframe",{src,loading:"lazy",allow:"autoplay; encrypted-media; picture-in-picture; fullscreen",allowfullscreen:"",referrerpolicy:"strict-origin-when-cross-origin",title:"فيديو"}));
  if((m=u.match(/youtube\.com\/shorts\/([\w-]{6,})/)))return frame("https://www.youtube-nocookie.com/embed/"+m[1],true);
  if((m=u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|live\/))([\w-]{6,})/)))return frame("https://www.youtube-nocookie.com/embed/"+m[1],false);
  if(/drive\.google\.com/.test(u)&&(m=u.match(/(?:\/file\/d\/|[?&]id=)([\w-]{20,})/)))return frame("https://drive.google.com/file/d/"+m[1]+"/preview",false);
  if(/\.(mp4|webm|mov)(\?|$)/i.test(u))return el("div",{class:"vid"},el("video",{src:u,controls:"",preload:"metadata",playsinline:""}));
  return el("a",{class:"btn sm primary js-c9adc4",href:u,target:"_blank",rel:"noopener"},"▶️ شاهد الفيديو")}
/* video upload: MP4 or MOV (iPhone), up to 150 MB, sent in 4 MB pieces that the server adds to one Drive file.
   maxSec: the longest video allowed (60 for real estate), checked on the phone before anything is sent. */
const VIDEO_MAX_MB=150;
const vidType=f=>f.type==="video/mp4"||f.type==="video/quicktime"?f.type:!f.type&&/\.mov$/i.test(f.name)?"video/quicktime":!f.type&&/\.mp4$/i.test(f.name)?"video/mp4":"";
function videoSeconds(f){return new Promise(res=>{const v=document.createElement("video"),u=URL.createObjectURL(f);let done=false;
  const end=d=>{if(done)return;done=true;URL.revokeObjectURL(u);res(d)};v.preload="metadata";v.muted=true;
  v.onloadedmetadata=()=>end(v.duration);v.onerror=()=>end(NaN);setTimeout(()=>end(NaN),10000);v.src=u})}
const b64Of=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]||"");r.onerror=()=>rej(new Error("vid"));r.readAsDataURL(blob)});
async function videoFrom(fileInput,urlValue,maxSec){const f=fileInput&&fileInput.files&&fileInput.files[0];if(!f)return urlValue||"";
  const type=vidType(f);if(!type)throw new Error("vidtype");
  if(f.size>VIDEO_MAX_MB*1024*1024)throw new Error("big");
  if(maxSec){const d=await videoSeconds(f);if(d>maxSec+1)throw Object.assign(new Error("vidlong"),{sec:Math.round(d),max:maxSec})}
  toast("جارٍ تجهيز رفع الفيديو… لا تغلق الصفحة");
  const st=await api({action:"vstart",type,size:f.size});let off=0;
  for(let tries=0;;){toast("جارٍ رفع الفيديو "+Math.floor(off*100/f.size)+"٪ … لا تغلق الصفحة");
    let r;try{r=await api({action:"vchunk",up:st.up,offset:off,data:await b64Of(f.slice(off,Math.min(off+st.chunk,f.size)))})}
    catch(e){if(e&&e.code==="offset"&&typeof e.got==="number"){off=e.got;continue}
      if(++tries<=3&&!(e&&e.code)){await new Promise(z=>setTimeout(z,2000*tries));continue} throw e}
    if(r.done){toast("اكتمل رفع الفيديو");return r.url}off=r.got;tries=0}}
function adText(a){const L=["📢 "+a.title];if(a.org)L.push("الجهة: "+a.org);if(!a.perm)L.push("📅 "+adWhen(a).replace(/ · .*/,""));
  if(a.time)L.push("🕒 "+a.time);if(a.place)L.push("📍 "+a.place);if(a.details)L.push("",a.details,"");
  if(a.phone)L.push("للتواصل: "+a.phone);if(safeUrl(a.link))L.push(a.link);if(safeUrl(a.video))L.push("🎬 الفيديو: "+a.video);if(safeUrl(a.mapUrl))L.push("الموقع: "+a.mapUrl);
  L.push("","📲 التفاصيل في تطبيق دواوين الوفرة:",adLink(a));return L.join("\n")}
function adCard(a){const st=evStatus(a);const facts=el("dl",{class:"facts"});const add=(k,v,cls)=>{if(!v)return;facts.append(el("dt",{text:k}),el("dd",cls?{class:cls,text:v}:{text:v}))};
  add("الوقت",a.time);add("المكان",a.place);add("التواصل",a.phone,"mono");
  return el("article",{class:"dcard",id:"ad-"+(a._id||adKey(a)),"data-k":"ad-"+adKey(a)},photoEl(a.photo,a.title),videoEl(a.video),
    el("div",{class:"row"},el("span",{class:"chip "+(a.perm||st==="now"?"now":"soon"),text:a.perm?"دائم":st==="now"?"جارٍ الآن":"قادم"}),a.org?el("span",{class:"chip soft",text:a.org}):null),
    el("h3",{text:a.title}),a.perm?null:el("div",{class:"ad-when",text:adWhen(a)}),facts,a.details?el("div",{class:"ad-details",text:a.details}):null,
    el("div",{class:"actions"},el("button",{class:"btn sm share",type:"button",onclick:()=>shareText(adText(a),a.photo,"إعلان.jpg")},ic("whatsapp"),"مشاركة واتساب"),
      safeUrl(a.link)?el("a",{class:"btn sm",href:a.link,target:"_blank",rel:"noopener"},"الرابط"):null,
      safeUrl(a.mapUrl)?el("a",{class:"btn sm map",href:a.mapUrl,target:"_blank",rel:"noopener"},ic("pin"),"الموقع"):null,
      admin.on&&a._row?el("button",{class:"btn sm ghost edit",onclick:()=>openEdit("ads",a)},ic("edit"),"تعديل"):null,
      admin.on&&a._row?el("button",{class:"btn sm ghost",type:"button",onclick:e=>pickMove(e.currentTarget,"ads",a)},"نقل إلى قسم آخر"):null))}
function renderAds(){const out=$("#adOut");out.replaceChildren();const list=state.ads.filter(a=>a.perm||evStatus(a)!=="past").sort((x,y)=>x.startDate.localeCompare(y.startDate));
  $("#nAds").textContent=list.length;
  if(!state.loaded.a){out.append(el("div",{class:"empty"},el("strong",{text:"جارٍ تحميل الإعلانات…"})));return}
  if(!list.length){out.append(el("div",{class:"empty"},el("strong",{text:"لا توجد إعلانات حالياً"}),"للإعلان عن مهرجان أو عرض، أو عن محل دائم مثل صيدلية أو مطعم، اضغط «أرسل إعلان»."));return}
  const now=list.filter(a=>!a.perm&&evStatus(a)==="now"),soon=list.filter(a=>!a.perm&&evStatus(a)==="soon"),perm=list.filter(a=>a.perm).sort((x,y)=>x.title.localeCompare(y.title,"ar"));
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
