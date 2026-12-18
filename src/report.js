import {parts,config,fmt,clock} from './season.js'
import {bench} from './comparison.js'
import grid from './grid.json'
const $=id=>document.getElementById(id)
const all=grid.rows.map((_,key)=>{
 const id=key.toString(3).padStart(7,'0'),p=id.split('').map(Number)
 return {p,id,mass:config(p).mass,...bench(p)}
})
const stock=all[0],pageSize=10
let rows=[],focus=stock,page=0
$('filters').innerHTML=parts.map(([label,...names],i)=>'<label>'+label+'<select id="filter'+i+'"><option value="-1">全部</option>'+names.map((n,j)=>'<option value="'+j+'">'+n+'</option>').join('')+'</select></label>').join('')
let selects=[...$('filters').querySelectorAll('select')]
function sorted(){
 const order=$('order').value
 rows.sort((a,b)=>(a[order]-b[order])*(order==='points'?-1:1)||b.points-a.points||a.mass-b.mass)
 page=0;focus=rows[0];render()
}
function choose(k=-2){
 document.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('active',Number(b.dataset.preset)===k))
 if(k!==-2)selects.forEach((s,i)=>s.value=k===-1||k===i?'-1':'0')
 rows=all.filter(a=>selects.every((s,j)=>+s.value<0||+s.value===a.p[j]))
 sorted()
}
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.preset)))
$('order').onchange=sorted
selects.forEach(s=>s.onchange=()=>choose())
function draw(){
 const c=$('plot'),w=c.clientWidth,h=c.clientHeight,dpr=Math.min(2,devicePixelRatio),g=c.getContext('2d')
 c.width=w*dpr;c.height=h*dpr;g.scale(dpr,dpr)
 const x=n=>48+(n-3.8)/3.6*(w-64),y=n=>h-36-(n-1420)/256*(h-65)
 g.font='12px Arial';g.lineWidth=1;g.fillStyle='#4c617a';g.strokeStyle='#dce6f5'
 for(let a of [1450,1500,1550,1600,1650]){
  g.textAlign='right';g.fillText(a,41,y(a)+4);g.beginPath();g.moveTo(48,y(a));g.lineTo(w-12,y(a));g.stroke()
 }
 g.textAlign='left';g.fillText('耐久用时 (s)',5,19)
 g.textAlign='center'
 for(let a of [4,4.5,5,5.5,6,6.5,7])g.fillText(a,x(a),h-21)
 g.fillText('修正能耗 (kWh)',w/2+14,h-3)
 g.fillStyle=rows.length>100?'#215ada5d':'#215ada'
 for(let a of rows){g.beginPath();g.arc(x(a.energy),y(a.end),rows.length>50?2.45:4.25,0,Math.PI*2);g.fill()}
 g.save();g.translate(x(stock.energy),y(stock.end));g.rotate(Math.PI*.25);g.fillStyle='#006d54';g.strokeStyle='white';g.fillRect(-5,-5,10,10);g.strokeRect(-5,-5,10,10);g.restore()
 g.beginPath();g.arc(x(focus.energy),y(focus.end),7.8,0,Math.PI*2);g.strokeStyle='#e74a00';g.lineWidth=3;g.stroke()
 c.onclick=ev=>{
  const r=c.getBoundingClientRect()
  let d=16,a=null
  for(let b of rows){let distance=Math.hypot(x(b.energy)-(ev.clientX-r.x),y(b.end)-(ev.clientY-r.y))
   if(distance<d){a=b;d=distance}}
  if(a){focus=a;page=Math.floor(rows.indexOf(a)/pageSize);render()}
 }
}
function metric(label,k,d,unit){
 let a=focus[k],delta=+(a-stock[k]).toFixed(d)
 let status=delta===0?'同原厂':(delta>0?'+':'')+delta.toFixed(d)+unit
 let cls=delta===0?'':(k==='points'?delta>0:delta<0)?'gain':'loss'
 return '<div><small>'+label+'</small><b>'+(k==='end'?clock(a,2):a.toFixed(d))+'</b><strong class="'+cls+'">'+status+'</strong></div>'
}
function render(){
 $('count').textContent=rows.length.toLocaleString('zh-CN')+' 套符合条件'
 $('chosen').innerHTML='<div class="flex"><h2 style="margin-right:auto">当前配置与原厂之差</h2><span class="badge">'+focus.id+'</span></div>'+
  '<p>'+focus.p.map((n,j)=>parts[j][n+1]).join(' / ')+'</p>'+
  '<div class="numbers">'+metric('直线 (s)','sprint',3,' s')+metric('八字 (s)','skid',3,' s')+metric('避障 (s)','autox',3,' s')+metric('耐久 (分:秒)','end',2,' s')+metric('修正能耗 (kWh)','energy',3,' kWh')+metric('动态总分','points',2,' 分')+'</div>'+
  '<div class="heat">车重 '+fmt(focus.mass)+' kg　·　最高胎温 '+focus.peakTemp.toFixed(1)+' °C　·　回收 '+focus.recovery.toFixed(3)+' kWh<br>第 2 圈 '+fmt(focus.second)+' s　·　第 16 圈 '+fmt(focus.final)+' s　·　配电热损失 '+focus.loss.toFixed(3)+' Wh</div>'
 let start=page*pageSize
 $('rows').innerHTML=rows.slice(start,start+pageSize).map((a,i)=>'<tr data-row="'+(start+i)+'" class="'+(a===focus?'picked':'')+'"><td><button>'+a.id+'</button></td><td>'+fmt(a.mass)+'</td>'+[a.sprint,a.skid,a.autox].map(x=>'<td>'+x.toFixed(3)+'</td>').join('')+'<td>'+a.end.toFixed(2)+'</td><td>'+a.energy.toFixed(3)+'</td><td>'+fmt(a.eco)+'</td><td><b>'+fmt(a.points)+'</b></td></tr>').join('')
 $('page').textContent=(start+1)+' – '+Math.min(start+pageSize,rows.length)+' / '+rows.length
 $('prev').disabled=!page;$('next').disabled=start+pageSize>=rows.length
 draw()
}
$('rows').onclick=e=>{const tr=e.target.closest('tr');if(tr){focus=rows[+tr.dataset.row];render()}}
$('prev').onclick=()=>{page--;focus=rows[page*pageSize];render()}
$('next').onclick=()=>{page++;focus=rows[page*pageSize];render()}
window.addEventListener('resize',draw)
$('referenceRows').innerHTML=[4.47,5.485,69.674].map((t,i)=>{
 const v=[stock.sprint,stock.skid,stock.autox][i]
 return '<tr><td>'+['直线加速','八字绕环','高速避障'][i]+'</td><td>'+t.toFixed(3)+'</td><td>'+v.toFixed(3)+'</td><td>'+(v-t).toFixed(3)+'</td><td>'+((v/t-1)*100).toFixed(2)+'%</td></tr>'
}).join('')
function component(j,k){
 const p=stock.p.slice();p[j]=k
 const v=config(p),r=bench(p)
 return [(v.mass-255).toFixed(2),[
  ['仅后驱','前二后一 · 后限滑','四轮独立'][k]+' · 空车前轴 '+(v.bareFrontShare*100).toFixed(1)+'%',
  (1000*v.pduR).toFixed(2)+' mΩ · 80 kW 时 '+v.pduLoss.toFixed(1)+' W',
  v.elec.torque+' N·m / 台 · 响应 '+Math.round(v.elec.rise*1000)+' ms · 回收上限 '+v.regen/1000+' kW',
  v.shell.kg+' kg · '+v.shell.k+' N·m/°',
  'ClA '+v.lift+' m² · CdA '+v.drag+' m²',
  'μ '+v.rubber.mu+' · '+v.rubber.opt+' °C · 滚阻系数 '+v.roll,
  '阻尼比 '+v.spring.zeta+' · '+v.spring.k+' N·m/°'
 ][j],r.sprint.toFixed(3),r.skid.toFixed(3),r.autox.toFixed(3),r.end.toFixed(2),r.energy.toFixed(3)]
}
$('components').innerHTML='<div class="table"><table><thead><tr><th>只改一组</th><th>质量变化 kg</th><th>主要参数</th><th>直线 s</th><th>八字 s</th><th>避障 s</th><th>耐久 s</th><th>修正 kWh</th></tr></thead><tbody>'+parts.map(([label,...options],j)=>options.map((n,k)=>'<tr style="background:'+(k?'white':'#f3f7fc')+'"><td>'+n+'</td>'+component(j,k).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')).join('')+'</tbody></table></div>'
$('tests').textContent='全组合运行 '+grid.report.events+' 场。未完赛 '+grid.report.fail+' 场，有罚时 '+grid.report.contacts+' 场。电池侧最高输出 '+grid.report.maxPower/1000+' kW。速度和得分来自同一物理引擎，离线对照表不影响玩家操作。'
choose(-1)
