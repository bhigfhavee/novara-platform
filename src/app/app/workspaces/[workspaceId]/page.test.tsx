import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WorkspacePage from "./page";

const { createClient, getAuthenticatedUser } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getAuthenticatedUser: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("@/lib/supabase/auth", () => ({ getAuthenticatedUser }));

function mockSupabase(role: "owner" | "admin" | "member") {
  const workspaceQuery = {
    select: vi.fn(() => workspaceQuery),
    eq: vi.fn(() => workspaceQuery),
    maybeSingle: vi.fn(async () => ({
      data: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Product Lab", created_at: "2026-12-01T00:00:00.000Z" },
      error: null,
    })),
  };
  const projectsQuery = {
    select: vi.fn(() => projectsQuery),
    eq: vi.fn(() => projectsQuery),
    order: vi.fn(async () => ({
      data: [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Research", created_at: "2026-12-02T00:00:00.000Z" }],
      error: null,
    })),
  };
  const membershipQuery = {
    select: vi.fn(() => membershipQuery),
    eq: vi.fn(() => membershipQuery),
    maybeSingle: vi.fn(async () => ({ data: { role }, error: null })),
  };
  createClient.mockResolvedValue({
    from: vi.fn((table: string) => {
      if (table === "workspaces") return workspaceQuery;
      if (table === "projects") return projectsQuery;
      return membershipQuery;
    }),
  });
  getAuthenticatedUser.mockResolvedValue({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", email: "member@example.invalid" });
}

const params = Promise.resolve({ workspaceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" });

describe("workspace detail management", () => {
  beforeEach(() => vi.clearAllMocks());

  it("allows owners to see workspace settings and project rename controls", async () => {
    mockSupabase("owner");
    const markup = renderToStaticMarkup(await WorkspacePage({ params, searchParams: Promise.resolve({}) }));
    expect(markup).toContain("Workspace details");
    expect(markup).toContain("Save workspace name");
    expect(markup).toContain("Research");
    expect(markup).toContain("Save name");
  });

  it("does not show workspace settings to ordinary members", async () => {
    mockSupabase("member");
    const markup = renderToStaticMarkup(await WorkspacePage({ params, searchParams: Promise.resolve({}) }));
    expect(markup).not.toContain("Workspace details");
    expect(markup).not.toContain("Save workspace name");
    expect(markup).toContain("Save name");
  });
});
