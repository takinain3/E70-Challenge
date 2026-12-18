import grid from './grid.json'
import {config,parts,clock} from './season.js'
import {E70,version} from './vehicle.js'
import {icon} from './icons.js'
const original=[0,0,0,0,0,0,0]
const key=setup=>setup.reduce((id,n)=>3*id+n,0)
export const stock=grid.rows[0]
export function bench(setup){
 const r=grid.rows[key(setup)]
 return {sprint:r[0]/1000,skid:r[1]/1000,autox:r[2]/1000,end:r[3]/1000,
  energy:r[4]/10000,points:(r[5]+r[6]+r[7]+r[8]+r[9])/100,
  eco:r[9]/100,peakTemp:r[10]/10,recovery:r[11]/10000,loss:r[12]/1000,
  second:r[13]/1000,final:r[14]/1000,wear:r[15]/1000}
}
function candidate(setup,j,k){const a=setup.slice();a[j]=k;return a}
export function specLabel(v,j){
 return [
  (v.drive===0?'后驱':v.drive===1?'四驱':'轮边')+' · '+v.mass.toFixed(1)+' kg',
  (1000*v.pduR).toFixed(2)+' mΩ · '+v.pduLoss.toFixed(1)+' W',
  Math.round(v.elec.rise*1000)+' ms · 回收 '+v.regen/1000+' kW',
  v.shell.kg+' kg · '+v.shell.k+' Nm/°',
  Math.round(v.down60)+' N / '+Math.round(v.drag60)+' N',
  'μ '+v.rubber.mu.toFixed(3)+' · '+v.rubber.opt+'°C',
  'ζ '+v.spring.zeta.toFixed(2)+' · '+v.spring.k+' Nm/°'
 ][j]
}
export function setupList(p,j){
 return parts[j].slice(1).map((txt,i)=>{
  const v=config(candidate(p,j,i)),selected=i===p[j]
  return `<button class="${selected?'equipped':''}" data-do="fit:${i}" aria-pressed="${selected}"><span class="kicker">${selected?icon('tick'):['STD','A','B'][i]}</span><b class="grow">${txt}</b><small>${specLabel(v,j)}</small></button>`
 }).join('')
}
function metric(label,val,ref,dec,unit,high=false){
 const display=n=>label==='22 km'?clock(n,1):n.toFixed(dec)
 const delta=+(val-ref).toFixed(dec),d=delta===0?'±0':(delta>0?'+':'')+delta.toFixed(dec)
 return `<div><small>${label}</small><span>${display(val)} <i>${unit}</i></span><b class="${delta===0?'':(delta>0)===high?'good':'bad'}">${delta===0?'持平':d+(unit||'s')}</b></div>`
}
export function setupStats(p){
 const b=bench(p),r=bench(original),v=config(p)
 return metric('车重',v.mass,E70.mass,2,'kg')+metric('75 m',b.sprint,r.sprint,3,'s')+metric('八字',b.skid,r.skid,3,'s')+metric('避障',b.autox,r.autox,2,'s')+metric('22 km',b.end,r.end,1,'')
}
const parameters=[
 [['空车前轴占比','%',v=>v.bareFrontShare*100,1],['前轴峰值轮端力¹','N',v=>v.frontForce,0],['后轴限扭轮端力¹','N',v=>v.rearForce,0],['旋转等效质量','kg',v=>v.inertiaMass,1]],
 [['等效电阻','mΩ',v=>v.pduR*1000,2],['80 kW 时损耗','W',v=>v.pduLoss,1],['22 km 配电损耗','Wh',(_,r)=>r.loss,2]],
 [['扭矩响应常数','ms',v=>v.elec.rise*1000,0],['回收上限','kW',v=>v.regen/1000,1],['横摆补偿上限','N·m',v=>v.elec.tv,0]],
 [['结构质量','kg',v=>v.shell.kg,1],['抗扭刚度','N·m/°',v=>v.shell.k,0],['横摆惯量','kg·m²',v=>v.yawInertia,1]],
 [['60 km/h 下压力','N',v=>v.down60,1],['60 km/h 阻力','N',v=>v.drag60,1],['前下压力占比','%',v=>v.aeroBalance*100,1]],
 [['参考峰值 μ','',v=>v.rubber.mu,3],['最佳胎温','°C',v=>v.rubber.opt,0],['滚阻系数','',v=>v.roll,4]],
 [['阻尼比 ζ','',v=>v.spring.zeta,2],['悬架侧倾刚度','N·m/°',v=>v.spring.k,0],['前侧倾刚度占比','%',v=>v.spring.share*100,1]]
]
const descriptions=[
 '¹ 轮端力按前轴峰值或后轴控制限扭、传动比和效率计算，未扣抓地和全车功率限制。三电机前双独立、后单轴传动配限滑差速器。四电机前后各两台，独立驱动四轮。',
 '低阻和轻量各有取舍。表中损耗是配电盒本身，单位为 Wh，不是整车能耗 kWh。',
 '起步优先缩短响应时间，矢量策略更偏向再生制动。实际回收还受车速、制动力和驱动轮余量限制。',
 '结构质量含游戏中假定的连接件。抗扭刚度与悬架共同影响侧倾，材料本身不改变橡胶摩擦系数。',
 '同一翼组的下压力和阻力都随速度平方变化。单圈收益不等于长距离节能收益。',
 '三款同尺寸轮胎按 28 °C 起步。温度和磨耗逐步改变摩擦力，第二圈和末圈可用来判断热衰减。',
 '同样的稳态侧倾力矩下，仅增加阻尼不会抬高静态抓地。弹簧、阻尼和车架柔性共同影响连续变向。'
]
const common=[
 ['整车质量','kg',v=>v.mass,2,-1],
 ['75 m 直线','s',(_,r)=>r.sprint,3,-1],
 ['八字计时圈均值','s',(_,r)=>r.skid,3,-1],
 ['805 m 高速避障','s',(_,r)=>r.autox,3,-1],
 ['22 km 耐久','s',(_,r)=>r.end,2,-1],
 ['修正能耗','kWh',(_,r)=>r.energy,3,-1],
 ['效率分','/ 100',(_,r)=>r.eco,2,1],
 ['动态合计','/ 675',(_,r)=>r.points,2,1]
]
const detail=[
 ['耐久第 2 圈','s',(_,r)=>r.second,2,-1],
 ['耐久第 16 圈','s',(_,r)=>r.final,2,-1],
 ['峰值胎温','°C',(_,r)=>r.peakTemp,1],
 ['回收电量','kWh',(_,r)=>r.recovery,3]
]
export function comparison(s,j){
 const columns=[0,1,2].map(k=>{const a=candidate(s.parts,j,k);return {v:config(a),r:bench(a),title:parts[j][k+1]}})
 function row([label,unit,read,dec,dir]){
  let values=columns.map(({v,r})=>Number(read(v,r).toFixed(dec)))
  const win=dir===1?Math.max(...values):Math.min(...values)
  return `<tr><th>${label} <small>${unit}</small></th>${values.map((n,k)=>`<td class="${s.parts[j]===k?'pick ':''}${dir&&n===win&&values.some(x=>x!==win)?'best':''}">${n.toFixed(dec)}</td>`).join('')}</tr>`
 }
 return `<div class="bench-notes">只换当前部件　·　同一托管策略　·　<em>绿色为该行最优</em>　·　不写入比赛成绩</div>
 <div class="scroll compare">
 <table><thead><tr><th>点列名装车</th>${columns.map(({title},i)=>`<th class="${i===s.parts[j]?'pick':''}"><button data-do="testFit:${i}" aria-pressed="${i===s.parts[j]}">${i===s.parts[j]?icon('tick'):''}${title}</button></th>`).join('')}</tr></thead>
 <tbody>${common.map(row).join('')}${parameters[j].map(row).join('')}${detail.map(row).join('')}</tbody></table>
 <p>${descriptions[j]}</p><p>圈速按每项独立发车模拟，表中能耗按放电量减去 90% 回收电量计算。不同配置的行驶速度不同，不能据此推断等速效率。毫秒值是模拟分辨率。</p></div>`
}
export const methodology=`<div class="scroll engineering">
 <h3>标定 ${version}-D2　·　${grid.report.count.toLocaleString('zh-CN')} 种组合</h3>
 <p>每套配置按相同托管策略跑四项，物理步长 1/120 秒。表中结果来自托管模拟，手动驾驶按实际输入实时计算，不查表修改成绩。供游戏比较，不能用于实车选型。</p>
 <h3>原厂与赛会对照</h3>
 <table><thead><tr><th>项目</th><th>实车公告</th><th>托管模拟</th><th>差值</th></tr></thead><tbody>
 ${['75 m','八字','高速避障'].map((x,i)=>{const target=[4470,5485,69674][i];return '<tr><td>'+x+'</td><td>'+(target/1000).toFixed(3)+' s</td><td>'+(stock[i]/1000).toFixed(3)+' s</td><td>'+((stock[i]-target)/1000).toFixed(3)+' s</td></tr>'}).join('')}
 </tbody></table>
 <p>以上三项用于确定原厂起步限扭和托管过弯余量。公告时间包含可能的罚时，赛道和天气不同，吻合度不是独立验证。E70 耐久得 6 分，缺少可对比的完赛时间，22 km 由游戏模拟。</p>
 <h3>车队资料</h3><p>2026 赛车信息第 34 页给出 E70 的 255 kg、45∶55、轴距 1560 mm、轮距 1220 / 1200 mm、16 英寸轮胎和 444.6 V、7.1 kWh。加上 80 kg 车手后为 335 kg。设计稿提供质心高 270 mm 和 4∶1 减速比。轮速换算采用约 203 mm 有效半径。</p>
 <h3>三电机与四电机</h3>
 <p>三电机参考《2026 赛车信息》第 2 页吉林大学 E01，取整车 260 kg、空车 44∶56。按 2024 竞赛手册第 45 页的前双独立、后单轴传动布局，前轮各一台 DD5，后轴用一台 <a href="https://emrax.com/wp-content/uploads/2025/03/EMRAX_228_datasheet_v1.6.pdf" target="_blank" rel="noopener">EMRAX 228</a> 配限滑差速器。传动比前 11.5、后 4.0，限滑扭矩偏置比 2.6 为游戏假设。</p>
 <p>四电机用四台 DD5 级小电机。参考 2026 年钢管车架、行星传动的 E13、E31、E09，整车分别为 230、235、240 kg，取中间值 235 kg。空车配重取 49∶51，传动比前 11.5、后 14.0。20 kg 的减重是整套换装的估计，包含驱动和配套部件。</p>
 <p>以上质量均以其余六项原厂配置为基准，不含车手。换装只调整驱动，保留本车轴距、7.1 kWh 电池和 80 kW 限制。车架等配件的质量变化另计。各轴持续大扭矩会按电机负荷降额。</p>
 <h3>转向与抓地</h3><p>低速采用无侧滑几何过渡，前轮按 <a href="https://www.mathworks.com/help/vdynblks/ref/kinematicsteering.html" target="_blank" rel="noopener">阿克曼几何</a> 分别求角。高速按四处接地点计算侧偏与组合抓地，参考 <a href="https://www.mathworks.com/help/vdynblks/ref/fialawheel2dof.html" target="_blank" rel="noopener">Fiala 轮胎模型</a> 的饱和特性自行简化。刚度、松弛长度与大侧偏衰减未用 E70 轮胎试验辨识。按已完成圈的实耗，托管驾驶自动调整正式耐久配速。</p>
 <h3>动力与配电</h3><p><a href="https://emrax.com/e-motors/emrax-208/" target="_blank" rel="noopener">EMRAX 208</a> 为原厂后双电机，搭配 H38。升级方案的前轮电机参考 <a href="https://doku.amk-motion.com/en/content/resources/pdf-dateien/fse/motor_data_sheet_a2370dd_dd5.pdf" target="_blank" rel="noopener">AMK DD5</a> 的 21 N·m、3.55 kg 和转子惯量。电池侧共用 80 kW 上限。配电盒参考 E70 电控 BOM 的四块铜排毛坯，按等效电阻计算 I²R，未把毛坯全重当作可减质量。</p>
 <h3>车架、空套与底盘</h3><p>参考 <a href="https://repositorio.comillas.edu/xmlui/bitstream/handle/11531/104249/TFG_MedinaLazcano_Miguel_Angel_compressed.pdf?sequence=1" target="_blank" rel="noopener">Comillas 车架仿真</a> 的质量和刚度区间。高下压力翼组借用 <a href="https://scholar.tecnico.ulisboa.pt/records/nT-5u12sKlWJC05ej-ZLfBuqO2k1_s9E-Vho" target="_blank" rel="noopener">FST14 路试</a> 的下压力面积 3.467 m² 和风阻面积 1.661 m²。其余翼组、轮胎曲线、阻尼和控制参数为游戏设定。<a href="https://www.mdpi.com/2076-3417/9/24/5328" target="_blank" rel="noopener">胎温研究</a>与<a href="https://www.mdpi.com/2076-3417/11/12/5507" target="_blank" rel="noopener">悬架研究</a>用于确定模型结构。</p>
 </div>`

