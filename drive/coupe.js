'use strict';
const carbon=rgb(0x15171a),rubber=rgb(0x222226),alloy=rgb(0x979696),black=rgb(0x05060a);
function cylinder(m,origin,axis,profile,segments=32){
 let p=(a,r,h)=>add(origin,axis===0?[h,r*cos(a),r*sin(a)]:[r*cos(a),r*sin(a),h]);
 for(let j=1;j<profile.length;j++){
  let [r,h]=profile[j-1],[r1,h1,c,mat=12]=profile[j];
  for(let i=0;i<segments;i++){
   let a=i*2*PI/segments,b=(i+1)*2*PI/segments;
   m.quad(p(a,r,h),p(a,r1,h1),p(b,r1,h1),p(b,r,h),c,mat)
  }
 }
}
function wheel(){
 let m=new Mesh();
 cylinder(m,zero,0,[[.01,-.16],[.32,-.16,carbon],[.359,-.125,rubber],[.36,.117,rubber],[.35,.144,rubber],[.32,.16,rubber],[.283,.161,carbon],[.272,.169,alloy,8],[.256,.166,carbon],[.253,.103,carbon],[.205,.103,black],[0,.103,rgb(0x4a4745)]],48);
 for(let i=0;i<10;i++){
  let a=i*PI/5;
  function p(r,d){return [.168,r*sin(a+d),r*cos(a+d)]}
  m.quad(p(.044,-.21),p(.044,.21),p(.264,.135),p(.264,.061),alloy,8);
  m.quad(p(.066,.18),p(.066,.29),p(.264,.37),p(.264,.29),alloy,12)
 }
 cylinder(m,zero,0,[[.058,.158],[.056,.184,alloy],[0,.184,carbon]],16);
 return m.upload()
}
function coupe(){
 let m=new Mesh();
 // Body stations: length, half width, shoulder, roof, half glass span.
 const stations=[
 [-2.28,.864,.795,.835,.54],[-2.21,.94,.849,.879,.56],[-2.06,.995,.876,.901,.57],
 [-1.8,1.023,.899,.915,.58],[-1.53,1.037,.921,.972,.592],[-1.28,1.033,.921,1.064,.613],
 [-.96,1.007,.9,1.157,.645],[-.73,.984,.879,1.223,.663],[-.55,.963,.854,1.26,.671],
 [-.22,.943,.828,1.276,.679],[.13,.94,.81,1.269,.677],[.34,.945,.799,1.232,.674],
 [.57,.955,.792,1.132,.69],[.85,.98,.806,.993,.718],[1.15,1,.827,.838,.74],
 [1.41,.998,.829,.78,.701],[1.71,.982,.772,.726,.67],[1.95,.945,.7,.664,.62],
 [2.18,.873,.588,.585,.59],[2.29,.76,.455,.49,.53]];
 function sectionAt(z){
  let j=1;while(j<stations.length-1&&stations[j][0]<z)j++;
  let a=stations[j-1],b=stations[j],f=clamp((z-a[0])/(b[0]-a[0]));
  return a.map((v,i)=>mix(v,b[i],f))
 }
 let zz=stations.map(s=>s[0]);
 for(let center of [-1.42,1.42])for(let j=0;j<=26;j++)zz.push(center+.401*cos(j*PI/26));
 zz=[...new Set(zz)].sort((a,b)=>a-b);
 for(let k of [-1,1]){
  let rows=zz.map(z=>{
   let [,w,h,roof,q]=sectionAt(z),d=abs(abs(z)-1.42),b=d<=.40101?.355+sqrt(Math.max(0,.401**2-d*d)):.153;
   let p=(x,y)=>[k*x,y,z],cab=clamp((roof-h)*3);
   return [p(0,roof),p(q*.82,roof-.014),p(q,roof-.044),p(q+.046,roof-.067),
    p(w*.873,h-.004),p(w*.939,h+.007),p(w*.982,h-.027),p(w,h-.078),
    p(w-.006,mix(h-.078,b,.32)),p(w-.025,mix(h-.078,b,.76)),p(w-.044,b)]
  });
  let ns=rows.map((row,i)=>row.map((p,j)=>{
   let a=sub(rows[Math.min(rows.length-1,i+1)][j],rows[Math.max(0,i-1)][j]);
   let b=sub(row[Math.min(row.length-1,j+1)],row[Math.max(0,j-1)]);
   return unit(cross(a,b))
  }));
  for(let i=1;i<rows.length;i++){
   let a=rows[i-1],b=rows[i],z=(zz[i-1]+zz[i])/2;
   for(let j=1;j<a.length;j++){
    let glass=(j<=2&&(z>-.001+.34&&z<1.15||z>=-1.8&&z<-.73))||j===4&&z>-.96&&z<1.15;
    let mat=glass?7:6;
    m.quad(a[j-1],a[j],b[j],b[j-1],white,mat,0,0,1,1,[ns[i-1][j-1],ns[i-1][j],ns[i][j],ns[i][j-1]])
   }
   let l=a[10],r=b[10];
   m.quad(l,r,add(r,[-k*.23,0,0]),add(l,[-k*.23,0,0]),carbon,12);
  }
  for(let i of [0,rows.length-1]){
   let a=rows[i];
   for(let j=1;j<a.length;j++)m.quad(a[j-1],a[j],[0,a[j][1],a[j][2]],[0,a[j-1][1],a[j][2]],white,6)
  }
  // Sill, mirror, intake and wheel housings.
  m.box(k*.89,.156,0,.16,.08,2.05,carbon);
  m.box(k*.917,.85,.755,.22,.038,.061,carbon);
  m.box(k*1.033,.899,.741,.198,.079,.128,white,6);
  m.box(k*1.033,.898,.671,.183,.067,.018,white,7);
  for(let z of [-1.42,1.42]){
   m.box(k*.694,.401,z,.12,.54,.78,black);
   cylinder(m,[k*.735,.338,z],0,[[0,0],[.36,0,black]],24)
  }
  m.quad([k*1.009,.73,-.865],[k*.983,.68,-.54],[k*.999,.32,-.943],[k*1.007,.37,-.976],carbon,12);
  m.box(k*.946,.759,-.51,.03,.027,.164,carbon);
  // Rear grille and LED outlines.
  let rear=(x,y,z)=>[x*k,y,-2.28-z];
  m.quad(rear(0,.755,.013),rear(.865,.763,.013),rear(.799,.57,.013),rear(0,.59,.013),black);
  for(let j=0;j<6;j++)m.box(.56*k,.405+j*.026,-2.293,.414,.012,.014,carbon);
  m.quad(rear(.355,.552,.012),rear(.8,.556,.012),rear(.76,.369,.012),rear(.362,.386,.012),black);
  let line=(x,y,x2,y2,w,c,mat)=>{
   m.quad(rear(x,y,.023),rear(x2,y2,.023),rear(x2,y2-w,.023),rear(x,y-w,.023),c,mat)
  };
  line(0,.72,.842,.737,.016,[.84,.012,.014],9);
  line(.38,.72,.842,.737,.038,[1,.042,.018],9);
  line(.84,.737,.789,.647,.036,[1,.035,.014],9);
  line(.79,.647,.518,.651,.018,[1,.024,.009],9);
  for(let j=0;j<7;j++)line(.48+j*.04,.684,.497+j*.04,.66,.017,[.85,.016,.012],9);
  for(let j=0;j<2;j++){
   let x=k*(.538+.169*j);
   cylinder(m,[x,.281,-2.282],2,[[.074,0],[.079,-.079,alloy,8],[.061,-.085,alloy,8],[.061,-.04,black],[0,-.04,black]],24)
  }
  m.box(k*.6,.222,2.202,.54,.16,.13,carbon);
  m.box(k*.58,.453,2.26,.33,.048,.039,[1,.96,.78],0)
 }
 m.box(0,.265,-2.282,1.59,.215,.033,carbon);
 m.box(0,.15,-2.248,1.79,.07,.181,carbon);
 for(let j=-3;j<=3;j++)m.box(j*.123,.19,-2.294,.019,.145,.175,black);
 m.box(0,.486,-2.302,.498,.159,.022,black);
 m.quad([-.232,.55,-2.317],[.232,.55,-2.317],[.232,.422,-2.317],[-.232,.422,-2.317],white,5,.002,.005,.495,.276);
 m.box(0,.652,-2.302,.081,.029,.02,alloy,8);
 m.box(0,.846,-2.267,1.77,.045,.118,carbon);
 m.box(0,.873,-2.289,1.8,.016,.094,white,6);
 m.box(0,.176,0,1.49,.116,4.39,carbon);
 m.box(0,.151,2.25,1.76,.056,.17,carbon);
 return m.upload()
}
const body= coupe(),tire=wheel(),shadow=new Mesh(),glow=new Mesh();
shadow.quad([-1.65,.038,-3.29],[1.65,.038,-3.29],[1.65,.038,3.29],[-1.65,.038,3.29],[.93,0,0],10,-1,-1,1,1);
shadow.quad([-2.7,.028,-4.15],[1.22,.028,-4.15],[1.22,.028,2.4],[-2.7,.028,2.4],[.51,0,0],10,-1,-1,1,1);
shadow.upload();
for(let k of [-1,1])glow.quad([k*.61-.55,.93,-2.333],[k*.61+.55,.93,-2.333],[k*.61+.55,.426,-2.333],[k*.61-.55,.426,-2.333],white,11,-1,-1,1,1);
glow.upload();
function vehicle(s,x,yaw,color,spin,steer=0,brake=0,roll=0,pitch=0,wreck=null){
 let origin=point(s,x),a=heading(s)+yaw,g=grade(s),angle=[a,g+pitch,roll];
 gl.uniform3fv(uniforms.paint,color);gl.uniform1f(uniforms.braking,brake);
 gl.enable(gl.BLEND);gl.depthMask(false);shadow.draw(origin,[a,g,0]);gl.depthMask(true);gl.disable(gl.BLEND);
 if(wreck){
  gl.uniform3f(uniforms.dent,wreck.side,wreck.end,wreck.crush);
  origin[1]+=wreck.lift;
 }
 body.draw(origin,angle);
 gl.uniform3f(uniforms.dent,0,0,0);
 for(let k of [-1,1])for(let z of [-1.42,1.42]){
  let dx=k*(z<0?.864:.835);
  if(wreck&&k===wreck.side&&z*wreck.end>0){
   // Suspension collapses on the struck corner.
   dx*=1-.28*wreck.crush;
   tire.draw(add(origin,[dx*cos(a)+z*sin(a),.35+z*g,z*cos(a)-dx*sin(a)]),
    [a+(k<0?PI:0)+k*.62*wreck.crush,k*spin,k*.69*wreck.crush]);
   continue
  }
  tire.draw(add(origin,[dx*cos(a)+z*sin(a),.358+z*g,z*cos(a)-dx*sin(a)]),[a+(k<0?PI:0)+(z>0?steer:0),k*spin,0])
 }
 gl.enable(gl.BLEND);gl.depthMask(false);if(!wreck||wreck.crush<.45)glow.draw(origin,angle);gl.depthMask(true);gl.disable(gl.BLEND)
}
