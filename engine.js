(function(global){
  const D = global.BaZiData;
  const {STEMS,BRANCHES,ELEMENTS,YIN_YANG,STEM_ELEMENT,BRANCH_ELEMENT,HIDDEN_STEMS,PRODUCES,CONTROLS,PRODUCED_BY,CONTROLLED_BY,SOLAR_TERMS,MONTH_STRENGTH,SEASON_TONE,TEN_GOD_BRIEF,GOD_INVEST_STYLE,CLASH,SIX_COMBINE,HARM,BREAK,SELF_PUNISH,THREE_COMBOS,SHENSHA,GROUP_STAR,TWELVE_STAGE,QIONGTONG,RISK_ADJUST,NAME_ELEMENT_BY_DIGIT,GOOD_STROKE_NUMBERS,MID_STROKE_NUMBERS,KNOWN_STROKES} = D;
  const STORAGE_KEY = "bazi-invest-final-profile-v2";
  const DEFAULT_PROFILE = {name:"",strokeOverride:"",gender:"male",birthDate:"",birthTime:"",timezone:8,longitude:120.30,useSolarTime:false,ziBoundaryNextDay:true,risk:"balanced",horizon:"swing",riskUnit:1.0,requireMarketConfirm:true};
  function mod(n,m){return ((n%m)+m)%m;}
  function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
  function pad(n){return String(n).padStart(2,"0");}
  function fmt(date){return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;}
  function fmtDT(date){return `${fmt(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;}
  function addDays(date,days){const c=new Date(date); c.setDate(c.getDate()+days); return c;}
  function addYears(date,years){const c=new Date(date); c.setFullYear(c.getFullYear()+years); return c;}
  function parseDateLocal(dateString,timeString="12:00"){return new Date(`${dateString}T${timeString}:00`);} 
  function esc(v){return String(v ?? "").replace(/[&<>'"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[ch]));}
  function gzFromIndex(index){index=mod(index,60); const stem=STEMS[index%10]; const branch=BRANCHES[index%12]; return {stem,branch,text:`${stem}${branch}`,index,stemEl:STEM_ELEMENT[stem],branchEl:BRANCH_ELEMENT[branch],yinYang:YIN_YANG[stem]};}
  function pillarToIndex(stem,branch){for(let i=0;i<60;i++){if(STEMS[i%10]===stem && BRANCHES[i%12]===branch) return i;} return 0;}
  function nextPillar(pillar,step){return gzFromIndex((typeof pillar==="number"?pillar:pillar.index)+step);}
  function julianDay(date){
    const utc = new Date(date.getTime());
    let y=utc.getUTCFullYear(); let m=utc.getUTCMonth()+1;
    const d=utc.getUTCDate()+(utc.getUTCHours()+utc.getUTCMinutes()/60+utc.getUTCSeconds()/3600)/24;
    if(m<=2){y-=1;m+=12;}
    const A=Math.floor(y/100); const B=2-A+Math.floor(A/4);
    return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5;
  }
  function jdToDate(jd){
    let Z=Math.floor(jd+0.5); let F=jd+0.5-Z; let A=Z;
    if(Z>=2299161){const alpha=Math.floor((Z-1867216.25)/36524.25); A=Z+1+alpha-Math.floor(alpha/4);} 
    const B=A+1524; const C=Math.floor((B-122.1)/365.25); const E=Math.floor(365.25*C); const G=Math.floor((B-E)/30.6001);
    const day=B-E-Math.floor(30.6001*G)+F;
    const month=(G<13.5)?G-1:G-13; const year=(month>2.5)?C-4716:C-4715;
    const dayInt=Math.floor(day); const frac=day-dayInt;
    const hours=frac*24; const hour=Math.floor(hours); const minutes=(hours-hour)*60; const minute=Math.floor(minutes); const seconds=Math.round((minutes-minute)*60);
    return new Date(Date.UTC(year,month-1,dayInt,hour,minute,seconds));
  }
  function sunLongitude(date){
    const jd=julianDay(date); const T=(jd-2451545.0)/36525;
    let L0=280.46646+36000.76983*T+0.0003032*T*T; L0=mod(L0,360);
    const M=357.52911+35999.05029*T-0.0001537*T*T;
    const Mrad=M*Math.PI/180;
    const C=(1.914602-0.004817*T-0.000014*T*T)*Math.sin(Mrad)+(0.019993-0.000101*T)*Math.sin(2*Mrad)+0.000289*Math.sin(3*Mrad);
    const trueLong=L0+C;
    const omega=125.04-1934.136*T;
    const lambda=trueLong-0.00569-0.00478*Math.sin(omega*Math.PI/180);
    return mod(lambda,360);
  }
  function angleDiff(a,b){return mod(a-b+180,360)-180;}
  function findSolarTermUTC(year,term){
    // Seed windows are intentionally wide; bisection on apparent solar longitude refines to minutes-hours accuracy for app use.
    const seedDates = {小寒:[0,4],大寒:[0,19],立春:[1,3],雨水:[1,18],驚蟄:[2,5],春分:[2,20],清明:[3,4],穀雨:[3,20],立夏:[4,5],小滿:[4,21],芒種:[5,5],夏至:[5,21],小暑:[6,7],大暑:[6,22],立秋:[7,7],處暑:[7,23],白露:[8,7],秋分:[8,23],寒露:[9,8],霜降:[9,23],立冬:[10,7],小雪:[10,22],大雪:[11,7],冬至:[11,21]};
    const seed=seedDates[term.name];
    let lo=new Date(Date.UTC(year,seed[0],seed[1]-3,0,0,0));
    let hi=new Date(Date.UTC(year,seed[0],seed[1]+3,23,59,59));
    const target=term.lon;
    function f(date){return angleDiff(sunLongitude(date),target);}
    let flo=f(lo); let fhi=f(hi);
    // If angle wrapping makes the window awkward, scan for bracketing points hourly.
    if(flo*fhi>0){
      let prev=lo, fp=flo, found=false;
      for(let t=lo.getTime()+3600000;t<=hi.getTime();t+=3600000){
        const cur=new Date(t); const fc=f(cur);
        if(fp===0 || fp*fc<=0){lo=prev; hi=cur; found=true; break;}
        prev=cur; fp=fc;
      }
      if(!found) return new Date(Date.UTC(year,seed[0],seed[1],12,0,0));
    }
    for(let i=0;i<48;i++){
      const mid=new Date((lo.getTime()+hi.getTime())/2);
      const fm=f(mid);
      if(f(lo)*fm<=0) hi=mid; else lo=mid;
    }
    return new Date((lo.getTime()+hi.getTime())/2);
  }
  const termCache = new Map();
  function solarTermsForYear(year,tz=8){
    const key=`${year}_${tz}`;
    if(termCache.has(key)) return termCache.get(key);
    const rows=SOLAR_TERMS.map(term=>{
      const utc=findSolarTermUTC(year,term);
      const local=new Date(utc.getTime()+Number(tz)*3600000);
      return {...term,utc,local};
    }).sort((a,b)=>a.local-b.local);
    termCache.set(key,rows); return rows;
  }
  function allTermsNear(date,tz=8){
    const y=date.getFullYear();
    return [...solarTermsForYear(y-1,tz),...solarTermsForYear(y,tz),...solarTermsForYear(y+1,tz)].sort((a,b)=>a.local-b.local);
  }
  function nearestJie(date,tz=8){
    const terms=allTermsNear(date,tz).filter(t=>t.kind==="節");
    let prev=terms[0], next=terms[terms.length-1];
    for(const t of terms){ if(t.local<=date) prev=t; if(t.local>date){next=t; break;} }
    return {prev,next,hoursToPrev:Math.abs(date-prev.local)/3600000,hoursToNext:Math.abs(next.local-date)/3600000};
  }
  function applySolarTime(date,profile){
    if(!profile.useSolarTime) return new Date(date);
    const standardLongitude=Number(profile.timezone||8)*15;
    const longitude=Number(profile.longitude||standardLongitude);
    const minuteOffset=Math.round((longitude-standardLongitude)*4);
    return new Date(date.getTime()+minuteOffset*60000);
  }
  function adjustedBirthDate(profile){
    const original=parseDateLocal(profile.birthDate,profile.birthTime||"00:00");
    const adjusted=applySolarTime(original,profile);
    if(profile.ziBoundaryNextDay && adjusted.getHours()===23){adjusted.setDate(adjusted.getDate()+1);} 
    return adjusted;
  }
  function yearPillar(date,tz=8){
    let y=date.getFullYear();
    const liChun=solarTermsForYear(y,tz).find(t=>t.name==="立春").local;
    if(date<liChun) y-=1;
    return gzFromIndex(y-4);
  }
  function monthInfo(date,tz=8){
    const terms=allTermsNear(date,tz).filter(t=>t.kind==="節");
    let active=terms[0], next=terms[terms.length-1];
    for(let i=0;i<terms.length;i++){ if(terms[i].local<=date) active=terms[i]; if(terms[i].local>date){next=terms[i]; break;} }
    const yp=yearPillar(date,tz);
    const yearStemIndex=STEMS.indexOf(yp.stem);
    const branchIndex=BRANCHES.indexOf(active.branch);
    const yinStemStart=[2,4,6,8,0][yearStemIndex%5];
    const offsetFromYin=mod(branchIndex-2,12);
    const stemIndex=mod(yinStemStart+offsetFromYin,10);
    const pillar={stem:STEMS[stemIndex],branch:active.branch,text:`${STEMS[stemIndex]}${active.branch}`,index:pillarToIndex(STEMS[stemIndex],active.branch),stemEl:STEM_ELEMENT[STEMS[stemIndex]],branchEl:BRANCH_ELEMENT[active.branch],yinYang:YIN_YANG[STEMS[stemIndex]]};
    return {pillar,activeTerm:active,nextTerm:next};
  }
  function dayPillar(date){
    // Gregorian local civil day. Formula calibrated against common ganzhi calendars: 2000-01-01 = 戊午.
    const noon=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12,0,0);
    let y=noon.getFullYear(), m=noon.getMonth()+1, d=noon.getDate();
    if(m<=2){y-=1; m+=12;}
    const a=Math.floor(y/100); const b=2-a+Math.floor(a/4);
    const jdn=Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+b-1524;
    return gzFromIndex(jdn+49);
  }
  function hourPillar(date,dayStem){
    const hour=date.getHours();
    const branchIndex=hour===23?0:Math.floor((hour+1)/2)%12;
    const dayStemIndex=STEMS.indexOf(dayStem);
    const ziStemStart=[0,2,4,6,8][dayStemIndex%5];
    const stemIndex=mod(ziStemStart+branchIndex,10);
    return {stem:STEMS[stemIndex],branch:BRANCHES[branchIndex],text:`${STEMS[stemIndex]}${BRANCHES[branchIndex]}`,index:pillarToIndex(STEMS[stemIndex],BRANCHES[branchIndex]),stemEl:STEM_ELEMENT[STEMS[stemIndex]],branchEl:BRANCH_ELEMENT[BRANCHES[branchIndex]],yinYang:YIN_YANG[STEMS[stemIndex]]};
  }
  function tenGod(dayStem,targetStem){
    const dmEl=STEM_ELEMENT[dayStem], targetEl=STEM_ELEMENT[targetStem];
    const same=YIN_YANG[dayStem]===YIN_YANG[targetStem];
    if(targetEl===dmEl) return same?"比肩":"劫財";
    if(PRODUCES[dmEl]===targetEl) return same?"食神":"傷官";
    if(CONTROLS[dmEl]===targetEl) return same?"偏財":"正財";
    if(CONTROLS[targetEl]===dmEl) return same?"七殺":"正官";
    if(PRODUCES[targetEl]===dmEl) return same?"偏印":"正印";
    return "";
  }
  function elementScores(chart){
    const scores=Object.fromEntries(ELEMENTS.map(el=>[el,0]));
    const mult=MONTH_STRENGTH[chart.month.branch] || Object.fromEntries(ELEMENTS.map(el=>[el,1]));
    for(const pillar of [chart.year,chart.month,chart.day,chart.hour]){
      scores[STEM_ELEMENT[pillar.stem]] += 1.0*(mult[STEM_ELEMENT[pillar.stem]]||1);
      for(const h of HIDDEN_STEMS[pillar.branch]) scores[STEM_ELEMENT[h.stem]] += h.weight*0.95*(mult[STEM_ELEMENT[h.stem]]||1);
    }
    return scores;
  }
  function tenGodCounts(chart){
    const counts=Object.fromEntries(Object.keys(TEN_GOD_BRIEF).map(g=>[g,0]));
    for(const pillar of [chart.year,chart.month,chart.day,chart.hour]){
      const sg=tenGod(chart.dayMaster,pillar.stem); if(sg) counts[sg]+=1;
      for(const h of HIDDEN_STEMS[pillar.branch]){ const hg=tenGod(chart.dayMaster,h.stem); if(hg) counts[hg]+=h.weight; }
    }
    return counts;
  }
  function dayMasterStrength(chart){
    const s=chart.elementScores, dm=chart.dayElement;
    const support=s[dm]+0.82*s[PRODUCED_BY[dm]];
    const drain=0.72*s[PRODUCES[dm]]+0.86*s[CONTROLS[dm]]+0.92*s[CONTROLLED_BY[dm]];
    const ratio=support/(support+drain+0.01);
    const stage=TWELVE_STAGE[chart.dayMaster][chart.month.branch];
    let stageBonus=0;
    if(["長生","冠帶","臨官","帝旺"].includes(stage)) stageBonus=0.06;
    if(["病","死","墓","絕"].includes(stage)) stageBonus=-0.06;
    const finalRatio=clamp(ratio+stageBonus,0,1);
    let label="中和"; if(finalRatio>=0.62) label="偏旺"; if(finalRatio>=0.72) label="旺極"; if(finalRatio<=0.42) label="偏弱"; if(finalRatio<=0.32) label="弱極";
    return {support,drain,ratio:finalRatio,label,stage};
  }
  function suggestUseful(chart){
    const dm=chart.dayElement, strong=chart.strength.ratio>=0.58;
    let balanceUseful = strong ? [PRODUCES[dm], CONTROLS[dm], CONTROLLED_BY[dm]] : [dm, PRODUCED_BY[dm]];
    let avoid = strong ? [dm, PRODUCED_BY[dm]] : [PRODUCES[dm], CONTROLS[dm], CONTROLLED_BY[dm]];
    const qt=(QIONGTONG[chart.dayMaster]||{})[chart.month.branch];
    const seasonalNeed=qt?qt.need:[]; const seasonalAvoid=qt?qt.avoid:[];
    const useful=[...new Set([...seasonalNeed,...balanceUseful])];
    const unfav=[...new Set([...seasonalAvoid,...avoid].filter(el=>!useful.includes(el)))];
    return {useful,avoid:unfav,seasonalNeed,seasonalAvoid,source:qt?.text || "依日主強弱與月令氣候取平衡。"};
  }
  function detectPattern(chart){
    const main=HIDDEN_STEMS[chart.month.branch][0].stem;
    const god=tenGod(chart.dayMaster,main);
    const hasReveal=[chart.year.stem,chart.month.stem,chart.hour.stem].some(s=>tenGod(chart.dayMaster,s)===god);
    const strength=chart.strength.label;
    let quality="普通"; let text=`月令本氣為 ${main}，對日主形成「${god}」，可視為${god}取格的基礎。`;
    if(hasReveal){quality="成格度較高"; text+=` ${god}透出天干，主題更明顯。`;}
    else {text+=` ${god}未明透，需看歲運引動。`;}
    if(["正官","正財","食神","正印"].includes(god) && chart.strength.ratio>0.42 && chart.strength.ratio<0.72){quality="穩定可用";}
    if(["七殺","傷官","劫財"].includes(god)){quality="波動性較高"; text+=" 投資上更要以紀律化解波動。";}
    return {god,quality,text};
  }
  function branchRelations(natalBranches,targetBranches){
    const notes=[]; let score=0; const all=[...natalBranches,...targetBranches];
    for(const nb of natalBranches){
      for(const tb of targetBranches){
        if(CLASH[nb]===tb){score-=8; notes.push({type:"沖",score:-8,text:`${nb}${tb}相沖：波動、變動或情緒反應放大。`});}
        if(SIX_COMBINE[nb]===tb){score+=4; notes.push({type:"合",score:4,text:`${nb}${tb}六合：有整合、協調或轉圜空間。`});}
        if(HARM[nb]===tb){score-=5; notes.push({type:"害",score:-5,text:`${nb}${tb}相害：暗耗、誤判或小問題累積。`});}
        if(BREAK[nb]===tb){score-=3; notes.push({type:"破",score:-3,text:`${nb}${tb}相破：計畫容易被打斷，宜留備案。`});}
        if(nb===tb && SELF_PUNISH.has(nb)){score-=3; notes.push({type:"自刑",score:-3,text:`${nb}${tb}自刑：容易內耗或執念加重。`});}
      }
    }
    for(const combo of THREE_COMBOS){
      const count=combo.branches.filter(b=>all.includes(b)).length;
      if(count>=3){score+=6; notes.push({type:"三合",score:6,text:`形成${combo.name}，${combo.element}氣成勢，需看其為喜或忌。`,element:combo.element});}
      else if(count===2){score+=2; notes.push({type:"半合",score:2,text:`有${combo.name}半合跡象，${combo.element}氣被引動。`,element:combo.element});}
    }
    return {score,notes};
  }
  function groupByBranch(branch){
    for(const key of Object.keys(GROUP_STAR)){ if(key.includes(branch)) return GROUP_STAR[key];}
    return null;
  }
  function emptyBranches(dayIndex){
    const group=Math.floor(dayIndex/10);
    return [["戌","亥"],["申","酉"],["午","未"],["辰","巳"],["寅","卯"],["子","丑"]][group] || [];
  }
  function shenSha(chart,targetPillars){
    const branches=targetPillars.map(p=>p.branch); const notes=[]; let score=0;
    const dm=chart.dayMaster;
    for(const b of branches){
      if((SHENSHA.tianyi[dm]||[]).includes(b)){score+=4; notes.push({name:"天乙",score:4,text:`${b}為天乙貴人：遇事較有緩衝，適合請教與求證。`});}
      if(SHENSHA.wenchang[dm]===b){score+=3; notes.push({name:"文昌",score:3,text:`${b}為文昌：適合研究財報、技術線型與交易紀錄。`});}
      if(SHENSHA.yangren[dm]===b){score-=5; notes.push({name:"羊刃",score:-5,text:`${b}臨羊刃：膽量上升但容易過度用力，忌槓桿。`});}
      if(SHENSHA.lushen[dm]===b){score+=2; notes.push({name:"祿神",score:2,text:`${b}臨祿神：執行力較佳，但不可貪多。`});}
    }
    const stars=groupByBranch(chart.day.branch) || groupByBranch(chart.year.branch);
    if(stars){
      for(const b of branches){
        if(b===stars.taohua){score-=1; notes.push({name:"桃花",score:-1,text:"桃花被引動：消息與情緒吸引力提高，防題材迷惑。"});}
        if(b===stars.yima){score+=1; notes.push({name:"驛馬",score:1,text:"驛馬被引動：適合調整、換股或檢視移動停利。"});}
        if(b===stars.huagai){score+=1; notes.push({name:"華蓋",score:1,text:"華蓋被引動：適合獨立研究，但防孤注一擲。"});}
        if(b===stars.jiangxing){score+=2; notes.push({name:"將星",score:2,text:"將星被引動：決斷力提高，仍須服從交易規則。"});}
      }
    }
    const empty=emptyBranches(chart.day.index);
    for(const b of branches){ if(empty.includes(b)){score-=2; notes.push({name:"空亡",score:-2,text:`${b}落空亡：訊號可能落空，宜等待確認。`});} }
    return {score,notes};
  }
  function buildChart(profile){
    const birth=adjustedBirthDate(profile); const tz=Number(profile.timezone||8);
    const year=yearPillar(birth,tz); const month=monthInfo(birth,tz); const day=dayPillar(birth); const hour=hourPillar(birth,day.stem);
    const chart={birth,year,month:month.pillar,day,hour,activeTerm:month.activeTerm,nextTerm:month.nextTerm,dayMaster:day.stem,dayElement:STEM_ELEMENT[day.stem],dayYinYang:YIN_YANG[day.stem],timezone:tz};
    chart.elementScores=elementScores(chart); chart.tenGodCounts=tenGodCounts(chart); chart.strength=dayMasterStrength(chart); chart.useful=suggestUseful(chart); chart.pattern=detectPattern(chart); chart.name=analyzeName(profile.name,profile.strokeOverride);
    chart.boundaryWarning=boundaryWarning(birth,tz);
    chart.luck=computeLuckCycles(profile,chart);
    return chart;
  }
  function boundaryWarning(date,tz=8){
    const n=nearestJie(date,tz); const minHours=Math.min(n.hoursToPrev,n.hoursToNext);
    if(minHours<=24){return `出生時間距離節氣交界約 ${Math.round(minHours)} 小時，建議用專業萬年曆校對。前節：${n.prev.name} ${fmtDT(n.prev.local)}；後節：${n.next.name} ${fmtDT(n.next.local)}。`;}
    return "";
  }
  function ageAt(birth,target){return (target-birth)/(365.2425*86400000);}
  function computeLuckCycles(profile,chart){
    const tz=Number(profile.timezone||8); const yYang=YIN_YANG[chart.year.stem]==="陽";
    const gender=profile.gender||"other";
    const forward = gender==="other" ? true : ((gender==="male" && yYang) || (gender==="female" && !yYang));
    const near=nearestJie(chart.birth,tz); const anchor=forward?near.next.local:near.prev.local;
    const days=Math.abs(anchor-chart.birth)/86400000; const startAge=days/3;
    const cycles=[];
    for(let i=0;i<10;i++){
      const ageStart=startAge+i*10; const ageEnd=ageStart+10;
      const pillar=nextPillar(chart.month,forward?i+1:-(i+1));
      // 大運起運：三日折一年，一日折四個月。以日數轉換為實際日期，比只換算年月更穩定。
      const startDate=addDays(chart.birth, Math.round(ageStart*365.2425));
      cycles.push({i,ageStart,ageEnd,pillar,startDate});
    }
    return {forward,startAge,anchor,cycles};
  }
  function currentLuck(chart,target){
    const age=ageAt(chart.birth,target);
    let found=chart.luck.cycles[0];
    for(const c of chart.luck.cycles){ if(age>=c.ageStart && age<c.ageEnd){found=c;break;} }
    return {...found,age};
  }
  function precisionReport(chart,target,profile={}){
    let score=100; const notes=[];
    const birthNear=nearestJie(chart.birth,chart.timezone);
    const birthHours=Math.min(birthNear.hoursToPrev,birthNear.hoursToNext);
    if(birthHours<=3){score-=28; notes.push(`出生時間距節氣僅約 ${Math.round(birthHours)} 小時，年柱／月柱需用專業萬年曆複核。`);} 
    else if(birthHours<=24){score-=14; notes.push(`出生時間距節氣約 ${Math.round(birthHours)} 小時，建議複核節氣時刻。`);} 
    const targetNear=nearestJie(target,chart.timezone);
    const targetHours=Math.min(targetNear.hoursToPrev,targetNear.hoursToNext);
    if(targetHours<=3){score-=18; notes.push(`目標時間距節氣僅約 ${Math.round(targetHours)} 小時，流月可能在盤中切換。`);} 
    else if(targetHours<=24){score-=8; notes.push(`目標時間距節氣約 ${Math.round(targetHours)} 小時，解讀宜保留。`);} 
    if(!chart.name.ready){score-=10; notes.push(chart.name.warning || "姓名筆畫未完整確認，姓名五格未納入。 ");}
    if(!profile.useSolarTime){score-=3; notes.push("未啟用真太陽時；若出生地經度與標準經線差距大，時柱可能需校正。 ");}
    const hour=target.getHours();
    if(hour===12 && target.getMinutes()===0){score-=3; notes.push("目標時間為中午預設值；若用於盤前／盤中，建議選擇實際時段。 ");}
    const label=score>=90?"高":score>=78?"中高":score>=65?"中":score>=50?"偏低":"低";
    if(notes.length===0) notes.push("排盤條件穩定，未見節氣交界或姓名字庫缺漏。 ");
    return {score:clamp(Math.round(score),0,100),label,notes};
  }
  function targetPillars(date,chart){
    const tz=chart.timezone||8; const year=yearPillar(date,tz); const month=monthInfo(date,tz); const day=dayPillar(date);
    return {year,month:month.pillar,day,activeTerm:month.activeTerm,nextTerm:month.nextTerm};
  }
  function elementImpact(chart,pillars,luck){
    const counts=Object.fromEntries(ELEMENTS.map(el=>[el,0]));
    const all=[pillars.year,pillars.month,pillars.day,luck?.pillar].filter(Boolean);
    for(const p of all){counts[p.stemEl]+=1.1; counts[p.branchEl]+=0.7; for(const h of HIDDEN_STEMS[p.branch]||[]) counts[STEM_ELEMENT[h.stem]]+=0.25*h.weight;}
    let score=0; const notes=[];
    for(const el of ELEMENTS){
      if(chart.useful.useful.includes(el) && counts[el]>0){const v=Math.min(10,Math.round(counts[el]*4)); score+=v; notes.push({label:`喜用 ${el}`,score:v,text:`日期／大運引動 ${el}，符合命局所需。`});}
      if(chart.useful.avoid.includes(el) && counts[el]>0){const v=-Math.min(10,Math.round(counts[el]*4)); score+=v; notes.push({label:`忌避 ${el}`,score:v,text:`日期／大運增加 ${el}，容易放大命局壓力。`});}
    }
    return {score,notes,counts};
  }
  function tenGodImpact(chart,pillars,luck){
    const rows=[]; let score=0;
    const all=[{name:"流年",p:pillars.year,weight:0.9},{name:"流月",p:pillars.month,weight:1.0},{name:"流日",p:pillars.day,weight:1.2},{name:"大運",p:luck?.pillar,weight:1.1}].filter(x=>x.p);
    for(const x of all){
      const god=tenGod(chart.dayMaster,x.p.stem); let base=(GOD_INVEST_STYLE[god]?.score||0)*x.weight;
      if(["正財","偏財"].includes(god) && chart.strength.ratio<0.45) base-=6*x.weight;
      if(["正財","偏財"].includes(god) && chart.strength.ratio>0.55) base+=3*x.weight;
      if(["七殺","傷官","劫財"].includes(god) && chart.strength.ratio<0.42) base-=3*x.weight;
      score+=base;
      rows.push({label:`${x.name} ${x.p.text} ${god}`,score:Math.round(base),text:GOD_INVEST_STYLE[god]?.tone || TEN_GOD_BRIEF[god] || ""});
    }
    return {score:Math.round(score),notes:rows};
  }
  function flowImpact(chart,pillars){
    const allNatal=[chart.year,chart.month,chart.day,chart.hour]; const allTarget=[pillars.year,pillars.month,pillars.day];
    const relation=branchRelations(allNatal.map(p=>p.branch),allTarget.map(p=>p.branch));
    let flow=0; const notes=[...relation.notes];
    for(const p of allTarget){
      if(PRODUCES[p.stemEl]===p.branchEl){flow+=2; notes.push({type:"干支相生",score:2,text:`${p.text} 天干生地支，氣勢有流通。`});}
      if(CONTROLS[p.stemEl]===p.branchEl){flow-=2; notes.push({type:"干支相剋",score:-2,text:`${p.text} 天干剋地支，執行易有拉扯。`});}
      const stage=TWELVE_STAGE[chart.dayMaster][p.branch];
      if(["長生","臨官","帝旺"].includes(stage)){flow+=3; notes.push({type:"十二運",score:3,text:`日主逢${p.branch}為${stage}，行動力較足。`});}
      if(["死","墓","絕"].includes(stage)){flow-=3; notes.push({type:"十二運",score:-3,text:`日主逢${p.branch}為${stage}，宜保守與留現金。`});}
    }
    return {score:relation.score+flow,notes};
  }
  function qiongTongImpact(chart,pillars){
    const qt=(QIONGTONG[chart.dayMaster]||{})[pillars.month.branch];
    if(!qt) return {score:0,notes:[]};
    const els=[pillars.year.stemEl,pillars.year.branchEl,pillars.month.stemEl,pillars.month.branchEl,pillars.day.stemEl,pillars.day.branchEl];
    let score=0; const notes=[{label:"調候",score:0,text:qt.text}];
    for(const el of qt.need){if(els.includes(el)){score+=4; notes.push({label:`調候得 ${el}`,score:4,text:`目標日帶 ${el}，有助於調候。`});}}
    for(const el of qt.avoid){if(els.includes(el)){score-=3; notes.push({label:`調候忌 ${el}`,score:-3,text:`目標日帶 ${el}，需防氣候偏頗。`});}}
    return {score,notes};
  }
  function nameImpact(chart){
    const n=chart.name; if(!n || !n.ready) return {score:0,notes:[{label:"姓名",score:0,text:"姓名筆畫不足或未輸入，未納入評分。"}]};
    let score=0; const notes=[];
    for(const el of [n.personalityElement,n.totalElement]){
      if(chart.useful.useful.includes(el)){score+=2; notes.push({label:`姓名補 ${el}`,score:2,text:`姓名五格帶 ${el}，與喜用相合，作為小幅加分。`});}
      if(chart.useful.avoid.includes(el)){score-=2; notes.push({label:`姓名偏 ${el}`,score:-2,text:`姓名五格帶 ${el}，與忌避相疊，作為小幅扣分。`});}
    }
    score += Math.max(-4,Math.min(4,n.nameScore/10));
    notes.push({label:"姓名五格",score:Math.round(Math.max(-4,Math.min(4,n.nameScore/10))),text:`五格綜合為 ${n.overallLabel}，僅作長期人格與風格輔助，不主導單日買賣。`});
    return {score:Math.round(score),notes};
  }
  function forecast(profile,date){
    const chart=buildChart(profile); const target=new Date(date);
    if(Number.isNaN(target.getTime())) throw new Error("Invalid target date");
    if(target.getHours()===0 && target.getMinutes()===0 && target.getSeconds()===0) target.setHours(9,30,0,0);
    const pillars=targetPillars(target,chart); const luck=currentLuck(chart,target);
    let score=60 + (RISK_ADJUST[profile.risk]||0); const breakdown=[{label:"基礎分",score:60,text:"以中性觀察分開始，再依命局、日期與風控加減。"}];
    const ei=elementImpact(chart,pillars,luck); score+=ei.score; breakdown.push(...ei.notes);
    const ti=tenGodImpact(chart,pillars,luck); score+=ti.score; breakdown.push(...ti.notes);
    const fi=flowImpact(chart,pillars); score+=fi.score; breakdown.push(...fi.notes.map(n=>({label:n.type,score:n.score,text:n.text})));
    const qi=qiongTongImpact(chart,pillars); score+=qi.score; breakdown.push(...qi.notes);
    const ss=shenSha(chart,[pillars.year,pillars.month,pillars.day]); score+=ss.score; breakdown.push(...ss.notes.map(n=>({label:n.name,score:n.score,text:n.text})));
    const ni=nameImpact(chart); score+=ni.score; breakdown.push(...ni.notes);
    const boundary=boundaryWarning(target,chart.timezone); if(boundary){score-=2; breakdown.push({label:"節氣交界",score:-2,text:boundary});}
    const precision=precisionReport(chart,target,profile);
    if(precision.score<75){score-=3; breakdown.push({label:"精準度保留",score:-3,text:`可信度 ${precision.label} ${precision.score}/100：${precision.notes.join(" ")}`});}
    const rawScore=Math.round(score); const finalScore=clamp(rawScore,0,100); const grade=gradeOf(finalScore);
    const stance=stanceOf(finalScore,breakdown,chart,profile);
    const riskFlags=buildRiskFlags(finalScore,breakdown,chart,pillars,luck,profile);
    const advice=buildAdvice(finalScore,chart,pillars,luck,riskFlags,profile,precision);
    return {chart,target,pillars,luck,score:finalScore,rawScore,grade,stance,riskFlags,advice,breakdown,precision,elementImpact:ei,tenGodImpact:ti,flowImpact:fi,qiongTongImpact:qi,shenSha:ss};
  }
  function gradeOf(score){if(score>=82)return"A"; if(score>=70)return"B"; if(score>=58)return"C"; if(score>=46)return"D"; return"E";}
  function stanceOf(score,breakdown,chart,profile){
    if(score>=82) return "可按計畫進攻，但仍禁止臨盤失控加碼";
    if(score>=70) return "偏順，可小到中部位依紀律執行";
    if(score>=58) return "中性，適合觀察、研究或小額試單";
    if(score>=46) return "偏保守，宜減少交易頻率並嚴守停損";
    return "高風險日，建議觀察為主，不宜重倉或槓桿";
  }
  function buildRiskFlags(score,breakdown,chart,pillars,luck,profile){
    const flags=[];
    const unit=Number(profile.riskUnit||1);
    if(score<58) flags.push("當日分數偏低，先以保護本金為優先。");
    if(breakdown.some(x=>x.label.includes("沖"))) flags.push("有沖象，行情或情緒容易劇烈波動，避免追價。 ");
    if(breakdown.some(x=>x.label.includes("劫財")||x.label.includes("羊刃"))) flags.push("劫財／羊刃訊號出現，禁止槓桿、攤平與臨盤放大部位。 ");
    if(chart.strength.ratio<0.45 && ["正財","偏財"].includes(tenGod(chart.dayMaster,pillars.day.stem))) flags.push("身弱逢財，看到機會也要先控倉，不宜一次押重。 ");
    if(profile.requireMarketConfirm!==false) flags.push("命理只當第二層濾網；標的必須同時通過你的基本面、技術面或量價確認。 ");
    flags.push(`單筆最大虧損以帳戶 ${unit.toFixed(2)}% 為上限；若停損距離過大，縮小張數而不是放寬停損。 `);
    if(profile.horizon==="day") flags.push("日內交易模式：若開盤 30 分鐘方向不清，避免為了分數而硬做。 ");
    if(profile.horizon==="position") flags.push("波段／部位交易模式：單日分數只影響加減碼節奏，不應推翻長線投資論點。 ");
    flags.push("任何進場都先寫明停損價、停利條件與取消交易條件。 ");
    return [...new Set(flags)];
  }
  function buildAdvice(score,chart,pillars,luck,flags,profile,precision){
    const dayGod=tenGod(chart.dayMaster,pillars.day.stem); const dayBrief=TEN_GOD_BRIEF[dayGod]||"";
    const unit=Number(profile.riskUnit||1);
    const horizonLabel=profile.horizon==="day"?"日內／短打":profile.horizon==="position"?"波段／部位":"隔日到數週波段";
    const pos = score>=82?"可用計畫部位的 40%–60%":score>=70?"可用計畫部位的 25%–45%":score>=58?"以 10%–25% 試單或觀察為主":score>=46?"建議 0%–15%，只做必要調整":"建議 0%，不做新倉或槓桿";
    const style = score>=70?"若已有明確標的與交易計畫，可分批，不追市價。":score>=58?"適合研究清單、回測策略、等待突破或回測確認。":"適合檢查持倉風險、降低噪音交易、暫停衝動單。";
    const precisionText=precision?` 排盤可信度：${precision.label} ${precision.score}/100。`:"";
    return `交易週期：${horizonLabel}。流日 ${pillars.day.text} 對你形成「${dayGod}」。${dayBrief} 今日建議部位：${pos}；單筆風險上限 ${unit.toFixed(2)}%。${style}${precisionText}`;
  }
  function scan(profile,startDate,days=30){const arr=[]; for(let i=0;i<days;i++){const d=addDays(startDate,i); arr.push(forecast(profile,d));} return arr;}
  function analyzeName(name,override=""){
    const clean=String(name||"").replace(/\s+/g,""); if(!clean) return {ready:false,warning:"未輸入姓名"};
    const overrideNums=String(override||"").split(/[，,\s]+/).filter(Boolean).map(x=>Number(x)).filter(n=>Number.isFinite(n)&&n>0);
    const chars=[...clean]; const strokes=[]; const unknown=[];
    chars.forEach((ch,i)=>{const st=overrideNums[i] || KNOWN_STROKES[ch]; if(st) strokes.push(st); else {strokes.push(0); unknown.push(ch);}});
    if(strokes.some(n=>!n)) return {ready:false,chars,strokes,unknown,warning:`缺少康熙筆畫：${unknown.join("、")}。請在設定輸入覆寫筆畫。`};
    const surname=strokes[0]; const given=strokes.slice(1); const sum=strokes.reduce((a,b)=>a+b,0);
    const tian=surname+1; const ren=surname+(given[0]||1); const di=given.length>1?given.reduce((a,b)=>a+b,0):((given[0]||1)+1); const zong=sum; const wai=zong-ren+1;
    const grids={天格:tian,人格:ren,地格:di,外格:wai,總格:zong};
    const gridRows=Object.entries(grids).map(([k,v])=>({name:k,value:v,element:numberElement(v),luck:numberLuck(v)}));
    const nameScore=gridRows.reduce((s,r)=>s+(r.luck.label==="吉"?8:r.luck.label==="半吉"?2:-6),0);
    const overallLabel=nameScore>=24?"吉勢較明":nameScore>=8?"平穩可用":nameScore>=-8?"吉凶參半":"需以八字喜用修正";
    return {ready:true,chars,strokes,grids,gridRows,personalityElement:numberElement(ren),totalElement:numberElement(zong),nameScore,overallLabel,warning:unknown.length?`部分字未確認：${unknown.join("、")}`:""};
  }
  function numberElement(n){return NAME_ELEMENT_BY_DIGIT[mod(n,10)];}
  function numberLuck(n){const v=((n-1)%81)+1; if(GOOD_STROKE_NUMBERS.has(v)) return {label:"吉",value:v}; if(MID_STROKE_NUMBERS.has(v)) return {label:"半吉",value:v}; return {label:"凶",value:v};}
  function loadProfile(){try{return {...DEFAULT_PROFILE,...(JSON.parse(localStorage.getItem(STORAGE_KEY)||"null")||{})};}catch{return {...DEFAULT_PROFILE};}}
  function saveProfile(p){localStorage.setItem(STORAGE_KEY,JSON.stringify(p));}
  function clearProfile(){localStorage.removeItem(STORAGE_KEY);}
  function hasProfile(p){return !!(p.name && p.birthDate && p.birthTime);}
  global.BaZiEngine={STORAGE_KEY,DEFAULT_PROFILE,mod,clamp,pad,fmt,fmtDT,addDays,esc,gzFromIndex,pillarToIndex,nextPillar,julianDay,sunLongitude,solarTermsForYear,nearestJie,adjustedBirthDate,yearPillar,monthInfo,dayPillar,hourPillar,tenGod,elementScores,dayMasterStrength,suggestUseful,detectPattern,buildChart,forecast,scan,analyzeName,loadProfile,saveProfile,clearProfile,hasProfile,currentLuck,precisionReport,emptyBranches,shenSha,branchRelations};
})(typeof window !== "undefined" ? window : globalThis);
