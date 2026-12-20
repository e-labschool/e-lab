import {useEffect,useRef,useState} from "react";
export function usePresentationFullscreen(){
  const stage=useRef(null),[full,setFull]=useState(false),[fullError,setFullError]=useState("");
  useEffect(()=>{const update=()=>setFull(document.fullscreenElement===stage.current);document.addEventListener("fullscreenchange",update);return()=>document.removeEventListener("fullscreenchange",update);},[]);
  async function fullscreen(){setFullError("");try{if(document.fullscreenElement===stage.current)await document.exitFullscreen();else if(stage.current?.requestFullscreen)await stage.current.requestFullscreen();else throw Error("Unavailable");}catch{setFullError("Full-screen mode is not available in this browser.");}}
  return {stage,full,fullError,fullscreen};
}
