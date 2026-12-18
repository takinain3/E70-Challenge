import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export {T}
export const TAU=Math.PI*2, PI=Math.PI, V=(x,y,z)=>new T.Vector3(x,y,z), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(x,y,t)=>x+(y-x)*t
export const smooth=(x,a,b)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export const rand=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
export const rad=n=>n*PI/180
export const images={}
export async function loadImages(){
 await Promise.all(Object.keys(ART).filter(k=>ART[k].startsWith("data:image")).map(async k=>{
  let i=new Image();i.src=ART[k];await i.decode();images[k]=i
 }))
}
export function group(p,x=0,y=0,z=0){let o=new T.Group();o.position.set(x,y,z);if(p)p.add(o);return o}
export function mesh(p,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);if(p)p.add(o);return o}
export function box(p,m,x,y,z,w,h,l,round=0){return mesh(p,round?new RoundedBoxGeometry(w,h,l,1,round):new T.BoxGeometry(w,h,l),m,x,y,z)}
export function ell(p,m,x,y,z,w,h,d,segments=16){
 let a=mesh(p,new T.SphereGeometry(1,segments,Math.max(6,segments/2)),m,x,y,z)
 a.scale.set(w,h,d);return a
}
export function rod(p,m,from,to,r,r2=r,segments=10,open=false){
 const a=V(...from),b=V(...to),mid=a.clone().lerp(b,.5),d=b.clone().sub(a)
 const o=mesh(p,new T.CylinderGeometry(r2,r,d.length(),segments,1,open),m,mid.x,mid.y,mid.z)
 o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
 return o
}
export function tube(p,m,points,r,n=points.length*3,sides=7,closed=false){
 return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(x=>V(...x)),closed),n,r,sides,closed),m)
}
export function torus(p,m,x,y,z,r,d,n=48,k=8){
 return mesh(p,new T.TorusGeometry(r,d,k,n),m,x,y,z)
}
export function paint(color,metalness=.12,roughness=.39,opts={}){
 return new T.MeshStandardMaterial({color,roughness,metalness,...opts})
}
export function unlit(color,opts={}){return new T.MeshBasicMaterial({color,...opts})}
export function canvas(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;let g=c.getContext('2d');draw(g,w,h,c);return c
}
export function tex(c,repeat=false,srgb=true,level=4){
 let t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=level;return t
}
export function poly(c,color,pts){
 c.fillStyle=color;c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();c.fill()
}
export function label(c,txt,x,y,size,color='#fff',align='center',font='Arial',style='bold',width=1e5){
 c.fillStyle=color;c.font=style+' '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillText(txt,x,y,width)
}
export function radial(color='#000',falloff=.4){
 return tex(canvas(128,128,g=>{let a=g.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,color);a.addColorStop(falloff,color+'99');a.addColorStop(1,color+'00');g.fillStyle=a;g.fillRect(0,0,128,128)}))
}
// Parametric surfaces share one topology and consistent texture coordinates.
export function surface(p,m,nu,nv,fn,flip=false){
 let xyz=[],uv=[],tris=[]
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
  let u=i/nu,v=j/nv,[x,y,z,U=u,W=1-v]=fn(u,v)
  xyz.push(x,y,z);uv.push(U,W)
  if(i<nu&&j<nv){let a=i+j*(nu+1),b=a+1,c=a+nu+1,d=c+1
   if(flip)tris.push(a,c,b,c,d,b);else tris.push(a,b,c,c,b,d)}
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tris);g.computeVertexNormals()
 return mesh(p,g,m)
}
// Compress static subassemblies into one draw per material. Animated parts stay separate.
export function batch(parent,shadows=true){
 const buckets=new Map()
 parent.updateWorldMatrix(true,true)
 const inv=parent.matrixWorld.clone().invert()
 parent.traverse(a=>{
  if(!a.isMesh)return
  const geo=a.geometry.clone();geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,a.matrixWorld))
  if(!geo.index)geo.setIndex(Array.from({length:geo.getAttribute('position').count},(_,i)=>i))
  geo.clearGroups()
  if(!buckets.has(a.material))buckets.set(a.material,[])
  buckets.get(a.material).push(geo)
 })
 parent.clear()
 for(const [m,bucket] of buckets){
  let g=mergeGeometries(bucket,false)
  let a=mesh(parent,g,m);a.castShadow=shadows&&!m.transparent;a.receiveShadow=shadows
  bucket.forEach(b=>b.dispose())
 }
 return parent
}
export function noiseTexture(size=256,seed=1,octaves=6){
 let random=rand(seed)
 let data=new Float32Array(size*size)
 for(let k=0;k<octaves;k++){
  let div=1<<k,N=size/div,grid=Float32Array.from({length:N*N},()=>random()-.5)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   let u=x/div,v=y/div,i=u|0,j=v|0,a=j*N,b=(j+1)%N*N,h=(i+1)%N
   data[y*size+x]+=lerp(lerp(grid[a+i],grid[a+h],u-i),lerp(grid[b+i],grid[b+h],u-i),v-j)*Math.pow(.72,k)
  }
 }
 return tex(canvas(size,size,g=>{let im=g.createImageData(size,size)
 for(let i=0;i<data.length;i++){let f=data[i]*112+128;im.data.set([clamp(f,0,255)|0,clamp(f,0,255)|0,clamp(f,0,255)|0,255],i*4)}
 g.putImageData(im,0,0)}),true,false)
}
export function disposeGroup(obj,keep=new Set()){
 let used=new Set()
 obj.traverse(x=>{
  if(x.geometry)x.geometry.dispose()
  if(x.material)for(let m of [x.material].flat()){
   if(keep.has(m)||used.has(m))continue
   used.add(m);for(let value of Object.values(m))if(value?.isTexture)value.dispose()
   m.dispose()
  }
  if(x.isInstancedMesh)x.dispose()
 })
 obj.removeFromParent()
}
