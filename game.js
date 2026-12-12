'use strict';
let state='loading',enabled=true,audio,master,motor,bass,wind,skid,rumble,keys={},toastUntil=0,prevTime=0,accum=0,padButtons=[],started=false;
const radar=$('map').getContext('2d');
function soundSetup(){
 if(!enabled||!window.AudioContext)return;
 if(audio){audio.resume().catch(()=>{});return}
 audio=new AudioContext();
 master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
 const loop=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
 let b=loop.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=Math.random()*2-1;
 function voice(freq,notes,type){
  let gain=audio.createGain(),filter=audio.createBiquadFilter(),src;
  filter.type=type;filter.frequency.value=freq;gain.gain.value=0;
  if(notes){
   src=audio.createOscillator();
   src.setPeriodicWave(audio.createPeriodicWave(new Float32Array(notes.length),new Float32Array(notes)))
  }else{
   src=audio.createBufferSource();src.buffer=loop;src.loop=true
  }
  src.connect(filter).connect(gain).connect(master);src.start();
  return {src,gain:gain.gain,filter:filter.frequency}
 }
 motor=voice(1300,[0,1,.32,.44,.2,.38,.17,.12,.19,.07,.06,.065,.055,.02,.011],'lowpass');
 bass=voice(560,[0,.54,.13,1,.21,.36,.22,.1,.1],'lowpass');
 wind=voice(730,null,'lowpass');skid=voice(1490,null,'bandpass');rumble=voice(155,null,'lowpass')
}
function crashSound(){
 if(!audio)return;
 let g=rumble.gain,t=audio.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(1.25,t);g.exponentialRampToValueAtTime(.0001,t+.31)
}
function mixSound(){
 if(!audio)return;
 const set=(p,v)=>p.setTargetAtTime(v,audio.currentTime,.043);
 set(master.gain,enabled&&state==='drive'?.52:0);
 let f=car.rpm/20,gas=car.shift>0?0:car.gas;
 set(motor.src.frequency,f);set(bass.src.frequency,f*.499);
 set(motor.gain,.095+gas*.18);set(bass.gain,.19+gas*.125);
 set(motor.filter,430+gas*800+f*2);set(wind.gain,abs(car.v)*.006);
 set(skid.gain,clamp(abs(car.slide)*1.7+abs(car.lat)*.08-.23)*.54)
}
function message(text,sec){$('toast').textContent=text;$('toast').hidden=false;toastUntil=car.elapsed+sec}
const touchMode=matchMedia('(pointer: coarse)').matches;
function menuOptions(){
 if(touchMode)$('how').textContent='Steer into each bend and hold DRIFT. Go farther for tighter bends and longer drifts. Hit a rail and the run ends.';
 $('traffic').textContent=trafficOn?'Traffic on':'Traffic off';
 $('traffic').setAttribute('aria-pressed',trafficOn);
 $('route').textContent='Best score   '+best.toLocaleString();
 for(let [i,b] of [...$('paint').querySelectorAll('button')].entries())b.setAttribute('aria-pressed',paintIndex===i)
}
for(let [i,name] of ['Rosso','Cobalt','Lime','Pearl','Graphite'].entries()){
 let b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);
 b.style.setProperty('--p','rgb('+colors[i].map(x=>x*255).join(',')+')');b.onclick=()=>{paintIndex=i;menuOptions()};$('paint').append(b)
}
function release(){
 keys={};document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))
}
function change(next){
 if(next==='menu'||next==='drive'){
  impact=null;
  debrisLayer.hidden=true;
 }
 state=next;release();accum=0;prevTime=performance.now();
 if(!gl&&(next==='drive'||next==='menu')){quality=next==='drive'?.65:1;resize()}
 $('loading').hidden=true;$('front').hidden=next!=='menu';
 $('hud').hidden=next!=='drive';$('overlay').hidden=next!=='paused'&&next!=='crashed';
 $('overlay').classList.toggle('crashed',next==='crashed');
 $('cam').hidden=$('pause').hidden=next!=='drive';$('actions').hidden=next!=='menu'&&next!=='drive';
 if(next==='menu')menuOptions();
 mixSound()
}
let openingBest=best;
function start(){
 if(state==='loading')return;
 try{soundSetup()}catch{enabled=false}setup();openingBest=best;started=false;
 particles.length=0;change('drive');message(touchMode?'Hold GAS to start':'Hold W or ↑ to drive',1.6)
}
function endRun(){startImpact()}
function summary(){
 const crashed=state==='crashed';
 $('title').textContent=crashed?'YOU DIED':'PAUSED';
 $('resume').hidden=crashed;
 $('restart').textContent=crashed?'Try again':'Restart';
 $('restart').classList.toggle('primary',crashed);
 $('restart').classList.toggle('secondary',!crashed);
 $('subtitle').textContent='Drift It  /  Endless';
 $('stats').hidden=crashed;
 $('results').hidden=!crashed;
 if(crashed){
  $('subtitle').textContent=car.score>openingBest?'New high score':'Wall impact';
  $('runBest').textContent=best.toLocaleString();
  $('runTurns').textContent=car.cleared.toLocaleString();
  $('runStreak').textContent=car.longest.toLocaleString();
  $('runDist').textContent=(car.s/1000).toFixed(2)+' km';
  return
 }
 $('stats').innerText=[
  'Score   '+car.score.toLocaleString()+'    /    Best   '+best.toLocaleString(),
  'Turns cleared   '+car.cleared+' of '+car.turns+'    /    Longest streak   '+car.longest,
  'Distance   '+(car.s/1000).toFixed(2)+' km    /    Top speed   '+Math.round(car.top)+' km/h',
  'Clear the marked drift to bank points. A wall hit ends the run.'
 ].join('\n')
}
function pause(){
 if(state==='drive'){change('paused');summary()}
 else if(state==='paused'){soundSetup();change('drive')}
}
function switchCamera(){
 if(state!=='drive')return;
 camera=(camera+1)%3;message(['Chase','Wide chase','Hood'][camera],1.1)
}
$('start').onclick=start;
$('traffic').onclick=()=>{trafficOn=!trafficOn;menuOptions()};
$('cam').onclick=switchCamera;$('pause').onclick=pause;$('resume').onclick=pause;
$('restart').onclick=()=>leaveResults('drive');$('home').onclick=()=>leaveResults('menu');
$('sound').onclick=()=>{
 enabled=!enabled;
 if(enabled)soundSetup();
 $('waves').setAttribute('d',enabled?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6');
 $('sound').setAttribute('aria-label',enabled?'Mute':'Enable sound');mixSound()
};
if(!document.fullscreenEnabled)$('fullscreen').hidden=true;
$('fullscreen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{$('fullscreen').hidden=true}
};
window.addEventListener('blur',()=>{release();if(state==='drive')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='drive')pause()});
window.addEventListener('keydown',e=>{
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&state==='drive')e.preventDefault();
 if(e.repeat)return;
 if(state==='impact'||state==='wipe'){
  e.preventDefault();
  if(state==='impact'&&(e.code==='Enter'||e.code==='Escape'||e.code==='KeyR'))impact.start-=2500;
  return
 }
 if(e.code==='Escape'||e.code==='KeyP')pause();
 if(e.code==='KeyC')switchCamera();
 if(e.code==='KeyM')$('sound').click();
 if(e.code==='KeyF')$('fullscreen').click();
 if(e.code==='KeyR'&&(state==='drive'||state==='crashed'))leaveResults('drive');
 if(e.code==='Enter'&&document.activeElement.tagName!=='BUTTON'){
  if(state==='menu'||state==='crashed')leaveResults('drive');else if(state==='paused')pause()
 }
 if(state==='drive')keys[e.code]=1
});
window.addEventListener('keyup',e=>keys[e.code]=0);
for(let b of document.querySelectorAll('[data-input]')){
 let k=b.dataset.input;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[k]=1;b.classList.add('down')};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{keys[k]=0;b.classList.remove('down')};
 b.oncontextmenu=e=>e.preventDefault()
}
function input(){
 let held=(a,b)=>keys[a]||keys[b]||0;
 let pad;try{pad=navigator.getGamepads?.()[0]}catch{}let axis=pad?.axes[0]||0;
 let button=i=>pad?.buttons[i]?.value||0;
 for(let i of [0,3,9]){
  let pressed=button(i)>.5;
  if(pressed&&!padButtons[i]){
   if(i===9)pause();else if(i===3)switchCamera();else if(state==='menu'||state==='crashed')leaveResults('drive')
  }
  padButtons[i]=pressed
 }
 return {gas:Math.max(held('ArrowUp','KeyW'),button(7),touchMode&&keys.Space?1:0),brake:Math.max(held('ArrowDown','KeyS'),button(6)),
 steer:held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')||(abs(axis)>.1?Math.sign(axis)*(abs(axis)-.1)/.9:0),
 hand:keys.Space||button(1)}
}
function mapDraw(){
 let g=radar,s=car.s,a=heading(s);
 g.clearRect(0,0,330,330);g.save();
 g.beginPath();g.arc(165,165,157,0,PI*2);g.fillStyle='#08111ccd';g.fill();g.strokeStyle='#ffffff50';g.lineWidth=3;g.stroke();g.clip();
 function local(z,x=0){
  let dx=X(z)-X(s)+x*stretch(z),dz=z-s;
  return [165+.93*(dx*cos(a)-dz*sin(a)),247-.93*(dz*cos(a)+dx*sin(a))]
 }
 g.beginPath();
 for(let k=-100;k<=330;k+=5)g.lineTo(...local(s+k));
 for(let [w,c] of [[21,'#ffffff88'],[15,'#545b63'],[2,'#ffffffc0']]){
  g.lineWidth=w;g.strokeStyle=c;g.stroke()
 }
 g.beginPath();
 for(let z=Math.max(s-25,car.bend.entry);z<=car.bend.exit;z+=2)g.lineTo(...local(z));
 g.lineWidth=8;g.strokeStyle=car.bend.broken?'#ff7048':'#d6ff43';g.stroke();
 for(let t of traffic){
  let [x,y]=local(t.s,t.x);g.fillStyle='#ffa541';g.fillRect(x-4,y-7,8,14)
 }
 g.translate(...local(s,car.x));g.fillStyle='#daff47';g.strokeStyle='#121926';g.lineWidth=3;
 g.beginPath();g.moveTo(0,-21);g.lineTo(14,13);g.lineTo(0,8);g.lineTo(-14,13);g.closePath();g.fill();g.stroke();g.restore()
}
function hud(){
 let c=car,kmh=abs(c.v)*3.6;
 $('speed').textContent=Math.round(kmh);$('gear').textContent=c.v<0?'R':c.gear;
 $('rpm').style.width=c.rpm/79+'%';$('rpm').style.background=c.rpm>6900?'#ff5b36':'';
 const b=c.bend,dist=Math.ceil(b.entry-c.s),inside=dist<=0,ok=b.metres>=b.goal;
 const side=b.dir>0?'RIGHT ↱':'↰ LEFT',key=touchMode?'DRIFT':'SPACE';
 $('points').textContent=c.score.toLocaleString();
 $('metric').textContent=c.streak;
 $('guide').textContent=b.broken?'Turn lost':side+(inside?'':'  '+dist+' m');
 $('bonus').textContent=b.broken?'':('×'+Math.min(5,c.streak+1));
 $('corner').classList.toggle('failed',b.broken);
 $('fill').style.width=(b.broken?0:100*clamp(b.metres/b.goal))+'%';
 $('meters').textContent=b.broken?'':ok?'+'+(Math.round(b.points)*Math.min(5,c.streak+1)).toLocaleString():(Math.floor(b.metres)+' / '+b.goal+' m');
 $('tip').textContent=b.broken?'Next turn in '+Math.ceil(b.exit-c.s)+' m':
  !inside?'Turn + '+key:c.v<b.minSpeed?'Reach '+Math.ceil(b.minSpeed*3.6)+' km/h':c.scoring?(ok?'Clean exit to bank':'Drifting  '+Math.round(abs(c.slide)*180/PI)+'°'):
  ok?'Hold a clean line':c.slide*b.dir<-.13?'Switch direction':'Steer + hold '+key;
 $('toast').hidden=c.elapsed>toastUntil;
 mapDraw()
}
const particles=[],fx=$('smoke').getContext('2d');
function smoke(dt){
 const w=fx.canvas.width,h=fx.canvas.height;
 fx.clearRect(0,0,w,h);
 if(camera===2){particles.length=0;return}
 let zoom=Math.min(h/720,w/850)*(camera===1?.7:1)*(1-clamp(car.v/74)*.1);
 if(abs(car.slide)>.14&&car.v>7&&particles.length<66){
  for(let side of [-1,1]){
   const px=w*.5+(side*94-212*car.slide)*zoom;
   particles.push({x:px,y:h*(camera===1?.755:.825),age:0,vx:side*(85+Math.random()*104)-car.slide*230,vy:Math.random()*113-30})
  }
 }
 for(let i=particles.length-1;i>=0;i--){
  let p=particles[i];p.age+=dt;
  if(p.age>.57){particles.splice(i,1);continue}
  p.x+=p.vx*dt*zoom;p.y+=p.vy*dt*zoom;
  let r=(18+p.age*137)*zoom;
  let g=fx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  g.addColorStop(0,'rgba(235,237,245,'+(.21*(1-p.age/.57))+')');g.addColorStop(1,'rgba(224,228,235,0)');
  fx.fillStyle=g;fx.fillRect(p.x-r,p.y-r,2*r,2*r)
 }
}
let quality=1,timing=0,frames=0;
function resize(){
 fx.canvas.width=innerWidth;fx.canvas.height=innerHeight;
 let scale=Math.min(devicePixelRatio||1,1.75,Math.sqrt((gl?2500000:1550000)/(innerWidth*innerHeight)))*quality;
 view.width=Math.max(2,Math.round(innerWidth*scale));view.height=Math.max(2,Math.round(innerHeight*scale))
}
window.addEventListener('resize',()=>{
 resize();
 if(impact){sizeDebris();renderImpact(performance.now(),true)}
});
resize();
function frame(now){
 const elapsed=(now-prevTime)/1000,dt=clamp(elapsed,0,.65);prevTime=now;
 let controls=input();
 if(state==='drive'){
  if(controls.gas)started=true;
  if(started){
   accum+=dt;
   while(accum>=1/120&&state==='drive'){accum-=1/120;driveStep(1/120,controls)}
  }
  if(state==='impact'){renderImpact(now);requestAnimationFrame(frame);return}
  let c=car;
  draw(c.s,c.x,c.course-heading(c.s),c.v,c.steer,c.brake,c.slide,c.a,camera,false,c.shake,colors[paintIndex],traffic,now/1000);
  if(state==='drive'){smoke(dt);hud();mixSound()}
  if(elapsed>0&&elapsed<1){
   timing+=elapsed;frames++;
   if(frames>=65||timing>1.5){
    let fps=frames/timing;timing=frames=0;
    if(fps<40&&quality>(gl?.61:.49)){quality-=.14;resize()}
    else if(fps>58&&quality<(gl?.95:.75)){quality+=.07;resize()}
   }
  }
 }else if(state==='impact'||state==='crashed'){
  renderImpact(now)
 }else if(state==='menu'){
  draw(180,1.5,0,0,0,0,0,0,0,true,0,colors[paintIndex],[],now/1000)
 }
 requestAnimationFrame(frame)
}
view.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='drive')pause()});
view.addEventListener('webglcontextrestored',()=>location.reload());
assets().then(()=>{change('menu');requestAnimationFrame(frame)}).catch(e=>{
 $('loading').textContent='The mountain textures could not load. Refresh to retry.';console.error(e)
});
