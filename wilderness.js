'use strict';
// All distances and weather are synthetic. A moving bank is a world-space
// strip. The two renderers and the simulation use its same signed distance.
function bankAt(a,ahead=0){
 if(!a.i||a.i===18||a.fixedSky||a.baseCamp)return null;
 const demo=a.skyDemo;
 const seed=(a.run>>>0),phase=(seed%1493)/1493;
 const x=demo?.27:Math.sin(2*Math.PI*phase)*.81;
 const z=Math.sqrt(1-x*x);
 const time=a.elapsed+(a.frontShift||0)+a.minuteShift*.72+ahead;
 const local=a.i>=19?0:56+(a.i-1)*240;
 const travel=demo?time*2.94+(a.z-68)*z+a.x*x-94:
  time*(2.1+.53*phase)+(local+a.z)*z+a.x*x+phase*478;
 const span=445+seed%93;
 const n=demo?0:Math.round(travel/span);
 const dist=n*span-travel;
 const mode=demo?0:((Math.imul(n,137)+seed)>>>0)%5;
 const height=a.high?1:.72;
 const force=demo?1:height*[1,.6,.8,.18,.72][mode];
 const edge=limit(1-Math.abs(dist)/56);
 const peak=force*edge*edge*(3-2*edge);
 const valley=a.sea&&a.g.hollow?a.g.hollow(a.x,a.z):a.g.flank?a.g.flank(a.z)*limit((Math.abs(a.x-a.g.trail(a.z))-2)/6):0;
 const low=limit((1-Math.abs(dist-14)/78)*force)*valley;
 return {x,z,dist,n,mode,force,peak,low,wind:peak*(mode===2?3:8)+low*2}
}
function passingSky(a){
 const b=a.bank=bankAt(a);
 if(!b)return;
 const {low,peak:k,mode,dist}=b;
 const overcast=k*.94;
 const snow=a.summer?0:limit((3-a.air+5*k)/3);
 const wet=k*(mode===2?.13:1);
 a.wind+=b.wind;
 a.windAngle=wrap(a.windAngle+wrap(Math.atan2(-b.x,-b.z)-a.windAngle)*k*.8);
 a.gust=limit(a.gust+.46*k*(.68+.32*Math.sin(a.elapsed*1.43)));
 a.air-=Math.round(5*k+2*low);
 a.fog+=low*.107+k*(mode===2?.118:.037);
 a.storm=mix(a.storm,.98,overcast);
 a.dark=mix(a.dark,Math.max(a.dark,.28),k);
 a.flakes=mix(a.flakes,snow,wet);
 a.rain=mix(a.rain,1-snow,wet);
 a.snow=Math.max(a.snow,.71*a.flakes);
 if(low>.3)a.weather='谷雾';
 else if(k>.4)a.weather=mode===2?'山雾':snow>.61?'风雪':snow>.22?'雨夹雪':'冷雨';
 else if(dist<0&&dist>-86&&k<.21&&a.storm<.23&&a.rain<.12&&a.flakes<.12&&a.dark<.35)a.weather='云隙';
}
function bankForecast(a){
 const now=bankAt(a);
 if(!now)return '';
 const near=[12,24,36,48].map(dt=>bankAt(a,dt)).reduce((x,y)=>x.peak>y.peak?x:y);
 if(now.peak>.34&&now.dist<0)return '云带正从山脊移开。';
 if(near.peak>.3||now.peak>.34)return near.mode===2?'低云压向山口，洼地可能积雾。':!a.summer&&a.air<=3?'冷锋靠近，山脊可能出现吹雪。':'雨带接近，风力可能增强。';
 return ''
}
// Record a return only after a substantial excursion. Nothing from the log
// feeds steering, camera movement, incident prompts, or the live map.
function addStride(a,step,advance){
 const s=a.sea;
 s.walk+=step;
 const detour=Math.max(0,step-Math.max(0,advance));
 s.extra=(s.extra||0)+detour;
 a.minuteShift+=detour*.39;
 if(s.walk<(s.sampleAt||0))return;
 s.sampleAt=s.walk+1.4;
 const trace=s.trace??=[];
 if(s.walk>(s.cooldown||0)&&trace.some(q=>s.walk-q[2]>17&&Math.hypot(q[0]-a.x,q[1]-a.z)<2.4)){
  s.returns=(s.returns||0)+1;s.cooldown=s.walk+19
 }
 if(a.g.hollow(a.x,a.z)>.32)s.inBasin=true;
 trace.push([a.x,a.z,s.walk]);
 if(trace.length>185)trace.shift()
}
function walkSummary(a){
 const s=a.sea;
 return s?.walk>0?{walk:Math.round(s.walk),extra:Math.round(s.extra||0),returns:s.returns||0,basin:!!s.inBasin}:null
}
function bearing(a){
 const d=(Math.round(a.yaw*180/Math.PI)%360+360)%360;
 return ['北','东北','东','东南','南','西南','西','西北'][Math.round(d/45)%8]+'  '+String(d).padStart(3,'0')+'°'
}
// Different stride length, shallower tread and intermittent gaps. These
// prints belong to the landscape, not the player, and may end at a rock.
function olderSteps(a){
 if(!a.sea||a.sea.prints)return;
 const random=randSource(a.layoutId^0x17cc43);
 const rows=a.sea.prints=[];
 const side=((a.layoutId>>>4)&1)?1:-1;
 for(let i=0;i<4;i++){
  const z0=i===0?34:45+(i-1)*50+random()*6;
  const sign=(i%2?1:-1)*side;
  const angle=(.61+.52*random())*sign;
  const x0=i===0?1.6:sign*(2.3+random()*2);
  for(let j=0;j<17;j++){
   const f=j*.59,r=angle+.19*Math.sin(j*.42),foot=j%2?1:-1;
   const x=x0+f*Math.sin(angle)+foot*.11*Math.cos(r)+.18*Math.cos(j*.6);
   const z=z0+f*Math.cos(angle)-foot*.11*Math.sin(r);
   if(!a.g.blocked(x,z)&&random()>.12)rows.push([x,z,r+.14*foot,foot,.37+.28*random()])
  }
 }
}
function snowTraces(a,g){
 g.tracksBegin();
 if(a.sea&&a.snow>.12&&a.snowFill<.74){
  olderSteps(a);
  let left=12;
  for(const [x,z,yaw,side,d] of a.sea.prints){
   if(Math.abs(z-a.z)>14||Math.abs(x-a.x)>14)continue;
   g.track(x,z,yaw,side,d*limit(1-a.snowFill/.74));
   if(!--left)break
  }
  drawBoots(a,g,20+left)
 }else drawBoots(a,g,32)
}
function drawBoots(a,g,n){
 for(let i=Math.max(0,a.steps.length-n);i<a.steps.length;i++){
  const [x,z,yaw,side,fill,d]=a.steps[i];
  g.track(x,z,yaw,side,d*limit((.88-(a.snowFill-fill))*1.56))
 }
}

