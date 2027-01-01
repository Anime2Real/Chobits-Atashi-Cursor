// The base tint is shared with the ear-root shader. Mutate its Color in
// place so switching outfits never breaks that link or resets animation.
export function outfit(parts){
 const cloth=['Hood','Dress','Ear-1','Ear1'].map(name=>{
  const {base,shadow}=parts[name].material.uniforms
  return {base:base.value,shadow:shadow.value,pink:[base.value.getHex(),shadow.value.getHex()],
   purple:name==='Hood'?[0x703c71,0x46234f]:[0x794579,0x512957]}
 })
 return purple=>{
  for(const fabric of cloth){
   const [light,dark]=purple?fabric.purple:fabric.pink
   fabric.base.setHex(light)
   fabric.shadow.setHex(dark)
  }
 }
}

export function appearanceControls(setPurple){
 const pink=document.getElementById('pink'),purple=document.getElementById('purple')
 function select(active){
  setPurple(active)
  pink.setAttribute('aria-pressed',!active)
  purple.setAttribute('aria-pressed',active)
 }
 function save(active){
  select(active)
  try{localStorage.setItem('atashi.outfit',active?'purple':'pink')}catch{}
 }
 pink.onclick=()=>save(false)
 purple.onclick=()=>save(true)
 let saved=false
 try{saved=localStorage.getItem('atashi.outfit')==='purple'}catch{}
 select(saved)
}
