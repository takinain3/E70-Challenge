import {angle,mix,clamp} from './track.js'
import {btn,hit} from './views.js'
import {icon} from './icons.js'
const {sin,cos,abs,min,max,floor}=Math
const fields=['s','x','z','spin','steer','rollDeg','yaw','speed','side','ax','ay','gas','brake','slide','jolt','elapsed']
const coneFields=['x','z','y','tilt','spin','a','age']
// Store at most 5 seconds at 60 Hz, even through the 22 km event. A hit preserves the lead-in.
export class Recorder{
 constructor(){
  this.ring=Array(300);this.n=0;this.counter=0;this.impact=null;this.side=1;this.at=0
 }
 snapshot(sim){
  if(++this.counter%2&&!sim.done)return
  let frame=this.ring[this.n%300]||{}
  frame.h=sim.h;frame.pen=sim.pen;frame.hits=sim.hits
  for(let k of fields)frame[k]=sim[k]
  frame.cones=[]
  for(let c of sim.struck.values()){
   let q={id:c.id}
   for(let k of coneFields)q[k]=c[k]||0
   frame.cones.push(q)
  }
  this.ring[this.n++%300]=frame
  if(!this.impact&&frame.hits){
   this.impact=this.last(91).map(x=>({...x}));this.at=this.impact.length-1
   let c=frame.cones[0];this.side=Math.sign((c.x-sim.x)*cos(sim.h)+(c.z-sim.z)*sin(sim.h))||1
  }else if(this.impact&&this.impact.length<this.at+124)this.impact.push({...frame})
 }
 last(n=300){
  let a=[];for(let i=max(0,this.n-n);i<this.n;i++)a.push(this.ring[i%300])
  return a
 }
}
function pose(frames,i){
 const a=frames[floor(i)],b=frames[min(frames.length-1,floor(i)+1)],t=i%1
 const x={h:a.h+angle(b.h-a.h)*t,pen:a.pen,hits:a.hits,struck:new Map()}
 for(let k of fields)x[k]=mix(a[k],b[k],t)
 for(let j=0;j<a.cones.length;j++){
  let c=a.cones[j],q=b.cones[j],o={...c}
  if(q&&q.id===c.id)for(let k of coneFields)o[k]=mix(c[k],q[k],t)
  x.struck.set(c.id,o)
 }
 return x
}
export class Playback{
 constructor(root,recorder,sound){
  this.frames=recorder.impact||recorder.last()
  this.last=this.frames.length-1;this.at=recorder.at;this.side=recorder.side
  this.audio=sound;this.rate=recorder.impact?.35:.65;this.play=true;this.cursor=0;this.cam=3;this.root=root;this.hit=0
  root.innerHTML=`<div class="replay-ui"><div class="replay-top row">${btn('endReplay','回到结算','mini','back')}<b class="stripes"></b><span class="kicker">REPLAY　/　${recorder.impact?'撞桩':'冲线'}回放</span><div class="grow"></div><b id="replayMeter"></b>${hit('cameraReplay','photo','切换回放视角')}</div>
  <div class="replay-bottom row">${hit('playReplay','pause','播放或暂停')}<input type="range" min="0" max="${this.last}" step=".01" id="scrub" value="0" aria-label="回放进度">${btn('rateReplay','×'+this.rate,'mini')}</div></div>`
  this.scrub=root.querySelector('#scrub')
  this.scrub.oninput=()=>{this.pause();this.cursor=+this.scrub.value}
  this.toggle=root.querySelector('[data-do=playReplay]')
  this.text=root.querySelector('#replayMeter')
 }
 pause(){this.audio.idle();this.play=false;this.toggle.innerHTML=icon('play')}
 action(k){
  if(k==='playReplay'){
   if(this.play)this.pause()
   else{if(this.cursor>=this.last)this.cursor=0;this.play=true;this.toggle.innerHTML=icon('pause')}
  }else if(k==='rateReplay'){
   this.rate=this.rate>=1?.2:this.rate<.35?.35:this.rate<.65?.65:1
   this.root.querySelector('[data-do=rateReplay]').textContent='×'+this.rate
  }else if(k==='cameraReplay')this.cam=({3:0,0:1,1:2,2:3})[this.cam]
 }
 update(dt,world,car){
  if(this.play){
   this.cursor=min(this.last,this.cursor+dt*60*this.rate)
   if(this.cursor===this.last)this.pause()
   this.scrub.value=this.cursor
  }
  const a=pose(this.frames,this.cursor)
  if(a.hits>this.hit&&this.play)this.audio.hit()
  this.hit=a.hits
  if(this.play)this.audio.drive(a)
  this.text.textContent=Math.round(a.speed*3.6)+' km/h　·　+'+a.pen.toFixed(2)+' s'
  world.update(a,car,this.cam,false,1,innerWidth/innerHeight)
  if(this.cam===3){
   let cam=world.camera
   const hit=!!this.at
   let swing=this.cursor/max(1,this.last),side=this.side,dist=hit?3.78:4.1
   let az=a.h+side*(hit?mix(1.09,2.16,swing):mix(-.73,1.19,swing))
   let lead=hit?.28:0
   cam.position.set(a.x+sin(az)*dist,hit?1.18:.92+1.3*swing,a.z-cos(az)*dist)
   cam.lookAt(a.x+sin(a.h)*lead+.29*side*cos(a.h),.398,a.z-cos(a.h)*lead+.29*side*sin(a.h))
   cam.fov=hit?45:38;cam.updateProjectionMatrix()
  }
 }
}
