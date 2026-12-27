'use strict';
const stories=[
 ['毛色和牛角','粗壮的前身、上翘的双角和金棕色毛发是线索。鳌山一带曾记录到带幼崽的羚牛群。远远看着，给它们留出空间。'],
 ['红色的面颊','在针叶林下觅食的血雉常结小群活动。红色的脸和腿在潮湿的落叶里一闪而过。'],
 ['岩缝间的圆耳','鼠兔的耳朵短圆，几乎看不见尾巴。高山碎石堆的缝隙给它们提供了藏身处。'],
 ['陡坡上的灰影','斑羚体型比羚牛小，灰褐色皮毛容易融进石壁和阴影。它们能在陡坡间活动。'],
 ['屋檐下的栗色','树麻雀头顶呈栗褐色，脸颊有黑斑。它们喜欢在村舍和农田周围结群活动。']
];
const sights=[
 [0,8,-2.91,1.1,'塘口村碑','村舍和高山菜棚沿着河谷铺开。村口的告示是这趟模拟真正的起点。'],
 [3,195,-5.6,2.3,'白起庙旧影','林线附近低矮的屋顶。这里根据旧地名做意象复原，建筑形态有艺术处理。'],
 [4,119,3.4,5,'鳌山铁塔','格构塔的金属斜撑向上收束，侧面是数块斜置的光伏板，顶端有护栏。'],
 [4,158,-3.81,2.5,'旧导航架','几根歪斜原木交叉绑扎，木架旁堆着石块。旧照片中的三角架和格构铁塔形态迥异。'],
 [4,198,-6.4,2,'药王庙旧影','低矮的石屋立在风口。建筑轮廓作了简化，无法据此判断今天的实际状况。'],
 [12,122,4,1.9,'万仙阵','霜冻、风化使岩块破碎。成群的花岗岩巨石，从不同角度看像一列列身影。'],
 [14,201,-2.3,1.2,'拔仙台','太白山最高处的石碑与岩堆。强风和积雪会改变人对距离的判断。'],
 [15,122,26,-4,'大爷海','这是冰川作用留下的冰斗湖。陕西地矿实测水域约 6200 平方米，模拟中缩小了湖盆。裸岩环岸，远岸蓝色屋顶参考历史照片。'],
 [16,65,-6.4,1.5,'大文公庙','文物普查将文公庙列为遗址。这里参考旧志记载，以石砌墙身、两道低门和铁碑复原。'],
 [17,62,-7.54,2.6,'平安寺','参照县志中三间庙、铁匾的记述，重建灰瓦屋脊、木格门窗与檐廊。配色与细部为模拟。'],
 [18,184,-6,2.1,'南塬村灯火','山风渐息，院子里的灯光透过果树。回到村里才算走完这段虚拟山程。']
];
const fieldKey='qinling.album.1';
let finds={},newFind=false,spotTimers={},observedAt=0;
try{finds=JSON.parse(localStorage.getItem(fieldKey))||{}}catch{}
function record(key){
 if(finds[key])return;
 let snap='';
 try{
  const cv=document.createElement('canvas'),g=cv.getContext('2d');
  const factor=Math.min(scene.width/16,scene.height/9),w=16*factor,h=9*factor;
  const u=key[0]==='a'?engine.wildX():.5,v=key[0]==='a'?engine.wildY():.5;
  const x=limit(scene.width*u-w/2,scene.width-w),y=limit(scene.height*v-h/2,scene.height-h);
  // Leave room in localStorage for all 16 records and the journey save.
  for(const n of [56,40,28]){
   const scale=Math.min(n,Math.max(1,Math.floor(factor)));
   cv.width=16*scale;cv.height=9*scale;
   g.imageSmoothingQuality='high';
   g.drawImage(ridgeDisplay.source(),x,y,w,h,0,0,cv.width,cv.height);
   snap=cv.toDataURL('image/webp',.85);
   if(!snap.startsWith('data:image/webp'))snap=cv.toDataURL('image/jpeg',.84);
   if(snap.length<=116000)break
  }
 }catch{}
 finds[key]={place:p.info[0],clock:p.clock,snap};
 try{localStorage.setItem(fieldKey,JSON.stringify(finds))}catch{finds[key].snap='';try{localStorage.setItem(fieldKey,JSON.stringify(finds))}catch{}}
 newFind=true;$('log').classList.add('dot')
}
function observe(){
 if(lesson||p.out>.3||p.eyes>.5)return;
 const step=Math.min(.18,Math.max(0,p.elapsed-observedAt));observedAt=p.elapsed;
 if(p.species&&!p.passed&&!p.recorded){
  const inFrame=engine.visibleAnimal()>=Math.max(10,engine.probePixels()*.000078);
  p.focus=inFrame?p.focus+step:0;
  if(p.focus>.46){p.recorded=true;record('a'+p.species)}
 }
 for(let i=0;i<sights.length;i++){
  const [region,z,off,h]=sights[i],id='s'+i;
  if(region!==p.i||finds[id])continue;
  let x=engine.trail(z)+off,dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz);
  let rel=wrap(Math.atan2(dx,dz)-p.yaw),dy=h+(region===15?12:engine.ground(x,z))-p.y;
  let ok=dist<(region===15?50:region===4?41:28)&&dist*p.fog<1.96&&engine.sightCount(i)>=Math.max(11,engine.probePixels()*.00015)&&Math.abs(rel)<Math.atan(scene.width*.43/lensLength())&&Math.abs(Math.atan2(dy,dist)-p.pitch)<Math.atan(scene.height*.4/lensLength());
  spotTimers[id]=ok?(spotTimers[id]||0)+step:0;
  if(spotTimers[id]>.62)record(id)
 }
}
function fieldGuide(back=active?pause:endModal,tab=0){
 newFind=false;$('log').classList.remove('dot');
 const repeat=()=>fieldGuide(back,tab);
 let num=Object.keys(finds).filter(k=>k[0]==='a').length;
 let cards=(tab===0?stories:sights).map((s,i)=>{
  const id=tab===0?'a'+(i+1):'s'+i;
  const found=finds[id],title=tab===0?names[i+1]:s[4],body=tab===0?s[1]:s[5];
  if(!found)return `<div class="unseen"><span>◇</span><small>未发现　${two(i+1)}</small></div>`;
  return `<button class="seen" data-id="${i}">${found.snap?'<img alt="" src="'+found.snap+'">':''}<span>${title}<small>${found.place} · ${found.clock}</small></span></button>`
 }).join('');
 let done=nextRegion(book);
 let visited=chapters.map((c,i)=>i>=(book.start??0)&&i<=done?`<button data-ch="${i}" class="${i===done?'current':''}"><b>${two(i+1)}</b><strong>${c[0]}</strong><small>${i===done?'当前位置':'第 '+dayAt(i)+' 日'}</small></button>`:'').join('');
 const items=[['动物',num,stories.length],['地标',Object.keys(finds).filter(k=>k[0]==='s').length,sights.length],['手记',Math.min(19,done+1),19]];
 let actions=[['返回',back,'primary']];
 if(active||book.snap||done)actions.push(['营地笔记',()=>notebook(repeat,'返回图鉴')]);
 if(!active&&(book.snap||book.kit||done))actions.push([isPick(book)?'重新选点':'重新备装',()=>reset(repeat)]);
 if(!active&&done===19&&back!==summary)actions.push(['回顾旅程',summary]);
 showModal('云上秦岭　/　随身记录','山野图鉴',`
 <div class="indexTabs">${items.map(([n,k,t],i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${n}<small>${k} / ${t}</small></button>`).join('')}</div>
 ${tab===2?`<p class="albumcopy">到过的地方会写进手记。点开查看卫星影像、地貌和实景对照。</p><div class="table">${visited}</div>`:`<p class="albumcopy">让视线多停留一会儿。第一次看见的画面会保存在这台设备上。</p><div class="collection">${cards}</div>`}`,actions,back);
 panel.classList.add('journal');
 panel.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>fieldGuide(back,+el.dataset.tab));
 panel.querySelectorAll('[data-ch]').forEach(el=>el.onclick=()=>compare(+el.dataset.ch,repeat));
 panel.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{
  let i=+el.dataset.id,id=tab===0?'a'+(i+1):'s'+i,q=finds[id];
  showModal(items[tab][0]+'图鉴　/　'+two(i+1),tab===0?names[i+1]:sights[i][4],
   `${q.snap?'<img class="photo plate" alt="游戏观察画面" src="'+q.snap+'">':''}<span class="day">初见　${q.place}　·　${q.clock}</span>
   <p>${tab===0?stories[i][1]:sights[i][5]}</p><p class="source">游戏内观察记录，时间、地点与画面均为模拟。</p>`,
   [['返回图鉴',repeat,'primary'],['实景与模拟',()=>about(()=>fieldGuide(back,tab))]],repeat)
 })
}
