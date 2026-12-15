import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("NOVARA landing page", () => {
  it("communicates the platform purpose and current foundation status", () => {
    const markup = renderToStaticMarkup(<HomePage />);
    expect(markup).toContain("Useful technology.");
    expect(markup).toContain("Connected by design.");
    expect(markup).toContain("Platform foundation in progress");
  });

  it("provides account entry points and lists all eight planned products", () => {
    const markup = renderToStaticMarkup(<HomePage />);
    for (const product of [
      "NOVARA Intelligent",
      "NOVARA Drive",
      "NOVARA Business",
      "NOVARA Image Studio",
      "NOVARA Website Studio",
      "NOVARA Video Studio",
      "NOVARA Education",
      "NOVARA Market",
    ]) {
      expect(markup).toContain(product);
    }
    expect(markup).toContain("Create your account");
    expect(markup).toContain("Sign in");
    expect(markup.match(/class="product-card(?: product-card-featured product-card-link)?"|class="product-card product-card-featured product-card-link"/g)).toHaveLength(1);
    expect(markup.match(/class="product-card"/g)).toHaveLength(7);
  });

  it("makes only NOVARA Intelligent actionable and clearly labels the private preview", () => {
    const markup = renderToStaticMarkup(<HomePage />);
    expect(markup).toContain('href="/app/intelligent"');
    expect(markup).toContain("Open private preview");
    expect(markup).toContain("All other products are planned and are not currently available.");
    expect(markup.match(/<a /g)).toHaveLength(4);
  });
});
