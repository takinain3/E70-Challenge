import {clamp} from './track.js'
const {abs,max,min,sign}=Math
// CSS pixels. Size from the short edge of the viewport (landscape phone).
// The exponential part progressively brings in large angles at the ends.
export const reach=(height,setting)=>clamp(height*.175,54,92)*([1.22,1,.762][setting]||1)
export function shape(distance,span){
 const dead=clamp(span*.048,2.2,4.4)
 const x=clamp((abs(distance)-dead)/(span-dead),0,1)
 return sign(distance)*x*(.345+.655*x)
}
// One track pad owner, several possible pedal contacts. Each contact is captured
// by its original element even when the thumb rolls across the gap between pedals.
export function installThumb(race){
 const {h,points,state}=race
 let owner=null
 // Chrome and WebViews may suppress click immediately after a slide or on a
 // non-primary touch. Activate HUD buttons on the captured touch-up itself.
 const down=new Map()
 for(const el of race.ui.querySelectorAll('button[data-do]')){
  el.onpointerdown=e=>{
   if(e.pointerType!=='touch'&&e.pointerType!=='pen')return
   e.preventDefault();down.set(e.pointerId,el)
   try{el.setPointerCapture(e.pointerId)}catch{}
  }
  el.onpointercancel=el.onlostpointercapture=e=>down.delete(e.pointerId)
  el.onpointerup=e=>{
   if(down.get(e.pointerId)!==el)return
   down.delete(e.pointerId)
   e.preventDefault()
   const r=el.getBoundingClientRect()
   race.lastTap={time:performance.now(),x:e.clientX,y:e.clientY}
   if(e.clientX<r.left-6||e.clientX>r.right+6||e.clientY<r.top-6||e.clientY>r.bottom+6)return
   if(!race.ended&&!race.paused)race.cb.act(el.dataset.do)
  }
 }
 const bar=h.thumbRail
 function steer(e,p){
  const d=e.clientX-p.origin
  let reach=d<0?p.left:p.right
  if(abs(d)>reach){
   p.origin=e.clientX-sign(d)*reach
  }
  const displacement=clamp(e.clientX-p.origin,-p.left,p.right)
  race.touch.steer=shape(displacement,reach)
  h.steer.style.setProperty('--anchor',clamp(p.origin-p.rect.left,bar.offsetWidth*.50+3,p.rect.width-bar.offsetWidth*.50-3)+'px')
  h.steer.style.setProperty('--raw',String(displacement/reach))
  h.steer.style.setProperty('--steer',String(race.touch.steer))
  h.steer.setAttribute('aria-valuenow',Math.round(race.touch.steer*100))
 }
 function pedals(){
  let gas=0,brake=0
  for(const p of points.values()){
   if(p.k==='gas')gas=max(gas,p.level)
   if(p.k==='brake')brake=max(brake,p.level)
  }
  if((race.touch.brake||0)>.015&&brake<=.015&&gas>.015)race.interlock=.095
  race.touch.gas=brake>.015?0:gas
  race.touch.brake=brake
  h.gas.classList.toggle('down',!!race.touch.gas)
  h.brake.classList.toggle('down',!!brake)
 }
 function lost(e){
  if(!points.has(e.pointerId))return
  points.delete(e.pointerId)
  if(owner===e.pointerId){
   owner=null;race.touch.steer=0
   h.steer.style.setProperty('--raw','0');h.steer.style.setProperty('--steer','0')
   h.steer.classList.remove('active')
   h.steer.setAttribute('aria-valuenow','0')
  }else pedals()
 }
 for(const k of ['steer','gas','brake']){
  const pad=h[k]
  pad.onpointerdown=e=>{
   if(race.paused||race.ended||race.auto||(e.pointerType==='mouse'&&e.button!==0))return
   e.preventDefault()
   const rect=pad.getBoundingClientRect()
   const p={k,rect,start:e.clientY,origin:e.clientX,level:1}
   if(k==='steer'){
    if(owner!==null)return
    owner=e.pointerId
    const span=reach(innerHeight,state.throw)
    p.left=min(span,max(23,p.origin-6))
    p.right=min(span,max(23,innerWidth-p.origin-6))
    h.steer.classList.add('active')
    steer(e,p)
   }else{
    const b=h.brake.getBoundingClientRect(),g=h.gas.getBoundingClientRect()
    p.centre=(b.right+g.left)/2
    p.travel=clamp(.167*innerHeight,46,87)
   }
   points.set(e.pointerId,p)
   try{pad.setPointerCapture(e.pointerId)}catch{}
   if(k!=='steer')pedals()
  }
  pad.onpointermove=e=>{
   const p=points.get(e.pointerId)
   if(!p)return
   if(p.k==='steer'){steer(e,p);return}
   const x=e.clientX-p.centre
   const next=x>5?'gas':x< -5?'brake':p.k
   if(next!==p.k){p.k=next;p.start=e.clientY;p.level=1}
   // Relative travel, with a short quiet region: tiny finger tremors never drop
   // a full-pedal request. Down feathers off, back up winds it on again.
   p.level=clamp(1-max(0,e.clientY-p.start-5)/p.travel,0,1)
   pedals()
  }
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=lost
 }
 return ()=>{
  for(let [id,p] of points){
   const pad=h[p.k]
   if(pad.hasPointerCapture(id))pad.releasePointerCapture(id)
  }
  owner=null;points.clear();down.clear()
  h.steer.classList.remove('active');h.gas.classList.remove('down');h.brake.classList.remove('down')
  h.steer.style.setProperty('--raw','0');h.steer.style.setProperty('--steer','0')
  h.steer.setAttribute('aria-valuenow','0')
  race.touch={};race.interlock=0
 }
}

// Longitudinal training aid. This module can only trim the throttle or add
// braking. There is no steering input, steering output, or trajectory correction.
export function approachSpeed(a){
 const s=a.s
 return .835*Math.min(a.limit,a.speedAt(s+1.65),a.speedAt(s+3.25))
}
export function trimPedals(a,gas,brake){
 const excess=a.speed-approachSpeed(a)
 const pedal=clamp(.16-excess*1.58,0,1)
 return {gas:Math.min(pedal,gas),brake:Math.max(brake,clamp((excess-.16)*.86,0,.72))}
}
