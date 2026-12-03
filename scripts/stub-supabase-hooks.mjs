// Node loader hook for tests: replaces src/lib/supabaseClient.js with "not configured" so services use their local backend.
export async function resolve(specifier, context, nextResolve) {
  if (/supabaseClient\.js$/.test(specifier)) return { url: "data:text/javascript,export const supabase=null;export const isSupabaseConfigured=false;", shortCircuit: true };
  return nextResolve(specifier, context);
}
