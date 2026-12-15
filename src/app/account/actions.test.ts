import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateDisplayName } from "./actions";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
  updateUser: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

describe("updateDisplayName server action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((destination: string) => {
      throw new Error(`REDIRECT:${destination}`);
    });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "verified-user" } }, error: null });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.createClient.mockResolvedValue({
      auth: { getUser: mocks.getUser, updateUser: mocks.updateUser },
    });
  });

  it("updates only the current authenticated user's display metadata", async () => {
    const formData = new FormData();
    formData.set("displayName", "  Jay Jay  ");

    await expect(updateDisplayName(formData))
      .rejects.toThrow("REDIRECT:/account?notice=profile-updated");

    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(mocks.updateUser).toHaveBeenCalledOnce();
    expect(mocks.updateUser).toHaveBeenCalledWith({
      data: { display_name: "Jay Jay" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/account");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/home");
  });

  it("rejects control characters and invalid lengths before creating a client", async () => {
    const formData = new FormData();
    formData.set("displayName", "Jay\nJay");

    await expect(updateDisplayName(formData))
      .rejects.toThrow("REDIRECT:/account?error=invalid-name");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("requires an authenticated server-side session", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error("no session") });
    const formData = new FormData();
    formData.set("displayName", "Jay Jay");

    await expect(updateDisplayName(formData))
      .rejects.toThrow("REDIRECT:/login?next=%2Faccount");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
});
