import {names,english,distance,baseStatic,staticLabels,staticLimits,fastest,caps,parts,traits,fmt,config,ranking,clock} from './season.js'
import {trackMap} from './track.js'
import {icon} from './icons.js'
import {currentRecord} from './vehicle.js'
const ic=icon
export function hit(action,symbol,label,cl=''){
 return `<button type="button" data-do="${action}" class="hit ${cl}" title="${label}" aria-label="${label}">${ic(symbol)}</button>`
}
export const btn=(action,txt,cl='mini',symbol='')=>`<button type="button" class="${cl}" data-do="${action}">${symbol?ic(symbol):''}${txt}</button>`
export const tabNames=['赛事中心','改装车库','赛季排名','车队管理']
export const cameras=['追车视角','低位追车','车手视角'],drivers=['手动转向','拇指转向','循迹辅助']
export const notes=[
 '从起点后 0.3 m 静止起步，车头越线开始计时。冲过 75 m 终点后自动制动。每撞倒一桩加 2 秒，四轮出界本轮未完赛。',
 '右环两圈，再左环两圈。第 2、4 圈用时取平均，每撞倒一桩加 0.25 秒。四轮出界或跑错顺序本轮未完赛。',
 '805 m 单圈，留意连续弯和发夹弯。倒桩每个加 2 秒，四轮出界每次加 20 秒。保留最快修正用时。',
 '2014 布局，每圈 1.375 km，共 16 圈。第 8 圈结束换车手，交接暂停计时。每倒一桩加 2 秒，出界加 20 秒。时间与效率同场结算，重赛替换成绩。'
]
const header=(page,state)=>`<header><div class="brand"><img src="${ART.team}" alt="HEBUT FSAE"><div><b>兴冀电车队</b><small class="kicker">HEBUT RACING</small></div></div>
<nav>${tabNames.map((a,i)=>btn('tab:'+i,a,page===i?'selected':'')).join('')}${btn('escape','车手逃生'+(state.egress?'<em>✓</em>':''),'escape-nav','exit')}</nav><div class="grow"></div>
<div class="utils"><button aria-label="音乐开关" title="音乐开关" class="audio-bar ${state.mute?'off':''}" data-do="mute"><i></i><i></i><i></i><i></i></button>
${hit('fullscreen','full','切换全屏')}${hit('options','settings','驾驶与声音设置')}</div></header>`
export function shell(page,state){
 return `<div class="eyes"></div><div id="orbit" aria-label="拖动旋转，双指缩放赛车"></div>${header(page,state)}`
}
function smallMap(t){
 let d=trackMap(t,100,7).d
 return `<svg viewBox="0 0 100 100" class="map" stroke-width="5.1" aria-hidden="true"><path d="${d}" ${t.e===0?'transform="rotate(60 50 50)"':''}/>${t.e===0?'<path d="M83 13L98 37M3 64l14 24"/>':''}</svg>`
}
export function list(state,tracks){
 const i=state.e,r=state.records[i]
 return `<div class="eyebrow kicker">2026 FSEC　/　合肥 · 骆岗</div>
 <div class="title"><h2>动态赛事</h2><i class="kicker">${String(state.records.filter(x=>x&&!x.dnf).length).padStart(2,'0')}　/　04</i></div>
 <div class="list">${tracks.map((t,j)=>{
  let a=state.records[j]
  return `<button class="event ${j===i?'selected':''}" data-do="event:${j}"><span class="seq">0${j+1}</span>
  <div class="grow"><div class="cn">${names[j]}</div><span class="en">${j===3?'2014 ENDURANCE':english[j]}</span></div>
  ${smallMap(t)}<span class="${a?'score':'dist'}">${a?a.dnf?'DNF':fmt(a.pts):distance[j]}</span></button>`
 }).join('')}</div>
 <div class="event-notes"><span>${r&&!r.dnf?(!currentRecord(r)?'旧版记录 <b>':i===3?'最近用时 <b>':'个人最佳 <b>')+clock(r.t)+'</b>':'赛会最快 <b>'+clock(fastest[i])+'</b>'}　·　${i===3?'300 + 100':caps[i]} 分</span>${btn('rules','规则 '+ic('info'),'')}</div>
 <div class="actions">${btn('start:auto','托管试跑','mini')}${btn('start:drive','开始驾驶　'+ic('chevron'),'primary')}</div>`
}
const spec=(a,b,c='')=>`<div class="spec"><small>${a}</small><b>${b}<span>${c}</span></b></div>`
export function home(s,tracks){
 const v=config(s.parts)
 return shell(0,s)+`<section class="stage-head"><div class="kicker"><b class="stripes"></b> FORMULA STUDENT　/　EV</div><h1>E70<small>河北工业大学</small></h1></section>
 <div class="spin-hint">${ic('rotate')} 滑动旋转　·　双指缩放</div>
 <section class="stage-foot">
 ${spec('整车质量',+v.mass.toFixed(1),'kg')}${spec('功率上限',80,'kW')}${spec('电机布局',['双电机','三电机','四电机'][s.parts[0]],s.parts[0]?'四驱':'后驱')}
 <div class="grow"></div>${btn('course','2014 耐久练习','mini training','play')}${btn('photo','360° 看车','mini','photo')}
 </section><aside class="events show">${list(s,tracks)}</aside>`
}
export function photo(){
 return `<div id="orbit" class="full"></div><div class="picbar row">${btn('unphoto','返回','mini','back')}<span class="kicker">E70　/　展车模式</span><div class="grow"></div>${hit('clean','view','隐藏界面，轻点任意处恢复')}${hit('capture','save','保存车图')}${hit('fullscreen','full','全屏')}</div>
 <div class="picbottom row">${['车头','侧面','车尾','俯视','座舱'].map((t,i)=>btn('angle:'+['hero','side','rear','top','cockpit'][i],t)).join('')}${btn('spin','自动旋转','mini','rotate')}</div>`
}
export const garageTabs=['动力','配电','电控','车架','空套','轮胎','悬架']
import {setupList,setupStats} from './comparison.js'
export function garage(s,part){
 return shell(1,s)+`<section class="stage-head"><div class="kicker"><b class="stripes"></b> E70　/　SETUP</div><h2>改装车库</h2></section>
 <div class="garage-foot row">${btn('photo','看车','mini','rotate')}${btn('stock','恢复原厂','mini','reset')}${btn('saveSetup','保存方案','mini','save')}${s.preset?btn('loadSetup','装回方案'):''}</div>
 <section class="garage-side show">
 <div class="part-tabs">${garageTabs.map((t,j)=>btn('part:'+j,t,j===part?'selected':'')).join('')}</div>
 <div class="row between"><h2>${parts[part][0]}</h2>${btn('compare','对照测试','mini bench-entry','speed')}</div>
 <div class="part-list">${setupList(s.parts,part)}</div>
 <p>${traits[part]}</p>
 <div class="bench-head row between"><span>托管模拟　/　与原厂对比</span>${btn('method','标定依据','method-link','info')}</div>
 <div class="stats-grid">${setupStats(s.parts)}</div>
 <div class="row garage-actions">${btn('tab:0','选择赛事','mini')}${btn('start:drive','试驾 · '+names[s.e],'primary','play')}</div>
 </section>`
}
export function rankings(s){
 const b=ranking(s)
 return shell(2,s)+`<div class="veil"></div><section class="sheet show"><div class="row between"><h2>赛季排名</h2>${btn('sort',s.strict?'耐久完赛优先':'公告总分排序','mini','reset')}${btn('rules','计分依据','mini','info')}</div>
 <div class="rank-grid"><div class="rank-side"><div class="kicker">2026  /  E70　模拟名次</div>
 <h1><em>#${b.rank}</em><small> / 77</small></h1>
 <div class="row between"><b>赛季总分</b><strong>${fmt(b.total)} 分</strong></div>
 <div class="score-breakdown"><p>静态三项 <b>${fmt(s.static.reduce((a,b)=>a+b,0))}</b></p>
 ${names.map((a,i)=>'<button data-do="detail:'+i+'">'+a+'<b>'+(s.records[i]?fmt(s.records[i].pts):'—')+'</b></button>').join('')}
 <p>全场扣分<b>−${fmt(s.ded)}</b></p></div>
 <small>实车第 32 名，326.33 分。模拟成绩替换本车，其他车队沿用官方总分。未参赛项目暂按 0 分。</small></div>
 <div class="scroll ranking"><table><thead><tr><th>排名</th><th>车号</th><th>参赛院校</th><th>耐久</th><th>总分</th></tr></thead><tbody>${b.rows.map(({id,n,t,finish},i)=>`<tr class="${id==='E70'?'mine':''}"><td>${i+1}</td><td>${id}</td><td>${n}</td><td>${finish?'完赛':'—'}</td><td>${fmt(t)}</td></tr>`).join('')}</tbody></table></div></div></section>`
}
export function team(s){
 return shell(3,s)+`<div class="veil"></div><section class="sheet show">
 <div class="row between"><h2>车队管理</h2>${btn('source','车型与赛规资料','mini','book')}</div>
 <div class="team-grid"><section class="official"><img src="${ART.school}" alt="河北工业大学"><div class="kicker">HEBUT　/　FORMULA STUDENT</div>
 <strong>兴冀电车队</strong><p>2026 蔚来杯中国大学生电动方程式大赛</p>
 <div class="row">${btn('export','导出存档','mini','save')}${btn('import','导入存档','mini','book')}<input id="loadFile" type="file" accept="application/json,.json" hidden></div>
 </section><div class="static">
 <div class="row between"><h3>静态评审</h3><strong>${fmt(s.static.reduce((a,b)=>a+b,0))} / 325</strong></div>
 <p>默认使用 E70 公开成绩，可录入评委最终分。商业报告填写归一化后的分值。</p>
 ${[...staticLabels,'全场及仲裁扣分'].map((t,i)=>`<label>${t}<span class="grow"></span><small>原分 ${fmt(baseStatic[i]||0)}</small><input type="number" inputmode="decimal" min="0" max="${staticLimits[i]||1000}" step=".01" value="${s.static[i]??s.ded}"><b>/ ${staticLimits[i]||1000}</b></label>`).join('')}
 <div class="row">${btn('resetStatic','还原分数','mini')}${btn('clearRecords','重开赛季','mini')}${btn('saveStatic','保存评审','primary','tick')}</div>
 </div></div></section>`
}

