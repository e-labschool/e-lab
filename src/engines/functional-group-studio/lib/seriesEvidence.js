import { graphFor, canStep, step } from "./library.js";
import { atomCounts } from "./mol.js";
import { describe, groupSummary } from "./describe.js";

/** Compute neighbouring examples from the actual parameterised graph, never infer the formula from a displayed name.
 * For two-part groups (ethers/esters), extend the first carbon part and hold the other fixed.
 */
export function seriesEvidence(cls, params) {
  const ctl = cls.controls.find(c => c.id === "n") ?? cls.controls.find(c => c.id === "a");
  if (!ctl) return null;
  const direction = canStep(cls,params,ctl.id,1) ? 1 : canStep(cls,params,ctl.id,-1) ? -1 : 0;
  if (!direction) return null;
  const nextParams = step(cls,params,ctl.id,direction);
  const here = describe(graphFor(cls,params)), there = describe(graphFor(cls,nextParams));
  const lower = direction===1 ? here : there, higher = direction===1 ? there : here;
  const a = atomCounts(lower.graph), b = atomCounts(higher.graph);
  const elements = new Set([...Object.keys(a),...Object.keys(b)]);
  const delta = Object.fromEntries([...elements].map(el => [el,(b[el]??0)-(a[el]??0)]));
  const ch2 = delta.C===1 && delta.H===2 && [...elements].every(el => el==="C" || el==="H" || delta[el]===0);
  const sameGroups = groupSummary(lower)===groupSummary(higher);
  if (!ch2 || !sameGroups) return null;
  return { here, there, delta, direction, control:ctl.id, nextParams };
}
