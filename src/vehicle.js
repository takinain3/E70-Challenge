// E70 game calibration. SI units except where explicit. Component values and references
// are documented in the in-game engineering notes and in the reproducible bench report.
import {clamp} from './track.js'
import {loadFactor} from './math.js'
const {min,max,sqrt,abs,PI}=Math
export const version='26.3'
export const E70={
 mass:255,driver:80,front:.45,wheelbase:1.56,frontTrack:1.22,rearTrack:1.20,
 cg:.270,radius:.203,reduction:4,volts:444.6,maxVolts:507.3,energy:7.1,
 watts:80000,amps:500,air:1.20,ambient:25,startTyre:28
}
export const rear={peak:150,ratio:E70.reduction,inertia:.01569,kt:.62,rPhase:.01227,gear:.965,maxRPM:7000}
export const front={peak:21,ratio:11.5,inertia:.000274,kt:.26,rPhase:.0675,gear:.95,maxRPM:20000}
// Whole-car reference targets at otherwise standard trim. The seven choices
// are independent: neither a different battery nor another frame is installed
// by selecting the drive. The original 80 kg driver keeps the same seat datum.
export const triple={
 bareMass:260,bareFront:.44,rearTorque:[150,176,162],biasRatio:2.6,
 rear:{peak:220,ratio:4,inertia:.02521,kt:.61,rPhase:.00706,gear:.952,maxRPM:6500}
}
export const quad={
 bareMass:235,bareFront:.49,rearRatio:14,rearTorque:[19.5,21,20.25]
}
const smallMotor={peakTime:1.24,stall:13.8,rated:9.8,ratedRPM:12000,noLoadRPM:18617,shortW:19200}
const quadRear={...front,ratio:quad.rearRatio}
const packages=[{bareMass:E70.mass,bareFront:E70.front},triple,quad]
export const driveDelta=packages.map(p=>p.bareMass-E70.mass)
export const calibrationFor=setup=>setup?.[0]?version+'-D2':version
export const currentRecord=r=>!!r&&r.calibration===calibrationFor(r.setup)
// Four copper blank areas from the BOM. Blanks are not installed weights.
export const blankKg=(16744+22022+29992+2079)*4*8.98e-6
export const pduSpec=[
 {kept:.49,caseSaving:0,mOhm:1.20},
 {kept:.445,caseSaving:.065,mOhm:.64},
 {kept:.33,caseSaving:.225,mOhm:.94}
]
export const controls=[
 // Full-throttle rear request per motor, tractive utilisation, maximum accepted
 // regen at pack, yaw-moment ceiling, torque rise time. All are game maps.
 {torque:95,tc:.917,regen:7500,tv:38,rise:.071},
 {torque:112,tc:.982,regen:9500,tv:49,rise:.042},
 {torque:102,tc:.961,regen:21400,tv:132,rise:.059}
]
export const chassisSpec=[
 {kg:36,k:2300},{kg:32.2,k:2460},{kg:23.4,k:4050}
]
export const aeroSpec=[
 {kg:0,clA:2.14,cdA:1.18,front:.452},
 {kg:-1.35,clA:1.23,cdA:.94,front:.437},
 {kg:2.25,clA:3.467,cdA:1.661,front:.462}
]
export const tyres=[
 // Dry compound approximations. mu defined at 820 N per tyre, at peak temperature.
 {mu:1.365,ratio:.951,crr:.0156,opt:51,cold:.044,hot:.061,wear:.024},
 {mu:1.391,ratio:.950,crr:.0145,opt:61,cold:.079,hot:.039,wear:.010},
 {mu:1.465,ratio:.953,crr:.0178,opt:43,cold:.041,hot:.128,wear:.095}
]
export const suspensions=[
 // Roll stiffness N.m/degree, damping ratio, front roll share, residual camber sensitivity.
 {kg:0,k:427,zeta:.46,share:.482,camber:.0078},
 {kg:-.42,k:474,zeta:.66,share:.468,camber:.0063},
 {kg:-1.82,k:527,zeta:.72,share:.455,camber:.0054}
]
export function gripAt(compound,temp,wear=0){
 const x=temp-compound.opt
 const penalty=x<0?compound.cold*(x/28)**2:compound.hot*(x/26)**2
 return compound.mu*clamp(1-penalty-compound.wear*wear,.72,1)
}
export function config([drive,pdu,ctrl,frame,wing,tire,susp]){
 const packageSpec=packages[drive]
 const elec=drive?{...controls[ctrl],torque:packageSpec.rearTorque[ctrl]}:controls[ctrl],aero=aeroSpec[wing],shell=chassisSpec[frame],spring=suspensions[susp],rubber=tyres[tire]
 const motorKg=driveDelta[drive],rearUnit=drive===1?triple.rear:drive===2?quadRear:rear
 const rearCount=drive===1?1:2,frontCount=drive===0?0:2
 const distribution=pduSpec[pdu],pduKg=blankKg*(distribution.kept-pduSpec[0].kept)-distribution.caseSaving
 const bodyKg=shell.kg-chassisSpec[0].kg
 const delta=motorKg+pduKg+bodyKg+aero.kg+spring.kg
 const mass=E70.mass+delta,kg=mass+E70.driver
 // Keep component increments independent of the unloaded target axle split.
 const driveMoment=drive?packageSpec.bareMass*packageSpec.bareFront-E70.mass*E70.front:0
 const frontShare=((E70.mass+E70.driver)*E70.front+driveMoment+pduKg*.29+bodyKg*.48+aero.kg*.42+spring.kg*.5)/kg
 const bareFrontShare=(frontShare*kg-E70.driver*E70.front)/mass
 const cg=((E70.mass+E70.driver)*E70.cg+E70.cg*motorKg+.414*pduKg+.34*bodyKg+.618*aero.kg+.218*spring.kg)/kg
 const yawInertia=(E70.mass+E70.driver)*.665+bodyKg*.46+motorKg*.665+spring.kg*.96+aero.kg*1.36+pduKg*.17
 const inertiaMass=(rearCount*rearUnit.inertia*rearUnit.ratio**2+frontCount*front.inertia*front.ratio**2)/E70.radius**2+13
 const rollK=1/(1/spring.k+.42/shell.k)
 const rollInertia=kg*.132
 const rollOmega=sqrt(rollK*180/PI/rollInertia)
 const grip=gripAt(rubber,E70.startTyre)
 const airForce=.5*E70.air*(60/3.6)**2
 const pduR=distribution.mOhm/1000
 const pduLoss=(E70.watts/E70.volts)**2*pduR
 const rearForce=rearCount*min(elec.torque,rearUnit.peak)*rearUnit.ratio*rearUnit.gear/E70.radius
 const frontForce=frontCount*front.peak*front.ratio*front.gear/E70.radius
 return {mass,kg,drive,rearUnit,frontCount,rearCount,bareFrontShare,pdu,ctrl,frame,wing,tire,susp,pduKg,motorKg,pduR,pduLoss,grip,
  frontShare,cg,lf:E70.wheelbase*(1-frontShare),lr:E70.wheelbase*frontShare,yawInertia,inertiaMass,
  rollK,rollOmega,spring,shell,rubber,elec,frontForce,rearForce,down60:airForce*aero.clA,drag60:airForce*aero.cdA,
  lift:aero.clA,drag:aero.cdA,aeroBalance:aero.front,
  steerLag:.069+.024*2300/shell.k+.019*427/spring.k,
  battery:E70.energy,roll:rubber.crr,regen:elec.regen,
  aux:315+drive*47}
}
export function rpm(speed,ratio=E70.reduction){return speed*ratio*60/(2*PI*E70.radius)}
export function capacity(n,mu){
 // Fz sensitivity: force grows sublinearly, so lateral load transfer costs grip.
 return n<=0?0:mu*n*loadFactor(max(n,75)/820)
}
export function axleLoads(a,v,u,dt){
 const q=.5*E70.air*u*u,down=q*v.lift,m=v.kg,weight=9.81*m
 const frontN=clamp(weight*v.frontShare-m*a.ax*v.cg/E70.wheelbase+down*v.aeroBalance,.2*weight,.8*weight+down)
 const rearN=weight+down-frontN
 // Small-angle roll response. The damper changes the transient only; it cannot
 // eliminate the steady-state load transfer or create tyre friction.
 const lateral=m*a.ay*v.cg,goal=lateral/v.rollK
 a.rollRate+=dt*(v.rollOmega*v.rollOmega*(goal-a.rollDeg)-2*v.spring.zeta*v.rollOmega*a.rollRate)
 a.rollDeg+=a.rollRate*dt
 const moment=.29*lateral+.71*v.rollK*(a.rollDeg+2*v.spring.zeta*a.rollRate/v.rollOmega)
 const df=clamp(moment*v.spring.share/E70.frontTrack,-frontN*.5,frontN*.5)
 const dr=clamp(moment*(1-v.spring.share)/E70.rearTrack,-rearN*.5,rearN*.5)
 const contact=clamp(1-v.spring.camber*a.rollDeg*a.rollDeg,.85,1)
 const mu=gripAt(v.rubber,a.temp,a.wear)*(abs(a.err)>a.t.half+.3?.81:1)*contact
 a.capFL=capacity(frontN/2+df,mu);a.capFR=capacity(frontN/2-df,mu)
 a.capRL=capacity(rearN/2+dr,mu);a.capRR=capacity(rearN/2-dr,mu)
 a.loadN=down+weight;a.down=down;a.drag=q*v.drag;a.mu=mu
}
// Motor losses at bus voltage. Copper losses depend on requested torque, not on
// total motor count alone. At standstill copper still dissipates energy.
function copper(force,n,motor){
 if(!n)return 0
 const amps=force*E70.radius/(motor.gear*motor.ratio*motor.kt*n)
 return 3*n*amps*amps*motor.rPhase
}
// Simplified excess-torque duty per axle for each pair of wheel motors.
 // 1.24 s at the current limit is the reference, not a hard lap-time boost.
