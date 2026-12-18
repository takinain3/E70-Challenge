const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const errors=[]
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1.4,offline:true})
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360))})
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 p.setDefaultTimeout(14000)
 await p.goto(pathToFileURL(process.argv[2]||process.cwd()+'/dist/debug.html').href)
 const tap=async k=>p.locator('[data-do="'+k+'"]').last().tap()
 const snap=async n=>{await p.waitForTimeout(430);await p.screenshot({path:'checks/shop-'+n+'.jpg',scale:'css',quality:96})}
 const check=async()=>{
  const out=await p.evaluate(()=>[...document.querySelectorAll('.part-list button,.garage-side,#popup .compare thead button,.stats-grid,.garage-actions,.stage-foot,nav button,.garage-foot')].filter(x=>x.scrollWidth>x.clientWidth+2||x.scrollHeight>x.clientHeight+2||x.getBoundingClientRect().right>innerWidth+1||x.getBoundingClientRect().bottom>innerHeight+1).map(x=>x.innerText.slice(0,40)))
  if(out.length)errors.push(out)
 }
 await p.locator('[data-do="tab:1"]').waitFor()
 await snap('home')
 await tap('tab:1')
 for(let j=0;j<7;j++){
  await tap('part:'+j)
  if(j===0||j===1||j===5)await snap('tab'+j)
  await check();await tap('compare')
  await check()
  if(j===0||j===5)await snap('compare'+j)
  await tap('testFit:2')
  assert.equal(await p.locator('th.pick button').getAttribute('aria-pressed'),'true')
  await tap('dismiss')
  await check()
 }
 await tap('saveSetup');await tap('method');await snap('evidence')
 await tap('compare');await snap('finalcompare')
 await tap('dismiss')
 for(let size of [[667,375],[1024,768],[1366,768],[932,430]]){
  await p.setViewportSize({width:size[0],height:size[1]});await tap('part:2');await snap('ctrl'+size[0]);await check()
 }
 await tap('stock')
 await tap('tab:0')
 assert.match(await p.locator('.stage-foot').innerText(),/255/)
 await tap('event:0');await tap('start:auto');await p.locator('[data-do="faster"]').waitFor()
 await tap('faster');await p.locator('.result-top').waitFor()
 const r=await p.evaluate(()=>JSON.parse(localStorage.getItem('xj-e70-3d-26.1')).records[0])
 console.log('Live performance',r)
 await snap('results')
 assert.ok(Math.abs(r.t-4.470)<.06)
 assert.ok(r.peakKW<=80)
 await tap('exit')
 await tap('tab:1');await tap('loadSetup');await tap('part:0')
 await snap('loaded');await check()
 console.log('Errors including layout',errors)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
