import {useEffect,useState} from "react";
import {useAuth} from "../../context/AuthContext.jsx";
import {managedMediaRef,mediaRefs,rewriteManagedMedia,MEDIA_PLACEHOLDER} from "../../lib/protectedMediaRefs.js";
import {fetchProtectedMedia} from "../../lib/protectedMedia.js";

// Each mounted renderer owns its object URLs; never persist them, return
// a raw storage URL, cache across users, or use a signed URL.
export function useProtectedMedia(src) {
 const user=useAuth({optional:true})?.user?.id;
 const ref=managedMediaRef(src);
 const key=ref?.key;
 const [view,setView]=useState(null);
 useEffect(()=>{
   if(!key||!user)return;
   const abort=new AbortController();let url;let live=true;
   fetchProtectedMedia(ref,{signal:abort.signal}).then(blob=>{
    if(!live)return;url=URL.createObjectURL(blob);setView({key,user,url});
   }).catch(()=>{if(live)setView({key,user,error:true});});
   return ()=>{live=false;abort.abort();if(url)URL.revokeObjectURL(url);};
 },[key,user]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!ref)return {src,managed:false};
 if(!key||!user)return {src:undefined,managed:true,error:true};
 if(view?.key===key&&view?.user===user)return {src:view.url,managed:true,error:view.error};
 return {src:undefined,managed:true,loading:true};
}
export function useProtectedHtml(html){
 const user=useAuth({optional:true})?.user?.id;
 const [view,setView]=useState(null);
 useEffect(()=>{
  const refs=[...new Map(mediaRefs(html).filter(r=>r.key).map(r=>[r.key,r])).values()];
  if(!refs.length||!user)return;
  const abort=new AbortController();let live=true;const urls=new Map();
  // Limit concurrent requests, prevent excessive simultaneous large blobs.
  (async()=>{for(let i=0;i<refs.length&&live;i+=6){
    await Promise.all(refs.slice(i,i+6).map(async ref=>{
     try{const blob=await fetchProtectedMedia(ref,{signal:abort.signal});if(live)urls.set(ref.key,URL.createObjectURL(blob));}catch{}
    }));
    if(live)setView({html,user,urls:new Map(urls)});
  }})();
  return ()=>{live=false;abort.abort();for(const url of urls.values())URL.revokeObjectURL(url);};
 },[html,user]);
 if(!mediaRefs(html).length)return html;
 const urls=view?.html===html&&view?.user===user?view.urls:null;
 return rewriteManagedMedia(html,r=>urls?.get(r.key)||MEDIA_PLACEHOLDER);
}
