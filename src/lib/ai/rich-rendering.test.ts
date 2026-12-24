import {describe,it,expect} from "vitest";
import {mathMarkup,codeMarkup} from "./rich-rendering";
describe("rich response markup",()=>{
 it("renders fractions",()=>expect(mathMarkup("\\frac{1}{2}",true)).toContain("katex"));
 it("rejects invalid or oversized TeX",()=>{expect(mathMarkup("\\notarealcommand")).toBeNull();expect(mathMarkup("x".repeat(2049))).toBeNull();});
 it("does not trust HTML extensions",()=>expect(mathMarkup("\\htmlClass{evil}{x}")??"").not.toContain('class="evil"'));
 it("escapes and highlights code",()=>{const html=codeMarkup('const x = "<script>";',"javascript");expect(html).toContain("hljs-keyword");expect(html).toContain("&lt;script&gt;");expect(html).not.toContain("<script>");});
 it("falls back for unknown languages",()=>expect(codeMarkup("example","not-a-language")).toBeNull());
});
