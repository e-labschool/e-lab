import { useEffect, useMemo, useState } from "react";
import { Loader2, FlaskConical } from "lucide-react";
import { getSettingsForAdmin, updateSettings } from "../../lib/settingsService.js";
import { getLiveSimulations } from "../../data/simulationCatalogue.js";
import { cleanRelated } from "../../lib/resources/relatedSims.js";

// Admin: pick the simulations that go with each uploaded lesson bundle. Teachers then see them on the Teach card.
const btn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold hover:bg-black/5";
export default function RelatedSims({ rows }) {
  const sims = useMemo(() => getLiveSimulations().map((s) => ({ id: s.id, title: s.label ?? s.id })).sort((a, b) => a.title.localeCompare(b.title)), []);
  const bundles = useMemo(() => {
    const m = new Map();
    for (const r of rows ?? []) if (r.bundle_id) { if (!m.has(r.bundle_id)) m.set(r.bundle_id, { id: r.bundle_id, title: r.bundle_title || r.title, files: 0 }); m.get(r.bundle_id).files++; }
    return [...m.values()].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  }, [rows]);
  const [map, setMap] = useState(null); const [err, setErr] = useState(""); const [saving, setSaving] = useState(""); const [q, setQ] = useState("");
  useEffect(() => { getSettingsForAdmin().then((s) => setMap(s.bundle_related_sims ?? {})).catch((e) => setErr(e.message || "Couldn't load. Has the print-header migration been run?")); }, []);
  async function toggle(bundleId, simId) {
    const cur = map[bundleId] ?? []; const next = cur.includes(simId) ? cur.filter((x) => x !== simId) : [...cur, simId];
    const all = cleanRelated({ ...map, [bundleId]: next }); setSaving(bundleId); setErr("");
    try { const s = await updateSettings({ bundle_related_sims: all }); setMap(s.bundle_related_sims ?? all); } catch (e) { setErr(e.message || "Couldn't save."); } finally { setSaving(""); }
  }
  if (!map && !err) return <div className="flex justify-center p-10"><Loader2 className="h-5 w-5 animate-spin text-[var(--color-ink-faint)]" /></div>;
  const shown = bundles.filter((b) => b.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div data-testid="related-sims">
      <p className="text-sm text-[var(--color-ink-soft)]">Tick the simulations that belong with each lesson bundle. They appear on the bundle's card in Teach and in the class planner. Changes save as you tick.</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bundles" aria-label="Search bundles" className="mt-3 w-full max-w-sm rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm" />
      {err && <p className="mt-2 text-sm text-[var(--color-coral)]" role="alert">{err}</p>}
      {bundles.length === 0 && <p className="mt-4 rounded-lg border border-dashed border-[var(--color-line)] p-6 text-center text-sm text-[var(--color-ink-faint)]">No bundles uploaded yet. Upload a bundle .zip in Files first.</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {shown.map((b) => { const chosen = map?.[b.id] ?? []; return (
          <li key={b.id} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3" data-testid="rs-bundle">
            <p className="flex items-center gap-2 text-sm font-semibold">{b.title}<span className="text-xs font-normal text-[var(--color-ink-faint)]">{b.files} files</span>{saving === b.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sims.map((s) => <button key={s.id} type="button" aria-pressed={chosen.includes(s.id)} onClick={() => toggle(b.id, s.id)} data-testid="rs-sim"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-xs font-medium ${chosen.includes(s.id) ? "border-[var(--color-indigo)] bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]" : "border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}><FlaskConical size={12} />{s.title}</button>)}
            </div>
          </li>); })}
      </ul>
    </div>
  );
}
