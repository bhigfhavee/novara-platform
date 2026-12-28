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
        savedMessageIds={[]}
        enabled={false}
      />,
    );

    expect(markup).toContain("AI service unavailable");
    expect(markup).toContain("disabled");
    expect(markup).toContain("intelligent-message-input");
  });

  it("renders the bounded message form only when generation is enabled", () => {
    const markup = renderToStaticMarkup(
      <IntelligentMessageComposer
        conversationId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
        savedMessageIds={[]}
        enabled
      />,
    );

    expect(markup).toContain('maxLength="12000"');
    expect(markup).toContain("Ask anything");
    expect(markup).toContain("Send");
    expect(markup).toContain("AI can make mistakes.");
    expect(markup).toContain("Web search");
    expect(markup).toContain('value="auto" selected=""');
    expect(markup).toContain('value="on"');
    expect(markup).toContain('value="off"');
    expect(markup).toContain("Avoid private details.");
  });
});
