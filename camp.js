'use strict';
const scraps=[
 ['一张合照','出发前我们在灯下拍了张合照。老陈说，等回去，一张也不能少。我听成他舍不得删照片。'],
 ['风声太响','我回过头，最后那件红外套又落在了雾里。风把我的声音推了回来。老陈举起一只手，让大家停下。'],
 ['多出来的一杯','四个人，手里却只捧了三杯水。我又数了一次。原来阿禾的手已经握不住杯子了。'],
 ['空白的页角','写好的终点让雨水泡花了。我想把它补上，老陈却把笔拿过去，写下了四个人的名字。'],
 ['相片背面','山下的灯终于亮了。合照背面多了一行字。“今天我们折返了，四个人都在。”这次我才听懂他的话。']
];
const supplyNames=['','密封补给罐','锈蚀气罐','防水本','蓝色收纳包','旧工具盒'];
function initTrail(a,prev,dice){
 const i=a.i;
 a.fuel=prev?.fuel??(100*(a.bag.gas||0));
 a.bag.gas=Math.ceil(a.fuel/100);
 a.campN=prev?.campN||0;a.station=prev?.station||0;a.melted=prev?.melted||0;
 a.journal=[...(prev?.journal||[])];a.found=prev?.found||0;a.flagged=prev?.flagged||0;
 a.minuteShift=prev&&dayAt(i-1)===a.day?prev.minuteShift||0:0;
 a.rests=0;a.tuned=false;a.waited=false;a.cache=null;
 const pages=[2,5,9,13,16],page=pages.indexOf(i);
 if(!i||i>=18)return;
 const id=page>=0?3:i===1||i===10?1:i===4||i===11?2:[1,2,4,4,5,5][Math.floor(dice()*6)];
 const k=32+Math.round(dice()*167);
 const z=a.species&&Math.abs(k-a.wildZ)<32?(a.wildZ<109?163:54):k;
 const x=i===10?freeStone(a.g,a.g.crest(z)+dice()*12-6,z):a.g.trail(z)+(dice()>.5?1:-1)*.88;
 a.cache={id,z,x,page,used:false,roll:dice()};
}
function trailStats(a){
 const {fuel,campN,station,melted,journal,found,flagged,minuteShift}=a;
 return {fuel,campN,station,melted,journal:journal.slice(),found,flagged,minuteShift}
}
function nearby(a){
 const c=a.cache;
 if(!c||c.used||a.episode||a.bull||a.blind>0||a.out>.1)return false;
 return inSight(a,c,.26,4.5,.56)
}
function collect(a){
 const c=a.cache;if(!c||c.used)return '';
 c.used=true;
 switch(c.id){
  case 1:{
   const pct=c.roll>.5?60:30;a.fuel+=pct;a.bag.gas=Math.ceil(a.fuel/100);
   a.found++;return '收下了模拟补给罐，气量增加 '+pct+'%。'
  }
  case 2:a.flagged++;return '已登记隐患，未接触气罐。';
  case 3:if(!a.journal.includes(c.page))a.journal.push(c.page);a.found++;return '残页已存入营地笔记。';
  case 4:{let item=c.roll>.55?'food':'patch';a.bag[item]=(a.bag[item]||0)+1;a.found++;return '获得'+gear[item][0]+' × 1。'}
  case 5:{let item=c.roll>.59?'aid':'cell';a.bag[item]=(a.bag[item]||0)+1;a.found++;return '获得'+gear[item][0]+' × 1。'}
 }
}
function inspectCache(){
 if(!nearby(p))return;
 const c=p.cache;
 const lines=['','前人放在这里的模拟物资，系统标记为可用。现实中不能凭外观判断旧气罐是否安全。','罐体有锈斑和凹陷，阀口传出嘶声。不要拾取或尝试点燃。','湿透的皮套里夹着一页手写的字。','布包里有一份未拆封的模拟补给。','旧盒里有个贴着完好标签的备件。'];
 const done=()=>{
  const msg=collect(p);save();updateHud();draw();
  if(c.id===3){readPage(c.page,resume);return}
  resume();notify(msg,4)
 };
 p.auto=false;
 showModal('沿途发现　/　'+p.info[0],supplyNames[c.id],'<p>'+lines[c.id]+'</p>',[[c.id===2?'远离并登记':c.id===3?'拾取并阅读':'收入背包',done,'primary'],['离开',resume]],resume)
}
function readPage(i,back,pages=p.journal){
 const q=scraps[i];
 showModal('折返　/　虚构手记 '+(i+1)+' · 5',q[0],`<p class="letter">${q[1]}</p><p>已经找到 ${pages.length} / 5 页。${pages.length===5?'手记已完整收录。':''}</p>`,[['收好',back,'primary']],back)
}
function notebook(back=()=>campPanel(),label='返回营地'){
 const snap=active?p:book.snap;
 const trail=snap||book.log.at(-1)||{},pages=trail.journal||[];
 const records=[...book.log.flatMap(a=>a.records||[]),...(snap?.records||[])].reverse();
 const feats=[
   [pages.length===5,'book','合照背面','读完《折返》的全部五页'],
   [records.some(r=>r.type==='charge'&&!r.loss),'feet','互不惊扰','在羚牛过境时安全避让'],
   [trail.collected>0,'rain','雨落成水','在夏季营地收集过雨水'],
   [trail.melted>0,'rain','雪变成水','在营地用气罐补充饮用水'],
   [records.some(r=>r.desc==='扎营等待，错开天气'),'signal','听懂风声','收听电台后等待天气过去'],
   [trail.flagged>0,'i','止步于此','远离并登记受损气罐']
 ].filter(([got])=>got);
 let list=scraps.map(([title],i)=>`<button class="pageRow" data-page="${i}" ${pages.includes(i)?'':'disabled'}><span>${two(i+1)}</span>${pages.includes(i)?title:'尚未找到'}</button>`).join('');

 showModal('营地笔记　/　'+(snap?.i>=19?snap.info[0]:chapters[snap?.i??current()][0]),'折返 · 散落的日记',`
 <p class="albumcopy">虚构故事　·　已收集 ${pages.length} / 5</p>
 <div class="pageList">${list}</div>
 <p class="fact">山程成就　·　${feats.length} / 5</p>
 ${feats.map(([,id,n,text])=>`<div class="merit">${glyph(id)}<span>${n}<small>${text}</small></span></div>`).join('')||'<p class="albumcopy">新的成就会在途中解锁。</p>'}
 <p class="fact">途中记录　·　${records.length}</p>
 ${records.map(r=>`<div class="logLine"><small>${r.clock}</small><span>${r.title||eventInfo[r.type]?.[0]||'途中'}　${r.desc}</span><b>${r.loss?'−'+r.loss:''}</b></div>`).join('')||'<p>暂时没有险情。</p>'}`,[[label,back,'primary']],back);
 panel.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>readPage(+el.dataset.page,()=>notebook(back,label),pages));
}
function snowy(a){return !a.summer&&(a.snow>=.12||a.flakes>.24||!a.season&&a.i>=9&&a.i<=15&&a.i!==12)}
const craft={
 collect:['接雨制水','rain',10,'饮用水 +1 · 每段限一次'],
 melt:['化雪制水','rain',10,'饮用水 +1'],
 dry:['烘干衣物','coat',15,'除冰 · 干燥 +70 · 保暖 +15'],
 soup:['加热口粮','fire',10,'口粮 −1 · 饱腹 +64 · 保暖 +24'],
 rest:['扎营小憩','tent',0,'休息 20 分钟，恢复体力与平衡'],
 air:['晾晒衣物','wind',0,'晴天晾晒 15 分钟 · 干燥 +30'],
 radio:['收听电台','signal',0,'调谐收预报 · 电量 −4%']
};
function reason(a,act){
 const [, ,cost]=craft[act];
 if(act==='collect'){
  if(!a.summer)return '当前不是夏季';
  if(a.collectedHere)return '本段已收集';
  if(!a.campHistory?.open)return '尚未扎营';
  if(a.rain<.23)return '等待降雨'
 }
 if(act==='melt'&&!snowy(a))return '附近没有积雪';
 if(a.fuel<cost)return '气量不足';
 if(act==='dry'&&a.wet<.005&&a.rime<.01)return '衣物已干';
 if(act==='soup'&&!a.bag.food)return '缺少口粮';
 if(act==='air'&&(a.dark>.35||a.rain>.08||a.flakes>.1||a.storm>.32))return '天气不适合';
 if(act==='air'&&a.wet<.005)return '衣物已干';
 if((act==='rest'||act==='air')&&(a.full<=5||a.drink<=7))return '需要先吃喝';
 if((act==='rest'||act==='air')&&a.rests>=3)return '此处今日已休整';
 if(act==='radio'&&!a.tuned&&a.batt<4)return '电量不足';
 return ''
}
function doCraft(a,act){
 const why=reason(a,act);
 if(why)return why;
 const cost=craft[act][2];
 a.fuel-=cost;a.bag.gas=Math.ceil(a.fuel/100);
 if(act==='collect'){
  a.collectedHere=true;a.collected=(a.collected||0)+1;a.bag.water=(a.bag.water||0)+1;
  return '已收集雨水，模拟处理消耗 10% 气量，饮用水 +1。'
 }
 if(act==='melt'){
  a.bag.water=(a.bag.water||0)+1;a.melted++;
  return '饮用水 +1，已放入背包。仅扣除 10% 气量。'
 }
 if(act==='dry'){a.rime=0;a.wet=Math.max(0,a.wet-.7);a.heat=limit(a.heat+15,100);return '衣物已除冰并烘干，气量 −15%。'}
 if(act==='soup'){
  a.bag.food--;a.full=limit(a.full+64,100);a.stamina=limit(a.stamina+42,100);a.heat=limit(a.heat+24,100);
  return '吃下热饭，消耗口粮一份和 10% 气量。'
 }
 if(act==='rest'||act==='air'){
  const mins=act==='rest'?20:15;
  a.minuteShift+=mins;a.rests++;a.full-=5;a.drink-=7;
  const gust=campWeather(a,mins);
  if(gust&&!a.campHistory.open)return gust+' 已消耗饱腹和水分。';
  if(a.summer)a.sunLoad=0;
  tension(a,-26);a.stamina=limit(a.stamina+62,100);a.steady=100;a.spent=false;
  a.heat=limit(a.heat+(a.bag.liner?18:4),100);
  a.wet=Math.max(0,a.wet-(act==='air'?.3:.055));
  return '休整 '+mins+' 分钟，压力缓解，饱腹 −5，水分 −7。'+gust
 }
 return ''
}
function canWait(a){
 return !!(a.tuned&&!a.episode&&!a.waited&&['mist','squall','gust','rain','hail','flood','freeze'].includes(a.plan[0]?.type))
}
function waitOut(a){
 if(!canWait(a))return '当前没有可避开的天气。';
 if(a.full<=8||a.drink<=10)return '饱腹和水分不足，先补给。';
 a.waited=true;
 a.full-=8;a.drink-=10;a.minuteShift+=30;
 const wind=campWeather(a,30);
 if(wind&&!a.campHistory.open){a.waited=false;return wind+' 天气仍在逼近。'}
 const forecast=a.plan.shift();
 a.stamina=limit(a.stamina+32,100);if(a.stamina>23)a.spent=false;
 noteEvent(a,forecast.type,'扎营等待，错开天气',0);
 return '等了 30 分钟，错开了这阵'+eventInfo[forecast.type][0]+'。'+wind
}
function weatherLine(){
 const next=p.plan[0];
 const warnings={mist:'局地有团雾，视野会骤缩。',ice:'低温，留意暗冰。',rocks:'山坡有零星落石。',squall:'可能出现强风吹雪。',rain:'冷雨带正在靠近。',flood:'上游有降水，溪水可能上涨。',hail:'高处有冰雹云。',glare:'雪后转晴，反光强烈。',sun:'云层可能短暂散开。',gust:'山脊横风增强。',freeze:'电池低温掉电风险上升。'};
 return (p.waited?'已避开预报的那阵天气。':warnings[next?.type]||'天气变化较快，请注意体力和衣物。')+' '+(bankForecast(p)||'本区后续天气预计为'+p.sky[2]+'。')
}
function radioPanel(){
 const target=12+Math.floor((p.seed*79.17)%76);
 const back=()=>campPanel();
 showModal('模拟电台　/　仅限游戏','风声里的信号',`
 <div class="receiver"><div id="bars"></div><input type="range" min="0" max="100" value="${p.tuned?target:0}" id="dial" aria-label="寻找信号"><small id="strength"></small></div>
 <p id="forecast"></p>
 <button id="layover" class="secondary" hidden>等 30 分钟 · 饱腹 −8 / 水分 −10</button><p class="source">模拟电台不会发出真实求救信号。</p>`,[['接收',receive,'primary'],['回营地',back]],back);
 const dial=$('dial'),btn=$('options').firstElementChild;
 function update(){
  const quality=Math.max(1,100-Math.abs(+dial.value-target)*2);
  $('bars').innerHTML=Array.from({length:30},(_,i)=>'<i style="height:'+(12+(quality*.85)*Math.abs(Math.sin(i*.8+ +dial.value*1.4)))+'%"></i>').join('');
  set('strength','信号 '+quality+'%　·　电量 '+Math.ceil(p.batt)+'%');
  btn.disabled=p.tuned||quality<90;btn.textContent=p.tuned?'已接收':'接收 · 4% 电量';
  $('layover').hidden=!canWait(p);
  set('forecast',p.tuned?weatherLine():quality>=90?'信号清晰，可以接收。':'滑动调谐，找到 90% 以上的信号。')
 }
 function receive(){
  if(p.tuned||p.batt<4||Math.abs(+dial.value-target)>5)return;
  p.batt-=4;p.tuned=true;p.station++;if(p.batt<1)p.lamp=false;save();update();updateHud()
 }
 $('layover').onclick=()=>{const msg=waitOut(p);save();updateHud();campPanel(msg)};
 dial.disabled=p.tuned;dial.oninput=update;update()
}
function campBlock(a){
 if(!a.i)return '离开村口后可以扎营。';
 if(a.i===18)return '已经回到村中，无需扎营。';
 if(a.exposed||a.edgeTime>0)return '坡缘无法扎营。';
 if(a.safeToWait||a.bull)return '周围有动静，暂时无法扎营。';
 if(a.episode&&!['sun','glare','freeze'].includes(a.episode.type))return '请先应对眼前的险情。';
 if(a.injuryCd>0)return '先站稳，再扎营。';
 return ''
}
function camp(){
 if(!active||paused||p.result||lesson&&lesson!=='base'&&lesson!=='sea')return;
 let msg=campBlock(p);if(msg){notify(msg,3);return}
 p.auto=p.shuffleAuto=false;p.speed=0;save();
 surveyPanel()
}
function campPanel(message=''){
 const leave=()=>{strikeTent(p);save();updateHud();resume()};
 if(!p.campHistory?.open){
  showModal('营地受损　/　'+p.clock,'帐篷被掀翻了','<p>'+message+'</p><p class="notice">热量和体力受损。离开营地后可检查装备或另选位置。</p>',[['收拾装备',leave,'primary']],leave);
  return
 }
 showModal('模拟营地　/　'+p.info[0],'山中休整',`
 ${tentWindow()}
 <div class="campHead">
 <div class="can">${glyph('gas')}<div><small>总气量 · 每罐 100%</small><strong>${p.fuel}%</strong><i style="--tank:${Math.min(100,p.fuel)}%"></i></div></div>
 <div class="water">${glyph('bottle')}<div><small>背包饮用水</small><strong>${p.bag.water||0} 份</strong></div></div></div>
 <div class="campData">干燥 ${Math.round(100-p.wet*100)}　保暖 ${Math.ceil(p.heat)}　体力 ${Math.ceil(p.stamina)}　口粮 ${p.bag.food||0}</div>
 <p class="campResult" role="status">${message||(p.summer?(p.collectedHere?'本段已收集过雨水。':p.rain>=.23?'雨点打在帐篷上，可以收集雨水。':'等待降雨时可整理背包。'):snowy(p)?'发现积雪，可化雪制水。':'附近没有积雪。')}</p>
 <div class="crafts">${Object.entries(craft).filter(([k])=>k!==(p.summer?'melt':'collect')).map(([k,[n,id,cost,desc]])=>{
  let why=reason(p,k);return `<button data-craft="${k}" ${why?'disabled':''}><div>${glyph(id)}<b>${n}</b>${cost?'<i>−'+cost+'%</i>':''}</div><small>${why||desc}</small></button>`
 }).join('')}</div>
 <button class="fixLink" id="fixGear">修补装备 · 剩余材料 ${p.parts} 份　›</button>
 <p class="source">仅模拟资源消耗。现实中请遵守禁火规定，切勿使用捡来的气罐，切勿在帐篷内用火或用炉具烤衣。</p>`,[['收营出发',leave,'primary'],detour?['下撤地图',()=>openAtlas(detour.id,()=>campPanel())]:lesson?['结束演练',debrief]:['营地笔记 · '+p.journal.length+'/5',()=>notebook()]],leave);
 panel.classList.add('campPanel');
 $('fixGear').onclick=()=>gearDesk(()=>campPanel(),'',true);
 throughDoor();
 const stamp=document.createElement('span');stamp.textContent='　'+p.clock;$('type').append(stamp);
 panel.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.craft;if(k==='radio'){radioPanel();return}
  const y=panel.scrollTop,msg=doCraft(p,k);save();updateHud();campPanel(msg);if(p.campHistory.open)panel.scrollTop=y
 })
}
