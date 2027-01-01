const setCaption=(node,key)=>window.atashiCopy?window.atashiCopy(node,key):node.textContent=key
const $=s=>document.querySelector(s),canvas=$('#pet'),sky=$('#scene'),size=$('input')
let w,h,dpr,x=innerWidth/2,y=innerHeight/2,tx=x,ty=y,mode=0,night=false
let tracking=false,speed=0,phase=0,facing=1,jump=1,last=performance.now(),caught=false
let settle=1, still=1, hold=0
// Track the pointer independently of the body offset. Closing the gap
// during a turn must not count as new pointer motion and restart the run.
let anchorX=x, trailX=0
const names=['追星','正面','侧面','背面','坐下','抱星']
function select(i){
 settle=still=1;hold=0;mode=i;tracking=caught=false;canvas.style.cursor='';jump=1;speed=0
 trailX=0;anchorX=x=tx=w/2;y=ty=h*.475
 document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 setCaption($('#hint'),i?'轻点画面，回到追星模式':'移动星星带她跑　·　停下接星　·　轻点跳跃')
}
function background(){
 const c=sky.getContext('2d')
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
 sky.style.background=night?'linear-gradient(#25213f,#544770 52%,#bd8495)':''
 document.body.style.color=night?'#fff6e6':'#492c44'
 $('#theme').style.color='#492c44'
 $('section').style.color='#492c44'
 let seed=73
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<w/7;i++){
  const X=rand()*w,Y=rand()*h*.8,R=rand()**5*4+.65
  c.fillStyle='#fffcdf';c.beginPath();c.moveTo(X-R,Y);c.lineTo(X-.2*R,Y-.23*R);c.lineTo(X,Y-R*1.5);c.lineTo(X+.22*R,Y-.22*R);c.lineTo(X+R,Y);c.lineTo(X+.19*R,Y+.22*R);c.lineTo(X,Y+R*1.5);c.lineTo(X-.22*R,Y+.24*R);c.fill()
 }
 for(let layer=0;layer<2;layer++){
  for(let X=-10;X<w;){
   const W=25+rand()*58,Y=h*(.84+.09*layer-rand()*.12-.19*Math.pow(Math.abs(X/w-.5)*2,3))
   c.fillStyle=night?['#43395599','#302b47c4'][layer]:['#dcbacb66','#bd99b577'][layer]
   c.fillRect(X,Y,W,h-Y)
   if(rand()<.5){c.beginPath();c.moveTo(X,Y);c.lineTo(X+W/2,Y-W*.45);c.lineTo(X+W,Y);c.fill()}
   else c.fillRect(X+W*.72,Y-11,5,12)
   c.fillStyle='#ffefc6bb'
   for(let j=Y+12;j<h;j+=17)for(let i=X+7;i<X+W-6;i+=12)if(rand()>.62)c.fillRect(i,j,5,8)
   X+=W+rand()*5
  }
 }
}
function resize(){
 w=innerWidth;h=innerHeight;dpr=Math.min(2,devicePixelRatio)
 for(const c of [canvas,sky]){c.width=w*dpr;c.height=h*dpr;c.style.width=w+'px';c.style.height=h+'px'}
 background();select(mode)
}
names.forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>select(i);$('nav').append(b)})
$('#theme').onclick=e=>{night=!night;setCaption(e.currentTarget,night?'☀　晨光':'☾　夜色');background()}
onresize=resize;resize()
function aim(e){
 if(mode)return
 if(Math.hypot(e.clientX-tx,e.clientY-ty)>.5)still=0
 tx=e.clientX;ty=e.clientY;tracking=true;canvas.style.cursor='none'
}
canvas.onpointermove=aim
canvas.onpointerdown=e=>{if(mode)select(0);aim(e);jump=0}
canvas.onpointerleave=()=>{tracking=false;canvas.style.cursor=''}
function frame(now){
 const dt=Math.min(.04,(now-last)/1000),t=now*.001;last=now
 const scale=Math.min(+size.value,h*.49,w*.64)/340
 const bound=(v,m,M)=>Math.max(m,Math.min(M,v))
 const dx=tx-anchorX,dy=bound(ty-(tracking?50*scale:0),scale*175,h-scale*178)-y
 const f=1-Math.exp(-8*dt),travel=Math.hypot(dx,dy)*f

 anchorX+=dx*f;y+=dy*f;jump+=dt
 const air=jump<.56?sin(PI*jump/.56):0
 const v=Math.min(1,travel/Math.max(.01,dt*scale*670))
 speed+=(v-speed)*(1-Math.exp(-17*dt))
 phase+=mode===2?5*dt:Math.min(18*dt,travel/scale*.027)
 const close=tracking&&jump>.56&&Math.hypot(tx-anchorX,ty-y-50*scale)<Math.max(4,scale*9)
 still+=dt
 const moving=tracking&&(still<.09||speed>.22)&&!(close&&hold===1)
 if(!mode){
  if(moving)settle=Math.max(0,settle-dt/.22)
  else if(still>.24||!tracking)settle=Math.min(1,settle+dt/.65)
  // Keep the star clear of the face, including at the smallest slider size.
  const gap=160*scale+bound(scale*53,14,42)
  const room=Math.min(w/2,gap+115*scale)
  if(tx<room)facing=1
  else if(tx>w-room)facing=-1
  else if(Math.abs(dx)>6)
   facing=dx>0?-1:1
  trailX+=(facing*gap-trailX)*(1-Math.exp(-15*dt))
  const reach=1-ease((settle-.12)/.72)
  const margin=scale*(177-62*reach)
  x=bound(anchorX+trailX*reach,margin,w-margin)
  caught=close&&Math.abs(tx-x)<Math.max(4,scale*9)
  hold=bound(hold+(caught&&settle>.83?dt/.15:-dt/.09),0,1)
 }
 const stride=mode===2?1:1-ease(settle/.34)
 const brake=sin(PI*ease(settle/.34))*.032
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.lineCap=g.lineJoin='round'
 oval(x-(mode===2?130*scale:0),y+scale*163,scale*(97-27*air),scale*10,'#6230481c')
 g.translate(x,y-scale*(170+air*110+Math.abs(sin(phase))*11*stride-115*brake))
 g.scale(scale,scale)
 const grip=ease(hold)
 if(mode===2)local(-130,0,0,()=>walk(phase,air))
 else if(mode)front(mode,t,air)
 else if(settle===1&&(hold===0||hold===1))front(hold?5:0,t,air)
 else local(0,0,0,()=>{
  if(settle<.34)profile(phase,stride,.96*(1-ease((settle-.06)/.28)),air)
  else turnPose((settle-.34)/.66,grip,t,air,caught)
 },facing)
 if(tracking&&(!caught||hold===0)){
  g.setTransform(dpr,0,0,dpr,0,0);g.shadowColor='#ffda6c';g.shadowBlur=16
  star(tx,ty,bound(scale*53,14,42),.08*sin(t*4));g.shadowBlur=0
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
