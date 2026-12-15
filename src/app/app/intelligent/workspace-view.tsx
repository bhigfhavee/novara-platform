import Link from "next/link";
import { createIntelligentConversation } from "./actions";

type Conversation = {
  id: string;
  title: string;
  updated_at: string;
};

type Props = {
  conversations: Conversation[];
  storageReady: boolean;
  error?: string;
};

export function IntelligentWorkspace({ conversations, storageReady, error }: Props) {
  return (
    <div className="dashboard-content intelligent-page">
      <div className="breadcrumb">
        <Link href="/app">NOVARA Hub</Link>
        <span aria-hidden="true"> / </span>
        <span>NOVARA Intelligent</span>
      </div>

      <header className="page-heading intelligent-heading">
        <div>
          <p className="eyebrow">NOVARA APPLICATION</p>
          <h1>NOVARA Intelligent</h1>
          <p className="page-description">
            A focused workspace for research, reasoning, creation, and everyday problem solving.
          </p>
        </div>
        <span className="intelligent-status" role="status">
          {storageReady ? "Private workspace" : "Storage setup pending"}
        </span>
      </header>

      {error === "storage" && (
        <p className="form-message" role="alert">
          Conversation storage is not available yet. The database migration must be reviewed and applied first.
        </p>
      )}
      {error === "title" && (
        <p className="form-message" role="alert">Conversation titles must be 120 characters or fewer.</p>
      )}

      <section className="intelligent-connection" aria-labelledby="connection-title">
        <div className="intelligent-connection-mark" aria-hidden="true">NI</div>
        <div>
          <p className="eyebrow">PRIVATE DEVELOPMENT</p>
          <h2 id="connection-title">A private place to develop your thinking.</h2>
          <p>
            Conversations are designed to be private to your account. AI generation remains disabled
            until provider configuration, privacy review, and enforceable usage safeguards are ready.
          </p>
        </div>
      </section>

      <section className="intelligent-conversations" aria-labelledby="conversations-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2 id="conversations-title">Recent conversations</h2>
          </div>
          <span className="section-copy">{conversations.length} saved</span>
        </div>

        {storageReady ? (
          <>
            <form action={createIntelligentConversation} className="intelligent-create-form">
              <label htmlFor="conversation-title">Start a conversation</label>
              <div className="intelligent-create-row">
                <input id="conversation-title" name="title" maxLength={120} placeholder="Give this conversation a title" />
                <button className="primary-button" type="submit">Create conversation</button>
              </div>
            </form>
            {conversations.length ? (
              <ul className="intelligent-conversation-list">
                {conversations.map((conversation) => (
                  <li key={conversation.id}>
                    <Link href={`/app/intelligent/${conversation.id}`}>
                      <span>{conversation.title}</span>
                      <time dateTime={conversation.updated_at}>
                        {new Date(conversation.updated_at).toLocaleDateString()}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="intelligent-empty">Your conversations will appear here. Start with a new one above.</p>
            )}
          </>
        ) : (
          <p className="intelligent-empty">
            Conversation storage is awaiting database review and migration approval.
          </p>
        )}
      </section>

      <section className="intelligent-next" aria-labelledby="next-title">
        <p className="eyebrow">AI GENERATION STATUS</p>
        <h2 id="next-title">Not enabled yet</h2>
        <p>
          The provider adapter exists, but live requests are intentionally unavailable until durable
          quotas, rate limits, spend controls, and privacy terms are validated.
        </p>
      </section>
    </div>
  );
}
