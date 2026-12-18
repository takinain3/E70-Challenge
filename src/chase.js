import {clamp,lerp} from './lib.js'
import {angle} from './track.js'
const {abs,min,max,cos,sin,exp,atan2}=Math
// Closed form critically damped camera spring. Inputs are the car's motion,
// not the ideal line. On hard turn-in we can see both the nose and the exit.
function spring(){
 let x=0,v=0
 return (goal,w,dt,snap)=>{
  if(snap){x=goal;v=0;return x}
  const diff=x-goal,b=v+w*diff,k=exp(-w*dt)
  x=goal+(diff+b*dt)*k
  v=(v-b*w*dt)*k
  return x
 }
}
export function chaseRig(camera,track){
 const sweep=spring(),lift=spring(),tilt=spring(),side=spring(),zoom=spring(),pull=spring(),bias=spring()
 let yaw=null,lastCam=-1,lastS=-200,age=-1,subject=null,resets=-1
 const grade=track.grade
 camera.up.set(-grade.x,1,-grade.z).normalize()
 return function follow(a,cam,dt,aspect,ready,jiggle){
  const helmet=cam===2,low=cam===1
  const snap=yaw===null||lastCam!==cam||subject!==a&&a.v||abs(a.s-lastS)>max(4.2,dt*a.speed*2.5)||dt>.24||age>a.elapsed||resets!==a.recoveries
  const slow=clamp(a.speed/5,0,1),rush=clamp(a.speed/33,0,1)
  const beta=atan2(a.side,max(3.4,a.speed)),vHeading=a.h+clamp(beta*.53,-.23,.23)
  const d=snap?1:1-exp(-dt*(low?10.6:12.9))
  yaw=snap?vHeading:yaw+d*angle(vHeading-yaw)
  yaw=a.h+clamp(angle(yaw-a.h),-.225,.225)
  lastCam=cam;lastS=a.s;age=a.elapsed;subject=a;resets=a.recoveries
  // Angular lead, small elastic lateral shift and a subdued horizon roll.
  const turn=sweep(clamp((.176*a.yaw+beta*.35)*slow,-.31,.31),15,dt,snap)
  const lean=tilt(clamp(-a.ay*(helmet?.0027:.00138),-.053,.053),12.6,dt,snap)
  const drift=side(clamp(.019*a.ay+.081*a.side,-.32,.32),12.8,dt,snap)
  const heave=lift(clamp(-.0095*a.ax,-.094,.122),14,dt,snap)
  const stretch=pull(clamp(.011*a.ax+rush*.20,-.15,.28),12,dt,snap)
  const sSpeed=zoom(rush,8.8,dt,snap)
  const entry=bias(!helmet?clamp((ready-.16)/2.65,0,1):0,12,dt,snap)
  const texture=sin(a.s*2.58)*.00165+sin(a.s*6.03+.72)*.0011
  const bounce=texture*slow+jiggle*(helmet?.66:.61)
  const pivot=helmet?a.h:yaw-.031*turn-.114*entry
  const dx=sin(pivot),dz=-cos(pivot),right=helmet?-.012*drift:drift*.53
  const distance=helmet?.139:(low?3.53:4.19)+stretch+.84*entry
  const height=helmet?.862+heave*.13:(low?1.36:2.016)+heave+.123*sSpeed+.54*entry
  camera.position.set(a.x-distance*dx-right*dz,height+bounce,a.z-distance*dz+right*dx)
  const look=a.h+(helmet?.415:1.19)*turn
  const range=helmet?5.3:low?3.23:2.93
  const focus=helmet?.023+.13*heave:low?.298:.192+heave*.34
  camera.lookAt(a.x+sin(look)*range,focus,a.z-cos(look)*range)
  camera.rotateZ(lean)
  const narrow=clamp((1.78-aspect)*9,0,6)
  camera.fov=(helmet?71:low?56.3:49.4)+(helmet?3.4:low?8.2:7.13)*sSpeed+narrow
  camera.aspect=aspect;camera.updateProjectionMatrix()
 }
}
