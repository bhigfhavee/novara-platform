"use client";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
export function RegenerateMessage({conversationId,messageId,prompt}:{conversationId:string;messageId:string;prompt:string}) {
 const router=useRouter();
 const key=useRef<string|null>(null);
 const busy=useRef(false);
 const [sending,setSending]=useState(false);
 const [done,setDone]=useState(false);
 const [status,setStatus]=useState("");
 async function regenerate(){
  if(busy.current||done)return;
  busy.current=true;setSending(true);setStatus("");
  key.current ??= crypto.randomUUID();
  try{
   const response=await fetch("/api/app/intelligent/conversations/"+conversationId+"/messages",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key.current},body:JSON.stringify({prompt,regenerateMessageId:messageId})});
   if(response.status===200){setDone(true);router.refresh();return;}
   if(response.status===429){setStatus("Usage limit reached.");return;}
   if(response.status===202){setStatus("Request in progress. Retry safely with the same key.");return;}
   setStatus("Unable to regenerate safely. Refresh the chat before trying again.");
  }catch{setStatus("Connection interrupted. Retry to reuse the same request key.");}
  finally{busy.current=false;setSending(false);}
 }
 return <div><button type="button" className="secondary-button" disabled={sending||done} onClick={regenerate}>{sending?"Regenerating…":"Regenerate"}</button>{status&&<p role="status">{status}</p>}</div>;
}
