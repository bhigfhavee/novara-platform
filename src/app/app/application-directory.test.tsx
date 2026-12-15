import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApplicationDirectory } from "./application-directory";

describe("NOVARA Hub application directory", () => {
  it("lists the planned ecosystem without presenting unavailable products as launchable", () => {
    const markup = renderToStaticMarkup(<ApplicationDirectory />);
    expect(markup).toContain("One platform. Purpose-built products.");
    expect(markup).toContain("NOVARA Intelligent");
    expect(markup).toContain("NOVARA Drive");
    expect(markup).toContain("NOVARA Business");
    expect(markup).toContain("NOVARA Image Studio");
    expect(markup).toContain("NOVARA Website Studio");
    expect(markup).toContain("NOVARA Video Studio");
    expect(markup).toContain("NOVARA Education");
    expect(markup).toContain("NOVARA Market");
    expect(markup).toContain("First planned launch");
    expect(markup.match(/class="application-card(?: application-card-featured)?"/g)).toHaveLength(8);
    expect(markup).not.toContain('id="applications"');
  });

  it("keeps planned applications informational rather than using non-functional links", () => {
    const markup = renderToStaticMarkup(<ApplicationDirectory />);
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("<button");
    expect(markup.match(/class="application-status(?: application-status-featured)?"/g)).toHaveLength(8);
  });
});
