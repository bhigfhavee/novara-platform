import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IntelligentWorkspace } from "./workspace-view";

describe("NOVARA Intelligent workspace", () => {
  it("renders the standalone product prompt and chat history", () => {
    const markup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady />,
    );
    expect(markup).toContain("What's on your mind?");
    expect(markup).toContain("Chat history");
    expect(markup).toContain("Message NOVARA Intelligent");
    expect(markup).toContain("Search your chats");
  });

  it("does not render the composer when conversation storage is unavailable", () => {
    const markup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady={false} />,
    );
    expect(markup).toContain("Storage setup pending");
    expect(markup).toContain("Conversation storage is not available");
    expect(markup).not.toContain("Message NOVARA Intelligent");
  });

  it("renders saved conversations with standalone routes", () => {
    const markup = renderToStaticMarkup(
      <IntelligentWorkspace
        storageReady
        conversations={[{
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          title: "Product research",
          updated_at: "2026-12-15T12:00:00.000Z",
        }]}
      />,
    );
    expect(markup).toContain("Product research");
    expect(markup).toContain('href="/intelligent/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
  });

  it("shows storage and title validation errors", () => {
    const storageMarkup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady={false} error="storage" />,
    );
    const titleMarkup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady error="title" />,
    );
    expect(storageMarkup).toContain("database migration must be reviewed");
    expect(titleMarkup).toContain("120 characters or fewer");
  });

  it("reports when a chat search has no matching results", () => {
    const markup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady searchQuery="missing" />,
    );
    expect(markup).toContain("No chats match that search.");
  });
});
