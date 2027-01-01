// Keep the orthographic pixel grid fixed when the canvas moves. The extra
// space above the head covers jumps, hearts and the arc of a tossed star.
export function viewport(x,y,k){
 const radius=Math.ceil(460*k)
 return {left:Math.round(x)-radius,top:Math.round(y-70*k)-radius,side:2*radius}
}

export function fits(tile,x,y,size){
 const pad=size*.71+1
 return x-pad>=tile.left&&y-pad>=tile.top&&
  x+pad<=tile.left+tile.side&&y+pad<=tile.top+tile.side
}

export function localStage(renderer,camera,star){
 const canvas=renderer.domElement
 // Reuse the original star texture outside the stage. When close to the
 // character it must be a 3D sprite so the hands can occlude it.
 const free=star.material.map.image
 free.style.cssText='display:none;pointer-events:none;z-index:2;inset:0 auto auto 0'
 document.body.append(free)
 canvas.style.inset='0 auto auto 0'
 let side=0,lastLeft,lastTop
 return (w,h,x,y,k)=>{
  const tile=viewport(x+w/2,h/2-y,k)
  if(side!==tile.side){
   side=tile.side
   renderer.setSize(side,side)
  }
  if(tile.left!==lastLeft||tile.top!==lastTop){
   canvas.style.transform='translate3d('+tile.left+'px,'+tile.top+'px,0)'
   lastLeft=tile.left;lastTop=tile.top
  }
  const left=tile.left-w/2,top=h/2-tile.top
  if(camera.left!==left||camera.top!==top||camera.right!==left+side){
   Object.assign(camera,{left,right:left+side,top,bottom:top-side})
   camera.updateProjectionMatrix()
  }
  const sx=star.position.x+w/2,sy=h/2-star.position.y,r=star.scale.x
  const inside=fits(tile,sx,sy,r)
  if(star.visible!==inside)free.style.display=inside?'none':'block'
  star.visible=inside
  if(!star.visible){
   free.style.opacity=star.material.opacity
   free.style.transform='translate3d('+(sx-free.width/2)+'px,'+(sy-free.height/2)+'px,0) rotate('+(-star.material.rotation)+'rad) scale('+(r/free.width)+')'
  }
 }
}

// Include old trail segments and burst centres after rapid direction changes.
// Grow in blocks to avoid reallocating the backing store on every frame.
export function trailTile(points,bursts,k,w,h){
 let l=w,t=h,r=0,b=0
 function include({x,y},radius){
  l=Math.min(l,x-radius);t=Math.min(t,y-radius)
  r=Math.max(r,x+radius);b=Math.max(b,y+radius)
 }
 for(const p of points)include(p,k*165+12)
 for(const p of bursts)include(p,k*216+12)
 l=Math.max(0,Math.floor(l));t=Math.max(0,Math.floor(t))
 return {l,t,width:Math.min(w,Math.max(1,Math.ceil((r-l)/256))*256),
  height:Math.min(h,Math.max(1,Math.ceil((b-t)/256))*256)}
}
