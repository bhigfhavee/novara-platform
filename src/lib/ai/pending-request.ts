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
