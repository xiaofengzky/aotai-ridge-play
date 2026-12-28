'use strict';
const $=id=>document.getElementById(id), scene=$('scene'),fx=$('fx'),paint=fx.getContext('2d'), panel=$('panel');
let engine,ready=false,loadError=false,requested=false,active=false,hard=false,p,paused=false,cancelAction,screenName='';
let msgUntil=0,tipUntil=13,mini=false,last=0,prevHUD='',thermal=0,ambient=false;
let needsResize=false;
let sprint=false,keys={},joystick=[0,0],thumb=null,look=null,lookTime=0,angle=0,camY=0,lean=0,nowT=0;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const icon=(el,name)=>$(el).querySelector('use').setAttribute('href','#'+name);
const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
const set=(n,s)=>{const el=$(n);if(el.textContent!==String(s))el.textContent=s};
const coarse=()=>matchMedia('(pointer:coarse),(max-width:900px)').matches;
const weakMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
function imgLoad(url){
 return new Promise((resolve,reject)=>{let img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url});
}
function resetInput(){
 keys={};joystick=[0,0];sprint=false;thumb=null;look=null;$('pad').classList.remove('fast');$('pad').firstElementChild.style.transform='';
}
function notify(message,seconds=3.1){
 set('dispatch',message);msgUntil=(p?.t||0)+seconds;$('dispatch').hidden=false;
}
function resize(){
 if(active)ridgeDisplay.resize(engine)
}
function resume(){
 if(panel.open)panel.close();
 paused=false;screenName='';resetInput();last=performance.now();audioChange();
}
function modal(type,title,html,buttons,back,list=false){
 panel.classList.remove('fieldPanel','radioPanel','replayPanel','rushPanel');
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
const saves='qinling.long.v2.',stateKey=(selected=false)=>saves+(journeySeason==='summer'?'summer.':'')+(hard?'cold':'wind')+(selected?'.pick':'');
let book,seq=0,lastSave=0,canSave=true,loading=false,opened=false,fnPrefetch=null;
const codex={2:['群山侧影','Wenmingxing','Mountain_Taibai_No.1.jpg','4.0'],11:['十月山崖','Danielinblue','TaibaiShanNFP.JPG','3.0'],12:['六月山谷','Wenmingxing','Mountain_Taibai_No.3.jpg','4.0'],14:['五月湖冰','Shedous','Taibai_Mountain-_Daye_Sea.jpg','4.0']};
const pathFor=i=>'hills/'+two(i>=19?valleys[i-19].sky:i)+'.jpg';
const picFor=i=>'ref/'+two(i)+'.webp';
const challenge=()=>hard?(journeySeason==='summer'?'极端':'极寒'):'严酷';
const isHard=()=>lesson?(hard?'极寒':'严酷'):seasonLabel(journeySeason)+' · '+challenge();
const current=()=>Math.min(nextRegion(book),18);
const persist=()=>{try{book.season=journeySeason;localStorage.setItem(stateKey(isPick(book)),JSON.stringify(book));canSave=true}catch{canSave=false}};
function readBook(selected=false){
 try{
  let v=JSON.parse(localStorage.getItem(stateKey(selected)));
  if(validJourney(v)&&isPick(v)===selected)return v;
 }catch{canSave=false}
 return selected?null:{log:[],snap:null,fails:0}
}
function save(){
 if(lesson)return;
 if(active&&p&&!loading&&!p.result)trailLog.sample(p);
 if(detour){if(active&&p&&!loading)saveReturn();return}
 if(!active||!p||p.result||loading||p.i!==nextRegion(book))return;
 const {g,tell,info,sky,...raw}=p;
 book.snap=raw;
 if(!isPick(book)&&p.t===0){
  book.gates??={};
  if(!book.gates[p.i])book.gates[p.i]=copyState(raw)
 }
 lastSave=p.t;persist()
}
let stoneEntry=location.hash==='#shihai';
const seasonPreference='qinling.journey.season';
function seasonFromLink(){
 const requested=location.hash==='#summer-run'?'summer':location.hash==='#winter-run'?'winter':'';
 try{
  journeySeason=requested||(localStorage.getItem(seasonPreference)==='summer'?'summer':'winter');
  hard=localStorage.getItem(seasonPreference+'.'+journeySeason)==='hard'
 }catch{journeySeason=requested||'winter'}
}
seasonFromLink();
function pickSeason(s){
 if(active||loading||paused)return;
 const switching=s!==journeySeason;
 journeySeason=s;
 try{
  if(switching)hard=localStorage.getItem(seasonPreference+'.'+s)==='hard';
  localStorage.setItem(seasonPreference,s);
  localStorage.setItem(seasonPreference+'.'+s,hard?'hard':'standard')
 }catch{}
 if(location.hash==='#summer-run'||location.hash==='#winter-run')history.replaceState(null,'',location.pathname+location.search);
 sync()
}
for(const b of document.querySelectorAll('[data-season]'))b.onclick=()=>pickSeason(b.dataset.season);
const roleCaption=document.querySelector('.intro .role'),normalCaption=roleCaption.textContent;
function leaveEntry(){
 if(!stoneEntry)return;
 stoneEntry=false;
 history.replaceState(null,'',location.pathname+location.search);
 sync()
}
window.addEventListener('hashchange',()=>{
 stoneEntry=location.hash==='#shihai';
 if(!active&&!loading){seasonFromLink();sync();replayLink()}
});
function sync(){
 book=readBook();
 const hot=journeySeason==='summer';
 $('cover').classList.toggle('greenSeason',hot);
 for(const b of document.querySelectorAll('[data-season]'))b.setAttribute('aria-pressed',String(b.dataset.season===journeySeason));
 set('hardMode',hot?'极端':'极寒');
 $('seasons').hidden=stoneEntry;
 $('seasonDetail').textContent=hot?'长日照 · 午后雷雨 · 湿滑岩面':'短日照 · 风雪 · 暗冰';
 $('seasonDetail').title=seasonLabel(journeySeason)+'进度独立保存';
 $('points').classList.toggle('hasPick',!!readBook(true));
 $('repack').hidden=!(book.kit||book.snap||book.log.length);
 for(let b of document.querySelectorAll('[data-hard]'))b.setAttribute('aria-pressed',String((b.dataset.hard==='1')===hard));
 roleCaption.textContent=stoneEntry?'九层石海　·　独立演练　·　随机地形':normalCaption;
 set('repack',stoneEntry?'返回主线':'重新备装');
 if(stoneEntry){
  $('repack').hidden=false;
  set('startText','石海寻路');
  set('loading','自己找路穿过双岩，演练不影响主线存档。');
  return
 }
 set('startText',book.exit?(book.exit.outcome?'下撤复盘':'继续下撤'):book.log.length===19?'查看全程复盘':book.log.length||book.snap||book.kit?'继续行走':'选购装备');
 set('loading',book.exit?'下撤 · '+valleys[book.exit.id].name+(book.exit.outcome?'　已完成':'　已保存'):!canSave?'浏览器未允许存档，离开后可能丢失。':book.log.length===19?'已走完全程':book.snap||book.log.length||book.kit?'已保存　'+seasonLabel(journeySeason)+' · '+chapters[current()][0]+' · 全程 '+Math.floor(journeyRatio(current(),!current()&&book.snap&&!book.snap.plan?book.snap.best*56/240:book.snap?.best||0)*100)+'%':hard?(hot?'极端天气更频繁，饮水消耗更快。':'风力更强，气温更低，补给消耗更快。'):'夏冬进度分开保存')
}
for(let b of document.querySelectorAll('[data-hard]'))b.onclick=()=>{if(!loading){hard=b.dataset.hard==='1';pickSeason(journeySeason)}};
async function getEngine(){
 if(engine)return;
 const bytes=await fetch('mountain.wasm?v=23').then(r=>r.arrayBuffer());
 const loaded=await WebAssembly.instantiate(bytes,{});engine=loaded.instance.exports;wasmModule=loaded.module;
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;
 let c=canvas.getContext('2d');c.font='bold 106px serif';c.textBaseline='middle';c.textAlign='center';
 Array.from('塘口村').forEach((l,i)=>c.fillText(l,64,83+168*i));
 let data=c.getImageData(0,0,128,512).data,buf=new Uint8Array(engine.memory.buffer,engine.letters(),65536);
 for(let k=0;k<buf.length;k++)buf[k]=data[4*k+3];
 canvas.width=512;canvas.height=256;
 c.textBaseline='middle';c.textAlign='center';
 c.font='bold 64px sans-serif';c.fillText('鳌太线',256,64);
 c.font='bold 74px sans-serif';c.fillText('禁止穿越',256,177);
 c.fillRect(46,110,420,4);
 data=c.getImageData(0,0,512,256).data;
 buf=new Uint8Array(engine.memory.buffer,engine.letters()+65536,131072);
 for(let k=0;k<buf.length;k++)buf[k]=data[4*k+3];
}
function home(){
 if(['#rush','#summer','#sound'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
 detour=null;lesson=null;$('camp').hidden=true;scene.style.filter='';
 staging=null;spare=null;
 if(panel.open)panel.close();resetInput();active=false;paused=false;p=null;
 $('cover').hidden=false;$('hud').hidden=true;$('log').hidden=true;$('pauseBtn').hidden=true;
 document.body.classList.remove('active');sync();audioChange()
}
function showModal(type,title,content,buttons,back,list=false){
 panel.classList.remove('fieldPanel','radioPanel','journal','shop','bagPanel','drillPanel','campPanel','atlasPanel');modal(type,title,content,buttons,back,list)
}
function endModal(){if(panel.open)panel.close();paused=false;audioChange()}
function hold(){save();home()}
async function launch(i,restore=false){
 if(loading)return;
 staging=null;loading=true;paused=true;active=false;resetInput();audioChange();
 if(panel.open)panel.close();
 const curtain=$('curtain');
 curtain.hidden=false;curtain.firstElementChild.textContent=i>=19?valleys[i-19].title:chapters[i][0];
 curtain.lastElementChild.textContent='正在载入山景';
 try{
  let [pic]=await Promise.all([imgLoad(pathFor(i)),getEngine()]);
  const snapshot=restore?(detour?detour.snap:book.snap):null;
  const season=lesson?'':journeySeason;
  engine.growingSeason(lesson==='summer'?1:seasonMesh(season));
  setSky(engine,pic);engine.layoutSeed(snapshot?.layoutId||(lesson==='rush'?rushSeed(book.run,i):freshRoll()));engine.init(i);
  if(!detour&&!lesson&&!book.run)book.run=book.log.at(-1)?.run||freshRoll();
  if(!detour&&!lesson&&!book.kit){book.budget=1000;book.kit=seasonalKit(1000);book.spent=price(book.kit)}
  p=new Trek(engine,i,hard,detour?detour.prior:lesson?null:book.log.at(-1)||book.carry,notify,detour?.training?seasonalKit(1000):lesson&&lesson!=='rush'?packSet(1400):book.kit,book.run,lesson==='rush',season);
  if(detour)startReturn(p,detour,restore);
  if(!lesson&&!detour&&restore&&book.snap&&book.snap.i===i){
   const legacy=!book.snap.bag;Object.assign(p,book.snap);
   for(const k of ['stamina','steady','heat','batt','drink','full'])if(!Number.isFinite(p[k]))p[k]=80;
   p.auto=p.shuffleAuto=false;p.shuffleLatch=0;p.speed=0;p.result='';p.read=-1;
   if(legacy){
    p.decision=i!==0||p.decision;p.species=population[i];
    p.wildZ=i===0?40:i===4?91:i===3?118:104;
    p.x=engine.trail(p.z);p.y=engine.ground(p.x,p.z)+1.65;p.yaw=p.aim(6);p.pitch=p.slope();
    p.elapsed=p.t;p.shell=true;p.bag={...book.kit};
   }
   if(!book.snap.plan){
    if(!i){
     p.z=p.z<=9?p.z:9+(p.z-9)*47/231;p.best=p.z;p.wildZ=28;
     p.x=engine.trail(p.z);p.y=engine.ground(p.x,p.z)+1.65;p.yaw=p.aim(7);p.pitch=p.slope()
    }
    p.plan=p.plan.filter(e=>e.wait!=null||e.pos>p.best);
    if(p.cache&&p.cache.z<p.z-5)p.cache=null
   }
   restoreField(p);p.climate();if(p.surfaceSnow!=null)p.snow=p.surfaceSnow
  }
  if(lesson==='rush')rushBegin(p,book.rush);else if(lesson)primeDrill(p,lesson);
  if(p.campHistory?.open)strikeTent(p);
  trailLog.sample(p,true);
  observedAt=p.elapsed;spotTimers={};
  $('log').classList.toggle('dot',newFind);
  rumbleTime=signalTime=0;lastSave=p.t;prevDraw=lastHud=msgUntil=0;
  tipUntil=i===0?9:-1;document.body.classList.add('active');
  $('cover').hidden=true;$('hud').hidden=false;$('atlasHUD').hidden=!!lesson;$('log').hidden=!!lesson||!!detour;$('camp').hidden=!!lesson&&lesson!=='base'&&lesson!=='sea';$('pauseBtn').hidden=false;
  active=true;resize();updateHud();draw();loading=false;curtain.hidden=true;save();
  last=performance.now();paused=false;audioChange();
  if(detour)notify(restore?'已恢复下撤进度。':'跟随接应队下撤，目标是橙色帐篷。',4);
  else if(lesson==='rush')preload(i+1);
  else if(!lesson){
   preload(i+1);
  }
  else if(lesson==='radio')searchUI(startSearch(p),drills);
  else if(lesson==='base')notify('点击帐篷勘察营位。留意休整时的阵风。',5)
 }catch(err){
  console.error(err);const again=lesson,route=detour,retryBook=book;loading=false;curtain.hidden=true;home();
  showModal('载入异常','未能载入山景','<p>请检查网络或换用支持 WebAssembly 的新版浏览器。之前的存档仍会保留。</p>',[['重新载入',()=>{book=retryBook;detour=route;return again&&again!=='rush'?beginDrill(again):launch(i,restore)},'primary'],['返回',home]],home)
 }
}
$('repack').onclick=()=>stoneEntry?leaveEntry():reset(endModal);
$('start').onclick=()=>stoneEntry?beginDrill('sea'):book.exit?continueReturn():book.log.length===19?summary():book.snap||book.log.length||book.kit?launch(current(),true):choosePack();
function help(back=active?pause:endModal){
 showModal('操作指南　/　模拟已暂停','如何走完这段山程',`
 <p><b>季节</b>　夏冬各有独立的难度、全程进度和存档位。夏季日照长，赶路和穿外套会增加热负荷，打开背包可以查看。阵雨时可在模拟营地收集雨水。冬季入夜更早，积雪会影响移动与视线。独立演练和长夜速穿保留各自的天气。</p>
 <p><b>电脑</b>　WASD 移动，拖动鼠标环顾。方向键也能走动和转身。Shift 快跑，空格切换稳步，E 互动，Esc 暂停。</p>
 <p><b>手机</b>　左手摇杆，右手拖动环顾。横屏视野更宽。向上推过摇杆外圈一段距离可快跑。</p>
 <p><b>事故还原</b>　行程结束后从「事故复盘与回放」查看本次轨迹。点击时间轴或切换指标，查看风雪、受伤与补给前后的变化。回放和进度只保存在当前浏览器。</p>
 <p><b>H 状态与求援</b>　主线或下撤时可从暂停菜单进入。夜晚、强风、疲惫会增加压力，紧张时更容易失衡。途中可能遇见独行剧情。模拟搜救会按当前电量、体温和天气展开，只在浏览器内发生。结局后可回到分支前。开场「险情演练」可查看最近 8 份复盘。</p>
 <p><b>G 行进</b>　有路时可自动行进，摇杆或 WASD 随时接管。村口需阅读告示。打开背包或图鉴会暂停模拟。</p>
 <p><b>等待时挪步</b>　避让险情时可以用摇杆或 WASD 小幅挪动，也能点「挪步」沿视线缓行。转头不减速。倒计时结束后自动挪步会停下，持续按住方向会逐渐恢复步速。挪步仍可能遇险。</p>
 <p><b>九层石海</b>　在石海中，拖动转向，「直行」沿视线移动。大岩块会挡路。Q 或「罗盘」消耗 5% 电量，短暂显示虚构的朝向，白毛风中失效。演练中可尝试穿过两座岩柱之间的鞍口。</p>
 <p><b>自由观察</b>　途中可停下来听、转身查看，也可以径直走过。靠近并看向遗留物时可以按 E 或轻点「细看」。点击右上角的喇叭开启环境音。站在原地，天气也在变化。</p>
 <p><b>负重和磨损</b>　低头查看落脚处。快速踩过岩缝可能滑动，积雪会盖住凹陷。冻雨使衣服结冰变重。打开背包管理负重和修补装备，暂存物资可在离开本段前取回。</p>
 <p><b>R 背包　F 外套　L 头灯　Q 定位</b><br>长途行走会持续消耗饱腹、水分和热量。出发前用模拟资金购买物资，途中无法购买。抓绒、帽子和防滑靴自动生效。炉火热饮在村内预制，禁止野外生火。</p>
 <p><b>M 下撤地图</b>　点左上角地图查看山程。主线下撤会带上原有背包和伤势，途中需要与队员汇合。下撤后可以回看结局或回到决定前。首页可单独试走三段，演练不改动存档。</p>
 <p><b>C 扎营　E 应对险情或查看遗留物</b><br>离开村口后，点右上角帐篷先看占地和迎风情况。旋转帐篷可调整占地，加固会消耗更多体力。休整期间风向会变，风势太大可能掀翻帐篷。积雪区每消耗 10% 气量，背包里就会增加 1 份饮用水。烘衣、热饭共用气罐。小憩会推进游戏时钟，消耗饱腹和水分。调谐电台能提前了解本区的天气变化。收到风雪等预警，可以消耗饱腹和水分，等待 30 分钟错开这阵天气。</p>
 <p>雪镜默认佩戴，可在背包里摘戴。没有防护时，白天的雪面反光会累积暴露，达到上限后可能延迟出现雪盲。强风吹雪时定位会失效。受伤损失生命，应急包可以恢复生命并处理一次跌伤。</p>
 <p>靠近路边的物品可选择查看。收集散落的残页，在营地笔记中重读。现实中切勿使用来历不明的气罐。开场的险情演练可独立重试，不影响存档。</p>
 <p>拖动视角观察周围，入镜的动物与地标会自动记进图鉴。目录中的手记会随旅程展开。山径能见度、视角和停留时间都会影响记录。</p>
 <p>风险会随天气累积。停步可以恢复体力和平衡，但也会继续消耗水和热量。失温、饥渴、两次未处理的跌伤、滑坠或暴露过久都会中止旅程。</p>
 <p class="notice">每 5 秒自动保存。首页「存档选点」可从任一区域出发，暂停后可另存当前位置。两种难度各有主线、选点进度和 3 个手动存档位。图鉴在本机共享。</p>`,[['知道了',back,'primary']],back)
}
function picture(k){
 let [label,author,link,license]=codex[k];
 return `<img class="photo" src="${picFor(k)}" alt="太白山实景 · ${label}"><div class="source">太白山实景 · ${label}　<a rel="noopener" target="_blank" href="https://commons.wikimedia.org/wiki/File:${link}">${author} / Wikimedia Commons</a> · <a rel="noopener" target="_blank" href="https://creativecommons.org/licenses/by-sa/${license}/">CC BY-SA ${license}</a>，缩放转码</div>`
}
const satFor=k=>'ref/sat'+k+'.webp';
function skyView(i){
 const k=i<2?0:i<6?1:i<10?2:i<13?3:i<17?4:5;
 const [region,detail]=[
  ['西端河谷','山谷是深绿色山体间的浅色细带。村落、田块挤在谷底，画面里的房子和菜棚依据走访资料重建。'],
  ['鳌山林界','从深绿色森林向浅色高地过渡的边界并不平直，林带沿沟谷向山上伸去。游戏把这段变化拆成密林、矮树和开阔草甸。'],
  ['秦岭主脊西段','留意灰褐色山脊两侧的深色沟谷。俯视时连成一片的高地，到了地面常被巨石与起伏的坡面挡住视线。'],
  ['秦岭主脊中段','浅色脊顶时宽时窄，成片浓白是残留云层。石海中每块岩石的形状取自模拟，卫星图无法给出可以落脚的位置。'],
  ['太白山高山区','这幅影像的东侧有大片云遮，不能凭白色判断积雪或湖冰。本段用高程数据补足远景轮廓，近景再参考地面照片。'],
  ['太白山北坡','深绿色重新连成大片，沟谷在不同光照下呈现明暗条纹。回到林中，头顶的树冠又会遮住远处的峰顶。']
 ][k];
 return '<p><b>卫星对照　·　'+region+'</b><br>'+detail+'</p><img class="photo" alt="'+region+'区域卫星影像" src="'+satFor(k)+'"><div class="source">区域合成影像，已裁切、转码 · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a><br>EOxCloudless <a target="_blank" rel="noopener" href="https://cloudless.eox.at">https://cloudless.eox.at</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017)</div>'
}
function compare(i,back){
 let ch=seasonChapter(i,journeySeason),art=ch[3],progress=p?.i===i?p.best:book.snap?.best||0;
 showModal('山程手记　/　'+two(i+1)+'　·　第 '+dayAt(i)+' 日',ch[0],
 `<span class="day">${seasonLabel(journeySeason)}　/　${((p?.i===i?p.sky:book.log[i-(book.start||0)]?.skyRoll)||ch[1].split(' ')).join('　·　')}</span>
 <img src="${pathFor(i)}" class="photo relief" alt="卫星高程绘制的远山全景"><div class="source">本段远景展开图 · Copernicus GLO-30 高程重绘</div>
 ${ch.slice(4,visitedRegion(book,i)?7:5+(progress>=161?2:progress>=76?1:0)).map(l=>{let [a,b]=l.split('|');return '<p><b>'+a+'</b><br>'+b+'</p>'}).join('')}
 ${visitedRegion(book,i)&&i>0&&(i!==4||finds.a1)?'<details class="reflection"><summary>回看风险　·　'+ch[7]+'</summary><p>'+ch[8]+'</p><p>'+ch[11]+'</p></details>':''}
 ${skyView(i)}
 ${picture(art)}<p>上图用于对照${({2:'山脊与侧坡的明暗关系',11:'林线与岩壁',12:'山谷植被',14:'冰斗湖岸形态'})[art]}，拍摄角度、季节和具体位置与模拟场景有差异。</p>`,[['返回图鉴',back,'primary'],['资料与说明',()=>about(()=>compare(i,back))]],back)
}
function journal(back=active?pause:endModal){fieldGuide(back)}
function about(back=active?pause:endModal){
 showModal('现实警示　/　场景依据','实景与模拟',`
 <p class="notice">禁止擅自穿越鳌太线。游戏仅用于安全警示，切勿模仿。现实遇险应尽快报警并听从专业人员指挥。游戏不会发出求救信号。</p>
 <p>鳌山至太白山拔仙台是鳌太主脊。我们以塘口村为序章、南塬村为尾声。民间有不同的起终点和名称。全程压缩为 19 个连续衔接的模拟区域。行进中后台载入远山和地形，沿途物资与身体状态持续累积。</p>
 <p>远景使用约 30 米间距的 Copernicus GLO-30 高程网格，从秦岭不同位置绘制 19 幅环形山景。再参考真彩卫星影像、植被研究与地面摄影，表现山脊宽窄、冰斗、森林和石海。</p>
 <p>云层、近景、动物、村屋和路面由程序重建，地形比例、天气、照明、时间及各项数值均作了游戏化调整。没有实测步道，也没有现实导航、救援或气象预报功能。地标不代表今天仍有可用的建筑和水源。</p>
 <p>2018 年当地政府联合公告全面禁止“鳌太穿越”。2026 年初的一起违规穿越中，五人进山，三人遇难。</p>
 <div class="fact"><b>资料与实景</b>
 <a href="https://www.baoji.gov.cn/bmpd/bjsnyncj/gzdt/202510/t20251016_1219276.html">宝鸡市政府 · 保护区警示教育</a>
 <a href="https://xaqlbhj.xa.gov.cn/xwdt/qldt/2010522311248584706.html">西安市秦岭生态环境保护管理局 · 禁令与案例</a>
 <a href="https://xaqlbhj.xa.gov.cn/xwdt/qldt/2043856213163188225.html">西安市秦岭生态环境保护管理局 · 羚牛的季节迁徙</a>
 <a href="https://nyncj.baoji.gov.cn/col4168/col18888/202606/t20260602_1274466.html">宝鸡日报 · 塘口村走访</a>
 <a href="https://sn.cri.cn/chinanews/20171128/f849acff-a632-d0c9-88ac-d1ab7548c403.html">陕西日报 · 南塬村</a>
 <a href="https://www.forestry.gov.cn/c/www/ztq/13099.jhtml">国家林草局 · 太白山实景</a>
 <a href="https://www.geog.com.cn/CN/abstract/article/0375-5444/47218">地理学报 · 太白山植被与遥感</a>
 <a href="https://lyj.baoji.gov.cn/col1181/col1190/202609/t20260930_1306746.html">宝鸡市林业局 · 鳌山羚牛记录</a>
 <a href="https://swx.snsy.edu.cn/info/1117/3918.htm">陕西学前师范学院 · 保护区动植物</a>
 <a href="https://www.mem.gov.cn/xw/xwfbh/2026n6y23xwfbh/wzsl_4260/202606/t20260623_608792.shtml">应急管理部 · 汛期安全</a>
 <a href="https://news.qingdaonews.com/zonghe/2017-05/07/content_12030718.htm">太白县搜救与医疗接应记录</a>
 <a href="https://sx.sina.cn/news/xian/2017-05-07/detail-ifyeycte9010985.d.html">西部网 · 大爷海一带搜救报道</a>
 <a href="https://bwg.hzau.edu.cn/info/1041/2437.htm">华中农业大学博物馆 · 秦岭羚牛</a>
 <a href="https://www.aao.org/eye-health/diseases/photokeratitis-snow-blindness">美国眼科学会 · 雪盲与紫外线</a>
 <a href="https://klmwde.lzu.edu.cn/jujiao/2010/0324/107030.html">兰州大学 · 风吹雪与能见度</a>
 <a href="https://news.cctv.cn/2025/05/13/ARTIIYs1rwvXO10PuZgwoGkp250513.shtml">央视网 · 羚牛与人身安全</a>
 <a href="https://www.hbqj.gov.cn/blhq/zfxxgk/fdzdgknr/gysyjs_34501/aqsc_36240/202605/t20260506_5927782.html">潜江市政府 · 便携气罐安全</a>
 <a href="https://www.nhs.uk/conditions/hypothermia/">NHS · 失温</a>
 <a href="https://registry.opendata.aws/copernicus-dem/">Copernicus DEM · 卫星高程数据</a>
 <a href="https://www.sndk.cn/content/27654">陕西地矿 · 大爷海水下地形实测</a>
 <a href="https://wwj.baoji.gov.cn/col1896/col1884/202411/t20241107_889419.html">宝鸡市文物局 · 太白县文物普查</a>
 <a href="https://dfz.shaanxi.gov.cn/zslm/fzzlk/xbsxsxz/xbsxz/bjs_16199/201405/P020240923613884200589.pdf">陕西地方志 · 太白县志</a>
 <a href="fonts/OFL.txt">题字 · Zhi Mang Xing</a>
 </div><p class="license">手记采用 2016 版 EOxCloudless 卫星影像的 6 个区域裁片。另比对了北京零图 2021 年 4 月真彩影像。云层遮挡和拍摄季节会影响判读。<br>Landscape panoramas produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The data providers do not endorse this simulation and accept no liability for its use.</p>`,[['返回',back,'primary']],back);
 for(let a of $('text').querySelectorAll('a')){a.target='_blank';a.rel='noopener noreferrer'}
}
function pause(){
 if(!active||p.result)return;
 if(detour){returnPause();return}
 if(p.rush){pauseRush();return}
 if(lesson){pauseLesson();return}
 save();
 showModal((isPick(book)?'选点行走':'主线行走')+'　/　'+isHard(),p.info[0],`
 <p>${p.clock}${inSea(p)?'':'　·　'+(isPick(book)?'本次':'全程')+' '+Math.floor(100*runRatio(p.i,p.best))+'%'}</p>${mindStrip(p)}
 <p>初始预算 ¥${book.budget}　·　剩余 ¥${book.budget-book.spent}</p>
 <p class="notice">${canSave?'进度已保存到这个浏览器。':'浏览器不允许本地存档，请保持页面打开。'}</p>`,
 [['继续行进',resume,'primary'],['状态与求援',fieldMenu,'secondary sosLink'],['存档与选点',()=>checkpoints(pause,true)],['下撤地图',()=>openAtlas(undefined,pause)],['山野图鉴',()=>journal(pause)],['操作指南',()=>help(pause)],['实景与模拟',()=>about(pause)],['回到检查点',()=>restart(pause)],[isPick(book)?'重新选点':'重新备装',()=>isPick(book)?checkpoints(pause):reset(pause)],[canSave?'保存并退出':'返回开场',hold]],resume)
}
function restart(back){
 showModal('重新尝试','回到最近的检查点？','<p>将回到进入当前区域时的位置，同时恢复当时的背包和体力。</p>',[['确认返回',()=>{book.snap=null;launch(current())},'primary'],['取消',back]],back)
}
function reset(back){
 if(isPick(book)){checkpoints(back);return}
 showModal('新山程','重新备装，从塘口村出发？','<p>在商店确认出发后，当前难度的进度会被替换。图鉴记录和另一难度的进度会保留。</p>',[['进入商店',()=>choosePack(true,back),'primary'],['取消',back]],back)
}
function summary(){
 let log=book.log,total=key=>log.reduce((sum,q)=>sum+Number(q[key]||0),0);
 let animals=Array.from(new Set(log.filter(q=>q.observed).map(q=>names[q.observed])));
 showModal((isPick(book)?'选点复盘':'全程复盘')+'　/　'+isHard(),'南塬村的灯亮了',`
 <p>${isPick(book)?'本次从'+chapters[book.start][0]+'出发，记录了 '+log.length+' 个区域，主线进度保留。':'走完五个模拟日，从村口到最后一盏灯，走过 19 片不同的山野。'}游戏可以重来，现实中的天气和体力不会重置。</p>
 <div class="stats"><span>行走用时 ${Math.round(total('used')/60)} 分钟</span><span>最大风速 ${Math.max(...log.map(q=>q.wind))} m/s</span><span>最低温度 ${Math.min(...log.map(q=>q.low))}°C</span><span>跌伤 ${total('bruises')} 次</span><span>物资花费 ¥${book.spent||0}</span><span>失败 ${book.fails} 次</span></div>
 <p>途中记录 ${log.reduce((n,r)=>n+(r.records?.length||0),0)} 条　累计损失生命 ${total('damage')}<br>扎营 ${log.at(-1).campN||0} 次　融雪 ${log.at(-1).melted||0} 份　残页 ${log.at(-1).journal?.length||0} / 5</p>
 <p class="fact">观察记录　${animals.join('、')||'暂无'}<br>惊扰动物　${total('scared')} 次</p><p class="notice">一次违规穿越也会让搜救者进入同一场风雪。请遵守禁令，让山野留给它的原住民。</p>`,[['返回开场',home,'primary'],reviewButton(reportFor('finish',null),summary),['山野图鉴',()=>journal(summary)],[isPick(book)?'重新选点':'重新开始',()=>reset(summary)]],home)
}
function failure(){
 const codes={injury:['生命耗尽','最后一次受伤源于'+p.lastHit+'。受伤会累积，背包中的应急包能恢复部分生命。'],dry:['水分耗尽','缺水使队伍无法继续。饮水和热饮都能恢复水分。'],hunger:['饥饿难行','没有足够能量维持体力，队伍中止行动。留意背包中的口粮。'],ban:['村口劝返','你把过去的游记当成通行许可。村口的告示已经写得很清楚，禁止擅自穿越鳌太线。'],hurt:['跌伤后无法继续','两次失去平衡，队伍不得不停下。留意阵风、体力和湿滑地面一起造成的影响。'],lost:['与队伍失散','你离开了模拟搜索范围。雾里看不到来处，队伍不得不回头找你。'],fall:['从山坡滑坠','强风或偏离重心的步伐让你滑出了稳定地面。队伍里又多了一名需要帮助的人。'],cold:['严重失温','手指已经难以操作装备。风、湿衣和暴露时间共同加重了热量流失。'],time:['暴露时间过长','队伍错过接应。留在页面时，风雪不会停止，长时间离开请先暂停。']};
 const [title,desc]=codes[p.result];book.fails++;book.snap=null;persist();
 const report=reportFor('fail',p,{title,advice:desc});
 const show=()=>{
 showModal('行动中止　/　'+p.info[0],title,`<p>${desc}</p><p class="fact">${p.node[0]}　${p.weather}　${p.air}°C<br>干燥 ${Math.round((1-p.wet)*100)}　体力 ${Math.round(p.stamina)}　跌伤 ${p.hurt} 次</p><p class="notice">现实没有重试。请遵守禁穿规定。</p>`,[['从检查点重试',()=>launch(p.i),'primary'],reviewButton(report,show),['存档与选点',()=>checkpoints(home,true)],...(!isPick(book)?[['重新备装',()=>reset(home)]]:[]),['返回开场',home],['实景与模拟',()=>about(home)]],home)
 };show()
}
function interact(){
 if(!active||paused||!p)return;
 if(p.rush?.demo)takeOver(p);
 if(cautionLabel(p)){respond(p);updateHud();return}
 if(localPack(p)&&!p.episode&&!p.bull){notify(retrieve(p));save();return}
 if(nearby(p)){inspectCache();return}
 if(clueAction(p)){openTale(p.clue.k);return}
 if(!p.canAct||p.decision)return;
 const [title,q,yes,no,note]=p.info.slice(7);
 const choose=right=>{
  p.choose(right);entry(p,title,right?yes:no);
  if(p.result){failure();return}
  save();
  resume();notify('已进入虚拟山程，现实中请遵守禁令。',3)
 };
 let opts=[[yes,()=>choose(true)],[no,()=>choose(false)]];
 if(Math.random()<.5)opts.reverse();
 showModal('现场判断　·　模拟已暂停',title,'<p>'+q+'</p>',opts,resume,true)
}
$('points').onclick=()=>checkpoints();
$('bookBtn').onclick=()=>journal();$('log').onclick=()=>{save();journal(resume)};
document.querySelector('.about').onclick=()=>about();document.querySelector('.help').onclick=()=>help();$('pauseBtn').onclick=pause;
window.addEventListener('pagehide',save);
$('vital').prepend($('healthStrip'));$('bar').after($('weatherEye'));
$('atlasOpen').onclick=()=>openAtlas();$('atlasHUD').onclick=()=>{if(active&&!paused)openAtlas()};
$('interact').onclick=interact;$('camp').onclick=camp;$('drills').onclick=drills;$('rushOpen').onclick=()=>rushIntro();
$('gel').onclick=backpack;
for(let key of ['go','brace','lamp','scan','shell'])$(key).onclick=()=>{if(active&&!paused){p.action(key);updateHud()}};
const keyMap={KeyG:'go',Space:'brace',KeyF:'shell',KeyR:'gel',KeyQ:'scan',KeyL:'lamp'};
function key(e,right){
 if(!active||paused||e.altKey||e.metaKey||e.ctrlKey)return;
 if(!['KeyW','KeyA','KeyS','KeyD','KeyE','KeyC','KeyM','KeyH','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','ShiftLeft','ShiftRight',...Object.keys(keyMap)].includes(e.code))return;
 e.preventDefault();keys[e.code]=right;
 if(!e.repeat&&right){
  if(e.code==='Escape')pause();
  else if(e.code==='KeyE')interact();
  else if(e.code==='KeyR')backpack();
  else if(e.code==='KeyC')camp();
  else if(e.code==='KeyH'&&(!lesson||lesson==='alone')&&!detour?.training)fieldMenu();
  else if(e.code==='KeyM'&&!lesson)openAtlas();
  else if(keyMap[e.code])p.action(keyMap[e.code]);
 }
}
window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
function neutral(){resetInput();if(active&&!paused&&!p.result)pause();audioChange()}
window.addEventListener('blur',neutral);
document.addEventListener('visibilitychange',()=>{if(document.hidden){ridgeSteps.stopPreview();neutral()}else audioChange()});
window.addEventListener('resize',resize);
scene.addEventListener('pointerdown',e=>{
 if(!active||paused||look||e.button>0)return;
 look={x:e.clientX,y:e.clientY,id:e.pointerId};scene.setPointerCapture(e.pointerId);
});
scene.addEventListener('contextmenu',e=>e.preventDefault());
scene.addEventListener('pointermove',e=>{
 if(!look||look.id!==e.pointerId||paused)return;
 const k=(e.pointerType==='touch'?2.6:2.06)/Math.max(365,Math.min(innerWidth,innerHeight));
 p.yaw+=(e.clientX-look.x)*k;p.pitch=clamp(p.pitch-(e.clientY-look.y)*k,-1.52,1.15);
 look.x=e.clientX;look.y=e.clientY;p.lookAt=p.t;
});
const pad=$('pad');
function joy(e){
 if(thumb!==e.pointerId)return;
 let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
 let r=Math.max(.01,Math.hypot(x,y)),m=b.width*.368,q=Math.min(1,m/r);
 pad.firstElementChild.style.transform='translate('+(x*q)+'px,'+(y*q)+'px)';
 sprint=y<-b.height*.8&&!p.canShuffle&&!p.shuffleLatch;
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
let audio,amb,low,whistle,rainGain,streamGain,foamGain,noise,master;
function buildSound(){
 audio=new(window.AudioContext||window.webkitAudioContext)();
 const n=audio.sampleRate*6;noise=audio.createBuffer(1,n,audio.sampleRate);
 const d=noise.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 master=audio.createGain();master.gain.value=0;master.connect(audio.destination);ridgeSteps.init(audio,master,noise);
 function layer(f,q,type){
  const s=audio.createBufferSource();s.buffer=noise;s.loop=true;
  const flt=audio.createBiquadFilter();flt.type=type;flt.frequency.value=f;flt.Q.value=q;
  let vol=audio.createGain();vol.gain.value=0;
  s.connect(flt);flt.connect(vol);vol.connect(master);s.start(0,Math.random()*4);return vol.gain;
 }
 streamGain=layer(815,.52,'bandpass');foamGain=layer(2090,.69,'highpass');
 low=layer(356,.37,'lowpass');whistle=layer(700,3.1,'bandpass');rainGain=layer(2700,.7,'bandpass');
}
function audioChange(){
 if(!audio)return;
 const inside=active&&paused&&p?.campHistory?.open;
 let on=ambient&&(!paused||inside)&&!document.hidden;
 const a=audio.currentTime;
 if(inside){
  low.setTargetAtTime(.17+p.wind*.018,a,.25);whistle.setTargetAtTime(.007*p.wind,a,.3);
  rainGain.setTargetAtTime(p.rain*.1,a,.3)
 }
 if(on)audio.resume().catch(()=>{});
 master.gain.setTargetAtTime(on?(inside?.43:.77):0,audio.currentTime,.095);
 if(on&&!active){streamGain.setTargetAtTime(0,a,.13);foamGain.setTargetAtTime(0,a,.13);low.setTargetAtTime(.17,audio.currentTime,.16);whistle.setTargetAtTime(.021,audio.currentTime,.16);rainGain.setTargetAtTime(0,audio.currentTime,.16)}
}
$('sound').onclick=()=>{
 try{
  if(!audio)buildSound();
  ambient=!ambient;icon('sound',ambient?'speak':'mute');$('sound').title=ambient?'关闭声音':'开启声音';$('sound').setAttribute('aria-label',$('sound').title);audioChange();
 }catch{active?notify('当前浏览器不支持游戏音效'):set('loading','当前浏览器不支持游戏音效')}
};
function pulse(Hz,duration,amp,bump=false,pan=0,delay=0){
 let at=audio.currentTime+delay;let s=bump?audio.createOscillator():audio.createBufferSource();
 let flt=audio.createBiquadFilter(),gain=audio.createGain();flt.frequency.value=Hz;
 if(bump){s.frequency.value=Hz;s.frequency.exponentialRampToValueAtTime(.55*Hz,at+duration)}else s.buffer=noise;
 gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amp,at+.014);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
 s.connect(flt);flt.connect(gain);
 if(pan&&audio.createStereoPanner){
  const pos=audio.createStereoPanner();pos.pan.value=pan;gain.connect(pos);pos.connect(master)
 }else gain.connect(master);
 if(bump)s.start(at);else s.start(at,Math.random()*2);
 s.stop(at+duration+.02);
}
function soundTick(){
 if(!audio||!ambient||paused)return;
 const a=audio.currentTime;
 const trees=[1,2,3,8,16,17,20].includes(p.i);
 const air=(.84+.13*Math.sin(p.t*.78)+.06*Math.sin(p.t*1.79))*(trees?.62:1);
 low.setTargetAtTime((.083+.015*p.wind)*air,a,.44);
 whistle.setTargetAtTime(.0036*Math.max(0,p.wind-3)*air,a,.38);
 rainGain.setTargetAtTime(p.rain*.047+p.flakes*.009,a,.35);
 const creek=[1,17,20].includes(p.i)?clamp((p.z-24)/17)*clamp((223-p.z)/18)*clamp(.75+(p.offset||0)*.115):0;
 streamGain.setTargetAtTime(creek*(.081+.022*Math.sin(p.elapsed*2.76))+.29*p.flood,a,.21);
 foamGain.setTargetAtTime(creek*.013+.064*p.flood,a,.24);
 ridgeSteps.breathe(p);
 if(p.t>=(p.nextRustle||0)){
  const side=Math.sin(p.windAngle-p.yaw);
  if(p.high&&p.wind>7)pulse(620+p.wind*18,1.28,.14+p.gust*.11,false,side*.81);
  else if(!p.high&&p.i>0)pulse(2760,.66,.058,false,.71*side);
  if(p.stress>72&&lesson!=='alone'&&p.clue?.k!=='echo'){pulse(725,.31,.13,false,-.76,.47);pulse(1240,.19,.064,false,-.81,.61)}
  p.nextRustle=p.t+3.5+Math.random()*4
 }
}
function hudText(id,text){let label=$(id).querySelector('span');if(label.textContent!==text)label.textContent=text}
let signalTime=0,rumbleTime=0;
// Keep the flash on the game clock, including when audio is muted or paused.
function thunder(a){
 if(a.weather==='雷雨'&&a.t>=rumbleTime){
  a.strikes=(a.strikes||0)+1;
  const dice=randSource(a.eventSeed^Math.imul(a.strikes,38933));
  const distance=dice();
  a.flashAt=a.t;a.flashGain=.165-.095*distance;
  a.thunderAt=a.t+1.1+3.7*distance;a.thunderPan=dice()*1.4-.7;
  rumbleTime=a.t+8+10*dice()
 }
 if(a.thunderAt!=null&&a.t>=a.thunderAt){
  a.thunderAt=null;
  if(!audio||!ambient)return;
  const side=a.thunderPan,level=a.flashGain*4.7;
  pulse(138,2.75,level,false,side);
  pulse(86,3.41,level*.76,false,side*.58,.18);
  pulse(102,2.23,level*.31,false,-side*.3,.67)
 }
}
function nature(){
 if(paused)return;
 thunder(p);
 if(!audio||!ambient)return;
 localSound(p);
 const bull=p.bull;
 if(bull?.phase==='warn'){
  const scrape=Math.floor((bull.t-.48)*2.1+.34);
  if(scrape>0&&scrape<=2&&scrape!==(bull.soundPaw||0)){
   bull.soundPaw=scrape;pulse(632,.34,.63);pulse(1370,.14,.2);pulse(103,.25,.35,true)
  }
 }
 if(bull?.phase==='brake'&&bull.hit&&!bull.soundHit){
  bull.soundHit=true;pulse(121,.39,.79,true);pulse(355,.31,.76)
 }
 if(p.t>signalTime||p.bull?.phase==='rush'&&signalTime-p.t>.19){
  if(p.bull?.phase==='rush'||p.tumble){pulse(580,.19,.41);pulse(1700,.14,.19);signalTime=p.t+(p.bull?.phase==='rush'?.18:.33)}
  else if(p.safeToWait){let tone=[0,105,1540,1930,380,2360][p.species];pulse(tone,.48,.14,true,.83*Math.sin(Math.atan2((p.bull?.x??p.g.trail(p.wildZ))-p.x,p.wildZ-p.z)-p.yaw));signalTime=p.t+1.67}
  else if(!p.high&&!p.storm){pulse(1270,.3,.042,true);signalTime=p.t+7.3}
  else if(p.hail>.2){pulse(2330,.08,.37);signalTime=p.t+.18}
 }
}
function updateHud(){
 $('vital').classList.toggle('snowLit',p.snow>.18||p.out>.12||p.eyes>.04);
 const ratio=p.rush?(p.i-rushStart+p.best/p.end)/3:detour?p.best/p.end:runRatio(p.i,p.best);
 $('bar').hidden=inSea(p);
 set('sector',p.rush?(p.rush.demo?'示范 ':'速穿 ')+(p.i-rushStart+1)+'/3':detour?'下撤 '+Math.floor(100*ratio)+'%':lesson?'演练':inSea(p)?'山程':(isPick(book)?'选点 ':'')+Math.floor(100*ratio)+'%');set('watch',p.rush?p.clock.slice(-5):p.season?seasonLabel(p.season)+' '+p.clock:p.clock);
 set('mission',p.summerDemo?'夏日山脊 · '+p.info[0]:detour?p.node[0]:p.info[0]);set('air',p.air+'°C');set('gust',Math.round(p.wind)+' m/s');set('batt',Math.ceil(p.batt)+'%');
 $('batt').style.color=p.batt<18?'#ff9d72':'';
 $('bar').firstElementChild.style.transform='scaleX('+ratio+')';
 const field=inSea(p),cruise=p.auto||!!p.shuffleAuto;
 if(!p.rush)set('hint',p.weather+(p.stress>=55?' · '+mindState(p):'')+(p.rime>.2?" · 结冰":"")+(p.canShuffle?' · 可缓慢挪步':p.shuffleLatch?' · 正在恢复步速':(field?(p.auto?' · 直行中':''):p.auto?'　·　自动行进中':'')));
 $('go').title=p.canShuffle?'缓慢挪步或停步':field?'直行或停步':'自动行进或停步';
 for(let id of ['health','heat','steady','stamina','dry','full','drink']){
  let e=$(id==='health'?'healthStrip':id==='full'?'fullness':id),val=limit(Math.ceil(id==='dry'?(1-p.wet)*100:p[id]),100);
  if(e.querySelector('b').textContent===String(val))continue;
  e.querySelector('u').style.transform='scaleX('+(val/100)+')';e.querySelector('b').textContent=val;e.classList.toggle('low',val<25);
 }

 $('firstHint').hidden=p.t>tipUntil||p.z>7||p.canAct||!!p.alert;

 $('dispatch').hidden=msgUntil<=p.t||p.canAct;
 $('threat').hidden=!p.alert||p.canAct;set('threat',p.alert||'');
 for(let [el,on] of [['go',cruise],['shell',p.shell],['lamp',p.lamp],['brace',p.caution],['scan',p.rush?!!(p.rush.fast||p.rush.pace):p.scan>0]]){
  if($(el).classList.contains('on')===on&&$(el).hasAttribute('aria-pressed'))continue;
  $(el).classList.toggle('on',on);$(el).setAttribute('aria-pressed',String(on));
 }
 icon('go',cruise?'pause':'play');hudText('go',cruise?'停步':p.canShuffle?'挪步':field?'直行':'行进');
 hudText('shell',!p.bag.shell?'无外套':p.shell?'已穿戴':'穿外套');$('shell').disabled=!p.bag.shell;
 const instrument=field?'罗盘':'定位';
 if(!p.rush)hudText('scan',p.scan>0?instrument+' '+Math.ceil(p.scan):instrument);
 $('scan').title=field?'查看模拟朝向 · 5% 电量':'短时搜索信标';
 liveStatus();rushHud();
 let marker=$('marker');marker.hidden=p.out>.28||p.eyes>.25||p.scan<=0||p.canAct;
 marker.classList.toggle('bearing',field);
 if(!marker.hidden&&field){
  marker.style.left='50%';marker.style.top='28%';
  marker.querySelector('b').textContent=bearing(p)
 }else if(!marker.hidden){
  const d=wrap(p.aim(9)-p.yaw);
  let m=Math.max(.12,52/innerWidth);
  marker.style.left=100*clamp(.5+lensLength()/scene.width*Math.tan(clamp(d,-1.38,1.38)),m,1-m)+'%';
  marker.style.top='43%';marker.querySelector('b').textContent=d<-.72?'向左转':d>.72?'向右转':'游戏方向'
 }
}
function lensLength(){return Math.max(scene.height*.65,Math.min(scene.width*.65,scene.height*.88))}
let particles=Array.from({length:560},()=>[Math.random(),Math.random(),.17+Math.random()*.82,Math.random()*6.28]);
let particleBudget=1;
function snowfield(){
 const w=fx.width,h=fx.height,t=p.t;paint.clearRect(0,0,w,h);
 let under=false;
 let power=(p.flakes+p.rain)*Math.min(1,.45+p.gust*.4+p.wind*.013)*(under?.15:1);
 let n=Math.min(particles.length,Math.floor(particles.length*particleBudget*power*(weakMotion?.25:1)));
 if(n>0){
  const s=p.flakes,yaw=p.yaw,angle=p.pitch;
  paint.lineCap='round';
  const cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw),slant=Math.sin(p.windAngle-yaw)*.9;
  for(let j=0;j<n;j++){
   const [x,y,k,phase]=particles[j],f=p.rain*.84+.32;
   const X=((x+(p.windTravel*k+.46*phase)*cosYaw-p.crossTravel*k*sinYaw+Math.sin(phase+t*1.79)*.024*s-yaw*.49)%1+1)%1*w;
   const Y=((y+t*k*f+angle*.52+1)%1)*h;
   const d=k*(p.rain*14+p.gust*4+1.5);
   const cone=clamp(1-((X-w*.5)**2+(Y-h*.51)**2)/(h*h*.22));
   const lit=1-p.dark*.7+(p.lamp?cone*cone*(.39+p.dark):0);
   paint.strokeStyle='rgba(231,245,255,'+clamp((.1+k*.46*s+.09*p.rain)*lit)+')';paint.lineWidth=.44+k*1.9*s;paint.beginPath();
   paint.moveTo(X,Y);paint.lineTo(X-d*slant,Y+d);paint.stroke();
  }
 }
 if(p.hail>.1){
  paint.fillStyle='rgba(235,246,255,.74)';
  paint.beginPath();
  for(let i=0;i<155*p.hail*particleBudget;i++){
   let [a,b,s]=particles[i];let x=((a-p.t*.23*s)%1+1)%1,y=(b+p.t*(1.2+s))%1;
   const r=.86+s*2.19;paint.moveTo(w*x+r,h*y);paint.arc(w*x,h*y,r,0,6.29)
  }
  paint.fill()
 }
 const flashAge=t-p.flashAt;
 if(!weakMotion&&flashAge>=0&&flashAge<.46){paint.fillStyle='rgba(206,220,255,'+(p.flashGain*Math.sin(flashAge/.46*Math.PI))+')';paint.fillRect(0,0,w,h)}
 if(p.weather==='晨光'||p.weather==='夕照'){
  const wash=paint.createLinearGradient(0,0,0,h);
  wash.addColorStop(0,'#ff925735');wash.addColorStop(.65,'#ffaf520e');wash.addColorStop(1,'#5026130b');
  paint.fillStyle=wash;paint.fillRect(0,0,w,h)
 }
 if(p.air<1&&!weakMotion&&p.out<.1){
  const stage=p.rush?p.rush.breath%1:(p.t*(.28+.19*clamp((p.stress-46)/48)))%1;
  if(stage<.59){
   const x=w*.5+Math.sin(p.windAngle-p.yaw)*stage*p.wind*w*.008,y=h*(1.09-.56*stage);
   const puff=paint.createRadialGradient(x,y,0,x,y,h*(.09+.34*stage));
   puff.addColorStop(0,'rgba(216,236,255,'+(.115*clamp((1-p.air)/8)*Math.sin(stage*5.32))+')');
   puff.addColorStop(1,'rgba(216,236,255,0)');paint.fillStyle=puff;paint.fillRect(0,h*.4,w,h*.6)
  }
 }
 const haze=clamp((42-p.heat)/40)*.9,tired=clamp((30-p.stamina)/31)*.86;
 const red=p.injuryCd/3*.86+Number(p.exposed)*.26;
 let alpha=clamp(haze+tired+red+clamp((p.stress-60)/40)*.31);
 let color=red>.2?'107,22,14':haze>tired?'157,207,227':'3,8,11';
 $('vignette').style.background=alpha>.016?'radial-gradient(ellipse,transparent 22%,rgba('+color+','+(alpha*.16)+') 44%,rgba('+color+','+alpha+') 82%)':'';
}
function draw(){
 if(!p||!active)return;
 if(needsResize)resize();
 const cold=clamp((37-p.heat)/34),step=ridgeSteps.swing(p);
 const swing=weakMotion?0:1;
 const breath=p.rush?Math.sin(p.rush.breath*6.283)*clamp((p.rush.hr-98)/76)*swing:0;
 const bob=.017*breath-.12*p.footSlip*swing+(-Math.cos(p.phase+.63)*step*.023+Math.cos(p.t*43)*cold*.019)*swing;
 let pitch=p.pitch+.0045*breath+(Math.sin(p.phase*.5)*step*.004+Math.cos(p.t*31)*cold*.008)*swing;
 let yaw=p.yaw+Math.sin(p.t*35)*cold*.009*swing;
 if(p.impact>0&&p.lastHit==='被撞倒'&&swing){
  const recoil=clamp((p.impact-.83)/.77)**2;
  pitch+=recoil*(.18+.055*Math.sin(p.t*51));yaw+=recoil*.076*Math.sin(p.t*39)
 }
 engine.animal(p.species&&!p.passed?p.species:0,p.wildZ,p.watch);
 engine.hiker(p.phase*.5,step*swing,+p.caution,1+(p.bag.boots?2:0)+(p.shell?4:0));
 syncObjects();
 const rot=(Math.sin(p.phase*.5)*.21*step+p.gust*p.bias*(p.caution?.43:1.65)+(1-p.steady/100)*Math.sin(p.t*3.1)*1.1)*swing;
 const args=[scene.width,scene.height,lensLength(),p.x,p.y+bob,p.z,yaw,pitch,p.elapsed,p.fog,p.storm,p.dark,p.snow,p.lamp?(.45+.55*clamp(p.batt/17)):0,p.wind];
 const observeNow=!lesson&&!detour&&((p.species&&!p.recorded&&!p.passed&&Math.abs(p.wildZ-p.z)<27)||
   sights.some(([i,z],j)=>i===p.i&&!finds['s'+j]&&Math.abs(z-p.z)<52));
 args.push(p.weather==='晨光'||p.weather==='夕照'?1:clamp(1-Math.abs(p.dark-.46)*3),p.groundWet||0,+!!p.summer);
 if(ridgeDisplay.paint(engine,args,rot,observeNow))observe();
 snowfield();rushAtmosphere(p,paint,fx.width,fx.height);elementsFX();
}
let lastHud=0,prevDraw=0;
const quietKey='qinling.minimal';
function toggleImmersion(){
 const on=$('hud').classList.toggle('minimal');
 try{localStorage.setItem(quietKey,on?'1':'0')}catch{}
}
try{if(localStorage.getItem(quietKey)==='1')$('hud').classList.add('minimal')}catch{}
ridgeDisplay.controls();
function loop(now){
 requestAnimationFrame(loop);
 if(!active||paused||p.result)return;
 const dt=clamp((now-last)*.001,0,.31);last=now;if(dt<=0)return;
 // Adapt transient effects without reducing the selected resolution.
 particleBudget=clamp(particleBudget+(dt>.041?-.038:dt<.029?.012:0),.46,1);
 const key=k=>Number(!!keys[k]);
 let dy=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')+joystick[1],dx=key('KeyD')-key('KeyA')+joystick[0];
 const turn=key('ArrowRight')-key('ArrowLeft'),f=Math.max(1,Math.hypot(dx,dy));
 if(dx||dy){if(p.rush?.demo)takeOver(p);p.auto=false}
 if(p.canAct&&dy>0){dy=0;dx=0}
 const ticks=Math.max(1,Math.ceil(dt*35));
 for(let j=0;j<ticks;j++)p.tick(dt/ticks,dy/f,dx/f,keys.ShiftLeft||keys.ShiftRight||sprint,turn,!!look);
 if(detour&&returnTick())return;
 if(p.rush){
  if(p.result||p.z>=p.end&&p.i===rushEnd){finishRush();return}
  if(p.z>=p.end)forward()
 }else if(lesson&&lessonDone(p,lesson)){debrief();return}
 if(p.result){failure();return}
 if(soloStep(p,dt))return;
 if(!detour&&!lesson&&p.z>=p.end){forward();if(!active)return}
 warm();
 if(now-lastHud>98){lastHud=now;updateHud();soundTick();nature()}
 if(now-prevDraw>=(p.speed>.01||look||turn||p.safeToWait||p.episode||p.bull?12:p.flakes+p.rain>.1?38:65)){prevDraw=now;draw()}
 if(p.t-lastSave>5)save();
}
function replayLink(){
 if(location.hash==='#summer'&&!active&&!loading)summerIntro();
 if(location.hash==='#sound'&&!active&&!loading)ridgeSteps.settings(home);
 if(location.hash==='#rush'&&!active&&!loading)rushIntro();
 if(location.hash==='#replay'&&!active&&!loading)openReplay(trainingCases[0],drills,'白毛风',0)
}
sync();requestAnimationFrame(loop);replayLink();
