import { makeSurface } from "../model/surface.js";
import { qRotate, qConj } from "../model/vec.js";
import { planeDirection } from "../../shared-3d/projection.js";

/** Signed angular surface cross-section through the nucleus in a world-aligned plane.
 * Uses the same terms, radius and exponent as the 3D orbital model. This is NOT
 * a probability-density plot or a slice through the entire multi-atom molecule.
 */
export function sliceOrbital(spec, quat = [0,0,0,1], plane = "oblique", n = 144) {
  const surface = makeSurface(spec.terms, spec.cls, spec.R, spec.K);
  const inv = qConj(quat);
  const points = Array.from({length:n+1},(_,i)=>{
    const theta = i/n*2*Math.PI;
    const dir=qRotate(inv,planeDirection(theta,plane));
    const r=surface.at(...dir);
    return {x:Math.abs(r)*Math.cos(theta), y:Math.abs(r)*Math.sin(theta),r};
  });
  const paths = {pos:"",neg:""};
  if(points.every(p=>Math.abs(p.r)<1e-7))return paths;
  if(points.every(p=>p.r>=0)||points.every(p=>p.r<=0)){
    const side=points.some(p=>p.r>0)?"pos":"neg";
    paths[side]=points.map((p,i)=>`${i?"L":"M"} ${p.x.toFixed(4)} ${p.y.toFixed(4)}`).join(" ")+" Z";
    return paths;
  }
  let active = null;
  const coord = p => `${p.x.toFixed(4)} ${p.y.toFixed(4)}`;
  for(let i=0;i<n;i++){
    const a=points[i], b=points[i+1], side=a.r>=0?"pos":"neg", next=b.r>=0?"pos":"neg";
    if(active!==side){
      if(active)paths[active]+=" Z ";
      active=side; paths[side]+=`M 0 0 L ${coord(a)} `;
    }
    // A sign change crosses a nodal direction, where the signed model radius is zero.
    if(side!==next){
      paths[side]+=" L 0 0 Z ";
      active=next;paths[next]+=`M 0 0 L ${coord(b)} `;
    }else paths[side]+=`L ${coord(b)} `;
  }
  if(active)paths[active]+=" Z ";
  return paths;
}
