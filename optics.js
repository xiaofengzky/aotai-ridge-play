'use strict';
// Shared by the main journey and the short rescue scenario.
// The geometry pass only writes surface tint, material and depth. Apply
// weather and surface detail once per *visible* pixel in the second pass.
const mountainShaders=(()=>{
const header=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 lens;
uniform mat3 basis;
uniform vec3 eye;
uniform sampler2D detailMap;
`;
const meshVS=header+`
layout(location=0) in vec3 position;
layout(location=1) in vec4 tint;
out vec3 color;
flat out float material;
out vec3 pos;
void main(){
 gl_Position=vec4(position.xy/lens,position.z-.13,position.z);
 color=tint.rgb;
 material=tint.a;
 pos=eye+basis*position;
}`;
const meshFS=header+`
in vec3 color;
flat in float material;
in vec3 pos;
out vec4 frag;
float noiseAt(vec2 p){
 return texelFetch(detailMap,ivec2(floor(p))&511,0).r;
}
void main(){
 if(abs(material*255.-7.)<.1&&gl_FragCoord.w>.022){
  vec2 uv=pos.xy+pos.zz*vec2(.67,.33);
  float cut=.57*noiseAt(uv*vec2(12,21))+.43*noiseAt(uv*vec2(4,6));
  if(cut<.362)discard;
 }
 frag=vec4(color,material);
}`;
const lightVS=header+`
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const lightFS=header+`
in vec2 uv;
out vec4 frag;
uniform sampler2D surface,depthMap,horizon,letters,river;
uniform vec3 marker,notice,belt,water;
uniform vec4 climate,sun,groundState,cloudBank;
uniform vec2 soil;
uniform vec4 hoof[3],sole[32];
uniform vec2 tread[32];
const vec3 lightDir=vec3(.47,.55,.69);
#define area int(belt.x)
#define forest belt.y
#define stone belt.z
#define rain water.x
#define flood water.y
#define crossing water.z
#define fog climate.x
#define cloud climate.y
#define night climate.z
#define snow climate.w
#define lamp sun.x
#define wind sun.y
#define t sun.z
#define twilight sun.w
#define ice groundState.x
#define nSteps int(groundState.y)
#define nShadows int(groundState.z)
#define seam groundState.w
float sat(float a){return clamp(a,0.,1.);}
float sm(float a){return smoothstep(0.,1.,a);}
float sq(float a){return a*a;}
vec4 dataAt(vec2 a){return texelFetch(detailMap,ivec2(floor(a))&511,0);}
float hash(vec2 a){return dataAt(a).r;}
float ns(vec2 a){
 vec2 f=fract(a);
 return texture(detailMap,(floor(a)+smoothstep(0.,1.,f)+.5)/512.).r;
}
float tx(vec2 a){return texture(detailMap,(a+.5)/512.).g*255.-128.;}
vec3 sky(vec3 ray){
 float h=ray.y/max(.0001,length(ray.xz));
 float angle=atan(ray.x,ray.z)*.1591549431+.5;
 if(area==10){angle+=.130859375;h=h*1.13+.014;}
 vec2 uvSky=vec2(angle,(1.08-h)*.51020408);
 vec3 col=texture(horizon,uvSky).rgb;
 // A small, bounded contrast correction for distant ridge silhouettes.
 vec3 edges=textureOffset(horizon,uvSky,ivec2(1,0)).rgb+textureOffset(horizon,uvSky,ivec2(-1,0)).rgb+
            textureOffset(horizon,uvSky,ivec2(0,1)).rgb+textureOffset(horizon,uvSky,ivec2(0,-1)).rgb;
 col+=clamp((4.*col-edges)*.14,vec3(-.036),vec3(.036));
 // Stronger aerial perspective on clear ridges. Preserve edges in the panorama.
 float clearDay=(1.-cloud)*(1.-night)*(1.-twilight)*sat(1.-fog*28.);
 float hills=sm((.38-h)*2.9)*sm((.85-col.b)*4.);
 if(area>=0)col=mix(col,vec3(.305,.489,.655),hills*clearDay*(.18+soil.y*.18));
 return mix(255.*col,vec3(60,115,160),sm((h-1.)*1.8));
}
float footprint(vec2 p){
 float best=0.;
 for(int i=0;i<nSteps;i++){
  vec4 s=sole[i];
  vec2 d=p-s.xy;
  if(max(abs(d.x),abs(d.y))>.28)continue;
  float a=dot(d,s.zw)*5.4;
  float b=(d.x*s.w-d.y*s.z)*11.+.098*tread[i].y*a;
  float r=a*a+sq(b*(1.04-.19*a+.30*sm(1.-abs(a+.19)*5.)));
  float printDepth=tread[i].x*(sm((1.01-r)*5.)*(1.08+.15*sin(21.*a+abs(b)*3.3)+.1*b)-.22*sm((1.45-r)*3.8));
  if(abs(printDepth)>abs(best))best=printDepth;
 }
 return best;
}
vec3 dust(vec3 c,vec2 p,float dist,bool wall,bool rock){
 float lee=(ns(p*vec2(1.12,1.43))-.5)*.42;
 float drift=(ns(p*vec2(4.6,5.2))-.5)*.216+lee+tx(p*vec2(26,29))*.0046+tx(p*vec2(61,58))*.0025;
 float amount=snow*(wall?.32:rock?.98:1.28);
 float cover=sm(.46+(amount+drift-.37)*1.95)*sat(amount*4.4);
 float shine=tx(p*vec2(13,15))*.27+tx(p*vec2(103,97))*.37*sat(1.-dist*.049);
 vec3 white=mix(vec3(113,144,182),vec3(250,250,245),sat(.28+c.g*.0043+shine*.0031+lee*.13));
 if(!wall&&nSteps>0&&dist<24.&&cover>.01)white-=vec3(91,76,60)*footprint(p);
 return mix(c,white+shine,cover);
}
float shadowAt(vec2 p){
 float occ=0.;
 for(int i=0;i<nShadows;i++){
  vec4 m=hoof[i];vec2 d=p-m.xy;
  float edge=sq(dot(d,m.zw)*.74)+sq((d.y*m.z-d.x*m.w)*1.49);
  occ=max(occ,.26*sm((1.-edge)*1.33)+.34*sm((.73-edge)*2.6));
 }
 return 1.-occ;
}
float bank(float z){
 float i=clamp(z*2.,0.,510.);
 int j=int(i);
 return mix(texelFetch(river,ivec2(j,0),0).r,texelFetch(river,ivec2(j+1,0),0).r,fract(i));
}
float rings(vec2 p){
 vec2 v=p*2.25;
 if(hash(v.yx+vec2(33,7))>rain*.65)return 0.;
 float r=fract(t*2.17+hash(v)*13.9);
 return (1.-r)*sm(1.-abs(length(fract(v)-.5)-r*.49)*26.);
}
vec3 stream(vec3 ray,vec2 p,float d){
 float x=p.x,z=p.y;
 bool lake=area==15||area<0;
 float flow=area==1?-1.:1.;
 float current=lake?0.:(1.12+flood*1.18+rain*.28)*flow;
 float q=z-t*current,u=x,foam=0.,shore=0.;
 if(area==1||area==17||area==20){
  float rel=x-bank(z);
  u=rel+.14*sin(1.86*z+rel*2.)+.26*cos(z*.68);
  int k=int(floor((z-36.)/7.+.5));
  float swirl=0.;
  if(k>=0&&k<24){
   float along=(z-36.-float(k)*7.)*flow,across=abs(x-texelFetch(river,ivec2(k,0),0).b);
   float r=.38+hash(vec2(19,k))*.44;
   swirl=sm(1.26-abs(across-r*.71-.21*along)*2.15)*sm((along+.95)*1.8)*sm((3.6-along)*.48);
  }
  shore=sm((3.53-rel)*1.56)+sm((rel-7.7)*.64);
  int j=clamp(int(z*2.),2,509);
  float rapids=sat((texelFetch(river,ivec2(j-2,0),0).g-texelFetch(river,ivec2(j+2,0),0).g)*flow*1.45);
  foam=.04+.22*rapids+.56*swirl+.26*shore+flood*sm(1.2-abs(z-crossing)*.105)*.19;
 }
 float a=ns(vec2(u*2.1+sin(z*.87)*.45,q*1.13)),b=ns(vec2(u*5.-t*.28,q*2.65+a*1.71));
 float ripple=sin(z*16.+u*2.95+a*8.4+t*(lake?2.4:-current*11.));
 float crest=.54*(a-.5)+.46*(b-.5)+.12*ripple;
 float rip=(.047+wind*.002)*(lake?.69:1.7)*crest;
 float grain=tx(vec2(u*22.,q*35.))*.006*sat(1.-d*.04);
 vec3 reflected=sky(vec3(ray.x+rip*.84,-ray.y+rip+grain*.119,ray.z));
 float fresnel=.09+.59*sq(sat(1.+min(0.,ray.y)*1.09+crest*.27));
 vec3 bed=lake?mix(vec3(6,56,76),vec3(42,114,123),a*.62):mix(vec3(17,65,66),vec3(85,139,123),sat(.41+crest*.63+shore*.18));
 if(!lake)bed=mix(bed,vec3(122,91,55),flood*.81);
 vec3 col=mix(bed,reflected,fresnel*(lake?.93:.56));
 float spark=sm((crest+grain*.51-.247)*8.)*(.21+sat(dot(ray,lightDir))*.49);
 float drops=rain>.05&&d<17.?rings(p):0.;
 return mix(col,vec3(228,241,237),sat(.025+grain*.33+spark+drops*.6+sm((foam+crest*.92+grain-.41)*3.75)*.68));
}
vec3 surge(vec3 c,vec2 p,float off){
 float head=flood*6.38-(2.8-off);
 float a=ns(p*vec2(1.25,3)+t*vec2(2.82,.83));
 float b=ns(p*vec2(3.6,7.73)+a+t*vec2(7.71,1.36));
 float f=sm((4.68-abs(p.y-crossing-.13*off)+a*1.23)*1.85);
 float foam=tx(p*vec2(19,42)+t*vec2(46,9))*.007+tx(p*vec2(31,89)+t*vec2(66,26))*.0072;
 float wave=a*.42+b*.58+foam+.085*sin(dot(p,vec2(6.1,21.5))+18.*t+8.*a+6.*b);
 float bubbles=sm((wave-.71)*5.)+sm((.91-abs(head))*.87)+.68*sm((.88-abs(f-.5))*1.23)*wave;
 return mix(c,mix(mix(vec3(59,50,32),vec3(166,143,108),sat(wave)),vec3(237,233,218),sat(bubbles)),sat(flood*1.9)*sm((head+a*.95-.55)*1.65)*f*.94);
}
vec3 surfaceColor(vec3 c,vec3 a,vec3 ray,float d,int mat,int info){
 bool wall=(info&128)!=0;
 float x=a.x,y=a.y,z=a.z;
 vec2 p=a.xz;
 if(mat==4||mat==5){
  vec2 at=mat==5?vec2((x-notice.x+1.1)*232.72,(notice.y+2.-y)*232.72):vec2((x-marker.x+.32)*200.,(marker.y+1.72-y)*300.);
  vec2 size=mat==5?vec2(512,256):vec2(128,512);
  float alpha=all(greaterThanEqual(at,vec2(0)))&&all(lessThan(at,size))?
    texture(letters,vec2(at.x,at.y+(mat==5?512.:0.))/vec2(512,768)).r:0.;
  return mat==5?mix(vec3(157,39,24),vec3(255,244,209),alpha):mix(vec3(193,185,161),vec3(133,25,15),alpha);
 }
 if(mat==1){
  c=stream(ray,p,d);
  if(flood>.03&&abs(z-crossing)<6.5){
   float off=x-bank(z);
   c=mix(c,surge(c,p,off),sm((4.-off)*.56));
  }
  return c;
 }
 if(d<78.){
  vec2 u=vec2(x+y*.673,z-y*.89);
  if(mat==2&&area==10){
   int plane=info&96;
   u=vec2(plane==32?z+.081*x:x+.109*z,plane==0?z-.077*x:y+.072*(plane==32?x:z));
  }
  float nearWeight=sat(1.-d*.031);
  float v=tx(u*6.)*.35+tx(u*27.)*.58+tx(u*95.)*.76*nearWeight;
  if(mat==2){
   // Fissures follow the face of the boulder, with fine mineral inclusions.
   float vein=tx(vec2(5.*u.x+9.*u.y,4.*u.y+u.x))*.83+tx(u*vec2(52,22))*.55;
   v+=vein+min(0.,vein+9.)*1.68;
   if(d<28.){
    float crack=abs(tx(u*vec2(8,9.3)+vec2(u.y*1.6,0))*.016+sin(dot(u,vec2(2.3,-5.1))+ns(u*2.)*2.3));
    float sand=tx(u*vec2(109,132)+vec2(16.*u.y,0));
    v+=(sand*.54-sm((.103-crack)*10.)*47.)*sat((28.-d)*.12);
    v+=tx(u*vec2(264,233))*sat(1.-d*.134)*.65;
   }
   float moss=sm((tx(u*vec2(4,5))+tx(u*vec2(17,15))*.58-8.)*.072);
   c=mix(c,vec3(123,129,65),moss*.45);
   if(d<16.){
    vec2 facet=u*vec2(19.,26.);
    float ridge=tx(facet+vec2(.41,.63))-tx(facet-vec2(.41,.63));
    float relief=clamp(ridge,-16.,16.)*sat(1.-d/16.)*(1.-snow*.73);
    c+=vec3(1.06,1.,.87)*relief*(.82+rain*.4);
   }
  }else if(mat==0&&area>=0&&d<19.){
   vec2 cell=mat2(122,-32,32,122)*p;
   vec2 chip=dataAt(cell).ba*255.-128.;
   float amount=sat((17.-d)*.097)*(.41+stone*.49);
   if(forest>.5)c*=.89+.36*sat(.22+tx(mat2(3,-2,2,3)*p)*.017+tx(p*vec2(13,12))*.013);
   v+=amount*(chip.x+tx(p*vec2(21,19))*.51+tx(mat2(46,31,-31,46)*p)*.65);
   c+=vec3(1,0,-1)*amount*chip.y;
  }else if(mat==7){
   vec2 leaf=a.xy+vec2(.67,.33)*z;
   float shade=tx(leaf*vec2(17,31));
   c*=max(.46,1.+shade*.019+.55*(hash(leaf*vec2(12,21))-.57));
   v=v*.73+shade*.67;
  }else if(mat==6){
   float fur=tx(vec2((x+z)*207.+y*36.,y*31.));
   v=v*.46+fur*.96+tx(vec2(x-z+.19*y,y)*vec2(310,45))*.48*nearWeight;
  }else if(mat==3)v*=.24*nearWeight;
  c+=vec3(1,.98,.93)*v*sat(1.-d*.013);
 }
 if(soil.y>.5&&(mat==0||mat==7)){
  // Keep the earth ochre. Change only grass and scattered patches of fine scree.
  float grassMask=sm((c.g-c.r+14.)*.065)*sm((c.g-c.b-5.)*.04);
  float patches=.5+.3*sin(z*1.48+x*1.27)+.2*cos(x*3.25-z*.62);
  c*=mix(vec3(1.),vec3(.79,1.12,.78),grassMask*(.91-.3*patches));
  if(mat==0&&d<26.){
   float grit=sm((patches-.62)*5.5)*sat(1.-d*.038);
   c=mix(c,vec3(dot(c,vec3(.29,.59,.12)))*vec3(1.02,1.,.95),grit*.69);
  }
 }
 if(mat==0||mat==2){
  float waterFilm=max(rain,soil.x*.92);
  if(waterFilm>.01){
   float damp=waterFilm*sat(.68+tx(p*vec2(6,4))*.026);
   c*=1.-.21*damp;
   if(!wall&&d<18.)c+=vec3(34,44,54)*damp*sat(1.1+ray.y)*sat(.32+tx(p*vec2(4,6))*.047);
  }
  if(snow>.015)c=dust(c,p,d,wall,mat==2);
  if(nShadows>0&&d<28.)c*=shadowAt(p);
  if((ice>0.||flood>0.)&&d<44.&&(mat==0||(area==10&&!wall))){
   float off=x-bank(z);
   float r=area==10?1.48*ns(p*vec2(.31,.29)):abs(off);
   float n=ns(p*vec2(2.1,3.1));
   if(ice>0.&&r<2.25){
    float glitter=sq(cos(x*6.+z*3.+2.*ns(p*vec2(.86,.75))));
    c=mix(c,mix(vec3(97,135,163),vec3(212,233,242),.15+.48*glitter+.32*n),ice*sm((2.14-r)*1.3)*(.38+n*.46));
   }
   if(flood>0.&&off<4.&&abs(z-crossing)<9.)c=surge(c,p,off);
  }
 }
 return c;
}

// Integrate a shallow bank between the eye and the first visible surface.
// The lower edge drifts across the hills, the upper edge curls against the sky.
vec3 throughCloud(vec3 c,vec3 ray,float dist){
 vec2 axis=cloudBank.xy,sideways=vec2(axis.y,-axis.x);
 float b=cloudBank.z,alignRay=dot(ray.xz,axis);
 float reach=min(132.,dist);
 float tail=b-alignRay*reach;
 float crossDist=(tail*b<0.)?0.:min(abs(b),abs(tail));
 if(crossDist>48.||alignRay*b<0.&&abs(b)>42.)return c;
 float along=abs(alignRay)<.07?reach:clamp(b/alignRay,8.,max(8.,reach));
 vec3 samplePos=eye+ray*along;
 vec2 u=vec2(dot(samplePos.xz,sideways)*.037+t*.031,(samplePos.y-eye.y)*.061-t*.044);
 float eddy=ns(u);
 float mist=eddy*.63+ns(u*2.6+vec2(.03*t,eddy))*.27+ns(u*6.1-t*.016)*.10;
 float height=ray.y*along;
 float feather=sm((44.-crossDist+18.*(mist-.5))*.039);
 float head=sm((34.-height+28.*(mist-.5))*.047);
 float weight=abs(cloudBank.w)*feather*head*sm((reach-7.)*.036);
 vec3 tint=cloudBank.w>0.?vec3(195,211,219):vec3(116,140,161);
 vec3 shade=tint*(.77+.33*mist-.16*sat(height*.048));
 float curtain=ns(vec2(u.x*46.+height*.15-t*.24,u.y*.26+t*.5));
 shade+=vec3(12,17,19)*(curtain-.5)*sat(1.-height*.08);
 return mix(c,shade,.91*weight);
}
void main(){
 vec2 viewPos=uv*2.-1.;
 vec3 ray=basis*vec3(viewPos*lens,1.);
 ivec2 pixel=ivec2(gl_FragCoord.xy);
 float depth=texelFetch(depthMap,pixel,0).r;
 vec3 air=mix(vec3(190,209,215),vec3(161,179,189),cloud);
 vec3 haze=air+vec3(1.19,.45,-.21)*38.*(1.-cloud)*sat(dot(ray,lightDir)*.83-.21);
 float d=.065/max(.00002,1.-depth);
 vec3 c;
 int mat=0;
 if(depth>=1.){
  c=mix(sky(ray),haze,sat(fog*33.));
  if(area==10)c=mix(c,haze,sm((.42-ray.y)*3.)*.41);
 }else{
  vec4 val=texelFetch(surface,pixel,0);
  int info=int(val.a*255.+.5);
  mat=info&7;
  vec3 w=eye+ray*d;
  c=surfaceColor(val.rgb*255.,w,ray,d,mat,info);
  if(area>=0&&d<110.&&cloud<.92&&night<.9){
   // World-space cloud shadows remain anchored when the camera turns.
   vec2 field=(w.xz+w.yy*vec2(.43,.55))*vec2(.043,.028)+t*vec2(.043,.016);
   float gap=sm((ns(field)+.18*ns(field*2.7)-.39)*3.2);
   float direct=(1.-cloud)*(1.-night)*sat((110.-d)*.021);
   c*=1.+(gap-.59)*direct*.155;
   c+=vec3(14.,5.,-6.)*gap*twilight*direct;
  }
  float veil=sat((d-9.)*.00376+.22*sm((eye.y-w.y-12.)*.052)+.17*sm((d-61.)*.015));
  float farSlope=sm((d-24.)*.014)*(1.-cloud)*(1.-night)*(1.-twilight);
  c=mix(c,vec3(88.,127.,156.),farSlope*.21);
  float f=fog*d;
  c=mix(c,haze,1.-(1.-veil)/(1.+f+f*f*.72));
 }
 if(cloudBank.w!=0.&&d>7.)c=throughCloud(c,ray,d);
 c=mix(c,haze,seam*sm((d-5.)*.057));
 if(area>=0&&twilight>.01){
  float glow=sat(dot(normalize(ray),vec3(.61,.16,.775)));
  glow*=glow;glow*=glow;
  c+=vec3(38.,16.,-4.)*glow*glow*twilight*(1.-cloud)*sat((d-5.)*.021);
 }
 float gray=dot(c,vec3(.25,.60,.15));
 c=mix(c,gray*vec3(.68,.79,.89)+vec3(0,4,7),cloud*(mat==3?.29:.84));
 vec2 cone=viewPos*lens+vec2(0.,.057);
 float r=dot(cone,cone);
 float light=lamp*(.53*sm(1.05-1.36*r)+.47*sm(1.-5.3*r))*sat(1.-d*.037);
 c=mix(c,c*vec3(.125,.179,.244)+vec3(0,0,6.2),sat(night*(1.-light*.95)))+vec3(76,64,45)*light;
 if(area>=0&&depth>=1.&&ray.y>.12&&night>.58&&fog<.028&&cloud<.78){
  vec3 n=normalize(ray);
  vec2 pos=97.*n.xz/(n.y+1.);
  vec2 cell=floor(pos);
  float lum=hash(cell);
  if(lum>.946){
   float radius=length(fract(pos)-.14-.72*vec2(hash(cell+vec2(67,0)),hash(cell+vec2(0,35))));
   float star=sm((.112-radius)*11.)*sm((night-.58)*2.4)*sm((n.y-.13)*4.);
   c+=vec3(188,207,235)*star*(1.-cloud)*sat(1.-fog*36.)*(.54+8.*(lum-.946));
  }
 }
 frag=vec4(c*(1.-dot(viewPos,viewPos)*.095)/255.,1.);
}`;
return {meshVS,meshFS,lightVS,lightFS};
})();
