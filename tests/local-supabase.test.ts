import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { sendPasswordReset, signIn, signOut, signUp, updatePassword } from "@/app/auth/actions";
import { GET as callback } from "@/app/auth/callback/route";
import { POST as sendMessage } from "@/app/api/app/intelligent/conversations/[conversationId]/messages/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

// Substitute only the Next request context. Use the real SDK, PKCE verifier,
// session cookies, Auth, database and application actions.
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
    set(name: string, value: string) {
      if (value) jar.set(name, value);
      else jar.delete(name);
    },
  }),
}));
vi.mock("next/navigation", () => ({ redirect(path: string) { throw new Error("redirect:" + path); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const api = "http://127.0.0.1:54321";
const mail = "http://127.0.0.1:54324";
const site = "http://localhost:3000";

function configureLocalStack() {
  // Only accept keys from the running local CLI. Never source shell output,
  // log status or reuse credentials from .env files.
  const output = execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8" });
  const config = new Map<string, string>();
  for (const line of output.split(/\r?\n/)) {
    const pair = /^([A-Z_]+)="?([^"]+)"?$/.exec(line);
    if (pair) config.set(pair[1], pair[2]);
  }
  const key = config.get("PUBLISHABLE_KEY") || config.get("ANON_KEY");
  const secret = config.get("SECRET_KEY") || config.get("SERVICE_ROLE_KEY");
  if (config.get("API_URL") !== api || !key || !secret || process.env.VERCEL_ENV) {
    throw new Error("Expected the unlinked local Supabase stack on port 54321");
  }
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", api);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", secret);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
  vi.stubEnv("NOVARA_ISOLATED_TEST", "1");
  vi.stubEnv("NOVARA_INTELLIGENT_GENERATION_ENABLED", "false");
  vi.stubEnv("NOVARA_WEB_SEARCH_ENABLED", "false");
  for (const name of ["OPENAI_API_KEY", "GEMINI_API_KEY", "EXA_API_KEY", "CLOUDFLARE_API_TOKEN"]) {
    vi.stubEnv(name, "");
  }
  const realFetch = globalThis.fetch;
  const restricted: typeof fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin !== api && url.origin !== mail) throw new Error("Nonlocal fetch blocked");
    return realFetch(input, { ...init, redirect: "manual" });
  };
  vi.stubGlobal("fetch", restricted);
}

type MailSummary = { ID: string; To: { Address: string }[] };

async function followLocalEmail(email: string, flow: "signup" | "recovery") {
  for (let attempt = 0; attempt < 40; attempt++) {
    const inbox = await (await fetch(mail + "/api/v1/messages")).json();
    const messages: MailSummary[] = inbox.messages;
    for (const entry of messages.filter(m => m.To.some(t => t.Address === email))) {
      const message = await (await fetch(mail + "/api/v1/message/" + entry.ID)).json();
      const link = /href=["']([^"']+)["']/i.exec(message.HTML)?.[1];
      if (!link) continue;
      const verify = new URL(link.replaceAll("&amp;", "&"));
      if (verify.searchParams.get("type") !== flow) continue;
      if (verify.origin !== api || verify.pathname !== "/auth/v1/verify") throw new Error("Unexpected Auth origin");
      const response = await fetch(verify);
      const destination = new URL(response.headers.get("location") || "about:blank");
      if (destination.origin !== site || destination.pathname !== "/auth/callback"
        || destination.searchParams.get("flow") !== (flow === "recovery" ? "recovery" : null)
        || !destination.searchParams.has("code")) throw new Error("Invalid local PKCE redirect");
      const result = await callback(new NextRequest(destination));
      expect(result.headers.get("location")).toBe(site + (flow === "recovery" ? "/reset-password" : "/home"));
      return;
    }
    await wait(250);
  }
  throw new Error("Local confirmation or recovery email did not arrive");
}

function credentials(email: string, password: string) {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
}

