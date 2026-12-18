import assert from 'node:assert/strict'
import {Sim,DT} from '../src/physics.js'
import {makeTrack} from '../src/track.js'
import {config} from '../src/season.js'
import {shape,trimPedals,reach} from '../src/thumb.js'
import tester from './virtualThumb.cjs'
const t=makeTrack(3,{practice:1})
function run(setup,opts={},hz=30){
 const a=new Sim(t,config(setup.split('').map(Number)))
 const steer=tester(opts),span=reach(390,1)
 let maxerr=0,badAt=0,maxG=0,steps=0,input=0,flips=0
 while(!a.done&&a.elapsed<180){
  if(steps++%(120/hz)===0){
   const px=steer(a,1/hz,span),prev=input
   input=shape(px,span)
   if(prev*input<0)flips++
  }
  const pedals=trimPedals(a,1,0)
  a.tick(DT,{...pedals,steer:input,assist:1})
  if(Math.abs(a.err)>maxerr){maxerr=Math.abs(a.err);badAt=a.s}
  maxG=Math.max(maxG,Math.abs(a.ay)/9.81)
 }
 return [setup,hz,JSON.stringify(opts),a.dnf||'OK',+a.time.toFixed(3),a.hits,a.offCount,+maxerr.toFixed(3),+badAt.toFixed(2),+maxG.toFixed(2),flips]
}
let tests=[]
for(let delay of [0,.036,.067,.093,.126,.16]){
 for(let lead of [.355,.43,.488]){
  const r=run('0000000',{lead,delay,noise:.96})
  assert.ok(r[3]==='OK'&&r[4]>100&&r[4]<130&&r[5]===0&&r[6]===0&&r[7]<1.3)
  tests.push(r)
 }
}
console.log(tests.length,'virtual thumb runs at 30 Hz and 0–160 ms requested latency; largest offset',Math.max(...tests.map(q=>q[7])),'m')
