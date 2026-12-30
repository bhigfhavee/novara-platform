// Only an opaque request ID is retained in this tab. Never store questions,
// attachment content, session tokens or provider responses in browser storage.
export function pendingRequestStorageKey(conversationId: string): string {
  return "novara:pending-generation:"+conversationId;
}
export function readPendingRequest(storage: Pick<Storage,"getItem">,conversationId:string):string|null {
  try {
    const value=storage.getItem(pendingRequestStorageKey(conversationId));
    return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : null;
  } catch { return null; }
}
export function writePendingRequest(storage:Pick<Storage,"setItem"|"removeItem">,conversationId:string,key:string|null):void {
  try {
    if(key)storage.setItem(pendingRequestStorageKey(conversationId),key);
    else storage.removeItem(pendingRequestStorageKey(conversationId));
  } catch { /* Private browsing or blocked storage: in-memory recovery still works. */ }
}

/** Only clear the key for explicit, known pre-generation or released failures.
 * Incomplete, unrecognised or gateway responses cannot prove an outcome.
 */
export function mayStartFreshAfterFailure(status: number, error: unknown): boolean {
  if (typeof error !== "string") return false;
  const definitive: Record<string, number> = {
    search_query_sensitive: 400,
    invalid_search_mode: 400,
    invalid_prompt: 400,
    invalid_request_body: 400,
    request_body_too_large: 413,
    authentication_required: 401,
    conversation_not_found: 404,
    provider_capacity_reached: 429,
    preview_access_required: 403,
    usage_limit_reached: 429,
    provider_rejected_request: 502,
    message_storage_unavailable: 503,
    generation_not_enabled: 503,
    provider_not_configured: 503,
    generation_configuration_invalid: 503,
    conversation_history_unavailable: 503,
    service_temporarily_unavailable: 503,
  };
  return Object.hasOwn(definitive,error) && definitive[error] === status;
}
