'use strict';
const limit=(a,u=1)=>Math.min(u,Math.max(0,a)), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(x,y,f)=>x+(y-x)*limit(f),two=n=>String(n).padStart(2,'0');
const dayAt=i=>i<4?1:i<9?2:i<13?3:i<16?4:5;
const dayTime=[6,8.4,11.5,15.6,6.2,8.9,11.7,14.1,17.6,6,9.7,13.1,15.7,6.2,10.6,14.9,6.2,10.1,14.5];
const END=240,skyKeys=['fog','rain','dark','flakes','storm','hail','air','snow','wind'];
class Trek{
 constructor(g,index,hard,prior,notify,initial,run,rushRun=false,season=''){
  this.g=g;this.i=index;this.hard=hard;this.season=rushRun?'':season;
  this.summer=this.season==='summer';this.info=seasonChapter(index,this.season);
  this.sunLoad=prior?.sunLoad||0;this.collected=prior?.collected||0;this.collectedHere=false;this.tell=notify;
  this.sky=this.info[1].split(' ');this.species=population[index]||0;this.day=dayAt(index);
  this.gate=9;
  this.wildZ=index===0?40:index===4?91:index===3?118:104;
  this.rock=[5,7,9,10,11,12,14,15].includes(index);
  this.high=index>=4&&index<=15;this.knife=[5,7,9,14].includes(index);

  Object.assign(this,{t:0,x:g.trail(0),z:0,y:0,yaw:0,pitch:0,phase:0,speed:0,best:0,stamina:100,heat:100,steady:100,wet:0,injuryCd:0,hurt:0,wetness:0,tip:0,spent:false,shell:false,lamp:false,caution:false,auto:false,scan:0,cool:0,edgeTime:0,decision:false,passed:false,scared:false,noticed:false,watch:0,seen:0,read:-1,lookAt:0,batt:hard?72:100,uses:hard?1:2,chapterMistakes:0,wildTime:-1,result:'',windMax:0,tempMin:99,seed:Math.random()*6,late:0});
  this.bag={...(prior?.bag||initial||packSet(1000))};
  this.full=this.drink=100;this.bruises=0;this.recorded=false;this.focus=0;this.elapsed=0;
  this.decision=index!==0;
  this.shell=!!this.bag.shell&&!this.summer;
  if(prior){
   for(const k of ['heat','wet','stamina','steady','batt','full','drink','lamp','caution','hurt','injuryCd','phase','elapsed'])if(Number.isFinite(prior[k])||typeof prior[k]==='boolean')this[k]=prior[k];
   this.shell=!!this.bag.shell&&prior.shell!==false;
   this.from=prior.skyEnd||null;
   this.spent=this.stamina<1;
   if(!prior.bag){this.hurt=0;this.stamina=Math.max(this.stamina,65);this.heat=Math.max(this.heat,60)}
  }
  this.steps=[];this.stepGap=0;this.snowFill=0;
  this.groundWet=prior?.groundWet??0;this.surfaceSnow=prior?.surfaceSnow??prior?.skyEnd?.snow??null;
  this.layoutId=g.layout();
  this.sea=index===10?{entered:false,cleared:false,bump:0,returns:0,walk:0}:null;
  if(rushRun)this.rushSeed=rushSeed(run,index);
  planRegion(this,prior,run);outfitState(this,prior);beginSolo(this,prior);
  this.frontShift=(prior?.skyShift||0)-this.minuteShift*.72;
  this.y=g.ground(this.x,0)+1.65;this.yaw=this.aim(7);this.pitch=this.slope();this.climate();
 }
 get end(){return this.i>=19?219:endOf(this.i)}
 get part(){return this.z<this.end*.317?0:this.z<this.end*.67?1:2}
 get node(){return this.info[4+this.part].split('|')}
 get clock(){if(this.rush)return rushClock(this);if(this.i>=19)return retClock(this);const m=Math.floor((dayTime[this.i]+(this.best/this.end)*((dayTime[this.i+1]||17.8)>dayTime[this.i]?((dayTime[this.i+1]||17.8)-dayTime[this.i]):3.2))*60+this.late/3+this.minuteShift);
  return '第'+this.day+'日 '+two(Math.floor(m/60))+':'+two(m%60)}
 get canAct(){return !this.decision&&this.z>=this.gate-.3}
 get canShuffle(){return this.hold>0&&this.fix<=0&&this.retreat<=0}
 get safeToWait(){return this.species&&this.wildTime>=0&&!this.passed}
 aim(d){return Math.atan2(this.g.trail(this.z+d)-this.x,d)}
 slope(){
  let d=6;
  if(inSea(this)){
   const dy=this.g.ground(this.x+d*Math.sin(this.yaw),this.z+d*Math.cos(this.yaw))-this.g.ground(this.x,this.z);
   return Math.max(-.38,Math.min(.26,Math.atan2(dy,d)-.12))
  }
  return Math.atan2(this.g.ground(this.g.trail(this.z+d),this.z+d)-this.g.ground(this.x,this.z),d)-.11}
 get stats(){return {season:this.season,sunLoad:this.sunLoad,collected:this.collected,skyRoll:this.sky.slice(),tape:trailLog.section(this),routeReview:walkSummary(this),skyShift:this.frontShift+this.minuteShift*.72,afterTale:this.afterTale,stress:this.stress,peakStress:this.peakStress,recentTales:this.recentTales,breatheAt:this.breatheAt,run:this.run,health:this.health,uv:this.uv,latency:this.latency,blind:this.blind,eyeRest:this.eyeRest,guard:this.guard,records:this.records.slice(),damage:this.damage,...trailStats(this),...wornStats(this),used:this.t,low:this.tempMin,wind:this.windMax,hurt:this.hurt,bruises:this.bruises,miss:this.chapterMistakes,observed:this.recorded?this.species:0,scared:this.scared,heat:this.heat,batt:this.batt,stamina:this.stamina,wet:this.wet,shell:this.shell,full:this.full,drink:this.drink,bag:{...this.bag},steady:this.steady,injuryCd:this.injuryCd,lamp:this.lamp,caution:this.caution,phase:this.phase,elapsed:this.elapsed,skyEnd:{...this.baseSky},groundWet:this.groundWet,surfaceSnow:this.surfaceSnow}}
 climate(){
  const h=this.hard,t=this.t,z=this.i?this.best:this.best*END/this.end,s=this.seed;
  const f=limit((z+.35*this.late+Math.sin(t*.067+s)*6-28)/154)*2;
  const k=Math.min(1,Math.floor(f)),a=weather[this.sky[k]],b=weather[this.sky[k+1]],v=n=>mix(a[n],b[n],f-k);
  const altitude=this.i>=19?(this.i===21?9:5)*(1-.68*limit(z/219)):this.high?this.i===8?5:9:this.i>1&&this.i<4||this.i===16?4:0;
  this.weather=this.sky[Math.round(f)];
  this.air=Math.round(v(0)+2-altitude-(h?3:0));this.bias=Math.sin(t*.39+s)+.35*Math.sin(t*.71+1.92);
  this.gust=limit((Math.sin(.75*t+s)+.24*Math.sin(t*1.47)-.11)*1.42)*limit(v(1)/11);
  this.wind=v(1)*(h?1.23:1)+this.gust*(this.knife?11:6);
  this.fog=v(2)*(.82+.36*Math.sin(.177*t+s))*(h?1.27:1);
  if(this.i===15)this.fog*=.36;
  this.rain=v(3);this.flakes=v(4);this.dark=v(5);this.storm=v(6);this.hail=v(7);
  this.snow=limit((this.high&&this.i>8?.18:0)+v(4)*.62+this.hail*.26);
  if(this.season)seasonBase(this);
  if(this.baseCamp)this.snow=.96;
  if(this.from&&z<23){
    const w=limit(z/23);
    for(const key in this.from)this[key]=mix(this.from[key],this[key],w*w*(3-2*w));
    this.air=Math.round(this.air)
  }
  // Save the background climate separately to avoid applying the same front twice at a seam.
  this.baseSky??={};
  for(const key of skyKeys)this.baseSky[key]=this[key];
  front(this);passingSky(this);if(this.rush)rushClimate(this);
  if(this.summerDemo){
   const start=15+1.7*Math.sin(s),u=t-start;
   const cloud=limit((u+7)/12)*limit((36-u)/13);
   this.rain=limit(u/6)*limit((28-u)/7)*(.86+.13*Math.sin(.68*t));
   this.flakes=this.hail=this.snow=this.dark=0;
   this.air=Math.round(15-6*cloud+Math.sin(.28*t+s));
   this.wind=3+7*cloud+3*this.gust+Math.sin(.49*t);
   this.storm=.035+.79*cloud;this.fog=.0011+.015*cloud*cloud;
   this.weather=this.rain>.09?'阵雨':cloud>.32?'阴云':u>25?'雨后放晴':'晴';
  }
  this.windMax=Math.max(this.windMax,Math.round(this.wind));this.tempMin=Math.min(this.air,this.tempMin)
 }
 finish(c){this.result=c;this.auto=false}
 action(key){
  if(this.result)return;
  if(this.rush?.demo&&takeOver(this)&&key==='scan')return;
  if(key==='go'){
   if(this.canShuffle){
    this.shuffleAuto=!this.shuffleAuto;this.auto=false;
    this.tell(this.shuffleAuto?'沿视线缓慢挪步，再点一次停下':'已停步，仍可环顾');return
   }
   this.shuffleLatch=0;
   if(this.out>.64||this.fix>0||this.retreat>0){this.tell('暂时无法自动行走');return}
   if(this.canAct){this.tell('请先阅读村口告示');return}

   this.auto=!this.auto;
   this.tell(this.auto?inSea(this)?'保持当前朝向直行，拖动画面转向':'自动行进中，仍需管理装备和体力':'已驻足，可拖动环顾')
  }
  if(key==='brace'){if(this.rush)this.rush.pace=false;this.caution=!this.caution;this.tell(this.caution?'稳步已开启，减速并降低失衡风险':'已恢复正常步幅')}
  if(key==='shell'){if(!this.bag.shell){this.tell('这次没有带防风雨外套。');return}this.shell=!this.shell;this.tell(this.shell?'穿好外层，减轻风雨造成的热量流失':'收起外层，体力消耗稍有下降')}
  if(key==='lamp'){if(!this.lamp&&this.batt<1){this.tell('电量不足');return}this.lamp=!this.lamp;this.tell(this.lamp?'已开启头灯':'头灯已关闭')}
  if(key==='scan'){
   if(this.rush){toggleRush(this);return}
   if(this.out>.32){this.tell('风雪太大，方向不可见');return}
   if(this.batt<5){this.tell('电量不足，无法读取信标');return}
   if(this.scan>0)return;
   this.scan=12;this.batt-=5;if(!inSea(this))this.tell('短时显示模拟方向，注意观察脚下')
  }
 }
 choose(ok){
  if(this.decision)return;
  if(!ok){
   this.chapterMistakes++;this.heat-=this.hard?21:14;this.steady=Math.max(12,this.steady-38);this.stamina=limit(this.stamina-24,100);this.late+=22;
   if(this.i===0){this.finish('ban');return}
   if(this.heat<=0){this.finish('cold');return}
  }
  this.decision=true;
 }
 tick(dt,fr,side,run,turn,looking){
  if(this.result||!(dt>0))return;
  if(this.rush?.demo)rushDemo(this);
  if(!this.tape)trailLog.sample(this,true);
  this.advance(dt,fr,side,run,turn,looking);
  trailLog.sample(this)
 }
 advance(dt,fr,side,run,turn,looking){
  this.t+=dt;this.elapsed+=dt;this.injuryCd=Math.max(0,this.injuryCd-dt);this.scan=Math.max(0,this.scan-dt);this.climate();
  wildlifeStep(this,dt);weatherStep(this,dt);
  this.windTravel=(this.windTravel||0)-dt*(.035+.009*this.wind)*Math.sin(this.windAngle);
  this.crossTravel=(this.crossTravel||0)-dt*(.035+.009*this.wind)*Math.cos(this.windAngle);
  if(this.result)return;
  // Never steer the camera during a wait. Ease held input back to
  // walking pace when the countdown ends, without a sudden lunge.
  const manual=Math.hypot(fr,side)>.01;
  if(!this.canShuffle||manual)this.shuffleAuto=false;
  if(!manual||this.auto||this.retreat>0||this.fix>0)this.shuffleLatch=0;
  if(this.canShuffle){
   this.auto=false;
   this.shuffleLatch=manual?1.4:0;
   if(this.shuffleAuto){fr=1;side=0}
  }else this.shuffleLatch=Math.max(0,(this.shuffleLatch||0)-dt);
  const shuffling=this.canShuffle||this.shuffleLatch>0;
  if(shuffling)run=false;
  if(this.fix>0){fr=side=0;this.auto=false}
  if(this.retreat>0){this.retreat=Math.max(0,this.retreat-dt);fr=-1;side=0;this.auto=false;run=false}
  if(this.sea?.cleared&&this.z<210){
   this.sea.cleared=false;
   this.x=freeStone(this.g,this.x,this.z);
   this.auto=false
  }
  if(this.sea&&!this.sea.entered&&this.z>=23){
   this.sea.entered=true;
   this.scan=0
  }
  const field=inSea(this);
  let resting=Math.abs(fr)+Math.abs(side)<.06&&!this.auto;
  if(turn){this.yaw+=turn*1.64*dt;this.lookAt=this.t}
  const desire=field?0:wrap(this.aim(3.3)-this.yaw);
  // Following a trail controls the feet. Keep both view angles while looking behind.
  const rearView=this.auto&&!field&&Math.abs(desire)>Math.PI/2;
  if(this.auto){
   if(!field&&!looking&&!rearView&&this.t-this.lookAt>1.5)this.yaw+=desire*dt*2.6;
   fr=1;side=0;run=false;
  }else if(Math.abs(this.offset||0)<1.65&&!shuffling&&!field&&!looking&&fr>.12&&Math.abs(side)<.34&&this.t-this.lookAt>.84&&Math.abs(desire)<.91)this.yaw+=desire*dt*(this.hard?1.15:1.86);
  if(!rearView&&this.pitch>-.72&&!shuffling&&!resting&&!looking&&this.t-this.lookAt>2)this.pitch=mix(this.pitch,this.slope(),dt*1.45);
  let dir=field?this.yaw:this.retreat>0?Math.atan2(this.x-this.g.trail(this.z-3),3):this.auto?this.aim(2.75):this.yaw;
  const burden=limit((packMass(this)-14)/8);
  this.footSlip=Math.max(0,this.footSlip-dt);
  let motion=limit(Math.hypot(fr,side)),fast=run&&burden<.89&&!this.caution&&motion>.15&&this.stamina>7;
  if(this.rush)fast=rushPace(this,dt,fr,side,dir,motion,run);
  let speed=(this.rush?rushSpeed(this):fast?3.35:this.caution?1.34:2.2)*(this.rock?.84:1)*(this.spent?.41:1)*(this.heat<24?.79:1)*(this.hurt?.76:1);
  speed*=1-this.powderLoad*(this.bag.boots?.052:.109);
  speed*=(1-.22*burden-.18*this.rime)*(this.footSlip>0?.3:1);
  if(this.eyes>.1)speed*=1-this.eyes*.46;
  if(shuffling){
   const recover=this.canShuffle?0:limit(1-this.shuffleLatch);
   speed=mix(Math.min(.14,speed*.075),speed,recover*recover*(3-2*recover))
  }
  if(this.retreat>0)speed=3.64;
  if(this.injuryCd>1.96&&this.retreat<=0)speed=0;
  riskMotion(this,dt,motion,fast);
  if(this.result)return;
  let gust=this.gust*limit((this.wind-5)/12);
  let drift=gust*this.bias*(this.knife?1.55:.68)*(this.caution?.16:1)*(this.hard?1.27:1)*motion;
  drift+=(this.swipe*2.78+this.out*Math.sin(this.t*2)*2.05)*motion*(this.caution?.25:1);
  if(shuffling)drift=0;
  let dz=speed*(fr*Math.cos(dir)-side*Math.sin(dir)),dx=speed*(fr*Math.sin(dir)+side*Math.cos(dir))+drift;
  const px=this.x,pz=this.z,before=this.g.ground(px,pz);
  if(field){
   crossField(this,dx*dt,dz*dt);
   if(this.result)return;
  }else{
   this.z=limit(this.z+dz*dt,this.decision?this.end:this.gate);
   let toX=this.g.moveX(this.x+dt*dx,this.z);
   if(!this.auto&&this.g.flank(this.z)>.15&&Math.abs(this.x-this.g.trail(this.z))>1.48){
    const trial=this.x+dt*dx;
    if(this.g.rockRise(trial,this.z)>.25){
     if(!this.g.rockRise(trial,pz)){toX=trial;this.z=pz}
     else if(!this.g.rockRise(px,this.z))toX=px;
     else{toX=px;this.z=pz}
    }else toX=trial
   }
   if(this.sea?.cleared&&this.z<215&&this.g.blocked(toX,this.z)){
    this.z=pz;this.auto=false
   }else this.x=toX
  }
  if(!field&&!this.knife&&!this.rock){
   const center=this.g.trail(this.z),edge=this.g.edge(this.z);
   this.x=center+Math.max(-edge,Math.min(edge,this.x-center))
  }
  underfoot(this,dt,Math.hypot(this.x-px,this.z-pz),fast);leavePrint(this,px,pz);
  if(this.canAct&&this.auto)this.auto=false
  this.best=Math.max(this.best,this.z);this.speed=field?Math.hypot(this.x-px,this.z-pz)/dt:motion*speed;
  const alt=this.g.ground(this.x,this.z);
  const travelled=Math.hypot(this.x-px,this.z-pz);
  if(typeof ridgeSteps!=='undefined')ridgeSteps.travel(this,motion>0?travelled:0,dt,(alt-before)/Math.max(.01,travelled));
  this.y=mix(this.y,(field?this.g.soleHeight(this.x,this.z):alt)+1.65-(this.caution?.15:0),dt*(field?7:11));
  this.offset=this.x-(field?this.g.crest(this.z):this.g.trail(this.z));let d=Math.abs(this.offset),edge=field?18:this.g.edge(this.z);
  this.exposed=d>edge-.79;
  if(d>edge+.1){this.edgeTime+=dt;if(this.edgeTime>.8||d>edge+1.2){this.finish('fall');return}}else this.edgeTime=0;
  const h=this.hard?1.25:1,ice=this.hail+this.flakes*.61;
  let strain=(this.rock?3.5:0)+(fast?(this.rock?28:8):0)+gust*(this.knife?28:13)+ice*6+(this.dark>.6&&!this.lamp?10:0)+(this.stamina<25?10:0)+(this.exposed?20:0);
  if(this.summer)strain+=this.groundWet*(fast?16:this.caution?.9:4);
  strain+=limit((this.stress-55)/45)*(fast?12:4);strain+=this.powderLoad*(fast?5.2:1.5);
  if(this.rush)strain=rushBalance(this,strain,fast);
  if(this.bag.boots)strain*=1.09-.35*this.condition.boots/100;strain+=burden*4+this.rime*5;
  if(this.drink<18)strain+=3;if(this.full<12)strain+=2;
  this.steady=limit(this.steady+dt*(resting?19:shuffling?6-strain*.11*h:this.caution?9-strain*.26*h:6-strain*motion*h),100);
  if(this.steady<=0){
   this.injuryCd=3;this.steady=49;this.heat-=6;this.stamina=limit(this.stamina-15,100);this.hurt++;this.bruises++;this.auto=false;hit(this,23,'滑倒受伤');if(this.result)return;
   if(this.hurt>1){this.finish('hurt');return}
  }
  let climb=limit((alt-before)/dt,1.5);
  let drain=(fast?6.7:this.caution?.33:.47)+(this.high?.15:0)+climb*.35+this.wind*.006+(this.shell?.06:0)+this.powderLoad*(this.bag.boots?.022:.072);
  const effort=this.canShuffle?motion*.15:motion;
  this.full=limit(this.full-dt*(.043+effort*.047+(fast?.046:0))*(this.hard?1.08:1),100);
  this.drink=limit(this.drink-dt*(.048+effort*.058+(fast?.08:0)+Math.max(this.air,0)*.0016)*(this.hard?1.08:1),100);
  if(this.rush)drain=rushDrain(this);
  if(this.summer)drain*=summerEffort(this,dt,effort,fast,climb);
  drain*=1+burden*.65+this.rime*.43;
  if(this.drink<=0||this.full<=0){this.finish(this.drink<=0?'dry':'hunger');return}
  this.stamina=limit(this.stamina+dt*(resting?this.drink<23||this.full<20?2.7:this.rush?3.8-1.8*this.rush.effort:6.5:this.canShuffle?1.1:-drain*motion*h*(this.full<20?1.46:1)),100);
  if(this.stamina<=.1&&!this.spent){this.auto=false;this.spent=true;this.tell('体力耗尽。停步或使用补给。')}
  if(this.stamina>=23)this.spent=false;
  this.wet=limit(this.wet+dt*((this.rain+.21*this.flakes)*(this.shell?.00065+.006*(1-this.condition.shell/100):.013)+(fast&&!this.rush?.007:0)-(this.storm<.21?.003:.00045)));
  let chill=(.009+Math.max(0,(10-this.air))*.009+this.wind*.0075+this.hail*.112)*(this.shell?1.24-.69*this.condition.shell/100:1.36)+this.wet*.34;
  if(this.bag.fleece)chill*=.495;
  if(this.bag.hat)chill*=this.wind>8?.71:.87;
  if(this.full<18)chill*=1.38;
  this.heat=limit(this.heat+dt*((this.air>7&&this.wet<.15?.082:0)-(chill+this.rime*.033)*h),100);
  this.batt=limit(this.batt-dt*(.011+(this.lamp?.37:0)),100);
  if(this.batt<=0)this.lamp=false;
  if(this.heat<=0)this.finish('cold');
  if(this.rush)rushMind(this,dt);
  if(this.t>510)this.finish('time');
  this.alert=(this.exposed?'脚下是陡坡':this.injuryCd>0?'跌伤 · 行动受限':this.steady<36?'脚下打滑 · 停步或开稳步':this.spent?'体力耗尽 · 请停步':this.heat<24?'失温危险 · 检查外套和补给':this.summer&&this.sunLoad>.7&&this.drink>=17?'汗水浸湿了内层 · '+(this.shell?'外套闷热':'体力消耗加快'):this.drink<17?'水分过低 · 打开背包':this.full<17?'饥饿 · 打开背包':this.dark>.57&&!this.lamp?'天色已暗 · 注意头灯电量':this.rain>.39&&!this.shell&&this.bag.shell?'衣服正在淋湿 · 穿外套':this.wind>13&&!this.caution?'强风 · 建议稳步':this.air<1&&!this.shell&&this.bag.shell?'气温过低 · 穿外套':this.t>445?'暴露时间过长':this.stamina<23?'体力不足 · 停下恢复':'');
 }
}

