import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "./page";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("./actions", () => ({ updateDisplayName: vi.fn() }));

describe("NOVARA account settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
  });

  it("renders the authenticated user's profile and password reset path", async () => {
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: {
            id: "user-1",
            email: "member@example.com",
            created_at: "2026-12-01T00:00:00.000Z",
            user_metadata: { display_name: "Jay Jay" },
          } },
          error: null,
        })),
      },
    });

    const markup = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({}) }));
    expect(markup).toContain("Your account");
    expect(markup).toContain('value="Jay Jay"');
    expect(markup).toContain('value="member@example.com"');
    expect(markup).not.toContain("Used for display only");
    expect(markup).toContain('href="/forgot-password"');
    expect(markup).toContain("December 1, 2026");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("fails closed when there is no verified user", async () => {
    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: new Error("unauthenticated") })) },
    });
    await expect(AccountPage({ searchParams: Promise.resolve({}) }))
      .rejects.toThrow("REDIRECT:/login?next=%2Faccount");
  });
});
