'use strict';
let wasmModule, staging=null,spare=null;
function setSky(target,pic){
 const work=document.createElement('canvas');work.width=2560;work.height=800;
 const g=work.getContext('2d');g.drawImage(pic,0,0);
 new Uint8Array(target.memory.buffer,target.backdrop(),2560*800*4).set(g.getImageData(0,0,2560,800).data);
 work.width=1;work.height=1;target.skyUpdated()
}
// Build a contiguous strip at a time and recycle the two landscape buffers.
function preload(i){
 staging=null;
 if(i>=19)return;
 const task=staging={i,step:-1,pic:null,ready:false,target:null,error:false};
 imgLoad(pathFor(i)).then(pic=>{task.pic=pic},()=>task.error=true)
}
function warm(){
 const q=staging;
 if(!q||!q.pic||q.ready||q.error||p.z<5)return;
 try{
  if(q.step===-1){
   q.target=spare||new WebAssembly.Instance(wasmModule,{}).exports;
   spare=null;q.target.growingSeason(seasonMesh(p.season));q.target.layoutSeed(p.rush?rushSeed(p.run,q.i):freshRoll());q.target.prepare(q.i)
  }else if(q.step<35)q.target.buildSlice(q.step);
  else{setSky(q.target,q.pic);q.ready=true;q.pic=null}
  q.step++
 }catch{q.error=true}
}
function forward(){
 trailLog.sample(p,true);
 const old=p, i=p.i+1;
 if(i===19){
  book.log.push(old.stats);book.snap=null;old.result='done';persist();active=false;summary();return
 }
 const q=staging;
 const relHeight=p.y-engine.ground(p.x,p.z);
 if(q&&q.i===i&&q.ready){
   spare=engine;engine=q.target;
 }else{
   // A missing panorama must never strand a walker. Retain the old horizon until it loads.
   engine.growingSeason(seasonMesh(p.season));engine.layoutSeed(p.rush?rushSeed(p.run,i):freshRoll());engine.init(i);
   if(q?.pic)setSky(engine,q.pic);
   else{
    const dst=engine;
    imgLoad(pathFor(i)).then(img=>{if(p?.i===i&&dst===engine)setSky(dst,img)},()=>{})
   }
 }
 const prior=old.stats;
 book.log.push(prior);
 p=new Trek(engine,i,hard,prior,notify,book.kit,book.run,!!old.rush,old.season);
 if(old.rush){p.rush=old.rush;rushStage(p)}
 p.auto=old.auto;p.x=old.x;p.yaw=old.yaw;p.pitch=old.pitch;p.y=engine.ground(p.x,0)+relHeight;
 p.lookAt=old.lookAt-old.t;p.speed=old.speed;p.scan=old.scan;p.hurt=old.hurt;
 p.offset=old.offset;p.edgeTime=old.edgeTime;
 p.phase=old.phase;
 if(typeof ridgeSteps!=='undefined')ridgeSteps.cross(old,p);
 p.nextBreath=Math.max(0,(old.nextBreath||0)-old.t);
 tipUntil=msgUntil=-1;signalTime=rumbleTime=0;
 needsResize=true;
 if(p.rush)trailLog.sample(p,true);
 save();if(!p.rush||i<rushEnd)preload(i+1);else staging=null;updateHud()
}
