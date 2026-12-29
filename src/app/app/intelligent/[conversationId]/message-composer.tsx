"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { composeDocumentPrompt } from "@/lib/ai/document-prompt";
import { extractDocumentText } from "@/lib/ai/document-extract";
import type { SearchMode } from "@/lib/ai/web-search";
import { streamLines } from "@/lib/ai/stream-lines";
import { readPendingRequest, writePendingRequest } from "@/lib/ai/pending-request";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

type Props = {
  conversationId: string;
  enabled: boolean;
  savedMessageIds: string[];
};

const ERROR_MESSAGES: Record<string, string> = {
  search_query_sensitive: "Web search was not sent because the question looks like it contains private contact details or credentials. Remove those details or turn web search off.",
  invalid_search_mode: "Choose a valid web search setting.",
  usage_limit_reached: "This request exceeds an allowance or a request is already running. Check usage or try a shorter message.",
  message_storage_unavailable: "The message could not be saved. The provider was not called; submit it again as a new request.",
  provider_rejected_request: "The provider rejected this request. You can submit it again as a new request.",
  provider_response_invalid: "The provider returned an invalid response. Check status before sending another request.",
  provider_response_exceeded_storage_limit: "The response exceeded the storage limit. Check status before sending another request.",
  provider_outcome_uncertain: "No reply confirmed. Refresh your chat before resending. The request will not repeat automatically.",
  response_persistence_uncertain: "We could not confirm the save. Refresh the chat to check for a reply.",
  request_awaiting_reconciliation: "No reply was confirmed. Check usage before starting a new request.",
  request_already_in_progress: "This request is already in progress. Refresh this conversation later.",
  request_deadline_elapsed: "The request deadline passed without a confirmed reply. Check again for a late reply or start a different request. A new request may use another allowance.",
  request_no_longer_retriable: "This request cannot be retried safely. Edit the message to create a new request.",
  completed_response_unavailable: "Usage was recorded but no assistant response could be recovered. Check your conversation and allowance before sending again.",
  idempotency_key_conflict: "The previous request could not be safely matched. Refresh the conversation before starting a new request.",
  generation_not_enabled: "AI generation is currently disabled.",
  preview_access_required: "AI access is limited to approved testers. If invited, verify your email and start a new personal chat.",
  provider_capacity_reached: "The shared assistant is busy or at its limit. Your message was not sent. Try again later.",
  provider_not_configured: "AI generation is temporarily unavailable. Please try again later.",
  generation_temporarily_unavailable: "Generation is temporarily unavailable. No new provider request was started.",
};

