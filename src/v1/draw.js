const g=document.querySelector('#pet').getContext('2d')
const ink='#54394d',pink='#f6c4e0',shade='#d58da8',milk='#fff1d4',brown='#1b121b',gold='#ffe08a'
const {sin,cos,PI}=Math
function paint(d,c=pink,l=2.6,color=ink){
 const p=new Path2D(d);if(c){g.fillStyle=c;g.fill(p)}
 if(l){g.lineWidth=l;g.strokeStyle=color;g.stroke(p)}
}
function oval(x,y,a,b,c,angle=0,l=0){
 g.beginPath();g.ellipse(x,y,a,b,angle,0,2*PI);g.fillStyle=c;g.fill()
 if(l){g.lineWidth=l;g.strokeStyle=ink;g.stroke()}
}
function local(x,y,r,fn,s=1){g.save();g.translate(x,y);g.rotate(r);g.scale(s,1);fn();g.restore()}
function pair(fn){for(const s of [-1,1])local(0,0,0,()=>fn(s),s)}
function star(x,y,r,rot=0){
 local(x,y,rot,()=>{
  g.scale(r/50,r/50)
  paint('M-6 -43 Q0 -54 6 -43 L17 -23 L41 -19 Q54 -17 45 -8 L28 9 L32 33 Q34 46 22 40 L0 29 L-22 40 Q-34 46 -32 33 L-28 9 L-45 -8 Q-54 -17 -41 -19 L-17 -23Z',gold,2.9)
  paint('M-35 -12 L-13 -16 L-3 -34',null,3,'#fff3bb')
 })
}
function foot(x,y,r){local(x,y,r,()=>paint('M-20 0 Q-23 76 1 78 Q23 76 20 0Z',milk))}
function wash(y1,y2,...colors){
 const grad=g.createLinearGradient(0,y1,0,y2)
 colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
 return grad
}
// Front elevation in reference pixels: crown y=0, feet y=125, center x=0.
function front(mode,t,air){
 if(mode===3)return rear(t)
 const hug=mode===5,sit=mode===4,rise=sit?15:0
 const bob=.4*sin(t*2.5),line='#54394d',skin='#fff1d4'
 g.save();g.scale(340/125,340/125)
 const tint=wash(0,124,'#efbddd','#f9cae4','#fac6e0')
 const stroke=(path,fill,width=.78)=>paint(path,fill,width,line)
 // Both wide ear panels tuck behind the dress. Their contours roll
 // outwards only at the bottom, where the tips rest on the floor.
 pair(side=>{
  const sway=1.05*sin(t*1.65+side)+air*5
  const x=62+sway,y=123+air*10
  stroke(`M0 ${4+rise+bob}
   C32 ${3+rise+bob} 37 ${31+rise} 40 ${58+rise*.6}
   C42 ${y-44} ${x-19} ${y-25} ${x-14} ${y-19}
   C${x-9} ${y-13} ${x+6} ${y-1} ${x+1} ${y}
   C${x-21} ${y+2} 18 ${y+2} 11 ${y-13}
   L0 ${47+rise}Z`,tint,1)
  if(!sit)local(8,98,-.08-air*.44,()=>stroke('M-7 5 Q-7 26 -1 27 Q5 28 9 5Z',skin,1))
 })
 local(0,rise+bob,0,()=>{
  if(sit)stroke('M-13 53 Q-18 80 -40 95 Q-26 108 0 105 Q26 108 40 95 Q18 80 13 53Z',tint)
  else stroke('M-11 57 C-18 65 -21 83 -30 97 Q0 123 30 97 C21 83 18 65 11 57Z',tint)
  stroke('M-35 40 C-35 19 -23 0 0 0 C22 0 35 19 35 40 C35 55 23 61 0 61 C-23 61 -35 55 -35 40Z',tint,.94)
  stroke('M-29 37 C-29 21 -17 7 0 7 C16 7 29 20 29 37 Q29 61 0 61 Q-29 61 -29 37Z',wash(8,61,'#ffefd2','#fff2d9','#ffefcf'),.76)
  pair(()=>oval(21.6,34,3.95,9.15,'#1b121b',-.105))
  paint('M-1.9 45 Q0 41 1.9 45',null,1,'#352032')
  if(hug)star(0,81,20)
  if(!sit)pair(()=>{
   if(hug)oval(17,82,6.7,5.6,skin,-.3,.84)
   else local(14+air*11,84-air*7,-air*.93,()=>{
    stroke('M0 -9 Q4 -7 5 1 Q3 6 -5 8 Q-8 4 0 -9Z',skin)
    paint('M0 -8 Q4 -6 4.4 1 L1 3 Q2 -1 0 -8Z','#efd1a8',0)
   })
  })
 })
 if(sit)pair(()=>oval(14,112,7.6,12,skin,.36,.9))
 g.restore()
}
function rear(t){
 const bob=1.5*sin(t*2.5)
 pair(()=>foot(30,261,-.06))
 local(0,bob,0,()=>{
  paint('M-38 125 Q-54 210 -83 266 Q0 330 83 266 Q54 210 38 125Z','#fac6e0')
  paint('M-94 101 C-94 40 -54 0 0 0 C54 0 94 40 94 101 Q94 166 0 166 Q-94 166 -94 101Z','#efbddd')
  pair(s=>{
   const x=168+2*sin(t*1.65+s)
   paint(`M90 82 C124 187 97 242 ${x} 321 Q${x+16} 344 80 332 Q10 326 12 135Z`,wash(82,336,'#efbddd','#fac6e0'),0)
   paint(`M90 76 C124 187 97 242 ${x} 321 Q${x+16} 344 80 332 Q10 326 12 135`,null)
  })
 })
}
// Keep the selected extended silhouette at any walking cadence.
function walk(phase,air=0){
 profile(phase,1,.96,air)
}
function profile(phase,speed,delay,air){
 const v=speed, stride=sin(phase)*v
 const sweep=.7*delay+.3*v
 const mix=(a,b)=>a+(b-a)*sweep
 const wave=7*v*sin(phase-.8)+air*17
 const high=mix(221,85)-15*sin(PI*sweep)+wave, low=mix(327,189)+wave+6*v*sin(phase-2)
 const a=mix(237,365), b=mix(209,353)
 // Swing each leg from beneath the hem and lift the returning foot.
 for(const side of [-1,1]){
  const lift=Math.max(0,side*cos(phase))*v
  local(-9-side*18,250+23*stride*stride+side*stride*5-13*lift,side*(.065+.78*stride)+.15*lift,()=>{
   paint('M-17 0 L-17 63 Q-32 65 -26 76 Q-19 87 5 87 Q17 87 17 73 L17 0Z',side<0?'#f9e5c8':milk)
  })
 }
 // The far ear sits behind the hood.
 paint(`M-80 34 Q-53 14 20 17
 C${mix(129,142)} 18 ${a-85} ${high-90} ${a-28} ${high-69}
 C${a+37} ${high-45} ${a-5} ${high-4} ${a-68} ${high-9}
 C${mix(127,187)} ${mix(200,81)} ${mix(119,98)} ${mix(71,54)} 4 43
 L0 82Z`,wash(0,317,'#e6a6c8','#efb7d6'))
 paint(`M27 90
 Q${28+v*33} 209 ${84+v*33} ${283-26*v}
 Q${92+v*33} ${294-26*v} ${70+v*33} ${300-25*v}
 C23 ${318+v*7} -42 ${304-15*v} -86 ${299-16*v}
 Q-102 ${298-16*v} -95 ${285-16*v}
 Q-50 196 -54 118Z`,wash(0,317,'#efb7d6',pink))
 turnHead(0,wash(0,335,'#efbddd','#f9cae4','#fac6e0'))
 paint(profileEar(sweep,low,b),wash(0,335,'#efbddd','#f9cae4','#fac6e0'))
 local(-15+10*stride,198-6*v,.16+.42*stride,()=>{
  paint('M-6 -22 C8 -21 23 -11 14 2 Q6 17 -10 20 Q-25 19 -6 -22Z',milk)
 })
}

