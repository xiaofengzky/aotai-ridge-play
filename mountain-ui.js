'use strict';
// The practice run shares terrain, weather and controls, but never writes to the journey.
let lesson=null;
function drills(){
 if(loading)return;
 active=false;
 const cards=Object.entries(eventInfo).map(([key,[name,,i]])=>`<button data-test="${key}"><strong>${name}</strong><small>${chapters[i][0]}</small></button>`).join('');
 showModal('独立模拟　/　不影响山程存档','险情演练',`
 <p class="drillCopy">选一幕直接进入山中。演练会自动起步，留意画面中的变化，尝试不同的应对方式。</p>
 <button class="baseDrill" data-test="base">${glyph('tent')} <span><strong>雪地营地</strong><small>拾取气罐、化雪、烘衣、调谐电台</small></span></button>
 <div class="drillGrid">${cards}</div>`,[['返回开场',home,'secondary']],home);
 panel.classList.add('drillPanel');
 panel.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>beginDrill(b.dataset.test))
}
function beginDrill(type){lesson=type;launch(type==='base'?10:eventInfo[type][2])}
function primeDrill(a,type){
 const base=type==='base';
 a.z=a.best=base?90:eventInfo[type][3];a.x=a.g.trail(a.z);
 a.y=a.g.ground(a.x,a.z)+1.65;a.pitch=a.slope();a.yaw=a.aim(7);
 a.auto=!base;a.cache=null;a.climate();a.lamp=a.dark>.45;
 a.species=type==='charge'?1:0;a.wildZ=a.z+17;
 a.plan=a.species||base?[]:[{type,pos:a.z+.6,side:1,duration:1}];
 a.startEnergy=a.batt;
 if(type==='glare'){a.guard=false;a.uv=91}
 if(type==='freeze')a.caution=true;
 if(type==='rain')a.shell=false;
 if(type==='sun'||base){a.wet=.67;a.heat=55;a.stamina=51}
 if(base){
  a.baseCamp=true;a.snow=.96;
  a.plan=[{type:'squall',pos:a.z+36,side:1,duration:1}];
  a.fuel=a.bag.gas=0;a.bag.water=0;
  a.cache={id:1,x:a.g.trail(a.z+3.65)+.7,z:a.z+3.65,roll:.7,used:false};
  a.pitch=-.29+a.slope()
 }
}
function pauseLesson(){
 const base=lesson==='base';
 showModal('演练已暂停',base?'雪地营地':eventInfo[lesson][0],
 `<p>${base?'靠近并查看眼前的遗留物，收下模拟气罐。点击右上角的帐篷打开营地。':eventInfo[lesson][1]}</p><p class="notice">演练不会改动背包、图鉴或正式山程。</p>`,
 [['继续演练',resume,'primary'],['其他演练',drills],['返回开场',home]],resume)
}
function lessonDone(a,type){
 if(a.result||a.z>=a.end)return true;
 if(type==='base')return false;
 if(!a.resolved&&a.t<55)return false;
 if(type==='glare'&&(a.latency>0||a.blind>25))return false;
 a.finishAt??=a.t+1.75;
 return a.t>=a.finishAt
}
function debrief(){
 active=false;
 const type=lesson,base=type==='base',q=eventInfo[type];
 const review={strap:'背带松脱时走动会加快体力流失，停下来系紧只需要 3 秒。',glare:'未戴雪镜时，雪面暴露达到上限后会延迟发作。戴上雪镜无法立刻消除已经累积的损伤。',squall:'风墙里视野和定位同时消失，继续移动会迅速消耗平衡与保暖。',charge:'继续靠近会触发冲撞。留出空间，让它自行离开。',freeze:'保护电池能减缓额外耗电，留给头灯、定位或天气电台使用。',rain:'外套可以减轻淋湿。如果衣服已经湿透，在山程模式里还能扎营烘干。'};
 const reason=p.result?'模拟行动中止':p.damage?'受伤 · 生命 −'+p.damage:
 type==='glare'&&(p.blind||p.latency)?'雪盲发作':type==='glare'?'眼睛受到保护':
 type==='charge'?(p.scared?'避开冲撞':'安全避让'):type==='freeze'?'电量消耗 '+Math.ceil(p.startEnergy-p.batt)+'%':
 type==='rain'?'衣物干燥 '+Math.round((1-p.wet)*100)+'%':type==='sun'?'保暖恢复 '+Math.round(p.heat-55):'演练结束';
 showModal('演练复盘　/　'+(base?'雪地营地':q[0]),reason,
 `<p>${base?'化雪制水 '+p.melted+' 份，剩余气量 '+p.fuel+'%。':review[type]||q[1]}</p>
 <p class="fact">生命 ${p.health}　体力 ${Math.ceil(p.stamina)}　保暖 ${Math.ceil(p.heat)}　平衡 ${Math.ceil(p.steady)}</p>
 <p class="notice">事件、时间与数值均为模拟，现实中请遵守禁穿规定。</p>`,
 [['再来一次',()=>beginDrill(type),'primary'],['其他演练',drills],['返回开场',home]],drills)
}
function liveStatus(){
 const action=p.canAct?'阅读告示':cautionLabel(p)||(nearby(p)?'查看遗留物':'');
 $('interact').hidden=!action;
 if(action)hudText('interact',action);
 const alert=$('incident');
 const text=p.impact>0?p.lastHit+'　生命 −'+p.healthLoss:p.safety;
 alert.hidden=!text;
 if(text){
  const e=p.episode;
  alert.classList.toggle('hurt',p.impact>0);
  alert.querySelector('strong').textContent=text;
  const progress=p.bull?.phase==='warn'?1-p.bull.t/2.25:e?.duration?1-e.t/e.duration:p.blind?p.blind/32:0;
  alert.querySelector('span').textContent=p.hold>.1?'原地等待 '+Math.ceil(p.hold)+' 秒':p.retreat>0?'后撤中':'';
  alert.querySelector('i').style.transform='scaleX('+clamp(progress)+')';
  $('dispatch').hidden=$('threat').hidden=true
 }
 $('weatherEye').hidden=p.snow<.12&&p.uv<20&&!p.blind;
 set('weatherEye',p.blind?'雪盲':p.latency?'眼部不适':p.guard?'雪镜已戴':'雪光暴露 '+Math.floor(p.uv)+'%')
}
function syncObjects(){
 const b=p.bull,r=p.tumble,c=p.cache;
 if(b)engine.bull(1,b.x,b.z,b.yaw,b.low,b.step);else engine.bull(0,0,0,0,0,0);
 if(r)engine.tumble(r.x,r.z,r.h,r.spin,r.r);else engine.tumble(0,0,0,0,0);
 engine.surface(p.glass,p.flood);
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
