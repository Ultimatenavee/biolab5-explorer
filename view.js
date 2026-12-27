/* Biolab 5 — Phase 2 viewer. Positions in metres: X north, Y east, Z up. */
'use strict';
(() => {
const $ = id => document.getElementById(id);
const rad = Math.PI / 180, clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const sum = (a,b) => a.map((v,i)=>v+b[i]), mul = (a,k)=>a.map(v=>v*k), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/Math.max(1e-8,Math.sqrt(dot(a,a))));
const srgb = hex => (hex.match(/../g)||[]).map(h=>{let q=parseInt(h,16)/255;return q>.04045?((q+.055)/1.055)**2.4:q/12.92});
const views=[
 [140.5,110.5,0,15,'สะพานใต้'],[91.5,156.5,-6,-26,'บันไดตะวันตก'],[190.5,118.5,185,12,'บันไดตะวันออก'],
 [40.5,211.5,170,-9,'กรงตะวันตกเฉียงเหนือ'],[239.5,218.5,170,-9,'แอ่งตะวันออกเฉียงเหนือ'],[139.5,210.5,0,-4,'ร่องน้ำเหนือ'],
 [140.5,60.5,180,6,'แดนกักกันใต้'],[48.5,66.5,-53,-8,'ห้องตะวันตกเฉียงใต้'],[238.5,64.5,50,-7,'แอ่งตะวันออกเฉียงใต้'],[152.5,124.5,-42,7,'เครื่องจักร V–01']
];
const walkable=(a,b)=>a>-800&&b>-800&&Math.abs(a-b)<=25;
class Survey {
 constructor(field){this.field=field;this.go(0)}
 cm(x,y){return x>=0&&y>=0&&x<280&&y<280?this.field[Math.floor(x*4)*1120+Math.floor(y*4)]:-1000}
 at(x,y){return this.cm(x,y)*.01}
 land(x,y){
  const z=this.at(x,y);
  if(z<=-8)return false;
  this.x=x;this.y=y;this.z=z;this.eye=z+1.6;this.fly=false;this.pitch=-5;
  return true
 }
 moveGround(dx,dy){
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/.095));
  dx/=steps;dy/=steps;
  for(let j=0;j<steps;j++){
   const {x,y}=this,h=this.cm(x,y),a=this.cm(x+dx,y),b=this.cm(x,y+dy),c=this.cm(x+dx,y+dy);
   const X=walkable(h,a),Y=walkable(h,b);
   if(X&&Y&&walkable(a,c)&&walkable(b,c)){this.x+=dx;this.y+=dy;this.z=c*.01}
   else if(X&&(!Y||Math.abs(dx)>=Math.abs(dy))){this.x+=dx;this.z=a*.01}
   else if(Y){this.y+=dy;this.z=b*.01}
  }
 }
 go(n){let v=views[n];[this.x,this.y,this.yaw,this.pitch]=v;this.z=this.at(this.x,this.y);this.eye=this.z+1.60;this.fly=false;this.station=n}
 toggle(){
  if(!this.fly){this.fly=true;this.last=[this.x,this.y,this.z];return}
  this.fly=false;
  let pick=null,best=1e9;
  for(let i=-15;i<=15;i++)for(let j=-15;j<=15;j++){
   if(i*i+j*j>=best)continue;
   const x=this.x+.25*i,y=this.y+.25*j,z=this.at(x,y);
   if(z> -8){pick=[x,y,z];best=i*i+j*j}
  }
  [this.x,this.y,this.z]=pick||this.last;
  this.eye=this.z+1.60
 }
 look(dx,dy){this.yaw=(this.yaw+dx)%360;this.pitch=clamp(this.pitch+dy,-83.65,83.65)}
 step(f,r,u,fast,slow,dt){
  if(!this.fly)u=0;
  let speed=this.fly?(slow?1.3:fast?17:5.6):(slow?.82:fast?5.3:2.45);
  const ds=clamp(dt,0,.11)*speed/Math.max(1,Math.hypot(f,r,u)),a=this.yaw*rad;
  let dx=(f*Math.sin(a)+r*Math.cos(a))*ds/.9,dy=(f*Math.cos(a)-r*Math.sin(a))*ds/.9;
  if(this.fly){this.eye=clamp(this.eye+u*ds,-8,84);this.x=clamp(this.x+dx,0,279.99);this.y=clamp(this.y+dy,0,279.99);return}
  if(f||r)this.moveGround(dx,dy);
  const target=this.z+1.60;
  this.eye=clamp(this.eye+(target-this.eye)*(1-Math.exp(-18*dt)),target-.22,target+.22)
 }
 camera(){
  const a=rad*this.yaw,p=rad*this.pitch;
  const F=[Math.cos(a)*Math.cos(p),Math.sin(a)*Math.cos(p),Math.sin(p)],R=[-Math.sin(a),Math.cos(a),0],U=cross(F,R);
  return {E:[(this.y-138.5)*.9,(this.x-140.5)*.9,this.eye],R,U,F}
 }
}
async function readHall(){
 const payload=$('worldData');
 let bytes;
 if(payload){
   let data=atob(payload.textContent.trim());payload.remove();
   bytes=new Uint8Array(data.length);
   for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
 }else{
   const result=await fetch('./hall.b5z?v=42f6336291c7',{credentials:'omit'});
   if(!result.ok)throw Error('โหลดข้อมูลโถงไม่สำเร็จ');
   bytes=await result.arrayBuffer();
 }
 if(!window.DecompressionStream)throw Error('โปรดเปิดใน Chrome, Edge หรือ Firefox รุ่นที่รองรับ DecompressionStream');
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 const buffer=await new Response(stream).arrayBuffer(),size=new DataView(buffer).getUint32(0,true);
 const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
 if(manifest.chunks.length!==BUILD.meshes||manifest.triangleCount!==BUILD.triangles||manifest.mapSHA!==BUILD.mapSHA||4+size+manifest.grid+2508800!==buffer.byteLength)throw Error('ข้อมูลแผนที่ไม่สมบูรณ์');
 const field=new Int16Array(buffer.slice(4+size+manifest.grid));
 if(crypto?.subtle){
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',field.buffer)),n=>n.toString(16).padStart(2,'0')).join('');
   if(digest!==BUILD.mapSHA)throw Error('ข้อมูลระดับพื้นเปลี่ยนไป กรุณาโหลดใหม่');
 }
 if(views.some(v=>field[Math.floor(v[0]*4)*1120+Math.floor(v[1]*4)]<=-800))throw Error('จุดสำรวจอยู่นอกทางเดิน');
 const packed=new Uint8Array(buffer,4+size,manifest.grid);
 return {manifest,field,packed};
}
function unpack(b,chunk){
 const t=chunk.t,v=chunk.v,n=chunk.f*3;
 const vertex=new Uint8Array(v*10), idx=new Uint32Array(n);
 for(let k=0;k<10;k++){let p=t+k*v;for(let i=0,j=k;i<v;i++,j+=10)vertex[j]=b[p+i]}
 let q=0;
 for(let j=t+v*10,i=0;i<n;++i,++j){
    q+=b[j]|(b[j+n]<<8)|(b[j+n*2]<<16)|(b[j+n*3]<<24);
    if(q>=v||q<0)throw Error('หาดัชนีโมเดลไม่พบ');
    idx[i]=q;
 }
 return {vertex,idx}
}
function surfaceData(list){
 const metal={0:['4f5158','c0bbb2',.74],1:['36333c','79747b',.72],2:['b37b36','ffc878',.78],3:['905334','dc9e6e',.75],4:['aba197','e0dad2',.76],12:['743620','b55e2e',.49],13:['28665f','62a184',.48],23:['545357','b8b2ae',.69],24:['a5967e','e6dcc2',.37]};
 const solid={5:['484256','716d77'],7:['746870','c4b3ac'],21:['726359','b09d81'],15:['211f24','5c5756'],20:['231e21','494041']};
 const table=[];
 for(const m of list){
  const i=m.id,k=({27:40,28:0,29:1,30:3,31:4,32:5,33:23,34:0,35:12,37:39,38:39})[i]??i;
  let lo=m.color,hi=lo,mode=0,mt=m.metal,glow=i===36?7:m.glow,wear=.92;
  if(metal[k]){
    let h=metal[k];lo=srgb(h[0]);hi=srgb(h[1]);mt=h[2];mode=[13,24].includes(k)?2:1;
    if(i===34)wear=.68;if(i===35){lo=srgb('682e1d');hi=srgb('a95e3e');mt=.53;wear=.8}
  }else if(solid[k]){[lo,hi]=solid[k].map(srgb);mode=3}
  else if(k===39||k===40){[lo,hi]=(k===40?['887566','c0b39e']:['6e6970','afa89e']).map(srgb);mode=4}
  else if(k===25||k===26){[lo,hi]=(k===25?['033931','19bc8e']:['076c63','57ebac']).map(srgb);mode=5}
  else if(glow>0)mode=6;
  table.push(...lo,mode,...hi,mt,m.rough,glow,wear,[27,28,29,30,31,32,33,35,37,38].includes(i)?1:0)
 }
 table.push(.035,.048,.012,7,.245,.242,.064,0,.115,0,0,0);
 return new Float32Array(table)
}

