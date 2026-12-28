import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import {
  createIntelligentUsageLedger,
  IntelligentUsageLedgerError,
} from "@/lib/ai/usage-ledger";

const rpc = vi.fn();
const client = { rpc } as unknown as SupabaseClient<Database>;

const reservation = {
  reservation_id: "11111111-1111-4111-8111-111111111111",
  reservation_status: "reserved",
  replayed: false,
};

const reserveInput = {
  ownerId: "22222222-2222-4222-8222-222222222222",
  workspaceId: null,
  conversationId: "33333333-3333-4333-8333-333333333333",
  providerId: "google-gemini",
  model: "test-model",
  idempotencyKey: "usage-request-0001",
  promptCharacters: 120,
  reservedInputTokens: 160,
  requestedOutputTokens: 512,
  requestFingerprint: "a".repeat(64),
};

describe("Intelligent usage ledger", () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it("reserves usage through the restricted RPC with provider/model binding", async () => {
    rpc.mockResolvedValue({ data: [reservation], error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.reserve(reserveInput)).resolves.toEqual(reservation);

    expect(rpc).toHaveBeenCalledWith("reserve_intelligent_usage_v2", {
      p_owner_id: reserveInput.ownerId,
      p_workspace_id: null,
      p_conversation_id: reserveInput.conversationId,
      p_provider_id: "google-gemini",
      p_model: "test-model",
      p_idempotency_key: "usage-request-0001",
      p_prompt_characters: 120,
      p_reserved_input_tokens: 160,
      p_requested_output_tokens: 512,
      p_request_fingerprint: "a".repeat(64),
      p_ttl_seconds: 120,
    });
  });

  it("preserves the reconciliation-required state returned for an ambiguous request", async () => {
    const uncertain = { ...reservation, reservation_status: "reconciliation_required", replayed: true };
    rpc.mockResolvedValue({ data: [uncertain], error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.reserve(reserveInput)).resolves.toEqual(uncertain);
  });

  it("commits actual provider usage against the bound provider and model", async () => {
    const committed = {
      usage_event_id: "44444444-4444-4444-8444-444444444444",
      replayed: false,
    };
    rpc.mockResolvedValue({ data: [committed], error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.commit({
      reservationId: reservation.reservation_id,
      providerId: "google-gemini",
      model: "test-model",
      inputTokens: 145,
      outputTokens: 310,
    })).resolves.toEqual(committed);

    expect(rpc).toHaveBeenCalledWith("commit_intelligent_usage", {
      p_reservation_id: reservation.reservation_id,
      p_provider_id: "google-gemini",
      p_model: "test-model",
      p_input_tokens: 145,
      p_output_tokens: 310,
    });
  });

  it("persists an assistant response idempotently against its committed reservation", async () => {
    const message = {
      message_id: "55555555-5555-4555-8555-555555555555",
      replayed: false,
    };
    rpc.mockResolvedValue({ data: [message], error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.appendAssistantMessage({
      reservationId: reservation.reservation_id,
      content: "A completed assistant response.",
    })).resolves.toEqual(message);

    expect(rpc).toHaveBeenCalledWith("append_intelligent_assistant_message", {
      p_reservation_id: reservation.reservation_id,
      p_content: "A completed assistant response.",
    });
  });

  it("maps assistant message conflicts to a stable application error", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "assistant_message_conflict" },
    });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.appendAssistantMessage({
      reservationId: reservation.reservation_id,
      content: "Conflicting retry content.",
    })).rejects.toMatchObject({
      operation: "append-assistant-message",
      reason: "message-conflict",
    });
  });

  it("finalizes usage and assistant persistence through one atomic RPC", async () => {
    const finalized = {
      usage_event_id: "66666666-6666-4666-8666-666666666666",
      message_id: "77777777-7777-4777-8777-777777777777",
      replayed: false,
    };
    rpc.mockResolvedValue({ data: [finalized], error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.finalize({
      reservationId: reservation.reservation_id,
      providerId: "google-gemini",
      model: "test-model",
      inputTokens: 145,
      outputTokens: 310,
      content: "Atomic assistant response.",
    })).resolves.toEqual(finalized);

    expect(rpc).toHaveBeenCalledWith("finalize_intelligent_response", {
      p_reservation_id: reservation.reservation_id,
      p_provider_id: "google-gemini",
      p_model: "test-model",
      p_input_tokens: 145,
      p_output_tokens: 310,
      p_content: "Atomic assistant response.",
    });
  });

  it("maps quota denials to a stable application error", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "user_usage_limit_exceeded" },
    });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.reserve(reserveInput)).rejects.toMatchObject({
      name: "IntelligentUsageLedgerError",
      operation: "reserve",
      reason: "quota-exceeded",
    });
  });

  it("separates shared capacity from personal quota and provider setup", async () => {
    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "provider_budget_limit_exceeded" },
    });
    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "provider_budget_unavailable" },
    });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.reserve(reserveInput)).rejects.toMatchObject({
      reason: "provider-capacity",
    });
    await expect(ledger.reserve(reserveInput)).rejects.toMatchObject({
      reason: "policy-unavailable",
    });
  });

  it("maps provider/model mismatches without leaking raw database messages", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "usage_provider_model_mismatch" },
    });

    const ledger = createIntelligentUsageLedger(client);
    const result = ledger.commit({
      reservationId: reservation.reservation_id,
      providerId: "other-provider",
      model: "other-model",
      inputTokens: 10,
      outputTokens: 10,
    });

    await expect(result).rejects.toBeInstanceOf(IntelligentUsageLedgerError);
    await expect(result).rejects.toMatchObject({ reason: "provider-model-mismatch" });
  });

  it("releases definite failures and marks ambiguous outcomes for reconciliation", async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null });
    rpc.mockResolvedValueOnce({ data: true, error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.release(reservation.reservation_id)).resolves.toBe(true);
    await expect(ledger.markUncertain(reservation.reservation_id)).resolves.toBe(true);

    expect(rpc).toHaveBeenNthCalledWith(1, "release_intelligent_usage", {
      p_reservation_id: reservation.reservation_id,
    });
    expect(rpc).toHaveBeenNthCalledWith(2, "mark_intelligent_usage_uncertain", {
      p_reservation_id: reservation.reservation_id,
    });
  });

  it("treats an empty RPC response as a ledger failure", async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    const ledger = createIntelligentUsageLedger(client);
    await expect(ledger.reserve(reserveInput)).rejects.toMatchObject({
      reason: "empty-response",
      operation: "reserve",
    });
  });
});
