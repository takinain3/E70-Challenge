import {TAU,clamp,mix,angle,LAP,R,nose} from './track.js'
import {sin,cos,tan,atan,atan2,hypot,exp,tanh} from './math.js'
const {abs,sign,max,min,sqrt,floor,PI}=Math
import {integrate,clearTyres,steerLock} from './dynamics.js'
import {E70,gripAt,axleLoads} from './vehicle.js'
const G=9.81,BASE=E70.wheelbase,LF=BASE*(1-E70.front),LR=BASE*E70.front,TYRE=E70.radius
export const DT=1/120
function initialise(t,v){
 // Backwards braking envelope. Curvature and available tyre force change with aero and setup.
 // Estimate a steady-state lateral limit with the same geometry, roll and load-sensitive tyres.
 let ay=v.grip*G
 for(let j=0;j<5;j++){
  const steady={temp:E70.startTyre,wear:0,ax:0,ay,rollDeg:ay*v.kg*v.cg/v.rollK,rollRate:0,err:0,t}
  axleLoads(steady,v,0,0)
  ay=.55*ay+.45*min((steady.capFL+steady.capFR)/v.frontShare,(steady.capRL+steady.capRR)/(1-v.frontShare))/v.kg
 }
 const muPlan=ay/G
 const pace=t.e===3?.885:t.e===2?.667:.971
 const limit=t.e===3?23.0:t.e===2?25.5:35
 const N=Math.round(t.L*2),profile=[]
 for(let i=0;i<N;i++){
  const k=abs(t.path(i/2).k)
  profile.push(Math.min(limit,pace*sqrt(muPlan*G/max(.0002,k-.5*E70.air*v.lift*muPlan/v.kg))))
 }
 for(let i=2*N-1;i>=0;i--){
  let j=i%N,n=(j+1)%N
  profile[j]=min(profile[j],sqrt(profile[n]*profile[n]+(t.e===3?5.6:5.8)))
 }
 if(t.e===0)return ()=>34
 if(t.e===1)return s=>(pace-.097*max(0,1-abs(s-LAP*2+2)/10))*sqrt(muPlan*G*R/(1-.5*E70.air*v.lift*muPlan*R/v.kg))
 return s=>{
  const x=((s+.41)%t.L+t.L)%t.L*2,idx=floor(x)
  return mix(profile[idx%N],profile[(idx+1)%N],x-idx)
 }
}
// Contact radius of a cone base against the front wing, four tyres, sidepods and rear diffuser.
// Coordinates are in the car's local right / forward frame, in metres.
const chassis=[[0,1.35,.691,.221],[0,.09,.405,1.146],[0,-.025,.578,.444],[0,-.955,.453,.207]]
for(let x of [-1,1])for(let f of [true,false])chassis.push([x*(f?E70.frontTrack:E70.rearTrack)/2,f?LF:-LR,.096,TYRE])
function collision(x,z,r){
 for(let i=0;i<chassis.length;i++){
  let b=chassis[i],dx=max(0,abs(x-b[0])-b[2]),dz=max(0,abs(z-b[1])-b[3])
  if(dx*dx+dz*dz<=r*r)return true
 }
 return false
}
const disabled=()=>{}
export class Sim {
 constructor(track,spec,notify=disabled){
  this.t=track;this.v=spec;this.notify=notify
  this.s=track.start;this.clock=0;this.time=0;this.pen=0;this.hits=0;this.offCount=0;this.done=false;this.dnf='';this.finished=false
  this.elapsed=0;this.timer=false;this.laps=[];this.lastLap=0;this.pit=false;this.post=0;this.held=false;this.peak=0
  this.used=0;this.rec=0;this.pwr=0;this.spin=0;this.jolt=0;this.slide=0;this.turn=0
  this.maxBatteryCurrent=0;this.temp=E70.startTyre;this.wear=0;this.frontDuty=0;this.frontDrive=0;this.rearDrive=0
  this.power=0;this.dcBusPower=0;this.pduHeat=0;this.mu=spec.grip;this.maxPower=0;this.maxTemp=this.temp;this.pduWh=0
  this.ecoPace=1;this.lapEnergy=0;this.recentWh=0;this.projected=0
  this.lapPens=[];this.lastPen=0;this.sectors=[];this.splits=[];this.lastBeam=0;this.recoveries=0;this.gateCount=0;this.missed=0
  this.struck=new Map();this.near=[];this.bin=null
  const planner=initialise(track,spec)
  this.speedAt=s=>planner(s)*this.speedFactor*this.ecoPace
  this.place(this.s)
 }
 place(s){
  let q=this.t.path(s)
  this.s=s;this.x=q.x;this.z=q.z;this.h=q.h;this.err=0;this.ahead=0;this.yaw=0;this.speed=0;this.side=0;this.steer=0;this.ax=0;this.ay=0;this.gas=0;this.brake=0;this.out=false;this.outTime=0
  clearTyres(this);this.rollDeg=0;this.rollRate=0;this.speedFactor=1;this.reference=q;this.safe=s;this.wrong=0;this.limit=this.speedAt(s)
 }
 get soc(){return clamp(1-(this.used-this.rec)/this.v.battery,0,1)}
 get front(){return this.s+nose*cos(this.ahead)}
 get currentLap(){return min(this.laps.length+1,this.t.e===1?4:this.t.laps)}
 get timed(){return !this.timer?0:this.time}
 // Estimate distance remaining from completed laps. Only the assisted driver
 // consumes the lower target speed. No battery capacity or torque is granted.
 planEnergy(){
  const spent=this.energy-this.lapEnergy
  this.lapEnergy=this.energy
  this.recentWh=this.recentWh?mix(this.recentWh,spent,.54):spent
  const left=this.t.laps-this.laps.length
  this.projected=this.energy+left*this.recentWh
  if(this.t.practice||!left||spent<=0)return
  const target=(this.v.battery*.953-this.energy)/left
  const ratio=target/max(.001,this.recentWh)
  const ask=clamp(this.ecoPace*sqrt(max(.65,ratio)),.77,1)
  this.ecoPace=clamp(ask,this.ecoPace-.045,this.ecoPace+.017)
 }
 get net(){return this.used-this.rec*.9}
 get energy(){return this.used-this.rec}
 get corrected(){return (this.t.e===1&&this.laps.length===4?(this.laps[1]+this.laps[3])/2:this.time)+this.pen}
 stop(reason){
  if(this.done)return
  this.dnf=reason;this.done=true;this.notify('finish',reason)
 }
 penalty(sec,reason){
  this.pen+=sec;this.notify('penalty',{sec,reason})
 }
 respawn(){
  if(this.t.e<2){this.stop('四轮出界');return}
  if(!this.out){this.penalty(20,'赛道复位');this.offCount++}
  const s=this.safe
  this.place(s);this.recoveries++;this.notify('reset')
 }
 // Continuous collision via bounded substeps along the swept chassis trajectory.
 checkCones(dt,sn,cs){
  const track=this.t,b=track.key(this.x,this.z)
  if(this.bin!==b){
   this.bin=b;this.near.length=0
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    let candidates=track.bins.get(b+4096*dx+dz)
    if(candidates)this.near.push(...candidates)
   }
  }
  if(this.speed<.05)return
  for(let i=0;i<this.near.length;i++){
   let c=this.near[i],dx=c.x-this.x,dz=c.z-this.z
   if(dx*dx+dz*dz>4||this.struck.has(c.id))continue
   let x=dx*cs+dz*sn,z=dx*sn-dz*cs,r=c.tall?.17:.133
   if(abs(x)>.72+r||z>nose+r||z< -1.18-r)continue
   if(!collision(x,z,r))continue
   let dir=sign(x)||1,impulse=clamp(this.speed*.43,1.4,12.8),kick=dir*(1.62+abs(x)*impulse*.47)
   this.struck.set(c.id,{id:c.id,x:c.x,z:c.z,age:0,vx:sn*impulse+cs*kick,vz:-cs*impulse+sn*kick,vy:clamp(this.speed*.106,.57,3.55),
    a:this.h+dir*(1.49+.66*min(1,abs(x))),tilt:.01,omega:8+this.speed*.31,spin:0,twist:dir*(4.6+.47*this.speed),yawSpeed:dir*(1.61+.028*this.speed),lap:this.laps.length,at:this.s})
   this.speed*=.989;this.yaw-=dir*.014;this.jolt=.082;this.hits++
   this.penalty(track.e===1?.25:2,'撞倒桩桶')
  }
 }
 moveCones(dt){
  for(let [id,c] of this.struck){
   // Race marshals restore a displaced cone after the car leaves that sector.
   if(this.s-c.at>max(30,this.t.L*.55)&&this.t.e>=2){this.struck.delete(id);this.notify('restore',id);continue}
   if(c.age>=3.5)continue
   c.age+=dt;c.x+=c.vx*dt;c.z+=c.vz*dt;c.y=(c.y||0)+c.vy*dt;c.vy-=G*dt
   c.tilt+=c.omega*dt;c.spin+=c.twist*dt;c.a+=c.yawSpeed*dt;c.yawSpeed*=exp(-dt*3.1)
   if(c.tilt>2.17){c.tilt=2.17;c.omega*=-.44}
   if(c.y<0){c.y=0;c.vy=c.vy<-.41?-c.vy*.34:0}
   if(c.tilt>1.84&&c.y<.08){c.tilt=1.84;c.omega=-abs(c.omega)*.27}
   if(c.y<=.06){
    c.omega+=dt*max(-38,min(38,(1.84-c.tilt)*137))
    c.omega*=exp(-dt*3)
   }
   let friction=exp(-dt*(c.y>.01?.55:2.9))
   c.vx*=friction;c.vz*=friction;c.twist*=friction
  }
 }
 locate(dt){
  const t=this.t
  let s=this.s,p
  // The local projection protects the crossover and prevents skipping adjacent sections.
  for(let i=0;i<2;i++){
   p=t.path(s)
   s+=clamp(((this.x-p.x)*sin(p.h)-(this.z-p.z)*cos(p.h))/max(.6,1-this.err*p.k),-.28,.28)
  }
  s=clamp(s,this.s-.34,this.s+max(.1,this.speed*dt*1.65))
  this.s=s;this.reference=p=t.path(s)
  this.err=(this.x-p.x)*cos(p.h)+(this.z-p.z)*sin(p.h)
  this.ahead=angle(this.h-p.h)
  this.speedFactor=t.e===0?1:sqrt(gripAt(this.v.rubber,this.temp,this.wear)/this.v.grip)
  this.limit=this.speedAt(s)
  if(abs(this.err)<t.half-.6&&abs(this.ahead)<.75)this.safe=s
  if(this.finished&&t.e===1)return
  let allOut=abs(this.err)>t.half+.68*abs(cos(this.ahead))+.72*abs(sin(this.ahead))
  if(allOut&&!this.out){
   this.out=true;this.offCount++
   if(t.e<2){this.stop(t.e===1&&abs(this.ahead)>1?'绕环顺序错误':'四轮出界');return}
   this.penalty(20,'四轮出界')
  }
  if(this.out){
   this.outTime+=dt
   if(abs(this.err)<t.half-.1){this.out=false;this.outTime=0}
   else if(abs(this.err)>t.half+2.15||this.outTime>1.75){this.respawn();return}
  }
  if(abs(this.ahead)>2.05&&this.speed>1)this.wrong+=dt;else this.wrong=0
  if(this.wrong>1.2)this.stop('逆向行驶')
 }
 // Preview controller uses only the same steer/throttle/brake actuators as manual input.
 control(dt,input){
  let u=this.speed,t=this.t,v=this.v,s=this.s
  const assist=this.finished||input.auto?2:input.assist
  let steer=clamp(input.steer||0,-1,1),gas=clamp(input.gas||0,0,1),brake=clamp(input.brake||0,0,1)
  this.stable=assist!==0
  this.steerMax=steerLock(this,this.stable)
  let wish=steer*this.steerMax
  this.demand=steer
  if(assist===2){
   let offset=steer*(t.half+.83)
   let L=clamp(2.1+(t.e===1?.255:.301)*u,2.38,10.2),target=t.path(s+L)
   let relx=target.x+cos(target.h)*offset-this.x,relz=target.z+sin(target.h)*offset-this.z
   let err=angle(atan2(relx,-relz)-this.h)
   let k=2*sin(err)/max(1.7,hypot(relx,relz))
   let kref=t.path(s+u*.18).k
   let slip=atan2(this.side,max(u,2))
   let yawRef=clamp(kref*u,-v.grip*G/max(u,3),v.grip*G/max(u,3))
   // The tight constant-radius event needs less yaw feedback and an earlier
   // reversal. During a slide unwind the lock rather than adding to it.
   let turn=t.e===1?atan((.85*k+.15*kref)*BASE)+.038*(yawRef-this.yaw)+.026*kref*u+.17*slip
    :atan((.74*k+.26*kref)*BASE)+.066*(yawRef-this.yaw)+.014*kref*u+.13*slip
   let correction=clamp(turn,-.52,.52)
   wish=correction
  }
  if(assist===2&&!input.auto&&t.e>0&&gas){
   if(gas>.95&&brake<.04){
    const aim=this.limit-clamp((abs(this.err)-.42)*.55,0,3)
    gas=clamp((aim-u)*2.75+.13,0,1);brake=clamp((u-aim)*1.58,0,1)
   }else{
   const excess=u-this.limit
   if(excess>0)gas*=clamp(1-excess*2.5,0,1)
   if(excess>.46)brake=max(brake,clamp((excess-.46)*1.13,0,.84))
   }
  }
  if(input.auto){
   const pace=this.limit-clamp((abs(this.err)-.42)*.55,0,3)
   gas=clamp((pace-u)*2.75+.13,0,1)
   brake=clamp((u-pace)*1.58,0,1)
  }
  if(this.finished){gas=0;brake=1}
  if(brake>.015)gas=0
  this.gas=mix(this.gas,brake>.05?0:gas,1-exp(-dt/(brake>.05?.018:v.elec.rise)))
  this.brake=mix(this.brake,brake,1-exp(-dt/.041))
  const returning=!steer||steer*this.steer<0
  const delay=assist===2?v.steerLag*.83:v.steerLag*(returning?.454:.615)
  this.steer+=clamp((wish-this.steer)*(1-exp(-dt/delay)),-3.45*dt,3.45*dt)
 }
 tick(dt,input){
  if(this.done||this.pit)return
  this.elapsed+=dt
  const t=this.t,v=this.v,m=v.kg
  if(!this.timer&&this.elapsed>60)return this.stop('发车超时')
  this.control(dt,input)
  integrate(this,dt)
  const dx=this.speed*dt
  this.h=angle(this.h+this.yaw*dt)
  const sn=sin(this.h),cs=cos(this.h),before=this.front
  this.x+=dx*sn+this.side*dt*cs
  this.z+=-dx*cs+this.side*dt*sn
  this.checkCones(dt,sn,cs);this.moveCones(dt)
  this.locate(dt)
  if(this.done)return
  if(this.finished){
   this.post+=dt;if(this.post>1.35||this.speed<.25)this.stop('')
   return
  }
  this.pwr=this.power/1000
  this.maxPower=max(this.maxPower,this.power);this.maxBatteryCurrent=max(this.maxBatteryCurrent,this.power/E70.volts)
  this.pduWh+=this.pduHeat*dt/3600
  this.used+=max(0,this.power)*dt/36e5;this.rec+=max(0,-this.power)*dt/36e5
  this.maxTemp=max(this.temp,this.maxTemp)
  if(this.soc<=0)return this.stop('可用电量耗尽')
  // Use the timing beam at the nose. At a skidpad crossover the guide changes tangents at the CG.
  const after=this.front
  if(after>=0&&!this.timer){this.timer=true;this.time=-dt*clamp(-before/max(.001,after-before),0,1)}
  if(this.timer)this.time+=dt
  if(t.e===3&&this.timer){
   // Each crossing is thresholded once in increasing, unwrapped distance.
   // A spin, a reset or driving beside a parallel lane cannot credit a lap twice.
   const lapStart=this.laps.length*t.L
   let gate=this.gateCount%t.apex.length
   if(this.gateCount<(this.laps.length+1)*t.apex.length&&after>=lapStart+t.apex[gate]){
    this.gateCount++
    if(abs(this.err)>t.half+.68)this.missed++
   }
   let gateS=lapStart+(t.stations[this.splits.length]??t.L)
   if(after>=gateS){
    let stamp=this.time-dt*clamp((after-gateS)/max(.001,after-before),0,1)
    let split=stamp-this.lastBeam;this.splits.push(split);this.lastBeam=stamp
    if(this.splits.length===4){this.sectors.push(this.splits);this.splits=[]}
    else this.notify('sector',split)
   }
  }
  let at=(this.laps.length+1)*(t.e===1?LAP:t.L)
  if(after>=at&&this.timer){
   let stamp=this.time-dt*clamp((after-at)/max(.001,after-before),0,1)
   let split=stamp-this.lastLap
   this.laps.push(split);this.lastLap=stamp
   this.lapPens.push(this.pen-this.lastPen);this.lastPen=this.pen
   if(t.e===3)this.planEnergy()
   if(after>=t.end){this.time=stamp;this.finished=true;this.notify('line');return}
   this.notify('lap',split)
   if(t.swap&&this.laps.length===t.swap){
    this.place(at-nose);this.pit=!input.auto;this.notify('swap',this.pit)
   }
  }
 }
}
