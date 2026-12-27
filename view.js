/* Biolab 5 — Phase 4 survey. Positions in metres: X north, Y east, Z up. */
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
   const result=await fetch('./hall.b5z?v='+BUILD.sha.slice(0,12),{credentials:'omit'});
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
 const wet=packed.slice(manifest.wetOffset,manifest.wetOffset+1120**2);
 if(wet.length!==1120**2||manifest.wetSHA!==BUILD.wetSHA||manifest.wade.length!==4)throw Error('ไม่พบข้อมูลระดับน้ำ');
 const clips=manifest.wade.map(c=>({rate:c.rate,pcm:new Int16Array(packed.slice(c.start,c.start+c.frames*2).buffer)}));
 const radius=manifest.occlusion;
 const shadows=packed.subarray(radius.start,radius.start+radius.w*radius.h);
 return {manifest,field,packed,wet,clips,shadows};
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
 table.push(.014,.024,.017,7,.117,.154,.052,0,.106,0,0,0);
 return new Float32Array(table)
}

const BUILD={"sha":"e06747044323f3bed713c35291e71cf3ca75e7be75a33d927b7b6d50ce9aba4a","mapSHA":"cf818738a2a71ec7cd3574a6b40221298e128aca9d2cb25564f4def581c2cdbd","wetSHA":"d8d2beb2d0309abcc00b9adb0fe2f5391da57bbac26515ff0e03c8a326690ee9","lightDepth":{"start":138460352,"w":3584,"h":2240,"size":112,"scale":17,"width":32,"lights":631,"usable":621},"wetCount":21894,"bytes":15454443,"triangles":5096619,"meshes":161,"lights":678,"vertices":7572818,"errorAxisMm":1.171112060546875,"cast":{"sha":"0291dc0328a07cbfd8501abf0d4f9834609d5ba708b7bd8fee9e9103030eeaea","count":13,"subjects":19,"triangles":2015166,"bytes":8518822,"errorMm":0.017642974853515625,"models":[{"id":3208,"role":"Guillotine Cross","element":"Poison","height":1.9388,"offset":0,"v":83397,"n":483867,"lo":[-0.5465038418769836,-0.3481588065624237,1.1641532182693481e-10],"span":[1.0788438320159912,0.9586441516876221,1.9388293027877808],"axisErrorMm":0.014901161193847656},{"id":3209,"role":"Arch Bishop","element":"Holy","height":2.1149,"offset":3436614,"v":90579,"n":531732,"lo":[-0.41487744450569153,-0.44459059834480286,0],"span":[0.9230538606643677,0.8155622482299805,2.114870548248291],"axisErrorMm":0.01621246337890625},{"id":3210,"role":"Warlock","element":"Ghost","height":2.0174,"offset":7193964,"v":83747,"n":490650,"lo":[-0.4307360053062439,-0.41782912611961365,1.1641532182693481e-10],"span":[0.9532058238983154,0.8074418902397156,2.0174200534820557],"axisErrorMm":0.015497207641601562},{"id":3211,"role":"Ranger","element":"Wind","height":1.9862,"offset":10664010,"v":78004,"n":456966,"lo":[-0.46564051508903503,-0.4324027895927429,0],"span":[0.7707095146179199,0.9367316961288452,1.9861729145050049],"axisErrorMm":0.0152587890625},{"id":3212,"role":"Mechanic","element":"Water","height":2.0856,"offset":13895946,"v":83313,"n":484818,"lo":[-0.5675859451293945,-0.3996375799179077,0],"span":[1.2885494232177734,0.940248429775238,2.085550546646118],"axisErrorMm":0.015974044799804688},{"id":3213,"role":"Rune Knight","element":"Fire","height":2.1189,"offset":17334852,"v":86943,"n":502068,"lo":[-0.546576976776123,-0.47785302996635437,1.1641532182693481e-10],"span":[1.1782805919647217,1.01216459274292,2.1189212799072266],"axisErrorMm":0.01621246337890625},{"id":3226,"role":"Royal Guard","element":"Holy","height":2.2985,"offset":20908098,"v":85781,"n":495333,"lo":[-0.8178430795669556,-0.48117074370384216,1.1641532182693481e-10],"span":[1.4677292108535767,1.2588311433792114,2.298516035079956],"axisErrorMm":0.017642974853515625},{"id":3227,"role":"Geneticist","element":"Fire","height":2.0282,"offset":24433488,"v":78522,"n":458070,"lo":[-0.4414259195327759,-0.44779038429260254,0],"span":[0.8828518390655518,0.7762230038642883,2.0282444953918457],"axisErrorMm":0.015497207641601562},{"id":3228,"role":"Sorcerer","element":"Ghost","height":1.9499,"offset":27679164,"v":86320,"n":505632,"lo":[-0.43358513712882996,-0.44471025466918945,1.1641532182693481e-10],"span":[0.8675280809402466,0.9011352062225342,1.9498963356018066],"axisErrorMm":0.014901161193847656},{"id":3229,"role":"Sura","element":"Water","height":2.0475,"offset":31255452,"v":62448,"n":364722,"lo":[-0.5516539812088013,-0.32560694217681885,1.1641532182693481e-10],"span":[1.047569990158081,0.8978589177131653,2.047511577606201],"axisErrorMm":0.015735626220703125},{"id":3230,"role":"Shadow Chaser","element":"Poison","height":1.9214,"offset":33838404,"v":84240,"n":489960,"lo":[-0.5567397475242615,-0.4209606647491455,5.820766091346741e-11],"span":[1.0599188804626465,0.851418137550354,1.9213893413543701],"axisErrorMm":0.014662742614746094},{"id":3231,"role":"Maestro","element":"Wind","height":2.0974,"offset":37314564,"v":57394,"n":334650,"lo":[-0.5790243744850159,-0.334134042263031,1.1641532182693481e-10],"span":[1.146446704864502,0.7134969830513,2.097360134124756],"axisErrorMm":0.01609325408935547},{"id":3232,"role":"Wanderer","element":"Wind","height":2.0081,"offset":39686256,"v":76403,"n":447030,"lo":[-0.53150874376297,-0.44463104009628296,0],"span":[1.4978727102279663,1.1099299192428589,2.0080554485321045],"axisErrorMm":0.015377998352050781}],"placements":[{"id":1,"model":3208,"x":71.375,"y":145.625,"z":-360,"scale":1,"yaw":215,"camera":[70.691202,142.407981,12,-10.89989]},{"id":2,"model":3209,"x":131.125,"y":260.125,"z":220,"scale":1,"yaw":120,"camera":[134.389374,259.724185,277,-10.89989]},{"id":3,"model":3210,"x":165.375,"y":179.625,"z":0,"scale":1,"yaw":265,"camera":[162.471083,178.08096,62,-10.89989]},{"id":4,"model":3211,"x":35.375,"y":211.125,"z":360,"scale":1,"yaw":102,"camera":[38.0691,209.238571,305,-10.89989]},{"id":5,"model":3212,"x":157.625,"y":140.625,"z":630,"scale":1,"yaw":34,"camera":[158.25255,143.853463,191,-10.89989]},{"id":6,"model":3213,"x":133.625,"y":126.125,"z":630,"scale":1,"yaw":164,"camera":[135.694765,123.569053,321,-10.89989]},{"id":7,"model":3226,"x":149.375,"y":60.375,"z":210,"scale":1,"yaw":59,"camera":[151.30816,63.035767,216,-10.89989]},{"id":8,"model":3227,"x":251.125,"y":137.375,"z":324,"scale":1,"yaw":336,"camera":[248.719659,139.618017,133,-10.89989]},{"id":9,"model":3228,"x":211.125,"y":130.625,"z":-360,"scale":1,"yaw":1,"camera":[209.892961,133.674405,158,-10.89989]},{"id":10,"model":3229,"x":86.125,"y":94.125,"z":0,"scale":1,"yaw":109,"camera":[89.405877,94.354421,266,-10.89989]},{"id":11,"model":3230,"x":122.625,"y":177.125,"z":0,"scale":1,"yaw":119,"camera":[124.649842,174.53332,322,-10.89989]},{"id":12,"model":3231,"x":35.875,"y":63.875,"z":370,"scale":1,"yaw":26,"camera":[36.047127,67.159382,183,-10.89989]},{"id":13,"model":3232,"x":169.875,"y":83.125,"z":0,"scale":1,"yaw":10,"camera":[169.135161,86.329595,167,-10.89989]},{"id":14,"model":3208,"x":196.625,"y":145.625,"z":-360,"scale":1,"yaw":169,"camera":[195.941202,142.407981,12,-10.89989]},{"id":15,"model":3210,"x":27.625,"y":139.875,"z":324,"scale":1,"yaw":106,"camera":[30.889374,140.275815,263,-10.89989]},{"id":16,"model":3211,"x":214.875,"y":177.625,"z":0,"scale":1,"yaw":263,"camera":[212.026739,175.980556,60,-10.89989]},{"id":17,"model":3228,"x":104.375,"y":190.875,"z":0,"scale":1,"yaw":205,"camera":[104.260219,187.588115,2,-10.89989]},{"id":18,"model":3229,"x":132.125,"y":72.375,"z":210,"scale":1,"yaw":207,"camera":[129.605565,70.260943,50,-10.89989]},{"id":19,"model":3230,"x":193.875,"y":100.875,"z":0,"scale":1,"yaw":206,"camera":[191.392844,98.717295,49,-10.89989]}]}};
const shader={"wGeom":"#version 300 es\nprecision highp float;\nprecision highp int;\nlayout(location=0)in vec3 pos;\nlayout(location=1)in vec3 norm;\nlayout(location=2)in float material;\nuniform vec3 lo,span,eye,R,U,F;\nuniform vec4 frustum;\nuniform bool orthographic;\nout vec3 P;\nout vec3 N;\nflat out int slot;\nvoid main(){\n P=pos*span+lo;N=norm;slot=int(material+.5);\n vec3 q=P-eye;\n float d=dot(q,F),z0=frustum.z,z1=frustum.w;\n float w=orthographic?1.:d;\n float z=orthographic?(2.*d-z1-z0)/(z1-z0):((z1+z0)*d-2.*z1*z0)/(z1-z0);\n gl_Position=vec4(dot(q,R)/frustum.x,dot(q,U)/frustum.y,z,w);\n}\n","wSurface":"#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler3D;\nin vec3 P;\nin vec3 N;\nflat in int slot;\nlayout(location=0)out vec4 base;\nlayout(location=1)out vec4 detail;\nuniform vec3 eye;\nuniform float reflectedFloor;\nuniform sampler2D palette;\nuniform sampler3D grain;\nfloat noise3(vec3 p){\n vec3 f=fract(p);\n vec3 k=f*f*(3.-2.*f)-f;\n return textureLod(grain,(p+k+.5)/64.,0.).r;\n}\nfloat fbm(vec3 p){\n return .5+.40*(noise3(p)-.5)+.235*(noise3(p.yzx*2.073+12.73)-.5)+.142*(noise3(p.zxy*4.323+7.912)-.5);\n}\nvec2 octa(vec3 n){\n n/=abs(n.x)+abs(n.y)+abs(n.z);\n vec2 q=n.xy;\n if(n.z<0.)q=(1.-abs(q.yx))*mix(vec2(-1),vec2(1),step(vec2(0.),q));\n return q*.5+.5;\n}\nvoid main(){\n if(P.z<reflectedFloor)discard;\n vec4 a0=texelFetch(palette,ivec2(0,slot),0),a1=texelFetch(palette,ivec2(1,slot),0),a2=texelFetch(palette,ivec2(2,slot),0);\n vec3 p=P.yxz,n=normalize(N),V=normalize(eye-P);\n if(dot(V,n)<0.)n=-n;\n float dist=length(eye-P),mode=a0.w,metal=a1.w,rough=a2.x,glow=a2.y,h=0.;\n vec3 low=a0.xyz,high=a1.xyz,color=low;\n float a=fbm(p*.38+vec3(31.07,6.7,13.3));\n float c=fbm(p*5.7+vec3(7.4,8.2,6.41));\n float f=mix(fbm(p*72.),.50,smoothstep(3.5,19.,dist));\n float t=.5+.80*(mix(a,c,.49)-.5);\n vec3 tint=mix(vec3(.0074,.0059,.0086),low,clamp((t-.26)/.225,0.,1.));\n tint=mix(tint,high,clamp((t-.485)/.205,0.,1.));\n if(mode>.5&&mode<2.5){\n   float wash=fbm(p*vec3(2.14,2.37,.23));\n   float ox=1.-smoothstep(mode>1.5?.397:.413,mode>1.5?.451:.469,mix(mix(t,f,.15),wash,.21));\n   ox*=mix(.92,.49,smoothstep(.55,.88,n.z));\n   ox=clamp(ox*a2.z,0.,1.);\n   vec3 rust=mix(vec3(.016,.0086,.011),vec3(.093,.03,.012),clamp((c-.31)/.198,0.,1.));\n   rust=mix(rust,vec3(.327,.136,.048),clamp((c-.508)/.152,0.,1.));\n   color=mix(tint,rust,ox);\n   rough=mix(mix(.32,.58,clamp((f-.32)/.35,0.,1.)),.805,ox);\n   metal=mix(metal,.09,ox);\n   h=(mix(c,f,.48)-ox*.285)*.0031;\n }else if(mode>2.5&&mode<3.5){\n   float mineral=fbm(p*vec3(1.6,1.65,.12)+.31*c);\n   color=mix(tint,low,.27)*(.68+.62*mineral);\n   color*=mix(vec3(.52,.49,.51),vec3(1.),smoothstep(.33,.54,.74*mineral+.26*a));\n   rough=mix(.49,.9,clamp((c-.35)/.30,0.,1.));\n   h=mix(c,f,.5)*.0087;\n }else if(mode>3.5&&mode<4.5){\n   float a3=fbm(p*.82+vec3(3.71,24.,2.3));\n   float wet=1.-smoothstep(.37,.47,mix(a3,c,.2));\n   float x=abs((a+.45*a3+.052*c+.015*f)-.659);\n   float thin=1.-smoothstep(.00032,.0028+min(.006,dist*.00027),x);\n   float crack=thin*(1.-smoothstep(4.,22.,dist))*smoothstep(.43,.60,a3);\n   tint=mix(tint,mix(low,high,.12),.36);\n   color=mix(tint,tint*vec3(.51,.50,.54),wet);\n   color=mix(color,vec3(.024,.018,.023),crack*.76);\n   rough=mix(mix(.44,.84,clamp((c-.29)/.39,0.,1.)),.18,wet);\n   h=mix(mix(c,f,.46)-crack*.21,.5,wet*.94)*.008;\n }else if(mode>4.5&&mode<5.5){\n   float edge=pow(1.-clamp(abs(dot(V,n)),0.,1.),1.7);\n   color=mix(low,high,clamp(.32+edge*.62+(c-.5)*1.85,0.,1.));\n   color=mix(color,vec3(.68,1.,.955),smoothstep(.59,.95,edge));h=c*.007;\n }else if(mode>5.5)color=low*(.86+.28*c);\n if(mode>.5&&mode<4.5)color*=mix(.68,1.07,clamp((f-.30)/.38,0.,1.));\n // Waterline and leaching follow the actual cistern elevations.\n if(P.z<-4.2&&mode<5.5){\n   float z0=P.y>45.?(P.x>0.?-5.25:-5.16):(P.x>57.375?-5.08:-5.26);\n   float wet=1.-smoothstep(-.04,.218,P.z-z0+.095*(f-.5)+.205*(c-.5));\n   float line=1.-smoothstep(.01,.05,abs(P.z-z0-.07-.15*(c-.5)));\n   float moss=smoothstep(.36,.65,c)*smoothstep(.43,.7,a);\n   color=mix(color,color*vec3(.46,.53,.44)+moss*vec3(.02,.035,.008),wet);\n   color=mix(color,vec3(.105,.125,.048),line*.37);\n   rough=mix(rough,.224,wet*.68);\n }\n if(a2.w>.5){\n  float trail=fbm(p*vec3(14.,14.,1.15));\n  float wash=smoothstep(.54,.68,.66*trail+.34*a)*(.08+.34*(1.-abs(n.z)));\n  color=mix(color,color*vec3(.43,.32,.26),wash);\n  rough=mix(rough,.68,wash);h+=trail*.00053;\n }\n vec3 dx=dFdx(P),dy=dFdy(P),ca=cross(dy,n),cb=cross(n,dx);\n float denom=dot(dx,ca);\n vec3 grad=(ca*dFdx(h)+cb*dFdy(h))*sign(denom)/max(abs(denom),.00000001);\n n=normalize(n-grad*(1.-.88*smoothstep(3.,18.,dist))/(1.+length(grad)));\n base=vec4(sqrt(max(color,vec3(.001))),mode>6.5?1.:min(.97,glow/16.));\n detail=vec4(octa(n),clamp(rough,.12,.96),clamp(metal,0.,1.));\n}\n","wScreen":"#version 300 es\nprecision highp float;\nout vec2 uv;\nvoid main(){\n vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));\n uv=q;gl_Position=vec4(q*2.-1.,0.,1.);\n}\n","wTiny":"#version 300 es\nprecision highp float;\nvoid main(){}\n","wBeauty":"#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DShadow;\nprecision highp usampler2D;\nin vec2 uv;\nout vec4 result;\nuniform sampler2D albedoTex,normalTex,zTex,lamps,shapes,bulbDepth;\nuniform vec4 bulbParams;\nuniform highp usampler2D tiles;\nuniform highp sampler2DShadow shadows;\nuniform vec3 eye,R,U,F,sunF,sunC;\nuniform vec4 frustum;\nuniform vec2 invRes;\nuniform float atlasPx,torch,strength;\nuniform bool ortho;\nuniform int tier;\nuniform bool hasCast;\nuniform sampler2D contact;\nuniform vec4 foot[24],pivot[24];\n// The final atlas tile indexes the closest instance. Each preceding tile was\n// ray-traced in model coordinates from its actual boots, hem, and silhouette.\nfloat underfoot(vec3 P,out float glow){\n glow=0.;\n if(!hasCast)return 1.;\n ivec2 cell=ivec2(floor(P.xy*.5))+64;\n if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(128))))return 1.;\n ivec2 texSize=textureSize(contact,0);\n int i=int(texelFetch(contact,texSize-128+cell,0).r*255.+.5)-1;\n if(i<0||i>=24)return 1.;\n vec4 a=foot[i],b=pivot[i];\n vec3 rel=P-a.xyz;\n if(abs(rel.z)>.38||dot(rel.xy,rel.xy)>a.w*a.w)return 1.;\n vec2 offset=vec2(dot(rel.xy,vec2(-b.y,b.x)),dot(rel.xy,b.xy));\n vec2 uv=(offset/a.w*.5+.5);\n float occ=texture(contact,(uv+b.zw)*.25).r;\n float range=length(offset)/a.w;\n float edge=1.-smoothstep(.72,.97,range);\n glow=exp(-range*range*8.8)*edge*(1.-smoothstep(.075,.38,abs(rel.z)))*(1.-.72*occ);\n return 1.-occ*edge*(1.-smoothstep(.09,.38,abs(rel.z)))*.93;\n}\nfloat sat(float k){return clamp(k,0.,1.);}\nfloat fourth(float x){float a=x*x;return a*a;}\nfloat linearZ(float d){float f=frustum.w,n=frustum.z;return ortho?mix(n,f,d):(f*n)/(f-d*(f-n));}\nvec3 normalFrom(vec2 e){\n vec2 p=2.*e-1.;vec3 v=vec3(p.xy,1.-abs(p.x)-abs(p.y));\n v.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),v.xy))*sat(-v.z);\n return normalize(v);\n}\nvec3 rayOff(vec2 t){return R*((t.x*2.-1.)*frustum.x)+U*((t.y*2.-1.)*frustum.y);}\nvec3 offset3D(vec2 t,float z){return F*z+rayOff(t)*(ortho?1.:z);}\n    float bump(float x,float center,float width) {\n        float a=sat(1.0-abs(x-center)/width);\n        return a*a*(3.-2.*a);\n    }\n    float integrate(vec3 eye,vec3 ray,float limit,vec3 key,vec3 axis,bool blue)\n    {\n        vec3 L=normalize(axis);\n        vec3 a=eye-key-L*dot(eye-key,L);\n        vec3 b=ray-L*dot(ray,L);\n        float A=max(.000001,dot(b,b));\n        float B=dot(a,b);\n        float C=dot(a,a)-67.24;\n        float disc=B*B-A*C;\n        if (disc<0.)return 0.;\n        float dz=abs(ray.z)<1.e-6?.000001:ray.z;\n        float z0=(2.75-eye.z)/dz;\n        float z1=(41.-eye.z)/dz;\n        float t0=max(max((-B-sqrt(disc))/A,0.),min(z0,z1));\n        float t1=min(min((-B+sqrt(disc))/A,limit),max(z0,z1));\n        if (t0>=t1)return 0.;\n        vec3 F=vec3(-.055,1.,-(L.y-.055*L.x)/L.z);\n        vec3 G=vec3(.845,1.,-(L.y+.845*L.x)/L.z);\n        int count=blue?24:12;\n        float span=(t1-t0)/float(count);\n        float energy=0.;\n        for(int i=0;i<count;i++){\n            float t=t0+(float(i)+.5)*span;\n            vec3 q=eye+ray*t;\n            vec3 side=a+b*t;\n            float h=smoothstep(3.5,9.3,q.z);\n            float fall=1.0-smoothstep(6.6,40.15,q.z);\n            float scale=1.-.0056*q.z;\n            float r2=dot(side,side)/(scale*scale);\n            float base=1.0-smoothstep(0.0,blue?52.5:62.,r2);\n            float weight=(.11+.89*h)*fall*fall*base*base;\n            float u=.50+(dot(q-key,F)+.423)*.064/scale;\n            float v=.50+(dot(q-key,G)+.522)*.0465/scale;\n            float bandA=.17+1.62*bump(u,.37,.059)+1.96*bump(u,.57,.095)+.98*bump(u,.756,.073)+.52*bump(u,.20,.055);\n            float bandB=.38+.81*bump(v,.327,.092)+1.47*bump(v,.487,.063)+1.2*bump(v,.642,.087)+.52*bump(v,.767,.071);\n            float dust=1.+.192*sin(dot(q,vec3(.621,.044,.516))+.43*sin(q.x*.41))+.12*sin(dot(q,vec3(-.24,.953,.21)))+.063*sin(dot(q,vec3(.83,-1.15,.6)));\n            float apertures=blue?(.112+bandA*bandB):(.25+.57*bandA*bandB);\n            energy+=weight*apertures*dust/(1.+.012*t);\n        }\n        float phase=.82+.38*sat(dot(-ray,L));\n        return energy*span*phase;\n    }\nvec3 air(vec3 O,vec3 D,float stop){\n if(ortho||length(O)>164.)return vec3(0.);\n float cool=integrate(O,D,stop,vec3(22.,-29.7,43.),vec3(-.444328,.537119,-.716991),true);\nfloat amber=integrate(O,D,stop,vec3(13.14,24.41,37.3),vec3(-.362549,-.510052,-.780003),false);\nreturn cool*.0035*vec3(.30,.48,1.)+amber*.00124*vec3(1.,.445,.176);\n\n}\nfloat visibility(int k,vec3 world,vec3 n,float ndot){\n vec4 o=texelFetch(shapes,ivec2(0,k),0),f=texelFetch(shapes,ivec2(1,k),0),\n      r=texelFetch(shapes,ivec2(2,k),0),u=texelFetch(shapes,ivec2(3,k),0),rect=texelFetch(shapes,ivec2(4,k),0);\n vec3 v=world-o.xyz; float z=dot(v,f.xyz), invSize=atlasPx/rect.z;\n float size=r.w*(o.w>.5?1.:z);\n if(z<=u.w || z>=f.w)return 1.;\n float stepSize=2.*size*invSize;\n v+=n*clamp(.001+stepSize*.75*(1.-.65*ndot),.002,.115);\n z=dot(v,f.xyz);size=r.w*(o.w>.5?1.:z);\n vec2 st=vec2(dot(v,r.xyz),dot(v,u.xyz))/size;\n float margin=max(abs(st.x),abs(st.y));\n if(margin>=.999)return 1.;\n vec2 t=(st*.5+.5)*rect.z+rect.xy;\n z-=clamp(.001+.52*stepSize,.002,.065);\n float zVal=o.w>.5?(z-u.w)/(f.w-u.w):(f.w/(f.w-u.w))*(1.-u.w/max(.001,z));\n float compare=texture(shadows,vec3(t,zVal));\n if((tier>0 && compare<.9999) || (tier>1&&k<8)){\n   vec2 d=vec2(.66,.34)*atlasPx;\n   compare=compare*.24+.19*(texture(shadows,vec3(t+d,zVal))+texture(shadows,vec3(t-d,zVal))+\n            texture(shadows,vec3(t+vec2(d.y,-d.x),zVal))+texture(shadows,vec3(t+vec2(-d.y,d.x),zVal)));\n }\n return mix(.073+.927*compare,1.,smoothstep(.89,.995,margin));\n}\n// Radial depth at each bulb in an offline octahedral shadow atlas.\nfloat pointVis(float id,vec3 dv,vec3 n,float dist,float incidence){\n if(id<0.||dist>16.96||tier==0)return 1.;\n float resolution=bulbParams.x;\n float footprint=dist*3.68/resolution;\n vec3 d=-dv+n*(.009+footprint*.69*(1.-incidence));\n float testDist=max(.0,length(d)-.012-footprint*mix(1.64,.67,incidence));\n d/=max(.001,abs(d.x)+abs(d.y)+abs(d.z));\n vec2 q=d.xy;\n if(d.z<0.)q=(1.-abs(q.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),q));\n vec2 texel=(q*.5+.5)*resolution-.5;\n vec2 center=floor(vec2(mod(id,bulbParams.y),id/bulbParams.y))*resolution;\n float vis=0.;\n // Depth comparisons are evaluated prior to interpolation to prevent bleeding.\n float feather=clamp(.016+.47*footprint,.028,.15);\n vec2 f=fract(texel);\n for(int j=0;j<4;j++){\n  vec2 off=vec2(j&1,j>>1);\n  ivec2 coord=ivec2(center+clamp(floor(texel)+off,vec2(0.),vec2(resolution-1.)));\n  float reach=texelFetch(bulbDepth,coord,0).r;\n  vec2 w=mix(1.-f,f,off);\n  vis+=w.x*w.y*smoothstep(testDist-feather,testDist+feather,reach*reach*bulbParams.z);\n }\n return mix(.087,1.,vis);\n}\nfloat ambientOcc(vec3 n,vec3 relative,float z){\n if(ortho||z>63.||tier==0)return 1.;\n float pixels=clamp(.48/(z*frustum.y*invRes.y),4.,58.);\n vec2 d=vec2(.814,.581);\n float occ=0.;\n for(int i=0;i<12;i++){\n   d=mat2(-.73737,.67549,-.67549,-.73737)*d;\n   vec2 coord=uv+invRes*d*(2.+float(i)*pixels*.08333);\n   float z1=linearZ(texture(zTex,coord).r);\n   vec3 v=offset3D(coord,z1)-relative;\n   float len=length(v);\n   occ+=sat((dot(n,v)-.008)/max(.003,len)-.1)*sat(1.-len/1.12);\n }\n return clamp(1.-occ*.195,.37,1.);\n}\nvec3 illuminate(vec3 n,vec3 V,vec3 L,vec3 c,float rough,float metal,float soft){\n float NL=sat(dot(n,L)),NV=max(.025,dot(V,n));\n vec3 H=normalize(V+L);\n float NH=sat(dot(n,H)),HV=sat(dot(V,H));\n float aa=clamp(rough*rough+.45*soft,.028,1.);\n float a2=aa*aa,d=NH*NH*(a2-1.)+1.;\n float D=a2/(3.14159265*d*d+.000004);\n float k=(rough+1.)*(rough+1.)*.125;\n float vis=.25/((NL*(1.-k)+k)*(NV*(1.-k)+k));\n vec3 f0=mix(vec3(.04),c,metal);\n vec3 fres=f0+(1.-f0)*fourth(1.-HV)*(1.-HV);\n vec3 kd=(1.-fres)*(1.-metal);\n return NL*(kd*c*.31831+fres*D*vis);\n}\nvec3 tonemap(vec3 c){\n c=max(vec3(0),c*strength);\n // A soft highlight shoulder preserves color in bright fixture pools.\n c*=.98/(1.+.168*max(max(c.r,c.g),c.b));\n vec3 y=c*(2.51*c+vec3(.03))/(c*(2.43*c+vec3(.59))+vec3(.14));\n return pow(max(vec3(0),y),vec3(.454545));\n}\nvoid main(){\n float dep=texture(zTex,uv).r, z=linearZ(dep);\n vec3 delta=offset3D(uv,z),P=eye+delta;\n vec3 D=ortho?F:normalize(delta);\n float dist=length(delta);\n vec3 bg=vec3(.017,.020,.045)*pow(max(.02,1.-max(0.,D.z)*1.42),3.);\n vec3 fog=air(eye,D,dist);\n if(dep>=.9999999){\n   result=vec4(tonemap(bg+fog),0.);\n   return;\n }\n vec4 base=texture(albedoTex,uv), m=texture(normalTex,uv);\n vec3 c=base.rgb*base.rgb, N=normalFrom(m.xy);\n if(base.a>.99){\n  vec2 a=m.xy*2.-1.;a*=abs(a);\n  N=vec3(a,sqrt(max(.001,1.-dot(a,a))));\n }\n vec3 V=-D;\n if(dot(N,V)<0.)N=-N;\n bool water=base.a>.99;\n bool actor=base.a>.49&&base.a<.977;\n float r=m.b,mt=water?.012:m.a,glow=water?.055:(actor?clamp((base.a-.5)/.45,0.,1.)*1.8:base.a*16.);\n float alias=min(1.,dist*.017);\n r=mix(r,max(.43,r),alias);\n float ao=ambientOcc(N,delta,z);\n float vz=N.z*.5+.5;\n vec3 light=c*mix(vec3(.067,.051,.051),vec3(.167,.175,.231),vz)*ao;\n vec3 L=-sunF;\n float nl=sat(dot(N,L));\n float shadow=1.;\n if(nl>.001){\n  float r2=max(abs(dot(P,texelFetch(shapes,ivec2(2,0),0).xyz)),abs(dot(P,texelFetch(shapes,ivec2(3,0),0).xyz)));\n  shadow=visibility(r2<32.?0:1,P,N,nl);\n  light+=illuminate(N,V,L,c,r,mt,.015)*sunC*shadow;\n }\n ivec2 tile=ivec2(floor(P.xy/2.25))+ivec2(58);\n if(all(greaterThanEqual(tile,ivec2(0)))&&all(lessThan(tile,ivec2(116)))){\n  uvec4 batch=uvec4(0);\n  for(int j=0;j<20;j++){\n   if((j&3)==0)batch=texelFetch(tiles,ivec2(tile.x*5+j/4,tile.y),0);\n   int idx=int(batch[j&3])-1;if(idx<0)break;\n   vec4 pos=texelFetch(lamps,ivec2(0,idx),0);\n   vec3 dv=pos.xyz-P;\n   float ss=dot(dv,dv);if(ss>pos.w*pos.w||ss<.000005)continue;\n   float ds=sqrt(ss);\n   L=dv/ds;nl=dot(L,N);\n   vec4 fwd=texelFetch(lamps,ivec2(1,idx),0);\n   vec4 power=texelFetch(lamps,ivec2(2,idx),0),spec=texelFetch(lamps,ivec2(3,idx),0);\n   float falloff=1.-fourth(ds/pos.w);\n   float gain=falloff*falloff/(ss+max(.001,power.w*power.w));\n   float axis=-dot(fwd.xyz,L);\n   if(fwd.w>1.5)gain*=smoothstep(spec.x,max(spec.x+.00002,spec.y),axis);\n   else if(fwd.w>.5)gain*=max(0.,axis);\n   if(gain<=.0000002)continue;\n   float vis=1.;\n   if(spec.z>-.5 && nl>-.1)vis=visibility(int(spec.z+.1),P,N,max(.0,nl));\n   else if(spec.w>-.5&&nl>.0)vis=pointVis(spec.w,dv,N,ds,nl);\n   if(spec.w>-.5){\n    // Smooth area-light response at the glass instead of hard clipped white spots.\n    gain*=.65+.35*smoothstep(.2,1.92,ds);\n   }\n   vec3 direct=illuminate(N,V,L,c,r,mt,min(.6,power.w/ds));\n   if(water)direct*=.81;\n   vec3 bounce=c*.0124*ao*(1.-.55*mt)*mix(.63,1.,vis);\n   if(water){\n     float glint=pow(sat(dot(N,normalize(V+L))),64.);\n     direct+=vec3(.013,.016,.014)*(glint*1.4+.23)*m.a;\n   }\n   light+=power.rgb*gain*(direct*vis+bounce);\n  }\n }\n if(torch>.5){\n  float angle=dot(F,D);\n  float flux=43.*smoothstep(.829,.981,angle)*sat(1.-fourth(dist/15.5))/(.16+dist*dist);\n  light+=illuminate(N,V,V,c,r,mt,.09)*vec3(1.,.87,.68)*flux;\n }\n if(actor){\n   // Separate key from rim, preserving dark burgundy folds on the\n   // unlit side. Both sources use the same GGX roughness as the hall.\n   vec3 key=normalize(-R*.86+U*.77+V*.47);\n   vec3 back=normalize(R*.86+U*.36-V*.61);\n   float side=smoothstep(-.34,.71,dot(N,key));\n   float facing=sat(dot(N,V));\n   float rim=pow(1.-facing,2.7);\n   float edge=sat(dot(N,back));\n   light*=mix(vec3(.33,.192,.207),vec3(.56,.453,.472),side);\n   light+=illuminate(N,V,key,c,r,mt,.225)*vec3(.59,.55,.60);\n   light+=c*vec3(.041,.008,.015)*(1.-side);\n   vec3 lobe=illuminate(N,V,back,c,r,mt,.149);\n   light+=lobe/(1.+1.38*lobe)*vec3(1.75,.006,.027);\n   light+=vec3(.42,.001,.012)*rim*(.16+1.8*edge);\n   light+=vec3(.155,.0006,.003)*pow(edge,2.7);\n   // Long soft reflections break up broad armour panels. Avoid a flat\n   // specular wash on the skin, cloth, and leather.\n   vec3 mirror=reflect(-V,N);\n   float bar=pow(max(0.,1.-abs(dot(mirror,U)-.52)),9.);\n   float shine=mt*(1.-r)*bar*smoothstep(-.06,.65,dot(mirror,-R));\n   light+=mix(c,vec3(.77,.86,1.),.16)*shine*.38;\n }else if(dist<36.&&N.z>.12){\n   float stain;\n   light*=underfoot(P,stain);\n   light+=stain*(.46+.54*N.z)*mix(vec3(.050,.0006,.002),c*vec3(.87,.009,.014),.45);\n }\n light=light*mix(.42,1.,ao)+glow*c;\n if(water){\n   // Rim glints along the traveling crests, never a flat diagrammatic ring.\n   light+=m.a*(c*.186+vec3(.013,.018,.016));\n }\n float mist=1.-exp(-.0063*dist);\n vec3 col=mix(light,vec3(.023,.025,.045),mist)+fog;\n float lum=dot(col,vec3(.22,.69,.09));\n result=vec4(tonemap(col),sat(lum*.43-.11));\n}\n","wPost":"#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nin vec2 uv;\nout vec4 result;\nuniform sampler2D plate,normalDepth,linearDepth,surface,mirrorView;\nuniform bool haveMirror;\nuniform float mirrorHeight;\nuniform vec3 eye;\nuniform vec4 frustum;\nuniform vec3 F,R,U;\nuniform bool ortho;\nuniform int tier;\n// Screen-space reflections with perspective correction, tapered pool edges and a\n// rough reflection fallback where off-screen walls cannot be reconstructed.\nfloat readDepth(vec2 p){\n float z=textureLod(linearDepth,p,0.).r;\n return frustum.w*frustum.z/(frustum.w-z*(frustum.w-frustum.z));\n}\nvec3 recover(vec2 xy){\n vec2 p=2.*xy-1.;p*=abs(p);\n return vec3(p,sqrt(max(.001,1.-dot(p,p))));\n}\nvec3 pond(vec3 color){\n vec3 n=recover(textureLod(normalDepth,uv,0.).rg);\n vec2 xy=(uv*2.-1.)*frustum.xy;\n vec3 eyeDir=F+R*xy.x+U*xy.y;\n vec3 reflected=reflect(normalize(eyeDir),n);\n vec3 origin=vec3(xy,1.)*readDepth(uv);\n vec3 ray=vec3(dot(R,reflected),dot(U,reflected),dot(F,reflected));\n float fres=.041+.83*pow(1.-clamp(dot(n,-normalize(eyeDir)),0.,1.),4.35);\n fres=clamp(fres+.076+.053*textureLod(normalDepth,uv,0.).a,.074,.91);\n vec3 ambient=vec3(.123,.150,.165);\n vec3 mirror=ambient;\n float height=eye.z+eyeDir.z*origin.z;\n if(haveMirror&&abs(mirrorHeight-height)<.08){\n  vec3 m=reflected*vec3(1.,1.,-1.);\n  vec2 p=(vec2(dot(m,R),dot(m,U))/max(.08,dot(F,m))/frustum.xy+1.)*.5;\n  // Account for the object distance versus distance from the viewer to water.\n  vec2 lookup=mix(uv,p,clamp(4.1/(3.4+origin.z),.245,.81));\n  vec2 edge=min(lookup,1.-lookup);\n  float cover=smoothstep(.0,.042,min(edge.x,edge.y));\n  mirror=mix(ambient,textureLod(mirrorView,clamp(lookup,.001,.999),0.).rgb,cover);\n }else if(tier>0){\n  float lo=0.,hi=.09;\n  for(int i=0;i<29;i++){\n   vec3 q=origin+hi*ray;\n   if(q.z<.07)break;\n   vec2 p=(q.xy/(q.z*frustum.xy)+1.)*.5;\n   if(any(lessThanEqual(p,vec2(0.)))||any(greaterThanEqual(p,vec2(1.))))break;\n   float discrepancy=q.z-readDepth(p);\n   if(discrepancy>=0.&&discrepancy<.36+.16*hi&&textureLod(surface,p,0.).a<.99){\n    for(int k=0;k<4;k++){\n     float mid=(lo+hi)*.5;\n     q=origin+mid*ray;\n     p=(q.xy/(q.z*frustum.xy)+1.)*.5;\n     if(q.z>readDepth(p))hi=mid;else lo=mid;\n    }\n    vec2 border=min(p,1.-p);\n    float mask=smoothstep(.005,.08,min(border.x,border.y))*(1.-smoothstep(14.,29.,hi));\n    vec3 reflectedColor=textureLod(plate,p,clamp(.55+hi*.12,.55,2.8)).rgb;\n    float weight=.94*(1.-.76*smoothstep(7.,21.,origin.z));\n    mirror=mix(ambient,reflectedColor,mask*weight);\n    break;\n   }\n   lo=hi;hi=hi*1.155+.068;\n  }\n }\n return sqrt(mix(color*color,mirror*mirror,fres));\n}\nuniform vec2 invRes;\nfloat luma(vec3 c){return dot(c,vec3(.27,.64,.09));}\nvec3 sampleBase(vec2 t){return textureLod(plate,t,0.).rgb;}\nvec3 glare(vec2 t,float l){\n vec4 p=textureLod(plate,t,l);\n return p.rgb*p.a;\n}\nvec3 fxaa(vec2 t){\n vec3 c=sampleBase(t);float m=luma(c);\n vec3 tl=sampleBase(t+vec2(-.73,.73)*invRes), tr=sampleBase(t+.73*invRes);\n vec3 bl=sampleBase(t-.73*invRes), br=sampleBase(t+vec2(.73,-.73)*invRes);\n float a=luma(tl),b=luma(tr),d=luma(bl),e=luma(br);\n float mi=min(min(a,b),min(d,e)),mx=max(max(a,b),max(d,e));\n float delta=max(mx,m)-min(mi,m);\n if(delta<max(.045,mx*.121))return c;\n vec2 dir=vec2((a+b)-(d+e),(a+d)-(b+e));\n dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max(.0078,(a+b+d+e)*.03125)),vec2(-6.),vec2(6.))*invRes;\n vec3 q=(sampleBase(t+dir*.1666667)+sampleBase(t-dir*.1666667))*.5;\n vec3 r=q*.5+.25*(sampleBase(t+dir*.5)+sampleBase(t-dir*.5));\n float v=luma(r);\n return mix(c,(v<mi||v>mx)?q:r,.86);\n}\nvoid main(){\n vec3 c=tier==0?sampleBase(uv):fxaa(uv);\n if(!ortho&&textureLod(surface,uv,0.).a>.99)c=pond(c);\n vec3 g=glare(uv,2.)*.095+glare(uv,3.33)*.28+glare(uv,4.66)*.36+glare(uv,6.0)*.33;\n vec2 q=uv*(1.-uv);\n float shade=.78+.22*pow(max(.0,16.*q.x*q.y),.33);\n float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;\n c=(c*(1.-.36*g)+g*.50)*shade;\n c=(c-.19)*1.04+.19+.004*dust;\n result=vec4(c,1.);\n}\n","wWater":"#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler3D;\nprecision highp sampler2D;\nin vec3 P;\nin vec3 N;\nlayout(location=0)out vec4 base;\nlayout(location=1)out vec4 detail;\nuniform vec3 eye,R,U,F;\nuniform vec4 frustum;\nuniform vec2 invRes;\nuniform sampler2D waterDepth,bed;\nuniform sampler3D grain;\nuniform vec4 impulse[12],stride[12];\nuniform int count;\nuniform float now;\nuniform bool orthographic;\nfloat sat(float v){return clamp(v,0.,1.);}\nfloat noise(vec3 p){\n vec3 f=fract(p);\n return textureLod(grain,(p+f*f*(3.-2.*f)-f+.5)/64.,0.).r;\n}\nfloat sq(float a){return a*a;}\nvec2 ring(vec2 off,float age,float speed,float power,out float crest,out float rim){\n float r=length(off)+.0001;\n float dist=r-.056-age*speed;\n float oscillation=40.*dist+7.*age-2.*sin(age*2.7);\n float outer=exp(-sq(dist/(.102+age*.166)));\n float inner=exp(-sq((dist+.137+age*.37)/(.122+age*.12)));\n float gain=power*smoothstep(0.,.056,age)*(1.-smoothstep(1.17,2.41,age))*exp(-age*.73);\n float packet=cos(oscillation)*outer+.53*inner*sin(oscillation*1.31-.3*age);\n crest=outer*gain*pow(max(0.,sin(oscillation)),4.);\n rim=inner*gain*max(0.,cos(oscillation*1.31));\n return off/r*(.194*gain*packet);\n}\nvoid main(){\n vec2 xy=P.xy;\n vec3 V=normalize(eye-P);\n float dist=length(P-eye);\n float t=now;\n float close=1.-smoothstep(6.,22.,dist);\n vec2 swirl=vec2(noise(vec3(xy*.612,.25+t*.041)),noise(vec3(xy*.567,4.-t*.034)))-.5;\n vec2 q=xy+.082*swirl;\n vec2 grid=(xy/.9+vec2(138.5,140.5))/280.;\n float h=textureLod(waterDepth,grid,0.).r*2.55;\n float shore=1.-smoothstep(.0,.094,h);\n float fine=noise(vec3(xy*15.,2.4-t*.27));\n float turbidity=noise(vec3(xy*.53+swirl,.41));\n float film=smoothstep(.56,.84,.63*turbidity+.23*noise(vec3(q*3.1,4.2))+.14*fine);\n vec2 wind=vec2(.007,.014)*sin(dot(q,vec2(3.71,7.9))-.91*t)\n          +vec2(-.011,.005)*cos(dot(q,vec2(-15.4,6.21))+.72*t)\n          +vec2(.007,-.011)*sin(dot(q,vec2(14.,-27.5))-.98*t+swirl.y*4.)*close;\n wind+=close*(vec2(noise(vec3(xy*5.2+t*.044,.3+t*.11)),noise(vec3(xy*6.1-t*.037,8.-t*.09)))-.5)*.036;\n vec2 slope=wind;float white=0.,foam=0.,silk=0.;\n // The travelling packet carries energy radially. The smaller wake behind it\n // lags the foot and disperses over time. Simultaneous waves add by slope.\n for(int i=0;i<12;i++){\n  if(i>=count)break;\n  vec4 a=impulse[i],b=stride[i];\n  vec2 offset=xy-a.xy;\n  if(abs(P.z-b.x)>.025||dot(offset,offset)>24.)continue;\n  vec2 dir=b.yz;\n  float age=a.z,energy=a.w;\n  float front,rim,coast,trace;\n  float progress=dot(offset,dir);\n  offset-=dir*(.073*(1.-exp(-age*5.)));\n  offset+=.029*swirl+.063*wind;\n  offset-=dir*dot(offset,dir)*.081*exp(-age*2.3);\n  float dist0=length(offset);\n  float v=1.48+.13*energy;\n  slope+=ring(offset,age,v,energy,front,rim);\n  if(age>.115)slope+=ring(offset+dir*.11,age-.115,v*.75,energy*.46,coast,trace);\n  float kick=exp(-age*5.1)*exp(-sq(dist0/(.146+age*.24)))*energy;\n  slope+=kick*(.9*wind+swirl*.25);\n  float lace=noise(vec3(xy*53.,7.+age*2.5));\n  float peak=front+rim*.32;\n  silk+=peak;\n  white+=peak*(.28+.72*lace)*.044;\n  foam+=(kick*.87+peak*.15)*smoothstep(.34,.72,lace);\n  float curl=exp(-sq((dist0-.074-age*.7)/.049))*(1.-smoothstep(.09,.52,age));\n  foam+=curl*energy*smoothstep(.39,.66,fine)*.48;\n }\n vec3 normal=normalize(vec3(-slope,1.));\n vec2 uv=gl_FragCoord.xy*invRes;\n // Refract the real material of the submerged survey floor. Bound UV displacement\n // by the shallow optical path, so quay edges do not smear across deep scenery.\n vec3 incident=orthographic?F:-V;\n vec3 refracted=refract(incident,normal,1./1.333);\n float path=clamp(h,.045,.36)/max(.48,-refracted.z);\n vec3 target=P-eye+refracted*path;\n float w=orthographic?1.:dot(target,F);\n vec2 bend=.5+.5*vec2(dot(target,R),dot(target,U))/(frustum.xy*max(.04,w));\n vec2 deviation=clamp(bend-uv,vec2(-.032),vec2(.032));\n vec3 rock=textureLod(bed,uv+deviation,0.).rgb;\n rock=rock*rock;\n float clarity=.68+.53*turbidity;\n vec3 trans=exp(-path*vec3(4.1,3.41,8.9)*clarity);\n vec3 silt=mix(vec3(.014,.027,.012),vec3(.108,.121,.043),turbidity);\n vec2 under=q+path*refracted.xy;\n float netA=noise(vec3(under*2.2,.157*t));\n float netB=noise(vec3(under*3.8+swirl*2.3,-.136*t+7.));\n float vein=exp(-sq((netA-netB)*11.));\n float caustics=1.+.092*vein+.081*silk;\n vec2 ground=xy+path*refracted.xy;\n vec2 fineGround=mat2(.786,.618,-.618,.786)*ground;\n float grainy=.57*noise(vec3(fineGround*88.,1.))+.43*noise(vec3(ground*133.,3.));\n float mud=noise(vec3(ground*4.,5.));\n float fleck=smoothstep(.61,.87,grainy)*smoothstep(.43,.76,mud)*.62*close;\n rock*=mix(.74,1.29,grainy)*mix(.69,1.21,mud);\n rock=mix(rock,vec3(.41,.28,.14),fleck*.70);\n vec3 color=mix(silt,rock*vec3(.54,.55,.33),trans)*caustics;\n color*=mix(1.,.79,shore);\n color=mix(color,vec3(.146,.144,.043),.34*film);\n color=mix(color,vec3(.29,.318,.217),sat(foam*.82));\n color+=vec3(.68,.79,.63)*white;\n float rough=.097+.061*film+.027*fine+.08*(1.-close)+.11*foam;\n base=vec4(sqrt(clamp(color,.001,1.)),1.);\n vec2 encoded=sign(normal.xy)*sqrt(abs(normal.xy));\n detail=vec4(encoded*.5+.5,rough,sat(.42*silk+.83*foam));\n}\n","wDroplet":"#version 300 es\nprecision highp float;\nprecision highp int;\nuniform vec4 impulse[12],stride[12];\nuniform vec3 eye,R,U,F;\nuniform vec4 frustum;\nuniform float height;\nuniform bool orthographic;\nout vec2 seed;\nfloat rand(float x){return fract(sin(x*142.5+13.37)*18836.12);}\nvoid main(){\n int i=gl_VertexID/28;vec4 a=impulse[i],b=stride[i];\n float j=float(gl_VertexID%28)+a.x*.34+a.y*.41;\n float phi=rand(j)*6.2831853;\n vec2 d=vec2(cos(phi),sin(phi));\n vec2 v=(.35+rand(j+41.)*.68)*d+b.yz*.49;\n float t=a.z-rand(j+27.)*.059;\n float z=(.85+rand(j+61.)*1.18)*sqrt(a.w)*t-4.905*t*t;\n vec3 p=vec3(a.xy+.066*d+t*v,b.x+z)-eye;\n float h=dot(p,F),w=orthographic?1.:h;\n float n=frustum.z,f=frustum.w;\n float depth=orthographic?(2.*h-f-n)/(f-n):((f+n)*h-2.*f*n)/(f-n);\n gl_Position=vec4(dot(p,R)/frustum.x,dot(p,U)/frustum.y,depth,w);\n if(z<.005||h<=n||t<0.)gl_Position=vec4(-3.,0.,0.,1.);\n gl_PointSize=clamp((.003+rand(j+8.63)*.009)*height/(frustum.y*w),1.,15.);\n seed=vec2(rand(j+199.),rand(j+9.));\n}\n","wDropShade":"#version 300 es\nprecision highp float;\nin vec2 seed;\nlayout(location=0)out vec4 base;\nlayout(location=1)out vec4 detail;\nvoid main(){\n vec2 q=gl_PointCoord*2.-1.;q.x*=1.31;\n if(dot(q,q)>.99)discard;\n float gleam=pow(max(0.,1.-distance(q,vec2(-.23,-.31))),6.);\n float edge=smoothstep(.24,.86,dot(q,q));\n float ice=.27+.16*edge+.08*seed.x;\n base=vec4(ice*.81,ice,ice*.89,.012+gleam*.13);\n detail=vec4(q*.31+.5,.082,.04);\n}\n","wRole":"#version 300 es\nprecision highp float;\nlayout(location=0)in vec3 aPos;\nlayout(location=1)in vec3 aNorm;\nlayout(location=2)in vec3 aTint;\nlayout(location=3)in vec4 aFinish;\nlayout(location=4)in float aRespire;\nuniform vec3 lo,span,origin,eye,F,R,U;\nuniform mat3 basis;\nuniform vec4 frustum;\nuniform bool orthographic;\nuniform float breath,scale;\nout vec3 P,N,tint,local;\nout vec4 finish;\nvoid main(){\n local=lo+span*aPos;\n P=origin+basis*(scale*(local+vec3(0.,0.,aRespire*breath)));\n N=normalize(basis*aNorm);\n tint=mix(aTint/12.92,pow((aTint+.055)/1.055,vec3(2.4)),step(vec3(.04045),aTint));\n finish=aFinish;\n vec3 q=P-eye;\n float d=dot(q,F),a=frustum.z,b=frustum.w;\n float z=orthographic?(2.*d-b-a)/(b-a):((b+a)*d-2.*a*b)/(b-a);\n gl_Position=vec4(dot(q,R)/frustum.x,dot(q,U)/frustum.y,z,orthographic?1.:d);\n}\n","wOutfit":"#version 300 es\nprecision highp float;\nin vec3 P,N,tint,local;\nin vec4 finish;\nuniform vec3 eye;\nuniform float reflectedFloor;\nlayout(location=0)out vec4 base;\nlayout(location=1)out vec4 detail;\nvec2 octa(vec3 n){\n n/=max(.001,abs(n.x)+abs(n.y)+abs(n.z));\n vec2 v=n.xy;\n if(n.z<0.)v=(1.-abs(v.yx))*mix(vec2(-1),vec2(1),step(vec2(0.),v));\n return v*.5+.5;\n}\nvoid main(){\n if(P.z<reflectedFloor)discard;\n vec3 n=normalize(N);\n if(dot(n,eye-P)<0.)n=-n;\n float ao=finish.a,metal=finish.g,emission=finish.b;\n float rough=clamp(finish.r,.21,.97);\n float grain=fract(52.982*fract(dot(floor(local*817.),vec3(.06711,.00584,.02319))))-.5;\n float fade=1.-smoothstep(1.4,3.6,length(eye-P));\n vec3 color=tint*mix(.44+.56*ao,1.,emission)*(1.+grain*.068*fade);\n base=vec4(sqrt(max(color,vec3(.0007))),.50+.45*emission);\n detail=vec4(octa(n),clamp(rough+grain*.043*fade,.18,.98),metal);\n}\n","wPortrait":"#version 300 es\nprecision highp float;\nin vec3 P,N,tint,local;\nin vec4 finish;\nuniform vec3 eye,R,U,F;\nlayout(location=0)out vec4 result;\nfloat sat(float x){return clamp(x,0.,1.);}\nvec3 key(vec3 l,vec3 v,vec3 n,float r,float metal){\n vec3 h=normalize(v+l);\n float nl=sat(dot(n,l)),nv=max(.018,dot(n,v)),nh=sat(dot(n,h)),hv=sat(dot(h,v));\n vec3 f0=mix(vec3(.04),tint,metal),f=f0+(1.-f0)*pow(1.-hv,5.);\n float a=clamp(r*r+.028,.021,1.),a2=a*a;\n float d=nh*nh*(a2-1.)+1.;\n float k=pow(r+1.,2.)*.125;\n float vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));\n return nl*((1.-f)*(1.-metal)*tint*.31831+f*vis*a2/(3.141593*d*d+.00001));\n}\nvoid main(){\n vec3 V=normalize(eye-P),n=normalize(N);\n if(dot(V,n)<0.)n=-n;\n float r=clamp(finish.r,.22,1.),m=finish.g,a=finish.a;\n float rim=pow(1.-sat(dot(V,n)),3.);\n vec3 l=tint*mix(vec3(.145,.108,.092),vec3(.25,.31,.42),.5+.5*n.z);\n l+=key(normalize(-.7*R+.86*U-F),V,n,r,m)*vec3(3.5,2.91,2.48);\n l+=key(normalize(.985*R+.23*U-.62*F),V,n,r,m)*vec3(.90,1.15,1.53);\n l+=key(normalize(.48*R+.77*U+F),V,n,r,m)*vec3(1.5,2.73,3.);\n l+=mix(tint,vec3(.42,.52,.60),.44)*rim*.33;\n l+=tint*(.20*m+.045);\n l*=.33+.67*a;\n l+=1.8*tint*finish.b;\n l*=.82/(1.+.19*max(max(l.r,l.g),l.b));\n l=l*(2.51*l+vec3(.03))/(l*(2.43*l+vec3(.59))+vec3(.14));\n result=vec4(pow(max(l,vec3(0)),vec3(.454545)),1.);\n}\n"};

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
   let power=row.power/(area?Math.PI:4*Math.PI)*(spot?.87:area?.8:lamp?1.53:1.19);
   if(area&&row.n.startsWith('32 '))power*=1.55;
   if(lamp){
      // Compensate clusters of local fixtures sharing an unshadowed corridor.
      const nearby=rows.filter(k=>k.n.startsWith('Fixture')&&Math.hypot(...sub(row.p,k.p))<5.8).length;
      power/=1+.31*Math.max(0,nearby-2);
   }
   if(row.n.startsWith('Pit glow')||row.n.startsWith('Crossings'))power*=.78;
   const limit=lamp?Math.min(10.9,row.distance*.01):row.custom?row.distance*.01:clamp(2.15+.72*Math.sqrt(row.power),9.5,138);
   let outer=Math.cos(row.angle*rad);
   let radius=area?.17*(row.sx+row.sy)*.01:row.radius*.01;
   lighting.push({p:row.p,F:row.direction,C:mul(row.rgb,power),power,limit,radius,outer,inner:outer+(1-outer)*row.blend,
     type:area?1:spot?2:0,shadow:row.shadowId??-1,oid:row.oid??-1})
 }
 const buf=[];
 for(const k of lighting)buf.push(...k.p,k.limit,...k.F,k.type,...k.C,k.radius,k.outer,k.inner,k.shadow,k.oid);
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
  this.water=this.program('wGeom','wWater');
  this.sprays=this.program('wDroplet','wDropShade');
  this.sunpass=this.program('wGeom','wTiny');
  this.radiance=this.program('wScreen','wBeauty');
  this.final=this.program('wScreen','wPost');
  stage(24,'กำลังปรับพื้นผิวโลหะ');await nextPaint();
  const info=lightData(rows,this.tier);
  this.world=info;
  this.noiseTex=this.noise();
  this.depthMap=this.tex(1120,1120,g.R8,g.RED,g.UNSIGNED_BYTE,data.wet,true);
  const occlusion=data.manifest.occlusion;
  this.bulbParams=[occlusion.size,occlusion.width,occlusion.scale,0];
  this.bulbs=this.tex(occlusion.w,occlusion.h,g.R8,g.RED,g.UNSIGNED_BYTE,data.shadows);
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
  this.buffers=Array.from({length:4},()=>g.createFramebuffer());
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
   for(const o of this.items)if((p===this.water)===(o.group===11)&&this.visible(cam,planes,o)){
    o.sort=dot(cam.F,sub(o.center,cam.E))-.27*Math.hypot(...o.half);
    list.push(o)
   }
   list.sort((a,b)=>a.sort-b.sort);
   for(const o of list){
    g.bindVertexArray(o.v);g.uniform3fv(p.u.lo,o.x);g.uniform3fv(p.u.span,o.s);
    g.drawElements(g.TRIANGLES,o.n,g.UNSIGNED_INT,0);tris+=o.n
   }
   if(p===this.water)this.drawn+=tris/3;
   else this.drawn=tris/3;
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
  // Reserve a higher sampling rate for fine metal trim in dedicated views.
  const detail=this.cast?.current&&this.tier===2&&!this.compact?1.48:1;
  let res=Math.min(Math.min(Math.max(detail,devicePixelRatio||1),2),Math.sqrt(max/(width*height)),this.maxTex/Math.max(width,height))*this.budget;
  let w=Math.max(1,Math.round(width*res)),h=Math.max(1,Math.round(height*res));
  if(w===this.w&&h===this.h)return;
  this.w=this.canvas.width=w;this.h=this.canvas.height=h;
  for(const t of this.toResize)g.deleteTexture(t);
  g.activeTexture(g.TEXTURE0);
  const buffers=(w,h,first,mip)=>{
   const c=()=>this.tex(w,h,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE)
   const base=c(),normals=c();
   const depth=this.tex(w,h,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT);
   const scene=this.tex(w,h,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,null,true,mip);
   this.toResize.push(base,normals,depth,scene)
   g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[first]);
   this.attach(g.COLOR_ATTACHMENT0,base);
   this.attach(g.COLOR_ATTACHMENT1,normals);
   this.attach(g.DEPTH_ATTACHMENT,depth);
   g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);this.framebuffer('surface');
   g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[first+1]);this.attach(g.COLOR_ATTACHMENT0,scene);
   g.drawBuffers([g.COLOR_ATTACHMENT0]);this.framebuffer('lighting');
   return {w,h,base,normals,depth,scene,first}
  }
  this.toResize=[]
  this.opaque=buffers(w,h,0,true)
  const half=this.compact?.31:.5;
  this.mirror=buffers(Math.max(1,Math.round(w*half)),Math.max(1,Math.round(h*half)),2,false)
  this.bed=this.tex(w,h,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,null,true)
  this.toResize.push(this.bed)
  this.lastMirror=null
  g.bindFramebuffer(g.FRAMEBUFFER,null);this.check('resolution')
 }
 planeAt(cam){
  const planes=this.clip(cam);
  let near=1e6,plane=null;
  for(const q of this.items)if(q.group===11&&this.visible(cam,planes,q)){
   const d=Math.hypot(...q.center.map((a,i)=>Math.max(0,Math.abs(a-cam.E[i])-q.half[i])));
   if(d<near){near=d;plane=q.x[2]}
  }
  this.waterVisible=near<29;
  return {near,plane}
 }
 drawLayer(cam,target,reflection,plane,withWater){
   const g=this.gl,{w,h,first,base,normals,depth}=target;
   let p=this.gbuf;
   this.use(p,cam);
   g.uniform1f(p.u.reflectedFloor,reflection?plane-.003:-100.);
   g.viewport(0,0,w,h);
   g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[first]);
   g.enable(g.DEPTH_TEST);g.clearColor(.019,.018,.028,0);
   g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   this.bind(p,0,'palette',this.palette);this.bind(p,1,'grain',this.noiseTex,true);
   this.drawWorld(p,cam);
   if(this.cast)this.cast.draw(this,cam,reflection?plane-.003:-100.);
   if(withWater){
    p=this.water;
    this.use(p,cam);
    this.bind(p,2,'bed',this.bed)
    g.readBuffer(g.COLOR_ATTACHMENT0)
    g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h)
    this.bind(p,0,'waterDepth',this.depthMap)
    this.bind(p,1,'grain',this.noiseTex,true)
    g.uniform2f(p.u.invRes,1/w,1/h)
    const drops=this.tide.upload(g,p)
    this.drawWorld(p,cam)
    if(drops){
     p=this.sprays;this.use(p,cam)
     this.tide.upload(g,p)
     g.uniform1f(p.u.height,h)
     g.bindVertexArray(this.quad)
     g.drawArrays(g.POINTS,0,drops*28)
    }
   }
   g.disable(g.DEPTH_TEST);g.bindVertexArray(this.quad);
   p=this.radiance;
   g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[first+1]);
   this.use(p,cam);
   for(const [n,k]of ['albedoTex','normalTex','zTex','lamps','shapes','tiles','shadows','bulbDepth'].entries()){
    this.bind(p,n,k,[base,normals,depth,this.lamps,this.shapes,this.tiles,this.atlas,this.bulbs][n])
   }
   g.uniform4fv(p.u.bulbParams,this.bulbParams);
   const showCast=!!this.cast?.visible&&!!this.cast?.atlas;
   g.uniform1i(p.u.hasCast,showCast?1:0);
   this.bind(p,8,'contact',showCast?this.cast.atlas:this.depthMap);
   if(showCast){
    g.uniform4fv(p.u['foot[0]'],this.cast.foot);
    g.uniform4fv(p.u['pivot[0]'],this.cast.pivot);
   }
   const s=this.world.sun;
   g.uniform3fv(p.u.sunC,mul(s.rgb,s.power*.69));g.uniform3fv(p.u.sunF,s.direction);
   g.uniform2f(p.u.invRes,1/w,1/h);g.uniform1f(p.u.atlasPx,1/this.atlasSize);
   g.uniform1i(p.u.tier,reflection?1:this.tier);
   g.uniform1f(p.u.torch,!reflection&&this.torch?1:0);g.uniform1f(p.u.strength,this.exposure);
   g.drawArrays(g.TRIANGLES,0,3);
   g.bindFramebuffer(g.FRAMEBUFFER,null);
 }
 draw(cam){
   const g=this.gl,w=this.w,h=this.h;
   const fx=cam.ortho?cam.radius:Math.tan((cam.fov||59)*rad*.5);
   cam.frustum=[fx*w/h,fx,cam.ortho?.15:.065,cam.ortho?361:333];
   this.lastCam=cam;
   const {near,plane}=this.planeAt(cam)
   const reflect=this.tier===2&&!cam.ortho&&plane!==null&&near<24&&cam.E[2]>plane+.02
   if(reflect){
    const signature=[...cam.E,...cam.F,plane,this.exposure].join(',')
    const now=performance.now()
    if(!this.lastMirror||this.lastMirror.plane!==plane||this.lastMirror.key!==signature&&now-this.lastMirror.at>(this.compact?55:19)){
     const flip=v=>[v[0],v[1],-v[2]]
     const mirrorCam={...cam,E:[cam.E[0],cam.E[1],2*plane-cam.E[2]],F:flip(cam.F),R:flip(cam.R),U:flip(cam.U)}
     this.drawLayer(mirrorCam,this.mirror,true,plane,false)
     this.lastMirror={at:now,key:signature,plane}
    }
   }else this.lastMirror=null
   this.drawLayer(cam,this.opaque,false,plane,plane!==null)
   let p=this.final;this.use(p,cam)
   this.bind(p,4,'mirrorView',this.mirror.scene)
   g.uniform1i(p.u.haveMirror,reflect?1:0);g.uniform1f(p.u.mirrorHeight,plane??-100)
   this.bind(p,1,'normalDepth',this.opaque.normals);
   this.bind(p,2,'linearDepth',this.opaque.depth);
   this.bind(p,3,'surface',this.opaque.base);
   this.bind(p,0,'plate',this.opaque.scene);g.generateMipmap(g.TEXTURE_2D);
   g.uniform2f(p.u.invRes,1/w,1/h);g.uniform1i(p.u.tier,this.tier);
   g.drawArrays(g.TRIANGLES,0,3);
   g.bindVertexArray(null)
 }
}

