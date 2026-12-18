// In-browser mixer. Audio is unlocked by a genuine user gesture, including pointer and key input.
import {E70} from "./vehicle.js"
export class AudioRig{
 constructor(state){
  this.state=state;this.ctx=null;this.racing=false;this.song='grid';this.voices={};this.off=false;this.silent=false;this.manual=false
 }
 unlock(){
  const AC=window.AudioContext||window.webkitAudioContext
  if(!AC||this.off)return
  if(!this.ctx){
   try{
    const c=this.ctx=new AC(),master=c.createDynamicsCompressor()
    master.threshold.value=-7;master.ratio.value=6;master.knee.value=10;master.attack.value=.004;master.release.value=.24
    master.connect(c.destination)
    this.sfx=this.gain(master,0);this.music=this.gain(master,0);this.motor=this.gain(this.sfx,0)
    this.whines=[0,1,2,3].map((i)=>{
     let o=c.createOscillator(),amp=this.gain(this.motor,0);o.type=i===0?'triangle':'sine'
     o.frequency.value=90;o.connect(amp);o.start()
     return {o,amp}
    })
    this.buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
    let data=this.buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.rush=this.noise(this.motor,427,.66)
    this.tire=this.noise(this.motor,1290,3.21);this.wind=this.noise(this.motor,262,1)
    this.tone=this.osc(this.motor,'sine',670)
    this.updateMix()
    this.loadSong('grid');this.loadSong('apex')
   }catch(e){console.warn('Audio initialization',e);this.off=true;this.ctx=null}
  }
  if(this.ctx&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
 }
 gain(parent,n=1){let g=this.ctx.createGain();g.gain.value=n;g.connect(parent);return g}
 osc(parent,type,hz){
  let o=this.ctx.createOscillator(),amp=this.gain(parent,0)
  o.type=type;o.frequency.value=hz;o.connect(amp);o.start();return {o,amp}
 }
 noise(parent,hz,q){
  const c=this.ctx,b=c.createBufferSource(),filter=c.createBiquadFilter(),amp=this.gain(parent,0)
  b.buffer=this.buffer;b.loop=true;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
  b.connect(filter);filter.connect(amp);b.start();return {filter,amp}
 }
 set(param,v,s=.036){
  if(!this.ctx||!Number.isFinite(v))return
  param.setTargetAtTime(v,this.ctx.currentTime,s)
 }
 async loadSong(key){
  try{
   const c=this.ctx,bin=atob(ART[key].split(',')[1]),raw=new Uint8Array(bin.length)
   for(let i=0;i<bin.length;i++)raw[i]=bin.charCodeAt(i)
   const buffer=await c.decodeAudioData(raw.buffer)
   const src=c.createBufferSource(),amp=this.gain(this.music,0)
   src.buffer=buffer;src.loop=true;src.connect(amp);src.start()
   this.voices[key]={src,amp};this.updateMix()
  }catch(e){this.failed=true;console.warn('Music decode failed',e)}
 }
 updateMix(){
  if(!this.ctx)return
  const s=this.state,out=(!this.silent&&!s.mute)?1:0
  this.set(this.music.gain,s.music*.01*out*(this.racing?.48:.85),.1)
  this.set(this.sfx.gain,s.sound*.01*out)
  for(let [k,v] of Object.entries(this.voices))this.set(v.amp.gain,k===this.song?1:0,.29)
 }
 phase(racing){
  this.racing=racing
  if(!this.manual)this.song=racing?'apex':'grid'
  this.updateMix()
  if(!racing)this.idle()
 }
 next(){this.song=this.song==='grid'?'apex':'grid';this.manual=true;this.updateMix()}
 idle(){if(this.ctx)this.set(this.motor.gain,0)}
 drive(a){
  if(!this.ctx)return
  this.set(this.motor.gain,1,.07)
  const u=a.speed,gas=a.gas,b=a.brake
  const rpm=u*60*E70.reduction/(2*Math.PI*E70.radius),f=rpm/60
  let strength=Math.min(1,u*.69)*(.28+.66*gas+.34*b)
  ;[f*2+39,f*9+121,f*18+159,f*5.025+91].forEach((hz,i)=>{
   const {o,amp}=this.whines[i]
   this.set(o.frequency,hz,.026);this.set(amp.gain,strength*[.123,.061,.019,.025][i],.06)
  })
  this.set(this.rush.amp.gain,.007+u*.006)
  this.set(this.rush.filter.frequency,226+u*13)
  this.set(this.wind.amp.gain,.002+.27*(u/34)**2)
  let slide=Math.min(1,a.slide+a.brake*.09)
  this.set(this.tire.amp.gain,.6*slide)
  this.set(this.tire.filter.frequency,1290+110*Math.sin(a.elapsed*24))
  this.set(this.tone.o.frequency,723+31*Math.sin(a.elapsed*29)+u*5)
  this.set(this.tone.amp.gain,.072*slide*slide)
 }
 ping(f,gain=.1,dur=.1,delay=0,end=f,type='sine'){
  if(!this.ctx)return
  let c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),a=this.gain(this.sfx,0)
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+dur)
  a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(gain,t+.006);a.gain.exponentialRampToValueAtTime(.0001,t+dur)
  o.connect(a);o.start(t);o.stop(t+dur+.02)
 }
 burst(freq,gain,length,delay=0){
  if(!this.ctx)return
  let c=this.ctx,t=c.currentTime+delay,b=c.createBufferSource(),filter=c.createBiquadFilter(),a=this.gain(this.sfx,0)
  filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.82;b.buffer=this.buffer
  b.connect(filter);filter.connect(a)
  a.gain.setValueAtTime(gain,t);a.gain.exponentialRampToValueAtTime(.0001,t+length);b.start(t);b.stop(t+length)
 }
 click(){this.ping(910,.116,.091,0,384);this.burst(3600,.1,.048)}
 shift(){this.burst(870,.49,.16);this.ping(422,.24,.105,0,120,'triangle');this.ping(1320,.09,.16,.069)}
 count(n){this.ping(n===0?1180:580,.27,n===0?.58:.202);if(!n)this.ping(780,.14,.38)}
 hit(){
  this.burst(610,.97,.237);this.ping(188,.49,.272,0,46,'triangle');this.burst(1840,.72,.153,.032)
  this.ping(322,.24,.22,.062,174);this.burst(620,.36,.165,.24);this.burst(1130,.19,.14,.378)
 }
 finish(dnf){if(dnf){this.ping(298,.24,.64,0,112);return}
  for(let [i,x] of [370,466,554,740,1109].entries())this.ping(x,.154,.471,i*.072)
 }
}
