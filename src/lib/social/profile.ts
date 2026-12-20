const reserved = new Set(["welcome", "creators", "developers", "support", "admin", "administrator", "official", "moderator", "system", "staff", "security", "help", "billing"]);

export function socialProfilesEnabled() {
  return process.env.NOVARA_SOCIAL_PROFILES_ENABLED === "true";
}

export function normalizeUsername(value: string) {
  const username = value.trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{2,23}$/.test(username) || username.startsWith("novara") || reserved.has(username)) return null;
  return username;
}

export function validateProfileDetails(displayName: string, bio: string) {
  const name = displayName.trim();
  const about = bio.trim();
  const length = Array.from(name).length;
  if (length < 2 || length > 48 || Array.from(name).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) || Array.from(about).length > 280) return null;
  return { display_name: name, bio: about };
}
