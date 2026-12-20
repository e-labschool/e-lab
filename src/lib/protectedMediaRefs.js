// Existing URLs are persistent logical references, NOT direct download links.
// Match the same URL families as the SQL index. Never load a different host
// or forward a stored signature. Decode the object path exactly once.
const re = () => /(?:https?:\/\/[^\s"'<>/()]+)?\/storage\/v1\/(?:object|render\/image)\/(?:public|authenticated|sign)\/(learn-media|question-media)\/([^\s"'<>?#),;]+)(?:\?[^\s"'<>#)]*)?(?:#[^\s"'<>)]*)?/gi;
export function validMediaName(name) {
  return typeof name==="string" && !!name && new TextEncoder().encode(name).length<=1024 && !/[\u0000-\u001f\u007f\\]/.test(name) && name.split("/").every(s=>s!==""&&s!=="."&&s!=="..");
}
function decodeMatch(raw,bucket,path){
 let name=null;try{const decoded=decodeURIComponent(path);if(validMediaName(decoded))name=decoded;}catch{}
 bucket=bucket.toLowerCase();
 return {raw,bucket,name,key:name===null?null:bucket+"/"+name};
}
export function mediaRefs(value) {
 if(typeof value!=="string")return [];
 return [...value.matchAll(re())].map(m=>decodeMatch(m[0],m[1],m[2]));
}
export function managedMediaRef(value) {
 const match=mediaRefs(value)[0];
 if(!match)return null;
 // Fail closed for malformed/mixed strings; only a complete locator is fetchable.
 return match.raw===value.trim()?match:{...match,name:null,key:null};
}
export const MEDIA_PLACEHOLDER="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
export function rewriteManagedMedia(value,resolve=()=>MEDIA_PLACEHOLDER){
 if(typeof value!=="string")return value;
 return value.replace(re(),(raw,bucket,path)=>resolve(decodeMatch(raw,bucket,path))||MEDIA_PLACEHOLDER);
}