// Shared splash recordings, procedural room response and local environmental effects.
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
  this.samples=this.clips.map(q=>{
   const buf=c.createBuffer(1,q.pcm.length,q.rate),data=buf.getChannelData(0)
   let peak=0
   for(let i=0;i<q.pcm.length;i++)peak=Math.max(peak,Math.abs(q.pcm[i]))
   const gain=Math.min(3.,25300/Math.max(peak,1))/32768
   for(let i=0;i<q.pcm.length;i++)data[i]=q.pcm[i]*gain
   return buf
  })
  this.sample=-1;this.splashes=0
  this.left=c.createStereoPanner();this.left.connect(this.mix);this.left.connect(this.space)
 }
 async set(enabled){
  if(!this.ctx&&enabled)this.init();
  this.enabled=enabled;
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
  this.left.pan.value=.135*this.side;
  let v=1+this.random()*.09;
  this.air(this.left,iron?1510:2300,(iron?.18:.27)*amp,'bandpass',.157*v);
  this.air(this.left,iron?310:220,.52*amp,'lowpass',.213*v);
  this.chime(this.left,123*v,49,.118*amp,.153);
  if(iron){this.chime(this.left,326*v,302*v,.026*amp,.39,.01);this.chime(this.left,576*v,518*v,.018*amp,.30,.033)}
  else this.chime(this.left,152*v,77,.026*amp,.19,.055)
 }
 foot(side,speed,depth,iron){
  if(!this.enabled||!this.active||!this.ctx)return
  this.side=side
  if(!depth){this.step(iron,speed);return}
  const c=this.ctx,src=c.createBufferSource(),pos=c.createStereoPanner()
  let k=Math.floor(this.random()*3)
  if(k>=this.sample&&this.sample>=0)k++
  this.sample=k;src.buffer=this.samples[k];this.splashes++;
  src.playbackRate.value=.91+this.random()*.13+.024*(speed-2.3)
  pos.pan.value=.145*side;
  const volume=clamp((.53+.082*speed)*(.78+depth*1.22),.34,.95);
  const gain=this.gain(volume,pos)
  src.connect(gain);pos.connect(this.mix);pos.connect(this.space);
  src.onended=()=>{src.disconnect();gain.disconnect();pos.disconnect()}
  src.start(c.currentTime)
 }
 frame(cam,p){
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
 }
}

