// Resolve only the database client to a test double. The real paper service
// (including query guards) is executed without credentials or network access.
export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith("supabaseClient.js")) return {
    url: "data:text/javascript,export const supabase=globalThis.__qbuilderTestDb;",
    shortCircuit: true,
  };
  return nextResolve(specifier,context);
}
