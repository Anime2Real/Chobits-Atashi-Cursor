export function setCaption(node,source){
 if(globalThis.atashiCopy)globalThis.atashiCopy(node,source)
 else node.textContent=source
}
