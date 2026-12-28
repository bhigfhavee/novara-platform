import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";

type UsageRpcClient = SupabaseClient<Database>;

type ReservationResult =
  Database["public"]["Functions"]["reserve_intelligent_usage"]["Returns"][number];

type CommitResult =
  Database["public"]["Functions"]["commit_intelligent_usage"]["Returns"][number];

type AssistantMessageResult =
  Database["public"]["Functions"]["append_intelligent_assistant_message"]["Returns"][number];

type FinalizeResult =
  Database["public"]["Functions"]["finalize_intelligent_response"]["Returns"][number];

export type ReserveIntelligentUsageInput = {
  ownerId: string;
  workspaceId: string | null;
  conversationId: string;
  providerId: string;
  model: string;
  idempotencyKey: string;
  promptCharacters: number;
  reservedInputTokens: number;
  requestedOutputTokens: number;
  requestFingerprint: string;
  ttlSeconds?: number;
};

export type CommitIntelligentUsageInput = {
  reservationId: string;
  providerId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

export type AppendIntelligentAssistantMessageInput = {
  reservationId: string;
  content: string;
};

export type FinalizeIntelligentResponseInput = CommitIntelligentUsageInput & {
  content: string;
};

export type IntelligentUsageOperation = "reserve" | "commit" | "release" | "mark-uncertain" | "append-assistant-message" | "finalize";

export type IntelligentUsageFailure =
  | "provider-capacity"
  | "preview-access"
  | "policy-unavailable"
  | "quota-exceeded"
  | "authorization-failed"
  | "idempotency-conflict"
  | "reservation-inactive"
  | "provider-model-mismatch"
  | "message-conflict"
  | "usage-not-committed"
  | "conversation-unavailable"
  | "database-unavailable"
  | "empty-response";

export class IntelligentUsageLedgerError extends Error {
  constructor(
    readonly operation: IntelligentUsageOperation,
    readonly reason: IntelligentUsageFailure,
    readonly databaseCode?: string,
  ) {
    super(`Intelligent usage ${operation} failed: ${reason}`);
    this.name = "IntelligentUsageLedgerError";
  }
}

function mapFailure(message: string, code?: string): IntelligentUsageFailure {
  if (
    message.includes("workspace_usage_policy_unavailable")
    || message.includes("provider_budget_unavailable")
  ) {
    return "policy-unavailable";
  }
  if (message === "usage_policy_unavailable") return "preview-access";
  if (message === "provider_budget_limit_exceeded") return "provider-capacity";
  if (
    message.includes("usage_limit_exceeded")
    || message.includes("request_limit_exceeded")
    || message.includes("workspace_request_limit_exceeded")

  ) {
    return "quota-exceeded";
  }
  if (
    code === "42501"
    || message.includes("service_role_required")
    || message.includes("conversation_scope_mismatch")
    || message.includes("workspace_membership_required")
  ) {
    return "authorization-failed";
  }
  if (message.includes("idempotency_key_conflict") || message.includes("usage_request_fingerprint_missing")) {
    return "idempotency-conflict";
  }
  if (message.includes("usage_reservation_not_active") || message.includes("usage_reservation_not_found")) {
    return "reservation-inactive";
  }
  if (message.includes("usage_provider_model_mismatch") || message.includes("usage_commit_conflict")) {
    return "provider-model-mismatch";
  }
  if (message.includes("assistant_message_conflict")) {
    return "message-conflict";
  }
  if (message.includes("usage_not_committed") || message.includes("usage_event_missing")) {
    return "usage-not-committed";
  }
  if (message.includes("conversation_unavailable")) {
    return "conversation-unavailable";
  }
  return "database-unavailable";
}

function throwRpcError(
  operation: IntelligentUsageOperation,
  error: { code?: string; message: string },
): never {
  throw new IntelligentUsageLedgerError(operation, mapFailure(error.message, error.code), error.code);
}

/**
 * The factory accepts a typed client so the RPC contract can be tested without
 * credentials. Production callers should use getIntelligentUsageLedger().
 */
export function createIntelligentUsageLedger(client: UsageRpcClient) {
  return {
    async reserve(input: ReserveIntelligentUsageInput): Promise<ReservationResult> {
      const { data, error } = await client.rpc("reserve_intelligent_usage_v2", {
        p_owner_id: input.ownerId,
        p_workspace_id: input.workspaceId,
        p_conversation_id: input.conversationId,
        p_provider_id: input.providerId,
        p_model: input.model,
        p_idempotency_key: input.idempotencyKey,
        p_prompt_characters: input.promptCharacters,
        p_reserved_input_tokens: input.reservedInputTokens,
        p_requested_output_tokens: input.requestedOutputTokens,
        p_request_fingerprint: input.requestFingerprint,
        p_ttl_seconds: input.ttlSeconds ?? 120,
      });

      if (error) throwRpcError("reserve", error);
      const reservation = data?.[0];
      if (!reservation) {
        throw new IntelligentUsageLedgerError("reserve", "empty-response");
      }
      return reservation;
    },

    async commit(input: CommitIntelligentUsageInput): Promise<CommitResult> {
      const { data, error } = await client.rpc("commit_intelligent_usage", {
        p_reservation_id: input.reservationId,
        p_provider_id: input.providerId,
        p_model: input.model,
        p_input_tokens: input.inputTokens,
        p_output_tokens: input.outputTokens,
      });

      if (error) throwRpcError("commit", error);
      const result = data?.[0];
      if (!result) {
        throw new IntelligentUsageLedgerError("commit", "empty-response");
      }
      return result;
    },

    async release(reservationId: string): Promise<boolean> {
      const { data, error } = await client.rpc("release_intelligent_usage", {
        p_reservation_id: reservationId,
      });

      if (error) throwRpcError("release", error);
      if (typeof data !== "boolean") {
        throw new IntelligentUsageLedgerError("release", "empty-response");
      }
      return data;
    },

    async markUncertain(reservationId: string): Promise<boolean> {
      const { data, error } = await client.rpc("mark_intelligent_usage_uncertain", {
        p_reservation_id: reservationId,
      });

      if (error) throwRpcError("mark-uncertain", error);
      if (typeof data !== "boolean") {
        throw new IntelligentUsageLedgerError("mark-uncertain", "empty-response");
      }
      return data;
    },

    async appendAssistantMessage(
      input: AppendIntelligentAssistantMessageInput,
    ): Promise<AssistantMessageResult> {
      const { data, error } = await client.rpc("append_intelligent_assistant_message", {
        p_reservation_id: input.reservationId,
        p_content: input.content,
      });

      if (error) throwRpcError("append-assistant-message", error);
      const result = data?.[0];
      if (!result) {
        throw new IntelligentUsageLedgerError("append-assistant-message", "empty-response");
      }
      return result;
    },

    async finalize(input: FinalizeIntelligentResponseInput): Promise<FinalizeResult> {
      const { data, error } = await client.rpc("finalize_intelligent_response", {
        p_reservation_id: input.reservationId,
        p_provider_id: input.providerId,
        p_model: input.model,
        p_input_tokens: input.inputTokens,
        p_output_tokens: input.outputTokens,
        p_content: input.content,
      });

      if (error) throwRpcError("finalize", error);
      const result = data?.[0];
      if (!result) {
        throw new IntelligentUsageLedgerError("finalize", "empty-response");
      }
      return result;
    },
  };
}

export async function getIntelligentUsageLedger() {
  const client = await createAdminClient();
  return createIntelligentUsageLedger(client);
}
