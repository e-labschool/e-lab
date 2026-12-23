import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { Navigate, Link } from "react-router-dom";
import { listPublishedLessonMeta } from "../../lib/learnContentService.js";
import ELabLoader from "../ui/ELabLoader.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function LearnCmsHome() {
  const { profile } = useAuth();
  const studentLevel = profile?.level;
  const [welcomeId, setWelcomeId] = useState(undefined);const [error,setError]=useState(false);const [retry,setRetry]=useState(0);
  useEffect(() => {let live=true;setWelcomeId(undefined);setError(false);listPublishedLessonMeta(studentLevel).then(rows=>{if(live)setWelcomeId(rows.find(r=>r.parent_topic==="__welcome__")?.id||null);}).catch(()=>{if(live){setError(true);setWelcomeId(null);}});return()=>{live=false;};},[studentLevel,retry]);
  if (welcomeId === undefined) return <div className="flex min-h-[40vh] items-center justify-center"><ELabLoader/></div>;
  if(error)return <div className="p-8 text-center"><p role="alert">Could not load your lessons.</p><button className="sw-control mt-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>;
  if (welcomeId) return <Navigate to={`/student/learn/${welcomeId}`} replace />;
  return <div className="flex min-h-[50vh] flex-col items-center justify-center px-6 text-center"><BookOpen size={28} className="text-[var(--color-ink-faint)]"/><p className="mt-3 text-lg font-semibold text-[var(--color-ink)]">Welcome to e-Lab Learn</p><p className="mt-1 max-w-sm text-sm text-[var(--color-ink-soft)]">Choose a lesson from the Topics panel to start learning at your own pace.</p><Link to="/student/simulations" className="sw-control mt-4">Explore simulations</Link></div>;
}
