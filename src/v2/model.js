import * as T from 'three'

// Dimensions in the 340-unit standing model sheet. +Z faces the viewer.
// Each horizontal section is [height, x, z, halfWidth, halfDepth].
function loft(sections,dress){
 const count=96, rows=(sections.length-1)*10
 const points=[],indices=[]
 for(let j=0;j<=rows;j++){
  const u=j/10,i=Math.min(Math.floor(u),sections.length-2),f=u-i
  const a=sections[Math.max(i-1,0)],b=sections[i],c=sections[i+1],d=sections[Math.min(i+2,sections.length-1)]
  const [y,x,z,w,h]=b.map((v,n)=>v+(c[n]-v)*f*f*(3-2*f)+
   .5*f*(1-f)*((1-f)*(c[n]-a[n])-f*(d[n]-v)))
  for(let k=0;k<count;k++){
   const theta=k*2*Math.PI/count
   const hem=dress?18*(1-(w*Math.sin(theta)/81)**2)*T.MathUtils.smoothstep(150-y,0,80):0
   points.push(x+Math.sin(theta)*Math.max(.001,w),y-hem,z+Math.cos(theta)*Math.max(.001,h))
   if(j<rows){
    const p=j*count+k,q=j*count+(k+1)%count
    indices.push(p,p+count,q,q,p+count,q+count)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

function pigment(color,shade,head){
 return new T.ShaderMaterial({
  uniforms:{base:{value:new T.Color(color)},shadow:{value:new T.Color(shade)}},
  defines:head?{FACE:1}:{},
  vertexShader:`varying vec3 p,n;
   void main(){p=position;n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 p,n;
   uniform vec3 base,shadow;
   uniform float lids,joy,dizzy,profile;
   float fill(float d){float a=max(.04,fwidth(d)*.55);return 1.-smoothstep(-a,a,d);}
   void main(){
    float light=dot(normalize(n),normalize(vec3(-.35,.65,.78)));
    vec3 col=mix(shadow,base,.65*smoothstep(-.20,-.06,light)+.35*smoothstep(-.1,.95,light));
    #ifdef FACE
     // Draw the opening directly on the shell, including its curved seam.
     float y=p.y-247.;
     float seam=37.+.13*y+.0055*y*y-p.z;
     seam-=profile*(31.+.115*y-.002*y*y);
     col=mix(col,vec3(.089,.041,.075),fill(seam-1.5));
     vec3 cream=mix(vec3(.945,.752,.504),vec3(1.,.882,.674),smoothstep(-.3,.52,light));
     col=mix(col,cream,fill(seam+1.5));
     if(seam<0.){
      vec2 eye=vec2((atan(abs(p.x),p.z)-.64-profile*.405)*78.-y*(.05-.18*profile),y);
      float cheek=length((eye-vec2(1.,-21.))/vec2(18.,9.));
      col=mix(col,vec3(1.,.37,.39),.52*joy*(1.-smoothstep(.15,1.,cheek)));
      // Close to a tapered curved lid. An upturned arc marks the catch.
      float width=10.6+5.*lids+profile*(-.55+3.*lids);
      float bend=(1.-2.*joy)*lids;
      eye.y+=bend*(5.-6.*pow(min(abs(eye.x)/width,1.),2.));
      float oval=length(eye/vec2(width,mix(24.5-3.*profile,1.95,lids)))-1.;
      vec2 q=eye/vec2(14.,17.);
      float radius=length(q);
      float phase=radius*10.-atan(q.y,q.x+.0001);
      float spiral=max(abs(sin(phase*.5))-.56,radius-1.);
      float ink=mix(fill(oval),fill(spiral),dizzy);
      // Place the mouth in projected horizontal coordinates so it follows
      // the cheek silhouette without wrapping around to the rear.
      vec2 heading=normalize(vec2(viewMatrix[0][2],viewMatrix[2][2]));
      float angle=acos(clamp(heading.y,-1.,1.));
      float side=smoothstep(.25,1.,abs(viewMatrix[0][2]));
      float visible=1.-smoothstep(radians(75.),radians(87.),angle);
      float offset=84.*sin(min(angle*1.5,radians(90.)));
      float lipX=dot(p.xz,vec2(heading.y,-heading.x))+sign(heading.x)*offset;
      // Shorten the shallow arc toward the silhouette in profile.
      float flatten=smoothstep(radians(45.),radians(69.),angle);
      vec2 lip=vec2(lipX+5.8*flatten*sign(heading.x),p.y-222.+side*12.+2.5*flatten);
      float u=clamp(lip.x/mix(5.,3.1,flatten),-1.,1.);
      lip.y+=.68*flatten*(1.-u*u);
      vec2 slope=vec2(3.1,-1.35*sign(heading.x));
      vec2 a=mix(vec2(-5.,-5.),-slope,flatten);
      vec2 b=mix(vec2(5.,-5.),slope,flatten);
      float mouth=min(length(lip-a*clamp(dot(lip,a)/dot(a,a),0.,1.)),
                      length(lip-b*clamp(dot(lip,b)/dot(b,b),0.,1.)))-1.25;
      col=mix(col,vec3(.011,.006,.012),max(ink*smoothstep(.05,.31,normalize(n).z),fill(mouth)*visible));
     }
    #endif
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
}
const outline=new T.ShaderMaterial({
 side:T.BackSide,
 vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*2.15,1.);gl_Position.z-=.003;}`,
 fragmentShader:`void main(){gl_FragColor=vec4(.089,.041,.075,1.);
 #include <colorspace_fragment>
 }`
})
// A fixed clip-space bias pulls the back of a small hand through its
// palm at desktop sizes. Keep the hand's depth offset in model units.
const handOutline=outline.clone()
handOutline.vertexShader=`void main(){
 vec4 view=modelViewMatrix*vec4(position+normal*2.15,1.);
 view.z+=min(7.5,13.5*length(modelViewMatrix[0].xyz));
 gl_Position=projectionMatrix*view;
}`
export function createModel(){
 const group=new T.Group()
 const pink=pigment('#f9c9e4','#e8aaca'),cream=pigment('#fff2d7','#f2d6b0')
 function part(name,rings,material){
  const geo=loft(rings,name==="Dress"),mesh=new T.Mesh(geo,material)
  mesh.name=name
  mesh.add(new T.Mesh(geo,name.startsWith("Hand")?handOutline:outline))
  group.add(mesh)
 }
 part('Hood',[[340,0,0,0,0],[339,0,0,16,16],[333,0,0,39,40],[318,0,0,63,65],
  [293,0,0,82,85],[257,0,1,93,96],[226,0,2,94,96],[202,0,2,85,87],
  [186,0,2,64,66],[177,0,2,35,37],[174,0,2,0,0]],pigment('#f2c0de','#dda0c2',true))
 part('Dress',[[203,0,0,0,0],[188,0,0,28,28],[153,0,0,39,38],[111,0,0,57,55],
  [80,0,0,77,73],[75,0,0,81,77],[71,0,0,73,69],[68,0,0,45,42],[67,0,0,0,0]],pink)
 for(const s of [-1,1]){
  const pair=(name,sections,mat)=>part(name+s,sections.map(([y,x,...rest])=>[y,s*x,...rest]),mat)
  pair('Foot',[[90,20,0,0,0],[70,21,0,18,21],[44,23,1,18,21],[16,25,4,14,16],[3,25,6,7,9],[1,25,6,0,0]].map(([y,x,z,w,d])=>[y,x,z+s*12,w,d]),cream)
  pair('Hand',[[136,37,38,0,0],[128,38,42,8,9],[112,36,51,14,15],[101,34,56,14,13],[94,30,60,9,8],[91,27,61,0,0]],cream)
  // Stagger the resting tips in depth so the profile reads as two ears.
  pair('Ear',[[306,42,-38,0,0],[291,48,-46,25,24],[259,59,-58,34,35],
   [206,69,-72,35,38],[137,78,-100,35,36],[80,90,-132,39,39],
   [47,102,-156,48,46],[22,112,-181,57,60],[10,114,-191,58,65],
   [5,112,-190,49,57],[3,111,-178,0,0]].map(([y,x,z,w,d])=>[y,x,z+s*42*Math.pow(1-y/306,1.35),w,d]),pink)
 }
 return group
}
