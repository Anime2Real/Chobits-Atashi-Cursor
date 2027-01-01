const {app,BrowserWindow,Tray,Menu,screen,powerMonitor,dialog,nativeImage}=require('electron')
const path=require('node:path')
const fs=require('node:fs')
const {settings,options,localPoint,windowMode}=require('./state.cjs')
const windowed=windowMode(process.platform,process.env,process.argv)
const check=process.argv.includes('--check')
const icon=path.join(__dirname,'icon.png')
const configFile=path.join(app.getPath('userData'),'preferences.json')
let win,tray,menu,timer,reveal,last,display,lastMove=0,ready=false,hidden=false,failures=0
let prefs=settings()
const suspended=new Set()
const paused=()=>hidden||suspended.size>0
function send(name,...args){
  if(ready&&!win.isDestroyed())win.webContents.send('atashi',name,args)
}
function poll(){
  if(!ready||paused())return
  const p=screen.getCursorScreenPoint()
  const {id,workArea}=screen.getDisplayNearestPoint(p)
  const changed=id!==display
  if(changed){
    display=id
    win.setBounds(workArea)
  }
  const [x,y]=localPoint(p,workArea)
  if(changed||!last||last[0]!==x||last[1]!==y){
    last=[x,y]
    lastMove=Date.now()
    send('move',x,y,false,changed)
  }
  timer=setTimeout(poll,Date.now()-lastMove>3000?33:16)
}
function sync(){
  clearTimeout(timer)
  if(!ready||windowed)return
  last=null
  win.setOpacity(prefs.opacity/100)
  send('configure',prefs.height,prefs.trail,prefs.audio,paused(),prefs.distance,prefs.gap,false,prefs.purple)
  if(paused()){win.hide();return}
  poll()
  if(!win.isVisible())win.showInactive()
}
function change(values){
  prefs=settings({...prefs,...values})
  if(!check){
    try{fs.writeFileSync(configFile,JSON.stringify(prefs))}
    catch(e){dialog.showErrorBox('无法保存设置',e.message)}
  }
  sync()
  updateMenu()
}
function hide(value,minutes){
  clearTimeout(reveal)
  hidden=value
  if(minutes)reveal=setTimeout(()=>hide(false),minutes*60000)
  sync()
  updateMenu()
}
function updateMenu(){
  const choice=(label,key,unit=' pt')=>({label:label+' · '+prefs[key]+unit,submenu:options[key].map(n=>({
    label:n+unit,type:'radio',checked:prefs[key]===n,click:()=>change({[key]:n})
  }))})
  const toggle=(label,key)=>({label,type:'checkbox',checked:prefs[key],click:()=>change({[key]:!prefs[key]})})
  const action=(label,name)=>({label,enabled:!paused()&&ready,click:()=>send('action',name)})
  menu=Menu.buildFromTemplate([
    {label:'Atashi · '+app.getVersion(),enabled:false},
    {label:hidden?'显示 Atashi':'隐藏 Atashi',click:()=>hide(!hidden)},
    {label:'暂时隐藏',submenu:[15,60].map(n=>({label:n+' 分钟',click:()=>hide(true,n)}))},
    {type:'separator'},action('跳一下','jump'),action('抛星星','toss'),
    {type:'separator'},choice('角色大小','height'),choice('透明度','opacity','%'),
    choice('水平距离','distance'),choice('竖直留白','gap'),
    {label:'角色颜色',submenu:['淡粉色','深紫色'].map((label,i)=>({
      label,type:'radio',checked:prefs.purple===!!i,click:()=>change({purple:!!i})
    }))},
    toggle('星光拖尾','trail'),toggle('互动音效','audio'),
    {type:'separator'},{label:'重新加载角色',click:()=>{failures=0;win.reload()}},
    {label:'退出 Atashi',click:()=>app.quit()}
  ])
  tray.setContextMenu(menu)
}
function fail(reason){
  if(check){console.error(reason);app.exit(1);return}
  dialog.showErrorBox('Atashi 无法启动',String(reason)+'\n请检查显卡驱动和 WebGL 2 支持。')
  app.quit()
}
async function verify(){
  await new Promise(resolve=>setTimeout(resolve,800))
  if(windowed){
    if(!await win.webContents.executeJavaScript("!!document.querySelector('#stage').getContext('webgl2')"))throw Error('WebGL')
  }else{
    send('action','toss')
    const state=await win.webContents.executeJavaScript('window.atashi.inspect()')
    if(!state.frames||state.kind!=='toss'||state.size!==112)throw Error(JSON.stringify(state))
    hide(true)
    if(!await win.webContents.executeJavaScript('window.atashi.inspect().paused'))throw Error('pause')
    hide(false)
    if(await win.webContents.executeJavaScript('window.atashi.inspect().paused'))throw Error('resume')
  }
  console.log('Atashi check OK',windowed?'window':'overlay')
  app.exit(0)
}
function start(){
  if(!check)try{prefs=settings(JSON.parse(fs.readFileSync(configFile,'utf8')))}catch{}
  Menu.setApplicationMenu(null)
  const bounds=windowed?{width:960,height:680}:screen.getPrimaryDisplay().workArea
  win=new BrowserWindow({...bounds,show:false,title:'Atashi',icon,
    frame:windowed,transparent:!windowed,focusable:windowed,skipTaskbar:!windowed,
    alwaysOnTop:!windowed,hasShadow:windowed,resizable:windowed,
    backgroundColor:windowed?'#e5def1':'#00000000',
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
      preload:windowed?undefined:path.join(__dirname,'preload.cjs')}})
  const web=win.webContents
  web.setWindowOpenHandler(()=>({action:'deny'}))
  web.on('will-navigate',e=>e.preventDefault())
  web.session.setPermissionRequestHandler((wc,permission,callback)=>callback(false))
  if(!windowed){
    win.setIgnoreMouseEvents(true)
    win.setVisibleOnAllWorkspaces(true)
    tray=new Tray(nativeImage.createFromPath(icon).resize({width:24,height:24}))
    tray.setToolTip('Atashi')
    tray.on('click',()=>tray.popUpContextMenu(menu))
    updateMenu()
    for(const event of ['display-added','display-removed','display-metrics-changed']){
      screen.on(event,()=>{display=undefined;sync()})
    }
    for(const [stop,resume] of [['suspend','resume'],['lock-screen','unlock-screen']]){
      powerMonitor.on(stop,()=>{suspended.add(stop);sync()})
      powerMonitor.on(resume,()=>{suspended.delete(stop);sync()})
    }
  }
  web.on('did-start-loading',()=>{ready=false;clearTimeout(timer)})
  web.on('render-process-gone',(_,details)=>{
    ready=false
    clearTimeout(timer)
    if(++failures>2||check)fail(details.reason)
    else win.reload()
  })
  web.on('did-finish-load',async()=>{
    try{
      if(windowed)win.show()
      else{
        if(!await web.executeJavaScript('!!window.atashi'))throw Error('WebGL 2')
        ready=true
        display=undefined
        sync()
        updateMenu()
      }
      if(check)await verify()
    }catch(e){fail(e)}
  })
  win.loadFile(path.join(__dirname,windowed?'window.html':'pet.html')).catch(fail)
}
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{
    if(windowed){win?.show();win?.focus()}
    else if(menu)menu.popup()
  })
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(start).catch(fail)
  if(check)setTimeout(()=>app.exit(2),15000)
}
