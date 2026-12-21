import { describe, expect, it } from "vitest";
import { CHAT_HISTORY_PAGE_SIZE, isMessageCursor, olderMessagesFilter, conversationHistoryPage } from "./conversation-history";
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
describe("conversation history pagination", () => {
  it("accepts only UUID cursors", () => {
    expect(isMessageCursor(id)).toBe(true);
    for (const value of [null, undefined, [id], "x", id + ",id.gt.0", ""]) expect(isMessageCursor(value)).toBe(false);
  });
  it("preserves timestamp precision and UUID ordering", () => {
    const created_at = "2026-12-20T13:14:15.123456+00:00";
    expect(olderMessagesFilter({id, created_at})).toBe("created_at.lt." + created_at + ",and(created_at.eq." + created_at + ",id.lt." + id + ")");
  });
  it("rejects malformed timestamp and filter injection", () => {
    expect(olderMessagesFilter({id: id + ",id.gt.0", created_at: "2026-12-20T13:14:15Z"})).toBeNull();
    expect(olderMessagesFilter({id, created_at: "2026-12-20T13:14:15Z),id.gt.0"})).toBeNull();
    expect(olderMessagesFilter({id, created_at: "2026-99-99T13:14:15Z"})).toBeNull();
  });
  it("returns an ordered bounded page and its oldest cursor without mutation", () => {
    const rows = Array.from({length: CHAT_HISTORY_PAGE_SIZE + 1}, (_,i)=>({id:String(100-i)}));
    const result = conversationHistoryPage(rows);
    expect(result.messages).toHaveLength(CHAT_HISTORY_PAGE_SIZE);
    expect(result.messages[0].id).toBe(String(101-CHAT_HISTORY_PAGE_SIZE));
    expect(result.messages.at(-1)?.id).toBe("100");
    expect(result.olderCursor).toBe(result.messages[0].id);
    expect(rows[0].id).toBe("100");
  });
  it("ends pagination when no earlier rows remain", () => {
    expect(conversationHistoryPage([{id:"a"}]).olderCursor).toBeNull();
    expect(conversationHistoryPage([])).toEqual({messages:[],olderCursor:null});
  });
});
