import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), isSupabaseConfigured: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
  isSupabaseConfigured: mocks.isSupabaseConfigured,
}));
import { GET } from "./route";

function makeRequest(query: string) {
  return new NextRequest(`https://novara.example/auth/callback?${query}`);
}

describe("email confirmation callback", () => {
  const exchangeCodeForSession = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSupabaseConfigured.mockReturnValue(true);
    exchangeCodeForSession.mockResolvedValue({ error: null });
    mocks.createClient.mockResolvedValue({ auth: { exchangeCodeForSession } });
  });

  it("exchanges the confirmation code and redirects to private Hub home", async () => {
    const response = await GET(makeRequest("code=valid-code&next=%2Fapp"));
    expect(exchangeCodeForSession).toHaveBeenCalledWith("valid-code");
    expect(response.headers.get("location")).toBe("https://novara.example/home");
  });

  it("routes a valid recovery code to the password reset form", async () => {
    const response = await GET(makeRequest("code=recovery-code&flow=recovery"));
    expect(exchangeCodeForSession).toHaveBeenCalledWith("recovery-code");
    expect(response.headers.get("location")).toBe("https://novara.example/reset-password");
  });

  it("keeps recovery redirects fixed even when an untrusted next parameter is supplied", async () => {
    const response = await GET(makeRequest("code=recovery-code&flow=recovery&next=%2F%2Fevil.example"));
    expect(response.headers.get("location")).toBe("https://novara.example/reset-password");
  });

  it.each([
    ["protocol-relative URL", "%2F%2Fevil.example"],
    ["backslash URL", "%2F%5Cevil.example"],
    ["unapproved local path", "%2Fadmin"],
  ])("ignores a %s as the post-confirmation destination", async (_label, next) => {
    const response = await GET(makeRequest(`code=valid-code&next=${next}`));
    expect(response.headers.get("location")).toBe("https://novara.example/home");
  });

  it("returns a configuration error when Supabase is not configured", async () => {
    mocks.isSupabaseConfigured.mockReturnValue(false);
    const response = await GET(makeRequest("code=valid-code&next=%2Fapp"));
    expect(response.headers.get("location")).toBe("https://novara.example/login?error=configuration");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("returns a callback error when no confirmation code is supplied", async () => {
    const response = await GET(makeRequest("next=%2Fapp"));
    expect(response.headers.get("location")).toBe("https://novara.example/login?error=callback&next=%2Fhome");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("returns a callback error when code exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: new Error("Invalid or expired code") });
    const response = await GET(makeRequest("code=expired-code&next=%2Fapp"));
    expect(response.headers.get("location")).toBe("https://novara.example/login?error=callback&next=%2Fhome");
  });
});
