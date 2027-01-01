import {outfit} from './appearance.mjs'
import * as T from 'three'
import {createModel} from './model.js'
import {EarChain,links} from './ears.mjs'
import {gait,soleOffset,Hem} from './gait.mjs'
const {sin,cos}=Math
// Bend each ear progressively from its anchored root. Use the same deformation
// for the front surface and the back-facing outline.
// Reuse the loft rings of the V2.2 resting mesh to form a swept running
// shape. Ring order and winding stay identical throughout the transition.
function flightShape(g,side){
 const count=g.attributes.position.count,rows=count/96-1
 const target=g.clone(),p=target.attributes.position
 const weights=[],offsets=[],rimDepth=[]
 // Mirror a single neutral path. The pose rotates it at the root, so
 // changing the tip height never stretches the ear or changes its girth.
 const path=new T.CatmullRomCurve3([
  [38,282,-20],[52,236,-64],[61,176,-106],
  [74,123,-170],[84,94,-249],[91,77,-323],[98,52,-380]
 ].map(([x,y,z])=>new T.Vector3(x*side,y,z)))
 // Bend mostly near the root. Integrate rotated segments instead of
 // scaling the vertical axis, preserving arc length in both extreme poses.
 const prev=path.getPoint(0),base=prev.clone(),offset=new T.Vector3()
 for(let i=0;i<=rows;i++){
  const u=i/rows,f=1-(1-u)**1.45
  const center=path.getPoint(f),tangent=path.getTangent(f)
  const tilt=.29*(1-T.MathUtils.smoothstep(f,.14,.57))
  const dy=center.y-prev.y,dz=center.z-prev.z
  prev.copy(center)
  base.x=center.x
  base.y+=dy*cos(tilt);base.z+=dz*cos(tilt)
  offset.y-=dz*sin(tilt);offset.z+=dy*sin(tilt)
  // A narrow attachment widens into a broad lobe, then tapers to a soft point.
  const root=Math.sqrt(T.MathUtils.smoothstep(f,0,.2))
  const lobe=T.MathUtils.smoothstep(f,.23,.68)
  const tip=Math.max(0,(f-.65)/.35)
  const taper=Math.sqrt(Math.max(0,1-tip*tip))*(1-.58*tip*tip)
  const width=(28+28*lobe)*root*taper
  const depth=(17+13*lobe)*root*taper
  const radius=(g.attributes.position.getZ(i*96)-g.attributes.position.getZ(i*96+48))*.5
  for(let k=0;k<96;k++){
   const angle=k*Math.PI/48,d=depth*cos(angle)
   p.setXYZ(i*96+k,base.x+width*sin(angle),base.y+tangent.z*d*cos(tilt),base.z-tangent.y*d*cos(tilt))
   offsets.push(offset.y+tangent.y*d*sin(tilt),offset.z+tangent.z*d*sin(tilt))
   // Depth across each ring, independent of the left/right tip stagger.
   rimDepth.push(cos(angle),radius*cos(angle)/65)
   weights.push(f)
  }
 }
 g.setAttribute('rimDepth',new T.Float32BufferAttribute(rimDepth,2))
 g.setAttribute('offsetYZ',new T.Float32BufferAttribute(offsets,2))
 target.computeVertexNormals()
 g.setAttribute('flight',p);g.setAttribute('flightNormal',target.attributes.normal)
 g.setAttribute('along',new T.Float32BufferAttribute(weights,1))
 g.setAttribute('joint',new T.Float32BufferAttribute(weights.map((_,i)=>Math.floor(i/96)*links/rows),1))
}
const bend=`
 uniform vec2 motion;
 uniform float curl,profile;
 uniform float bob, sideView, bank, fold;
 attribute vec3 flight,flightNormal;
 attribute float along,joint;
 attribute vec2 rimDepth;
 uniform vec3 shifts[${links+1}];
 // Interpolate displacement rather than rebuilding the resting cross sections.
 vec3 flex(){
  int i=min(int(joint),${links-1});
  float f=joint-float(i);
  vec3 a=shifts[max(i-1,0)],b=shifts[i],c=shifts[i+1],d=shifts[min(i+2,${links})];
  return mix(b,c,f*f*(3.-2.*f))+.5*f*(1.-f)*((1.-f)*(c-a)-f*(d-b));
 }
 attribute vec2 offsetYZ;
 float weight(){return clamp(motion.x*mix(.44,1.,sideView)+.25*motion.y,0.,1.);}
 mat2 lag(){
  float t=fold*sign(position.x)*smoothstep(0.,.77,along);
  return mat2(cos(t),-sin(t),sin(t),cos(t));
 }
 mat2 pitch(){
  float a=.29*(1.-smoothstep(.14,.57,along))*bank*sign(position.x);
  return mat2(cos(a),sin(a),-sin(a),cos(a));
 }
 // Roll only the broad end as it lifts clear of the floor.
 mat2 tipRoll(){
  float a=curl*sign(position.x)*smoothstep(.6,.98,along);
  return mat2(cos(a),sin(a),-sin(a),cos(a));
 }
 // Fade the buried seam, preserving the outer contour where the ear
 // emerges from behind the hood.
 float earInk(){
  float outside=smoothstep(62.,85.,-position.z)*(1.-weight());
  return 2.15*(1.-.8*profile*(1.-outside)*(1.-smoothstep(.13,.36,along)));
 }
 vec3 bentNormal(){
  vec3 fn=flightNormal; fn.yz=pitch()*fn.yz;
  vec3 n=normalize(mix(normal,fn,weight()));
  n.xy=tipRoll()*n.xy;
  n.xz=lag()*n.xz;
  return n;
 }
 vec3 bend(){
  vec3 posed=flight;
  // Retain volume at the very end of a trailing ear.
  posed.y-=profile*rimDepth.x*8.*smoothstep(.65,.9,along)*
   sqrt(max(0.,1.-pow(along,10.)));
  posed.yz+=offsetYZ*bank*sign(position.x);
  vec3 v=mix(position,posed,weight());
  // The root follows the hood; only a delayed, small wave reaches the tips.
  v.y+=bob*(1.-smoothstep(.05,.88,along));
  vec2 center=vec2(112.*sign(position.x),14.);
  float rim=(abs(v.x)-112.)/58.;
  v.y+=curl*40.*rim*rim*smoothstep(.76,.98,along);
  v.xy=center+tipRoll()*(v.xy-center);
  // Lift both lips of the resting lobe, keeping the contact patch low.
  float edge=(1.-smoothstep(4.,46.,position.y))*(1.-weight())*profile;
  v.y+=edge*rimDepth.y*rimDepth.y*(8.+35.*curl);
  v.z-=edge*rimDepth.y*6.*(1.-smoothstep(3.,23.,position.y));
  v+=flex();
  v.z-=sign(position.x)*19.*profile*(1.-weight())*pow(clamp(1.-position.y/306.,0.,1.),1.35);
  // Ease into ground contact without flattening the resting V2.2 mesh.
  float floorY=1.-motion.y*92.;
  float h=max(0.,v.y-floorY);
  v.y=floorY+h+motion.x*3.*exp(-h/3.);
  v.x+=sign(position.x)*along*motion.x*(1.-sideView)*52.;
  v.xz=lag()*v.xz;
  return v;
 }`
