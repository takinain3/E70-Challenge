import {T,V,TAU,PI,lerp,clamp,group,mesh,box,ell,rod,tube,torus,paint,unlit,canvas,tex,label,images,poly,surface,batch,radial,noiseTexture} from './lib.js'
import {E70} from './vehicle.js'
const {cos,sin,pow,abs,sign,sqrt}=Math, both=[-1,1], cx='#142679', white='#f6f9ff'
const coated=(color,metal,rough,params={})=>new T.MeshPhysicalMaterial({color,metalness:metal,roughness:rough,clearcoat:.72,clearcoatRoughness:.15,...params})
const dbl={side:T.DoubleSide}
function logo(c,k,x,y,w,h,flip=false){
 let im=images[k];h=h||w*im.height/im.width;c.save();c.translate(x,y)
 if(flip)c.scale(-1,1)
 c.drawImage(im,-w/2,-h/2,w,h);c.restore()
}
function carbonTexture(){
 let c=canvas(256,256,g=>{
  g.fillStyle='#151920';g.fillRect(0,0,256,256)
  for(let x=-2;x<34;x++)for(let y=-2;y<34;y++){
   let flip=((x-y+64)%4)<2,X=x*8,Y=y*8
   for(let q=0;q<8;q++){
    let l=22+(flip?1:.45)*(4+9*sin(q*.42)+2*(q%2))
    g.fillStyle='rgb('+l+','+(l+2)+','+(l+5)+')'
    if(flip)g.fillRect(X+q,Y,1,8);else g.fillRect(X,Y+q,8,1)
   }
  }
 })
 const map=tex(c,true);map.repeat.set(4,4);return map
}
function materials(){
 const noise=noiseTexture(128,413,3);noise.repeat.set(10,3)
 const cf=carbonTexture()
 const m={
  blue:coated(0x14267b,.48,.215,dbl), carbon:paint(0xffffff,.38,.31,{map:cf,...dbl}),white:coated(0xe7eaf5,.23,.29,dbl),
  black:paint(0x11141b,.42,.29,dbl), dark:paint(0x090c10,.24,.45,dbl),
  cloth:paint(0x1e2025,.04,.77,dbl),metal:paint(0xaeb5c1,.89,.23,dbl),rod:paint(0x343a44,.78,.28,dbl),
  gold:paint(0xd69a3d,.77,.28),red:paint(0xe11b17,.28,.22),yellow:paint(0xffbc13,.29,.35),
  orange:paint(0xf56112,.09,.43),led:unlit(0xc9fcff),stop:unlit(0x980306),green:unlit(0x13ee86),
  rubber:paint(0x18181a,.018,.68,{bumpMap:noise,bumpScale:.005,...dbl}),
  visor:coated(0x314972,.93,.095,dbl)
 }
 return m
}
// Flat moulded panels with local (length, height) profiles. UVs read correctly from both sides.
function panel(p,m,s,x,outline,thickness=.008){
 let xs=outline.map(a=>a[0]),ys=outline.map(a=>a[1]),minX=Math.min(...xs),dx=Math.max(...xs)-minX,minY=Math.min(...ys),dy=Math.max(...ys)-minY
 let shape=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)))
 let geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false})
 let pos=geo.attributes.position,uv=geo.attributes.uv
 for(let i=0;i<pos.count;i++){
  let z=pos.getX(i),y=pos.getY(i),off=pos.getZ(i)
  pos.setXYZ(i,x*s-off,y,z)
  uv.setXY(i,s>0?1-(z-minX)/dx:(z-minX)/dx,(y-minY)/dy)
 }
 geo.computeVertexNormals()
 return mesh(p,geo,m)
}
function livery(p,m){
 // Each cross-section runs from the bonnet's centre line to the centre of the undertray.
 const profile=[
 [-1.517,.023,.277,.332],[-1.49,.093,.229,.363],[-1.418,.13,.182,.4],[-1.24,.157,.155,.472],[-1.06,.173,.126,.535],[-.88,.183,.108,.59],[-.71,.203,.102,.636],[-.56,.221,.095,.67],[-.43,.241,.085,.687],[-.34,.251,.083,.685],[-.268,.259,.083,.672]]
 function interp(z,col){
  let i=0;while(i<profile.length-2&&profile[i+1][0]<z)i++
  let a=profile[i],b=profile[i+1],u=clamp((z-a[0])/(b[0]-a[0]),0,1)
  return lerp(a[col],b[col],u)
 }
 function shell(z,a,s,raise=0){
  let w=interp(z,1),lo=interp(z,2),hi=interp(z,3),x=sin(a),y=cos(a)
  return [s*(w+raise)*pow(Math.max(0,x),.69), (lo+hi)/2+sign(y)*pow(abs(y),.62)*((hi-lo)/2+raise),z]
 }
 for(let s of both){
  let nose=new T.MeshPhysicalMaterial({side:T.DoubleSide,metalness:.36,roughness:.29,clearcoat:.65,clearcoatRoughness:.16,
   map:tex(canvas(1536,768,(c,w,h)=>{
    c.fillStyle='#13161d';c.fillRect(0,0,w,h)
    c.fillStyle='#172971';c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,585)
    c.bezierCurveTo(1210,278,1020,248,727,265);c.bezierCurveTo(421,279,196,321,0,334);c.fill()
    c.fillStyle=white;c.beginPath();c.moveTo(0,81);c.bezierCurveTo(800,76,1330,205,1536,485)
    c.lineTo(1536,364);c.bezierCurveTo(1320,191,860,80,0,81);c.fill()
    c.fillStyle='#142687';c.beginPath();c.moveTo(1536,486);c.lineTo(1536,546);c.lineTo(1340,380);c.fill()
    c.save();if(s>0){c.translate(w,0);c.scale(-1,1)}
    logo(c,'super',s>0?954:582,314,288,52)
    logo(c,'sponsor',s>0?836:700,373,172,52)
    logo(c,'calb',s>0?134:1402,551,176,64)
    c.restore()
   }))})
  surface(p,nose,58,36,(u,v)=>shell(lerp(-1.517,-.268,u),v*PI,s),s<0)
  for(let side of [0,1])surface(p,m.carbon,22,1,(u,v)=>{let [x,y,z]=shell(side?-.268:-1.517,u*PI,s);return [x*(1-v),y,z]})
  // Mould line under the bonnet.
  tube(p,m.black,Array.from({length:11},(_,i)=>shell(-1.215,i*.134,s,.001)),.0018,15,5)
 }
 function decal(key,xwidth,z0,length,rev=false){
  const mat=paint(0xffffff,.16,.32,{map:tex(images[key]),alphaTest:.25,...dbl})
  surface(p,mat,18,9,(u,v)=>{
   const z=z0+(v-.5)*length,x=(u-.5)*xwidth,a=Math.asin(pow(Math.min(1,abs(x)/interp(z,1)),1/.69))
   const y=shell(z,a,1,.003)[1]
   return [x,y,z,rev?u:1-u,rev?1-v:v]
  })
 }
 decal('team',.133,-1.372,.064);decal('number',.227,-.748,.152);decal('gwm',.121,-.493,.137)
 decal('nio',.146,-.9,.048);decal('tech',.088,-1.057,.078)
 box(p,m.carbon,0,.104,.13,.5,.134,1.03,.03)
 for(let s of both){
  const sideMat=coated(0xffffff,.3,.31,{...dbl,map:tex(canvas(1024,512,(c,w,h)=>{
   c.fillStyle='#131821';c.fillRect(0,0,w,h)
   poly(c,'#122782',[[0,240],[1024,152],[1024,512],[0,512]])
   poly(c,white,[[0,212],[1024,203],[1024,293],[660,283],[16,256]])
   logo(c,'ts',457,244,289,35);logo(c,'sae',432,321,338,58)
   logo(c,'rotor',775,329,178,43);logo(c,'speed',641,391,352,34)
  }))})
  panel(p,sideMat,s,.263,[[-.273,.672],[-.213,.62],[.086,.463],[.27,.447],[.424,.558],[.451,.147],[-.273,.104]])
  tube(p,m.rod,[[s*.263,.674,-.27],[s*.26,.613,-.21],[s*.257,.457,.087],[s*.26,.447,.246],[s*.26,.567,.425]],.009)
  rod(p,m.black,[s*.218,.185,-.26],[s*.242,.437,.23],.012)
  rod(p,m.black,[s*.224,.4,-.254],[s*.226,.16,.27],.011)
 }
}
function pods(p,m){
 for(let s of both){
  let texSide=tex(canvas(1024,512,(c,w,h)=>{
   c.fillStyle='#12151e';c.fillRect(0,0,w,h)
   poly(c,'#122775',[[0,0],[1024,0],[1024,92],[0,244]])
   for(let j=0;j<3;j++){
    let x=330+68*j
    poly(c,'#efeff8',[[x-252,0],[x-215,0],[x+151,240],[x+170,512],[x+132,512],[x+114,236]])
   }
   c.save();if(s>0){c.translate(w,0);c.scale(-1,1)}
   logo(c,'sponsor',s>0?233:791,339,197,61)
   logo(c,'nio',s>0?238:786,417,171,51)
   c.restore()
  }))
  let paintSide=coated(0xffffff,.3,.28,{map:texSide,...dbl})
  const fn=(u,v)=>{
   let z=-.486+1.017*u
   let edge=.539+.058*sin(u*PI)-.02*cos(u*PI)
   let top=.244+.079*u*u+.035*(1-u)**4
   let x=v<.45?lerp(.235,edge-.018,v/.45):edge-.018*(1-clamp((v-.45)*13,0,1))**2
   let y=v<.45?top+.043*(1-v/.45)**2:top-.162*pow((v-.45)/.55,1.39)
   return [s*x,y,z+.09*(1-u)*v-.027*u*v]
  }
  surface(p,paintSide,20,15,fn)
  for(let a of [0,1])surface(p,m.carbon,13,1,(u,v)=>{let [x,y,z]=fn(a,u);return [x,lerp(y,.083,v),z]})
  // Chassis, scroll fences and radiator inlet.
  box(p,m.carbon,s*.408,.08,.061,.441,.024,1.083,.01)
  rod(p,m.blue,[s*.622,.089,-.453],[s*.622,.095,.592],.008)
  for(let f of [.522,.558,.596]){
   panel(p,m.carbon,s,f,[[.078,.093],[.202,.256],[.328,.315],[.527,.294],[.592,.12],[.591,.081]],.006)
  }
  const deflector=coated(0xffffff,.29,.33,{...dbl,map:tex(canvas(512,256,c=>{
   c.fillStyle='#102261';c.fillRect(0,0,512,256);logo(c,'nio',260,127,270)
  }))})
  panel(p,deflector,s,.395,[[.09,.266],[.26,.414],[.36,.442],[.505,.435],[.493,.346],[.34,.255]])
  box(p,m.dark,s*.388,.176,-.468,.229,.117,.044,.017)
  for(let j=0;j<9;j++)box(p,m.rod,s*(.293+j*.0235),.178,-.49,.003,.105,.005)
 }
}

