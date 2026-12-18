const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const vendor=fs.existsSync('node_modules/esbuild')?path.resolve('node_modules'):process.env.E70_MODULES
const code=require(path.join(vendor,'esbuild')).buildSync({entryPoints:['checks/browser-grid.js'],bundle:true,write:false,minify:true,format:'iife',target:'es2020'}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const page=await b.newPage({offline:true})
 page.on('console',m=>console.log(m.text()))
 const rows=await page.evaluate(async({code,step})=>{
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  let a=[],count=0
  await Promise.all(Array.from({length:step},(_,start)=>new Promise((resolve,reject)=>{
   let w=new Worker(url)
   w.onerror=e=>reject(Error(e.message))
   w.onmessage=({data})=>{
    if(data.done){w.terminate();resolve();return}
    a[data.id]=data.row;if(++count%300===0)console.log(count+' / 2187')
   }
   w.postMessage({start,step})
  })))
  URL.revokeObjectURL(url)
  return a
 },{code,step:Number(process.env.GRID_JOBS)||5})
 const expected=require('../src/grid.json').rows
 const diff=expected.map((v,i)=>({i,v,w:rows[i]})).filter(({v,w})=>String(v)!==String(w))
 console.log('Cross-runtime comparisons:',rows.length,'mismatches:',diff.length,diff.slice(0,4))
 assert.equal(diff.length,0)
 }finally{await b.close()}
})()
