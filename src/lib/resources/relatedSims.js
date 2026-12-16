// Related simulations per lesson bundle: { [bundleId]: [simulationId, ...] } stored in platform_settings.bundle_related_sims.
/** Tidy a map: drop non-array/empty entries, keep only string ids, remove duplicates. Never throws. */
export function cleanRelated(map) {
  const out = {};
  for (const [bundleId, ids] of Object.entries(map && typeof map === "object" ? map : {})) {
    const list = [...new Set((Array.isArray(ids) ? ids : []).filter((x) => typeof x === "string" && x))];
    if (bundleId && list.length) out[bundleId] = list;
  }
  return out;
}
/** Simulations to show on a bundle card: only ids that still exist, in the order the admin ticked them. */
export function relatedFor(map, bundleId, catalogueById) {
  return (map?.[bundleId] ?? []).map((id) => catalogueById[id]).filter(Boolean);
}
