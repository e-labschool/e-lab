import { checkPath, compareNatural, fold, ignorePath } from "./model.js";
import { syllabusTopic } from "./topicMap.js";
import { teachingDestination } from "./uploadScope.js";

// A view over actual private-library metadata, not a second folder database.
export function adminFolderIndex(files) {
  const nodes=new Map([["",{path:"",name:"All folders",children:[],files:[],count:0}]]);
  const add=(path)=>{
    if(nodes.has(path))return nodes.get(path);
    const parts=checkPath(path),parent=add(parts.slice(0,-1).join("/"));
    const node={path,name:parts.at(-1),children:[],files:[],count:0};
    nodes.set(path,node);parent.children.push(node);return node;
  };
  for(const file of files){
    const parts=checkPath(file.relative_path),parent=add(parts.slice(0,-1).join("/"));
    parent.files.push(file);nodes.get("").count++;
    for(let i=1;i<parts.length;i++)nodes.get(parts.slice(0,i).join("/")).count++;
  }
  for(const node of nodes.values()){
    node.children.sort((a,b)=>compareNatural(a.name,b.name));
    node.files.sort((a,b)=>compareNatural(a.filename,b.filename));
  }
  return nodes;
}
const inside=(path,root)=>!root||path===root||path.startsWith(root+"/");
export function adminSyllabusRoots(index,code){
  if(!code)return [""];
  const roots=[...index.keys()].filter(path=>{
    const parts=path.split("/");
    return syllabusTopic("",parts.at(-1))===code&&!parts.slice(0,-1).some(p=>syllabusTopic("",p)===code);
  }).sort(compareNatural);
  return roots.length?roots:[teachingDestination(code).root];
}
// The first level can be virtual when a new syllabus subtopic has no files.
// An ambiguous legacy subtopic must be opened explicitly before dropping.
export function adminFolderLocation(index,code,chosen=null){
  const roots=adminSyllabusRoots(index,code);
  const visibleRoot=roots.find(root=>chosen!==null&&inside(chosen,root))??(roots.length===1?roots[0]:null);
  if(visibleRoot===null)return {roots,root:null,path:null,node:null};
  const path=chosen!==null&&inside(chosen,visibleRoot)?chosen:visibleRoot;
  return {roots,root:visibleRoot,path,node:index.get(path)??{path,name:path.split("/").at(-1)||"All folders",children:[],files:[],count:0}};
}
export function childUploadFolder(parent,name){
  const parts=checkPath(name);
  if(parts.length!==1||ignorePath(name)||syllabusTopic("",name))throw new Error("Enter a single topic or session folder name.");
  const path=parent?parent+"/"+name:name;
  checkPath(path);return path;
}
export function mapAdminUploadPath(raw,destination,code=""){
  const parts=checkPath(raw);
  if(ignorePath(raw))return raw;
  if(destination===null)throw new Error("Open a destination folder first.");
  if(!destination)return raw;
  checkPath(destination);
  const codes=parts.slice(0,-1).map(p=>syllabusTopic("",p)).filter(Boolean);
  if(code&&codes.some(c=>c!==code))throw new Error("This upload belongs to a different syllabus subtopic: "+raw);
  // Already-complete paths within the opened destination are kept intact.
  if(raw.startsWith(destination+"/"))return raw;
  // Dropping the opened folder itself should merge into it, not create
  // Matter/Matter or Session 1/Session 1. Reject spelling variants.
  const targetParts=destination.split("/");
  const last=targetParts.at(-1);
  if(parts.length>1&&fold(parts[0])===fold(last)){
    if(parts[0]!==last)throw new Error("Folder spelling conflicts with the opened folder: "+parts[0]);
    const result=[...targetParts.slice(0,-1),...parts].join("/");
    checkPath(result);return result;
  }
  if(code&&codes.length){
    const at=parts.findIndex(p=>syllabusTopic("",p)===code);
    const rootAt=targetParts.findIndex(p=>syllabusTopic("",p)===code);
    // A matching incoming syllabus folder can sit below a unit ZIP wrapper.
    // Place its descendants under the opened syllabus root, not inside another session.
    if(at>=0&&rootAt===targetParts.length-1){
      const result=[...targetParts,...parts.slice(at+1)].join("/");
      checkPath(result);return result;
    }
    throw new Error("This upload is outside the opened destination. Open the matching syllabus folder or choose Keep original hierarchy.");
  }
  const result=destination+"/"+raw;checkPath(result);return result;
}
