/** Server-only guard; no environment values are returned to the browser. */
type Env = Record<string, string | undefined>;

function endpoint(raw?: string): URL | null {
  try {
    const url = new URL(raw ?? "");
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url;
  } catch { return null; }
}

function loopback(raw?: string): boolean {
  const url = endpoint(raw);
  return Boolean(url && ["http:", "https:"].includes(url.protocol)
    && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
}

function hostedRef(raw?: string): string | null {
  const url = endpoint(raw);
  if (!url || url.protocol !== "https:" || url.port) return null;
  return /^([a-z0-9]{20})\.supabase\.co$/.exec(url.hostname)?.[1] ?? null;
}

export function isSupabaseEndpointAllowed(env: Env = process.env): boolean {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return false;
  // A test command must always be unable to reach remote data even if someone
  // copied the production .env file into the working directory.
  if (env.NOVARA_ISOLATED_TEST === "1") return loopback(url);
  if (env.VERCEL_ENV === "preview") {
    const ref = hostedRef(url);
    const dev = env.NOVARA_PREVIEW_SUPABASE_REF;
    const prod = env.NOVARA_PRODUCTION_SUPABASE_REF;
    // Require both identities so merely copying the current shared preview
    // URL, or changing the public URL alone, cannot accidentally open it.
    return Boolean(ref && /^[a-z0-9]{20}$/.test(dev ?? "")
      && /^[a-z0-9]{20}$/.test(prod ?? "") && ref === dev && dev !== prod);
  }
  if (env.NODE_ENV === "development" && !env.VERCEL_ENV) return loopback(url);
  // Preserve existing non-preview production behavior; this patch does not
  // make or authorize any production configuration change.
  return true;
}