// Walked distance is measured after collision resolution. One event drives the
// wave packet, droplets and matching foley, even when the sound is muted.
class Footfalls{
 constructor(wet,field,audio){
  this.wet=wet;this.field=field;this.audio=audio;
  this.pulses=[];this.params=new Float32Array(12*4);this.extra=new Float32Array(12*4)
  this.time=0;this.side=1;this.total=0;this.count=0;this.silent=0;
  this.reset()
 }
 reset(){this.moved=0;this.start=true;this.dry=null;this.idle=0}
 index(x,y){return x>=0&&x<280&&y>=0&&y<280?Math.floor(x*4)*1120+Math.floor(y*4):-1}
 depth(x,y){const i=this.index(x,y);return i>=0&&this.field[i]>-800?this.wet[i]*.01:0}
 advance(p,ox,oy,dt){
  this.time+=dt
  const dx=(p.x-ox)*.9,dy=(p.y-oy)*.9,travel=Math.hypot(dx,dy);
  if(p.fly||travel>1.5){this.reset();return}
  if(travel<.00001){this.idle+=dt;if(this.idle>.42)this.reset();return}
  this.idle=0
  const speed=Math.min(5.3,travel/Math.max(dt,.001)),step=.60+.10*speed;
  this.moved+=travel;
  const depth=this.depth(p.x,p.y);
  const fresh=depth>0&&this.dry===true;
  this.dry=!(depth>0);
  const threshold=this.start?.08:step;
  if(this.moved<threshold&&!fresh)return
  this.moved=fresh?0:this.moved-threshold;
  this.start=false;this.side*=-1;this.total++;
  if(!depth){
    const x=Math.abs(p.x-140.5),y=Math.abs(p.y-138.5);
    this.audio.foot(this.side,speed,0,(Math.min(x,y)<4.6&&Math.max(x,y)>16&&Math.max(x,y)<37)||Math.abs(p.z)>.1)
    return
  }
  const forward=.28,side=.11*this.side;
  let x=p.x+(dx*forward+dy*side)/(.9*travel),y=p.y+(dy*forward-dx*side)/(.9*travel)
  if(!this.depth(x,y)){x=p.x;y=p.y}
  const z=this.field[this.index(x,y)]*.01+this.depth(x,y);
  const power=clamp((.49+.20*speed)*(.76+depth*1.7),.32,1.6);
  this.pulses.unshift({x:(y-138.5)*.9,y:(x-140.5)*.9,z,age0:this.time,power,dx:dy/travel,dy:dx/travel,side:this.side});
  this.pulses.length=Math.min(this.pulses.length,12);
  this.count++;
  this.audio.foot(this.side,speed,depth,false)
 }
 upload(g,p){
  const active=this.pulses.filter(q=>this.time-q.age0<=2.48);
  this.pulses=active;
  let drops=0
  for(let i=0;i<active.length;i++){
    const q=active[i],age=this.time-q.age0
    this.params.set([q.x,q.y,age,q.power],i*4);
    this.extra.set([q.z,q.dx,q.dy,q.side],i*4);
    if(age<.55)drops++
  }
  if(active.length){
   g.uniform4fv(p.u['impulse[0]'],this.params);
   g.uniform4fv(p.u['stride[0]'],this.extra)
  }
  g.uniform1i(p.u.count,active.length);
  g.uniform1f(p.u.now,this.time%2048);
  return drops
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
   q.restore();this.cast?.mini(q);this.marker(q,50+212*p.x/280,262-212*p.y/280,p,11);
   setText('where',zone(p.x,p.y));setText('coords',Math.floor(p.x)+' / '+Math.floor(p.y)+' · '+(p.eye-1.6).toFixed(1)+' m')
 }
}
function reportError(e){
 show('error',true);
 $('errorText').textContent=(typeof e==='string'?e:(e?.message||String(e))).slice(0,750);

}
function progress(i,s){setText('percent',i+'%');$('loadBar').style.width=i+'%';setText('loadTitle',s)}