const BUILD={"sha":"42f6336291c71349f49f6265b25570ce553890b9763c19aa714cf4549726f6e9","mapSHA":"cf818738a2a71ec7cd3574a6b40221298e128aca9d2cb25564f4def581c2cdbd","bytes":9628220,"triangles":4247539,"meshes":117,"lights":630,"vertices":5928532,"errorAxisMm":1.171112060546875};
const shader={"wGeom":"#version 300 es\nprecision highp float;\nprecision highp int;\nlayout(location=0)in vec3 pos;\nlayout(location=1)in vec3 norm;\nlayout(location=2)in float material;\nuniform vec3 lo,span,eye,R,U,F;\nuniform vec4 frustum;\nuniform bool orthographic;\nout vec3 P;\nout vec3 N;\nflat out int slot;\nvoid main(){\n P=pos*span+lo;N=norm;slot=int(material+.5);\n vec3 q=P-eye;\n float d=dot(q,F),z0=frustum.z,z1=frustum.w;\n float w=orthographic?1.:d;\n float z=orthographic?(2.*d-z1-z0)/(z1-z0):((z1+z0)*d-2.*z1*z0)/(z1-z0);\n gl_Position=vec4(dot(q,R)/frustum.x,dot(q,U)/frustum.y,z,w);\n}\n","wSurface":"#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler3D;\nin vec3 P;\nin vec3 N;\nflat in int slot;\nlayout(location=0)out vec4 base;\nlayout(location=1)out vec4 detail;\nuniform vec3 eye;\nuniform sampler2D palette;\nuniform sampler3D grain;\nfloat noise3(vec3 p){\n vec3 f=fract(p);\n vec3 k=f*f*(3.-2.*f)-f;\n return textureLod(grain,(p+k+.5)/64.,0.).r;\n}\nfloat fbm(vec3 p){\n return .5+.40*(noise3(p)-.5)+.235*(noise3(p.yzx*2.073+12.73)-.5)+.142*(noise3(p.zxy*4.323+7.912)-.5);\n}\nvec2 octa(vec3 n){\n n/=abs(n.x)+abs(n.y)+abs(n.z);\n vec2 q=n.xy;\n if(n.z<0.)q=(1.-abs(q.yx))*mix(vec2(-1),vec2(1),step(vec2(0.),q));\n return q*.5+.5;\n}\nvoid main(){\n vec4 a0=texelFetch(palette,ivec2(0,slot),0),a1=texelFetch(palette,ivec2(1,slot),0),a2=texelFetch(palette,ivec2(2,slot),0);\n vec3 p=P.yxz,n=normalize(N),V=normalize(eye-P);\n if(dot(V,n)<0.)n=-n;\n float dist=length(eye-P),mode=a0.w,metal=a1.w,rough=a2.x,glow=a2.y,h=0.;\n vec3 low=a0.xyz,high=a1.xyz,color=low;\n float a=fbm(p*.38+vec3(31.07,6.7,13.3));\n float c=fbm(p*5.7+vec3(7.4,8.2,6.41));\n float f=mix(fbm(p*72.),.50,smoothstep(3.5,19.,dist));\n float t=.5+.80*(mix(a,c,.49)-.5);\n vec3 tint=mix(vec3(.0074,.0059,.0086),low,clamp((t-.26)/.225,0.,1.));\n tint=mix(tint,high,clamp((t-.485)/.205,0.,1.));\n if(mode>.5&&mode<2.5){\n   float wash=fbm(p*vec3(2.14,2.37,.23));\n   float ox=1.-smoothstep(mode>1.5?.397:.413,mode>1.5?.451:.469,mix(mix(t,f,.15),wash,.21));\n   ox*=mix(.92,.49,smoothstep(.55,.88,n.z));\n   ox=clamp(ox*a2.z,0.,1.);\n   vec3 rust=mix(vec3(.016,.0086,.011),vec3(.093,.03,.012),clamp((c-.31)/.198,0.,1.));\n   rust=mix(rust,vec3(.327,.136,.048),clamp((c-.508)/.152,0.,1.));\n   color=mix(tint,rust,ox);\n   rough=mix(mix(.32,.58,clamp((f-.32)/.35,0.,1.)),.805,ox);\n   metal=mix(metal,.09,ox);\n   h=(mix(c,f,.48)-ox*.285)*.0031;\n }else if(mode>2.5&&mode<3.5){\n   float mineral=fbm(p*vec3(1.6,1.65,.12)+.31*c);\n   color=mix(tint,low,.27)*(.68+.62*mineral);\n   color*=mix(vec3(.52,.49,.51),vec3(1.),smoothstep(.33,.54,.74*mineral+.26*a));\n   rough=mix(.49,.9,clamp((c-.35)/.30,0.,1.));\n   h=mix(c,f,.5)*.0087;\n }else if(mode>3.5&&mode<4.5){\n   float a3=fbm(p*.82+vec3(3.71,24.,2.3));\n   float wet=1.-smoothstep(.37,.47,mix(a3,c,.2));\n   float x=abs((a+.45*a3+.052*c+.015*f)-.659);\n   float thin=1.-smoothstep(.00032,.0028+min(.006,dist*.00027),x);\n   float crack=thin*(1.-smoothstep(4.,22.,dist))*smoothstep(.43,.60,a3);\n   tint=mix(tint,mix(low,high,.12),.36);\n   color=mix(tint,tint*vec3(.51,.50,.54),wet);\n   color=mix(color,vec3(.024,.018,.023),crack*.76);\n   rough=mix(mix(.44,.84,clamp((c-.29)/.39,0.,1.)),.18,wet);\n   h=mix(mix(c,f,.46)-crack*.21,.5,wet*.94)*.008;\n }else if(mode>4.5&&mode<5.5){\n   float edge=pow(1.-clamp(abs(dot(V,n)),0.,1.),1.7);\n   color=mix(low,high,clamp(.32+edge*.62+(c-.5)*1.85,0.,1.));\n   color=mix(color,vec3(.68,1.,.955),smoothstep(.59,.95,edge));h=c*.007;\n }else if(mode>6.5){\n   vec2 q=p.xy;\n   vec2 warp=vec2(noise3(vec3(q*.83,6.)),noise3(vec3(q*.73,4.)));\n   vec3 bed=vec3(q+.48*warp,1.7);\n   float broad=fbm(bed*.49),lace=noise3(bed*2.31),filmGrain=noise3(bed*12.6);\n   float silt=smoothstep(.32,.66,broad+(lace-.5)*.175+(filmGrain-.5)*.07);\n   float film=smoothstep(.60,.71,broad+(lace-.5)*.24+(filmGrain-.5)*.14);\n   vec2 Q=q+warp*.094;\n   float fade=1.-smoothstep(3.,17.,dist);\n   vec2 slope=vec2(.018,.047)*cos(dot(Q,vec2(5.71,15.6)))+\n              vec2(-.042,.011)*sin(dot(Q,vec2(-24.1,6.4)))+\n              vec2(.009,-.018)*sin(dot(Q,vec2(24.,-46.7))+warp.x*2.8)*fade;\n   vec2 delta=mod(Q+.018*warp.yx,5.7)-2.85;\n   float d=length(delta);\n   slope+=delta/(d+.003)*(.105*cos(d*32.7)*exp(-d*1.83)*fade);\n   slope+=(vec2(noise3(vec3(q*9.4,1.)),noise3(vec3(q*10.2,2.)))-.5)*.078*fade;\n   n=normalize(vec3(-slope.yx,1.));\n   float grazing=pow(clamp(1.-dot(n,V),0.,1.),3.5);\n   color=mix(vec3(.024,.048,.016),vec3(.168,.205,.046),silt);\n   color=mix(color,vec3(.29,.284,.095),film*.58)*(.97-.25*grazing);\n   rough=.125+.074*lace+.135*film+.04*(1.-fade);\n   metal=.015;\n }else if(mode>5.5)color=low*(.86+.28*c);\n if(mode>.5&&mode<4.5)color*=mix(.68,1.07,clamp((f-.30)/.38,0.,1.));\n if(a2.w>.5){\n  float trail=fbm(p*vec3(14.,14.,1.15));\n  float wash=smoothstep(.54,.68,.66*trail+.34*a)*(.08+.34*(1.-abs(n.z)));\n  color=mix(color,color*vec3(.43,.32,.26),wash);\n  rough=mix(rough,.68,wash);h+=trail*.00053;\n }\n vec3 dx=dFdx(P),dy=dFdy(P),ca=cross(dy,n),cb=cross(n,dx);\n float denom=dot(dx,ca);\n vec3 grad=(ca*dFdx(h)+cb*dFdy(h))*sign(denom)/max(abs(denom),.00000001);\n n=normalize(n-grad*(1.-.88*smoothstep(3.,18.,dist))/(1.+length(grad)));\n base=vec4(sqrt(max(color,vec3(.001))),mode>6.5?1.:min(.97,glow/16.));\n detail=vec4(octa(n),clamp(rough,.12,.96),clamp(metal,0.,1.));\n}\n","wScreen":"#version 300 es\nprecision highp float;\nout vec2 uv;\nvoid main(){\n vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));\n uv=q;gl_Position=vec4(q*2.-1.,0.,1.);\n}\n","wTiny":"#version 300 es\nprecision highp float;\nvoid main(){}\n","wBeauty":"#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DShadow;\nprecision highp usampler2D;\nin vec2 uv;\nout vec4 result;\nuniform sampler2D albedoTex,normalTex,zTex,lamps,shapes;\nuniform highp usampler2D tiles;\nuniform highp sampler2DShadow shadows;\nuniform vec3 eye,R,U,F,sunF,sunC;\nuniform vec4 frustum;\nuniform vec2 invRes;\nuniform float atlasPx,torch,strength;\nuniform bool ortho;\nuniform int tier;\nfloat sat(float k){return clamp(k,0.,1.);}\nfloat fourth(float x){float a=x*x;return a*a;}\nfloat linearZ(float d){float f=frustum.w,n=frustum.z;return ortho?mix(n,f,d):(f*n)/(f-d*(f-n));}\nvec3 normalFrom(vec2 e){\n vec2 p=2.*e-1.;vec3 v=vec3(p.xy,1.-abs(p.x)-abs(p.y));\n v.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),v.xy))*sat(-v.z);\n return normalize(v);\n}\nvec3 rayOff(vec2 t){return R*((t.x*2.-1.)*frustum.x)+U*((t.y*2.-1.)*frustum.y);}\nvec3 offset3D(vec2 t,float z){return F*z+rayOff(t)*(ortho?1.:z);}\n    float bump(float x,float center,float width) {\n        float a=sat(1.0-abs(x-center)/width);\n        return a*a*(3.-2.*a);\n    }\n    float integrate(vec3 eye,vec3 ray,float limit,vec3 key,vec3 axis,bool blue)\n    {\n        vec3 L=normalize(axis);\n        vec3 a=eye-key-L*dot(eye-key,L);\n        vec3 b=ray-L*dot(ray,L);\n        float A=max(.000001,dot(b,b));\n        float B=dot(a,b);\n        float C=dot(a,a)-67.24;\n        float disc=B*B-A*C;\n        if (disc<0.)return 0.;\n        float dz=abs(ray.z)<1.e-6?.000001:ray.z;\n        float z0=(2.75-eye.z)/dz;\n        float z1=(41.-eye.z)/dz;\n        float t0=max(max((-B-sqrt(disc))/A,0.),min(z0,z1));\n        float t1=min(min((-B+sqrt(disc))/A,limit),max(z0,z1));\n        if (t0>=t1)return 0.;\n        vec3 F=vec3(-.055,1.,-(L.y-.055*L.x)/L.z);\n        vec3 G=vec3(.845,1.,-(L.y+.845*L.x)/L.z);\n        int count=blue?24:12;\n        float span=(t1-t0)/float(count);\n        float energy=0.;\n        for(int i=0;i<count;i++){\n            float t=t0+(float(i)+.5)*span;\n            vec3 q=eye+ray*t;\n            vec3 side=a+b*t;\n            float h=smoothstep(3.5,9.3,q.z);\n            float fall=1.0-smoothstep(6.6,40.15,q.z);\n            float scale=1.-.0056*q.z;\n            float r2=dot(side,side)/(scale*scale);\n            float base=1.0-smoothstep(0.0,blue?52.5:62.,r2);\n            float weight=(.11+.89*h)*fall*fall*base*base;\n            float u=.50+(dot(q-key,F)+.423)*.064/scale;\n            float v=.50+(dot(q-key,G)+.522)*.0465/scale;\n            float bandA=.17+1.62*bump(u,.37,.059)+1.96*bump(u,.57,.095)+.98*bump(u,.756,.073)+.52*bump(u,.20,.055);\n            float bandB=.38+.81*bump(v,.327,.092)+1.47*bump(v,.487,.063)+1.2*bump(v,.642,.087)+.52*bump(v,.767,.071);\n            float dust=1.+.192*sin(dot(q,vec3(.621,.044,.516))+.43*sin(q.x*.41))+.12*sin(dot(q,vec3(-.24,.953,.21)))+.063*sin(dot(q,vec3(.83,-1.15,.6)));\n            float apertures=blue?(.112+bandA*bandB):(.25+.57*bandA*bandB);\n            energy+=weight*apertures*dust/(1.+.012*t);\n        }\n        float phase=.82+.38*sat(dot(-ray,L));\n        return energy*span*phase;\n    }\nvec3 air(vec3 O,vec3 D,float stop){\n if(ortho||length(O)>164.)return vec3(0.);\n float cool=integrate(O,D,stop,vec3(22.,-29.7,43.),vec3(-.444328,.537119,-.716991),true);\nfloat amber=integrate(O,D,stop,vec3(13.14,24.41,37.3),vec3(-.362549,-.510052,-.780003),false);\nreturn cool*.0035*vec3(.30,.48,1.)+amber*.00124*vec3(1.,.445,.176);\n\n}\nfloat visibility(int k,vec3 world,vec3 n,float ndot){\n vec4 o=texelFetch(shapes,ivec2(0,k),0),f=texelFetch(shapes,ivec2(1,k),0),\n      r=texelFetch(shapes,ivec2(2,k),0),u=texelFetch(shapes,ivec2(3,k),0),rect=texelFetch(shapes,ivec2(4,k),0);\n vec3 v=world-o.xyz; float z=dot(v,f.xyz), invSize=atlasPx/rect.z;\n float size=r.w*(o.w>.5?1.:z);\n if(z<=u.w || z>=f.w)return 1.;\n float stepSize=2.*size*invSize;\n v+=n*clamp(.001+stepSize*.75*(1.-.65*ndot),.002,.115);\n z=dot(v,f.xyz);size=r.w*(o.w>.5?1.:z);\n vec2 st=vec2(dot(v,r.xyz),dot(v,u.xyz))/size;\n float margin=max(abs(st.x),abs(st.y));\n if(margin>=.999)return 1.;\n vec2 t=(st*.5+.5)*rect.z+rect.xy;\n z-=clamp(.001+.52*stepSize,.002,.065);\n float zVal=o.w>.5?(z-u.w)/(f.w-u.w):(f.w/(f.w-u.w))*(1.-u.w/max(.001,z));\n float compare=texture(shadows,vec3(t,zVal));\n if((tier>0 && compare<.9999) || (tier>1&&k<8)){\n   vec2 d=vec2(.66,.34)*atlasPx;\n   compare=compare*.24+.19*(texture(shadows,vec3(t+d,zVal))+texture(shadows,vec3(t-d,zVal))+\n            texture(shadows,vec3(t+vec2(d.y,-d.x),zVal))+texture(shadows,vec3(t+vec2(-d.y,d.x),zVal)));\n }\n return mix(.073+.927*compare,1.,smoothstep(.89,.995,margin));\n}\nfloat ambientOcc(vec3 n,vec3 relative,float z){\n if(ortho||z>63.||tier==0)return 1.;\n float pixels=clamp(.48/(z*frustum.y*invRes.y),4.,58.);\n vec2 d=vec2(.814,.581);\n float occ=0.;\n for(int i=0;i<12;i++){\n   d=mat2(-.73737,.67549,-.67549,-.73737)*d;\n   vec2 coord=uv+invRes*d*(2.+float(i)*pixels*.08333);\n   float z1=linearZ(texture(zTex,coord).r);\n   vec3 v=offset3D(coord,z1)-relative;\n   float len=length(v);\n   occ+=sat((dot(n,v)-.008)/max(.003,len)-.1)*sat(1.-len/1.12);\n }\n return clamp(1.-occ*.175,.38,1.);\n}\nvec3 illuminate(vec3 n,vec3 V,vec3 L,vec3 c,float rough,float metal,float soft){\n float NL=sat(dot(n,L)),NV=max(.025,dot(V,n));\n vec3 H=normalize(V+L);\n float NH=sat(dot(n,H)),HV=sat(dot(V,H));\n float aa=clamp(rough*rough+.45*soft,.028,1.);\n float a2=aa*aa,d=NH*NH*(a2-1.)+1.;\n float D=a2/(3.14159265*d*d+.000004);\n float k=(rough+1.)*(rough+1.)*.125;\n float vis=.25/((NL*(1.-k)+k)*(NV*(1.-k)+k));\n vec3 f0=mix(vec3(.04),c,metal);\n vec3 fres=f0+(1.-f0)*fourth(1.-HV)*(1.-HV);\n vec3 kd=(1.-fres)*(1.-metal);\n return NL*(kd*c*.31831+fres*D*vis);\n}\nvec3 tonemap(vec3 c){\n c=max(vec3(0),c*strength);\n vec3 y=c*(2.51*c+vec3(.03))/(c*(2.43*c+vec3(.59))+vec3(.14));\n return pow(max(vec3(0),y),vec3(.454545));\n}\nvoid main(){\n float dep=texture(zTex,uv).r, z=linearZ(dep);\n vec3 delta=offset3D(uv,z),P=eye+delta;\n vec3 D=ortho?F:normalize(delta);\n float dist=length(delta);\n vec3 bg=vec3(.017,.020,.045)*pow(max(.02,1.-max(0.,D.z)*1.42),3.);\n vec3 fog=air(eye,D,dist);\n if(dep>=.9999999){\n   result=vec4(tonemap(bg+fog),0.);\n   return;\n }\n vec4 base=texture(albedoTex,uv), m=texture(normalTex,uv);\n vec3 c=base.rgb*base.rgb, N=normalFrom(m.xy);\n vec3 V=-D;\n if(dot(N,V)<0.)N=-N;\n bool water=base.a>.99;\n float r=m.b,mt=m.a,glow=water?.07:base.a*16.;\n float alias=min(1.,dist*.017);\n r=mix(r,max(.43,r),alias);\n float ao=ambientOcc(N,delta,z);\n float vz=N.z*.5+.5;\n vec3 light=c*mix(vec3(.055,.039,.041),vec3(.147,.154,.214),vz)*ao;\n vec3 L=-sunF;\n float nl=sat(dot(N,L));\n float shadow=1.;\n if(nl>.001){\n  float r2=max(abs(dot(P,texelFetch(shapes,ivec2(2,0),0).xyz)),abs(dot(P,texelFetch(shapes,ivec2(3,0),0).xyz)));\n  shadow=visibility(r2<32.?0:1,P,N,nl);\n  light+=illuminate(N,V,L,c,r,mt,.015)*sunC*shadow;\n }\n ivec2 tile=ivec2(floor(P.xy/2.25))+ivec2(58);\n if(all(greaterThanEqual(tile,ivec2(0)))&&all(lessThan(tile,ivec2(116)))){\n  uvec4 batch=uvec4(0);\n  for(int j=0;j<20;j++){\n   if((j&3)==0)batch=texelFetch(tiles,ivec2(tile.x*5+j/4,tile.y),0);\n   int idx=int(batch[j&3])-1;if(idx<0)break;\n   vec4 pos=texelFetch(lamps,ivec2(0,idx),0);\n   vec3 dv=pos.xyz-P;\n   float ss=dot(dv,dv);if(ss>pos.w*pos.w||ss<.000005)continue;\n   float ds=sqrt(ss);\n   L=dv/ds;nl=dot(L,N);\n   vec4 fwd=texelFetch(lamps,ivec2(1,idx),0);\n   vec4 power=texelFetch(lamps,ivec2(2,idx),0),spec=texelFetch(lamps,ivec2(3,idx),0);\n   float falloff=1.-fourth(ds/pos.w);\n   float gain=falloff*falloff/(ss+max(.001,power.w*power.w));\n   float axis=-dot(fwd.xyz,L);\n   if(fwd.w>1.5)gain*=smoothstep(spec.x,max(spec.x+.00002,spec.y),axis);\n   else if(fwd.w>.5)gain*=max(0.,axis);\n   if(gain<=.0000002)continue;\n   float vis=1.;\n   if(spec.z>-.5 && nl>-.1)vis=visibility(int(spec.z+.1),P,N,max(.0,nl));\n   vec3 direct=illuminate(N,V,L,c,r,mt,min(.6,power.w/ds));\n   vec3 bounce=c*.010*ao*(1.-.55*mt);\n   light+=power.rgb*gain*(direct*vis+bounce);\n  }\n }\n if(torch>.5){\n  float angle=dot(F,D);\n  float flux=43.*smoothstep(.829,.981,angle)*sat(1.-fourth(dist/15.5))/(.16+dist*dist);\n  light+=illuminate(N,V,V,c,r,mt,.09)*vec3(1.,.87,.68)*flux;\n }\n light=light*mix(.36,1.,ao)+glow*c;\n float mist=1.-exp(-.0063*dist);\n vec3 col=mix(light,vec3(.023,.025,.045),mist)+fog;\n float lum=dot(col,vec3(.22,.69,.09));\n result=vec4(tonemap(col),sat(lum*.43-.11));\n}\n","wPost":"#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nin vec2 uv;\nout vec4 result;\nuniform sampler2D plate,normalDepth,linearDepth,surface;\nuniform vec4 frustum;\nuniform vec3 F,R,U;\nuniform bool ortho;\nuniform int tier;\n// Screen-space reflections with perspective correction, tapered pool edges and a\n// rough reflection fallback where off-screen walls cannot be reconstructed.\nfloat readDepth(vec2 p){\n float z=textureLod(linearDepth,p,0.).r;\n return frustum.w*frustum.z/(frustum.w-z*(frustum.w-frustum.z));\n}\nvec3 recover(vec2 xy){\n vec2 p=2.*xy-1.;vec3 v=vec3(p,1.-abs(p.x)-abs(p.y));\n v.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),v.xy))*clamp(-v.z,0.,1.);\n return normalize(v);\n}\nvec3 pond(vec3 color){\n vec3 n=recover(textureLod(normalDepth,uv,0.).rg);\n vec2 xy=(uv*2.-1.)*frustum.xy;\n vec3 eyeDir=F+R*xy.x+U*xy.y;\n vec3 reflected=reflect(normalize(eyeDir),n);\n vec3 origin=vec3(xy,1.)*readDepth(uv);\n vec3 ray=vec3(dot(R,reflected),dot(U,reflected),dot(F,reflected));\n float fres=.072+.53*pow(1.-clamp(dot(n,-normalize(eyeDir)),0.,1.),4.2);\n vec3 ambient=vec3(.292,.308,.346);\n vec3 mirror=ambient;\n if(tier>0){\n  float lo=0.,hi=.09;\n  for(int i=0;i<29;i++){\n   vec3 q=origin+hi*ray;\n   if(q.z<.07)break;\n   vec2 p=(q.xy/(q.z*frustum.xy)+1.)*.5;\n   if(any(lessThanEqual(p,vec2(0.)))||any(greaterThanEqual(p,vec2(1.))))break;\n   float discrepancy=q.z-readDepth(p);\n   if(discrepancy>=0.&&discrepancy<.36+.16*hi&&textureLod(surface,p,0.).a<.99){\n    for(int k=0;k<4;k++){\n     float mid=(lo+hi)*.5;\n     q=origin+mid*ray;\n     p=(q.xy/(q.z*frustum.xy)+1.)*.5;\n     if(q.z>readDepth(p))hi=mid;else lo=mid;\n    }\n    vec2 border=min(p,1.-p);\n    float mask=smoothstep(.005,.08,min(border.x,border.y))*(1.-smoothstep(14.,29.,hi));\n    vec3 reflectedColor=textureLod(plate,p,clamp(.55+hi*.12,.55,2.8)).rgb;\n    float weight=.94*(1.-.76*smoothstep(7.,21.,origin.z));\n    mirror=mix(ambient,reflectedColor,mask*weight);\n    break;\n   }\n   lo=hi;hi=hi*1.155+.068;\n  }\n }\n return mix(color,mirror,fres);\n}\nuniform vec2 invRes;\nfloat luma(vec3 c){return dot(c,vec3(.27,.64,.09));}\nvec3 sampleBase(vec2 t){return textureLod(plate,t,0.).rgb;}\nvec3 glare(vec2 t,float l){\n vec4 p=textureLod(plate,t,l);\n return p.rgb*p.a;\n}\nvec3 fxaa(vec2 t){\n vec3 c=sampleBase(t);float m=luma(c);\n vec3 tl=sampleBase(t+vec2(-.73,.73)*invRes), tr=sampleBase(t+.73*invRes);\n vec3 bl=sampleBase(t-.73*invRes), br=sampleBase(t+vec2(.73,-.73)*invRes);\n float a=luma(tl),b=luma(tr),d=luma(bl),e=luma(br);\n float mi=min(min(a,b),min(d,e)),mx=max(max(a,b),max(d,e));\n float delta=max(mx,m)-min(mi,m);\n if(delta<max(.045,mx*.121))return c;\n vec2 dir=vec2((a+b)-(d+e),(a+d)-(b+e));\n dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max(.0078,(a+b+d+e)*.03125)),vec2(-6.),vec2(6.))*invRes;\n vec3 q=(sampleBase(t+dir*.1666667)+sampleBase(t-dir*.1666667))*.5;\n vec3 r=q*.5+.25*(sampleBase(t+dir*.5)+sampleBase(t-dir*.5));\n float v=luma(r);\n return mix(c,(v<mi||v>mx)?q:r,.86);\n}\nvoid main(){\n vec3 c=tier==0?sampleBase(uv):fxaa(uv);\n if(!ortho&&textureLod(surface,uv,0.).a>.99)c=pond(c);\n vec3 g=glare(uv,2.)*.095+glare(uv,3.33)*.28+glare(uv,4.66)*.36+glare(uv,6.0)*.33;\n vec2 q=uv*(1.-uv);\n float shade=.78+.22*pow(max(.0,16.*q.x*q.y),.33);\n float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;\n c=(c*(1.-.3*g)+g*.68)*shade;\n c=(c-.19)*1.04+.19+.004*dust;\n result=vec4(c,1.);\n}\n"};

