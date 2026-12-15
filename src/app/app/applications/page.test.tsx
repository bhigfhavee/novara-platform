import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ApplicationsPage from "./page";

describe("standalone NOVARA applications page", () => {
  it("renders the product directory as its own destination", () => {
    const markup = renderToStaticMarkup(<ApplicationsPage />);
    expect(markup).toContain("<h1>Applications</h1>");
    expect(markup).toContain("NOVARA Intelligent");
    expect(markup).toContain("NOVARA Drive");
    expect(markup).toContain("NOVARA Market");
    expect(markup).toContain('href="/home"');
  });
});
