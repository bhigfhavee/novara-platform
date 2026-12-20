"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import styles from "./intelligent.module.css";

type Props = {
  children: ReactNode;
  accountLabel: string;
};

export function IntelligentProductShell({ children, accountLabel }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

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
          <span aria-hidden="true">＋</span>
          <span>New chat</span>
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
            <Link href="/intelligent#intelligent-start-prompt" onClick={() => setMenuOpen(false)}><span aria-hidden="true">＋</span> New chat</Link>\n            <Link href="/intelligent#intelligent-chat-search" onClick={() => setMenuOpen(false)}><span aria-hidden="true">⌕</span> Search chats</Link>\n            <Link href="/intelligent#chat-history" onClick={() => setMenuOpen(false)}><span aria-hidden="true">◷</span> Chat history</Link>
            <Link href="/home" onClick={() => setMenuOpen(false)}><span aria-hidden="true">↗</span> Back to NOVARA Hub</Link>
          </nav>
          <div className={styles.drawerAccount}>
            <span>ACCOUNT</span>
            <p>{accountLabel}</p>
          </div>
        </aside>
      ) : null}

      <main className={styles.main}>{children}</main>
    </div>
  );
}
