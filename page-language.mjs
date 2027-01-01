import {buildSync} from 'esbuild'
const script=buildSync({entryPoints:['src/page-language.mjs'],bundle:true,write:false,minify:true}).outputFiles[0].text
const picker=`<select id="language" aria-label="语言">
<option lang="zh-CN" value="zh-CN">简体中文</option>
<option lang="en" value="en">English</option>
<option lang="ja" value="ja">日本語</option>
</select>`
const style=`
#language{font:13px system-ui;color:#603950;border:1px solid #85557344;border-radius:24px;background:#fffcf8;padding:7px 8px;cursor:pointer}
#language:focus-visible{outline:3px solid #c49547}
#hint{max-width:96vw;margin-inline:auto}
html:lang(en) small{letter-spacing:1px}
@media(max-width:700px){
  #language{font-size:12px;padding:6px}
  #hint{font-size:11px;letter-spacing:0}
  footer section{max-width:97vw;flex-wrap:wrap;justify-content:center}
  footer nav{flex-wrap:wrap;justify-content:center}
}
`
export function localize(html,classic=false){
 const layout=classic?`
 #language{position:fixed;top:calc(5% + 48px);right:4%}
 @media(max-width:420px){nav{gap:1px}nav button{padding:8px 6px;font-size:12px}}
 `:`
 aside{display:flex;align-items:center}
 @media(max-width:640px),(max-height:560px){
   #language{position:fixed;top:calc(2% + 46px);right:4%}
   .versions{top:calc(2% + 84px)}
   header small{letter-spacing:.5px}
   html:lang(en) header small{letter-spacing:0;font-size:10px}
   #requirements{max-width:62vw}
   .mac{max-width:65vw}
   .download{white-space:nowrap}
   .versions a{font-size:11px;padding:6px 8px}
 }
 @media(max-width:380px){html:lang(ja) header small{font-size:10px;letter-spacing:0}#requirements{font-size:10px}.download{font-size:11px;gap:3px;padding:8px}.download svg{width:14px}}
 @media(max-height:560px) and (min-width:660px){.versions{flex-direction:column}}
 `
 const anchor=classic?'<footer>':'</aside>'
 return html.replace('</style>',style+layout+'</style>')
  .replace('星を追いかけて','追逐星星').replace('だれもいない町','空无一人的小镇')
  .replace(anchor,picker+anchor)
  .replace('</html>',()=>'<script>'+script+'</script></html>')
}
