import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrandLockup } from "./brand";
describe("approved brand lockups", () => {
 it("uses the exact founder endorsement", () => {
  const markup=renderToStaticMarkup(<BrandLockup />);
  expect(markup).toContain("NOVARA");
  expect(markup).toContain("by fhavee");
  expect(markup).toContain('aria-hidden="true"');
 });
 it("uses the Noxaya product identity and parent endorsement", () => {
  const markup=renderToStaticMarkup(<BrandLockup product="noxaya" />);
  expect(markup).toContain("NOXAYA");
  expect(markup).toContain("by NOVARA");
  expect(markup).not.toContain("Veluno");
 });
});
