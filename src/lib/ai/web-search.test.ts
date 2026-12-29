import { describe,it,expect,vi } from "vitest";
import { needsWebSearch,safeSourceUrl,searchExa,appendSources,rankSearchSources,parseSearchMode,shouldSearch,searchQueryAllowed,searchContext,SEARCH_CONTEXT_BYTES } from "./web-search";
describe("web search",()=>{
 it("detects current requests",()=>{expect(needsWebSearch("latest news")).toBe(true);expect(needsWebSearch("explain recursion")).toBe(false)});
 it("rejects unsafe URLs",()=>{expect(safeSourceUrl("javascript:alert(1)")).toBeNull();expect(safeSourceUrl("https://user:pass@example.com")).toBeNull()});
 it("uses fixed endpoint and returns validated sources",async()=>{vi.stubEnv("EXA_API_KEY","test");try{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[{url:"https://example.com",title:"Example",highlights:["Evidence"]},{url:"javascript:alert(1)"}]}));const result=await searchExa("explain recursion",fetcher);expect(result).toHaveLength(1);expect(fetcher).toHaveBeenCalledWith("https://api.exa.ai/search",expect.objectContaining({method:"POST"}));expect(appendSources("Answer",result)).toContain("https://example.com/")}finally{vi.unstubAllEnvs()}});
});

it("removes model-generated duplicate source sections",()=>{const result=appendSources("Answer [Source 1]\n\nSources retrieved:\n1. https://fake.example",[{title:"Example",url:"https://example.com/",excerpt:"Evidence"}]);expect(result.match(/Sources retrieved:/g)).toHaveLength(1);expect(result).not.toContain("fake.example")});
it("filters undated and stale news results",async()=>{vi.stubEnv("EXA_API_KEY","test");try{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[{url:"https://example.com/old",publishedDate:"2000-01-01",highlights:["Old"]},{url:"https://example.com/new",publishedDate:new Date().toISOString(),highlights:["New"]},{url:"https://example.com/unknown",highlights:["Unknown"]}]}));expect(await searchExa("today news",fetcher)).toHaveLength(1);expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toHaveProperty("startPublishedDate")}finally{vi.unstubAllEnvs()}});

it("prioritises recognised publishers without accepting lookalike domains",()=>{const source=(url:string)=>({url,title:"News",excerpt:"Report"});const input=[source("https://reuters.com.fake.example/news"),source("https://www.reuters.com/news")];expect(rankSearchSources(input,true)[0].url).toBe("https://www.reuters.com/news");expect(rankSearchSources(input,false)).toEqual(input)});

it("handles explicit modes and rejects malformed mode values",()=>{
 expect(parseSearchMode(undefined)).toBe("auto");
 expect(parseSearchMode(null)).toBeNull();
 expect(parseSearchMode({})).toBeNull();
 expect(shouldSearch("off","latest news")).toBe(false);
 expect(shouldSearch("on","explain recursion")).toBe(true);
 expect(shouldSearch("auto","explain recursion")).toBe(false);
});
it("rejects local, literal and credential-bearing source URLs and deduplicates fragments",()=>{
 for(const url of ["https://127.0.0.1/","https://0x7f000001/","https://[::1]/","https://localhost/","https://printer.internal/","https://example.com:8443/","https://user@example.com/"]) expect(safeSourceUrl(url)).toBeNull();
 expect(safeSourceUrl("https://example.com/a#x")).toBe("https://example.com/a");
});
it("does not contact search provider when obvious secrets or emails appear",async()=>{
 vi.stubEnv("EXA_API_KEY","test");
 try {
   const fetcher=vi.fn<typeof fetch>();
   for(const query of ["latest data password: abc","current API key=abc","today contact demo@example.com","news Bearer abc"]) {
     expect(searchQueryAllowed(query)).toBe(false);
     expect(await searchExa(query,fetcher)).toEqual([]);
   }
   expect(fetcher).not.toHaveBeenCalled();
 } finally {vi.unstubAllEnvs()}
});
it("ignores malformed results and blank excerpts; bounds multibyte evidence",async()=>{
 vi.stubEnv("EXA_API_KEY","test");
 try {
   const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[
     null,{url:"https://example.com/empty",highlights:["   "]},
     {url:"https://example.com/a#fragment",title:"中".repeat(300),highlights:["😀".repeat(600)]},
     {url:"https://example.com/a#duplicate",highlights:["duplicate"]},
     {url:"https://example.com/b",highlights:["中".repeat(600)]}
   ]}));
   const sources=await searchExa("文".repeat(300),fetcher);
   expect(sources.map(s=>s.url)).toEqual(["https://example.com/a","https://example.com/b"]);
   expect(Buffer.byteLength(sources[0].excerpt,"utf8")).toBeLessThanOrEqual(600);
   expect(Buffer.byteLength(searchContext(sources),"utf8")).toBeLessThanOrEqual(SEARCH_CONTEXT_BYTES);
   expect(Buffer.byteLength(JSON.parse(String(fetcher.mock.calls[0][1]?.body)).query,"utf8")).toBeLessThanOrEqual(500);
 }finally{vi.unstubAllEnvs()}
});
it("does not apply a seven-day date filter to historical news or latest stable release questions",async()=>{
 vi.stubEnv("EXA_API_KEY","test");
 try {
   const fetcher=vi.fn<typeof fetch>().mockImplementation(async()=>Response.json({results:[{url:"https://example.com/archive",publishedDate:"2019-01-01",highlights:["Archive"]}]}));
   for(const query of ["news in 2019","latest stable release"]) expect(await searchExa(query,fetcher)).toHaveLength(1);
   for(const call of fetcher.mock.calls) expect(JSON.parse(String(call[1]?.body))).not.toHaveProperty("startPublishedDate");
 }finally{vi.unstubAllEnvs()}
});

it("blocks apparent phone numbers and known credential formats without contacting search",async()=>{
 vi.stubEnv("EXA_API_KEY","test");
 try {
  const fetcher=vi.fn<typeof fetch>();
  for(const query of ["look up +1 (202) 555-0100","search 2025550100","latest sk-"+"a".repeat(24),"search ghp_"+"b".repeat(30)]){
   expect(searchQueryAllowed(query)).toBe(false);
   expect(await searchExa(query,fetcher)).toEqual([]);
  }
  expect(searchQueryAllowed("news in 2026-12-29")).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
 }finally{vi.unstubAllEnvs()}
});
