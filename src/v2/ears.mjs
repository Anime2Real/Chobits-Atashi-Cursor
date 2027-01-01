import {Vector3,MathUtils} from 'three'
const {sin,cos,exp}=Math
export const links=10
const vectors=()=>Array.from({length:links+1},()=>new Vector3())

// Sample opposite points on each mesh section. The same cross sections
// drive the silhouette in the shader and the constraint targets here.
export class EarChain {
 constructor(geometry,side){
  this.side=side
  this.nodes=vectors();this.previous=vectors();this.guide=vectors();this.offset=vectors()
  this.delta=new Vector3()
  this.shifts=vectors()
  this.rootMotion=new Vector3()
  this.curl={value:0}
  this.ready=false
  const a=geometry.attributes,rows=a.position.count/96-1
  this.sections=this.nodes.map((_,i)=>{
   const k=Math.round(rows*i/links)*96
   const mid=attr=>new Vector3().fromBufferAttribute(attr,k).lerp(new Vector3().fromBufferAttribute(attr,k+48),.5)
   return {rest:mid(a.position),flight:mid(a.flight),u:a.along.getX(k),
    dy:(a.offsetYZ.getX(k)+a.offsetYZ.getX(k+48))*.5,
    dz:(a.offsetYZ.getY(k)+a.offsetYZ.getY(k+48))*.5}
  })
 }
 step(dt,f,pose){
  const {nodes:q,previous:last,guide:g,offset,delta,side}=this
  const {lift,sideView,bank,fold,bob,hood,time}=pose
  const {pet,dizzy,petAge,dizzyAge,reach,toss}=f.fx
  const {sit,play,rock}=f.rest
  // Carry the attachment with the hood, including its rotation about the neck.
  const root=this.rootMotion.copy(this.sections[0].rest)
  root.applyQuaternion(hood.quaternion).add(hood.position).sub(this.sections[0].rest)
  root.y-=bob
  const excitement=Math.max(pet,dizzy,toss)
  const {glide,sweep}=f.flight
  const perk=side<0?f.expression.left:f.expression.right
  const spread=27*sit+pet*23+dizzy*14+toss*34+reach*9
  const pull=reach*(1-.8*lift)
  const flutter=sin(time*8+side*.55)
  const weight=Math.min(1,lift*(.44+.56*sideView)+.25*f.air)
  const jump=92*f.air
  for(let i=0;i<=links;i++){
   const {rest,flight,u,dy,dz}=this.sections[i]
   const p=g[i].copy(rest).lerp(flight,weight)
   p.y+=weight*bank*side*dy+jump+bob*(1-MathUtils.smoothstep(u,.05,.88))
   p.z+=weight*bank*side*dz
   p.x+=side*u*lift*(1-sideView)*52
   const a=fold*side*MathUtils.smoothstep(u,0,.77)
   p.set(cos(a)*p.x+sin(a)*p.z,p.y,-sin(a)*p.x+cos(a)*p.z)
   // The shader adds these offsets to the original loft. Keep the driven
   // shape separate from spring error so the root stays exactly pinned.
   const shift=this.shifts[i].copy(root).multiplyScalar(1-MathUtils.smoothstep(u,.03,.83))
   const wave=pet*sin(6*petAge-1.1*u)+dizzy*sin(9*dizzyAge-1.35*u)
   const fan=MathUtils.smoothstep(u,.08,.95)
   const tip=fan*fan
   shift.x+=fan*(side*spread-32*wave+5*play*sin(rock-u)+5*pull*flutter)
   shift.y+=tip*(pet*18+dizzy*14+side*wave*13+29*toss+pull*(12+6*flutter))
   shift.z-=fan*(pull*(32+7*flutter)+13*toss)
   // Fan out from the hood, lifting the trailing lobe before the spring solve.
   shift.x+=side*fan*38*perk
   shift.y+=tip*38*Math.max(0,perk)
   shift.z+=fan*18*perk
   // The lobes follow the torso into flight, then swing forward after landing.
   shift.y+=fan*(glide*(58+9*flutter)+sweep*32)
   shift.z+=tip*104*sweep
   shift.x+=side*fan*25*sweep
   if(pose.parking){
    shift.x-=fan*24*pose.parking.sway
    shift.y-=tip*15*pose.parking.heave
   }
   p.add(shift)
   if(!this.ready||i===0){last[i].copy(p);q[i].copy(p);continue}
   // Damped Verlet in the moving body frame. Tips retain more momentum.
   const settling=MathUtils.smoothstep(f.wait,0,.25)*(1-f.air)
   const inertia=exp(-dt*(21-9*u+settling*13*u*(1-excitement)))
   delta.subVectors(q[i],last[i]).multiplyScalar(inertia)
   last[i].copy(q[i])
   const spring=46-29*u
   q[i].add(delta).lerp(p,1-exp(-spring*spring*dt*dt))
   q[i].x+=dt*dt*f.turn*1450*u*u
   q[i].z-=dt*dt*f.push*3600*u
   q[i].y-=dt*dt*450*u*(lift+f.air)
   // Limit excursions during sudden direction changes or a long frame.
   delta.subVectors(q[i],p).clampLength(0,4+58*u)
   q[i].copy(p).add(delta)
  }
  this.ready=true
  // Project onto the current rest-to-flight segment lengths. The first
  // node stays pinned; floor contact damps downward velocity.
  for(let pass=0;pass<6;pass++)for(let i=1;i<=links;i++){
   const length=g[i].distanceTo(g[i-1])
   delta.subVectors(q[i],q[i-1])
   delta.multiplyScalar(1-length/Math.max(.001,delta.length()))
   if(i>1)q[i-1].addScaledVector(delta,.5)
   q[i].addScaledVector(delta,i===1?-1:-.5)
   const floor=Math.min(g[i].y, this.sections[i].rest.y, 20)
   if(q[i].y<floor){q[i].y=floor;last[i].y=floor}
  }
  // Filter short-wavelength kinks where adjacent links touch the floor.
  for(let i=0;i<=links;i++)offset[i].subVectors(q[i],g[i])
  for(let i=1;i<links;i++){
   delta.addVectors(offset[i-1],offset[i+1]).multiplyScalar(.5)
   offset[i].lerp(delta,.45)
  }
  // The last rings converge rapidly. Spread tip deflection over the lobe
  // instead of letting the final short segment bend the silhouette sharply.
  const start=links-3
  for(let i=start+1;i<links;i++){
   const u=(this.sections[i].u-this.sections[start].u)/(1-this.sections[start].u)
   delta.lerpVectors(offset[start],offset[links],u)
   offset[i].lerp(delta,.82)
  }
  for(let i=0;i<=links;i++)this.shifts[i].add(offset[i])
  const height=Math.max(0,this.shifts[links].y)
  this.curl.value=(1-weight)*Math.min(.21,height*.007)
 }
}