// Phase 4 uses the unchanged Phase 3 survey and loads the cast independently.
// The small roster and viewpoints ship with the viewer. A failed cast request
// can be retried without a reload or losing the walker's position.
const elements={
 Poison:['พิษ','#b6de84'],Holy:['ศักดิ์สิทธิ์','#ffda82'],Ghost:['วิญญาณ','#c6adf0'],
 Wind:['ลม','#93dac1'],Water:['น้ำ','#83bfe6'],Fire:['ไฟ','#ef9b74']
};
async function readCast(){
 const payload=$('actorData'),expected=BUILD.cast;
 let bytes;
 if(payload){
  bytes=Uint8Array.from(atob(payload.textContent.trim()),c=>c.charCodeAt(0))
 }else{
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),120000);
  try{
   const result=await fetch('./cast.b5z?v='+expected.sha.slice(0,12),{credentials:'omit',signal:ctrl.signal,priority:'low'});
   if(!result.ok)throw Error('โหลดมอนสเตอร์ไม่สำเร็จ');
   bytes=await result.arrayBuffer()
  }finally{clearTimeout(timeout)}
 }
 if(bytes.byteLength!==expected.bytes)throw Error('ข้อมูลมอนสเตอร์ไม่ครบ');
 if(crypto?.subtle){
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(h!==expected.sha)throw Error('ข้อมูลมอนสเตอร์ต่างรุ่น')
 }
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 const raw=await new Response(stream).arrayBuffer(),len=new DataView(raw).getUint32(0,true);
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,len)));
 const packed=new Uint8Array(raw,4+len);
 if(meta.version!==1||meta.models.length!==expected.count||meta.placements.length!==expected.subjects||meta.footOffset+meta.size**2*16!==packed.length)throw Error('ข้อมูลโมเดลไม่ตรงกับฉาก');
 payload?.remove();
 return {meta,packed}
}
function uploadRole(g,part,packed){
 const n=part.v,m=part.n,offset=part.offset,source=offset+18*n;
 if(n<1||m<3||m%3||source+m*4>packed.length)throw Error('ข้อมูลพื้นผิวไม่ครบ');
 const vertex=new Uint8Array(n*18),index=new Uint32Array(m);
 for(let i=0;i<18;i++){
  for(let j=0,k=i,t=offset+i*n;j<n;j++,k+=18,t++)vertex[k]=packed[t]
 }
 for(let i=0,k=0;i<m;i++){
  const j=source+i;
  k+=packed[j]|(packed[j+m]<<8)|(packed[j+m*2]<<16)|(packed[j+m*3]<<24);
  if(k<0||k>=n)throw Error('ลำดับจุดยอดไม่ถูกต้อง');
  index[i]=k
 }
 const v=g.createVertexArray(),b=g.createBuffer(),i=g.createBuffer();
 g.bindVertexArray(v);
 g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,vertex,g.STATIC_DRAW);
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,i);g.bufferData(g.ELEMENT_ARRAY_BUFFER,index,g.STATIC_DRAW);
 const attr=(slot,size,type,off)=>{
  g.enableVertexAttribArray(slot);g.vertexAttribPointer(slot,size,type,true,18,off)
 };
 attr(0,3,g.UNSIGNED_SHORT,0);attr(1,3,g.BYTE,6);
 attr(2,3,g.UNSIGNED_BYTE,9);attr(3,4,g.UNSIGNED_BYTE,12);attr(4,1,g.UNSIGNED_BYTE,16);
 g.bindVertexArray(null);
 return {v,b,i}
}
function renderRole(g,p,unit,mesh,breath){
 g.uniformMatrix3fv(p.u.basis,false,unit.basis);
 g.uniform3fv(p.u.origin,unit.origin);
 g.uniform1f(p.u.scale,unit.scale);g.uniform1f(p.u.breath,breath);
 g.uniform3fv(p.u.lo,unit.model.lo);g.uniform3fv(p.u.span,unit.model.span);
 g.bindVertexArray(mesh.v);g.drawElements(g.TRIANGLES,unit.model.n,g.UNSIGNED_INT,0)
}
const faceYaw=a=>[-Math.sin(a),Math.cos(a),0,Math.cos(a),Math.sin(a),0,0,0,1];
const roleMatrix=(u,v)=>[u[0]*v[0]+u[3]*v[1],u[1]*v[0]+u[4]*v[1],v[2]];
class Cast{
 constructor(app){
  this.app=app;this.r=app.r;
  this.models=BUILD.cast.models.map((m,i)=>({...m,num:i+1,tone:elements[m.element],points:[]}));
  this.people=BUILD.cast.placements.map(q=>{
   const model=this.models.find(m=>m.id===q.model);
   const basis=faceYaw(q.yaw*rad),origin=[(q.y-138.5)*.9,(q.x-140.5)*.9,q.z*.01];
   const half=mul(model.span,.5*q.scale);
   const center=sum(origin,roleMatrix(basis,sum(mul(model.lo,q.scale),half)));
   const person={...q,model,basis,origin,center,half:sum(roleMatrix(basis.map(Math.abs),half),[.02,.02,.02]),phase:q.id*2.3999632};
   model.points.push(person);
   return person
  });
  this.visible=true;this.ready=false;this.loading=false;
  this.near=null;this.current=null;this.anim=0;this.moving=false;
  this.guide=new Guide(this);
 }
 async load(){
  if(this.loading||this.ready)return;
  this.loading=true;
  this.guide.state('loading');
  const r=this.r,g=r.gl;
  try{
   const {meta,packed}=await readCast();
   this.shader=r.program('wRole','wOutfit');
   const meshes=[];
   let last=performance.now();
   for(const m of this.models){
    meshes.push(uploadRole(g,m,packed));
    if(performance.now()-last>17){
     await nextPaint();last=performance.now()
    }
   }
   this.models.forEach((m,i)=>m.mesh=meshes[i]);
   this.foot=new Float32Array(this.people.length*4);
   this.pivot=new Float32Array(this.people.length*4);
   for(const unit of this.people){
    const k=unit.model.num-1;
    this.foot.set([...unit.origin,unit.scale*meta.radius],(unit.id-1)*4);
    this.pivot.set([unit.basis[3],unit.basis[4],k%4,Math.floor(k/4)],(unit.id-1)*4)
   }
   this.atlas=r.tex(meta.size*4,meta.size*4,g.R8,g.RED,g.UNSIGNED_BYTE,packed.subarray(meta.footOffset),true);
   r.check('cast');
   this.packed=packed;this.ready=true;
   r.lastMirror=null;this.app.dirty=true;
   this.guide.state('ready')
  }catch(e){
   console.warn('Phase 4',e.message);
   this.guide.state('retry')
  }finally{this.loading=false}
 }
 draw(r,cam,level){
  if(!this.visible||!this.ready)return;
  const g=r.gl,p=this.shader,planes=r.clip(cam);
  const reflection=level>-90;
  if(!reflection)this.moving=false;
  r.use(p,cam);
  g.uniform1f(p.u.reflectedFloor,level);
  for(const unit of this.people){
   const d=Math.hypot(...sub(unit.center,cam.E));
   if(d>(cam.ortho?120:75)||!r.visible(cam,planes,unit))continue;
   const move=!this.app.reduced&&d<15;
   const breathing=move?.0085*Math.sin(this.anim*1.86+unit.phase)*clamp((15-d)/2,0,1):0;
   if(move&&!reflection)this.moving=true;
   renderRole(g,p,unit,unit.model.mesh,breathing);
   r.drawn+=unit.model.n/3
  }
  g.bindVertexArray(null)
 }
 toggle(value=!this.visible){
  this.visible=value;this.moving=false;
  this.app.dirty=true;this.r.lastMirror=null;
  $('visibleActors').checked=value;
  $('castSwitch').setAttribute('aria-pressed',String(value));
  setText('castSwitchText',value?'ซ่อนมอนสเตอร์':'แสดงมอนสเตอร์');
  if(!value)this.identify(null);
  if(value&&!this.ready)this.load();
  if(this.app.mode==='play')message(value?'แสดงมอนสเตอร์แล้ว':'ซ่อนมอนสเตอร์แล้ว · กด B เพื่อแสดง',1800);
  if(this.app.mode==='map')this.app.maps.full()
 }
 visit(person,activated=true){
  const app=this.app,p=app.p;
  const [x,y,yaw,pitch]=person.camera;
  if(!p.land(x,y)){message('จุดสังเกตอยู่นอกทางเดิน');return}
  if(!this.visible)this.toggle(true);
  this.current=person;this.r.resize();
  if(!this.ready&&!this.loading)this.load();
  p.yaw=yaw;p.pitch=clamp(pitch,-83.65,83.65);
  app.tide.reset();app.tide.pulses.length=0;app.tiltGoal=null;app.wasPitch=null;
  app.looking=false;app.iso=false;app.hidden=false;
  app.launch(activated);
  clearTimeout(message.timer);$('notice').style.opacity='0';
  clearTimeout(helpHint.timer);$('hint').style.opacity='0';
  this.update(0)
 }
 next(delta){
  const n=this.models.length;
  let previous=this.near||this.current;
  const id=previous?previous.model.num-1:delta>0?-1:0;
  this.visit(this.models[(id+delta+n)%n].points[0])
 }
 nearby(){
  this.app.panel('book')
 }
 update(dt){
  if(this.moving){this.anim=(this.anim+dt)%(Math.PI*2000/1.86);this.app.dirty=true}
  if(!this.visible||this.app.hidden||this.app.iso){this.identify(null);return}
  const p=this.app.p,cam=p.camera();
  let choice=null,distance=0,best=-1e3;
  for(const u of this.people){
   const v=sub(u.center,cam.E),d=Math.hypot(...v);
   if(d>9.5||d<.21)continue;
   const forward=dot(v,cam.F);
   if(forward<.08||Math.abs(dot(v,cam.R))>Math.max(.42,forward*.52*Math.min(1,this.r.w/this.r.h))||Math.abs(dot(v,cam.U))>forward*.46+u.half[2]*.74)continue;
   const score=forward/d-.037*d;
   if(score<best)continue;
   if(this.current!==u||Math.hypot(p.x-u.camera[0],p.y-u.camera[1])>.64){
    let hidden=false;
    const samples=Math.ceil(d*3.5);
    for(let k=1;k<samples-2;k++){
     let r=k/samples,a=p.at(p.x+(u.x-p.x)*r,p.y+(u.y-p.y)*r);
     if((a<=-8&&!p.fly)||a>cam.E[2]+r*v[2]+.18){hidden=true;break}
    }
    if(hidden)continue
   }
   best=score;choice=u;distance=d
  }
  this.identify(choice,distance)
 }
 identify(person,d=0){
  if(this.near!==person){
   this.near=person;show('encounter',!!person);
   if(person){
    const m=person.model;
    $('encounter').style.setProperty('--affinity',m.tone[1]);
    setText('nearName',m.role);
    setText('nearIndex',two(m.num)+' / '+two(this.models.length));
    setText('nearType','ธาตุ'+m.tone[0]);
    $('inspect').title='ดู '+m.role+' (R)';
    $('inspect').dataset.spot=person.id
   }
  }
  if(person)setText('nearDist',d.toFixed(1)+' ม.')
 }
 map(q,w){this.guide.map(q,w)}
 mini(q){
  if(!this.visible)return;
  for(const u of this.people){
   const x=50+212*u.x/280,y=262-212*u.y/280;
   q.fillStyle=u.model.tone[1];q.strokeStyle='#110f16';q.lineWidth=2.2;
   q.beginPath();q.arc(x,y,this.near===u?5.2:3.8,0,Math.PI*2);q.fill();q.stroke()
  }
 }
}

