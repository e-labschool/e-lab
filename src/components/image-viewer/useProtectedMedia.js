import {useEffect,useMemo,useState} from "react";
import {useAuth} from "../../context/AuthContext.jsx";
import {managedMediaRef,mediaRefs,rewriteManagedMedia,MEDIA_PLACEHOLDER} from "../../lib/protectedMediaRefs.js";
import {fetchProtectedMedia} from "../../lib/protectedMedia.js";

// Each renderer owns its temporary object URLs. No public URL fallback,
// persistent cache, cross-account reuse or signed URL is permitted.
export function useProtectedMedia(src) {
 const user=useAuth({optional:true})?.user?.id;
 const ref=managedMediaRef(src),key=ref?.key;
 const [view,setView]=useState(null),[attempt,setAttempt]=useState(0);
 const retry=()=>setAttempt(n=>n+1);
 useEffect(()=>{
   if(!key||!user)return;
   const abort=new AbortController();let url;let live=true;
   fetchProtectedMedia(ref,{signal:abort.signal}).then(blob=>{
    if(!live)return;url=URL.createObjectURL(blob);setView({key,user,attempt,url});
   }).catch(e=>{if(live)setView({key,user,attempt,error:true,message:e?.message||"Media unavailable."});});
   return ()=>{live=false;abort.abort();if(url)URL.revokeObjectURL(url);};
 },[key,user,attempt]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!ref)return {src,managed:false};
 if(!key||!user)return {src:undefined,managed:true,error:true,message:user?"This media reference is invalid.":"Sign in to view this media."};
 if(view?.key===key&&view?.user===user&&view?.attempt===attempt)return {src:view.url,managed:true,error:view.error,message:view.message,retry};
 return {src:undefined,managed:true,loading:true};
}
export function useProtectedHtml(html){
 const user=useAuth({optional:true})?.user?.id;
 const refs=useMemo(()=>mediaRefs(html),[html]);
 const [view,setView]=useState(null),[attempt,setAttempt]=useState(0);
 const retry=()=>setAttempt(n=>n+1);
 useEffect(()=>{
  const unique=[...new Map(refs.filter(r=>r.key).map(r=>[r.key,r])).values()];
  if(!unique.length||!user)return;
  const abort=new AbortController();let live=true;const urls=new Map();let errors=0;
  (async()=>{for(let i=0;i<unique.length&&live;i+=6){
    await Promise.all(unique.slice(i,i+6).map(async ref=>{
     try{const blob=await fetchProtectedMedia(ref,{signal:abort.signal});if(live)urls.set(ref.key,URL.createObjectURL(blob));}catch{if(live)errors++;}
    }));
    if(live)setView({html,user,attempt,urls:new Map(urls),errors,done:i+6>=unique.length});
  }})();
  return ()=>{live=false;abort.abort();for(const url of urls.values())URL.revokeObjectURL(url);};
 },[html,user,attempt,refs]);
 if(!refs.length)return {html,loading:false,error:false};
 const current=view?.html===html&&view?.user===user&&view?.attempt===attempt?view:null;
 const valid=refs.some(r=>r.key),invalid=refs.some(r=>!r.key);
 return {html:rewriteManagedMedia(html,r=>current?.urls.get(r.key)||MEDIA_PLACEHOLDER),loading:!!user&&valid&&!current?.done,error:!user||invalid||!!current?.errors,retry:user&&valid?retry:undefined};
}
