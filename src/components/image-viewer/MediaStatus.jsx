import {RefreshCw,ImageOff} from "lucide-react";
export default function MediaStatus({view,label="media"}){
 if(!view.loading&&!view.error)return null;
 return <span className="elab-media-status" role="status">
   {view.loading?<><RefreshCw size={15} className="motion-safe:animate-spin"/> Loading {label}…</>:<><ImageOff size={17}/><span>{view.message||"Some protected media could not be loaded."}</span>{view.retry&&<button type="button" onClick={e=>{e.preventDefault();e.stopPropagation();view.retry();}}>Retry</button>}</>}
 </span>;
}
