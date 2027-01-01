import {messages,resolveLanguage,translate} from './languages.mjs'
const picker=document.querySelector('#language')
const bindings=[]
const storageKey='atashi.language'
let saved
try{saved=localStorage.getItem(storageKey)}catch{}
const url=new URL(location.href)
let lang=resolveLanguage(saved,navigator.languages,url.searchParams.get('lang'))
function bind(element,property,key){
 bindings.push(()=>{element[property]=translate(key,lang)})
}
// Preserve icons, version badges and range inputs inside translated elements.
for(const node of document.querySelectorAll('header small,button,nav a,#requirements,label,#player strong,#track,#hint')){
 for(const child of node.childNodes){
  if(child.nodeType===Node.TEXT_NODE&&Object.hasOwn(messages,child.data.trim()))bind(child,'data',child.data.trim())
 }
}
for(const node of document.querySelectorAll('[aria-label]'))bind(node,'ariaLabel',node.getAttribute('aria-label'))
const [title,subtitle]=document.title.split(' · ')
function refresh(){
 document.documentElement.lang=lang
 document.title=title+' · '+translate(subtitle,lang)
 picker.value=lang
 const classic=document.querySelector('.versions a[href^="./v1/"]')
 if(classic)classic.href='./v1/index.html?lang='+lang
 for(const render of bindings)render()
 for(const node of document.querySelectorAll('[data-copy]'))node.textContent=translate(node.dataset.copy,lang)
}
window.atashiCopy=(node,key)=>{
 if(node.dataset.copy===key)return
 node.dataset.copy=key
 node.textContent=translate(key,lang)
}
picker.onchange=()=>{
 lang=picker.value
 if(url.searchParams.has('lang')){
  url.searchParams.set('lang',lang)
  try{history.replaceState(null,'',url)}catch{}
 }
 try{localStorage.setItem(storageKey,lang)}catch{}
 refresh()
}
refresh()
