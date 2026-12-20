// Only mock the network boundary, not the UI or reference parser.
export async function resolve(specifier,context,nextResolve){
 if(specifier.endsWith("/protectedMedia.js"))return {url:"elab-test:protected-media-network",shortCircuit:true};
 return nextResolve(specifier,context);
}
export async function load(url,context,nextLoad){
 if(url==="elab-test:protected-media-network")return {format:"module",source:"export const fetchProtectedMedia=(...args)=>globalThis.__testMediaFetch(...args);",shortCircuit:true};
 return nextLoad(url,context);
}