// Build per-cell lists of lights. The sun and its two shadow cascades are evaluated separately.
function lightData(rows,tier) {
 const lighting=[], sun=rows.find(l=>l.kind==='SUN');
 let atlas=[],next=0;
 const axes=F=>{const R=norm(cross(Math.abs(F[2])>.96?[0,1,0]:[0,0,1],F));return [R,cross(F,R)]};
 function shadow(E,F,fov,range,layout,ortho){
    const [R,U]=axes(F);
    let id=atlas.length;
    atlas.push({E,F,R,U,fov,range,layout,ortho});return id
 }
 let d=sun.direction;
 shadow(mul(d,-93),d,36,146,[0,0,2],true);
 shadow(mul(d,-195),d,170,396,[2,0,1],true);
 const cells=[[3,0],[2,1],[3,1],[0,2],[1,2],[2,2],[3,2],[0,3],[1,3],[2,3],[3,3]];
 let pri=['02   /   Slit','01   /   Furnace','31   /   Shed','31   /   Hall','03   /   West','04   /   Mahogany','05   /   Banding','06   /   East','Sill   /   02','Sill   /   03','31   /   South'];
 let keys=pri.map(p=>rows.find(q=>q.n.startsWith(p))).filter(Boolean);
 if(tier===0)keys=keys.slice(0,4);
 for(const r of keys){
   const F=r.kind==='POINT'?norm(sub([-10,r.p[1]*.45,.2],r.p)):r.direction;
   let slope=r.kind==='SPOT'?Math.tan(rad*(r.angle+1.5)):r.kind==='AREA'?2.03:3.2;
   r.shadowId=shadow(r.p,F,slope,r.kind==='SPOT'?99:64,[...cells[next++],1],false)
 }
 for(const row of rows){
   if(row.kind==='SUN')continue;
   const spot=row.kind==='SPOT',area=row.kind==='AREA',lamp=row.n.startsWith('Fixture');
   let power=row.power/(area?Math.PI:4*Math.PI)*(spot?.87:area?.8:lamp?1.79:1.26);
   if(area&&row.n.startsWith('32 '))power*=1.55;
   if(lamp){
      // Compensate clusters of local fixtures sharing an unshadowed corridor.
      const nearby=rows.filter(k=>k.n.startsWith('Fixture')&&Math.hypot(...sub(row.p,k.p))<5.8).length;
      power/=1+.29*Math.max(0,nearby-2);
   }
   if(row.n.startsWith('Pit glow')||row.n.startsWith('Crossings'))power*=.78;
   const limit=lamp?Math.min(10.9,row.distance*.01):row.custom?row.distance*.01:clamp(2.15+.72*Math.sqrt(row.power),9.5,138);
   let outer=Math.cos(row.angle*rad);
   let radius=area?.17*(row.sx+row.sy)*.01:row.radius*.01;
   lighting.push({p:row.p,F:row.direction,C:mul(row.rgb,power),power,limit,radius,outer,inner:outer+(1-outer)*row.blend,
     type:area?1:spot?2:0,shadow:row.shadowId??-1,glow:row.vol})
 }
 const buf=[];
 for(const k of lighting)buf.push(...k.p,k.limit,...k.F,k.type,...k.C,k.radius,k.outer,k.inner,k.shadow,k.glow);
 const fieldN=116, size=2.25, max=20;
 const grid=new Uint16Array(fieldN*fieldN*max);
 // Avoid losing a lamp along the border of a cell.
 for(let i=0;i<fieldN;i++)for(let j=0;j<fieldN;j++){
   let x=(i+.5-fieldN/2)*size,y=(j+.5-fieldN/2)*size;
   const hits=[];
   for(let k=0;k<lighting.length;k++){
    let m=lighting[k],dx=x-m.p[0],dy=y-m.p[1],dz=1.5-m.p[2],sq=dx*dx+dy*dy;
    if(sq>(m.limit+2)**2)continue;
    let dist=Math.sqrt(sq+dz*dz),priority=(m.power+.25)/(1+sq+dz*dz)*Math.max(.001,1-Math.pow(Math.max(0,dist-2)/m.limit,4));
    if(m.type===2&&dx*m.F[0]+dy*m.F[1]+dz*m.F[2]<m.outer*dist-2.)priority*=.045;
    if(m.shadow>=0)priority*=1.4;
    hits.push([priority,k+1]);
   }
   hits.sort((a,b)=>b[0]-a[0]);
   for(let n=0;n<Math.min(max,hits.length);n++)grid[(j*fieldN+i)*max+n]=hits[n][1]
 }
 const params=[];
 for(const a of atlas){
   const [x,y,w]=a.layout;
   params.push(...a.E,a.ortho?1:0,...a.F,a.range,...a.R,a.fov,...a.U,.15,x*.25,y*.25,w*.25,0)
 }
 return {lighting:new Float32Array(buf),grid,fieldN,atlas,params:new Float32Array(params),sun}
}

