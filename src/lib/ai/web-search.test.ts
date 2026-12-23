import { describe,it,expect,vi } from "vitest";
import { needsWebSearch,safeSourceUrl,searchExa,appendSources } from "./web-search";
describe("web search",()=>{
 it("detects current requests",()=>{expect(needsWebSearch("latest news")).toBe(true);expect(needsWebSearch("explain recursion")).toBe(false)});
 it("rejects unsafe URLs",()=>{expect(safeSourceUrl("javascript:alert(1)")).toBeNull();expect(safeSourceUrl("https://user:pass@example.com")).toBeNull()});
 it("uses fixed endpoint and returns validated sources",async()=>{vi.stubEnv("EXA_API_KEY","test");try{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[{url:"https://example.com",title:"Example",highlights:["Evidence"]},{url:"javascript:alert(1)"}]}));const result=await searchExa("latest news",fetcher);expect(result).toHaveLength(1);expect(fetcher).toHaveBeenCalledWith("https://api.exa.ai/search",expect.objectContaining({method:"POST"}));expect(appendSources("Answer",result)).toContain("https://example.com/")}finally{vi.unstubAllEnvs()}});
});
