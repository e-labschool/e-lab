import {useId,useState} from "react";
import {wavelengthToCSS} from "../lib/wavelengthColor.js";
import {VISIBLE_MIN_NM,VISIBLE_MAX_NM} from "../lib/spectrumMath.js";
const STEPS=[
 ["source","Source"],["slit","Entrance slit"],["dispersion","Prism"],["detector","Detector"]
];
const W=900,H=245;
const xFor=nm=>Math.max(0,Math.min(1,(nm-VISIBLE_MIN_NM)/(VISIBLE_MAX_NM-VISIBLE_MIN_NM)));
export default function SpectroscopeBench({elementName,mode="emission",lines=[],glowColor="#ffc35d",condition="cold",selectedIndex}){
 const uid=useId().replace(/:/g,"");
 const [stage,setStage]=useState("source");
 const absorption=mode==="absorption";
 const visible=lines.map((l,i)=>({...l,i})).filter(l=>l.wavelengthNm>=VISIBLE_MIN_NM&&l.wavelengthNm<=VISIBLE_MAX_NM);
 const gradient=uid+"continuum";
 const explanations={
  source:absorption?`Broadband light passes through ${elementName.toLowerCase()} ${condition==="hot"?"with atoms already in n = 2":"gas/vapour"}. Only matching wavelengths can be removed from the beam.`:`Electrical energy excites the ${elementName.toLowerCase()} atoms; transitions down release characteristic photons.`,
  slit:"A narrow entrance slit defines the incoming light beam before dispersion.",
  dispersion:absorption?"The prism separates the transmitted wavelengths. Missing wavelengths appear as dark lines.":"The prism separates the emitted wavelengths. Only the wavelengths present in the lamp appear as bright lines.",
  detector:"The detector or viewing screen records intensity as a function of wavelength. Select a spectral line below to inspect it."
 };
 const rays=absorption?Array.from({length:19},(_,i)=>({wavelengthNm:VISIBLE_MIN_NM+i/18*(VISIBLE_MAX_NM-VISIBLE_MIN_NM),i:-1})):visible;
 const highlight=(id)=>stage===id?"#86c5ff":"#587391";
 return <section className="as-bench" data-testid="as-bench" data-stage={stage}>
   <div className="as-bench-top"><strong>{absorption?"Absorption spectroscope":"Emission spectroscope"}</strong><div role="group" aria-label="Instrument stages">{STEPS.map(([id,label])=><button key={id} type="button" className="as-bench-button" aria-pressed={stage===id} data-testid={"as-bench-"+id} onClick={()=>setStage(id)}>{label}</button>)}</div></div>
   <div className="as-bench-scroll"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${elementName} ${mode} optical path: source, entrance slit, prism and detector`}>
    <defs>
      <linearGradient id={gradient}>{Array.from({length:26},(_,i)=><stop key={i} offset={i/25} stopColor={wavelengthToCSS(VISIBLE_MIN_NM+i/25*(VISIBLE_MAX_NM-VISIBLE_MIN_NM))}/>)}</linearGradient>
      <linearGradient id={uid+"glass"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8ac6ff" stopOpacity=".65"/><stop offset=".6" stopColor="#2d527c" stopOpacity=".2"/><stop offset="1" stopColor="#c8eaff" stopOpacity=".65"/></linearGradient>
    </defs>
    <rect x="20" y="22" width="305" height="173" rx="14" fill="#172a46" stroke={highlight("source")} strokeWidth={stage==="source"?2:1}/>
    {absorption?<g>
      <circle cx="69" cy="104" r="25" fill="#fff4c7" stroke="#e3be7c" strokeWidth="2"/><rect x="54" y="129" width="30" height="12" rx="3" fill="#9ca7b6"/>
      <rect x="103" y="98" width="66" height="12" fill={`url(#${gradient})`}/>
      <rect x="169" y="70" width="120" height="68" rx="8" fill="#263d5d" stroke="#a1c7eb" strokeWidth="2"/>
      {Array.from({length:10},(_,i)=><circle key={i} cx={183+(i%5)*20} cy={86+Math.floor(i/5)*34} r="4" fill={condition==="hot"?"#ffc987":"#adcced"}/>)}
      <text x="69" y="166" textAnchor="middle" fill="#dbeafb" fontSize="12">White light</text>
      <text x="229" y="166" textAnchor="middle" fill="#dbeafb" fontSize="12">{elementName} {condition==="hot"?"(excited)":"cell"}</text>
      <rect x="290" y="98" width="87" height="12" fill={`url(#${gradient})`}/>
    </g>:<g>
      <ellipse className="as-lamp-glow" cx="173" cy="103" rx="125" ry="50" fill={glowColor} opacity=".15"/>
      <rect x="52" y="66" width="242" height="74" rx="37" fill="#26374a" stroke={glowColor} strokeWidth="2"/>
      <rect x="52" y="66" width="242" height="74" rx="37" fill="none" stroke="#bad1ed" opacity=".35"/>
      {[65,279].map(x=><rect key={x} x={x} y="87" width="11" height="32" rx="2" fill="#bfcbd9"/>)}
      {Array.from({length:12},(_,i)=><circle key={i} cx={94+i%6*30} cy={89+Math.floor(i/6)*30} r="4" fill={glowColor} opacity={i%3===0?.5:1}/>)}
      <text x="173" y="166" textAnchor="middle" fill="#dbeafb" fontSize="12">{elementName} discharge lamp</text>
      {visible.map((l,i)=><line key={i} x1="292" x2="377" y1={104+(i%7-3)*1.1} y2="104" stroke={wavelengthToCSS(l.wavelengthNm)} strokeWidth="2" opacity={selectedIndex==null||selectedIndex===l.i?1:.24}/>)}
    </g>}
    <rect x="348" y="22" width="78" height="173" rx="12" fill="#172a46" stroke={highlight("slit")} strokeWidth={stage==="slit"?2:1}/>
    <path d="M379 68 h12 v28 h-12 z M379 112 h12 v28 h-12 z" fill="#8797aa"/>
    <line x1="386" x2="483" y1="104" y2="104" stroke={absorption?"#e0eafa":glowColor} strokeWidth="3.5"/>
    <text x="387" y="166" textAnchor="middle" fill="#dbeafb" fontSize="12">Slit</text>
    <rect x="450" y="22" width="178" height="173" rx="12" fill="#172a46" stroke={highlight("dispersion")} strokeWidth={stage==="dispersion"?2:1}/>
    <polygon points="490,143 535,58 579,143" fill={`url(#${uid}glass)`} stroke="#add5f9" strokeWidth="2"/>
    <line x1="484" x2="534" y1="104" y2="112" stroke={absorption?"#e0eafa":glowColor} strokeWidth="2"/>
    <text x="538" y="170" textAnchor="middle" fill="#dbeafb" fontSize="12">Prism</text>
    <rect x="800" y="22" width="78" height="173" rx="12" fill="#172a46" stroke={highlight("detector")} strokeWidth={stage==="detector"?2:1}/>
    <rect x="821" y="38" width="18" height="141" rx="3" fill="#05060b" stroke="#7291b6"/>
    {rays.map((l,i)=>{const y=43+131*xFor(l.wavelengthNm);return <line key={i} x1="535" y1="112" x2="821" y2={y} stroke={wavelengthToCSS(l.wavelengthNm)} strokeWidth={selectedIndex===l.i?3:1.5} opacity={absorption||selectedIndex==null||l.i===selectedIndex?0.85:0.22} data-wavelength={l.wavelengthNm}/>})}
    {absorption&&Array.from({length:100},(_,i)=><line key={i} x1="822" x2="838" y1={43+i/99*131} y2={43+i/99*131} stroke={wavelengthToCSS(VISIBLE_MIN_NM+i/99*(VISIBLE_MAX_NM-VISIBLE_MIN_NM))} strokeWidth="1.6"/>)}
    {visible.map((l,i)=><line key={i} x1="822" x2="838" y1={43+131*xFor(l.wavelengthNm)} y2={43+131*xFor(l.wavelengthNm)} stroke={absorption?"#05060b":wavelengthToCSS(l.wavelengthNm)} strokeWidth={selectedIndex===l.i?3:1.5}/>)}
    <text x="839" y="209" textAnchor="middle" fontSize="12" fill="#dbeafb">Detector</text>
    <text x="20" y="231" fontSize="11" fill="#a8bfdc">Optical path schematic · line positions use wavelength; ray angles and device dimensions are illustrative.</text>
   </svg></div>
   <p className="as-bench-caption" role="status" aria-live="polite">{explanations[stage]}</p>
 </section>;
}
