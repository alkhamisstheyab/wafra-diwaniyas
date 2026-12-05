/* دواوين الوفرة – الصفحة الرئيسية وشريط التنقل السفلي (الإصدار 1.1).
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف).
   تعرض بيانات الأقسام الحالية فقط، ولا تضيف بيانات ولا وظائف جديدة. */
/* the ten existing sections: hash, label, icon, element holding its count */
const HOME_SECTIONS=[["diwaniyas","الدواوين","dallah","#nDiw"],["events","المناسبات","rings","#nEvents"],["ads","الإعلانات والعروض","megaphone","#nAds"],
  ["services","الخدمات","tools","#nSv"],["restaurants","المطاعم","food","#n-restaurants"],["cafes","الكافيهات","cup","#n-cafes"],
  ["pharmacies","الصيدليات","pharmacy","#n-pharmacies"],["mosques","المساجد","mosque","#n-mosques"],["salons","الصالونات","scissors","#n-salons"],["realestate","العقار","building","#n-realestate"]];
const countOf=sel=>{const n=$(sel);return n?String(n.textContent||"").trim():""};
function goSection(t){if($("#gq").value.trim()){$("#gq").value="";renderGSearch()}location.hash=t;window.scrollTo({top:0})}
function sectionTile(t,label,icon,cnt,onPick){const n=countOf(cnt);
  return el("button",{type:"button",class:"htile","data-go":t,onclick:()=>{if(onPick)onPick();goSection(t)}},ic(icon,"ic htile-ic"),el("span",{class:"htile-l",text:label}),
    n&&n!=="0"?el("span",{class:"htile-n",text:n}):null)}
function homeHead(title,icon,more,onMore){
  return el("div",{class:"hsec-h"},el("h2",{},ic(icon,"ic hsec-ic"),title),more?el("button",{type:"button",class:"hsec-more",onclick:onMore},more,ic("chev")):null)}
function hrow(o){/* one compact line on the start page, opens the full card in its section */
  const thumb=o.img?(()=>{const src=imgUrl(o.img);if(!src)return null;const im=el("img",{src:src.replace(/&w=\d+$/,"&w=160"),alt:"",loading:"lazy",decoding:"async",width:"72",height:"72",referrerpolicy:"no-referrer"});imgFallback(im,o.img);return im})():null;
  return el("button",{type:"button",class:"hrow"+(o.cls?" "+o.cls:""),onclick:()=>{location.hash=o.hash}},
    thumb?el("span",{class:"hrow-th"},thumb):el("span",{class:"hrow-th ico"},ic(o.icon)),
    el("span",{class:"hrow-b"},o.chip?el("span",{class:"chip kind",text:o.chip}):null,el("b",{text:o.title}),...(o.lines||[]).filter(l=>l&&l[1]).map(([i,t])=>el("span",{class:"hrow-l"},ic(i),t))),
    ic("chev","ic hrow-go"))}
const CRAFT_IC=[[/صحي|سباك/,"tap"],[/كهرب/,"bolt"],[/نجار/,"saw"],[/حداد/,"anvil"],[/صباغ|دهان/,"roller"],[/تكييف|تبريد/,"ac"]];
const craftIcon=c=>(CRAFT_IC.find(([r])=>r.test(c))||[0,"tools"])[1];
/* the tiles are written in index.html (shown before any script runs, so nothing moves); here they get their counts */
document.querySelectorAll("#homeGrid .htile").forEach(b=>b.addEventListener("click",()=>goSection(b.dataset.go)));
function homeCounts(){document.querySelectorAll("#homeGrid .htile-n").forEach(n=>{const v=countOf(n.dataset.n);n.textContent=v;n.hidden=!v||v==="0"})}
function renderHome(){if(!$("#view-home"))return;homeCounts();
  /* diwaniyas receiving today, from their own days and apologies (no ranking is invented) */
  const today=kwNow().getDay();const T=$("#homeToday");
  const open=state.diw.filter(d=>d.days.includes(today)&&!offToday(d)).sort((a,b)=>pinRank(a)-pinRank(b)||a.name.localeCompare(b.name,"ar"));
  T.replaceChildren(homeHead("دواوين تستقبل اليوم","users",open.length>3?"عرض الكل ("+open.length+")":"عرض الكل",()=>{$("#openToday").checked=true;renderDiw();goSection("diwaniyas")}),
    !state.loaded.d?el("div",{class:"hsk"}):open.length?el("div",{class:"hlist"},...open.slice(0,3).map(d=>hrow({hash:"dw-"+(d._id||dwKey(d)),img:d.photo||d.logo,icon:"dallah",title:d.name,
      lines:[["pin",[d.block?"قطعة "+d.block:"",d.street].filter(Boolean).join(" · ")],["clock",d.hours||(d.days.length===7?"يومياً":"")]]}))):
      el("p",{class:"hempty",text:state.diw.length?"لا يوجد ديوان مسجّل يستقبل اليوم حسب أيام الاستقبال.":"لا توجد دواوين مسجّلة بعد."}));
  /* occasions now or coming, and current event ads, soonest first */
  const E=$("#homeEvents");const kindOf=e=>e.kind==="condolence"?"عزاء":e.kind==="dinner"?"دعوة":"فرح";
  const evs=state.events.filter(e=>{const s=evStatus(e);return s==="now"||s==="soon"}).map(e=>({d:e.startDate,o:{hash:"ev-"+(e._id||evKey(e.startDate,e.person)),img:e.photo,icon:e.kind==="condolence"?"calendar":e.kind==="dinner"?"dallah":"rings",
      cls:"k-"+e.kind,chip:kindOf(e),title:(e.kind==="condolence"?"عزاء ":e.kind==="dinner"?"دعوة "+itypeOf(e)+": ":"زواج ")+e.person,
      lines:[["calendar",fmtLong.format(parse(e.startDate))],["pin",[e.venue,e.area].filter(Boolean).join(" · ")]]}}));
  const ads=(state.ads||[]).filter(a=>!a.perm&&evStatus(a)!=="past").map(a=>({d:a.startDate,o:{hash:"ad-"+(a._id||adKey(a)),img:a.photo,icon:"megaphone",cls:"k-ad",chip:"فعالية",title:a.title,
      lines:[["calendar",adWhen(a)],["pin",a.place]]}}));
  const up=evs.concat(ads).sort((x,y)=>x.d.localeCompare(y.d));
  E.replaceChildren(homeHead("مناسبات وفعاليات قريبة","calendar","عرض الكل",()=>goSection(evs.length||!ads.length?"events":"ads")),
    !state.loaded.e?el("div",{class:"hsk"}):up.length?el("div",{class:"hlist"},...up.slice(0,4).map(x=>hrow(x.o))):el("p",{class:"hempty",text:"لا توجد مناسبات قادمة مسجّلة."}));
  /* service categories that have at least one provider, in the app's own order */
  const S=$("#homeSv");const present=allCrafts().filter(c=>state.sv.some(v=>v.crafts.includes(c)));
  S.replaceChildren(homeHead("دليل خدمات الوفرة","tools","عرض الكل",()=>{state.svFilter="all";renderSv();goSection("services")}),
    present.length?el("div",{class:"hcrafts"},...present.slice(0,6).map(c=>el("button",{type:"button",class:"hcraft",onclick:()=>{state.svFilter=c;renderSv();goSection("services")}},ic(craftIcon(c),"ic hcraft-ic"),el("span",{text:c})))):el("p",{class:"hempty",text:"لا توجد خدمات مسجّلة بعد."}),
    el("button",{type:"button",class:"btn orange wide",onclick:()=>{state.svFilter="all";renderSv();goSection("services")}},ic("tools"),"تصفح جميع الخدمات"))}

