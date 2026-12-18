import {T,loadImages,clamp,disposeGroup} from './lib.js'
import {studio} from './studio.js'
import {buildCar} from './car.js'
import {makeTrack} from './track.js'
import {makeWorld} from './world.js'
import {AudioRig} from './audio.js'
import {trackBrief,savePractice,practiceResult,lapTable} from './endurance.js'
import {restore,persist,createState,validPractice,config,ranking,addScore,names,baseStatic,staticLimits,fmt,parts} from './season.js'
import * as view from './views.js'
import {Playback} from './replay.js'
import {Race} from './race.js'
import {comparison,methodology} from './comparison.js'
import {Egress} from './egress.js'
import {validBest} from './egressTiming.js'
const $=s=>document.querySelector(s),gl=$('#gl'),ui=$('#ui'),popup=$('#popup'),boot=$('#boot')
const {hit,btn}=view
let state=restore(),page=0,part=0,oldPage=0,bay,car,renderer,world,session,modal='',spinning=false,playback=null,latest=null
let egress=null
function leaveEscape(){
 if(!egress)return
 egress.dispose();egress=null;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 showTab(0)
}
const practiceTracks={1:makeTrack(3,{practice:1}),7:makeTrack(3,{practice:7})}
let tracks=[0,1,2,3].map(makeTrack),audio=new AudioRig(state),time=performance.now(),photo=false
let maxRatio=1,device=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0,frame=0,dirty=0
const pointers=new Map()
function flash(s,d=2100){
 $('#flash').textContent=s;clearTimeout(flash.t);if(s)flash.t=setTimeout(()=>flash(''),d)
}
function save(){if(!persist(state))flash('浏览器阻止了本地存档，可到车队管理页导出进度')}
function download(url,name){
 let a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove()
}
function dialog(title,body='',buttons='',tight=false,id='plain'){
 modal=id;popup.innerHTML=`<article role="dialog" aria-label="${title}" class="${tight?'tight':''}"><div class="dialog-top"><b class="stripes"></b><h2>${title}</h2>${hit('dismiss','close','关闭')}</div>${body}${buttons?'<div class="buttons">'+buttons+'</div>':''}</article>`
}
function close(){
 modal='';popup.innerHTML='';flash('')
}
function dismiss(){
 if(modal==='result'){leaveRace();return}
 if(modal==='pause'||modal==='pit'){resume();return}
 if(modal==='retire'){pause();return}
 close()
 if(session?.paused)pause()
}
function options(){
 if(session&&!session.paused)session.pause()
 dialog('驾驶与声音',view.options(state,audio.song,audio.manual),btn('dismiss','完成','primary','tick'),false,'options')
}
function saveFile(){
 const data=new Blob([JSON.stringify({version:1,state},null,2)],{type:'application/json;charset=utf-8'})
 let url=URL.createObjectURL(data);download(url,'E70-赛季存档.json');setTimeout(()=>URL.revokeObjectURL(url),6000)
}
function loadFile(x){
 if(x.version!==1||!x.state)throw Error('版本不匹配')
 const a=x.state,b=createState(),valid=y=>Array.isArray(y)&&y.length===7&&y.every(j=>Number.isInteger(j)&&j>=0&&j<=2)
 if(!valid(a.parts)||!Array.isArray(a.static)||a.static.length!==3||!a.static.every((n,j)=>Number.isFinite(n)&&n>=0&&n<=staticLimits[j])||!Array.isArray(a.records)||a.records.length!==4)throw Error('格式错误')
 b.parts=a.parts;b.static=a.static;b.preset=valid(a.preset)?a.preset:null
 for(let [k,v] of Object.entries({cam:2,driver:2,throw:2,feedback:1,e:3,music:100,sound:100,quality:2,ded:1000})){
  if(Number.isFinite(a[k])&&a[k]>=0&&a[k]<=v&&(Number.isInteger(a[k])||k==='ded'))b[k]=a[k]
 }
 b.trimStudy=a.trimStudy!==false;b.trimRace=!!a.trimRace
 b.egress=validBest(a.egress);b.practice=validPractice(a.practice)
 b.line=!!a.line;b.strict=!!a.strict;b.mute=!!a.mute
 b.records=a.records.map((r,i)=>{
  if(!r)return null
  if(!valid(r.setup)||r.e!==i||!Array.isArray(r.laps)||r.laps.length>20||!r.laps.every(n=>Number.isFinite(n)&&n>=0)||!['t','raw','hits','oc','net','speed','eco','pts','pen'].every(k=>Number.isFinite(r[k])&&r[k]>=0)||r.pts>[75,50,150,400][i])throw Error('成绩无效')
  if(r.practice)throw Error('练习不可导入赛季')
  if(!Array.isArray(r.sectors)||r.sectors.length!==r.laps.length||r.sectors.some(q=>!Array.isArray(q)||q.length!==4||q.some(n=>!Number.isFinite(n)||n<0)))r.sectors=[]
  if(!Array.isArray(r.lapPens)||r.lapPens.length!==r.laps.length||r.lapPens.some(n=>!Number.isFinite(n)||n<0))r.lapPens=[]
  r.totalLaps=r.totalLaps===16?16:20
  r.mode=['托管','运动辅助','人机接力','混合驾驶',...view.drivers].includes(r.mode)?r.mode:'导入'
  r.dnf=r.dnf?'未完赛':''
  return r
 })
 Object.assign(state,b);audio.updateMix();resize();newCar();save();renderPage();flash('已导入赛季存档')
}
function renderPage(){
 close();spinning=false;pointers.clear();ui.className=''
 bay.mode(photo?.5:page===1?.292:.316,photo)
 ui.innerHTML=photo?view.photo():[()=>view.home(state,tracks),()=>view.garage(state,part),()=>view.rankings(state),()=>view.team(state)][page]()
 if(!photo&&page===2){
  let l=$('.ranking');l.scrollTop=$('.mine').offsetTop-l.offsetTop-l.clientHeight*.46
 }
 if(photo)bay.preset('hero')
 dirty=2
}
function newCar(){
 renderer.shadowMap.needsUpdate=true
 let next=buildCar(state.parts)
 if(car)disposeGroup(car.root)
 car=next;bay.scene.add(car.root);dirty=2
}
function showTab(i){
 page=i;photo=false
 if(i===0||i===1)bay.preset(i===1?'side':'hero')
 renderPage()
}
async function fullscreen(){
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen?.()||document.webkitExitFullscreen?.())}
  else if(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen){
   await (document.documentElement.requestFullscreen?.()||document.documentElement.webkitRequestFullscreen?.())
   try{await screen.orientation.lock('landscape')}catch{}
  }else flash('可在浏览器菜单中选择全屏或添加到主屏幕')
 }catch{flash('当前浏览器限制全屏，请用系统浏览器打开')}
}
function saveStatic(){
 const values=[...document.querySelectorAll('.static input')].map(n=>n.valueAsNumber)
 if(values.some((x,i)=>!Number.isFinite(x)||x<0||x>(staticLimits[i]||1000)))return flash('请填写有效分数，不能超过各项上限')
 state.static=values.slice(0,3).map(v=>+v.toFixed(2));state.ded=+values[3].toFixed(2)
 save();renderPage();flash('评审已保存，赛季排名已更新')
}
function resize(){
 if(egress){egress.dirty=true;if(innerHeight>innerWidth)egress.interrupt()}
 const q=state.quality
 let maxPixels=(device?[360000,820000,1660000]:[700000,1600000,3000000])[q]
 maxRatio=Math.min(devicePixelRatio||1,Math.sqrt(maxPixels/innerWidth/innerHeight),device?2.3:2)
 renderer.setPixelRatio(maxRatio);renderer.setSize(innerWidth,innerHeight,false)
 renderer.shadowMap.enabled=q!==0;renderer.shadowMap.needsUpdate=true
 dirty=4
}
function courseMenu(){
 dialog('2014 耐久赛道',trackBrief(practiceTracks[1],state),'',false,'course')
 popup.querySelector('article').classList.add('course-dialog')
}
function begin(auto,practice=0){
 playback=null;latest=null
 if(!session)oldPage=page
 if(session){session.destroy();session=null}
 close();pointers.clear();photo=false;ui.className='race'
 ui.innerHTML='<div class="waiting"><b> E70 </b><small>正在准备赛道</small></div>'
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{
   const t=practiceTracks[practice]||tracks[state.e]
   if(!world||world.t!==t){
    if(world){bay.scene.add(car.root);world.dispose()}
    world=makeWorld(renderer,t,device);world.t=t
   }
   renderer.shadowMap.autoUpdate=true;renderer.toneMappingExposure=1.01
   session=new Race(ui,t,config(state.parts),state,auto,{act,finish:result,pit:pit,pause,options,save,flash,audio,fullscreen})
   audio.phase(true)
   world.update(session.sim,car,state.cam,state.line,1,innerWidth/innerHeight,3)
   renderer.render(world.scene,world.camera)
   time=performance.now()
  }catch(e){console.error(e);leaveRace();flash('无法加载赛道，请在设置中切换流畅画质')}
 }))
}
function leaveRace(i=oldPage){
 playback=null;latest=null
 session?.destroy();session=null;close()
 bay.scene.add(car.root);car.root.position.set(0,0,0);car.root.rotation.set(0,0,0);car.animate(0,0,0,0,false)
 car.rider.visible=false;car.raceShadows(false);renderer.toneMappingExposure=1.04
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;audio.phase(false);showTab(i)
}
function pause(){
 if(playback){playback.pause();return}
 if(!session||session.ended)return
 if(session.sim.pit){pit();return}
 session.pause()
 const t=session.sim
 dialog('比赛暂停',`<p>${session.t.practice?'2014 练习 '+session.t.laps+' 圈':names[state.e]}　·　计时 ${t.time.toFixed(2)} s　·　罚时 +${fmt(t.pen)} s</p>
 <div class="pause-actions">${btn('resume','继续比赛','primary','play')}${btn('again','重新发车','mini','reset')}${btn('options','驾驶设置','mini','settings')}${btn('exit','返回菜单','mini','back')}</div>${state.e===3&&!session.t.practice&&t.timer&&!t.finished?btn('retire','结束耐久，按已完成圈数计分','mini'):''}
 <p>左拇指按下为零点，左右滑动转向，松手回正。拇指模式下，点上方控速可开关弯前减速。右手按住踏板，下滑减小开度，横滑切换踏板。键盘 W / S 加减速，A / D 转向，C 换视角，R 复位。</p>`,'',true,'pause')
}
function pit(){
 session.pause();dialog('第 8 圈 · 换车手',`<p>已完成 11 公里，交接时计时停止。剩余电量 ${Math.round(session.sim.soc*100)}%。车手 B 就位后继续后半程。</p>`,btn('exit','退出')+btn('resume','车手 B 发车','primary','play'),true,'pit')
}
function resume(){close();session?.resume()}
function result(r){
 latest={r,record:r.practice?savePractice(state,r):addScore(state,r)};save();showResult()
}
function showResult(){
 const {r,record}=latest
 if(r.practice){
  const resultBtns=btn('exit','赛事中心')+(session.reel.n>4?btn('replay','回放','mini','play'):'')+btn('courseBack','选择圈数','mini')+btn('again','再跑一次','primary','reset')
  return dialog('2014 练习 · '+r.practice+' 圈',practiceResult(r,record),resultBtns,false,'result')
 }
 const b=ranking(state)
 let head=(r.dnf?'未完赛':names[r.e]+' · 完赛')
 dialog(head,`<div class="result-top"><div><small>${record?'本次成绩已计入':'保留此前更快成绩'}</small><h1>${fmt(r.pts)} <span>分</span></h1></div><div><small>模拟排名</small><h1><em>#${b.rank}</em> <span>/ 77</span></h1></div><div><small>总分</small><h1>${fmt(b.total)}</h1></div></div><div class="scroll">${view.scoreInfo(r)}${lapTable(r)}</div>`,btn('exit','赛事中心')+(session.reel.n>4?btn('replay','回放','mini','play'):'')+btn('again','重跑','mini','reset')+btn('results','总榜','mini','award')+btn('next','下一项','primary','next'),false,'result')
}
function compareParts(scroll=0){
 dialog(parts[part][0]+' · 对照测试',comparison(state,part),btn('method','标定依据','mini','book')+btn('dismiss','返回车库','primary','back'),false,'compare')
 popup.querySelector('article').classList.add('bench-dialog')
 popup.querySelector('.compare').scrollTop=scroll
}
function act(key){
 let [id,x,y]=key.split(':'),j=Number(x)
 if(id!=='mute'&&id!=='fit'&&id!=='nextTrack')audio.click()
 if(id==='replay'&&latest){close();playback=new Playback(ui,session.reel,audio);return}
 if(id==='endReplay'){playback.pause();playback=null;ui.innerHTML='';showResult();return}
 if(playback){playback.action(id);return}
 if(id==='dismiss')return dismiss()
 if(id==='options')return options()
 if(id==='fullscreen')return fullscreen()
 if(id==='leaveEscape')return leaveEscape()
 if(id==='escape'&&!session&&!egress){
  close();pointers.clear();spinning=false;bay.spin(false)
  egress=new Egress(ui,car,state,audio,save)
  renderer.shadowMap.autoUpdate=true;renderer.shadowMap.needsUpdate=true
  return
 }
 if(id==='mute'){
  state.mute=!state.mute;audio.updateMix();save()
  $('.audio-bar')?.classList.toggle('off',!!state.mute)
  if(egress)$('[data-do=mute]').outerHTML=hit('mute',state.mute?'mute':'audio','声音开关')
  if(modal==='options')options()
  else flash(state.mute?'已静音':'声音已开启',950)
  return
 }
 if(id==='nextTrack'||id==='follow'){
  if(id==='nextTrack')audio.next()
  else{audio.manual=false;audio.phase(!!session)}
  return options()
 }
 if(id==='set'){
  state[x]=x==='line'?!!+y:+y
  save();if(x==='quality')resize();options();return
 }
 if(id==='courseBack'&&session?.ended){leaveRace(0);return courseMenu()}
 if(id==='course'&&!session)return courseMenu()
 if(id==='run'&&!session){
  state.e=3;save()
  return begin(false,j)
 }
 if(id==='start')return begin(x==='auto')
 if(id==='retire')return dialog('结束本次耐久？','<p>本次已跑完 '+session.sim.laps.length+' 圈。按未完赛计分，效率为零，本次将替换之前的耐久成绩。</p>',btn('dismiss','取消')+btn('retireNow','确认退赛','primary'),true,'retire')
 if(id==='retireNow'){session.sim.stop('主动退赛');return}
 if(id==='resume')return resume()
 if(id==='again')return begin(!!session?.auto,session?.t?.practice||0)
 if(id==='exit')return leaveRace(modal==='result'?0:oldPage)
 if(id==='results')return leaveRace(2)
 if(id==='next'){state.e=(state.e+1)%4;save();return leaveRace(0)}
 if(session)return session.action(id)
 switch(id){
 case 'tab':showTab(j);break
 case 'photo':photo=true;renderPage();break
 case 'unphoto':photo=false;bay.preset('hero');renderPage();break
 case 'angle':bay.preset(x);spinning=false;bay.spin(false);$('[data-do=spin]').classList.remove('selected');dirty=1.55;break
 case 'clean':ui.classList.add('clean');break
 case 'spin':spinning=!spinning;bay.spin(spinning);$('[data-do=spin]').classList.toggle('selected',spinning);break
 case 'capture':renderer.render(bay.scene,bay.camera);download(gl.toDataURL('image/jpeg',.96),'E70-'+Date.now()+'.jpg');break
 case 'event':state.e=j;save();$('.events').innerHTML=view.list(state,tracks);break
 case 'sort':state.strict=!state.strict;save();renderPage();break
 case 'detail':{let r=state.records[j];if(!r){flash('还没有该项成绩');break}
 dialog(names[j]+' · '+fmt(r.pts)+' 分','<div class="scroll">'+view.scoreInfo(r)+lapTable(r)+'</div>',btn('dismiss','返回','primary'));break}
 case 'rules':dialog(names[state.e]+' · 赛规',view.ruleInfo(state.e),btn('source','数据来源')+btn('dismiss','知道了','primary'));break
 case 'source':dialog('数据来源与模拟范围',view.sources);break
 case 'compare':compareParts();break
 case 'method':dialog('性能数据与出处',methodology,btn('compare','对照测试')+btn('dismiss','返回车库','primary','back'));break
 case 'testFit':{
  const y=popup.querySelector('.compare').scrollTop
  if(state.parts[part]!==j){state.parts[part]=j;newCar();audio.shift();save();renderPage()}
  compareParts(y);break
 }
 case 'part':part=j;bay.preset(['rear','rear','cockpit','top','hero','side','hero'][j]);renderPage();break
 case 'fit':state.parts[part]=j;newCar();audio.shift();save();renderPage();break
 case 'loadSetup':if(!state.preset)break;state.parts=state.preset.slice();newCar();save();renderPage();flash('已装回保存方案');break
 case 'saveSetup':state.preset=state.parts.slice();save();renderPage();flash('当前七项配置已保存');break
 case 'stock':state.parts.fill(0);newCar();save();renderPage();break
 case 'saveStatic':saveStatic();break
 case 'resetStatic':state.static=baseStatic.slice();state.ded=0;save();renderPage();break
 case 'clearRecords':dialog('重开赛季？','<p>清空四项动态成绩，保留车辆和静态评审分。已导出的存档不受影响。</p>',btn('dismiss','取消')+btn('confirmClear','清空计时','primary'),true);break
 case 'confirmClear':state.records.fill(null);save();renderPage();flash('新赛季已就绪');break
 case 'export':saveFile();break
 case 'import':$('#loadFile').click();break
 }
}
function install(){
 let unlock=()=>{audio.unlock();if(audio.ctx?.state==='running')document.removeEventListener('pointerdown',unlock,true)}
 document.addEventListener('pointerdown',unlock,true)
 // A delayed touch click may hit the newly opened dialog backdrop.
 document.addEventListener('pointerdown',()=>{if(session)session.lastTap=null},true)
 document.addEventListener('click',e=>{
  const tap=session?.lastTap
  if(tap&&e.detail&&performance.now()-tap.time<520&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<12){
   session.lastTap=null;e.preventDefault();return
  }
  let button=e.target.closest('[data-do]')
  if(button&&!button.disabled)act(button.dataset.do)
  else if(e.target===popup)dismiss()
 })
 document.addEventListener('input',e=>{
  let k=e.target.dataset.volume
  if(k){state[k]=+e.target.value;state.mute=false;e.target.nextElementSibling.textContent=state[k]+'%';audio.updateMix();save();$('.audio-bar')?.classList.remove('off')}
 })
 document.addEventListener('change',async e=>{
  if(e.target.id==='loadFile'&&e.target.files.length){
   const file=e.target.files[0];e.target.value=''
   try{if(file.size>128000)throw Error();loadFile(JSON.parse(await file.text()))}catch{flash('请选择由本游戏导出的有效 JSON 存档')}
  }
 })
 window.addEventListener('keydown',e=>{
  if(e.target.matches('input'))return
  if(!audio.ctx)audio.unlock()
  if(egress){if(e.key==='Escape'&&!e.repeat)leaveEscape();else egress.key(e);return}
  if(playback){if(!e.repeat&&['Escape',' ','c','C'].includes(e.key)){e.preventDefault();act(e.key==='Escape'?'endReplay':e.key===' '?'playReplay':'cameraReplay')}return}
  if(e.key==='Escape'&&!e.repeat){if(modal)dismiss();else if(session)pause();else if(photo)act('unphoto');return}
  if(!modal&&session)session.key(e,true)
 })
 window.addEventListener('keyup',e=>session?.key(e,false))
 window.addEventListener('resize',()=>{resize();if(innerHeight>innerWidth&&session&&!modal)pause()})
 window.addEventListener('blur',()=>{egress?.interrupt();if(session&&!modal)pause();pointers.clear()})
 document.addEventListener('visibilitychange',()=>{
  audio.silent=document.hidden;audio.updateMix()
  if(document.hidden)egress?.interrupt()
  if(document.hidden&&session&&!modal)pause()
  time=performance.now();dirty=.42
 })
 ui.addEventListener('contextmenu',e=>e.preventDefault())
 let vel=0
 const padDist=()=>{let [a,b]=pointers.values();return Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}
 ui.addEventListener('pointerdown',e=>{
  if(e.target.id!=='orbit')return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp,dragged:false});e.target.setPointerCapture(e.pointerId)
  vel=0;spinning=false;bay.spin(false);$('[data-do=spin]')?.classList.remove('selected');$('.spin-hint')?.style.setProperty('opacity',0)
 })
 ui.addEventListener('pointermove',e=>{
  let p=pointers.get(e.pointerId)
  if(!p)return
  let last=pointers.size>1?padDist():0,dx=(e.clientX-p.x)/innerHeight*3.53,dy=(e.clientY-p.y)/innerHeight*2.53
  vel=clamp(-dx/Math.max(9,e.timeStamp-p.t)*1000,-3,3)
  Object.assign(p,{x:e.clientX,y:e.clientY,t:e.timeStamp,dragged:true})
  if(last)bay.zoom(last/padDist())
  else bay.drag(dx,dy)
  dirty=1.72
 })
 function up(e){
  if(!pointers.has(e.pointerId))return
  let q=pointers.get(e.pointerId);pointers.delete(e.pointerId)
  if(!q.dragged&&!pointers.size&&ui.classList.contains('clean'))ui.classList.remove('clean')
  if(!pointers.size&&e.timeStamp-q.t<68)bay.fling(vel)
 }
 for(let k of ['pointerup','pointercancel','lostpointercapture'])ui.addEventListener(k,up)
 ui.addEventListener('wheel',e=>{if(e.target.id==='orbit'){e.preventDefault();bay.zoom(Math.exp(e.deltaY*.00086));dirty=1.22}},{passive:false})
}
function animate(now){
 requestAnimationFrame(animate)
 let dt=Math.max(0,Math.min(.1,(now-time)/1000));time=now;frame++
 if(document.hidden||innerHeight>innerWidth)return
 if(egress){if(egress.frame(now))renderer.render(bay.scene,egress.camera);return}
 if(playback){playback.update(dt,world,car);renderer.render(world.scene,world.camera);return}
 if(session){
  if(session.paused||session.ended)return
  session.tick(dt)
  world.update(session.sim,car,state.cam,state.line,dt*session.rate,innerWidth/innerHeight,session.ready)
  renderer.render(world.scene,world.camera)
 }else if(dirty>0||spinning){
  dirty-=dt;bay.update(dt,innerWidth,innerHeight);renderer.render(bay.scene,bay.camera)
 }
}
async function init(){
 await loadImages()
 renderer=new T.WebGLRenderer({canvas:gl,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
 resize();bay=studio(renderer,device);newCar();bay.update(1,innerWidth,innerHeight)
 install();renderPage()
 renderer.render(bay.scene,bay.camera);boot.hidden=true
 if(__DEBUG__)window.game={state,renderer,bay,audio,act,tracks,practiceTracks,get car(){return car},get session(){return session},get world(){return world},get playback(){return playback},get egress(){return egress}}
 time=performance.now();requestAnimationFrame(animate)
}
gl.addEventListener('webglcontextlost',e=>{e.preventDefault();egress?.interrupt();if(session&&!modal)pause();flash('图形资源正在恢复，请稍候',6000)})
gl.addEventListener('webglcontextrestored',()=>{resize();flash('画面已恢复')})
init().catch(e=>{$('#progress').textContent='需要支持 WebGL 2 的浏览器，请用新版 Chrome 或 Safari 打开。';console.error(e)})

