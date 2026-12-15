import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import IntelligentPage from "./page";

describe("NOVARA Intelligent workspace entry", () => {
  it("communicates the product direction and current provider status", () => {
    const markup = renderToStaticMarkup(<IntelligentPage />);

    expect(markup).toContain("NOVARA Intelligent");
    expect(markup).toContain("Provider setup pending");
    expect(markup).toContain("Your intelligent workspace is being prepared.");
    expect(markup).toContain("Google provider credentials");
  });

  it("labels planned capabilities and engineering milestones honestly", () => {
    const markup = renderToStaticMarkup(<IntelligentPage />);

    expect(markup).toContain("PLANNED CAPABILITIES");
    expect(markup).toContain("Research and reasoning");
    expect(markup).toContain("Writing and creation");
    expect(markup).toContain("Analysis and problem solving");
    expect(markup).toContain("NEXT ENGINEERING MILESTONES");
    expect(markup).not.toContain("<textarea");
    expect(markup).not.toContain("<form");
  });

  it("provides a route back to NOVARA Hub", () => {
    const markup = renderToStaticMarkup(<IntelligentPage />);

    expect(markup).toContain('href="/app"');
  });
});
