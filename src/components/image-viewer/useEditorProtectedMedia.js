import {useEffect} from "react";
import {useAuth} from "../../context/AuthContext.jsx";
import {mediaRefs,rewriteManagedMedia} from "../../lib/protectedMediaRefs.js";
import {storedMediaAttrs} from "../../lib/editorMediaRefs.js";
import {fetchProtectedMedia} from "../../lib/protectedMedia.js";

export function useEditorProtectedMedia(ref){
 const user=useAuth({optional:true})?.user?.id;
 useEffect(()=>{
  const root=ref.current;if(!root)return;
  const abort=new AbortController();const urls=new Map(),pending=new Set(),failed=new Set();
  let live=true;
  function update(){
   if(!live)return;
   const attrs=storedMediaAttrs(root),needed=new Set();
   for(const {el,name,value} of attrs){
    for(const r of mediaRefs(value)){
     if(!r.key)continue;needed.add(r.key);
     if(!user||urls.has(r.key)||pending.has(r.key)||failed.has(r.key))continue;
     pending.add(r.key);
     fetchProtectedMedia(r,{signal:abort.signal}).then(blob=>{
      if(live){urls.set(r.key,URL.createObjectURL(blob));update();}
     }).catch(()=>failed.add(r.key)).finally(()=>pending.delete(r.key));
    }
    const rendered=rewriteManagedMedia(value,r=>user?urls.get(r.key):null);
    if(el.getAttribute(name)!==rendered)el.setAttribute(name,rendered);
   }
   for(const [key,url] of urls)if(!needed.has(key)){URL.revokeObjectURL(url);urls.delete(key);}
  }
  const observer=new root.ownerDocument.defaultView.MutationObserver(update);
  observer.observe(root,{childList:true,subtree:true,attributes:true});
  update();
  return ()=>{live=false;observer.disconnect();abort.abort();for(const {el,name,value} of storedMediaAttrs(root))el.setAttribute(name,rewriteManagedMedia(value));for(const url of urls.values())URL.revokeObjectURL(url);};
 },[ref,user]);
}
