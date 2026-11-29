/* دواوين الوفرة – قراءة إعلان من صورة (الإدارة).
   ملفات js/ كلها تعمل معاً كأنها ملف واحد، بالترتيب الذي في index.html (رقم الملف). */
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
