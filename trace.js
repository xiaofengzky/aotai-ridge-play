'use strict';
// Local simulation only. No device sensors, screen captures, GPS or network.
// A compact printable alphabet keeps snapshots, pins and reports small.
const trailLog=(()=>{
 const alphabet='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
 const one=v=>alphabet[Math.max(0,Math.min(63,Math.round(v)||0))];
 const two=v=>{v=Math.max(0,Math.min(4095,Math.round(v)||0));return one(v>>6)+one(v&63)};
 const flag={move:1,brace:2,shell:4,cliff:8,blind:16,white:32,shade:64,light:128,respond:256,basin:512,night:1024,slip:2048};
 const percent=alphabet+'!#$%&()*+,./:;=?@[]^{}|~'+'ÀÁÂÃÄÅÆÇÈÉÊËÌ';
 const span=32;
 function relief(a){
  // Miniature of the game's actual surface, sampled before its buffer is reused.
  // One elevation reference and 17 samples every 4 simulated metres.
  let data='';
  for(let z=0;z<=240;z+=4){
   const base=Math.round(a.g.ground(0,z));
   data+=two(base+2048);
   for(let x=-32;x<=32;x+=4)data+=one((a.g.ground(x,z)-base)*1.5+32)
  }
  return data
 }
 function symbol(t,value){
  let index=t.keys.indexOf(value);
  if(index<0&&t.keys.length<64)index=t.keys.push(value)-1;
  return one(index)
 }
 function prepare(a){
  return a.tape={v:1,i:a.i,terrain:relief(a),partial:a.t>.25,keys:[''],data:'',steps:0,gap:0,seen:-1}
 }
 function stride(a,d){
  if(!a.tape)return;
  const r=a.tape;
  r.gap+=d;
  const length=a.caution?.5:.69;
  if(r.gap>=length){r.steps++;r.gap-=length}
 }
 function sample(a,force=false){
  if(!a.g||!Number.isFinite(a.z)||!Number.isFinite(a.x))return;
  const r=a.tape||prepare(a);
  if(!force&&a.t<r.seen+.14&&a.health===r.hp&&!a.result)return;
  r.seen=a.t;
  const f=(a.speed>.035?flag.move:0)|(a.caution?flag.brace:0)|(a.shell?flag.shell:0)|(a.exposed?flag.cliff:0)|
    (a.blind>0?flag.blind:0)|(a.out>.32?flag.white:0)|(a.guard?flag.shade:0)|(a.lamp?flag.light:0)|
    (a.episode?.responded||a.retreat>0?flag.respond:0)|(a.sea&&a.g.hollow(a.x,a.z)>.32?flag.basin:0)|
    (a.dark>.55?flag.night:0)|(a.footSlip>0?flag.slip:0);
  const event=a.bull&&['rush','warn'].includes(a.bull.phase)?'charge':a.episode?.type||'';
  // A final save often lands on the exact same tick as a fatal hit.
  // Preserve that hit and avoid a second, empty event at the same time.
  const hit=a.health<r.hp?a.lastHit:a.t===r.at&&a.health===r.hp?r.hit:'';
  const load=Number(a.steady<=35)|Number(a.heat<=30)<<1|Number(a.stamina<=20)<<2|
   Number(a.wind>=16)<<3|Number(a.fog>=.12)<<4|Number(a.drink<18||a.full<18)<<5|Number(a.wet>=.55)<<6;
  const rush=a.rush;
  const tag=[rush?.demo,rush?.fast,rush?.paceLock,rush?.vision>.2,rush?.hr>164,f,event,a.health,a.sea?.returns||0,a.campN,a.melted,a.minuteShift|0,load,a.weather].join('/');
  const dt=a.t-r.at;
  const moving=!!(f&1);
  const dx=a.x-r.x,dz=a.z-r.z;
  const turns=moving&&dt>.34&&(dx*r.dx+dz*r.dz<0||Math.abs(wrap(a.yaw-r.yaw))>.24);
  if(!force&&!a.result&&!hit&&r.data&&tag===r.tag&&!turns&&
    Math.abs(a.heat-r.heat)<5&&Math.abs(a.stamina-r.stamina)<9&&Math.abs(a.drink-r.drink)<10&&
    (!rush||dt<.61)&&dt<(event||load||a.sea?.entered ? .78 : moving ? 1.85 : 4))return;
  const match=a.clock.match(/第(\d+)日\s+(\d+):(\d+)/);
  const day=match?+match[1]:a.day,minute=match?+match[2]*60+ +match[3]:0;
  const pct=v=>percent[Math.ceil(limit(v,100))||0];
  // 0 time in 1/8 s, 2 X, 4 Z, 6 step, 8 clock, 11 flags, 13 yaw,
  // 14 temperature, 15 wind, 16 weather, 17 incident, 18 hit, 19 vitals.
  const line=two(a.t*8)+two(a.x*10+2048)+two(a.z*10)+two(r.steps)+one(day)+two(minute)+two(f)+
   one((Math.round(a.yaw*32/Math.PI)%64+64)%64)+one(a.air+34)+one(a.wind)+
   symbol(r,a.weather||'')+symbol(r,event)+symbol(r,hit||'')+
   pct(a.health)+pct(a.heat)+pct(a.stamina)+pct(a.steady)+pct(a.drink)+pct(a.full)+pct(a.wet*100)+
   pct(a.stress)+pct(a.batt)+one(a.sea?.returns||0)+one(a.campN)+one(a.melted)+one(a.fog*200);
  if(!rush&&r.data.endsWith(line))return;
  if(r.data.length>=span*720)thin(r);
  if(rush){
   const mode=+rush.fast+2*Number(rush.paceLock)+4*Number(rush.vision>.2)+8*Number(rush.demo);
   const exertion=two(rush.hr)+two(rush.legs)+one(mode);
   if(r.data.endsWith(line)&&r.pace?.endsWith(exertion))return;
   r.pace=(r.pace||'')+exertion
  }
  r.data+=line;
  Object.assign(r,{at:a.t,tag,dx,dz,x:a.x,z:a.z,yaw:a.yaw,hp:a.health,hit,heat:a.heat,stamina:a.stamina,drink:a.drink})
 }
 function thin(r){
  let next='',pacing='';
  for(let i=0;i<r.data.length;i+=span){
   if(i===0||i>=r.data.length-span||(i/span)%2||r.data[i+18]!==alphabet[0]||
      r.data[i+17]!==r.data[i+17-span]){
    next+=r.data.slice(i,i+span);
    if(r.pace)pacing+=r.pace.slice(i/span*5,i/span*5+5)
   }
  }
  r.data=next;if(r.pace)r.pace=pacing
 }
 function section(a){
  const t=a?.tape;
  if(!t?.data)return null;
  const {i,v,keys,data,terrain,partial}=t;
  return {i,v,keys:keys.slice(),data,terrain,partial,...(t.pace?{pace:t.pace}:{})}
 }
 function build(path,search){
  const sections=path.map(section).filter(Boolean);
  if(!sections.length)return;
  const final=path.at(-1);
  return {sections,partial:sections.length<path.length||sections.some(t=>t.partial),result:final.result||'',
    rescue:search?.trace?.length?search.trace.slice():null}
 }
 const num=c=>Math.max(0,alphabet.indexOf(c));
 function height(t,x,z){
  const col=limit((x+32)/4,15.999),row=limit(z/4,59.999);
  const i=Math.floor(col),j=Math.floor(row),h=t.terrain;
  function line(n){
   const k=n*19;
   return num(h[k])*64+num(h[k+1])-2048+
    (mix(num(h[k+2+i]),num(h[k+3+i]),col-i)-32)/1.5
  }
  return mix(line(j),line(j+1),row-j)
 }
 function read(record){
  const frames=[],regions=[];
  if(!Array.isArray(record?.sections))return null;
  let steps=0,elapsed=0;
  for(const t of record.sections.slice(0,21)){
   if(t?.v!==1||!Number.isInteger(t.i)||t.i<0||t.i>21||typeof t.data!=='string'||!t.data.length||
    t.data.length%span||t.data.length>span*5000||!Array.isArray(t.keys)||typeof t.terrain!=='string'||t.terrain.length!==1159)return null;
   const first=frames.length;
   const region={t,first,name:t.i>18?valleys[t.i-19].title:chapters[t.i][0]};
   regions.push(region);
   let origin=null;
   for(let j=0;j<t.data.length;j+=span){
    const at=k=>num(t.data[j+k]),u=k=>at(k)*64+at(k+1),v=k=>Math.max(0,percent.indexOf(t.data[j+k]));
    const word=k=>String(t.keys[at(k)]||'').slice(0,40);
    const time=u(0)/8,minute=u(9);
    origin??=time;
    const fl=u(11);
    const q={region,at:elapsed+(time-origin),x:(u(2)-2048)/10,z:u(4)/10,step:steps+u(6),
     clock:'第'+at(8)+'日 '+String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0'),
     f:fl,yaw:at(13)*Math.PI/32,air:at(14)-34,wind:at(15),weather:word(16),event:word(17),hit:word(18),
     hp:v(19),heat:v(20),energy:v(21),balance:v(22),drink:v(23),food:v(24),wet:v(25),stress:v(26),batt:v(27),
     returns:at(28),camps:at(29),melt:at(30),fog:at(31)/200};
    if(typeof t.pace==='string'&&t.pace.length*span===t.data.length*5){
     const k=j/span*5,s=t.pace,mode=num(s[k+4]);
     q.hr=num(s[k])*64+num(s[k+1]);q.legs=num(s[k+2])*64+num(s[k+3]);
     q.demo=!!(mode&8);q.fast=!!(mode&1);q.lock=!!(mode&2);q.lightSeen=!!(mode&4)
    }
    if(frames.length&&q.at<=frames.at(-1).at)q.at=frames.at(-1).at+.125;
    frames.push(q)
   }
   steps=frames.at(-1).step;elapsed=frames.at(-1).at;
   region.last=frames.length-1
  }
  if(!frames.length)return null;
  // A radio turn takes place at the last known in-game position. Keep
  // simulated minutes separate from walking time (one second per turn).
  if(Array.isArray(record.rescue))for(const [n,r] of record.rescue.slice(0,12).entries()){
   if(!Array.isArray(r))continue;
   const prev=frames.at(-1);
   frames.push({...prev,at:elapsed+n+1,clock:'求援 +'+(+r[0]||0)+' 分',rescue:String(r[1]).slice(0,25),progress:+r[2]||0,
    heat:+r[3]||0,batt:+r[4]||0,energy:+r[5]||0,f:prev.f&~flag.move,event:'',hit:''});
   prev.region.last++
  }
  return {frames,regions,duration:frames.at(-1).at,partial:!!record.partial,result:record.result}
 }
 return {sample,section,read,height,build,stride,flag}
})();
