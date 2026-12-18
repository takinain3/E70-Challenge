import assert from 'node:assert/strict'
import {E70,config,gripAt,capacity,axleLoads,powertrain,rpm,blankKg,version,calibrationFor,currentRecord,front,triple,quad} from '../src/vehicle.js'
import table from '../src/grid.json'
import {Sim,DT} from '../src/physics.js'
import {makeTrack} from '../src/track.js'
import {outcome} from '../src/season.js'
const base=[0,0,0,0,0,0,0], close=(a,b,d=1e-6)=>assert.ok(Math.abs(a-b)<=d,a+' != '+b)
const v=config(base)
close(v.kg,335);close(v.mass,255);close(v.lf+v.lr,1.56);close(v.frontShare,.45)
close(1/rpm(1)*3.6,.019132299260361845,1e-8)
close(blankKg,70837*4*8.98e-6)
assert.equal(table.rows.length,3**7)
for(let id=0;id<table.rows.length;id++){
 const set=id.toString(3).padStart(7,'0').split('').map(Number),s=config(set),r=table.rows[id]
 // Compare all three drive choices at the exact same trim, with the driver separate.
 const twin=config([0,...set.slice(1)])
 const expectedDelta=[0,5,-20][set[0]]
 close(s.mass,twin.mass+expectedDelta)
 close(s.motorKg,expectedDelta)
 close(s.kg,s.mass+80)
 assert.ok(s.mass>=218&&s.mass<270)
 assert.deepEqual([s.frontCount,s.rearCount],[[0,2],[2,1],[2,2]][set[0]])
 close(s.battery,7.1)
 assert.ok(currentRecord({setup:set,calibration:calibrationFor(set)}))
 assert.equal(currentRecord({setup:set,calibration:version}),set[0]===0)
 if(set.slice(1).every(x=>x===0)){
  close(s.bareFrontShare,[.45,.44,.49][set[0]])
  close(s.frontForce,s.frontCount*front.peak*front.ratio*front.gear/E70.radius)
 }
 close(s.inertiaMass,13+(s.rearCount*s.rearUnit.inertia*s.rearUnit.ratio**2+s.frontCount*front.inertia*front.ratio**2)/E70.radius**2)
 assert.ok(s.frontShare>.42&&s.frontShare<.50)
 close(s.lf+s.lr,E70.wheelbase)
 const [d,p,c,f,w,t,h]=set
 // Tyre compound, temperature and wear are the only inputs to bench mu.
 close(s.grip,config([0,0,0,0,0,t,0]).grip)
 assert.ok(s.grip<=s.rubber.mu)
 close(s.pduLoss,(80000/444.6)**2*s.pduR)
 if(!d)close(s.frontForce,0)
 assert.ok(r.length===16&&r.every(Number.isFinite))
 assert.ok(r.slice(0,4).every(n=>n>0))
 assert.ok(r[4]/10000-.1*r[11]/10000<=E70.energy+.0001)
 const sample={ax:0,ay:0,temp:28,wear:0,err:0,t:{half:2.45},rollDeg:0,rollRate:0,frontDuty:0}
 axleLoads(sample,s,0,DT)
 close(sample.loadN,s.kg*9.81);close(sample.capFL,sample.capFR)
 axleLoads(sample,s,60/3.6,DT)
 close(sample.down,s.down60);close(sample.drag,s.drag60)
 axleLoads(sample,s,120/3.6,DT)
 close(sample.down,4*s.down60);close(sample.drag,4*s.drag60)
 for(const u of [0,1,7,16,23,31,35]){
  for(const q of [0,.2,.7,1]){
   powertrain(sample,s,u,q,6200,5500,q?0:3600,DT)
   assert.ok(sample.power<=80000&&sample.power>=-s.regen)
   assert.ok(sample.pduHeat>=0)
   close(sample.power-sample.pduHeat,sample.dcBusPower,1e-5)
   if(q===0)close(sample.longForce,0)
   if(!d)close(sample.frontDrive,0)
   if(q)assert.ok(u*sample.longForce<=sample.power+1e-6)
   if(u===0)assert.ok(sample.power>=0)
  }
 }
}
// Check rear differential torque bias, front-only independent yaw on the
// triple, and independent rear-vector authority on the four-motor package.
const tri=config([1,0,0,0,0,0,0]),four=config([2,0,0,0,0,0,0])
const state={frontDuty:0,capFL:2200,capFR:2200,capRL:2100,capRR:2100}
powertrain(state,tri,4,1,0,4200,0,DT,200)
assert.ok(state.rearDrive<=(1+triple.biasRatio)*200)
close(state.vectorBudget,0)
powertrain(state,tri,4,.4,4000,0,0,DT)
assert.ok(state.frontDrive>0&&state.vectorBudget>0)
powertrain(state,four,4,.4,0,4200,0,DT,200)
assert.ok(state.rearDrive>0&&state.vectorBudget>0)
const cool={...state,frontDuty:0,rearDuty:0}
powertrain(cool,four,8,1,1e4,1e4,0,DT)
const initialF=cool.frontDrive,initialR=cool.rearDrive
for(let i=0;i<260;i++)powertrain(cool,four,8,1,1e4,1e4,0,DT)
assert.ok(cool.frontDrive<initialF&&cool.rearDrive<initialR)
assert.ok(capacity(1200,1.35)+capacity(400,1.35)<2*capacity(800,1.35))
const soft=config([0,0,0,0,0,2,0]).rubber
assert.ok(gripAt(soft,43)>gripAt(soft,75))
assert.ok(gripAt(soft,43)>gripAt(soft,43,.5))
assert.ok(config([0,0,0,0,2,0,0]).down60>v.down60)
assert.ok(config([0,0,0,0,2,0,0]).drag60>v.drag60)
assert.ok(config([0,0,0,0,1,0,0]).drag60<v.drag60)
assert.ok(config([0,0,0,2,0,0,0]).mass<v.mass)
assert.ok(config([0,0,0,2,0,0,0]).rollK>v.rollK)
assert.ok(config([0,1,0,0,0,0,0]).pduLoss<v.pduLoss)
assert.ok(config([0,2,0,0,0,0,0]).mass<config([0,1,0,0,0,0,0]).mass)
const targets=[4470,5485,69674]
for(let i=0;i<3;i++)assert.ok(Math.abs(table.rows[0][i]/targets[i]-1)<.015)
const tracks=[0,1,2,3].map(makeTrack)
for(let id of [0,729,1458,2186,1580,934,553]){
 let p=id.toString(3).padStart(7,'0').split('').map(Number),record=table.rows[id]
 for(let t of tracks){
  let a=new Sim(t,config(p))
  while(!a.done&&a.elapsed<2150)a.tick(DT,{auto:true})
  const result=outcome(t.e,a,p,'托管')
  assert.equal(result.calibration,calibrationFor(p))
  assert.equal(result.dnf,'')
  assert.equal(Math.round(result.t*1000),record[t.e])
  assert.equal(Math.round(result.speed*100),record[5+t.e])
  if(t.e===3){
   close(result.net,record[4]/1e4,.000051)
   assert.equal(Math.round(result.eco*100),record[9])
  }
 }
}
console.log('Upgrade physics and in-game comparison verified for version',version)
