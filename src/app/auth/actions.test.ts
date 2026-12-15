import { beforeEach, describe, expect, it, vi } from "vitest";
import { signIn } from "./actions";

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
});
