// Test-only renderer: tests the import/attach/storage orchestration without a
// browser canvas or PDF.js worker. Actual page visual fidelity is not tested here.
import {resolve as authResolve,load} from "./auth-signup-loader-hooks.mjs";
export {load};
export async function resolve(specifier,context,nextResolve) {
  if(specifier==="./renderPreview.js"&&context.parentURL?.endsWith("/lesson-library/service.js")) {
    const source='const render=async(file,onPage)=>{await onPage(1,1,new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])]),1,1);return 1;};export const renderPdf=render,renderImage=render,renderText=render;';
    return {url:"data:text/javascript,"+encodeURIComponent(source),shortCircuit:true};
  }
  return authResolve(specifier,context,nextResolve);
}
