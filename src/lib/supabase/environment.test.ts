import { describe, expect, it } from "vitest";
import { isSupabaseEndpointAllowed as allowed } from "./environment";

const dev = "aaaaaaaaaaaaaaaaaaaa";
const prod = "bbbbbbbbbbbbbbbbbbbb";
const preview = { VERCEL_ENV: "preview", NOVARA_PREVIEW_SUPABASE_REF: dev, NOVARA_PRODUCTION_SUPABASE_REF: prod };
const url = (ref: string) => `https://${ref}.supabase.co`;

describe("isolated Supabase environments", () => {
  it("requires an explicitly separate approved preview project", () => {
    expect(allowed({ ...preview, NEXT_PUBLIC_SUPABASE_URL: url(dev) })).toBe(true);
    expect(allowed({ ...preview, NEXT_PUBLIC_SUPABASE_URL: url(prod) })).toBe(false);
    expect(allowed({ ...preview, NEXT_PUBLIC_SUPABASE_URL: url(prod), NOVARA_PREVIEW_SUPABASE_REF: prod })).toBe(false);
    expect(allowed({ VERCEL_ENV: "preview", NEXT_PUBLIC_SUPABASE_URL: url(dev) })).toBe(false);
    expect(allowed({ ...preview, NEXT_PUBLIC_SUPABASE_URL: url(dev), NOVARA_PRODUCTION_SUPABASE_REF: "" })).toBe(false);
  });
  it("rejects URLs hiding a different destination or configuration", () => {
    for (const bad of [url(dev)+".example.invalid", "http://"+dev+".supabase.co", url(dev)+":444", url(dev)+"/rest/v1", url(dev)+"?x=1", "https://user@"+dev+".supabase.co", "https://custom.example.invalid"]) {
      expect(allowed({ ...preview, NEXT_PUBLIC_SUPABASE_URL: bad })).toBe(false);
    }
  });
  it("keeps isolated tests and ordinary local development loopback-only", () => {
    for (const local of ["http://127.0.0.1:54321", "http://localhost:54321", "http://[::1]:54321"]) {
      expect(allowed({ NOVARA_ISOLATED_TEST: "1", NEXT_PUBLIC_SUPABASE_URL: local })).toBe(true);
      expect(allowed({ NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: local })).toBe(true);
    }
    for (const remote of [url(dev), url(prod), "http://127.0.0.1.example.invalid:54321", "http://localhost@remote.example.invalid"]) {
      expect(allowed({ NOVARA_ISOLATED_TEST: "1", NEXT_PUBLIC_SUPABASE_URL: remote })).toBe(false);
      expect(allowed({ NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: remote })).toBe(false);
    }
  });
  it("retains production behavior unless an isolated test is explicitly requested", () => {
    expect(allowed({ VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: url(prod) })).toBe(true);
    expect(allowed({ VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: url(prod), NOVARA_ISOLATED_TEST:"1" })).toBe(false);
    expect(allowed({})).toBe(false);
  });
});
