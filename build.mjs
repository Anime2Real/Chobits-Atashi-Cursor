import {localize} from './page-language.mjs'
import './build-v1.mjs'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'

const {version} = JSON.parse(readFileSync('package.json','utf8'))
const result = await build({
  entryPoints:['src/v2/main.js'], bundle:true, write:false,
  define:{ATASHI_DESKTOP:'false'},
  minify:true, legalComments:'inline'
})
const source = result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const license = readFileSync('node_modules/three/LICENSE','utf8')
const html = readFileSync('src/v2/index.html','utf8')
  .replace('<title>Atashi','<title>Atashi v'+version)
  .replace('<script src="chase/demo.js"></script>', () =>
    '<script>\n/* Three.js\n'+license+'*/\n'+source+'\n</script>')

writeFileSync('dist/Atashi-v'+version+'.html',html)
// Keep release links out of the standalone HTML and desktop builds.
const releases = 'https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases'
const {mac:macRelease,portable}=JSON.parse(readFileSync('desktop/downloads.json','utf8'))
const unified=macRelease===portable
const badge=(unified?'':'macOS ')+macRelease.slice(1).replace(/\.0-rc\./,' RC')
const status=unified?'Windows 已代码签名 · Ubuntu 未签名（附 SHA-256）':'Windows / Ubuntu · 预览版 2 · 未签名，未经实机测试'
const packages=[
  ['macOS','Apple Silicon',macRelease,`Atashi-${macRelease}-macOS-arm64.zip`],
  ['Windows','x64 · ZIP',portable,`Atashi-${portable}-Windows-x64.zip`],
  ['Ubuntu','amd64 · DEB',portable,`Atashi-${portable}-Ubuntu-amd64.deb`]
]
const nav = `<nav aria-label="桌面版下载" class="downloads">
  <div class="caption"><strong>桌面版下载</strong><span>${badge}</span></div>
  <div class="packages">${packages.map(([os,arch,tag,file])=>`
    <a class="download" href="${releases}/download/${tag}/${file}" aria-describedby="requirements">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
      </svg>
      <b>${os}</b><span>${arch}</span>
    </a>`).join('')}
  </div>
  <div id="requirements">macOS 14+ · 已签名并通过 Apple 公证<br>${status}</div>
  <a class="guide" href="${releases}/tag/${macRelease}">安装说明与校验 ↗</a>
  <a class="guide" href="${releases}">全部版本 ↗</a>
</nav>`
const css = `
#player{position:fixed;inset:auto 0 min(24vh,170px);margin:0 auto;width:min(340px,94vw);max-height:75dvh;padding:16px 18px;border:1px solid white;border-radius:20px;background:#fffcf8;color:#603950;box-shadow:0 12px 44px #36234435;text-align:left;pointer-events:auto}
#player #close{float:right;font-size:20px;padding:0 8px}
#track{margin:14px 0;font-size:13px;overflow-wrap:anywhere}
#bar{display:flex;align-items:center;gap:10px;margin:0 0 12px}
#player #toggle{flex:none;width:38px;height:38px;padding:0;border-radius:50%;background:#793959;color:#fff;font-size:15px;display:inline-flex;align-items:center;justify-content:center}
#player #toggle:hover{background:#602945}
#player #seek{flex:1;width:auto;margin:0;accent-color:#793959}
#time{flex:none;font:12px ui-monospace,monospace;color:#855573;min-width:86px;text-align:right}
#player #choose{background:#793959;color:#fff}
#player #builtin{margin-left:6px;background:#f4e6ef}
.credit{margin-top:12px;font-size:11px}.credit a{color:#855573;text-underline-offset:3px}
.downloads{position:fixed;z-index:3;font-size:12px;left:4%;top:calc(5% + 86px)}
.caption{display:flex;align-items:center;gap:9px;margin-bottom:9px;font-size:14px}
.caption span{border:1px solid currentColor;border-radius:20px;font-size:11px;padding:1px 7px}
.packages{display:flex;gap:6px}
.download{display:grid;grid-template-columns:auto auto;align-items:center;justify-content:center;gap:3px 5px;min-width:110px;padding:10px 12px;border-radius:17px;background:#793959;color:white;text-decoration:none;font-size:14px;box-shadow:0 4px 12px #44234024}
.download span{grid-column:1/-1;text-align:center;font-size:11px}
.download:hover{background:#602945}
#requirements{margin:9px 0 3px;line-height:1.55}
.guide{display:inline-block;padding:4px 0;margin-right:12px;color:inherit;text-underline-offset:3px}
.night .downloads{color:#fff6de}
.night .download{background:#ffe3aa;color:#482549}
.night .download:hover{background:#fff1ce}
@media(max-width:800px),(max-height:560px){
  .downloads{font-size:11px;max-width:92vw}
  .packages{gap:4px}
  .download{min-width:0;flex:1;font-size:12px;padding:7px 6px;gap:1px 3px;border-radius:13px}
  .download svg{width:13px}
  .download span{font-size:10px}
  .caption{font-size:12px;margin-bottom:5px}
  #requirements{margin:5px 0 0}
}
@media(max-width:640px){
  .downloads{top:calc(3% + 73px);width:min(92%,350px)}
}
@media(max-height:560px) and (min-width:641px){
  .downloads{top:calc(2% + 62px)}
}
`
const player=readFileSync('src/v2/music.html','utf8')
// Set the theme before the first paint, even while WebGL is loading.
const page=html
  .replace('</style>',css+'</style><body class="night">')
  .replace('id="night" aria-pressed="false">月夜','id="night" aria-pressed="true">回到晨曦')
  .replace('</button></section><p id="hint">',()=>'</button>'+player+'</section><p id="hint">')
  .replace('<small>V2.4', '<small>Web V2.4')
  .replace('<footer>',nav+'<footer>')
const localized = localize(page)
writeFileSync('docs/index.html', localized)
if(process.argv.includes('--pages-only')) process.exit(0)
mkdirSync('dist/atashi-page/assets',{recursive:true})
mkdirSync('dist/atashi-page/audio',{recursive:true})
let scriptIndex = 0
const portalHtml = localized.replace(/<script>([\s\S]*?)<\/script>/g,(_,code) => {
  writeFileSync(`dist/atashi-page/assets/script-${scriptIndex}.js`,code)
  return `<script src="./assets/script-${scriptIndex++}.js"></script>`
})
if(scriptIndex !== 3) throw new Error(`Expected 3 inline scripts for portal build, got ${scriptIndex}`)
writeFileSync('dist/atashi-page/index.html',portalHtml)
copyFileSync('docs/audio/raison-detre.m4a','dist/atashi-page/audio/raison-detre.m4a')
