'use strict';
// All distances, clocks and status values belong to this fictional scenario.
class Mission {
 constructor(geo,hard,notify=()=>{},random=Math.random){
  this.g=geo;this.hard=hard;this.tell=notify; this.seed=random()*6.28;
  this.t=0;this.z=0;this.x=geo.trail(0);this.y=geo.ground(this.x,0)+1.65;this.yaw=.32;this.pitch=-.115;
  this.heat=100;this.stamina=100;this.steady=100;this.batt=hard?70:91;this.patient=100;
  this.distance=0;this.stage=0;this.furthest=0;this.wet=0;this.uses=hard?1:2;
  this.hurt=0;this.panic=0;this.speed=0;this.caution=false;this.shell=false;this.lamp=false;
  this.spent=false;this.scanned=hard?7:14;this.cool=0;this.hold=0;this.phase=0;this.noLook=false;
  this.gust=0;this.wait=0;this.bag=false;this.snow=0;this.misses=0;this.result='';this.seen=new Set();
  this.posX=0;this.rest=0;this.frozen=0;this.rad=0;this.storm=0;this.alert='';this.injuryCd=0;this.reported=false;this.delay=0;
  this.minAir=99;this.maxWind=0;this.calmUntil=0;this.checkin=false;this.warnings=[];this.fall=0;this.timeOffTrail=0;this.params();this.objectives();
 }
 once(id,message){if(!this.seen.has(id)){this.seen.add(id);this.tell(message,6);}}
 get clock(){let m=Math.floor(14*60+30+this.t*1.72);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
 get elapsed(){return Math.floor(this.t*1.72/60)+' 小时 '+Math.floor(this.t*1.72%60)+' 分'}
 get zone(){return this.z<48?'高山草甸':this.z<102?'乱石海':this.z<149?'暴露刃脊':this.z<174?'风雪陡坡':'冰斗湖畔'}
 get target(){
  const zs=this.stage===0?46:this.stage===1?128:this.stage===2?187:187;
  const offset=this.stage===0?-1.05:this.stage===1?1.47:-1.42;
  return {x:this.g.trail(zs)+offset,z:zs};
 }
 get needsCheck(){return this.stage===5&&!this.checkin&&this.wait<=10}
 get acts(){if(this.needsCheck)return '回应电台';return ['检查背包','核对线索','查看伤员','呼叫增援','展开防风帐','发出接应信号'][this.stage]}
 objectives(){
  const target=this.target;
  this.d=Math.hypot(target.x-this.x,target.z-this.z);
  this.near=this.d<(this.stage===1?4.8:4.05);
  this.mission=['寻找橙色背包','寻找刃脊上的木架','寻找失联者','向指挥部报告','为伤员遮风保暖','等候增援'][this.stage];
  this.hint=['搜寻草甸上的遗留物','寻找系红布的三脚架，注意阵风','搜寻湖岸石块旁的红衣人影','报告伤情和位置，申请医疗支援','留在伤员身边，使用救援装备','不要离开伤员'][this.stage];
  if(this.stage===5)this.hint=this.needsCheck?'收到电台呼叫，请回应':this.wait>0?'等待 '+Math.ceil(this.wait)+' 秒 · 可缓慢挪步':'增援已到附近，发出信号';
  else if(this.stage<3&&this.scanned<=0&&!this.near&&this.batt>=7&&this.cool<=0)this.hint+=' · 可定位';
  if(!this.near&&this.stage>=3)this.hint='你离伤员太远了，回到他身边';
  if(this.near&&this.stage<3)this.hint='已接近目标，请互动';
  this.canAct=this.near&&(this.stage<5||this.needsCheck||this.wait<=0);
 }
 params(){
  const clip=x=>Math.max(0,Math.min(1,x)),S=x=>{x=clip(x);return x*x*(3-2*x)};
  const f=Math.max(this.furthest,this.z),t=this.t,h=this.hard?1:0;
  let advancing=Math.max(t*(1+.18*h),f*.67);
  this.storm=S((advancing-11)/51);
  this.dark=Math.max(S((t*(1+.13*h)-76)/78),S((f-122)/76)*.77);
  this.rain=S((advancing-11)/13)*(1-S((advancing-40)/16));
  this.flakes=S((advancing-34)/23);
  this.snow=.82*S((advancing-50)/57);
  this.knife=this.z>100&&this.z<149;
  this.stones=this.z>47&&this.z<158;
  this.bias=Math.sin(t*.382+this.seed)+Math.sin(t*.134+2.6)*.47;
  let pulse=Math.sin(t*.78+this.seed*.8)+.22*Math.sin(t*1.87+this.z*.03);
  this.gust=S((pulse-.17)*1.28)*this.storm;
  this.air=Math.round(6-this.storm*11-this.dark*6-this.flakes*2-3*h);
  this.wind=5+this.storm*(7+2*h+this.bias*2.3)+this.gust*(9+2*h)+(this.knife?3:0);
  const bank=S((Math.sin(t*.139+1.7)+Math.sin(t*.38)*.42+.33)*.72);
  this.fog=this.storm*(.022+bank*(.055+h*.027))+this.gust*.021;
  this.minAir=Math.min(this.minAir,this.air);this.maxWind=Math.max(this.maxWind,this.wind);
  const cleared=t<this.calmUntil;
  if(cleared)this.fog*=.32;
  this.blizzard=!cleared&&this.storm>.52&&bank>.7;
  this.delta=this.x-this.g.trail(this.z);
  const ridge=7+3*Math.sin(this.z*.058+1.02)+2*Math.cos(this.z*.133);
  const margin=this.z>165&&this.z<210&&this.delta>0?3.4:Math.max(4.25,ridge+1.3);
  this.edge=margin-(margin-2.55)*S((this.z-98)/10)*S((150-this.z)/10);
  this.exposed=Math.abs(this.delta)>this.edge-.59;
 }
 end(code){if(!this.result)this.result=code}
 feedback(message){this.warnings.push(message)}
 action(name){
  if(this.result)return;
  switch(name){
   case 'shell':
    if(this.shell){this.tell('防水外层已穿好。衣服一旦湿透，仍会继续散热。');return}
    this.shell=true;this.tell(this.wet>.35?'防水外层已穿好，内层已经潮湿。':'已穿上防水外层。注意控制速度，减少汗湿。');break;
   case 'brace':this.caution=!this.caution;this.tell(this.caution?'稳步开启 · 减速，降低侧风影响':'已恢复正常步速');break;
   case 'gel':
    if(!this.uses){this.tell('补给已用完，停下恢复体力');return}
    if(this.stamina>87){this.tell('当前体力充足，先保留补给');return}
    this.stamina=Math.min(100,this.stamina+47);this.uses--;this.spent=false;this.tell('补给已使用，体力有所恢复');break;
   case 'lamp':
    if(this.batt<=0){this.tell('电量耗尽，无法开启头灯');return}
    this.lamp=!this.lamp;this.tell(this.lamp?'头灯开启 · 与定位设备共用电源':'头灯已关闭');break;
   case 'scan':
    if(this.cool>0||this.scanned>1){this.tell('定位参考仍在更新');return}
    if(this.batt<7){this.tell('电量不足，无法读取定位');return}
    this.batt-=7;this.cool=10;this.scanned=this.hard?4.5:7.5;this.tell('收到搜索区方位 · 距离为模拟直线距离');break;
  }
 }
 choose(correct){
  if(this.result||!this.canAct)return;
  if(this.stage===5&&!this.needsCheck){this.end('safe');return}
  if(!correct){
   this.misses++;this.stamina=Math.max(0,this.stamina-12);this.heat-=7;
   this.patient=Math.max(0,this.patient-10);this.delay+=5;this.feedback(this.clock+'　'+['险些独自追踪脚印','险些在大雾中直冲陡坡','没有及时辨认失温征兆','医疗支援请求被耽搁','误判了失温后的保暖方式','差点离开伤员寻找队友'][this.stage]+'，队友介入纠正。');
   this.tell('队友制止了这次操作，重新评估耗费了时间。',5);
   if(this.patient<=0){this.end('late');return}
   if(this.heat<=0){this.heat=0;this.end('cold');return}
  }
  if(this.stage===0){
   this.stage=1;this.bag=true;this.scanned=9;
   this.tell('确认背包。到刃脊的三脚架旁核对线索，沿途还有几面单杆红旗。',7);
  }else if(this.stage===1){
   this.stage=2;this.scanned=8;this.calmUntil=this.t+8;
   this.tell('同组队员在湖边听见微弱回应，注意雪地里的红色衣物。',7);
  }else if(this.stage===2){
   this.stage=3;this.tell('伤员仍有呼吸，说话含混，疑似失温。立即请求医疗支援。',6);
  }else if(this.stage===3){
   this.stage=4;this.reported=true;
   if(this.batt<6){this.delay+=13;this.feedback('电量过低，队友使用备用电台转报，接应延迟。');this.tell('备用电台完成转报，增援延迟。立即展开防风帐。',6)}
   else{this.batt-=6;this.tell('指挥部确认收到位置和伤情。就地遮风，减少热量流失。',6)}
  }else if(this.stage===4){
   this.stage=5;this.wait=(this.hard?25:19)+this.delay;this.tell('已搭好防风帐，用干燥装备包裹伤员并隔开冷地面。等待接应。',6);
  }else if(this.needsCheck){
   this.checkin=true;
   if(!correct)this.wait+=7;
   this.tell('接应组收到。继续看护伤员，听到通知后再发出信号。',5);
  }
  this.objectives();
 }
 tick(dt,forward,side,run){
  if(this.result)return;
  this.t+=dt;this.params();
  const clamp=(v,n=100)=>Math.max(0,Math.min(n,v));
  this.cool=Math.max(0,this.cool-dt);this.scanned=Math.max(0,this.scanned-dt);
  this.injuryCd=Math.max(0,this.injuryCd-dt);
  let motion=Math.min(1,Math.hypot(forward,side)),fast=run&&!this.caution&&!this.spent&&motion>.2;
  let safe=this.stage===5&&this.near;
  if(safe)fast=false;
  let speed=(fast?3.66:this.caution?1.28:2.16)*(this.stones?.84:1)*(this.z>123&&this.z<148?.86:1)*(this.spent?.4:1)*(this.hurt?.74:1)*(this.heat<26?.8:1);
  let loss=this.knifeslip=0;
  if(this.stones&&fast)loss+=24;
  if(this.stones&&!this.caution)loss+=this.hard?4:1.8;
  if(this.gust>.24&&!this.caution)loss+=this.gust*(this.knife?25:12);
  if(this.stamina<22&&!this.caution)loss+=9;
  if(this.exposed)loss+=this.caution?4:19;
  if(this.dark>.63&&!this.lamp&&this.stones)loss+=5;
  this.steady=clamp(this.steady+dt*((motion<.1?22:this.caution?12:6)-loss*motion));
  let drift=(this.knife?.86:.43)*this.bias*this.gust*(this.hard?1.36:1)*(this.caution?.19:1)*(motion>.1?1.2:safe?0:.08);
  if(safe){speed=.14;drift=0}
  if(this.steady<1){
   this.steady=43;this.hurt++;this.injuryCd=3;this.heat-=5;this.stamina=clamp(this.stamina-23);
   this.feedback(this.clock+'　'+this.zone+'失去平衡，跌伤后行走更慢。');
   this.tell('滑倒受伤。停下恢复平衡，开启稳步再移动。',5);
   if(this.hurt>=2){this.end('injury');return}
  }
  if(this.injuryCd>1.9)speed=0;
  let dz=(Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side)*speed*dt;
  let dx=((Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side)*speed+drift)*dt;
  if(safe){
   const q=this.target;
   if(Math.hypot(this.x+dx-q.x,this.z+dz-q.z)>=4.05)dx=dz=0;
  }
  const px=this.x,pz=this.z,before=this.g.ground(this.x,this.z);
  this.z=Math.min(267,Math.max(-9,this.z+dz));this.x=this.g.moveX(this.x+dx,this.z);
  if(Math.abs(this.x-this.g.trail(this.z))>this.edge+.31){
   this.timeOffTrail+=dt;
   if(this.timeOffTrail>.95||Math.abs(this.x-this.g.trail(this.z))>this.edge+1.6){
    const drop=this.g.ground(this.g.trail(this.z),this.z)-this.g.ground(this.x,this.z);
    this.end(this.knife||drop>1.5?'fall':'lost');return
   }
  }else this.timeOffTrail=0;
  this.furthest=Math.max(this.furthest,this.z);
  this.distance+=Math.hypot(dx,dz);this.speed=safe&&dt>0?Math.hypot(dx,dz)/dt:motion*speed;
  let floor=this.g.ground(this.x,this.z);
  const travelled=Math.hypot(this.x-px,this.z-pz);
  if(typeof ridgeSteps!=='undefined')ridgeSteps.travel(this,motion>0?travelled:0,dt,(floor-before)/Math.max(.01,travelled));
  this.y+=(floor+1.64-(this.caution?.19:0)-this.y)*Math.min(1,dt*10);
  const slope=clamp((floor-before)/dt,1.5);
  const h=this.hard;
  let drain=(fast?8.2:this.caution?.56:.95)+(this.stones?.32:0)+slope*.85+this.wind*.013;
  this.stamina=clamp(this.stamina+dt*((motion<.1?6.3:0)-motion*drain*(h?1.27:1)));
  if(this.stamina<=.2)this.spent=true;
  if(this.stamina>=22)this.spent=false;
  if(this.spent)this.once('fatigue','高海拔下体力耗尽，视野收窄。停止移动，让呼吸平复。');
  this.wet=clamp(this.wet+dt*((this.shell?.0008:.028)*(this.rain+.27*this.flakes)+(fast?.006:0)-(safe?.004:0)),1);
  const cold=.026+(.14*this.storm+.13*this.dark+.012*(this.wind-5))*(this.shell?.70:1.33)+this.wet*.42;
  this.heat=clamp(this.heat-dt*cold*(safe?.22:1)*(h?1.28:1));
  if(this.heat<=0){this.end('cold');return}
  this.patient=clamp(this.patient-dt*(h?.385:.288)*(safe?.24:1));
  if(this.patient<=0){this.end('late');return}
  this.batt=clamp(this.batt-dt*(.064+.075*this.dark+(this.lamp?.45:0)));
  if(this.batt<=0){this.lamp=false;this.once('battery','电量耗尽，头灯和定位失效。');}
  if(safe){
   if(!this.needsCheck)this.wait=Math.max(0,this.wait-dt);
   if(this.needsCheck)this.once('check','电台呼叫，接应组需要了解伤员情况。');
   if(this.wait===0)this.once('ready','增援到达附近。请发出接应信号。');
  }
  this.objectives();
  if(this.t>9&&!this.shell)this.once('coat','山风转冷。下雨之前穿好防水外套，防止内层湿透。');
  if(this.rain>.4)this.once('rain','雨势突然加大，山脊上几乎没有遮挡。手机已无信号。');
  if(this.z>49)this.once('talus','进入石海。奔跑会迅速失去平衡，停下或切换稳步。');
  if(this.flakes>.6)this.once('ice','雨转雪，碎石表面结冰。队内定位和头灯共用有限电量。');
  if(this.z>91)this.once('wind','前方刃脊变窄。稳步能减少侧移，强阵风时可以停下。');
  if(this.z>153)this.once('slope','下坡进入湖区。不要冲下碎石坡，留意剩余救援时间。');
  if(this.dark>.39)this.once('lamp','夜色压低能见度。可以打开头灯，注意电量。');
  if(this.patient<25)this.once('window','接应时间所剩不多，伤员的状况还在恶化。');
  if(this.heat<35)this.once('cold','寒冷让手开始发抖，动作变慢。低温和湿衣会让情况继续恶化。');
  if(this.stage<3&&this.d<6&&!this.near)this.once('goal'+this.stage,'目标就在附近。再靠近一点，等互动按钮出现。');
  this.alert=this.exposed?(this.knife?'山脊边缘 · 退回稳定地面':'远离队伍 · 立即返回'):this.injuryCd>0?'跌伤 · 移动受限':this.spent?'体力耗尽 · 停下休息':this.steady<32?'脚下打滑 · 立刻停步':this.stage>=3&&!this.near?'已离开伤员 · 请返回':this.heat<22?'严重失温风险':this.wet>.53&&!this.shell?'衣物湿透 · 穿上防水外套':this.knife&&this.gust>.52?'强侧风 · 注意站稳':this.blizzard&&!safe?'白茫天气 · 能见度骤降':'';
 }
}
