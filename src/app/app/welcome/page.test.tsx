import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import WelcomePage from "./page";

describe("official welcome content", () => {
  it("offers real destinations without requiring onboarding or inventing social engagement", () => {
    const markup = renderToStaticMarkup(<WelcomePage />);
    for (const href of ["/home", "/account", "/app/intelligent", "/app/workspaces"]) expect(markup).toContain(`href="${href}"`);
    expect(markup).toContain("NOVARA · OFFICIAL");
    expect(markup).not.toContain("likes");
  });
});