// Inspection renders the selected model at its own resolution. Only the
// selected geometry is resident in the secondary WebGL context.
class Portrait{
 constructor(cast){
  this.cast=cast;this.canvas=$('portrait');
  this.orbit=0;this.tilt=.085;this.zoom=1;this.contacts=new Map();
  const plate=$('portrait');
  const gap=()=>{let a=[...this.contacts.values()];return a.length===2?Math.max(4,Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1])):0};
  events(plate,'pointerdown',e=>{
   if(e.button!==0)return;
   this.contacts.set(e.pointerId,[e.clientX,e.clientY])
  });
  events(plate,'pointermove',e=>{
   const old=this.contacts.get(e.pointerId);
   if(!old)return;
   const start=gap();
   this.contacts.set(e.pointerId,[e.clientX,e.clientY]);
   if(start)this.magnify(gap()/start);
   else this.rotate(e.clientX-old[0],e.clientY-old[1])
  });
  for(const event of ['pointerup','pointercancel','pointerleave'])events(plate,event,e=>this.contacts.delete(e.pointerId));
  events(plate,'wheel',e=>{e.preventDefault();this.magnify(Math.exp(-clamp(e.deltaY*.0014,-.3,.3)))},{passive:false});
  events(plate,'dblclick',()=>this.reset());
  events(plate,'webglcontextlost',e=>{e.preventDefault();this.gl=null;this.mesh=null});
  events(plate,'webglcontextrestored',()=>this.paint());
  on('restore',()=>this.reset());on('closer',()=>this.magnify(1.23));on('farther',()=>this.magnify(1/1.23));
  new ResizeObserver(()=>this.paint()).observe(plate)
 }
 rotate(dx,dy){
  this.orbit-=dx*.012;this.tilt=clamp(this.tilt+dy*.008,-.58,.81);this.paint()
 }
 magnify(k){this.zoom=clamp(this.zoom*k,.74,3.1);this.paint()}
 reset(){this.orbit=.18;this.tilt=.055;this.zoom=1;this.paint()}
 paint(){
  if(this.frame||!this.cast.ready||this.cast.app.mode!=='book')return;
  this.frame=requestAnimationFrame(()=>{
   this.frame=null;
   if(this.cast.app.mode!=='book')return;
   try{this.draw()}catch(e){
    console.warn('Preview',e.message);
    setText('volumeStatus','ดูโมเดลได้ที่จุดสำรวจ');show('volumeStatus',true)
   }
  })
 }
 draw(){
  const c=this.canvas,m=this.cast.guide.target.model;
  if(!this.gl){
   this.gl=c.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true});
   if(!this.gl)throw Error('WebGL 2 unavailable');
   this.program=Renderer.prototype.program.call(this,'wRole','wPortrait')
  }
  const g=this.gl,p=this.program;
  if(!this.mesh||this.role!==m){
   if(this.mesh){g.deleteVertexArray(this.mesh.v);g.deleteBuffer(this.mesh.b);g.deleteBuffer(this.mesh.i)}
   this.mesh=uploadRole(g,m,this.cast.packed);this.role=m
  }
  const rate=Math.min(2.4,Math.max(1.45,devicePixelRatio||1),1250/Math.max(c.clientWidth,c.clientHeight,1));
  const width=Math.max(1,Math.round(c.clientWidth*rate)),height=Math.max(1,Math.round(c.clientHeight*rate));
  if(c.width!==width||c.height!==height){c.width=width;c.height=height}
  const az=this.orbit,h=this.tilt;
  const F=[-Math.cos(az)*Math.cos(h),-Math.sin(az)*Math.cos(h),-Math.sin(h)],R=[Math.sin(az),-Math.cos(az),0],U=cross(F,R);
  const aspect=width/height,span=m.span;
  const field=Math.max(.585*span[2],(.51*span[0]+.12*span[1])/aspect)/this.zoom;
  const x=(m.lo[0]+.5*span[0]),z=m.lo[2]+span[2]*(.5+.355*(1.-1./this.zoom));
  const center=[(m.lo[1]+.5*span[1])*.47,x*.87,z],E=sub(center,mul(F,5.8));
  const cam={R,U,F,E,frustum:[field*aspect,field,.1,12],ortho:true};
  g.viewport(0,0,width,height);g.clearColor(0,0,0,0);
  g.enable(g.DEPTH_TEST);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  Renderer.prototype.use.call(this,p,cam);
  renderRole(g,p,{model:m,basis:faceYaw(0),origin:[0,0,0],scale:1},this.mesh,0);
  g.bindVertexArray(null)
 }
}
class Guide{
 constructor(cast){
  this.cast=cast;this.app=cast.app;
  this.target=cast.people[0];
  this.viewer=new Portrait(cast);
  this.rows=cast.models.map(m=>{
   const row=document.createElement('button');
   row.dataset.model=m.num;row.title=m.role+' · ธาตุ'+m.tone[0];
   row.style.setProperty('--affinity',m.tone[1]);
   const num=document.createElement('span'),role=document.createElement('span'),sign=document.createElement('i');
   num.textContent=two(m.num);role.textContent=m.role;row.append(num,role,sign);
   events(row,'click',()=>this.select(m.points[0]));
   $('names').append(row);return row
  });
  on('castSwitch',()=>cast.toggle());
  on('jumpRole',()=>cast.visit(this.target));
  on('actorLoad',()=>cast.load());on('volumeStatus',()=>cast.load());
  events($('visibleActors'),'change',e=>cast.toggle(e.target.checked));
  events($('landing'),'change',e=>this.select(cast.people[Number(e.target.value)-1],false));
  this.pins=cast.people.map(unit=>{
   const dot=document.createElement('button');
   dot.className='actorPin';dot.dataset.spot=unit.id;
   dot.title=unit.model.role+' · '+zone(unit.x,unit.y);
   dot.setAttribute('aria-label',dot.title);
   dot.style.setProperty('--affinity',unit.model.tone[1]);
   dot.innerHTML='<svg class="i"><use href="#mark"/></svg>';
   const describe=()=>setText('target',dot.title);
   const restore=()=>setText('target','เลือกพื้นที่สีบนแผนที่เพื่อย้ายจุด');
   events(dot,'pointerenter',describe);events(dot,'pointerleave',restore);
   events(dot,'focus',describe);events(dot,'blur',restore);
   events(dot,'click',()=>cast.visit(unit));$('pins').append(dot);
   return dot
  })
 }
 state(s){
  document.body.dataset.cast=s;
  const ok=s==='ready',retry=s==='retry';
  show('volumeStatus',!ok);show('actorLoad',!ok);
  $('actorLoad').disabled=$('volumeStatus').disabled=!retry;
  setText('actorLoad',retry?'โหลดมอนสเตอร์อีกครั้ง':'กำลังโหลดมอนสเตอร์…');
  setText('volumeStatus',retry?'โหลดมอนสเตอร์อีกครั้ง':'กำลังโหลดแบบจำลอง…');
  if(ok)this.paint()
 }
 open(){
  this.select(this.cast.near||this.target)
 }
 paint(){this.viewer.paint()}
 select(person,reset=true){
  const m=person.model;this.target=person;
  for(let i=0;i<this.rows.length;i++)this.rows[i].setAttribute('aria-pressed',String(i===m.num-1));
  const row=this.rows[m.num-1],list=$('names');
  const a=list.getBoundingClientRect(),b=row.getBoundingClientRect();
  if(b.left<a.left+2||b.right>a.right-2)list.scrollLeft+=b.left+b.width/2-a.left-a.width/2;
  if(b.top<a.top+2||b.bottom>a.bottom-2)list.scrollTop+=b.top+b.height/2-a.top-a.height/2;
  $('folio').style.setProperty('--affinity',m.tone[1]);
  setText('role',m.role);setText('affinity','ธาตุ'+m.tone[0]);
  setText('tabNo',two(m.num)+' / '+two(this.rows.length));
  $('portrait').setAttribute('aria-label','แบบจำลอง '+m.role+' ลากเพื่อหมุน');
  const select=$('landing');
  select.replaceChildren(...m.points.map(t=>new Option(zone(t.x,t.y)+' · '+Math.floor(t.x)+' / '+Math.floor(t.y),String(t.id))));
  select.value=String(person.id);
  if(reset)this.viewer.reset()
 }
 key(e){
  if(e.target?.tagName==='SELECT')return false;
  let chosen=0;
  switch(e.code){
   case 'ArrowRight':this.viewer.rotate(17,0);break;
   case 'ArrowLeft':this.viewer.rotate(-17,0);break;
   case 'ArrowUp':chosen=-1;break;
   case 'ArrowDown':chosen=1;break;
   case 'Equal':case 'NumpadAdd':this.viewer.magnify(1.12);break;
   case 'Minus':case 'NumpadSubtract':this.viewer.magnify(.89);break;
   case 'KeyR':this.viewer.reset();break;
   default:return false
  }
  if(chosen){const n=this.rows.length;this.select(this.cast.models[(this.target.model.num-1+chosen+n)%n].points[0])}
  e.preventDefault();return true
 }
 map(q,w){
  const side=Math.max(160,$('pins').getBoundingClientRect().width),rate=w/side;
  const used=this.app.maps.spots.map(([x,y,dx,dy])=>[side*x/280+dx,side-side*y/280+dy,14]);
  const size=side<315?17:21;
  for(let i=0;i<this.pins.length;i++){
   const unit=this.cast.people[i],pin=this.pins[i];
   pin.hidden=!this.cast.visible;
   if(pin.hidden)continue;
   const x=side*unit.x/280,y=side-side*unit.y/280;
   let x0=x,y0=y,score=-1e5;
   // Offset overlapping pins while keeping a connector to the true position.
   for(let k=0;k<88;k++){
    const r=k===0?0:9+Math.floor((k-1)/12)*6,a=k*2.399963;
    const u=x+Math.sin(a)*r,v=y+Math.cos(a)*r;
    const gap=Math.min(u,v,side-u,side-v,...used.map(([a,b,h])=>Math.hypot(a-u,b-v)-h))-size*.5;
    const next=Math.min(gap,1)-r*.047;
    if(next>score){x0=u;y0=v;score=next}
    if(gap>1)break
   }
   pin.style.left=(x0/side*100)+'%';pin.style.top=(y0/side*100)+'%';
   used.push([x0,y0,size*.52]);
   q.strokeStyle=unit.model.tone[1];q.lineWidth=rate*1.05;
   q.beginPath();q.moveTo(x*rate,y*rate);q.lineTo(x0*rate,y0*rate);q.stroke()
  }
 }
}