function wings(p,m,aero){
 const wingtip=coated(0xffffff,.36,.29,{...dbl,map:tex(canvas(960,410,(c,w,h)=>{
  c.fillStyle='#11151c';c.fillRect(0,0,w,h);poly(c,'#172c89',[[0,150],[285,385],[0,408]])
  logo(c,'wing',678,85,605,113);logo(c,'ts',358,218,441)
 }))})
 const rear=coated(0xffffff,.31,.275,{...dbl,map:tex(canvas(1024,768,(c,w,h)=>{
  c.fillStyle='#151921';c.fillRect(0,0,w,h)
  c.fillStyle='#152b8d';c.beginPath();c.moveTo(0,76);c.lineTo(1024,60);c.lineTo(1024,474)
  c.bezierCurveTo(612,480,396,525,0,305);c.fill()
  c.fillStyle='#192872';c.beginPath();c.moveTo(0,374);c.bezierCurveTo(410,642,720,525,1024,540);c.lineTo(1024,768);c.lineTo(0,768);c.fill()
  logo(c,'number',653,264,485,330);logo(c,'gwm',219,223,238,251)
  logo(c,'cammus',639,65,355,31);logo(c,'sponsor',642,461,217)
  logo(c,'ts',674,627,434);logo(c,'yato',226,669,287);logo(c,'calb',872,704,182)
 }))})
 function foil(x,width,z,y,chord,rise,depth,mat=m.carbon,top=false){
  // Sculpted inverted foils with a rounded leading edge and thin trailing edge.
  surface(p,mat,10,18,(u,v)=>{
   let theta=v*TAU,k=.5-.5*cos(theta)
   return [x+width*(u-.5),y+k*rise*.55+rise*.45*k*k+sin(theta)*depth*(1-.42*k)+(top?.016*(u-.5)**2:0),z+k*chord,u,k]
  })
 }
 const y=1.115,low=aero===1,high=aero===2
 let mainMat=paint(0xffffff,.38,.32,{...dbl,map:tex(canvas(1024,360,(c,w,h)=>{
  c.fillStyle='#141720';c.fillRect(0,0,w,h);logo(c,'school',512,168,854,230)
 }))})
 foil(0,1.375,-1.571,.081,.328,.046,.022)
 foil(0,1.375,-1.321,.124,.135,high?.115:.069,.012)
 for(let s of both){
  let shape=[[-1.564,.056],[-1.564,.216],[-1.365,.239],[-1.173,high?.294:.254],[-1.128,.232],[-1.128,.063]]
  panel(p,wingtip,s,.69,shape);panel(p,m.carbon,s,.68,shape,.004)
  rod(p,m.blue,[s*.698,.064,-1.565],[s*.698,.066,-1.125],.009)
  panel(p,m.carbon,s,.13,[[-1.53,.096],[-1.311,.302],[-1.236,.213],[-1.202,.123]])
  for(let x of [.254,.426])panel(p,m.carbon,s,x,[[-1.511,.092],[-1.274,.193],[-1.177,.198],[-1.211,.107]],.004)
  if(!low)foil(s*.424,.521,-1.278,.177,.122,high?.086:.054,.01)
  let fin=[[.528,.57],[.51,.965],[.542,1.043],[.605,1.09],[.726,y],[1.237,y],[1.247,.569]]
  panel(p,rear,s,.512,fin)
  panel(p,m.carbon,s,.502,fin,.004)
  for(let k of [.562,.784,1.182])for(let h of [.597,1.072])if(h<1||k>.65)
   rod(p,m.metal,[s*.515,h,k],[s*.519,h,k],.005,.005,9)
  rod(p,m.rod,[s*.165,.558,.527],[s*.28,.792,1.041],.012)
  rod(p,m.rod,[s*.15,.41,.79],[s*.28,.793,1.041],.012)
  rod(p,m.rod,[s*.18,.97,.34],[s*.277,.8,1.034],.008)
  rod(p,m.black,[s*.2,.883,.367],[s*.362,.946,.95],.009)
  for(let j=0;j<4;j++){
   let a=.358+j*.14,b=a+.14
   rod(p,m.rod,[s*(.203+.034*j),j%2?.945:.871,a],[s*(.237+.034*j),j%2?.871:.945,b],.005)
  }
 }
 foil(0,1.016,.544,.605,.491,.149,.051,mainMat,true)
 foil(0,1.017,.928,.783,.249,.155,.027,m.carbon)
 if(!low)foil(0,1.016,1.064,.929,.162,.155,.017,m.carbon)
 if(high)foil(0,1.01,.722,.751,.194,.094,.014,m.blue)
 // Rear ID band is visible from the chase camera.
 let rearText=paint(0xffffff,.17,.33,{map:tex(canvas(1024,135,(c,w,h)=>{
  c.fillStyle='#111623';c.fillRect(0,0,w,h);logo(c,'team',176,67,268,90)
  label(c,'E70',518,76,111,'#fff','center','Arial','italic 900')
  logo(c,'hebut',818,68,303)
  for(let i=0;i<3;i++)poly(c,'#334fcb',[[337+i*21,25],[349+i*21,25],[319+i*21,111],[307+i*21,111]])
 })),...dbl})
 let brd=mesh(p,new T.PlaneGeometry(1.005,.112),rearText,0,low?.909:1.029,low?1.186:1.239)
 brd.rotation.x=-.43
}
function cockpit(p,m,mono,pdu){
 // Open footwell, moulded bucket, lap straps, high-voltage panel and main roll hoop.
 box(p,m.black,0,.294,.33,.439,.43,.181,.03).rotation.x=.18
 box(p,m.carbon,0,.161,.137,.399,.106,.395,.04)
 for(let s of both){
  panel(p,m.carbon,s,.186,[[-.177,.176],[.043,.26],[.129,.33],[.25,.615],[.315,.642],[.313,.134]],.02)
  tube(p,m.cloth,[[s*.087,.631,.26],[s*.091,.53,.23],[s*.082,.34,.16],[s*.057,.224,.078],[s*.026,.22,-.016]],.023,18,9)
  box(p,m.metal,s*.087,.429,.193,.061,.056,.013,.005).rotation.x=.29
  box(p,m.cloth,s*.087,.43,.183,.038,.036,.012)
  rod(p,m.black,[s*.234,.359,.346],[s*.152,1.071,.393],.015)
  rod(p,m.rod,[s*.221,.181,.828],[s*.162,1.003,.384],.013)
  rod(p,m.black,[s*.221,.183,.628],[s*.153,.912,.392],.014)
  box(p,m.carbon,s*.245,.513,.456,.043,.278,.223,.014)
  for(let [k,color] of [[.389,m.red],[.487,m.yellow]]){
   rod(p,m.rod,[s*.26,.541,k],[s*.28,.541,k],.046)
   rod(p,color,[s*.28,.541,k],[s*.301,.541,k],.039)
   rod(p,m.black,[s*.301,.541,k],[s*.311,.541,k],.013)
  }
  for(let i=0;i<3;i++)rod(p,m.metal,[s*.269,.465,.413+i*.044],[s*.276,.465,.413+i*.044],.009)
  if(mono)panel(p,m.carbon,s,.25,[[-.267,.631],[.015,.425],[.21,.398],[.369,.553],[.422,.105],[-.25,.105]],.012)
 }
 tube(p,m.rod,[[-.153,1.06,.393],[-.129,1.115,.396],[-.084,1.159,.402],[0,1.177,.408],[.084,1.159,.402],[.129,1.115,.396],[.153,1.06,.393]],.015,28,10)
 box(p,m.cloth,0,.792,.34,.158,.291,.089,.032)
 box(p,m.rod,0,.67,.378,.453,.03,.101,.009)
 box(p,m.carbon,0,.348,.541,.437,.481,.295,.044)
 box(p,m.rod,0,.592,.58,.342-.026*pdu,.096,.195,.016)
 for(let x=-.125;x<=.13;x+=.042)box(p,m.black,x,.642,.58,.009,.014,.192)
 box(p,m.black,0,.479,-.256,.489,.278,.042,.036)
 const dashMat=unlit(0xffffff,{map:tex(canvas(384,216,(c,w,h)=>{
  c.fillStyle='#061124';c.fillRect(0,0,w,h)
  label(c,'READY',187,102,46,'#91ffdc')
  for(let j=0;j<16;j++){c.fillStyle=j<10?'#8bedd1':j<13?'#ffc05b':'#ff5261';c.fillRect(14+22*j,15,16,25)}
  label(c,'HV  •  507 V     |     TC   01',192,169,22,'#c6eefc')
 }))})
 mesh(p,new T.PlaneGeometry(.137,.078),dashMat,0,.572,-.231)
 for(let s of both)for(let j=0;j<3;j++)rod(p,[m.green,m.yellow,m.red][j],[s*(.097+.033*j),.578,-.24],[s*(.097+.033*j),.578,-.212],.011)
 rod(p,m.rod,[0,.408,-.279],[0,.491,-.084],.018)
}
function steerWheel(g,m){
 box(g,m.carbon,0,0,0,.178,.105,.025,.018)
 for(let s of both){
  tube(g,m.cloth,[[s*.061,.046,0],[s*.11,.071,0],[s*.129,.025,0],[s*.127,-.041,0],[s*.098,-.073,0],[s*.06,-.047,0]],.016)
  for(let k=0;k<3;k++)rod(g,m.metal,[s*.07,k*.03-.03,.013],[s*.07,k*.03-.03,.02],.009)
  rod(g,s>0?m.red:m.blue,[s*.037,-.026,.014],[s*.037,-.026,.032],.014)
 }
}

