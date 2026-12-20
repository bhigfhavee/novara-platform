import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { IntelligentNavigation } from "./navigation";
export default async function Layout({children}:{children:ReactNode}) {
 const supabase=await createClient();
 const {data,error}=await supabase.from("intelligent_conversations").select("id,title").order("updated_at",{ascending:false}).limit(100);
 return <IntelligentNavigation conversations={data??[]} historyUnavailable={Boolean(error)}>{children}</IntelligentNavigation>;
}
