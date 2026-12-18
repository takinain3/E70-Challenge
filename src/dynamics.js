// Four contact patches in body axes. Positive X is right, positive S forward.
// Yaw turns right. Forces are in N, moments in N m and steering in radians.
// No path coordinates, target heading or ideal line participate in this solver.
import {E70,axleLoads,powertrain,updateTyres} from './vehicle.js'
import {sin,cos,tan,atan,atan2,exp} from './math.js'
import {clamp,mix} from './track.js'
const {abs,max,min,sqrt,sign}=Math
const G=9.81,wb=E70.wheelbase,hf=E70.frontTrack*.5,hr=E70.rearTrack*.5
const wheel=()=>({slip:0,angle:0,fx:0,fy:0,room:0,usage:0,travel:0,axial:0})
export function clearTyres(a){
 a.wheels=[wheel(),wheel(),wheel(),wheel()]
 a.gripUse=0;a.slipF=0;a.slipR=0;a.demand=0;a.lateralSpeed=0
 a.bite=0;a.steerMax=.51;a.frontAngle=0;a.tc=0;a.abs=0;a.bump=0
}
// Steering is an angle request at walking speed and a progressively limited
// curvature request at speed. The limit depends on grip and aero, not the track.
export function steerLock(a,soft){
 const u2=a.speed*a.speed,v=a.v
 const ay=a.mu*(G+.5*E70.air*u2*v.lift/v.kg)
 if(!soft)return clamp(atan(2.05*wb*ay/max(1,u2))+.047,.085,.535)
 // Extra travel at the ends lets the driver push through front tyre saturation.
 const delta=atan(1.32*wb*ay/max(1,u2))+.025
 return min(.512,delta)
}
// Per-contact transient brush approximation. The first part of the curve is
// linear in small-slip stiffness, then rounds off to a broad peak. Deep slip
// loses part of the lateral force. The calibration is for game response.
function tyre(w,u,lat,angle,cap,stiff,relax,priority,ratio){
 const raw=angle-atan2(lat,max(3.55,u))
 w.slip+=relax*(raw-w.slip)
 w.angle=angle
 const x=min(1,abs(w.slip)*stiff/3)
 const deep=max(0,abs(w.slip)-3/stiff)
 const curve=(x*(3-x*(3-x)))*(1-.162*deep/(deep+.133))
 w.fy=cap*sign(w.slip)*curve*priority
 w.room=ratio*sqrt(max(0,(cap-w.fy)*(cap+w.fy)))
 w.axial=u
}
// Split by available friction, honouring an equal split for the front differential.
// The signed torque-vector request only redistributes existing drive force.
function split(l,r,drive,brake,bias){
 const low=max(0,drive-r.room),high=min(drive,l.room)
 const left=clamp(drive*.5+bias,low,high)
 const prop=l.room/max(1e-6,l.room+r.room)
 const lb=clamp(brake*prop,max(0,brake-(r.room-(drive-left))),max(0,l.room-left))
 l.fx=left-lb;r.fx=drive-left-(brake-lb)
}
function usage(w,cap,ratio){
 let f=w.fx/ratio
 w.usage=sqrt(w.fy*w.fy+f*f)/max(.01,cap)
 return w.usage
}
export function integrate(a,dt){
 const v=a.v,m=v.kg,u=a.speed,lat=a.side,r=a.yaw,delta=a.steer
 const [fl,fr,rl,rr]=a.wheels
 axleLoads(a,v,u,dt)
 const tr=tan(delta),k=tr/wb,dl=atan(tr/(1+hf*k)),dr=atan(tr/(1-hf*k))
 const st=18.7/(1+84/v.shell.k),ratio=v.rubber.ratio
 const y0=lat+r*v.lf,y1=lat-r*v.lr
 const release=1-exp(-dt*max(u,4)/.29)
 const dyn=clamp((u-2.8)/2.7,0,1)
 // Combined slip under braking transfers part of the demand away from cornering.
 // The four remaining ellipse radii constrain drive, brake and vectoring together.
 const pr=1-.335*a.brake*a.brake
 tyre(fl,u+r*hf,y0,dl,a.capFL,st,release,pr,ratio)
 tyre(fr,u-r*hf,y0,dr,a.capFR,st,release,pr,ratio)
 tyre(rl,u+r*hr,y1,0,a.capRL,st+1.62,release,pr,ratio)
 tyre(rr,u-r*hr,y1,0,a.capRR,st+1.62,release,pr,ratio)
 const xf=fl.room+fr.room,xr=rl.room+rr.room
 const wanted=clamp((a.gas-.05)/.90,0,1)
 const request=a.brake>.014?0:wanted
 const lift=clamp(1-a.gas*20,0,1)*clamp((u-2)*.23,0,1)
 const brakeRequest=(request?0:a.brake*14.6+lift*(v.ctrl===2?.62:.29))*m
 const braking=min(brakeRequest,(xf+xr)*.981)
 const frontBrake=clamp(braking*.635,max(0,braking-xr*.986),xf*.986)
 powertrain(a,v,u,request,xf,xr,braking,dt,min(rl.room,rr.room))
 const wantedYaw=clamp(k*u,-a.mu*G/max(3,u),a.mu*G/max(3,u))
 const vector=clamp((wantedYaw-r)*v.yawInertia*2.4,-a.vectorBudget,a.vectorBudget)
 const vf=v.drive===1?1:v.drive===2?a.frontDrive/max(1,a.longForce):0
 split(fl,fr,a.frontDrive,frontBrake,vector*vf/E70.frontTrack)
 split(rl,rr,a.rearDrive,braking-frontBrake,vector*(1-vf)/E70.rearTrack)
 const cL=cos(dl),sL=sin(dl),cR=cos(dr),sR=sin(dr)
 const xfl=fl.fx*cL-fl.fy*sL,xfr=fr.fx*cR-fr.fy*sR
 const yf=fl.fy*cL+fr.fy*cR+fl.fx*sL+fr.fx*sR
 const yr=rl.fy+rr.fy
 const g=a.t.grade
 const downhill=G*(g.x*sin(a.h)-g.z*cos(a.h))
 const cross=G*(g.x*cos(a.h)+g.z*sin(a.h))
 const rolling=a.loadN*v.roll*min(1,u*4)
 const longitudinal=(xfl+xfr+rl.fx+rr.fx-rolling-a.drag)/(m+v.inertiaMass)+downhill
 const lateral=(yf+yr)/m+cross
 const moment=v.lf*yf-v.lr*yr+hf*(xfl-xfr)+hr*(rl.fx-rr.fx)
 // Blend into the no-slip low-speed solution as the contact patch model
 // loses its slip-angle reference. At speed use actual tyre yaw moments.
 const alpha=atan2(lat,max(3,u))
 const damping=a.stable?clamp(23*(alpha+.043*r),-5.4,5.4)-.52*r:0
 const yawNext=r+dt*(moment/v.yawInertia-.14*r+damping)
 const longitudinalNext=u+dt*(longitudinal+lat*r)
 a.speed=clamp(longitudinalNext,0,36.8)
 a.yaw=clamp(mix(a.speed*k,yawNext,dyn),-3.45,3.45)
 a.side=mix(a.yaw*v.lr,lat+dt*(lateral-u*r),dyn)
 if(a.speed<.115&&a.longForce<60){a.speed=0;a.side=0;a.yaw=0}
 a.peak=max(a.peak,a.speed)
 a.ax=mix(a.ax,longitudinal-downhill,1-exp(-dt/.060))
 a.ay=mix(a.ay,mix(a.yaw*a.speed,lateral-cross,dyn),1-exp(-dt/.052))
 a.slipF=(fl.slip+fr.slip)*.5;a.slipR=(rl.slip+rr.slip)*.5
 a.gripUse=max(usage(fl,a.capFL,ratio),usage(fr,a.capFR,ratio),usage(rl,a.capRL,ratio),usage(rr,a.capRR,ratio))
 a.tc=request>.06&&a.longForce<.956*(v.rearForce+v.frontForce)*request&&a.power<79400&&a.gripUse>.86?1:0
 a.abs=brakeRequest>braking+20&&u>2?1:0
 a.frontAngle=(dl+dr)*.5
 a.jolt*=exp(-dt*11)
 a.slide=clamp((max(abs(a.slipR),abs(a.slipF))-.099)*5.8,0,1)*dyn
 a.spin+=a.speed*dt/E70.radius
 for(const w of a.wheels)w.travel+=dt*(w.axial*cos(w.angle)+(w.angle?y0:y1)*sin(w.angle))/E70.radius
 updateTyres(a,v,u,dt,a.slipF*dyn,a.slipR*dyn,fl.fy+fr.fy,yr,braking)
}
