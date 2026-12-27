'use strict';
// A separate random stream keeps the physical incidents and the terrain unchanged.
function beginSolo(a,prior){
 const roll=randSource(a.eventSeed^0x3c93e8ea);
 a.stress=prior?.stress??(a.high?16:6);
 a.peakStress=a.stress;a.recentTales=(prior?.recentTales||[]).slice(-3);
 a.breatheAt=prior?.breatheAt||0;
 a.taleAt=a.i>0&&a.i<18&&roll()<(a.high?.59:.36)?38+roll()*137:0;
 a.taleDraw=roll();a.afterTale=prior?.afterTale||null;
}
function tension(a,n){
 a.stress=limit(a.stress+n,100);a.peakStress=Math.max(a.peakStress,a.stress)
}
function mindState(a){
 return a.stress>=80?'惊惶':a.stress>=55?'紧张':a.stress>=30?'警觉':'平静'
}
function moodFactors(a){
 const parts=[];
 if(a.dark>.47)parts.push(a.lamp?'入夜':'黑暗');
 if(a.out>.1||a.fog>.012)parts.push('视野受限');
 if(a.wind>13)parts.push('强风');
 if(a.heat<42||a.wet>.55)parts.push('湿冷');
 if(Math.min(a.stamina,a.full,a.drink)<25)parts.push('疲惫');
 if(a.health<62)parts.push('伤势');
 if(a.episode||a.bull)parts.push('险情');
 return parts
}
function moodTick(a,dt){
 const risk=a.dark*(a.lamp?.16:.46)+limit(a.fog*24+a.out)*.41+limit((a.wind-10)/15)*.28+
   limit((45-a.heat)/40)*.38+a.wet*.13+limit((28-Math.min(a.stamina,a.drink,a.full))/26)*.36+
   limit((65-a.health)/55)*.23+(a.episode?.56:0)+(a.bull?.95:0);
 const calm=(a.speed<.1?.59:a.caution?.36:.19)+(a.stress>83?.16:0);
 const before=a.stress;
 tension(a,dt*(risk*(a.hard?1.12:1)-calm));
 if(before<70&&a.stress>=70&&!a.warned){
  a.warned=true;a.tell(a.rush?'风里听得见自己的心跳。':'心跳越来越快。暂停后可调整呼吸，或稳步行进。',4)
 }
}
function entry(a,title,desc,detail=''){
 a.records.push({clock:a.clock,type:'solo',title,desc,detail,loss:0,weather:a.weather,stress:Math.round(a.stress)})
}
function settleMind(a){
 if(a.stress<10||a.breatheAt>a.elapsed||a.drink<=2||a.episode||a.bull||a.exposed)return false;
 const before=a.stress;
 a.minuteShift+=4;a.drink-=2;a.breatheAt=a.elapsed+42;
 tension(a,-23);a.auto=false;a.climate();
 entry(a,'调整呼吸','停留 4 分钟','压力 −'+Math.round(before-a.stress)+' · 水分 −2');
 return true
}
// Choice data describe resource changes; delayed consequences run on simulation time.
const tales={
 echo:['背后的第二串脚步','你停住。碎石又响了两下，随后只剩风声。这一路只有你一个人。',[
  ['停下听一会儿','一块小石子从鞋边滚下去。原来那声回响来自脚下。',{stress:-17,minutes:4}],
  ['加快脚步甩开它','你越走越急，呼吸声盖住了风。',{stress:10,stamina:-10},['脚步声又响了。你这才发现它和自己同拍。',{steady:-14,stress:5}]]]],
 ribbon:['褪色的红布','树杈上有一条旧布，末端已经磨白。布条下面有两行朝不同方向的脚印。',[
  ['花电量核对旧记录','屏幕里的旧照片和这里完全不同。',{batt:-5,stress:-12}],
  ['跟着较深的脚印试探','脚印消失在乱石里。',{minutes:6,stress:7},['风把一截褪色的红布吹得翻了个面。',{stamina:-14,stress:9}]],
  ['不追脚印，慢下来','你把注意力放回脚下。',{minutes:3,stress:-4}]]],
 tarp:['遗落的天幕','一角旧天幕在风里拍打。下面压着半张沾湿的纸，上面只剩一句「今天等不到了」。',[
  ['停留，读完背面的字','「山还在，明年也不来了。」最后几笔已经洇开。',{minutes:7,heat:-4,stress:-16}],
  ['走开，不再回头','拍打声断了，纸上的那句话却留了下来。',{stress:6}]]],
 light:['雾里的微光','远处断断续续亮起一点白光。你不知道那是反射，还是有人也看见了你。',[
  ['用头灯回应','雾中亮点跟着你的手一起晃动。原来是反光片。',{batt:-7,stress:-12}],
  ['站住等它再亮','风把雾撕开了一道口子。',{minutes:5,heat:-3},['那点光贴在旧背包上，周围空无一人。',{stress:-7}]],
  ['向亮点赶去','几步后白光就从视野里消失了。',{stamina:-12,steady:-16,stress:11}]]],
 zip:['拉链卡住了','半截布料挂在断杆上。你下意识拉紧外层，拉链却咬住了袖口。',[
  ['摘下手套慢慢解开','布料一点点退了出来。指尖已经发麻。',{minutes:5,heat:-4,stress:-8}],
  ['先用手攥住缺口','你腾不出手，步子乱了。',{steady:-8},['一阵风掀开衣襟，寒意贴上了后背。',{heat:-9,stress:8}]]]],
 last:['未发出的消息','旧手机下压着一张纸，上面写着「傍晚就到」。你自己的手机上，也有一句相同的草稿。',[
  ['删掉时间，记下现在的状态','写下「我累了」的时候，你终于允许自己停了一会儿。',{minutes:3,batt:-2,stress:-19}],
  ['关屏，继续赶时间','你有些着急，急促的脚步带乱了呼吸。',{stress:9,stamina:-7}]]],
 shadow:['石脊上的人影','余光里有个人影抬起手。再看时，它又和岩石连在一起。',[
  ['挪半步，换个角度看','岩缝里卡着一截弯曲的枯木。',{minutes:2,stress:-11}],
  ['盯着它等回应','你一直没等到第二个动作。',{minutes:7,heat:-5,stress:8}]]]
};
function drawTale(a){
 const options=['echo','tarp','last',...(a.shell?['zip']:[]),...(a.rock||a.high?['shadow']:['ribbon']),
  ...(a.dark>.28||a.fog>.009||a.stress>55?['light','echo']:['ribbon'])].filter(k=>!a.recentTales.includes(k));
 return options[Math.floor(a.taleDraw*options.length)]||'echo'
}
const costs={stress:'压力',heat:'保暖',minutes:'耗时',batt:'电量',stamina:'体力',steady:'平衡'};
function changeStats(a,stats){
 const summary=[];
 for(const [k,n] of Object.entries(stats)){
  const prev=a[k];
  if(k==='minutes'){a.minuteShift+=n;summary.push(n+' 分钟');continue}
  if(k==='stress')tension(a,n);
  else a[k]=limit(a[k]+n,100);
  const delta=Math.round(a[k]-prev);
  if(delta)summary.push(costs[k]+(delta>0?' +':' −')+Math.abs(delta)+(k==='batt'?'%':''))
 }
 if(a.batt<1)a.lamp=false;
 if(stats.minutes)a.climate();
 return summary.join(' · ')
}
function decide(a,k,j){
 const [title,,choices]=tales[k],[label,reply,changes,later]=choices[j];
 if(a.batt<-(changes.batt||0))return null;
 const result=changeStats(a,changes);
 a.taleAt=0;a.recentTales=[...a.recentTales,k].slice(-3);
 if(later)a.afterTale={title,at:a.elapsed+12,later};
 entry(a,title,label,result);
 return {reply,result}
}
function followUp(a){
 const q=a.afterTale;
 if(!q||a.elapsed<q.at)return;
 a.afterTale=null;
 const [msg,stats]=q.later,detail=changeStats(a,stats);
 entry(a,q.title+' · 余波',msg,detail);
 return msg+' '+detail
}

