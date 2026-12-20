import { Buffer } from "node:buffer";
import type { TextGenerationResponse } from "@/lib/ai/provider";
import {
  IntelligentUsageLedgerError,
  type ReserveIntelligentUsageInput,
} from "@/lib/ai/usage-ledger";

const MAX_PROVIDER_PROMPT_CHARACTERS = 12_000;
const MAX_ASSISTANT_MESSAGE_CHARACTERS = 64_000;

export type IntelligentImageInput = { name: string; mimeType: string; dataUrl: string };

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
    model: string;
    images?: IntelligentImageInput[];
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
  images?: IntelligentImageInput[];
  persistedPrompt?: string;
};

export type IntelligentGenerationResult = {
  status: number;
  body: Record<string, unknown>;
};

export function buildIntelligentProviderPrompt(
  history: IntelligentHistoryMessage[],
  currentPrompt: string,
): string {
  const current = currentPrompt.length === MAX_PROVIDER_PROMPT_CHARACTERS
    ? currentPrompt
    : `CURRENT USER REQUEST:\n${currentPrompt}`;
  const historyBudget = Math.max(0, MAX_PROVIDER_PROMPT_CHARACTERS - current.length - 2);

  if (historyBudget === 0 || history.length === 0) return currentPrompt;

  const historyText = history
    .slice(-20)
    .map((message) => `${message.role === "assistant" ? "ASSISTANT" : "USER"}:\n${message.content}`)
    .join("\n\n")
    .slice(-historyBudget);

  return historyText ? `${historyText}\n\n${current}` : currentPrompt;
}

export function estimateReservedInputTokens(prompt: string, systemInstruction: string, imageCount = 0): number {
  // UTF-8 byte count is a conservative tokenizer-independent upper bound:
  // byte-fallback tokenizers cannot emit more tokens than input bytes.
  return Math.max(1, Buffer.byteLength(prompt, "utf8") + Buffer.byteLength(systemInstruction, "utf8") + imageCount * 8_192);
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
    input.images?.length ?? 0,
  );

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
    userMessage = await dependencies.insertUserMessage(input.persistedPrompt ?? input.prompt);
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
      model: input.model,
      ...(input.images?.length ? { images: input.images } : {}),
    });
  } catch (error) {
    if (definiteProviderRejection(error)) {
      await releaseOrMarkUncertain(dependencies, reservation.reservation_id);
      return { status: 502, body: { error: "provider_rejected_request", userMessageId: userMessage.id } };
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
