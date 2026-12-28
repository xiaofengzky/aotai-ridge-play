'use strict';
const endOf=i=>i===0?56:240;
const journeyRatio=(i,z)=>limit(((i===0?0:56+(i-1)*240)+z)/(56+18*240));
const eventInfo={
 powder:['雪地留痕','雪越积越厚，脚步慢下来。风停后，阳光重新照上山脊。',13,67],
 charge:['羚牛过境','保持距离，别追赶。受惊的成年个体可能突然冲过来。',4,69],
 squall:['白毛风','起风后雪粒会贴地横扫。风墙里强行移动会失衡，定位会短暂失效。',13,71],
 glare:['雪盲风险','日光被雪面反射。游戏内累计暴露后，视野会延迟变白、模糊。',11,81],
 rocks:['滚石','碎石接连横穿路面。留意第二波和第三波。',7,92],
 mist:['山雾封口','雾气沿着石坡涌上来，远处的轮廓很快就会消失。可以停步等雾散，也可以冒险继续走。',10,32],
 ice:['暗冰','薄冰会反射冷光，急走或奔跑容易滑倒。',10,72],
 flood:['溪水骤涨','溪水盖住地面，贸然涉水会浸湿衣物并损失生命。',1,79],
 gust:['山脊横风','风掠过树梢和脚边的草丛，横风会把行走中的人推向坡边。',3,90],
 hail:['急雹','风里夹着硬冰粒。忽略防护会损失生命。',6,82],
 freeze:['电池受冷','低温加快耗电，头灯与定位共用电池。',9,125],
 strap:['背带松脱','背包偏向一侧，没系好之前越急越费力。',2,101],
 rain:['突发冷雨','雨一旦灌进衣物，会持续降低保暖值。',2,62],
 sun:['云隙暖阳','云层短暂散开，湿衣和体温能稍微恢复。',12,116]
};
const pools=[[],['flood','rain'],['rain','strap','rocks'],['gust','sun','rain'],['gust','sun','hail'],['gust','rocks','strap','mist'],['hail','gust','rain'],['rocks','strap','hail'],['freeze','rain','strap'],['squall','ice','freeze'],['ice','rocks','squall','mist','gust','sun'],['glare','gust','sun'],['rocks','ice','gust','mist'],['squall','freeze','hail'],['hail','rocks','squall'],['glare','gust','ice'],['rain','strap','sun'],['flood','rain','rocks'],[]];
function randSource(seed){
 let n=(seed|0)||17;
 return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
}
// Draw once for the chapter so tuning the radio and reloading respect the
// same forecast. An uneventful crossing is possible even on severe difficulty.
function rollEvents(pool,dice,hard,practice=false){
 const choices=pool.slice(),q=dice(),out=[];
 const count=q<(hard?.055:.11)&&!practice?0:q<(hard?.3:.47)?1:q<(hard?.72:.86)?2:3;
 while(out.length<count&&choices.length){
  const type=choices.splice(Math.floor(dice()*choices.length),1)[0];
  const wait=out.length?17+dice()*39:10+dice()*34;
  out.push({type,wait,side:dice()>.5?1:-1,duration:.85+dice()*.32})
 }
 return out
}
function planRegion(a,prior,run){
 a.run=prior?.run||run||(1+Math.floor(Math.random()*2147483646));
 a.eventSeed=a.rushSeed||freshRoll();
 const dice=randSource(a.eventSeed^a.run^Math.imul(a.i+17,27911)),i=a.i;
 for(let n=0;n<4;n++)dice();
 a.seed=dice()*6;
 a.wildZ=i===0?24+dice()*18:46+dice()*142;
 if(a.species&&dice()<(i===4?.18:.27))a.species=0;
 if(i===10&&!a.summer){
  const pick=pool=>pool[Math.floor(dice()*pool.length)];
  a.skyRoll=a.sky=[pick(['薄云','薄云','强风','雪']),pick(['雾','雪','强风','薄云']),pick(['冰粒','薄云','强风','雪'])];
 }
 if([3,8,16].includes(i)&&dice()<.26)a.species=1;
 a.plan=[];a.records=[];a.episode=null;a.bull=null;a.tumble=null;
 a.health=prior?.health??100;a.damage=0;a.impact=0;a.healthLoss=0;a.lastHit='';
 a.uv=prior?.uv||0;a.latency=prior?.latency||0;a.blind=prior?.blind||0;a.eyeRest=prior?.eyeRest||0;
 a.guard=!!a.bag.glasses&&prior?.guard!==false;
 a.eyes=0;a.retreat=0;a.out=0;a.swipe=0;a.glass=0;a.flood=0;a.rubble=0;a.fix=0;
 a.incidents=0;a.scramble=0;a.hold=0;a.safety='';a.resolved=0;
 if(i>0&&i<18)a.plan=rollEvents(pools[i],dice,a.hard);
 if(a.season)seasonalRoll(a,dice);
 initTrail(a,prior,dice);
}
function hit(a,amount,text){
 if(a.result||amount<=0)return;
 const n=Math.min(a.health,Math.round(amount*(a.hard?1.16:1)));
 if(a.condition&&n>0){if(a.shell)damageItem(a,'shell',n*.44);if(a.bag.boots)damageItem(a,'boots',n*.25)}
 a.health-=n;a.damage+=n;a.lastHit=text;a.healthLoss=n;a.impact=1.6;
 a.tell(text+'　生命 −'+n,3.1);
 if(a.health<=0)a.finish('injury')
}
function noteEvent(a,type,desc,loss){
 a.records.push({type,desc,loss,clock:a.clock,weather:a.weather,stress:Math.round(a.stress)});a.resolved++;
}
function beginIncident(a,slot){
 const len={mist:24,squall:19,rocks:12,ice:17,flood:14,gust:12,hail:13,freeze:16,strap:22,rain:22,sun:14,glare:20}[slot.type];
 a.episode={...slot,t:0,duration:len*slot.duration,origin:a.z,originX:inSea(a)?a.x:null,loss:a.damage,responded:false,impact:false,next:4};
 a.incidents++
}
function cautionLabel(a){
 if(a.bull&&['warn','rush'].includes(a.bull.phase)&&!a.bull.hit&&!a.retreat)return '后撤';
 const e=a.episode;
 if(e&&!e.responded){
  if(e.type==='ice'&&!a.caution)return '稳步';
  if(e.type==='rain'&&!a.shell&&a.bag.shell)return '穿外套';
  if(e.type==='glare'&&!a.guard&&a.bag.glasses)return '戴雪镜';
  return ({mist:'停步等雾散',squall:'停步稳住',gust:'稳住重心',rocks:'避让',flood:'停步避让',freeze:'保护电池',strap:'系紧背带',hail:'护住头部'})[e.type]||''
 }
 return ''
}
function respond(a){
 const label=cautionLabel(a);
 if(!label)return;
 if(label==='后撤'){
  a.auto=false;a.retreat=1.55;a.stamina=Math.max(0,a.stamina-4);
  return
 }
 const e=a.episode;
 if(e.type==='ice'){a.caution=true;e.handled=true;return}
 if(e.type==='glare'){a.guard=true;e.handled=true;return}
 if(e.type==='rain'){a.shell=true;e.handled=true;return}
 e.responded=true;
 if(e.type==='freeze'){a.tell('电池已放入内袋。',2);return}
 a.auto=false;
 if(e.type==='strap'){a.fix=3;return}
 if(e.type==='rocks')a.retreat=1.12;
 a.hold=e.duration-e.t;
}
function wildlifeStep(a,dt){
 if(!a.species||a.passed)return;
 const k=a.species;
 if(a.wildTime<0&&a.z<a.wildZ-(k===5?7.3:k===3?9:k===1?17:13))return;
 if(a.wildTime<0)a.wildTime=0;
 if(k!==1){
  const visibility=limit(1-.55*a.storm-.27*a.dark);
  const dur=[0,12,7,6,9,5.3][k]*(a.season?(.62+.38*visibility)*(a.summer?1.23:.88):1);
  if(a.z>a.wildZ-3.1&&a.watch<.74&&!a.scared){
   a.scared=true;if(k===4){a.steady=Math.max(5,a.steady-35);a.stamina=Math.max(0,a.stamina-16)}
  }
  a.wildTime+=dt*(a.scared?2.46:a.season&&a.speed>2.65?1.48:1);a.watch=limit(a.wildTime/dur);
  if(a.watch>=1)a.passed=true;
  return
 }
 if(!a.bull){
  a.bull={phase:'cross',x:a.g.trail(a.wildZ)-4.51,z:a.wildZ,yaw:0,low:0,t:0,step:0,loss:a.damage,hit:false};
  a.incidents++
 }
 const b=a.bull;b.t+=dt;
 const ox=b.x,oz=b.z,previousYaw=b.yaw;
 // The rush is aimed once. Side-stepping after it begins can avoid contact.
 const turn=()=>face(a.x-b.x,a.z-b.z,4.6);
 const dist=()=>Math.hypot(a.x-b.x,a.z-b.z);
 const setPhase=phase=>{b.phase=phase;b.t=0};
 const face=(x,z,f)=>{b.yaw+=wrap(Math.atan2(z,x)-b.yaw)*limit(dt*f)};
 const done=()=>{
  a.passed=true;a.watch=1;noteEvent(a,'charge',b.hit?'撞击受伤':a.scared?'避开冲撞':'保持距离',a.damage-b.loss);a.bull=null
 };
 if(b.phase==='cross'){
  a.wildTime+=dt;a.watch=limit(a.wildTime/14);
  const f=limit(a.watch*1.52);
  b.x=a.g.trail(b.z)-4.51+9.22*f*f*(3-2*f);
  b.low=.09+.06*Math.sin(b.t*2.4);
  if(dist()<10.8&&a.watch<.7){setPhase('warn');b.start=a.z}
  else if(a.watch>=1)done();
 }else if(b.phase==='warn'){
  a.watch=limit(a.watch+dt*.057);
  turn();
  b.low=limit((b.t-.29)*1.13)*(.88+.096*Math.sin(b.t*8.5));
  if(b.t>1.87)b.low=mix(b.low,1,(b.t-1.87)/.38);
  if(a.z<b.start-1.3||dist()>12){setPhase('leave')}
  else if(b.t>2.25){
   if(a.z<=b.start+.3&&dist()>8)setPhase('leave');
   else{
    a.scared=true;
    const dx=a.x-b.x,dz=a.z-b.z,d=Math.max(.01,dist());b.vx=dx/d;b.vz=dz/d;
    b.range=d+2.1;b.yaw=Math.atan2(dz,dx);b.run=0;setPhase('rush')
   }
  }
 }else if(b.phase==='rush'){
  const speed=2.5+Math.min(5.35,b.t*7.7);
  b.low=.87+.073*Math.cos(b.step);b.x+=b.vx*dt*speed;b.z+=b.vz*dt*speed;b.run+=dt*speed;
  if(!b.hit&&dist()<1.46){
   b.hit=true;hit(a,43,'被撞倒');a.auto=false;a.retreat=.82;
   a.injuryCd=2.6;a.steady=Math.max(20,a.steady-44);a.stamina=Math.max(0,a.stamina-25)
  }
  if(b.hit||b.run>b.range||b.t>3.25){
   b.stopSpeed=b.hit?.65:speed;setPhase('brake')
  }
 }else if(b.phase==='brake'){
  const u=limit(b.t/.57),step=dt*b.stopSpeed*(1-u)**2;
  b.x+=b.vx*step;b.z+=b.vz*step;b.low=limit(.89-u*.78);
  if(b.t>.54)setPhase('leave')
 }else{
  a.watch=limit(a.watch+dt*.22);
  b.low=limit(b.low-1.5*dt);
  face(1,.43,5.2);
  const ds=2.58*dt*limit(b.t*2.36);
  b.x+=Math.cos(b.yaw)*ds;b.z+=Math.sin(b.yaw)*ds;
  if(b.t>5||b.x-a.g.trail(b.z)>7)done()
 }
 const stride=Math.hypot(b.x-ox,b.z-oz),turnArc=Math.abs(wrap(b.yaw-previousYaw))*.36;
 b.step+=(stride+turnArc)*(b.phase==='rush'?2.19:4.65);
 b.pace=mix(b.pace??.7,limit((stride+turnArc)/dt/1.13),dt*12)
}
// Snow blindness is modeled as accumulated daylight exposure and delayed symptoms.
// The time scale, duration and all health units are fictional.
function snowEyes(a,dt){
 const exposure=a.snow*limit(1-a.dark*1.26)*(.97-.49*a.storm);
 a.eyeRest=Math.max(0,a.eyeRest-dt);
 if(a.blind>0){
  a.blind=Math.max(0,a.blind-dt);a.eyes=limit(a.blind/4)*limit((32-a.blind)/3);
  if(a.blind<=0){a.eyeRest=115;a.uv=14;a.eyes=0;noteEvent(a,'glare','雪盲发作',0)}
 }else if(a.latency>0){
  a.latency=Math.max(0,a.latency-dt);
  if(!a.latency){a.blind=32;a.auto=false;a.tell('眼睛刺痛，视线开始模糊。',3)}
 }else if(!a.eyeRest){
  const flux=a.guard?-1.4:exposure>.05?exposure*2.52*(a.hard?1.12:1):-.22;
  a.uv=limit(a.uv+dt*flux,100);
  if(a.uv>=100){a.latency=15;a.uv=100}
 }
}
function weatherStep(a,dt){
 a.impact=Math.max(0,a.impact-dt);
 a.out=a.glass=a.flood=a.swipe=a.rubble=a.scramble=0;a.tumble=null;a.safety='';
 a.hold=Math.max(0,a.hold-dt);
 const slot=a.plan[0];
 if(slot&&!a.episode&&!a.bull){
  // Only selected drills and pre-V7 checkpoints carry a fixed position.
  if(slot.wait!=null){
   const exposure=.89+.28*a.storm+.12*limit(a.wind/14)+.17*limit(a.fog*9);
   const pace=a.speed>.09?(a.caution?.86:1)+.18*limit(a.speed-2):.055;
   slot.wait-=dt*exposure*pace
  }
  if(slot.wait!=null?slot.wait<=0&&a.end-a.z>12:a.z>=slot.pos)beginIncident(a,a.plan.shift())
 }
 const e=a.episode;
 if(e){
  e.t+=dt;
  const t=e.t,rem=e.duration-t,u=limit(t/3.6)*limit(rem/3.3);
  switch(e.type){
   case 'mist':
    a.fog+=.34*u;a.storm=mix(a.storm,.79,u);a.weather='山雾';
    a.safety=rem<4?'雾带正在散开':u>.48?'云雾遮住了远处的岩脊':'坡下涌来一层雾';
    break;
   case 'squall':
    a.out=u;a.wind+=u*19;a.fog+=u*1.86;a.storm=mix(a.storm,1,u);a.air-=Math.round(u*8);
    a.flakes=mix(a.flakes,1,u);a.rain*=1-u;a.snow=mix(a.snow,1,u);
    a.weather='白毛风';
    if(u>.64){a.scan=0;a.auto=false}
    a.safety=u>.62?'白毛风 · 视野几乎为零':'雪粒横扫山脊';break;
   case 'glare':
    a.weather='雪后放晴';a.snow=mix(a.snow,1,u);a.dark*=1-u;a.fog*=1-u*.97;a.storm*=1-u;a.rain*=1-u;a.flakes*=1-u;
    break;
   case 'flood':
    a.flood=u;a.rain=Math.max(a.rain,u*.93);a.safety=u<.48?(t<4?'溪水声变大了':'水位回落中'):'浑水漫上路面';break;
   case 'ice':
    a.glass=u;a.air=Math.min(a.air,-2);a.safety=a.caution?'暗冰 · 稳步中':'地面结了一层薄冰';break;
   case 'hail':
    a.hail=u;a.storm=Math.max(a.storm,u*.94);a.weather='急雹';a.safety='硬冰粒不断砸下';
    if(t>e.next&&!e.responded){hit(a,6,'被冰雹砸伤');e.next+=3.1}
    break;
   case 'gust':
    a.swipe=e.side*u;a.wind+=13*u;a.gust=Math.max(a.gust,u);a.safety=(e.side>0?'左侧':'右侧')+'强风袭来';break;
   case 'rocks':{
    a.rubble=u;a.safety='碎石滚落 · 还有余石';
    const j=Math.floor((t-1.52)/3.28),f=(t-1.52)/3.28-j;
    if(j>=0&&j<3){
     const z=e.origin+7.1+2.66*j+f*1.5,x=(e.originX??a.g.trail(z))+e.side*(f-.5)*15;
     a.tumble={x,z,h:(1-f)*Math.abs(Math.sin(f*10))*.94,spin:-e.side*f*17,r:.57+.13*(j%2)};
     if(!e.impact&&Math.hypot(a.x-x,a.z-z)<1.68){
      hit(a,31,'被落石击中');a.auto=false;a.injuryCd=2.28;a.steady=Math.max(20,a.steady-32);e.impact=true
     }
    }break}
   case 'strap':
    if(e.responded){
     a.fix=Math.max(0,a.fix-dt);
     if(a.fix===0)e.duration=0;else a.safety='系紧背带 · '+Math.ceil(a.fix)+' 秒'
    }else a.safety='背包偏向一边，背带松了';
    break;
   case 'freeze':
    a.scramble=e.responded?0:u;
    if(!e.responded){a.batt=limit(a.batt-dt*1.68*u,100);a.safety='电池受冷 · 电量快速下降'}
    break;
   case 'rain':
    a.rain=mix(a.rain,1,u);a.storm=mix(a.storm,1,u);a.air-=Math.round(6*u);a.weather='冷雨';a.fog+=.018*u;
    if(!a.shell)a.safety='冷雨打湿了衣服';break;
   case 'sun':
    a.fog*=1-.96*u;a.storm*=1-u;a.rain*=1-u;a.flakes*=1-u;a.air+=Math.round(6*u);a.weather='云隙暖阳';
    a.wet=limit(a.wet-dt*.022*u);a.heat=limit(a.heat+dt*.92*u,100);break
  }
  if(t>=e.duration){
   const loss=a.damage-e.loss;
   noteEvent(a,e.type,loss?'受伤':e.responded||e.handled?'及时处理':e.type==='sun'?'恢复温度':'通过',loss);
   a.episode=null;a.hold=0;a.fix=0;a.safety='';a.tumble=null;
  }
 }
 settleSnow(a,dt);
 snowEyes(a,dt);
 a.windMax=Math.max(a.windMax,Math.round(a.wind));a.tempMin=Math.min(a.air,a.tempMin);
 if(a.bull?.phase==='warn')a.safety=a.bull.t<.62?'羚牛停下，转向了你':a.bull.t<1.79?'前蹄刨地 · 正在低头':'肩背压低，准备冲撞';
 if(a.bull?.phase==='rush'&&!a.bull.hit)a.safety='冲撞！后撤或侧移';
 if(!a.safety&&a.blind>0)a.safety='雪盲 · 视线模糊';
 else if(!a.safety&&a.uv>63&&!a.guard&&!a.eyeRest)a.safety='雪面反光刺眼';
}
function riskMotion(a,dt,motion,fast){
 const e=a.episode;
 if(!e||motion<.1)return;
 if(e.type==='ice'&&a.glass>.5&&!a.caution){
  a.steady=Math.max(0,a.steady-dt*(fast?41:a.bag.boots?15-7*a.condition.boots/100:15))
 }
 if(e.type==='flood'&&a.flood>.53&&a.z-e.origin>4&&!e.impact){
  e.impact=true;a.wet=limit(a.wet+(a.shell?.24:.56));a.heat-=9;a.auto=false;hit(a,17,'被水冲倒')
 }
 if(e.type==='strap'&&!e.responded){a.stamina=Math.max(0,a.stamina-dt*1.65);a.steady=Math.max(0,a.steady-dt*4.5)}
 if(a.out>.63){
  const effort=a.canShuffle?.47:1;
  a.steady=Math.max(0,a.steady-dt*13*effort);a.heat-=dt*.34*effort
 }
}
