/* دواوين الوفرة – نصوص الإعلان والمشاركة في واتساب وروابط المشاركة.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- announcement ---------- */
/* stable short key per event, shared with functions/e/[id].js */
function evKey(start,person){const t=String(start||"")+"|"+String(person||"").trim();let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(36)}
/* share links point to the official site; a preview copy (branch.wafra-diwaniyas.pages.dev) links to itself so it can be tested */
const SITE=/\.wafra-diwaniyas\.pages\.dev$/.test(location.hostname)?location.origin:"https://wafra-diwaniyas.pages.dev";
const evLink=ev=>SITE+"/e/"+(ev._id||evKey(ev.startDate,ev.person));
function driveId(u){u=String(u||"");if(!/(?:google\.com|googleusercontent\.com)\//.test(u))return null;const m=u.match(/(?:\/file\/d\/|googleusercontent\.com\/d\/|[?&]id=)([\w-]{20,})/);return m?m[1]:null}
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
/* The photo is prepared before the tap that shares it: iPhone allows sharing only straight after a tap, so a photo
   downloaded after the tap made the share fail and the invitation went out without it. Prepared files are kept by photo id. */
const PREP=new Map();
function prepPhoto(photo,fname){const id=driveId(photo);if(!id||!navigator.canShare)return null;
  /* a failed download is forgotten, so the next tap tries again */
  if(!PREP.has(id))PREP.set(id,fetch("/img?id="+id+"&w=1200").then(r=>r.ok?r.blob():null).then(b=>b?new File([b],fname,{type:b.type||"image/jpeg"}):null).catch(()=>null).then(f=>{if(!f)PREP.delete(id);return f}));
  return PREP.get(id)}
async function shareText(text,photo,fname){const id=driveId(photo);
  if(id&&navigator.canShare){const file=await prepPhoto(photo,fname);
    if(file&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],text});return}
      catch(e){if(e&&e.name==="AbortError")return;
        /* the phone refused (usually because the photo took a moment to download after the tap):
           one more tap shares the photo and the text together */
        shareAgain(file,text);return}}}
  if(navigator.share&&!id){try{await navigator.share({text});return}catch(e){if(e&&e.name==="AbortError")return}}
  location.href="https://wa.me/?text="+encodeURIComponent(text)}
function shareAgain(file,text){const old=document.querySelector(".share-again");if(old)old.remove();
  const box=el("div",{class:"confirm share-again"},"الدعوة جاهزة مع الصورة:",
    el("button",{class:"btn sm",type:"button",onclick:async()=>{box.remove();try{await navigator.share({files:[file],text})}catch(e){if(!e||e.name!=="AbortError")location.href="https://wa.me/?text="+encodeURIComponent(text)}}},ic("share"),"إرسال"),
    el("button",{class:"btn sm ghost",type:"button",onclick:()=>box.remove()},"إلغاء"));
  document.body.append(box)}
/* short invitations in the owner's own style */
function diwNextDay(d){const t=todayStr();for(let i=0;i<14;i++){const day=addDays(t,i);const wd=parse(day).getDay();
    if((!d.days.length||d.days.includes(wd))&&!d.offDates.includes(day))return i===0?"اليوم":i===1?"غداً":"يوم "+DAYS[wd]}return"اليوم"}
function diwShort(d,mode){const when=diwNextDay(d),time=d.hours?" "+d.hours:"";
  const L=mode==="back"?["السادة رواد "+d.name+" الكرام","","نعاود استقبالكم في ديوانكم "+when+time]:["حياكم "+when+" الديوانية"+time];
  if(d.owner)L.push("","أخوكم",d.owner);if(safeUrl(d.mapUrl))L.push("",d.mapUrl);return L.join("\n")}
