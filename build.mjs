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
const nav = `<nav aria-label="版本">
  <a href="https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/tag/v3.0.0-beta.1" title="macOS 14 及以上 · Apple Silicon · 未公证">Mac 版 Beta</a>
  <a href="./v1/">二维版</a>
  <a href="https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases">下载</a>
</nav>`
const css = `nav{position:fixed;z-index:3;top:calc(5% + 48px);right:4%;display:flex;gap:6px}
nav a{color:inherit;text-decoration:none;background:#fff9;padding:8px 12px;border-radius:22px}
nav a:hover{background:#fffcf8}`
writeFileSync('docs/index.html',html.replace('</style>',css+'</style>').replace('<footer>',nav+'<footer>'))
