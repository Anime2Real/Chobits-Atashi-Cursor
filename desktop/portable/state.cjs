const options = {
  height:[96,112,132,184], opacity:[50,70,85,100],
  distance:[0,24,48,72,96,120], gap:[0,12,24,36,48,72,96,120]
}
const defaults = {height:112,opacity:100,distance:48,gap:24,trail:true,audio:false,purple:false}
function settings(raw){
  const result={...defaults}
  for(const key of Object.keys(result)){
    const value=raw?.[key]
    if(options[key]?.includes(value) || (!options[key] && typeof value==='boolean')) result[key]=value
  }
  return result
}
function localPoint(point,area){
  return [Math.max(0,Math.min(area.width-1,point.x-area.x)),
          Math.max(0,Math.min(area.height-1,point.y-area.y))]
}
function windowMode(platform,env,args){
  return args.includes('--windowed') || (platform==='linux' &&
    (env.XDG_SESSION_TYPE==='wayland'||(!env.XDG_SESSION_TYPE&&!!env.WAYLAND_DISPLAY)))
}
module.exports={settings,localPoint,windowMode,options}
