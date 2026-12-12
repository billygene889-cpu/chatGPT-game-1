'use strict';
const $=id=>document.getElementById(id), view=$('world');
const gl=view.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const flat=gl?null:view.getContext('2d');
const {sin,cos,atan,abs,PI,sqrt,hypot,exp}=Math, clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x)), mix=(a,b,t)=>a+(b-a)*t;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k);
function unit(v){return mul(v,1/(hypot(...v)||1))}
function cross([x,y,z],[a,b,c]){return [y*c-z*b,z*a-x*c,x*b-y*a]}
const rgb=s=>[16,8,0].map(v=>(s>>v&255)/255);
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
const vs=`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in vec3 attr;
uniform vec3 eye, offset, angles;
uniform vec4 lens;
uniform vec3 dent;
uniform vec2 framing;
uniform vec2 tilt;
out vec3 n, col, world, ray;
out vec2 uv;
flat out int mat;
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
vec3 model(vec3 v){
 v.xy=rot(angles.z)*v.xy;
 v.yz=rot(angles.y)*v.yz;
 v.xz=rot(angles.x)*v.xz;
 return v;
}
void main(){
 n=model(normal); col=color; uv=attr.xy; mat=int(attr.z+.5);
 vec3 warped=pos;
 if(dent.z>0.){
  float side=smoothstep(-.18,.97,dent.x*pos.x);
  float end=smoothstep(.12,2.26,dent.y*pos.z);
  float crush=side*(.24+.76*end)*dent.z;
  float crease=sin(pos.z*24.+pos.y*15.);
  warped.x-=dent.x*crush*(.31+.09*crease);
  warped.z-=dent.y*crush*end*.57;
  warped.y+=crush*(.08+.14*crease);
  n.x+=crush*crease;
  col*=1.-crush*.7;
 }
 world=model(warped)+offset;
 ray=world-eye;
 vec3 p=ray;
 p.xz=rot(-lens.z)*p.xz;
 p.yz=rot(-lens.w)*p.yz;
 p.xy=rot(tilt.x)*p.xy;
 gl_Position=vec4(p.x*lens.x,p.y*lens.y,p.z*1.00024-.16,p.z);
 gl_Position.xy+=framing*p.z;
 if(mat==99){
  gl_Position=vec4(pos.xy,1.,1.);
  ray=vec3((pos.xy-framing)/lens.xy,1.);
  ray.xy=rot(-tilt.x)*ray.xy;
  ray.yz=rot(lens.w)*ray.yz;
  ray.xz=rot(lens.z)*ray.xz;
 }
}`;
const fs=`#version 300 es
precision highp float;
in vec3 n, col, world, ray;
in vec2 uv;
flat in int mat;
uniform sampler2D peaks, forest, road, turf, signs;
uniform vec3 paint;
uniform vec2 tilt;
uniform float braking;
out vec4 frag;
const vec3 sun=vec3(.751,.214,.624);
vec3 sky(vec3 d){
 vec2 p=vec2(.54+atan(d.x,d.z)*.41,.715-asin(clamp(d.y,-1.,1.))*1.34);
 if(p.x>1.)p.x=1.-.046*(1.-exp(-19.*(p.x-1.)));else p.x=abs(p.x);
 vec3 c=texture(peaks,clamp(p,0.001,.999)).rgb;
 return mix(c,vec3(.164,.374,.597),smoothstep(-.065,.115,-p.y));
}
float band(float x,float w){float f=max(.001,fwidth(x)*.65);return 1.-smoothstep(w-f,w+f,abs(x));}
void main(){
 vec3 D=normalize(ray),N=normalize(n);
 if(dot(N,D)>0.)N=-N;
 float dist=length(ray);
 float facing=clamp(dot(-D,N),.0,1.);
 float light=max(0.,dot(N,sun));
 float glare=max(dot(D,sun),0.);
 vec3 c=col;
 float a=1.;
 if(mat==99){
  c=sky(D);
  c+=vec3(1.,.74,.43)*(.24*pow(glare,42.)+.32*pow(glare,360.)+1.2*pow(glare,4600.));
 }else if(mat==1){
  vec3 asph=texture(road,uv*vec2(.1,.054)).rgb;
  float grit=texture(road,uv*.5).r-.45;
  float x=abs(uv.x);
  float stripe=max(band(x-4.15,.075),band(x,.083)*band(mod(uv.y,12.)-6.,2.));
  float tire=band(abs(x-2.07)-.83,.36);
  float shine=pow(max(dot(reflect(D,vec3(0,1,0)),sun),0.),14.);
  c=(asph*.69+grit*.24+vec3(-.03,-.026,-.015))*(.92+.11*smoothstep(.18,.75,abs(abs(x-2.07)-.83))-.045*tire);
  c=mix(c,vec3(.85,.83,.74)+grit*.48,stripe*.87);
  c+=vec3(1.,.77,.56)*shine*max(.0,.34+grit*.64)+vec3(.086,.11,.15)*pow(1.-facing,4.);
  c*=1.-.37*smoothstep(4.28,5.,x);
  c*=col;
 }else if(mat==2){
  vec3 grass=texture(turf,uv*.094).rgb;
  c*=grass*1.9*(.59+light*.65);
 }else if(mat==3||mat==4){
  vec4 tree=texture(forest,uv);
  if(mat==4){a=tree.a*.32;c=vec3(.025,.04,.077);}
  else{if(tree.a<.38)discard;c=tree.rgb*col;}
 }else if(mat==5){
  c=texture(signs,uv).rgb*col;
 }else if(mat==6||mat==7||mat==8){
  vec3 R=reflect(D,N);
  float fres=pow(1.-facing,3.);
  vec3 env=sky(R);
  float horizon=smoothstep(-.05,.075,R.y);
  env=mix(vec3(.16,.16,.18),env,horizon);
  float spec=pow(max(0.,dot(R,sun)),250.);
  if(mat==6){
   float flake=pow(max(0.,dot(R,sun)),14.);
   c=paint*(.42+.62*light+vec3(.21,.26,.34)*max(N.y,0.)+.36*flake);
   c*=.77+.23*smoothstep(-.18,.1,R.y); c+=env*(.18+.58*fres+.21*max(N.y,0.))*(.68+paint*.69);
   c+=vec3(1.,.8,.55)*(spec+.10*flake);
  }else if(mat==7){c=vec3(.009,.017,.023)+env*vec3(.44,.52,.62)*(.48+.87*fres)+spec;}
  else c=env*.89+.09+spec;
 }else if(mat==9){
  c=col+braking*vec3(.68,.35,.16);
 }else if(mat==10){
  a=col.r*(1.-smoothstep(.48,1.,length(uv)));c=vec3(.009,.012,.019);
 }else if(mat==11){
  a=(.32+braking*.65)*pow(max(0.,1.-length(uv)),2.);c=vec3(1.,.023,.005);
 }else if(mat==12){
  c*=.42+.55*light+.23*max(N.y,0.);
 }
 if(mat!=99){
  c=mix(c,vec3(.51,.57,.63)+vec3(.27,.13,.035)*pow(glare,6.),1.-exp(-dist*dist*.000007-dist*.00067));
  c+=vec3(1.,.71,.4)*.12*pow(glare,32.);
 }
 frag=vec4(c,a);
}`;
function program(){
 let p=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(p,sh);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);return p
}
const shader=gl&&program(), loc=s=>gl&&gl.getUniformLocation(shader,s);
const uniforms=Object.fromEntries(['eye','offset','angles','lens','tilt','paint','braking','dent','framing'].map(k=>[k,loc(k)]));
if(gl){gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}
const aniso=gl&&gl.getExtension('EXT_texture_filter_anisotropic');
function texture(name,index,source,repeat=false){
 gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 if(aniso&&repeat)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.uniform1i(loc(name),index)
}
const zero=[0,0,0],white=[1,1,1];
class Mesh{
 constructor(){this.v=[]}
 quad(a,b,c,d,co=white,m=0,u=0,v=0,r=1,t=1,norm=null){
  const normal=norm||Array(4).fill(unit(cross(sub(b,a),sub(d,a))));
  let points=[a,b,c,d],uv=[[u,v],[r,v],[r,t],[u,t]];
  for(let i of [0,1,2,0,2,3])this.v.push(...points[i],...normal[i],...co,...uv[i],m)
 }
 box(x,y,z,w,h,l,color,m=12){
  let p=(i,j,k)=>[x+i*w/2,y+j*h/2,z+k*l/2];
  for(let s of [-1,1]){
   this.quad(p(s,1,-1),p(s,1,1),p(s,-1,1),p(s,-1,-1),color,m);
   this.quad(p(1,s,-1),p(1,s,1),p(-1,s,1),p(-1,s,-1),color,m);
   this.quad(p(1,1,s),p(-1,1,s),p(-1,-1,s),p(1,-1,s),color,m)
  }
 }
 upload(){if(!gl){this.v=null;return this}
  this.va=gl.createVertexArray();gl.bindVertexArray(this.va);
  this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);
  for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12)}
  this.count=this.v.length/12;this.v=null;return this
 }
 draw(pos=zero,angles=zero){
  gl.uniform3fv(uniforms.offset,pos);gl.uniform3fv(uniforms.angles,angles);
  gl.bindVertexArray(this.va);gl.drawArrays(gl.TRIANGLES,0,this.count)
 }
 free(){gl.deleteVertexArray(this.va);gl.deleteBuffer(this.buffer)}
}
const skyMesh=new Mesh();skyMesh.quad([-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],white,99);skyMesh.upload();
function surface(w,h){
 let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
function materials(){
 const g=surface(1024,512);
 g.fillStyle='#15191d';g.fillRect(0,0,1024,512);
 g.fillStyle='#e5e4d9';g.fillRect(0,0,512,144);
 function label(txt,x,y,size,color){g.font='900 '+size+'px Arial';g.fillStyle=color;g.textAlign='center';g.fillText(txt,x,y)}
 label('DRIFT IT',256,110,76,'#16191c');
 for(let i=0;i<2;i++){
  g.fillStyle='#ffd646';g.fillRect(512+i*256,0,256,256);
  g.save();g.translate(640+i*256,128);g.scale(i?1:-1,1);g.fillStyle='#161918';g.beginPath();
  for(let [x,y] of [[-102,-128],[0,-128],[103,0],[0,128],[-102,128],[0,0]])g.lineTo(x,y);
  g.fill();g.restore()
 }
 texture('signs',4,g.canvas)
}
async function assets(){if(!gl)return loadLite();
 materials();groundTextures();
 await Promise.all(['peaks','forest'].map(async (k,i)=>{
  let im=new Image();im.src=k+'.webp';await im.decode();texture(k,i,im,i>=2)
 }))
}
