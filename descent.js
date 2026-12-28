'use strict';
// These scenes are compressed fictional evacuation exercises. They contain no GPS data.
const valleys=[
 {name:'塘口村',title:'塘口村 · 林坡折返',sky:2,weather:'雾 阵雨 晴',until:5,from:1,origin:'鳌山林坡',
  parts:['雾中松林','崩塌土坡','山脚村舍'],danger:['rain','rocks'],time:118,
  prompt:'雨停了，身后还有人吗？',story:'湿透的枝叶拍在背包上。你听见身后的脚步越来越远。队尾的人膝盖发软，赶不上前面的人。',
  options:[['等齐队员，分担行李','体力 −12，队伍一起走',-12,0],['请接应队停下整队','等待 12 分钟，保暖 −5',0,-5]],
  desc:'雾气压低，雨水从枝叶落下。经过碎石坡后，林隙里才看得到村舍。',proof:'2017 年的搜救报道记录了塘口村方向的搜救与医疗接应。'},
 {name:'核桃坪',title:'核桃坪 · 河谷转移',sky:1,weather:'阵雨 强雨 薄云',until:11,from:5,origin:'主脊鞍部',
  parts:['碎石斜坡','太白河谷','河湾接应点'],danger:['rocks','flood'],time:162,
  prompt:'水声盖过了呼喊',story:'队员隔着雨幕打手势。水线正在上涨，接应队要求所有人停下，回报人数和伤情。',
  options:[['无线电回报','电量 −6%，保留体温',0,0,6],['等联络员返回','等待 18 分钟，保暖 −8',0,-8]],
  desc:'石坡逐渐收进狭窄河谷。滚石之后还会遇到涨水，湿衣会让后半程更难熬。',proof:'太白县 2017 年救援情况中提到，黄柏塬镇核桃坪太白河沟方向有搜救和医疗接应。'},
 {name:'大爷海',title:'大爷海 · 高山接应',sky:16,weather:'风雪 雾 放晴',until:17,from:11,origin:'太白山高处',
  parts:['湖盆上方','风雪石脊','索道设施外侧'],danger:['squall','ice'],time:143,
  prompt:'风声里传来呼号',story:'吹雪刚过，接应队在清点人数。队伍里有人冷得握不住杯子，你还剩下一些体力。',
  options:[['让出自己的暖包','暖包 −1，结伴转移',0,0,0,1],['请接应队协助搀扶','体力 −15，放慢脚步',-15,0]],
  desc:'从积雪石坡进入低云带。风墙遮住视野，第二段还有暗冰。远处的索道设施并不代表可以乘坐。',proof:'2017 年曾有队伍在大爷海一带失散。山脚接应场景和索道设施为剧情创作。'}
];
let detour=null;
const returnInfo=i=>{const r=valleys[i-19];return [r.title,r.weather,'',12,...r.parts.map(s=>s+'|')]};
function retClock(a){
 const mins=a.detourClock+Math.floor(valleys[a.i-19].time*a.best/a.end+a.minuteShift+a.late/3);
 return '第'+(a.day+Math.floor(mins/1440))+'日 '+two(Math.floor(mins/60)%24)+':'+two(mins%60)
}
function startReturn(a,run,restore){
 const r=valleys[run.id];
 a.day=run.day;a.detourClock=run.start;a.minuteShift=0;
 a.high=run.id===2;a.knife=false;a.rock=run.id===2;a.cache=null;a.species=0;
 a.plan=rollEvents(a.summer&&run.id===2?['mist','gust','rocks','rain']:[...r.danger,...[['gust','strap'],['rain','gust'],['freeze','mist']][run.id]],randSource(a.eventSeed),a.hard);
 a.auto=true;a.team=false;a.teamChoice='';a.caution=!!run.prior?.caution;
 if(restore&&run.snap){Object.assign(a,run.snap);a.auto=a.shuffleAuto=false;a.shuffleLatch=0;a.speed=0}
 if(a.skyRoll)a.sky=a.skyRoll;
 a.climate();
}
function chooseReturn(id,training){
 if(loading)return;
 const r=valleys[id],now=training?null:p;
 if(!training){save();if(!canSave){notify('本机存档不可用，暂不切换');resume();return}}
 const match=now?.clock.match(/(\d+):(\d+)$/);
 detour={id,training,origin:now?.info[0]||r.origin,prior:now?.stats||null,start:match?60*(+match[1])+(+match[2]):9*60+20,day:now?.day||1,snap:null};
 lesson=null;
 launch(19+id)
}
function saveReturn(){
 if(detour.training||p.i!==19+detour.id||p.result)return;
 const {g,tell,info,sky,...raw}=p;
 detour.snap=raw;book.exit=detour;lastSave=p.t;persist()
}
function continueReturn(){
 detour=book.exit;
 if(detour.outcome){endReturn(detour.outcome);return}
 return launch(detour.id+19,true)
}
function rewindReturn(){
 const at=current();
 delete book.exit;persist();detour=null;launch(at,true)
}
function teamCheck(){
 const r=valleys[detour.id];p.auto=false;
 const buttons=r.options.map(([name,desc,energy,heat,batt=0,patch=0])=>[name+'　·　'+desc,()=>{
  p.stamina=limit(p.stamina+energy,100);p.heat=limit(p.heat+heat,100);
  p.batt-=batt;if(p.batt<1)p.lamp=false;
  if(patch)p.bag.patch-=patch;
  if(heat)p.minuteShift+=detour.id===1?18:12;
  if(energy<-13)p.caution=true;
  p.team=true;p.teamChoice=name;entry(p,'接应点清点',name,desc);
  p.auto=p.stamina>5&&p.heat>0;
  updateHud();save();resume();notify('人员已清点，继续向接应点转移。',3)
 }]);
 showModal('模拟下撤　/　队伍协作',r.prompt,
 `<p>${p.summer&&detour.id===2?'雷雨刚过，接应队在低云里清点人数。队伍里有人冷得握不住杯子。':r.story}</p><p class="fact">体力 ${Math.ceil(p.stamina)}　保暖 ${Math.ceil(p.heat)}　电量 ${Math.floor(p.batt)}%　暖包 ${p.bag.patch||0}</p>`,buttons,null,true);
 const b=$('options').firstElementChild;
 if((r.options[0][4]||0)>p.batt||(r.options[0][5]||0)>(p.bag.patch||0)){
  b.disabled=true;b.textContent+='（不足）'
 }
}
function stopReturn(){
 const session=detour;
 trailLog.sample(p,true);
 const outcome={result:p.result,clock:p.clock,health:p.health,secs:Math.floor(p.t),count:p.records.length,team:p.teamChoice,top:p.best,heat:Math.ceil(p.heat)};
 if(!session.training){
  outcome.report=reportFor(p.result?'fail':'down',p,p.result?{title:'下撤中止',advice:'这次转移耗尽了剩余余量。更早评估下撤，给转移留出时间。'}:{});
  keepReport(outcome.report);
  if(!p.result){session.outcome=outcome;book.exit=session;persist()}
  else {delete book.exit;persist()}
 }
 if(session.training)outcome.replay=trailLog.build([p]);
 endReturn(outcome)
}
function endReturn(o){
 active=false;
 const d=detour,r=valleys[d.id];
 const fail={dry:'水分耗尽',hunger:'饥饿难行',cold:'严重失温',time:'暴露时间过长',injury:'生命耗尽',fall:'滑坠',lost:'与队伍失散',hurt:'跌伤加重'};
 const retry=()=>{detour=d;d.snap=null;delete d.outcome;launch(d.id+19)};
 const menu=()=>{home();openAtlas()};
 const actions=d.training?[['其他下撤演练',menu,'primary'],['再试一次',retry],['返回开场',home]]:
 [[o.result?'重试下撤':'返回开场',o.result?retry:home,'primary'],['回到下撤前',rewindReturn]];
 if(o.replay)actions.splice(1,0,['事故还原',()=>openReplay(o.replay,()=>endReturn(o),'下撤演练')]);
 if(o.report)actions.splice(1,0,reviewButton(o.report,()=>endReturn(o)));
 if(o.result&&!d.training)actions.push(['返回开场',home]);
 showModal((d.training?'下撤演练':'山程结局')+'　/　'+r.name,o.result?'转移中止 · '+(fail[o.result]||'行动受阻'):d.training?'全员抵达接应点':'及时下撤 · 评价 S',
 `<p>${o.result?'下山也要消耗体力。拖到最后才决定折返，可能连转移的余力都没有。':'橙色帐篷前，队员一个个报出名字。山峰仍在云里。今天，所有人一起下了山。'}</p>
 <p class="fact">${d.origin}　·　${o.clock}<br>下撤用时 ${Math.floor(o.secs/60)} 分 ${o.secs%60} 秒　生命 ${o.health}　保暖 ${o.heat}
 <br>${o.team||'尚未完成队伍清点'}　·　途中记录 ${o.count} 条</p>
 <p class="notice">游戏下撤不代表现实可通行。禁止擅自穿越鳌太线。</p>`,actions,home)
}
function returnPause(){
 save();
 const d=detour,r=valleys[d.id];
 const actions=[['继续下撤',resume,'primary'],...(d.training?[]:[['状态与求援',fieldMenu,'secondary sosLink']]),['查看地图',()=>openAtlas(d.id,returnPause)]];
 if(d.training)actions.push(['重新演练',()=>launch(19+d.id)],['退出演练',home]);
 else actions.push(['存档与选点',()=>checkpoints(returnPause,true)],['保存并退出',hold],['回到下撤前',()=>showModal('回溯模拟','回到下撤前？','<p>本次下撤的进度会清除，背包与身体状态将复原。</p>',[['确认回溯',rewindReturn,'primary'],['继续下撤',resume]],returnPause)]);
 showModal(d.training?'独立演练　/　不写入山程':'下撤中　/　已暂停',r.title,
 `<p>${p.clock}　·　${p.node[0]}　·　${Math.floor(100*p.best/p.end)}%</p>${d.training?'':mindStrip(p)}<p>沿模拟地形行进，途中与队员汇合，目标是橙色接应帐篷。</p>`,actions,resume)
}
function returnTick(){
 if(p.result||p.z>=p.end){stopReturn();return true}
 if(p.best>=100&&!p.team&&!p.episode){teamCheck();return true}
 return false
}
// Diagrammatic relief, intentionally unreferenced. Nodes are story beats, not fixes.
const spine=[[36,244],[61,219],[73,179],[100,164],[129,135],[155,151],[178,132],[196,102],[226,132],[252,98],[278,113],[309,88],[336,108],[359,74],[390,57],[406,93],[441,113],[467,147],[497,160]];
const spurs=[[[100,164],[81,142],[62,152],[39,124],[51,90],[33,69]],[[226,132],[214,156],[235,175],[224,193],[201,203],[207,238]],[[406,93],[392,123],[405,147],[375,162],[385,190],[362,220]]];
let reliefCache;
function reliefBase(){
 if(reliefCache)return reliefCache;
 const c=document.createElement('canvas'),W=c.width=1040,H=c.height=560,g=c.getContext('2d');
 const buf=g.createImageData(W,H),v=buf.data,h=new Float32Array(W*H);
 let seed=132;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const noise=Float32Array.from({length:65536},rand),s=(x,y)=>noise[(x&255)+((y&255)<<8)];
 function n(x,y){
  const i=Math.floor(x),j=Math.floor(y);x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
  return (s(i,j)*(1-x)+s(i+1,j)*x)*(1-y)+(s(i,j+1)*(1-x)+s(i+1,j+1)*x)*y
 }
 for(let x=0;x<W;x++){
  let r=1;while(r<spine.length-1&&x>spine[r][0]*2)r++;
  const [x0,y0]=spine[r-1],[x1,y1]=spine[r],f=limit((x*.5-x0)/(x1-x0));
  const yPeak=2*(y0*(1-f)+y1*f);
  for(let y=0;y<H;y++){
   let X=x+73*n(x/126,y/138),Y=y+47*n(x/170+1,y/127);
   let z=1-Math.abs(y-yPeak)/346-.55*sqMap((x-608)/543);
   for(let m=135;m>2;m*=.5)z+=.088*Math.pow(m/25,.58)*(.47-Math.abs(n(X/m,Y/m)-.5)*2);
   h[x+y*W]=z
  }
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let q=x+y*W,z=h[q],dd=(x?h[q-1]-z:0)*43+(y?h[q-W]-z:0)*61;
  let l=limit(.68+dd*.54,.0+1.34),land=limit(z+.15),crag=limit((z-.54)*2.9);
  l*=1-.26*limit(1-Math.abs(z*23-Math.round(z*23))*15);
  let dust=rand()*6;
  v[4*q]=10+dust+l*(9+land*14+crag*48);
  v[4*q+1]=22+dust+l*(28+land*29+crag*23);
  v[4*q+2]=29+dust+l*(30+land*19+crag*21);
  v[4*q+3]=255;
 }
 g.putImageData(buf,0,0);
 return reliefCache=c
}
function sqMap(x){return x*x}
function pointOn(line,f){
 const t=limit(f)*(line.length-1),k=Math.min(Math.floor(t),line.length-2),a=line[k],b=line[k+1];
 return [a[0]+(b[0]-a[0])*(t-k),a[1]+(b[1]-a[1])*(t-k)]
}
function plotAtlas(id,index,z){
 const c=$('ridgeChart'),g=c.getContext('2d');
 c.width=1040;c.height=560;g.scale(2,2);g.drawImage(reliefBase(),0,0,520,280);
 g.lineJoin=g.lineCap='round';
 function path(points,color,size,pattern=[]){
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
  g.strokeStyle=color;g.setLineDash(pattern);g.lineWidth=size;g.stroke();g.setLineDash([])
 }
 function mark([x,y],size,color,stroke='#0a1b23'){
  g.beginPath();g.arc(x,y,size,0,Math.PI*2);g.lineWidth=2;g.strokeStyle=stroke;g.stroke();g.fillStyle=color;g.fill()
 }
 function label(text,x,y,color,align='center',font=17){
  g.textAlign=align;g.font='600 '+font+'px sans-serif';g.lineWidth=4;g.strokeStyle='#0a1b22d0';g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y)
 }
 const done=Math.min(18,index),pt=pointOn(spine,(done+z/endOf(index))/18);
 path(spine,'#071c26b0',5);path(spine,'#c9dce1',2.3,[4,4]);
 if(done||z)path([...spine.slice(0,done+1),pt],'#ffac6c',3.4);
 spine.forEach((q,i)=>mark(q,i%4===0?4:2.1,i<=done?'#ffc687':'#e3edf1'));
 spurs.forEach((line,i)=>{
  const active=i===id,col=active?'#ffd18a':'#74d9c1';
  path(line,'#081d25',6);path(line,col,active?4:2.3,active?[]:[5,3]);
  mark(line.at(-1),active?7:5,col);mark(line[0],4.5,col);
 });
 label('塘口村',20,49,id===0?'#ffd18a':'#a6f1dd','left',19);
 label('核桃坪',206,265,id===1?'#ffd18a':'#a6f1dd','center',19);
 label('大爷海接应',367,249,id===2?'#ffd18a':'#a6f1dd','center',19);
 label('鳌山',128,111,'#fff');label('主脊',266,69,'#fff');label('拔仙台',387,35,'#fff');
 label('南塬村',500,188,'#fff','right');label('起点',59,262,'#fff');
 const loc=detour?pointOn(spurs[id],p.best/p.end):pt;
 mark(loc,12,'#ff803764','#ffc38799');mark(loc,6,'#ff722d','#fff');
}
function openAtlas(chosen,back){
 if(loading||lesson)return;
 const here=active&&!detour,index=detour?[3,8,15][detour.id]:here?p.i:current(),pos=detour?0:here?p.best:book.snap?.best||0;
 if(here)save();
 back=back||(active?resume:homeBack);
 const recommended=index<=4?0:index<=10?1:2;
 let id=detour?.id??chosen??recommended;
 const enabled=k=>!here||index>=valleys[k].from&&index<=valleys[k].until;
 const block=here?(!enabled(id)?(index===0?'离开村口后才能下撤。':index===18?'已到达山脚。':'此处无法进入该支线。'):p.episode||p.bull||p.exposed||p.retreat?'请先处理眼前险情。':''):'';
 const r=valleys[id];
 const start=()=>{
  if(block)return;
  if(!here){chooseReturn(id,true);return}
  showModal('转入下撤　/　'+p.info[0],r.title,
   `<p>队伍决定放弃本次穿越，转入接应剧情。当前物资、伤势和身体状态都会保留。完成后可回到这次决定前。</p>
   <p class="fact">生命 ${p.health}　保暖 ${Math.ceil(p.heat)}　体力 ${Math.ceil(p.stamina)}<br>饮用水 ${p.bag.water||0} 份　口粮 ${p.bag.food||0} 份</p>`,
   [['确认下撤',()=>chooseReturn(id,false),'primary'],['再想想',()=>openAtlas(id,back)]],()=>openAtlas(id,back))
 };
 let title=detour?'下撤进度':here?'山程与下撤':'下撤地图';
 const buttons=detour?[['返回下撤',back,'primary']]:
 [[here?'从这里下撤':'试走这条下撤线',start,'primary'],[here?'继续主线':'返回开场',back]];
 const paint=()=>{
  showModal('秦岭主脊　/　游戏示意图',title,`
   <div class="mapBox"><canvas id="ridgeChart" role="img" aria-label="主脊模拟区域与三条下撤剧情支线"></canvas>
   <div class="keyline"><span>${detour?p.node[0]:here?'当前 · '+p.info[0]:'山程 · '+chapters[index][0]}</span><span>主线</span><span>下撤</span></div></div>
   ${detour?'':`<div class="trailTabs">${valleys.map((q,j)=>`<button data-valley="${j}" aria-pressed="${j===id}">${q.name}</button>`).join('')}</div>`}
   <div class="trailName"><strong>${r.title}</strong><span>${here?enabled(id)?'本区可选':'其他区域':detour?Math.floor(100*p.best/p.end)+'%':'独立演练'}</span></div>
   <p class="blueprint">${journeySeason==='summer'&&r===valleys[2]?'雨云贴着山坡，湿滑的石面和阵风让下撤变慢。索道设施仅作模拟地标。':r.desc}</p>
   <p class="reality">${block|| (here?'下撤会保留你的伤势和背包。':detour?'全员抵达橙色帐篷即完成下撤。':'演练不改动长途存档。')} 地形与分岔为模拟，禁止擅自穿越，切勿据此导航。</p>
   <details class="trailSource"><summary>真实背景</summary><p>${r.proof} 现实中遇险应报警并听从专业救援人员指挥，游戏无法发出求救信号。</p></details>`,buttons,back);
  panel.classList.add('atlasPanel');
  if(block)$('options').firstElementChild.disabled=true;
  plotAtlas(id,index,pos);
  panel.querySelectorAll('[data-valley]').forEach(el=>el.onclick=()=>openAtlas(+el.dataset.valley,back));
  if(!detour)$('ridgeChart').onclick=e=>{
   const rect=e.target.getBoundingClientRect(),x=520*(e.clientX-rect.left)/rect.width,y=280*(e.clientY-rect.top)/rect.height;
   let closest=60,selection=id;
   spurs.forEach((line,k)=>line.forEach(([u,v])=>{const d=Math.hypot(x-u,y-v);if(d<closest){closest=d;selection=k}}));
   if(selection!==id)openAtlas(selection,back)
  }
 };paint()
}