const nextPaint=()=>new Promise(ok=>requestAnimationFrame(ok));
class Renderer{
 constructor(element,quality,compact){
  this.canvas=element;
  let gl=element.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',depth:false,stencil:false,preserveDrawingBuffer:false,desynchronized:false});
  if(!gl)throw Error('ต้องใช้ WebGL 2 โปรดเปิดการเร่งด้วยฮาร์ดแวร์ แล้วเปิดหน้านี้อีกครั้ง');
  this.gl=gl;
  this.tier=quality;
  this.maxTex=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  this.compact=compact;
  this.budget=1;
  this.exposure=.88;this.torch=false;
  this.toResize=[];this.items=[];
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.disable(gl.DITHER);
 }
 program(a,b){
  let g=this.gl,p=g.createProgram();
  for(const [id,stage] of [[a,g.VERTEX_SHADER],[b,g.FRAGMENT_SHADER]]){
   let s=g.createShader(stage);
   g.shaderSource(s,shader[id]);g.compileShader(s);
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(id+' · '+g.getShaderInfoLog(s));
   g.attachShader(p,s);g.deleteShader(s)
  }
  g.linkProgram(p);
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
  let u={};
  for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
    let j=g.getActiveUniform(p,i).name;
    u[j]=g.getUniformLocation(p,j)
  }
  return {p,u};
 }
 check(label){
  const g=this.gl,e=g.getError();
  if(e!==g.NO_ERROR)throw Error(label+' · GPU '+e);
 }
 framebuffer(label){
  const g=this.gl;
  const status=g.checkFramebufferStatus(g.FRAMEBUFFER);
  if(status!==g.FRAMEBUFFER_COMPLETE)throw Error(label+' · framebuffer '+status);
 }
 tex(w,h,base,channels,type,data=null,linear=false,mip=false){
   let g=this.gl,k=g.TEXTURE_2D,t=g.createTexture();
   g.bindTexture(k,t);
   g.texParameteri(k,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
   g.texParameteri(k,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
   g.texParameteri(k,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:linear?g.LINEAR:g.NEAREST);
   g.texParameteri(k,g.TEXTURE_MAG_FILTER,linear?g.LINEAR:g.NEAREST);
   g.texImage2D(k,0,base,w,h,0,channels,type,data);
   return t
 }
 noise(){
   let g=this.gl,k=g.TEXTURE_3D,n=new Uint8Array(64**3),seed=71145;
   for(let j=0;j<n.length;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;n[j]=seed>>>24}
   let t=g.createTexture();
   g.bindTexture(k,t);
   g.texParameteri(k,g.TEXTURE_MIN_FILTER,g.LINEAR);
   g.texParameteri(k,g.TEXTURE_MAG_FILTER,g.LINEAR);
   for(let m of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])g.texParameteri(k,m,g.REPEAT);
   g.texImage3D(k,0,g.R8,64,64,64,0,g.RED,g.UNSIGNED_BYTE,n);
   return t
 }
 attach(index,tex){
  const g=this.gl;
  g.framebufferTexture2D(g.FRAMEBUFFER,index,g.TEXTURE_2D,tex,0)
 }
 bind(p,index,key,tex,vol=false){
   let g=this.gl;g.activeTexture(g.TEXTURE0+index);g.bindTexture(vol?g.TEXTURE_3D:g.TEXTURE_2D,tex);
   g.uniform1i(p.u[key],index)
 }
 use(p,cam){
   let g=this.gl,u=p.u;
   g.useProgram(p.p);
   if(cam){
    for(let i of ['R','F','U'])g.uniform3fv(u[i],cam[i]);
    g.uniform3fv(u.eye,cam.E);
    g.uniform4fv(u.frustum,cam.frustum);
    g.uniform1i(u.orthographic??u.ortho,cam.ortho?1:0)
   }
 }
 obj(chunk,buf){
  let g=this.gl,v=g.createVertexArray();
  let b=g.createBuffer(),i=g.createBuffer();
  g.bindVertexArray(v);
  g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,buf.vertex,g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,i);g.bufferData(g.ELEMENT_ARRAY_BUFFER,buf.idx,g.STATIC_DRAW);
  g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.UNSIGNED_SHORT,true,10,0);
  g.enableVertexAttribArray(1);g.vertexAttribPointer(1,3,g.BYTE,true,10,6);
  g.enableVertexAttribArray(2);g.vertexAttribPointer(2,1,g.UNSIGNED_BYTE,false,10,9);
  g.bindVertexArray(null);
  return {v,b,i,n:buf.idx.length,x:chunk.x,s:chunk.s,half:mul(chunk.s,.5),center:sum(chunk.x,mul(chunk.s,.5)),group:chunk.g,id:chunk.i}
 }
 async init(data,stage){
  const g=this.gl, rows=data.manifest.lights;
  this.gbuf=this.program('wGeom','wSurface');
  this.sunpass=this.program('wGeom','wTiny');
  this.radiance=this.program('wScreen','wBeauty');
  this.final=this.program('wScreen','wPost');
  stage(24,'กำลังปรับพื้นผิวโลหะ');await nextPaint();
  const info=lightData(rows,this.tier);
  this.world=info;
  this.noiseTex=this.noise();
  const floating=(w,buf)=>this.tex(w,buf.length/(w*4),g.RGBA32F,g.RGBA,g.FLOAT,buf);
  this.palette=floating(3,surfaceData(data.manifest.materials));
  this.lamps=floating(4,info.lighting);
  this.shapes=floating(5,info.params);
  this.tiles=this.tex(info.fieldN*5,info.fieldN,g.RGBA16UI,g.RGBA_INTEGER,g.UNSIGNED_SHORT,info.grid);
  this.check('textures');
  let last=performance.now();
  for(const part of data.manifest.chunks){
   this.items.push(this.obj(part,unpack(data.packed,part)));
   if(performance.now()-last>35){
    stage(30+Math.round(29*this.items.length/data.manifest.chunks.length),'กำลังประกอบแผนที่');
    await nextPaint();last=performance.now()
   }
  }
  this.check('map');
  this.buffers=[g.createFramebuffer(),g.createFramebuffer()];
  this.quad=g.createVertexArray();
  await this.shadows(stage);
  this.resize();
 }
 clip(cam){
  let {E,R,U,F,frustum:[x,y,z,d],ortho}=cam;
  let plane=(v,k=0)=>[...v,k-dot(v,E),...v.map(Math.abs)];
  return [plane(F,-z),plane(mul(F,-1),d),...[ [R,x],[U,y] ].flatMap(([ax,r])=>[1,-1].map(s=>ortho?plane(mul(ax,s),r):plane(sum(mul(ax,s),mul(F,r)))))]
 }
 visible(cam,planes,o){
   let c=o.center,h=o.half;
   for(const p of planes){
    if(p[0]*c[0]+p[1]*c[1]+p[2]*c[2]+p[3]+p[4]*h[0]+p[5]*h[1]+p[6]*h[2]<-.04)return false
   }
   return true
 }
 drawWorld(p,cam){
   let g=this.gl,list=[],planes=this.clip(cam),tris=0;
   for(const o of this.items)if((p!==this.sunpass||o.group!==11)&&this.visible(cam,planes,o)){
    o.sort=dot(cam.F,sub(o.center,cam.E))-.27*Math.hypot(...o.half);
    list.push(o)
   }
   list.sort((a,b)=>a.sort-b.sort);
   for(const o of list){
    g.bindVertexArray(o.v);g.uniform3fv(p.u.lo,o.x);g.uniform3fv(p.u.span,o.s);
    g.drawElements(g.TRIANGLES,o.n,g.UNSIGNED_INT,0);tris+=o.n
   }
   this.drawn=tris/3;
   g.bindVertexArray(null);
 }
 async shadows(stage){
  let g=this.gl,p=this.sunpass;
  this.atlasSize=Math.min(this.maxTex,this.tier===0?2048:4096);
  const n=this.atlasSize;
  this.atlas=this.tex(n,n,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null,true);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
  const f=g.createFramebuffer();
  g.bindFramebuffer(g.FRAMEBUFFER,f);
  this.attach(g.DEPTH_ATTACHMENT,this.atlas);
  g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);this.framebuffer('shadow');
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LESS);g.clearDepth(1);
  g.clear(g.DEPTH_BUFFER_BIT);
  g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.05,1.1);
  let i=0;
  for(const a of this.world.atlas){
   const [x,y,r]=a.layout.map(v=>v*n*.25);
   a.frustum=[a.fov,a.fov,.15,a.range];
   this.use(p,a);g.viewport(x,y,r,r);
   this.drawWorld(p,a);i++;
   stage(59+Math.round(34*i/this.world.atlas.length),'กำลังคำนวณเงา');
   if(i%3===1){g.flush();await nextPaint()}
  }
  g.disable(g.POLYGON_OFFSET_FILL);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteFramebuffer(f);this.check('shadow map')
 }
 resize(){
  let g=this.gl;
  let width=Math.max(1,this.canvas.clientWidth),height=Math.max(1,this.canvas.clientHeight);
  let max=[.82e6,1.98e6,3.6e6][this.tier];
  let res=Math.min(Math.min(devicePixelRatio||1,2),Math.sqrt(max/(width*height)),this.maxTex/Math.max(width,height))*this.budget;
  let w=Math.max(1,Math.round(width*res)),h=Math.max(1,Math.round(height*res));
  if(w===this.w&&h===this.h)return;
  this.w=this.canvas.width=w;this.h=this.canvas.height=h;
  for(const t of this.toResize)g.deleteTexture(t);
  g.activeTexture(g.TEXTURE0);
  let c=()=>this.tex(w,h,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE);
  this.base=c();this.normals=c();
  this.depth=this.tex(w,h,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT);
  this.scene=this.tex(w,h,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,null,true,true);
  this.toResize=[this.base,this.normals,this.depth,this.scene];
  g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[0]);
  this.attach(g.COLOR_ATTACHMENT0,this.base);
  this.attach(g.COLOR_ATTACHMENT1,this.normals);
  this.attach(g.DEPTH_ATTACHMENT,this.depth);
  g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);this.framebuffer('surface');
  g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[1]);this.attach(g.COLOR_ATTACHMENT0,this.scene);
  g.drawBuffers([g.COLOR_ATTACHMENT0]);this.framebuffer('lighting');
  g.bindFramebuffer(g.FRAMEBUFFER,null);this.check('resolution')
 }
 draw(cam){
   const g=this.gl,w=this.w,h=this.h;
   const fx=cam.ortho?cam.radius:Math.tan((cam.fov||59)*rad*.5);
   cam.frustum=[fx*w/h,fx,cam.ortho?.15:.065,cam.ortho?361:333];
   this.lastCam=cam;
   let p=this.gbuf;
   this.use(p,cam);
   g.viewport(0,0,w,h);
   g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[0]);
   g.enable(g.DEPTH_TEST);g.clearColor(.019,.018,.028,0);
   g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   this.bind(p,0,'palette',this.palette);this.bind(p,1,'grain',this.noiseTex,true);
   this.drawWorld(p,cam);
   if(this.cast)this.cast.draw(this,cam);
   g.disable(g.DEPTH_TEST);g.bindVertexArray(this.quad);
   p=this.radiance;
   g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[1]);
   this.use(p,cam);
   for(const [n,k]of ['albedoTex','normalTex','zTex','lamps','shapes','tiles','shadows'].entries()){
    this.bind(p,n,k,[this.base,this.normals,this.depth,this.lamps,this.shapes,this.tiles,this.atlas][n])
   }
   const s=this.world.sun;
   g.uniform3fv(p.u.sunC,mul(s.rgb,s.power*.69));g.uniform3fv(p.u.sunF,s.direction);
   g.uniform2f(p.u.invRes,1/w,1/h);g.uniform1f(p.u.atlasPx,1/this.atlasSize);
   g.uniform1i(p.u.tier,this.tier);
   g.uniform1f(p.u.torch,this.torch?1:0);g.uniform1f(p.u.strength,this.exposure);
   g.drawArrays(g.TRIANGLES,0,3);
   g.bindFramebuffer(g.FRAMEBUFFER,null);
   p=this.final;this.use(p,cam);
   this.bind(p,1,'normalDepth',this.normals);
   this.bind(p,2,'linearDepth',this.depth);
   this.bind(p,3,'surface',this.base);
   this.bind(p,0,'plate',this.scene);g.generateMipmap(g.TEXTURE_2D);
   g.uniform2f(p.u.invRes,1/w,1/h);g.uniform1i(p.u.tier,this.tier);
   g.drawArrays(g.TRIANGLES,0,3);
   g.bindVertexArray(null)
 }
}