afterEach(() => {
  jar.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.runIf(process.env.NOVARA_LOCAL_INTEGRATION === "1")(
  "round-trips local Auth, refresh and recovery and isolates two tenants through the Data API",
  async () => {
    configureLocalStack();
    const email = randomUUID() + "@example.com";
    const original = credentials(email, randomUUID());
    const reset = credentials(email, randomUUID());
    await expect(signUp(original)).rejects.toThrow("notice=confirm-email");
    await followLocalEmail(email, "signup");
    const client = await createClient();
    const owner = await getAuthenticatedUser(client);
    if (!owner) throw new Error("Missing owner session");
    expect((await client.auth.refreshSession()).error).toBeNull();
    expect((await getAuthenticatedUser(await createClient()))?.id).toBe(owner.id);
    await expect(signOut()).rejects.toThrow("redirect:/login");
    expect(await getAuthenticatedUser(await createClient())).toBeNull();
    await wait(1200);
    await expect(sendPasswordReset(original)).rejects.toThrow("notice=sent");
    await followLocalEmail(email, "recovery");
    await expect(updatePassword(reset)).rejects.toThrow("notice=password-updated");
    await expect(signOut()).rejects.toThrow("redirect:/login");
    await expect(signIn(original)).rejects.toThrow("error=credentials");
    await expect(signIn(reset)).rejects.toThrow("redirect:/home");

    const a = await createClient();
    const workspace = await a.rpc("create_workspace", { workspace_name: "Local QA" }).throwOnError();
    if (!workspace.data) throw new Error("Missing workspace");
    const { data: chat } = await a.from("intelligent_conversations")
      .insert({ owner_id: owner.id, title: "Private QA" }).select("id").single().throwOnError();
    if (!chat) throw new Error("Missing conversation");
    await a.from("intelligent_messages").insert({
      conversation_id: chat.id, owner_id: owner.id, role: "user", content: "Local fixture",
    }).throwOnError();
    const read = await a.from("intelligent_messages").select("content").eq("conversation_id", chat.id).throwOnError();
    expect(read.data).toEqual([{ content: "Local fixture" }]);
    const request = () => new Request(site + "/api/test", { method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
      body: JSON.stringify({ prompt: "Synthetic input" }),
    });
    const context = { params: Promise.resolve({ conversationId: chat.id }) };
    // A copied provider feature flag must never turn on live generation.
    vi.stubEnv("NOVARA_INTELLIGENT_GENERATION_ENABLED", "true");
    const blocked = await sendMessage(request(), context);
    expect(blocked.status).toBe(503);
    expect(await blocked.json()).toEqual({ error: "generation_not_enabled" });

    await expect(signOut()).rejects.toThrow("redirect:/login");
    const admin = await createAdminClient();
    const otherEmail = randomUUID() + "@example.com";
    const password = randomUUID();
    const other = await admin.auth.admin.createUser({ email: otherEmail, password, email_confirm: true });
    expect(other.error).toBeNull();
    await expect(signIn(credentials(otherEmail, password))).rejects.toThrow("redirect:/home");
    const b = await createClient();
    if (!other.data.user) throw new Error("Missing second user");
    expect((await getAuthenticatedUser(b))?.id).toBe(other.data.user.id);
    expect((await b.from("workspaces").select("id").eq("id", workspace.data).throwOnError()).data).toEqual([]);
    expect((await b.from("intelligent_messages").select("id").eq("conversation_id", chat.id).throwOnError()).data).toEqual([]);
    expect((await b.from("intelligent_conversations").update({ title: "Forbidden" })
      .eq("id", chat.id).select("id").throwOnError()).data).toEqual([]);
    expect((await sendMessage(request(), context)).status).toBe(404);
    await expect(signOut()).rejects.toThrow("redirect:/login");
    await expect(signIn(reset)).rejects.toThrow("redirect:/home");
    const restored = await createClient();
    expect((await restored.from("intelligent_conversations").delete()
      .eq("id", chat.id).select("title").throwOnError()).data).toEqual([{ title: "Private QA" }]);
    expect((await restored.from("intelligent_messages").select("id")
      .eq("conversation_id", chat.id).throwOnError()).data).toEqual([]);
  }, 60_000,
);
