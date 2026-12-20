import { describe, it, expect } from "vitest";
import { deriveConversationTitle, validateConversationTitle, DEFAULT_CONVERSATION_TITLE } from "./conversation-title";
describe("conversation titles", () => {
  it("validates trimmed titles and rejects controls", () => {
    expect(validateConversationTitle("  My project  ")).toBe("My project");
    expect(validateConversationTitle("   ")).toBeNull();
    expect(validateConversationTitle("a".repeat(121))).toBeNull();
    expect(validateConversationTitle("a\nb")).toBeNull();
  });
  it("derives bounded titles from the actual prompt without a provider", () => {
    expect(deriveConversationTitle("  Help me\n with a project  ")).toBe("Help me with a project");
    expect(deriveConversationTitle("\t\n")).toBe(DEFAULT_CONVERSATION_TITLE);
    expect(Array.from(deriveConversationTitle("🧪".repeat(100))).length).toBe(60);
  });
});
