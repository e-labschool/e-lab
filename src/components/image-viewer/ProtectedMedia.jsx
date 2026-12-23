import MediaStatus from "./MediaStatus.jsx";
import { mediaRefs } from "../../lib/protectedMediaRefs.js";
import {useEffect} from "react";
import {useProtectedMedia} from "./useProtectedMedia.js";
export function ProtectedImage({src,onError,srcSet,showMediaStatus=false,...props}){
 const view=useProtectedMedia(src);
 useEffect(()=>{if(view.managed&&view.error)onError?.();},[view.managed,view.error,onError]);
 if(showMediaStatus&&view.managed&&!view.src)return <MediaStatus view={view} label="image"/>;
 return <img {...props} src={view.src} srcSet={view.managed||mediaRefs(srcSet).length?undefined:srcSet} onError={onError} aria-busy={view.loading||undefined}/>;
}
export function ProtectedVideo({src,...props}){
 const view=useProtectedMedia(src);
 return view.error||view.loading?<MediaStatus view={view} label="video"/>:<video {...props} src={view.src} controlsList={view.managed?"nodownload":undefined}/>;
}
