export async function resolve(specifier,context,nextResolve) {
 if(specifier.endsWith("supabaseClient.js")) return {url:"elab-test:classroom-db",shortCircuit:true};
 return nextResolve(specifier,context);
}
export async function load(url,context,nextLoad) {
 if(url==="elab-test:classroom-db") return {format:"module",shortCircuit:true,source:`export const isSupabaseConfigured=true;export const supabase=new Proxy({}, {get:(_t,k)=>globalThis.__classroomDb?.[k]});`};
 return nextLoad(url,context);
}
