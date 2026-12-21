// Equal allocation with exact conservation, also for very small counts.
export function splitDetectionCount(total,groups){
 return Array.from({length:groups},(_,i)=>Math.floor(total/groups)+(i<total%groups?1:0));
}
// Orthographic finite-thickness slice through the nucleus. Dropping the
// perpendicular coordinate is a projection *of the slab*, not an exact
// mathematical plane or a probability-normalized density map.
export function sectionPoints(points,plane,bound,fraction=.1){
 const [h,v,w]=plane==="xy"?["x","y","z"]:plane==="yz"?["y","z","x"]:["x","z","y"];
 const halfThickness=bound*fraction;
 return points.filter(p=>Math.abs(p[w])<=halfThickness).map(p=>({x:p[h],y:p[v]}));
}
