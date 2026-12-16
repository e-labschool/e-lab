import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Package, ExternalLink, Printer, Lock, FlaskConical } from "lucide-react";
import { useSettings } from "../../context/SettingsContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { readTeacherProfile } from "../../data/teacherProfile.js";
import { CATALOGUE_BY_ID } from "../../data/simulationCatalogue.js";
import { relatedFor } from "../../lib/resources/relatedSims.js";
import { wantsSchoolHeader, downloadWithSchool } from "../../lib/printOpen.js";
import { useVisibleResources, openResource } from "../../lib/useVisibleResources.js";
import { groupBundles, bundleMatchesCode, roleById } from "../../lib/resources/teacherLibrary.js";

// Teach tab: one card per uploaded bundle (40-minute lesson plus its worksheet, exit ticket and so on).
// Only teachers reach this page; answer keys and guides are marked "teachers only" so nobody hands them out by mistake.
export default function BundleCards({ code = null }) {
  const { resources } = useVisibleResources();
  const { settings } = useSettings(); const { user, profile } = useAuth(); const [note, setNote] = useState("");
  const school = readTeacherProfile({ userMetadata: user?.user_metadata, profileSchool: profile?.school }).school;
  async function open(f, role) {
    setNote("");
    if (wantsSchoolHeader(f, { switchOn: settings.custom_print_header, school, printable: role.print })) { const r = await downloadWithSchool(f, school); if (!r.ok) setNote(r.message); return; }
    const r = await openResource(f); if (r && r.ok === false) setNote(r.message);
  }
  const bundles = useMemo(() => groupBundles(resources.filter((r) => r.audience === "teacher")).filter((b) => bundleMatchesCode(b, code)), [resources, code]);
  if (!bundles.length) return null;
  return (
    <section data-testid="bundle-cards" className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Lesson bundles</h2>
      {bundles.map((b) => (
        <div key={b.id} data-testid="bundle-card" className="rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]"><Package size={15} /> {b.title}<span className="text-xs font-normal text-[var(--color-ink-faint)]">{b.files.length} files</span></p>
          <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
            {b.files.map((f) => { const role = roleById(f.fileRole); return (
              <li key={f.id} className="flex items-center justify-between gap-2 rounded border border-[var(--color-line)] px-2.5 py-1.5 text-sm">
                <span className="min-w-0"><span className="block truncate text-[var(--color-ink)]">{f.title}</span>
                  <span className="text-[11px] text-[var(--color-ink-faint)]">{role.label}{role.print ? " · print-ready" : ""}{role.print ? "" : <Lock size={10} className="ml-1 inline" aria-label="teachers only" />}</span></span>
                <button type="button" onClick={() => open(f, role)} className="inline-flex shrink-0 items-center gap-1 text-xs text-[var(--color-indigo)]">{role.print ? <Printer size={13} /> : <ExternalLink size={13} />} Open</button>
              </li>); })}
          </ul>
          {relatedFor(settings.bundle_related_sims, b.id, CATALOGUE_BY_ID).length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5" data-testid="bundle-related-sims">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Related simulations</span>
              {relatedFor(settings.bundle_related_sims, b.id, CATALOGUE_BY_ID).map((s) => (
                <Link key={s.id} to={`/teacher/simulations/${s.id}`} className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2.5 py-1 text-xs font-medium text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]"><FlaskConical size={12} />{s.label}</Link>))}
            </div>)}
        </div>
      ))}
      {note && <p className="text-sm text-[var(--color-coral)]" role="alert" data-testid="bundle-note">{note}</p>}
    </section>
  );
}
