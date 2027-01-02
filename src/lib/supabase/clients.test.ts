import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createAdminClient } from "./admin";
import { createClient, isSupabaseConfigured } from "./server";
import { updateSession } from "./proxy";

const sdk = vi.hoisted(() => ({ admin: vi.fn(), server: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: sdk.server }));
vi.mock("@supabase/supabase-js", () => ({ createClient: sdk.admin }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it("disconnects SSR, admin and session refresh before SDK construction", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://aaaaaaaaaaaaaaaaaaaa.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "synthetic");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "synthetic");
  vi.stubEnv("VERCEL_ENV", undefined);
  expect(isSupabaseConfigured()).toBe(false);
  await expect(createClient()).rejects.toThrow("not configured");
  await expect(createAdminClient()).rejects.toThrow("not configured");
  await updateSession(new NextRequest("http://localhost:3000/home"));
  expect(sdk.server).not.toHaveBeenCalled();
  expect(sdk.admin).not.toHaveBeenCalled();
});

it("never inherits the generic privileged credential on Preview", async () => {
  const url = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co";
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("NOVARA_ISOLATED_TEST", "0");
  vi.stubEnv("NOVARA_PREVIEW_SUPABASE_REF", "a".repeat(20));
  vi.stubEnv("NOVARA_PRODUCTION_SUPABASE_REF", "b".repeat(20));
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "inherited");
  vi.stubEnv("NOVARA_PREVIEW_SUPABASE_SERVICE_ROLE_KEY", undefined);
  await expect(createAdminClient()).rejects.toThrow("not configured");
  expect(sdk.admin).not.toHaveBeenCalled();
  vi.stubEnv("NOVARA_PREVIEW_SUPABASE_SERVICE_ROLE_KEY", "isolated");
  await createAdminClient();
  expect(sdk.admin).toHaveBeenCalledWith(url, "isolated", expect.any(Object));
});
