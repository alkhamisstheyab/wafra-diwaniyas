/* دواوين الوفرة – التبويبات والروابط الداخلية.
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- tabs ---------- */
/* one search box for every section; results grouped by section, a tap opens the section with the same search */
function gsGroups(q){const G=[];const add=(title,go,items)=>{if(items.length)G.push({title,go,items})};const m=parts=>searchKey(parts.join(" ")).includes(q);
  add("المناسبات",{tab:"events"},state.events.filter(e=>evStatus(e)!=="past"&&m([{condolence:"عزاء",wedding:"فرح زواج",dinner:"دعوة "+e.itype}[e.kind],e.person,e.family,e.venue,e.area,e.contact])).map(e=>({t:({condolence:"عزاء",wedding:"فرح",dinner:"دعوة "+e.itype}[e.kind])+": "+[e.person,e.family].filter(Boolean).join(" – "),s:[e.venue,e.startDate].filter(Boolean).join(" · ")})));
  add("الدواوين",{tab:"diwaniyas",input:"#q"},state.diw.filter(d=>m([d.name,d.owner,d.block,d.street,d.phone])).map(d=>({t:d.name,s:[d.owner,d.block?"قطعة "+d.block:""].filter(Boolean).join(" · ")})));
  add("الإعلانات",{tab:"ads"},(state.ads||[]).filter(a=>(a.perm||evStatus(a)!=="past")&&m([a.title,a.org,a.place,a.details,a.phone])).map(a=>({t:a.title,s:[a.org,a.place].filter(Boolean).join(" · ")})));
  add("الخدمات",{tab:"services",input:"#sq"},(state.sv||[]).filter(v=>m([v.name,(v.crafts||[]).join(" "),v.areas,v.notes,v.phone])).map(v=>({t:v.name||(v.crafts||[]).join("، "),s:[(v.crafts||[]).join("، "),v.phone].filter(Boolean).join(" · ")})));
  Object.keys(DIRS).forEach(k=>{const D=DIRS[k];add(D.title,{tab:tabOfDir(k),input:"#q-"+k,seg:k},(state["dir_"+k]||[]).filter(x=>m(D.fields.map(f=>x[f.k]))).map(x=>({t:D.heading(x)||D.one,s:(D.show||[]).map(([kk])=>x[kk]).filter(Boolean).slice(0,2).join(" · ")})))});
  return G}
function gsGo(go,raw){$("#gq").value="";renderGSearch();if(go.seg&&(go.seg==="rentals"||go.seg==="offices")){const sb=document.querySelector('#reSeg [data-re="'+go.seg+'"]');if(sb)sb.click()}
  location.hash=go.tab;if(go.input){const i=$(go.input);if(i){i.value=raw;i.dispatchEvent(new Event("input"))}}window.scrollTo({top:0})}
function renderGSearch(){const raw=$("#gq").value.trim(),q=searchKey(raw),box=$("#view-gsearch");const on=q.length>=2;
  box.hidden=!on;VIEWS.forEach(k=>{$("#view-"+k).hidden=on||state.tab!==k});document.body.classList.toggle("searching",on);
  if(!on){box.replaceChildren();return}const G=gsGroups(q);const total=G.reduce((n,g)=>n+g.items.length,0);
  box.replaceChildren(el("p",{class:"hijri gs-count",text:total?"نتائج «"+raw+"»: "+total:"لا توجد نتائج لـ«"+raw+"». جرّب كلمة أخرى أو جزءاً من الاسم أو الرقم."}),
    ...G.map(g=>{const more=el("button",{type:"button",class:"btn sm"},"افتح القسم");more.addEventListener("click",()=>gsGo(g.go,raw));
      return el("div",{class:"gs-group"},el("h3",{},g.title+" ("+g.items.length+")",more),...g.items.slice(0,5).map(it=>{const b=el("button",{type:"button",class:"gs-item"},el("b",{text:it.t||"—"}),it.s?el("small",{text:it.s}):"");b.addEventListener("click",()=>gsGo(g.go,raw));return b}),
        g.items.length>5?el("div",{class:"hijri",text:"و"+(g.items.length-5)+" غيرها في القسم"}):"")}))}
$("#gq").addEventListener("input",renderGSearch);
/* "home" is the start page (v1.1); the ten sections keep their tabs and links */
const VIEWS=["home","events","diwaniyas","ads","services","restaurants","cafes","pharmacies","mosques","salons","realestate"];
function showTab(t){state.tab=t;VIEWS.forEach(k=>{const b=$("#tab-"+k);if(b)b.setAttribute("aria-selected",String(t===k));$("#view-"+k).hidden=t!==k});
  document.body.classList.toggle("is-home",t==="home");if(typeof markNav==="function")markNav(t);if($("#gq")&&$("#gq").value.trim()){$("#gq").value="";renderGSearch()}}
$("#tab-events").addEventListener("click",()=>{location.hash="events"});$("#tab-restaurants").addEventListener("click",()=>{location.hash="restaurants"});$("#tab-cafes").addEventListener("click",()=>{location.hash="cafes"});$("#tab-pharmacies").addEventListener("click",()=>{location.hash="pharmacies"});$("#tab-mosques").addEventListener("click",()=>{location.hash="mosques"});$("#tab-salons").addEventListener("click",()=>{location.hash="salons"});$("#tab-realestate").addEventListener("click",()=>{location.hash="realestate"});$("#tab-ads").addEventListener("click",()=>{location.hash="ads"});$("#tab-services").addEventListener("click",()=>{location.hash="services"});$("#tab-diwaniyas").addEventListener("click",()=>{location.hash="diwaniyas"});
const fromHash=()=>{const h=location.hash;showTab(/^#(diwaniyas|dw-)/.test(h)?"diwaniyas":/^#(ads|ad-)/.test(h)?"ads":/^#(services|sv-)/.test(h)?"services":/^#(restaurants|rs-)/.test(h)?"restaurants":/^#(cafes|cf-)/.test(h)?"cafes":/^#(pharmacies|ph-)/.test(h)?"pharmacies":/^#(mosques|mq-)/.test(h)?"mosques":/^#(salons|sl-)/.test(h)?"salons":/^#(realestate|rn-|ro-)/.test(h)?"realestate":/^#(events|ev-)/.test(h)?"events":"home");if(/^#ro-/.test(h))document.querySelector('#reSeg [data-re="offices"]').click();focusEv()};
function focusEv(){const h=location.hash;if(!/^#(ev|dw|ad|sv|rs|cf|ph|mq|sl|rn|ro)-/.test(h))return;const c=document.getElementById(h.slice(1))||document.querySelector('[data-k="'+h.slice(1).replace(/[^\w-]/g,"")+'"]');if(c){c.scrollIntoView({block:"center"});c.classList.add("focus")}}window.addEventListener("hashchange",fromHash);fromHash();
document.querySelectorAll("#view-events .seg button").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.f;document.querySelectorAll("#view-events .seg button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));renderEvents()}));
$("#q").addEventListener("input",renderDiw);$("#openToday").addEventListener("change",renderDiw);
