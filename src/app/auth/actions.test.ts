import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signIn, signUp, sendPasswordReset } from "./actions";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

describe("signIn return destination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.createClient.mockResolvedValue({
      auth: { signInWithPassword: mocks.signInWithPassword },
    });
  });

  function credentials(next: string) {
    const formData = new FormData();
    formData.set("email", " MEMBER@example.com ");
    formData.set("password", "correct-horse");
    formData.set("next", next);
    return formData;
  }

  it("returns an authenticated user to the account page", async () => {
    await expect(signIn(credentials("/account"))).rejects.toThrow("REDIRECT:/account");
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: "member@example.com",
      password: "correct-horse",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("preserves the account destination after an unconfirmed-email error", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { code: "email_not_confirmed" } });
    await expect(signIn(credentials("/account")))
      .rejects.toThrow("REDIRECT:/login?error=email-not-confirmed&next=%2Faccount");
  });

  it("rejects external and unknown redirect destinations", async () => {
    await expect(signIn(credentials("https://attacker.example")))
      .rejects.toThrow("REDIRECT:/home");
  });

  it("fails closed when Supabase is not configured", async () => {
    mocks.isSupabaseConfigured.mockReturnValue(false);
    await expect(signIn(credentials("/account")))
      .rejects.toThrow("REDIRECT:/login?error=configuration");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  afterEach(() => { vi.unstubAllEnvs(); });

  it("uses the configured origin for signup and recovery", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    const signup = vi.fn().mockResolvedValue({data:{session:null},error:null});
    const reset = vi.fn().mockResolvedValue({error:null});
    mocks.createClient.mockResolvedValue({auth:{signUp:signup,resetPasswordForEmail:reset}});
    await expect(signUp(credentials("/home"))).rejects.toThrow("notice=confirm-email");
    expect(signup).toHaveBeenCalledWith(expect.objectContaining({
      options:{emailRedirectTo:"http://localhost:3000/auth/callback"},
    }));
    await expect(sendPasswordReset(credentials("/home"))).rejects.toThrow("notice=sent");
    expect(reset).toHaveBeenCalledWith("member@example.com", {
      redirectTo:"http://localhost:3000/auth/callback?flow=recovery",
    });
  });

  it.each(["", "malformed", "https://remote.invalid", "http://remote.invalid", "https://x@y.invalid"])(
    "rejects invalid callback settings before invoking Auth (%s)", async site => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL",site);
      await expect(signUp(credentials("/app"))).rejects.toThrow("error=configuration");
      await expect(sendPasswordReset(credentials("/app"))).rejects.toThrow("error=configuration");
      expect(mocks.createClient).not.toHaveBeenCalled();
    },
  );
});
