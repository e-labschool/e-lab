import { checkPath, ignorePath, MAX_FILES } from "./model.js";
import { readZip } from "./import.js";
import { validateEntries } from "./model.js";

// Collect the entry references synchronously while the drop event is readable.
// Chromium/Safari/Firefox provide the directory-entry API; fall back to real
// File objects only when no entry exists. Do not pretend an opaque folder is a file.
export async function collectDroppedFiles(transfer){
  const items=Array.from(transfer?.items||[]).filter(i=>i.kind==="file");
  const roots=items.map(item=>{
    const entry=item.webkitGetAsEntry?.()||item.getAsEntry?.();
    return entry?{entry}:{file:item.getAsFile?.()};
  });
  if(!roots.length)for(const file of Array.from(transfer?.files||[]))roots.push({file});
  const entries=[];let visited=0;
  async function add(file,path){
    if(!file||!file.name)throw new Error("This browser could not read the dropped folder. Use Upload folder or Upload ZIP instead.");
    checkPath(path);
    if(!file.size&&!ignorePath(path)&&!path.includes(".")&&!file.type)throw new Error("This browser could not read the dropped folder. Use Upload folder or Upload ZIP instead.");
    if(entries.length>=MAX_FILES)throw new Error("Too many entries. Drop a smaller folder (maximum "+MAX_FILES+" files).");
    entries.push({path,size:file.size,load:async()=>file,file});
  }
  async function walk(entry,parent=""){
    if(++visited>MAX_FILES*4)throw new Error("Folder contains too many items. Split it into smaller uploads.");
    const path=parent?parent+"/"+entry.name:entry.name;
    checkPath(path);
    if(ignorePath(path))return;
    if(entry.isFile){
      const file=await new Promise((resolve,reject)=>entry.file(resolve,reject));
      await add(file,path);
    }else if(entry.isDirectory){
      const reader=entry.createReader();
      for(;;){
        // Chromium returns directory entries in batches (often 100).
        const children=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
        if(!children.length)break;
        for(const child of children)await walk(child,path);
      }
    }else throw new Error("Unsupported dropped entry: "+path);
  }
  for(const root of roots){
    if(root.entry)await walk(root.entry);
    else if(root.file)await add(root.file,root.file.webkitRelativePath||root.file.name);
    else throw new Error("This browser could not read the dropped item. Use Upload folder or Upload ZIP instead.");
  }
  if(!entries.length)throw new Error("The dropped folder has no files. Empty folders are not stored.");
  return entries;
}
export async function reviewDroppedFiles(entries,existing,mapPath){
  const zips=entries.filter(e=>/\.zip$/i.test(e.path)&&!e.path.includes("/"));
  if(zips.length){
    if(entries.length!==1)throw new Error("Drop one ZIP at a time, or drop folders and files without ZIP archives.");
    return readZip(zips[0].file,existing,mapPath);
  }
  return validateEntries(entries.map(({file,...entry})=>({...entry,path:mapPath(entry.path)})),existing);
}
