import teams from './teams.json'
import {calibrationFor} from './vehicle.js'
import {validBest} from './egressTiming.js'
const {max,min,abs}=Math
const finishers=new Set('27 03 09 26 36 01 19 85 05 12 47 10 20 11 46 91 08 43 16 37 31 44 53 23 35 65 40 30 62 74 76 13 64'.split(' ').map(x=>'E'+x))
export const names=['直线加速','八字绕环','高速避障','耐久与效率']
export const english=['ACCELERATION','SKIDPAD','AUTOCROSS','ENDURANCE']
export const distance=['75 m','4 圈','805 m','22 km']
export const baseStatic=[45.25,57.62,73.46],staticLimits=[75,100,150],staticLabels=['商业报告','成本与制造分析','赛车设计']
export const fastest=[3.68,4.95,59.263,1314.636],caps=[75,50,150,300]
export const parts=[
 ['驱动系统','双 208 · 后驱','三电机 · 前二后一','四电机 · 四轮独立'],
 ['高压配电盒','原厂铜排','低阻母排','轻量配电盒'],
 ['电控策略','原厂 TC + 电子差速','起步优先','矢量控制 + 回收'],
 ['车架','钢管桁架','轻量钢管','碳纤维单体壳'],
 ['空气动力','标准翼组','低阻翼组','高下压力翼组'],
 ['轮胎','原车 16″ 光头胎','耐久配方','冲刺软胎'],
 ['悬架','推杆双横臂','可调阻尼','轻量竞赛悬架']
]
export const traits=[
 '三电机前轮独立，后轴单电机配限滑差速器。四电机整套换装，四轮独立驱动。均限 80 kW。',
 '显示 80 kW、444.6 V 时的配电损耗。低阻母排发热更少，轻量方案更轻。',
 '原车已有防滑和横摆补偿。起步策略响应更快，矢量策略提高回收上限和弯中分配能力。',
 '车架改变总质量、转动惯量和抗扭刚度。单体壳数值为带安装件的游戏估算。',
 '相同车速下，下压力能增加轮胎载荷，风阻会消耗功率。空气动力随速度平方变化。',
 '软胎升温快，长距离更容易热衰减。耐久胎冷态偏弱，热态和连续圈更稳定。',
 '阻尼决定车身侧倾的过渡速度。弹簧刚度和车架柔性共同影响弯中姿态。'
]
export const round=x=>Math.round(x*100)/100
export const fmt=x=>(+x).toFixed(2)
export function clock(t,precision=3){
 let q=Math.round(t*10**precision),sec=Math.floor(q/10**precision),fr=q%10**precision
 return (sec>=60?Math.floor(sec/60)+':':'')+String(sec%60).padStart(2,'0')+'.'+String(fr).padStart(precision,'0')
}
export {config} from './vehicle.js'
export function points(e,t){
 const ratio=[1.5,1.25,1.45,1.5][e],base=[3.5,2.5,7.5,50][e],exp=e===1?2:1
 return round(base+(caps[e]-base)*max(0,min(1,((ratio*fastest[e]/t)**exp-1)/(ratio**exp-1))))
}
export function efficiency(t,net){
 // D8.22. Corrected time in the public endurance sheet approximates unpenalized reference times.
 if(t<=0||t>1314.636*1.333||net<=0)return 0
 const f=max(.1,1314.636/t*(2.559/net)**2)
 return round(max(0,min(100,100*(1-.1/f)/(1-.1*1483.235/1314.636))))
}
export function outcome(e,sim,setup,mode){
 const raw=e===1&&!sim.dnf?(sim.laps[1]+sim.laps[3])/2:sim.time
 const t=Math.round((raw+sim.pen)*1e3)/1e3
 const net=sim.used-.9*sim.rec
 const speed=sim.t.practice?0:sim.dnf?(e===3?round(20*sim.laps.length/sim.t.laps):0):points(e,t)
 const eco=e===3&&!sim.dnf&&!sim.t.practice?efficiency(raw,net):0
 return {e,t,raw,speed,eco,practice:sim.t.practice,totalLaps:sim.t.laps,lapPens:sim.lapPens.slice(),sectors:sim.sectors.map(s=>s.slice()),calibration:calibrationFor(setup),peakTemp:round(sim.maxTemp),recovered:round(sim.rec),peakKW:round(sim.maxPower/1000),pduWh:round(sim.pduWh),pts:round(speed+eco),dnf:sim.dnf||'',net,pen:sim.pen,hits:sim.hits,oc:sim.offCount,laps:[...sim.laps],setup:[...setup],mode}
}
export function ranking(state,results=state.records){
 const total=round([...state.static,...results.map(r=>r?.pts||0)].reduce((a,b)=>a+b,0)-state.ded)
 const rows=teams.map(([id,n,t])=>id==='E70'?{id,n,t:total,finish:!!results[3]&&!results[3].dnf}:{id,n,t,finish:finishers.has(id)})
 rows.sort((a,b)=>(state.strict?(+b.finish- +a.finish):0)||b.t-a.t)
 return {total,rows,rank:rows.findIndex(x=>x.id==='E70')+1}
}
export function addScore(state,r){
 if(r.practice)return false
 let prev=state.records[r.e]
 if(r.e===3||!prev||(!r.dnf&&(prev.dnf||r.t<prev.t))){state.records[r.e]=r;return true}
 return false
}
export function validPractice(source){
 const clean={}
 for(let key of [1,7]){
  const p=source?.[key]
  if(!p||!Number.isFinite(p.time)||p.time<1||p.time>1e6||!Number.isFinite(p.best)||p.best<1||p.best>p.time+.002)continue
  const valid=Array.isArray(p.sectors)&&p.sectors.length===4&&p.sectors.every(n=>Number.isFinite(n)&&n>0&&n<p.best)
  clean[key]={best:p.best,time:p.time,sectors:valid?p.sectors.slice():[]}
 }
 return clean
}
export function createState(){
 return {parts:[0,0,0,0,0,0,0],records:[null,null,null,null],static:[...baseStatic],ded:0,strict:false,music:54,sound:72,driver:1,throw:1,feedback:1,practice:{},cam:0,line:true,quality:1,e:3,ghosts:[],preset:null,egress:null}
}
const key='xj-e70-3d-26.1'
export function restore(){
 const s=createState()
 try{
  let d=JSON.parse(localStorage.getItem(key))
  if(d?.parts?.length===7&&d.records?.length===4&&d.static?.length===3)return Object.assign(s,d,{egress:validBest(d.egress),practice:validPractice(d.practice),throw:[0,1,2].includes(d.throw)?d.throw:1,feedback:d.feedback===0?0:1})
 }catch{}
 return s
}
export function persist(s){try{localStorage.setItem(key,JSON.stringify(s));return true}catch{return false}}
