import {localize} from './page-language.mjs'
import './build-v1.mjs'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'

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
const macVersion = '3.0.0-beta.1'
const download = `${releases}/download/v${macVersion}/Atashi-v${macVersion}-macOS-arm64.zip`
const nav = `<nav aria-label="Mac 桌面版" class="mac">
  <a class="download" href="${download}" aria-describedby="requirements">
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
    </svg>
    下载 Mac 桌面版 <span>V3.0 Beta 1</span>
  </a>
  <div id="requirements">Apple Silicon · macOS 14+ · 未公证</div>
  <a class="guide" href="${releases}/tag/v${macVersion}">安装说明与校验 ↗</a>
</nav>
<nav aria-label="其他版本" class="versions">
  <a href="./v1/">二维版</a>
  <a href="${releases}">全部版本 ↗</a>
</nav>`
const css = `
#player{position:fixed;inset:auto 0 min(24vh,170px);margin:0 auto;width:min(340px,94vw);max-height:75dvh;padding:16px 18px;border:1px solid white;border-radius:20px;background:#fffcf8;color:#603950;box-shadow:0 12px 44px #36234435;text-align:left;pointer-events:auto}
#player button[aria-label]{float:right;font-size:20px;padding:0 8px}
#track{margin:14px 0;font-size:13px;overflow-wrap:anywhere}
#song:not([hidden]){display:block;width:100%;height:42px;margin-bottom:12px}
#player #choose{background:#793959;color:#fff}
#player #builtin{margin-left:6px;background:#f4e6ef}
.credit{margin-top:12px;font-size:11px}.credit a{color:#855573;text-underline-offset:3px}
nav{position:fixed;z-index:3;font-size:12px}
nav a{color:inherit;text-underline-offset:3px}
.mac{left:4%;top:calc(5% + 88px)}
.download{display:inline-flex;align-items:center;gap:9px;border-radius:28px;padding:12px 14px 12px 18px;background:#793959;color:white;text-decoration:none;font-size:15px;font-weight:650;box-shadow:0 5px 16px #66334f30}
.download span{background:#ffffff26;font:600 11px system-ui;padding:4px 8px;border-radius:14px}
.download:hover{background:#602945}
#requirements{margin:10px 0 5px}
.guide{display:inline-block;padding:3px 0}
.night .mac{color:#fff6de}
.night .download{background:#ffe3aa;color:#482549}
.night .download:hover{background:#fff1ce}
.night .download span{background:#70355018}
.versions{top:calc(5% + 52px);right:4%;display:flex;gap:5px}
.versions a{background:#fffcf8ed;text-decoration:none;padding:8px 12px;border-radius:22px}
.versions a:hover{background:#fae6ef}
@media(max-width:640px),(max-height:560px){
  .mac{top:calc(3% + 66px);font-size:11px}
  .download{padding:8px 10px;gap:5px;font-size:13px}
  .download span{font-size:10px;padding:3px 6px}
  #requirements{margin:5px 0 0}
  .versions{top:calc(2% + 45px);flex-direction:column;align-items:end;gap:3px}
  .versions a{padding:6px 9px}
}
@media(max-width:350px){
  .download{font-size:12px;padding:8px;gap:3px}
  .versions a{padding:6px}
}
@media(max-height:560px) and (min-width:660px){
  .mac{top:2%;left:50%;transform:translateX(-50%);text-align:center}
  .versions{flex-direction:row}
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
writeFileSync('docs/index.html',localize(page))
