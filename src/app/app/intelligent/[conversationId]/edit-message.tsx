"use client";
import {useRef,useState} from "react";
import type { SearchMode } from "@/lib/ai/web-search";
import {useRouter} from "next/navigation";
export function EditMessage({conversationId,messageId,prompt}:{conversationId:string;messageId:string;prompt:string}) {
 const router=useRouter();
 const key=useRef<string|null>(null);
 const busy=useRef(false);
 const [searchMode,setSearchMode]=useState<SearchMode>("off");
 const [draft,setDraft]=useState(prompt);
 const [open,setOpen]=useState(false);
 const [submitted,setSubmitted]=useState(false);
 const [sending,setSending]=useState(false);
 const [done,setDone]=useState(false);
 const [status,setStatus]=useState("");
 async function resubmit(){
  if(busy.current||done||!draft.trim()||draft.trim()===prompt)return;
  busy.current=true;setSending(true);setStatus("");
  key.current ??= crypto.randomUUID();
  setSubmitted(true);
  try{
   const response=await fetch("/api/app/intelligent/conversations/"+conversationId+"/messages",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key.current},body:JSON.stringify({prompt:draft.trim(),editMessageId:messageId,searchMode})});
   if(response.status===200){setDone(true);router.refresh();return;}
   if(response.status===400){const body=await response.json().catch(()=>({}));if(body.error==="search_query_sensitive"){setSubmitted(false);key.current=null;setStatus("Search not sent: remove private details or turn search off.");return;}}
   if(response.status===429){setStatus("Usage limit reached.");return;}
   if(response.status===202){setStatus("Request in progress. Retry safely with the same key.");return;}
   setStatus("Unable to resubmit safely. Refresh the chat before trying again.");
  }catch{setStatus("Connection interrupted. Retry to reuse the same request key.");}
  finally{busy.current=false;setSending(false);}
 }
 return <div><button type="button" className="secondary-button" disabled={sending||done} onClick={()=>setOpen(!open)}>{open?"Close editor":"Edit"}</button>{open&&<div><p>The revised question and answer will be added to this chat. Previous messages remain unchanged.</p><label className="composer-search">Web search <select value={searchMode} disabled={sending||done||submitted} onChange={e=>setSearchMode(e.target.value as SearchMode)}><option value="off">Off</option><option value="on">On</option><option value="auto">Automatic</option></select></label><p className="composer-search-note">Search may send the question to the search provider.</p><textarea aria-label="Edit message" value={draft} maxLength={12000} disabled={sending||done||submitted} onChange={e=>setDraft(e.target.value)}/><button type="button" className="primary-button" disabled={sending||done||!draft.trim()||draft.trim()===prompt} onClick={resubmit}>{sending?"Sending…":"Resubmit"}</button></div>}{status&&<p role="status">{status}</p>}</div>;
}
