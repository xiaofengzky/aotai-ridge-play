'use strict';
// Accelerated fictional night. Clocks and exertion values have no real-world scale.
// A seeded run fixes the terrain, event deck and moving fronts, never their outcomes.
const rushStart=13,rushEnd=15;
function rushSeed(seed,i){
 return 1+Math.floor(randSource(seed^Math.imul(i+1,739391))()*2147483645)
}
function rushKit(light){
 const common={boots:1,shell:1,glasses:1,water:2,food:2,patch:1};
 return light?common:{...common,hat:1,fleece:1,food:3,patch:2,hot:2,cell:1,aid:1}
}
function rushBegin(a,config){
 a.rush={demo:!!config.demo,next:0,light:config.light,pace:false,fast:false,load:0,hr:86,peak:86,legs:0,effort:0,
  grade:0,timeFast:0,rest:0,paceLock:false,highestWet:0,swallowed:0,breath:0,
  wick:0,over:0,stops:0,afterCold:0,seen:false,vision:0,ghost:null};
 a.auto=true;a.lamp=false;a.batt=100;
 rushStage(a);
}
function rushStage(a){
 const q=a.rush;
 q.ghost=null;q.vision=0;
 a.plan=a.plan.map(s=>s.type==='glare'?{...s,type:'mist'}:s);
 a.sky=[['夕照','薄云','强风'],['雪','强风','薄云'],['薄云','雾','放晴']][a.i-rushStart];
 a.taleAt=0;a.cache=null;
 a.climate();
}
function rushMinutes(a){return Math.floor(16*60+48+a.elapsed*2.85)}
function rushClock(a){
 const m=rushMinutes(a);
 return '第'+(1+Math.floor(m/1440))+'日 '+two(Math.floor(m/60)%24)+':'+two(m%60)
}
function rushClimate(a){
 const m=rushMinutes(a)%1440;
 // Let the eye settle on the first ridgeline before the moving front arrives.
 if(a.elapsed<13){
  const k=limit((a.elapsed-5)/8);
  a.fog=mix(.0023,a.fog,k);a.storm=mix(.07,a.storm,k);
  a.flakes*=k;a.rain*=k;
  if(a.bank)a.bank.force*=k;
 }
 const dusk=limit((m-1005)/115),dawn=limit((m-336)/92);
 const night=m>720?dusk:1-dawn;
 a.dark=night*night*(3-2*night)*.915+.045;
 a.air-=Math.round(2+4*night);
 if(a.rain>.05&&a.air<0){
  a.flakes=Math.max(a.flakes,a.rain*.78);a.rain*=.1;
  if(a.weather==='冻雨')a.weather='小雪'
 }
 a.snow=Math.max(a.snow,.32+.13*night);
 if(a.weather==='夕照'||a.weather==='晨光')a.weather='薄云';
 if(a.storm<.36&&a.fog<.014&&a.flakes<.12){
  if(m>=960&&m<1080)a.weather='夕照';
  else if(m>=365&&m<452)a.weather='晨光';
  else if(a.dark>.65)a.weather='夜色'
 }
}
function toggleRush(a){
 const q=a.rush;
 if(!q||a.result)return;
 if(q.pace){q.pace=false;return}
 if(a.hold>0||a.fix>0||a.retreat>0||a.out>.55){a.tell('暂时无法提速',1.4);return}
 if(q.paceLock||a.stamina<12||a.spent){a.tell('双腿发沉，暂时提不起速度。',2);return}
 q.pace=true;a.caution=false;
}
// Sample the walkable surface in the travel direction, smoothing short rock lips.
function rushPace(a,dt,fr,side,dir,motion,ask){
 const q=a.rush;
 if(a.caution||a.hold>0||a.fix>0||a.retreat>0||a.out>.55)q.pace=false;
 if(q.paceLock&&a.stamina>28&&q.hr<137)q.paceLock=false;
 const move=motion>.06&&a.fix<=0&&a.retreat<=0&&!a.canShuffle;
 q.fast=!!(move&&!q.paceLock&&(ask||q.pace)&&!a.caution&&a.stamina>8&&a.out<.55);
 const d=1.65/Math.max(.06,motion);
 const y=move?a.g.ground(a.x+d*(fr*Math.sin(dir)+side*Math.cos(dir)),a.z+d*(fr*Math.cos(dir)-side*Math.sin(dir))):0;
 const grade=move?Math.max(-1,Math.min(1,(y-a.g.ground(a.x,a.z))/.74)):0;
 q.grade=mix(q.grade,grade,dt*2.6);
 q.load=limit((packMass(a)-8)/4);
 const uphill=limit(q.grade),down=limit(-q.grade);
 const aim=move?limit(((q.fast?.83:a.caution?.25:.435)+.19*uphill+.08*q.load+.056*a.powderLoad)*motion):0;
 q.effort=mix(q.effort,aim,dt*(aim>q.effort?.58:.24));
 const target=77+q.effort*98+a.stress*.13+q.legs*.10+limit((40-a.stamina)/35)*12;
 q.hr=mix(q.hr,Math.min(195,target),dt*(target>q.hr?.38:.18));
 q.peak=Math.max(q.peak,q.hr);
 q.breath+=dt*(.232+limit((q.hr-84)/93)*.39);
 q.burst=Math.max(0,(q.burst||0)+(q.fast?1:-1.35)*dt);
 if(q.fast)q.timeFast+=dt;
 if(!move)q.rest+=dt;
 const strain=limit((q.hr-145)/36);
 q.over+=dt*Number(q.hr>164);
 q.legs=limit(q.legs+dt*(move?.067+.15*down+.32*strain+(q.fast?.14:0):-.17),100);
 if(!q.paceLock&&(a.stamina<9||q.hr>171||q.burst>24||q.legs>96&&q.fast)){
  q.burst=0;q.paceLock=true;q.pace=false;q.fast=false;q.stops++;
  a.tell('步子跟不上了，速度慢了下来。',2);
  entry(a,'被迫降速','模拟心率 '+Math.round(q.hr),'体力 '+Math.round(a.stamina))
 }
 // Wet base layers keep cooling on the first stop. Exertion recovers more slowly than speed.
 q.wick=limit(q.wick+dt*(.022*strain+.005*uphill*Number(move)-.008*(1-strain)));
 const sweat=(.010*strain+.006*q.wick+.004*limit((q.effort-.51)/.39))*(a.shell?1.2:.57);
 a.wet=limit(a.wet+sweat*dt);
 const wind=limit((a.wind-3)/15);
 const cooling=a.wet*(1-q.effort)*(.115+.39*wind)*(a.shell?.59:1.1)*(a.bag.fleece?.56:1);
 q.afterCold+=dt*cooling;
 a.heat=limit(a.heat+dt*(q.effort*.09-cooling),100);
 q.highestWet=Math.max(q.highestWet,a.wet);
 if(q.swallowed>0){
  const n=Math.min(q.swallowed,dt*2.25);
  q.swallowed-=n;a.stamina=limit(a.stamina+n,100)
 }
 a.drink=limit(a.drink-dt*(.087+q.effort*.29+strain*.17),100);
 a.full=limit(a.full-dt*(.086+q.effort*.216),100);
 return q.fast
}
function rushSpeed(a){
 const q=a.rush;
 const free=q.fast?4.45:a.caution?1.72:2.79;
 return free*(1-.20*limit(q.grade)-.105*q.load-.00195*q.legs)*(q.paceLock?.79:1)
}
function rushDrain(a){
 const q=a.rush;
 return (.12+(q.fast?1.32:a.caution?.02:.141)+limit(q.grade)*.25+q.load*.105+
  .67*limit((q.hr-152)/32)+q.legs*.0015)
}
function rushBalance(a,base,fast){
 const q=a.rush;
 // Endurance makes a quick stride possible. Ice, low visibility and gusts still matter.
 return base-(fast&&a.rock?25:fast?5:0)+(fast?7:1.5)*limit(-q.grade)+
  (fast?6:2)*limit((q.hr-145)/41)+q.legs*(fast?.064:.022)
}
function rushMind(a,dt){
 const q=a.rush;
 moodTick(a,dt);
 // An indistinct light stays fixed to the ground. Turning the camera never steers the player.
 const tired=limit((q.legs-6)/35+.12*limit((a.elapsed-60)/160)+.29*limit((q.hr-147)/30)+a.stress*.003);
 if(!q.ghost&&!q.seen&&a.dark>.6&&a.z<a.end-25&&a.elapsed>48&&tired>.52&&a.out<.24){
  const dice=randSource(a.eventSeed^3186);
  const z=a.z+13+5*dice(),x=a.g.trail(z)+(dice()<.5?1:-1)*1.32;
  q.ghost={x,z,born:a.elapsed,watched:0};q.seen=true
 }
 const o=q.ghost;
 if(!o||o.done)return;
 const d=Math.hypot(o.x-a.x,o.z-a.z);
 const visible=inSight(a,o,.56,30,.82);
 if(visible&&a.speed<.18)o.watched+=dt;
 const intensity=limit((d-4)/6)*limit((a.elapsed-o.born)*1.5)*limit(1-o.watched/1.65);
 q.vision=mix(q.vision,visible?intensity:0,dt*7);
 if(visible&&q.vision>.25)o.noticed=true;
 if(!o.done&&(d<4.3||o.watched>1.7||a.z>o.z+1||a.elapsed-o.born>22)){
  o.done=true;
  if(o.noticed){
   const calm=o.watched>1.4;
   tension(a,calm?-11:9);
   entry(a,'雪地里的灯影',calm?'停下再看，亮点只剩反光条。':'靠近之后，灯影散了。','疲劳 '+Math.round(q.legs))
  }
 }
 if(o.done)q.vision=0;
}
function rushAtmosphere(a,paint,w,h){
 const q=a.rush;
 if(!q?.ghost||q.vision<.02||a.out>.28)return;
 const o=q.ghost,dx=o.x-a.x,dz=o.z-a.z;
 const forward=dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw);
 const side=dx*Math.cos(a.yaw)-dz*Math.sin(a.yaw);
 const up=a.g.soleHeight(o.x,o.z)+.56-a.y;
 const z=forward*Math.cos(a.pitch)+up*Math.sin(a.pitch);
 if(z<1)return;
 const f=lensLength()*w/scene.width,x=w*.5+f*side/z,y=h*.5-f*(up*Math.cos(a.pitch)-forward*Math.sin(a.pitch))/z;
 const r=f/z;
 paint.save();paint.globalAlpha=q.vision*.78;
 const glow=paint.createRadialGradient(x,y,0,x,y,r*.58);
 glow.addColorStop(0,'#fff6c9');glow.addColorStop(.12,'#ffcc77ba');glow.addColorStop(1,'#ffc56a00');
 paint.fillStyle=glow;paint.fillRect(x-r,y-r,r*2,r*2);
 paint.fillStyle='#ffedbf';paint.fillRect(x-.032*r,y-.038*r,.064*r,.076*r);paint.restore()
}

