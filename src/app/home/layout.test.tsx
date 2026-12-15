import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomeLayout from "./layout";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  redirect: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));
vi.mock("@/app/auth/actions", () => ({ signOut: mocks.signOut }));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

describe("NOVARA /home access boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.createClient.mockResolvedValue({
      auth: { getClaims: vi.fn(async () => ({ data: { claims: { email: "member@example.com" } }, error: null })) },
    });
  });

  it("renders the dashboard shell only after server-side claims verification and uses standalone destinations", async () => {
    const markup = renderToStaticMarkup(await HomeLayout({ children: <div>Private dashboard content</div> }));
    expect(markup).toContain("Private dashboard content");
    expect(markup).toContain("member@example.com");
    expect(markup).toContain("NOVARA Hub home");
    expect(markup).toContain('href="/app/applications"');
    expect(markup).toContain('href="/app/workspaces"');
    expect(markup).not.toContain('href="/app#');
    expect(markup).toContain("Sign out");
    expect(mocks.createClient).toHaveBeenCalledOnce();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("redirects to configuration guidance when Supabase is not configured", async () => {
    mocks.isSupabaseConfigured.mockReturnValue(false);
    await expect(HomeLayout({ children: <div>Private dashboard content</div> }))
      .rejects.toThrow("REDIRECT:/login?error=configuration&next=%2Fhome");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated requests before rendering private content", async () => {
    mocks.createClient.mockResolvedValue({
      auth: { getClaims: vi.fn(async () => ({ data: { claims: null }, error: null })) },
    });
    await expect(HomeLayout({ children: <div>Private dashboard content</div> }))
      .rejects.toThrow("REDIRECT:/login?next=%2Fhome");
  });

  it("fails closed when claims verification returns an error", async () => {
    mocks.createClient.mockResolvedValue({
      auth: { getClaims: vi.fn(async () => ({ data: { claims: null }, error: new Error("invalid session") })) },
    });
    await expect(HomeLayout({ children: <div>Private dashboard content</div> }))
      .rejects.toThrow("REDIRECT:/login?next=%2Fhome");
  });
});
