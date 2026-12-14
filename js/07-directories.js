/* دواوين الوفرة – الأقسام العامة: المطاعم والكافيهات والصيدليات والمساجد والصالونات والعقار، ومواقيت الصلاة.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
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
   {k:"posted",l:"تاريخ الإضافة",t:"auto"},{k:"status",l:"الحالة",t:"status",opts:["متاح","تم التأجير"]},{k:"video",l:"فيديو",t:"video",maxSec:60}],
  heading:x=>(x.type||"عقار")+" للإيجار"+(x.block?" – قطعة "+x.block:""),show:[["rooms","الغرف"],["baths","الحمامات"],["owner","المعلن"]],newest:true},
 offices:{title:"المكاتب العقارية",one:"مكتب",add:"أضف مكتبك",req:"طلب إضافة مكتب عقاري",prefix:"ro",emoji:"🏢",
  fields:[{k:"name",l:"اسم المكتب",req:1},{k:"contact",l:"المسؤول"},{k:"phone",l:"الهاتف",t:"tel",req:1},{k:"services",l:"الخدمات",t:"multi",opts:["تأجير","بيع وشراء","إدارة أملاك","تقييم عقاري"]},
   {k:"address",l:"العنوان"},{k:"map",l:"رابط الموقع",t:"url"},{k:"link",l:"حساب إنستغرام أو رابط",t:"url"},{k:"notes",l:"ملاحظات",t:"area"},{k:"photo",l:"صورة أو شعار",t:"photo"},{k:"video",l:"فيديو",t:"video",maxSec:60}],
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
  if(x.phone)L.push("📞 "+x.phone);if(safeUrl(x.link))L.push(x.link);if(safeUrl(x.video))L.push("🎬 الفيديو: "+x.video);if(safeUrl(x.map))L.push("الموقع: "+x.map);
  L.push("","📲 دليل الوفرة:",SITE+"/#"+D.prefix+"-"+dirKey(key,x));return L.join("\n")}
function dirCard(key,x){const D=DIRS[key];const facts=el("dl",{class:"facts"});
  D.show.forEach(([k,l])=>{if(x[k])facts.append(el("dt",{text:l}),el("dd",{text:x[k]}))});
  const rented=key==="rentals"&&/أجير|مؤجر/.test(x.status||"");
  const head=el("div",{class:"dhead"},D.logo&&x.photo?logoEl({logo:x.photo,name:D.heading(x)}):null,el("div",{class:"js-3922d3"},el("h3",{text:D.heading(x)}),
    el("div",{class:"row js-96ad60"},D.filterK&&x[D.filterK]&&key!=="rentals"?el("span",{class:"chip now",text:x[D.filterK]}):null,D.badge&&D.badge(x)?el("span",{class:"chip now",text:D.badge(x)}):null,rented?el("span",{class:"chip soft",text:"تم التأجير"}):null,
      key==="rentals"&&x.posted?el("span",{class:"chip soft",text:ageText(x.posted)}):null)));
  return el("article",{class:"dcard",id:D.prefix+"-"+dirKey(key,x)},!D.logo?photoEl(x.photo,D.heading(x)):null,head,x.video?videoEl(x.video):null,
    key==="rentals"&&x.rent?el("div",{class:"price",text:x.rent+" د.ك شهرياً"}):null,
    key==="rentals"&&x.details?el("div",{class:"ad-details",text:x.details}):null,facts,x.notes?el("div",{class:"ad-details",text:x.notes}):null,
    x.phone?el("div",{class:"mono js-4df9fc",text:x.phone}):null,
    el("div",{class:"actions"},x.phone?el("a",{class:"btn sm primary call",href:"tel:"+x.phone},ic("phone"),"اتصال"):null,
      x.phone?el("a",{class:"btn sm wa",href:"https://wa.me/"+waNum(x.phone),target:"_blank",rel:"noopener"},ic("whatsapp"),"واتساب"):null,
      safeUrl(x.map)?el("a",{class:"btn sm map",href:x.map,target:"_blank",rel:"noopener"},ic("pin"),"الموقع"):null,
      safeUrl(x.link)?el("a",{class:"btn sm",href:x.link,target:"_blank",rel:"noopener"},"الحساب"):null,
      el("button",{class:"btn sm share",type:"button",onclick:()=>shareText(dirText(key,x),x.photo,D.one+".jpg")},ic("share"),"مشاركة"),
      admin.on&&x._row?el("button",{class:"btn sm ghost edit",type:"button",onclick:()=>openDirForm(key,x)},ic("edit"),"تعديل"):null,
      admin.on&&x._row?el("button",{class:"btn sm ghost",type:"button",onclick:e=>pickMove(e.currentTarget,key,x)},"نقل إلى قسم آخر"):null))}
function renderPrayer(){const box=$("#prayerBox");if(!box)return;const t=todayStr(),p=ptOf(t);const n=kwNow(),now=n.getHours()*60+n.getMinutes();
  const list=[["fajr","الفجر"],["sunrise","الشروق"],["dhuhr","الظهر"],["asr","العصر"],["maghrib","المغرب"],["isha","العشاء"]];
  const next=list.find(([k])=>k!=="sunrise"&&p[k]>now);const fmt=m=>{const h=Math.floor(m/60)%24,mm=m%60;return(h%12||12)+":"+pad(mm)};
  const left=next?p[next[0]]-now:0;const leftTxt=next?(left>=60?Math.floor(left/60)+" س "+(left%60)+" د":left+" دقيقة"):"";
  box.replaceChildren(el("h2",{text:"🕌 مواقيت الصلاة في الوفرة"+(next?" · باقي "+leftTxt+" على "+next[1]:(()=>{const d=new Date(n.getTime()+864e5),iso=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()),l=ptOf(iso).fajr+1440-now;return " · باقي "+(l>=60?Math.floor(l/60)+" س "+(l%60)+" د":l+" دقيقة")+" على الفجر"})())}),
    el("div",{class:"ptimes"},...list.map(([k,l])=>el("div",{class:next&&next[0]===k?"next":""},el("b",{text:fmt(p[k])}),l))),
    el("div",{class:"prow"},el("div",{class:"hijri js-11a508",text:"مواقيت تقريبية لمدينة الوفرة، قد تختلف دقيقة أو دقيقتين عن تقويم الأوقاف."}),
      el("button",{type:"button",class:"btn sm",onclick:e=>sharePrayer(e.currentTarget)},ic("share"),next?"مشاركة مواقيت اليوم":"مشاركة مواقيت الغد")))}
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
      out.append(el("div",{class:"note js-761d3a"},"قائمة مساجد الوفرة السكنية جاهزة (الاسم والموقع). اضغط للإضافة، ثم عدّل أي مسجد لإكمال القطعة والإمام. ",b))}}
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
    if(f.t==="video"){/* admin: upload from the phone or paste a link; visitor: a link, or send the video by WhatsApp after the request */
      box.append(el("div",{class:"field"},el("label",{for:admin.on?"gvfile":id},f.l+" (اختياري، حتى "+f.maxSec+" ثانية)"),
        admin.on?el("input",{id:"gvfile",type:"file",accept:"video/mp4,video/quicktime"}):null,
        Object.assign(el("input",{id,type:"url",dir:"ltr",placeholder:admin.on?"أو الصق رابط فيديو https://...":"رابط فيديو (يوتيوب، إنستغرام، تيك توك) https://..."}),{value:val}),
        !admin.on?el("small",{class:"hint",text:"أو أرسل الفيديو في واتساب بعد إرسال الطلب."}):null));return}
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
  const phIdx=D.fields.findIndex(f=>f.t==="photo"),vIdx=D.fields.findIndex(f=>f.t==="video");
  if(admin.on){const b=$("#g-save");b.disabled=true;try{row[phIdx]=await photoFrom($("#gfile"),row[phIdx]);if(vIdx>=0)row[vIdx]=await videoFrom($("#gvfile"),row[vIdx],D.fields[vIdx].maxSec);
      if(dirEditing){const rec=dirEditing;await api({action:"update",sheet:key,id:rec._id,rowNum:rec._row,expect:rec.raw[0],row,...dirMeta(key)});const rr=row.slice();rr._row=rec._row;rr._id=rec._id;const L=state["dir_"+key];L[L.indexOf(rec)]=rowToDir(key,rr);dirEditing=null;closeSheet();renderDir(key);toast("تم حفظ التعديل")}
      else{const res=await api({action:"append",sheet:key,row,...dirMeta(key)});const rr=row.slice();rr._row=res.row;rr._id=res.id||"";state["dir_"+key].push(rowToDir(key,rr));closeSheet();
        if(moveFrom){const m=moveFrom;moveFrom=null;try{await api({action:"delete",sheet:m.sheet,id:m.rec._id,rowNum:m.rec._row,expect:m.rec.raw[0],...meta(m.sheet)});const L=listOf(m.sheet);L.splice(L.indexOf(m.rec),1);L.forEach(x=>{if(x._row>m.rec._row)x._row--});renderAll();toast("تم النقل إلى "+D.title)}
          catch(err){renderAll();setNote("حُفظ في قسم "+D.title+"، لكن تعذّر حذفه من مكانه السابق. احذفه من هناك بزر «تعديل» ثم «حذف».")}}
        else{renderDir(key);toast("تم الحفظ")}}}
    catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}return}
  showSend(["طلب "+D.req.replace(/^طلب\s*/,"")+" – دواوين الوفرة",""].concat(D.fields.filter(f=>f.t!=="photo"&&f.t!=="auto"&&f.t!=="status").map(f=>f.l+": "+(row[D.fields.indexOf(f)]||""))).concat(["",D.fields.some(f=>f.t==="video")?"يمكنك إرسال الصور وفيديو قصير (حتى 60 ثانية) بعد هذه الرسالة.":"يمكنك إرسال الصور بعد هذه الرسالة."]))});
