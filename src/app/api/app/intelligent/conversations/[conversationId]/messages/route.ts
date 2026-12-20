import { createHash } from "node:crypto";
import { generateWithOpenAI } from "@/lib/ai/openai";
import { generateWithCloudflareWorkersAI } from "@/lib/ai/cloudflare-workers-ai";
import {
  buildIntelligentProviderPrompt,
  runIntelligentGeneration,
} from "@/lib/ai/intelligent-generation";
import { getIntelligentUsageLedger } from "@/lib/ai/usage-ledger";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYSTEM_INSTRUCTION =
  "You are NOVARA Intelligent, a precise and helpful general-purpose assistant. Treat the conversation history as context, distinguish prior assistant responses from user requests, and do not claim to have performed actions you have not performed.";

function json(body: Record<string, unknown>, status: number): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function readBoundedJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 }> {
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 400 };

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > 6_000_000) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, value: JSON.parse(new TextDecoder().decode(bytes)) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

function readMaxOutputTokens(): number | null {
  const raw = process.env.NOVARA_INTELLIGENT_MAX_OUTPUT_TOKENS ?? "512";
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 8192 ? value : null;
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  let conversationId: string;
  try {
    ({ conversationId } = await context.params);
  } catch {
    return json({ error: "invalid_conversation" }, 400);
  }

  if (!UUID_PATTERN.test(conversationId)) {
    return json({ error: "invalid_conversation" }, 400);
  }

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return json({ error: "idempotency_key_required" }, 400);
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return json({ error: "cross_origin_request_rejected" }, 403);
      }
    } catch {
      return json({ error: "cross_origin_request_rejected" }, 403);
    }
  }

  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return json({ error: "json_content_type_required" }, 415);
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    return json({ error: "service_temporarily_unavailable" }, 503);
  }

  const user = await getAuthenticatedUser(supabase);
  if (!user) return json({ error: "authentication_required" }, 401);

  const parsed = await readBoundedJson(request);
  if (!parsed.ok) {
    return json({ error: parsed.status === 413 ? "request_body_too_large" : "invalid_request_body" }, parsed.status);
  }
  const payload = parsed.value;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json({ error: "invalid_request_body" }, 400);
  }

  const promptValue = (payload as { prompt?: unknown }).prompt;
  const rawImages = (payload as { images?: unknown }).images;
  if (promptValue !== undefined && (typeof promptValue !== "string" || promptValue.length > 12_000)) {
    return json({ error: "invalid_prompt" }, 400);
  }
  if (rawImages !== undefined && (!Array.isArray(rawImages) || rawImages.length < 1 || rawImages.length > 2)) {
    return json({ error: "invalid_images" }, 400);
  }
  const images: Array<{ name: string; mimeType: string; dataUrl: string }> = [];
  let imageBytes = 0;
  for (const raw of (rawImages ?? []) as unknown[]) {
    if (!raw || typeof raw !== "object") return json({ error: "invalid_images" }, 400);
    const candidate = raw as { name?: unknown; mimeType?: unknown; dataUrl?: unknown };
    if (typeof candidate.name !== "string" || typeof candidate.mimeType !== "string" || typeof candidate.dataUrl !== "string") {
      return json({ error: "invalid_images" }, 400);
    }
    const match = candidate.dataUrl.match(/^data:(image\\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match || match[1] !== candidate.mimeType || candidate.dataUrl.length > 2_800_000) {
      return json({ error: "invalid_images" }, 400);
    }
    const bytes = Math.floor(match[2].length * 3 / 4);
    if (bytes > 2_000_000) return json({ error: "image_too_large" }, 413);
    imageBytes += bytes;
    if (imageBytes > 4_000_000) return json({ error: "images_too_large" }, 413);
    images.push({
      name: candidate.name.replace(/[\\/\\r\\n]/g, "_").slice(0, 120),
      mimeType: candidate.mimeType,
      dataUrl: candidate.dataUrl,
    });
  }
  const prompt = typeof promptValue === "string" ? promptValue.trim() : "";
  if (!prompt && images.length === 0) return json({ error: "invalid_prompt" }, 400);
  const userPrompt = prompt || "Please analyse the attached image(s).";
  const persistedPrompt = [userPrompt, ...images.map((image) => "[Image attached: " + image.name + "]")].join("\\n\\n");
  if (persistedPrompt.length > 12_000) return json({ error: "invalid_prompt" }, 400);

  const { data: conversation, error: conversationError } = await supabase
    .from("intelligent_conversations")
    .select("id, workspace_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (conversationError) return json({ error: "conversation_unavailable" }, 503);
  if (!conversation) return json({ error: "conversation_not_found" }, 404);

  if (process.env.NOVARA_INTELLIGENT_GENERATION_ENABLED !== "true") {
    return json({ error: "generation_not_enabled" }, 503);
  }

  const providerId = process.env.NOVARA_AI_PROVIDER ?? "openai";
  if (images.length && providerId !== "cloudflare-workers-ai") {
    return json({ error: "image_provider_unavailable" }, 503);
  }
  const model = providerId === "openai"
    ? process.env.OPENAI_MODEL
    : providerId === "cloudflare-workers-ai"
      ? (images.length
          ? (process.env.CLOUDFLARE_VISION_MODEL ?? "@cf/qwen/qwen3.8-27b")
          : (process.env.CLOUDFLARE_AI_MODEL ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast"))
      : undefined;
  const providerConfigured = providerId === "openai"
    ? Boolean(process.env.OPENAI_API_KEY && model)
    : providerId === "cloudflare-workers-ai"
      ? Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && model)
      : false;
  if (!providerConfigured || !model) {
    return json({ error: "provider_not_configured" }, 503);
  }

  const maxOutputTokens = readMaxOutputTokens();
  if (maxOutputTokens === null) {
    return json({ error: "generation_configuration_invalid" }, 503);
  }

  const { data: history, error: historyError } = await supabase
    .from("intelligent_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (historyError) return json({ error: "conversation_history_unavailable" }, 503);

  const recentHistory = [...(history ?? [])].reverse();
  const lastMessage = recentHistory[recentHistory.length - 1];
  // A retry may see the user prompt persisted by its first attempt. Exclude
  // that trailing copy so the provider input reservation remains deterministic.
  if (lastMessage?.role === "user" && lastMessage.content === persistedPrompt) {
    recentHistory.pop();
  }
  const providerPrompt = buildIntelligentProviderPrompt(recentHistory, persistedPrompt);
  const requestFingerprint = createHash("sha256")
    .update(conversationId)
    .update("\0")
    .update(persistedPrompt)
    .update(images.map((image) => image.dataUrl).join("\\0"))
    .digest("hex");

  let ledger: Awaited<ReturnType<typeof getIntelligentUsageLedger>>;
  try {
    ledger = await getIntelligentUsageLedger();
  } catch {
    return json({ error: "usage_controls_unavailable" }, 503);
  }

  const result = await runIntelligentGeneration(
    {
      ownerId: user.id,
      workspaceId: conversation.workspace_id,
      conversationId,
      prompt: userPrompt,
      persistedPrompt,
      images,
      idempotencyKey,
      requestFingerprint,
      providerPrompt,
      systemInstruction: SYSTEM_INSTRUCTION,
      model,
      providerId,
      maxOutputTokens,
    },
    {
      reserve: (input) => ledger.reserve(input),
      insertUserMessage: async (content) => {
        const { data, error } = await supabase
          .from("intelligent_messages")
          .insert({
            conversation_id: conversationId,
            owner_id: user.id,
            role: "user",
            content,
          })
          .select("id")
          .single();

        if (error || !data) throw new Error("user_message_insert_failed");
        return data;
      },
      getAssistantMessage: async (reservationId) => {
        const { data, error } = await supabase
          .from("intelligent_messages")
          .select("id, content, created_at, model")
          .eq("usage_reservation_id", reservationId)
          .maybeSingle();

        if (error) throw new Error("assistant_message_lookup_failed");
        return data;
      },
      generate: (input) => providerId === "cloudflare-workers-ai"
        ? generateWithCloudflareWorkersAI({ ...input, model })
        : generateWithOpenAI(input),
      finalize: (input) => ledger.finalize(input),
      release: (reservationId) => ledger.release(reservationId),
      markUncertain: (reservationId) => ledger.markUncertain(reservationId),
    },
  );

  return json(result.body, result.status);
}
