export const CHAT_HISTORY_PAGE_SIZE = 50;
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const MESSAGE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isMessageCursor(value: unknown): value is string {
  return typeof value === "string" && MESSAGE_ID_PATTERN.test(value);
}

// PostgREST raw filters accept only validated database timestamps and UUIDs.
export function olderMessagesFilter(anchor: { id: string; created_at: string }): string | null {
  const timestamp = anchor.created_at;
  if (!isMessageCursor(anchor.id) || !TIMESTAMP_PATTERN.test(timestamp) || !Number.isFinite(Date.parse(timestamp))) return null;
  return "created_at.lt." + timestamp + ",and(created_at.eq." + timestamp + ",id.lt." + anchor.id + ")";
}

export function conversationHistoryPage<T extends { id: string }>(newestFirst: readonly T[]) {
  const page = newestFirst.slice(0, CHAT_HISTORY_PAGE_SIZE);
  return {
    messages: [...page].reverse(),
    olderCursor: newestFirst.length > CHAT_HISTORY_PAGE_SIZE ? page.at(-1)?.id ?? null : null,
  };
}
