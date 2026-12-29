/** Map an existing reservation without initiating or resuming generation. */
export function generationStatus(status: string | null, messageSaved = false): {status:number;body:Record<string,unknown>} {
  if (status === null) return {status:404,body:{error:"request_not_found"}};
  if (status === "committed") return messageSaved
    ? {status:200,body:{status:"response_saved"}}
    : {status:503,body:{error:"completed_response_unavailable"}};
  if (status === "reserved") return {status:202,body:{status:"request_already_in_progress"}};
  if (status === "reconciliation_required") return {status:409,body:{error:"request_awaiting_reconciliation"}};
  return {status:409,body:{error:"request_no_longer_retriable"}};
}
