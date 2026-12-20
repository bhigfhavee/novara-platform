import Link from "next/link";
import { IntelligentStartComposer } from "@/app/intelligent/intelligent-start-composer";

type Conversation = {
  id: string;
  title: string;
  updated_at: string;
};

type Props = {
  conversations: Conversation[];
  storageReady: boolean;
  error?: string;
  searchQuery?: string;
};

export function IntelligentWorkspace({ conversations, storageReady, error, searchQuery = "" }: Props) {
  return (
    <div className="dashboard-content intelligent-page">
      <div className="breadcrumb">
        <span>NOVARA INTELLIGENT</span>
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

      <section className="intelligent-start" id="intelligent-start" aria-labelledby="intelligent-start-title">
        <p className="eyebrow">YOUR AI WORKSPACE</p>
        <h1 id="intelligent-start-title">What's on your mind?</h1>
        <p className="page-description">Ask a question, explore an idea, or get help with a task.</p>
        {storageReady ? <IntelligentStartComposer /> : (
          <p className="intelligent-empty">Conversation storage is not available. Please try again later.</p>
        )}
      </section>

      <section className="intelligent-conversations" id="chat-history" aria-labelledby="conversations-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2 id="conversations-title">Chat history</h2>
          </div>
          <span className="section-copy">{conversations.length} saved</span>
        </div>
        <form action="/intelligent" method="get" className="intelligent-search-form">
          <label className="visually-hidden" htmlFor="intelligent-chat-search">Search chat history</label>
          <input id="intelligent-chat-search" type="search" name="search" defaultValue={searchQuery} placeholder="Search your chats..." />
          <button className="secondary-button" type="submit">Search</button>
        </form>
        {conversations.length ? (
          <ul className="intelligent-conversation-list">
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <Link href={`/intelligent/${conversation.id}`}>
                  <span>{conversation.title}</span>
                  <time dateTime={conversation.updated_at}>
                    {new Date(conversation.updated_at).toLocaleDateString()}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="intelligent-empty">{searchQuery ? "No chats match that search." : "Your chat history will appear here."}</p>
        )}
      </section>
    </div>
  );
}
