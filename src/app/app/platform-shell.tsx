"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
export function PlatformShell({sidebar,children}:{sidebar:ReactNode;children:ReactNode}) {
 const path=usePathname();
 if(path==="/app/intelligent" || path.startsWith("/app/intelligent/")) return <main className="product-main">{children}</main>;
 return <div className="platform-shell">{sidebar}<main className="platform-main">{children}</main></div>;
}
