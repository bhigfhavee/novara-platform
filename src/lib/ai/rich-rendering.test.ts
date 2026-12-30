import {describe,it,expect} from "vitest";
import {mathMarkup,codeMarkup,displayMathAt,inlineMath} from "./rich-rendering";
describe("rich response markup",()=>{
 it("renders fractions",()=>expect(mathMarkup("\\frac{1}{2}",true)).toContain("katex"));
 it("rejects invalid or oversized TeX",()=>{expect(mathMarkup("\\notarealcommand")).toBeNull();expect(mathMarkup("x".repeat(2049))).toBeNull();});
 it("does not trust HTML extensions",()=>expect(mathMarkup("\\htmlClass{evil}{x}")??"").not.toContain('class="evil"'));
 it("does not emit trusted links or remote images from generated math",()=>{
  expect(mathMarkup("\\href{https://example.invalid}{x}")??"").not.toContain("href=");
  expect(mathMarkup("\\includegraphics{https://example.invalid/image.png}")??"").not.toContain("<img");
 });
 it("escapes and highlights code",()=>{const html=codeMarkup('const x = "<script>";',"javascript");expect(html).toContain("hljs-keyword");expect(html).toContain("&lt;script&gt;");expect(html).not.toContain("<script>");});
 it("falls back for unknown languages",()=>expect(codeMarkup("example","not-a-language")).toBeNull());
});

describe("math delimiters",()=>{
 it("preserves both dollar signs in display equations",()=>{expect(displayMathAt(["$$\\frac{1}{2}$$"],0)).toEqual({tex:"\\frac{1}{2}",endIndex:0});expect(displayMathAt(["$$","x^2+1","$$"],0)).toEqual({tex:"\nx^2+1\n",endIndex:2});});
 it("supports bracket display math and ignores currency",()=>{expect(displayMathAt(["\\[x=2\\]"],0)?.tex).toBe("x=2");expect(displayMathAt(["$20"],0)).toBeNull();expect(inlineMath("$20$")).toBeNull();expect(inlineMath("$x^2$")).toBe("x^2");expect(inlineMath("\\(x\\)")).toBe("x");});
});