// The event exists before a player notices it. Nothing stops the walk.
// A boulder, the ridge itself or blowing snow can block a line of sight.
function inSight(a,obj,height,reach,cone){
 if(!obj||a.out>.25||a.eyes>.42||a.blind>0)return false;
 const dx=obj.x-a.x,dz=obj.z-a.z,d=Math.hypot(dx,dz);
 if(d>reach||d*a.fog>1.12)return false;
 if(d<.38)return true;
 const dy=a.g.soleHeight(obj.x,obj.z)+height-a.y;
 if(Math.abs(wrap(Math.atan2(dx,dz)-a.yaw))>cone||Math.abs(Math.atan2(dy,d)-a.pitch)>.66)return false;
 for(let s=.45;s<d-.32;s+=.46){
  const u=s/d,x=a.x+dx*u,z=a.z+dz*u;
  if(a.g.blocked(x,z)||a.g.soleHeight(x,z)>a.y+dy*u+.09)return false
 }
 return true
}
const relics=['','echo','ribbon','tarp','light','zip','last','shadow'];
const focusHeight=[0,.15,1.3,.72,.43,.35,.38,1.55];
function setEvidence(a,k){
 const id=relics.indexOf(k);
 const dir=(a.eventSeed&1)?-1:1;
 let z=a.taleAt,x=a.g.trail(z)+dir*(k==='tarp'?1.46:.97);
 if(a.sea)x=freeStone(a.g,a.g.crest(z)+dir*(1.1+4*a.taleDraw),z);
 if(k==='echo'){
  z=a.z-1.38;x=a.x+dir*.86;
  if(a.sea)x=freeStone(a.g,x,z)
 }
 a.clue={k,id,x,z,origin:a.t,look:0,listen:0,active:0,nextSound:0};
 a.taleAt=0
}
function clueAction(a){
 const c=a.clue;
 if(!c||c.done||a.episode||a.bull||a.exposed||a.hold>0||a.safeToWait||a.canAct)return '';
 if(!inSight(a,c,focusHeight[c.id],4.8,.54))return '';
 return c.look>=.38?'细看':''
}
function evidenceStep(a,dt,drill){
 if(!a.clue&&a.taleAt){
  const key=drill?'echo':drawTale(a);
  if(a.best>=a.taleAt-(key==='echo'?0:26))setEvidence(a,key)
 }
 const c=a.clue;
 if(!c||c.done)return;
 const distance=Math.hypot(c.x-a.x,c.z-a.z);
 c.look=inSight(a,c,focusHeight[c.id],6,.55)?c.look+dt:0;
 if(c.k==='echo'){
  c.active+=dt;
  c.listen=a.speed<.12?c.listen+dt:0;
  if(c.listen>2.6||c.look>1.2||c.active>7){
   // A deliberate stop or turn is a response in its own right.
   const listen=c.listen>2.6||c.look>1.2;
   const delta=changeStats(a,listen?{stress:-14}:{stress:7,stamina:-3});
   entry(a,tales.echo[0],listen?'停步辨声，碎石滚进了石缝。':'脚步越来越急，呼吸声盖过了回响。',delta);
   a.recentTales=[...a.recentTales,'echo'].slice(-3);
   c.done=true
  }
 }else if(distance<7){
  c.active+=dt;
  if(c.look>.72&&!c.seen){
   c.seen=true;
   entry(a,tales[c.k][0],'驻足观察',a.weather)
  }
 }
}
function localSound(a){
 const c=a.clue;
 if(c&&!c.done&&a.t>=c.nextSound){
  const delta=Math.atan2(c.x-a.x,c.z-a.z)-a.yaw;
  const gain=limit(1-Math.hypot(c.x-a.x,c.z-a.z)/15);
  const pan=Math.sin(delta)*.94;
  if(gain>.03){
   if(c.k==='echo'){
    pulse(554,.29,.43*gain,false,pan);pulse(2270,.14,.17*gain,false,pan,.12);
    pulse(917,.24,.25*gain,false,pan*.81,.46)
   }else if(c.id===3||c.id===2||c.id===5){
    pulse(796,.39,.24*gain,false,pan);pulse(1760,.27,.075*gain,false,pan,.21)
   }else if(c.id===7)pulse(392,.6,.14*gain,false,pan)
  }
  c.nextSound=a.t+(c.k==='echo'?1.73:1.14+1.65*(.5+.5*Math.sin(a.t)))
 }
 const b=a.bank;
 if(b&&b.force>.25&&b.dist<73&&b.dist>2&&a.t>=(a.bankSound||0)){
  const pan=Math.sin(Math.atan2(b.x,b.z)-a.yaw);
  pulse(239,2.1,.48*b.force*(1-b.dist/90),false,.92*pan);
  a.bankSound=a.t+2.45
 }
}