/* the diwan photo, or its logo when the photo is not a Drive file */
const diwPhoto=d=>[d.photo,d.logo].find(driveId)||d.photo||d.logo;
const shareDiw=(d,mode)=>shareText(mode==="full"?diwInvite(d):diwShort(d,mode),diwPhoto(d),"دعوة.jpg");
function pickDiwShare(btn,d){const box=btn.closest(".actions");const old=box.parentNode.querySelector(".msgpick");if(old){old.remove();return}
  prepPhoto(diwPhoto(d),"دعوة.jpg"); /* ready before the tap that shares it (iPhone) */
  const go=m=>{p.remove();shareDiw(d,m)};
  const p=el("div",{class:"confirm msgpick"},"نوع الدعوة:",
    el("button",{class:"btn sm",type:"button",onclick:()=>go("weekly")},"حياكم ("+diwNextDay(d)+")"),
    el("button",{class:"btn sm",type:"button",onclick:()=>go("back")},"عودة بعد الاعتذار"),
    el("button",{class:"btn sm",type:"button",onclick:()=>go("full")},"التفاصيل كاملة"),
    el("button",{class:"btn sm ghost",type:"button",onclick:()=>p.remove()},"إلغاء"));box.after(p)}
async function shareEvent(ev,mode,host){return shareText(announce(ev,mode,host),ev.photo,"دعوة.jpg")}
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
function announce(ev,mode,host){const L=[];host=String(host||"").trim().slice(0,80);
  if(mode==="remind"){const w=whenPhrase(ev);L.push("🔔 "+(ev.kind==="condolence"?"تذكير بالعزاء":ev.kind==="dinner"?"تذكير بدعوة "+inviteWord(itypeOf(ev)):"تذكير بحفل الزواج")+(w?" — "+w:""),"")}const range=ev.endDate&&ev.endDate!==ev.startDate?("من "+fmtLong.format(parse(ev.startDate))+" إلى "+fmtLong.format(parse(ev.endDate))):fmtLong.format(parse(ev.startDate));
  const who=ev.person+(ev.family&&!ev.person.includes(ev.family)?" "+ev.family:"");
  if(ev.kind==="condolence"){const fp=famPhrase(ev.family);if(fp)L.push("🤲 عزاء "+fp);L.push("انتقل إلى رحمة الله تعالى: "+ev.person);
    if(ev.burial)L.push((isWaiting(ev.burial)?"":"الدفن: ")+prettyBurial(ev.burial));
    if(ev.venue||ev.area)L.push("العزاء للرجال: "+[ev.venue,ev.area].filter(Boolean).join("، "));if(ev.menTime)L.push("الوقت: "+ev.menTime);if(ev.womenVenue||ev.womenTime)L.push("العزاء للنساء: "+[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "))}
  else if(ev.kind==="dinner"){L.push((/قهو/.test(itypeOf(ev))?"☕":"🍽️")+" يتشرف "+who+" بدعوتكم لحضور "+inviteWord(itypeOf(ev))+(ev.reason?" بمناسبة "+ev.reason:""));L.push("المكان: "+[ev.venue,ev.area].filter(Boolean).join("، "));L.push(range+(ev.menTime?" · "+ev.menTime:""));if(ev.womenVenue||ev.womenTime)L.push("النساء: "+[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "))}
  else{L.push(host?"💍 يتشرف "+host+" بدعوتكم لحضور حفل زواج "+who:"حفل زواج: "+who);L.push("المكان: "+[ev.venue,ev.area].filter(Boolean).join("، "));L.push(range+(ev.menTime?" · الرجال: "+ev.menTime:""));if(ev.womenVenue||ev.womenTime)L.push("النساء: "+[ev.womenVenue,ev.womenTime].filter(Boolean).join(" · "))}
  if(ev.contact)L.push("للتواصل: "+ev.contact);if(ev.notes)L.push(ev.notes);
  L.push(ev.kind==="condolence"?"إنا لله وإنا إليه راجعون":ev.kind==="dinner"?"حيّاكم الله 🤍":"بارك الله لهما وبارك عليهما وجمع بينهما في خير");
  /* WhatsApp previews the first link only: the occasion's own link (with its photo) before the map */
  L.push("","📲 التفاصيل في تطبيق دواوين الوفرة:",evLink(ev));if(safeUrl(ev.mapUrl))L.push("📍 الموقع: "+ev.mapUrl);return L.join("\n")}