function runningGear(p,m,motors,suspension){
 for(let s of both){
  for(let front of [true,false]){
   let z=front?-E70.wheelbase*(1-E70.front):E70.wheelbase*E70.front,hub=s*((front?E70.frontTrack:E70.rearTrack)/2-.042)
   for(let [y,h] of [[.129,.137],[.308,.282]]){
    for(let d of [-1,1]){
     const a=[s*(front?.153:.186),h,z+d*(front?.282:.21)],b=[hub,y,z+d*.025]
     rod(p,m.black,a,b,.009,.007)
     rod(p,m.metal,[s*.522,lerp(h,y,.9),z+d*.043],b,.007,.008)
     ell(p,m.metal,...a,.017,.014,.017,10)
    }
   }
   rod(p,m.rod,[s*.204,.197,z+.06],[s*.562,.211,z+.085],.006)
   rod(p,m.rod,[s*.548,.138,z],[s*.231,.38,z+.025],.008)
   rod(p,m.metal,[s*.232,.38,z+.025],[s*.163,.534,z+.037],.014)
   let coil=Array.from({length:49},(_,i)=>[s*(.239-.057*i/48+.019*cos(i*.7854)),.369+.142*i/48,.032+z+.019*sin(i*.7854)])
   tube(p,[m.red,m.yellow,m.blue][suspension],coil,.0041,52,5)
   if(motors===2||(motors===1&&front)){
    rod(p,m.rod,[s*.35,.205,z],[s*.498,.205,z],.081,.081,18)
    for(let i=0;i<4;i++)rod(p,m.metal,[s*(.357+.024*i),.205,z],[s*(.362+.024*i),.205,z],.083,.083,16)
    tube(p,m.orange,[[s*.41,.192,z+.079],[s*.297,.231,z+.139],[s*.174,.27,z+.123]],.0075)
    rod(p,m.rod,[s*.48,E70.radius,z],[hub,E70.radius,z],.021)
   }else if(!front){
    rod(p,m.rod,[s*.142,E70.radius,z],[hub,E70.radius,z],.012)
    for(let a of [.207,.49]){
     for(let j=0;j<5;j++)rod(p,m.dark,[s*(a+j*.011),E70.radius,z],[s*(a+j*.011+.008),E70.radius,z],.034-j*.001,.031-j*.001,10)
    }
   }
  }
  if(motors===0){
   let motor=[s*.164,.228,.785]
   rod(p,m.rod,[s*.03,.228,.785],motor,.111,.111,24)
   for(let i=0;i<8;i++)rod(p,m.metal,[s*(.041+i*.012),.228,.785],[s*(.046+i*.012),.228,.785],.113,.113,24)
   tube(p,m.orange,[[s*.146,.226,.884],[s*.178,.32,.883],[s*.177,.415,.771],[s*.176,.53,.644]],.012)
   tube(p,m.orange,[[s*.126,.217,.91],[s*.138,.33,.912],[s*.131,.414,.793],[s*.127,.53,.64]],.009)
  }else if(motors===1){
   // A single central rear machine and differential feed both half shafts.
   const z=E70.wheelbase*E70.front
   rod(p,m.rod,[0,.205,z],[s*.152,.205,z],.063,.066,16)
   if(s>0){
    rod(p,m.rod,[-.094,.24,.791],[.094,.24,.791],.115,.115,24)
    for(let j=0;j<9;j++)rod(p,m.metal,[-.082+.019*j,.24,.791],[-.075+.019*j,.24,.791],.117,.117,24)
    for(const x of [-.065,.065])tube(p,m.orange,[[x,.24,.892],[x*1.44,.32,.893],[x*1.39,.433,.795],[x*1.38,.53,.644]],.010)
   }
  }
  rod(p,m.rod,[s*.198,.085,.527],[s*.222,.494,.724],.011)
  rod(p,m.rod,[s*.234,.499,.726],[-s*.204,.1,.893],.009)
  box(p,m.black,s*.191,.397,.773,.053,.113,.081,.006)
 }
 box(p,m.carbon,0,.081,.799,.86,.038,.625,.014).rotation.x=-.083
 for(let j=-3;j<=3;j++)panel(p,m.carbon,1,j*.138,[[.506,.083],[.97,.165],[1.132,.185],[1.132,.069],[.753,.05]])
 box(p,m.dark,0,.327,.944,.255,.112,.06,.012)
 for(let i=-4;i<=4;i++)for(let k=-1;k<=1;k++)box(p,m.stop,i*.025,.325+k*.029,.976,.019,.019,.006)
 box(p,m.yellow,0,.222,.968,.129,.019,.04,.005)
}
function wheel(m,tires){
 let w=group(),a=group(w),radius=E70.radius
 // Rounded slick, bead, black sidewall and moulded tread seam.
 const outline=[[.128,-.091],[.15,-.099],[.18,-.101],[.194,-.096],[.20,-.09],[.202,-.079],[radius,-.062],[radius,.062],[.202,.079],[.20,.09],[.194,.096],[.18,.101],[.15,.099],[.128,.091]]
 let geo=new T.LatheGeometry(outline.map(([r,t])=>new T.Vector2(r,t)),56)
 mesh(a,geo,m.rubber).rotation.z=-PI/2
 for(let r of [.14,.187])torus(a,m.dark,.1,0,0,r,.0019,56,5).rotation.y=PI/2
 for(let side of [-1,1]){
  torus(a,m.metal,side*.093,0,0,.13,.006,48,8).rotation.y=PI/2
  torus(a,m.rod,side*.088,0,0,.117,.009,48,8).rotation.y=PI/2
 }
 rod(a,m.rod,[-.085,0,0],[.089,0,0],.127,.127,48,true)
 const color=[white,'#ffd650','#ff5449'][tires]
 let sidewall=paint(0xe8ebef,.05,.55,{map:tex(canvas(512,512,c=>{
  c.translate(256,256)
  for(let t=0;t<2;t++){
   c.save();c.rotate(t*PI)
   let text=t?'RACING  •  16 × 7.5':'Hoosier'
   for(let i=0;i<text.length;i++){
    c.save();c.rotate((i-(text.length-1)*.5)*(t?.094:.15))
    label(c,text[i],0,-199,t?19:39,color,'center',t?'Arial':'Georgia','italic bold')
    c.restore()
   }
   c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.arc(0,0,174,.1,PI-.1);c.stroke()
   c.restore()
  }
 })),alphaTest:.28,...dbl})
 mesh(a,new T.PlaneGeometry(.405,.405),sidewall,.1025,0,0).rotation.y=PI/2
 rod(a,m.rod,[-.015,0,0],[.004,0,0],.105,.105,44)
 torus(a,m.metal,.005,0,0,.087,.014,40,6).rotation.y=PI/2
 for(let j=0;j<10;j++){
  let q=j*TAU/10
  rod(a,m.rod,[.074,.032*cos(q),.032*sin(q)],[.045,.122*cos(q+.14),.122*sin(q+.14)],.0115,.006,7)
  rod(a,m.metal,[.087,.109*cos(q),.109*sin(q)],[.09,.109*cos(q),.109*sin(q)],.0034,.0034,6)
  if(j%2==0)rod(a,m.metal,[.079,.034*cos(q),.034*sin(q)],[.088,.034*cos(q),.034*sin(q)],.006,.006,6)
 }
 rod(a,m.rod,[0,0,0],[.082,0,0],.042,.042,24)
 rod(a,m.gold,[.082,0,0],[.096,0,0],.026,.026,6)
 rod(a,m.black,[.096,0,0],[.098,0,0],.015,.015,12)
 batch(w,true);return w
}
function driver(p,m){
 box(p,m.cloth,0,.493,.177,.365,.398,.19,.085).rotation.x=.24
 for(let s of both){
  tube(p,m.cloth,[[s*.125,.593,.193],[s*.181,.516,.111],[s*.181,.431,.043],[s*.127,.485,-.082]],.045,16,9)
  ell(p,m.blue,s*.12,.486,-.077,.039,.056,.037)
  tube(p,m.blue,[[s*.091,.66,.201],[s*.097,.605,.087],[s*.073,.469,.046]],.027,9)
 }
 driverHelmet(p,m)
}
export function driverHelmet(p,m){
 // Full-face helmet with a glass visor, shell stripes and lower chin vent
 // Elliptic shell sections from jaw to crown. Visor wraps past the temples.
 const pattern=tex(canvas(1024,512,(c,w,h)=>{
  c.fillStyle='#f7f9ff';c.fillRect(0,0,w,h)
  for(let side of [-1,1]){
   c.save();c.translate(w/2,0);c.scale(side,1)
   poly(c,'#12236c',[[0,335],[331,213],[482,267],[514,215],[514,289],[397,336],[134,377],[0,420]])
   poly(c,'#1442ad',[[0,315],[292,99],[437,6],[530,8],[530,53],[425,57],[235,239]])
   poly(c,'#9cc924',[[289,190],[373,116],[512,124],[516,161],[352,149]])
   c.restore()
  }
  logo(c,'team',512,385,164,60)
  label(c,'70',158,357,63,'#101930','center','Arial','italic 900')
  label(c,'70',866,357,63,'#101930','center','Arial','italic 900')
  c.fillStyle='#141925';c.fillRect(0,479,w,34)
 }))
 const helmet=coated(0xffffff,.18,.25,{map:pattern,...dbl})
 const prof=[[.657,.091,.132,.093],[.675,.121,.151,.094],[.716,.137,.169,.099],[.783,.145,.167,.131],[.844,.141,.161,.139],[.89,.132,.15,.148],[.925,.111,.129,.16],[.951,.074,.087,.162],[.966,.02,.031,.157],[.968,.001,.001,.155]]
 surface(p,helmet,44,prof.length-1,(u,v)=>{
  let [y,w,l,z]=prof[Math.round(v*(prof.length-1))],a=TAU*u
  return [sin(a)*w,y,z-cos(a)*l,1-u,1-v]
 })
 function screen(a,h,extra=0){return [sin(a)*(.147+extra),.759+.1*h+.028*(1-cos(a)),.127-cos(a)*(.18-.011*h+extra)+h*.009]}
 surface(p,m.visor,26,6,(u,v)=>screen((u-.5)*3.42,v))
 for(let h of [0,1])tube(p,m.black,Array.from({length:19},(_,i)=>screen((i/18-.5)*3.42,h,.002)),.005,26)
 for(let s of both){
  rod(p,m.rod,[s*.142,.818,.141],[s*.15,.818,.141],.026)
  rod(p,m.gold,[s*.151,.818,.141],[s*.154,.818,.141],.011)
  tube(p,m.white,[[s*.126,.577,.175],[s*.185,.536,.121],[s*.198,.478,.071],[s*.167,.463,-.052]],.007)
  box(p,m.dark,s*.043,.713,-.059,.044,.016,.013,.004)
 }
}
export function buildCar(parts){
 let [motors,pdu,ec,frame,aero,tires,susp]=parts,m=materials()
 let root=group(),hull=group(root),body=group(hull),rider=group(hull),steering=group(hull,0,.49,-.084)
 livery(body,m);pods(body,m);wings(body,m,aero);cockpit(body,m,frame===2,pdu);runningGear(body,m,motors,susp)
 batch(body);steerWheel(steering,m);batch(steering)
 driver(rider,m);batch(rider);rider.visible=false
 let glow=mesh(hull,new T.PlaneGeometry(.94,.54),unlit(0xff1c0c,{map:radial('#ffffff',.182),transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false}),0,.345,.994)
 glow.rotation.x=-.337
 let wheels=[],master=wheel(m,tires)
 for(let front of [true,false])for(let s of both){
  let pivot=group(root,s*(front?E70.frontTrack:E70.rearTrack)/2,E70.radius,front?-E70.wheelbase*(1-E70.front):E70.wheelbase*E70.front),rim=master.clone()
  pivot.add(rim);rim.rotation.y=s<0?PI:0
  let caliper=box(pivot,m.red,s*.023,.006,.082,.044,.112,.038,.009);caliper.rotation.x=-.09
  wheels.push({pivot,rim,s,front})
 }
 let shadow=new T.MeshBasicMaterial({map:radial('#000000',.55),opacity:.92,transparent:true,depthWrite:false})
 function ao(x,z,w,h){
  let a=mesh(root,new T.PlaneGeometry(w,h),shadow,x,.009,z);a.rotation.x=-PI/2
 }
 ao(0,0,1.91,3.51);ao(0,-1.295,1.91,.811)
 for(let o of wheels)ao(o.pivot.position.x,o.pivot.position.z,.51,.573)
 function animate(spin,steer,acc,lat,braking,bump=0,roll=0,patches=null){
  m.stop.color.set(braking?0xff1818:0x99070b);glow.visible=braking
  let idx=0
  for(let {pivot,rim,s,front} of wheels){
   const tyre=patches?.[idx++]
   pivot.rotation.y=tyre?-tyre.angle:front?-Math.atan(Math.tan(steer)/(1-s*E70.frontTrack*.5*Math.tan(steer)/E70.wheelbase)):0
   pivot.rotation.z=-s*.021+lat*.0008
   rim.rotation.x=-(tyre?.travel??spin)
  }
  steering.rotation.z=-steer*4.7
  hull.rotation.x=clamp(acc,-15,13)*(.00306-susp*.00032)
  hull.rotation.z=clamp(roll,-5,5)*PI/180
  hull.position.y=bump
 }
 animate(0,0,0,0,false)
 const shadowParts=[]
 root.traverse(o=>{if(o.castShadow)shadowParts.push(o)})
 // Tubes, rivets and interior fittings do not need individual moving shadows.
 function raceShadows(racing){
  for(let o of shadowParts)o.castShadow=!racing||o.material===m.rubber||o.material===m.carbon||o.material===m.dark||o.material===m.cloth||o.material.isMeshPhysicalMaterial
 }
 return {root,body,rider,steering,wheels,animate,raceShadows}
}
