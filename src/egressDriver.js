import {T,PI,TAU,V,smooth,lerp,clamp,group,mesh,box,ell,rod,tube,paint,tex,canvas,images,surface,radial,batch,disposeGroup} from './lib.js'
import {driverHelmet} from './car.js'
const {sin,cos,sqrt,min,max}=Math
const Y=V(0,1,0)
function path(t,keys){
 let j=1
 while(j<keys.length-1&&t>keys[j][0])j++
 const a=keys[j-1],b=keys[j],f=smooth(t,a[0],b[0])
 return V(lerp(a[1],b[1],f),lerp(a[2],b[2],f),lerp(a[3],b[3],f))
}
// Two-bone solver. Foot and glove targets are specified in metres in the car frame.
// The pole controls which side of the hinge the knee / elbow bends towards.
function hinge(start,end,pole,a,b){
 const axis=end.clone().sub(start),d=clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
 axis.normalize()
 const along=(a*a-b*b+d*d)/(2*d)
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize()
 return start.clone().addScaledVector(axis,along).addScaledVector(bend,sqrt(max(0,a*a-along*along)))
}
function align(o,a,b){
 const v=b.clone().sub(a)
 o.position.copy(a);o.scale.y=v.length()
 o.quaternion.setFromUnitVectors(Y,v.normalize())
}
function limb(root,m,r1,r2,lower=false){
 const g=group(root)
 rod(g,m.suit,[0,0,0],[0,1,0],r1,r2,16)
 const line=(a,b,color)=>rod(g,color,[0,a,0],[0,b,0],lerp(r1,r2,a)+.0015,lerp(r1,r2,b)+.0015,16)
 line(.12,.38,m.navy);line(.13,.175,m.white)
 if(lower){line(.85,.955,m.royal);line(.78,.82,m.lime)}
 return batch(g)
}
function makeBody(root,m){
 const torso=group(root),chest=group(torso)
 const rings=[[0,.14,.093],[.077,.144,.101],[.142,.133,.085],[.24,.15,.10],[.335,.17,.108],[.39,.174,.094],[.434,.124,.077],[.46,.078,.063]]
 surface(chest,m.suit,30,rings.length-1,(u,v)=>{
  const [y,w,l]=rings[Math.round(v*(rings.length-1))]
  return [sin(u*TAU)*w,y,-cos(u*TAU)*l]
 })
 ell(chest,m.suit,0,.002,.003,.149,.105,.108)
 rod(chest,m.collar,[0,.402,0],[0,.502,0],.087,.081,18)
 rod(chest,m.white,[0,.446,0],[0,.462,0],.084,.084,18)
 for(let s of [-1,1]){
  tube(chest,m.royal,[[s*.134,.081,.008],[s*.147,.226,.006],[s*.143,.357,-.037],[s*.102,.402,-.046]],.022)
  tube(chest,m.white,[[s*.132,.083,-.041],[s*.131,.265,-.056],[s*.124,.359,-.071],[s*.092,.422,-.044]],.007)
  ell(chest,m.navy,s*.161,.37,0,.061,.06,.068)
 }
 let sponsor=paint(0xffffff,.035,.62,{map:tex(images.team),alphaTest:.28,side:T.DoubleSide})
 mesh(chest,new T.PlaneGeometry(.193,.067),sponsor,0,.321,-.111).rotation.y=PI
 mesh(chest,new T.PlaneGeometry(.198,.077),sponsor,0,.32,.111)
 box(chest,m.navy,0,.104,-.006,.28,.045,.19,.018)
 box(chest,m.lime,0,.104,-.105,.066,.024,.008,.003)
 batch(chest)
 const belt=group(torso)
 for(let s of [-1,1])tube(belt,m.royal,[[s*.085,.425,.043],[s*.088,.434,-.063],[s*.079,.336,-.11],[s*.04,.135,-.106]],.019)
 ell(belt,m.gold,0,.133,-.117,.041,.034,.012)
 batch(belt)
 const head=group(torso,0,.576,0),bowl=group(head,0,-.805,-.154)
 driverHelmet(bowl,m);batch(bowl)
 return {torso,head,belt}
}
export function exitRig(car){
 let rig=group(car.root),wheel=car.steering
 const m={
  suit:paint(0x202937,.04,.74,{side:T.DoubleSide}),navy:paint(0x102982,.1,.46),
  royal:paint(0x284cce,.16,.46),lime:paint(0xd1ff43,.12,.31),collar:paint(0x080c15,.03,.63),
  white:paint(0xebeffa,.15,.35),gold:paint(0xebae41,.82,.27),rod:paint(0x495671,.66,.33),
  black:paint(0x0c101b,.25,.44),dark:paint(0x141824,.35,.48),
  visor:new T.MeshPhysicalMaterial({color:0x25366c,metalness:.81,roughness:.11,clearcoat:.99,side:T.DoubleSide})
 }
 const {torso,head,belt}=makeBody(rig,m)
 const feetShadow=new T.MeshBasicMaterial({map:radial('#000000',.46),transparent:true,depthWrite:false,opacity:0})
 const shadow=mesh(rig,new T.PlaneGeometry(.98,.89),feetShadow,1,.006,0)
 shadow.rotation.x=-PI/2
 const sides=[-1,1].map(s=>{
  const boot=group(rig)
  box(boot,m.black,0,-.047,-.048,.104,.045,.253,.019)
  box(boot,m.navy,0,-.016,-.055,.104,.062,.231,.026)
  box(boot,m.suit,0,.024,.008,.101,.098,.133,.031)
  box(boot,m.white,0,-.015,-.132,.106,.042,.028,.01)
  box(boot,m.lime,s*.052,-.019,-.015,.005,.021,.146)
  batch(boot)
  const glove=group(rig)
  ell(glove,m.royal,0,0,0,.043,.064,.041)
  ell(glove,m.white,-s*.022,.008,.024,.021,.041,.023)
  batch(glove)
  const elbow=ell(rig,m.suit,0,0,0,.054,.055,.054)
  const knee=ell(rig,m.suit,0,0,0,.073,.069,.071)
  return {s,boot,glove,knee,elbow,thigh:limb(rig,m,.088,.069),shin:limb(rig,m,.067,.044,true),upper:limb(rig,m,.061,.051),lower:limb(rig,m,.054,.038,true)}
 })
 rig.traverse(a=>{if(a.isMesh&&a!==shadow){a.castShadow=true;a.receiveShadow=true}})
 const wheelHome=wheel.position.clone(),wheelQ=wheel.quaternion.clone()
 function pose(t,run){
  // The switch simulation happens while the cursor approaches the target.
  const press=smooth(run,.12,.4)*(1-smooth(run,.47,.79))
  let yaw=.84*smooth(t,.42,.87)-.32*smooth(t,.88,1)
  let lean=-.16*smooth(t,.07,.245)+.15*smooth(t,.3,.6)-.23*smooth(t,.64,.827)+.2*smooth(t,.88,1)
  torso.position.copy(path(t,[[0,0,.275,.134],[.235,0,.30,.14],[.41,.044,.486,.131],[.54,.17,.762,.09],[.68,.486,.949,.055],[.796,.787,.972,.033],[.908,.989,.77,-.004],[1,1.051,.845,-.018]]))
  torso.rotation.set(lean,-yaw,-.21*sin(PI*smooth(t,.235,.77)),'YXZ')
  head.rotation.set(-.138*press-.215*sin(PI*t),-.59*sin(PI*t),0,'YXZ')
  belt.visible=t<.136
  wheel.position.copy(path(t,[[0,0,.49,-.084],[.076,0,.533,-.036],[.177,-.026,.672,-.114],[.254,-.04,.797,-.265],[.317,-.019,.719,-.389]]))
  wheel.rotation.set(-PI/2*smooth(t,.165,.317),0,0)
  feetShadow.opacity=.78*smooth(t,.81,.939)
  torso.updateMatrix()
  for(let {s,glove,boot,knee,elbow,thigh,shin,upper,lower} of sides){
   const hip=V(.088*s,0,0).applyMatrix4(torso.matrix)
   const shoulder=V(.16*s,.369,-.008).applyMatrix4(torso.matrix)
   const ankle=s>0?
    path(t,[[0,.093,.19,-.555],[.30,.09,.196,-.524],[.447,.102,.24,-.096],[.566,.254,.645,.012],[.68,.749,.548,-.043],[.765,1.074,.292,.041],[.89,1.196,.07,.081],[1,1.196,.07,.081]]):
    path(t,[[0,-.093,.19,-.555],[.302,-.094,.196,-.531],[.482,-.067,.212,-.018],[.575,.003,.372,.025],[.71,.28,.667,-.053],[.832,.727,.43,-.116],[.89,.816,.246,-.15],[1,.912,.07,-.161]])
   const fwd=V(sin(yaw),0,-cos(yaw))
   const kneePole=fwd.clone();kneePole.y=.86*(1-smooth(t,.32,.56));kneePole.x+=s*.13
   const kn=hinge(hip,ankle,kneePole,.395,.394)
   knee.position.copy(kn);align(thigh,hip,kn);align(shin,kn,ankle)
   boot.position.copy(ankle)
   boot.rotation.set(.73*(1-smooth(t,.34,.61))-.29*sin(PI*smooth(t,.59,.94)),-yaw-s*.092,0,'YXZ')
   const hand=V(.124*s,0,0).applyQuaternion(wheel.quaternion).add(wheel.position)
   const loose=V(.216*s,-.054,-.094).applyMatrix4(torso.matrix)
   if(s>0){
    hand.lerp(V(.17,.583,-.211),press)
    if(t>.061)hand.copy(path(t,[[.061,.124,.517,-.048],[.134,.027,.411,-.074],[.26,.26,.492,.061],[.48,.268,.474,.078],[.62,.633,1.051,-.123],[.748,1.144,1.247,-.073],[.906,1.322,.837,-.203],[1,...loose.toArray()]]))
   }else if(t>.317){
    hand.copy(path(t,[[.317,-.143,.719,-.389],[.419,-.22,.562,-.096],[.547,-.133,.733,-.086],[.693,.24,.699,-.003],[.848,.642,.821,-.32],[1,...loose.toArray()]]))
   }
   const limbEnd=hand.clone().sub(shoulder).clampLength(0,.558).add(shoulder)
   const joint=hinge(shoulder,limbEnd,V((.148+.42*smooth(t,.136,.36))*s,-.79,.88),.281,.284)
   glove.position.copy(limbEnd);glove.rotation.set(-.26,-yaw,-.11*s)
   elbow.position.copy(joint);align(upper,shoulder,joint);align(lower,joint,limbEnd)
  }
 }
 return {pose,dispose(){wheel.position.copy(wheelHome);wheel.quaternion.copy(wheelQ);disposeGroup(rig)}}
}
