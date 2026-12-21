import { elementStyle } from "../../shared-3d/elementStyle.js";
import { buildRegions, bondingLens, displayBondLength, nucleusRadius, PAULING, surfacePoint } from "../../shared-3d/electronCloud/index.js";
import { layoutOf, vectorFrame } from "../model/vectorAddition.js";

// These are projections of the existing model, not a new electronegativity or dipole calculation.
const project = ([x,y,z=0]) => [x+0.24*z,-y+0.16*z];
function Atom({ el, p, r, color, text }) {
  const [x,y] = project(p); const style = elementStyle(el); const fallbackColor=color??style.color;
  const rgb=/^#[0-9a-f]{6}$/i.test(fallbackColor)?[1,3,5].map(i=>parseInt(fallbackColor.slice(i,i+2),16)):null; const contrast=rgb&&(.299*rgb[0]+.587*rgb[1]+.114*rgb[2])<140?"#fff":"#17213a";
  return <g><circle cx={x} cy={y} r={r} fill={color ?? style.color} stroke="#64748b" strokeWidth=".045"/><text x={x} y={y} dominantBaseline="central" textAnchor="middle" fontSize={r*1.05} fill={text ?? (color?contrast:style.text)} fontWeight="800">{el}</text></g>;
}
function Arrow({ a, b, color="#c17a00", opacity=1, cross=true, dash=false }) {
  const [x,y]=project(a), [X,Y]=project(b), d=Math.hypot(X-x,Y-y);
  if(d<0.025 || opacity<0.01)return null;
  const u=(X-x)/d,v=(Y-y)/d,h=Math.min(.22,d*.34),w=h*.55;
  return <g opacity={opacity} stroke={color} strokeWidth=".075" strokeLinecap="round" fill={color}>
    <line x1={x} y1={y} x2={X} y2={Y} strokeDasharray={dash?".14 .12":undefined}/>
    {!dash && <polygon stroke="none" points={`${X},${Y} ${X-h*u+w*v},${Y-h*v-w*u} ${X-h*u-w*v},${Y-h*v+w*u}`}/>}
    {cross && !dash && <line x1={x+.13*v} y1={y-.13*u} x2={x-.13*v} y2={y+.13*u}/>}
  </g>;
}
function Diagram({children, box, label}){return <svg className="pp-teaching-svg" viewBox={box} role="img" aria-label={label} data-testid="pp-teaching-diagram">{children}</svg>}
const Label=({x,y,children,color="currentColor",size=.32})=><text x={x} y={y} fill={color} fontSize={size} fontWeight="700" textAnchor="middle">{children}</text>;

export function TugDiagram({ labelA,labelB,colorA,colorB,enA,enB,revealed,res }) {
  const shift=revealed?res.shift*1.25:0;
  return <Diagram box="-5 -2.8 10 5.6" label="Electron tug of war schematic">
    <line x1="-3" y1="0" x2="3" y2="0" stroke="#8999b6" strokeWidth=".13" strokeDasharray=".15 .15"/>
    <ellipse cx={shift} cy="0" rx="1.25" ry=".7" fill="#9274e9" opacity=".26" stroke="#8262db" strokeWidth=".05"/>
    <Atom el={labelA} p={[-3,0,0]} r={.78} color={colorA}/>
    <Atom el={labelB} p={[3,0,0]} r={.78} color={colorB}/>
    <circle cx={shift-.19} cy=".1" r=".12" fill="#b62bc9"/><circle cx={shift+.19} cy="-.1" r=".12" fill="#b62bc9"/>
    <Label x={shift} y={-.91}>Shared pair</Label>
    {revealed && <><Arrow a={[-.55, -1.28,0]} b={[-.55-enA*.48,-1.28,0]} color="#4a83cf" cross={false}/><Arrow a={[.55,-1.28,0]} b={[.55+enB*.48,-1.28,0]} color="#4a83cf" cross={false}/><Label x={-3} y={-1.22}>EN {enA.toFixed(2)}</Label><Label x={3} y={-1.22}>EN {enB.toFixed(2)}</Label>
      {!res.equal&& <><Label x={-3} y={1.12}>{res.winner==="A"?"δ−":"δ+"}</Label><Label x={3} y={1.12}>{res.winner==="B"?"δ−":"δ+"}</Label></>}
    </>}
    <Label x={0} y={2.1}>{revealed?(res.equal?"Equal attraction":"Unequal attraction"):"Predict the stronger attraction"}</Label>
  </Diagram>;
}

