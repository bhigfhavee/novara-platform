import { Buffer } from "node:buffer";
import type { TextGenerationResponse } from "@/lib/ai/provider";
import {
  IntelligentUsageLedgerError,
  type ReserveIntelligentUsageInput,
} from "@/lib/ai/usage-ledger";

const MAX_PROVIDER_PROMPT_CHARACTERS = 12_000;
const MAX_ASSISTANT_MESSAGE_CHARACTERS = 64_000;

export type IntelligentHistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

export type IntelligentAssistantMessage = {
  id: string;
  content: string;
  created_at: string;
  model: string | null;
};

export type IntelligentGenerationDependencies = {
  reserve(input: ReserveIntelligentUsageInput): Promise<{
    reservation_id: string;
    reservation_status: string;
    replayed: boolean;
  }>;
  insertUserMessage(content: string): Promise<{ id: string }>;
  getAssistantMessage(reservationId: string): Promise<IntelligentAssistantMessage | null>;
  generate(input: {
    prompt: string;
    systemInstruction: string;
    maxOutputTokens: number;
    reservationId: string;
  }): Promise<TextGenerationResponse>;
  finalize(input: {
    reservationId: string;
    providerId: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    content: string;
  }): Promise<{ usage_event_id: string; message_id: string; replayed: boolean }>;
  release(reservationId: string): Promise<boolean>;
  markUncertain(reservationId: string): Promise<boolean>;
};

export type IntelligentGenerationInput = {
  ownerId: string;
  workspaceId: string | null;
  conversationId: string;
  prompt: string;
  idempotencyKey: string;
  requestFingerprint: string;
  providerPrompt: string;
  systemInstruction: string;
  model: string;
  providerId: string;
  maxOutputTokens: number;
  extraInputTokenBudget?: number;
};

export type IntelligentGenerationResult = {
  status: number;
  body: Record<string, unknown>;
};

// Bound replayed context separately from the current request. The saved chat
// is not truncated. Keep the newest contiguous history and explicit role labels.
const MAX_HISTORY_BYTES = 6_000;
const HISTORY_OMISSION = "[Earlier conversation context omitted.]";
const CURRENT_PREFIX = "CURRENT USER REQUEST:\n";

export function buildIntelligentProviderPrompt(
  history: IntelligentHistoryMessage[],
  currentPrompt: string,
): string {
  const current = currentPrompt.length + CURRENT_PREFIX.length <= MAX_PROVIDER_PROMPT_CHARACTERS
    ? CURRENT_PREFIX + currentPrompt
    : currentPrompt;
  const availableCharacters = MAX_PROVIDER_PROMPT_CHARACTERS - current.length - 2;
  const availableBytes = Math.min(MAX_HISTORY_BYTES, availableCharacters);
  if (availableBytes <= 0 || !history.length) return current;
  const selected: string[] = [];
  let remaining = availableBytes;
  let omitted = history.length > 20;
  for (const message of history.slice(-20).reverse()) {
    const entry = (message.role === "assistant" ? "ASSISTANT:\n" : "USER:\n") + message.content;
    const separatorBytes = selected.length ? 2 : 0;
    const size = Buffer.byteLength(entry, "utf8") + separatorBytes;
    if (size > remaining) {
      omitted = true;
      break;
    }
    selected.unshift(entry);
    remaining -= size;
  }
  if (omitted && Buffer.byteLength(HISTORY_OMISSION, "utf8") + (selected.length ? 2 : 0) <= remaining) {
    selected.unshift(HISTORY_OMISSION);
  }
  return selected.length ? selected.join("\n\n") + "\n\n" + current : current;
}

export function estimateReservedInputTokens(prompt: string, systemInstruction: string): number {
  // UTF-8 byte count is a conservative tokenizer-independent upper bound:
  // byte-fallback tokenizers cannot emit more tokens than input bytes.
  return Math.max(1, Buffer.byteLength(prompt, "utf8") + Buffer.byteLength(systemInstruction, "utf8"));
}

function definiteProviderRejection(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; status?: unknown };
  if (candidate.code === "not_configured" || candidate.code === "invalid_request") return true;
  return candidate.code === "provider_request_failed"
    && typeof candidate.status === "number"
    && candidate.status >= 400
    && candidate.status < 500
    && candidate.status !== 408;
}

async function releaseOrMarkUncertain(
  dependencies: IntelligentGenerationDependencies,
  reservationId: string,
): Promise<boolean> {
  try {
    const released = await dependencies.release(reservationId);
    if (released) return true;
    await dependencies.markUncertain(reservationId);
    return false;
  } catch {
    try {
      await dependencies.markUncertain(reservationId);
    } catch {
      // Preserve the original failure. The reservation remains fail-closed in the ledger.
    }
    return false;
  }
}

async function markUncertainSafely(
  dependencies: IntelligentGenerationDependencies,
  reservationId: string,
): Promise<void> {
  try {
    await dependencies.markUncertain(reservationId);
  } catch {
    // Do not hide the original provider/finalization failure.
  }
}

