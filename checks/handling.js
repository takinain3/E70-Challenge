import assert from 'node:assert/strict'
import {Sim,DT} from '../src/physics.js'
import {config,outcome,addScore,createState,validPractice} from '../src/season.js'
import {savePractice} from '../src/endurance.js'
import {makeTrack,STUDY_LAP} from '../src/track.js'
import {reach,shape} from '../src/thumb.js'
const spec=config([0,0,0,0,0,0,0]),training=makeTrack(3,{practice:1}),longRun=makeTrack(3,{practice:7}),season=makeTrack(3)
const near=(a,b,d=.00001)=>assert.ok(Math.abs(a-b)<d,a+' != '+b)
const flat=makeTrack(0)
flat.half=500;flat.bins.clear();flat.end=1000;flat.L=1000
const open=(kmh=60,v=spec)=>{let a=new Sim(flat,v);a.place(0);a.speed=kmh/3.6;a.timer=true;return a}
for(let j of [0,1,2])for(let h of [320,360,375,393,412,768]){
 let range=reach(h,j),prev=0
 for(let d=0;d<=range*1.1;d+=.25){
  const x=shape(d,range);near(x,-shape(-d,range));assert.ok(x>=prev&&x<=1);prev=x
 }
 assert.equal(shape(0,range),0);assert.equal(shape(range,range),1)
}
for(let speed of [28,60,90,118]){
 const run=(side)=>{
  let a=open(speed),maxAy=0,maxYaw=0,at=0
  for(let i=0;i<180;i++){
   a.tick(DT,{steer:i<36?side:0,assist:1})
   maxAy=Math.max(maxAy,Math.abs(a.ay/9.81));maxYaw=Math.max(maxYaw,Math.abs(a.yaw))
   if(i===35)at=a.steer
   if(i===59)assert.ok(Math.abs(a.steer)<Math.max(.006,Math.abs(at)*.08))
   assert.ok(a.wheels.every(x=>x.usage<=1.0001))
  }
  return [a.x,a.h,a.yaw,a.side,maxAy,maxYaw]
 }
 const tiny=run(shape(12,reach(390,1))),opposite=run(-shape(12,reach(390,1))),full=run(1)
 for(let j=0;j<4;j++)near(tiny[j],-opposite[j],.0004)
 assert.ok(Math.abs(tiny[1])<.064&&Math.abs(tiny[0])<.9)
 assert.ok(full[4]>tiny[4]&&Math.abs(full[1])<.85&&Math.abs(full[2])<.02)
 let b=open(speed),time=0
 while(b.speed>0&&time<6){b.tick(DT,{steer:0,assist:1,brake:1});time+=DT}
 assert.ok(time<speed/3.6/8.6&&b.speed===0&&Math.abs(b.yaw)<1e-6)
 console.log(speed+' km/h · 12px x 300ms',+(tiny[1]*180/Math.PI).toFixed(2),'deg · max steer',+full[4].toFixed(2),'g · stop',+b.s.toFixed(2),'m')
}
const curved=makeTrack(2)
let test=new Sim(curved,spec);test.place(52);test.speed=9;test.timer=true
for(let i=0;i<20;i++)test.tick(DT,{steer:0,gas:.1,assist:1})
near(test.steer,0);near(test.yaw,0);assert.ok(Math.abs(test.ahead)>.01)
let auto=new Sim(curved,spec);auto.place(52);auto.speed=9;auto.timer=true
for(let i=0;i<20;i++)auto.tick(DT,{steer:0,gas:.1,assist:2})
assert.ok(Math.abs(auto.steer)>.01)
assert.equal(training.L,1408);assert.equal(longRun.L,STUDY_LAP);assert.equal(season.L*season.laps,22000)
assert.equal(season.L*season.swap,11000)
const state=createState()
for(const t of [training,longRun,season]){
 assert.equal(t.stations.length,3);assert.equal(t.apex.length,12)
 const a=new Sim(t,spec);let loads=0
 while(!a.done&&a.elapsed<1980){
  a.tick(DT,{auto:true})
  if(a.gripUse>1.00005)loads++
 }
 assert.equal(a.hits,0);assert.equal(a.pen,0);assert.equal(a.dnf,'');assert.equal(a.gateCount,t.laps*12);assert.equal(a.missed,0)
 assert.equal(loads,0);assert.equal(a.laps.length,t.laps)
 for(let j=0;j<t.laps;j++){
  assert.equal(a.sectors[j].length,4);near(a.sectors[j].reduce((x,y)=>x+y,0),a.laps[j])
 }
 const rec=outcome(3,a,state.parts,'托管')
 if(t.practice){
  assert.equal(rec.pts,0);assert.equal(addScore(state,rec),false);assert.equal(state.records[3],null)
  assert.equal(savePractice(state,rec),false)
  const demo={...rec,mode:'拇指转向'}
  assert.equal(savePractice(state,demo),true);assert.equal(savePractice(state,demo),false)
  assert.equal(validPractice(state.practice)[t.practice].time,rec.t)
 }else assert.equal(addScore(state,rec),true)
 console.log(t.laps,'laps',a.gateCount,'route checks;',a.sectors.length*4,'splits',rec.t,'s')
}
console.log('OK steering symmetry, pedal release, off-line grip, timing, practice isolation')
