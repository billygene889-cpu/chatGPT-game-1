'use strict';
// Canvas projection for devices without WebGL. The car atlas is baked from
// the same coupe geometry. Only the renderer changes.
const lite={},tints=[];
async function loadLite(){
 await Promise.all(['pass','gt','peaks','forest'].map(async k=>{
  let img=new Image();img.src=k+'.webp?v=5';await img.decode();lite[k]=img
 }));
 lite.trees=[64,160,320,640].map(height=>Array.from({length:4},(_,i)=>{
  const ctx=surface(height/2,height);ctx.drawImage(lite.forest,i*320+2,0,315,640,0,0,height/2,height);return ctx.canvas
 }));
 let g=surface(600,600),im=g.createImageData(600,600),r=rng(33);
 for(let i=0;i<im.data.length;i+=4){
  let n=r()*255;im.data.set([n,n,n,46],i)
 }
 g.putImageData(im,0,0);lite.stone=g.canvas;
 for(let [i,tint] of colors.entries()){
  if(!i){tints.push(lite.gt);continue}
  let ctx=surface(1280,2980);
  ctx.drawImage(lite.gt,0,0);
  for(let [x,y,w,h] of [[0,0,900,400],[0,400,1280,200],[0,600,540,2380]]){
   let buf=ctx.getImageData(x,y,w,h),a=buf.data;
   for(let j=0;j<a.length;j+=4){
    let R=a[j],G=a[j+1],B=a[j+2];
    if(R>G*1.48&&R>B*1.55&&R>39&&!(G<35&&R>170)){
     for(let k=0;k<3;k++)a[j+k]=B+(R-B)*tint[k]
    }
   }
   ctx.putImageData(buf,x,y)
  }
  tints.push(ctx.canvas)
 }
}
function drawLite(s,x,yaw,speed,steer,brake,slip,accel,cam,menu,shake,paint,cars,time,wreck=null){
 const g=flat,w=view.width,h=view.height,ar=w/h,gt=tints[colors.indexOf(paint)]||lite.gt;
 if(menu){
  let portrait=ar<=1,z=Math.max(h/720,w/1280),q=Math.min(w/1280,h/720);
  g.drawImage(lite.pass,(w-1280*z)*.5,(h-720*z)*.5,1280*z,720*z);
  if(portrait)q=w/745;
  let cx=portrait?w*.5:w*.705,cy=portrait?h*.355:h*.65;
  g.drawImage(gt,0,0,900,399,cx-534*q,cy-150*q,900*q,400*q);return
 }
 const center=w*(.5+(wreck?.shift||0));
 const hood=cam===2,dist=[6.85,9.7,1.08][cam],height=[2.55,3.95,1.08][cam],ang=heading(s)+yaw*.77;
 let f=Math.min(w*.79,h*((hood?.75:.95)-clamp(speed/72)*.11)),horizon=h*(hood?.45:cam===1?.33:.38)+shake*h*.18*sin(time*98)+accel*h*.001;
 if(wreck){
  horizon+=h*(wreck.reveal*.048-wreck.rise)+wreck.jolt*h*.12;
  f*=1+.18*wreck.reveal;
 }
 const s0=s-dist/Math.max(1,stretch(s)),slope0=slope(s)+yaw;
 const z0=Y(s),G=grade(s)*stretch(s);
 const bgWidth=Math.max(w*1.85,h*3.35),bgHeight=bgWidth/3;
 g.fillStyle='#2d6394';g.fillRect(0,0,w,h);
 g.drawImage(lite.peaks,w*.5-bgWidth*(.5+ang*.265),horizon-bgHeight*.715,bgWidth,bgHeight);
 function project(z){
  let d=(z-s0)*stretch(s),u=f/Math.max(.35,d);
  return [center+u*((X(z)-X(s)-slope0*(z-s))/stretch(s)-x),horizon+u*(height-(Y(z)-z0-G*(z-s))),u]
 }
 function quad(color,p,q,l,r,y=0,y2=y){
  g.fillStyle=color;g.beginPath();
  g.moveTo(p[0]+l*p[2],p[1]-p[2]*y);g.lineTo(p[0]+r*p[2],p[1]-p[2]*y2);
  g.lineTo(q[0]+r*q[2],q[1]-q[2]*y2+1);g.lineTo(q[0]+l*q[2],q[1]-q[2]*y+1);g.closePath();g.fill()
 }
 function sprite(img,i,cx,bottom,size){
  g.drawImage(img,0,600+340*i,540,340,cx-270*size,bottom-227*size,540*size,340*size)
 }
 let far=Math.ceil((s0+252)/12)*12,p=project(far),prevZ=far;
 for(let z=far-12;z>s0;z-=z-s0>108?12:z-s0>48?6:z-s0>24?3:1){
  let q=project(z),u=q[2],dy=q[1]-p[1]+1;
  if(dy>0){
   g.fillStyle='#706943';g.fillRect(0,p[1],w,dy);if(u>6)g.drawImage(lite.stone,0,((z%10+10)%10)*60,600,60,0,p[1],w,dy);
   quad('#505055',p,q,-5,5);
   if(u>4)g.drawImage(lite.stone,0,((z%10+10)%10)*60,600,60,q[0]-5*u,p[1],10*u,dy);
   for(let k of [-1,1]){
    for(let n of [1.24,2.93])quad('#15131c20',p,q,(n-.39)*k,(n+.39)*k);
    quad('#e8e4d8',p,q,4.08*k,4.22*k);
    quad('#11142564',p,q,4.55*k,5*k)
   }
   if(z-s0<100&&(z%12+12)%12<4)quad('#eeeade',p,q,-.08,.08);
   if(sin(z*.24)+sin(z*.53)>.9)quad('#0a162a33',p,q,-5,5)
  }
  if(z%3===0){
   let random=rng(z*5633+5);
   for(let k of [-1,1]){
    for(let j of [1,0]){
     let sz=u*(6+random()*10),tx=q[0]+u*k*(7.6+random()*6+j*15);
     if((j===0&&sin(z*.044+k)<-.34)||(j===1&&z-s0>65))continue;
     if(tx+sz*.27<0||tx-sz*.27>w||sz>h*4)continue;
     g.fillStyle="#181e244d";g.beginPath();g.ellipse(tx-sz*.10,q[1],sz*.19,sz*.017,0,0,6.284);g.fill();let i=Math.floor(random()*(sin(z*.031)<0?2:4));
     g.drawImage(lite.trees[sz<100?0:sz<220?1:sz<480?2:3][i],tx-sz*.25,q[1]-sz*.91,sz*.5,sz)
    }
   }
  }
  for(let k of [-1,1]){
   let tx=q[0]+railOffset*k*u;
   if(z%4===0){
    g.fillStyle='#565658';g.fillRect(tx-.06*u,q[1]-.74*u,.12*u,.74*u);
    g.fillStyle='#ff6a30';g.fillRect(tx-.055*u,q[1]-.84*u,.11*u,.1*u)
   }
   quad('#555558',p,q,k*railOffset,k*railOffset,.44,.68);
   quad('#b2aca7',p,q,k*railOffset,k*railOffset,.64,.715)
  }
  if(z>s+1)for(let t of cars)if(t.s>=z&&t.s<prevZ){
   let [cx,b,d]=project(t.s);sprite(tints[colors.indexOf(t.paint)],3,cx+d*t.x,b,d/126)
  }
  prevZ=z;p=q
 }
 if(hood)g.drawImage(gt,0,400,1280,200,0,h*.774,w,h*.226);
 else{
  const k=Math.round(clamp((yaw+slip)*11,-3,3)),size=Math.min(h/720,w/850)*(cam===1?.69:1)*(1-clamp(speed/74)*.105);
  let y=h*(cam===1?.77:.84)+accel*.9*size;
  g.save();
  if(wreck){
   y-=h* wreck.rise+size*100*wreck.lift;
   const scale=1+.24*wreck.reveal;
   g.translate(center,y);g.rotate(wreck.tilt);g.scale(scale,scale);
   // Fold the struck quarter inward in narrow strips of the baked car atlas.
   for(let i=0;i<540;i+=3){
    const offset=(i-270)*wreck.side;
    const crush=clamp((offset-27)/120)*wreck.crush;
    const crease=sin(i*.14);
    const inset=crush*(33+crease*3);
    g.drawImage(gt,i,600+340*(k+3),3,340,
     (i-270-wreck.side*inset)*size,(-227+crush*(8+8*crease))*size,4.4*size,340*size);
   }
  }else{
   g.translate(center,y);g.rotate(steer*.024);sprite(gt,k+3,0,0,size);
  }
  if(brake){
   for(let side of [-1,1]){
    let cx=(side*76-22*k)*size,cy=-98*size,rad=55*size,light=g.createRadialGradient(cx,cy,0,cx,cy,rad);
    light.addColorStop(0,'#ff3b24bd');light.addColorStop(1,'#ff140000');g.fillStyle=light;g.fillRect(cx-rad,cy-rad,rad*2,rad*2)
   }
  }
  g.restore()
 }
}
