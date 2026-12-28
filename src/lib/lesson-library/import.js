import { checkPath, validateEntries, ignorePath, extOf, TYPES, MAX_ARCHIVE_BYTES, MAX_FILE_BYTES, MAX_IMPORT_BYTES, MAX_FILES } from "./model.js";

// Supabase uses Blob/File.type for multipart uploads, regardless of contentType
// in the options. Normalise supported types after signature verification at the
// upload boundary, including files chosen directly and untyped backup blobs.
export function withLibraryMime(blob, extension) {
  const type = TYPES[extension];
  if (!Object.hasOwn(TYPES,extension) || typeof blob?.slice !== "function") throw new Error("Unsupported teaching file type: " + extension);
  return blob.type === type ? blob : blob.slice(0, blob.size, type);
}
// Verify common file signatures before accepting. Office files must be OOXML zip files, not macros or executables.
export async function verifyFile(file, extension) {
  const at = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = String.fromCharCode(...at);
  const zip = at[0] === 0x50 && at[1] === 0x4b && at[2] === 0x03 && at[3] === 0x04;
  let ok = true;
  if (extension === "pdf") ok = ascii.startsWith("%PDF-");
  else if (extension === "png") ok = at[0] === 137 && ascii.slice(1,4) === "PNG";
  else if (["jpg","jpeg"].includes(extension)) ok = at[0] === 255 && at[1] === 216 && at[2] === 255;
  else if (extension === "webp") ok = ascii.startsWith("RIFF") && ascii.slice(8,12) === "WEBP";
  else if (["pptx","docx","xlsx"].includes(extension)) {
    ok = zip;
    if (ok) {
      const { default: JSZip } = await import("jszip");
      const doc = await JSZip.loadAsync(file.arrayBuffer ? await file.arrayBuffer() : file);
      const part = { pptx:"ppt/presentation.xml",docx:"word/document.xml",xlsx:"xl/workbook.xml" }[extension];
      ok = Boolean(doc.file("[Content_Types].xml") && doc.file(part)) && !Object.keys(doc.files).some((n) => /(?:vbaProject\.bin|activeX\/|embeddings\/.*\.(exe|dll|bin))$/i.test(n));
    }
  } else if (["txt","csv"].includes(extension)) ok = !at.includes(0);
  if (!ok) throw new Error("File content does not match its supported type: " + file.name);
}
export async function readFolder(files, existing = [], mapPath = path => path) {
  return validateEntries(Array.from(files).map((f) => { const original=f.webkitRelativePath || f.name; checkPath(original); return { path: mapPath(original), size: f.size, load: async () => f }; }), existing);
}
// Stop decompression if the declared size is false, rather than allocating an unbounded output.
export function boundedZipEntry(entry, size) {
  return new Promise((resolve,reject)=>{
    const chunks=[];let total=0,stopped=false;
    const stream=entry.internalStream("uint8array");
    stream.on("data",chunk=>{
      if(stopped)return;
      total+=chunk.byteLength;
      if(total>size){stopped=true;stream.pause();reject(new Error("ZIP expanded size mismatch: "+entry.name));return;}
      chunks.push(chunk);
    }).on("error",reject).on("end",()=>{
      if(stopped)return;
      if(total!==size){reject(new Error("ZIP expanded size mismatch: "+entry.name));return;}
      resolve(new Blob(chunks));
    }).resume();
  });
}
export async function readZip(zipFile, existing = [], mapPath = path => path) {
  if (zipFile.size > MAX_ARCHIVE_BYTES) throw new Error("ZIP exceeds 150 MB. Split it into smaller uploads.");
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await zipFile.arrayBuffer());
  const entries = []; let expanded = 0; let count = 0;
  for (const entry of Object.values(zip.files)) {
    if (++count > MAX_FILES * 4) throw new Error("ZIP contains too many items.");
    const original = entry.unsafeOriginalName ?? entry.name;
    // JSZip sanitizes traversal paths. Reject, rather than silently importing the sanitized name.
    if (!entry.dir && original !== entry.name) throw new Error("Unsafe ZIP entry: " + original);
    checkPath(entry.dir ? original.replace(/\/$/, "") : original);
    const perms = typeof entry.unixPermissions === "string" ? parseInt(entry.unixPermissions, 8) : entry.unixPermissions;
    if (perms != null && (perms & 0o170000) === 0o120000) throw new Error("ZIP contains a symbolic link: " + original);
    if (entry.dir || ignorePath(original)) continue;
    // JSZip 3.x records the expanded size in its parsed central-directory data. Fail closed if absent.
    const size = entry._data?.uncompressedSize;
    if (!Number.isSafeInteger(size) || size < 0 || size > MAX_FILE_BYTES) throw new Error("Unsafe or oversized expanded ZIP entry: " + original);
    expanded += size;
    if (expanded > MAX_IMPORT_BYTES) throw new Error("ZIP expands beyond 350 MB.");
    entries.push({ path: mapPath(original), size, load: async () => {
      const blob = await boundedZipEntry(entry,size);
      const name = original.split("/").at(-1);
      const type = TYPES[extOf(name)];
      if (!Object.hasOwn(TYPES,extOf(name))) throw new Error("Unsupported teaching file: " + name);
      return new File([blob], name, { type });
    } });
  }
  return validateEntries(entries, existing);
}
export async function sha256(file) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2,"0")).join("");
}