/* ---------- bottom navigation ---------- */
function markNav(t){/* the active section stays visible in the strip */
  const tb=$("#tab-"+t);if(tb){const w=tb.parentNode,r=tb.getBoundingClientRect(),R=w.getBoundingClientRect();if(r.left<R.left||r.right>R.right)w.scrollLeft+=r.left-R.left-(R.width-r.width)/2}
const cur=t==="home"?"bn-home":t==="events"?"bn-events":"bn-more";
  document.querySelectorAll("#bnav button").forEach(b=>{if(b.id===cur)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")})}
$("#bn-home").addEventListener("click",()=>{document.body.classList.remove("search-on");goSection("home")});
$("#bn-events").addEventListener("click",()=>goSection("events"));
$("#bn-search").addEventListener("click",()=>{document.body.classList.add("search-on");window.scrollTo({top:0});const q=$("#gq");q.focus();q.select()});
/* "add": the same visitor forms as the «أرسل…» buttons in each section (sent by WhatsApp, nothing new) */
const ADD_LIST=[["#addEvent","مناسبة: فرح أو عزاء أو دعوة","rings"],["#addDiw","ديوان وأيام استقباله","dallah"],["#addAd","إعلان أو فعالية","megaphone"],["#addSv","خدمة أو حرفة","tools"],
  ["#add-restaurants","مطعم","food"],["#add-cafes","كافيه","cup"],["#add-pharmacies","صيدلية","pharmacy"],["#add-mosques","مسجد","mosque"],["#add-salons","صالون","scissors"],
  ["#add-rentals","عقار للإيجار","building"],["#add-offices","مكتب عقاري","building"]];
$("#bn-add").addEventListener("click",()=>{$("#pickNote").textContent="اختر ما تريد إضافته. يُجهَّز الطلب ويُرسل إلى صاحب التطبيق عبر واتساب، ويُنشر بعد مراجعته.";
  $("#pickList").replaceChildren(...ADD_LIST.filter(([s])=>$(s)).map(([s,l,i])=>el("button",{type:"button",class:"pick",onclick:()=>{closeSheet();$(s).click()}},ic(i,"ic pick-ic"),el("span",{text:l}),ic("chev","ic pick-go"))));
  openSheet("إضافة محتوى","k")});
$("#bn-more").addEventListener("click",()=>{$("#pickNote").textContent="كل أقسام التطبيق وروابطه.";
  const go=t=>()=>{closeSheet();goSection(t)};
  $("#pickList").replaceChildren(el("div",{class:"hgrid in-sheet"},...HOME_SECTIONS.map(([t,l,i,c])=>sectionTile(t,l,i,c,closeSheet))),
    el("button",{type:"button",class:"pick",onclick:()=>{closeSheet();goSection("home");setTimeout(()=>{const p=$("#prayerBox");if(p)p.scrollIntoView({block:"start"})},50)}},ic("mosque","ic pick-ic"),el("span",{text:"مواقيت الصلاة"}),ic("chev","ic pick-go")),
    el("a",{class:"pick",href:"/privacy.html"},ic("doc","ic pick-ic"),el("span",{text:"سياسة الخصوصية"}),ic("chev","ic pick-go")),
    el("a",{class:"pick",href:"/terms.html"},ic("doc","ic pick-ic"),el("span",{text:"شروط الاستخدام"}),ic("chev","ic pick-go")),
    !admin.on?el("button",{type:"button",class:"pick",onclick:()=>{closeSheet();$("#adminIn").click()}},ic("lock","ic pick-ic"),el("span",{text:"دخول الإدارة"}),ic("chev","ic pick-go")):null);
  openSheet("المزيد","k")});
markNav(state.tab);renderHome();
