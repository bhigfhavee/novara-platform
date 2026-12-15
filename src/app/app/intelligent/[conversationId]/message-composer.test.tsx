import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { IntelligentMessageComposer } from "./message-composer";

describe("NOVARA Intelligent message composer", () => {
  it("keeps generation blocked until the server enables it", () => {
    const markup = renderToStaticMarkup(
      <IntelligentMessageComposer
        conversationId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
        enabled={false}
      />,
    );

    expect(markup).toContain("GENERATION NOT ENABLED");
    expect(markup).toContain("owner-approved user, workspace, and provider-wide usage budgets");
    expect(markup).not.toContain("intelligent-message-input");
  });

  it("renders the bounded message form only when generation is enabled", () => {
    const markup = renderToStaticMarkup(
      <IntelligentMessageComposer
        conversationId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
        enabled
      />,
    );

    expect(markup).toContain('maxLength="12000"');
    expect(markup).toContain("Write a message to NOVARA Intelligent");
    expect(markup).toContain("Send message");
    expect(markup).toContain("Usage limits are checked before every provider request.");
  });
});
