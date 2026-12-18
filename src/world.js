import {T,V,TAU,PI,lerp,clamp,group,mesh,box,rod,paint,unlit,canvas,tex,label,images,poly,surface,batch,radial,noiseTexture,rad,rand,disposeGroup,ell} from './lib.js'
import {furnish} from './courseFurniture.js'
import {chaseRig} from './chase.js'
import {illumination} from './studio.js'
import {offset,angle,LAP,R} from './track.js'
const {sin,cos,abs,sqrt,floor,atan2,max,min,hypot,exp,pow}=Math
// A dry late-afternoon airfield. Atmosphere is drawn on a camera-centred dome.
function sky(scene,noise,light){
 let mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
  uniforms:{cloud:{value:noise},sun:{value:light}},
  vertexShader:`varying vec3 rd;
   void main(){rd=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 rd;uniform sampler2D cloud;uniform vec3 sun;
   float clouds(vec2 uv){
    vec2 dx=dFdx(uv),dy=dFdy(uv);float n=0.;
    mat2 rot=mat2(.82,-.572,.572,.82);
    float a=.56;
    for(int i=0;i<5;i++){
     n+=texture2D(cloud,uv).r*a;
     uv=rot*uv*2.09+vec2(.321,.547);a*=.51;
    }return n;
   }
   void main(){
    vec3 ray=normalize(rd);
    float d=clamp(dot(ray,sun),0.,1.);
    float alt=max(.001,ray.y);
    float haze=exp(-7.75*alt);
    vec3 zenith=vec3(.035,.185,.51),low=vec3(.63,.748,.883);
    vec3 sky=mix(zenith,low,haze)+vec3(.16,.10,.06)*pow(d,4.);
    vec2 uv=ray.xz/(alt+.075)*vec2(.028,.043);
    float n=clouds(uv);
    float mask=smoothstep(.51,.668,n)*smoothstep(.013,.16,alt);
    vec3 cumulus=mix(vec3(.92,1.12,1.31),vec3(1.77,1.64,1.43),smoothstep(.56,.72,n));
    sky=mix(sky,cumulus,mask*.86);
    sky+=vec3(1.,.694,.39)*(pow(d,12.)*.34+pow(d,108.)*.82+pow(d,1140.)*1.5);
    sky+=vec3(4.,3.8,3.5)*smoothstep(.99989,.999969,d);
    sky=mix(vec3(.6,.68,.73),sky,smoothstep(-.06,.01,ray.y));
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 let dome=mesh(scene,new T.SphereGeometry(665,32,18),mat);dome.renderOrder=-80;return dome
}
function roadMaterial(noise,asphalt=false,grass=false){
 const mat=new T.MeshStandardMaterial({roughness:.92,metalness:.035,side:T.DoubleSide})
 mat.onBeforeCompile=sh=>{
  sh.uniforms.grain={value:noise}
  sh.vertexShader='varying vec3 vP;varying vec2 roadUV;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;roadUV=uv;')
  sh.fragmentShader='uniform sampler2D grain;varying vec3 vP;varying vec2 roadUV;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
   vec2 g=vP.xz;
   float wide=texture2D(grain,g*.027).r,mid=texture2D(grain,g*.095).r,fine=texture2D(grain,g*.61).r;
   float noise=.43*wide+.31*mid+.26*fine;
   vec2 seams=abs(fract((g+vec2(.65,1.1))*.193)-.5)*5.18;
   float gap=smoothstep(.005,.022+length(fwidth(g))*.05,min(seams.x,seams.y));
   float farfade=smoothstep(13.,68.,distance(vP,cameraPosition));
   ${grass?`
    diffuseColor.rgb=mix(vec3(.138,.18,.059),vec3(.43,.44,.162),wide)*(.44+mid);
   `:asphalt?`
    float aside=abs(roadUV.x);
    float gravel=(fine-.5)*.28+(mid-.5)*.31+(wide-.5)*.19;
    vec3 pave=vec3(.119,.126,.14)*(1.+gravel*2.);
    float shadow1=(1.-smoothstep(.08,.44,abs(aside-.69-.083*(wide-.5))));
    float shadow2=(1.-smoothstep(.01,.12,abs(aside-.93+.12*mid)));
    float strips=(shadow1*.155+shadow2*.114)*(.55+.72*wide);
    float track=smoothstep(1.36,2.53,aside);
    pave*=1.-strips+track*.22;
    pave*=.91+.09*gap;
    float spotNoise=smoothstep(.74,.89,mid)*.132;
    diffuseColor.rgb=pave*(1.-spotNoise);
   `:`
    vec3 tarmac=vec3(.238,.248,.26)*(.41+.96*noise+.17*fine);
    tarmac*=mix(.54+.46*gap,1.,farfade);
    diffuseColor.rgb=tarmac;
   `}
  `)
 }
 mat.customProgramCacheKey=()=>grass?'green':asphalt?'race':'airport'
 return mat
}
function ribbon(parent,t,material,start,end,y,x1,x2,spacing=.65,uvScale=10){
 let n=Math.ceil((end-start)/spacing)
 const o=surface(parent,material,n,1,(u,v)=>{
  let s=lerp(start,end,u),p=t.path(s),d=lerp(x1,x2,v),a=offset(p,d)
  return [a.x,y,a.z,d,s/uvScale]
 },true)
 o.receiveShadow=true;return o
}
function ground(scene,t,noise){
 const midX=(t.xmin+t.xmax)/2,midZ=(t.zmin+t.zmax)/2,w=t.xmax-t.xmin,h=t.zmax-t.zmin
 const pad=(x,z,y,ww,hh,m)=>{let a=mesh(scene,new T.PlaneGeometry(ww,hh),m,x,y,z);a.rotation.x=-PI/2;a.receiveShadow=true;return a}
 let apron=roadMaterial(noise)
 pad(midX,midZ,-.025,1190,1190,roadMaterial(noise,false,true))
 pad(midX,midZ,-.008,w+47,h+49,apron)
 const asphalt=roadMaterial(noise,true),white=paint(0xe4e5df,0,.84,{side:T.DoubleSide}),red=paint(0x9e332e,0,.81,{side:T.DoubleSide})
 const line=paint(0xf6ca52,.02,.74,{side:T.DoubleSide}),black=paint(0x161a21,0,.8,{side:T.DoubleSide})
 const markings=group(scene)
 let half=t.half
 function section(a,b,base,lines=true){
  ribbon(scene,t,asphalt,a,b,base,-half-.37,half+.37,.52)
  if(lines)for(let s of [-1,1])ribbon(markings,t,white,a,b,base+.006,s*(half-.06),s*(half+.035),.52)
 }
 if(t.e===1){
  section(-16,0,0,false);section(4*LAP,4*LAP+20,0,false)
  for(let s of [-1,1]){
   let j=s===1?0:2*LAP
   section(j,j+LAP,s===1?.0007:.0014,false)
   ribbon(markings,t,white,j,j+LAP,.006,s*1.47,s*1.54,.29)
   ribbon(markings,t,white,j+5.6,j+LAP-5.6,.006,-s*1.47,-s*1.54,.29)
   for(let v of [-1,1])box(markings,white,v*1.5,.006,s>0?11:-13,.08,.003,s>0?9:13)
  }
 }else section(t.displayStart,t.displayEnd,0)
 if(t.e>=2){
  for(let i=0;i<t.L;i+=1.61){
   let p=t.path(i+.8),sign=Math.sign(p.k)
   if(abs(p.k)>.045)ribbon(markings,t,Math.round(i/1.61)%2?white:red,i,i+1.603,.007,sign*(half+.07),sign*(half+.387),.4)
  }
 }
 // Form-up boxes, start line, finish checker and apron stripes.
 let mark=(s,a,b,width,depth,m)=>{
  let p=t.path(s),x=offset(p,(a+b)/2)
  let o=box(markings,m,x.x,.009,x.z,width,.003,depth);o.rotation.y=-p.h
 }
 if(t.e===0)mark(0,-half,half,half*2,.13,white)
 if(t.e!==1){
  for(let s of [-1,1]){
   mark(-2.1,s*1.12,s*1.12,.064,3.6,white);mark(-.35,s*.7,s*1.12,.47,.073,white)
  }
  let W=half*2/20
  for(let i=0;i<20;i++)for(let j=0;j<3;j++)mark(t.L+(j-1)*W,-half+W*i,-half+W*(i+1),W,W,(i+j)%2?white:black)
 }else mark(0,-half,half,half*2,.1,white)
 for(let s of [-1,1]){
  let x=s>0?t.xmax+8.6:t.xmin-8.6
  box(markings,line,x,-.003,midZ,.082,.004,h+25)
  box(markings,white,x+.37*s,-.003,midZ,.122,.004,h+25)
  for(let i=t.zmin;i<t.zmax;i+=7)box(markings,white,x+2.1*s,-.003,i,3.3,.003,.098)
 }
 batch(markings,false);markings.children.forEach(m=>m.receiveShadow=true)
}
function flagTex(colors,text){
 return tex(canvas(256,1024,(c,w,h)=>{
  c.fillStyle=colors[0];c.fillRect(0,0,w,h)
  for(let i=0;i<3;i++)poly(c,colors[1],[[0,h-188+i*76],[w,h-295+i*76],[w,h-253+i*76],[0,h-138+i*76]])
  c.rotate(-PI/2);label(c,text,-441,134,132,colors[1],'center','Arial','italic 900',701)
 }))
}
function finishGate(scene,t){
 const p=group(scene),steel=paint(0x252e3b,.55,.36),al=paint(0xbec9d4,.6,.39),blue=paint(0x18339d,.27,.46)
 const w=t.half+1.34,z=t.e===0?-75:t.e===1?-14.5:0
 let banner=paint(0xffffff,.12,.54,{side:T.DoubleSide,map:tex(canvas(1800,223,(c,W,H)=>{
  let gr=c.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#112e86');gr.addColorStop(.5,'#123ab7');gr.addColorStop(1,'#101d54');c.fillStyle=gr;c.fillRect(0,0,W,H)
  for(let a of [-1,1])for(let j=0;j<6;j++)for(let i=0;i<5;i++){
   if((i+j)%2===0){c.fillStyle='#abcdef66';c.fillRect((a<0?0:1615)+i*37,j*37,37,37)}
  }
  c.drawImage(images.nio,223,67,251,85);c.drawImage(images.sae,1307,87,266,48)
  label(c,t.e===3?'2014  ENDURANCE':'FSEC   /   2026',894,89,t.e===3?81:113,'#fff','center','Arial','italic 900')
  label(c,t.e===3?'兴冀电车队    /    E70    ·    耐久':'中国大学生电动方程式大赛   ·   合肥',894,175,42,'#d9e8ff')
 }))})
 let arch=group(p,0,0,z);if(t.e>=2)arch.rotation.y=-t.path(0).h
 for(let s of [-1,1]){
  box(arch,steel,w*s,.43,0,.75,.86,1.26)
  box(arch,blue,w*s,1.611,0,.47,2.94,.81)
  for(let q of [-1,1])rod(arch,al,[w*s+.214*q,0,.421],[w*s+.214*q,3.982,.421],.039)
  for(let j=0;j<6;j++)rod(arch,al,[w*s-.205,.58+j*.42,.416],[w*s+.205,.99+j*.42,.416],.022)
 }
 box(arch,steel,0,3.704,0,w*2+.58,1.17,.9)
 mesh(arch,new T.PlaneGeometry(w*2+.57,1.161),banner,0,3.71,.46)
 mesh(arch,new T.PlaneGeometry(w*2+.57,1.161),banner,0,3.71,-.46).rotation.y=PI
 box(arch,steel,0,2.988,.09,2.1,.349,.53)
 const green=unlit(0x1cff8f)
 for(let i=0;i<5;i++)rod(arch,green,[(i-2)*.35,3,.35],[(i-2)*.35,3,.396],.115,.115,14)
 batch(p)
 return green
}
function cones(scene,t){
 const n=t.cones.length
 let base=new T.BoxGeometry(.296,.049,.296).translate(0,.0245,0)
 const cone=group(scene)
 let rubber=paint(0x292830,.02,.72)
 const rings=[[.117,.039],[.128,.055],[.117,.078],[.042,.427],[.035,.443],[.025,.443],[.024,.409],[.019,.387]]
 let geo=new T.LatheGeometry(rings.map(p=>new T.Vector2(...p)),14)
 const stripe=tex(canvas(32,256,(c,w,h)=>{
  c.fillStyle='#555555';c.fillRect(0,0,w,h);c.fillStyle='#ffffff'
  c.fillRect(0,64,w,37);c.fillRect(0,140,w,38)
 }))
 let uv=geo.attributes.uv
 for(let j=0;j<uv.count;j++)uv.setY(j,geo.attributes.position.getY(j)/.443)
 function inst(g,m,shadow=true){let o=new T.InstancedMesh(g,m,n);o.castShadow=shadow;o.receiveShadow=true;o.frustumCulled=false;cone.add(o);return o}
 const tint=new T.Color()
 const bottoms=inst(base,rubber),tops=inst(geo,paint(0xffffff,0,.56,{map:stripe,side:T.DoubleSide}))
 // A single channel encodes reflective tape. Keep it white for every cone colour.
 tops.material.onBeforeCompile=sh=>{
  sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',
   '#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)\n diffuseColor.rgb=mix(vColor.rgb,vec3(.97,.97,.91),smoothstep(.18,.94,diffuseColor.r));\n#else\n diffuseColor.rgb=mix(vec3(1.,.078,.004),vec3(.97,.97,.91),smoothstep(.18,.94,diffuseColor.r));\n#endif')
 }
 let ao=inst(new T.PlaneGeometry(.638,.67).rotateX(-PI/2),unlit(0x090b0f,{map:radial('#ffffff',.39),transparent:true,depthWrite:false,opacity:.58}),false)
 const simple=new T.CylinderGeometry(.033,.131,.402,7,1,true).translate(0,.24,0)
 const farTops=inst(simple,tops.material,false),farBases=inst(base,rubber,false)
 // A short layout can have zero far cones. Allocate both colour attributes
 // before the first draw, even for a batch whose instance count is zero.
 for(const o of [tops,farTops])o.setColorAt(0,tint.set(0xff4a01))
 const obj=new T.Object3D()
 const index=new Int32Array(n),outer=new Uint8Array(n)
 function set(c,f){
  let size=c.tall?1.27:1
  if(f){
   obj.rotation.set(0,-f.a,0,'YXZ');obj.rotateX(-f.tilt);obj.rotateY(f.spin)
   const height=max(.146*abs(sin(f.tilt))*(abs(sin(f.spin))+abs(cos(f.spin)))+.049*max(0,-cos(f.tilt)),.443*max(0,-cos(f.tilt))+.035*abs(sin(f.tilt)))
   obj.position.set(f.x,.009+size*height+(f.y||0),f.z)
  }else{
   obj.rotation.set(0,-t.path(c.dist).h,0);obj.position.set(c.x,.01,c.z)
  }
  obj.scale.setScalar(size);obj.updateMatrix()
  let j=index[c.id]
  tint.set(c.mark===1?0x127cfc:c.mark===2?0x11cd8d:c.mark===3?0xe3f324:0xff4a01)
  ;(outer[c.id]?farTops:tops).setColorAt(j,tint)
  if(outer[c.id]){farTops.setMatrixAt(j,obj.matrix);farBases.setMatrixAt(j,obj.matrix);return}
  bottoms.setMatrixAt(j,obj.matrix);tops.setMatrixAt(j,obj.matrix)
  obj.position.y=.013;obj.rotation.set(0,0,0);obj.updateMatrix();ao.setMatrixAt(j,obj.matrix)
 }
 // Repack the two instance ranges after moving 3 m. Only nearby cones project shadows.
 let prev=new Set(),prevX=Infinity,prevZ=Infinity
 return sim=>{
  const repack=(sim.x-prevX)**2+(sim.z-prevZ)**2>9
  if(!repack&&!prev.size&&!sim.struck.size)return
  let changed=repack
  if(repack){
   prevX=sim.x;prevZ=sim.z
   let near=0,far=0
   for(let c of t.cones){
    outer[c.id]=(sim.x-c.x)**2+(sim.z-c.z)**2>33*33?1:0
    index[c.id]=outer[c.id]?far++:near++
    set(c,sim.struck.get(c.id))
   }
   bottoms.count=tops.count=ao.count=near;farTops.count=farBases.count=far
  }else{
   for(let id of prev)if(!sim.struck.has(id)){set(t.cones[id]);changed=true}
   for(let [id,f] of sim.struck)if(f.age<3.65||!prev.has(id)){set(t.cones[id],f);changed=true}
  }
  prev=new Set(sim.struck.keys())
  if(changed)for(let m of [ao,bottoms,tops,farTops,farBases]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
}

function city(scene,t){
 const rnd=rand(7246),midX=(t.xmin+t.xmax)*.5,midZ=(t.zmin+t.zmax)*.5
 const distant=group(scene)
 let walls=[]
 for(let j=0;j<4;j++){
  let texture=tex(canvas(256,512,(c,w,h)=>{
   let col=['#92a5b2','#72899d','#a8b2bb','#80929e'][j]
   c.fillStyle=col;c.fillRect(0,0,w,h)
   for(let i=0;i<16;i++)for(let k=0;k<32;k++){
    c.fillStyle=rnd()<.067?'#ced9d9':rnd()<.32?'#637588':'#536c80'
    c.fillRect(16*i,16*k,j%2===0?14:12,11)
    c.fillStyle='#acc0ca';c.fillRect(16*i,16*k+10,15,1)
   }
   if(j%2){c.fillStyle='#374b62';for(let i=0;i<5;i++)c.fillRect(62*i,0,6,512)}
  }),true)
  walls.push(paint(0xffffff,.2,.51,{map:texture}))
 }
 let deck=paint(0x8095a4,.3,.54)
 for(let i=0;i<182;i++){
  let a=TAU*i/182,r=214+rnd()*236,x=midX+sin(a)*r,z=midZ+cos(a)*r
  let w=9+rnd()*21,h=15+pow(rnd(),2.5)*60,d=12+rnd()*23
  if(i%21===0)h*=1.78
  box(distant,walls[i%4],x,h*.5,z,w,h,d)
  box(distant,deck,x,h+.52,z,w*.8,1.1,d*.84)
  if(h>54){
   box(distant,deck,x,h+2,z,w*.49,4,d*.39)
   rod(distant,deck,[x,h+2,z],[x,h+8,z],.21,.11,5)
  }
 }
 const hills=paint(0x5b7780,0,1,{side:T.DoubleSide,flatShading:true})
 surface(distant,hills,220,4,(u,v)=>{
  let a=u*TAU,w=480-v*115
  return [midX+sin(a)*w,-4+(1-v)*(36+13*sin(19*a)+33*cos(4*a)+rnd()*17),midZ+cos(a)*w]
 })
 batch(distant,false)
 // Tree belts have irregular, double-plane alpha foliage. Every canopy uses the same small atlas.
 const atlas=tex(canvas(768,384,(g,w,h)=>{
  for(let j=0;j<3;j++){
   let x=128+256*j
   g.lineCap='round'
   for(let i=0;i<28;i++){
    g.strokeStyle='#594639';g.lineWidth=i===0?13:4
    g.beginPath();g.moveTo(x,i===0?385:281);g.lineTo(x+(rnd()-.5)*16,220);g.lineTo(x+(rnd()-.5)*147,93+96*rnd());g.stroke()
   }
   let dark=['#304628','#314534','#5b522d'][j],light=['#7d893f','#678048','#bf9245'][j]
   let patches=[]
   for(let i=0;i<53;i++){
    let a=rnd()*TAU,dist=sqrt(rnd())
    patches.push([x+dist*cos(a)*(76+j*4),148+dist*sin(a)*106,17+18*rnd()])
   }
   for(let [X,Y,r] of patches){
    g.fillStyle=dark;g.beginPath();g.arc(X,Y,r,0,TAU);g.fill()
   }
   for(let [X,Y,r] of patches){
    for(let i=0;i<80;i++){
     let a=rnd()*TAU,d=rnd()*r*1.4
     g.fillStyle=rnd()>.42+sin(a)*.35?light:dark
     g.globalAlpha=rnd()*.55+.24
     g.beginPath();g.arc(X+d*cos(a),Y+d*sin(a),rnd()*5+.9,0,TAU);g.fill()
    }
   }
   g.globalAlpha=1
  }
 }))
 let tree=unlit(0xf6f9eb,{map:atlas,side:T.DoubleSide,alphaTest:.37})
 let shrubs=group(scene)
 for(let i=0;i<480;i++){
  let a=i*TAU/480,dist=1+rnd()*.88
  let x=midX+sin(a)*((t.xmax-t.xmin)/2+45)*dist,z=midZ+cos(a)*((t.zmax-t.zmin)/2+46)*dist
  if(x<t.xmax+21&&x>t.xmin-21&&z<t.zmax+21&&z>t.zmin-21)continue
  let h=4+8*rnd(),j=rnd()<.44?0:rnd()>.18?1:2
  for(let k=0;k<2;k++){
   let geo=new T.PlaneGeometry(h*.69,h),uv=geo.attributes.uv
   for(let b=0;b<4;b++)uv.setX(b,(j+.01+.98*uv.getX(b))/3)
   mesh(shrubs,geo,tree,x,h*.5-.02,z).rotation.y=-a+k*1.57
  }
 }
 batch(shrubs,false)
}
function perimeter(scene,t){
 const p=group(scene),rnd=rand(0x75d1)
 const metal=paint(0x8f99a3,.43,.45),white=paint(0xeef2f5,.05,.5),deep=paint(0x1a293e,.18,.4),blue=paint(0x2447bf,.12,.49),red=paint(0xcc3431,.1,.49),grey=paint(0x787e83,.16,.64),orange=paint(0xff8724,.09,.54)
 const barrier=paint(0xffffff,.08,.54,{map:tex(canvas(1024,115,(c,w,h)=>{
  c.fillStyle='#112751';c.fillRect(0,0,w,h);c.drawImage(images.nio,45,25,192,65);c.drawImage(images.sae,328,34,274,47);c.drawImage(images.school,692,24,287,70)
 })),side:T.DoubleSide})
 const flags=[flagTex(['#0c32a3','#fff'],'FSEC 2026'),flagTex(['#eaeef2','#0e224c'],'HEBUT')].map(map=>paint(0xffffff,.07,.68,{map,side:T.DoubleSide}))
 const ring=[
  [t.xmin-14,t.zmax+17,t.xmin-14,t.zmin-17],
  [t.xmin-14,t.zmin-17,t.xmax+14,t.zmin-17],
  [t.xmax+14,t.zmin-17,t.xmax+14,t.zmax+17],
  [t.xmax+14,t.zmax+17,t.xmin-14,t.zmax+17]]
 for(let [i,[x,z,A,B]] of ring.entries()){
  let w=hypot(A-x,B-z)
  let stand=group(p,(x+A)/2,0,(z+B)/2);stand.rotation.y=atan2(z-B,A-x)
  for(let k=0;k<w/2-1;k++){
   const a=-w/2+1+k*2
   box(stand,k%4<2?white:red,a,.33,0,1.995,.66,.481)
   if(k%6===1)mesh(stand,new T.PlaneGeometry(9.61,.67),barrier,a+3.9,.417,.253)
  }
  for(let k=-w/2;k<w/2;k+=3.5){
   rod(stand,metal,[k,.4,-.41],[k,2.69,-.41],.039)
   rod(stand,metal,[k,2.69,-.41],[k,3.03,-.19],.036)
  }
  for(let h of [.8,1.62,2.53,2.97])box(stand,metal,0,h,-.415,w,.034,.04)
  for(let k=0;k<w/20;k++){
   let a=k*20-w/2+1
   rod(stand,metal,[a,0,-1],[a,5.55,-1],.05,.023)
   surface(stand,flags[k%2],8,4,(u,v)=>[a+.807*u,5.47-3.43*v-.11*u+.08*sin(v*2),-.93+.25*sin(u*4+v)])
  }
  for(let k=0;k<w/53;k++){
   let a=k*53-w/2+10
   rod(stand,metal,[a,0,-4],[a,13,-4],.167,.093)
   box(stand,deep,a,13,-4,2.911,1.32,.29).rotation.x=.36
   for(let j=-2;j<=2;j++)for(let l=0;l<2;l++)box(stand,white,a+j*.557,12.655+l*.519,-3.714,.49,.38,.14).rotation.x=.36
  }
  if(i===0||i===2)for(let a=-w/2+4;a<w/2-3;a+=6.82){
   let tent=group(stand,a,0,-6.22)
   for(let s of [-1,1])for(let d of [-1,1])rod(tent,metal,[s*2.97,0,d*2.44],[s*2.97,2.41,d*2.44],.05)
   let color=rnd()<.64?white:blue
   mesh(tent,new T.ConeGeometry(4.528,1.685,4,1,false,PI/4),color,0,3.25,0).scale.z=.87
   box(tent,color,0,2.36,0,6.405,.38,5.5)
   box(tent,deep,0,1,-2.417,6,2,.2)
   box(tent,grey,-1.2,.53,.5,2.611,1.08,.83)
   for(let k=0;k<3;k++)box(tent,[red,orange,white][k],1.2+k*.54,.51,.61,.45,1.02,.48)
  }
 }
 // Spectator stands with rows of seats and a cantilever canopy.
 const crowd=tex(canvas(1536,270,(c,w,h)=>{
  c.fillStyle='#24334b';c.fillRect(0,0,w,h)
  for(let j=0;j<7;j++){
   c.fillStyle="#141a25";c.fillRect(0,j*38,1536,4)
   for(let i=0;i<60;i++){
    let x=13+i*26+rnd()*4,y=j*38+rnd()*8
    if(rnd()<.11)continue
    let top=['#a6b7bd','#343743','#181e2e','#734a3a','#e6e5d8','#8a3b34','#405e7e','#a28647'][floor(rnd()*8)]
    c.fillStyle=top;c.beginPath();c.ellipse(x,y+24,8.8,13,0,0,TAU);c.fill()
    c.lineWidth=4.6;c.lineCap='round';c.strokeStyle=top
    for(let s of [-1,1]){c.beginPath();c.moveTo(x+5*s,y+16);c.lineTo(x+9*s,y+22);c.lineTo(x+10*s,y+(rnd()<.19?6:32));c.stroke()}
    c.fillStyle='#c49b83';c.beginPath();c.ellipse(x,y+9,5.1,6.3,0,0,TAU);c.fill()
    c.fillStyle=rnd()<.72?'#181c22':'#8491a1';c.beginPath();c.arc(x,y+6,5.7,PI,TAU);c.fill()
    c.fillStyle='#101728';c.fillRect(x-7,y+33,6,9);c.fillRect(x+1,y+33,6,9)
   }
  }
 }))
 let crowds=unlit(0xffffff,{map:crowd})
 for(let z of [t.zmin-23,t.zmax+23]){
  let g=group(p,(t.xmin+t.xmax)*.5,0,z);g.rotation.y=z<t.zmin?0:PI
  let n=max(1,floor((t.xmax-t.xmin+20)/32))
  for(let k=0;k<n;k++){
   let x=(k-(n-1)/2)*31
   box(g,deep,x,1.52,0,30,3.04,6)
   mesh(g,new T.PlaneGeometry(30,6.08),crowds,x,4.51,1.18).rotation.x=-.82
   box(g,white,x,8.64,.8,30.65,.34,10).rotation.x=-.077
   box(g,blue,x,9,5.74,30.65,.38,.32)
   for(let j=-14;j<=14;j+=7){
    rod(g,metal,[x+j,1.5,-1.25],[x+j,8.5,-1.25],.115)
    rod(g,metal,[x+j,6,-1.25],[x+j,8.83,5.53],.084)
   }
  }
 }
 // An airport tower creates a consistent landmark on every event.
 let tower=group(p,t.xmax+22,0,t.zmin-28)
 rod(tower,white,[0,0,0],[0,24,0],3.7,2.55,12)
 rod(tower,grey,[0,22,0],[0,25,0],2.93,5.73,12)
 rod(tower,deep,[0,25,0],[0,28.46,0],5.14,6.04,12)
 rod(tower,white,[0,28.46,0],[0,29.23,0],6.71,6.39,12)
 for(let i=0;i<12;i++){
  let a=TAU*i/12
  rod(tower,white,[sin(a)*5.14,25,cos(a)*5.14],[sin(a)*6.04,28.46,cos(a)*6.04],.112)
 }
 rod(tower,metal,[0,29,0],[0,37.9,0],.15,.077)
 ell(tower,red,0,37.8,0,.267,.29,.267,8)
 box(tower,grey,-17,4,-11,51,8,12)
 for(let i=0;i<4;i++)box(tower,deep,-17,1+i*1.84,-4.77,49,1.23,.194)
 batch(p,false)
 for(let a of p.children)a.castShadow=![metal,barrier,grey,orange].includes(a.material)
}

function guideLine(scene,t){
 const count=23
 const markMesh=new T.InstancedMesh(new T.PlaneGeometry(.474,.75).rotateX(-PI/2),unlit(0xffffff,{
  transparent:true,depthWrite:false,map:tex(canvas(64,96,(g,w,h)=>{
   poly(g,'#ffffff',[[0,24],[32,3],[64,24],[64,42],[32,24],[0,42]])
   poly(g,'#ffffff77',[[0,58],[32,37],[64,58],[64,72],[32,53],[0,72]])
  }))}),count)
 markMesh.frustumCulled=false;scene.add(markMesh)
 let q=new T.Object3D(),tint=new T.Color()
 return (a,on)=>{
  markMesh.visible=on&&!a.finished
  if(!markMesh.visible)return
  let step=t.e===1?1.55:3.05,base=(floor(a.s/step)+1)*step
  for(let i=0;i<count;i++){
   let at=base+i*step,p=t.path(at)
   q.position.set(p.x,.019,p.z);q.rotation.y=-p.h
   q.scale.setScalar(at>t.end||at-a.s<1.8||i*step>max(15,a.speed*2.16)?0:(t.e===1?.8:1.22))
   q.updateMatrix()
   let delta=a.speed-a.speedAt(at)
   markMesh.setMatrixAt(i,q.matrix)
   markMesh.setColorAt(i,tint.set(delta>1.25?0xff3019:delta>-.31?0xffc52f:0x44ffda).multiplyScalar(1.8))
  }
  markMesh.instanceMatrix.needsUpdate=true;markMesh.instanceColor.needsUpdate=true
 }
}
function rubberMarks(scene){
 let pool=new T.InstancedMesh(new T.PlaneGeometry(.169,1).rotateX(-PI/2),unlit(0x06080c,{transparent:true,opacity:.34,depthWrite:false}),450)
 pool.frustumCulled=false;pool.count=0
 scene.add(pool)
 let prev=[],j=0,q=new T.Object3D()
 return a=>{
  if(a.speed<4||a.slide<.31&&a.brake<.91){prev=[];return}
  for(let i=0;i<2;i++){
   let x=a.x+cos(a.h)*(i?-.6:.6)-sin(a.h)*.7,z=a.z+sin(a.h)*(i?-.6:.6)+cos(a.h)*.7
   if(prev[i]){
    let [X,Z]=prev[i],d=hypot(x-X,z-Z)
    if(d<.18)continue
    if(d<2){
     q.rotation.y=atan2(x-X,z-Z);q.position.set((x+X)*.5,.014,(z+Z)*.5);q.scale.z=d+.02;q.updateMatrix()
     pool.setMatrixAt(j%450,q.matrix);pool.count=min(450,++j);pool.instanceMatrix.needsUpdate=true
    }
   }
   prev[i]=[x,z]
  }
 }
}
export function makeWorld(renderer,t,tiny){
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1.95,.051,850)
 const env=illumination(renderer,true),skyNoise=noiseTexture(256,57,8),surfaceNoise=noiseTexture(512,186,8)
 scene.environment=env.texture;scene.environmentIntensity=.54
 scene.fog=new T.FogExp2(0xc8dae8,.00475)
 const sunVector=V(-.678,.616,-.73).normalize()
 let dome=sky(scene,skyNoise,sunVector)
 const sun=new T.DirectionalLight(0xffedd5,2.98)
 sun.castShadow=true;sun.shadow.mapSize.set(tiny?512:1536,tiny?512:1536)
 Object.assign(sun.shadow.camera,{near:.5,far:123,left:-22,right:22,bottom:-22,top:22})
 sun.shadow.bias=-.00017;sun.shadow.normalBias=.015;sun.shadow.radius=1.68
 scene.add(sun,sun.target,new T.HemisphereLight(0xd6e7ff,0x9e9eac,.81))
 ground(scene,t,surfaceNoise);city(scene,t);perimeter(scene,t)
 if(t.e===3)furnish(scene,t)
 let lights=finishGate(scene,t),updateCones=cones(scene,t),guide=guideLine(scene,t),rubber=rubberMarks(scene)
 const follow=chaseRig(camera,t)
 function update(sim,car,cam,line,dt,aspect,ready=0){
  const a=sim
  if(car.root.parent!==scene){scene.add(car.root);car.raceShadows(true)}
  car.root.position.set(a.x,0,a.z);car.root.rotation.y=-a.h
  car.rider.visible=cam!==2
  let jiggle=a.jolt*sin(120*a.elapsed)*.46
  car.animate(a.spin,a.steer,a.ax,a.ay,a.brake>.08,jiggle*.19,a.rollDeg,a.wheels)
  lights.color.set(ready>0?0xff0a04:0x04ff7d)
  follow(a,cam,dt,aspect,ready,jiggle)
  const dx=sin(a.h),dz=-cos(a.h)
  dome.position.copy(camera.position)
  sun.target.position.set(a.x+dx*9,0,a.z+dz*9);sun.position.copy(sun.target.position).addScaledVector(sunVector,54)
  updateCones(a);guide(a,line);rubber(a)
 }
 return {scene,camera,update,dispose(){scene.environment=null;disposeGroup(scene);env.dispose();skyNoise.dispose();surfaceNoise.dispose();sun.shadow.dispose()}}
}
