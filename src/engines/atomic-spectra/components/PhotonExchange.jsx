import { energyEvToWavelengthNm,classifyRegion } from "../lib/photonMath.js";
import { wavelengthToCSS } from "../lib/wavelengthColor.js";
// A packet moves across the interaction diagram. Energy level changes are
// committed by the controller, not by the CSS animation. Drawing time and
// dimensions are illustrative, not a quantum trajectory or physical time.
export default function PhotonExchange({energy,outcome,pending=false,emission=false,runId=0}){
 const wavelength=energyEvToWavelengthNm(energy);
 const region=wavelength?classifyRegion(wavelength):null;
 const color=region==="visible"?wavelengthToCSS(wavelength):"#b8a5ff";
 const period=Math.max(9,Math.min(26,9+17*Math.log10(Math.max(90,wavelength??90)/90)/Math.log10(750/90)));
 const points=Array.from({length:100},(_,i)=>{const x=i*1.1;return (i?"L":"M")+x.toFixed(2)+","+(53+10*Math.sin(x/period*Math.PI*2)*Math.sin(Math.PI*i/99)).toFixed(2)}).join(" ");
 const passed=outcome==="none";
 const showPacket=!!wavelength&&(pending||emission||passed||!outcome);
 const state=pending?"flight":outcome??"ready";
 return <div className="as-exchange" data-testid="as-exchange" data-state={state} data-wavelength={wavelength??""}>
  <div className="as-exchange-title"><strong>{emission?outcome==="emitted"?"Outgoing photon":"Photon for selected transition":"Incident photon"}</strong><span>{wavelength?`${wavelength.toFixed(1)} nm · ${region}`:"Choose an energy gap"}</span></div>
  <svg viewBox="0 0 560 108" role="img" aria-label={`${emission?"Emission":"Absorption"} demonstration; ${state}; ${wavelength?wavelength.toFixed(1)+" nanometres":"no photon selected"}`}>
    <line x1="18" x2="542" y1="53" y2="53" stroke="#526584" strokeDasharray="4 5"/>
    <circle cx="280" cy="53" r="23" stroke="#658abb" fill="#1e365b" strokeWidth="1.5"/>
    <text x="280" y="57" textAnchor="middle" fontSize="12" fill="#ecf6ff" fontWeight="700">{outcome==="ionization"&&!pending?"H⁺":"H"}</text>
    {showPacket&&<g key={runId+":"+state} className={pending?(emission?"as-packet-out":passed?"as-packet-through":"as-packet-in"):""} transform={pending?undefined:`translate(${emission||passed?375:32} 0)`}><path d={points} stroke={color} fill="none" strokeWidth="2.8"/><path d="M119 53 h14 l-5 -4 m5 4 l-5 4" stroke={color} fill="none" strokeWidth="1.5"/></g>}
    {!pending&&outcome==="bound"&&<text x="280" y="18" textAnchor="middle" fill="#79e6c0" fontSize="13">Absorbed · electron excited</text>}
    {!pending&&outcome==="ionization"&&<g><text x="280" y="18" textAnchor="middle" fill="#79e6c0" fontSize="13">Ionized</text><circle cx="457" cy="70" r="7" fill="#8ccfff"/><text x="470" y="74" fill="#c4e1ff" fontSize="12">e⁻</text></g>}
    {!pending&&passed&&<text x="280" y="18" textAnchor="middle" fill="#ffd092" fontSize="13">Not absorbed · photon passes through</text>}
    {!pending&&emission&&outcome==="emitted"&&<text x="280" y="18" textAnchor="middle" fill="#79e6c0" fontSize="13">Photon emitted</text>}
    <text x="280" y="101" textAnchor="middle" fontSize="10" fill="#c4d6ed">Schematic interaction · not to scale</text>
  </svg>
 </div>;
}
