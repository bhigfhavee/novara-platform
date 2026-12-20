import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { IntelligentMessageComposer } from "./message-composer";

type PageProps = {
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
  // The service-role key is an internal API dependency, not a browser-composer
  // eligibility signal. The API route performs the authoritative ledger check.
  const generationEnabled = process.env.NOVARA_INTELLIGENT_GENERATION_ENABLED === "true"
    && providerConfigured;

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
            <p>{message.content}</p>
          </article>
        )) : (
          <p className="intelligent-empty">This conversation is empty. Start a message when generation is enabled.</p>
        )}
      </section>

      <IntelligentMessageComposer conversationId={conversationId} enabled={generationEnabled} />
    </div>
  );
}
