import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WorkspacesPage from "./page";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient }));

function mockSupabase(workspaces: Array<{ id: string; name: string; created_at: string }> | null, error: unknown = null) {
  const query = {
    select: vi.fn(() => query),
    order: vi.fn(async () => ({ data: workspaces, error })),
  };
  createClient.mockResolvedValue({ from: vi.fn(() => query) });
}

describe("standalone NOVARA workspaces page", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists real workspaces and links to their detail routes", async () => {
    mockSupabase([{ id: "123", name: "Product Lab", created_at: "2026-12-01T00:00:00.000Z" }]);
    const markup = renderToStaticMarkup(await WorkspacesPage({ searchParams: Promise.resolve({}) }));
    expect(markup).toContain("Your workspaces");
    expect(markup).toContain("Product Lab");
    expect(markup).toContain('href="/app/workspaces/123"');
    expect(markup).toContain("Create workspace");
  });

  it("shows a useful empty state", async () => {
    mockSupabase([]);
    const markup = renderToStaticMarkup(await WorkspacesPage({ searchParams: Promise.resolve({}) }));
    expect(markup).toContain("No workspaces yet");
  });

  it("does not fabricate workspace data when loading fails", async () => {
    mockSupabase(null, new Error("database unavailable"));
    const markup = renderToStaticMarkup(await WorkspacesPage({ searchParams: Promise.resolve({}) }));
    expect(markup).toContain("Workspaces could not be loaded");
    expect(markup).not.toContain("No workspaces yet");
  });

  it("shows validation and creation errors", async () => {
    mockSupabase([]);
    const invalidName = renderToStaticMarkup(await WorkspacesPage({ searchParams: Promise.resolve({ error: "workspace-name" }) }));
    const createError = renderToStaticMarkup(await WorkspacesPage({ searchParams: Promise.resolve({ error: "workspace-create" }) }));
    expect(invalidName).toContain("Workspace names must contain");
    expect(createError).toContain("The workspace could not be created");
  });
});