function continuousTorque(motorRPM){
 return smallMotor.stall+(smallMotor.rated-smallMotor.stall)*min(1,motorRPM/smallMotor.ratedRPM)
}
function axleLimit(unit,speed,motorRPM,duty){
 const cont=continuousTorque(motorRPM)
 const heat=clamp((duty-.75*smallMotor.peakTime)/(.25*smallMotor.peakTime),0,1)
 const taper=clamp((min(unit.maxRPM,smallMotor.noLoadRPM)-motorRPM)/3500,0,1)
 const torque=unit.peak-heat*(unit.peak-cont)
 const watts=smallMotor.shortW-heat*(smallMotor.shortW-smallMotor.rated*smallMotor.ratedRPM*2*PI/60)
 return min(2*torque*unit.ratio*unit.gear*taper/E70.radius,2*watts*unit.gear/max(1,speed))
}
function axleDuty(unit,force,motorRPM,duty,dt){
 const torque=force*E70.radius/(2*unit.ratio*unit.gear)
 const cont=continuousTorque(motorRPM)
 const rate=(torque*torque-cont*cont)/(unit.peak*unit.peak-cont*cont)
 return clamp(duty+dt*max(-.26,rate),0,smallMotor.peakTime)
}
const maxW=Math.min(E70.watts,E70.volts*E70.amps)
export function powertrain(a,v,u,request,xf,xr,braking,dt,innerRear){
 const four=v.drive===2,motor=v.rearUnit,rpmR=rpm(u,motor.ratio),rpmF=rpm(u,front.ratio)
 const residualF=clamp(1-abs(a.capFL-a.capFR)/max(1,a.capFL+a.capFR),0,1)
 const residualR=clamp(1-abs(a.capRL-a.capRR)/max(1,a.capRL+a.capRR),0,1)
 // Three motors: independently controlled front pair; one rear machine
 // with a passive torque-biasing differential. No active rear yaw control.
 const bias=v.ctrl===2?.91:v.ctrl===1?.59:.48
 const inner=innerRear??(.5*xr*residualR)
 const availableR=v.drive===1?min(xr,(1+triple.biasRatio)*inner):xr*mixBias(residualR,bias)
 const availableF=v.frontCount?xf*mixBias(residualF,bias):0
 const rearMax=four?min(v.rearForce,axleLimit(motor,u,rpmR,a.rearDuty||0)):
  v.rearForce*clamp((min(motor.maxRPM,15.53*E70.volts)-rpmR)/2060,0,1)
 const frontMax=v.frontCount?axleLimit(front,u,rpmF,a.frontDuty||0)*clamp((motor.maxRPM-rpmR)/470,0,1):0
 let r=min(availableR*v.elec.tc,request*rearMax),f=min(availableF*v.elec.tc,request*frontMax)
 const fixed=v.aux+u*u*(.50+v.drive*.194)
 // Wheel power, transmission and inverter losses. Electronic drive modes do not
 // directly increase motor or inverter peak efficiency.
 const mechanical=u*(r/motor.gear+f/front.gear)
 const linear=mechanical/.976
 const square=(copper(r,v.rearCount,motor)+copper(f,v.frontCount,front))/.976
 const busBudget=maxW-v.pduR*(maxW/E70.volts)**2-fixed
 let scale=1
 if(linear+square>busBudget)scale=2*busBudget/(linear+sqrt(linear*linear+4*square*busBudget))
 r*=scale;f*=scale
 const delivered=linear*scale+square*scale*scale+fixed
 const availableBraking=braking*(availableR+availableF)/max(1,xf+xr)
 const regenLimit=min(v.regen,availableBraking*u*.72)*clamp((u-1)/2,0,1)
 const net=delivered-regenLimit
 // Solve P_bat - R*(P_bat/V)^2 = P_bus, including negative (regenerative) flows.
 const batteryPower=2*net/(1+sqrt(1-4*v.pduR*net/(E70.volts**2)))
 a.dcBusPower=net;a.pduHeat=v.pduR*(batteryPower/E70.volts)**2
 a.power=clamp(batteryPower,-v.regen,maxW)
 a.frontDrive=f;a.rearDrive=r
 if(v.frontCount)a.frontDuty=axleDuty(front,f,rpmF,a.frontDuty||0,dt)
 if(four)a.rearDuty=axleDuty(motor,r,rpmR,a.rearDuty||0,dt)
 a.longForce=f+r
 // Limited left-right differential force; no steering actuator at zero torque.
 const vectorBudget=(v.rearCount===2?max(0,min(r*.48,availableR-r))*E70.rearTrack*.5:0)
  +(v.frontCount===2?max(0,min(f*.48,availableF-f))*E70.frontTrack*.5:0)
 a.vectorBudget=min(v.elec.tv,vectorBudget)
}
function mixBias(inner,bias){return inner+(1-inner)*bias}
export function updateTyres(a,v,u,dt,slipF,slipR,yf,yr,braking){
 // Lumped tread temperature and cumulative work index. This is not an identified
 // Hoosier curve. Long runs can heat soft tyres beyond their optimum.
 const scrub=u*(abs(yf*slipF)+abs(yr*slipR))
 const work=u*(a.longForce*.034+braking*.049+v.roll*a.loadN*.54)+min(18000,scrub)
 a.temp+=dt*(work-(28+u*2.25)*(a.temp-E70.ambient))/6300
 a.wear=clamp(a.wear+(1-a.wear)*dt*work/3950000,0,1)
}