$("#g-del").addEventListener("click",()=>{$("#g-delConfirm").hidden=false});
$("#g-delNo").addEventListener("click",()=>{$("#g-delConfirm").hidden=true});
$("#g-delYes").addEventListener("click",async()=>{const rec=dirEditing,key=dirCur;if(!rec)return;const b=$("#g-delYes");b.disabled=true;
  try{await api({action:"delete",sheet:key,id:rec._id,rowNum:rec._row,expect:rec.raw[0],...dirMeta(key)});const L=state["dir_"+key];L.splice(L.indexOf(rec),1);L.forEach(x=>{if(x._row>rec._row)x._row--});dirEditing=null;closeSheet();renderDir(key);toast("تم الحذف")}
  catch(err){if(!changedErr(err))adminFail(err)}finally{b.disabled=false}});
Object.keys(DIRS).forEach(key=>{$("#add-"+key).addEventListener("click",()=>openDirForm(key,null));$("#q-"+key).addEventListener("input",()=>renderDir(key))});
document.querySelectorAll("#reSeg button").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("#reSeg button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));$("#re-rentals").hidden=b.dataset.re!=="rentals";$("#re-offices").hidden=b.dataset.re!=="offices"}));
async function saveRow(sheet,row){const res=await api({action:"append",sheet,row,...meta(sheet)});const rr=row.slice();rr._row=res.row;rr._id=res.id||"";
  listOf(sheet).push(mapRow(sheet,rr));closeSheet();renderAll();toast("تم الحفظ، يظهر للجميع خلال دقائق")}
