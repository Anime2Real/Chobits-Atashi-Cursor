const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('desktopHost',{
  listen(callback){
    ipcRenderer.on('atashi',(_,name,args)=>callback(name,args))
  }
})
