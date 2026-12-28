'use strict';
// Only independent journeys have a start index. Do not populate the
// skipped regions with synthetic visits or award them as completed.
const isPick=b=>Number.isInteger(b?.start);
const nextRegion=b=>(b.start??0)+b.log.length;
const visitedRegion=(b,i)=>i>=(b.start??0)&&i<nextRegion(b);
const copyState=value=>JSON.parse(JSON.stringify(value));
function runRatio(i,z){
 const begin=journeyRatio(book.start??0,0);
 return limit((journeyRatio(i,z)-begin)/(1-begin))
}
function validJourney(b){
 if(!b||!Array.isArray(b.log)||b.log.some(v=>!v||typeof v!=='object'))return false;
 if('start' in b&&(!isPick(b)||b.start<0||b.start>=19))return false;
 const n=nextRegion(b);
 if(n>19||b.snap&&(n===19||b.snap.i!==n))return false;
 if(b.exit&&(!Number.isInteger(b.exit.id)||!valleys[b.exit.id]||b.exit.snap&&b.exit.snap.i!==b.exit.id+19))return false;
 return true
}
const pinKey=n=>stateKey()+'.slot.'+n;
function readPin(n){
 try{
  const q=JSON.parse(localStorage.getItem(pinKey(n)));
  if(q&&validJourney(q.run)&&q.run.snap&&Number.isFinite(q.at))return q
 }catch{}
 return null
}
function writePin(n){
 if(!active||!p||p.result||lesson||detour?.training||loading)return false;
 save();
 const {gates,...run}=book;
 if(!(detour?run.exit?.snap:run.snap))return false;
 try{
  localStorage.setItem(pinKey(n),JSON.stringify({at:Date.now(),run}));
  return true
 }catch{return false}
}
function continueBook(b){
 if(loading)return;
 book=b;lesson=detour=null;
 if(b.exit){active=false;p=null;return continueReturn()}
 if(nextRegion(b)===19){active=false;p=null;summary();return}
 return launch(current(),!!b.snap)
}
function fromPin(saved){
 const b=copyState(saved.run);
 b.start??=0;
 return continueBook(b)
}
function freshAt(i,main=null){
 const carry=main?.log[i-1],gate=main?.gates?.[i];
 const kit=main?.kit||seasonalKit(1000);
 return {season:journeySeason,start:i,log:[],fails:0,run:main?.run||freshRoll(),
   kit:{...kit},spent:main?.spent??price(kit),budget:main?.budget??1000,
   carry:carry?copyState(carry):null,snap:gate?copyState(gate):null}
}
function bookName(b){
 if(b.exit)return valleys[b.exit.id].title;
 return chapters[Math.min(18,nextRegion(b))][0]
}
function bookDetail(b){
 if(b.exit?.outcome)return '下撤复盘';
 if(nextRegion(b)===19)return '查看复盘';
 const snap=b.exit?.snap||b.snap,idx=nextRegion(b);
 const pos=Math.floor(100*limit((snap?.best||0)/(b.exit?219:endOf(idx))));
 return '第'+(Number(b.exit?.day)||dayAt(idx))+'日 · 本段 '+pos+'%'+(snap?' · 生命 '+Math.ceil(snap.health??100):'')
}
function regionThumb(i){
 const px=(i%4)*100/3,py=Math.floor(i/4)*25;
 return `<span class="regionThumb" aria-hidden="true" style="background-position:${px}% ${py}%"></span>`
}
function checkpoints(back=endModal,slots=false,day=0,message=''){
 if(loading||lesson||detour?.training)return;
 const live=!!(active&&p&&!p.result);
 const main=isPick(book)?readBook():book;
 const pick=isPick(book)?book:readBook(true);
 day=day||dayAt(Math.min(nextRegion(pick||main),18));
 const reopen=()=>checkpoints(back,slots,day);
 const caution=pick?`<p class="notice">出发后将替换「${bookName(pick)}」的选点进度，主线和手动存档保留。</p>`:'<p class="notice">单独保存选点进度，主线不变。禁止擅自穿越鳌太线。</p>';
 const rows=[];
 const status=(b,label,which)=>`<button class="resumePoint" data-run="${which}">${glyph('play')}<span><b>${label} · ${bookName(b)}</b><small>${bookDetail(b)}</small></span></button>`;
 if(pick&&(!live||!isPick(book)))rows.push(status(pick,pick.exit?.outcome||nextRegion(pick)===19?'选点复盘':'继续选点','pick'));
 if(slots&&(main.kit||main.snap||main.log.length)&&(!live||isPick(book)))rows.push(status(main,'主线存档','main'));
 const pins=[1,2,3].map(readPin);
 const slotRows=pins.map((q,j)=>{
  const n=j+1;
  const date=q?new Date(q.at):null;
  const when=q?two(date.getMonth()+1)+'/'+two(date.getDate())+' '+two(date.getHours())+':'+two(date.getMinutes()):'';
  return `<div class="slotLine">
   <span class="slotNo">${two(n)}</span>
   <div><b>${q?bookName(q.run):'空存档位'}</b>
   <small>${q?when+' · '+bookDetail(q.run):live?'记下现在的位置':'行走时暂停即可保存'}</small></div>
   <div class="pinActions">${q?'<button data-load="'+n+'">读取</button>':''}${live?'<button data-write="'+n+'">'+(q?'覆盖':'保存')+'</button>':''}</div>
   </div>`
 }).join('');
 const dayTabs=[1,2,3,4,5].map(d=>`<button data-day="${d}" aria-pressed="${d===day}">第${d}日</button>`).join('');
 const regions=chapters.map((c,i)=>{
  if(dayAt(i)!==day)return '';
  const m=Math.round(dayTime[i]*60);
  const reached=main.gates?.[i]||main.log[i-1]||i===0&&main.kit;
  return `<button data-point="${i}">${regionThumb(i)}<span><small>${two(Math.floor(m/60))}:${two(m%60)}${reached?' · 可继承':''}</small><b>${c[0]}</b></span></button>`
 }).join('');
 const content=`<div class="pointPicker">
 <div class="pointSwitch"><button data-page-mode="0" aria-pressed="${!slots}">区域起点</button><button data-page-mode="1" aria-pressed="${slots}">我的存档</button></div>
 ${rows.join('')}
 ${message?'<p role="status" class="saveNotice">'+message+'</p>':''}
 ${slots?`<div class="manualPoints">${slotRows}</div><p>手动存档保存在当前浏览器。读取后在选点进度中继续。</p>`:
 `<div class="pickDays">${dayTabs}</div><div class="pickGrid">${regions}</div><p>19 个起点全部开放。可一路走到南塬村，进度与主线分开保存。</p>`}
 </div>`;
 showModal(isHard()+'　/　'+(live?'模拟已暂停':'山野长行'),'存档与选点',content,[[live?'返回暂停菜单':'返回',back]],back);
 const on=(sel,fn)=>panel.querySelectorAll('['+sel+']').forEach(b=>b.onclick=()=>fn(b.getAttribute(sel)));
 on('data-page-mode',s=>checkpoints(back,s==='1',day));
 on('data-day',d=>checkpoints(back,false,+d));
 on('data-run',which=>continueBook(which==='main'?main:pick));
 on('data-point',j=>{
  const i=+j;
  const stored=main.gates?.[i]||main.log[i-1]||i===0&&main.kit;
  const choices=[];
  if(stored)choices.push([main.gates?.[i]?'恢复主线到达时的状态':'沿用主线装备与状态',()=>continueBook(freshAt(i,main)),'primary']);
  choices.push(['推荐装备出发 · ¥1000',()=>continueBook(freshAt(i)),stored?'secondary':'primary'],
   ['自己选购装备',()=>choosePack(false,reopen,i)],['返回选点',reopen]);
  showModal('第'+dayAt(i)+'日　/　'+isHard(),chapters[i][0],
    `<div class="startScene">${regionThumb(i)}</div>
    <p>${seasonChapter(i,journeySeason)[4].split('|')[1]}</p>
    ${stored?'<p>继承时保留当时的背包、体力和伤势。'+(main.gates?.[i]?'':'旧版未记录的地形和险情将重新生成。')+'</p>':''}
    ${caution}`,choices,reopen,true)
 });
 on('data-write',n=>{
  const saveHere=()=>checkpoints(back,true,day,writePin(+n)?'已保存到存档位 '+n+' · '+bookName(book):'保存失败，请检查浏览器的可用空间和存储权限。');
  const q=pins[n-1];
  if(!q){saveHere();return}
  showModal('保存当前位置','覆盖存档位 '+n+'？','<p>将用当前位置替换「'+bookName(q.run)+'」的手动存档。</p>',[['确认覆盖',saveHere,'primary'],['取消',reopen]],reopen)
 });
 on('data-load',n=>{
  const q=pins[n-1];
  if(!q)return;
  showModal('存档位 '+n+'　/　'+isHard(),bookName(q.run),'<p>'+bookDetail(q.run)+'</p><p>恢复原有的地形、天气、背包和位置。读档后先停步。</p>'+caution,
   [['读取并继续',()=>fromPin(q),'primary'],['返回',reopen]],reopen)
 })
}