// All sounds are synthesized locally after an explicit action.
class Soundscape{
 constructor(){this.enabled=false;this.moved=0;this.active=false;this.next=0;this.side=1;this.seed=56767}
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 gain(value,destination){
  const node=this.ctx.createGain();node.gain.value=value;node.connect(destination);return node
 }
 spatial(p,level,distance=4){
  const r=this.ctx.createPanner();
  r.panningModel='equalpower';r.distanceModel='inverse';r.rolloffFactor=2.1;r.maxDistance=195;r.refDistance=distance;
  this.xyz(r,'position',p);
  r.connect(this.mix);r.connect(this.space);
  return this.gain(level,r)
 }
 xyz(node,prefix,p){
  const a=[p[1],p[2],-p[0]];
  for(let k=0;k<3;k++)node[prefix+'XYZ'[k]].setTargetAtTime(a[k],this.ctx.currentTime,.025)
 }
 hum(sink,pitch,level,depth=.12,rate=.15){
  const c=this.ctx,v=this.gain(level,sink),o=c.createOscillator(),l=c.createOscillator();
  o.frequency.value=pitch;o.connect(v);
  l.frequency.value=rate;l.connect(this.gain(level*depth,v.gain));
  o.start();l.start()
 }
 air(sink,cut,amplitude,kind='bandpass',duration=0){
  const c=this.ctx,f=c.createBiquadFilter(),src=c.createBufferSource(),gain=this.gain(amplitude,sink);
  f.type=kind;f.frequency.value=cut;f.Q.value=.72;
  src.buffer=this.bed;src.loop=!duration;src.connect(f);f.connect(gain);
  const when=c.currentTime;
  if(duration){
    gain.gain.value=.0001;gain.gain.exponentialRampToValueAtTime(amplitude,when+.006);gain.gain.exponentialRampToValueAtTime(.00001,when+duration);
    src.start(when,this.random()*2);src.stop(when+duration+.03)
  }else src.start(when,this.random()*2)
 }
 init(){
  const c=this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'}),rate=c.sampleRate;
  const limit=c.createDynamicsCompressor();
  limit.threshold.value=-12;limit.ratio.value=8;limit.attack.value=.008;limit.release.value=.26;
  limit.connect(c.destination);
  this.mix=this.gain(0,limit);
  const room=c.createConvolver(),ir=c.createBuffer(2,Math.round(rate*2.9),rate);
  for(let k=0;k<2;k++){
   const a=ir.getChannelData(k);let v=0;
   for(let i=0;i<a.length;i++){
    v=.70*v+.30*(this.random()-.5);
    if(i>rate*.031)a[i]=v*Math.pow(1-i/a.length,3.1);
   }
  }
  room.buffer=ir;room.connect(this.mix);
  this.space=this.gain(.21,room);
  this.bed=c.createBuffer(1,rate*5,rate);
  let q=this.bed.getChannelData(0);
  for(let i=0;i<q.length;i++)q[i]=this.random()*2-1;
  this.air(this.mix,117,.23,'lowpass');this.air(this.mix,610,.021);
  this.hum(this.mix,51.5,.028,.41,.08);
  const dyn=this.spatial([-.4,-1.2,1.5],.68,6.2);
  this.hum(dyn,43,.18,.31,.34);this.hum(dyn,86.12,.072);this.hum(dyn,129.1,.036,.57,.73);
  this.air(dyn,368,.12);
  for(const [x,y,f]of [[148,148,308],[53,127,207],[214,127,245],[132,61,231],[167,259,277],[140,267,154]]){
   const gem=this.spatial([(y-138.5)*.9,(x-140.5)*.9,1.7],.23,3.5);
   this.hum(gem,f,.125,.77,.095);this.hum(gem,f*1.501,.04,.43,.367);
   this.hum(gem,f*2.002,.034,.66,.08)
  }
  this.drips=[];
  for(const [x,y,z]of [[-18,-12,-5],[-2,23,-4],[17,-20,-4],[-56,-73,-1],[60,-42,.3],[57,49,.3],[-44,73,-1],[82,0,.7]]){
   const vent=this.spatial([x,y,z],.36,5.5);
   this.air(vent,1790,.062);this.air(vent,276,.18);
   this.drips.push(vent)
  }
  this.left=c.createStereoPanner();this.left.connect(this.mix);this.left.connect(this.space)
 }
 async toggle(){
  if(!this.ctx)this.init();
  this.enabled=!this.enabled;
  if(this.enabled)await this.ctx.resume();
  this.level();
  return this.enabled
 }
 play(on){this.active=on;this.level()}
 level(){
  if(!this.ctx)return;
  const c=this.ctx,vol=this.enabled&&this.active&&!document.hidden ? .72 : 0;
  this.mix.gain.cancelScheduledValues(c.currentTime);
  this.mix.gain.setTargetAtTime(vol,c.currentTime,vol?.24:.08)
 }
 chime(dest,f,end,volume,duration,after=0){
  const c=this.ctx,o=c.createOscillator(),g=this.gain(.00002,dest),s=c.currentTime+after;
  o.frequency.setValueAtTime(f,s);o.frequency.exponentialRampToValueAtTime(end,s+duration);
  g.gain.setValueAtTime(.00001,s);g.gain.exponentialRampToValueAtTime(volume,s+.008);
  g.gain.exponentialRampToValueAtTime(.00002,s+duration);
  o.connect(g);o.start(s);o.stop(s+duration+.01)
 }
 step(iron,speed){
  let amp=clamp(.37+speed*.21,.48,1.3);
  this.side=-this.side;this.left.pan.value=.135*this.side;
  let v=1+this.random()*.09;
  this.air(this.left,iron?1510:2300,(iron?.18:.27)*amp,'bandpass',.157*v);
  this.air(this.left,iron?310:220,.52*amp,'lowpass',.213*v);
  this.chime(this.left,123*v,49,.118*amp,.153);
  if(iron){this.chime(this.left,326*v,302*v,.026*amp,.39,.01);this.chime(this.left,576*v,518*v,.018*amp,.30,.033)}
  else this.chime(this.left,152*v,77,.026*amp,.19,.055)
 }
 frame(cam,p,travel,dt){
  if(!this.enabled||!this.active||!this.ctx)return;
  const c=this.ctx;
  this.xyz(c.listener,'position',p.camera().E);
  this.xyz(c.listener,'forward',cam.F);this.xyz(c.listener,'up',cam.U);
  if(c.currentTime>=this.next){
   let source=this.drips[Math.floor(this.random()*this.drips.length)],base=510+this.random()*550;
   this.chime(source,base,base*1.36,.14,.25);
   if(this.random()>.5)this.chime(source,base*1.2,base*1.88,.055,.16,.21);
   this.next=c.currentTime+1.7+this.random()*4.4
  }
  if(!p.fly&&travel>0&&travel<2){
   let speed=travel/Math.max(dt,.002);
   this.moved+=travel;
   if(this.moved>.605+.057*speed){
    this.moved=0;
    const x=Math.abs(p.x-140.5),y=Math.abs(p.y-138.5);
    this.step((Math.min(x,y)<4.6&&Math.max(x,y)>16&&Math.max(x,y)<37)||Math.abs(p.z)>.1,speed)
   }
  }
 }
}

