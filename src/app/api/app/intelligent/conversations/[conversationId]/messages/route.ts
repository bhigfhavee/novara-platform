import { NOXAYA_SYSTEM_INSTRUCTION } from "@/lib/ai/noxaya-identity";
import { splitDocumentPrompt } from "@/lib/ai/document-prompt";
import { parseSearchMode, shouldSearch, searchQueryAllowed, searchExa, searchContext, appendSources, labelUnverifiedSourceLists, SEARCH_CONTEXT_BYTES } from "@/lib/ai/web-search";
import { createAdminClient } from "@/lib/supabase/admin";
import { regenerationContext, editingContext } from "@/lib/ai/regeneration";
import { createHash } from "node:crypto";
import { generationStatus } from "@/lib/ai/request-status";
import { DEFAULT_CONVERSATION_TITLE, deriveConversationTitle } from "@/lib/ai/conversation-title";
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
export const maxDuration = 60;

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYSTEM_INSTRUCTION = NOXAYA_SYSTEM_INSTRUCTION;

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
      if (totalBytes > 96_000) {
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

// Status lookup is deliberately read-only. It never reserves quota, calls a
// provider, retries generation, or changes any reservation.
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  try {
    const { conversationId } = await context.params;
    const key = request.headers.get("Idempotency-Key")?.trim();
    if (!UUID_PATTERN.test(conversationId) || !key || key.length < 8 || key.length > 128) {
      return json({error:"invalid_status_request"},400);
    }
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    if (!user) return json({error:"authentication_required"},401);
    const {data:conversation,error:conversationError}=await supabase.from("intelligent_conversations")
      .select("id").eq("id",conversationId).maybeSingle();
    if (conversationError) return json({error:"conversation_unavailable"},503);
    if (!conversation) return json({error:"conversation_not_found"},404);

    // The ledger is service-role-only. Scope every lookup to the verified user
    // and RLS-visible conversation; never return keys or raw ledger records.
    const admin=await createAdminClient();
    const {data:reservation,error}=await admin.from("intelligent_usage_reservations")
      .select("id,status,expires_at").eq("owner_id",user.id).eq("conversation_id",conversationId)
      .eq("idempotency_key",key).maybeSingle();
    if(error) return json({error:"generation_temporarily_unavailable"},503);
    let messageSaved=false;
    if(reservation?.status==="committed"){
      const {data:message,error:messageError}=await supabase.from("intelligent_messages")
        .select("id").eq("conversation_id",conversationId).eq("owner_id",user.id)
        .eq("role","assistant").eq("usage_reservation_id",reservation.id).maybeSingle();
      if(messageError) return json({error:"completed_response_unavailable"},503);
      messageSaved=Boolean(message);
    }
    const result=generationStatus(reservation?.status??null,messageSaved,reservation?.expires_at);
    return json(result.body,result.status);
  }catch{
    return json({error:"generation_temporarily_unavailable"},503);
  }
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

  const searchMode = parseSearchMode((payload as { searchMode?: unknown }).searchMode);
  if (!searchMode) return json({ error: "invalid_search_mode" }, 400);
  const regenerateId = (payload as { regenerateMessageId?: unknown }).regenerateMessageId;
  if (regenerateId !== undefined && (typeof regenerateId !== "string" || !UUID_PATTERN.test(regenerateId))) return json({error:"invalid_regeneration"},400);
  const editId = (payload as { editMessageId?: unknown }).editMessageId;
  if (editId !== undefined && (regenerateId !== undefined || typeof editId !== "string" || !UUID_PATTERN.test(editId))) return json({error:"invalid_edit"},400);
  const promptValue = (payload as { prompt?: unknown }).prompt;
  if (
    typeof promptValue !== "string"
    || promptValue.trim().length === 0
    || promptValue.length > 12_000
  ) {
    return json({ error: "invalid_prompt" }, 400);
  }
  let prompt = promptValue.trim();

  const { data: conversation, error: conversationError } = await supabase
    .from("intelligent_conversations")
    .select("id, workspace_id, title")
    .eq("id", conversationId)
    .maybeSingle();

  if (conversationError) return json({ error: "conversation_unavailable" }, 503);
  if (!conversation) return json({ error: "conversation_not_found" }, 404);

  if (process.env.NOVARA_INTELLIGENT_GENERATION_ENABLED !== "true") {
    return json({ error: "generation_not_enabled" }, 503);
  }

  const providerId = process.env.NOVARA_AI_PROVIDER ?? "openai";
  const model = providerId === "openai"
    ? process.env.OPENAI_MODEL
    : providerId === "cloudflare-workers-ai"
      ? (process.env.CLOUDFLARE_AI_MODEL ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast")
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
    .select("id, role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(20);

  if (historyError) return json({ error: "conversation_history_unavailable" }, 503);

  let recentHistory = [...(history ?? [])].reverse();
  let existingUserId: string | undefined;
  if (typeof regenerateId === "string") {
    const context = regenerationContext(recentHistory, regenerateId);
    if (!context || context.user.content !== prompt) return json({error:"invalid_regeneration"},409);
    existingUserId = context.user.id;
    prompt = context.user.content;
    recentHistory = context.history;
  }
  if (typeof editId === "string") {
    const context = editingContext(recentHistory,editId);
    if (!context) return json({error:"invalid_edit"},409);
    recentHistory = context;
  }
  const lastMessage = recentHistory[recentHistory.length - 1];
  // A retry may see the user prompt persisted by its first attempt. Exclude
  // that trailing copy so the provider input reservation remains deterministic.
  if (editId === undefined && regenerateId === undefined && lastMessage?.role === "user" && lastMessage.content === prompt) {
    recentHistory.pop();
  }
  const attachment=splitDocumentPrompt(prompt);
  const searchQuestion = attachment?.question ?? prompt;
  const wantsSearch = shouldSearch(searchMode, searchQuestion);
  if (wantsSearch && !searchQueryAllowed(searchQuestion)) {
    return json({ error: "search_query_sensitive" }, 400);
  }
  const searchEnabled = wantsSearch && process.env.NOVARA_WEB_SEARCH_ENABLED === "true" && Boolean(process.env.EXA_API_KEY);
  const providerPrompt = buildIntelligentProviderPrompt(recentHistory, prompt);
  const requestFingerprint = createHash("sha256")
    .update(conversationId)
    .update("\0")
    .update(prompt)
    .update(typeof regenerateId === "string" ? "\0regenerate\0"+regenerateId : "")
    .update(typeof editId === "string" ? "\0edit\0"+editId : "")
    .update(searchMode === "auto" ? "" : "\0search\0"+searchMode)
    .digest("hex");

  let ledger: Awaited<ReturnType<typeof getIntelligentUsageLedger>>;
  try {
    ledger = await getIntelligentUsageLedger();
  } catch {
    return json({ error: "usage_controls_unavailable" }, 503);
  }

  const run = (onDelta?: (text:string)=>void) => runIntelligentGeneration(
    {
      ownerId: user.id,
      workspaceId: conversation.workspace_id,
      conversationId,
      prompt,
      idempotencyKey,
      requestFingerprint,
      providerPrompt,
      systemInstruction: SYSTEM_INSTRUCTION + (existingUserId ? " Provide a fresh alternative answer to the original request." : "") + (searchMode === "off" ? " Live web search is disabled for this request. Never claim to have searched or verified current information." : ""),
      model,
      providerId,
      maxOutputTokens,
      extraInputTokenBudget: searchEnabled ? SEARCH_CONTEXT_BYTES : 0,
    },
    {
      reserve: (input) => ledger.reserve(input),
      insertUserMessage: async (content) => {
        if (existingUserId) return {id:existingUserId};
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
        // A descriptive title is a convenience, never a generation prerequisite.
        if (conversation.title === DEFAULT_CONVERSATION_TITLE && recentHistory.length === 0) {
          try {
            await supabase.from("intelligent_conversations")
              .update({ title: deriveConversationTitle(content) })
              .eq("id", conversationId).eq("owner_id", user.id).eq("title", DEFAULT_CONVERSATION_TITLE);
          } catch { /* Do not interfere with usage accounting or the saved prompt. */ }
        }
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
      generate: async (input) => {
        const generate = providerId === "cloudflare-workers-ai" ? (request: Parameters<typeof generateWithCloudflareWorkersAI>[0]) => generateWithCloudflareWorkersAI(request,{onDelta:process.env.NOVARA_CLOUDFLARE_STREAMING_ENABLED === "true" ? onDelta : undefined}) : generateWithOpenAI;
        if (!wantsSearch) {
          const result=await generate({...input,systemInstruction:input.systemInstruction+" No live web search was performed for this request. Do not claim to have retrieved or verified sources."});
          return {...result,text:labelUnverifiedSourceLists(result.text)};
        }
        const unavailable = () => ({model,text:"Live web search is unavailable for this request. I cannot verify current information.",usage:{inputTokens:1,outputTokens:1}});
        if (!searchEnabled) return unavailable();
        let sources;
        try {
          const admin = await createAdminClient();
          const {data,error} = await admin.rpc("reserve_intelligent_search", {p_reservation_id:input.reservationId});
          if (error) return unavailable();
          if (!data) return {model,text:"Live web search could not be started. Your search allowance may be exhausted (5 searches per rolling 24 hours, subject to a shared platform limit). Try again when an earlier attempt expires.",usage:{inputTokens:1,outputTokens:1}};
          sources = await searchExa(searchQuestion);
        } catch { return unavailable(); }
        if (!sources.length) return unavailable();
        const context = searchContext(sources);
        if (Buffer.byteLength(context,"utf8") > SEARCH_CONTEXT_BYTES) return unavailable();
        const result = await generate({...input,systemInstruction:input.systemInstruction+"\n"+context});
        return {...result,text:appendSources(result.text,sources)};
      },
      finalize: (input) => ledger.finalize(input),
      release: (reservationId) => ledger.release(reservationId),
      markUncertain: (reservationId) => ledger.markUncertain(reservationId),
    },
  );

  if (request.headers.get("accept") !== "application/x-ndjson" || providerId !== "cloudflare-workers-ai") {
    const result=await run();
    return json(result.body,result.status);
  }
  const encoder=new TextEncoder();
  let cancelled=false;
  const stream=new ReadableStream<Uint8Array>({
    async start(controller){
      const emit=(value:unknown)=>{if(!cancelled)controller.enqueue(encoder.encode(JSON.stringify(value)+"\n"));};
      try {
        const result=await run(text=>emit({type:"delta",text}));
        emit({type:"result",status:result.status,body:result.body});
      }catch{emit({type:"result",status:503,body:{error:"generation_temporarily_unavailable"}});}
      finally{if(!cancelled)controller.close();}
    },
    cancel(){cancelled=true;},
  });
  return new Response(stream,{headers:{"Content-Type":"application/x-ndjson; charset=utf-8","Cache-Control":"no-store, no-transform","X-Accel-Buffering":"no"}});
}
