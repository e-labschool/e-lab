import {mediaRefs,rewriteManagedMedia} from "./protectedMediaRefs.js";
const prefix="data-elab-media-ref-";
const allowed=new Set(["src","srcset","href","poster","style","data-original-src","data-full-src","data-src"]);
// Parse in an inert template so inserting or restoring formatted editor
// content never starts a request to an old public URL.
export function prepareEditorMediaHtml(html,doc=globalThis.document){
 if(!mediaRefs(html).length||!doc)return html;
 const template=doc.createElement("template");template.innerHTML=html;
 for(const el of template.content.querySelectorAll("*")){
  for(const attr of Array.from(el.attributes)){
   if(!allowed.has(attr.name)||!mediaRefs(attr.value).length)continue;
   el.setAttribute(prefix+attr.name,attr.value);
   el.setAttribute(attr.name,rewriteManagedMedia(attr.value));
  }
 }
 return template.innerHTML;
}
export function storedMediaAttrs(root){
 const entries=[];
 for(const el of root.querySelectorAll("*"))for(const attr of Array.from(el.attributes)){
  if(attr.name.startsWith(prefix)&&allowed.has(attr.name.slice(prefix.length)))entries.push({el,marker:attr.name,name:attr.name.slice(prefix.length),value:attr.value});
 }
 return entries;
}
export function restoreEditorMediaRefs(root){
 for(const {el,marker,name,value} of storedMediaAttrs(root)){
  if(mediaRefs(value).length)el.setAttribute(name,value);
  el.removeAttribute(marker);
 }
 return root;
}
export function editorSnapshotHtml(root){
 return restoreEditorMediaRefs(root.cloneNode(true)).innerHTML;
}
