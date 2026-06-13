(function(){
  const E = window.BaZiEngine;
  const D = window.BaZiData;
  const $ = id => document.getElementById(id);
  let profile = E.loadProfile();
  function setAppHeight(){document.documentElement.style.setProperty("--app-height", `${window.innerHeight}px`);} 
  window.addEventListener("resize", setAppHeight); window.addEventListener("orientationchange", setAppHeight); setAppHeight();
  function todayDate(){
    const n=new Date();
    if(n.getHours()<8) return new Date(n.getFullYear(),n.getMonth(),n.getDate(),9,30,0);
    return n;
  }
  function dateWithTime(value,timeValue){return new Date(`${value}T${timeValue||"09:30"}:00`);} 
  function route(name){
    document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
    const target = $(`screen${name[0].toUpperCase()}${name.slice(1)}`) || $("screenToday");
    target.classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active", b.dataset.route===name));
    window.scrollTo({top:0,behavior:"instant"});
    if(name==="chart") renderChart();
    if(name==="knowledge") renderKnowledge();
  }
  function bindRoutes(){
    document.querySelectorAll("[data-route]").forEach(el=>el.addEventListener("click",()=>route(el.dataset.route)));
    $("openSettingsBtn").addEventListener("click",()=>route("settings"));
  }
  function fillSettings(){
    $("nameInput").value = profile.name || "";
    $("strokeOverrideInput").value = profile.strokeOverride || "";
    $("genderInput").value = profile.gender || "male";
    $("birthDateInput").value = profile.birthDate || "";
    $("birthTimeInput").value = profile.birthTime || "";
    $("timezoneInput").value = String(profile.timezone ?? 8);
    $("longitudeInput").value = String(profile.longitude ?? 120.30);
    $("solarTimeInput").checked = !!profile.useSolarTime;
    $("ziBoundaryInput").checked = profile.ziBoundaryNextDay !== false;
    $("riskInput").value = profile.risk || "balanced";
    $("horizonInput").value = profile.horizon || "swing";
    $("riskUnitInput").value = String(profile.riskUnit ?? 1.0);
    $("requireConfirmInput").checked = profile.requireMarketConfirm !== false;
  }
  function readSettings(){return {
    name: $("nameInput").value.trim(),
    strokeOverride: $("strokeOverrideInput").value.trim(),
    gender: $("genderInput").value,
    birthDate: $("birthDateInput").value,
    birthTime: $("birthTimeInput").value,
    timezone: Number($("timezoneInput").value),
    longitude: Number($("longitudeInput").value || 120.30),
    useSolarTime: $("solarTimeInput").checked,
    ziBoundaryNextDay: $("ziBoundaryInput").checked,
    risk: $("riskInput").value,
    horizon: $("horizonInput").value,
    riskUnit: Math.max(0.1, Math.min(5, Number($("riskUnitInput").value || 1))),
    requireMarketConfirm: $("requireConfirmInput").checked
  };}
  function bindForm(){
    $("profileForm").addEventListener("submit", e=>{
      e.preventDefault();
      profile = readSettings();
      E.saveProfile(profile);
      renderAll();
      route("today");
    });
    $("clearBtn").addEventListener("click",()=>{
      if(confirm("確定清除本機命盤資料？")){
        E.clearProfile(); profile = E.loadProfile(); fillSettings(); renderAll(); route("settings");
      }
    });
    $("forecastBtn").addEventListener("click",()=>renderForecast());
    $("scan30Btn").addEventListener("click",()=>renderScan30());
  }
  function safeRun(fn, fallback="") {try{return fn();}catch(err){console.error(err); return fallback;}}
  function renderAll(){fillSettings(); renderToday(); renderChart(); renderKnowledge(); $("targetDate").value = $("targetDate").value || E.fmt(todayDate()); $("targetTime").value = $("targetTime").value || "09:30";}
  function renderToday(){
    const has=E.hasProfile(profile); $("profileNotice").style.display = has ? "none" : "block";
    if(!has){
      $("todaySubtitle").textContent = "請先在設定輸入出生資料與姓名。";
      $("todayGrade").textContent = "--"; $("todayScore").textContent = "未評分";
      $("todayAction").textContent = "尚未產生"; $("todayAdvice").textContent = "建立命盤後會顯示今日宜忌、倉位、追價風險與停損提醒。";
      $("todayBasis").textContent = "--"; $("todayBasisText").textContent = "--";
      $("precisionTitle").textContent = "--"; $("precisionText").textContent = "--";
      $("scoreBreakdown").innerHTML = emptyState("尚未建立命盤");
      $("weekList").innerHTML = emptyState("尚未建立命盤");
      $("riskChecklist").innerHTML = ""; return;
    }
    const result = safeRun(()=>E.forecast(profile,todayDate()), null);
    if(!result){showError("todayAdvice","命盤計算發生錯誤，請檢查出生資料。"); return;}
    $("todaySubtitle").textContent = `${E.fmtDT(result.target)}｜流日 ${result.pillars.day.text}｜大運 ${result.luck.pillar.text}`;
    $("todayGrade").textContent = result.grade; $("todayScore").textContent = `${result.score} 分`;
    $("todayAction").textContent = result.stance; $("todayAdvice").textContent = result.advice;
    $("todayBasis").textContent = `${result.chart.dayMaster}日主 ${result.chart.strength.label}｜${result.chart.pattern.god}格`;
    $("todayBasisText").textContent = `${result.chart.useful.source} 今日月令：${result.pillars.month.branch}，${D.SEASON_TONE[result.pillars.month.branch]}`;
    $("precisionTitle").textContent = `排盤可信度 ${result.precision.label}｜${result.precision.score}/100`;
    $("precisionText").textContent = result.precision.notes.join(" ");
    $("scoreBreakdown").innerHTML = renderBreakdown(result.breakdown);
    $("riskChecklist").innerHTML = result.riskFlags.map(x=>`<li>${E.esc(x)}</li>`).join("");
    renderWeek();
  }
  function renderWeek(){
    if(!E.hasProfile(profile)) return;
    const rows=[]; for(let i=0;i<7;i++){const d=E.addDays(todayDate(),i); d.setHours(9,30,0,0); rows.push(E.forecast(profile,d));}
    $("weekList").innerHTML = rows.map(r=>`<div class="week-item grade-${r.grade}"><div><strong>${E.fmt(r.target)}</strong><span>${r.pillars.day.text}｜${r.stance}</span></div><b>${r.grade}</b><small>${r.score}</small></div>`).join("");
  }
  function renderForecast(){
    if(!E.hasProfile(profile)){route("settings"); return;}
    const value=$("targetDate").value; if(!value){$("forecastResult").innerHTML=emptyState("請選擇日期"); return;}
    const date=dateWithTime(value,$("targetTime").value);
    const r=safeRun(()=>E.forecast(profile,date), null);
    if(!r){$("forecastResult").innerHTML=emptyState("計算失敗，請確認資料。"); return;}
    $("forecastResult").innerHTML = `
      <article class="hero-card compact">
        <div><p class="eyebrow">${E.fmtDT(r.target)} 指定時間</p><h2>${r.grade}｜${r.score} 分</h2><p class="muted">流年 ${r.pillars.year.text}｜流月 ${r.pillars.month.text}｜流日 ${r.pillars.day.text}｜大運 ${r.luck.pillar.text}</p></div>
        <div class="score-ring"><span>${r.grade}</span><small>${r.score} 分</small></div>
      </article>
      <article class="card"><p class="eyebrow">操作結論</p><h3>${E.esc(r.stance)}</h3><p class="body-text">${E.esc(r.advice)}</p></article>
      <article class="card"><p class="eyebrow">排盤可信度</p><h3>${r.precision.label}｜${r.precision.score}/100</h3><p class="body-text">${E.esc(r.precision.notes.join(" "))}</p></article>
      <article class="card"><p class="eyebrow">風控清單</p><ul class="check-list">${r.riskFlags.map(x=>`<li>${E.esc(x)}</li>`).join("")}</ul></article>
      <article class="card"><p class="eyebrow">分數拆解</p><div class="breakdown-list">${renderBreakdown(r.breakdown)}</div></article>
    `;
  }
  function renderScan30(){
    if(!E.hasProfile(profile)){route("settings"); return;}
    const base=todayDate(); base.setHours(9,30,0,0); const rows=E.scan(profile,base,30);
    const top=[...rows].sort((a,b)=>b.score-a.score).slice(0,5);
    const low=[...rows].sort((a,b)=>a.score-b.score).slice(0,5);
    $("scan30Result").innerHTML = `
      <div class="scan-group"><h4>較順的日子</h4>${top.map(scanRow).join("")}</div>
      <div class="scan-group"><h4>需保守的日子</h4>${low.map(scanRow).join("")}</div>`;
  }
  function scanRow(r){return `<div class="scan-row"><span>${E.fmt(r.target)}</span><strong>${r.grade} ${r.score}</strong><small>${r.pillars.day.text}｜${E.esc(r.stance)}</small></div>`;}
  function renderChart(){
    if(!E.hasProfile(profile)){
      $("chartGrid").innerHTML=emptyState("尚未建立命盤");
      $("chartWarnings").innerHTML=""; $("dayMasterTitle").textContent="--"; $("dayMasterText").textContent="--"; $("elementMeter").innerHTML="";
      $("investorProfileTitle").textContent="--"; $("investorProfileText").textContent="--"; $("luckTitle").textContent="--"; $("luckList").innerHTML=""; $("nameTitle").textContent="--"; $("nameGrid").innerHTML=""; $("nameText").textContent="--"; return;
    }
    const chart=safeRun(()=>E.buildChart(profile), null); if(!chart)return;
    const pillars=[['年柱',chart.year],['月柱',chart.month],['日柱',chart.day],['時柱',chart.hour]];
    $("chartGrid").innerHTML = pillars.map(([name,p])=>pillarCard(name,p,chart.dayMaster)).join("");
    const warnings=[]; if(chart.boundaryWarning) warnings.push(chart.boundaryWarning); if(chart.name.warning) warnings.push(chart.name.warning);
    const p=E.precisionReport(chart,todayDate(),profile); warnings.push(`排盤可信度 ${p.label} ${p.score}/100：${p.notes.join(" ")}`);
    $("chartWarnings").innerHTML = warnings.map(w=>`<div class="warning">${E.esc(w)}</div>`).join("");
    $("dayMasterTitle").textContent = `${chart.dayMaster}日主｜${chart.dayElement}｜${chart.strength.label}｜十二運 ${chart.strength.stage}`;
    $("dayMasterText").textContent = `喜用：${chart.useful.useful.join("、")}；忌避：${chart.useful.avoid.join("、")}。${chart.useful.source}`;
    renderElementMeter(chart);
    $("investorProfileTitle").textContent = `${chart.pattern.god}格｜${chart.pattern.quality}`;
    const strongestGod=Object.entries(chart.tenGodCounts).sort((a,b)=>b[1]-a[1])[0];
    $("investorProfileText").textContent = `${chart.pattern.text} 命盤中最明顯的十神傾向為「${strongestGod[0]}」，${D.TEN_GOD_BRIEF[strongestGod[0]]}`;
    renderLuck(chart);
    renderName(chart.name);
  }
  function pillarCard(name,p,dm){
    const hidden=(D.HIDDEN_STEMS[p.branch]||[]).map(h=>`${h.stem}${E.tenGod(dm,h.stem)}${Math.round(h.weight*100)}%`).join("、");
    return `<div class="pillar-card"><span>${name}</span><strong>${p.text}</strong><small>${p.stemEl}${p.branchEl}｜${E.tenGod(dm,p.stem)}</small><em>${hidden}</em></div>`;
  }
  function renderElementMeter(chart){
    const max=Math.max(...Object.values(chart.elementScores));
    $("elementMeter").innerHTML = D.ELEMENTS.map(el=>{const val=chart.elementScores[el]; const pct=Math.round((val/max)*100); return `<div class="meter-row"><span>${el}</span><div class="meter"><i style="width:${pct}%"></i></div><b>${val.toFixed(1)}</b></div>`;}).join("");
  }
  function renderLuck(chart){
    const now=E.currentLuck(chart,todayDate());
    $("luckTitle").textContent = `${chart.luck.forward?"順行":"逆行"}｜約 ${chart.luck.startAge.toFixed(1)} 歲起運｜目前 ${now.pillar.text}`;
    $("luckList").innerHTML = chart.luck.cycles.slice(0,8).map(c=>{
      const active = c.i===now.i ? " active" : "";
      return `<div class="luck-row${active}"><strong>${c.pillar.text}</strong><span>${c.ageStart.toFixed(1)}–${c.ageEnd.toFixed(1)}歲</span><small>${E.fmt(c.startDate)} 起</small></div>`;
    }).join("");
  }
  function renderName(n){
    if(!n.ready){$("nameTitle").textContent="姓名資料不足"; $("nameGrid").innerHTML=""; $("nameText").textContent=n.warning||"請輸入姓名。"; return;}
    $("nameTitle").textContent = `${n.chars.join("")}｜${n.overallLabel}`;
    $("nameGrid").innerHTML = n.gridRows.map(r=>`<div class="name-cell"><span>${r.name}</span><strong>${r.value}</strong><small>${r.element}｜${r.luck.label}</small></div>`).join("");
    $("nameText").textContent = `筆畫：${n.strokes.join("、")}。人格五行 ${n.personalityElement}、總格五行 ${n.totalElement}；姓名只作長期風格輔助，單日操作仍以八字與流日風控為主。`;
  }
  function renderKnowledge(){
    $("knowledgeBlocks").innerHTML = D.KNOWLEDGE_BLOCKS.map(k=>`<div class="knowledge-block"><h3>${E.esc(k.title)}</h3><p>${E.esc(k.text)}</p></div>`).join("");
  }
  function renderBreakdown(items){
    const filtered=items.filter(x=>x && (x.text || x.label)).slice(0,28);
    return filtered.map(x=>`<div class="breakdown-item"><div><strong>${E.esc(x.label||"判斷")}</strong><span>${E.esc(x.text||"")}</span></div><b class="${Number(x.score)>=0?'plus':'minus'}">${Number(x.score)>0?'+':''}${Math.round(Number(x.score)||0)}</b></div>`).join("");
  }
  function emptyState(text){return `<div class="empty-state">${E.esc(text)}</div>`;}
  function showError(id,msg){$(id).textContent=msg;}
  function init(){bindRoutes(); bindForm(); fillSettings(); renderAll(); if("serviceWorker" in navigator){navigator.serviceWorker.register("service-worker.js").catch(console.warn);} }
  document.addEventListener("DOMContentLoaded", init);
})();
