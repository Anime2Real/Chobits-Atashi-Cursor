import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const dir=process.argv[2] ? process.argv[2]+'/' : 'dist/Atashi.app/Contents/Resources/'
const result=await build({entryPoints:['src/v2/main.js'],bundle:true,minify:true,
 define:{ATASHI_DESKTOP:'true'},write:false})
const html=readFileSync('src/v2/index.html','utf8')
 .replace('</style>',`html,body{background:transparent!important}
 header,aside,footer,#scene{display:none}
 #stage,#dust{pointer-events:none}
 </style>`)
 .replace('src="chase/demo.js"','src="pet.js"')
writeFileSync(dir+'pet.html',html)
writeFileSync(dir+'pet.js',result.outputFiles[0].contents)
writeFileSync(dir+'Three-LICENSE.txt',readFileSync('node_modules/three/LICENSE'))