class Explorer{
 constructor(){
  this.canvas=$('world');this.keys=new Set();
  this.touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<800;
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.mobileUser=this.touch;document.body.classList.toggle('touch',this.touch);
  this.audio=new Soundscape();this.mode='cover';this.returnMode='cover';
  this.ready=false;this.dirty=true;this.hidden=false;this.mapVisible=true;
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
  this.audio.clips=data.clips;
  this.tide=this.r.tide=new Footfalls(data.wet,data.field,this.audio);
  this.wantSound=true;
  try{this.wantSound=localStorage.getItem('bio5:foley')!=='off'}catch{}
  this.soundUI();
  this.maps=new Plans(this.p,n=>this.jump(n),(x,y)=>this.land(x,y));
  await nextPaint();
  await this.r.init(data,progress);
  this.cast=this.maps.cast=this.r.cast=new Cast(this);
  this.cast.load();
  els('.rosterBtn').forEach(b=>b.hidden=false);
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
  if(route==='water')scene=[139.5,210.5,0,-77];
  if(route==='north')scene=[137.24,252.15,55,18];
  if(route==='south')scene=[140,33,180,9];
  if(args.has('x')&&args.has('y')){
    let values=['x','y','yaw','pitch'].map(k=>Number(args.get(k)));
    if(values.every(Number.isFinite))scene=values
  }
  const visit=this.cast.people.find(t=>t.id===Number(args.get('monster')));
  if(visit)this.cast.visit(visit,false);
  else if(scene&&p.land(scene[0],scene[1])){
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
  if(!this.iso){
   const q=p.camera();
   // Leave enough room for weapons on portrait phone displays.
   if(this.cast?.current&&this.r.w/this.r.h<.68)q.fov=clamp(59*Math.sqrt(.68*this.r.h/this.r.w),59,77);
   return q
  }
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
  this.last=performance.now();this.sumTime=0;this.frameCount=0;
  const panel=['map','book','help'].includes(mode);
  show('cover',mode==='cover');show('dimmer',panel);
  show('helpPanel',mode==='help');show('atlasPanel',mode==='map');show('logbook',mode==='book');
  if(mode==='book')this.cast.guide.open();
  show('menu',mode==='play');
  this.hud();this.audio.play(['play','cover'].includes(mode));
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
  document.body.classList.add('manual');
  show('mobile',play&&!this.hidden);
  show('altitude',this.p.fly);
  show('topButtons',this.mode==='cover'||play&&!this.hidden);
  setText('modeText',this.p.fly?'กล้องอิสระ':this.iso?'มุมสูง':'เดิน');
  $('torch').setAttribute('aria-pressed',String(!!this.r.torch));
  $('reticle').classList.toggle('iso',this.iso);
  if(play){this.maps.mini();this.waterUI()}
 }
 waterUI(){
  const wet=this.tide.depth(this.p.x,this.p.y)>0&&!this.iso&&!this.p.fly
  if(wet&&!this.inWater&&!this.seenWater&&!this.hidden&&this.p.pitch>-50){
    this.seenWater=true
    helpHint(this.touch?'แตะปุ่มหยดน้ำเพื่อก้มดูคลื่นขณะเดิน':'กด G เพื่อก้มดูคลื่นน้ำขณะเดิน · T เปิดหรือปิดเสียง',4800)
  }
  this.inWater=wet
  const down=this.p.pitch<=-52;
  if(this.lastDown!==down||this.lastWet!==wet){
   show('lookDown',!this.p.fly&&!this.iso&&(wet||this.looking&&down))
   $('lookDown').setAttribute('aria-pressed',String(down))
   const action=down?'เงยหน้า':'ก้มดูคลื่นน้ำ'
   $('lookDown').setAttribute('aria-label',action);$('lookDown').title=action+' (G)'
   this.lastDown=down;this.lastWet=wet
  }
 }
 dip(){
  if(this.p.fly||this.iso)return
  if(this.p.pitch<=-52){
    this.tiltGoal=this.wasPitch??-8
    this.looking=false
  }else{
    this.wasPitch=this.p.pitch
    this.tiltGoal=-77
    this.looking=true
  }
  if(this.reduced){this.p.pitch=this.tiltGoal;this.tiltGoal=null}
  this.dirty=true;this.waterUI()
 }
 launch(activated=true){
  const first=this.returnMode==='cover';
  this.change('play');
  if(activated)this.enableSound();
  else if(this.wantSound&&!this.audio.enabled){this.awaitAudio=true;this.soundUI()}
  if(first&&this.inWater&&this.p.pitch<=-52&&!this.hidden){
   helpHint(this.touch?'เลื่อนวงกลมเพื่อเดิน · แตะปุ่มหยดน้ำเพื่อเงยหน้า':'WASD เดินลุยน้ำ · G เงยหน้า · T เปิดหรือปิดเสียง',5700)
  }else if(first&&!this.inWater)helpHint(this.touch?'เลื่อนวงกลมเพื่อเดิน · ลากภาพเพื่อมองรอบตัว':'WASD เดิน · ลากภาพหรือใช้ลูกศรมอง · Tab แผนที่')
 }
 dismiss(){
  if(this.returnMode==='play')this.launch();
  else this.change('cover')
 }
 panel(mode){
  if(this.mode===mode){this.dismiss();return}
  this.change(mode)
 }
 jump(i){
  this.cast.current=null;this.r.resize();
  this.tide.reset();this.tide.pulses.length=0;this.tiltGoal=null;this.wasPitch=null;this.looking=false;this.iso=false;this.p.go(i);this.hidden=false;this.launch();
  message(views[i][4]+'  ·  '+Math.floor(this.p.x)+' / '+Math.floor(this.p.y),1700);
 }
 land(x,y){
  if(!this.p.land(x,y))return false;
  this.cast.current=null;this.r.resize();
  this.tide.reset();this.tide.pulses.length=0;this.tiltGoal=null;this.wasPitch=null;this.looking=false;this.iso=false;this.hidden=false;this.launch();
  message(zone(x,y)+'  ·  '+Math.floor(x)+' / '+Math.floor(y),1500);
  return true
 }
 setCamera(kind){
  const p=this.p;
  if(kind==='fly'&&!p.fly)p.toggle();
  if(kind!=='fly'&&p.fly)p.toggle();
  this.iso=kind==='iso';this.tiltGoal=null;this.lastWet=null;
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
 soundUI(){
  const on=this.wantSound&&!this.awaitAudio;
  $('audio').classList.toggle('pending',!!this.awaitAudio);
  $('audioPath').setAttribute('href',on?'#volume':'#mute');
  $('audio').setAttribute('aria-pressed',String(on));
  $('audio').setAttribute('aria-label',on?'ปิดเสียง':'เปิดเสียง');
  $('audio').title=on?'ปิดเสียง (T)':'เปิดเสียง (T)';
  $('soundOn').checked=this.wantSound
 }
 enableSound(){
  if(this.wantSound&&(!this.audio.enabled||this.audio.ctx?.state!=='running'))this.requestSound(true,false)
 }
 async requestSound(on,persist){
  this.awaitAudio=false;this.wantSound=on;this.soundUI();
  if(persist)try{localStorage.setItem('bio5:foley',on?'on':'off')}catch{}
  try{
   await this.audio.set(on)
   if(persist&&this.mode==='play')message(on?'เปิดเสียงตามตำแหน่ง':'ปิดเสียง',1500)
  }catch{this.wantSound=false;this.audio.enabled=false;this.soundUI();message('เบราว์เซอร์นี้ไม่รองรับเสียงตามตำแหน่ง')}
 }
 toggleAudio(){return this.requestSound(this.awaitAudio||!this.wantSound,true)}
 key(e){
  let k=e.code;
  if(!this.ready||e.metaKey||e.altKey||e.ctrlKey&&!['ControlLeft','ControlRight'].includes(k))return;
  if(k==='KeyB'){e.preventDefault();if(!e.repeat)this.cast.toggle();return}
  if(k==='KeyJ'){e.preventDefault();if(!e.repeat)this.panel('book');return}
  if(k==='KeyN'){e.preventDefault();if(!e.repeat)this.cast.next(e.shiftKey?-1:1);return}
  if(this.mode==='book'&&this.cast.guide.key(e))return;
  if(['map','book','help'].includes(this.mode)){
   if(k==='Escape'||(k==='KeyM'||k==='Tab'&&!e.shiftKey)&&this.mode==='map'){e.preventDefault();this.dismiss();return}
   if(k==='Tab'){
    const items=els('.panel:not([hidden]) :is(button,input,select):not([disabled])');
    if(document.activeElement===items[0]&&e.shiftKey){e.preventDefault();items.at(-1).focus()}
    else if(document.activeElement===items.at(-1)&&!e.shiftKey){e.preventDefault();items[0].focus()}
    return
   }
   if(this.mode!=='map'||!/^Digit[0-9]$/.test(k))return
  }
  if(k==='Enter'&&this.mode==='cover'&&['BODY','CANVAS'].includes(e.target.tagName)){e.preventDefault();this.launch();return}
  if(this.mode==='cover'&&k!=='KeyM'&&!/^Digit[0-9]$/.test(k))return;
  if(/^Digit[0-9]$/.test(k)){e.preventDefault();if(!e.repeat)this.jump((Number(k.at(-1))+9)%10);return}
  if(k==='KeyM'||k==='Tab'&&this.mode==='play'){
   e.preventDefault();if(e.repeat)return;
   if(k==='KeyM'&&this.mode==='play'){this.mapVisible=!this.mapVisible;this.hidden=false;this.hud()}
   else this.panel('map');
   return
  }
  if(this.mode!=='play')return;
  if(!['Space','KeyZ','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyF','KeyG','KeyC','KeyL','KeyH','KeyR','KeyV','KeyP','KeyT','Tab','Escape','Home','ShiftLeft','ShiftRight','ControlLeft','ControlRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Minus','Equal'].includes(k))return;
  e.preventDefault();this.keys.add(k);if(e.repeat)return;
  switch(k){
   case 'Escape':this.panel('help');break;
   case 'KeyC':this.cycle();break;
   case 'KeyG':this.dip();break;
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
  if(Math.abs(dy)>.02)this.tiltGoal=null;
  const speed=(this.touch?.20:.112)*this.scale;
  this.p.look(dx*speed,this.iso?0:-dy*speed);
  this.dirty=true
 }
 zoom(amt){
  if(this.mode!=='play'||!this.iso)return;
  this.radius=clamp(this.radius*Math.exp(amt),3,55);this.dirty=true
 }
 events(){
  this.clear();
  for(let [name,cb] of Object.entries({
   start:()=>this.launch(),resume:()=>this.launch(),audio:()=>this.toggleAudio(),openHelp:()=>this.panel('help'),menu:()=>this.panel('help'),
   prevActor:()=>this.cast.next(-1),nextActor:()=>this.cast.next(1),camMode:()=>this.cycle(),lookDown:()=>this.dip(),torch:()=>this.torch(),inspect:()=>this.cast?.nearby(this)
  }))on(name,cb);
  for(const id of ['location','openMap','mapToggle','toMap'])on(id,()=>this.panel('map'));
  for(const b of els('button.rosterBtn'))events(b,'click',()=>this.panel('book'));
  for(const b of els('.close,#dimmer'))events(b,'click',()=>this.dismiss());
  if(!document.fullscreenEnabled)show('fullscreen',false);
  on('fullscreen',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('fullscreen').disabled=true}});
  events($('soundOn'),'change',e=>this.requestSound(e.target.checked,true));
  for(const name of ['keydown','pointerdown'])events(window,name,e=>{
   if(this.mode==='play'&&e.code!=='KeyT'&&!e.target.closest?.('#audio')&&e.isTrusted)this.enableSound()
  },true)
  events($('quality'),'change',e=>this.quality(e.target.value));
  events($('brightness'),'input',e=>{this.r.exposure=.84*Number(e.target.value)/100;this.dirty=true});
  events($('sensitivity'),'input',e=>{this.scale=+e.target.value*.01});
  events($('showPerf'),'change',e=>show('readout',e.target.checked));
  events(window,'keydown',e=>this.key(e));
  events(window,'keyup',e=>this.keys.delete(e.code));
  events(window,'blur',()=>{this.clear();if(this.mode==='play')this.panel('help')});
  events(document,'visibilitychange',()=>{this.clear();this.audio.level();if(document.hidden&&this.mode==='play')this.panel('help');this.dirty=true});
  events(window,'resize',()=>{this.r.resize();this.dirty=true;if(this.mode==='map')this.maps.full();if(this.mode==='book')this.cast.guide.paint()});
  const v=this.canvas;
  const distance=()=>{const a=[...this.contacts.values()];return a.length===2?Math.max(8,Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])):0};
  events(v,'pointerdown',e=>{
   if(this.mode!=='play'||e.button>0)return;
   if(e.pointerType==='touch'&&!this.touch){this.touch=true;document.body.classList.add('touch');this.hud()}
   const q=[e.clientX,e.clientY];this.contacts.set(e.pointerId,q);this.drag=[...q,performance.now(),...q];
   if(e.pointerType==='touch')v.setPointerCapture?.(e.pointerId)
  });
  events(v,'pointermove',e=>{
   let before=this.contacts.get(e.pointerId);
   if(!before)return;
   let d1=distance();this.contacts.set(e.pointerId,[e.clientX,e.clientY]);
   if(d1){this.zoom(Math.log(d1/distance()));this.drag=null;return}
   const dx=e.clientX-before[0],dy=e.clientY-before[1];
   this.look(dx,dy)
  });
  const end=e=>{
    const first=this.drag;
    this.contacts.delete(e.pointerId);this.drag=null;
    if(!first||e.type!=='pointerup'||performance.now()-first[2]>320||Math.hypot(e.clientX-first[0],e.clientY-first[1])>6)return;
    if(this.mode==='play'&&this.cast.near&&Math.hypot(e.clientX-innerWidth/2,e.clientY-innerHeight/2)<.24*innerHeight)this.cast.nearby(this);
  };
  events(v,'pointerleave',e=>{if(e.pointerType==='mouse')end(e)});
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
  events(pad,'pointerdown',e=>{this.padID=e.pointerId;if(e.pointerType==='touch')pad.setPointerCapture(e.pointerId);move(e)});
  events(window,'pointermove',move);
  for(const n of ['pointerup','pointercancel','lostpointercapture'])events(window,n,e=>{if(e.pointerId!==this.padID)return;this.pad=[0,0];this.padID=null;pad.firstElementChild.style.transform=''});
  for(const [k,v]of [['rise',1],['fall',-1]]){
   const b=$(k);events(b,'pointerdown',e=>{if(e.pointerType==='touch')b.setPointerCapture(e.pointerId);this.lift=v});
   for(const n of ['pointerup','pointercancel','lostpointercapture'])events(window,n,()=>{this.lift=0})
  }
 }
 advance(dt){
  const p=this.p,h=k=>this.keys.has(k)?1:0;
  let old=[p.x,p.y,p.eye,p.yaw,p.pitch];
  if(h('ArrowUp')||h('ArrowDown'))this.tiltGoal=null;
  if(this.tiltGoal!=null){
   p.pitch+=(this.tiltGoal-p.pitch)*(1-Math.exp(-16*dt))
   if(Math.abs(this.tiltGoal-p.pitch)<.08){p.pitch=this.tiltGoal;this.tiltGoal=null}
  }
  p.look((h('ArrowRight')-h('ArrowLeft'))*dt*87,this.iso?0:(h('ArrowUp')-h('ArrowDown'))*dt*63);
  p.step(h('KeyW')-h('KeyS')+this.pad[0],h('KeyD')-h('KeyA')+this.pad[1],Math.max(h('Space'),h('KeyE'))-h('KeyQ')+this.lift,h('ShiftLeft')||h('ShiftRight'),h('KeyZ')||h('ControlLeft')||h('ControlRight'),dt);
  if(old[0]!==p.x||old[1]!==p.y||Math.abs(old[2]-p.eye)>1e-5||old[3]!==p.yaw||old[4]!==p.pitch)this.dirty=true;
  this.tide.advance(p,old[0],old[1],dt);this.waterUI();
  if(this.tide.pulses.length||!this.reduced&&this.r.waterVisible&&performance.now()-(this.waterFrame||0)>34)this.dirty=true;
  this.audio.frame(this.camera(),p)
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
   const play=this.mode==='play';
   if(play){this.advance(dt);this.cast.update(dt)}
   if(play&&(t-this.lastUpdate>67)){if(!this.hidden)this.maps.mini();this.lastUpdate=t}
   if(this.dirty||play&&$('showPerf').checked){
    this.r.draw(this.camera());this.waterFrame=t;this.dirty=false;
    if(play)this.timing(t,gap)
   }
   requestAnimationFrame(this.frame)
  }catch(e){this.ready=false;reportError(e)}
 }
}
const explorer=new Explorer();
explorer.boot().catch(reportError);

})();
