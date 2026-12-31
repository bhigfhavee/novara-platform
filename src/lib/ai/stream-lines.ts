export async function* streamLines(body: ReadableStream<Uint8Array>) {
 const reader=body.getReader();
 const decoder=new TextDecoder();
 let pending="";
 try {
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   pending+=decoder.decode(value,{stream:true});
   let newline:number;
   while((newline=pending.indexOf("\n"))>=0){
    if(newline>256000)throw new Error("stream_frame_too_large");
    yield pending.slice(0,newline).replace(/\r$/,"");
    pending=pending.slice(newline+1);
   }
   if(pending.length>256000)throw new Error("stream_frame_too_large");
  }
  pending+=decoder.decode();
  if(pending.length>256000)throw new Error("stream_frame_too_large");
  if(pending)yield pending.replace(/\r$/,"");
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export type StreamUsage={inputTokens?:number;outputTokens?:number;totalTokens?:number};
export function normalizeCloudflareUsage(value:unknown):StreamUsage|undefined{
 if(!value||typeof value!=="object")return undefined;
 const v=value as Record<string,unknown>;
 const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
 const input=v.input_tokens??v.prompt_tokens;
 const output=v.output_tokens??v.completion_tokens;
 const result:StreamUsage={};
 if(positive(input))result.inputTokens=input;
 if(positive(output))result.outputTokens=output;
 if(positive(v.total_tokens))result.totalTokens=v.total_tokens;
 return Object.keys(result).length?result:undefined;
}
export async function collectCloudflareStream(body:ReadableStream<Uint8Array>,onDelta:(text:string)=>void,onUsage?:(usage:StreamUsage)=>void){
 let text="";
 let completed=false;
 let usage:StreamUsage|undefined;
 for await(const line of streamLines(body)){
  if(!line.startsWith("data:"))continue;
  const data=line.slice(5).trim();
  if(data==="[DONE]"){completed=true;break;}
  if(!data)continue;
  const payload:unknown=JSON.parse(data);
  if(!payload||typeof payload!=="object"||Array.isArray(payload))throw new Error("provider_stream_invalid_frame");
  const event=payload as {response?:unknown;choices?:Array<{delta?:{content?:unknown}}> ;error?:unknown;success?:boolean;usage?:unknown};
  if(event.error||event.success===false)throw new Error("provider_stream_failed");
  const reported=normalizeCloudflareUsage(event.usage);
  if(reported)usage={...usage,...reported};
  const chunk=typeof event.response==="string" ? event.response : event.choices?.[0]?.delta?.content;
  if(typeof chunk==="string"){
   text+=chunk;
   if(text.length>64000)throw new Error("provider_stream_too_large");
   onDelta(chunk);
  }
 }
 if(!completed||!text.trim())throw new Error("provider_stream_incomplete");
 if(usage)onUsage?.(usage);
 return text.trim();
}
