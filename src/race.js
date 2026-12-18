import {installThumb,approachSpeed,trimPedals} from './thumb.js'
import {Recorder} from './replay.js'
import {Sim,DT} from './physics.js'
import {trackMap,angle,clamp,LAP} from './track.js'
import {names,clock,fmt,outcome} from './season.js'
import {icon} from './icons.js'
import {hit,btn,cameras,drivers} from './views.js'
const {min,max,round,abs,floor}=Math
export class Race{
 constructor(root,t,setup,state,auto,cb){
  this.ui=root;this.t=t;this.cb=cb;this.state=state
  this.ready=auto?1.81:3.11;this.event=t.e;this.auto=this.beganAuto=auto;this.stint=auto?'托管':drivers[state.driver]
  this.speedKey=t.practice?'trimStudy':'trimRace'
  this.useTrim=state[this.speedKey]??!!t.practice;this.didTrim=false
  this.rate=1;this.debt=0;this.paused=false;this.ended=false;this.keys={};this.touch={};this.points=new Map();this.interlock=0;this.vibration=0
  this.sim=new Sim(t,setup,(k,d)=>this.notify(k,d))
  this.reel=new Recorder();this.pad=0;this.clock=0;this.lastCount=4;this.bannerTime=0;this.lastUi=-1;this.cadence=0
  this.map=trackMap(t,146,14)
  const label=['75 m','右环 1 / 2','805 m','01 / '+t.laps][t.e]
  root.innerHTML=`<div class="visor"></div><div class="race-progress"><i id="bar"></i></div>
  <div class="timing"><div class="row"><b>${t.practice?'2014 练习':names[t.e]}</b><em id="lap">${label}</em></div>
  <div class="time"><strong id="timer">00.000</strong><small id="fine">+0.00</small></div>
  <div class="row"><span id="aux"></span><span id="thermal" class="cold">胎温 28°C</span></div></div>
  <div id="sectorStrip" ${t.e!==3?'hidden':''}><span id="sectorText">S1</span><div id="sectorTicks"><i></i><i></i><i></i><i></i></div><b id="delta"></b></div>
  <div class="race-utils row">
   ${btn('ai',auto?'接管':'托管','hud-btn','auto')}${btn('faster','×1','hud-btn')}
   ${hit('camera','photo','切换视角')}${hit('options','settings','驾驶设置')}${hit('pause','pause','暂停比赛')}
  </div>
  ${t.e>0?`<div class="radar"><svg viewBox="0 0 146 146"><path stroke="#020910ae" stroke-width="10" fill="none" d="${this.map.d}"/><path stroke="#f0f6ff" stroke-width="4.1" fill="none" d="${this.map.d}"/>${t.stations.map((s,i)=>{const p=t.path(s),[x,y]=this.map.xy(p.x,p.z);return `<circle cx="${x}" cy="${y}" r="3.7" fill="#7ce4ff" stroke="#0b2639" stroke-width="1.9"/>`}).join('')}<path id="localArc" stroke="#ddff34" stroke-width="5" fill="none" stroke-linecap="round"/><path id="pointer" d="M0 -9L7 7L0 4L-7 7Z" fill="#e0ff34" stroke="#18202e" stroke-width="2"/></svg></div>`:''}
  <div id="speedBox"><button type="button" data-do="paceAssist" id="paceAssist" aria-label="弯前控速"></button><div id="pace"></div></div><div id="banner"></div><div id="impact"></div><div id="launch"></div>
  <div id="manual">
   ${t.e>1?btn('recover','复位 +20s','recover','reset'):''}
   <div class="steer-pad" id="steer" role="slider" aria-label="按住左右滑动转向" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" tabindex="0">
    <div id="thumbRail" class="thumb-rail"><div class="ring"></div><div class="hub">${icon('wheel')}</div>
    <div class="rails"><i></i><b></b></div>
    <div class="thumb-label"><span>‹</span><em id="steerHint">按住左右滑动</em><span>›</span></div></div>
   </div>
   <div class="pedals"><div id="brake" class="pedal" role="button" aria-label="刹车"><i></i><b>刹车</b><span></span></div><div id="gas" class="pedal" role="button" aria-label="电门"><i></i><b>电门</b><span></span></div></div></div>
  <div id="autoNotice">${icon('auto')} 托管驾驶</div>
  <div id="dash">
   <div class="numbers"><em id="gear">N</em><strong id="kmh">000</strong><div class="units"><span>KM/H</span><b id="power">0 kW</b></div></div>
   <div id="contact"><span id="axleFlag"></span><span id="latG"></span></div>
   <div class="rpm"><i id="rpm"></i></div>
   <div class="battery">${icon('bolt')}<strong id="soc">100%</strong><span id="energy">0.00 kWh</span></div>
  </div>`
  this.h=Object.fromEntries([...root.querySelectorAll('[id]')].map(o=>[o.id,o]))
  this.h.fast=root.querySelector('[data-do=faster]')
  this.h.auto=root.querySelector('[data-do=ai]')
  this.controlUI()
  this.releaseTouch=installThumb(this)
  this.hud()
 }
 get canTrim(){return this.t.e>=2&&this.state.driver===1&&!this.auto}
 get trimming(){return this.canTrim&&this.useTrim}
 controlUI(){
  this.h.paceAssist.hidden=!this.canTrim
  this.h.paceAssist.className=this.trimming?'selected':''
  this.h.paceAssist.textContent='控速 '+(this.trimming?'开':'关')
  this.h.paceAssist.setAttribute('aria-pressed',String(this.trimming))
  this.h.manual.hidden=this.auto;this.h.autoNotice.hidden=!this.auto;this.h.fast.hidden=!this.auto
  this.h.auto.innerHTML=icon('auto')+(this.auto?'接管':'托管')
  this.h.fast.textContent='×'+this.rate;this.h.auto.classList.toggle('selected',this.auto)
 }
 action(id){
  if(this.paused||this.ended)return
  if(id==='pause')return this.cb.pause()
  if(id==='recover'&&this.t.e>1&&!this.sim.finished&&!this.ready){
   this.resetKeys();this.sim.respawn();return
  }
  if(id==='paceAssist'&&this.canTrim){
   this.useTrim=!this.useTrim;this.state[this.speedKey]=this.useTrim
   this.controlUI();this.cb.save()
   this.notice(this.useTrim?'弯前控速开启 · 方向由你控制':'自主控速')
   return
  }
  if(id==='camera'){
   this.state.cam=(this.state.cam+1)%3;this.cb.save();this.notice(cameras[this.state.cam])
  }
  if(id==='ai'){
   this.auto=!this.auto;this.rate=1;this.stint='人机接力';this.resetKeys()
   this.controlUI();this.notice(this.auto?'托管已接手':drivers[this.state.driver])
  }
  if(id==='faster'&&this.auto){
   this.rate=({1:4,4:12,12:32,32:1})[this.rate];this.controlUI()
  }
 }
 resetKeys(){this.keys={};this.releaseTouch?.();this.pad=0}
 key(e,on){
  const k=e.key.toLowerCase()
  if(on&&!e.repeat&&k==='c')return this.action('camera')
  if(on&&!e.repeat&&k==='p')return this.cb.pause()
  if(on&&!e.repeat&&k==='t')return this.action('ai')
  if(on&&!e.repeat&&k==='r'&&this.t.e>1&&!this.sim.finished&&!this.ready){this.sim.respawn();return}
  let a={arrowup:'gas',w:'gas',arrowdown:'brake',s:'brake',' ':'brake',arrowright:'right',d:'right',arrowleft:'left',a:'left'}[k]
  if(!a||this.paused||this.ended)return
  if(this.auto&&on)this.action('ai')
  this.keys[a]=+on;e.preventDefault()
 }
 notice(s,bad=false,ttl=1.55){
  this.h.banner.textContent=s;this.h.banner.className=bad?'bad':''
  this.bannerTime=ttl
 }
 notify(k,d){
  const a=this.sim
  if(k==='penalty'){
   this.notice(d.reason+'　+'+fmt(d.sec)+' 秒',true)
   if(d.reason==='撞倒桩桶'){
    this.cb.audio.hit()
    if(!this.auto&&this.state.feedback&&navigator.vibrate)navigator.vibrate(28)
   }
   }else if(k==='sector'){
   const n=a.splits.length,j=n-1
   const last=a.sectors.at(-1)?.[j]??this.state.practice?.[this.t.practice]?.sectors?.[j]
   const diff=last?d-last:0
   this.h.delta.className=!last?'':diff>0?'lost':'gained'
   this.h.delta.textContent=last?(diff>0?'+':'')+diff.toFixed(2):clock(d,2)
   this.splitUntil=this.clock+5
  }else if(k==='lap'&&this.t.e===3)this.notice('第 '+a.laps.length+' 圈　'+clock(d))
  else if(k==='swap'){
   if(d)this.cb.pit()
   else this.notice('换手完成　·　车手 B')
  }else if(k==='line'){
   this.notice('冲线　·　自动制动')
  }else if(k==='finish'){
   this.ended=true;this.cb.audio.idle();this.cb.audio.finish(!!d)
   this.resetKeys()
   const r=outcome(this.event,a,this.state.parts,this.stint)
   r.trim=this.didTrim;this.cb.finish(r)
  }
 }
 pause(){this.paused=true;this.resetKeys();this.cb.audio.idle()}
 resume(){
  if(this.sim.pit){this.sim.pit=false;this.ready=2.8;this.lastCount=4}
  this.paused=false;this.resetKeys();this.debt=0;this.lastUi=-1;this.controlUI()
  if(!this.auto&&this.stint!==drivers[this.state.driver]&&this.stint!=='人机接力')this.stint='混合驾驶'
 }
 destroy(){this.resetKeys();this.cb.audio.idle()}
 tick(dt){
  let a=this.sim,h=this.h,k=this.keys,f=this.touch
  if(this.ended||this.paused)return
  this.clock+=dt
  if(this.bannerTime>0){this.bannerTime-=dt;if(this.bannerTime<=0)h.banner.textContent=''}
  if(this.ready>0){
   this.ready=max(0,this.ready-dt)
   let n=min(3,Math.ceil(this.ready))
   if(n!==this.lastCount){
    this.lastCount=n;this.cb.audio.count(n)
    h.launch.innerHTML=`<div class="lights ${n?'':'go'}">${[3,2,1].map(i=>'<i class="'+(i>=n?'lit':'')+'"></i>').join('')}</div><strong>${n||'GO'}</strong><span>${this.auto?'自动驾驶 · 点击接管':drivers[this.state.driver]+'　/　按住电门起步'}</span>`
   }
   if(!n)this.go=this.clock+.68
   return
  }
  if(h.launch.innerHTML&&this.clock>=this.go)h.launch.innerHTML=''
  let target=(k.right||0)-(k.left||0)
  let gas=max(k.gas||0,f.gas||0),brake=max(k.brake||0,f.brake||0)
  
  this.debt+=min(.1,dt)*this.rate
  while(this.debt+1e-9>=DT&&!this.paused&&!this.ended){
   this.pad+=clamp(target-this.pad,-DT*(target?3.36:8.6),DT*(target?3.36:8.6))
   this.interlock=max(0,this.interlock-DT)
   const pedal=this.interlock||brake>.015?0:gas
   const cmd=this.trimming?trimPedals(a,pedal,brake):{gas:pedal,brake}
   if(this.trimming&&a.timer)this.didTrim=true
   a.tick(DT,{gas:cmd.gas,brake:cmd.brake,steer:f.steer||this.pad,auto:this.auto,assist:this.state.driver})
   this.reel.snapshot(a);this.debt-=DT
  }
  if(!this.ended&&!this.paused)this.cb.audio.drive(a)
  if(this.clock-this.lastUi>.027||a.done){this.hud();this.lastUi=this.clock}
 }
 hud(){
  let a=this.sim,h=this.h,e=this.event,t=this.t,kph=round(a.speed*3.6),limit=round((this.trimming?approachSpeed(a):a.limit)*3.6)
  h.timer.textContent=clock(a.time);h.fine.textContent='+'+fmt(a.pen)+' s';h.fine.classList.toggle('bad',!!a.pen)
  h.kmh.textContent=String(kph).padStart(3,'0')
  h.power.textContent=(a.pwr<-.5?'−':'')+round(abs(a.pwr))+' kW';h.power.classList.toggle('regen',a.pwr<0)
  let saving=e===3&&a.ecoPace<.995&&!a.finished
  h.energy.className=saving?'caution':''
  h.energy.textContent=saving?(this.auto||this.state.driver===2?'节电配速':'建议收电'):a.net.toFixed(2)+' kWh'
  h.soc.textContent=round(a.soc*100)+'%';h.soc.style.color=a.soc<.15?'#ff895d':''
  h.gear.textContent=a.speed>.2?'D':'N'
  h.rpm.style.transform='scaleX('+clamp(a.speed/34,0,1)+')'
  h.impact.style.opacity=String(a.jolt*8)
  h.bar.style.transform='scaleX('+clamp(a.front/t.end,0,1)+')'
  if(!this.auto){
   if(this.state.feedback&&this.clock>this.vibration&&a.speed>4&&navigator.vibrate&&this.points.size&&(a.abs||a.slide>.48)){
    this.vibration=this.clock+.27;navigator.vibrate(a.abs?11:7)
   }
   h.steer.style.setProperty('--steer',String(this.touch.steer||this.pad))
   h.steer.style.setProperty('--road',clamp(a.steer/max(.03,a.steerMax),-1,1))
   if(this.touch.steer!=null&&h.steer.classList.contains('active')){
    const v=round(this.touch.steer*100)
    h.steerHint.textContent=v<0?'左 '+abs(v)+'%':v>0?'右 '+v+'%':'回正'
   }else h.steerHint.textContent='按住左右滑动'
   h.gas.style.setProperty('--level',a.gas);h.brake.style.setProperty('--level',a.brake)
  }
  h.latG.textContent=(abs(a.ay)/9.81).toFixed(2)+' G'
  h.axleFlag.textContent=a.abs?'ABS':a.tc?'TC':a.slide>.34?'滑移':a.pwr<-.7?'回收':''
  h.axleFlag.className=a.pwr<-.7&&!a.abs?'regen':''
  if(e===3){
   const n=a.finished?4:a.splits.length
   if(this.sectorIndex!==n){
    this.sectorIndex=n
    h.sectorText.textContent=a.finished?'FIN':'S'+(n+1)
    Array.from(h.sectorTicks.children).forEach((el,i)=>{el.className=i<n?'complete':i===n?'current':''})
   }
   if(this.clock>(this.splitUntil||0)){h.delta.className='';h.delta.textContent=clock(max(0,a.time-a.lastLap),2)}
  }
  if(h.pointer){
   let [x,z]=this.map.xy(a.x,a.z)
   if(t.e>=2){
    let d=''
    for(let i=-2;i<=16;i++){
     let p=t.path(a.s+i*3.1),[xz,zz]=this.map.xy(p.x,p.z)
     d+=(i===-2?'M':'L')+xz.toFixed(1)+','+zz.toFixed(1)
    }
    h.localArc.setAttribute('d',d)
   }
   h.pointer.setAttribute('transform','translate('+x+' '+z+') rotate('+(a.h*180/Math.PI)+')')
  }
  h.lap.textContent=e===3?'圈 '+String(a.currentLap).padStart(2,0)+' / '+t.laps:e===1?['右环 1/2','右环 2/2','左环 1/2','左环 2/2'][a.currentLap-1]:Math.ceil(clamp(t.end-a.front,0,t.end))+' m'
  h.aux.textContent=(e===1?(a.currentLap%2===0?'计时圈':'准备圈')+' · ':'')+'倒桩 '+a.hits+(e===3?' · '+(max(0,a.s)/1000).toFixed(1)+' km':'')
  h.thermal.textContent='胎温 '+round(a.temp)+'°C'
  h.thermal.className=a.temp>a.v.rubber.opt+12?'hot':a.temp<a.v.rubber.opt-14?'cold':'normal'
  if(a.finished){h.pace.textContent='';return}
  if(a.out){h.pace.textContent='驶回赛道';h.pace.className='warn';return}
  if(!a.speed&&!a.timer){if(!this.auto&&this.clock>5.2)h.pace.textContent='按住电门起步';return}
  let brake=kph>limit+3||this.trimming&&a.brake>.21
  let dir=e===1?(a.s>2*LAP-8?'← 左环':'右环 →'):e>1?(t.path(a.s+max(5,a.speed*.62)).k>.014?'↱':t.path(a.s+max(5,a.speed*.62)).k<-.014?'↰':'↑'):''
  h.pace.textContent=e===0?'':(brake?(this.trimming?'减速 ':'刹车 '):dir+' ')+limit+' km/h'
  h.pace.className=brake?'warn':''
 }
}
