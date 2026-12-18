// Original 2014 practice venue. All fence panels, stacks, markers and timing
// beacons are drawn locally. Instances on the outer shoulder keep mobile draw calls low.
import {T,group,canvas,tex,paint,mesh,box,label,batch,unlit,poly,radial} from './lib.js'
import {offset} from './track.js'
const {abs,sign,min,max,PI,floor,ceil}=Math
const inks=['#4be5ff','#8aabff','#ff9c4e']
export function furnish(scene,t){
 const build=group(scene)
 const white=paint(0xf0f2f3,.04,.74),blue=paint(0x143797,.14,.52),carbon=paint(0x18202b,.21,.54)
 const obj=new T.Object3D(),colors=new T.Color()
 const dots=t.outline
 function clearance(p,dist){
  const threshold=dist*dist
  for(let i=0;i<dots.length;i+=2)if((p.x-dots[i].x)**2+(p.z-dots[i].z)**2<threshold)return false
  return true
 }
 function pole(s,side,gap){
  const q=t.path(s),pt=offset(q,side*gap),p=group(build,pt.x,.013,pt.z)
  p.rotation.y=-q.h
  return p
 }
 // Cross-course stripes aligned with the same beams as the timing system.
 for(const [i,s] of t.stations.entries()){
  const p=pole(s,1,0),color=inks[i]
  const band=unlit(new T.Color(color)),signMat=paint(0xffffff,.04,.64,{map:tex(canvas(320,448,(g,w,h)=>{
   g.fillStyle='#101c32';g.fillRect(0,0,w,h)
   g.fillStyle=color;g.fillRect(0,0,w,14);g.fillRect(0,375,w,73)
   label(g,'S'+(i+2),w/2,197,195,color,'center','Arial','italic 900',293)
   label(g,'SPLIT   0'+(i+1),w*.5,315,43,'#f4f7ff','center','Arial','bold',289)
   label(g,'2014',w*.5,414,46,'#0d1830','center','Arial','italic 900')
  })),side:T.DoubleSide})
  for(const d of [-1,1]){
   const x=d*(t.half+1.69)
   box(p,carbon,x,.21,0,.78,.42,.68)
   box(p,blue,x,.99,0,.2,1.3,.16)
   box(p,carbon,x,1.58,0,.89,1.27,.17)
   mesh(p,new T.PlaneGeometry(.85,1.21),signMat,x,1.58,.092)
   box(p,band,x,2.24,0,.89,.076,.17)
   box(p,band,x,.45,0,.66,.066,.54)
   box(p,white,x,.033,.28,.073,.05,.64)
  }
  box(p,white,0,.005,0,2*t.half,.003,.076)
  for(let j=0;j<12;j++)box(p,band,(j-5.5)*2*t.half/12,.006,.179,t.half/9,.003,.138)
 }
 // Gates on the route are indicated by a short pair of painted inside ticks.
 for(let s of t.apex){
  const p=pole(s,1,0)
  for(let d of [-1,1])for(let j=0;j<3;j++){
   const b=box(p,white,d*(t.half-.34),.005,.67+j*.45,.53,.003,.12);b.rotation.y=-d*.55
  }
 }
 // Set stacks beyond the recovery area. Protect neighbouring lanes on the tight infield.
 const placed=[],chevrons=[],apices=[]
 for(let i=6;i<t.L-6;i+=1){
  let q=t.path(i)
  if(abs(q.k)<.038||abs(q.k)<abs(t.path(i-1).k)||abs(q.k)<=abs(t.path(i+1).k))continue
  if(apices.some(p=>i-p.s<14&&sign(p.k)===sign(q.k)))continue
  apices.push({s:i,k:q.k})
 }
 for(let {s,k} of apices){
  const side=-sign(k)
  const sweep=min(14,max(7,1.08/abs(k)))
  let n=ceil(sweep/.694),step=sweep/n
  for(let j=-n;j<=n;j++){
   let at=s+j*step*.5/(1+6.22*abs(k)),q=t.path(at),r=offset(q,side*6.22)
   if(!clearance(r,5.93))continue
   if(placed.some(p=>(p.x-r.x)**2+(p.z-r.z)**2<.543*.543))continue
   placed.push({...r,tint:floor((j+n)/4)%2?0xbf3727:0xe9edf0})
  }
  const pt=offset(t.path(s),side*6.41)
  if(!clearance(pt,5.91)||chevrons.some(p=>(p.x-pt.x)**2+(p.z-pt.z)**2<97))continue
  chevrons.push({...pt,side,heading:t.path(s-5.9).h})
 }
 function inst(geo,mat,n){
  const p=new T.InstancedMesh(geo,mat,n);scene.add(p);p.receiveShadow=true;return p
 }
 const profile=[[.208,.005],[.262,.005],[.285,.024],[.291,.054],[.291,.159],[.282,.177],[.261,.193],[.181,.194],[.164,.181],[.164,.047],[.175,.013]]
 const sleeve=new T.LatheGeometry(profile.map(x=>new T.Vector2(...x)),12)
 const walls=inst(sleeve,paint(0xffffff,.018,.78,{side:T.DoubleSide}),placed.length*3)
 const foot=inst(new T.PlaneGeometry(1.21,1.2).rotateX(-PI*.5),unlit(0x030612,{transparent:true,opacity:.67,depthWrite:false,map:radial('#ffffff',.43)}),placed.length)
 const caps=inst(new T.CircleGeometry(.168,10).rotateX(-PI*.5),carbon,placed.length)
 for(let i=0;i<placed.length;i++){
  const {x,z,tint}=placed[i]
  obj.position.set(x,.008,z);obj.updateMatrix();foot.setMatrixAt(i,obj.matrix)
  for(let m=0;m<3;m++){
   obj.position.y=m*.191;obj.updateMatrix()
   walls.setMatrixAt(i*3+m,obj.matrix)
   walls.setColorAt(i*3+m,colors.set(m===1?0x20262f:tint))
  }
  obj.position.y=.443;obj.updateMatrix();caps.setMatrixAt(i,obj.matrix)
 }
 let arrows=paint(0xffffff,0,.53,{map:tex(canvas(768,234,(g,w,h)=>{
  g.fillStyle='#141c26';g.fillRect(0,0,w,h)
  for(let i=0;i<4;i++){
   let x=i*184+32
   poly(g,'#ffe55d',[[x,19],[x+71,19],[x+153,117],[x+71,216],[x,216],[x+82,117]])
  }
  g.strokeStyle='#585c63';g.lineWidth=6;g.strokeRect(3,3,w-6,h-6)
 })),side:T.DoubleSide})
 for(let {x,z,side,heading} of chevrons){
  const o=group(build,x,0,z);o.rotation.y=-heading
  for(let d of [-1,1])box(o,carbon,d*.75,.54,0,.055,1.07,.067)
  box(o,carbon,0,1.04,0,2.47,.766,.09)
  mesh(o,new T.PlaneGeometry(2.44,.74),arrows,0,1.04,.051).scale.x=-side
 }
 batch(build,false)
 for(let m of build.children)m.receiveShadow=true
}
