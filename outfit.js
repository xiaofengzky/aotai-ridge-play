'use strict';
// All prices and effects are fictional; no store or payment integration.
const gear={
 shell:['防风雨外套',196,1,'穿上后挡雨、减风寒','coat'],
 fleece:['抓绒中层',164,1,'常驻保暖，减缓降温','knit'],
 boots:['防滑登山靴',146,1,'湿滑石面更容易站稳','feet'],
 hat:['羊毛帽',68,1,'大风中减少热量流失','hat'],
 food:['压缩口粮',21,16,'饱腹 +48，体力 +42','food'],
 water:['饮用水',12,18,'水分 +45，体力 +12','bottle'],
 hot:['炉火热饮',30,10,'水分 +42，保暖 +27','fire'],
 patch:['无焰暖包',27,14,'保暖 +38，消耗一片','warm'],
 cell:['备用电池',39,6,'头灯与定位电量 +70','battery'],
 aid:['应急包',42,4,'生命 +38，处理一次跌伤','aid'],
 glasses:['防紫外线雪镜',56,1,'自动戴上，抵御雪面反光','glasses'],
 gas:['模拟气罐',24,4,'每罐 100%，用于营地热源','gas'],
 liner:['保温睡袋',57,1,'小憩时额外恢复 14 点保暖','tent']
};
const price=bag=>Object.keys(gear).reduce((n,k)=>n+(bag[k]||0)*gear[k][1],0);
const packSet=money=>money===800?{shell:1,fleece:1,food:6,water:3,hot:3,patch:4,glasses:1,gas:1}:
 money===1400?{shell:1,fleece:1,boots:1,hat:1,food:8,water:6,hot:5,patch:6,cell:1,aid:1,glasses:1,gas:2,liner:1}:
 {shell:1,fleece:1,boots:1,food:6,water:4,hot:3,patch:4,glasses:1,gas:1,aid:1};
