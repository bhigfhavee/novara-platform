import { describe,it,expect,vi } from "vitest";
import { needsWebSearch,safeSourceUrl,searchExa,appendSources,rankSearchSources } from "./web-search";
describe("web search",()=>{
 it("detects current requests",()=>{expect(needsWebSearch("latest news")).toBe(true);expect(needsWebSearch("explain recursion")).toBe(false)});
 it("rejects unsafe URLs",()=>{expect(safeSourceUrl("javascript:alert(1)")).toBeNull();expect(safeSourceUrl("https://user:pass@example.com")).toBeNull()});
 it("uses fixed endpoint and returns validated sources",async()=>{vi.stubEnv("EXA_API_KEY","test");try{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[{url:"https://example.com",title:"Example",highlights:["Evidence"]},{url:"javascript:alert(1)"}]}));const result=await searchExa("explain recursion",fetcher);expect(result).toHaveLength(1);expect(fetcher).toHaveBeenCalledWith("https://api.exa.ai/search",expect.objectContaining({method:"POST"}));expect(appendSources("Answer",result)).toContain("https://example.com/")}finally{vi.unstubAllEnvs()}});
});

it("removes model-generated duplicate source sections",()=>{const result=appendSources("Answer [Source 1]\n\nSources retrieved:\n1. https://fake.example",[{title:"Example",url:"https://example.com/",excerpt:"Evidence"}]);expect(result.match(/Sources retrieved:/g)).toHaveLength(1);expect(result).not.toContain("fake.example")});
it("filters undated and stale news results",async()=>{vi.stubEnv("EXA_API_KEY","test");try{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[{url:"https://example.com/old",publishedDate:"2000-01-01"},{url:"https://example.com/new",publishedDate:new Date().toISOString()},{url:"https://example.com/unknown"}]}));expect(await searchExa("today news",fetcher)).toHaveLength(1);expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toHaveProperty("startPublishedDate")}finally{vi.unstubAllEnvs()}});

it("prioritises recognised publishers without accepting lookalike domains",()=>{const source=(url:string)=>({url,title:"News",excerpt:"Report"});const input=[source("https://reuters.com.fake.example/news"),source("https://www.reuters.com/news")];expect(rankSearchSources(input,true)[0].url).toBe("https://www.reuters.com/news");expect(rankSearchSources(input,false)).toEqual(input)});
