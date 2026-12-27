import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApplicationDirectory } from "./application-directory";

describe("NOVARA Hub application directory", () => {
  it("lists the planned ecosystem without presenting unavailable products as launchable", () => {
    const markup = renderToStaticMarkup(<ApplicationDirectory />);

    expect(markup).toContain("Explore applications");
    for (const product of [
      "Noxaya", "NOVARA Drive", "NOVARA Business",
      "NOVARA Image Studio", "NOVARA Website Studio", "NOVARA Video Studio",
      "NOVARA Education", "NOVARA Market",
    ]) expect(markup).toContain(product);
    expect(markup).toContain("Development preview");
    expect(markup).not.toContain(">Available<");
    expect(markup).toContain("Coming soon");
    expect(markup.match(/class="application-card(?: application-card-featured)?"/g)).toHaveLength(8);
    expect(markup).not.toContain('id="applications"');
  });

  it("keeps planned applications informational rather than using non-functional links", () => {
    const markup = renderToStaticMarkup(<ApplicationDirectory />);

    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).toContain('href="/app/intelligent"');
    expect(markup).not.toContain("<button");
    expect(markup.match(/class="application-status"/g)).toHaveLength(7);
    expect(markup).toContain('class="application-status application-status-featured"');
  });
});
