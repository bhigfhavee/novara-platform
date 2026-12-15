import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SettingsPage from "./page";

describe("NOVARA Hub settings", () => {
  it("renders the existing appearance preferences and account destinations", () => {
    const markup = renderToStaticMarkup(<SettingsPage />);

    expect(markup).toContain("Settings");
    expect(markup).toContain("Appearance");
    expect(markup).toContain('aria-label="Appearance"');
    expect(markup).toContain('<option value="system" selected="">System</option>');
    expect(markup).toContain('<option value="light">Light</option>');
    expect(markup).toContain('<option value="dark">Dark</option>');
    expect(markup).toContain('href="/account"');
    expect(markup).toContain('href="/forgot-password"');
    expect(markup).toContain('href="/app"');
  });

  it("does not advertise unimplemented settings controls", () => {
    const markup = renderToStaticMarkup(<SettingsPage />);

    expect(markup).not.toContain("Multi-factor authentication");
    expect(markup).not.toContain("Active sessions");
    expect(markup).not.toContain("Billing");
    expect(markup).not.toContain("Notifications");
  });
});
