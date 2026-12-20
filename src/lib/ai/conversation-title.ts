export const DEFAULT_CONVERSATION_TITLE = "New conversation";
export const CONVERSATION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateConversationTitle(value: string): string | null {
  const title = value.trim();
  if (!title || Array.from(title).length > 120 || Array.from(title).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  return title;
}

export function deriveConversationTitle(prompt: string): string {
  const compact = Array.from(prompt).map(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? " " : c).join("").replace(/\s+/g, " ").trim();
  const chars = Array.from(compact);
  if (!chars.length) return DEFAULT_CONVERSATION_TITLE;
  return chars.length <= 60 ? compact : chars.slice(0, 59).join("").trimEnd() + "…";
}
