'use strict';
const $=id=>document.getElementById(id), scene=$('scene'),fx=$('fx'),ctx=scene.getContext('2d',{alpha:false}),paint=fx.getContext('2d'), panel=$('panel');
let engine,ready=false,loadError=false,requested=false,active=false,hard=false,p,paused=false,cancelAction,screenName='';
let msgUntil=0,tipUntil=13,mini=false,last=0,frameMs=0,drawAt=0,res=.87,prevHUD='',thermal=0,ambient=false;
let needsResize=false;
let sprint=false,keys={},joystick=[0,0],thumb=null,look=null,lookTime=0,view=null,angle=0,camY=0,lean=0,nowT=0;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const icon=(el,name)=>$(el).querySelector('use').setAttribute('href','#'+name);
const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
const set=(n,s)=>{const el=$(n);if(el.textContent!==String(s))el.textContent=s};
const coarse=()=>matchMedia('(pointer:coarse),(max-width:900px)').matches;
const weakMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
function imgLoad(url){
 return new Promise((resolve,reject)=>{let img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url});
}
async function loadGame(){
 try{
  loadError=false;
  const [mod,pic]=await Promise.all([fetch('ridge.wasm').then(r=>r.arrayBuffer()).then(a=>WebAssembly.instantiate(a,{})),imgLoad('horizon.jpg')]);
  engine=mod.instance.exports;
  const tile=document.createElement('canvas');tile.width=4096;tile.height=1280;
  const g=tile.getContext('2d');g.drawImage(pic,0,0);
  new Uint8ClampedArray(engine.memory.buffer,engine.backdrop(),4096*1280*4).set(g.getImageData(0,0,4096,1280).data);
  tile.width=1;tile.height=1;
  engine.init(); ready=true;
  if(requested)begin();
 }catch(err){console.error(err);loadError=true;set('loading','场景载入失败，请用新版浏览器打开或点开始重试。')}
}
function resetInput(){
 keys={};joystick=[0,0];sprint=false;thumb=null;look=null;$('pad').classList.remove('fast');$('pad').firstElementChild.style.transform='';
}
function notify(message,seconds=3.1){
 set('dispatch',message);msgUntil=(p?.t||0)+seconds;$('dispatch').hidden=false;
}
function resize(){
 if(!active)return;
 needsResize=false;
 let w=innerWidth,h=innerHeight;
 let scale=Math.min(Math.min(devicePixelRatio||1,1.4),Math.sqrt(448000*res/(w*h)));
 scene.width=Math.max(1,Math.floor(w*scale));scene.height=Math.max(1,Math.floor(h*scale));
 let fscale=Math.min(1,1500/Math.max(w,h));
 fx.width=Math.floor(w*fscale);fx.height=Math.floor(h*fscale);
 let buf=new Uint8ClampedArray(engine.memory.buffer,engine.buffer(),scene.width*scene.height*4);
 view=new ImageData(buf,scene.width,scene.height);
}
function begin(){
 requested=true;
 if(!ready){set('loading','正在载入山地场景…');if(loadError)loadGame();return}
 if(panel.open)panel.close();
 requested=false;paused=false;active=true;resetInput();
 p=new Mission(engine,hard,notify);
 p.yaw=.45; p.pitch=-.125;lookTime=0;
 document.body.classList.add('active');
 $('hud').hidden=false;$('pauseBtn').hidden=false;$('cover').hidden=true;
 $('scene').style.transform='';$('loading').textContent='';$('vignette').style.background='';
 stepAt=0;beat=0;res=.93;frameMs=0;drawAt=0;tipUntil=14;msgUntil=0;last=performance.now();
 resize();updateHud();audioChange();draw();
}
function home(){
 if(panel.open)panel.close();active=false;requested=false;paused=false;resetInput();p=null;
 document.body.classList.remove('active');
 $('cover').hidden=false;$('pauseBtn').hidden=true;$('hud').hidden=true;$('vignette').style.background='';
 paint.clearRect(0,0,fx.width,fx.height);audioChange();
}
$('start').onclick=begin;
document.querySelectorAll('[data-hard]').forEach(btn=>btn.onclick=()=>{
 hard=btn.dataset.hard==='1';document.querySelectorAll('[data-hard]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
 set('loading',hard?'极寒模式下，风更强、电量更少，伤员更快失去意识。':'');
});
function resume(){
 if(panel.open)panel.close();
 paused=false;screenName='';resetInput();last=performance.now();audioChange();
}
function modal(type,title,html,buttons,back,list=false){
 paused=true;screenName=title;resetInput();audioChange();
 set('type',type);set('panelTitle',title);$('text').innerHTML=html;
 $('options').className=list?'list':'';
 $('options').replaceChildren();cancelAction=back;$('close').hidden=!back;
 for(let [label,fn,style] of buttons){
  let b=document.createElement('button');b.className=style||'secondary';b.textContent=label;b.onclick=fn;$('options').append(b);
 }
 if(!panel.open)panel.showModal();panel.scrollTop=0;
}
$('close').onclick=()=>cancelAction?.();panel.addEventListener('cancel',e=>{e.preventDefault();cancelAction?.()});
const homeBack=()=>{if(panel.open)panel.close();paused=false;screenName=''};
function help(){
 const back=active?pause:homeBack;
 modal('搜救手册','操作指南',`<p>你是搜救小组的一员。先找到草甸上的橙色背包，沿途核对线索。靠近目标后，屏幕上会出现互动按钮。</p>
 <p><b>电脑</b>　WASD 移动，按住鼠标拖动环顾。方向键也能前进、后退和转身。Shift 快跑，空格切换稳步，E 互动，Esc 暂停。</p>
 <p><b>手机</b>　左下摇杆移动，向上推过外圈一段距离可快跑。右侧拖动环顾。点按装备按钮操作，建议横屏。</p>
 <p><b>Q 定位</b>　短暂显示队内搜索方位，耗电 7%。这是游戏内提示，不能指示安全道路。山上手机可能没有信号。</p>
 <p><b>F 外套　R 补给　L 头灯</b>　湿衣会加快散热。电量有限，留意夜间照明和电台的用电。停步可恢复体力和平衡。时限代表剩余救援窗口，接触伤员后改为显示伤员状态。两者均为游戏数值。</p>
 <p class="notice">跌落、严重失温、两次跌伤或错过救援窗口，都会终止任务。极寒难度下侧风更强，容错时间更短。</p>`,[[active?'返回暂停菜单':'知道了',back,'primary']],back);
}
const facts=`<p class="notice">禁止擅自穿越鳌太线。请勿进入自然保护区核心区，切勿模仿游戏中的行动。</p>
<p>2018 年，相关部门发布禁止“鳌太穿越”的公告。2026 年初的一起违规穿越事件中，5 人进入，3 人遇难。</p>
<p>山脊上的浓雾、冰雹、雨雪和强风可能迅速交替。衣物湿透后强风会加快散热，沟谷遮挡和信号中断还会拖慢搜救。</p>
<p>本作是原创的虚构搜救情景。游戏中的道路、标记、设备、数值、时间和处置选项均为模拟，不可用于导航、急救或搜救训练。游戏不会发出真实求救信号。</p>
<p>现实遇险，在确保自身安全的前提下尽快拨打 110 或 119，说明位置、人数和伤情。在安全地点等待救援，听从专业人员指挥。疑似失温需紧急医疗救助。</p>
<div class="fact"><b>资料来源</b>
<a href="https://xaqlbhj.xa.gov.cn/xwdt/qldt/2010522311248584706.html" target="_blank" rel="noopener">西安市秦岭生态环境保护管理局 · 禁穿公告与案例</a>
<a href="https://www.forestry.gov.cn/c/www/zhzs/658083.jhtml" target="_blank" rel="noopener">国家林草局 · 人民日报《为何有的山不能登》</a>
<a href="https://www.baoji.gov.cn/bmpd/bjsnyncj/gzdt/202510/t20251016_1219276.html" target="_blank" rel="noopener">太白山自然保护区 · 非法穿越警示教育宣传片</a>
<a href="https://www.conghua.gov.cn/zfjg/gzsgajchqfj/zwgk/zfxxgkml/gzdt/content/post_11034341.html" target="_blank" rel="noopener">从化公安分局 · 迷路后报警与等待救援</a>
<a href="https://www.nhs.uk/conditions/hypothermia/" target="_blank" rel="noopener">英国国家医疗服务体系 · 失温症状与紧急处置</a>
<a href="fonts/OFL.txt" target="_blank" rel="noopener">题字字体 · Zhi Mang Xing</a></div>`;
function about(){
 let back=active?(p.result?outcome:pause):homeBack;
 modal('现实警示','现实与模拟',facts,[['返回',back,'primary']],back);
}
function pause(){
 if(!active||p.result)return;
 modal('搜救模拟已暂停','风雪搜救',`<p><b>${p.zone}　${p.clock}</b></p><p>${p.mission}。手册里有操作方法和装备说明。</p>`,
 [['继续搜救',resume,'primary'],['操作指南',help],['现实与模拟',about],['中止任务',()=>modal('中止搜救','确认撤回小组？','<p>模拟将结束，指挥部会安排其他人员接替。已完成的进度不会保留。</p>',[['继续搜救',resume,'primary'],['撤回小组',()=>{p.end('back');outcome()}]],pause)]],resume);
}
document.querySelector('.about').onclick=about;document.querySelector('.help').onclick=help;
$('pauseBtn').onclick=pause;
function outcome(){
 const info={
  cold:['严重失温','你的手指已经不能操作电台。队友不得不停止搜索，转而救助你。','雨雪、汗湿和强风叠加时，低温会迅速夺走判断和行动能力。'],
  lost:['脱离搜救队伍','你偏离了分组搜索的范围。队长下令中止行动，重新清点人员。','浓雾中一旦走散，队友也不得不冒险寻找你。'],
  fall:['从山坡滑坠','脚下的碎石松动，你跌出了稳定地面。搜救队现在又多了一个伤员。','浓雾里看不到坡度，定位提示也无法告诉你哪一脚会踩空。'],
  injury:['受伤失去行动能力','第二次滑倒后，你已经无法负重行走。本轮接应行动中断。','碎石会在脚下滚动。疲劳、黑暗和侧风会一起降低平衡能力。'],
  late:['错过救援窗口','搜救组没能及时完成接应。伤员已失去反应，指挥部启动紧急医疗处置。','搜救人员也要面对相同的风雪。报警并不能保证救援会及时抵达。'],
  safe:['增援抵达','接应组看到了信号，开始转运伤员。后续仍需紧急医疗救治。','这一局等到了增援。现实中，失联者可能在被发现前就已失去行动能力。'],
  back:['小组已撤回','指挥部安排其他人员接替，你和队友退出了这片危险区域。','真实环境中，救援队也有无法继续前进的时候。']
 }[p.result];
 const personal=[...new Set(p.warnings)];
 if(p.wet>.45)personal.push('内层衣物湿透，强风加速了热量流失。');
 if(p.spent||p.seen.has('fatigue'))personal.push('体力曾耗尽，缺氧和疲劳影响了行动。');
 if(p.batt<1)personal.push('照明和定位设备的电量已耗尽。');
 modal('行动复盘　/　'+(hard?'极寒':'严酷'),info[0],`<p>${info[1]}</p><div class="stats"><span>模拟用时 ${p.elapsed}</span><span>最低 ${p.minAir}°C</span><span>最大风速 ${Math.round(p.maxWind)} m/s</span><span>跌伤 ${p.hurt} 次</span><span>误判 ${p.misses} 次</span></div>${personal.length?'<ul><li>'+personal.join('</li><li>')+'</li></ul>':''}<p class="fact">${info[2]}</p><p class="notice">一人违规穿越，也会让搜救人员身陷险境。请遵守禁令，远离鳌太线。</p>`,
 [['返回开场',home,'primary'],['再试一次',begin],['现实与模拟',about]],home);
}
const prompts=[
 ['橙色背包','背包的照片和家属发来的一致。里面有一件没穿过的防水外套。几米外，一串脚印通往雾里的陡坡。','报告发现，按指挥安排与队友核对线索','独自顺着脚印下坡，加快搜索','无法确认是谁、什么时候留下了脚印。单独追踪可能让队员也失联。'],
 ['刃脊上的木架','队友报告在湖边听见回应。浓雾一度盖住了两侧的坡面。','停下确认队友位置，等能见度改善后协同搜索','按定位直线冲向声音传来的方向','声音在山谷中会反射，定位只能提供参考，无法显示落差。'],
 ['石块旁的失联者','他的衣服已经湿透。你问他的名字，他只含混地说了句“我不冷了”。他仍有呼吸，反应却越来越慢。','考虑失温，立即准备报告急症并减少搬动','当成普通疲劳，让他起身活动取暖','言语含混和意识变化是危险信号。怀疑失温应尽快寻求医疗帮助。'],
 ['队内电台','手机无服务。队内电台能短暂联络指挥部。','报告位置、人数、呼吸和意识状态，请求医疗增援','等他自己恢复后再联系指挥部','出现意识改变时不能等待自行恢复。已由队友协助报告。'],
 ['湿冷与强风','队员带来了防风帐、干燥衣物和隔热垫。','遮风、隔开冷地面，妥善替换湿衣并保暖，持续观察','用力搓揉手脚，试图快速恢复体温','疑似失温时应轻柔处理，避免揉搓四肢。专业医疗救助仍然必要。'],
 ['接应组呼叫','风声盖过了远处的喊声。接应组还没看到防风帐，电台里传来询问。','通报最新情况，留在帐内看护伤员，等队友协同接应','让伤员独自留在帐里，出去找增援','一旦失去照看，伤员的意识和呼吸变化就可能无人发现。']
];
function interact(){
 if(paused||!active||!p.canAct)return;
 if(p.stage===5&&!p.needsCheck){p.choose(true);if(p.result)outcome();return}
 const st=p.stage,[title,q,yes,no,why]=prompts[st];
 const choose=ok=>{
  let go=()=>{resume();p.choose(ok);
   if(st===2&&p.d>.65){
    const target=p.target;
    p.yaw=Math.atan2(target.x-p.x,target.z-p.z);
    p.pitch=clamp(Math.atan2(engine.ground(target.x,target.z)+.61-p.y,p.d),-1.1,.02);
   }
   if(p.result)outcome()};
  modal(ok?'队友确认':'队友及时制止',ok?'判断正确':'这会加重危险',`<p>${why}</p>${ok?'':'<p class="notice">团队重新评估耽误了时间，救援压力上升。</p>'}`,[['继续行动',go,'primary']],null);
 };
 let opts=[[yes,()=>choose(true)],[no,()=>choose(false)]];
 if(Math.random()<.5)opts.reverse();
 modal('现场判断　·　模拟已暂停',title,'<p>'+q+'</p>',opts,resume,true);
}
$('interact').onclick=interact;
for(let key of ['gel','brace','lamp','scan','shell'])$(key).onclick=()=>{if(active&&!paused){p.action(key);updateHud()}};
const keyMap={Space:'brace',KeyF:'shell',KeyR:'gel',KeyQ:'scan',KeyL:'lamp'};
function key(e,right){
 if(!active||paused||e.altKey||e.metaKey||e.ctrlKey)return;
 if(!['KeyW','KeyA','KeyS','KeyD','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','ShiftLeft','ShiftRight',...Object.keys(keyMap)].includes(e.code))return;
 e.preventDefault();keys[e.code]=right;
 if(!e.repeat&&right){
  if(e.code==='Escape')pause();
  else if(e.code==='KeyE')interact();
  else if(keyMap[e.code])p.action(keyMap[e.code]);
 }
}
window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
function neutral(){resetInput();if(active&&!paused&&!p.result)pause();audioChange()}
window.addEventListener('blur',neutral);
document.addEventListener('visibilitychange',()=>{if(document.hidden)neutral();else audioChange()});
window.addEventListener('resize',resize);
scene.addEventListener('pointerdown',e=>{
 if(!active||paused||look||e.button>0)return;
 look={x:e.clientX,y:e.clientY,id:e.pointerId};scene.setPointerCapture(e.pointerId);
});
scene.addEventListener('contextmenu',e=>e.preventDefault());
scene.addEventListener('pointermove',e=>{
 if(!look||look.id!==e.pointerId||paused)return;
 const k=(e.pointerType==='touch'?2.6:2.06)/Math.max(365,Math.min(innerWidth,innerHeight));
 p.yaw+=(e.clientX-look.x)*k;p.pitch=clamp(p.pitch-(e.clientY-look.y)*k,-1.27,1.15);
 look.x=e.clientX;look.y=e.clientY;lookTime=p.t;
});
const pad=$('pad');
function joy(e){
 if(thumb!==e.pointerId)return;
 let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
 let r=Math.max(.01,Math.hypot(x,y)),m=b.width*.368,q=Math.min(1,m/r);
 pad.firstElementChild.style.transform='translate('+(x*q)+'px,'+(y*q)+'px)';
 sprint=y<-b.height*.8;
 pad.classList.toggle('fast',sprint&&!p.caution);
 joystick=r<m*.14?[0,0]:[x*q/m,-y*q/m];
}
pad.onpointerdown=e=>{if(thumb!==null)return;thumb=e.pointerId;pad.setPointerCapture(thumb);joy(e)};
pad.onpointermove=joy;
for(let ev of ['pointerup','pointercancel','lostpointercapture']){
 scene.addEventListener(ev,e=>{if(look?.id===e.pointerId)look=null});
 pad.addEventListener(ev,e=>{if(e.pointerId===thumb){thumb=null;sprint=false;pad.classList.remove('fast');joystick=[0,0];pad.firstElementChild.style.transform=''}});
}
const root=document.documentElement;
$('fs').hidden=!document.fullscreenEnabled&&!document.webkitFullscreenEnabled;
$('fs').onclick=async()=>{
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement)await(document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else await(root.requestFullscreen||root.webkitRequestFullscreen).call(root);
 }catch{active?notify('此设备无法进入全屏'):set('loading','当前浏览器不支持全屏')}
};
for(let ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,()=>{
 let full=document.fullscreenElement||document.webkitFullscreenElement;icon('fs',full?'sm':'full');
 $('fs').title=full?'退出全屏':'全屏';$('fs').setAttribute('aria-label',$('fs').title);
});
let audio,amb,low,whistle,rainGain,stepAt=0,beat=0,noise,master;
function buildSound(){
 audio=new(window.AudioContext||window.webkitAudioContext)();
 const n=audio.sampleRate*6;noise=audio.createBuffer(1,n,audio.sampleRate);
 const d=noise.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
 function layer(f,q,type){
  const s=audio.createBufferSource();s.buffer=noise;s.loop=true;
  const flt=audio.createBiquadFilter();flt.type=type;flt.frequency.value=f;flt.Q.value=q;
  let vol=audio.createGain();vol.gain.value=0;
  s.connect(flt);flt.connect(vol);vol.connect(master);s.start(0,Math.random()*4);return vol.gain;
 }
 low=layer(356,.37,'lowpass');whistle=layer(700,3.1,'bandpass');rainGain=layer(2700,.7,'bandpass');
}
function audioChange(){
 if(!audio)return;
 let on=ambient&&!paused&&!document.hidden;
 if(on)audio.resume().catch(()=>{});
 master.gain.setTargetAtTime(on?.77:0,audio.currentTime,.095);
 if(on&&!active){low.setTargetAtTime(.44,audio.currentTime,.16);whistle.setTargetAtTime(.062,audio.currentTime,.16);rainGain.setTargetAtTime(0,audio.currentTime,.16)}
}
$('sound').onclick=()=>{
 try{
  if(!audio)buildSound();
  ambient=!ambient;icon('sound',ambient?'speak':'mute');$('sound').title=ambient?'关闭声音':'开启声音';$('sound').setAttribute('aria-label',$('sound').title);audioChange();
 }catch{active?notify('当前浏览器不支持游戏音效'):set('loading','当前浏览器不支持游戏音效')}
};
function pulse(Hz,duration,amp,bump=false){
 let at=audio.currentTime;let s=bump?audio.createOscillator():audio.createBufferSource();
 let flt=audio.createBiquadFilter(),gain=audio.createGain();flt.frequency.value=Hz;
 if(bump){s.frequency.value=Hz;s.frequency.exponentialRampToValueAtTime(.55*Hz,at+duration)}else s.buffer=noise;
 gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amp,at+.014);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
 s.connect(flt);flt.connect(gain);gain.connect(master);s.start(at);s.stop(at+duration+.02);
}
function soundTick(){
 if(!audio||!ambient||paused)return;
 const a=audio.currentTime;
 low.setTargetAtTime(.35+.022*p.wind+.08*Math.sin(p.t*1.6),a,.28);
 whistle.setTargetAtTime(p.wind*.009,a,.22);rainGain.setTargetAtTime(p.rain*.079+p.flakes*.027,a,.3);
 if(p.speed>.2&&p.t>stepAt){stepAt=p.t+.73/Math.max(.53,p.speed);pulse(p.stones?1070:530,.24,.47);pulse(154,.14,.23,true)}
 if(p.stamina<36&&p.t>beat){beat=p.t+.47+p.stamina*.005;pulse(102,.21,.28,true)}
}
function hudText(id,text){let label=$(id).querySelector('span');if(label.textContent!==text)label.textContent=text}
function updateHud(){
 hudText('patient',p.stage>=3?'伤员':'时限');set('mission',p.mission);set('hint',p.hint);set('sector',p.zone);set('watch',p.clock);
 set('air',p.air+'°C');set('gust',p.wind.toFixed(0)+' m/s');set('batt',Math.ceil(p.batt)+'%');
 $('batt').style.color=p.batt<18?'#ff9d72':'';
 for(let id of ['heat','stamina','steady','patient']){
  let e=$(id),val=clamp(Math.ceil(p[id]),0,100);if(e.querySelector('b').textContent===String(val))continue;
  e.querySelector('u').style.transform='scaleX('+(val/100)+')';
  e.querySelector('b').textContent=val;e.classList.toggle('low',val<25);
 }
 $('firstHint').hidden=p.t>tipUntil||p.distance>7||p.canAct||!!p.alert;
 $('interact').hidden=!p.canAct;
 if(p.canAct)hudText('interact',p.acts);
 $('dispatch').hidden=msgUntil<=p.t||p.canAct;
 $('threat').hidden=!p.alert;
 set('threat',p.alert);
 for(let [id,on] of [['shell',p.shell],['lamp',p.lamp],['brace',p.caution],['scan',p.scanned>0]]){
  if($(id).classList.contains('on')===on&&$(id).hasAttribute('aria-pressed'))continue;$(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',String(on));
 }
 hudText('shell',p.shell?'已穿戴':'穿外套');hudText('gel','补给 ×'+p.uses);
 hudText('scan',p.scanned>0?'定位 '+Math.ceil(p.scanned):p.cool>0?'冷却 '+Math.ceil(p.cool):'定位');
 $('gel').disabled=!p.uses;
 const marker=$('marker'),t=p.target,dir=short(Math.atan2(t.x-p.x,t.z-p.z)-p.yaw);
 marker.hidden=(p.scanned<=0&&p.d>8.5)||p.canAct||(p.d<4.05&&p.stage===5);
 if(!marker.hidden){
  let f=lensLength()/scene.height;
  const x=.5+f*innerHeight/innerWidth*Math.tan(clamp(dir,-1.5,1.5));
  let ang=Math.atan2(engine.ground(t.x,t.z)+1.7-p.y,p.d);
  const y=.5-f*Math.tan(ang-p.pitch);
  marker.style.left=clamp(x*100,Math.max(9,5400/innerWidth),Math.min(91,100-5400/innerWidth))+'%';marker.style.top=clamp(y*100,29,65)+'%';
  marker.querySelector('b').textContent=(x<.075?'向左转 ':x>.925?'向右转 ':'')+Math.round(p.d)+' m';
 }
}
function lensLength(){return Math.max(scene.height*.65,Math.min(scene.width*.65,scene.height*.88))}
let particles=Array.from({length:560},()=>[Math.random(),Math.random(),.17+Math.random()*.82,Math.random()*6.28]);
function snowfield(){
 const w=fx.width,h=fx.height,t=p.t;paint.clearRect(0,0,w,h);
 let under=p.stage===5&&p.near;
 let power=(p.flakes+p.rain)*Math.min(1,.45+p.gust*.4+p.wind*.013)*(under?.15:1);
 let n=Math.floor(particles.length*power*(weakMotion?.25:1));
 if(n>0){
  const s=p.flakes,yaw=p.yaw;
  paint.lineCap='round';
  for(let j=0;j<n;j++){
   const [x,y,k,phase]=particles[j],f=p.rain*.84+.32;
   const X=((x+(-.116*t*k+.46*phase)*Math.cos(yaw)+Math.sin(phase+t*1.79)*.024*s-yaw*.49)%1+1)%1*w;
   const Y=((y+t*k*f+p.pitch*.52+1)%1)*h;
   const d=k*(p.rain*14+p.gust*4+1.5);
   paint.strokeStyle='rgba(231,245,255,'+(.1+k*.46*s+.09*p.rain)+')';paint.lineWidth=.44+k*1.9*s;paint.beginPath();
   paint.moveTo(X,Y);paint.lineTo(X-d*Math.cos(yaw)*.9,Y+d);paint.stroke();
  }
 }
 if(under){
  const canopy=paint.createLinearGradient(0,0,w*.6,h*.06);
  canopy.addColorStop(0,'#933610');canopy.addColorStop(.19,'#e65917');canopy.addColorStop(.25,'#b94818');
  canopy.addColorStop(.75,'#f58639');canopy.addColorStop(.97,'#b54c17');canopy.addColorStop(1,'#c85618');
  paint.fillStyle=canopy;paint.beginPath();paint.moveTo(0,0);paint.lineTo(w,0);paint.lineTo(w,h*.39);paint.lineTo(w*.54,h*.076);paint.lineTo(w*.06,h*.29);paint.lineTo(0,h*.57);paint.fill();
  paint.strokeStyle='#42291e';paint.lineWidth=5;paint.stroke();
  paint.beginPath();paint.moveTo(w*.54,h*.076);paint.lineTo(w*.28,0);paint.moveTo(w*.06,h*.29);paint.lineTo(w*.16,0);
  paint.strokeStyle='#5b240e88';paint.lineWidth=2;paint.stroke();
 }
 const haze=clamp((42-p.heat)/40)*.9,tired=clamp((30-p.stamina)/31)*.86;
 const red=p.injuryCd/3*.86+Number(p.exposed)*.26;
 let alpha=clamp(haze+tired+red);
 let color=red>.2?'107,22,14':haze>tired?'157,207,227':'3,8,11';
 $('vignette').style.background=alpha>.016?'radial-gradient(ellipse,transparent 22%,rgba('+color+','+(alpha*.16)+') 44%,rgba('+color+','+alpha+') 82%)':'';
}
function draw(){
 if(!p||!active)return;
 if(needsResize)resize();
 const cold=clamp((37-p.heat)/34),step=Math.min(1,p.speed/1.6);
 const swing=weakMotion?0:1;
 const bob=(Math.sin(p.phase)*step*.036+Math.cos(p.t*43)*cold*.019)*swing;
 let pitch=p.pitch+(Math.sin(p.phase*.5)*step*.004+Math.cos(p.t*31)*cold*.008)*swing;
 let yaw=p.yaw+Math.sin(p.t*35)*cold*.009*swing;
 let warm=p.stage===5&&p.near;
 let st=performance.now();
 engine.render(scene.width,scene.height,lensLength(),p.x,p.y+bob,p.z,yaw,pitch,p.t,p.fog,p.storm,p.dark,p.snow,Number(p.lamp),p.wind);
 ctx.putImageData(view,0,0);
 const rot=(Math.sin(p.phase*.5)*.21*step+p.gust*p.bias*(p.caution?.43:1.65)+(1-p.steady/100)*Math.sin(p.t*3.1)*1.1)*swing;
 scene.style.transform='scale(1.045) rotate('+rot+'deg)';
 snowfield();
 const cost=performance.now()-st;
 frameMs=frameMs?frameMs*.8+cost*.2:cost;
 if(p.t>.45&&p.t>drawAt){
  drawAt=p.t+(frameMs>66?.72:2.9);
  if(frameMs>42&&res>.29){res=Math.max(.29,res*(frameMs>72?.51:.72));needsResize=true}
  else if(frameMs<24&&res<1.58){res=Math.min(1.58,res*1.21);needsResize=true}
 }
}
let lastHud=0,prevDraw=0;
function loop(now){
 requestAnimationFrame(loop);
 if(!active||paused||p.result)return;
 let dt=clamp((now-last)*.001,0,p.stage===5&&p.near?.95:.28);last=now;
 const i=k=>Number(!!keys[k]);
 let dy=i('KeyW')+i('ArrowUp')-i('KeyS')-i('ArrowDown')+joystick[1],dx=i('KeyD')-i('KeyA')+joystick[0];
 let turn=i('ArrowRight')-i('ArrowLeft');
 let f=Math.max(1,Math.hypot(dx,dy));
 const ticks=Math.max(1,Math.ceil(dt*40));
 for(let j=0;j<ticks;j++){
  const d=dt/ticks;
  p.yaw+=turn*d*1.55;
  if(turn)lookTime=p.t;
  if(!look&&dy>.35&&Math.abs(dx)<.26&&p.t-lookTime>1.1){
   const bias=short(Math.atan2(engine.trail(p.z+2.7)-p.x,2.7)-p.yaw);
   if(Math.abs(bias)<.63)p.yaw+=bias*d*(coarse()?(hard&&p.z>47?.48:1.35):(hard?.27:.82));
  }
  p.tick(d,dy/f,dx/f,keys.ShiftLeft||keys.ShiftRight||sprint);
 }
 if(now-lastHud>104){lastHud=now;updateHud();soundTick()}
 if(now-prevDraw>=(p.speed>.01||look||turn?12:55)){prevDraw=now;draw()}
 if(p.result)outcome();
}
requestAnimationFrame(loop);loadGame();
