'use strict';
function groundTextures(){
 const random=rng(881);
 for(let grass of [false,true]){
  let g=surface(1024,1024),noise=surface(1024,1024);
  g.fillStyle=grass?'#9b884e':'#77787a';g.fillRect(0,0,1024,1024);
  for(let n=8;n<=1024;n*=2){
   let im=noise.createImageData(n,n);
   for(let i=0;i<im.data.length;i+=4){
    let v=random()*255;im.data.set([v,v,v,255],i)
   }
   noise.putImageData(im,0,0);g.globalAlpha=n===1024?.38:grass?.21:.062;
   g.drawImage(noise.canvas,0,0,n,n,0,0,1024,1024)
  }
  if(!grass){
   for(let i=0;i<530;i++){
    g.fillStyle=random()>.4?'#181a22':'#eef0ef';g.globalAlpha=.012+random()*.035;
    g.fillRect(random()*1024,0,1+random()*6,1024)
   }
   for(let i=0;i<28;i++){
    g.lineWidth=random()*1.8+.4;g.globalAlpha=.26;g.strokeStyle='#201d18';g.beginPath();
    let x=random()*1024,y=random()*1024;g.moveTo(x,y);
    for(let j=0;j<24;j++)g.lineTo(x+=random()*12-5,y+=random()*11-2);
    g.stroke()
   }
  }else{
   g.globalAlpha=.6;
   for(let i=0;i<56000;i++){
    let x=random()*1024,y=random()*1024;g.fillStyle=random()<.5?'#484428':'#cab870';g.fillRect(x,y,random()*4,random()*9)
   }
  }
  texture(grass?'turf':'road',grass?3:2,g.canvas,true)
 }
}
// Road coordinates are longitudinal station in metres and offset across the pavement.
const X=s=>31*sin(s/103-.75)+12*sin(s/56+2.4)+56*sin(s/212+.84);
const Y=s=>4*sin(s/125-.7)+1.15*sin(s/58+.5)+10*sin(s/298+2.9);
const slope=s=>(X(s+1)-X(s-1))*.5, stretch=s=>hypot(1,slope(s)), heading=s=>atan(slope(s));
const grade=s=>(Y(s+1)-Y(s-1))*.5/stretch(s);
const point=(s,x,h=0)=>[X(s)+x*stretch(s),Y(s)+h,s];
const hill=(s,d,k)=>Math.max(0,d-5)*(.1+.15*sin(s/76+k*2)+.075*cos(s/23)+k*.099)+.07*sin(d*2+s*.15);
const cache=new Map(),chunk=64;
function section(id){
 const m=new Mesh(),shade=new Mesh(),r=rng(7879+id*3419);
 let begin=id*chunk;
 for(let s=begin;s<begin+chunk;s+=4){
  let t=s+4;
  m.quad(point(s,-5),point(s,5),point(t,5),point(t,-5),white,1,-5,s,5,t);
  for(let k of [-1,1]){
   let p=(d,h=0,z=s)=>point(z,k*d,h);
   const bands=[5,6.4,9,14,23,37,58,86];
   for(let j=1;j<bands.length;j++){
    let a=bands[j-1],b=bands[j];
    let land=(d,z)=>p(d,d===5?-.02:hill(z,d,k),z);
    m.quad(land(a,s),land(b,s),land(b,t),land(a,t),j===1?[.41,.4,.39]:[.65,.62,.42],2,a,s,b,t)
   }
   for(let [a,h,b,l,c] of [[4.86,.44,4.78,.5,0x76777a],[4.78,.5,4.88,.57,0xb0adb0],[4.88,.57,4.78,.66,0x626264],[4.78,.66,4.79,.71,0xa6a6a5],[4.79,.71,4.98,.72,0xe6dcd0]]){
    m.quad(p(a,h),p(b,l),p(b,l,t),p(a,h,t),rgb(c),12)
   }
   m.box(...p(4.94,.35),.115,.74,.13,rgb(0x929190));
   if(s%12===0){
    m.box(...p(4.9,.84),.09,.33,.08,rgb(0xe1e1dc));
    m.box(...p(4.9,.9,s-.05),.086,.12,.018,rgb(k<0?0xffb82d:0xff4422),0);
    const bend=heading(s+32)-heading(s-32);
    if(abs(bend)>.21&&bend*k<0){
     m.box(...p(5.2,1),.06,2,.07,rgb(0x555555));
     let u=k<0?.75:.5;
     m.quad(p(5.2+k*-.47,2.2),p(5.2+k*.47,2.2),p(5.2+k*.47,1.26),p(5.2-k*.47,1.26),white,5,u+.003,.005,u+.246,.494)
    }
   }
   for(let j=0;j<5;j++){
    let z=s+r()*4,d=6.9+r()*5+j*j*2.85;
    if(j<3&&sin(z/46+k)+.44*cos(z/15)<.42)continue;
    let h=5+r()*9+j*2.1,w=h*(.21+r()*.095),x=X(z)+k*d*stretch(z),y=Y(z)+hill(z,d,k)-h*.164;
    let kind=r()<.72?Math.floor(r()*2):2+Math.floor(r()*2);
    let u=[.013,.245,.511,.754][kind],v=[.215,.493,.745,.998][kind],c=.59+r()*.45;
    if(r()<.5)[u,v]=[v,u];
    let skew=(r()-.5)*w;
    m.quad([x-w,y+h,z-skew],[x+w,y+h,z+skew],[x+w,y,z+skew],[x-w,y,z-skew],[c,c,c],3,u,0,v,1);
    if(k>0&&j<2){
     for(let l=0;l<9;l++){
      let f=(i,b)=>[x-h*i*.21+b*w,Y(z-h*i*.2)+.036,z-h*i*.2-b*w*.55];
      shade.quad(f(l+1,-1),f(l+1,1),f(l,1),f(l,-1),white,4,u,1-(l+1)/9,v,1-l/9)
     }
    }
   }
  }
 }
 return [m.upload(),shade.upload()]
}
function scenery(s){
 let i=Math.floor(s/chunk);
 for(let [key,meshes] of cache)if(key<i-1||key>i+8){meshes.forEach(m=>m.free());cache.delete(key)}
 for(let j=i-1;j<=i+8;j++)if(!cache.has(j))cache.set(j,section(j));
 skyMesh.draw();
 for(let [key,[m]] of cache)if(key<=i+7)m.draw();
 gl.enable(gl.BLEND);gl.depthMask(false);
 for(let [key,[,m]] of cache)if(key<=i+2)m.draw();
 gl.depthMask(true);gl.disable(gl.BLEND)
}
function gantry(end){
 let m=new Mesh();
 for(let k of [-1,1])m.box(k*5.25,2.9,0,.26,5.8,.26,rgb(0x373939));
 m.box(0,5.45,.08,10.8,1.23,.12,rgb(0x191e20));
 let v=end?.75:.5;
 m.quad([-5.3,6,0],[5.3,6,0],[5.3,4.9,0],[-5.3,4.9,0],white,5,0,v+.004,1,v+.246);
 return m.upload()
}
