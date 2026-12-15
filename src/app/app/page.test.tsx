import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HubOverviewPage from "./page";

describe("NOVARA Hub service directory", () => {
  it("links to standalone workspace and application routes", () => {
    const markup = renderToStaticMarkup(<HubOverviewPage />);
    expect(markup).toContain('href="/app/workspaces"');
    expect(markup).toContain('href="/app/applications"');
    expect(markup).not.toContain("#");
  });
});
