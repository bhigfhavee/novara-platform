import { UsagePanel } from "./usage-panel";
import { mathMarkup, codeMarkup, displayMathAt, inlineMath } from "@/lib/ai/rich-rendering";
import { splitDocumentPrompt } from "@/lib/ai/document-prompt";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { IntelligentMessageComposer } from "./message-composer";
import { EditMessage } from "./edit-message";
import { RegenerateMessage } from "./regenerate-message";
import { regenerationContext } from "@/lib/ai/regeneration";
import { CopyMessage } from "./copy-message";
import { renameIntelligentConversation, deleteIntelligentConversation } from "../actions";
import { CHAT_HISTORY_PAGE_SIZE, isMessageCursor, olderMessagesFilter, conversationHistoryPage } from "@/lib/ai/conversation-history";

type PageProps = {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<{ error?: string; before?: string | string[] }>;
};

function MathExpression({tex,display=false}:{tex:string;display?:boolean}){
 const html=mathMarkup(tex,display);
 return html===null?<code>{tex}</code>:<span style={display?{display:"block",overflowX:"auto",maxWidth:"100%"}:undefined} dangerouslySetInnerHTML={{__html:html}}/>;
}
function HighlightedCode({code,language}:{code:string;language:string}){
 const html=codeMarkup(code,language);
 return html===null?<code>{code}</code>:<code className="hljs" dangerouslySetInnerHTML={{__html:html}}/>;
}
function renderInlineMarkdown(value: string, sources: (URL | null)[] = []): ReactNode[] {
  const tokenPattern = /((?<![\w$])\$(?![$\s])[^$\n]+?(?<!\s)\$(?![\w$])|\\\([^\n]+?\\\)|`[^`\n]+`|\[Source \d+\]|\*\*[^*]+\*\*|(?<!\*)\*[^*\n]+\*(?!\*))/g;
  return value.split(tokenPattern).filter(Boolean).map((token, index) => {
    if(token.startsWith("`") && token.endsWith("`")) return <code key={index}>{token.slice(1,-1)}</code>;
    const tex=inlineMath(token);
    if(tex!==null)return <MathExpression key={index} tex={tex}/>;
    const citation = token.match(/^\[Source (\d+)\]$/);
    if (citation) {
      const url = sources[Number(citation[1])-1];
      return url ? <a key={index} href={url.href} target="_blank" rel="noopener noreferrer" aria-label={`Source ${citation[1]}: ${url.hostname}`}>[{citation[1]}]</a> : <Fragment key={index}>{token}</Fragment>;
    }
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={index}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      return <em key={index}>{token.slice(1, -1)}</em>;
    }
    return <Fragment key={index}>{token.split(/(https:\/\/[^\s<>]+)/g).map((part,i) => { try { const url = new URL(part); if (url.protocol === "https:" && !url.username && !url.password) return <a key={i} href={url.href} target="_blank" rel="noopener noreferrer">{part}</a>; } catch { /* plain text */ } return <Fragment key={i}>{part}</Fragment>; })}</Fragment>;
  });
}

function renderUserMessage(content:string):ReactNode {
 const attachment=splitDocumentPrompt(content);
 if(!attachment)return renderMessageMarkdown(content);
 return <>{renderMessageMarkdown(attachment.question)}<details className="ni-source-list"><summary>Attached document: {attachment.name}</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxHeight:"16rem",overflowY:"auto"}}>{attachment.document}</pre></details></>;
}
function renderAssistantMessage(content: string): ReactNode {
  const marker = "\nSources retrieved:\n";
  const position = content.lastIndexOf(marker);
  if (position < 0) return renderMessageMarkdown(content);
  const sources = content.slice(position + marker.length).trim().split("\n").map(line => {
    const match = line.match(/^\d+\.\s+(https:\/\/[^\s<>]+)$/);
    if (!match) return null;
    try { const url = new URL(match[1]); return url.username || url.password ? null : url; } catch { return null; }
  });
  if (!sources.length || sources.some(url => !url)) return renderMessageMarkdown(content);
  const body = content.slice(0,position).split(marker)[0].trim();
  return <>{renderMessageMarkdown(body, sources)}<section className="ni-source-list" aria-label="Retrieved sources"><strong>Sources</strong><ol>{sources.map((url,i)=>url && <li key={i}><a href={url.href} target="_blank" rel="noopener noreferrer">[{i+1}] {url.hostname.replace(/^www\./,"")}</a></li>)}</ol></section></>;
}

function renderMessageMarkdown(content: string, sources: (URL | null)[] = []): ReactNode {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let ordered: string[] = [];
  let unordered: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={"p" + blocks.length}>{paragraph.map((line, index) => <Fragment key={index}>{index > 0 && <br />}{renderInlineMarkdown(line, sources)}</Fragment>)}</p>);
      paragraph = [];
    }
  };
  const flushLists = () => {
    if (ordered.length) {
      blocks.push(<ol key={"ol" + blocks.length}>{ordered.map((item, index) => <li key={index}>{renderInlineMarkdown(item, sources)}</li>)}</ol>);
      ordered = [];
    }
    if (unordered.length) {
      blocks.push(<ul key={"ul" + blocks.length}>{unordered.map((item, index) => <li key={index}>{renderInlineMarkdown(item, sources)}</li>)}</ul>);
      unordered = [];
    }
  };

  const cells=(line:string)=>line.trim().replace(/^\|/,"").replace(/\|$/,"").split("|").map(cell=>cell.trim());
  for (let i=0;i<lines.length;i++) {
    const line=lines[i];
    const fence=line.match(/^\s*(`{3,}|~{3,})([a-zA-Z0-9_+.#-]{0,32})\s*$/);
    if(fence){
      flushParagraph();flushLists();
      const body:string[]=[];
      let j=i+1;
      for(;j<lines.length;j++){
        const candidate=lines[j].trim();
        if(candidate.length>=fence[1].length && [...candidate].every(ch=>ch===fence[1][0]))break;
        body.push(lines[j]);
      }
      const code=body.join("\n");
      blocks.push(<section key={"code"+blocks.length} className="ni-code-block"><div><strong>{fence[2]||"Code"}</strong><CopyMessage content={code}/></div><pre style={{overflowX:"auto",maxWidth:"100%",whiteSpace:"pre",background:"#161b22",color:"#e6edf3",padding:"12px",borderRadius:"8px"}}><HighlightedCode code={code} language={fence[2]}/></pre></section>);
      i=j;continue;
    }
    const equation=displayMathAt(lines,i);
    if(equation){flushParagraph();flushLists();blocks.push(<MathExpression key={"math"+blocks.length} tex={equation.tex} display/>);i=equation.endIndex;continue;}
    if(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)){flushParagraph();flushLists();blocks.push(<hr key={"hr"+blocks.length}/>);continue;}
    const heading=line.match(/^\s*(#{1,6})\s+(.+)$/);
    if(heading){
      flushParagraph();flushLists();
      const Heading=(["h2","h3","h4","h5","h6","h6"] as const)[heading[1].length-1];
      blocks.push(<Heading key={"heading"+blocks.length}>{renderInlineMarkdown(heading[2],sources)}</Heading>);continue;
    }
    if(line.includes("|") && i+1<lines.length && lines[i+1].includes("|")){
      const headers=cells(line),separator=cells(lines[i+1]);
      if(headers.length>=2 && headers.length<=16 && separator.length===headers.length && separator.every(cell=>/^:?-{3,}:?$/.test(cell))){
        flushParagraph();flushLists();
        const rows:string[][]=[];
        let j=i+2;
        for(;j<lines.length&&lines[j].includes("|")&&lines[j].trim();j++){
          const row=cells(lines[j]);if(row.length!==headers.length)break;
          rows.push(row);
        }
        blocks.push(<div key={"table"+blocks.length} style={{overflowX:"auto",maxWidth:"100%"}}><table style={{minWidth:Math.max(360,headers.length*144),width:"max-content",borderCollapse:"collapse",tableLayout:"auto"}}><thead><tr>{headers.map((cell,k)=><th key={k} scope="col" style={{minWidth:144,maxWidth:320,padding:"8px 12px",overflowWrap:"normal"}}>{renderInlineMarkdown(cell,sources)}</th>)}</tr></thead><tbody>{rows.map((row,k)=><tr key={k}>{row.map((cell,l)=><td key={l} style={{minWidth:144,maxWidth:320,padding:"8px 12px",overflowWrap:"break-word"}}>{renderInlineMarkdown(cell,sources)}</td>)}</tr>)}</tbody></table></div>);
        i=j-1;continue;
      }
    }
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    const bulleted = line.match(/^\s*[-*+]\s+(.+)$/);
    if (numbered) {
      flushParagraph();
      if (unordered.length) flushLists();
      ordered.push(numbered[1]);
    } else if (bulleted) {
      flushParagraph();
      if (ordered.length) flushLists();
      unordered.push(bulleted[1]);
    } else if (!line.trim()) {
      flushParagraph();
      flushLists();
    } else {
      flushLists();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushLists();
  return blocks;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function IntelligentConversationPage({ params, searchParams }: PageProps) {
  const [{ conversationId }, query] = await Promise.all([params, searchParams]);
  if (!UUID_PATTERN.test(conversationId)) notFound();

  const supabase = await createClient();
  const { data: conversation, error } = await supabase
    .from("intelligent_conversations")
    .select("id, title, created_at, updated_at")
    .eq("id", conversationId)
    .maybeSingle();

  // RLS deliberately makes a non-owned conversation indistinguishable from a missing one.
  if (error || !conversation) notFound();

  const destination = `/app/intelligent/${conversationId}`;
  let filter: string | null = null;
  if (query.before !== undefined) {
    if (!isMessageCursor(query.before)) notFound();
    const { data: anchor, error: anchorError } = await supabase.from("intelligent_messages")
      .select("id, created_at")
      .eq("conversation_id", conversationId)
      .eq("id", query.before)
      .maybeSingle();
    // A cursor from another conversation cannot disclose or navigate its history.
    if (anchorError || !anchor) notFound();
    filter = olderMessagesFilter(anchor);
    if (!filter) notFound();
  }

  let historyQuery = supabase
    .from("intelligent_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId);
  if (filter) historyQuery = historyQuery.or(filter);
  const { data: messages, error: messagesError } = await historyQuery
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(CHAT_HISTORY_PAGE_SIZE + 1);

  if (messagesError) {
    return (
      <div className="dashboard-content intelligent-page">
        <p className="breadcrumb"><Link href="/app/intelligent">NOVARA Intelligent</Link></p>
        <h1>Conversation temporarily unavailable</h1>
        <p className="page-description">The conversation history could not be loaded. Please try again later.</p>
      </div>
    );
  }

  const providerId = process.env.NOVARA_AI_PROVIDER ?? "openai";
  const providerConfigured = providerId === "openai"
    ? Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL)
    : providerId === "cloudflare-workers-ai"
      ? Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID)
      : false;
  const generationEnabled = process.env.NOVARA_INTELLIGENT_GENERATION_ENABLED === "true"
    && providerConfigured
    && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  const { messages: recent, olderCursor } = conversationHistoryPage(messages ?? []);
  const latest = recent.at(-1);
  const regeneration = latest?.role === "assistant" ? regenerationContext(recent,latest.id) : null;
  return (
    <div className="ni-chat">
      <div className="ni-chat-heading"><h1 className="ni-chat-title">{conversation.title}</h1><details className="ni-chat-menu"><summary>Chat options</summary><form className="account-form" action={renameIntelligentConversation}><input type="hidden" name="conversationId" value={conversationId}/><label htmlFor="conversation-title">Rename chat</label><input id="conversation-title" name="title" defaultValue={conversation.title} maxLength={120} required/><button className="secondary-button" type="submit">Save name</button></form><form className="account-form" action={deleteIntelligentConversation}><input type="hidden" name="conversationId" value={conversationId}/><p>Delete this chat and its messages permanently. Usage records are retained.</p><label><input type="checkbox" name="confirmDelete" value="yes" required/> I confirm deletion</label><button className="secondary-button" type="submit">Delete chat</button></form></details></div>
      <UsagePanel />
      {query.error === "delete-active" ? <p role="alert">Generation is active or awaiting reconciliation. This chat cannot be deleted yet.</p> : query.error === "delete-failed" || query.error === "delete-confirmation" ? <p role="alert">Chat deletion was not completed.</p> : null}
      {query.error === "invalid-title" ? <p role="alert">Choose a title of 1–120 characters.</p> : query.error === "rename-failed" ? <p role="alert">Unable to rename this chat.</p> : null}
      {olderCursor || filter ? (
        <nav aria-label="Conversation history pages" className="ni-history-navigation">
          {olderCursor ? <Link className="secondary-button" href={`${destination}?before=${olderCursor}`}>Older messages</Link> : null}
          {filter ? <Link className="secondary-button" href={destination}>Back to latest messages</Link> : null}
        </nav>
      ) : null}

      <section className="intelligent-thread" aria-label="Conversation history">
        {recent.length ? recent.map((message) => (
          <article className={`intelligent-message intelligent-message-${message.role}`} key={message.id}>
            <span className="visually-hidden">{message.role === "user" ? "You" : "Assistant"}</span>
            <div className="intelligent-message-content">{message.role === "assistant" ? renderAssistantMessage(message.content) : renderUserMessage(message.content)}</div>
            {!filter && generationEnabled && message.role === "user" && recent.slice(-20).some(item=>item.id===message.id) ? <EditMessage conversationId={conversationId} messageId={message.id} prompt={message.content}/> : null}
            {message.role === "assistant" ? <CopyMessage content={message.content} /> : null}
            {!filter && generationEnabled && regeneration && message.id === latest?.id ? <RegenerateMessage key={message.id} conversationId={conversationId} messageId={message.id} prompt={regeneration.user.content}/> : null}
          </article>
        )) : (
          <p className="intelligent-empty">{filter ? "No earlier messages." : "How can I help you today?"}</p>
        )}
        {!filter && latest?.role === "user" ? <div className="ni-unanswered" role="status"><strong>No assistant response saved yet</strong>Generation may have failed or still be in progress. Check the usage allowance before starting another request. If the previous request is resolved, use Edit to resend your question.</div> : null}
        {!filter&&<div id="ni-live-thread" />}
      </section>

      {filter ? <p className="section-copy">You are viewing earlier messages. <Link href={destination}>Return to the latest messages</Link> to continue chatting.</p> : <IntelligentMessageComposer conversationId={conversationId} enabled={generationEnabled} />}
    </div>
  );
}
