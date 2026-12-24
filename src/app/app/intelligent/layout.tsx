import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { IntelligentNavigation } from "./navigation";
export default async function Layout({children}:{children:ReactNode}) {
 if(!isSupabaseConfigured()) redirect("/login?error=configuration");
 const supabase=await createClient();
 if(!await getAuthenticatedUser(supabase)) redirect("/login?error=session&next=%2Fapp%2Fintelligent");
 const {data,error}=await supabase.from("intelligent_conversations").select("id,title").order("updated_at",{ascending:false}).limit(100);
 return <IntelligentNavigation conversations={data??[]} historyUnavailable={Boolean(error)}>{children}</IntelligentNavigation>;
}
