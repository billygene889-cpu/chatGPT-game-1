'use strict';
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
const debrisLayer=$('debris'),debris=debrisLayer.getContext('2d');
const impactDuration=1.55;
let impact=null;
function smoothRamp(value){
 const p=clamp(value);
 return p*p*(3-2*p)
}
function startImpact(){
 const {speed,side,end}=car.contact;
 const intensity=clamp(.42+abs(speed)/54);
 const random=rng(Math.round(car.s*143)+17);
 const fragments=[];
 for(let i=0;i<138;i++){
  const spark=i<110;
  fragments.push({
   spark,delay:random()*.17,
   vx:(random()-.62)*side*intensity*(spark?1.5:.89),
   vy:-(.08+random()*.82)*intensity,
   life:spark?.2+random()*.91:1.1+random()*.41,
   spin:random()*26-13,size:spark?.8+random()*2:3+random()*10,
   color:spark?(i%3?'#ffd472':'#fffce3'):['#1e2428','#45454a','#a9bdc6','#121217'][i%4]
  })
 }
 impact={speed,side,end,intensity,fragments,start:performance.now(),last:0};
 change('impact');
 debrisLayer.hidden=false;
 sizeDebris();
 if(audio&&enabled){
  const t=audio.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(.6,t);
  master.gain.setTargetAtTime(0,t+.24,.14);
  crashSound();
  const thump=audio.createOscillator(),volume=audio.createGain();
  thump.frequency.setValueAtTime(134,t);
  thump.frequency.exponentialRampToValueAtTime(31,t+.32);
  volume.gain.setValueAtTime(.52*intensity,t);
  volume.gain.exponentialRampToValueAtTime(.001,t+.42);
  thump.connect(volume).connect(master);
  thump.start(t);thump.stop(t+.43);
 }
}
function sizeDebris(){
 debrisLayer.width=innerWidth;
 debrisLayer.height=innerHeight;
}
function impactPose(event,t,portrait){
 const {speed,side,end,intensity}=event;
 const phase=clamp(t/1.46);
 const travel=1-(1-phase)**3;
 const reveal=smoothRamp(t/1.98);
 const impulse=sin(t*14)*exp(-4*t)*intensity;
 const bounce=abs(sin(t*8))*exp(-4.2*t)*intensity;
 const crush=smoothRamp(t/.12)*intensity;
 const rebound=1-exp(-4*t);
 const yaw=car.course-heading(car.s)+car.slide;
 return {
  side,end,crush,reveal,
  s:Math.max(0,car.s+speed*.195*travel),
  x:car.x-side*intensity*(1.85*rebound+1.65*reveal+.32*travel),
  yaw:mix(yaw,-side*.23,rebound)-side*intensity*.55*sin(phase*PI)*exp(-phase),
  tilt:side*(.28*impulse+.058*crush),pitch:-end*.134*impulse,
  jolt:lowMotion.matches?0:.19*impulse,lift:.36*bounce,
  shift:portrait?0:.177*smoothRamp((t-.65)/1.28),
  rise:portrait?.265*smoothRamp((t-.65)/1.28):0
 }
}
function drawDebris(event,t,pose){
 const g=debris,w=g.canvas.width,h=g.canvas.height;
 const scale=Math.min(h,w*1.25);
 g.clearRect(0,0,w,h);
 if(lowMotion.matches)return;
 const side=event.side;
 const x=w*.5+side*scale*.155,y=h*.69;
 g.save();
 g.fillStyle='rgba(255,221,176,'+(.52*exp(-16*t))+')';
 g.fillRect(0,0,w,h);
 // Dust expands from the guardrail and drifts into the wake.
 for(let i=0;i<17;i++){
  const age=t-i*.023;
  if(age<0||age>1.86)continue;
  const cx=x+scale*age*(sin(i*5)*.16-side*.11);
  const cy=y+scale*(cos(i*7)*.04-age*(.055+i*.007));
  const radius=scale*(.03+age*(.14+i*.004));
  const puff=g.createRadialGradient(cx,cy,0,cx,cy,radius);
  puff.addColorStop(0,'rgba(200,199,196,'+(.23*(1-age/1.86))+')');
  puff.addColorStop(1,'rgba(151,152,154,0)');
  g.fillStyle=puff;g.fillRect(cx-radius,cy-radius,2*radius,2*radius)
 }
 for(const p of event.fragments){
  const age=t-p.delay;
  if(age<0||age>p.life)continue;
  const flight=age*.68;
  const px=x+scale*(p.vx*flight+pose.shift*.22);
  const py=y+scale*(p.vy*flight+.94*flight*flight);
  const size=p.size*scale/780;
  g.globalAlpha=clamp((p.life-age)*5);
  if(p.spark){
   g.globalCompositeOperation='lighter';
   const dx=scale*p.vx*.032,dy=scale*(p.vy+1.88*flight)*.032;
   g.beginPath();g.moveTo(px-dx,py-dy);g.lineTo(px,py);
   g.strokeStyle='#ff500b6e';g.lineWidth=size*3.2;g.stroke();
   g.strokeStyle=p.color;g.lineWidth=size;g.stroke()
  }else{
   g.globalCompositeOperation='source-over';g.save();g.translate(px,py);g.rotate(age*p.spin);
   g.fillStyle=p.color;g.beginPath();g.moveTo(-size,0);g.lineTo(0,-.51*size);
   g.lineTo(size,.13*size);g.lineTo(-.28*size,.43*size);g.fill();g.restore()
  }
 }
 g.restore()
}
function renderImpact(now,force=false){
 const event=impact;
 if(!event)return;
 const t=lowMotion.matches?2.4:clamp((now-event.start)/1000,0,2.4);
 if(event.last===2.4&&!force)return;
 event.last=t;
 const pose=impactPose(event,t,innerWidth<=innerHeight);
 draw(pose.s,pose.x,pose.yaw,0,0,1,0,0,0,false,abs(pose.jolt),colors[paintIndex],traffic,now/1000,pose);
 drawDebris(event,t,pose);
 if(t>=impactDuration&&state==='impact'){
  change('crashed');
  summary();
  $('restart').focus()
 }
 const fraction=clamp((t-impactDuration)/.74);
 $('runScore').textContent=Math.round(car.score*(1-(1-fraction)**3)).toLocaleString();
 if(t>=2.4)debrisLayer.hidden=true
}
function leaveResults(destination){
 if(state==='wipe')return;
 const finish=()=>{
  if(destination==='menu')change('menu');
  else start()
 };
 if(lowMotion.matches||state!=='crashed'){finish();return}
 state='wipe';
 release();
 $('wipe').hidden=false;
 const wipe=$('wipe');
 const cover=wipe.animate([{transform:'translateX(-120%) skewX(-16deg)'},{transform:'translateX(0) skewX(-16deg)'}],{duration:255,easing:'cubic-bezier(.6,0,.25,1)',fill:'forwards'});
 cover.onfinish=()=>{
  finish();
  cover.cancel();
  const clear=wipe.animate([{transform:'translateX(0) skewX(-16deg)'},{transform:'translateX(120%) skewX(-16deg)'}],{duration:360,easing:'cubic-bezier(.6,0,.25,1)'});
  clear.onfinish=()=>{wipe.hidden=true}
 }
}
