import {parentPort,workerData} from 'node:worker_threads'
import {Sim,DT} from '../src/physics.js'
import {makeTrack} from '../src/track.js'
import {config,outcome} from '../src/season.js'
import {E70} from '../src/vehicle.js'
const tracks=[0,1,2,3].map(makeTrack),auto={auto:true},rows=[]
for(let id=workerData.start;id<2187;id+=workerData.step){
 const setup=id.toString(3).padStart(7,'0').split('').map(Number)
 const spec=config(setup),results=[],penalty=[],dnf=[],stats=[]
 for(const t of tracks){
  let a=new Sim(t,spec)
  let maxErr=0,maxResidual=0
  while(!a.done&&a.elapsed<2150){
   a.tick(DT,auto)
   maxResidual=Math.max(maxResidual,Math.abs(a.power-a.dcBusPower-a.pduHeat))
   if(a.frontDrive<-1e-6||a.rearDrive<-1e-6||a.frontDrive>spec.frontForce+.001||a.rearDrive>spec.rearForce+.001||a.power< -spec.regen-.001||a.pduHeat<0||maxResidual>1e-4)throw Error('Power balance: '+id+' event '+t.e)
   maxErr=Math.max(maxErr,Math.abs(a.err))
  }
  if(!a.done||!Number.isFinite(a.time+a.used+a.rec+a.temp+a.rollDeg+a.frontDrive+a.speed+a.maxPower)||a.maxPower>E70.watts+.001||a.maxBatteryCurrent>E70.amps||a.used<a.rec||a.rec<0||a.pduWh<0||a.wear<0||a.wear>1)throw Error('Invalid physics at '+id+', event '+t.e)
  const r=outcome(t.e,a,setup,'托管')
  if(!Number.isFinite(r.pts)||r.pts<0||r.pts>[75,50,150,400][t.e])throw Error('Invalid score '+id)
  if(!a.dnf&&r.laps.length!==[1,4,1,16][t.e])throw Error('Missing lap '+id)
  results.push(r);dnf.push(r.dnf);penalty.push(r.pen)
  stats.push({peak:a.maxPower,maxResidual,maxErr,temperature:a.maxTemp,wear:a.wear,draw:a.used,recovered:a.rec,pduWh:a.pduWh})
 }
 let end=results[3],data=stats[3]
 rows.push({id,setup,penalty,dnf,peak:Math.max(...stats.map(x=>x.peak)),maxResidual:Math.max(...stats.map(x=>x.maxResidual)),maxErr:Math.max(...stats.map(x=>x.maxErr)),
   data:[...results.map(r=>r.dnf?-1:Math.round(r.t*1000)),Math.round(end.net*10000),...results.map(r=>Math.round(r.speed*100)),Math.round(end.eco*100),
     Math.round(data.temperature*10),Math.round(data.recovered*10000),Math.round(data.pduWh*1000),Math.round(end.laps[1]*1000),Math.round(end.laps.at(-1)*1000),Math.round(data.wear*1000)]})
 if(rows.length===12)parentPort.postMessage(rows.splice(0))
}
if(rows.length)parentPort.postMessage(rows)