const events=(target,name,f,options)=>target.addEventListener(name,f,options);
const on=(id,f)=>events($(id),'click',f);
const els=s=>Array.from(document.querySelectorAll(s));
const show=(id,active)=>{$(id).hidden=!active};
const setText=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
const two=value=>String(value).padStart(2,'0');
function message(v,time=2900){
 clearTimeout(message.timer);setText('notice',v);$('notice').style.opacity='1';
 message.timer=setTimeout(()=>$('notice').style.opacity='0',time)
}
function helpHint(v,time=6800){
 clearTimeout(helpHint.timer);setText('hint',v);$('hint').style.opacity='1';
 helpHint.timer=setTimeout(()=>$('hint').style.opacity='0',time)
}
const zone=(x,y)=>{
 let a=x-140.5,b=y-138.5;
 if(Math.hypot(x-148,y-148)<6.2)return 'ผลึก D5';
 if(Math.hypot(x-152.5,y-124.8)<5)return 'เครื่องจักร V–01';
 if(Math.hypot(x-96,y-203)<7)return 'ทางออก';
 if(y>251)return 'แท่นบูชาเหนือ';
 if(y>223&&y<242&&Math.abs(a)<16)return 'กรงท่อเหนือ';
 if(y>184&&y<241&&Math.abs(a)<16)return 'ร่องน้ำเหนือ';
 if(y>220&&Math.abs(a)<30)return 'ปีกเหนือ';
 if(y<96&&Math.abs(a)<21)return y<51?'ประตูใต้':'แดนกักกันใต้';
 if(x>219&&y<85)return 'แอ่งตะวันออกเฉียงใต้';
 if(x>219&&y>178)return 'แอ่งตะวันออกเฉียงเหนือ';
 if(x<63&&y>178)return 'กรงตะวันตกเฉียงเหนือ';
 if(Math.hypot(x-91.5,y-156.5)<8)return 'บันไดตะวันตก';
 if(Math.hypot(x-190.5,y-118.5)<8)return 'บันไดตะวันออก';
 if(x<63&&y<85)return 'ห้องตะวันตกเฉียงใต้';
 if(Math.abs(a)<18.5&&Math.abs(b)<18.5)return 'โถงกลาง';
 if(Math.abs(a)<7&&Math.abs(b)<37.5)return b<0?'สะพานใต้':'สะพานเหนือ';
 if(Math.abs(b)<8&&Math.abs(a)<37.5)return a<0?'สะพานตะวันตก':'สะพานตะวันออก';
 if(y<92&&Math.abs(a)<34)return 'ทางเดินใต้';
 if(y>181)return 'ระเบียงชั้นบน';
 if(x<90)return 'ลานตะวันตก';
 if(x>190)return 'ลานตะวันออก';
 if(y<103)return 'ระเบียงใต้';
 return a<0?'ปีกตะวันตก':'ปีกตะวันออก'
};
class Plans{
 constructor(p,go,land){
  this.p=p;this.n=1120;
  let c=this.base=document.createElement('canvas');c.width=c.height=this.n;
  let ctx=c.getContext('2d'),im=ctx.createImageData(this.n,this.n),data=im.data;
  let grid=p.field;
  for(let x=0;x<this.n;x++)for(let y=0;y<this.n;y++){
   const j=x*this.n+y,h=grid[j];
   if(h<=-800)continue;
   const k=(x+(this.n-1-y)*this.n)*4;
   const border=[1,-1,this.n,-this.n].some(d=>grid[j+d]<=-800);
   const tone=[[65,148,197],[124,185,209],[185,197,202],[238,199,143],[247,141,85],[224,95,80]];
   const t=clamp((h+600)/300,0,4.999),id=Math.floor(t);
   for(let channel=0;channel<3;channel++)data[k+channel]=tone[id][channel]*(1-t+id)+tone[id+1][channel]*(t-id);
   data[k+3]=border?246:208;
  }
  ctx.putImageData(im,0,0);
  let tiny=this.tiny=document.createElement('canvas');tiny.width=tiny.height=258;
  const q=tiny.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,0,0,258,258);
  this.buttons=[];this.spots=[];
  const overlay=$('pins');
  const position=e=>{
    const bounds=overlay.getBoundingClientRect();
    return [(e.clientX-bounds.left)*280/bounds.width,(bounds.bottom-e.clientY)*280/bounds.height]
  };
  const status=(point=null)=>{
    if(!point){setText('target','เลือกพื้นที่สีบนแผนที่เพื่อย้ายจุด');return}
    const [x,y]=point,z=p.at(x,y);
    setText('target',z<=-8?'เลือกจุดที่เดินได้บนแผนที่':Math.floor(x)+' / '+Math.floor(y)+'  ·  '+z.toFixed(2)+' ม.');
    overlay.classList.toggle('canLand',z>-8)
  };
  events(overlay,'pointermove',e=>{if(e.target===overlay)status(position(e))});
  events(overlay,'pointerleave',()=>status());
  events(overlay,'click',e=>{
    if(e.target!==overlay)return;
    const pt=position(e);
    if(!land(...pt))status(pt)
  });
  views.forEach(([x,y,heading,pitch,label],i)=>{
   const key=(i+1)%10,b=document.createElement('button'),dot=document.createElement('button');
   b.innerHTML='<b>'+key+'</b><span>'+label+'</span>';
   dot.textContent=key;dot.setAttribute('aria-label','ไปยัง'+label);dot.title=label;
   dot.style.left=(x/2.8)+'%';dot.style.top=(100-y/2.8)+'%';
   // Keep the direction marker visible at the south bridge.
   const off=({0:[-11,15],2:[9,8],9:[15,-6],5:[0,-14]})[i]||[0,0];
   dot.style.marginLeft=off[0]+'px';dot.style.marginTop=off[1]+'px';
   this.spots.push([x,y,...off]);
   const active=on=>{b.classList.toggle('focus',on);dot.classList.toggle('focus',on)};
   for(const k of [b,dot]){
    events(k,'pointerenter',()=>active(true));events(k,'pointerleave',()=>active(false));
    events(k,'focus',()=>active(true));events(k,'blur',()=>active(false));events(k,'click',()=>go(i))
   }
   $('stops').append(b);$('pins').append(dot);
   this.buttons.push(b)
  })
 }
 marker(ctx,x,y,p,size){
  ctx.save();ctx.translate(x,y);ctx.rotate(p.yaw*rad);
  ctx.scale(size,size);
  ctx.fillStyle='#69ffe827';
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,3.7,-2.19,-.95);ctx.closePath();ctx.fill();
  ctx.shadowColor='#021413';ctx.shadowBlur=4;ctx.fillStyle='#9fffee';ctx.strokeStyle='#061c21';ctx.lineWidth=.17;
  ctx.beginPath();ctx.moveTo(0,-1.45);ctx.lineTo(.78,1.04);ctx.lineTo(0,.62);ctx.lineTo(-.78,1.04);ctx.closePath();ctx.stroke();ctx.fill();
  ctx.restore()
 }
 full(){
  setText('target','เลือกพื้นที่สีบนแผนที่เพื่อย้ายจุด');
  const c=$('fullMap'),w=c.width,q=c.getContext('2d'),p=this.p;
  q.clearRect(0,0,w,w);q.drawImage(this.base,0,0,w,w);
  q.font='500 28px Georgia';q.fillStyle='#d9c295';q.fillText('N',48,106);
  q.strokeStyle='#d9c295';q.lineWidth=3;q.beginPath();q.moveTo(59,26);q.lineTo(51,65);q.lineTo(59,62);q.lineTo(68,65);q.closePath();q.stroke();
  let rate=w/Math.max(160,c.getBoundingClientRect().width);
  q.strokeStyle='#dec292';q.lineWidth=1.4*rate;
  for(const [x,y,u,v]of this.spots){
    q.beginPath();q.moveTo(x*4,w-y*4);q.lineTo(x*4+u*rate,w-y*4+v*rate);q.stroke();
  }
  if(this.cast)this.cast.map(q,w);
  this.marker(q,p.x*4,w-p.y*4,p,Math.max(17,5.5*rate))
 }
 mini(){
   const c=$('mini'),q=c.getContext('2d'),p=this.p;
   q.clearRect(0,0,312,312);
   q.save();q.translate(156,156);
   q.strokeStyle='#dac09085';q.fillStyle='#060e18df';q.lineWidth=2;
   q.beginPath();q.arc(0,0,148,0,Math.PI*2);q.stroke();q.fill();
   for(let i=0;i<60;i++){
    q.beginPath();q.moveTo(0,142);q.lineTo(0,i%5?138:130);q.stroke();q.rotate(Math.PI/30)
   }
   q.fillStyle='#dac090';q.font='22px Georgia';q.textAlign='center';q.fillText('N',0,-102);
   q.drawImage(this.tiny,-106,-106,212,212);
   q.restore();this.marker(q,50+212*p.x/280,262-212*p.y/280,p,11);
   setText('where',zone(p.x,p.y));setText('coords',Math.floor(p.x)+' / '+Math.floor(p.y)+' · '+(p.eye-1.6).toFixed(1)+' m')
 }
}
function reportError(e){
 show('error',true);
 $('errorText').textContent=(typeof e==='string'?e:(e?.message||String(e))).slice(0,750);
 if(document.pointerLockElement)document.exitPointerLock()
}
function progress(i,s){setText('percent',i+'%');$('loadBar').style.width=i+'%';setText('loadTitle',s)}

