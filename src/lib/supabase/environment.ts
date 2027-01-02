type Env = Record<string, string | undefined>;
type Target = "local" | "preview" | "production";

// Treat a missing Vercel marker (including next start) as local only.
// Tests and development must never inherit a hosted deployment's authority.
function target(env: Env): Target | null {
  const { NODE_ENV: node, VERCEL_ENV: platform, NOVARA_ISOLATED_TEST: flag } = env;
  if (flag !== undefined && flag !== "0" && flag !== "1") return null;
  if (node !== undefined && !["test", "development", "production"].includes(node)) return null;
  if (platform === undefined || platform === "development") return "local";
  if (flag === "1" || node === "test" || node === "development") return null;
  if (platform === "production" || platform === "preview") return platform;
  return null;
}

const localApi = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\]):54321\/?$/;
const project = /^[a-z0-9]{20}$/;

// Check the exact value that will be passed to the SDK. Next can inline a
// NEXT_PUBLIC_* access while a dynamic lookup sees the runtime environment.
export function isSupabaseEndpointAllowed(url: string | undefined, env: Env = process.env): boolean {
  if (!url) return false;
  switch (target(env)) {
    case "local": return localApi.test(url);
    case "production": return true;
    case "preview": {
      const dev = env.NOVARA_PREVIEW_SUPABASE_REF;
      const prod = env.NOVARA_PRODUCTION_SUPABASE_REF;
      if (!dev || !prod || !project.test(dev) || !project.test(prod) || dev === prod) return false;
      const origin = `https://${dev}.supabase.co`;
      return url === origin || url === origin + "/";
    }
    default: return false;
  }
}

// The caller separately checks the URL syntax and rejects non-root paths.
export function isAuthOriginAllowed(origin: string, env: Env = process.env): boolean {
  switch (target(env)) {
    case "local": return origin === "http://localhost:3000";
    case "production": return true;
    case "preview":
      return [env.VERCEL_BRANCH_URL, env.VERCEL_URL].some(host => host && origin === `https://${host}`);
    default: return false;
  }
}
