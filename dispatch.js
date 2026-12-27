'use strict';
const endings={
 rush:['长夜速穿','·','到达湖边','速度和疲劳都留在了回放里。'],
 withdraw:['主动中止','·','计时结束','回看本次行走。'],
 found:['风雪里亮起了橙灯','A','电台里的回声终于和身边的声音重合。你被找到，这次山程在这里结束。','信号锁定后可以降低回传耗电。等待时，天气和保暖仍在变化。'],
 heard:['雾中传来三声哨响','A','没有锁定电台。最后一声回应从身后传来，搜寻人员循着动静找到了你。','出声和亮灯也能推进搜索。体力、风雪和余电决定了还能尝试几次。'],
 cold:['失温前的最后一次回声','D','你的手指再也按不动按键。保暖耗尽，模拟搜救中止。','等候期间湿衣和风压加快热量流失。暖包只争取时间，不能保证获救。'],
 silent:['无人应答','C','搜索窗口关闭，山梁上仍然没有回音。','这一次始终没有锁定信号。沉默等待也消耗时间和保暖。'],
 suspended:['搜索暂时中断','C','回执还在，搜索窗口却已经关闭。联络成功并不意味着已经获救。','游戏的搜索窗口有时间和回合限制。只等回执，可能耗尽这段窗口。'],
 down:['及时下撤','S','你放弃了继续向前，带着剩余的体力抵达接应点。','主动结束危险行程和走到终点同样值得记录。下撤本身也要消耗时间和体力。'],
 finish:['南塬村的灯亮了','B','模拟行程结束。抵达不代表这段经历可以复制。','复盘一路的选择。现实中请遵守禁令，不要进入禁穿区域。'],
 fail:['山程中止','D','本次行程因险情中止。','一次小的损失，叠加持续暴露，可能耗尽最后的余量。'],
 live:['行程记录','·','本次山程仍在进行。','留意压力和体力的变化。压力过高会增加移动时的平衡消耗。']
};
const archivesKey='qinling.reports.14';
const safeText=t=>String(t??'').replace(/[&<>"]/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[s]));
function archives(){
 try{const rows=JSON.parse(localStorage.getItem(archivesKey));return Array.isArray(rows)?rows.filter(r=>r&&Array.isArray(r.events)&&Object.hasOwn(endings,r.code)).slice(0,8):[]}catch{return []}
}
function keepReport(r){
 try{
  const old=archives();
  if(old.some(x=>x.uid===r.uid))return true;
  const reports=[r,...old].slice(0,8);
  try{localStorage.setItem(archivesKey,JSON.stringify(reports));return true}
  catch{
   // Preserve the older reports. A tight quota must not erase text history.
   const small={...r,replay:undefined,limited:!!r.replay};
   localStorage.setItem(archivesKey,JSON.stringify([small,...old].slice(0,8)));return !r.replay
  }
 }catch{return false}
}
function reportFor(code,a,extra={}){
 const drill=!!(lesson||detour?.training),past=drill&&!a?.rush?[]:book.log;
 const events=[],path=[...past];
 if(detour?.prior)path.push(detour.prior);
 if(a)path.push(a);
 const area=a?.info[0]||chapters[18][0],search=extra.search;
 let peak=0,wind=0,damage=0;
 for(let [i,s] of path.entries()){
  const at=s===a?area:s===detour?.prior?detour.origin:chapters[(book.start||0)+i]?.[0];
  peak=Math.max(peak,s.peakStress||0);wind=Math.max(wind,s.windMax||s.wind||0);damage+=s.damage||0;
  for(const e of s.records||[])events.push({at,clock:e.clock,title:e.title||eventInfo[e.type]?.[0]||'途中',desc:e.desc,
   detail:[e.detail,e.loss?'生命 −'+e.loss:'',e.weather,e.stress!=null?'压力 '+e.stress:''].filter(Boolean).join(' · ')})
 }
 if(detour?.prior)events.splice((past.reduce((n,s)=>n+(s.records?.length||0),0)+(detour.prior.records?.length||0)),0,
  {at:detour.origin,clock:'转移前',title:'决定下撤',desc:valleys[detour.id].title,detail:'体力 '+Math.ceil(detour.prior.stamina)+' · 保暖 '+Math.ceil(detour.prior.heat)});
 if(code!=='live'){
  const route=path.map(s=>s.routeReview||walkSummary(s)).find(Boolean);
  if(route)events.push({at:'九层石海',clock:'行程结束后',title:'石海足迹',desc:'步行 '+route.walk+' 米 · 重返旧处 '+route.returns+' 次',detail:(route.basin?'曾进入侧沟 · ':'')+'横移与折返多走约 '+route.extra+' 米'})
 }
 if(a&&code==='fail')events.push({at:area,clock:a.clock,title:extra.title||'行动中止',desc:a.lastHit||a.node[0],detail:a.weather+' · '+a.air+'°C · 体力 '+Math.round(a.stamina)+' · 保暖 '+Math.round(a.heat)});
 if(search){
  events.push({at:area,clock:search.start,title:'发起模拟搜救',desc:a.weather,detail:'保暖 '+Math.ceil(a.heat)+' · 电量 '+Math.floor(a.batt)+'% · 体力 '+Math.floor(a.stamina)},...search.log)
 }
 let replay;
 if(code!=='live'){
  if(a?.g)trailLog.sample(a,true);
  replay=trailLog.build(path,search)
 }
 const end=endings[code],last=path.at(-1)||{},clock=a?.clock||'第5日 · 抵达';
 const mode=a?.rush?'长夜速穿 · '+(a.rush.demo?'示范 · ':a.rush.taken?'接手 · ':'')+(a.rush.light?'轻装':'保暖'):drill?'独立演练':isPick(book)?'选点行走':'主线行走';
 let uid=[book.run,mode,code,area,clock,a?.eventSeed||last.elapsed,events.length,search?.minutes].join('|');
 if(replay)uid+='|'+replay.sections.map(q=>q.i+'-'+q.data.length+'-'+q.data.slice(-32,-24)).join('.');
 if(search)uid+=search.log.map(e=>e.title).join('/');
 const advice=extra.advice||end[3];
 const insight=peak>=80?'压力曾达到 80 或更高，赶路时平衡消耗更大。':damage?'累计受伤损失 '+damage+' 点生命。':wind>=15?'途中出现过强风，留给失误的余地更小。':'';
 return {code,uid,replay,area,clock,mode,level:isHard(),title:extra.title||end[0],advice,insight,wind:Math.round(wind),
   peak:Math.round(peak),heat:Math.ceil(search?.heat??last.heat??100),health:Math.ceil(last.health??100),events:events.slice(-80)}
}
function reportPage(r,back,label='返回',storeFailed=false){
 const e=endings[r.code],stamp=r.mode?.startsWith('长夜速穿')?'速穿复盘':r.code==='live'?'进行中':'评价 '+e[1];
 const rows=r.events.slice().reverse().map(t=>`<li><small>${safeText(t.clock)}　${safeText(t.at||'模拟搜救')}</small>
  <div><b>${safeText(t.title)}</b>　${safeText(t.desc)}</div><small>${safeText(t.detail)}</small></li>`).join('');
 showModal(safeText(r.mode)+'　/　'+safeText(r.level)+'　·　事故复盘',r.title,`
 <div class="afterHead"><strong>${stamp}</strong><span>${safeText(r.area)}<br>${safeText(r.clock)}</span></div>
 ${r.replay?'<button id="reviewRoute" class="replayOpen">'+replayIcon('play')+'<span>事故还原<small>回放轨迹，查看险情出现的那一步</small></span>›</button>':r.code==='live'?'':'<p class="notice">这份记录没有保存轨迹，仍可查阅文字复盘。</p>'}
 <div class="afterNums"><span>压力峰值<b>${+r.peak}</b></span><span>最大风速<b>${+r.wind} m/s</b></span><span>生命<b>${+r.health}</b></span><span>保暖<b>${+r.heat}</b></span></div>
 <p>${safeText(r.insight)}${safeText(r.advice)}</p>
 ${storeFailed?'<p class="notice">浏览器无法保存这份复盘。</p>':''}
 <div class="logCaption">关键时刻　·　最近在前</div><ol class="eventList">${rows||'<li>还没有记录到独立事件。</li>'}</ol>
 <small>虚构情境与评价，仅供风险警示。禁止擅自穿越鳌太线。</small>`,
 [[label,back,'primary'],...(r.code==='live'?[['历史复盘',()=>historyPage(()=>reportPage(r,back,label))]]:[])],back);
 panel.classList.add('fieldPanel');
 if($('reviewRoute'))$('reviewRoute').onclick=()=>openReplay(r.replay,()=>reportPage(r,back,label,storeFailed),r.title)
}
function historyPage(back=drills){
 const history=archives();
 showModal('本机记录　/　最近 8 份','事故复盘',`
 <p>下撤、抵达、行动中止和模拟搜救的结局会留在当前浏览器。及时下撤可获最高评价。</p>
 <div class="historyRows">${history.map((r,i)=>`<button data-report="${i}"><strong>${endings[r.code][1]}</strong>
 <span>${safeText(r.title)}<small>${safeText(r.mode)} · ${safeText(r.area)} · ${safeText(r.clock)}${r.replay?' · 可回放':''}</small></span>›</button>`).join('')||'<p>还没有复盘。可在险情演练中查看事故还原示例。</p>'}</div>`,
 [['返回',back]],back);
 panel.querySelectorAll('[data-report]').forEach(b=>b.onclick=()=>reportPage(history[+b.dataset.report],()=>historyPage(back),'返回列表'))
}
function reviewButton(r,back=home){
 const saved=keepReport(r);
 return [(r.replay?'事故复盘与回放 · ':'事故复盘 · ')+endings[r.code][1],()=>reportPage(r,back,back===home?'返回开场':'返回结局',!saved)]
}
function mindStrip(a){
 return `<div class="mindStrip"><span>独行压力　<b>${mindState(a)} · ${Math.round(a.stress)}</b></span><i><u style="width:${a.stress}%"></u></i></div>`
}
function fieldMenu(){
 save();
 const wait=Math.ceil(p.breatheAt-p.elapsed),locked=p.episode||p.bull||p.exposed;
 const hint=locked?'当前险情未解除':wait>0?'再行进 '+wait+' 秒':p.stress<10?'状态平稳':p.drink<=2?'水分不足':'';
 const options=[['打开模拟搜救',()=>searchUI(startSearch(p),fieldMenu),'primary'],
  [hint||'调整呼吸 · 4 分钟 / 水分 −2',()=>{if(settleMind(p)){save();updateHud();fieldMenu()}}],
  ['行程复盘',()=>reportPage(reportFor('live',p),fieldMenu)],['返回行走',resume]];
 if(!detour&&!lesson)options.splice(1,0,['评估下撤',()=>openAtlas(undefined,fieldMenu)]);
 showModal('独行手记　/　'+p.clock,p.node[0],`
 ${mindStrip(p)}<p>${moodFactors(p).join('、')||'周围暂时平静'}。压力过高会加快行进中的平衡消耗。稳步、休整和调整呼吸能缓解压力。</p>
 <p class="notice">搜救仅为本地剧情，不会发出真实求救信息。山程可从分支前继续。</p>`,options,pause);
 $('options').children[options.length-3].disabled=!!hint
}
function soloStep(a,dt){
 if((lesson&&lesson!=='alone')||detour?.training)return false;
 moodTick(a,dt);
 if(a.episode||a.bull||a.exposed||a.canAct||a.safeToWait||a.impact>.05||a.z>a.end-6)return false;
 if(followUp(a))save();
 evidenceStep(a,dt,lesson==='alone');
 return false
}
function openTale(k){
 const [title,desc,choices]=tales[k];
 p.auto=false;save();
 const actions=choices.map(([label,,cost],i)=>[label+(cost.batt?'　·　电量 −'+(-cost.batt)+'%':''),()=>{
  const outcome=decide(p,k,i);
  if(!outcome)return;
  if(p.clue)p.clue.done=true;
  save();updateHud();
  showModal('独行手记　/　'+p.clock,label,`<p>${outcome.reply}</p>${mindStrip(p)}<p class="notice">${outcome.result}</p>`,
    [['继续行走',resume,'primary'],['状态与求援',fieldMenu]],resume)
 }]);
 showModal('独行手记　/　'+p.clock,title,`<p>${desc}</p>${mindStrip(p)}`,actions,resume,true);
 choices.forEach((q,j)=>{$('options').children[j].disabled=p.batt<-(q[2].batt||0)})
}
function radioArt(q){
 let contours='',wave='';
 for(let i=0;i<9;i++){
  const h=35+i*5;
  contours+=`<path d="M-4 ${h} Q62 ${h-7} 86 ${h+3} T184 ${h-17} T290 ${h-6} T486 ${h-18}"/>`
 }
 for(let i=0;i<=440;i+=2){
  const envelope=.08+.92*Math.exp(-(((i/440-q.band/100)*10)**2));
  wave+=`${i?'L':'M'}${i} ${(53+envelope*(24*Math.sin(i*1.2)+12*Math.cos(i*2.11))).toFixed(1)}`
 }
 return `<svg class="radioArt" viewBox="0 0 440 94" preserveAspectRatio="none" aria-hidden="true">
  <g fill="none" stroke="#57959b" opacity=".22">${contours}</g>
  <path d="${wave}" stroke="#81edcf" fill="none" stroke-width="1.4"/>
  <g id="dialNeedle" transform="translate(${q.dial*4.4} 0)"><path stroke="#ffba74" stroke-width="2" d="M0 12 V94"/><path d="M-6 8h12L0 17z" fill="#ffba74"/></g></svg>`
}
function searchUI(q,back){
 const power=strength(q),last=q.log.at(-1),risk=searchWeather(q);
 const tip=q.batt<(q.locked?4:8)?'电量不足以发信。可选择回应、等待或使用剩余灯光。':'拖动橙线对准波峰，强度达到 72% 后发信。';
 const buttons=searchActions(q).map(([k,name,n,c])=>`<button data-response="${k}" ${n>(c==='电量'?q.batt:c==='体力'?q.stamina:q.patch)?'disabled':''}>${name}<small>${n?c+' −'+n+(c==='电量'?'%':''):'体力 +9'} · ${k==='send'?6:k==='wait'?15:10} 分</small></button>`).join('');
 const leave=()=>showModal('退出模拟搜救','放弃这次搜索？','<p>本次调谐和应答记录将清除，山程的物资和进度不会改变。</p>',
  [['继续搜索',()=>searchUI(q,back),'primary'],['退出分支',back]],()=>searchUI(q,back));
 showModal('本地模拟　/　不会发出真实求救信息',q.locked?'已接通 · 保持联络':'风雪搜救',`
 <div class="radioGrid"><div class="signalBox">
 <div class="readLine"><b>${q.locked?'已锁定':'搜寻信号'}</b><span id="dialMeter">强度 ${power}%</span></div>
 <label>${radioArt(q)}<input id="dialBar" aria-label="调谐信号" type="range" min="0" max="100" value="${q.dial}"></label>
 <div class="tuneTip">${tip}</div>
 <div class="readLine"><span>搜索进度</span><b>${q.progress}%</b></div><div class="searchMeter"><i style="width:${q.progress}%"></i></div>
 <div class="readLine"><span>${risk>.68?'风雪强烈':risk>.39?'能见度低':'风雪减弱'}</span><span>${q.round} / 12 轮 · ${q.minutes} / 110 分</span></div>
 </div><div class="radioOps"><div class="afterNums"><span>电量<b>${q.batt}%</b></span><span>保暖<b>${q.heat}</b></span><span>体力<b>${q.stamina}</b></span><span>暖包<b>${q.patch}</b></span></div>
 <div class="lastCall" aria-live="polite">${last?last.desc+'<br>'+last.detail:'风里夹着一阵电流声。每次操作都要消耗时间，保暖归零将中止搜索。'}</div>
 <div class="signals">${buttons}</div></div></div>`,[],leave);
 panel.classList.add('fieldPanel','radioPanel');
 $('dialBar').oninput=e=>{
  q.dial=+e.target.value;
  $('dialNeedle').setAttribute('transform','translate('+q.dial*4.4+' 0)');
  $('dialMeter').textContent='强度 '+strength(q)+'%';
  $('dialMeter').classList.toggle('locked',strength(q)>=72)
 };
 $('dialBar').oninput({target:$('dialBar')});
 const art=panel.querySelector('.radioArt');
 function tune(e){
  const rect=art.getBoundingClientRect(),input=$('dialBar');
  input.value=String(Math.round(limit((e.clientX-rect.left)/rect.width)*100));
  input.oninput({target:input})
 }
 art.onpointerdown=e=>{art.setPointerCapture(e.pointerId);tune(e)};
 art.onpointermove=e=>{if(art.hasPointerCapture(e.pointerId))tune(e)};
 panel.querySelectorAll('[data-response]').forEach(b=>b.onclick=()=>{
  if(!searchTurn(q,b.dataset.response))return;
  radioSound(q.locked);
  if(q.end)endSearch(q,back);
  else searchUI(q,back)
 })
}
function endSearch(q,back){
 const report=reportFor(q.end,p,{search:q}),e=endings[q.end],failed=!keepReport(report);
 const show=()=>showModal('模拟搜救　/　评价 '+e[1],e[0],`
 <p>${e[2]}</p><div class="afterNums"><span>用时<b>${q.minutes} 分</b></span><span>进度<b>${q.progress}%</b></span><span>保暖<b>${q.heat}</b></span><span>余电<b>${q.batt}%</b></span></div>
 <p class="notice">禁止擅自穿越鳌太线。模拟结果不能用于判断现实救援条件。</p>`,
 [['事故复盘',()=>reportPage(report,show,'返回结局',failed),'primary'],['再试一次',()=>searchUI(startSearch(p),back)],
 [lesson==='radio'?'其他演练':'回到求援前',lesson==='radio'?drills:resume],['返回开场',home]],home);
 show()
}
// The walking mix is muted while the radio is open. Give each response a short
// burst of filtered static, gated by the same user-controlled sound switch.
function radioSound(lock){
 if(!ambient||!audio||document.hidden||!noise||audio.state!=='running')return;
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),vol=audio.createGain();
 const now=audio.currentTime;
 src.buffer=noise;filter.type='bandpass';filter.frequency.value=lock?1760:940;filter.Q.value=1.65;
 src.connect(filter);filter.connect(vol);vol.connect(audio.destination);
 vol.gain.setValueAtTime(.055,now);vol.gain.exponentialRampToValueAtTime(.0001,now+.11);
 if(lock){vol.gain.setValueAtTime(.052,now+.14);vol.gain.exponentialRampToValueAtTime(.0001,now+.26)}
 src.start(now,1);src.stop(now+.29)
}
