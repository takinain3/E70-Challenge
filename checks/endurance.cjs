// In a fresh, isolated browser only. Seed a legacy record with the old 20-lap
// format, then check practice, recovery, replay, driver change and import.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
;(async()=>{const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const width=844,height=390,key='xj-e70-3d-26.1'
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1.7,isMobile:true,hasTouch:true,offline:true})
 let errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,140))})
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 p.setDefaultTimeout(13000)
 const prev={parts:[0,0,0,0,0,0,0],preset:[2,2,2,2,2,2,2],static:[45.25,57.62,73.46],e:0,driver:1,quality:1,
  records:[null,null,null,{e:3,t:1500,raw:1500,dnf:'',mode:'运动辅助',setup:Array(7).fill(0),calibration:'26.2',pts:250,speed:200,eco:50,hits:0,oc:0,net:4.23,pen:0,laps:Array(20).fill(75)}]}
 await p.addInitScript(([key,seed])=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed))},[key,prev])
 await p.goto(pathToFileURL(process.cwd()+'/dist/debug.html').href)
 const shot=async n=>{await p.waitForTimeout(340);await p.screenshot({path:'checks/test-'+n+'.jpg',quality:92,scale:'css'})}
 const tap=(s)=>p.locator('[data-do="'+s+'"]').last().tap()
 const main=async()=>{await p.waitForFunction(()=>!!window.game);await p.addScriptTag({path:'checks/virtualThumb.cjs'})}
 await main()
 const state=()=>p.evaluate(()=>game.state)
 assert.equal((await state()).e,0)
 assert.deepEqual((await state()).records[3],prev.records[3])
 await tap('course');await tap('run:1')
 await p.waitForFunction(()=>game.session?.ready>0)
 const active=()=>p.evaluate(()=>[game.session.t.laps,game.session.trimming,game.session.auto,game.state.driver])
 assert.deepEqual(await active(),[1,true,false,1])
 await tap('paceAssist');assert.deepEqual(await active(),[1,false,false,1])
 await tap('paceAssist');assert.deepEqual(await active(),[1,true,false,1])
 await p.setViewportSize({width:height,height:width})
 await p.waitForFunction(()=>game.session.paused)
 await p.setViewportSize({width,height});await tap('resume')
 // Fast-forward rendering while still going through the actual touch handlers.
 const run=async()=>p.evaluate(()=>{
  const r=game.session,s=r.sim,pad=r.h.steer,gas=r.h.gas,hand=tester({noise:.5})
  const b=pad.getBoundingClientRect(),g=gas.getBoundingClientRect()
  const send=(el,event,id,x,y)=>el.dispatchEvent(new PointerEvent(event,{pointerType:'touch',pointerId:id,clientX:x,clientY:y,bubbles:true}))
  const x=b.left+.45*b.width,y=b.top+.55*b.height
  send(pad,'pointerdown',111,x,y);send(gas,'pointerdown',112,g.left+.5*g.width,g.top+.5*g.height)
  let i=0
  while(!r.ended&&!r.paused&&i++<5500){
   const a=hand(s,1/30,.175*innerHeight)
   send(pad,'pointermove',111,x+a,y)
   r.tick(1/30)
  }
  return [r.ended,s.time,s.pen,s.gateCount,s.laps.length,s.sectors.length]
 })
 const first=await run()
 console.log('Practice',first)
 assert.ok(first[0]&&first[1]>108&&first[1]<130)
 assert.deepEqual(first.slice(2),[0,12,1,1])
 await shot('one-lap')
 const pb=(await state()).practice[1]
 assert.equal(pb.time,+first[1].toFixed(3));assert.deepEqual((await state()).records[3],prev.records[3])
 await tap('replay');await tap('cameraReplay');await tap('endReplay');await tap('again')
 await p.waitForFunction(()=>game.session?.ready>0);assert.deepEqual(await active(),[1,true,false,1])
 const collided=await p.evaluate(()=>{
  const r=game.session,a=r.sim
  r.keys.gas=1
  while(!a.hits&&!a.done&&a.elapsed<10)r.tick(.05)
  let hit=[a.hits,a.pen,r.reel.impact?.length||0]
  for(let j=0;j<75;j++)r.tick(1/30)
  return [hit,a.struck.size,[...a.struck.values()].map(c=>c.tilt)]
 })
 console.log('Cone impacts',collided)
 assert.equal(collided[0][1],2);assert.ok(collided[2].some(q=>q>1))
 await tap('pause');await tap('exit');await tap('course');await tap('run:7')
 await p.waitForFunction(()=>game.session?.ready>0)
 assert.deepEqual(await active(),[7,true,false,1])
 await tap('ai');await p.waitForFunction(()=>game.session.auto)
 const seven=await p.evaluate(()=>{
  const r=game.session;r.rate=32;let j=0
  while(!r.ended&&j++<340)r.tick(.1)
  return [r.sim.laps.length,r.sim.hits,r.sim.dnf,r.sim.sectors.length,r.sim.pit]
 })
 assert.deepEqual(seven,[7,0,'',7,false]);assert.deepEqual((await state()).practice[1],pb)
 await shot('seven-lap');await tap('courseBack');await tap('run:0')
 await p.waitForFunction(()=>game.session?.ready>0)
 assert.deepEqual(await active(),[16,false,false,1])
 const pit=await p.evaluate(()=>{
  const r=game.session,a=r.sim
  r.keys.gas=1;game.state.driver=2
  let n=0
  while(!a.pit&&!r.ended&&n++<10000)r.tick(.1)
  return [a.laps.length,a.pit,a.sectors.length,a.time]
 })
 assert.deepEqual(pit.slice(0,3),[8,true,8]);await shot('handover')
 assert.equal(await p.evaluate(()=>game.session.sim.time),pit[3]);await tap('resume')
 await p.evaluate(()=>{
  let r=game.session;r.keys.gas=1
  let n=0
  while(!r.ended&&n++<10000)r.tick(.1)
 })
 const final=(await state()).records[3]
 assert.ok(!final.dnf&&final.totalLaps===16&&final.laps.length===16&&final.pen===0)
 await shot('sixteen-lap');await tap('exit')
 await p.reload();await main()
 assert.deepEqual((await state()).practice[1],pb);assert.deepEqual((await state()).records[3],final)
 await tap('tab:3');await p.locator('#loadFile').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,state:prev}))})
 await p.waitForFunction(()=>game.state.records[3]?.calibration==='26.2')
 const fromFile=await state()
 assert.equal(fromFile.records[3].totalLaps,20);assert.equal(fromFile.records[3].pts,250)
 assert.deepEqual(fromFile.preset,prev.preset)
 assert.deepEqual(errors,[])
 console.log('Legacy save / study PB / seven-lap isolation / relay / 16 laps / import OK')
}finally{await b.close()}})()
