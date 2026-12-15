import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountLayout from "./layout";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getAuthenticatedUser: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  redirect: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));
vi.mock("@/lib/supabase/auth", () => ({ getAuthenticatedUser: mocks.getAuthenticatedUser }));
vi.mock("@/components/theme-control", () => ({ ThemeControl: () => <div>Appearance control</div> }));
vi.mock("@/app/auth/actions", () => ({ signOut: mocks.signOut }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

describe("NOVARA account route boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.createClient.mockResolvedValue({ auth: {} });
    mocks.getAuthenticatedUser.mockResolvedValue({ id: "user-1", email: "member@example.com" });
  });

  it("renders account settings inside the authenticated platform shell", async () => {
    const markup = renderToStaticMarkup(await AccountLayout({ children: <div>Account settings content</div> }));
    expect(markup).toContain("Account settings content");
    expect(markup).toContain("member@example.com");
    expect(markup).toContain('href="/account" aria-current="page"');
    expect(markup).toContain("Appearance control");
    expect(markup).toContain("Sign out");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("redirects when Supabase is not configured", async () => {
    mocks.isSupabaseConfigured.mockReturnValue(false);
    await expect(AccountLayout({ children: <div>Private content</div> }))
      .rejects.toThrow("REDIRECT:/login?error=configuration&next=%2Faccount");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("fails closed when the session cannot be verified", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue(null);
    await expect(AccountLayout({ children: <div>Private content</div> }))
      .rejects.toThrow("REDIRECT:/login?error=session&next=%2Faccount");
  });
});
