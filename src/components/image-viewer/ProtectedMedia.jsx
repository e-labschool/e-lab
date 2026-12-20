import { mediaRefs } from "../../lib/protectedMediaRefs.js";
import {useEffect} from "react";
import {useProtectedMedia} from "./useProtectedMedia.js";
export function ProtectedImage({src,onError,srcSet,...props}){
 const view=useProtectedMedia(src);
 useEffect(()=>{if(view.managed&&view.error)onError?.();},[view.managed,view.error,onError]);
 return <img {...props} src={view.src} srcSet={view.managed||mediaRefs(srcSet).length?undefined:srcSet} onError={onError} aria-busy={view.loading||undefined}/>;
}
export function ProtectedVideo({src,...props}){
 const view=useProtectedMedia(src);
 return view.error?<p role="status" className="p-3 text-sm">Video unavailable.</p>:view.loading?<p role="status" className="p-3 text-sm">Loading video…</p>:<video {...props} src={view.src} controlsList={view.managed?"nodownload":undefined}/>;
}
