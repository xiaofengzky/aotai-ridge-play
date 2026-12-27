'use strict';
const pct=v=>Math.round(v*100)+'%';
const meters=v=>v.toFixed(1)+' m/s';
function gearDesk(back,message='',inside=false){
 const burden=packMass(p),chips=Object.keys(kitNames).filter(k=>k==='tent'||p.bag[k]);
 const stash=localPack(p);
 const repairs=chips.map(k=>{
  const n=p.condition[k],low=n<35;
  return `<div class="fixRow"><b>${kitNames[k]}</b><span><i style="width:${n}%;background:${low?'#ff905d':'#91cdb4'}"></i></span><em>${Math.round(n)}%</em><button data-mend="${k}" ${p.parts&&n<99.5?'':'disabled'}>修补</button></div>`
 }).join('');
 const list=['water','hot','food','cell','patch','aid'].filter(k=>p.bag[k]).map(k=>`<button data-drop="${k}">${gear[k][0]} × ${p.bag[k]}<small>暂放 1 份 · −${masses[k]} kg</small></button>`).join('');
 const info=stash?Object.keys(stash.bag).map(k=>gear[k][0]+' × '+stash.bag[k]).join('　'):'';
 showModal('装备管理　/　修补材料 '+p.parts+' 份','负重 '+kg(burden),`
 <div class="gearDesk">
 <p>基础装备 5.1 kg　·　湿衣与冰层 +${kg(p.wet*.85+p.rime*1.6)}<br>${burden>14?'负重过高，步速降低，体力消耗增加。':'当前负重不影响步速。'} 每次修补恢复 45% 耐久。</p>
 ${repairs}
 <p class="shelterNote" role="status">${message||'鞋底磨损会减弱抓地力，外套破损会增加淋湿和失温速度。'}</p>
 ${inside?'':`<h4>暂存物资</h4><p>当前区域可原路取回。离开本段后，暂存物资将丢失。</p>
 <div class="stashList">${list}</div>${info?'<p>'+info+'</p><button id="takeBack" class="massLink">取回此处物资</button>':''}`}
 </div>`,[[inside?'返回营地':'返回',back,'primary']],back);
 const refresh=msg=>{save();updateHud();gearDesk(back,msg,inside)};
 panel.querySelectorAll('[data-mend]').forEach(b=>b.onclick=()=>refresh(mend(p,b.dataset.mend)));
 panel.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>refresh(stow(p,b.dataset.drop)));
 if($('takeBack'))$('takeBack').onclick=()=>refresh(retrieve(p))
}
// A local, camera-relative relief drawing generated from the same ground samples
// as the footprint test. No coordinates, path or real topographic information.
function groundChart(a,site){
 const g=a.g,ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),n=31,m=17;
 const levels=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const dx=(i-15.5)*.53,dz=(8.5-j)*.53;
  const x=a.x+dx*ca+dz*sa,z=a.z+dz*ca-dx*sa;
  levels.push(g.soleHeight(x,z)+g.rockRise(x,z))
 }
 let strokes='',walls='';
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const l=i+j*(n+1),v=[levels[l],levels[l+1],levels[l+n+2],levels[l+n+1]];
  const X=i*12,Y=j*12,lo=Math.min(...v),hi=Math.max(...v);
  if(hi-lo>1.16)walls+='M'+X+' '+Y+'h12v12h-12z';
  for(let b=Math.ceil(lo*2);b<=Math.floor(hi*2);b++){
   const h=b/2,u=[0,1,1,0,0],w=[0,0,1,1,0];
   let pts=[];
   for(let r=0;r<4;r++){
    const a=v[r],c=v[(r+1)%4];
    if((a<h)===(c<h))continue;
    const f=(h-a)/(c-a);
    pts.push((X+12*mix(u[r],u[r+1],f)).toFixed(1)+' '+(Y+12*mix(w[r],w[r+1],f)).toFixed(1))
   }
   if(pts.length>=2)strokes+='M'+pts[0]+'L'+pts[1];
   if(pts.length===4)strokes+='M'+pts[2]+'L'+pts[3];
  }
 }
 const angle=Math.round(wrap(a.windAngle-a.yaw)*180/Math.PI);
 const color=site.reason?'#ffa080':'#9ff1ce';
 return `<svg class="slopeMap" viewBox="0 0 372 204" aria-label="视线前方朝上，箭头指示来风吹向帐篷">
 <path d="${walls}" fill="#13272b"/><path d="${strokes}" stroke="#9dceb7" stroke-opacity=".39" fill="none" stroke-width="1.15"/>
 <circle cx="186" cy="102" r="78" fill="#091c22" fill-opacity=".42" stroke="#a1ccc6" stroke-opacity=".52" stroke-dasharray="2 5"/>
 <circle cx="186" cy="102" r="52" fill="none" stroke="#c7eae3" stroke-opacity=".27"/>
 <g transform="translate(186 102) rotate(${angle})" fill="none" stroke="#ffcd91" stroke-linecap="round">
 <path d="M0 -94V-49M-7 -56L0 -48L7 -56" stroke-width="3.5"/>
 <path d="M-12 -83V-65M12 -83V-65" stroke-width="2"/></g>
 <g transform="translate(186 102) rotate(${45*site.turn})" stroke="${color}" stroke-width="1.7" stroke-linejoin="round">
 ${site.brace?'<path d="M-25 -33L25 33M25 -33L-25 33" stroke-dasharray="3 3"/>':''}
 <path d="M-15 -19L0 -26L15 -19V19L0 26L-15 19Z" fill="#184747"/>
 <path d="M0 -26V26L-15 19V-19Z" fill="${color}" fill-opacity=".56"/>
 <path d="M-15 -19L15 19M-15 19L15 -19" stroke-width="1" fill="none"/></g>
 <g font-size="14" font-family="sans-serif" stroke="none"><text x="13" y="22" fill="#dfefea">视线前方 ↑</text>
 <text x="13" y="190" fill="#ffcd91">来风方向</text><text x="359" y="190" fill="#d2e0dc" text-anchor="end">模拟地形</text></g></svg>`
}
function surveyPanel(turn=0,brace=false){
 const q=survey(p,turn,brace),risk=q.reason?'blockedSite':q.ratio>.75?'windWarning':'openSite';
 const state=q.reason|| (q.ratio>.75?'阵风可能损坏帐篷':'此处可以立帐');
 const close=()=>{save();updateHud();resume()};
 const raise=()=>{
  if(q.reason)return;
  const fail=pitchTent(p,turn,brace);
  if(fail){surveyPanel(turn,brace);return}
  save();updateHud();campPanel('已'+(brace?'加固风绳':'立起帐篷')+'，体力 −'+(brace?8:3)+'。休整期间风向会变。')
 };
 showModal('模拟营位　/　'+p.info[0],'勘察营地',`
 <div class="surveyView ${risk}">
  <div class="terrainReview">${groundChart(p,q)}
   <div class="weatherRead"><span>山脊风 <b>${meters(p.wind)}</b></span><span>遮挡 <b>${pct(q.shadow)}</b></span><span>营位风 <b>${meters(q.wind)}</b></span><span>坡度 <b>${Math.round(q.slope)}°</b></span><span>地表高差 <b>${q.span.toFixed(2)} m</b></span></div>
  </div>
  <div class="tension"><b>${state}</b><span>风压 ${pct(q.ratio)}</span></div>
  <div class="tensionBar"><i style="width:${pct(limit(q.ratio))}"></i></div>
  <div class="campTools"><button id="turnTent">${glyph('tent')}转动 45°</button><button id="tieTent" aria-pressed="${brace}">${brace?'✓ 已加固':'加固风绳'} · 体力 −5</button></div>
  <p class="surveyHint">${q.block?'可旋转帐篷重新检查占地，或收起帐篷换个位置。':q.wind>=21?'风太大，加固也无法立帐。换个位置再勘察。':q.ratio>=1?'迎风面太大或遮挡太少。转一转帐篷，或去别处勘察。':'风向和遮挡会影响受力。立帐消耗 3 点体力，休整时若遇强阵风，帐篷可能受损。'}</p>
  <button class="fixLink" id="preFix">帐篷耐久 ${Math.round(p.condition.tent)}%　·　检查装备 ›</button>
 </div>`,[[q.reason?'暂时无法立帐':'立帐 · 体力 −'+(brace?8:3),raise,'primary'],['换个位置',close]],close);
 panel.classList.add('campPanel');
 $('options').firstElementChild.disabled=!!q.reason;
 $('turnTent').onclick=()=>surveyPanel((turn+1)%4,brace);
 $('tieTent').onclick=()=>surveyPanel(turn,!brace);
 $('preFix').onclick=()=>gearDesk(()=>surveyPanel(turn,brace),'',true)
}
function tentWindow(){
 const q=p.campHistory;
 return `<div class="flysheet" style="--gust:${(2.6-limit(q.peak/22)*2).toFixed(1)}s">
 <canvas id="campSky" width="760" height="214"></canvas>
 <svg viewBox="0 0 760 214" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <linearGradient id="flyFold"><stop stop-color="#492516"/><stop offset=".45" stop-color="#cf5928"/><stop offset=".78" stop-color="#f99742"/><stop offset="1" stop-color="#9f391d"/></linearGradient>
 <linearGradient id="flyFloor" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#46565c"/><stop offset="1" stop-color="#0d1c23"/></linearGradient>
 <g id="leaf">
 <path fill="url(#flyFold)" d="M0 0H380V6C276 22 221 68 157 204L0 214Z"/>
 <path fill="#421e1b" opacity=".5" d="M0 145L199 123L0 159M0 26L259 47L0 17M81 214L183 142L94 214M38 0L217 90L30 0"/>
 <path fill="none" stroke="#311f20" stroke-width="15" d="M380 6Q238 23 154 211M-5 64L202 115"/>
 <path fill="none" stroke="#ebc590" stroke-width="2" stroke-dasharray="4 4" d="M380 5Q238 22 153 210"/>
 <path d="M200 99L212 108L194 132L185 125Z" fill="#423329" stroke="#dcc9ac" stroke-width="2"/>
 </g></defs>
 <g class="canopy"><use href="#leaf"/><use href="#leaf" transform="translate(760 0) scale(-1 1)"/></g>
 <path fill="url(#flyFloor)" d="M0 176Q170 208 380 185Q570 195 760 174V214H0Z"/>
 <path fill="none" stroke="#151a1b" stroke-width="5" d="M0 176Q170 208 380 185Q570 195 760 174"/>
 </svg>
 <div>阵风峰值 ${meters(q.peak)}　·　帐篷 ${Math.round(p.condition.tent)}%</div></div>`
}
function throughDoor(){
 const canvas=$('campSky');if(!canvas)return;
 draw();
 const src=ridgeDisplay.source(),w=src.width,h=src.height;
 const crop=Math.min(h,w*.47);
 canvas.getContext('2d').drawImage(src,0,(h-crop)*.48,w,crop,0,0,760,214);
}
