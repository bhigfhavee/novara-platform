/** Map an existing reservation without initiating or resuming generation. */
export function generationStatus(status: string | null, messageSaved = false, expiresAt?: string | null, now = Date.now()): {status:number;body:Record<string,unknown>} {
  if (status === null) return {status:404,body:{error:"request_not_found"}};
  if (status === "committed") return messageSaved
    ? {status:200,body:{status:"response_saved"}}
    : {status:503,body:{error:"completed_response_unavailable"}};
  if (status === "reserved") {
    const deadline = typeof expiresAt === "string" ? Date.parse(expiresAt) : NaN;
    if (!Number.isFinite(deadline) || !Number.isFinite(now)) return {status:503,body:{error:"generation_temporarily_unavailable"}};
    // Match the ledger: a reservation at or past its deadline is no longer
    // treated as running, but the original provider call might still finish.
    if (deadline <= now) return {status:409,body:{error:"request_deadline_elapsed"}};
    return {status:202,body:{status:"request_already_in_progress"}};
  }
  if (status === "reconciliation_required") return {status:409,body:{error:"request_awaiting_reconciliation"}};
  return {status:409,body:{error:"request_no_longer_retriable"}};
}
