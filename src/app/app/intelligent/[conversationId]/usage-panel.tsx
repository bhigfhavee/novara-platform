"use client";
import {useCallback,useEffect,useRef,useState} from "react";
type Personal={requestsRemaining:number;requestsLimit:number;inputRemaining:number;inputLimit:number;outputRemaining:number;outputLimit:number;active:number;uncertain:number;windowSeconds:number;nextCommittedRecovery:string|null;nextReservationExpiry:string|null};
type Snapshot={asOf:string;personal:Personal|null;search:{remaining:number;limit:number;nextRecovery:string|null}};
function time(value:string|null){return value?new Date(value).toLocaleString():"None scheduled";}
export function UsagePanel(){
 const [data,setData]=useState<Snapshot|null>(null);
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 const panelRef=useRef<HTMLDetailsElement>(null);
 const pending=useRef(false);
 const refresh=useCallback(async()=>{
  if(pending.current)return;
  pending.current=true;
  setBusy(true);setError(false);
  try{const r=await fetch("/api/app/intelligent/usage",{cache:"no-store"});if(!r.ok)throw Error();setData(await r.json() as Snapshot);}
  catch{setError(true);setData(null);}finally{pending.current=false;setBusy(false);}
 },[]);
 useEffect(()=>{
  const update=()=>{if(panelRef.current?.open)void refresh();};
  window.addEventListener("novara:usage-changed",update);
  return ()=>window.removeEventListener("novara:usage-changed",update);
 },[refresh]);
 return <details ref={panelRef} onToggle={e=>{if(e.currentTarget.open&&!busy)void refresh();}}><summary>Usage allowance</summary><div style={{padding:"12px",border:"1px solid var(--line)",borderRadius:10}}>
 <button type="button" className="secondary-button" disabled={busy} onClick={()=>void refresh()}>{busy?"Loading…":"Refresh usage"}</button>
 {error&&<p role="status">Usage information is unavailable. Existing limits remain enforced.</p>}
 {data&&<><p>Snapshot: {time(data.asOf)}</p>{data.personal?<><p>AI requests: {data.personal.requestsRemaining} / {data.personal.requestsLimit} remaining</p><p>Input tokens: {data.personal.inputRemaining.toLocaleString()} / {data.personal.inputLimit.toLocaleString()} remaining</p><p>Output tokens: {data.personal.outputRemaining.toLocaleString()} / {data.personal.outputLimit.toLocaleString()} remaining</p><p>Active or held requests: {data.personal.active} ({data.personal.uncertain} awaiting reconciliation)</p><p>Next committed usage ages out: {time(data.personal.nextCommittedRecovery)}</p><p>Next active reservation expiry: {time(data.personal.nextReservationExpiry)}</p></>:<p>No active personal AI policy.</p>}<p>Internet searches: {data.search.remaining} / {data.search.limit} remaining</p><p>Next search allowance recovery: {time(data.search.nextRecovery)}</p><small>Rolling windows, not a full daily reset. Workspace, provider, platform and per-request limits may further restrict availability. Held requests may require reconciliation. When provider usage is unavailable, conservative reserved amounts are counted.</small></>}
 </div></details>;
}
