import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IntelligentWorkspace } from "./workspace-view";

describe("NOVARA Intelligent workspace", () => {
  it("communicates the private workspace without a hardcoded generation status", () => {
    const markup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady={false} />,
    );

    expect(markup).toContain("NOVARA Intelligent");
    expect(markup).toContain("Storage setup pending");
    expect(markup).toContain("A private place to develop your thinking.");
    expect(markup).not.toContain("AI generation remains disabled");
    expect(markup).not.toContain("Not enabled yet");
  });

  it("renders a conversation creation form only when storage is ready", () => {
    const readyMarkup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady />,
    );
    const pendingMarkup = renderToStaticMarkup(
      <IntelligentWorkspace conversations={[]} storageReady={false} />,
    );

    expect(readyMarkup).toContain('name="title"');
    expect(readyMarkup).toContain("Create conversation");
    expect(pendingMarkup).not.toContain('name="title"');
    expect(pendingMarkup).toContain("awaiting database review");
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
    expect(markup).toContain('href="/app/intelligent/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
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
});