function useItem(a,k){
 if(k==='gas'||!a.bag[k]||!gear[k]||gear[k][2]===1)return '';
 const boost={food:{full:48,stamina:42},water:{drink:45,stamina:12},hot:{drink:42,heat:27},patch:{heat:38},cell:{batt:70},aid:{steady:65,health:38}};
 if(k==='aid'&&!a.hurt&&a.health>=100)return '生命已满，且没有跌伤。';
 if(k!=='aid'&&Object.keys(boost[k]).every(n=>a[n]>=99))return '状态良好，物品已保留。';
 if(k==='aid'){a.hurt=Math.max(0,a.hurt-1);a.injuryCd=0}
 for(const [n,v] of Object.entries(boost[k])){
  if(a.rush&&n==='stamina'&&k==='food'){a.rush.swallowed+=v;continue}
  a[n]=limit(a[n]+v,100)
 }
 if(a.summer&&k==='water')a.sunLoad=limit(a.sunLoad-.22);
 a.bag[k]--;if(a.stamina>23)a.spent=false;
 return '已使用'+gear[k][0]+'，还剩 '+a.bag[k]+' 份。'
}
const symbols={
 glasses:'M2 7Q12 3 22 7L21 16 16 18 12 14 8 18 3 16ZM6 11l3-2m6 2 3-2',
 gas:'M10 2h4v3l4 2Q20 8 20 11v9l-2 1H6l-2-1v-9q0-3 2-4l4-2zM4 11h16M4 17h16M9 5h6',
 tent:'M2 20 14 3M10 3 22 20M4 20H20M8 20l4-7 4 7',

 knit:'M8 3 3 5l-2 9 4 2 2-5v10h10V11l2 5 4-2-2-9-5-2M8 3l4 4 4-4M12 7v14M7 17h10',
 hat:'M4 16V12a8 8 0 0 1 16 0v4M3 16h18v5H3zM9 16q-1-8 3-12 4 4 3 12M10 3a2 2 0 0 1 4 0',
 bottle:'M10 2h4v4l3 4v10l-1 1H8l-1-1V10l3-4zM9 5h6M7 12h10M7 17h10',
 fire:'M13 2C15 9 5 9 8 14c-2-1-3-2-3-4C0 22 15 25 19 18Q23 11 13 2ZM11 21q-3-4 2-8 0 3 2 4 1 2-1 4',
 warm:'M5 4h14l2 2v12l-2 2H5l-2-2V6zM8 15q2-1 0-3t0-3m4 6q2-1 0-3t0-3m4 6q2-1 0-3t0-3',
 aid:'M4 6h16q2 0 2 2v11H2V8q0-2 2-2zm5 0V3h6v3m-3 4v6m-3-3h6',
 pack:'M5 8a7 5 0 0 1 14 0v13H5zM9 4V2h6v2m-7 17v-8h8v8m-8-5h8m-7-8h6',
 bowl:'M3 11h18c0 5-4 8-9 8s-9-3-9-8zM8 21h8M11 8q2-2 0-5M16 7l4-5M6 8Q8 5 6 3'
};
const glyph=id=>`<svg viewBox="0 0 24 24" aria-hidden="true">${symbols[id]?'<path d="'+symbols[id]+'"/>':'<use href="#'+id+'"/>'}</svg>`;
function choosePack(fresh=false,back=endModal,start=null){
 let budget=1000,bag={},group=0;
 const list='shell fleece glasses boots hat liner food water hot gas patch cell aid'.split(' '),budgetList=[800,1000,1400];
 const groups=['全部','装备','饮食','补给'];
 let note=journeySeason==='summer'?'夏季日照强，穿外套赶路更容易出汗。一键备齐会多带饮水。':'村里有炉火，可以带上保温瓶装的热饮。';
 function content(){
  const amount=price(bag),money=budget-amount;
  return `<div class="shelfHead">
  <div class="budget">开局资金${budgetList.map(n=>`<button data-cost="${n}" aria-pressed="${budget===n}">¥${n}</button>`).join('')}</div>
  <div class="tabs">${groups.map((s,j)=>`<button data-group="${j}" aria-pressed="${group===j}">${s}</button>`).join('')}<button data-quick>一键备齐</button></div>
  </div>
  <div class="merch">${group===2?`<div class="stove">
    <svg viewBox="0 0 105 80" aria-hidden="true"><rect x="20" y="37" width="65" height="39" rx="6" fill="#241d1a" stroke="#ab8765" stroke-width="2"/>
    <path d="M15 37h76M18 78h70M33 72V48h39v24" stroke="#87684c" stroke-width="3"/>
    <g class="ember" stroke="none" fill="#ff711e"><path d="M40 69Q34 61 43 54Q41 63 46 61L52 46L58 61L63 52Q73 73 61 70Z"/><path fill="#ffcc61" d="M45 70Q42 65 48 61L51 65L55 56L60 70Z"/></g>
    <path d="M37 23C37 6 64 6 64 23" stroke="#dec2a4" stroke-width="3"/><path fill="#9d8474" stroke="#dec5af" d="M35 35L32 27L22 19L36 23Q47 13 62 22L68 35Z"/><path class="steam" d="M23 15Q14 12 21 4M29 14Q23 9 29 4" stroke="#ffe4bc"/></svg>
    <div><strong>村口炉火</strong><small>趁热灌一瓶，路上喝了能补水回暖。</small></div>
    <button data-brew ${money<30||bag.hot>=10?'disabled':''}>装热饮 ¥30</button>
   </div>`:''}${list.map((k,j)=>{
   if(group&&(j<6?1:j<9?2:3)!==group)return '';
   const [title,cost,max,txt,id]=gear[k],n=bag[k]||0;
   return `<div class="good ${n?'bought':''}"><div class="art art${j}">${glyph(id)}</div>
    <div class="info"><strong>${title}</strong> · ${masses[k]} kg <b>¥${cost}</b><small>${txt}</small></div>
    <div class="counter"><button data-less="${k}" aria-label="减少${title}" ${n?'':'disabled'}>−</button><span>${n}</span><button data-more="${k}" aria-label="增加${title}" ${n>=max||cost>money?'disabled':''}>＋</button></div></div>`
  }).join('')}</div>
  <div class="bill"><div><span>余额 <strong>¥${money}</strong></span><span>${kg(loadMass(bag))}　合计 ¥${amount}</span><button data-clear>清空</button></div><small role="status">${note}</small></div>`
 }
 function paintShop(scroll=0,focus){
  $('text').innerHTML=content();
  $('text').querySelectorAll('button').forEach(el=>el.onclick=()=>{
   const d=el.dataset,top=panel.scrollTop;
   if(d.cost){
    if(price(bag)>+d.cost)note='当前选购金额超出这档预算，请先减掉几件。';
    else{budget=+d.cost;note='本次模拟预算为 '+budget+' 元。'}
   }else if(d.group!=null)group=+d.group;
   else if(d.clear!=null){bag={};note='购物袋已清空。'}
   else if(d.brew!=null){bag.hot=(bag.hot||0)+1;note='保温瓶已装好，现有热饮 '+bag.hot+' 份。'}
   else if(d.quick!=null){bag=seasonalKit(budget);note='已按当前预算配齐一套，可以自由增减。'}
   else{
    const k=d.more||d.less;bag[k]=(bag[k]||0)+(d.more?1:-1);
    note=k==='hot'?'村口炉火烧热的水，装进保温瓶随行。山上不生火。':gear[k][0]+' × '+bag[k]+'　·　'+gear[k][3]
   }
   paintShop(d.group!=null?0:top,el.getAttribute('aria-label'))
  });
  if(focus)$('text').querySelector('[aria-label="'+focus+'"]:not(:disabled)')?.focus({preventScroll:true});
  panel.scrollTop=scroll;
 }
 function depart(){
  if(loadMass(bag)>21){note='背包容量 21 kg，请减少一些物品。';paintShop();return}
  const lacking=[];
  if(!bag.food)lacking.push('食物');
  if(!bag.water&&!bag.hot)lacking.push('饮水');
  if(!bag.fleece&&!bag.shell&&!bag.hat)lacking.push('保暖衣物');
  const commit=()=>{
   const next={season:journeySeason,snap:null,log:[],fails:0,run:freshRoll(),budget,kit:{...bag},spent:price(bag)};
   if(start!==null)next.start=start;
   return continueBook(next);
  };
  if(lacking.length){
   showModal('确认出发','背包里还缺东西',`<p>你没带${lacking.join('、')}。这会大幅增加途中失败的可能。出发后不再开放商店。</p>`,[['回去选购',open,'primary'],['仍然出发',commit]],open);
  }else return commit()
 }
 function open(){
  showModal((start===null?'塘口村':'选点 · '+chapters[start][0])+'　/　'+seasonLabel(journeySeason)+'备装','出发前，装好背包','',[['确认出发',depart,'primary'],['返回',back]],back);
  panel.classList.add('shop');paintShop()
 }
 open()
}
function backpack(){
 if(!p||paused||p.result)return;
 if(p.rush?.demo)takeOver(p);
 save();
 function drawBag(note=p.rush?'口粮的体力恢复需要一段时间。打开背包时计时暂停。':'使用物品会立即生效。背包打开时，游戏暂停。'){
  if(p.summer)note='热负荷 '+Math.round(p.sunLoad*100)+'% · '+(p.sunLoad>.48?'停步、补水可缓解。':'穿外套快走更容易出汗。')+' '+note;
  let wear=Object.keys(gear).filter(k=>gear[k][2]===1&&p.bag[k]).map(k=>gear[k][0]+(k==='shell'&&!p.shell?'（已脱）':k==='glasses'&&!p.guard?'（未戴）':''));
  showModal('随身物品　/　'+isHard(),'我的背包',`
  <div class="packstate">${[['health','生命'],['full','饱腹'],['drink','水分'],['heat','保暖'],['stamina','体力']].map(([k,n])=>`<span>${n} <b>${Math.ceil(p[k])}</b></span>`).join('')}</div>
  <button class="massLink" id="loadout">负重 ${kg(packMass(p))}　·　装备与修补　›</button>
  <p class="worn">${wear.join('　·　')||'仅有基础衣物'}　·　跌伤 ${p.hurt} 次</p>
  <div class="gearTop"><span>气量 ${p.fuel}%</span><span>雪面暴露 ${Math.round(p.uv)}%</span>${p.bag.glasses?'<button id="wearShades">'+(p.guard?'摘雪镜':'戴雪镜')+'</button>':'<span>未带雪镜</span>'}</div>
  <div class="goodsUse">${Object.entries(gear).filter(([k,v])=>v[2]>1&&k!=='gas').map(([k,[name,cost,n,info,id]])=>`<button data-use="${k}" ${p.bag[k]?'':'disabled'}><span class="art">${glyph(id)}</span><span>${name} × ${p.bag[k]||0}<small>${p.rush&&k==='food'?'饱腹 +48，逐渐恢复体力 +42':info}</small></span><i>${p.bag[k]?'使用':'空'}</i></button>`).join('')}</div>
  <p class="packmsg" role="status">${note}</p>`,[['收起背包',resume,'primary'],...(!lesson||lesson==='base'?[['扎营休整',()=>{resume();camp()}]]:[])],resume);
  panel.classList.add('bagPanel');
  $('loadout').onclick=()=>gearDesk(()=>drawBag());
  if($('wearShades'))$('wearShades').onclick=()=>{p.guard=!p.guard;save();drawBag(p.guard?'已戴好雪镜。防护无法立刻消除已经出现的症状。':'已收起雪镜。')};
  panel.querySelectorAll('[data-use]').forEach(el=>el.onclick=()=>{
   const y=panel.scrollTop,msg=useItem(p,el.dataset.use);save();updateHud();drawBag(msg);panel.scrollTop=y;
  })
 }
 drawBag()
}
