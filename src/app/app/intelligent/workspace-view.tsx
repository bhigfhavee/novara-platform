import { BrandSymbol } from "@/components/brand";
import Link from "next/link";
import { createIntelligentConversation } from "./actions";

type Props = { conversations: { id: string; title: string; updated_at: string }[]; storageReady: boolean; error?: string };

export function IntelligentWorkspace({ conversations, storageReady, error }: Props) {
  return (
    <section className="ni-welcome">
      <div>
        <BrandSymbol product="noxaya" />
        <h1>How can I help you today?</h1>
        <p>Think, write, learn and solve problems with Noxaya.</p>
        {!storageReady ? <p role="alert">Chats are temporarily unavailable. Please try again later.</p> : error ? <p role="alert">{error === "title" ? "Use a title of 120 characters or fewer." : error === "rename" ? "Unable to rename that chat." : "Unable to create a chat. Please try again."}</p> : null}
      </div>
      <form action={createIntelligentConversation}>
        <button className="primary-button" disabled={!storageReady} type="submit">Start a new chat</button>
      </form>
      {storageReady && conversations.length > 0 ? <section aria-label="Recent chats" className="ni-recent"><h2>Recent chats</h2><ul className="intelligent-conversation-list">{conversations.slice(0, 3).map(chat => <li key={chat.id}><Link href={`/app/intelligent/${chat.id}`}>{chat.title}</Link></li>)}</ul></section> : null}
    </section>
  );
}
