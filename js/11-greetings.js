/* دواوين الوفرة – المناسبات الرسمية: شريط التهنئة والرسائل الجاهزة.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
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
  box.replaceChildren(el("div",{class:"js-b06769"},el("b",{text:a.o.emoji+" "+a.o.banner}),el("div",{},el("span",{text:"بمناسبة "+a.o.name}))),
    el("button",{class:"btn sm primary",type:"button",onclick:()=>shareText(a.o.msg(a.date)+SIGN,"","")},"مشاركة التهنئة"));box.hidden=false}
$("#greetBtn").addEventListener("click",()=>{const list=$("#greetList");list.replaceChildren(...occList().map((x,i)=>{
    const h=hijriFmt?(()=>{try{return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"long",year:"numeric"}).format(x.date)}catch(e){return""}})():"";
    const ta=el("textarea",{id:"greet-"+i});ta.value=x.o.msg(x.date)+SIGN;
    return el("div",{class:"dcard greet-item"},el("h3",{text:x.o.emoji+" "+x.o.name}),
      el("div",{class:"hijri",text:(x.active?"الآن · ":"")+fmtLong.format(x.date)+(h?" · "+h:"")}),ta,
      el("div",{class:"actions"},el("button",{class:"btn sm",type:"button",onclick:e=>copy(ta.value,e.currentTarget)},"نسخ"),
        el("button",{class:"btn sm primary",type:"button",onclick:()=>shareText(ta.value,"","")},"مشاركة واتساب")))}));
  openSheet("رسائل المناسبات الرسمية","o")});
