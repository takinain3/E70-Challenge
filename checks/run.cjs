const path=require('node:path'),fs=require('node:fs')
let vendor=path.resolve('node_modules')
if(!fs.existsSync(path.join(vendor,'esbuild')))vendor=process.env.E70_MODULES
const bundle=require(path.join(vendor,'esbuild')).buildSync({
  entryPoints:['checks/scoring.js'],bundle:true,platform:'node',write:false
})
new Function('require',bundle.outputFiles[0].text)(require)
