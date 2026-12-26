import { useEffect, useRef, useState, useId, useMemo, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { Star } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { getProgressOverview } from "../../lib/progressAnalytics.js";
import { computeBadges, earnedBadges } from "../../lib/badges.js";
import Medal from "./Medal.jsx";
import "./portalHonours.css";

// Compact overlay, never a new row in the navigation or a replacement for Progress.
// Earned status is derived from the same actual overview as the Progress page.
export default function PortalHonours() {
  const {user,profile}=useAuth(), location=useLocation();
  const id=useId(), anchor=useRef(null), closeTimer=useRef(null), btn=useRef(null);
  const scope=JSON.stringify([user?.id,profile?.level,location.pathname]), previousScope=useRef(scope);
  const [hovered,setHovered]=useState(false),[pinned,setPinned]=useState(false);
  const [overview,setOverview]=useState(null),[error,setError]=useState(false);
  const [position,setPosition]=useState({top:0,right:10});
  const [revision,setRevision]=useState(0);
  const open=hovered||pinned;
  const enabled=!!user?.id&&profile?.role==="student";
  const badges=useMemo(()=>overview?earnedBadges(computeBadges(overview)):[],[overview]);
  const rodWidth=Math.min(166,Math.max(130,badges.length*10));
  const slot=Math.min(25,(rodWidth-8)/Math.max(badges.length,1));
  const measure=useCallback(()=>{
    const b=btn.current?.getBoundingClientRect(), h=anchor.current?.closest("header")?.getBoundingClientRect();
    if(b)setPosition({top:Math.max(b.bottom,h?.bottom??b.bottom)+2,right:Math.max(9,window.innerWidth-b.right)});
  },[]);
  useEffect(()=>{
    if(previousScope.current!==scope){previousScope.current=scope;setHovered(false);setPinned(false);setOverview(null);setError(false);}
    return ()=>clearTimeout(closeTimer.current);
  },[scope]);
  useEffect(()=>{
    if(!enabled||!open)return;
    let current=true;
    setError(false);
    // Only load on open; no extra full progress query on every Learn route.
    getProgressOverview(profile?.level).then(value=>{if(current)setOverview(value);}).catch(()=>{if(current)setError(true);});
    return ()=>{current=false;};
  },[enabled,open,user?.id,profile?.level,revision,location.pathname]);
  useEffect(()=>{
    if(!open)return;
    measure();
    const outside=e=>{if(!anchor.current?.contains(e.target)){setHovered(false);setPinned(false);}};
    const key=e=>{if(e.key==="Escape"){setHovered(false);setPinned(false);btn.current?.focus();}};
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
    window.addEventListener("resize",measure);window.addEventListener("scroll",measure,true);
    return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);window.removeEventListener("resize",measure);window.removeEventListener("scroll",measure,true);};
  },[open,measure]);
  if(!enabled)return null;
  const enter=e=>{if(e.pointerType==="touch")return;clearTimeout(closeTimer.current);measure();setHovered(true);};
  const leave=e=>{if(e.pointerType==="touch")return;clearTimeout(closeTimer.current);closeTimer.current=setTimeout(()=>setHovered(false),180);};
  const toggle=()=>{measure();if(pinned){setPinned(false);setHovered(false);}else setPinned(true);};
  return <div ref={anchor} className="portal-honours-anchor" onPointerEnter={enter} onPointerLeave={leave}>
    <button ref={btn} type="button" className="portal-honours-star" data-testid="portal-honours-star" aria-label={overview?`Honours, ${badges.length} badges earned`:"Your honours"} aria-expanded={open} aria-controls={id} title="Your honours" onClick={toggle}><Star size={20} strokeWidth={1.7} fill="currentColor" aria-hidden="true"/></button>
    {open&&<div id={id} className="portal-honours-drop" data-testid="portal-honours-drop" style={{top:position.top,right:position.right,width:rodWidth}} aria-label="Your earned honours">
      <div className="portal-honours-cord" aria-hidden="true"/>
      <div className="portal-honours-pole" aria-hidden="true"/>
      {badges.length>0&&<Link to="/student/progress" className="portal-honours-rail" aria-label={`View all ${badges.length} earned badges in Progress`}>
        {badges.map((badge,i)=><span key={badge.id} className="portal-honours-medal" style={{width:slot,"--medal-delay":Math.min(i,10)*16+"ms"}} title={badge.name}><Medal badge={badge} size={slot}/></span>)}
        <span aria-hidden="true" className="portal-honours-glitter"><i/><i/><i/><i/></span>
      </Link>}
      {!badges.length&&<div className="portal-honours-empty">
        {error?<button type="button" onClick={()=>{setError(false);setRevision(x=>x+1);}}>Retry honours</button>:overview?<Link to="/student/progress">Earn your first medal</Link>:<span role="status">Loading honours…</span>}
      </div>}
    </div>}
  </div>;
}