class Explorer{
 constructor(){
  this.canvas=$('world');this.keys=new Set();
  this.touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<800;
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.mobileUser=this.touch;document.body.classList.toggle('touch',this.touch);
  this.audio=new Soundscape();this.mode='cover';this.returnMode='cover';
  this.ready=false;this.dirty=true;this.hidden=false;this.mapVisible=true;this.locked=false;
  this.pad=[0,0];this.lift=0;this.iso=false;this.radius=10;this.scale=1;
  this.last=0;this.frameCount=0;this.sumTime=0;this.lastUpdate=0;this.anim=0;this.slow=0;this.fast=0;
  this.frame=this.frame.bind(this);
  on('retry',()=>location.reload());
  events(this.canvas,'webglcontextlost',e=>{e.preventDefault();this.ready=false;reportError('หน่วยความจำกราฟิกไม่พอ โปรดปิดแท็บที่ใช้กราฟิกหนักแล้วโหลดใหม่')});
  events(this.canvas,'webglcontextrestored',()=>location.reload());
 }
 async boot(){
  const quality=$('quality');
  quality.value=quality.querySelector('option[selected]').value;
  const compact=this.touch||navigator.hardwareConcurrency<=4;
  this.r=new Renderer(this.canvas,quality.value==='auto'?(compact?0:1):Number(quality.value),compact);
  this.r.exposure=.84;
  progress(4,'กำลังโหลดโถงกลาง');
  const data=await readHall();
  progress(16,'กำลังอ่านระดับพื้น');
  this.p=new Survey(data.field);
  this.maps=new Plans(this.p,n=>this.jump(n),(x,y)=>this.land(x,y));
  await nextPaint();
  await this.r.init(data,progress);
  if(typeof Cast!=='undefined'){
   progress(94,'กำลังอ่านสมุดบันทึก');
   const pack=await readCast();
   this.cast=this.r.cast=new Cast(this.r,pack,data.field);
   this.maps.cast=this.cast;this.cast.controls(this);
   els('.rosterBtn').forEach(b=>b.hidden=false);show('bookKey',true)
  }
  progress(98,'กำลังปรับสายตา');
  this.events();
  this.ready=true;
  this.change('cover');
  this.r.draw(this.camera());this.r.check('first frame');
  await nextPaint();
  show('loading',false);show('entry',true);
  const args=new URLSearchParams(location.search),route=args.get('visit');
  const p=this.p;
  let scene=null;
  if(route==='north')scene=[137.24,252.15,55,18];
  if(route==='south')scene=[140,33,180,9];
  if(args.has('x')&&args.has('y')){
    let values=['x','y','yaw','pitch'].map(k=>Number(args.get(k)));
    if(values.every(Number.isFinite))scene=values
  }
  if(scene&&p.land(scene[0],scene[1])){
    p.yaw=scene[2]%360;p.pitch=clamp(scene[3],-83.65,83.65);
    this.launch(false)
  }else if(route!==null&&/^[0-9]$/.test(route)){this.p.go((Number(route)+9)%10);this.launch(false)}
  if(args.get('hud')==='0'&&this.mode==='play'){this.hidden=true;this.hud()}
  requestAnimationFrame(this.frame)
 }
 camera(){
  const p=this.p;
  if(this.mode==='cover'||this.returnMode==='cover'&&['help','map','book'].includes(this.mode)){
   const aim=new Survey(p.field),ratio=this.r.w/this.r.h;
   const narrow=ratio<.92;
   aim.yaw=narrow?-6:-Math.min(22,9.45*ratio);aim.pitch=narrow?11:6;
   aim.eye=narrow?2:2.35;
   const q=aim.camera();q.fov=narrow?clamp(71/Math.sqrt(ratio),70,96):54;
   return q
  }
  if(this.mode==='inspect'&&this.cast)return this.cast.view(this.r.w/this.r.h);
  if(!this.iso)return p.camera();
  const a=p.yaw*rad,pitch=-35.26438968*rad;
  const F=[Math.cos(a)*Math.cos(pitch),Math.sin(a)*Math.cos(pitch),Math.sin(pitch)],R=[-Math.sin(a),Math.cos(a),0];
  const focus=p.camera().E;focus[2]-=1.29;
  return {E:sub(focus,mul(F,39+this.radius*.6)),F,R,U:cross(F,R),ortho:true,radius:this.radius}
 }
 clear(){
  this.keys.clear();this.lift=0;this.pad=[0,0];this.padID=null;this.drag=null;this.contacts=new Map();
  $('pad').firstElementChild.style.transform=''
 }
 change(mode){
  const prev=this.mode;
  if(mode==='cover'||mode==='play')this.returnMode=mode;
  this.mode=mode;document.body.dataset.mode=mode;this.clear();
  if(mode!=='play'&&document.pointerLockElement)document.exitPointerLock();
  this.last=performance.now();this.sumTime=0;this.frameCount=0;
  const panel=['map','book','help'].includes(mode);
  show('cover',mode==='cover');show('dimmer',panel);
  show('helpPanel',mode==='help');show('atlasPanel',mode==='map');show('logbook',mode==='book');
  show('specimen',mode==='inspect');
  show('menu',mode==='play');
  this.hud();this.audio.play(['play','cover','inspect'].includes(mode));
  if(panel){
    const id={help:'helpPanel',map:'atlasPanel',book:'logbook'}[mode];
    const panel=$(id);panel.scrollTop=0;panel.querySelector('button.close')?.focus({preventScroll:true});
    setText('resume',this.returnMode==='cover'?'เริ่มสำรวจ':'กลับไปสำรวจ');
    if(mode==='map')this.maps.full()
  }else if(mode==='play')this.canvas.focus({preventScroll:true});
  if(mode==='cover'&&this.ready&&prev!=='cover')$('start').focus({preventScroll:true});
  this.dirty=true
 }
 hud(){
  const play=this.mode==='play';
  show('heads',play&&!this.hidden);
  show('location',this.mapVisible);
  const manual=this.touch||!$('mouseLock').checked;
  document.body.classList.toggle('manual',manual);
  show('mobile',play&&manual&&!this.hidden);
  show('altitude',this.p.fly);
  show('topButtons',this.mode==='cover'||play&&!this.hidden);
  setText('modeText',this.p.fly?'กล้องอิสระ':this.iso?'มุมสูง':'เดิน');
  $('torch').setAttribute('aria-pressed',String(!!this.r.torch));
  $('reticle').classList.toggle('iso',this.iso);
  if(play)this.maps.mini()
 }
 launch(useLock=true){
  const first=this.returnMode==='cover';
  this.change('play');
  if(first)helpHint((this.touch||!$('mouseLock').checked)?'เลื่อนวงกลมเพื่อเดิน · ลากภาพเพื่อมองรอบตัว':'WASD เดิน   ·   F บิน   ·   Tab แผนที่   ·   Esc พัก');
  if(useLock)this.capture()
 }
 capture(){
  if(this.touch||this.mode!=='play'||document.pointerLockElement||!$('mouseLock').checked)return;
  if(!this.canvas.requestPointerLock){this.dragTip();return}
  try{const p=this.canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>this.dragTip())}catch{this.dragTip()}
 }
 dragTip(){if(this.mode==='play'&&!this.locked){$('mouseLock').checked=false;this.hud();helpHint('ลากบนภาพเพื่อมองรอบตัว หรือใช้ปุ่มลูกศร')}}
 dismiss(){
  if(this.mode==='inspect'&&this.cast){this.cast.close(this);return}
  if(this.returnMode==='play')this.launch();
  else this.change('cover')
 }
 panel(mode){
  if(this.mode===mode){this.dismiss();return}
  if(this.mode==='inspect'&&this.cast)this.cast.clear();
  this.change(mode)
 }
 jump(i){
  this.iso=false;this.p.go(i);this.hidden=false;this.launch();
  message(views[i][4]+'  ·  '+Math.floor(this.p.x)+' / '+Math.floor(this.p.y),1700);
 }
 land(x,y){
  if(!this.p.land(x,y))return false;
  this.iso=false;this.hidden=false;this.launch();
  message(zone(x,y)+'  ·  '+Math.floor(x)+' / '+Math.floor(y),1500);
  return true
 }
 setCamera(kind){
  const p=this.p;
  if(kind==='fly'&&!p.fly)p.toggle();
  if(kind!=='fly'&&p.fly)p.toggle();
  this.iso=kind==='iso';
  if(this.iso){p.yaw=Math.round((p.yaw-45)/90)*90+45}
  this.hud();
  message(p.fly?(this.touch?'กล้องอิสระ · กดลูกศรเพื่อขึ้นและลง':'กล้องอิสระ · E ขึ้น  Q ลง  F ลงพื้น'):
           this.iso?(this.touch?'มุมสูง · ใช้สองนิ้วซูม':'มุมสูง · หมุนล้อเมาส์เพื่อซูม'):'กลับสู่มุมเดิน',2400);
  this.dirty=true
 }
 cycle(){this.setCamera(this.p.fly?'walk':this.iso?'fly':'iso')}
 torch(){this.r.torch=!this.r.torch;this.hud();message(this.r.torch?'เปิดไฟฉาย':'ปิดไฟฉาย',1300);this.dirty=true}
 quality(value,announce=true){
   const r=this.r;
   $('quality').value=value;
   r.tier=value==='auto'?(r.compact?0:1):+value;
   r.budget=value==='auto'&&r.compact?.70:1;
   r.resize();this.slow=this.fast=0;this.dirty=true;
   if(announce)message('คุณภาพภาพ · '+$('quality').selectedOptions[0].textContent)
 }
 async toggleAudio(){
   try{
    const active=await this.audio.toggle();
    $('audioPath').setAttribute('href',active?'#volume':'#mute');
    $('audio').setAttribute('aria-pressed',String(active));
    $('audio').setAttribute('aria-label',active?'ปิดเสียง':'เปิดเสียง');
    $('audio').title=active?'ปิดเสียง':'เปิดเสียง';
    if(this.mode==='play')message(active?'เปิดเสียงตามตำแหน่ง':'ปิดเสียง',1500)
   }catch{$('audio').disabled=true;message('เบราว์เซอร์นี้ไม่รองรับเสียงตามตำแหน่ง')}
 }
 key(e){
  let k=e.code;
  if(!this.ready||e.metaKey||e.altKey||e.ctrlKey&&!['ControlLeft','ControlRight'].includes(k))return;
  if(this.mode==='inspect'){this.cast?.key(e,this);return}
  if(['map','book','help'].includes(this.mode)){
   if(k==='Escape'||(k==='KeyM'||k==='Tab'&&!e.shiftKey)&&this.mode==='map'||k==='KeyB'&&this.mode==='book'){e.preventDefault();this.dismiss();return}
   if(k==='Tab'){
    const items=els('.panel:not([hidden]) :is(button,input,select):not([disabled])');
    if(document.activeElement===items[0]&&e.shiftKey){e.preventDefault();items.at(-1).focus()}
    else if(document.activeElement===items.at(-1)&&!e.shiftKey){e.preventDefault();items[0].focus()}
    return
   }
   if(this.mode!=='map'||!/^Digit[0-9]$/.test(k))return
  }
  if(k==='Enter'&&this.mode==='cover'&&['BODY','CANVAS'].includes(e.target.tagName)){e.preventDefault();this.launch();return}
  if(this.mode==='cover'&&!['KeyM','KeyB'].includes(k)&&!/^Digit[0-9]$/.test(k))return;
  if(/^Digit[0-9]$/.test(k)){e.preventDefault();if(!e.repeat)this.jump((Number(k.at(-1))+9)%10);return}
  if(k==='KeyM'||k==='Tab'&&this.mode==='play'){
   e.preventDefault();if(e.repeat)return;
   if(k==='KeyM'&&this.mode==='play'){this.mapVisible=!this.mapVisible;this.hidden=false;this.hud()}
   else this.panel('map');
   return
  }
  if(k==='KeyB'&&this.cast){e.preventDefault();if(!e.repeat)this.panel('book');return}
  if(this.mode!=='play')return;
  if(!['Space','KeyZ','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyF','KeyC','KeyL','KeyH','KeyR','KeyV','KeyP','KeyT','Tab','Escape','Home','ShiftLeft','ShiftRight','ControlLeft','ControlRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Minus','Equal'].includes(k))return;
  e.preventDefault();this.keys.add(k);if(e.repeat)return;
  switch(k){
   case 'Escape':this.panel('help');break;
   case 'KeyC':this.cycle();break;
   case 'KeyF':this.setCamera(this.p.fly?'walk':'fly');break;
   case 'KeyL':this.torch();break;
   case 'KeyH':this.hidden=!this.hidden;this.hud();break;
   case 'KeyT':this.toggleAudio();break;
   case 'KeyV':this.quality(String((this.r.tier+1)%3));break;
   case 'KeyP':$('showPerf').checked=!$('showPerf').checked;show('readout',$('showPerf').checked);break;
   case 'Home':this.jump(0);break;
   case 'KeyR':this.cast?.nearby(this);break;
   case 'Minus':this.zoom(.14);break;
   case 'Equal':this.zoom(-.14);break;
  }
 }
 look(dx,dy){
  if(this.mode!=='play')return;
  const speed=(this.touch?.20:.112)*this.scale;
  this.p.look(dx*speed,this.iso?0:-dy*speed);
  this.dirty=true
 }
 zoom(amt){
  if(this.mode==='inspect'){this.cast?.zoom(amt);this.dirty=true;return}
  if(this.mode!=='play'||!this.iso)return;
  this.radius=clamp(this.radius*Math.exp(amt),3,55);this.dirty=true
 }
 events(){
  this.clear();
  for(let [name,cb] of Object.entries({
   start:()=>this.launch(),resume:()=>this.launch(),audio:()=>this.toggleAudio(),openHelp:()=>this.panel('help'),menu:()=>this.panel('help'),
   camMode:()=>this.cycle(),torch:()=>this.torch(),inspect:()=>this.cast?.nearby(this)
  }))on(name,cb);
  for(const id of ['location','openMap','mapToggle','toMap'])on(id,()=>this.panel('map'));
  for(const b of els('button.rosterBtn'))events(b,'click',()=>this.panel('book'));
  for(const b of els('.close,#dimmer'))events(b,'click',()=>this.dismiss());
  if(!document.fullscreenEnabled)show('fullscreen',false);
  on('fullscreen',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('fullscreen').disabled=true}});
  events($('quality'),'change',e=>this.quality(e.target.value));
  events($('brightness'),'input',e=>{this.r.exposure=.84*Number(e.target.value)/100;this.dirty=true});
  events($('sensitivity'),'input',e=>{this.scale=+e.target.value*.01});
  events($('showPerf'),'change',e=>show('readout',e.target.checked));
  events(window,'keydown',e=>this.key(e));
  events(window,'keyup',e=>this.keys.delete(e.code));
  events(window,'blur',()=>{this.clear();if(this.mode==='play')this.panel('help')});
  events(document,'visibilitychange',()=>{this.clear();this.audio.level();if(document.hidden&&this.mode==='play')this.panel('help');this.dirty=true});
  events(window,'resize',()=>{this.r.resize();this.dirty=true;if(this.mode==='map')this.maps.full()});
  events(document,'pointerlockchange',()=>{
   const previous=this.locked;
   this.locked=document.pointerLockElement===this.canvas;
   this.canvas.classList.toggle('locked',this.locked);
   if(this.locked&&this.mode!=='play')document.exitPointerLock();
   if(previous&&!this.locked&&this.mode==='play')this.panel('help');
   this.drag=null;
  });
  events(document,'pointerlockerror',()=>this.dragTip());
  events(document,'mousemove',e=>{if(this.locked&&this.mode==='play'&&Math.abs(e.movementX)<900&&Math.abs(e.movementY)<900)this.look(e.movementX,e.movementY)});
  const v=this.canvas;
  const distance=()=>{const a=[...this.contacts.values()];return a.length===2?Math.max(8,Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])):0};
  events(v,'pointerdown',e=>{
   if(!['play','inspect'].includes(this.mode)||e.button>0)return;
   if(this.locked){if(this.cast?.near>=0)this.cast.nearby(this);return}
   if(e.pointerType==='touch'&&!this.touch){this.touch=true;document.body.classList.add('touch');this.hud()}
   const q=[e.clientX,e.clientY];this.contacts.set(e.pointerId,q);this.drag=[...q,performance.now(),...q];
   v.setPointerCapture?.(e.pointerId)
  });
  events(v,'pointermove',e=>{
   let before=this.contacts.get(e.pointerId);
   if(!before||this.locked)return;
   let d1=distance();this.contacts.set(e.pointerId,[e.clientX,e.clientY]);
   if(d1){this.zoom(Math.log(d1/distance()));this.drag=null;return}
   const dx=e.clientX-before[0],dy=e.clientY-before[1];
   if(this.mode==='inspect'){this.cast?.spin(dx,dy);this.dirty=true}
   else this.look(dx,dy)
  });
  const end=e=>{
    const first=this.drag;
    this.contacts.delete(e.pointerId);this.drag=null;
    if(!first||this.locked||e.type!=='pointerup'||performance.now()-first[2]>320||Math.hypot(e.clientX-first[0],e.clientY-first[1])>6)return;
    if(this.mode==='play'&&this.cast?.near>=0&&Math.hypot(e.clientX-innerWidth/2,e.clientY-innerHeight/2)<.24*innerHeight)this.cast.nearby(this);
    else if(this.mode==='play'&&!this.touch)this.capture()
  };
  for(const n of ['pointerup','pointercancel','lostpointercapture'])events(v,n,end);
  events(v,'wheel',e=>{e.preventDefault();this.zoom(clamp(e.deltaY*.0012,-.24,.24))},{passive:false});
  events(v,'contextmenu',e=>e.preventDefault());
  const pad=$('pad');
  const move=e=>{
   if(this.padID!==e.pointerId)return;
   let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
   let r=Math.max(1,Math.hypot(x,y)/(b.width*.32));
   this.pad=[-y/(r*b.width*.32),x/(r*b.width*.32)];
   pad.firstElementChild.style.transform='translate('+(x/r)+'px,'+(y/r)+'px)'
  };
  events(pad,'pointerdown',e=>{this.padID=e.pointerId;pad.setPointerCapture(e.pointerId);move(e)});
  events(pad,'pointermove',move);
  for(const n of ['pointerup','pointercancel','lostpointercapture'])events(pad,n,e=>{if(e.pointerId!==this.padID)return;this.pad=[0,0];this.padID=null;pad.firstElementChild.style.transform=''});
  for(const [k,v]of [['rise',1],['fall',-1]]){
   const b=$(k);events(b,'pointerdown',e=>{b.setPointerCapture(e.pointerId);this.lift=v});
   for(const n of ['pointerup','pointercancel','lostpointercapture'])events(b,n,()=>{this.lift=0})
  }
 }
 advance(dt){
  const p=this.p,h=k=>this.keys.has(k)?1:0;
  let old=[p.x,p.y,p.eye,p.yaw,p.pitch];
  p.look((h('ArrowRight')-h('ArrowLeft'))*dt*87,this.iso?0:(h('ArrowUp')-h('ArrowDown'))*dt*63);
  p.step(h('KeyW')-h('KeyS')+this.pad[0],h('KeyD')-h('KeyA')+this.pad[1],Math.max(h('Space'),h('KeyE'))-h('KeyQ')+this.lift,h('ShiftLeft')||h('ShiftRight'),h('KeyZ')||h('ControlLeft')||h('ControlRight'),dt);
  if(old[0]!==p.x||old[1]!==p.y||Math.abs(old[2]-p.eye)>1e-5||old[3]!==p.yaw||old[4]!==p.pitch)this.dirty=true;
  this.audio.frame(this.camera(),p,Math.hypot(old[0]-p.x,old[1]-p.y)*.9,dt)
 }
 timing(t,dt){
   this.frameCount++;this.sumTime+=Math.min(.3,dt);
   if(this.sumTime<1.4)return;
   const fps=this.frameCount/this.sumTime,r=this.r;
   this.sumTime=0;this.frameCount=0;
   setText('readout',Math.round(fps)+' FPS  ·  '+r.w+' × '+r.h+'  ·  '+(r.drawn/1e6).toFixed(2)+' M');
   if(this.mode!=='play'||$('quality').value!=='auto')return;
   this.slow=fps<26?this.slow+1:0;this.fast=fps>54?this.fast+1:0;
   if(this.slow>=2&&r.budget>.52){r.budget=Math.max(.52,r.budget*.86);if(r.budget<.68)r.tier=0;this.slow=0;r.resize();this.dirty=true}
   if(this.fast>=6&&r.budget<1){r.budget=Math.min(1,r.budget*1.08);if(r.budget>.77&&!r.compact)r.tier=1;this.fast=0;r.resize();this.dirty=true}
 }
 frame(t){
  if(!this.ready)return;
  try{
   let gap=Math.max(.0001,(t-this.last)*.001),dt=Math.min(.11,gap);this.last=t;
   const play=this.mode==='play',view=this.mode==='inspect';
   if(play)this.advance(dt);
   if(this.cast&&(play||view)){
    if(!this.reduced)this.anim+=dt;
    this.cast.update(this,this.anim,dt);
    if(!this.reduced||view)this.dirty=true
   }
   if(play&&(t-this.lastUpdate>67)){if(!this.hidden)this.maps.mini();this.lastUpdate=t}
   if(this.dirty||play&&$('showPerf').checked){
    this.r.draw(this.camera());this.dirty=false;
    if(play||view)this.timing(t,gap)
   }
   requestAnimationFrame(this.frame)
  }catch(e){this.ready=false;reportError(e)}
 }
}
const explorer=new Explorer();
explorer.boot().catch(reportError);

})();
