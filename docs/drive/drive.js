'use strict';
const colors=[0xff3914,0x1171f2,0xbadd20,0xe3e7ea,0x30343d].map(rgb);
const sample=(x,v,dt)=>mix(x,v,1-exp(-dt));
const ratios=[3.45,2.23,1.62,1.27,1.04,.86],finalDrive=3.56;
const recordKey='driftit.endless.points.v1';
let best=0;
try{best=Number(localStorage.getItem(recordKey))||0}catch{}
// Find the next sign change of the actual road curvature. This keeps
// gates, score and navigation aligned even on the longer, sweeping bends.
function bendAt(s){return heading(s+2)-heading(s-2)}
function nextBend(start){
 const dir=Math.sign(bendAt(start+4));
 let end=start+8;
 while(end<start+260&&bendAt(end)*dir>0)end+=2;
 const difficulty=difficultyAt(start);
 return {dir,end,entry:start+10,exit:end-11,goal:18+Math.round(34*difficulty),
  minSpeed:8+4*difficulty,metres:0,points:0,broken:false}
}
function driftScore(c){
 const b=c.bend;
 c.scoring=false;
 // Only new forward ground counts. Reversing cannot replay a turn.
 let ds=Math.max(0,c.s-c.furthest);
 c.furthest=Math.max(c.furthest,c.s);
 if(c.s<b.entry)return;
 const angle=c.slide*b.dir;
 if(ds>0&&!b.broken&&angle>.135&&c.v>=b.minSpeed&&c.s<=b.exit){
  c.scoring=true;
  const travel=Math.min(ds,c.s-b.entry)*stretch(c.s);
  b.metres+=travel;
  b.points+=travel*(2+angle*10+c.v*.06);
 }
 if(c.s>=b.exit){
  c.turns++;
  if(!b.broken&&b.metres>=b.goal){
   c.streak++;c.cleared++;c.longest=Math.max(c.longest,c.streak);
   const gain=Math.round(b.points)*Math.min(c.streak,5);
   c.score+=gain;
   if(c.score>best){best=c.score;try{localStorage.setItem(recordKey,String(best))}catch{}}
   message('+'+gain.toLocaleString()+'   /   '+c.streak+' in a row',1.35)
  }else{
   c.streak=0;
   message(b.broken?'Impact  /  Streak reset':'Missed turn  /  Streak reset',1.1)
  }
  c.bend=nextBend(b.end)
 }
}
function newCar(){
 return {s:0,x:0,v:0,lat:0,steer:0,slide:0,a:0,gear:1,rpm:930,shift:0,elapsed:0,score:0,streak:0,longest:0,turns:0,cleared:0,bend:nextBend(34),furthest:0,scoring:false,hits:0,crashed:false,shake:0,cool:0,brake:0,gas:0,passed:0,top:0,back:0}
}
let car=newCar(),traffic=[],camera=0,paintIndex=0,trafficOn=false;
function setup(){
 car=newCar();traffic=[];
 if(trafficOn){
  for(let i=0;i<8;i++)traffic.push({s:102+i*103,v:i%2?28:19,x:i%2?-2.08:2.08,paint:colors[(i*3+3)%5],passed:false})
 }
}
function hit(force){
 let c=car;
 if(c.cool<=0&&force>.55){
  c.hits++;c.cool=.86;c.shake=clamp(.027+force*.007,.03,.17);
  c.streak=0;
  if(c.s>=c.bend.entry){c.bend.broken=true;c.bend.points=0}
  message('Impact  /  Streak reset',1);
  crashSound()
 }
}
function wallContact(c){
 // Test all four corners of the rotated car against the rail at each
 // corner's position, so a swinging bumper can hit before the center does.
 const [x,,z]=point(c.s,c.x);
 const yaw=heading(c.s)+atan(c.lat/Math.max(7,abs(c.v)))+c.slide;
 const lateral=cos(yaw),forward=sin(yaw);
 for(const side of [-1,1]){
  for(const end of [-1,1]){
   const dx=side*1.04,dz=end*2.37;
   const cornerZ=z+dz*lateral-dx*forward;
   const cornerX=x+dx*lateral+dz*forward;
   const clearance=(cornerX-X(cornerZ))/stretch(cornerZ);
   if(abs(clearance)>=railOffset)return true;
  }
 }
 return false;
}
function crash(c){
 c.crashed=true;
 c.v=c.lat=c.gas=0;
 c.brake=1;
 c.shake=0;
 endRun();
}
function driveStep(dt,input){
 let c=car;
 if(c.crashed)return;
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
 const sliding=input.hand>.1&&v>6&&!reverse;
 const difficulty=difficultyAt(c.s);
 const grip=(abs(c.x)>3.56?.8:1)*(sliding?.9-.105*difficulty:1);
 const torque=545-((c.rpm-4500)/3600)**2*104;
 let traction=torque*ratios[c.gear-1]*finalDrive*.89/(.36*1520);
 let thrust=c.shift>0?0:Math.min(9.05,traction)*c.gas;
 if(reverse)thrust=v>8?0:Math.min(thrust,3.7);
 if(c.rpm>7770&&!reverse)thrust=0;
 const resist=.000285*v*v+.16+(c.gas<.06?.53:0)+abs(c.steer)*.29;
 // Throttle under handbrake keeps wheelspin up. Lifting lets the car slow.
 const driftDrag=sliding?2.2+Math.max(0,v-27)*1.12:input.hand*6.1;
 const stopping=c.brake*11.6+driftDrag+resist;
 const old=c.v;
 let dv=(reverse?-thrust:thrust)-grade(c.s)*9.81*clamp(v/2);
 c.v+=dv*dt;
 c.v=Math.sign(c.v)*Math.max(0,abs(c.v)-dt*stopping);
 if(old*c.v<0)c.v=0;
 c.a=sample(c.a,(c.v-old)/dt,dt*8);
 // Lateral acceleration is limited by the friction circle. Steering assist
 // supplies a portion of the cornering force, then tapers off at high speed.
 let demand=curvature*v*v,limit=sqrt(Math.max(12,(11.8*grip)**2-(c.a*.76)**2));
 let assist=1-.42*clamp((v-17)/30);
 let command=c.steer*Math.min(v*v*.185,14.5)*sign;
 // While sliding, steering rotates the body and trims the line instead of
 // pushing straight into the inside barrier. Countersteering unwinds it.
 if(sliding){
  assist=.96-.18*difficulty;
  command=2.55*c.steer-1.38*c.x;
  limit+=1.45-.72*difficulty
 }
 let lateral=clamp(command+demand*assist,-limit,limit)-demand;
 c.lat+=dt*lateral;
 c.lat*=exp(-dt*(sliding?1.65:1.92));c.lat=clamp(c.lat,-v*.55,v*.55);
 const target=sliding?(.29+clamp(v/38)*.16)*c.steer:.032*c.steer;
 c.slide=sample(c.slide,target*clamp(v/11),dt*(sliding?5.2:3.6));
 c.x+=c.lat*dt;
 c.s+=c.v*dt*cos(atan(c.lat/Math.max(1,v)))/stretch(c.s);
 if(c.s<0){c.v=0;c.s=0}
 c.top=Math.max(c.top,speed);
 if(wallContact(c)){crash(c);return}
 for(let t of traffic){
  t.s+=t.v*dt/stretch(t.s);
  if(t.s<c.s-62){t.s+=894;t.passed=false}
  if(t.s>c.s+834){t.s-=894;t.passed=false}
  let dz=(t.s-c.s)*stretch(c.s),dx=c.x-t.x;
  if(abs(dz)<4.52&&abs(dx)<1.97){
   if(4.52-abs(dz)<1.97-abs(dx)&&dz>0){
    hit(abs(c.v-t.v));c.v=Math.min(c.v,t.v*.81);c.s=t.s-4.56/stretch(c.s)
   }else if(dz>0||abs(dx)>1.5){
    hit(abs(c.lat)+1);c.lat=-c.lat*.3;c.x=t.x+Math.sign(dx||1)*1.99;c.v*=.96
   }else{t.s=c.s-4.6/stretch(c.s)}
  }
  if(dz<-4.6&&dz>-6&&!t.passed&&c.v>t.v){t.passed=true;c.passed++}
 }
 if(wallContact(c)){crash(c);return}
 driftScore(c)
}
