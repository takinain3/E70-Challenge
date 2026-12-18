// Independent test operator. Read the course and vehicle pose, output an absolute
// thumb travel in CSS pixels. No steering-angle writes or adjustments to the car.
function tester(opts={}){
 const {sin,cos,atan,atan2,hypot,sqrt,min,max,abs,sign,PI}=Math
 const clamp=(x,a,b)=>max(a,min(x,b))
 const wrap=x=>atan2(sin(x),cos(x))
 let last=0,count=0
 const buffer=[]
 return (a,dt,span)=>{
  const u=a.speed,t=a.t
  const L=clamp((opts.base??2.47)+(opts.lead??.368)*u,2.6,11.7)
  const end=t.path(a.s+L)
  const dx=end.x-a.x,dz=end.z-a.z,dist=hypot(dx,dz)
  const error=wrap(atan2(dx,-dz)-a.h)
  const k=2*sin(error)/max(1.5,dist)
  const curve=t.path(a.s+max(.09,u*(opts.preview??.234))).k
  const yaw=u*curve,beta=atan2(a.side,max(2,u))
  const desired=atan(1.56*(.73*k+.27*curve))+.012*yaw+(opts.damp??.041)*(yaw-a.yaw)+.15*beta
  let normalized=clamp(desired/a.steerMax,-1,1)
  let scaled=(sqrt(.345**2+4*.655*abs(normalized))-.345)/1.31
  let command=sign(normalized)*(.048+.952*scaled)*span
  buffer.push(command)
  let latency=Math.round((opts.delay??.0)/dt)
  while(buffer.length>latency+1)buffer.shift()
  const goal=buffer[0]+(opts.noise??0)*(sin(a.elapsed*2.52)+.63*sin(a.elapsed*18.75))
  const delta=(opts.rate??4.68)*span*dt
  last=clamp(last+clamp(goal-last,-delta,delta),-span,span)
  count++
  return Math.round(last*2)*.5
 }
}
if(typeof module!=='undefined')module.exports=tester
