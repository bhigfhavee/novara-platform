import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IntelligentWorkspace } from "./workspace-view";

describe("NOVARA Intelligent home", () => {
  it("disables chat creation and explains unavailable storage", () => {
    const markup = renderToStaticMarkup(<IntelligentWorkspace conversations={[]} storageReady={false} />);
    expect(markup).toContain("Chats are temporarily unavailable");
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>/);
  });
  it("offers direct chat creation without a title or workspace", () => {
    const markup = renderToStaticMarkup(<IntelligentWorkspace conversations={[]} storageReady />);
    expect(markup).toContain("Start a new chat");
    expect(markup).not.toContain('disabled=""');
    expect(markup).not.toContain('name="title"');
    expect(markup).not.toContain('name="workspaceId"');
  });
  it("links saved conversations", () => {
    const markup = renderToStaticMarkup(<IntelligentWorkspace storageReady conversations={[{id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",title:"Product research",updated_at:"2026-12-15T12:00:00.000Z"}]} />);
    expect(markup).toContain("Product research");
    expect(markup).toContain('href="/app/intelligent/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
  });
  it("shows safe creation and validation errors", () => {
    expect(renderToStaticMarkup(<IntelligentWorkspace conversations={[]} storageReady error="storage" />)).toContain("Unable to create a chat");
    expect(renderToStaticMarkup(<IntelligentWorkspace conversations={[]} storageReady error="title" />)).toContain("120 characters or fewer");
  });
});
