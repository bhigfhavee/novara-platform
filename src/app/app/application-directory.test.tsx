import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApplicationDirectory } from "./application-directory";

describe("NOVARA Hub application directory", () => {
  it("lists the planned ecosystem without presenting unavailable products as launchable", () => {
    const markup = renderToStaticMarkup(<ApplicationDirectory />);

    expect(markup).toContain("One platform. Purpose-built products.");
    for (const product of [
      "NOVARA Intelligent", "NOVARA Drive", "NOVARA Business",
      "NOVARA Image Studio", "NOVARA Website Studio", "NOVARA Video Studio",
      "NOVARA Education", "NOVARA Market",
    ]) expect(markup).toContain(product);
    expect(markup).toContain("First planned launch");
    expect(markup).toContain("Planned products are not currently available for use.");
    expect(markup.match(/class="application-card(?: application-card-featured)?"/g)).toHaveLength(8);
    expect(markup).not.toContain('id="applications"');
  });

  it("keeps planned applications informational rather than using non-functional links", () => {
    const markup = renderToStaticMarkup(<ApplicationDirectory />);

    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("<button");
    expect(markup.match(/class="application-status"/g)).toHaveLength(7);
    expect(markup).toContain('class="application-status application-status-featured"');
  });
});
