import { useAccessConfig,useAccessContext } from "../../lib/access/AccessConfigContext.jsx";
import {checkAccess} from "../../lib/access/accessPolicy.js";
import LockedContent from "./LockedContent.jsx";
import ELabLoader from "../ui/ELabLoader.jsx";
// UI gate for all embedded engines as well as standalone routes. Bundled JS
// remains public; actual proprietary computational services must run server-side.
export default function SimulationAccessGate({simulationId,children}){
  const {catalogue}=useAccessConfig(),ctx=useAccessContext();
  const entry=catalogue.find(e=>e.id===simulationId)||{id:simulationId,label:"Simulation",tier:"free"};
  const access=checkAccess(entry,ctx);
  if(ctx.loading)return <div className="flex h-full min-h-24 items-center justify-center"><ELabLoader/></div>;
  if(ctx.signedIn&&!ctx.verified)return <div className="m-auto p-5 text-center text-sm" role="alert">Access could not be verified. Reconnect and refresh to open the simulation.</div>;
  if(!ctx.signedIn||!access.allowed)return <LockedContent entry={entry} reason={!ctx.signedIn?"login-required":access.reason} backTo={ctx.role==="teacher"?"/teacher/simulations":"/student/simulations"} loginTo={"/auth?next="+encodeURIComponent("/simulation/"+simulationId)}/>;
  return children;
}