export function options(s,song,locked){
 let choose=(id,label,opts)=>`<div class="setting"><b>${label}</b>${opts.map((a,i)=>btn('set:'+id+':'+i,a,+s[id]===i?'mini selected':'mini')).join('')}</div>`
 let slider=(key,txt)=>`<div class="setting"><b>${txt}</b><input aria-label="${txt}" type="range" min="0" max="100" step="1" data-volume="${key}" value="${s[key]}"><span>${s[key]}%</span></div>`
 return `<div class="scroll">
 ${choose('driver','驾驶模式',drivers)}
 <p>${['独立控制前轮转角、刹车和电门。方向键有随速限幅。','左拇指按下为零点，滑动转向。随速限幅和车身稳定辅助开启，路线由你决定。','跟随赛道并辅助限速。控制电门和制动，左右滑动调走线。'][s.driver]}</p>
 ${choose('throw','滑动行程',['长 · 细调','标准','短 · 灵敏'])}
 ${choose('feedback','路感振动',['关闭','开启'])}
 ${choose('cam','驾驶视角',cameras)}
 ${choose('line','引导线',['关闭','开启'])}
 ${choose('quality','画质',['流畅','均衡','精细'])}
 ${slider('music','背景音乐')}${slider('sound','驾驶音效')}
 <div class="setting"><b>音乐播放器</b>${btn('mute',s.mute?'取消静音':'静音','mini',s.mute?'mute':'audio')}${btn('nextTrack',song==='grid'?'GRID　124 BPM':'APEX　144 BPM','mini','skip')}${btn('follow','随场景切换',locked?'mini':'mini selected')}</div></div>`
}
export function scoreInfo(r){
 return `<div class="rule"><div><small>原始时间</small><strong>${clock(r.raw)}</strong></div><div><small>倒桩 × ${r.hits}　出界 × ${r.oc}</small><strong>+${fmt(r.pen)} s</strong></div><div><small>修正计时</small><strong>${r.dnf?'DNF':clock(r.t)}</strong></div></div>
 ${r.e===1?'<p>'+r.laps.map((v,i)=>['右环热身','右环计时','左环热身','左环计时'][i]+' '+clock(v)).join('　')+'</p>':''}
 ${r.e===3?'<p>完成 '+r.laps.length+' / '+(r.totalLaps||20)+' 圈　·　修正能耗 '+r.net.toFixed(3)+' kWh　·　耐久 '+fmt(r.speed)+' 分，效率 '+fmt(r.eco)+' 分</p>':''}
 <p>${currentRecord(r)&&[r.peakTemp,r.peakKW,r.pduWh,r.recovered].every(Number.isFinite)?'峰值 '+fmt(r.peakKW)+' kW　·　最高胎温 '+r.peakTemp.toFixed(1)+' °C　·　配电损耗 '+fmt(r.pduWh)+' Wh'+(r.e===3?'　·　回收 '+fmt(r.recovered)+' kWh':''):'旧版记录 · 本次重新标定前的成绩'}</p>
 <p>${r.dnf?'退赛原因　'+r.dnf+'<br>':''}${r.mode}${r.trim?' · 弯前控速':''}　·　${r.setup.map((a,i)=>parts[i][a+1]).join(' / ')}</p>`
}
export function ruleInfo(i){
 return `<div class="scroll"><p>${notes[i]}</p>
 <div class="rule"><div><small>2026 最快修正时间</small><strong>${clock(fastest[i])}</strong></div><div><small>完成分 / 满分</small><strong>${[3.5,2.5,7.5,50][i]} / ${caps[i]}</strong></div><div><small>计分截止时间</small><strong>${clock(fastest[i]*[1.5,1.25,1.45,1.5][i])}</strong></div></div>
 <p>按《2026 中国大学生方程式系列赛事规则》${['D5.8','D6.8','D7.8','D8.19 和 D8.22'][i]} 计算。修正用时超过上限只计完成分。${i===3?'效率另计 100 分。未完赛按有效圈数比例给分，最多 20 分。':''}</p>
 <p>黄色提示接近建议速度，红色提示提前减速。手动用 W / S 或 ↑ / ↓ 控制电门和制动，A / D 或 ← / → 转向，C 换视角，Esc 暂停。</p></div>`
}
export const sources=`<div class="scroll"><h3>河北工业大学兴冀电车队　E70</h3>
<p>车身按涂装参考图和传承资料重建，贴花来自你提供的 KeyShot 包。未直接导入 BIP 内部装配。原厂双 208 后驱、H38、507.3 V 和 16 Ah 参考 26 赛季电控设计报告。</p><br>
<h3>简化车辆动力学</h3><p>按 2026 赛车信息第 34 页取原车 255 kg，轴距 1.56 m，轮距 1.22 / 1.20 m，额定 444.6 V，电量 7.1 kWh。80 kg 车手、270 mm 质心高度和 4∶1 减速比沿用设计稿假设。轮胎有效半径约 203 mm。配电损耗、轴荷、气动、胎温与磨耗随驾驶变化。改装参数见车库「标定依据」。赛场采用机场围场风格。耐久赛参考本机 WE3X_2014_naijiu.lyt 桩位、检查点和平均坡向拟合，赛道路面与景物独立构建。单圈和七圈练习保留约 1.408 km 圈长，正式赛缩放至 1.375 km。</p><br>
<h3>计分和排名</h3>
<p>使用 <a target="_blank" rel="noopener" href="https://site.formulastudent.cn/news/detail/288">2026 蔚来杯成绩公告</a> 中 77 支车队的总分和四项最快修正时间。保留 76 队公布分数，用玩家成绩替换 E70。可切换公告总分排序与 D8.6.1 耐久完赛优先。动态赛不限重试，前三项保留最佳，耐久重赛替换。可跨配置参赛，托管记录另标。</p>
<p>电车效率按放电扣除 90% 回收电量。用公告最低能耗 2.559 kWh，最快圈组总时间 1314.636 秒和效率冠军 1483.235 秒代替未公开的未罚计时来估算效率因子。未完赛或原始时间超过最快的 1.333 倍，效率计零分。</p><br>
<h3>音乐与技术</h3><p>原创合成音乐 GRID 和 APEX。渲染采用 Three.js，许可随 HTML 打包。游戏可离线运行，浏览器本地保存进度。</p></div>`

