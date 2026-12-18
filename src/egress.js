import {T,clamp,smooth,lerp} from './lib.js'
import {exitRig} from './egressDriver.js'
import {LIMIT,EXIT_MS,HALF,PERFECT,newTarget,judge} from './egressTiming.js'
import {btn,hit} from './views.js'
import {icon} from './icons.js'
const seconds=t=>(t/1000).toFixed(3)
const pct=x=>x*100/LIMIT+'%'
export class Egress {
 constructor(ui,car,state,audio,save){
  this.ui=ui;this.state=state;this.audio=audio;this.save=save
  this.driver=exitRig(car)
  this.camera=new T.PerspectiveCamera(32,innerWidth/innerHeight,.035,68)
  ui.className='escape'
  ui.innerHTML=`<div class="escape-fade"></div>
   <div class="escape-top row">
   ${btn('leaveEscape','返回赛事','mini','back')}
   <span class="kicker"><b class="stripes"></b>　车检　/　T5.8.1</span>
   <span class="grow"></span>
   <div id="escapeBest"></div>
   ${hit('mute',state.mute?'mute':'audio','声音开关')}${hit('fullscreen','full','全屏')}
   </div>
   <section class="escape-panel">
    <div class="eyebrow kicker">DRIVER EGRESS</div>
    <h1>车手逃生</h1>
    <div class="escape-time"><span id="escClock">0.000</span><span> / 5.000 s</span></div>
    <div class="escape-message" aria-live="polite"><h2 id="escTitle"></h2><p id="escCopy"></p></div>
   </section>
   <section class="quick-stop">
    <div class="meter-area">
     <div class="meter-header"><b id="meterText"></b><span id="meterScore"></span></div>
     <button id="timingBar" aria-label="在指针进入绿色目标区时锁定" type="button">
      <span class="meter-track"><i class="meter-fill"></i><i class="sweet"><b></b></i><i class="cursor"></i></span>
     </button>
     <div class="scale"><span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5 s</span></div>
    </div>
    <button type="button" id="quickAction" class="primary"></button>
   </section>`
  this.el=Object.fromEntries([...ui.querySelectorAll('[id]')].map(n=>[n.id,n]))
  const {quickAction,timingBar}=this.el
  let handled=false
  const lock=e=>{
   handled=false
   if(this.phase!=='running'||e.button!==0||!e.isPrimary)return
   e.preventDefault();handled=true
   this.press(e.timeStamp)
  }
  // Score on initial contact, never on release or a subsequent synthetic click.
  timingBar.onpointerdown=quickAction.onpointerdown=lock
  timingBar.onclick=e=>{if(e.detail===0&&this.phase==='running')this.press(e.timeStamp)}
  quickAction.onclick=e=>{
   if(handled&&e.detail>0){handled=false;return}
   if(e.detail===0&&this.phase==='running')this.press(e.timeStamp)
   else if(this.phase==='ready'||(this.terminal&&performance.now()-this.endedAt>310))this.begin()
  }
  this.reset()
 }
 get terminal(){return this.phase==='pass'||this.phase==='fail'}
 reset(interrupted=false){
  this.rest=false;this.phase='ready';this.now=0;this.target=newTarget();this.verdict=null;this.pose=0;this.switchDone=false;this.finalTick=0
  this.ui.style.setProperty('--sweet',pct(this.target))
  this.ui.style.setProperty('--window',pct(2*HALF))
  this.ui.style.setProperty('--core',100*PERFECT/HALF+'%')
  this.show('ready',interrupted?'已中断，请重新开始':'一次点击，5 秒离车','白色指针进入绿色区域时，点击进度条或锁定键。越靠近中心越好。','开始测试','play','瞄准绿色区','每轮 1 次机会')
  this.refreshBest()
  this.place(0)
 }
 refreshBest(){
  const r=this.state.egress
  this.el.escapeBest.innerHTML=r?`<em>✓ 已通过</em>　最快 <strong>${seconds(r.time)} s</strong>`:'独立车检　·　不计入总分'
 }
 show(phase,title,copy,cta,ico,tips,score){
  this.phase=phase;this.ui.dataset.phase=phase;this.ui.classList.remove('inside')
  const e=this.el
  e.escTitle.textContent=title;e.escCopy.textContent=copy
  e.quickAction.innerHTML=icon(ico)+cta;e.quickAction.disabled=phase==='exiting'
  e.timingBar.disabled=phase!=='running'
  e.meterText.textContent=tips;e.meterScore.textContent=score
  this.dirty=true
 }
 place(ms){
  this.ui.style.setProperty('--cursor',pct(ms))
  this.el.escClock.textContent=seconds(ms)
 }
 begin(){
  if(this.terminal)this.reset()
  if(this.phase!=='ready')return
  this.show('running','看准时机','指针与绿色区重合时点一下。点早或点晚，本轮都会失败。','锁定时机','bolt','点进度条或按空格锁定','仅 1 次')
  this.start=performance.now()
  this.audio.ping(550,.15,.26,0,790)
 }
 press(timestamp){
  if(this.phase!=='running')return
  const now=performance.now()
  // Some WebKit versions report DOM event stamps relative to the Unix epoch.
  const stamp=Number.isFinite(timestamp)&&timestamp>=this.start&&timestamp<=now+1?timestamp:now
  const v=this.verdict=judge(Math.round(stamp-this.start),this.target)
  this.now=v.ms;this.place(v.ms)
  if(!v.landed){this.fail(v.kind);return}
  this.show('exiting',v.kind==='perfect'?'完美命中':'命中目标','解除安全带，取下方向盘。双脚落地后停表。','正在离车','clock','已锁定　'+seconds(v.ms)+' s','距中心 '+Math.abs(v.offset)+' ms')
  this.audio.shift()
 }
 fail(kind){
  this.endedAt=performance.now()
  const late=kind==='late',timeout=kind==='timeout'
  this.show('fail',timeout?'超时，未能逃生':late?'点晚了':'点早了',
   timeout?'5 秒内没有锁定。下次等指针进入绿色区再按。':'指针停在目标区'+(late?'右侧。下次早一点按。':'左侧。下次稍等再按。'),
   '重新挑战','reset','本轮未通过',timeout?'未点击':(late?'晚了 ':'早了 ')+(Math.abs(this.verdict.offset)-HALF)+' ms')
  this.audio.finish(true)
 }
 finish(){
  const v=this.verdict
  if(!v?.landed||v.landed>LIMIT||this.pose<1)return
  this.endedAt=performance.now()
  let best=this.state.egress
  let pb=!best||v.landed<best.time
  this.state.egress={time:Math.min(best?.time??LIMIT,v.landed),error:Math.min(best?.error??HALF,Math.abs(v.offset))}
  this.save();this.refreshBest()
  this.show('pass',v.kind==='perfect'?'完美逃生':'逃生成功',
   '双脚已落地，车检通过。'+(pb?'刷新个人最快用时！':'距 5 秒时限还剩 '+seconds(LIMIT-v.landed)+' 秒。'),
   '再来一次','reset','锁定偏差 '+Math.abs(v.offset)+' ms','最佳偏差 '+this.state.egress.error+' ms')
  this.audio.finish(false)
 }
 key(e){
  if(e.key!==' '&&e.key!=='Enter')return
  if(e.key==='Enter'&&e.target.closest('[data-do]'))return
  e.preventDefault()
  if(e.repeat)return
  if(this.phase==='running')this.press(e.timeStamp)
  else if(this.phase==='ready'||this.terminal&&performance.now()-this.endedAt>310)this.begin()
 }
 interrupt(){
  if(this.phase==='running'||this.phase==='exiting')this.reset(true)
 }
 frame(now){
  if(!this.dirty&&this.phase!=='running'&&this.phase!=='exiting')return false
  if(this.phase==='running'){
   this.now=clamp(Math.floor(now-this.start),0,LIMIT)
   this.place(this.now)
   this.ui.classList.toggle('inside',Math.abs(this.now-this.target)<=HALF)
   if(this.now>=LIMIT)this.fail('timeout')
  }
  if(this.phase==='exiting'){
   this.now=clamp(Math.floor(now-this.start),this.verdict.ms,this.verdict.landed)
   this.pose=clamp((this.now-this.verdict.ms)/EXIT_MS,0,1)
   this.el.escClock.textContent=seconds(this.now)
   if(this.pose>.315&&this.finalTick<1){
    this.finalTick=1;this.el.escCopy.textContent='方向盘已取下，车手正从侧面离车。';this.audio.click()
   }
   if(this.pose>.89&&this.finalTick<2){this.finalTick=2;this.audio.burst(170,.48,.23)}
  }
  if(this.now>405&&!this.switchDone){this.switchDone=true;this.audio.click()}
  // The meter is DOM-based; keep it moving at display rate without redrawing a stationary car.
  const render=this.dirty||this.now<890||this.phase==='exiting'||!this.rest
  this.rest=this.now>=890
  if(render){
   this.driver.pose(this.pose,this.now/1000)
   const k=smooth(this.pose,.11,.685),aspect=innerWidth/innerHeight
   const cam=this.camera,a=lerp(2.275,2.56,k),e=lerp(.241,.165,k)
   const cx=lerp(.015,.28,k),cy=lerp(.542,.785,k),z=-.07
   const d=Math.max(lerp(5.8,6.77,k),5.96/(aspect*.62))
   cam.aspect=aspect
   cam.position.set(cx+d*Math.sin(a)*Math.cos(e),cy+d*Math.sin(e),z+d*Math.cos(a)*Math.cos(e))
   cam.lookAt(cx,cy,z);cam.updateProjectionMatrix()
   cam.projectionMatrix.elements[8]=.32;cam.projectionMatrix.elements[9]=-.173
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  this.dirty=false
  if(this.phase==='exiting'&&this.pose===1)this.finish()
  return render
 }
 dispose(){this.driver.dispose();this.ui.removeAttribute('style');delete this.ui.dataset.phase}
}
