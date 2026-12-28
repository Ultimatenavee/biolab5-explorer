'use strict';
const $=k=>document.getElementById(k),can=$('scene'),still=$('still'),box=$('space'),info=$('info'),msg=$('message'),slider=$('turn')
const stops=[0,27,45,90,135,180,225,270,315,333],faces=[0,27,45,60,75,90,135,180,225,270,285,300,315,330,333],body=faces.filter(v=>!(v%45))
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),norm=v=>(v%360+360)%360,rad=Math.PI/180
let angle=27,tilt=0,mode='head',live=true,ready=false,zoom=1,queued=false,scene=null,failed=false
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 xyz;
layout(location=1)in vec3 normal;
layout(location=2)in float visibility;
layout(location=3)in vec3 pigment;
layout(location=4)in vec2 surface;
layout(location=5)in float role;
layout(location=6)in vec2 coords;
uniform vec3 R,U,V;
uniform vec4 camera;
out vec3 N,tint;
out vec2 UV;
out vec3 prop;
flat out int kind;
void main(){
 vec3 p=xyz/32000.+vec3(0.,0.,1.-camera.x);
 gl_Position=vec4(dot(R,p)*camera.y,dot(U,p)*camera.z+camera.w,-dot(V,p)*.47,1.);
 N=normal; tint=pigment*pigment*2.; prop=vec3(surface,visibility);
 UV=coords; kind=int(role+.5);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 N,tint,prop;
in vec2 UV;
flat in int kind;
uniform vec3 R,U,V;
uniform sampler2D eyes;
out vec4 finalPixel;
float sat(float v){return clamp(v,0.,1.);}
vec3 tone(vec3 c){return pow(max(c,vec3(0.))/(1.+.225*max(c,vec3(0.))),vec3(1./2.17));}
void main(){
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 float ndv=sat(dot(n,V)),rim=pow(1.-ndv,3.);
 vec3 k=normalize(V*.92-R*.64+U*.94),f=normalize(V*.66+R*.88+U*.29);
 float key=sat((dot(n,k)+.25)/1.25),fill=sat((dot(n,f)+.18)/1.18);
 float back=sat(dot(n,normalize(-V+.55*R+.77*U)));
 float spec=sat(dot(n,normalize(k+V))),s2=sat(dot(n,normalize(f+V)));
 float ao=clamp(prop.z,0.,1.),mt=prop.y;
 vec3 c=tint,l;
 if(kind==3||kind==4){
  float slope=V.x*V.y*(kind==3?2.:-2.);
  float u=UV.x+slope*(.123+.024*slope)*sat((.495-abs(UV.x-.5))*6.8);
  vec3 alt=texture(eyes,vec2(clamp(u,.004,.996),(.5*clamp(UV.y,.008,.992))+(kind==3?0.:.5))).rgb;
  c=mix(c,alt*alt,sat(14.*abs(slope)));
  l=c*(.99+.41*key+.085*fill)*(.62+.38*ao)+vec3(.013,.009,.007)*pow(spec,28.);
 }else if(kind==1){
  float ink=sat(2.22*V.x*V.y*(UV.y-UV.x))*pow(abs(V.y),2.77);
  c*=mix(vec3(1.),vec3(.098,.044,.035),ink);
  l=c*(vec3(.595,.54,.605)+vec3(.79,.76,.77)*key+vec3(.24,.26,.30)*fill)*(.59+.41*ao);
  l+=vec3(.067,.039,.027)*pow(spec,19.)*ao;
  l*=1.-.19*rim;
 }else if(kind==2||kind==6){
  if(kind==6){ao=.77+.23*ao;key=mix(key,.59,.36);fill=mix(fill,.53,.30);}
  else ao=.20+.8*ao;
  l=c*(vec3(.423,.34,.397)+vec3(1.085,.931,.942)*key+vec3(.37,.332,.4)*fill+.25*back)*(.36+.64*ao);
  l+=vec3(.138,.093,.089)*(.54*pow(spec,16.)+.32*pow(s2,28.)+.35*rim)*ao;
 }else if(kind==5){
  l=c*(.73+.29*key+.12*fill)*(.8+.2*ao);
 }else{
  float s=pow(spec,mix(78.,8.,prop.x))+.52*pow(s2,36.);
  l=c*(vec3(.335,.312,.325)+vec3(.98,.91,.85)*key+vec3(.28,.34,.445)*fill+.33*back);
  l+=mix(vec3(.046),c*1.8,mt)*s+vec3(.06,.074,.09)*rim*(.38+mt);
  l*=.27+.73*ao;
 }
 finalPixel=vec4(tone(l),1.);
}`;
async function geometry(){
 let stream;
 if(window.embedded){const bytes=Uint8Array.from(atob(window.embedded),x=>x.charCodeAt(0));stream=new Blob([bytes]).stream()}
 else{const res=await fetch('ranger.bin');if(!res.ok)throw Error('asset '+res.status);stream=res.body}
 const data=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const [tag,nv,ni,stride]=new Uint32Array(data,0,4)
 if(tag!==0x32314752||stride!==20||nv!==475313||ni!==2796774)throw Error('mesh version')
 const src=new Uint8Array(data,16),a=new Uint8Array(stride*nv),b=new Uint32Array(ni)
 let at=0;
 for(let j=0;j<stride;j++)for(let i=j;i<a.length;i+=stride)a[i]=src[at++]
 let prev=0;
 for(let i=0;i<ni;i++){
  const v=src[at+i]|(src[at+i+ni]<<8)|(src[at+i+ni*2]<<16)|(src[at+i+ni*3]<<24)
  prev+=(v>>>1)^-(v&1);if(prev<0||prev>=nv)throw Error('index')
  b[i]=prev
 }
 const iris=src.subarray(at+ni*4);if(iris.length!==127*138*4)throw Error('iris size')
 return {a,b,iris}
}
async function prepare(){
 const gl=can.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false})
 if(!gl)throw Error('WebGL 2 unavailable')
 const p=gl.createProgram()
 for(let [type,text]of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,text);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(p,shader)
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 const {a,b,iris}=await geometry()
 gl.useProgram(p);gl.bindVertexArray(gl.createVertexArray())
 for(let [target,src]of [[gl.ARRAY_BUFFER,a],[gl.ELEMENT_ARRAY_BUFFER,b]]){
   gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,src,gl.STATIC_DRAW)
 }
 ;[[3,gl.SHORT,false,0],[3,gl.BYTE,true,6],[1,gl.UNSIGNED_BYTE,true,9],[3,gl.UNSIGNED_BYTE,true,10],[2,gl.UNSIGNED_BYTE,true,13],[1,gl.UNSIGNED_BYTE,false,15],[2,gl.UNSIGNED_SHORT,true,16]].forEach(([size,type,unit,off],i)=>{
  gl.vertexAttribPointer(i,size,type,unit,20,off);gl.enableVertexAttribArray(i)
 })
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,127,138,0,gl.RGBA,gl.UNSIGNED_BYTE,iris)
 for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.clearColor(0,0,0,0)
 const [r,u,v,cam]=['R','U','V','camera'].map(k=>gl.getUniformLocation(p,k))
 return function paint(){
  let w=box.clientWidth,h=box.clientHeight,dpi=Math.min(window.devicePixelRatio||1,2,2250/Math.max(w,h))
  let W=Math.max(1,Math.round(w*dpi)),H=Math.max(1,Math.round(h*dpi))
  if(can.width!==W||can.height!==H){can.width=W;can.height=H}
  gl.viewport(0,0,W,H)
  const turn=angle*rad,elev=tilt*rad,cs=Math.cos(turn),sn=Math.sin(turn),ct=Math.cos(elev),st=Math.sin(elev)
  const [pivot,dim,width]=mode==='body'?[.923,2.07,1.18]:mode==='eyes'?[1.613,.334,.442]:[1.638,.554,.598]
  let height=Math.max(dim,width*H/W)/zoom
  if(w<590)height*=1.13
  gl.uniform3f(r,cs,sn,0);gl.uniform3f(u,-sn*st,cs*st,ct);gl.uniform3f(v,sn*ct,-cs*ct,st)
  gl.uniform4f(cam,pivot,2*H/W/height,2/height,w<590?-.055:0)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,mode==='body'?b.length:2705586,gl.UNSIGNED_INT,0)
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw')
 }
}
const list=()=>mode==='body'?body:faces
function nearest(){const gap=k=>Math.abs(norm(angle-k+180)-180);return list().reduce((a,b)=>gap(a)<gap(b)?a:b)}
for(const k of stops){
 const b=document.createElement('button');b.textContent=k+'°';b.dataset.angle=k
 b.onclick=()=>{angle=k;tilt=0;sync()}
 document.querySelector('.angles').append(b)
}
function paint(){if(!queued&&live&&ready){queued=true;requestAnimationFrame(()=>{queued=false;if(live&&ready)scene()})}}
function sync(){
 angle=norm(angle)
 if(!live)angle=nearest()
 $('viewLink').href='#'+mode+'-'+norm(Math.round(angle))
 $('deg').value=norm(Math.round(angle))+'°'
 slider.value=norm(Math.round(angle))
 for(let b of document.querySelectorAll('[data-angle]')){
  const k=+b.dataset.angle;b.disabled=!live&&!list().includes(k)
  b.setAttribute('aria-pressed',String(k===norm(Math.round(angle))))
 }
 for(let b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(mode===b.dataset.view))
 $('mode3').setAttribute('aria-pressed',String(live));$('mode2').setAttribute('aria-pressed',String(!live))
 $('mode3').disabled=failed
 $('hint').textContent=live?'ลากเพื่อหมุน · เลื่อนล้อเพื่อซูม':'ใช้ลูกศรเพื่อสลับภาพเรนเดอร์'
 info.textContent=live?'แสงและวัสดุปรับสำหรับเว็บ · เลือกเต็มตัวเพื่อดูธนู หรือเลือกภาพ Blender เพื่อเทียบสี':failed?'เปิดโมเดล 3D ไม่สำเร็จ กำลังแสดงภาพ Blender แทน':'ภาพเรนเดอร์จาก Blender Cycles · เลือกมุมที่มีภาพตรงกัน'
 if(!live||!ready){
  const src='views/'+(mode==='body'?'full':'face')+'_'+nearest()+'.webp'
  if(still.getAttribute('src')!==src)still.src=src
  still.style.transform='scale('+((mode==='eyes'?1.65:1)*zoom)+')'
  still.style.transformOrigin='50% 45%'
 }
 can.style.opacity=live?'1':'0';still.hidden=live&&ready;msg.hidden=!live||ready
 $('plus').disabled=zoom>=3;$('minus').disabled=zoom<=.69
 paint()
}
function turn(n){if(live)angle+=n*5;else{const opts=list();angle=opts[(opts.indexOf(angle)+n+opts.length)%opts.length]}sync()}
function scale(n){zoom=clamp(zoom*n,.69,3);sync()}
$('home').onclick=()=>{mode='head';angle=27;tilt=0;zoom=1;sync()}
$('mode3').onclick=()=>{live=true;zoom=1;sync()};$('mode2').onclick=()=>{live=false;zoom=1;tilt=0;sync()}
for(let b of document.querySelectorAll('[data-view]'))b.onclick=()=>{mode=b.dataset.view;zoom=1;tilt=0;sync()}
$('plus').onclick=()=>scale(1.17);$('minus').onclick=()=>scale(1/1.17)
$('left').onclick=()=>turn(-1);$('right').onclick=()=>turn(1)
slider.oninput=()=>{angle=+slider.value;sync()}
can.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();scale(Math.exp(-clamp(e.deltaY,-140,140)*.0016))},{passive:false})
let drag=null
can.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;drag={x:e.clientX,y:e.clientY,a:angle,t:tilt};can.setPointerCapture(e.pointerId)})
can.addEventListener('pointermove',e=>{
 if(!drag||!e.isPrimary)return
 angle=drag.a+(drag.x-e.clientX)*300/Math.max(440,Math.min(box.clientWidth,940))
 tilt=live?clamp(drag.t+(e.clientY-drag.y)*.22,-58,58):0;sync()
})
for(let name of ['pointercancel','pointerup','lostpointercapture'])can.addEventListener(name,e=>{if(e.isPrimary)drag=null})
document.addEventListener('keydown',e=>{
 if($('sheet').open||e.target.tagName==='INPUT'||e.metaKey||e.altKey||e.ctrlKey)return
 let fn=({ArrowLeft:()=>turn(-1),ArrowRight:()=>turn(1),ArrowUp:()=>{tilt=Math.min(58,tilt+4);sync()},ArrowDown:()=>{tilt=Math.max(-58,tilt-4);sync()},'+':()=>scale(1.1),'-':()=>scale(.91),Home:()=>$('home').click()})[e.key]
 if(typeof fn==='function'){e.preventDefault();fn()}
})
new ResizeObserver(paint).observe(box)
function fallback(err){console.warn(err);live=false;ready=false;failed=true;sync()}
can.addEventListener('webglcontextlost',()=>fallback('context lost'))
sync()
prepare().then(render=>{scene=render;ready=true;scene();sync();document.documentElement.dataset.model='ready'}).catch(fallback)
const sheet=$('sheet')
$('show').onclick=()=>{
 for(let b of sheet.querySelectorAll('[data-pick]'))b.setAttribute('aria-pressed',String(+b.dataset.pick===norm(Math.round(angle))))
 sheet.showModal()
}
$('close').onclick=()=>sheet.close()
for(let b of sheet.querySelectorAll('[data-pick]'))b.onclick=()=>{angle=+b.dataset.pick;tilt=0;zoom=1;sheet.close();sync()}
function jump(){
 const match=location.hash.match(/^#(head|eyes|body)-(\d{1,3})$/)
 if(!match)return
 mode=match[1];angle=norm(+match[2]);tilt=0;zoom=1;sync()
}
window.addEventListener('hashchange',jump)
$('viewLink').target='_blank';$('viewLink').rel='noopener'
jump()
