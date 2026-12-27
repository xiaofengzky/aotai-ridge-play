'use strict';
// Shared by the journey, practice runs and the original rescue game.
// Each mono file contains six separated 480 ms takes, at 500 ms intervals.
const ridgeSteps=(()=>{
 const types={earth:'土路',grass:'草甸',rock:'碎石',snow:'积雪',wet:'湿泥'};
 const storeKey='qinling.steps.mix.1';
 let level=60;
 try{
  const v=localStorage.getItem(storeKey);
  if(v!==null&&Number.isFinite(+v))level=Math.min(100,Math.max(0,+v))
 }catch{}
 const sat=n=>Math.min(1,Math.max(0,n)),rand=(lo,hi)=>lo+(hi-lo)*Math.random();
 const takes={},pending={},last={},gaits=new WeakMap();
 let ctx,bus,noiseBed,preview=0,trial,latest=-1;
 function fetchBank(k){
  return pending[k]??=fetch('steps/'+k+'.mp3?v=22').then(res=>{
   if(!res.ok)throw Error('footsteps');
   return res.arrayBuffer()
  }).then(buf=>new Promise((resolve,reject)=>ctx.decodeAudioData(buf,resolve,reject)))
    .then(buf=>{if(buf.duration<2.96)throw Error('short');return takes[k]=buf})
    .catch(()=>null)
 }
 function init(context,output,bed){
  ctx=context;bus=output;noiseBed=bed;
  for(const k of Object.keys(types))fetchBank(k)
 }
 // Alternate on the amount of ground actually covered. A blocked key,
 // free look, a save restore or a chapter transition cannot make a step.
 function travel(a,d,dt,grade){
  let g=gaits.get(a);
  if(!g){g={count:0,progress:.6,length:1,swing:0};gaits.set(a,g)}
  const speed=dt>0?d/dt:0;
  g.swing+=(sat(speed/1.7)-g.swing)*(1-Math.exp(-dt*12));
  if(d<=.00001||dt<=0||speed>9)return;
  const rough=a.rock||a.stones;
  const stride=(speed<.35?.25+speed:.59+.22*speed)*(a.caution?.94:1)*(rough?.94:1);
  const advance=d/Math.max(speed*.329,stride*g.length*(1-.11*sat(Math.abs(grade))));
  g.progress+=advance;
  a.phase+=advance*2*Math.PI;
  if(g.progress<1)return;
  g.progress%=1;
  g.count++;
  g.length=rand(.923,1.092)+(g.count%2?.016:-.016);
  if(!ctx||!ambient||paused||document.hidden||ctx.state!=='running'||!level||a.result)return;
  if(ctx.currentTime-latest<.26)return;
  latest=ctx.currentTime;
  const side=g.count%2?-1:1;
  const weight=(.62+.38*sat(speed/2.6))*(a.caution?.78:1)*(1+.1*sat(-grade))*(a.footSlip>0?.74:1);
  const ground=surface(a,side);
  play(ground,side,weight,bus);
 }
 function surface(a,side){
  const x=(a.x||0)+side*.14,z=a.z||0,off=Math.abs((a.offset||0)+side*.14);
  const broken=.5+.3*Math.sin(z*1.48+x*1.27)+.2*Math.cos(x*3.25-z*.62);
  const snow=sat(((a.snow||0)-.07)*1.84);
  const wet=sat(Math.max(a.groundWet||0,(a.rain||0)*.75,a.flood||0));
  const turf=[1,2,3,4,6,8,13,16,17,19,20,21].includes(a.i);
  const stones=a.rock||a.stones||a.i===21||(a.i===2&&z>100);
  let base=stones?'rock':turf&&(off>.79||broken<.22)?'grass':'earth';
  if(turf&&!stones&&broken>.72&&off<1.05)base='rock';
  if(a.i===4&&a.summer&&broken<.37)base='grass';
  const under=snow>.92||snow>.12&&broken<Math.pow(snow,1.65)?'snow':base;
  if(under==='snow')return [['snow',1]];
  const coating=sat((snow-.06)*.85),mud=wet*(stones?.4:.91)*(1-coating)*(.64+.36*broken);
  const mix=[[base,1-.62*mud-.43*coating]];
  if(mud>.072)mix.push(['wet',mud]);
  if(coating>.12)mix.push(['snow',coating]);
  return mix
 }
 function play(layers,side,weight,out){
  if(!level)return;
  const now=ctx.currentTime;
  const vol=ctx.createGain(),filter=ctx.createBiquadFilter();
  vol.gain.value=level*.0049*weight*rand(.84,1.1);
  filter.type='lowpass';filter.Q.value=.36;filter.frequency.value=rand(4800,7600);
  filter.connect(vol);
  if(ctx.createStereoPanner){
   const pan=ctx.createStereoPanner();pan.pan.value=side*rand(.085,.17);
   vol.connect(pan);pan.connect(out)
  }else vol.connect(out);
  if(!layers.some(([k])=>takes[k])){
   // On slow or offline connections use a brief soft grain of filtered
   // air. Never queue a delayed step when decoding finally completes.
   const grain=ctx.createBufferSource(),g=ctx.createGain();
   grain.buffer=noiseBed;filter.frequency.value=rand(940,2240);
   g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(.28,now+.05);
   g.gain.linearRampToValueAtTime(0,now+.21);
   grain.connect(g);g.connect(filter);grain.start(now,rand(0,3),.22);return
  }
  for(const [k,amount] of layers){
   if(!takes[k])continue;
   const recent=last[k]??=[];
   const options=[0,1,2,3,4,5].filter(i=>!recent.includes(i));
   const id=options[Math.floor(rand(0,options.length))];
   recent.push(id);if(recent.length>3)recent.shift();
   const src=ctx.createBufferSource(),gain=ctx.createGain(),at=now+rand(0,.013);
   src.buffer=takes[k];src.playbackRate.value=rand(.88,1.065)+side*.013;
   const end=at+.491/src.playbackRate.value;
   gain.gain.setValueAtTime(0,at);
   gain.gain.linearRampToValueAtTime(amount*(k==='grass'?.81:1),at+.02);
   gain.gain.setTargetAtTime(0,end-.065,.016);
   src.connect(gain);gain.connect(filter);src.start(at,id*.5,.492)
  }
 }
 // Breath follows exertion independently of cadence. No pitch sweeps.
 function breathe(a){
  if(!ctx||!ambient||paused||document.hidden||a.t<(a.nextBreath||0))return;
  const effort=Math.max(a.rush?sat((a.rush.hr-108)/73):0,sat(((a.stress||0)-52)/45),sat((45-a.stamina)/40));
  if(effort<.12)return;
  a.nextBreath=a.t+(3.6-effort*1.88)*rand(.92,1.13);
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain(),at=ctx.currentTime;
  src.buffer=noiseBed;filter.type='bandpass';filter.Q.value=.61;
  filter.frequency.setValueAtTime(rand(800,1080),at);filter.frequency.linearRampToValueAtTime(480,at+.8);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.018+effort*.069,at+.18);
  g.gain.linearRampToValueAtTime(0,at+.79);
  src.connect(filter);filter.connect(g);g.connect(bus);src.start(at,rand(0,3),.8)
 }
 function stopPreview(){
  preview++;
  if(trial){trial.gain.setTargetAtTime(0,ctx.currentTime,.01);trial=null}
 }
 function settings(back=resume){
  modal('声音设置　/　仅保存在此设备','脚步音量',
   '<div class="stepMix"><label for="stepGain">脚步 <output id="stepValue">'+level+'%</output></label>'+
   '<input type="range" aria-label="脚步音量" id="stepGain" min="0" max="100" step="5" value="'+level+'">'+
   '<div>'+Object.entries(types).map(([k,name])=>'<button data-surface="'+k+'">'+name+'</button>').join('')+
   '</div><small role="status" id="stepStatus">点选地面试听四步。风声、溪水和动物声不受滑块影响。</small></div>',
   [['完成',()=>{stopPreview();back()},'primary']],()=>{stopPreview();back()});
  $('stepGain').oninput=e=>{
   level=Number(e.target.value);set('stepValue',level+'%');
   try{localStorage.setItem(storeKey,String(level))}catch{}
  };
  panel.querySelectorAll('[data-surface]').forEach(b=>b.onclick=async()=>{
   stopPreview();const id=preview,k=b.dataset.surface;
   panel.querySelectorAll('[data-surface]').forEach(q=>q.setAttribute('aria-pressed',String(b===q)));
   if(level===0){set('stepStatus','脚步已静音，向右滑动可恢复。');return}
   try{
    if(!audio)buildSound();
    set('stepStatus','正在准备试听…');
    await ctx.resume();const buf=await fetchBank(k);
    if(id!==preview||document.hidden||!panel.open)return;
    if(!buf)throw Error('audio');
    trial=ctx.createGain();trial.gain.value=.77;trial.connect(ctx.destination);
    let remaining=4;
    function next(){
     if(id!==preview||!panel.open||document.hidden||!trial)return;
     const n=5-remaining;
     set('stepStatus',types[k]+'　'+n+' / 4　·　'+(n%2?'左脚':'右脚'));
     play([[k,1]],n%2?-1:1,.95,trial);
     if(--remaining)setTimeout(next,rand(457,613));
     else setTimeout(()=>{if(id===preview)set('stepStatus',ambient?'试听结束，游戏声音已开启。':'试听结束。点右上角喇叭可开启游戏声音。')},600)
    }
    next()
   }catch{if(id===preview)set('stepStatus','音效暂时无法加载。请检查网络或刷新页面。')}
  })
 }
 function cross(old,a){
  if(gaits.has(old))gaits.set(a,gaits.get(old))
 }
 return {travel,cross,swing:a=>gaits.get(a)?.swing||0,surface,init,breathe,settings,stopPreview}
})();
