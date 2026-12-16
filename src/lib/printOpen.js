import { getResourceSignedUrl } from "./resourceService.js";
import { addSchoolToDocx } from "./printHeader.js";
import { resourceExtension, downloadFileName, friendlyResourceError, hasFile } from "./resourceActions.js";

/** Should this file get the teacher's school name in its header? Only printable Word files, only when the admin switch is on. */
export const wantsSchoolHeader = (resource, { switchOn, school, printable }) =>
  Boolean(switchOn && printable && String(school ?? "").trim() && resourceExtension(resource) === "docx" && resource?.needsSignedUrl && !resource?.isLocked && hasFile(resource));

/** Fetch the printable .docx, add the school name to its header, and save it. Resolves { ok, message }. Never throws. */
export async function downloadWithSchool(resource, school, deps = {}) {
  const doc = deps.doc ?? globalThis.document; const fetcher = deps.fetch ?? globalThis.fetch; const getUrl = deps.getUrl ?? getResourceSignedUrl;
  try {
    const url = await getUrl(resource.supabaseFilePath);
    const res = await fetcher(url); if (!res.ok) throw new Error(`status ${res.status}`);
    const blob = await addSchoolToDocx(await res.arrayBuffer(), school);
    const href = URL.createObjectURL(blob); const a = doc.createElement("a");
    a.href = href; a.download = downloadFileName(resource); a.style.display = "none"; doc.body.appendChild(a);
    try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(href), 30000); }
    return { ok: true, message: "" };
  } catch (err) { return { ok: false, message: friendlyResourceError(err, "prepare") }; }
}