// Leave the root open so the near ear grows out of the hood.
function profileEar(s,low,b){
 return `M40 19 Q54 30 68 50
 C${112+12*s} ${110-20*s} ${b-90} ${low-89} ${b-30} ${low-68}
 C${b+39} ${low-45} ${b+8} ${low-5} ${b-60} ${low-8}
 C${95+71*s} ${low-11} ${52+14*s} ${142+8*s} 26 54`
}

// Interpolate corresponding Bézier control points, keeping one crisp outline.
function tweenPath(a,b,k){
 const number=/-?\d+(?:\.\d+)?/g, end=b.match(number)
 let i=0
 return a.replace(number,n=>+n+(+end[i++]-n)*k)
}
function ease(x){
 x=Math.max(0,Math.min(1,x))
 return x*x*(3-2*x)
}
function turnPose(progress,hold,t,air,caught=true){
 const r=ease(progress/.85), back=ease(progress/.86), near=ease((progress-.09)/.91)
 const tint=wash(0,335,'#efbddd','#f9cae4','#fac6e0')
 const blend=(a,b)=>a+(b-a)*r
 const path=(a,b,c=tint)=>paint(tweenPath(a,b,r),c)
 // The far ear passes behind the body before reappearing on the other side.
 let foregroundEar
 for(const side of [-1,1]){
  const k=side<0?back:near
  const x=side*(169+3*sin(t*1.65+side)+air*14)
  const y=335+air*27-5*sin(PI*ease((k-.87)/.13))
  const start=side<0?
   'M-80 34 Q-53 14 20 17 C129 18 152 131 209 152 C274 176 232 217 169 212 C127 200 119 71 4 43':
   profileEar(0,327,209)
  const end=`M0 11 Q${side*89} 8 ${side*103} 118 C${side*115} 205 ${x-side*53} ${y-68} ${x-side*38} ${y-52} C${x-side*25} ${y-35} ${x+side*16} ${y-3} ${x+side*3} ${y} C${x-side*57} ${y+5} ${side*49} ${y+5} ${side*30} ${y-35}`
  let outline
  if(side>0){
   // Move the open seam to the hood edge before layering the ear behind it.
   const tuck=ease(r/.65), release=ease((r-.65)/.35)
   const root=40+15*r, edge=80+15*r
   const tucked=`M${root} 19 Q${edge} 48 ${edge} 109
    C${edge+6} 167 117 242 157 270 C209 305 196 337 139 332
    C75 328 76 192 ${edge} 109`
   outline=tweenPath(tweenPath(start,tucked,tuck),end,release)
   if(r<.65){
    foregroundEar=outline
    continue
   }
  }
  else if(k<.45){
   // Fold behind the dress before changing sides, keeping the tip rounded.
   outline=tweenPath(start,'M-44 49 Q-21 21 0 22 C25 48 28 162 31 205 C34 245 22 263 4 264 C-15 264 -18 144 -11 65',ease(k/.45))
  }else{
   outline=tweenPath('M0 30 Q-25 32 -26 102 C-29 161 -22 191 -30 217 C-36 237 -46 255 -41 262 C-23 270 -11 263 -4 249',end,ease((k-.45)/.55))
  }
  if(side>0)outline+=' L60 105'
  paint(outline+' L0 62Z',tint,0)
  if(side<0 && k<.45){
   g.save()
   g.globalAlpha=1-ease(k/.45)
   paint(outline+' L0 62Z',wash(0,317,'#e6a6c8','#efb7d6'),0)
   g.restore()
  }
  paint(outline,null)
 }
 for(const side of [-1,1]){
  local(blend(-9+side*18,side*22),blend(250,267),-side*blend(.065,.08+air*.44),()=>{
   path('M-17 0 L-17 63 Q-32 65 -26 76 Q-19 87 5 87 Q17 87 17 73 L17 0Z',
        'M-19 0 L-19 14 Q-19 47 -13 59 Q-7 74 0 73 Q18 73 22 34 L24 0Z',milk)
  })
 }
 const dress=tweenPath('M27 90 Q28 209 84 283 Q92 294 70 300 C23 318 -42 304 -86 299 Q-102 298 -95 285 Q-50 196 -54 118',
 'M30 155 Q57 205 82 264 Q79 267 72 272 C23 303 -23 303 -72 272 Q-79 267 -82 264 Q-57 205 -30 155',r)
 paint(dress+' L0 50Z',tint,0);paint(dress,null)
 turnHead(r,tint)
 if(foregroundEar)paint(foregroundEar,tint)
 if(hold>0 && caught)star(0,220,54)
 for(const s of [-1,1]){
  const size=s<0?ease((r-.28)/.48):1
  if(size<.09)continue
  local(s<0?-55+17*size-8*hold:blend(-15,38+8*hold),blend(198,228-5*hold),blend(.16,-s*.12),()=>{
   g.scale(s*size,.8+.2*size)
   const hand=tweenPath('M-6 -22 C8 -21 23 -11 14 2 Q6 17 -10 20 Q-25 19 -6 -22Z',
   'M0 -24 C8 -20 12 -7 14 3 Q8 16 -13 22 Q-22 11 0 -24Z',r)
   paint(tweenPath(hand,
   'M0 -15 C24 -15 24 15 0 15 Q-18 15 -18 0 Q-18 -15 0 -15Z',hold),milk)
  })
 }
}

