'use strict';
const colors=[0xff3914,0x1171f2,0xbadd20,0xe3e7ea,0x30343d].map(rgb);
const sample=(x,v,dt)=>mix(x,v,1-exp(-dt));
const ratios=[3.45,2.23,1.62,1.27,1.04,.86],finalDrive=3.56;
const recordKey='veloce.pass.5k.v1';
let best=0;
try{best=Number(localStorage.getItem(recordKey))||0}catch{}
function newCar(){
 return {s:0,x:1.89,v:0,lat:0,steer:0,slide:0,a:0,gear:1,rpm:930,shift:0,elapsed:0,penalty:0,hits:0,shake:0,cool:0,brake:0,gas:0,passed:0,top:0,split:0,back:0}
}
let car=newCar(),traffic=[],race=false,camera=0,paintIndex=0,trafficOn=true;
function setup(){
 car=newCar();traffic=[];
 if(!race&&trafficOn){
  for(let i=0;i<8;i++)traffic.push({s:102+i*103,v:i%2?28:19,x:i%2?-2.08:2.08,paint:colors[(i*3+3)%5],passed:false})
 }
}
function hit(force){
 let c=car;
 if(c.cool<=0&&force>.55){
  c.hits++;c.cool=.86;c.shake=clamp(.027+force*.007,.03,.17);
  if(race)c.penalty+=2;
  message(race?'Barrier   +2.00 s':'Impact',1);
  crashSound()
 }
}
function driveStep(dt,input){
 let c=car;
 c.elapsed+=dt;c.cool-=dt;c.shake*=exp(-7*dt);c.shift-=dt;
 let v=abs(c.v),speed=v*3.6,sign=c.v<0?-1:1;
 c.steer=sample(c.steer,input.steer,dt*(input.steer===0?11:6.9));
 c.back=input.brake&&v<.15&&c.s>0?c.back+dt:0;
 let reverse=(c.v<-.02||c.back>.44)&&!input.gas;
 c.gas=reverse?input.brake:input.gas;c.brake=reverse?input.gas:input.brake;
 if(c.v<0&&input.gas){c.brake=input.gas;c.gas=0}
 const revs=()=>v*60/(2*PI*.36)*ratios[c.gear-1]*finalDrive;
 if(c.shift<=0){
  let R=revs();
  if(R>7450&&c.gear<6){c.gear++;c.shift=.157}
  else if(c.gear>1&&R<3900){c.gear--;c.shift=.118}
 }
 c.rpm=sample(c.rpm,clamp(Math.max(revs(),910+c.gas*2020),900,7900),dt*15);
 const curvature=(heading(c.s+2)-heading(c.s-2))/(4*stretch(c.s));
 const grip=(abs(c.x)>3.56?.78:1)*(input.hand?.56:1);
 const torque=545-((c.rpm-4500)/3600)**2*104;
 let traction=torque*ratios[c.gear-1]*finalDrive*.89/(.36*1520);
 let thrust=c.shift>0?0:Math.min(9.05,traction)*c.gas;
 if(reverse)thrust=v>8?0:Math.min(thrust,3.7);
 if(c.rpm>7770&&!reverse)thrust=0;
 const resist=.000285*v*v+.16+(c.gas<.06?.53:0)+abs(c.steer)*.29;
 const stopping=c.brake*11.6+input.hand*6.1+resist;
 const old=c.v;
 let dv=(reverse?-thrust:thrust)-grade(c.s)*9.81*clamp(v/2);
 c.v+=dv*dt;
 c.v=Math.sign(c.v)*Math.max(0,abs(c.v)-dt*stopping);
 if(old*c.v<0)c.v=0;
 c.a=sample(c.a,(c.v-old)/dt,dt*8);
 // Lateral acceleration is limited by the friction circle. Steering assist
 // supplies a portion of the cornering force, then tapers off at high speed.
 let demand=curvature*v*v,limit=sqrt(Math.max(12,(11.8*grip)**2-(c.a*.76)**2));
 let assist=1-.53*clamp((v-16)/39);
 let command=c.steer*Math.min(v*v*.185,14.5)*sign;
 let lateral=clamp(command+demand*assist,-limit,limit)-demand;
 c.lat+=dt*lateral;
 c.lat*=exp(-dt*(input.hand?.62:1.92));c.lat=clamp(c.lat,-v*.55,v*.55);
 c.slide=sample(c.slide,(input.hand?.32:.032)*c.steer*clamp(v/12),dt*5);
 c.x+=c.lat*dt;
 if(abs(c.x)>3.69){
  let k=Math.sign(c.x);
  if(k*c.lat>.01){
   hit(abs(c.lat)+v*.022);c.v*=exp(-abs(c.lat)*.072);c.lat*=-.26
  }
  c.x=k*3.678;c.v*=exp(-dt*.58);c.slide*=.55
 }
 c.s+=c.v*dt*cos(atan(c.lat/Math.max(1,v)))/stretch(c.s);
 if(c.s<0){c.v=0;c.s=0}
 c.top=Math.max(c.top,speed);
 for(let t of traffic){
  t.s+=t.v*dt/stretch(t.s);
  if(t.s<c.s-62){t.s+=894;t.passed=false}
  if(t.s>c.s+834){t.s-=894;t.passed=false}
  let dz=(t.s-c.s)*stretch(c.s),dx=c.x-t.x;
  if(abs(dz)<4.52&&abs(dx)<1.97){
   if(4.52-abs(dz)<1.97-abs(dx)&&dz>0){
    hit(abs(c.v-t.v));c.v=Math.min(c.v,t.v*.81);c.s=t.s-4.56/stretch(c.s)
   }else if(dz>0||abs(dx)>1.5){
    hit(abs(c.lat)+1);c.lat=-c.lat*.3;c.x=clamp(t.x+Math.sign(dx||1)*1.99,-3.69,3.69);c.v*=.96
   }else{t.s=c.s-4.6/stretch(c.s)}
  }
  if(dz<-4.6&&dz>-6&&!t.passed&&c.v>t.v){t.passed=true;c.passed++}
 }
 if(race){
  if(c.s>=5000){
   const score=c.elapsed+c.penalty;
   let win=!best||score<best;
   if(win){best=score;try{localStorage.setItem(recordKey,String(best))}catch{}}
   finishRace(win)
  }else if(c.s>=(c.split+1)*1000){
   c.split++;message(c.split+' km    '+clock(c.elapsed+c.penalty),2.6)
  }
 }
}
