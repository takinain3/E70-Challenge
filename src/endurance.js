import {currentRecord} from './vehicle.js'
import {clock,fmt} from './season.js'
import {trackMap} from './track.js'
import {btn} from './views.js'
const inks=['#dfff40','#51e4f0','#83a2ff','#ffad68']
const clockOr=t=>t?clock(t):'—'
export function diagram(t){
 const {xy,d}=trackMap(t,360,32)
 const points=[0,...t.stations,t.L]
 function xyAt(s){
  const p=t.path(s)
  return xy(p.x,p.z).map(n=>+n.toFixed(2))
 }
 return `<svg class="course-diagram" viewBox="0 0 360 360" role="img" aria-label="2014 耐久路线及三个计时点"><path d="${d}" fill="none" stroke="#030d23" stroke-width="13"/>
 ${inks.map((c,i)=>{
   const start=points[i],end=points[i+1],p=xyAt(start),tangent=t.path(start).h
   let seg='M'+p
   for(let s=start+1.5;s<end;s+=1.5)seg+='L'+xyAt(s)
   seg+='L'+xyAt(end)
   return `<path stroke="${c}" stroke-linecap="round" fill="none" d="${seg}" stroke-width="5.3"/>
    <g transform="translate(${p})"><circle fill="${c}" stroke="#051127" stroke-width="3" r="12"/>
    <text font-weight="900" text-anchor="middle" y="5" fill="#071126" font-size="14">${i||'起'}</text></g>
    <g transform="translate(${xyAt(start+31)}) rotate(${t.path(start+31).h*180/Math.PI})"><path fill="#fff" stroke="#041332" stroke-width="1.7" d="M0 -9L7 6L0 3L-7 6Z"/></g>`
 }).join('')}
 ${t.apex.map(s=>`<circle cx="${xyAt(s)[0]}" cy="${xyAt(s)[1]}" r="2.9" fill="white" stroke="#061a2d" stroke-width="1"/>`).join('')}</svg>`
}
export function trackBrief(t,state){
 const cards=[
  [1,'单圈熟悉','1.408 km','练习'],
  [7,'七圈长跑','9.856 km','练习'],
  [0,'正式耐久','22.000 km','赛季']
 ]
 return `<div class="track-brief"><div class="course-plate">${diagram(t)}
 <div class="course-strip">${inks.map((c,i)=>`<b style="color:${c}">S${i+1}</b>`).join('')}</div>
 </div><div class="course-lobby">
 <div class="kicker">2014 ENDURANCE　/　WE3X</div>
 <p>3 个计时点　·　12 个路线检查点<br>左手滑动转向，右手横滑换踏板。练习可开弯前控速。</p>
 ${cards.map(([v,title,km,kind])=>{
  const time=v?state.practice?.[v]?.time:currentRecord(state.records[3])&&!state.records[3].dnf?state.records[3].t:0
  const detail=v?(time?'个人最佳　'+clockOr(time):'独立计时 · 不计赛季分'):'16 圈 · 第 8 圈换手'
  return btn('run:'+v,`<div><b>${title}</b><small>${detail}</small></div><div><strong>${km}</strong><small>${kind}</small></div><em>›</em>`,'launch-track'+(v===1?' featured':''))
 }).join('')}
 <div class="course-from">按 WE3X_2014_naijiu.lyt 桩位拟合，正式赛等比缩放。</div>
 </div></div>`
}
export function savePractice(state,r){
 if(!r.practice||r.dnf||!r.laps.length||!['手动转向','运动辅助','拇指转向'].includes(r.mode))return false
 const prev=state.practice[r.practice]
 const times=r.laps.map((v,i)=>v+(r.lapPens[i]||0)),best=Math.min(...times)
 const isBest=!prev||r.t<prev.time
 const isLap=!prev||best<prev.best
 state.practice[r.practice]={time:isBest?r.t:prev.time,best:isLap?best:prev.best,sectors:isLap?r.sectors[times.indexOf(best)]||[]:prev.sectors}
 return isBest
}
export function lapTable(r){
 if(!r.sectors?.length)return ''
 const sums=r.laps.map((v,i)=>v+(r.lapPens?.[i]||0)),best=Math.min(...sums)
 const ideal=inks.map((_,j)=>Math.min(...r.sectors.map(q=>q[j])))
 return `<table class="splits"><thead><tr><th>圈次</th>${inks.map((c,i)=>`<th style="color:${c}">S${i+1}</th>`).join('')}<th>罚时</th><th>修正</th></tr></thead>
 <tbody>${r.sectors.map((q,i)=>`<tr><td>${i+1}</td>${q.map((v,j)=>`<td class="${ideal[j]===v?'pb':''}">${clock(v,3)}</td>`).join('')}<td>+${fmt(r.lapPens?.[i]||0)}</td><td class="${sums[i]===best?'pb':''}">${clock(sums[i])}</td></tr>`).join('')}</tbody></table>`
}
export function practiceResult(r,record){
 const auto=!['手动转向','运动辅助','拇指转向'].includes(r.mode)
 const line=r.dnf?'未完赛　·　'+r.dnf:auto?'辅助试跑　·　不更新个人最佳':record?'刷新个人最佳':'本次练习'
 return `<div class="result-top"><div><small>${line}</small><h1>${r.dnf?'DNF':clock(r.t)}</h1></div><div><small>撞桩 ${r.hits} · 出界 ${r.oc}</small><h1>+${fmt(r.pen)} <span>s</span></h1></div><div><small>修正能耗</small><h1>${r.net.toFixed(2)} <span>kWh</span></h1></div></div>
 <div class="scroll">${lapTable(r)}
 <p>${r.mode}${r.trim?' · 弯前控速':''}　·　独立练习，赛季成绩保持不变。绿色数字为本次各段最快用时。</p></div>`
}
