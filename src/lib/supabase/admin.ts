import { isSupabaseEndpointAllowed } from "./environment";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * Creates a privileged Supabase client for trusted server-side operations only.
 *
 * This module depends on next/headers so Next.js rejects importing it into a
 * Client Component. Never return this client or its service-role key to a
 * browser-facing response.
 */
export async function createAdminClient() {
  // Enforce request/server context; this also prevents accidental client use.
  await headers();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Never fall back to a credential inherited from all Preview branches.
  const serviceRoleKey = process.env.VERCEL_ENV === "preview"
    ? process.env.NOVARA_PREVIEW_SUPABASE_SERVICE_ROLE_KEY
    : process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey || !isSupabaseEndpointAllowed(url)) {
    throw new Error("Supabase server administration is not configured.");
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
