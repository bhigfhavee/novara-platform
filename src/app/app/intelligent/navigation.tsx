"use client";
import { BrandLockup } from "@/components/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState,type ReactNode } from "react";
import { createIntelligentConversation } from "./actions";
export function IntelligentNavigation({children,conversations,historyUnavailable}:{children:ReactNode;conversations:{id:string;title:string}[];historyUnavailable:boolean}) {
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState("");
 const path=usePathname();
 const matches=conversations.filter(c=>c.title.toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="ni-shell">
 <header className="ni-top"><button type="button" className="ni-icon" aria-label="Toggle conversation navigation" aria-expanded={open} aria-controls="ni-nav" onClick={()=>setOpen(!open)}>☰</button><Link href="/app/intelligent" aria-label="Noxaya home"><BrandLockup product="noxaya" /></Link><Link className="ni-icon" href="/account" aria-label="Account">◎</Link></header>
 <div className="ni-body">
 {open && <aside id="ni-nav" className="ni-nav" aria-label="Conversation navigation"><form action={createIntelligentConversation}><button className="primary-button" type="submit" disabled={historyUnavailable}>New chat</button></form><label htmlFor="ni-search">Search recent chats</label><input id="ni-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search titles"/><p className="eyebrow">RECENT CHATS</p>{historyUnavailable?<p>History unavailable</p>:matches.length?matches.map(c=><Link key={c.id} aria-current={path==="/app/intelligent/"+c.id?"page":undefined} onClick={()=>setOpen(false)} href={"/app/intelligent/"+c.id}>{c.title}</Link>):<p>No matching chats</p>}<div className="ni-nav-footer"><Link href="/app/settings">Settings</Link><Link href="/account">Account</Link><Link href="/home">Back to NOVARA Hub</Link></div></aside>}
 <div className="ni-content">{children}</div></div></div>;
}
