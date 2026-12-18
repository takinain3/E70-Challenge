// node build.cjs [--debug]   Offline build. npm i -D esbuild@0.28.1 three@0.187.0
const fs=require('node:fs'),path=require('node:path')
const local=fs.existsSync(path.join(__dirname,'node_modules','three'))
const vendors=local?path.resolve('node_modules'):process.env.E70_MODULES
if(!vendors)throw Error('Run npm install first')
const esbuild=require(path.join(vendors,'esbuild'))
const debug=process.argv.includes('--debug')
if(!debug&&(!fs.existsSync('src/grid.json')||require('./src/grid.json').report.modelHash!==require('./checks/modelHash.cjs')())){
 throw Error('Physics changed. Re-run npm run bench before shipping the in-game comparison.')
}
const assets={}
for(const f of fs.readdirSync('art')){
 let [name,ext]=f.split('.')
 let type={png:'image/png',jpg:'image/jpeg',mp3:'audio/mpeg',webp:'image/webp',woff2:'font/woff2'}[ext]
 if(type)assets[name]='data:'+type+';base64,'+fs.readFileSync('art/'+f).toString('base64')
}
const out=esbuild.buildSync({entryPoints:['src/app.js'],target:'es2020',bundle:true,format:'iife',write:false,legalComments:'inline',nodePaths:[vendors],define:{__DEBUG__:String(debug)},minify:!debug})
const html=fs.readFileSync('src/screen.html','utf8')
.replace('/*STYLE*/',()=>fs.readFileSync('src/ui.css','utf8'))
.replace('/*ASSETS*/',()=>('window.ART='+JSON.stringify(assets)+';'))
.replace('/*LIB*/',()=>out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
.replace('<!-- LICENSE -->',()=> '<!-- Three.js\n'+fs.readFileSync(path.join(vendors,'three','LICENSE'),'utf8')+'\n-->')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync(debug?'dist/debug.html':'dist/E70.html',html)
console.log('Bundled',Math.round(Buffer.byteLength(html)/1024),'KiB')
if(!debug){
 const report=esbuild.buildSync({entryPoints:['src/report.js'],target:'es2020',bundle:true,format:'iife',write:false,minify:true,nodePaths:[vendors]})
 const page=fs.readFileSync('src/report.html','utf8').replace('/*REPORT*/',()=>report.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 fs.writeFileSync('dist/E70_升级标定.html',page)
}
