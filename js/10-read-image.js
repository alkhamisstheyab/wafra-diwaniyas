/* دواوين الوفرة – قراءة إعلان من صورة (الإدارة).
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
/* ---------- read an invitation image (admin) ---------- */
function attachFile(input,file){try{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files}catch(e){}}
const pickDay=t=>{t=normAr(String(t||""));return DAYS.findIndex(d=>t.includes(normAr(d).replace("ال","")))};
$("#readImg").addEventListener("click",()=>{$("#readImgFile").value="";$("#readImgFile").click()});
/* fields the reader was not sure about: framed in the form and listed at its top, so they are checked before saving */
const UNCLEAR_LBL={person:"الاسم",family:"العائلة",startDate:"التاريخ",endDate:"تاريخ النهاية",burialDate:"تاريخ الدفن",burialTime:"وقت الدفن",cemetery:"المقبرة",venue:"المكان",area:"العنوان",
  menTime:"وقت الرجال",womenVenue:"مكان النساء",womenTime:"وقت النساء",reason:"سبب الدعوة",contact:"أرقام التواصل",phone:"الهاتف",title:"العنوان",org:"الجهة",place:"المكان",time:"الوقت",
  details:"التفاصيل",name:"الاسم",owner:"صاحب الديوان",block:"القطعة",street:"الشارع",hours:"الوقت",days:"الأيام",crafts:"المهن",areas:"المناطق",notes:"الملاحظات",type:"النوع",
  address:"العنوان",rent:"الإيجار",rooms:"الغرف",baths:"الحمامات",imam:"الإمام",delivery:"التوصيل",link:"الرابط",mapUrl:"رابط الموقع",map:"رابط الموقع",kind:"نوع المناسبة"};
const UNCLEAR_IDS={events:{person:"#e-person",family:"#e-family",startDate:"#e-start",endDate:"#e-end",venue:"#e-venue",area:"#e-area",contact:"#e-contact",notes:"#e-notes",reason:"#e-reason",womenVenue:"#e-wvenue"},
  ads:{title:"#a-title",org:"#a-org",place:"#a-place",time:"#a-time",details:"#a-details",phone:"#a-phone",startDate:"#a-start",endDate:"#a-end",link:"#a-link"},
  diwaniyas:{name:"#d-name",owner:"#d-owner",block:"#d-block",street:"#d-street",phone:"#d-phone",notes:"#d-notes"}};
function clearUnclear(){document.querySelectorAll(".unclear-note").forEach(n=>n.remove());document.querySelectorAll(".unclear").forEach(n=>n.classList.remove("unclear"))}
function markUnclear(sec,keys){clearUnclear();keys=(Array.isArray(keys)?keys:[]).filter(k=>UNCLEAR_LBL[k]);if(!keys.length)return;
  const ids=UNCLEAR_IDS[DIRS[sec]?"":sec||"events"]||{};
  keys.forEach(k=>{const i=ids[k]&&$(ids[k]);if(i){i.classList.add("unclear");i.addEventListener("input",()=>i.classList.remove("unclear"),{once:true})}});
  const form=[...document.querySelectorAll("#overlay form, #overlay .sheet form")].find(x=>!x.hidden&&x.offsetParent!==null);
  const names=[...new Set(keys.map(k=>UNCLEAR_LBL[k]))].join("، ");
  const note=el("p",{class:"note unclear-note",role:"status"},"⚠️ لم تُقرأ هذه بوضوح من الصورة، راجعها قبل الحفظ: "+names);
  if(form)form.prepend(note);else setNote(note.textContent)}
$("#readImgFile").addEventListener("change",async()=>{const f=$("#readImgFile").files[0];if(!f)return;clearUnclear();const btn=$("#readImg");btn.disabled=true;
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
    markUnclear(sec,d.unclear);
    toast("تمت تعبئة البيانات من الصورة. راجعها ثم اضغط حفظ")}
  catch(err){if(err&&err.code==="nokey")setNote("قراءة الصور تحتاج مفتاح Gemini في كود الجدول. أضفه بحسب الخطوات ثم حاول مرة أخرى.");
    else if(err&&err.code==="ai"&&/demand|overload|unavailable|try again|503|429|exhaust|rate/i.test(err.detail||""))setNote("خدمة القراءة من Google مزدحمة حالياً، وأعدت المحاولة 4 مرات. حاول مرة أخرى بعد دقائق، والمشكلة ليست في الصورة.");
    else if(err&&err.code==="ai")setNote("تعذّرت قراءة الصورة: "+(err.detail||"")+". جرّب صورة أوضح.");
    else if(err&&err.code==="timeout")setNote("مرّت أكثر من دقيقة ونصف ولم يصل رد القراءة من Google. حاول مرة أخرى بعد قليل، وأبقِ الشاشة مفتوحة أثناء القراءة.");
    else if(err&&err.code==="pin")adminFail(err);
    else setNote("تعذّرت قراءة الصورة: "+((err&&(err.detail||err.code||err.message))||"خطأ غير معروف")+". صوّر هذه الرسالة وأرسلها لمن يتابع التطبيق.")}
  finally{clearInterval(ticker);btn.disabled=false;$("#readImgFile").value=""}});
