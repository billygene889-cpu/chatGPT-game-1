'use strict';
function draw(s,x,yaw,speed,steer,brake,slip,accel,cam,menu,shake,paint,traffic,time,wreck=null){
 if(!gl)return drawLite(s,x,yaw,speed,steer,brake,slip,accel,cam,menu,shake,paint,traffic,time,wreck);
 let aspect=view.width/view.height,H=heading(s),G=grade(s),eye,pan,pitch,zoom,roll=0;
 let car=point(s,x),turn=yaw+slip;
 if(menu){
  let angle=H+.61+.045*sin(time*.24),dist=aspect<1?8.1:7.45;
  eye=add(car,[-dist*sin(angle),1.64-dist*G,-dist*cos(angle)]);
  pan=angle-(aspect<1?0:atan(Math.min(.21,.117*aspect)));pitch=aspect<1?-.32:-.066+G;
  zoom=Math.min(2.72,aspect*1.54);
 }else{
  let hood=cam===2,dist=[6.85,9.7,-1.08][cam],height=[2.55,3.95,1.038][cam],a=H+(hood?turn:yaw*.78);
  let bump=(sin(s*2.12)+sin(s*.88))*.003*speed/42+shake*sin(time*99);
  eye=add(car,[-sin(a)*dist,height-dist*G+bump,-cos(a)*dist]);
  pan=a+shake*.07*sin(time*87);
  pitch=G+[-.137,-.181,-.048][cam]+.001*accel;
  roll=steer*clamp(speed/23)*.018+slip*.08;
  zoom=Math.min(aspect*1.39,(hood?1.52:1.89)-.24*clamp(speed/72))
 }
 if(wreck){
  const orbit=H-wreck.side*.88*wreck.reveal;
  const reach=mix(6.85,5.88,wreck.reveal);
  eye=add(car,[-sin(orbit)*reach,2.55-1.04*wreck.reveal-G*reach+wreck.jolt,-cos(orbit)*reach]);
  pan=orbit+shake*.05*sin(time*87);
  pitch=G+mix(-.137,-.121,wreck.reveal);
  roll= wreck.tilt*.38;
  zoom=Math.min(aspect*(aspect<=1?1.43:1.43-.31*wreck.reveal),1.89+.18*wreck.reveal);
 }
 gl.uniform2f(uniforms.framing,wreck?2*wreck.shift:0,wreck?2*wreck.rise:0);
 gl.viewport(0,0,view.width,view.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform3fv(uniforms.eye,eye);gl.uniform4f(uniforms.lens,zoom/aspect,zoom,pan,pitch);
 gl.uniform2f(uniforms.tilt,roll,0);scenery(s);
 if(!menu){
  for(let t of traffic)if(t.s-s<265&&t.s>s-15)vehicle(t.s,t.x,0,t.paint,t.s/.36)
 }
 vehicle(s,x,turn,paint,s/.36,steer*.28,brake,wreck?wreck.tilt:steer*clamp(speed/18)*.028,wreck?wreck.pitch:accel*.0026,wreck)
}
