'use strict';
// Fictional simulation coefficients, not equipment specifications or weather limits.
const masses={shell:.54,fleece:.42,boots:1.18,hat:.1,food:.28,water:.55,hot:.48,patch:.068,cell:.21,aid:.32,glasses:.11,gas:.35,liner:.88};
const kg=x=>x.toFixed(1)+' kg';
const loadMass=(bag,fuel=100*(bag.gas||0))=>5.1+Object.keys(masses).reduce((s,k)=>s+(k==='gas'?fuel*.0025+Math.ceil(fuel/100)*.1:(bag[k]||0)*masses[k]),0);
const packMass=a=>loadMass(a.bag,a.fuel)+a.rime*1.6+a.wet*.85;
const kitNames={tent:'帐篷',boots:'鞋底',shell:'外套'};
function outfitState(a,prior){
 a.condition={tent:100,boots:100,shell:100,...prior?.condition};
 a.parts=prior?.parts??3;a.rime=prior?.rime??0;a.repairs=prior?.repairs??0;
 a.stashes=[];a.looseStep=0;a.footSlip=0;a.slideUntil=0;
 a.windShift=0;a.campSerial=0;a.campHistory=null;
}
function wornStats(a){
 return {condition:{...a.condition},parts:a.parts,rime:a.rime,repairs:a.repairs}
}
function damageItem(a,k,n){
 const before=a.condition[k];
 a.condition[k]=Math.max(0,before-n);
 if(before>=35&&a.condition[k]<35)a.tell(kitNames[k]+'磨损严重，检查装备。',3);
}
function mend(a,k){
 if(!a.parts||!kitNames[k]||a.condition[k]>=99.95||k!=='tent'&&!a.bag[k])return '';
 a.parts--;a.repairs++;a.condition[k]=Math.min(100,a.condition[k]+45);
 return '已修补'+kitNames[k]+'，还剩 '+a.parts+' 份修补材料。'
}
function stow(a,k){
 if(!['water','hot','food','cell','patch','aid'].includes(k)||!a.bag[k])return '';
 let box=localPack(a);
 if(!box){
  if(a.stashes.length>=6)return '本段已有 6 处暂存点。';
  box={x:a.x,z:a.z,bag:{}};a.stashes.push(box)
 }
 box.bag[k]=(box.bag[k]||0)+1;a.bag[k]--;
 return gear[k][0]+'已暂放。回到附近可取回，离开本段后无法取回。'
}
function localPack(a){
 return a.stashes?.find(s=>Math.hypot(s.x-a.x,s.z-a.z)<2.1)
}
function retrieve(a){
 const q=localPack(a);if(!q)return '';
 for(const k in q.bag)a.bag[k]=(a.bag[k]||0)+q.bag[k];
 a.stashes.splice(a.stashes.indexOf(q),1);
 return '已收回暂存物资，负重 '+kg(packMass(a))
}
function front(a){
 const t=a.t+a.minuteShift*.63,s=a.seed;
 const cloud=limit((Math.sin(.047*t+s)+.49*Math.cos(t*.093-s*4)-.23)*1.13);
 a.windAngle=wrap(s*3+.62*Math.sin(.061*t+s)+.25*Math.sin(.17*t)+a.windShift);
 if(a.baseCamp){a.wind=8;a.windAngle=.52;a.gust=.21;return}
 if(!a.season&&(!a.i||a.i===18))return;
 const weight=a.high?1:.54;
 a.wind+=weight*cloud*3.4+(a.afterWind||0)*limit(1-(t-(a.afterTime||0))/16);a.storm=limit(a.storm+.19*cloud);
 a.fog+=cloud*cloud*(a.high?.006:.003);
 a.air-=Math.round(cloud*2);
 const minutes=(a.i>=19?(a.detourClock??560)+(a.best/a.end)*valleys[a.i-19].time:dayTime[a.i]*60+a.best/a.end*60*((dayTime[a.i+1]||17.8)>dayTime[a.i]?(dayTime[a.i+1]||17.8)-dayTime[a.i]:3.2))+a.minuteShift+a.late/3;
 if(a.season)daylight(a,minutes);else a.dusk=limit((minutes-1040)/90);
 a.dark=Math.max(a.dark,a.dusk*.94);
 if(!a.summer&&a.high&&cloud>.5&&a.air<=1&&a.air>=-7&&a.flakes<.31){
  a.rain=Math.max(a.rain,.9*(cloud-.5));a.weather='冻雨';
 }
}
function underfoot(a,dt,dist,fast){
 const slush=a.air<=0?a.rain:0;
 a.rime=limit(a.rime+dt*(slush*(a.shell?.017:.029)-Math.max(0,a.air)*.007-(slush<.04?.004:0)));
 if(a.shell)damageItem(a,'shell',dt*(a.hail*.046+a.rain*.016+Math.max(0,a.wind-14)*.0018));
 if(a.bag.boots)damageItem(a,'boots',dist*(a.rock?.024:.006)*(fast?1.48:1));
 if(!inSea(a)||dist<.0001||a.canShuffle||a.retreat>0||a.baseCamp)return;
 a.looseStep+=dist;
 if(a.looseStep<.29||a.t<a.slideUntil)return;
 a.looseStep=0;
 const g=a.g,h=g.soleHeight(a.x,a.z);
 let lip=-2;
 for(const [u,w] of [[.33,0],[-.33,0],[0,.33],[0,-.33]])lip=Math.max(lip,g.soleHeight(a.x+u,a.z+w)-h);
 const joint=lip>.245,deep=joint&&a.snow>.53;
 if(!joint||a.caution)return;
 const v=randSource(a.layoutId^Math.imul(Math.floor(a.x*2),11393)^Math.imul(Math.floor(a.z*2),1059131))();
 if(v>(fast?.44:deep?.19:.088))return;
 a.slideUntil=a.t+5.5;a.footSlip=deep?.95:.55;
 const loss=(fast?26:14)*(a.bag.boots&&a.condition.boots>30?.72:1);
 a.steady=Math.max(0,a.steady-loss);a.stamina=Math.max(0,a.stamina-4);
 if(a.bag.boots)damageItem(a,'boots',2);
 a.tell(deep?'一脚踩进雪下石缝，拔脚很费力。':'脚下碎岩松动，平衡下降。',2.6);
}
function footing(a,angle){
 const g=a.g,s=Math.sin(angle),c=Math.cos(angle),field=inSea(a);
 let low=Infinity,high=-Infinity,slopeA=0,slopeB=0,lump=0,rock=false,rim=false,river=false;
 const surface=(x,z)=>field?g.soleHeight(x,z):g.ground(x,z);
 const levels=[];
 for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
  const x=a.x+s*i*.52+c*j*.66,z=a.z+c*i*.52-s*j*.66;
  const h=surface(x,z);
  high=Math.max(h,high);low=Math.min(h,low);
  slopeA+=h*i/15.6;slopeB+=h*j/6.6;
  levels.push([h,i*.52,j*.66]);
  if(g.rockRise(x,z)>.25)rock=true;
  const off=x-g.trail(z);
  if(field?Math.abs(x-g.crest(z))>15:Math.abs(off)>g.edge(z)-.38)rim=true;
  if([1,17,20].includes(a.i)&&z>28&&z<214&&off>2.35||a.i===15&&off>2.5&&z>74&&z<175)river=true;
 }
 const avg=levels.reduce((n,[h])=>n+h,0)/levels.length;
 for(const [h,i,j] of levels)lump=Math.max(lump,Math.abs(h-avg-i*slopeA-j*slopeB));
 const slope=Math.atan(Math.hypot(slopeA,slopeB))*180/Math.PI;
 const block=rim?'占地伸出坡缘':river?'占地靠近水面':rock?'岩块或树干挡住帐底':slope>18?'坡面过陡':lump>.32||high-low>.88?'岩缝和高差太大':'';
 return {block,slope,lump,span:high-low}
}
// Fan of five upwind sight lines. A boulder, a hollow and a high bank cast
// different wind shadows. A change of bearing obliges a fresh survey.
function windbreak(a,bearing){
 const g=a.g,base=g.soleHeight(a.x,a.z);
 let sum=0;
 for(let j=-2;j<=2;j++){
  const theta=bearing+.25*j;
  let best=0;
  for(const d of [1.55,2.15,2.9,3.9,5.3,7.1,9.6,13]){
   const x=a.x+Math.sin(theta)*d,z=a.z+Math.cos(theta)*d;
   const top=g.ground(x,z)+g.rockRise(x,z);
   best=Math.max(best,limit((top-base-.42)/(d*.44)));
  }
  sum+=best*(3-Math.abs(j))/9
 }
 return Math.min(.68,sum*.57+([1,2,3,8,16,17,19,20].includes(a.i)?.15:0))
}
function windStress(a,axis,braced,bearing=a.windAngle,speed=a.wind){
 const shadow=windbreak(a,bearing),side=Math.abs(Math.sin(axis-bearing));
 const wind=speed*(1-shadow);
 const pressure=wind*(.78+.39*side)*(braced?.76:1);
 const strength=9.8+5.4*a.condition.tent/100;
 return {shadow,wind,pressure,strength,ratio:pressure/strength}
}
function survey(a,turn=0,brace=false){
 const axis=a.yaw+turn*Math.PI/4,ground=footing(a,axis),air=windStress(a,axis,brace);
 const reason=campBlock(a)||ground.block||(a.condition.tent<18?'帐篷破损，先修补':a.stamina<(brace?8:3)?'体力不足，先停步恢复':air.wind>=21?'风速过高，无法立帐':air.ratio>=1?'风压过大，无法立帐':'');
 return {...ground,...air,axis,turn,brace,reason}
}
function pitchTent(a,turn,brace){
 const site=survey(a,turn,brace);
 if(site.reason)return site.reason;
 a.campN++;a.campSerial++;a.stamina-=brace?8:3;
 a.campHistory={axis:site.axis,brace,peak:site.wind,open:true,loads:0,angle:a.windAngle,speed:a.wind};
 damageItem(a,'tent',.42+site.ratio*site.ratio*1.72);
 return ''
}
function strikeTent(a){if(a.campHistory)a.campHistory.open=false}
function campWeather(a,minutes){
 const q=a.campHistory;
 if(!q?.open)return '';
 const danger=a.plan[0]?.type;
 let max=0,wind=0;
 for(let n=0;n<minutes;n+=5){
  const f=q.loads++*.44+a.seed+1.38*a.campSerial;
  const angle=q.angle+Math.sin(f*.83)*.93;
  const surge=['gust','squall','hail'].includes(danger)?(danger==='squall'?10:6):0;
  const bank=bankAt(a,(n+5-minutes)*.72);
  const swell=bank?bank.wind-(a.bank?.wind||0):0;
  const speed=Math.max(1,q.speed+swell+1.5+Math.sin(f)*3.9+Math.sin(f*2.4)*2.35+surge*limit((n+5)/15));
  const w=windStress(a,q.axis,q.brace,angle,speed);
  max=Math.max(w.ratio,max);wind=Math.max(wind,w.wind)
  a.windShift=wrap(a.windShift+wrap(angle-a.windAngle));a.windAngle=angle;a.wind=speed;
 }
 q.peak=Math.max(q.peak,wind);q.last=wind;
 a.afterWind=Math.max(0,a.wind-q.speed);a.afterTime=a.t+a.minuteShift*.63;
 a.windMax=Math.max(a.windMax,Math.round(q.peak));
 if(a.i<19&&a.i>0){
  // Rest advances the displayed clock but not the real-time incident timers
  const weatherNow=a.wind,heading=a.windAngle;
  a.climate();a.wind=weatherNow;a.windAngle=heading;
  if(a.surfaceSnow!=null)a.snow=a.surfaceSnow;
 }
 const loss=Math.min(Math.ceil(a.condition.tent),Math.ceil((max>.67?Math.pow(max-.67,1.5)*46:0)+minutes*.035));
 damageItem(a,'tent',loss);
 const torn=max>1.17||a.condition.tent<18;
 if(torn||max>.91){
  const amount=torn?15:6;
  a.wet=limit(a.wet+(torn?.28:.09));a.heat=Math.max(1,a.heat-amount);
  a.stamina=Math.max(0,a.stamina-(torn?25:9));
  const text=torn?'阵风掀翻帐篷，休整中断':'风绳松动，帐内进水';
  if(torn)strikeTent(a);
  noteEvent(a,'gust',text+'，帐篷耐久 −'+loss,0);
  return text+'。帐篷耐久 −'+loss+'，保暖 −'+amount+'。'
 }
 return '阵风峰值 '+wind.toFixed(1)+' m/s，帐篷耐久 −'+loss+'。'
}
