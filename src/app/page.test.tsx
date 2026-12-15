import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("NOVARA public landing page", () => {
  it("communicates the platform purpose and foundation status", () => {
    const markup = renderToStaticMarkup(<HomePage />);
    expect(markup).toContain("Useful technology.");
    expect(markup).toContain("Connected by design.");
    expect(markup).toContain("Platform foundation in progress");
    expect(markup).toContain("A product for every kind of work.");
    expect(markup).toContain("These cards describe NOVARA's planned product portfolio.");
  });

  it("lists all eight planned products without implying that they are available", () => {
    const markup = renderToStaticMarkup(<HomePage />);
    for (const product of [
      "NOVARA Intelligent", "NOVARA Drive", "NOVARA Business",
      "NOVARA Image Studio", "NOVARA Website Studio", "NOVARA Video Studio",
      "NOVARA Education", "NOVARA Market",
    ]) expect(markup).toContain(product);

    expect(markup).toContain("Create your account");
    expect(markup).toContain("Sign in");
    expect(markup.match(/class="product-card product-card-featured"/g)).toHaveLength(1);
    expect(markup.match(/class="product-card"/g)).toHaveLength(7);
    expect(markup).not.toContain('href="/login?next=');
    expect(markup).not.toContain('href="/app/intelligent"');
  });
});
