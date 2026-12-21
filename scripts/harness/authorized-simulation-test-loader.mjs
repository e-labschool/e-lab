// Test-only: the isolated jsdom engine fixture represents a verified active
// learner. No runtime code imports this loader; real access is tested separately.
export async function load(url, ctx, nextLoad) {
  if (url.endsWith("/src/components/simulation-library/SimulationAccessGate.jsx")) {
    return { format: "module", source: "export default function AuthorizedSimulationFixture({children}) { return children; }", shortCircuit: true };
  }
  return nextLoad(url, ctx);
}
