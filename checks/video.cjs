const {chromium}=require('playwright'),fs=require('fs'),{pathToFileURL}=require('url'),{spawn}=require('child_process'),{once}=require('events')
const now=()=>Date.now()/1000
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 let ff
 try{
  const p=await b.newPage({viewport:{width:864,height:396},hasTouch:true,isMobile:true,deviceScaleFactor:5/3,offline:true})
  p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,340))})
  await p.addInitScript(()=>{
   // Parallel recording bus downstream of the game's actual Web Audio mix.
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dest,...args){
    if(dest instanceof AudioDestinationNode&&!window.audioTap){
     const out=this.context.createMediaStreamDestination()
     connect.call(this,out)
     window.audioTap=new MediaRecorder(out.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000})
     window.audioData=new Promise(resolve=>window.audioTap.ondataavailable=e=>{
      let f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(e.data)
     })
    }
    return connect.call(this,dest,...args)
   }
  })
  const c=await p.context().newCDPSession(p)
  await p.goto(pathToFileURL(process.cwd()+'/dist/debug.html').href)
  const tap=async k=>p.locator('[data-do="'+k+'"]').last().tap({timeout:12000})
  await p.locator('[data-do=photo]').waitFor()
  await p.addScriptTag({path:'checks/virtualThumb.cjs'})
  await tap('options');await tap('set:quality:2');await tap('dismiss')
  await tap('course');await p.waitForTimeout(400)
  await tap('run:1')
  await p.waitForFunction(()=>game.session?.ready>0)
  const gas=await p.locator('#gas').boundingBox({timeout:12000})
  const steer=await p.locator('#steer').boundingBox()
  const finger={x:steer.x+steer.width*.46,y:steer.y+steer.height*.55,id:1}
  const pedal={x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:2}
  const input=(type,travel=0)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{...finger,x:finger.x+travel},pedal]})
  await p.evaluate(()=>{window.move=tester({lead:.37,noise:.52});window.lastTime=-1})
  await input('touchStart')
  ff=spawn(process.env.FFMPEG,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','5','-preset','veryfast','-crf','17','-vf','scale=1440:660:in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','video/live.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  let n=0,frames=0,prev,errors=0
  let start=await p.evaluate(()=>{audioTap.start();return Date.now()/1000})
  c.on('Page.screencastFrame',({metadata,data,sessionId})=>{
   c.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
   if(ff.stdin.writableEnded)return
   let j=Math.min(4900,Math.round(((metadata.timestamp||now())-start)*30))
   if(n>j)return
   let buf=Buffer.from(data,'base64');frames++
   while(n<=j){ff.stdin.write(n===j||!prev?buf:prev);n++}
   prev=buf
  })
  await c.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1440,maxHeight:660,everyNthFrame:1})
  const trial=Number(process.argv[2]||160),cams=[292,630,897,1173]
  let count=0,arr=[],peak=0,lastPx=0,lastS=-1,next=0,progress=0
  while(now()<start+trial){
   const data=await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const r=game.session,a=r.sim
    const state={end:r.ended,time:a.time,s:a.s,err:a.err,hits:a.hits,pen:a.pen,auto:r.auto,assist:r.state.driver,trim:r.trimming}
    if(r.ended||r.ready||a.finished)return resolve(state)
    const dt=Math.max(.005,Math.min(.09,a.elapsed-lastTime))
    state.x=move(a,dt,Math.min(92,Math.max(54,innerHeight*.175)));lastTime=a.elapsed
    state.steer=r.touch.steer
    resolve(state)
   })))
   count++
   if(data.auto||data.assist!==1||!data.trim)throw Error('Unexpected driver change')
   if(data.end){console.log('Result',data);break}
   if(data.x!=null&&Math.abs(lastPx-data.x)>.01){await input('touchMove',data.x);lastPx=data.x}
   if(data.s>cams[next]){await p.keyboard.press('c');next++}
   if(data.s>=progress){console.log('pass',progress,data.time.toFixed(2),data.hits,count,n,frames);progress+=200}
   peak=Math.max(peak,Math.abs(data.err))
   if(data.s!==lastS)arr.push({t:+(now()-start).toFixed(3),...data})
   lastS=data.s
  }
  await input('touchEnd')
  await p.waitForTimeout(trial>130?2050:100)
  fs.writeFileSync('video/data.json',JSON.stringify(arr));console.log('peak',peak,'last',arr.at(-1))
  await c.send('Page.stopScreencast')
  const audio=await p.evaluate(async()=>{audioTap.stop();return await audioData})
  fs.writeFileSync('video/live.webm',Buffer.from(audio,'base64'))
  console.log({n,frames,duration:n/30,gameSeconds:await p.evaluate(()=>game.session.sim.time),audio:audio.length})
  const done=once(ff,'exit');ff.stdin.end();console.log(await done)
 }finally{if(ff&&!ff.stdin.writableEnded)ff.stdin.end();await b.close()}
})()
