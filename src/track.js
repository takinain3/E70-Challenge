import course2014 from './course2014.json'
import {sin,cos,atan2,hypot} from './math.js'
const {PI,abs,sqrt,ceil,floor,max,min}=Math
export const TAU=2*PI, R=9.125, LAP=R*TAU, nose=1.571
export const clamp=(x,l,h)=>max(l,min(x,h)),mix=(a,b,k)=>a+(b-a)*k
export function angle(a){return a-TAU*floor((a+PI)/TAU)}
export function offset(p,d){return {x:p.x+d*cos(p.h),z:p.z+d*sin(p.h)}}
// Track coordinates in metres on the driving plane. 2014 is a smooth fitted
// route through a surveyed slalom, with an independent racing surface and gates.
const layouts=[
 [[0,0],[0,-35],[4,-49],[16,-56],[32,-56],[43,-49],[43,-36],[36,-27],[19,-17],[16,-6],[23,1],[44,-1],[57,-12],[65,-33],[80,-53],[97,-54],[111,-45],[113,-25],[108,-14],[96,-9],[83,-13],[70,-10],[64,2],[72,12],[102,15],[120,23],[125,39],[120,55],[101,59],[85,53],[70,55],[50,67],[30,64],[25,55],[30,44],[44,35],[43,24],[32,20],[14,31],[6,35],[-2,31],[-3,18]],
 course2014.line
]
function closedPath(e,L){
 let pts=layouts[e-2],a=[],len=0,N=pts.length,steps=e===3?8:48
 for(let i=0;i<=N*steps;i++){
  let t=i%steps/steps,j=floor(i/steps),p=pts[(j+N-1)%N],q=pts[j%N],r=pts[(j+1)%N],s=pts[(j+2)%N]
  let at=k=>q[k]+.5*t*(r[k]-p[k]+t*(2*p[k]-5*q[k]+4*r[k]-s[k]+t*(3*q[k]-3*r[k]+s[k]-p[k])))
  let x=at(0),z=at(1)
  if(i)len+=hypot(x-a[i-1].x,z-a[i-1].z)
  a.push({x,z,len})
 }
 const n=L*4,table=[];let j=1
 for(let i=0;i<n;i++){
  let d=i*len/n;while(a[j].len<d)j++
  let p=a[j-1],q=a[j],f=(d-p.len)/(q.len-p.len)
  table.push({x:mix(p.x,q.x,f)*L/len,z:mix(p.z,q.z,f)*L/len})
 }
 for(let i=0;i<n;i++){
  let prev=table[(i-3+n)%n],next=table[(i+3)%n]
  table[i].h=atan2(next.x-prev.x,prev.z-next.z)
 }
 for(let i=0;i<n;i++)table[i].k=angle(table[(i+6)%n].h-table[(i+n-6)%n].h)/3
 return s=>{
  let d=(s%L+L)%L*4,i=floor(d),p=table[i%n],q=table[(i+1)%n],u=d-i
  return {x:mix(p.x,q.x,u),z:mix(p.z,q.z,u),h:p.h+angle(q.h-p.h)*u,k:mix(p.k,q.k,u)}
 }
}
function skid(s){
 if(s<0||s>=4*LAP)return {x:0,z:s<0?-s:4*LAP-s,h:0,k:0}
 let sign=s<2*LAP?1:-1,a=s/R
 return {x:sign*R*(1-cos(a)),z:-R*sin(a),h:angle(sign*a),k:sign/R}
}
export const SEASON_LAPS=16,STUDY_LAP=Math.round(course2014.sourceLength)
export function makeTrack(e,options={}){
 const practice=e===3&&[1,7].includes(options.practice)?options.practice:0
 const L=[75,LAP*4,805,practice?STUDY_LAP:22000/SEASON_LAPS][e]
 const laps=e===3?practice||SEASON_LAPS:1,end=L*laps,half=[2.45,1.5,2.85,2.84][e]
 const stations=e===3?course2014.stations.map(f=>f*L):[]
 const apex=e===3?course2014.apex.map(f=>f*L):[]
 const swap=e===3&&!practice?SEASON_LAPS/2:0
 // Approximate average downhill vector from layout heights. All calculations
 // in the same local tangent plane. Coefficients are metres per metre.
 const grade=e===3?{x:.04111,z:.00337}:{x:0,z:0}
 const path=e===0?s=>({x:0,z:-s,h:0,k:0}):e===1?skid:closedPath(e,L)
 const start=[-.3,-10,-1,-1][e]-nose
 let cones=[],bins=new Map()
 function put(x,z,side,dist,tall=false,mark=0){
  if(cones.some(p=>(p.x-x)**2+(p.z-z)**2<.49))return
  let b=floor(x/6)*4096+floor(z/6)
  if(!bins.has(b))bins.set(b,[])
  const c={x,z,id:cones.length,side,dist,tall,mark}
  cones.push(c);bins.get(b).push(c)
 }
 function pair(s,tall=false,mark=0){
  const p=path(s)
  for(let d of [-1,1]){
   let {x,z}=offset(p,d*(half+.135));put(x,z,d,s,tall,mark)
  }
 }
 if(e===1){
  for(let d of [-1,1]){
   for(let j=0;j<16;j++)for(let b of [-1,1]){
    let t=(j/16)*TAU,r=R+(half+.115)*b,x=d*(R-r*cos(t)),z=-r*sin(t)
    if(b>0&&(abs(x)<1.53||hypot(x+d*R,z)<R+1.62))continue
    put(x,z,-d*b,(d===1?0:2*LAP)+t*R,j===0)
   }
  }
  for(let s of [-15,-11,-7,4*LAP+7,4*LAP+11,4*LAP+15,4*LAP+19])pair(s,s===-7||s<4*LAP+8)
 }else if(e===3){
  // Short rows on the outside of tight bends, sparse pairs on straights.
  const gates=[0,...apex,...stations].sort((a,b)=>a-b)
  for(let d of gates)pair(d,true,stations.includes(d)?2:d===0?3:1)
  for(let i=0;i<gates.length;i++){
   const start=gates[i],end=gates[i+1]??L,span=end-start
   let segments=max(1,Math.round(span/4.35))
   for(let j=0;j<segments;j++){
    const s=start+span*j/segments,mid=s+span*.5/segments,q=path(mid)
    if(j)pair(s)
    if(abs(q.k)>.035&&span/segments>2.25){
     const side=-Math.sign(q.k),x=offset(q,side*(half+.135))
     put(x.x,x.z,side,mid)
    }
   }
  }
 }else{
  const gap=e===0?5:4.5
  let count=Math.round(L/gap)
  for(let j=0;j<count;j++)pair(j*L/count,j===0)
  if(e===0){pair(-5);for(let s=75;s<=175;s+=5)pair(s,s===75)}
 }
 const displayStart=e===1?-14:e===0?-13:0,displayEnd=e===1?end+18:e===0?175:L
 let outline=[],xmin=1e6,xmax=-1e6,zmin=1e6,zmax=-1e6
 for(let s=displayStart;s<=displayEnd;s+=1){
  const p=path(s)
  outline.push(p);xmin=min(xmin,p.x);xmax=max(xmax,p.x);zmin=min(zmin,p.z);zmax=max(zmax,p.z)
 }
 let key=(x,z)=>floor(x/6)*4096+floor(z/6)
 return {e,L,laps,end,half,start,practice,swap,stations,apex,grade,path,cones,bins,outline,xmin,xmax,zmin,zmax,key,displayStart,displayEnd}
}
export function trackMap(t,size=220,margin=8){
 const scale=(size-2*margin)/max(t.xmax-t.xmin,t.zmax-t.zmin),midX=(t.xmin+t.xmax)/2,midZ=(t.zmin+t.zmax)/2
 function xy(x,z){return [(x-midX)*scale+size/2,(z-midZ)*scale+size/2]}
 let pts=t.outline.map(p=>xy(p.x,p.z).map(v=>+v.toFixed(1)))
 return {xy,d:'M'+pts.map(p=>p.join(',')).join('L')+(t.e>=2?'Z':'')}
}
