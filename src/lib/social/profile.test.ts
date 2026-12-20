import { describe, it, expect, vi } from "vitest";
import { normalizeUsername, validateProfileDetails, socialProfilesEnabled } from "./profile";

describe("social profile input", () => {
  it("normalizes ASCII usernames", () => {
    expect(normalizeUsername("  JayJay_01 ")).toBe("jayjay_01");
    expect(normalizeUsername("a12")).toBe("a12");
  });
  it("rejects reserved, invalid and lookalike handles", () => {
    for (const value of ["novara", "Novara_support", "support", "Welcome", "ab", "123abc", "a-b", "a b", "jаy", "a".repeat(25)]) expect(normalizeUsername(value)).toBeNull();
  });
  it("validates display name and bio", () => {
    expect(validateProfileDetails("  Jay Jay  ", "My work")).toEqual({display_name:"Jay Jay",bio:"My work"});
    expect(validateProfileDetails("a", "")).toBeNull();
    expect(validateProfileDetails("a".repeat(49), "")).toBeNull();
    expect(validateProfileDetails("Jay", "a".repeat(281))).toBeNull();
    expect(validateProfileDetails("Jay\nJay", "")).toBeNull();
  });
  it("is opt-in at deployment level", () => {
    vi.stubEnv("NOVARA_SOCIAL_PROFILES_ENABLED", "");
    try {
      expect(socialProfilesEnabled()).toBe(false);
      vi.stubEnv("NOVARA_SOCIAL_PROFILES_ENABLED", "true");
      expect(socialProfilesEnabled()).toBe(true);
    } finally { vi.unstubAllEnvs(); }
  });
});