function mapReservationError(error: unknown): IntelligentGenerationResult {
  if (error instanceof IntelligentUsageLedgerError) {
    if (error.reason === "provider-capacity") {
      return { status: 429, body: { error: "provider_capacity_reached" } };
    }
    if (error.reason === "preview-access") {
      return { status: 403, body: { error: "preview_access_required" } };
    }
    if (error.reason === "quota-exceeded") {
      return { status: 429, body: { error: "usage_limit_reached" } };
    }
    if (error.reason === "authorization-failed") {
      return { status: 403, body: { error: "conversation_unavailable" } };
    }
    if (error.reason === "idempotency-conflict") {
      return { status: 409, body: { error: "idempotency_key_conflict" } };
    }
  }
  return { status: 503, body: { error: "generation_temporarily_unavailable" } };
}

export async function runIntelligentGeneration(
  input: IntelligentGenerationInput,
  dependencies: IntelligentGenerationDependencies,
): Promise<IntelligentGenerationResult> {
  const reservedInputTokens = estimateReservedInputTokens(
    input.providerPrompt,
    input.systemInstruction,
  ) + (input.extraInputTokenBudget ?? 0);

  let reservation: Awaited<ReturnType<IntelligentGenerationDependencies["reserve"]>>;
  try {
    reservation = await dependencies.reserve({
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      conversationId: input.conversationId,
      providerId: input.providerId,
      model: input.model,
      idempotencyKey: input.idempotencyKey,
      promptCharacters: input.prompt.length,
      reservedInputTokens,
      requestedOutputTokens: input.maxOutputTokens,
      requestFingerprint: input.requestFingerprint,
    });
  } catch (error) {
    return mapReservationError(error);
  }

  if (reservation.replayed) {
    if (reservation.reservation_status === "committed") {
      try {
        const message = await dependencies.getAssistantMessage(reservation.reservation_id);
        if (message) {
          return {
            status: 200,
            body: {
              message: {
                id: message.id,
                role: "assistant",
                content: message.content,
                createdAt: message.created_at,
                model: message.model,
              },
              replayed: true,
            },
          };
        }
      } catch {
        // A committed reservation without a readable message is an operational failure.
      }
      return { status: 503, body: { error: "completed_response_unavailable" } };
    }

    if (reservation.reservation_status === "reconciliation_required") {
      return { status: 409, body: { error: "request_awaiting_reconciliation" } };
    }
    if (reservation.reservation_status === "reserved") {
      return { status: 202, body: { status: "request_already_in_progress" } };
    }
    return { status: 409, body: { error: "request_no_longer_retriable" } };
  }

  if (reservation.reservation_status !== "reserved") {
    return { status: 409, body: { error: "request_no_longer_retriable" } };
  }

  let userMessage: { id: string };
  try {
    userMessage = await dependencies.insertUserMessage(input.prompt);
  } catch {
    const released = await releaseOrMarkUncertain(dependencies, reservation.reservation_id);
    return released
      ? { status: 503, body: { error: "message_storage_unavailable" } }
      : { status: 503, body: { error: "provider_outcome_uncertain" } };
  }

  let generated: TextGenerationResponse;
  try {
    generated = await dependencies.generate({
      prompt: input.providerPrompt,
      systemInstruction: input.systemInstruction,
      maxOutputTokens: input.maxOutputTokens,
      reservationId: reservation.reservation_id,
    });
  } catch (error) {
    // Record only bounded metadata. Never log credentials, user prompts or provider bodies.
    const candidate = error && typeof error === "object" ? error as {code?: unknown; status?: unknown} : {};
    const safeCodes = ["not_configured", "invalid_request", "request_timeout", "provider_request_failed", "empty_response"];
    console.warn("noxaya_provider_failure", { provider: input.providerId, code: typeof candidate.code === "string" && safeCodes.includes(candidate.code) ? candidate.code : "unclassified", status: typeof candidate.status === "number" ? candidate.status : undefined });
    if (definiteProviderRejection(error)) {
      const released = await releaseOrMarkUncertain(dependencies, reservation.reservation_id);
      return { status: 502, body: { error: released ? "provider_rejected_request" : "provider_outcome_uncertain", userMessageId: userMessage.id } };
    }

    await markUncertainSafely(dependencies, reservation.reservation_id);
    return { status: 502, body: { error: "provider_outcome_uncertain", userMessageId: userMessage.id } };
  }

  if (generated.model !== input.model || !generated.text.trim()) {
    await markUncertainSafely(dependencies, reservation.reservation_id);
    return { status: 502, body: { error: "provider_response_invalid", userMessageId: userMessage.id } };
  }

  if (generated.text.length > MAX_ASSISTANT_MESSAGE_CHARACTERS) {
    await markUncertainSafely(dependencies, reservation.reservation_id);
    return { status: 502, body: { error: "provider_response_exceeded_storage_limit", userMessageId: userMessage.id } };
  }

  const inputTokens = generated.usage?.inputTokens ?? reservedInputTokens;
  const outputTokens = generated.usage?.outputTokens ?? input.maxOutputTokens;

  try {
    const finalized = await dependencies.finalize({
      reservationId: reservation.reservation_id,
      providerId: input.providerId,
      model: input.model,
      inputTokens,
      outputTokens,
      content: generated.text,
    });

    return {
      status: 200,
      body: {
        message: {
          id: finalized.message_id,
          role: "assistant",
          content: generated.text,
          model: input.model,
        },
        userMessageId: userMessage.id,
        usage: { inputTokens, outputTokens },
        replayed: finalized.replayed,
      },
    };
  } catch {
    await markUncertainSafely(dependencies, reservation.reservation_id);
    return { status: 503, body: { error: "response_persistence_uncertain", userMessageId: userMessage.id } };
  }
}
