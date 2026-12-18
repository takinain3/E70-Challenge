import assert from 'node:assert/strict'
import {Sim,DT} from '../src/physics.js'
import {points,efficiency,config,ranking,outcome,createState,addScore,caps,fastest} from '../src/season.js'
import {makeTrack,LAP,offset} from '../src/track.js'
const courses=[0,1,2,3].map(makeTrack)
const stock=Array(7).fill(0),top=Array(7).fill(2)
for(let i=0;i<4;i++){
 assert.equal(points(i,fastest[i]),caps[i])
 assert.equal(points(i,1e4),[3.5,2.5,7.5,50][i])
 assert.equal(points(i,fastest[i]*.8),caps[i])
}
assert.equal(points(0,3.75),71)
assert.equal(efficiency(1483.235,2.559),100);assert.equal(efficiency(1950,2.559),0)
assert.equal(config(stock).kg,335)
const s=createState()
assert.equal(ranking(s).total,176.33)
s.records[0]={pts:150}
assert.equal(ranking(s).rank,32)
const cars=[stock,top,[1,0,0,0,0,0,0],[2,0,0,0,0,0,0],[2,2,2,2,1,1,2],[0,1,1,2,0,1,0]]
for(let load of cars){
 let results=[]
 for(let i of [0,1,2,3]){
  let t=courses[i],sim=new Sim(t,config(load)),lim=250000
  while(!sim.done&&lim-->0)sim.tick(DT,{auto:true})
  assert.ok(sim.done)
  if(load===stock||load===top){
   assert.ok(!sim.dnf);assert.equal(sim.hits,0);assert.equal(sim.laps.length,[1,4,1,16][i])
  }
  const r=outcome(i,sim,load,'托管')
  if(i===1)assert.equal(r.raw,(sim.laps[1]+sim.laps[3])/2)
  results.push([r.t,r.pen,r.pts,r.dnf||'OK'].join('/'))
 }
 console.log(load.join(''),results.join(' | '))
}
for(let i of [0,1,2,3]){
 const t=courses[i],sim=new Sim(t,config(stock))
 // At each gate, collide the front wing once and leave the cone in contact for multiple frames.
 let c=t.cones.find(p=>p.side===1&&p.dist>6&&p.dist<12)
 assert.ok(c)
 const p=t.path(c.dist)
 sim.x=c.x-.6*Math.cos(p.h)-1.42*Math.sin(p.h)
 sim.z=c.z-.6*Math.sin(p.h)+1.42*Math.cos(p.h)
 sim.h=p.h;sim.speed=11
 for(let j=0;j<40;j++){sim.checkCones(DT,Math.sin(p.h),Math.cos(p.h));sim.moveCones(DT)}
 assert.equal(sim.hits,1);assert.equal(sim.pen,i===1?.25:2)
 assert.ok(sim.struck.get(c.id).tilt>1)
 assert.notEqual(sim.struck.get(c.id).x,c.x)
}
const pit=new Sim(courses[3],config(stock))
pit.laps=Array(7).fill(75);pit.timer=true;pit.time=750;pit.place(10998.42);pit.speed=9
pit.tick(DT,{gas:1,assist:2});assert.ok(pit.pit)
const time=pit.time
for(let j=0;j<180;j++)pit.tick(DT,{gas:1,assist:2})
assert.equal(pit.time,time)
pit.stop('测试退赛');assert.equal(outcome(3,pit,stock,'手动').pts,10)
for(let e of [1,2,3]){
 let sim=new Sim(courses[e],config(stock)),lim=235000
 while(!sim.done&&lim-->0){
  if(sim.pit)sim.pit=false
  sim.tick(DT,{gas:1,steer:0,assist:2})
 }
 console.log('guided pedal',e,sim.done,sim.laps.length,sim.dnf,sim.pen,sim.time,sim.net)
}
console.log('OK')

// Egress mini-game has one valid interval, wholly inside 5 s including dismount animation.
import {LIMIT,EXIT_MS,HALF,PERFECT,judge,newTarget,validBest} from '../src/egressTiming.js'
for(const t of [newTarget(()=>0),newTarget(()=>.5),newTarget(()=>1)]){
 assert.ok(t>HALF&&t+HALF+EXIT_MS<LIMIT)
 for(let ms=0;ms<=LIMIT+1;ms++){
  const v=judge(ms,t)
  assert.equal(!!v.landed,Math.abs(ms-t)<=HALF)
  assert.equal(v.kind==='perfect',Math.abs(ms-t)<=PERFECT)
  if(v.landed)assert.ok(v.landed<=LIMIT&&v.landed===ms+EXIT_MS)
 }
 assert.equal(judge(t-HALF-1,t).kind,'early')
 assert.equal(judge(t+HALF+1,t).kind,'late')
 assert.equal(judge(LIMIT,t).kind,'timeout')
}
assert.equal(validBest({time:6000,error:0}),null)
assert.equal(validBest({time:4000,error:HALF+1}),null)
console.log('Egress timing bounds OK')
import './upgrade.js'
import './handling.js'
import './driveLap.js'
