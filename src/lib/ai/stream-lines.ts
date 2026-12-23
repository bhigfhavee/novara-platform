export async function* streamLines(body: ReadableStream<Uint8Array>) {
 const reader=body.getReader();
 const decoder=new TextDecoder();
 let pending="";
 try {
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   pending+=decoder.decode(value,{stream:true});
   if(pending.length>256000)throw new Error("stream_frame_too_large");
   let newline:number;
   while((newline=pending.indexOf("\n"))>=0){
    yield pending.slice(0,newline).replace(/\r$/,"");
    pending=pending.slice(newline+1);
   }
  }
  pending+=decoder.decode();
  if(pending)yield pending.replace(/\r$/,"");
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export async function collectCloudflareStream(body:ReadableStream<Uint8Array>,onDelta:(text:string)=>void){
 let text="";
 let completed=false;
 for await(const line of streamLines(body)){
  if(!line.startsWith("data:"))continue;
  const data=line.slice(5).trim();
  if(data==="[DONE]"){completed=true;break;}
  const event=JSON.parse(data) as {response?:unknown;error?:unknown;success?:boolean};
  if(event.error||event.success===false)throw new Error("provider_stream_failed");
  if(typeof event.response==="string"){
   text+=event.response;
   if(text.length>64000)throw new Error("provider_stream_too_large");
   onDelta(event.response);
  }
 }
 if(!completed||!text.trim())throw new Error("provider_stream_incomplete");
 return text.trim();
}
