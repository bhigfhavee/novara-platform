import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { IntelligentMessageComposer } from "./message-composer";

type PageProps = {
  params: Promise<{ conversationId: string }>;
};

function renderInlineMarkdown(value: string): React.ReactNode[] {
  const tokenPattern = /(\\*\\*[^*]+\\*\\*|(?<!\\*)\\*[^*\\n]+\\*(?!\\*)|`[^`\\n]+`)/g;
  return value.split(tokenPattern).filter(Boolean).map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={index}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      return <em key={index}>{token.slice(1, -1)}</em>;
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return <code key={index}>{token.slice(1, -1)}</code>;
    }
    return <React.Fragment key={index}>{token}</React.Fragment>;
  });
}

function renderMessageMarkdown(content: string): React.ReactNode {
  const lines = content.replace(/\\r\\n?/g, "\\n").split("\\n");
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let ordered: string[] = [];
  let unordered: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${blocks.length}`}>{paragraph.map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{renderInlineMarkdown(line)}</React.Fragment>)}</p>);
      paragraph = [];
    }
  };
  const flushLists = () => {
    if (ordered.length) {
      blocks.push(<ol key={`ol-${blocks.length}`}>{ordered.map((item, index) => <li key={index}>{renderInlineMarkdown(item)}</li>)}</ol>);
      ordered = [];
    }
    if (unordered.length) {
      blocks.push(<ul key={`ul-${blocks.length}`}>{unordered.map((item, index) => <li key={index}>{renderInlineMarkdown(item)}</li>)}</ul>);
      unordered = [];
    }
  };

  for (const line of lines) {
    const numbered = line.match(/^\\s*\\d+[.)]\\s+(.+)$/);
    const bulleted = line.match(/^\\s*[-*+]\\s+(.+)$/);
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

  params: Promise<{ conversationId: string }>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function IntelligentConversationPage({ params }: PageProps) {
  const { conversationId } = await params;
  if (!UUID_PATTERN.test(conversationId)) notFound();

  const supabase = await createClient();
  const { data: conversation, error } = await supabase
    .from("intelligent_conversations")
    .select("id, title, created_at, updated_at")
    .eq("id", conversationId)
    .maybeSingle();

  // RLS deliberately makes a non-owned conversation indistinguishable from a missing one.
  if (error || !conversation) notFound();

  const { data: messages, error: messagesError } = await supabase
    .from("intelligent_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(100);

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

  return (
    <div className="dashboard-content intelligent-page">
      <div className="breadcrumb">
        <Link href="/app/intelligent">NOVARA Intelligent</Link>
        <span aria-hidden="true"> / </span>
        <span>Conversation</span>
      </div>
      <header className="page-heading intelligent-heading">
        <div>
          <p className="eyebrow">PRIVATE CONVERSATION</p>
          <h1>{conversation.title}</h1>
          <p className="page-description">
            Created {new Date(conversation.created_at).toLocaleDateString()}.
            Conversation history is visible only to its owner.
          </p>
        </div>
        <Link className="secondary-button" href="/app/intelligent">All conversations</Link>
      </header>

      <section className="intelligent-thread" aria-label="Conversation history">
        {messages?.length ? messages.map((message) => (
          <article className={`intelligent-message intelligent-message-${message.role}`} key={message.id}>
            <p className="eyebrow">{message.role === "user" ? "YOU" : "NOVARA INTELLIGENT"}</p>
            <div className="intelligent-message-content">{renderMessageMarkdown(message.content)}</div>
          </article>
        )) : (
          <p className="intelligent-empty">This conversation is empty. Start a message when generation is enabled.</p>
        )}
      </section>

      <IntelligentMessageComposer conversationId={conversationId} enabled={generationEnabled} />
    </div>
  );
}
