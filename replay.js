'use strict';
// Read-only replay. No game loop, terrain engine, positioning or save calls here.
const paceStats={hr:['心率','#fc9988'],legs:['疲劳','#d1b1ff']};
const replayStats={hp:['生命','#ff917a'],heat:['保暖','#ffc283'],energy:['体力','#77dfbd'],balance:['平衡','#95d9ff'],drink:['水分','#69bbff'],food:['饱腹','#f1d69b']};
function replayIcon(name){
 const d={play:'M7 4.5 19 12 7 19.5Z',pause:'M7.5 5v14M16.5 5v14',next:'M5 5l10 7-10 7M19 5v14',prev:'M19 5 9 12l10 7M5 5v14',first:'M12 3 2.5 20h19ZM12 9v4m0 3v.2'}[name];
 return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='pause'?4:2}" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`
}
function timeLabel(v){
 v=Math.max(0,Math.floor(v));
 return (v>=3600?Math.floor(v/3600)+':':'')+two(Math.floor(v/60)%60)+':'+two(v%60)
}
function analyzeTrail(run){
 const {frames}=run,F=trailLog.flag;
 const marks=[],seen=new Map();
 let first=-1,injury=-1,main='balance',lastRisk=-100;
 const add=(i,name,rank,detail,metric)=>{
  if(rank>=2&&first<0){first=i;main=metric||main}
  if(rank===3&&injury<0)injury=i;
  const prev=marks.at(-1);
  if(prev?.i===i&&prev.name==='接手行走'&&rank>prev.rank)name+=' · 接手行走';
  if(prev?.i===i&&prev.rank>=rank)return;
  if(rank<3&&frames[i].at-(seen.get(name)??-100)<12)return;
  if(prev?.i===i)marks.pop();
  marks.push({i,name,rank,detail,metric});seen.set(name,frames[i].at)
 };
 for(let i=0;i<frames.length;i++){
  const q=frames[i],old=frames[i-1]||q,flags=q.f;
  const walk=!!(flags&F.move),braced=!!(flags&F.brace);
  let name='',detail='',metric='balance',rank=0;
  const contact=q.hit||q.hp<old.hp;
  if(q.rescue){
   name=q.rescue;rank=q.heat<30?2:1;metric='heat';detail='模拟搜救进度 '+q.progress+'%，保暖 '+q.heat+'，剩余电量 '+q.batt+'%。'
  }else if(contact){
   rank=3;name=q.hit||'受伤';metric='hp';
   detail='生命从 '+old.hp+' 降至 '+q.hp+'。'+(q.hit==='滑倒受伤'?'滑倒后平衡值重置。':'')+(q.wind>=14?'当时风速 '+q.wind+' m/s。':'')
  }else if(flags&F.cliff){
   name='靠近坡缘';rank=2;detail='进入坡缘暴露区，继续移动会增加平衡消耗。'
  }else if(flags&F.blind){
   name='雪盲发作';rank=2;detail='雪面反光累积，视野受到影响。'
  }else if(q.event==='charge'){
   name='羚牛转向';rank=2;metric='hp';detail=flags&F.respond?'开始后撤。':'羚牛停步并转向，留给后撤的时间很短。'
  }else if(q.hr>164){
   name='持续高负荷';rank=2;metric='hr';detail='模拟心率 '+q.hr+'，腿部疲劳 '+q.legs+'。'+(q.fast?'仍在疾行。':'降速后心跳还没有平复。')
  }else if(q.heat<=30){
   name='保暖不足';rank=2;metric='heat';detail='保暖降至 '+q.heat+'，衣物湿度 '+q.wet+'%，气温 '+q.air+'°C。'
  }else if(q.balance<=35){
   name='平衡告急';rank=2;detail='平衡只剩 '+q.balance+'，'+(braced?'正在稳步移动。':walk?'仍在移动。':'已停步。')
  }else if(q.drink<18||q.food<18){
   metric=q.drink<18?'drink':'food';name=metric==='drink'?'水分不足':'饱腹不足';rank=2;
   detail='水分 '+q.drink+'，饱腹 '+q.food+'。继续行走的体力消耗增大。'
  }else if(q.energy<=20){
   name='体力告急';rank=2;metric='energy';detail='体力仅剩 '+q.energy+'，低体力让维持平衡变得困难。'
  }else if(q.event&&eventInfo[q.event]&&q.event!=='sun'){
   name=eventInfo[q.event][0];rank=2;
   metric=['rain','freeze','hail'].includes(q.event)?'heat':'balance';
   detail=flags&F.respond?'已采取应对动作。':q.event==='squall'?'风雪开始遮挡视野，继续行走会加快平衡消耗。':eventInfo[q.event][1]
  }else if(flags&F.slip){
   name='脚下打滑';rank=2;detail='落脚处有高差，短时间内步速降低。'
  }else if(q.fog>=.12||flags&F.white){
   name='能见度骤降';rank=2;detail='浓雾或吹雪挡住了远景。'
  }else if(q.wind>=16){
   name='强风暴露';rank=2;detail='风速达到 '+q.wind+' m/s。'+(walk?'横风让移动中的平衡更难维持。':'此刻没有移动。')
  }else if(q.wet>=55&&q.air<=3){
   name='湿冷叠加';rank=2;metric='heat';detail='气温 '+q.air+'°C，衣物湿度 '+q.wet+'%，保暖消耗增加。'
  }else if(flags&F.night&&!(flags&F.light)){
   name='夜间未开灯';rank=1;detail='视野变暗，头灯没有开启。'
  }
  q.rank=rank;q.reason=name;
  if(rank>=2)lastRisk=q.at;
  if(!i||q.region!==old.region)add(i,i?'进入'+q.region.name:run.partial?'记录开始':'出发',0,'',null);
  if(!q.demo&&old.demo)add(i,'接手行走',1,'从这一步开始，由你控制行进。','hr');
  if(q.fast&&!old.fast)add(i,'开始疾行',1,'提速时心率 '+q.hr+'，体力 '+q.energy+'。','hr');
  if(q.lock&&!old.lock)add(i,'被迫降速',2,'持续用力后无法保持原有速度。腿部疲劳 '+q.legs+'。','legs');
  if(q.lightSeen&&!old.lightSeen)add(i,'雪地里的灯影',1,'黑暗和疲劳让反光条看起来像一盏灯。','legs');
  if(q.returns>old.returns)add(i,'重返走过的位置',1,'之前的足迹在这里交叠，绕行也消耗了时间和补给。','energy');
  if(flags&F.basin&&!(old.f&F.basin))add(i,'进入侧沟',1,'地势降低，云带经过时谷底容易积雾。','energy');
  if(i&&q.camps>old.camps)add(i,'搭起帐篷',1,'在这里停下扎营。','heat');
  if(i&&q.melt>old.melt)add(i,'融雪补水',1,'用气罐融雪，饮用水已放入背包。','drink');
  if(q.heat-old.heat>=8)add(i,'恢复保暖',1,'保暖从 '+old.heat+' 恢复至 '+q.heat+'。','heat');
  if(q.drink-old.drink>=10)add(i,'补充水分',1,'水分从 '+old.drink+' 恢复至 '+q.drink+'。','drink');
  if(q.food-old.food>=10)add(i,'补充能量',1,'饱腹从 '+old.food+' 恢复至 '+q.food+'。','food');
  if(flags&F.respond&&!(old.f&F.respond))add(i,'应对险情',1,walk?'开始避让。':'停下脚步，等待险情缓解。','balance');
  if(rank&&(q.rescue||contact||name!==old.reason))add(i,name,rank,detail,metric);
  if(i&&!rank&&old.rank>=2&&lastRisk>=0&&!q.rescue)add(i,'险情暂缓',0,'这一刻各项读数回到风险阈值以内。',null)
 }
 const last=frames.length-1;
 const stop={withdraw:'主动中止',dry:'水分耗尽',hunger:'饱腹耗尽',hurt:'再次跌伤',fall:'滑坠',time:'暴露过久',cold:'严重失温',ban:'村口劝返',injury:'生命耗尽'};
 if(first<0&&stop[run.result]&&!['ban','withdraw'].includes(run.result))add(last,stop[run.result],2,'结束前没有更早的风险记录。',null);
 if(marks.at(-1)?.i!==last)add(last,stop[run.result]||'回放结束',0,'',null);
 return {first,injury,marks,main}
}
function replaySummary(run,analysis){
 const {frames}=run,{first,injury,marks}=analysis;
 if(first<0)return '本段没有记录到明显险情。'+(frames.at(-1).returns?'同一处足迹曾多次出现。':'');
 const q=frames[first],risk=marks.find(m=>m.i===first);
 const s=stepLabel(q.step)+' · '+risk.name+'。';
 if(injury>first&&frames[injury].at-q.at<120){
  const f=frames[injury];
  return s+Math.max(1,Math.round(f.at-q.at))+' 秒后'+(f.hit||'受伤')+'，生命降至 '+f.hp+'。'
 }
 const path=frames.slice(first,first+200).filter(f=>f.at<=q.at+32);
 if(path.some(f=>f.f&trailLog.flag.respond)&&!path.some(f=>f.hit))return s+'采取了应对动作，这一段没有受伤。';
 const low=Math.min(...path.map(f=>f.balance));
 if(q.balance-low>=20)return s+'此后平衡从 '+q.balance+' 降至 '+low+'。';
 return s+risk.detail
}
const stepLabel=n=>n?'第 '+n+' 步':'尚未迈步';
function frameIndex(frames,time){
 let lo=0,hi=frames.length;
 while(lo+1<hi){
  const m=(lo+hi)>>1;
  if(frames[m].at<=time)lo=m;else hi=m
 }
 return lo
}
function replayMap(canvas,frames,analysis){
 const ctx=canvas.getContext('2d'),base=document.createElement('canvas');
 const stops=analysis.marks.filter(m=>m.rank===3||m.i===analysis.first);
 let w,h,area,point,ratio;
 function drawBase(region){
  area=region;w=canvas.clientWidth;h=canvas.clientHeight;
  ratio=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const list=frames.slice(region.first,region.last+1);
  const range=k=>[Math.min(...list.map(q=>q[k])),Math.max(...list.map(q=>q[k]))];
  const [left,right]=range('z'),[top,bottom]=range('x');
  const z0=(left+right)*.5,x0=(top+bottom)*.5;
  const scale=Math.min((w-68)/Math.max(right-left,34),(h-84)/Math.max(bottom-top,9));
  point=q=>[w*.5+(q.z-z0)*scale,h*.515+(q.x-x0)*scale];
  // Sample the saved relief once per region. Coordinates are local game units.
  const W=base.width=Math.min(750,canvas.width),H=base.height=Math.round(W*h/w);
  const g=base.getContext('2d'),field=new Float32Array(W*H),im=g.createImageData(W,H);
  const res=w/W/scale;
  // Interpolate on the original sample lattice. Blending adjacent slopes
  // avoids the rectangular patches that a flat normal per cell would produce.
  const lattice=Array.from({length:61},(_,j)=>Array.from({length:17},(_,k)=>trailLog.height(region.t,k*4-32,j*4)));
  const cubic=(list,n)=>{
   n=limit(n,list.length-1);
   const k=Math.floor(n),f=n-k,a=list[k-1]??list[k],b=list[k],c=list[k+1]??b,d=list[k+2]??c;
   return b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)))
  };
  const column=new Float32Array(61);
  for(let y=0;y<H;y++){
   const k=(x0+(y-H*.515)*res+32)*.25;
   for(let j=0;j<=60;j++)column[j]=cubic(lattice[j],k);
   for(let x=0;x<W;x++)field[y*W+x]=cubic(column,(z0+(x-W*.5)*res)*.25)
  }
  const center=trailLog.height(region.t,x0,z0);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=y*W+x,v=field[i],d=im.data;
   const dx=(field[x?i-1:i]-field[x<W-1?i+1:i])/(2*res);
   const dy=(field[y?i-W:i]-field[y<H-1?i+W:i])/(2*res);
   const light=limit((.65-.56*dx-.63*dy)/Math.hypot(1,dx,dy),1.15);
   const hill=limit(.48+(v-center)*.025);
   const interval=scale>9?.65:scale>4?1.25:3;
   const edge=Math.abs(v-interval*Math.round(v/interval))/(.0001+res*Math.hypot(dx,dy));
   const line=limit(1.22-edge)*(Math.round(v/interval)%4?17:29);
   const shade=limit((1-Math.pow(Math.abs(y/H-.51)*1.98,2)*.8));
   const ink=(light*32+hill*16+line+Math.sin(x*451+y*707)*2.3)*shade;
   d[i*4]=7+ink*.91;d[i*4+1]=24+ink*1.55;d[i*4+2]=30+ink*1.53;d[i*4+3]=255
  }
  g.putImageData(im,0,0);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.lineCap='round';ctx.lineJoin='round'
 }
 function disk(x,y,r,c,stroke,width=1){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(c){ctx.fillStyle=c;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
 }
 return (i,t)=>{
  const q=frames[i],region=q.region;
  if(!canvas.clientWidth||!canvas.clientHeight)return;
  if(region!==area||w!==canvas.clientWidth||h!==canvas.clientHeight)drawBase(region);
  ctx.drawImage(base,0,0,w,h);
  const n=frames[Math.min(region.last,i+1)],u=limit((t-q.at)/(n.at-q.at||1));
  const [cx,cy]=point({x:mix(q.x,n.x,u),z:mix(q.z,n.z,u)});
  const a=point(frames[region.first]),b=point(frames[region.last]);
  ctx.beginPath();ctx.moveTo(...a);
  for(let k=region.first+1;k<=region.last;k++)ctx.lineTo(...point(frames[k]));
  ctx.lineWidth=4;ctx.strokeStyle='#081a2080';ctx.stroke();
  ctx.lineWidth=2;ctx.setLineDash([3,5]);ctx.strokeStyle='#d2e7e985';ctx.stroke();ctx.setLineDash([]);
  for(let k=region.first;k<=i;k++){
   const f=frames[k];
   ctx.beginPath();ctx.moveTo(...point(f));
   if(k===i)ctx.lineTo(cx,cy);else ctx.lineTo(...point(frames[k+1]));
   ctx.lineWidth=3.4;ctx.strokeStyle=f.rank>=2?'#ffad63':'#83f4d3';ctx.stroke()
  }
  if(Math.hypot(a[0]-b[0],a[1]-b[1])>56){
   disk(...a,4.2,'#133d3e','#b5f7e7',2);
   disk(...b,4.2,'#112934','#fff5d9',1.6);
   ctx.font='12px system-ui';ctx.fillStyle='#d8eeea';ctx.textAlign='center';
   ctx.fillText('起',a[0],a[1]+21);ctx.fillText('止',b[0],b[1]+21)
  }
  for(const m of stops)if(frames[m.i].region===region){
   const [x,y]=point(frames[m.i]),color=m.rank===3?'#ff7566':'#ffbd73';
   disk(x,y,8,'#101e29bd',color,1.4);disk(x,y,3.7,color)
  }
  const yaw=q.yaw+wrap(n.yaw-q.yaw)*u;
  disk(cx,cy,12,'#e2faff26','#fffffff0',1.35);
  ctx.save();ctx.translate(cx,cy);ctx.rotate(yaw);
  ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-6,5.5);ctx.lineTo(-3,0);ctx.lineTo(-6,-5.5);ctx.closePath();
  ctx.lineWidth=3;ctx.strokeStyle='#10272c';ctx.stroke();ctx.fillStyle='#fff';ctx.fill();ctx.restore()
 }
}
function paintHistory(canvas,run,analysis,key){
 const w=canvas.clientWidth,h=canvas.clientHeight,g=canvas.getContext('2d');
 if(!w||!h)return;
 canvas.width=w*2;canvas.height=h*2;g.scale(2,2);
 const {duration,frames}=run,end=duration||1,ink=(replayStats[key]||paceStats[key])[1];
 const x=q=>w*q.at/end,y=q=>6+(h-18)*(1-q[key]/(key==='hr'?200:100));
 const wash=g.createLinearGradient(0,0,0,h);
 wash.addColorStop(0,ink+'4e');wash.addColorStop(1,ink+'02');
 g.beginPath();g.moveTo(0,h);
 for(let i=0;i<frames.length;i++){
  const q=frames[i],right=x(frames[i+1]||q);
  g.lineTo(x(q),y(q));
  g.fillStyle=q.rank>=2?'#ffac61':'#548e88';g.fillRect(x(q),h-5,right-x(q)+.45,4)
 }
 g.lineTo(w,h-7);g.lineTo(0,h-7);g.closePath();g.fillStyle=wash;g.fill();
 g.beginPath();for(const q of frames)g.lineTo(x(q),y(q));
 g.lineWidth=1.7;g.strokeStyle=ink;g.stroke();
 g.fillStyle='#ceeaff45';for(const r of run.regions)g.fillRect(x(frames[r.first]),0,1,h);
 for(const m of analysis.marks){
  if(m.rank!==3&&m.i!==analysis.first)continue;
  g.beginPath();const q=frames[m.i];g.arc(x(q),y(q),4,0,Math.PI*2);
  g.fillStyle=m.rank===3?'#ff7268':'#ffb86b';g.fill();g.strokeStyle='#081821';g.lineWidth=1.3;g.stroke()
 }
}
function openReplay(record,back,title,demo=-1,startAt){
 const run=trailLog.read(record);
 if(!run){showModal('本机复盘','轨迹不可用','<p>没有可读取的轨迹，原有文字记录仍可查看。</p>',[['返回',back]],back);return}
 const analysis=analyzeTrail(run),{first,marks}=analysis,{frames,duration,regions}=run;
 const find=m=>frames[m.i].at;
 const end=frames.at(-1);
 const focus=frames[first<0?0:first].at;
 let time=limit(startAt??focus,duration),rate=duration>420?16:duration>80?4:1,playing=false,raf=0,last=0,metric=analysis.main;
 const tab=(k,label)=>`<button data-choice="${k}" aria-pressed="${demo===k}">${label}</button>`;
 const options=marks.map(m=>`<option value="${m.i}">${timeLabel(find(m))}　${safeText(m.name)}</option>`).join('');
 const summary=replaySummary(run,analysis);
 const stats=frames[0].hr?{...replayStats,...paceStats}:replayStats;
 const hint=demo<0?'本次记录 · '+title:'同一场白毛风 · 两种选择';
 let resize=null;
 const leave=()=>{resize?.disconnect();stop();back()};
 showModal('V22　/　'+hint,'事故还原',`
 <div class="replayBox">
  ${demo<0?'':`<div class="rpChoices">${tab(0,'继续赶路')+tab(1,'停步再稳行')}<span>结束时生命 <b>${end.hp}</b></span></div>`}
  <div class="rpMap">
   <canvas id="rpMap" aria-label="按当前位置回放的模拟行走轨迹"></canvas>
   <div class="rpSky"><b id="rpZone"></b><span id="rpWeather"></span></div>
   <div class="rpBottom"><span id="rpClock"></span><strong id="rpStep"></strong></div>
  </div>
  <div class="rpLegend"><span>已走</span><span>险情</span><span>受伤</span><span>后续轨迹</span></div>
  <div class="rpStats${frames[0].hr?' rpPace':''}">${Object.entries(stats).map(([k,[name,color]])=>`<button data-key="${k}" aria-label="查看${name}变化" style="--stat:${color}">${name}<b id="rp_${k}"></b></button>`).join('')}</div>
  <div class="rpTrack"><canvas id="rpGraph" aria-hidden="true"></canvas><i id="rpHead"></i>
  <input type="range" id="rpSlide" min="0" max="${duration||1}" step=".001" aria-label="回放进度"></div>
  <div class="rpTools">
   <button id="rpPrev" title="上个关键时刻" aria-label="上个关键时刻">${replayIcon('prev')}</button>
   <button id="rpPlay" aria-label="播放回放">${replayIcon('play')}</button>
   <button id="rpNext" title="下个关键时刻" aria-label="下个关键时刻">${replayIcon('next')}</button>
   <span><b id="rpTime"></b> / ${timeLabel(duration)}</span>
   <button id="rpRate" aria-label="切换回放倍速">${rate}×</button>
  </div>
  <div class="rpPicks">
   <button id="rpRisk" ${first<0?'disabled':''}>${replayIcon('first')}首个险情</button>
   <select id="rpPoints" aria-label="跳转到关键时刻">${options}</select>
   ${regions.length>1?`<select id="rpRegions" aria-label="跳转到区域">${regions.map(r=>`<option value="${r.first}">${safeText(r.name)}</option>`).join('')}</select>`:''}
  </div>
  <div class="rpNote">
   <b id="rpEvent"></b><div id="rpDetail"></div>
  </div>
  <p class="rpRecap">${safeText(summary)}</p>
  <div class="rpFoot">${run.partial?'仅回放升级后有记录的路段。':''}${record.rescue?'搜救按回合回放，每回合 1 秒。':''}${demo<0?'游戏轨迹按采样还原':'游戏引擎实录示例'}。禁止擅自穿越鳌太线，轨迹不能用于现实导航。</div>
 </div>`,[[demo<0?'返回':'返回演练',leave]],leave);
 panel.classList.add('replayPanel');
 const host=panel.querySelector('.replayBox'),play=$('rpPlay'),slider=$('rpSlide'),points=$('rpPoints'),areas=$('rpRegions');
 const draw=replayMap($('rpMap'),frames,analysis);
 const buttons=Array.from(host.querySelectorAll('[data-key]'));
 let index=-1,prevMark=0;
 function plot(){
  buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===metric));
  const graph=$('rpGraph');
  graph.setAttribute('aria-label',stats[metric][0]+'随行程的变化');
  paintHistory(graph,run,analysis,metric)
 }
 function render(t,reset=false){
  time=limit(t,duration);
  const i=frameIndex(frames,time),q=frames[i];
  slider.value=time;$('rpHead').style.left=100*time/(duration||1)+'%';
  set('rpTime',timeLabel(time));draw(i,time);
  if(i===index&&!reset)return;
  index=i;
  set('rpZone',q.region.name);set('rpWeather',q.weather+'　'+q.air+'°C　'+q.wind+' m/s');
  set('rpStep',(q.demo?'示范 · ':'')+stepLabel(q.step));set('rpClock',q.clock);
  for(const key in stats)set('rp_'+key,q[key]);
  while(prevMark>0&&marks[prevMark].i>i)prevMark--;
  while(prevMark+1<marks.length&&marks[prevMark+1].i<=i)prevMark++;
  const m=marks[prevMark];
  points.value=String(m.i);if(areas)areas.value=String(q.region.first);
  const moving=q.f&trailLog.flag.move;
  const action=q.rescue?'求援':!moving?'停步':q.f&trailLog.flag.brace?'稳步':q.fast?'疾行':'行走';
  const current=i===m.i||time-find(m)<1.6;
  const label=current?m.name:q.reason||action;
  const desc=current&&m.detail?m.detail:q.rank&&q.reason===m.name?m.detail:'';
  set('rpEvent',(i===first?'首个险情 · ':'')+label+'　'+(label===action?'':action+' · ')+'衣物湿度 '+q.wet+'%');
  const fallback=q.rescue?'搜救进度 '+q.progress+'%':(q.f&trailLog.flag.shell?'外套已穿':'未穿外套')+'，电量 '+q.batt+'%，压力 '+q.stress+'。';
  set('rpDetail',desc||fallback);
  host.querySelector('.rpNote').dataset.risk=String(q.rank);
  slider.setAttribute('aria-valuetext',timeLabel(time)+' '+q.region.name+' '+stepLabel(q.step)+' '+label);
  $('rpPrev').disabled=time<=0;$('rpNext').disabled=time>=duration
 }
 function stop(){
  playing=false;cancelAnimationFrame(raf);
  play.innerHTML=replayIcon('play');play.setAttribute('aria-label',time>=duration?'重新播放':'播放回放')
 }
 function seek(t){stop();render(t,true);play.setAttribute('aria-label',time>=duration?'重新播放':'播放回放')}
 function step(now){
  if(!playing||!host.isConnected||!panel.open||document.hidden){stop();return}
  render(time+Math.max(0,now-last)*.001*rate);
  last=now;
  if(time>=duration)stop();else raf=requestAnimationFrame(step)
 }
 play.onclick=()=>{
  if(playing)return stop();
  if(time>=duration)render(0,true);
  playing=true;last=performance.now();
  play.innerHTML=replayIcon('pause');play.setAttribute('aria-label','暂停回放');
  raf=requestAnimationFrame(step)
 };
 $('rpPrev').onclick=()=>seek(find(marks.slice().reverse().find(m=>find(m)<time-.02)||marks[0]));
 $('rpNext').onclick=()=>seek(find(marks.find(m=>find(m)>time+.02)||marks.at(-1)));
 $('rpRate').onclick=()=>{rate=({1:4,4:16,16:64,64:1})[rate];set('rpRate',rate+'×')};
 $('rpRisk').onclick=()=>seek(focus);
 points.onchange=()=>seek(frames[+points.value].at);
 if(areas)areas.onchange=()=>seek(frames[+areas.value].at);
 slider.oninput=()=>seek(+slider.value);
 slider.onpointerdown=stop;
 buttons.forEach(b=>b.onclick=()=>{metric=b.dataset.key;plot()});
 host.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{
  const next=+b.dataset.choice;
  if(next===demo)return;
  resize?.disconnect();stop();openReplay(trainingCases[next],back,title,next,time)
 });
 if(!duration){slider.disabled=play.disabled=$('rpRate').disabled=true}
 else if(time===duration)play.setAttribute('aria-label','重新播放')
 plot();render(time,true);
 if(typeof ResizeObserver!=='undefined'){
  resize=new ResizeObserver(()=>{
   if(!host.isConnected||!panel.open){resize.disconnect();return}
   plot();render(time,true)
  });
  resize.observe(host)
 }
}
