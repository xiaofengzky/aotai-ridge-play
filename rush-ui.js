'use strict';
function rushIntro(back=home,previous=null){
 if(loading)return;
 let light=previous?.light??true;
 const kitChoice=(isLight,title,detail)=>`<button data-kit="${isLight?'light':'warm'}" aria-pressed="${isLight===light}">
 <span>${glyph(isLight?'pack':'coat')}<b>${title}</b> ${kg(loadMass(rushKit(isLight)))}</span><small>${detail}</small></button>`;
 const launchRun=(same=false,demo=false)=>{
  if(loading)return;
  lesson='rush';detour=null;
  book={log:[],fails:0,start:rushStart,run:same?previous.seed:freshRoll(),kit:rushKit(light),rush:{light,demo,last:same?previous:null}};
  launch(rushStart)
 };
 showModal('特别篇　/　冬季独行　·　'+(hard?'极寒':'严酷'),'长夜速穿',`
 <div class="rushIntro">
 <div class="rushArt">
  <div><span>16:48　·　日落前</span><b>天黑前，我还想着赶时间。</b></div>
  <div class="rushRange"><span>东跑马梁</span><i></i><span>拔仙台</span><i></i><span>大爷海</span></div>
 </div>
 <p>你已经走了大半天。再往前，三段山脊连成一夜。快走时汗水浸透内层，一停步，风就从后背钻进来。</p>
 <div class="rushKits">${kitChoice(true,'轻装','步子轻，口粮少，头灯只有一块电池。')}${kitChoice(false,'保暖','多带抓绒、热饮和备用电池。上坡更费力。')}</div>
 <div class="rushKeys"><span>${glyph('sprint')} 提速 <kbd>Q</kbd></span><span>${glyph('feet')} 稳步 <kbd>空格</kbd></span><span>${glyph('flash')} 头灯 <kbd>L</kbd></span></div>
 <p>出发后自动行进。点「看示范」观察虚构角色如何分配体力，途中点「接手」就能自己走。</p>
 <small>约 6–10 分钟，不占用主线存档。时间与身体数据均为虚构。禁止擅自穿越鳌太线。</small></div>`,
 [[previous?'重走同一场风雪':'开始速穿',()=>launchRun(!!previous),'primary'],['看示范',()=>launchRun(!!previous,true)],...(previous?[['换一场风雪',()=>launchRun()]]:[['返回',back]])],back);
 panel.classList.add('rushPanel');
 const kits=panel.querySelectorAll('[data-kit]');
 kits.forEach(b=>b.onclick=()=>{
  light=b.dataset.kit==='light';
  kits.forEach(x=>x.setAttribute('aria-pressed',String(b===x)))
 })
}
function rushHud(){
 const q=p.rush,bar=$('rushGauge'),key=$('scan');
 bar.hidden=!q;
 if(!q){
  if(key.classList.contains('rushKey')){key.classList.remove('rushKey');icon('scan','signal')}
  return
 }
 if(!key.classList.contains('rushKey')){key.classList.add('rushKey');icon('scan','sprint')}
 const fast=q.fast||q.pace;
 key.classList.toggle('on',fast);key.setAttribute('aria-pressed',String(fast));
 hudText('scan',q.demo?'接手':fast?'收步':'提速');key.title=q.demo?'接手行走 Q':'切换疾行与常速 Q';
 const state=p.canShuffle?'挪步':p.speed<.09?'停步':p.caution?'稳步':q.fast?'疾行':q.paceLock?'缓行':'常速';

 set('hint',p.weather+' · '+state+(p.rime>.22?' · 结冰':''));
 set('rushTime',timeLabel(p.elapsed));
 set('rushHeart',Math.round(q.hr));
 set('rushLegs','疲劳 '+Math.round(q.legs));
 bar.classList.toggle('strained',q.hr>160);
 $('weatherEye').hidden=!p.blind&&p.uv<20;
}
function rushReadings(a){
 const q=a.rush;
 return `<div class="afterNums"><span>模拟心率<b>${Math.round(q.hr)}</b></span><span>腿部疲劳<b>${Math.round(q.legs)}</b></span><span>衣物湿度<b>${Math.round(a.wet*100)}%</b></span><span>负重<b>${kg(packMass(a))}</b></span></div>`
}
function pauseRush(){
 const q=p.rush;
 showModal('长夜速穿　/　'+p.clock+'　·　'+(q.light?'轻装':'保暖'),p.info[0]+' · 已暂停',`
 ${rushReadings(p)}${mindStrip(p)}
 <p>已用 ${timeLabel(p.elapsed)}，其中疾行 ${timeLabel(q.timeFast)}，停步 ${timeLabel(q.rest)}。被迫降速 ${q.stops} 次。</p>
 <p>${q.demo?'示范中可以拖动视角。点「接手」或按 Q 后，角色会保留当前步速，交由你控制。':'点「提速」切换疾行，再点「收步」恢复常速。「稳步」能缩短步幅。按 G 或点「停步」可以驻足，计时和风雪仍会继续。'}</p>
 <p class="notice">这是独立演练。中止后保留本次复盘，主线进度不变。</p>`,
 [[q.demo?'继续示范':'继续速穿',resume,'primary'],['中止并复盘',()=>{p.finish('withdraw');finishRush()}],['返回开场',home]],resume);
 panel.classList.add('fieldPanel')
}
function finishRush(){
 active=false;staging=null;spare=null;audioChange();
 const q=p.rush,prior=book.rush.last;
 const completed=!p.result,withdraw=p.result==='withdraw';
 const reason={fall:'滑出坡缘',hurt:'再次滑倒，无法前行',cold:'保暖耗尽',injury:'伤势过重',dry:'水分耗尽',hunger:'饱腹耗尽',time:'暴露时间过长'};
 const title=completed?'湖面出现在眼前':withdraw?'你停下了计时':reason[p.result]||'速穿中止';
 const segments=[...book.log.map(r=>r.used),p.t];
 const result={seed:p.run,demo:q.demo,light:q.light,seconds:p.elapsed,hp:p.health,heat:Math.ceil(p.heat),segments,completed,zone:p.i,z:p.z};
 const advice=q.afterCold>6?'湿衣在风里额外消耗了约 '+Math.round(q.afterCold)+' 点保暖。':q.over>12?'有 '+Math.round(q.over)+' 秒处于高负荷，短暂停步也没能立刻消除疲劳。':'停下计时，回看天气、步速和身体状态怎样一起变化。';
 entry(p,'长夜速穿',timeLabel(p.elapsed)+' · '+(q.light?'轻装':'保暖'),'心率峰值 '+Math.round(q.peak)+' · 被迫降速 '+q.stops+' 次');
 const report=reportFor(completed?'rush':withdraw?'withdraw':'fail',p,{title,advice});
 const saved=keepReport(report);
 const diff=n=>n===0?'持平':(n<0?'快 ':'慢 ')+timeLabel(Math.abs(n));
 const compare=prior?(completed&&prior.completed?'全程比上次'+diff(Math.round(p.elapsed-prior.seconds))+'，剩余生命 '+prior.hp+' → '+p.health+'，保暖 '+prior.heat+' → '+result.heat+'。':
 '上次'+(prior.demo?'示范 · ':'')+(prior.light?'轻装':'保暖')+'，'+timeLabel(prior.seconds)+' 在'+chapters[prior.zone][0]+(prior.completed?'走完。':'中止。')):'';
 const rows=segments.map((s,i)=>{
  const whole=completed||i<segments.length-1;
  const other=prior&&(prior.completed||i<prior.segments.length-1)&&whole;
  return `<div><span>${chapters[i+rushStart][0]}${whole?'':' · 中止'}</span><b>${timeLabel(s)}</b><span>${other?diff(Math.round(s-prior.segments[i])):''}</span></div>`
 }).join('');
 function show(){
  showModal('长夜速穿　/　'+(q.demo?'示范 · ':q.taken?'接手 · ':'')+(q.light?'轻装':'保暖')+'　·　'+p.clock,title,`
   <div class="rushScore"><b>${timeLabel(p.elapsed)}</b><span>疾行 ${timeLabel(q.timeFast)}<br>停步 ${timeLabel(q.rest)}</span><span>心率峰值 ${Math.round(q.peak)}<br>被迫降速 ${q.stops} 次</span></div>
   <div class="rushSplits">${rows}</div>
   ${compare?'<p class="notice">'+compare+'</p>':''}
   <p>生命 ${p.health}　保暖 ${result.heat}　疲劳 ${Math.round(q.legs)}</p>
   <p>${advice}</p>
   <small>${saved?'已记入本机历史复盘。':'浏览器存储不足，请在离开前查看回放。'}禁止擅自穿越鳌太线。</small>`,
   [['事故还原',()=>openReplay(report.replay,show,title),'primary'],['换装备重试',()=>rushIntro(show,result)],['详细复盘',()=>reportPage(report,show)],['返回开场',home]],home);
  panel.classList.add('rushPanel')
 }
 show()
}
