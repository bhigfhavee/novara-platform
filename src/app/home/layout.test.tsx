import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomeLayout from "./layout";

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

describe("NOVARA /home access boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.createClient.mockResolvedValue({ auth: {} });
    mocks.getAuthenticatedUser.mockResolvedValue({ id: "user-1", email: "member@example.com" });
  });

  it("renders the dashboard shell only after server-side user verification", async () => {
    const markup = renderToStaticMarkup(await HomeLayout({ children: <div>Private dashboard content</div> }));
    expect(markup).toContain("Private dashboard content");
    expect(markup).toContain("member@example.com");
    expect(markup).toContain("NOVARA Hub home");
    expect(markup).toContain('href="/app/applications"');
    expect(markup).not.toContain('href="/app/workspaces"');
    expect(markup).toContain('href="/app/settings"');
    expect(markup).not.toContain('href="/app#');
    expect(markup).toContain("Appearance control");
    expect(markup).toContain("Sign out");
    expect(mocks.createClient).toHaveBeenCalledOnce();
    expect(mocks.getAuthenticatedUser).toHaveBeenCalledOnce();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("redirects to configuration guidance when Supabase is not configured", async () => {
    mocks.isSupabaseConfigured.mockReturnValue(false);
    await expect(HomeLayout({ children: <div>Private dashboard content</div> }))
      .rejects.toThrow("REDIRECT:/login?error=configuration&next=%2Fhome");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.getAuthenticatedUser).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated requests before rendering private content", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue(null);
    await expect(HomeLayout({ children: <div>Private dashboard content</div> }))
      .rejects.toThrow("REDIRECT:/login?error=session&next=%2Fhome");
  });

  it("fails closed when neither claims nor the user can be verified", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue(null);
    await expect(HomeLayout({ children: <div>Private dashboard content</div> }))
      .rejects.toThrow("REDIRECT:/login?error=session&next=%2Fhome");
  });
});
