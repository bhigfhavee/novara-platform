"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import styles from "./intelligent.module.css";

type Conversation = { id: string; title: string; updated_at: string };
type Props = { children: ReactNode; accountLabel: string; conversations: Conversation[] };

export function IntelligentProductShell({ children, accountLabel, conversations }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filteredConversations = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return term
      ? conversations.filter((item) => item.title.toLocaleLowerCase().includes(term))
      : conversations;
  }, [conversations, search]);

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button
          className={styles.menuButton}
          type="button"
          aria-label={menuOpen ? "Close NOVARA Intelligent menu" : "Open NOVARA Intelligent menu"}
          aria-expanded={menuOpen}
          aria-controls="intelligent-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span /><span /><span />
        </button>
        <Link className={styles.brand} href="/intelligent" aria-label="NOVARA Intelligent home">
          <span className={styles.brandMark}>N</span>
          <span className={styles.brandText}>NOVARA <strong>INTELLIGENT</strong></span>
        </Link>
        <Link className={styles.newChat} href="/intelligent#intelligent-start-prompt" aria-label="Start a new chat">
          <span aria-hidden="true">＋</span><span>New chat</span>
        </Link>
      </header>

      {menuOpen ? (
        <button className={styles.scrim} type="button" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} />
      ) : null}

      {menuOpen ? (
        <aside id="intelligent-navigation" className={styles.drawerOpen}>
          <div className={styles.drawerHeading}>
            <span className={styles.drawerBrand}>NOVARA INTELLIGENT</span>
            <button type="button" className={styles.closeButton} onClick={() => setMenuOpen(false)} aria-label="Close menu">×</button>
          </div>
          <nav className={styles.navigation} aria-label="NOVARA Intelligent navigation">
            <Link href="/intelligent#intelligent-start-prompt" onClick={() => setMenuOpen(false)}><span aria-hidden="true">＋</span> New chat</Link>
            <label className={styles.drawerSearch}>
              <span>Search chats</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find a conversation..."
                aria-label="Search recent conversations"
              />
            </label>
            <div className={styles.drawerHistory} aria-label="Recent conversations">
              <span className={styles.drawerSectionLabel}>RECENT CHATS</span>
              {filteredConversations.length ? filteredConversations.map((conversation) => (
                <Link key={conversation.id} href={`/intelligent/${conversation.id}`} onClick={() => setMenuOpen(false)}>
                  <span aria-hidden="true">◷</span>
                  <span className={styles.drawerConversationTitle}>{conversation.title}</span>
                </Link>
              )) : <p className={styles.drawerEmpty}>{search ? "No matching conversations." : "Your recent chats will appear here."}</p>}
              <Link href="/intelligent#chat-history" onClick={() => setMenuOpen(false)} className={styles.allHistoryLink}>View all chat history</Link>
            </div>
            <Link href="/home" onClick={() => setMenuOpen(false)}><span aria-hidden="true">↗</span> Back to NOVARA Hub</Link>
          </nav>
          <div className={styles.drawerAccount}>
            <span>ACCOUNT</span><p>{accountLabel}</p>
          </div>
        </aside>
      ) : null}

      <main className={styles.main}>{children}</main>
    </div>
  );
}
