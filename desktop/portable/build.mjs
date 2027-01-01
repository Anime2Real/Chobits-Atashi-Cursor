import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync,copyFileSync,rmSync} from 'node:fs'
const plist=readFileSync('desktop/Info.plist','utf8')
const version=plist.match(/<key>AtashiRelease<\/key>\s*<string>([^<]+)<\/string>/)[1]
const dir='dist/portable'
rmSync(dir,{recursive:true,force:true})
mkdirSync(dir,{recursive:true})
execFileSync(process.execPath,['desktop/bundle.mjs',dir])
for(const name of ['main.cjs','preload.cjs','state.cjs','icon.png']){
  copyFileSync('desktop/portable/'+name,dir+'/'+name)
}
writeFileSync(dir+'/package.json',JSON.stringify({
  name:'atashi',productName:'Atashi',version,main:'main.cjs'
}))
const csp=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:">`
function html(file,source){
  writeFileSync(dir+'/'+file,source.replace('<title>',csp+'<title>'))
}
html('pet.html',readFileSync(dir+'/pet.html','utf8'))
writeFileSync(dir+'/pet.js',`
;window.desktopHost.listen((name,args)=>{
  if(['configure','move','action'].includes(name))window.atashi[name](...args)
})
`,{flag:'a'})
await build({entryPoints:['src/v2/main.js'],bundle:true,minify:true,
  define:{ATASHI_DESKTOP:'false'},outfile:dir+'/window.js',legalComments:'inline'})
html('window.html',readFileSync('src/v2/index.html','utf8')
  .replace('chase/demo.js','window.js').replace('V2.4','窗口模式'))