// Same crown, chin and eye line for the full turn. Only the horizontal
// projection of the face changes as the far cheek comes into view.
function turnFace(r){
 const cx=-52*(1-r), width=62+17*r
 const left=cx-width, right=cx+width
 const rim=left-24*(1-r), bottom=166+6*(1-r)
 const face=`M${cx} 19
 C${cx-(cx-rim)*.59} 19 ${rim} 57 ${rim} 101
 C${rim} 144 ${cx-width*.69} ${bottom} ${cx} ${bottom}
 C${cx+width*.69} ${bottom} ${right} 144 ${right} 101
 C${right} 57 ${cx+width*.59} 19 ${cx} 19Z`
 paint(face,wash(18,166,'#ffefd2','#fff2d9','#ffefcf'),2.2)
 const visible=ease((r-.3)/.37)
 const eye=10.75
 oval(cx+7+52*r,92,eye,24.9,brown,.035-.14*r)
 if(visible>.04)oval(left+6+14*visible,92,eye*visible,24.9,brown,.105)
 const mouth=cx-42*(1-r), y=122+17*(1-r)
 paint(`M${mouth-5} ${y} Q${mouth} ${y-10} ${mouth+5} ${y}`,null,2.5,brown)
}

function turnHead(r,tint){
 const hood=tweenPath('M-114 101 C-114 45 -71 0 -15 0 C45 0 80 52 80 109 C80 150 48 166 -15 166 C-80 166 -114 152 -114 101Z',
 'M-95 109 C-95 52 -63 0 0 0 C60 0 95 52 95 109 C95 150 63 166 0 166 C-63 166 -95 150 -95 109Z',r)
 // One continuous silhouette. The hood opening wraps beyond the
 // visible cheek in profile, leaving only the seam inside the outline.
 paint(hood,tint,0)
 g.save()
 g.clip(new Path2D(hood))
 turnFace(r)
 g.restore()
 paint(hood,null,2.5)
}
