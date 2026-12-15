import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "./page";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getAuthenticatedUser: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  redirect: vi.fn(),
  signIn: vi.fn(),
  resendConfirmation: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));
vi.mock("@/lib/supabase/auth", () => ({ getAuthenticatedUser: mocks.getAuthenticatedUser }));
vi.mock("@/app/auth/actions", () => ({
  signIn: mocks.signIn,
  resendConfirmation: mocks.resendConfirmation,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

describe("NOVARA login return destination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.createClient.mockResolvedValue({ auth: {} });
    mocks.getAuthenticatedUser.mockResolvedValue(null);
  });

  it("preserves /account in the sign-in form's validated next field", async () => {
    const markup = renderToStaticMarkup(await LoginPage({
      searchParams: Promise.resolve({ next: "/account" }),
    }));
    expect(markup).toContain('name="next" value="/account"');
  });

  it("redirects an already authenticated user to /account", async () => {
    mocks.getAuthenticatedUser.mockResolvedValue({ id: "user-1", email: "member@example.com" });
    await expect(LoginPage({ searchParams: Promise.resolve({ next: "/account" }) }))
      .rejects.toThrow("REDIRECT:/account");
  });

  it("does not reflect an external redirect URL into the sign-in form", async () => {
    const markup = renderToStaticMarkup(await LoginPage({
      searchParams: Promise.resolve({ next: "https://attacker.example" }),
    }));
    expect(markup).toContain('name="next" value="/home"');
    expect(markup).not.toContain("attacker.example");
  });
});
