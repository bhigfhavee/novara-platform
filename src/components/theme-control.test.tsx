import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeControl } from "./theme-control";

describe("NOVARA theme control", () => {
  it("offers system, light, and dark appearance preferences", () => {
    const markup = renderToStaticMarkup(<ThemeControl />);
    expect(markup).toContain('aria-label="Appearance"');
    expect(markup).toContain('<option value="system" selected="">System</option>');
    expect(markup).toContain('<option value="light">Light</option>');
    expect(markup).toContain('<option value="dark">Dark</option>');
  });
});
