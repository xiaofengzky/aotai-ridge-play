'use strict';
// The practice run shares terrain, weather and controls, but never writes to the journey.
let lesson=null;
function drills(){
 if(loading)return;
 active=false;
 const cards=Object.entries(eventInfo).filter(([k])=>k!=='powder').sort(([a],[b])=>{
  const first=['charge','flood','gust'];return (first.includes(a)?first.indexOf(a):3)-(first.includes(b)?first.indexOf(b):3)
 }).map(([key,[name,,i]])=>`<button data-test="${key}"><strong>${name}</strong><small>${chapters[i][0]}</small></button>`).join('');
 showModal('V23　/　独立演练不影响山程存档','险情演练',`
 <button class="replayOpen" id="summerDrill">${glyph('feet')}<span>夏日山脊<small>草甸、碎石与一场过路雨</small></span><em>听脚下</em></button>
 <button class="replayOpen rushLaunch" id="rushDrill">${glyph('feet')}<span>长夜速穿<small>连续三段山脊 · 轻装与保暖</small></span><em>特别篇</em></button>
 <button class="replayOpen" id="demoRoute">${replayIcon('play')}<span>事故还原<small>同一场白毛风，两种选择</small></span><em>对比回放</em></button>
 <div class="wildPair">
 <button data-test="sea"><strong>石海寻路</strong><small>九层石海 · 自由行走</small></button>
 <button data-test="front"><strong>风雪过境</strong><small>山脊 · 一分钟天气变化</small></button></div>
 <div class="seasonPair newRuns">
 <button class="baseDrill" data-test="radio">${glyph('signal')}<span><strong>风雪搜救</strong><small>调谐信号，争取时间</small></span></button>
 <button class="baseDrill snowWalk" data-test="alone">${glyph('feet')}<span><strong>独行回声</strong><small>冷杉林 · 建议开启声音</small></span></button></div>
 <div class="seasonPair"><button class="baseDrill snowWalk" data-test="powder">${glyph('feet')} <span><strong>雪地留痕</strong><small>新雪渐深，脚步渐沉</small></span></button>
 <button class="baseDrill" data-test="base">${glyph('tent')} <span><strong>雪地营地</strong><small>选址、加固帐篷，留意阵风</small></span></button></div>
 <div class="drillGrid">${cards}</div>`,[['历史复盘',()=>historyPage(drills)],['返回开场',home,'secondary']],home);
 panel.classList.add('drillPanel');
 $('summerDrill').onclick=summerIntro;
 $('rushDrill').onclick=()=>rushIntro(drills);
 $('demoRoute').onclick=()=>openReplay(trainingCases[0],drills,'白毛风',0);
 panel.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>beginDrill(b.dataset.test))
}
function summerIntro(){
 showModal('独立演练　/　约 1 分钟','夏日山脊',
  '<p>从鳌山大梁的草甸起步。风会先变，随后是雨。试试走到路边，再踩回碎石上。</p><p class="notice">模拟场景，不影响山程存档。禁止擅自穿越鳌太线。</p>',
  [['开启声音并出发',()=>{if(!ambient)$('sound').click();beginDrill('summer')},'primary'],
   ['脚步音量与试听',()=>ridgeSteps.settings(summerIntro)],['静音出发',()=>{if(ambient)$('sound').click();beginDrill('summer')}],['返回开场',home]],home)
}
function beginDrill(type){lesson=type;launch(type==='summer'?4:type==='front'?13:type==='alone'||type==='radio'?8:type==='base'||type==='sea'?10:eventInfo[type][2])}
function primeDrill(a,type){
 a.fixedSky=!['front','sea'].includes(type);
 if(type==='summer'){
  a.summerDemo=a.summer=true;a.plan=[];a.cache=null;a.taleAt=0;a.auto=true;
  a.z=a.best=19;a.x=a.g.trail(a.z);a.y=a.g.ground(a.x,a.z)+1.65;
  a.yaw=a.aim(6);a.pitch=a.slope();a.species=0;a.shell=false;a.lamp=false;
  a.minuteShift=170;a.surfaceSnow=0;a.sky=['晴','晴','晴'];a.climate();return
 }
 if(type==='front'){
  a.skyDemo=true;a.z=a.best=68;a.x=a.g.trail(a.z);a.y=a.g.soleHeight(a.x,a.z)+1.65;
  a.auto=false;a.plan=[];a.cache=null;a.species=0;a.sky=['薄云','薄云','薄云'];
  a.yaw=.25;a.pitch=-.025;a.surfaceSnow=.14;a.climate();return
 }
 if(type==='radio'||type==='alone'){
  a.plan=[];a.species=0;a.cache=null;a.auto=type==='alone';a.taleAt=56;
  a.z=a.best=52;a.x=a.g.trail(a.z);a.y=a.g.soleHeight(a.x,a.z)+1.65;
  a.yaw=a.aim(7);a.pitch=a.slope();a.stress=a.peakStress=66;a.minuteShift=20;
  a.sky=type==='radio'?['风雪','强风','雾']:['夕照','雾','强风'];
  a.climate();a.batt=type==='radio'?16:26;a.heat=type==='radio'?39:71;
  a.stamina=55;a.wet=.43;a.bag.patch=1;return
 }
 if(type==='sea'){
  a.sea.entered=true;a.z=a.best=36;a.x=1.1;a.yaw=0;a.pitch=.035;
  a.y=a.g.soleHeight(a.x,a.z)+1.65;a.auto=false;a.species=0;
  a.plan=rollEvents(pools[10],randSource(a.eventSeed),a.hard,true);
  a.sky[0]='薄云';a.surfaceSnow=.53;a.climate();a.snow=a.surfaceSnow;a.startEnergy=a.batt;
  return
 }
 const base=type==='base';
 a.z=a.best=base?90:eventInfo[type][3];a.x=a.g.trail(a.z);
 if(a.sea){
  // Fixed lessons use a short, open shelf before the first wall.
  a.z=a.best=base?31:type==='mist'?28:32;
  a.x=1.1;a.sea.entered=true;a.sky[0]='薄云'
 }
 a.y=a.g.soleHeight(a.x,a.z)+1.65;a.pitch=a.slope();a.yaw=inSea(a)?0:a.aim(7);
 a.auto=!base;a.cache=null;a.climate();a.lamp=a.dark>.45;
 a.species=type==='charge'?1:0;a.wildZ=a.z+17;
 a.plan=a.species||base?[]:[{type,pos:a.z+.6,side:1,duration:1}];
 a.startEnergy=a.batt;
 if(type==='powder'){
  a.powderRun=true;a.surfaceSnow=.06;a.plan=[];a.caution=true;a.lamp=false;
  settleSnow(a,0)
 }
 if(type==='flood'){a.yaw+=.37;a.pitch-=.14;a.lookAt=2}
 if(type==='glare'){a.guard=false;a.uv=91}
 if(type==='freeze')a.caution=true;
 if(type==='rain')a.shell=false;
 if(type==='sun'||base){a.wet=.67;a.heat=55;a.stamina=51}
 if(base){
  a.baseCamp=true;a.snow=.96;a.climate();
  // Find a genuinely pitchable site in the random layout for the lesson.
  const origin=a.x;
  outer:for(let r=0;r<9;r+=.5)for(let x of [origin+r,origin-r])for(let z=29;z<38;z+=.5){
   a.x=x;a.z=a.best=z;
   if(!footing(a,0).block&&!a.g.blocked(x,z+3.65)){a.y=a.g.soleHeight(x,z)+1.65;a.yaw=0;break outer}
  }
  a.plan=[{type:'squall',pos:a.z+36,side:1,duration:1}];
  a.fuel=a.bag.gas=0;a.bag.water=0;
  a.cache={id:1,x:a.x+.34,z:a.z+3.65,roll:.7,used:false};
  a.pitch=-.29+a.slope()
 }
}
function pauseLesson(){
 if(lesson==='summer'){
  showModal('演练已暂停','夏日山脊','<p>试试稳步、快走和横移。雨停后，地面还会留下一段时间的水迹。</p>',
   [['继续演练',resume,'primary'],['脚步音量与试听',()=>ridgeSteps.settings(pauseLesson)],['重新演练',summerIntro],['返回开场',home]],resume);return
 }
 if(lesson==='front'){
  showModal('演练已暂停','风雪过境','<p>山脊上有一道云带。可以留在原地，或走一段再回头看。天气随时间变化。</p>',
   [['继续演练',resume,'primary'],['重新演练',()=>beginDrill('front')],['其他演练',drills],['返回开场',home]],resume);return
 }
 if(lesson==='alone'||lesson==='radio'){
  showModal('演练已暂停','独行回声',mindStrip(p)+'<p>压力会随着黑暗、失温和险情上升。留意脚步声和呼吸的变化。</p>',
   [['继续演练',resume,'primary'],['状态与求援',fieldMenu],['其他演练',drills],['返回开场',home]],resume);return
 }
 if(lesson==='sea'){
  showModal('演练已暂停','石海寻路',
   `<p>拖动画面调整朝向，点「直行」或用摇杆移动。寻找远处两根高岩柱之间的缺口。可以踩过矮岩，巨石得绕开。</p>
   <p>罗盘消耗 5% 电量，仅显示当前朝向。白毛风期间罗盘失效。</p>
   <p class="notice">虚构地形，不能作为现实导航依据。演练不会改动山程存档。</p>`,
   [['继续演练',resume,'primary'],['换一片石海',()=>beginDrill('sea')],['其他演练',drills],['返回开场',home]],resume);
  return
 }
 const base=lesson==='base';
 showModal('演练已暂停',base?'雪地营地':eventInfo[lesson][0],
 `<p>${base?'靠近并查看眼前的遗留物，收下模拟气罐。点击右上角的帐篷打开营地。':eventInfo[lesson][1]}</p><p class="notice">演练不会改动背包、图鉴或正式山程。</p>`,
 [['继续演练',resume,'primary'],['其他演练',drills],['返回开场',home]],resume)
}
function lessonDone(a,type){
 if(a.result||a.z>=a.end)return true;
 if(type==='alone'||type==='radio')return a.t>=35&&!a.afterTale;
 if(type==='summer')return a.t>=68;
 if(type==='front')return a.t>=64;
 if(type==='sea')return a.sea.cleared;
 if(type==='base')return false;
 if(type==='powder')return a.t>=44;
 if(!a.resolved&&a.t<55)return false;
 if(type==='glare'&&(a.latency>0||a.blind>25))return false;
 a.finishAt??=a.t+1.75;
 return a.t>=a.finishAt
}
function debrief(){
 active=false;
 trailLog.sample(p,true);
 const replay=trailLog.build([p]);
 function finishDrill(top,title,content,actions,back){
  const show=()=>showModal(top,title,content,[['事故还原',()=>openReplay(replay,show,title),'secondary replayEntry'],...actions],back);
  show()
 }
 const type=lesson,base=type==='base',q=eventInfo[type];
 if(type==='summer'){
  finishDrill('夏日山脊　/　演练复盘',p.result?'行动中止':'阵雨过后',
   '<p>经过 '+Math.floor(p.t)+' 秒，衣物干燥度 '+Math.round((1-p.wet)*100)+'%，最低气温 '+p.tempMin+'°C。</p><p>地面比雨云退得慢。鞋底的湿响还在时，快跑更容易失去平衡。</p>',
   [['再走一次',summerIntro,'primary'],['其他演练',drills],['返回开场',home]],home);return
 }
 if(type==='front'){
  finishDrill('天气演练　/　复盘',p.result?'演练中止':'山脊上的一分钟',
   `<p>最低气温 ${p.tempMin}°C　最大风速 ${p.windMax} m/s</p><p>云带移动时，风先变强，接着能见度降低。天空放晴后，地面的积雪和衣物的湿度依然会影响行走。</p><p class="notice">本演练压缩了时间，不能用来推算实际天气。</p>`,
   [['再来一次',()=>beginDrill('front'),'primary'],['其他演练',drills],['返回开场',home]],drills);return
 }
 if(type==='alone'||type==='radio'){
  const r=reportFor(p.result?'fail':'live',p,{title:'独行回声',advice:'压力越高，快跑时消耗的平衡越多。回看刚才的决定。'});
  finishDrill('独立演练　/　结束','脚步声停了',mindStrip(p)+'<p>天色越暗，山里的风声就越像脚步。</p>',
   [['查看记录',()=>reportPage(r,drills,'其他演练'),'primary'],['再试一次',()=>beginDrill(type)],['其他演练',drills]],home);return
 }
 if(type==='sea'){
  const end=p.sea.cleared?'穿过双岩':({time:'暴露时间过长',fall:'从坡缘滑落',injury:'生命耗尽',hurt:'跌伤加重',cold:'严重失温',dry:'水分耗尽',hunger:'饥饿难行'})[p.result]||'提前收营';
  const seconds=Math.floor(p.t);
  finishDrill('演练复盘　/　九层石海',end,
   `<p>用时 ${Math.floor(seconds/60)} 分 ${seconds%60} 秒，行走约 ${Math.round(p.sea.walk)} 米。重返走过的位置 ${p.sea.returns||0} 次，横移与折返多走约 ${Math.round(p.sea.extra||0)} 米。</p>
   <p class="fact">生命 ${p.health}　体力 ${Math.ceil(p.stamina)}　保暖 ${Math.ceil(p.heat)}　电量 ${Math.ceil(p.batt)}%</p>
   <p>${p.sea.inBasin?"你走进过侧沟，那里比山梁更容易积雾。":""}新雪会覆盖旧痕，眼前的脚印也可能早于你到达这里。</p>
   <p class="notice">距离及地形均为虚构。现实中禁止擅自穿越鳌太线。</p>`,
   [['换一片石海',()=>beginDrill('sea'),'primary'],['其他演练',drills],['返回开场',home]],drills);
  return
 }
 const review={powder:'新雪填平了脚印。厚雪会拖慢行进，穿登山靴能减少额外消耗。',flood:'道路被淹时，停步等待水位回落。水退后，石面仍会湿滑。',strap:'背带松脱时走动会加快体力流失，停下来系紧只需要 3 秒。',glare:'未戴雪镜时，雪面暴露达到上限后会延迟发作。戴上雪镜无法立刻消除已经累积的损伤。',squall:'风墙里视野和定位同时消失，继续移动会迅速消耗平衡与保暖。',charge:'继续靠近会触发冲撞。留出空间，让它自行离开。',freeze:'保护电池能减缓额外耗电，留给头灯、定位或天气电台使用。',rain:'外套可以减轻淋湿。如果衣服已经湿透，在山程模式里还能扎营烘干。'};
 const reason=p.result?'模拟行动中止':p.damage?'受伤 · 生命 −'+p.damage:
 type==='glare'&&(p.blind||p.latency)?'雪盲发作':type==='glare'?'眼睛受到保护':
 type==='powder'?'风雪渐停':type==='charge'?(p.scared?'避开冲撞':'安全避让'):type==='freeze'?'电量消耗 '+Math.ceil(p.startEnergy-p.batt)+'%':
 type==='rain'?'衣物干燥 '+Math.round((1-p.wet)*100)+'%':type==='sun'?'保暖恢复 '+Math.round(p.heat-55):'演练结束';
 finishDrill('演练复盘　/　'+(base?'雪地营地':q[0]),reason,
 `<p>${base?'化雪制水 '+p.melted+' 份，剩余气量 '+p.fuel+'%。':review[type]||q[1]}</p>
 <p class="fact">生命 ${p.health}　体力 ${Math.ceil(p.stamina)}　保暖 ${Math.ceil(p.heat)}　平衡 ${Math.ceil(p.steady)}</p>
 <p class="notice">事件、时间与数值均为模拟，现实中请遵守禁穿规定。</p>`,
 [['再来一次',()=>beginDrill(type),'primary'],['其他演练',drills],['返回开场',home]],drills)
}
function liveStatus(){
 const action=p.canAct?'阅读告示':cautionLabel(p)||(localPack(p)&&!p.episode&&!p.bull?'取回物资':nearby(p)?'查看遗留物':clueAction(p));
 $('interact').hidden=!action;
 if(action)hudText('interact',action);
 const alert=$('incident');
 const quiet=!lesson&&!p.hold&&p.episode&&['mist','sun','rain','ice','gust','squall'].includes(p.episode.type)&&!p.episode.responded;
 const text=p.impact>0?p.lastHit+'　生命 −'+p.healthLoss:quiet?'':p.safety;
 alert.hidden=!text;
 if(text){
  const e=p.episode;
  alert.classList.toggle('hurt',p.impact>0);
  alert.querySelector('strong').textContent=text;
  const progress=p.bull?.phase==='warn'?1-p.bull.t/2.25:e?.duration?1-e.t/e.duration:p.blind?p.blind/32:0;
  alert.querySelector('span').textContent=p.retreat>0?'后撤中':p.canShuffle?(p.speed>.01?'挪步中':'可挪步')+' · '+Math.ceil(p.hold)+' 秒':'';
  alert.querySelector('i').style.transform='scaleX('+clamp(progress)+')';
  $('dispatch').hidden=$('threat').hidden=true
 }
 $('weatherEye').hidden=p.snow<.12&&p.uv<20&&!p.blind;
 set('weatherEye',p.blind?'雪盲':p.latency?'眼部不适':p.guard?'雪镜已戴':'雪光暴露 '+Math.floor(p.uv)+'%')
}
function syncObjects(){
 const b=p.bull,r=p.tumble;
 let c=p.cache;
 for(const s of p.stashes){
  const d=Math.hypot(s.x-p.x,s.z-p.z);
  if(d<22&&(!c||c.used||d<Math.hypot(c.x-p.x,c.z-p.z)))c={...s,id:4}
 }
 if(b)engine.bull(1,b.x,b.z,b.yaw,b.low,b.step);else engine.bull(0,0,0,0,0,0);
 if(b){
  const warn=b.phase==='warn',rush=b.phase==='rush',brake=b.phase==='brake';
  const paw=warn?limit((b.t-.48)*2.1,2):0;
  const glance=warn?wrap(Math.atan2(p.z-b.z,p.x-b.x)-b.yaw):0;
  engine.posture(b.pace??1,Math.min(.48,Math.max(-.48,glance)),paw,
   rush?limit(b.t*3.7):brake?limit(1-b.t*3.5):0,brake?1-limit(b.t/.57):0)
 }else engine.posture(1,0,0,0,0);
 if(r)engine.tumble(r.x,r.z,r.h,r.spin,r.r);else engine.tumble(0,0,0,0,0);
 engine.surface(p.glass,p.flood);
 const motion=typeof weakMotion!=='undefined'&&weakMotion?.22:1;
 engine.elements(p.rain,p.swipe?mix(-Math.sin(p.windAngle),Math.sign(p.swipe),Math.abs(p.swipe)):-Math.sin(p.windAngle),motion,(p.episode?.origin||0)+8.8);
 const mass=p.bank;
 if(mass&&Math.abs(mass.dist)<186)engine.airmass(mass.x,mass.z,mass.dist,mass.force*(p.air>3&&mass.mode!==2?-1:1));
 else engine.airmass(0,0,0,0);
 snowTraces(p,engine);
 const clue=p.rush?.ghost?{...p.rush.ghost,id:4,origin:0}:p.clue;
 if(clue)engine.evidence(clue.id,clue.x,clue.z,p.t-clue.origin);
 else engine.evidence(0,0,0,0);
 if(c&&!c.used)engine.parcel(c.id,c.x,c.z);else engine.parcel(0,0,0);
 scene.style.filter=p.eyes>.01?'blur('+Math.round(p.eyes*9)+'px) contrast('+(1-.63*p.eyes)+')':''
}
function elementsFX(){
 const w=fx.width,h=fx.height,f=p.out;
 if(f>.01){
  const light=Math.round(225-95*p.dark);
  paint.fillStyle='rgba('+light+','+(light+9)+','+(light+13)+','+.89*f+')';paint.fillRect(0,0,w,h);
  paint.lineCap='round';
  for(let j=0;j<(weakMotion?46:335);j++){
   const [a,b,k,q]=particles[j],dir=p.episode?.side||1;
   const x=((a+dir*p.t*(.44+k)*.87)%1+1)%1*w,y=((b+.036*Math.sin(q+p.t*3)+p.t*.036)%1+1)%1*h;
   paint.strokeStyle='rgba(255,255,255,'+(.12+k*.46)*f+')';paint.lineWidth=.7+1.46*k;
   paint.beginPath();paint.moveTo(x,y);paint.lineTo(x-dir*(19+45*k),y-1-6*k);paint.stroke()
  }
 }
 if(p.eyes>.01||p.impact>0){
  const injury=p.impact>0,amount=injury?clamp(p.impact/1.48):p.eyes;
  const wash=paint.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.hypot(w,h)*.55);
  const tint=injury?'140,31,14':'248,252,255';
  wash.addColorStop(0,'rgba('+tint+','+amount*(injury?.015:.19)+')');
  wash.addColorStop(1,'rgba('+tint+','+amount*.95+')');
  paint.fillStyle=wash;paint.fillRect(0,0,w,h)
 }
}