// Autopilot uses only the state already visible to a player, at human-scale intervals.
// No invincibility, advance access to the event plan, or teleporting.
function takeOver(a){
 const q=a.rush;
 if(!q?.demo)return false;
 q.demo=false;q.taken=true;
 entry(a,'接手行走','退出示范','此后由玩家控制步速');
 trailLog.sample(a,true);a.tell('已接手，当前步速保留。',2);
 return true
}
function rushDemo(a){
 const q=a.rush;
 if(a.elapsed<q.next)return;
 q.next=a.elapsed+.44;
 const reason=(s,delay=4)=>{
  if(a.elapsed<(q.note||0))return;
  q.note=a.elapsed+delay;a.tell('示范 · '+s,2.7)
 };
 const use=k=>{
  if(!a.bag[k]||a.elapsed<(q.useAt||0))return;
  const item=useItem(a,k);
  if(!item)return;
  entry(a,'示范补给',gear[k][0]);q.useAt=a.elapsed+3;reason('使用'+gear[k][0])
 };
 if(a.episode?.t>.65&&cautionLabel(a))respond(a);
 if(a.out>.24||a.canShuffle||a.fix>0||a.retreat>0){a.auto=false;q.pace=false;return}
 if(a.hurt&&a.injuryCd<1.5)use('aid');
 if(a.batt<12&&a.dark>.46)use('cell');
 if(a.dark>.50&&a.batt>1&&!a.lamp){a.lamp=true;reason('天暗了，打开头灯')}
 if(a.dark<.32)a.lamp=false;
 if(a.heat<56)use(a.bag.hot?'hot':'patch');
 if(a.drink<33)use('water');
 if((a.full<54||a.stamina<29)&&!q.swallowed)use('food');
 if(a.stamina<18&&!q.swallowed)q.resting=true;
 if(a.stamina>=72)q.resting=false;
 a.auto=!q.resting;
 const risk=a.wind>14||a.steady<48||a.glass>.05||a.episode&&a.episode.type!=='sun'||a.dark>.62&&!a.lamp;
 a.caution=!!(risk||a.caution&&a.steady<80);
 const wasFast=q.pace;
 if(q.resting||a.caution||q.paceLock||q.hr>155||a.stamina<39||a.steady<64)q.pace=false;
 else if(q.hr<139&&a.steady>86&&a.stamina>46&&a.elapsed>(q.easeUntil||0))q.pace=true;
 if(wasFast&&!q.pace)q.easeUntil=a.elapsed+5;
 if(q.resting)reason('停步回气',12);
 else if(wasFast&&!q.pace)reason(risk?'脚下不稳，缩短步幅':a.stamina<39?'体力下降，收步':'收步，让心跳慢下来');
 else if(!wasFast&&q.pace)reason('步子稳了，短暂提速',12)
}
