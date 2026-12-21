// Stage geometry has illustrative units. The physical frequency and
// wavelength remain in waveMath / wavePractice; do not infer speed from pixels.
export const WAVE_WIDTH=640, WAVE_LEFT=25, WAVE_RIGHT=615, MARKER_X=505;
export const TAU=2*Math.PI;
export function wavelengthPair(lambda,phase,kind="crest"){
  const base=(kind==="crest"?Math.PI/2:Math.PI)+phase;
  const k=TAU/lambda;
  const first=base/k+Math.ceil((WAVE_LEFT+65-base/k)/lambda)*lambda;
  return [first,first+lambda];
}
export function soundGeometry(lambda,relativeAmplitude,phase,count=46){
  const spacing=(WAVE_RIGHT-WAVE_LEFT)/(count-1);
  const a=Math.min(spacing*.65,lambda/TAU*.68)*Math.max(0,Math.min(1,relativeAmplitude));
  const particles=Array.from({length:count},(_,i)=>{
    const rest=WAVE_LEFT+i*spacing;
    return {rest,x:rest+a*Math.sin(TAU*rest/lambda-phase)};
  });
  const index=Math.round((MARKER_X-WAVE_LEFT)/spacing);
  return {particles,index,amplitude:a};
}
