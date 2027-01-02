import { describe, expect, it } from "vitest";
import { isAuthOriginAllowed, isSupabaseEndpointAllowed as allowed } from "./environment";

const dev = "aaaaaaaaaaaaaaaaaaaa";
const prod = "bbbbbbbbbbbbbbbbbbbb";
const preview = { VERCEL_ENV: "preview", NOVARA_PREVIEW_SUPABASE_REF: dev, NOVARA_PRODUCTION_SUPABASE_REF: prod };
const url = `https://${dev}.supabase.co`;
const remote = `https://${prod}.supabase.co`;
const local = "http://127.0.0.1:54321";

describe("isolated Supabase environments", () => {
  it("requires two distinct valid refs and checks the actual SDK argument", () => {
    expect(allowed(url, preview)).toBe(true);
    expect(allowed(url + "/", preview)).toBe(true);
    expect(allowed(remote, { ...preview, NEXT_PUBLIC_SUPABASE_URL: url })).toBe(false);
    for (const ref of [undefined, "", "short", dev]) {
      expect(allowed(url, { ...preview, NOVARA_PRODUCTION_SUPABASE_REF: ref })).toBe(false);
    }
    expect(allowed(url, { VERCEL_ENV: "preview" })).toBe(false);
    expect(allowed(url, { ...preview, NOVARA_PREVIEW_SUPABASE_REF: undefined })).toBe(false);
  });

  it("rejects noncanonical and local preview destinations", () => {
    for (const bad of [local, url+".invalid", url+":443", url+"/rest/v1", url+"/../",
      url+"?x=1", url+"#fragment", `https://user@${dev}.supabase.co`, url.replace("https", "http")]) {
      expect(allowed(bad, preview)).toBe(false);
    }
  });

  it("restricts local starts, tests and Vercel development to the local API", () => {
    for (const env of [{}, { NODE_ENV: "test" }, { NODE_ENV: "development" }, { NODE_ENV: "production" },
      { VERCEL_ENV: "development" }, { NOVARA_ISOLATED_TEST: "1" }]) {
      for (const host of ["127.0.0.1", "localhost", "[::1]"]) {
        expect(allowed(`http://${host}:54321`, env)).toBe(true);
      }
      for (const bad of [undefined, remote, url, "http://localhost:3000", local+"/rest/v1",
        "http://localhost@remote.invalid:54321", "http://127.0.0.1.example.invalid:54321"]) {
        expect(allowed(bad, env)).toBe(false);
      }
    }
  });

  it("rejects conflicting or unknown modes and preserves explicit production", () => {
    const production = { VERCEL_ENV: "production", NODE_ENV: "production" };
    expect(allowed(remote, production)).toBe(true);
    expect(allowed(undefined, production)).toBe(false);
    for (const hosted of [preview, production]) {
      for (const conflict of [{ NODE_ENV: "test" }, { NODE_ENV: "development" }, { NODE_ENV: "typo" },
        { NOVARA_ISOLATED_TEST: "1" }, { NOVARA_ISOLATED_TEST: "yes" }, { VERCEL_ENV: "typo" }]) {
        for (const candidate of [local, remote, url]) expect(allowed(candidate, { ...hosted, ...conflict })).toBe(false);
      }
    }
  });

  it("keeps callback origins inside the chosen environment", () => {
    const env = { ...preview, VERCEL_BRANCH_URL: "branch.example", VERCEL_URL: "build.example" };
    expect(isAuthOriginAllowed("https://branch.example", env)).toBe(true);
    expect(isAuthOriginAllowed("https://build.example", env)).toBe(true);
    expect(isAuthOriginAllowed("https://other.example", env)).toBe(false);
    expect(isAuthOriginAllowed("http://localhost:3000", env)).toBe(false);
    expect(isAuthOriginAllowed("https://other.example", {})).toBe(false);
    expect(isAuthOriginAllowed("http://localhost:3000", {})).toBe(true);
    expect(isAuthOriginAllowed("https://existing.example", { VERCEL_ENV: "production" })).toBe(true);
  });
});
