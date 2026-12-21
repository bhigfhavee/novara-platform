import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "./page";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient }));

function mockSupabase(workspaces: Array<{ id: string; name: string; created_at: string }> | null, count: number | null = workspaces?.length ?? 0, error: unknown = null, displayName?: string, conversations: Array<{id:string;title:string;updated_at:string}> = [], historyError: unknown = null) {
  const query = {
    select: vi.fn(() => query),
    order: vi.fn(() => query),
    limit: vi.fn(async () => ({ data: workspaces, count, error })),
  };
  createClient.mockResolvedValue({
    auth: {
      getClaims: vi.fn(async () => ({ data: { claims: { email: "jay@example.com" } } })),
      getUser: vi.fn(async () => ({ data: { user: { user_metadata: displayName ? { display_name: displayName } : {} } } })),
    },
    from: vi.fn((table: string) => table === "intelligent_conversations" ? {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({data: conversations, error: historyError})),
    } : query),
  });
}

describe("NOVARA authenticated home dashboard", () => {
  beforeEach(() => vi.clearAllMocks());
  it("shows signed-in context, actual workspace data, and direct route links", async () => {
    mockSupabase([{ id: "123", name: "Product Lab", created_at: "2026-12-01T00:00:00.000Z" }]);
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("Welcome back, jay.");
    expect(markup).toContain("Product Lab");
    expect(markup).toContain("NOVARA Intelligent");
    expect(markup).not.toContain("PRIVATE DEVELOPMENT PREVIEW");
    expect(markup).not.toContain("not yet an operational AI assistant");
    expect(markup).toContain('href="/app/intelligent"');
    expect(markup).toContain('href="/app/workspaces"');
    expect(markup).toContain('href="/app/applications"');
    expect(markup).toContain('href="/app/workspaces/123"');
    expect(markup).not.toContain('href="/app#');
    expect(markup).not.toContain("Storage used");
    expect(markup).not.toContain("AI requests");
  });

  it("uses the saved profile display name instead of the email prefix", async () => {
    mockSupabase([], 0, null, "Jay Jay");
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("Welcome back, Jay Jay.");
  });
  it("shows a useful empty state when there are no workspaces", async () => {
    mockSupabase([]);
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("No workspaces yet");
    expect(markup).toContain("Create a workspace");
    expect(markup).toContain('href="/app/workspaces"');
  });
  it("does not fabricate workspace data when the query fails", async () => {
    mockSupabase(null, null, new Error("database unavailable"));
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("Workspace information is unavailable");
  });
  it("reports total workspace count while limiting the dashboard preview", async () => {
    mockSupabase([{ id: "123", name: "Product Lab", created_at: "2026-12-01T00:00:00.000Z" }], 7);
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("Workspaces · 7");
    expect(markup).toContain("Showing 4 of 7 workspaces");
    expect(markup).toContain('href="/app/workspaces">View all workspaces</a>');
  });
});

describe("Hub recent conversations", () => {
  it("links to actual recent conversations", async () => {
    mockSupabase([], 0, null, undefined, [{id:"chat-1",title:"Research notes",updated_at:"2026-12-20T00:00:00Z"}]);
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("Research notes");
    expect(markup).toContain('href="/app/intelligent/chat-1"');
  });
  it("distinguishes unavailable history from empty history", async () => {
    mockSupabase([], 0, null, undefined, [], new Error("unavailable"));
    const markup = renderToStaticMarkup(await HomePage());
    expect(markup).toContain("Recent conversations are temporarily unavailable.");
    expect(markup).not.toContain("Your recent conversations will appear here.");
  });
});