// The emergency branch is a local simulation on a copy. Never send anything.
function startSearch(a){
 const risk=limit(.1+limit(a.fog*29+a.out)*.28+a.dark*.17+a.storm*.26+limit(a.wind/22)*.19);
 const dice=randSource(a.eventSeed^0x475a11);
 return {dial:50,band:12+Math.floor(dice()*77),risk,locked:false,
  round:0,minutes:0,progress:0,heat:Math.ceil(a.heat),batt:Math.floor(a.batt),patch:a.bag.patch||0,
  stamina:Math.floor(a.stamina),wet:a.wet,stress:Math.round(a.stress),exposure:a.shell?.83:1,day:a.day,
  start:a.clock,log:[],phase:dice()*6.28,end:''}
}
function searchWeather(q){return limit(q.risk+.21*Math.sin(q.phase+q.round*1.17))}
function strength(q){return Math.round(100*limit(1-Math.abs(q.dial-q.band)/34))}
function searchActions(q){
 return [
  ['send',q.locked?'回传信号':'发送模拟信号',q.locked?4:8,'电量'],
  ['flash','亮灯示意',3,'电量'],
  ['call','出声回应',8,'体力'],
  ['warm','用暖包等待',1,'暖包'],
  ['wait','安静等待',0,'']
 ]
}
function searchTurn(q,key){
 const choice=searchActions(q).find(t=>t[0]===key);
 if(!choice||q.end)return false;
 const [,label,cost]=choice,battery=key==='send'||key==='flash',weather=searchWeather(q);
 if(battery&&q.batt<cost||key==='warm'&&!q.patch||key==='call'&&q.stamina<cost)return false;
 const heat=q.heat,prev=q.progress;
 let gain=0,mins=10,desc='';
 if(battery)q.batt-=cost;
 if(key==='send'){
  const power=strength(q);
  if(power>=72){gain=q.locked?33:39;q.locked=true;desc='收到回执，搜索范围缩小'}
  else{gain=power>=40?10:2;desc='回执断续，信号未锁定'}
  mins=6
 }else if(key==='flash'){
  gain=weather>.68?7:q.locked?28:18;desc=weather>.68?'灯光被风雪遮住':'光点穿透了薄雾'
 }else if(key==='call'){
  q.stamina-=cost;gain=Math.round((q.locked?25:20)-weather*10);desc=weather>.68?'风吹散了声音':'远处有哨声传来'
 }else if(key==='warm'){
  q.patch--;q.heat=limit(q.heat+28,100);gain=q.locked?13:5;desc='手指恢复了知觉'
 }else{
  mins=15;gain=q.locked?18:6;q.stamina=limit(q.stamina+9,100);desc=q.locked?'对方正在靠近':'仍没有清晰的回应'
 }
 q.heat=limit(q.heat-Math.ceil((.28+weather*.62+.34*q.wet)*mins*q.exposure),100);
 q.minutes+=mins;q.round++;q.progress=limit(q.progress+gain,100);
 (q.trace??=[]).push([q.minutes,label,q.progress,q.heat,q.batt,q.stamina]);
 q.log.push({title:label,clock:'+'+q.minutes+' 分',desc,detail:'搜索 +'+(q.progress-prev)+'% · 保暖 '+(q.heat-heat>0?'+':'')+(q.heat-heat)+(battery?' · 电量 −'+cost+'%':'')});
 if(q.heat<=0)q.end='cold';
 else if(q.progress>=100)q.end=q.locked?'found':'heard';
 else if(q.minutes>=110||q.round>=12)q.end=q.locked?'suspended':'silent';
 else if(q.locked){q.band=limit(q.band+Math.round(13*Math.sin(q.round*2.7+q.phase)),94);q.band=Math.max(q.band,6)}
 return true
}