export function IntelligentMessageComposer({ conversationId, enabled, savedMessageIds }: Props) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [searchMode, setSearchMode] = useState<SearchMode>("auto");
  const [savedReply, setSavedReply] = useState<{id:string;content:string}|null>(null);
  const awaitingHistory = savedReply && !savedMessageIds.includes(savedReply.id);
  const inFlight = useRef(false);
  const [sending, setSending] = useState(false);
  const [attachment,setAttachment]=useState<{name:string;text:string}|null>(null);
  const [reading,setReading]=useState(false);
  const fileRef=useRef<HTMLInputElement>(null);
  const [streamTarget,setStreamTarget]=useState<HTMLElement|null>(null);
  const [partial,setPartial]=useState("");
  const [message, setMessage] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    // Read browser-only storage after hydration, never during server rendering.
    const restore=window.setTimeout(()=>{
      try {
        const key=readPendingRequest(sessionStorage,conversationId);
        if(key && !inFlight.current){
          setRequestKey(key);
          setCheckingStatus(true);
          setMessage("An earlier request may still be pending. Check status without resending its contents.");
        }
      } catch { /* Storage access may be blocked by the browser. */ }
    },0);
    return ()=>window.clearTimeout(restore);
  },[conversationId]);

  function rememberRequest(key:string|null) {
    setRequestKey(key);
    try { writePendingRequest(sessionStorage,conversationId,key); } catch {}
  }

  async function checkStatus() {
    if(!requestKey||inFlight.current)return;
    inFlight.current=true;setSending(true);setMessage("");
    try{
      const response=await fetch(`/api/app/intelligent/conversations/${conversationId}/messages`,{
        method:"GET",headers:{"Idempotency-Key":requestKey},cache:"no-store",
      });
      const body=await response.json().catch(()=>({})) as {status?:string;error?:string};
      if(response.ok&&body.status==="response_saved"){
        rememberRequest(null);setSubmittedPrompt(null);setPrompt("");setAttachment(null);
        setCheckingStatus(false);setMessage("Reply saved. Conversation refreshed.");router.refresh();
      }else{
        setMessage(body.error==="request_not_found"
          ? "No reservation was found yet. Check again before starting another message."
          : ERROR_MESSAGES[body.error??body.status??""]??"Status is temporarily unavailable. No new generation request was sent.");
      }
    }catch{setMessage("Status could not be checked. No new generation request was sent.");}
    finally{inFlight.current=false;setSending(false);window.dispatchEvent(new Event("novara:usage-changed"));}
  }

  function startNewMessage(){
    rememberRequest(null);setSubmittedPrompt(null);setCheckingStatus(false);setPrompt("");setAttachment(null);
    setMessage("Starting a new request will use the current allowance. An earlier request may still be pending.");
  }
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
  }, [prompt]);

  function updatePrompt(value: string) {
    setPrompt(value);
    if (!checkingStatus && submittedPrompt !== null && value !== submittedPrompt) {
      rememberRequest(null);
      setSubmittedPrompt(null);
      setMessage("");
      setCheckingStatus(false);
    }
  }

  async function attach(file:File|undefined){
    if(!file||sending||reading||requestKey)return;
    setReading(true);setMessage("");
    try{
      const text=await extractDocumentText(file);
      composeDocumentPrompt("Summarise this document.",file.name,text);
      setAttachment({name:file.name,text});
    }catch{setMessage("Select a readable TXT, PDF or DOCX file (up to 2 MB and 8,000 bytes extracted text). Scanned or encrypted PDFs are not supported.");}
    finally{setReading(false);if(fileRef.current)fileRef.current.value="";}
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checkingStatus && requestKey) { await checkStatus(); return; }
    if (!enabled || inFlight.current || sending || awaitingHistory || reading || (!prompt.trim()&&!attachment)) return;
    let currentPrompt=prompt.trim();
    try{if(attachment)currentPrompt=composeDocumentPrompt(currentPrompt||"Summarise this document.",attachment.name,attachment.text);}catch{setMessage("The document and question exceed the supported prompt size.");return;}

    inFlight.current = true;
    setSavedReply(null);
    const key = requestKey ?? crypto.randomUUID();
    rememberRequest(key);
    setSubmittedPrompt(prompt);
    setStreamTarget(document.getElementById("ni-live-thread"));
    setSending(true);
    setPartial("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/app/intelligent/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/x-ndjson",
            "Idempotency-Key": key,
          },
          body: JSON.stringify({ prompt: currentPrompt, searchMode }),
        },
      );
      type ResultBody={error?:string;status?:string;userMessageId?:string;message?:{id:string;content:string}};
      let body:ResultBody={};
      let status=response.status;
      if(response.headers.get("content-type")?.includes("application/x-ndjson") && response.body){
        let finished=false;
        for await(const line of streamLines(response.body)){
          if(!line.trim())continue;
          const event=JSON.parse(line) as {type:string;text?:string;status?:number;body?:ResultBody};
          if(event.type==="delta" && typeof event.text==="string"){const delta=event.text;setPartial(old=>old+delta);}
          if(event.type==="result"){finished=true;status=event.status??503;body=event.body??{};break;}
        }
        if(!finished)throw new Error("stream_interrupted");
      }else body=await response.json().catch(()=>({})) as ResultBody;

      if (status === 200 && typeof body.message?.id === "string" && typeof body.message.content === "string") {
        setSavedReply(body.message);
        setPrompt("");
        setAttachment(null);
        rememberRequest(null);
        setSubmittedPrompt(null);
        setMessage("");
        setCheckingStatus(false);
        router.refresh();
        return;
      }

      if (body.error === "search_query_sensitive" || body.error === "invalid_search_mode" || body.error === "provider_capacity_reached" || body.error === "preview_access_required" || body.error === "usage_limit_reached" || body.error === "provider_rejected_request" || body.error === "message_storage_unavailable") {
        rememberRequest(null);
        setSubmittedPrompt(null);
      }

      if (body.userMessageId) router.refresh();
      setCheckingStatus(Boolean(body.error === "provider_outcome_uncertain" || body.error === "provider_response_invalid" || body.error === "provider_response_exceeded_storage_limit" || body.error === "response_persistence_uncertain" || body.error === "request_awaiting_reconciliation" || body.error === "completed_response_unavailable" || body.status === "request_already_in_progress"));

      setMessage(
        ERROR_MESSAGES[body.error ?? body.status ?? ""] ??
        "The request could not be completed. The same request key has been retained to prevent duplicate provider calls.",
      );
    } catch {
      setCheckingStatus(true);
      setMessage("The connection was interrupted. Check status without changing the message to reuse the same request key.");
    } finally {
      window.dispatchEvent(new Event("novara:usage-changed"));
      inFlight.current = false;
      setSending(false);
      setPartial("");
    }
  }

  return (
    <section className="intelligent-composer" aria-label="Send a message">
      {sending && streamTarget && createPortal(<article className="intelligent-message intelligent-message-assistant" aria-label="Unsaved response preview"><small>Generating — not saved yet</small><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{partial||"Preparing response…"}</p></article>,streamTarget)}
      {awaitingHistory && streamTarget && createPortal(<article className="intelligent-message intelligent-message-assistant" aria-label="Saved response"><small>Reply saved — updating history</small><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{savedReply.content}</p></article>,streamTarget)}
      <form onSubmit={submit}>
        <input ref={fileRef} type="file" accept=".txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={e=>void attach(e.target.files?.[0])}/>

        {attachment&&<div><p>{attachment.name} — text will be saved in chat and sent to the AI provider.</p><button type="button" disabled={sending||Boolean(requestKey)} onClick={()=>setAttachment(null)}>Remove attachment</button></div>}
        <div className="composer-search"><label htmlFor="intelligent-search-mode">Web search</label><select id="intelligent-search-mode" value={searchMode} disabled={!enabled||sending||Boolean(requestKey)} onChange={event=>setSearchMode(event.target.value as SearchMode)}><option value="auto">Automatic</option><option value="on">On</option><option value="off">Off</option></select></div>
        <p className="composer-search-note">{searchMode === "off" ? "No live search for this message." : "When searching, your question is sent to the search provider. Avoid private details."}</p>
        <label className="visually-hidden" htmlFor="intelligent-message-input">Write a message</label>
        <div className="composer-input-row">
        <button type="button" className="secondary-button" aria-label="Attach document" title="Attach TXT, PDF or DOCX" disabled={!enabled||sending||reading||Boolean(requestKey)} onClick={()=>fileRef.current?.click()}>{reading?"…":<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5 12 20.5a5 5 0 0 1-7-7L15 3.5a3.5 3.5 0 0 1 5 5l-10 10a2 2 0 0 1-3-3l9-9"/></svg>}</button>
        <textarea
          ref={inputRef}
          id="intelligent-message-input"
          value={prompt}
          onChange={(event) => updatePrompt(event.target.value)}
          maxLength={12_000}
          rows={1}
          placeholder="Ask anything..."
          disabled={sending||checkingStatus}
        />
          <button className="primary-button" type="submit" disabled={sending || reading || Boolean(awaitingHistory) || (!(checkingStatus&&requestKey)&&(!enabled||(!prompt.trim()&&!attachment)))}>
            {sending ? (checkingStatus ? "Checking..." : "Sending...") : requestKey ? (checkingStatus ? "Check status" : "Retry") : "Send"}
          </button>
        </div>
        <p className="composer-disclaimer">{enabled ? "AI can make mistakes." : "AI service unavailable. Your message has not been sent."}</p>
      </form>
      {awaitingHistory && <div className="intelligent-composer-message" role="status">Reply saved. Waiting for conversation history. <button type="button" className="secondary-button" onClick={()=>router.refresh()}>Refresh history</button></div>}
      {message && <p className="intelligent-composer-message" role="status">{message}</p>}
      {checkingStatus&&requestKey&&<button type="button" className="secondary-button" disabled={sending} onClick={startNewMessage}>Start a different request</button>}
    </section>
  );
}
