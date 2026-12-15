import { describe, expect, it, vi } from "vitest";
import { getAuthenticatedUser } from "./auth";

function makeClient(claimsResult: unknown, userResult: unknown) {
  const client = {
    auth: {
      getClaims: vi.fn(async () => claimsResult),
      getUser: vi.fn(async () => userResult),
    },
  };
  return client as unknown as typeof client & Parameters<typeof getAuthenticatedUser>[0];
}

describe("getAuthenticatedUser", () => {
  it("uses verified JWT claims when available", async () => {
    const client = makeClient(
      { data: { claims: { sub: "user-1", email: "member@example.com" } }, error: null },
      { data: { user: null }, error: null },
    );
    await expect(getAuthenticatedUser(client)).resolves.toEqual({
      id: "user-1",
      email: "member@example.com",
    });
    expect(client.auth.getUser).not.toHaveBeenCalled();
  });

  it("falls back to an authoritative user lookup when claims verification errors", async () => {
    const client = makeClient(
      { data: { claims: null }, error: new Error("claims unavailable") },
      { data: { user: { id: "user-2", email: "fallback@example.com" } }, error: null },
    );
    await expect(getAuthenticatedUser(client)).resolves.toEqual({
      id: "user-2",
      email: "fallback@example.com",
    });
    expect(client.auth.getUser).toHaveBeenCalledOnce();
  });

  it("falls back when claims are absent without an error", async () => {
    const client = makeClient(
      { data: { claims: null }, error: null },
      { data: { user: { id: "user-3", email: null } }, error: null },
    );
    await expect(getAuthenticatedUser(client)).resolves.toEqual({ id: "user-3", email: null });
  });

  it("fails closed when neither claims nor the user can be verified", async () => {
    const client = makeClient(
      { data: { claims: null }, error: new Error("invalid token") },
      { data: { user: null }, error: new Error("no valid session") },
    );
    await expect(getAuthenticatedUser(client)).resolves.toBeNull();
  });

  it("fails closed if both verification methods throw", async () => {
    const client = {
      auth: {
        getClaims: vi.fn(async () => { throw new Error("network error"); }),
        getUser: vi.fn(async () => { throw new Error("network error"); }),
      },
    } as unknown as Parameters<typeof getAuthenticatedUser>[0];
    await expect(getAuthenticatedUser(client)).resolves.toBeNull();
  });
});
