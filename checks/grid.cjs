// Run every selectable build through the same 120 Hz model used in the browser.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {Worker}=require('node:worker_threads'),{once}=require('node:events')
const vendor=fs.existsSync('node_modules/esbuild')?path.resolve('node_modules'):process.env.E70_MODULES
const code=require(path.join(vendor,'esbuild')).buildSync({entryPoints:['checks/grid-worker.js'],bundle:true,platform:'node',write:false}).outputFiles[0].text
const threads=Math.min(Math.max(1,os.availableParallelism()-2),Number(process.env.GRID_JOBS)||6)
let results=[],progress=0
const start=Date.now()
console.log(threads,'workers')
;(async()=>{
 await Promise.all(Array.from({length:threads},async (_,start)=>{
  let worker=new Worker(code,{eval:true,workerData:{start,step:threads}})
  worker.on('message',rows=>{
   for(let r of rows){
    results[r.id]=r;progress++
    if(progress%300===0)console.log(progress+'/2187')
   }
  })
  const [status]=await once(worker,'exit')
  if(status)throw Error('Simulation failed')
 }))
 if(progress!==2187||results.length!==2187||!results.every((r,i)=>r.id===i))throw Error('Incomplete grid')
 const issues=results.filter(r=>r.penalty.some(Boolean)||r.dnf.some(Boolean))
 const report={count:progress,events:progress*4,fail:results.filter(r=>r.dnf.some(Boolean)).length,contacts:issues.length,
  maxPower:Math.max(...results.map(r=>r.peak)),maxPowerResidual:Math.max(...results.map(r=>r.maxResidual)),maxOffset:Math.max(...results.map(r=>r.maxErr))}
 report.modelHash=require('./modelHash.cjs')()
 console.log('seconds',(Date.now()-start)/1000,report,'issues',issues.slice(0,4))
 fs.writeFileSync('checks/grid-run.json',JSON.stringify({report,results}))
 if(issues.length)throw Error('Check off-track or DNF conditions before publishing.')
 fs.writeFileSync('src/grid.json',JSON.stringify({report,rows:results.map(r=>r.data)}))
})()
