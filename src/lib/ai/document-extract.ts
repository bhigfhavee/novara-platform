import {MAX_TEXT_FILE_BYTES} from "./document-prompt";
export const MAX_DOCUMENT_FILE_BYTES=2*1024*1024;
const MAX_PAGES=30;
function bounded(text:string){if(!text.trim()||text.includes("\u0000")||new TextEncoder().encode(text).length>MAX_TEXT_FILE_BYTES)throw new Error("document_text_limit");return text;}
export async function extractDocumentText(file:File):Promise<string>{
 const ext=file.name.split(".").pop()?.toLowerCase();
 if(!file.size||file.size>MAX_DOCUMENT_FILE_BYTES)throw new Error("file_size_limit");
 if(ext==="txt"){
  if(file.size>MAX_TEXT_FILE_BYTES)throw new Error("file_size_limit");
  return bounded(new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()));
 }
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(ext==="pdf"){
  if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw new Error("invalid_pdf");
  const pdfjs=await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdfjs-dist/build/pdf.worker.min.mjs",import.meta.url).toString();
  const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,stopAtErrors:true});
  try{
   const pdf=await task.promise;
   if(pdf.numPages>MAX_PAGES)throw new Error("page_limit");
   let text="";
   for(let page=1;page<=pdf.numPages;page++){
    const p=await pdf.getPage(page);
    const content=await p.getTextContent();
    text+=content.items.map(item=>"str" in item?item.str+(item.hasEOL?"\n":" "):"").join("")+"\n";
    if(new TextEncoder().encode(text).length>MAX_TEXT_FILE_BYTES)throw new Error("document_text_limit");
    p.cleanup();
   }
   return bounded(text);
  }finally{await task.destroy();}
 }
 if(ext==="docx"){
  // Validate the ZIP central directory before decompression. Reject ZIP64, encrypted
  // entries, excessive expansion and ambiguous archive layouts.
  validateDocxArchive(bytes);
  const mammoth=await import("mammoth");
  const result=await mammoth.extractRawText({arrayBuffer:bytes.buffer as ArrayBuffer});
  return bounded(result.value);
 }
 throw new Error("unsupported_document");
}
export function validateDocxArchive(bytes:Uint8Array){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u16=(p:number)=>view.getUint16(p,true);
 const u32=(p:number)=>view.getUint32(p,true);
 if(bytes.length<22||u32(0)!==0x04034b50)throw new Error("invalid_zip");
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||end<bytes.length-65557||u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length)throw new Error("invalid_zip");
 const count=u16(end+10),start=u32(end+16),size=u32(end+12);
 if(u16(end+4)||u16(end+6)||u16(end+8)!==count||!count||count>256||start+size!==end)throw new Error("invalid_zip");
 let p=start,total=0,document=false;
 const names=new Set<string>();
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50)throw new Error("invalid_zip");
  const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),expanded=u32(p+24),nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42);
  if(flags&1||![0,8].includes(method)||p+46+nameLen+extra+comment>end||offset+30>start||u32(offset)!==0x04034b50||expanded>4000000||compressed>bytes.length||u16(p+34)!==0)throw new Error("unsafe_zip");
  const name=new TextDecoder().decode(bytes.slice(p+46,p+46+nameLen));
  const localNameLen=u16(offset+26),localExtra=u16(offset+28);
  if(names.has(name)||u16(offset+6)!==flags||u16(offset+8)!==method||offset+30+localNameLen+localExtra+compressed>start||new TextDecoder().decode(bytes.slice(offset+30,offset+30+localNameLen))!==name)throw new Error("unsafe_zip");
  names.add(name);if(name==="word/document.xml")document=true;
  total+=expanded;if(total>8000000)throw new Error("zip_expansion_limit");
  p+=46+nameLen+extra+comment;
 }
 if(p!==end||!document||!names.has("[Content_Types].xml"))throw new Error("invalid_docx");
}