function Pair({a,b,progress,view,showPair,offset=0}) {
  const [L,R]=PAULING[a]<=PAULING[b]?[a,b]:[b,a], d=displayBondLength(L,R);
  const atoms=[{el:L,p:[-d/2,0,0]},{el:R,p:[d/2,0,0]}], spec=buildRegions({atoms,bonds:[[0,1]]},{progress});
  const lens=bondingLens(spec,0,1); const unequal=PAULING[L]!==PAULING[R] && progress>.85;
  return <g transform={`translate(${offset} 0)`}>
    {spec.regions.map(r=>{const pts=Array.from({length:96},(_,i)=>{const t=i*2*Math.PI/96;return project(surfacePoint(r,[Math.cos(t),Math.sin(t),0],spec.bias)).join(",")}).join(" ");return <polygon key={r.i} points={pts} fill={r.i?"#8b68da":"#43a9d6"} opacity={Math.min(.67,(view==="cloud"?.36:.21)*r.conc)} stroke={r.i?"#8060ca":"#358cb8"} strokeWidth=".055"/>})}
    {view!=="cloud"&&<line x1={-d/2} x2={d/2} y1="0" y2="0" stroke="#8c9ab0" strokeWidth=".13"/>}
    {atoms.map(a=><Atom key={a.p[0]} el={a.el} p={a.p} r={nucleusRadius(a.el)*(view==="cloud"?1:1.5)}/>)}
    {(showPair||view!=="cloud")&&[0,1].map(i=><circle key={i} cx={lens.centre[0]+(i?1:-1)*Math.min(.16,lens.halfLen*.4)} cy={i ? .19 : -.19} r=".105" fill="#b62bc9"/>)}
    {view!=="bond"&&unequal&&<><Label x={-d/2} y={-1.25}>δ+</Label><Label x={d/2} y={-1.25}>δ−</Label></>}
    {view==="polarity"&&unequal&&<Arrow a={[-d/2,-1.55,0]} b={[d/2,-1.55,0]}/>}
    <Label x={0} y={2.45}>{L}–{R}</Label>
  </g>;
}
export function BondDiagram({pair,compare,...rest}) {
  const both=compare&&!(pair.a==="H"&&pair.b==="H");
  return <Diagram box={both?"-8 -3.1 16 6.2":"-4.6 -3.1 9.2 6.2"} label="Projected bond density regions">{both&&<Pair a="H" b="H" {...rest} progress={1} offset={-4}/>}<Pair a={pair.a} b={pair.b} {...rest} offset={both?4:0}/></Diagram>;
}
function Molecule({mol,mode,p,placement,offset}) {
  const fr=vectorFrame(mol,p,mode,placement), lay=layoutOf(mol,placement);
  const line=(a,b,k)=>{const [x,y]=project(a),[X,Y]=project(b);return <line key={k} x1={x} y1={y} x2={X} y2={Y} stroke="#a0aec0" strokeWidth=".13" strokeLinecap="round"/>};
  const arrow=(a,key,color)=>a&&<Arrow key={key} a={a.from} b={a.to} opacity={a.opacity} color={color}/>;
  return <g transform={`translate(${offset[0]} ${-offset[1]})`}>
    {mol.bonds.map((b,k)=>{const [i,j]=Array.isArray(b)?b:[b.i,b.j];return line(mol.atoms[i].p,mol.atoms[j].p,k)})}
    {mode==="model"&&mol.lonePairs.map((lp,i)=>{const p=mol.atoms[lp.atom].p.map((x,k)=>x+.78*lp.dir[k]),[x,y]=project(p);return <ellipse key={i} cx={x} cy={y} rx=".26" ry=".36" fill="#9a89e1" fillOpacity=".48" stroke="#8270cf" strokeWidth=".06"/>})}
    {arrow(fr.molResultant,"molnet","#db3996")}
    {mol.atoms.map((a,i)=>{const [x,y]=project(a.p);return <g key={i}><Atom el={a.el} p={a.p} r={elementStyle(a.el).r*1.1}/>{mol.signs[i]!==0&&<Label x={x} y={y-elementStyle(a.el).r*1.5} size={.27}>{mol.signs[i]>0?"δ+": "δ−"}</Label>}</g>})}
    <Label x={(lay.mol.minX+lay.mol.maxX)/2} y={-lay.mol.maxY+.35}>{mol.formula} · {mol.geometry}</Label>
    {fr.rest.map((a,k)=>arrow(a,k,"#c17a00"))}
    {mode==="overall"&&fr.arrows.map((a,k)=>arrow(a,"copy"+k,"#c17a00"))}
    {fr.para?.map((a,k)=><Arrow key={k} a={a.from} b={a.to} color="#8a9ab7" cross={false} dash/>)}
    {arrow(fr.resultant,"net","#db3996")}
    {mode==="overall"&&fr.chainVisible>0&&<Label x={(lay.box.minX+lay.box.maxX)/2} y={-lay.titleY}>Vector sum</Label>}
    {fr.zero>0&&<Label x={lay.origin[0]} y={-lay.origin[1]+.55} color="#db3996">μ = 0</Label>}
  </g>;
}
export function MoleculeDiagram({mol,partner,cmp,mode,p,placement,lay}) {
  const b=lay.box; return <Diagram box={`${b.minX-.65} ${-b.maxY-.65} ${b.maxX-b.minX+1.3} ${b.maxY-b.minY+1.3}`} label="Oblique projection of molecular geometry and dipole vectors"><Molecule {...{mol,mode,p,placement}} offset={lay.offA}/>{cmp&&<Molecule mol={partner} {...{mode,p,placement}} offset={lay.offB}/>}</Diagram>;
}