// Surface snow is carried between regions. The old weather signal provides
// the local seasonal base. Falling and thawing take simulated time.
function settleSnow(a,dt){
 // Soil retains the shower after the rain passes, independently of the coat.
 const moisture=a.groundWet||0;
 const evaporation=.005+.00095*Math.max(0,a.air)+.00052*a.wind;
 a.groundWet=limit(moisture+dt*(a.rain*.29*(1-moisture)-evaporation*(1-a.rain)));
 const demo=a.powderRun;
 if(demo){
  const t=a.t,burst=limit(t/3)*limit((23-t)/5),sun=limit((t-22)/6);
  a.weather=sun>.4?'雪后放晴':burst>.65?'风雪':'小雪';
  a.flakes=.92*burst;a.rain=a.hail=a.dark=0;
  a.air=Math.round(-6+13*sun);
  a.wind=4+burst*(6+6*limit((t-9)/5));a.gust=burst*.55;
  a.fog=.003+.012*burst;a.storm=.03+.39*burst;
  a.snow=.08;
 }
 const surface=a.surfaceSnow??a.snow;
 const target=a.baseCamp?.96:a.episode?.type==='glare'?a.snow:demo?.06:a.snow*.88;
 const precip=a.summer?0:a.flakes*.048+a.hail*.011;
 const thaw=Math.max(0,a.air)*.0024+a.rain*.012+(a.weather==='云隙暖阳'?.017:0);
 const gain=precip+(surface<target?(target-surface)*.27:0);
 const loss=surface>target?Math.min(surface-target,(thaw+.0017+.001*a.wind/12)*dt):0;
 a.surfaceSnow=limit(surface+dt*gain-loss);
 a.snow=a.baseCamp?.96:Math.max(a.surfaceSnow,a.episode?.type==='glare'?target:0);
 a.powderLoad=limit((a.snow-.5)*2);
 a.snowFill=(a.snowFill||0)+dt*(.0014+precip*(.98+a.wind*.031+limit((a.wind-11)/5)*1.45)+thaw*.26);
 if(a.steps.length){
  while(a.steps.length&&a.snowFill-a.steps[0][4]>.88)a.steps.shift();
  if(a.snow<.085)a.steps.length=0;
 }
}
function leavePrint(a,px,pz){
 const x=a.x-px,z=a.z-pz,d=Math.hypot(x,z);
 if(d<.0001)return;
 trailLog.stride(a,d);
 if(a.snow<.16){a.stepGap=0;return}
 a.stepGap+=d;
 if(a.stepGap<(a.caution?.5:.69))return;
 a.stepGap=0;
 const side=a.leftFoot?-1:1;a.leftFoot=!a.leftFoot;
 a.steps.push([a.x+side*z*.125/d,a.z-side*x*.125/d,Math.atan2(x,z)+side*.1,side,a.snowFill,limit(a.snow*2.37)]);
 if(a.steps.length>32)a.steps.shift()
}
// The seed travels with the save. Retrying a chapter rolls fresh rock fractures.
function freshRoll(){return 1+Math.floor(Math.random()*2147483646)}
function inSea(a){return !!(a.sea?.entered&&!a.sea.cleared)}
function freeStone(g,x,z){
 if(!g.blocked(x,z))return x;
 for(let r=.25;r<=28;r+=.25)for(const u of [x-r,x+r])
  if(Math.abs(u-g.crest(z))<13&&!g.blocked(u,z))return u;
 return x
}
function restoreField(a){
 if(a.skyRoll)a.sky=a.skyRoll;
 if(!a.sea)return;
 if(a.z>=23)a.sea.entered=true;
 if(a.z>=210)a.sea.cleared=true;
 if(!inSea(a))return;
 a.x=freeStone(a.g,a.x,a.z);a.y=a.g.soleHeight(a.x,a.z)+1.65;
 if(a.cache)a.cache.x=freeStone(a.g,a.cache.x,a.cache.z);
}
// Stone collisions are two-dimensional. Manual diagonals can slide along a
// rock. Cruise stops on contact and never infers the correct side to take.
function crossField(a,dx,dz){
 const s=a.sea,g=a.g;
 let x=a.x+dx,z=Math.max(18,a.z+dz);
 const saddle=(x,z)=>z<210||Math.abs(x-1.23)<2.78;
 const clear=(x,z)=>saddle(x,z)&&!g.blocked(x,z);
 if(!clear(x,z)||z===18&&dz<0){
  s.bump=a.t+1.6;
  if(a.auto||a.shuffleAuto){a.auto=false;a.shuffleAuto=false;return}
  if(Math.abs(dx)>.0001&&clear(x,a.z))z=a.z;
  else if(clear(a.x,z))x=a.x;
  else return
 }
 const step=Math.hypot(x-a.x,z-a.z);
 if(step<.000001)return;
 a.x=x;a.z=z;
 addStride(a,step,z-a.best);
 if(z>=210){s.cleared=true;a.scan=0}
}
