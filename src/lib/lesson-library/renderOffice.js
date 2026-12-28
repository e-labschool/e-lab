// Administrator-only, local Office conversion. No source document is sent to
// an external viewer or service. Original Office files remain unchanged.
import JSZip from "jszip";
import {boundedZipEntry} from "./import.js";
import {MAX_PAGES} from "./model.js";
const MAX_EXPANDED=120*1024*1024;
const nodes=(el,n)=>Array.from(el?.getElementsByTagNameNS("*",n)||[]);
const first=(el,n)=>nodes(el,n)[0];
const child=(el,n)=>Array.from(el?.children||[]).find(e=>e.localName===n);
const attr=(el,n)=>el?.getAttribute(n)||"";
const rid=el=>el?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")||el?.getAttribute("r:id");
const xml=text=>{if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error("Unsupported XML declarations.");const x=new DOMParser().parseFromString(text,"application/xml");if(x.querySelector("parsererror"))throw new Error("Invalid Office XML.");return x;};
const blob=canvas=>new Promise((ok,bad)=>canvas.toBlob(b=>b?ok(b):bad(new Error("Preview capture failed.")),"image/png"));
const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=Math.round(w);c.height=Math.round(h);const ctx=c.getContext("2d",{alpha:false});ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);return [c,ctx];};
const safeColor=(c,fallback)=>/^[0-9a-f]{6}$/i.test(c||"")?"#"+c:fallback;
const countCheck=n=>{if(!Number.isInteger(n)||n<1||n>MAX_PAGES)throw new Error("Document must render to 1–"+MAX_PAGES+" pages.");};
function resolvePart(part,target){
 if(!target||/[:?#\\]/.test(target))throw new Error("External or unsupported Office resource.");
 const path=target.startsWith("/")?[]:part.split("/").slice(0,-1);
 for(const s of target.replace(/^\//,"").split("/")){if(s===".."){if(!path.length)throw new Error("Invalid Office resource path.");path.pop();}else if(s&&s!==".")path.push(s);}
 return path.join("/");
}
async function openOffice(file){
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const safe=new Map();let sum=0;
 const entries=Object.values(zip.files).filter(e=>!e.dir);
 if(entries.length>3000)throw new Error("Office package is too complex.");
 for(const e of entries){
  const n=e.unsafeOriginalName??e.name,size=e._data?.uncompressedSize;
  if(n!==e.name||!Number.isSafeInteger(size)||size<0||size>MAX_EXPANDED||n.includes("\\"))throw new Error("Invalid Office entry.");
  sum+=size;if(sum>MAX_EXPANDED)throw new Error("Office package expands beyond the preview limit.");
  if(/(?:vbaProject|activeX|embeddings\/|oleObject)/i.test(n))throw new Error("Embedded Office objects are not supported in automatic previews.");
  const b=await boundedZipEntry(e,size);safe.set(n,b);
  if(/\.(?:xml|rels)$/i.test(n)){
   const x=xml(await b.text());
   if(n.endsWith(".rels")&&nodes(x,"Relationship").some(r=>attr(r,"TargetMode").toLowerCase()==="external"&&!attr(r,"Type").endsWith("/hyperlink")))throw new Error("External document resources are not loaded.");
  }
 }
 const read=async n=>{if(!safe.has(n))throw new Error("Office part is missing: "+n);return xml(await safe.get(n).text());};
 const rels=async part=>{const i=part.lastIndexOf("/"), path=part.slice(0,i+1)+"_rels/"+part.slice(i+1)+".rels";if(!safe.has(path))return new Map();return new Map(nodes(await read(path),"Relationship").filter(r=>attr(r,"TargetMode").toLowerCase()!=="external").map(r=>[attr(r,"Id"),{path:resolvePart(part,attr(r,"Target")),type:attr(r,"Type")} ]));};
 return {safe,read,rels};
}
async function renderWord(file,pkg,onPage){
 const source=await pkg.read("word/document.xml");
 if(nodes(source,"altChunk").length||nodes(source,"object").length||nodes(source,"oMath").length||nodes(source,"chart").length)throw new Error("This Word file contains complex embedded equations or objects. A faithful PDF companion is needed for these elements.");
 const {renderAsync}=await import("docx-preview"),{default:html2canvas}=await import("html2canvas");
 // Repack only already bounded entries so the renderer never decompresses unchecked ZIP input.
 const safeZip=new JSZip();for(const [n,b] of pkg.safe)safeZip.file(n,await b.arrayBuffer());
 const safeBlob=await safeZip.generateAsync({type:"blob",compression:"STORE"});
 const frame=document.createElement("iframe");frame.setAttribute("sandbox","allow-same-origin");frame.setAttribute("aria-hidden","true");frame.style.cssText="position:fixed;top:0;left:-20000px;width:1400px;height:1800px;border:0;pointer-events:none";
 const loaded=new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;});
 frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data: blob:"><body style="margin:0;background:white"></body>';
 document.body.append(frame);
 try{
  await loaded;const doc=frame.contentDocument,body=doc.createElement("div"),styles=doc.createElement("div");
  await renderAsync(safeBlob,body,styles,{className:"elab-docx-preview",inWrapper:false,ignoreLastRenderedPageBreak:false,breakPages:true,useBase64URL:true,renderAltChunks:false,renderChanges:false,renderComments:false});
  if(body.querySelector("iframe,object,embed,script,form,video,audio,link,svg foreignObject"))throw new Error("Unsupported embedded document element.");
  const css=styles.textContent||"";
  if(/@import|url\(\s*["']?(?!data:|blob:)[^)]/i.test(css.replace(/url\(\s*["']?(?:data:|blob:)[^)]*\)/gi,"")))throw new Error("External document styling is not supported.");
  for(const a of body.querySelectorAll("a"))a.removeAttribute("href");
  for(const im of body.querySelectorAll("img"))if(!/^(data:image\/(?:png|jpeg|gif|webp);|blob:)/i.test(im.getAttribute("src")||""))throw new Error("Unsupported image format.");
  doc.body.append(styles,body);await doc.fonts?.ready;
  await Promise.all(Array.from(body.querySelectorAll("img")).map(i=>i.decode().catch(()=>{throw new Error("An embedded image could not be rendered.");})));
  let sections=Array.from(body.querySelectorAll("section.elab-docx-preview"));countCheck(sections.length);
  const pages=[];
  for(const sec of sections){
   const rect=sec.getBoundingClientRect(),width=Math.ceil(Math.max(rect.width,sec.scrollWidth)),height=Math.ceil(Math.max(rect.height,sec.scrollHeight));
   if(width<100||width>2200||height<100||height>25000)throw new Error("Word layout is outside preview limits.");
   const nominal=Math.ceil(rect.height); // docx-preview typically gives a minimum page height, not exact Word pagination
   const chunk=Math.max(700,Math.min(nominal,Math.round(width*1.55)));
   for(let y=0;y<height;y+=chunk)pages.push({sec,width,y,height:Math.min(chunk,height-y),fullHeight:height});
  }
  countCheck(pages.length);
  for(let n=0;n<pages.length;n++){
   const p=pages[n],scale=Math.min(2,2000/Math.max(p.width,p.height));
   const c=await html2canvas(p.sec,{backgroundColor:"#ffffff",scale,width:p.width,height:p.height,x:0,y:p.y,logging:false,allowTaint:false,useCORS:false,foreignObjectRendering:false,removeContainer:true,windowWidth:1400,windowHeight:Math.min(25000,p.fullHeight+100)});
   try{await onPage(n+1,pages.length,await blob(c),c.width,c.height);}finally{c.width=c.height=0;}
  }
  return pages.length;
 }finally{frame.remove();}
}
function drawText(ctx,text,x,y,width,fontSize,opts={}){
 const {bold=false,color="#192535",align="left",italic=false}=opts;
 ctx.font=(italic?"italic ":"")+(bold?"bold ":"")+fontSize+"px Arial, sans-serif";ctx.fillStyle=color;ctx.textBaseline="top";ctx.textAlign=align;
 const start=align==="center"?x+width/2:align==="right"?x+width:x;
 let line="",lines=[];
 for(const word of String(text).split(/(\s+)/)){if(!word)continue;if(ctx.measureText(line+word).width>width&&line.trim()){lines.push(line.trimEnd());line=word.trimStart();}else line+=word;}
 if(line||!lines.length)lines.push(line.trimEnd());
 for(const l of lines){ctx.fillText(l,start,y);y+=fontSize*1.2;}
 return y;
}
function position(obj,k){
 const xf=first(obj,"xfrm"),off=child(xf,"off"),ext=child(xf,"ext");
 if(!xf||!off||!ext)return null;
 const x=Number(attr(off,"x"))*k,y=Number(attr(off,"y"))*k,w=Number(attr(ext,"cx"))*k,h=Number(attr(ext,"cy"))*k;
 if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return null;
 return {x,y,w,h,rot:Number(attr(xf,"rot")||0)/60000*Math.PI/180,flipH:attr(xf,"flipH")==="1",flipV:attr(xf,"flipV")==="1"};
}
async function picture(pkg,rels,shape,ctx,p){
 const blip=first(shape,"blip"),id=blip?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","embed")||blip?.getAttribute("r:embed");
 const file=rels.get(id)?.path,b=pkg.safe.get(file);
 if(!b||!(/\.(?:png|jpe?g|webp|gif)$/i.test(file)))throw new Error("Unsupported slide image.");
 const bmp=await createImageBitmap(b);
 try{const crop=first(shape,"srcRect");const l=Number(attr(crop,"l")||0)/100000,t=Number(attr(crop,"t")||0)/100000,r=Number(attr(crop,"r")||0)/100000,bt=Number(attr(crop,"b")||0)/100000;if(l+r>=1||t+bt>=1)throw new Error("Invalid image crop.");ctx.drawImage(bmp,bmp.width*l,bmp.height*t,bmp.width*(1-l-r),bmp.height*(1-t-bt),0,0,p.w,p.h);}finally{bmp.close();}
}
async function renderSlides(pkg,onPage){
 const part="ppt/presentation.xml",pres=await pkg.read(part),rels=await pkg.rels(part),size=first(pres,"sldSz"),cx=Number(attr(size,"cx")),cy=Number(attr(size,"cy"));
 if(!cx||!cy||cx/cy>4||cy/cx>4)throw new Error("Invalid slide dimensions.");
 const k=1800/Math.max(cx,cy),w=cx*k,h=cy*k;
 const slideList=nodes(pres,"sldId").map(n=>rels.get(rid(n))?.path);countCheck(slideList.length);
 for(let n=0;n<slideList.length;n++){
  const path=slideList[n],slide=await pkg.read(path),rel=await pkg.rels(path),tree=first(slide,"spTree");
  const [c,ctx]=canvas(w,h);
  try{
   const bg=first(slide,"bg"),bgRgb=first(bg,"srgbClr");ctx.fillStyle=safeColor(attr(bgRgb,"val"),"#ffffff");ctx.fillRect(0,0,w,h);
   for(const shape of tree?.children||[]){
    if(["nvGrpSpPr","grpSpPr","extLst"].includes(shape.localName))continue;
    if(!["sp","pic","cxnSp"].includes(shape.localName))throw new Error("This slide contains a grouped object, chart or unsupported graphic. Use its PDF companion for a faithful preview.");
    const p=position(shape,k);if(!p)throw new Error("Slide uses inherited or unsupported layout geometry.");
    ctx.save();ctx.translate(p.x+p.w/2,p.y+p.h/2);ctx.rotate(p.rot);ctx.scale(p.flipH?-1:1,p.flipV?-1:1);ctx.translate(-p.w/2,-p.h/2);
    if(shape.localName==="pic")await picture(pkg,rel,shape,ctx,p);
    else {
     const sp=child(shape,"spPr"),fill=child(sp,"solidFill"),line=child(sp,"ln"),geom=attr(child(sp,"prstGeom"),"prst")||"rect";
     if(first(sp,"custGeom")||child(sp,"gradFill")||child(sp,"blipFill")||!["rect","roundRect","ellipse","line"].includes(geom))throw new Error("Slide contains unsupported shape geometry or fill.");
     if(fill&&!first(fill,"srgbClr"))throw new Error("Slide uses a theme fill that cannot be faithfully previewed.");
     ctx.beginPath();
     if(geom==="ellipse")ctx.ellipse(p.w/2,p.h/2,p.w/2,p.h/2,0,0,Math.PI*2);
     else if(geom==="line"||shape.localName==="cxnSp"){ctx.moveTo(0,0);ctx.lineTo(p.w,p.h);}
     else if(geom==="roundRect")ctx.roundRect(0,0,p.w,p.h,Math.min(p.w,p.h)*.1);
     else ctx.rect(0,0,p.w,p.h);
     if(fill){ctx.fillStyle=safeColor(attr(first(fill,"srgbClr"),"val"),"#fff");ctx.fill();}
     if(line&&!child(line,"noFill")||shape.localName==="cxnSp"){ctx.strokeStyle=safeColor(attr(first(line,"srgbClr"),"val"),"#202f42");ctx.lineWidth=Math.max(1,Number(attr(line,"w")||12700)*k);ctx.stroke();}
     const body=child(shape,"txBody");if(body){
      const pr=child(body,"bodyPr"),pad=Number(attr(pr,"lIns")||91440)*k,top=Number(attr(pr,"tIns")||45720)*k;
      let y=top;
      for(const para of Array.from(body.children).filter(e=>e.localName==="p")){
       const text=nodes(para,"t").map(t=>t.textContent).join("");
       const ppr=child(para,"pPr"),rpr=first(para,"rPr")||child(ppr,"defRPr"),sz=Number(attr(rpr,"sz")||1800)/100*12700*k;
       // Avoid dropping chemically meaningful subscripts, superscripts or equations.
       if(nodes(para,"rPr").some(r=>attr(r,"baseline")&&attr(r,"baseline")!=="0")||nodes(para,"oMath").length)throw new Error("Slide contains advanced equation or baseline formatting.");
       if(nodes(para,"br").length)throw new Error("Slide contains explicit line breaks that need a faithful preview.");
       const align=({ctr:"center",r:"right"})[attr(ppr,"algn")]||"left";
       y=drawText(ctx,text,pad,y,Math.max(10,p.w-pad*2),Math.max(10,sz),{bold:attr(rpr,"b")==="1",italic:attr(rpr,"i")==="1",align,color:safeColor(attr(first(rpr,"srgbClr"),"val"),"#192535")});
       if(y>p.h+sz*.2)throw new Error("Slide text overflows the simplified renderer. Use its PDF companion.");
      }
     }
    }
    ctx.restore();
   }
   await onPage(n+1,slideList.length,await blob(c),c.width,c.height);
  }finally{c.width=c.height=0;}
 }
 return slideList.length;
}
function colIndex(s){let n=0;for(const a of s)n=n*26+a.charCodeAt(0)-64;return n-1;}
async function renderSheets(pkg,onPage){
 const book=await pkg.read("xl/workbook.xml"),rels=await pkg.rels("xl/workbook.xml");
 const strings=pkg.safe.has("xl/sharedStrings.xml")?nodes(await pkg.read("xl/sharedStrings.xml"),"si").map(t=>nodes(t,"t").map(x=>x.textContent).join("")):[];
 const pages=[];
 for(const sheet of nodes(book,"sheet")){
  if(attr(sheet,"state")==="hidden"||attr(sheet,"state")==="veryHidden")continue;
  const path=rels.get(rid(sheet))?.path,x=await pkg.read(path),cells=new Map();let maxR=0,maxC=0;
  if(nodes(x,"drawing").length||nodes(x,"mergeCell").length||nodes(x,"conditionalFormatting").length)throw new Error("Spreadsheet has charts, merged cells or conditional formatting, which need a faithful PDF companion.");
  for(const c of nodes(x,"c")){
   const m=attr(c,"r").match(/^([A-Z]+)(\d+)$/);if(!m)continue;const row=Number(m[2])-1,col=colIndex(m[1]),t=attr(c,"t"),v=first(c,"v")?.textContent;
   if(row>5000||col>120)throw new Error("Spreadsheet exceeds the preview grid limit.");
   const val=t==="s"?strings[Number(v)]??"":t==="inlineStr"?nodes(c,"t").map(t=>t.textContent).join(""):t==="b"?(v==="1"?"TRUE":"FALSE"):v??(first(c,"f")?"="+first(c,"f").textContent:"");
   if(!val)continue;cells.set(row+":"+col,String(val));maxR=Math.max(maxR,row);maxC=Math.max(maxC,col);
  }
  for(let r=0;r<=maxR;r+=24)for(let c=0;c<=maxC;c+=7)pages.push({name:attr(sheet,"name"),cells,r,c,maxR,maxC});
 }
 countCheck(pages.length);
 for(let n=0;n<pages.length;n++){
  const p=pages[n],[c,ctx]=canvas(1600,1180),cw=210,ch=43;
  try{ctx.fillStyle="#18314d";ctx.font="bold 30px Arial";ctx.fillText(p.name,40,48);ctx.font="18px Arial";ctx.fillText("Worksheet values · browser preview",40,79);
   for(let j=0;j<Math.min(7,p.maxC-p.c+1);j++)for(let i=0;i<Math.min(24,p.maxR-p.r+1);i++){
    const x=45+j*cw,y=100+i*ch,v=p.cells.get((p.r+i)+":"+(p.c+j))||"";
    ctx.fillStyle=i%2?"#f4f7fb":"#fff";ctx.fillRect(x,y,cw,ch);ctx.strokeStyle="#cbd5e1";ctx.strokeRect(x,y,cw,ch);
    ctx.font="18px Arial";if(ctx.measureText(v).width>cw-16)throw new Error("Spreadsheet contains long cells that would be clipped. A PDF companion is needed.");
    ctx.fillStyle="#162738";ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillText(v,x+8,y+ch/2);
   }
   await onPage(n+1,pages.length,await blob(c),c.width,c.height);
  }finally{c.width=c.height=0;}
 }
 return pages.length;
}
export async function renderOffice(file,ext,onPage){
 const pkg=await openOffice(file);
 if(ext==="docx")return renderWord(file,pkg,onPage);
 if(ext==="pptx")return renderSlides(pkg,onPage);
 if(ext==="xlsx")return renderSheets(pkg,onPage);
 throw new Error("Unsupported Office format.");
}
