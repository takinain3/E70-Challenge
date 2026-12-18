import {T,V,TAU,PI,lerp,clamp,group,mesh,box,rod,paint,unlit,canvas,tex,label,images,poly,surface,batch,radial,noiseTexture,rad} from './lib.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
export function illumination(renderer,day=false){
 const world=new T.Scene()
 let panels=group(world)
 world.background=new T.Color(day?0x93b2d2:0x202d42)
 function panel(x,y,z,w,h,color,power,look=[0,0,0]){
  let o=mesh(panels,new T.PlaneGeometry(w,h),unlit(new T.Color(color).multiplyScalar(power),{side:T.DoubleSide}),x,y,z)
  o.lookAt(...look)
 }
 if(day){
  panel(0,-6,0,30,30,0x65717e,.77)
  panel(-4,6,-2,4,4,0xffebcb,6)
  panel(0,6,0,10,10,0xb8d7ff,1.4)
  for(let j=0;j<12;j++)panel(Math.sin(j*.524)*5,.04,Math.cos(j*.524)*5,2.2,1.1+j%3*.42,0x3e4955,.6)
 }else{
  panel(0,-6,0,40,40,0x344157,.39)
  panel(0,5,.1,6,3,0xffffff,3.7)
  panel(3,4,2,6,.74,0xe0e9ff,10)
  panel(-4,2,.25,1,8,0xaad9ff,8)
  panel(1,.3,5,5,1.8,0x526cff,4)
  panel(1,2,-5,7,1.2,0xfff9e9,6.3)
  for(let z of [-3,0,3])panel(5,.8,z,.38,7,0x91afff,5)
  panel(-1,.37,-4,5,.2,0xf9f9ff,5)
  panel(1,-1,4,10,1,0x6589ff,1.8)
 }
 const gen=new T.PMREMGenerator(renderer)
 const env=gen.fromScene(world,.012,.1,50,{size:128})
 gen.dispose()
 panels.traverse(a=>{a.geometry?.dispose();a.material?.dispose()})
 return env
}
function mirror(tiny){
 const base=Reflector.ReflectorShader
 const shader={
  name:'Polished garage concrete',
  uniforms:{...base.uniforms,roughMap:{value:null}},
  vertexShader:base.vertexShader.replace('void main()','varying vec3 wp; void main()').replace('vUv =','wp=(modelMatrix * vec4(position,1.)).xyz; vUv ='),
  fragmentShader:`uniform sampler2D tDiffuse;
   uniform sampler2D roughMap;
   varying vec4 vUv;
   varying vec3 wp;
   void main(){
    vec2 g=wp.xz;
    float r=length(g);
    vec2 st=vUv.xy/vUv.w;
    float f=texture2D(roughMap,g*.43).r;
    float n=texture2D(roughMap,g*.112).r;
    float m=texture2D(roughMap,g*2.47).r;
    float d=dot(normalize(cameraPosition-wp),vec3(0.,1.,0.));
    vec2 offset=vec2(f-.51,m-.5)*(.003+.013*n);
    vec2 delta=vec2(.002,.003)*(1.4-d);
    vec3 b=texture2D(tDiffuse,st+offset).rgb*.3;
    b+=texture2D(tDiffuse,st+offset+delta).rgb*.175;
    b+=texture2D(tDiffuse,st+offset-delta).rgb*.175;
    b+=texture2D(tDiffuse,st+offset+vec2(delta.x,-delta.y)).rgb*.175;
    b+=texture2D(tDiffuse,st+offset-vec2(delta.x,-delta.y)).rgb*.175;
    float gleam=smoothstep(.12,.99,.55*n+.45*f);
    vec2 grid=abs(fract((g+.1)/2.4)-.5)*2.4;
    float seam=smoothstep(.001,.006,min(grid.x,grid.y));
    vec3 floorCol=vec3(.022,.029,.041)*(.68+.68*n+.25*f+.23*m);
    floorCol*=.37+.63*exp(-.1*r*r);
    floorCol+=vec3(.01,.022,.071)*exp(-abs(g.x+2.1)*1.7);
    floorCol+=vec3(.017,.023,.034)*smoothstep(1.71,1.75,r)*(1.-smoothstep(1.752,1.774,r));
    vec3 col=(floorCol+b*(.041+.152*gleam+.28*pow(1.-d,4.)))*(.56+.44*seam);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }
 const mirror=new Reflector(new T.PlaneGeometry(70,70),{textureWidth:tiny?384:800,textureHeight:tiny?220:480,clipBias:.001,shader,multisample:0})
 mirror.material.uniforms.roughMap.value=noiseTexture(512,1029,9)
 mirror.rotation.x=-PI*.5;mirror.position.y=-.001
 return mirror
}
function garage(scene){
 const p=group(scene),steel=paint(0x243549,.52,.38),slate=paint(0x172133,.41,.41),pale=unlit(0xc7e4ff),cold=unlit(0x779bff),trim=paint(0x0d1321,.25,.67)
 // Hexagonal studio. Vertical ribs, recessed shutter bays, a continuous light strip.
 let banner=unlit(0xffffff,{map:tex(canvas(1024,256,(c,w,h)=>{
  c.fillStyle='#11192b';c.fillRect(0,0,w,h)
  c.drawImage(images.team,100,55,388,152);label(c,'E70',732,142,164,'#617299','center','Arial','900 italic')
 }))})
 let matte=unlit(0x15233b)
 for(let j=0;j<8;j++){
  let g=group(p);g.rotation.y=j*PI/4
  box(g,slate,0,2.7,-6.64,5.61,5.45,.15)
  box(g,trim,0,1.87,-6.49,5.24,3.75,.16)
  box(g,steel,-2.678,2.4,-6.25,.152,4.8,.34)
  box(g,steel,0,.137,-6.19,5.3,.274,.34)
  for(let i=-5;i<=5;i++)box(g,slate,i*.448,1.953,-6.351,.43,3.27,.069)
  for(let i=0;i<3;i++){
   const x=(i-1)*1.703
   box(g,matte,x,.737,-6.215,1.632,.73,.052)
   box(g,j%2===0?cold:pale,x,.416,-6.127,1.59,.022,.051)
   box(g,pale,x,2.9,-6.241,1.63,.035,.11)
  }
  for(let s of [-1,1]){
   box(g,steel,s*2.39,1.47,-6.11,.23,2.35,.21)
   box(g,j%2===0?pale:cold,s*2.383,1.82,-5.99,.033,2.104,.046)
   box(g,steel,s*2.14,2.98,-5.42,.093,.1,2.2).rotation.x=-.44
   for(let n=0;n<4;n++)box(g,matte,s*1.97+n*.073,1.231,-6.139,.024,.724,.062).rotation.z=-.37
  }
  if(j%2===0)mesh(g,new T.PlaneGeometry(2.92,.73),banner,0,1.82,-6.131)
  else for(let k=0;k<11;k++)box(g,steel,0,1.062+.141*k,-6.165,4.128,.105,.052)
  box(g,slate,0,3.371,-4.859,4.55,.17,.29)
  box(g,pale,0,3.298,-4.718,4.51,.05,.031)
 }
 for(let i=-4;i<=4;i++){
  box(p,steel,i*1.15,3.92,0,.195,.14,12.5)
  box(p,pale,i*1.15,3.803,0,.104,.038,11.8)
 }
 box(p,trim,0,4.212,0,14,.123,14)
 batch(p,false);p.scale.setScalar(2.74)
}
export function studio(renderer,tiny){
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(31,2,.024,90)
 let env=illumination(renderer);scene.environment=env.texture;scene.environmentIntensity=.71
 scene.background=new T.Color(0x0c1422);scene.fog=new T.FogExp2(0x0d1629,.041)
 let floor=mirror(tiny)
 scene.add(floor)
 garage(scene)
 const key=new T.DirectionalLight(0xfff6e9,1.84);key.position.set(4,7,-2);scene.add(key)
 key.castShadow=true;key.shadow.mapSize.set(tiny?512:1024,tiny?512:1024)
 Object.assign(key.shadow.camera,{near:.1,far:17,left:-2.12,right:2.12,bottom:-2.12,top:2.12})
 key.shadow.normalBias=.005;key.shadow.bias=-.0003;key.shadow.radius=4
 let shade=mesh(scene,new T.PlaneGeometry(12,12),new T.ShadowMaterial({opacity:.48,depthWrite:false}),0,.001,0);shade.receiveShadow=true;shade.rotation.x=-PI/2
 const rim=new T.DirectionalLight(0xaacbff,1.7);rim.position.set(-5,2.5,3);scene.add(rim)
 scene.add(new T.HemisphereLight(0xfffaff,0x476082,.26))
 const main=new T.PointLight(0x578bff,8,9);main.position.set(-2.3,1.33,2.2);scene.add(main)
 let views={hero:[2.218,.184,1,.49],rear:[.68,.249,.98,.47],front:[PI,.162,.952,.403],side:[PI/2,.19,1,.462],top:[1.82,1.519,1,.445],cockpit:[.46,.82,.461,.611]}
 let to=[...views.hero],cur=[...to],focus=.312,goal=.312,velocity=0,idle=0,showroom=false,spinning=false
 function preset(k='hero'){let v=views[k];to=v.slice();to[0]+=TAU*Math.round((cur[0]-to[0])/TAU);velocity=0;idle=0}
 const corners=[]
 for(let sign of [-1,1]){
  for(let [x,z,y0,y1] of [[.697,-1.57,.056,.216],[.69,-1.131,.061,.259],[.69,-.88,.022,.45],[.69,.72,.022,.45],[.512,.549,.553,1.096],[.512,1.243,.564,1.115],[.41,1.115,.069,.186],[.101,.4,.5,1.179],[.613,-.34,.072,.29]]){
   corners.push([sign*x,y0,z],[sign*x,y1,z])
  }
 }
 function update(dt,w,h){
  idle+=dt
  if(spinning){to[0]+=dt*.27}
  if(Math.abs(velocity)>.001){to[0]+=velocity*dt;velocity*=Math.exp(-dt*5.6)}
  let blend=1-Math.exp(-dt*13)
  cur=cur.map((x,i)=>lerp(x,to[i],blend));focus=lerp(focus,goal,blend)
  const [yaw,elev,zoom,ht]=cur
  let ar=w/h
  const room=showroom?.89:Math.min(.574,goal*2-.072),high=showroom?.745:.554
  const lookZ=-.115,s=Math.sin(yaw),c=Math.cos(yaw),ce=Math.cos(elev),se=Math.sin(elev)
  const f=1/Math.tan(PI/12)
  let dist=5.5,xmin,xmax,ymin,ymax
  for(let i=0;i<5;i++){
   xmin=ymin=Infinity;xmax=ymax=-Infinity
   for(let k=0;k<corners.length;k++){
    let p=corners[k],x=p[0],y=p[1]-ht,z=p[2]-lookZ,l=s*x+c*z
    let r=f/(dist-l*ce-y*se),X=(x*c-z*s)*r/ar,Y=(y*ce-l*se)*r
    xmin=Math.min(xmin,X);xmax=Math.max(xmax,X);ymin=Math.min(ymin,Y);ymax=Math.max(ymax,Y)
   }
   if(i<4)dist=clamp(dist*lerp(1,Math.max((xmax-xmin)/2/room,(ymax-ymin)/2/high),.81),3.35,11.2)
  }
  const center=clamp((zoom-.53)*3,0,1)
  dist=clamp(dist*zoom,1.74,13.22)
  camera.aspect=ar;camera.fov=30;camera.position.set(Math.sin(yaw)*Math.cos(elev)*dist,ht+Math.sin(elev)*dist,lookZ+Math.cos(yaw)*Math.cos(elev)*dist)
  camera.lookAt(0,ht,lookZ);camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8]=1-2*focus+(xmin+xmax)*.5*center
  camera.projectionMatrix.elements[9]=(showroom?-.017:.081)+(ymin+ymax)*.5*center
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 return {scene,camera,update,preset,
  mode(center,photo=false){goal=center;showroom=photo;velocity=0;spinning=false},
  spin(v){spinning=v},drag(dx,dy){spinning=false;idle=0;velocity=0;to[0]-=dx;to[1]=clamp(to[1]+dy,.034,1.556)},
  fling(x){velocity=clamp(x,-2.65,2.65)},zoom(s){idle=0;to[2]=clamp(to[2]*s,.46,1.5)},
  get yaw(){return cur[0]},get idle(){return idle}}
}
