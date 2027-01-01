import {localize} from './page-language.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'

const read = file => readFileSync('src/v1/' + file, 'utf8')
const html = read('index.html')
  .replace('<title>Atashi', '<title>Atashi v1.0.0')
  .replace(/<script src="(\w+\.js)"><\/script>/g, (_, file) =>
    '<script>\n' + read(file) + '\n</script>')

mkdirSync('dist', {recursive:true})
mkdirSync('docs/v1', {recursive:true})
writeFileSync('dist/Atashi-v1.0.0.html', html)
writeFileSync('docs/v1/index.html', localize(html,true))
