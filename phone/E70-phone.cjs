// Optional local launcher for a trusted home / team wireless network.
// No installation, tunnel or firewall change. The phone endpoint can return only
// the built game. Score files and the private launcher page are never served on LAN.
'use strict'
const fs=require('node:fs'),os=require('node:os'),http=require('node:http'),path=require('node:path')
const {randomBytes}=require('node:crypto'),{spawn}=require('node:child_process')
const {once}=require('node:events')
const localTest=process.argv.includes('--verify')
function ipv4(s){return s.split('.').reduce((v,x)=>((v<<8)|Number(x))>>>0,0)}
function localRange(s){return /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(s)}
function qrSVG(url){
 let dir=path.join(path.dirname(process.execPath),'node_modules','npm','node_modules','qrcode-terminal','vendor','QRCode')
 if(!fs.existsSync(dir))try{dir=path.dirname(require.resolve('qrcode-terminal/vendor/QRCode'))}catch{return ''}
 const Q=require(dir),M=require(path.join(dir,'QRErrorCorrectLevel')).M
 const qr=new Q(-1,M);qr.addData(url);qr.make()
 let n=qr.getModuleCount(),d=''
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(qr.isDark(j,i))d+='M'+(4+i)+' '+(4+j)+'h1v1h-1z'
 return `<svg viewBox="0 0 ${n+8} ${n+8}" shape-rendering="crispEdges" aria-label="同一 Wi-Fi 扫码进入游戏" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><path fill="#09162a" d="${d}"/></svg>`
}
function page(url){
 return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>兴冀 E70 · 手机试车</title>
 <style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;color:#eef6ff;background:radial-gradient(ellipse at 80% 25%,#193a76,#0b172d 38%,#050911 85%);font:16px/1.7 "Microsoft YaHei",sans-serif}
 article{width:min(90vw,862px);padding:38px 46px;display:grid;grid-template-columns:1fr 277px;gap:22px;align-items:center;background:#0c192fb8;border:1px solid #384d71;border-top:3px solid #dfff31}small{color:#dfff31;font:italic 900 14px Arial;letter-spacing:3px}h1{margin:0 0 15px;font-size:34px}b{color:#dfff31}p{margin:9px 0}svg{width:100%;display:block}footer{grid-column:1/-1;padding-top:16px;border-top:1px solid #2c4260;color:#b0c3df;font-size:14px}code{user-select:all;overflow-wrap:anywhere;color:white;font-size:15px}@media(max-width:720px){article{grid-template-columns:1fr}svg{width:220px;margin:auto}}</style></head>
 <body><article><div><small>E70　/　2014 ENDURANCE</small><h1>手机横屏试车</h1>
 <p>手机连接电脑所在的可信 Wi-Fi，用系统相机扫码，在浏览器里打开。</p>
 <p>选 <b>2014 耐久练习 → 单圈熟悉</b>。左手从按下处左右滑动，右手按住电门，向左滑到刹车。</p>
 <p>方向太敏感时，在设置中选择「长 · 细调」。</p></div><div>${qrSVG(url)||'本机缺少二维码组件，可以手动输入下方地址。'}</div>
 <footer>也可在手机浏览器里输入　<code>${url}</code><br>本次地址限当前局域网使用，知道地址的同网设备可以读取游戏。请勿公开转发。<br>关掉命令行窗口即可停止分享。无需安装应用，游戏完全载入后可离线继续。扫码和直接打开文件的存档各自独立。</footer></article></body></html>`
}
function listener(ip,allowed,route,payload){
 const srv=http.createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  if(!allowed(req.socket.remoteAddress)||req.headers.host!==ip+':'+srv.address().port||req.url!==route||!['GET','HEAD'].includes(req.method)){
   res.writeHead(404);res.end();return
  }
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.setHeader('Content-Length',payload.length);res.writeHead(200)
  res.end(req.method==='HEAD'?undefined:payload)
 })
 srv.requestTimeout=12000;srv.headersTimeout=8000;srv.keepAliveTimeout=4000
 return srv
}
async function run(){
 const gameFile=['../E70_3D赛季版.html','../dist/E70.html'].map(v=>path.join(__dirname,v)).find(f=>fs.existsSync(f))
 if(!gameFile)throw Error('找不到游戏。请将本文件夹与 E70_3D赛季版.html 放在同一目录。')
 const html=fs.readFileSync(gameFile)
 if(!html.includes('兴冀 E70'))throw Error('请选择带原涂装的 E70 单文件版。')
 const loop='127.0.0.1',privateIP=Object.entries(os.networkInterfaces()).flatMap(([name,items])=>
   items.filter(i=>!i.internal&&i.family==='IPv4'&&localRange(i.address)&&!/(virtual|vpn|VMware|vEthernet|Hyper-V|Tailscale|ZeroTier|loopback|WSL|Docker|TUN|TAP-|虚拟)/i.test(name))
    .map(i=>({...i,name,priority:/wi-?fi|wlan|无线/i.test(name)?0:1}))).sort((a,b)=>a.priority-b.priority)
 const choices=localTest?[{address:loop,netmask:'255.0.0.0'}]:privateIP
 if(!choices.length)throw Error('没有找到局域网地址。请确认电脑已连接手机所在的 Wi-Fi，或直接打开游戏 HTML。')
 let selected=choices[0]
 if(choices.length>1){
  const rl=require('node:readline').createInterface({input:process.stdin,output:process.stdout})
  choices.forEach((q,i)=>console.log('['+(i+1)+']',q.name,q.address))
  const answer=await new Promise(done=>rl.question('请选择手机所在网络，直接回车用第一个 > ',done))
  rl.close();selected=choices[Number(answer.trim()||1)-1]
  if(!selected)throw Error('没有这个网络。')
 }
 const ip=selected.address,mask=ipv4(selected.netmask),network=ipv4(ip)&mask
 const token=()=>'/'+randomBytes(16).toString('hex')+'/'
 const key=token(),info=token()
 const allow=addr=>localTest?addr===loop:localRange(addr)&&(ipv4(addr)&mask)===network
 const srv=listener(ip,allow,key,html)
 srv.listen(localTest?0:17070,ip);await once(srv,'listening')
 const url='http://'+ip+':'+srv.address().port+key
 const screen=listener(loop,a=>a===loop,info,Buffer.from(page(url)))
 screen.listen(0,loop);await once(screen,'listening')
 const view='http://'+loop+':'+screen.address().port+info
 if(localTest){
  const assert=require('node:assert/strict')
  try{
   const get=await fetch(url);assert.equal(get.status,200)
   assert.ok(Buffer.from(await get.arrayBuffer()).equals(html))
   assert.match(await (await fetch(view)).text(),/<svg viewBox=/)
   for(let x of ['..','../E70_3D赛季版.html','../E70_3D源码.zip','up','?q=1'])assert.equal((await fetch(url+x)).status,404)
   assert.equal((await fetch(url,{method:'POST'})).status,404)
   console.log('Loopback only · verified byte-identical game, QR, route and method isolation')
  }finally{screen.close();srv.close()}
  return
 }
 console.log('同网扫码试玩已开启，仅提供本次游戏 HTML。请勿转发地址。')
 console.log('请在电脑打开二维码页',view)
 console.log('手机浏览器地址',url)
 console.log('关闭窗口或按 Ctrl+C 结束。10 分钟后自动停止接收新连接。')
 const child=spawn('explorer.exe',[view],{windowsHide:true,stdio:'ignore',detached:true});child.on('error',()=>{});child.unref()
 setTimeout(()=>{srv.close();screen.close();console.log('已停止局域网分享。')},600000)
}
run().catch(e=>{console.error(e.code==='EADDRINUSE'?'端口被占用，请先关闭上一次的试玩窗口。':e.message);process.exit(1)})
