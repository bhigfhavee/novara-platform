import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import HomePage from "./page";

describe("NOVARA landing page", () => {
  it("communicates the platform purpose and current foundation status", () => {
    const markup = renderToStaticMarkup(<HomePage />);

    expect(markup).toContain("Useful technology.");
    expect(markup).toContain("Connected by design.");
    expect(markup).toContain("Engineering foundation in progress");
    expect(markup).toContain("These are product directions, not claims of currently available services.");
  });

  it("lists the intended products without presenting planned services as available", () => {
    const markup = renderToStaticMarkup(<HomePage />);

    expect(markup).toContain("NOVARA Intelligent");
    expect(markup).toContain("NOVARA Drive");
    expect(markup).toContain("NOVARA Business");
    expect(markup).toContain("First planned commercial product");
    expect(markup.match(/class="product-card"/g)).toHaveLength(3);
    expect(markup.match(/class="product-status"/g)).toHaveLength(3);
  });
});
