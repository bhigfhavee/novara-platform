import { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type AuthenticatedUser = {
  id: string;
  email: string | null;
};

/**
 * Resolve the current server-side session.
 *
 * getClaims() is the fast JWT-verification path. If claims are unavailable or
 * verification reports an error, getUser() performs an authoritative Auth
 * server check and gives the SSR client another opportunity to refresh cookies.
 * A missing/invalid user always fails closed.
 */
export async function getAuthenticatedUser(
  supabase: ServerSupabaseClient,
): Promise<AuthenticatedUser | null> {
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (!error && typeof data?.claims?.sub === "string") {
      return {
        id: data.claims.sub,
        email: typeof data.claims.email === "string" ? data.claims.email : null,
      };
    }
  } catch {
    // Fall through to the authoritative user lookup.
  }

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? null };
  } catch {
    return null;
  }
}
