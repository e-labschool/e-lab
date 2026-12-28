import { checkPath, compareNatural, fold, ignorePath } from "./model.js";
import { syllabusTopic } from "./topicMap.js";
import { teachingDestination } from "./uploadScope.js";

// A view over actual private-library metadata, not a second folder database.
export function adminFolderIndex(files,folders=[]) {
  const nodes=new Map([["",{path:"",name:"All folders",children:[],files:[],count:0}]]);
  const add=(path)=>{
    if(nodes.has(path))return nodes.get(path);
    const parts=checkPath(path),parent=add(parts.slice(0,-1).join("/"));
    const node={path,name:parts.at(-1),children:[],files:[],count:0};
    nodes.set(path,node);parent.children.push(node);return node;
  };
  for(const folder of folders) add(folder.folder_path);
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

// In syllabus view the subtopic is a virtual navigation root, not the
// original topic folder. Original paths remain stable for existing imports.
export function adminTopicFolderLocation(index,code,chosen=null){
  if(!code)return adminFolderLocation(index,code,chosen);
  const root=teachingDestination(code).root;
  const roots=adminSyllabusRoots(index,code);
  if(chosen && [root,...roots].some(r=>inside(chosen,r)) && chosen!==root)
    return {roots:[root,...roots.filter(r=>r!==root)],root,path:chosen,node:index.get(chosen)??{path:chosen,name:chosen.split("/").at(-1),children:[],files:[],count:0},topicRoot:root};
  const node=index.get(root)??{path:root,name:root.split("/").at(-1),children:[],files:[],count:0};
  const children=[...node.children,...roots.filter(r=>r!==root).map(r=>index.get(r)).filter(Boolean)].sort((a,b)=>compareNatural(a.name,b.name));
  return {roots:[root],root,path:root,node:{...node,children,count:node.count+roots.filter(r=>r!==root).reduce((n,r)=>n+(index.get(r)?.count||0),0)},topicRoot:root};
}
export function createChildFolderPath(parent,name,code){
  const parts=checkPath(name);
  if(parts.length!==1||ignorePath(name))throw new Error("Enter a single folder name.");
  const found=syllabusTopic("",name);
  if(found&&found!==code)throw new Error("Choose the matching syllabus subtopic.");
  const path=parent?parent+"/"+name:name;checkPath(path);return path;
}
export function mapTopicUploadPath(raw,destination,code,topicRoot,knownRoots=[]){
  if(!code||!topicRoot)return mapAdminUploadPath(raw,destination,code);
  const parts=checkPath(raw);
  if(ignorePath(raw))return raw;
  if(raw.startsWith(destination+"/"))return raw;
  const codes=parts.slice(0,-1).map(p=>syllabusTopic("",p)).filter(Boolean);
  if(codes.some(c=>c!==code))throw new Error("This upload belongs to another syllabus subtopic: "+raw);
  const shortAt=parts.findIndex((p,i)=>i<parts.length-1&&/^[SR]\s*\d\.\d/i.test(p)&&syllabusTopic("",p)===code);
  const at=shortAt>=0?shortAt:parts.findIndex((p,i)=>i<parts.length-1&&syllabusTopic("",p)===code);
  if(at>=0){
    const suffix=parts.slice(at);
    const last=destination.split("/").at(-1);
    if(fold(suffix[0])===fold(last))return mapAdminUploadPath(suffix.join("/"),destination,code);
    if(destination===topicRoot){const existing=knownRoots.find(r=>r!==topicRoot&&fold(r.split("/").at(-1))===fold(suffix[0]));const result=existing?existing+"/"+suffix.slice(1).join("/"):destination+"/"+suffix.join("/");checkPath(result);return result;}
    throw new Error("Open the matching topic folder or the syllabus subtopic to import this folder.");
  }
  return mapAdminUploadPath(raw,destination,code);
}