export function rig(){
 const seated={value:0},profile={value:0}
 const hem=new Hem(),cloth=new T.Vector3()
 const pet=createModel(),parts={},chains=[],motion=new T.Vector2(),bob={value:0},sideView={value:0},bank={value:0},fold={value:0}
 for(const m of pet.children){
  parts[m.name]=m
  if(m.name==='Dress'){
   for(const mesh of [m,m.children[0]]){
    mesh.material=mesh.material.clone()
    mesh.material.uniforms.seated=seated
    mesh.material.uniforms.hem={value:cloth}
    mesh.material.vertexShader=`
     uniform vec3 hem;
     uniform float seated;
     vec3 drape(vec3 p){
      float weight=1.-smoothstep(60.,155.,p.y);
      p.xz*=1.+.19*weight*seated;
      p.y+=seated*weight*(76.-p.y)*.45;
      return p+weight*(hem+vec3(p.x,0.,p.z)*max(0.,hem.y)*.006);
     }`+mesh.material.vertexShader.replace('vec4(position','vec4(drape(position)')
   }
  }
  if(m.name==='Hood'){
   // Keep face coordinates on the original surface. The profile rounds
   // the cheek forward and tapers the brow on both shell and ink pass.
   for(const mesh of [m,m.children[0]]){
    mesh.material=mesh.material.clone()
    mesh.material.uniforms.profile=profile
    mesh.material.vertexShader=`
     uniform float profile;
     vec3 silhouette(vec3 p){
      float cheek=1.-smoothstep(218.,325.,p.y);
      p.z+=profile*(smoothstep(0.,85.,p.z)*(13.*cheek-3.)+10.*smoothstep(0.,90.,-p.z));
      return p;
     }`+mesh.material.vertexShader.replace('vec4(position','vec4(silhouette(position)')
   }
   // In the turntable the camera moves. Here the head itself rotates.
   m.material.fragmentShader=m.material.fragmentShader.replaceAll('viewMatrix','headView')
   m.material.uniforms.lids={value:0}
   m.material.uniforms.dizzy={value:0}
   m.material.uniforms.joy={value:0}
   m.material.uniforms.headView={value:new T.Matrix4()}
   m.material.fragmentShader='uniform mat4 headView;\n'+m.material.fragmentShader
   m.onBeforeRender=(_,scene,camera)=>m.material.uniforms.headView.value.multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld).extractRotation(m.material.uniforms.headView.value)
  }
  if(m.name.startsWith('Hand')){
   for(const mesh of [m,m.children[0]]){
    mesh.material=mesh.material.clone()
    mesh.material.uniforms.profile=profile
    mesh.material.vertexShader=`
     uniform float profile;
     vec3 mitten(vec3 p){
      float u=clamp((136.-p.y)/45.,0.,1.);
      float axis=38.+23.*u;
      float roundness=1.22-.58*smoothstep(.16,.84,1.-u);
      p.z+=profile*((p.z-axis)*(roundness-1.)-9.*u);
      return p;
     }`+mesh.material.vertexShader.replace('vec4(position','vec4(mitten(position)')
   }
  }
  if(m.name.startsWith('Ear')){
   flightShape(m.geometry,Number(m.name.slice(3)))
   const chain=new EarChain(m.geometry,Number(m.name.slice(3)))
   chains.push(chain)
   for(const mesh of [m,m.children[0]]){
    mesh.material=mesh.material.clone()
    mesh.material.uniforms.profile=profile
    mesh.material.uniforms.curl=chain.curl
    if(mesh===m){
     mesh.material.fragmentShader=mesh.material.fragmentShader.replace(
      'gl_FragColor=vec4(col,1.);',
      'col=mix(col,hoodTint,profile*smoothstep(184.,273.,p.y)); gl_FragColor=vec4(col,1.);')
     mesh.material.fragmentShader='uniform vec3 hoodTint;\n'+mesh.material.fragmentShader
     mesh.material.uniforms.hoodTint={value:parts.Hood.material.uniforms.base.value}
    }
    mesh.material.uniforms.shifts={value:chain.shifts}
    mesh.material.uniforms.motion={value:motion}
    mesh.material.uniforms.bob=bob
    mesh.material.uniforms.sideView=sideView
    mesh.material.uniforms.bank=bank
    mesh.material.uniforms.fold=fold
    mesh.material.vertexShader=bend+mesh.material.vertexShader.replace('vec4(position','vec4(bend()').replace('normal*2.15','bentNormal()*earInk()').replace('normalMatrix*normal','normalMatrix*bentNormal()')
    mesh.frustumCulled=false
   }
  }
 }
 for(const side of [-1,1]){
  const foot=parts['Foot'+side],ankle=new T.Group()
  ankle.add(foot)
  pet.add(ankle)
 }
 const pivot=new T.Vector3(),shoulder=new T.Vector3()
 function pose(m,y,z,angle,dy,dz){
  m.rotation.x=angle
  pivot.set(0,y,z).applyQuaternion(m.quaternion)
  m.position.set(0,y+dy,z+dz).sub(pivot)
 }
 return {pet,chains,setPurple:outfit(parts),update(f,t,dt,parking){
  const {air,hug,rest,fx,expression,flight}=f
  const {glide,pitch:stop}=flight
  const sway=-.052*(parking?.sway??0)+fx.dizzy*.28*sin(fx.dizzyAge*9)+fx.pet*.14*sin(fx.petAge*6)
  parts.Hood.material.uniforms.dizzy.value=fx.dizzy
  const {sit,sleep,rock,play}=rest
  seated.value=sit
  parts.Hood.material.uniforms.lids.value=expression.lids
  parts.Hood.material.uniforms.joy.value=expression.joy
  const {feet,drive,lean,bounce,roll,swing}=gait(f)
  cloth.fromArray(hem.step(f,dt))
  const liftChest=fx.pet*(4-4*cos(fx.petAge*12))+fx.toss*7
  const rise=bounce+liftChest+(1.7+sleep)*sin(rest.breath)*(1-drive)-58*sit
  pet.rotation.y=f.yaw
  const angle=Math.abs(Math.atan2(sin(f.yaw),cos(f.yaw)))
  profile.value=T.MathUtils.smoothstep(angle,Math.PI/4,Math.PI/2)*
   (1-T.MathUtils.smoothstep(angle,Math.PI/2,Math.PI*.78))
  parts.Dress.scale.z=1-.14*profile.value
  sideView.value=T.MathUtils.smoothstep(Math.abs(sin(f.yaw)),0,.88)
  bank.value=-sin(f.yaw)*T.MathUtils.smoothstep(cos(f.yaw),-.98,-.1)
  fold.value=.21*T.MathUtils.clamp(2*cos(f.yaw),-1,1)*sin(2*f.yaw)**2*f.lift
  bob.value=rise+7*drive
  const lift=1-(1-f.lift)**1.55
  motion.set(lift,air)
  parts.Hood.rotation.z=roll+sway+expression.tilt+.17*sleep+.065*play*sin(rock*.5)+.045*rest.look
  pose(parts.Hood,176,0,lean+rest.nod-.19*fx.toss-.09*fx.pet,rise-5*sleep,0)
  const guide={parking,hood:parts.Hood,time:t,lift,sideView:sideView.value,bank:bank.value,fold:fold.value,bob:bob.value}
  for(const chain of chains)chain.step(dt,f,guide)
  parts.Dress.rotation.z=roll*.6+sway*.35
  pose(parts.Dress,165,0,lean*.65,rise,0)
  // Anchor the hands inside the dress at shoulder height. Reaching forward
  // rotates the palm about this point instead of translating the whole hand.
  const chase=T.MathUtils.smoothstep(Math.max(f.speed/440,f.lift,glide,Math.abs(stop),f.brake),.2,1)
  const bind=chase*(1-Math.max(hug,air,fx.reach,fx.toss,fx.pet,fx.dizzy,sit))
  // Steer the running elbows out over the flared skirt. Keep the
  // shoulder planted, then fold back in for flight and braking.
  const run=bind*(1-glide)*(1-Math.min(1,Math.abs(stop)))
  const azimuth=T.MathUtils.lerp(.72+.38*profile.value,1.06+.26*profile.value,run)
  // Fold the legs under the hem before bringing the toes forward.
  const foldLeg=T.MathUtils.smoothstep(sit,0,.46)
  const extend=T.MathUtils.smoothstep(sit,.22,.61)
  const reveal=T.MathUtils.smoothstep(sit,.53,.96)
  for(const s of [-1,1]){
   const foot=parts['Foot'+s],hand=parts['Hand'+s]
   const step=feet[s===1?1:0]
   const trail=glide*(54+s*15)
   const reach=step.z*drive+s*23*air-trail+20*stop
   const kick=play*(.5+.5*s*sin(rock))
   const pitch=-Math.atan2(reach,62)-1.26*foldLeg-.24*kick
   // Rotate around the sole and cancel the static stagger during the stride.
   pose(foot,1,6+s*12,pitch,step.lift*drive+step.turnLift+air*(9+s*5)+glide*(21+s*6)+soleOffset(foot.geometry,pitch,6+s*12),reach-s*12*(drive+air)+142*extend-s*12*foldLeg)
   // Keep only eight units of depth stagger in a standing profile.
   foot.position.z-=s*8*profile.value*(1-drive-air)*(1-foldLeg)
   foot.parent.scale.y=1-.36*foldLeg*(1-reveal)
   foot.position.x=s*22*sit
   foot.position.y+=9*kick

   const stretch=fx.reach*(.85+.15*s*sin(t*10))
   const swingAngle=s*swing*(.4+.21*profile.value)-.36*air-.68*stretch-.65*glide-.48*stop
   const handY=rise+14*hug+9*air+play*(6+5*s)*sin(rock)+15*stretch+
    18*fx.toss+57*s*sway+8*fx.pet
   const handZ=(63+28*extend)*hug-4*drive-8*air-23*profile.value*(1-hug)+
    12*(fx.pet+fx.dizzy)+18*stretch
   const handX=s*(10*hug-3*air-4*drive+(34+10*drive)*profile.value*(1-hug))
   shoulder.set(s*39*sin(azimuth),136,39*cos(azimuth)).multiply(parts.Dress.scale)
    .applyQuaternion(parts.Dress.quaternion).add(parts.Dress.position)
   pivot.set(s*37+handX,136+handY,38+handZ).lerp(shoulder,bind)
   const spread=run*(2-run)*(.84+.25*swingAngle)
   hand.rotation.set(swingAngle,0,s*spread,'ZXY')
   shoulder.set(s*37,136,38).applyQuaternion(hand.quaternion)
   hand.position.copy(pivot).sub(shoulder)
  }
 }}
}
