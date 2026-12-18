// Same browser math runtime as gameplay, without real-time drawing.
import {Sim,DT} from '../src/physics.js'
import {makeTrack} from '../src/track.js'
import {config,outcome} from '../src/season.js'
const tracks=[0,1,2,3].map(makeTrack),auto={auto:true}
self.onmessage=({data})=>{
 const {start,step}=data
 for(let id=start;id<2187;id+=step){
  const setup=id.toString(3).padStart(7,'0').split('').map(Number),v=config(setup)
  const raw=[],speed=[]
  let d
  for(let track of tracks){
   const a=new Sim(track,v)
   while(!a.done&&a.elapsed<2150)a.tick(DT,auto)
   const r=outcome(track.e,a,setup,'托管')
   raw.push(a.done&&!r.dnf?Math.round(r.t*1000):-1)
   speed.push(Math.round(r.speed*100))
   if(track.e===3)d=[Math.round(r.net*10000),...speed,Math.round(r.eco*100),
    Math.round(a.maxTemp*10),Math.round(a.rec*10000),Math.round(a.pduWh*1000),Math.round(a.laps[1]*1000),
    Math.round(a.laps.at(-1)*1000),Math.round(a.wear*1000)]
  }
  self.postMessage({id,row:[...raw,...d]})
 }
 self.postMessage({done:true})
}
