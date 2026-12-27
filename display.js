'use strict';
// One resolution policy for both games. A larger frame time must not silently
// turn a user's HD selection back into a low resolution picture.
const ridgeDisplay=(()=>{
 const labels=['流畅','高清','超清'],key='qinling.graphics.8';
 let mode=1,gpu=null,attempted=false,cpu=null,bitmap=null,probeAt=-1,seen=null;
 try{
  const choice=localStorage.getItem(key);
  if(['0','1','2'].includes(choice))mode=Number(choice)
 }catch{}
 function size(w,h,pixelRatio,choice=mode,limit=4194304){
  const cap=Math.min(limit,[485000,2359296,4194304][choice]);
  const scale=Math.min(Math.sqrt(cap/(w*h)),4096/Math.max(w,h),Math.max(1,pixelRatio)*[.88,1.1,1.58][choice]);
  return [Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale))]
 }
 function createRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
  if(!gl)return null;
  const {meshVS,meshFS,lightVS,lightFS}=mountainShaders;
  function program(vs,fs){
   const p=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    gl.attachShader(p,s);gl.deleteShader(s)
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
    const log=gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' ');
    throw Error(log+' '+gl.getProgramInfoLog(p))
   }
   const uniforms={};
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name.replace(/\[0\]$/,'');
    uniforms[name]=gl.getUniformLocation(p,name)
   }
   gl.useProgram(p);
   ['surface','depthMap','detailMap','horizon','letters','river'].forEach((name,i)=>{
    if(uniforms[name]!=null)gl.uniform1i(uniforms[name],i)
   });
   return {p,u:uniforms}
  }
  const mesh=program(meshVS,meshFS),light=program(lightVS,lightFS);
  const frame=gl.createFramebuffer(),vbo=gl.createBuffer(),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
  gl.bindVertexArray(null);gl.disable(gl.DITHER);
  const tex=Array.from({length:6},()=>gl.createTexture());
  function attach(i,w,h,data,format=gl.RGBA8,layout=gl.RGBA,type=gl.UNSIGNED_BYTE){
   const target=gl.TEXTURE_2D;
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(target,tex[i]);
   const filter=i===2||i===3||i===4?gl.LINEAR:gl.NEAREST;
   gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
   gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter);
   gl.texParameteri(target,gl.TEXTURE_WRAP_S,i===2||i===3?gl.REPEAT:gl.CLAMP_TO_EDGE);
   gl.texParameteri(target,gl.TEXTURE_WRAP_T,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE);
   gl.texImage2D(target,0,format,w,h,0,layout,type,data)
  }
  function resize(w,h){
   if(w===canvas.width&&h===canvas.height&&allocated)return;
   canvas.width=w;canvas.height=h;allocated=true;
   if(gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h)throw Error('Unsupported drawing buffer');
   attach(0,w,h,null);
   attach(1,w,h,null,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT);
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex[0],0);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex[1],0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No depth texture');
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h)
  }
  let allocated=false,last=null,revision=-1,capacity=0;
  function materialTextures(g){
   const buf=g.memory.buffer,journey=!!g.letters;
   attach(2,512,512,new Uint8Array(buf,g.detailMap(),512*512*4));
   const w=journey?2560:4096,h=journey?800:1280;
   attach(3,w,h,new Uint8Array(buf,g.backdrop(),w*h*4));
   attach(4,512,768,null,gl.R8,gl.RED);
   if(journey){
    for(const [x,y,start] of [[128,0,0],[512,512,65536]]){
     const rows=x===128?512:256;
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,x,rows,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(buf,g.letters()+start,x*rows))
    }
   }
   attach(5,512,1,journey?new Float32Array(buf,g.riverMap(),2048):null,gl.RGBA32F,gl.RGBA,gl.FLOAT);
   last=g;revision=g.revision();
   if(gl.getError()!==gl.NO_ERROR)throw Error('Surface texture upload failed')
  }
  function draw(g,args){
   const [w,h,focal,,,,,,time,fog,cloud,night,snow,lamp,wind]=args;
   if(last!==g||g.revision()!==revision)materialTextures(g);
   const buf=g.memory.buffer,params=new Float32Array(buf,g.params(),32),n=g.vertices();
   if(n<0||gl.isContextLost())throw Error('Scene unavailable');
   const bind=({p,u})=>{
    gl.useProgram(p);
    gl.uniform2f(u.lens,w*.5/focal,h*.5/focal);
    gl.uniformMatrix3fv(u.basis,false,params.subarray(0,9));
    gl.uniform3fv(u.eye,params.subarray(9,12));
   };
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   bind(mesh);
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
   // Reuse the allocation and upload only the populated prefix.
   if(n*16>capacity){
    capacity=Math.ceil(n*16/262144)*262144;
    gl.bufferData(gl.ARRAY_BUFFER,capacity,gl.DYNAMIC_DRAW)
   }
   if(n)gl.bufferSubData(gl.ARRAY_BUFFER,0,new Uint8Array(buf,g.vertexStream(),n*16));
   gl.drawArrays(gl.TRIANGLES,0,n);
   gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
   bind(light);
   const u=light.u;
   gl.uniform3fv(u.marker,params.subarray(12,15));gl.uniform3fv(u.notice,params.subarray(15,18));
   gl.uniform3fv(u.belt,params.subarray(18,21));gl.uniform3fv(u.water,params.subarray(21,24));
   gl.uniform4fv(u.groundState,params.subarray(24,28));
   gl.uniform4fv(u.cloudBank,params.subarray(28,32));
   gl.uniform2f(u.soil,args[16]||0,args[17]||0);
   gl.uniform4f(u.climate,fog,cloud,night,snow);gl.uniform4f(u.sun,lamp,wind,time,args[15]||0);
   if(params[26])gl.uniform4fv(u.hoof,new Float32Array(buf,g.hoofMap(),12));
   if(params[25]){
    const raw=new Float32Array(buf,g.bootMap(),192);
    for(let i=0;i<params[25];i++){
     boot.set(raw.subarray(i*6,i*6+4),4*i);outline.set(raw.subarray(i*6+4,i*6+6),2*i)
    }
    gl.uniform4fv(u.sole,boot);gl.uniform2fv(u.tread,outline)
   }
   gl.drawArrays(gl.TRIANGLES,0,3);
   if(canvas.style.filter!==scene.style.filter)canvas.style.filter=scene.style.filter
  }
  const boot=new Float32Array(128),outline=new Float32Array(64);
  return {canvas,resize,draw}
 }
 function fallback(e){
  if(e)console.warn('切换为兼容绘制',e);
  if(gpu)gpu.canvas.remove();
  gpu=null;scene.style.opacity='';bitmap=null;
 }
 function setup(){
  if(attempted)return;
  attempted=true;
  const c=document.createElement('canvas');c.id='terrain';c.setAttribute('aria-hidden','true');
  try{
   gpu=createRenderer(c);
   if(!gpu)return;
   scene.after(c);scene.style.opacity='0';
   c.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    if(gpu?.canvas===c){fallback();needsResize=true}
   })
  }catch(e){fallback(e)}
 }
 function resizeCanvas(g){
  setup();
  const [w,h]=size(innerWidth,innerHeight,devicePixelRatio||1,mode,g.screenLimit());
  if(scene.width!==w)scene.width=w;
  if(scene.height!==h)scene.height=h;
  bitmap=null;
  if(gpu)try{gpu.resize(w,h)}catch(e){fallback(e)}
  const f=Math.min(1.6,Math.max(1,devicePixelRatio||1),Math.sqrt(1750000/(innerWidth*innerHeight)));
  fx.width=Math.max(1,Math.floor(innerWidth*f));fx.height=Math.max(1,Math.floor(innerHeight*f));
  needsResize=false;probeAt=-1
 }
 function paintFrame(g,args,roll,canObserve){
  g.soilState?.(args[16]||0,args[17]||0);
  g.roll(roll*Math.PI/180);
  const time=args[8],probe=canObserve&&(g!==seen||time>=probeAt||time<probeAt-.18);
  if(probe){seen=g;probeAt=time+.12}
  if(gpu){
   try{
    g.gpuMode(1,+probe);
    if(g.render(...args)<0)throw Error('Invalid render size');
    gpu.draw(g,args);
    return probe
   }catch(e){fallback(e)}
  }
  g.gpuMode(0,0);
  if(g.render(...args)<0)throw Error('Invalid frame size');
  cpu??=scene.getContext('2d',{alpha:false});
  if(!bitmap||bitmap.data.buffer!==g.memory.buffer)bitmap=new ImageData(new Uint8ClampedArray(g.memory.buffer,g.buffer(),scene.width*scene.height*4),scene.width,scene.height);
  cpu.putImageData(bitmap,0,0);
  return canObserve
 }
 function source(){return gpu?.canvas||scene}
 function controls(){
  const button=$('quality');
  function update(){
   button.textContent=labels[mode];button.title='画质设置';
   button.setAttribute('aria-label','画质设置，当前'+labels[mode])
  }
  button.onclick=()=>{
   if(paused||panel.open)return;
   const current=active?(scene.width+' × '+scene.height+'　·　'+(gpu?'WebGL 2':'兼容绘制')):'主线、演练与风雪搜救共用';
   const options=labels.map((label,i)=>{
    const [w,h]=size(innerWidth,innerHeight,devicePixelRatio||1,i);
    return [label+'　'+w+' × '+h+(mode===i?'　✓':''),()=>{
     mode=i;try{localStorage.setItem(key,String(mode))}catch{}
     update();if(active){resizeCanvas(engine);draw()}
     resume()
    },mode===i?'primary':'secondary']
   });
   options.push(['脚步音量与试听',()=>ridgeSteps.settings(),'secondary']);
   if(typeof toggleImmersion==='function'){
    const lean=$('hud').classList.contains('minimal');
    options.push([lean?'恢复完整界面':'精简界面 · 只显示危急状态和操作',()=>{toggleImmersion();resume()},'secondary'])
   }
   panel.classList.remove('journal','shop','bagPanel','drillPanel','campPanel','atlasPanel');
   modal('画质设置　/　'+current,'画面清晰度','<p>高清适合日常行走。超清能看清更多岩纹、枝叶和动物细节，耗电更高。如果转身时卡顿，可以切换到流畅。</p><p class="notice">下方为当前屏幕的场景渲染分辨率。雾、风雪和雪盲仍会影响视野。</p>',options,resume,true)
  };
  update()
 }
 return {size,resize:resizeCanvas,paint:paintFrame,source,controls};
})();
