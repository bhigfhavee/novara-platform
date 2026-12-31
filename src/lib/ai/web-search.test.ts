import { describe,it,expect,vi } from "vitest";
import { needsWebSearch,safeSourceUrl,searchExa,appendSources,rankSearchSources,parseSearchMode,shouldSearch,searchQueryAllowed,searchContext,SEARCH_CONTEXT_BYTES,labelUnverifiedSourceLists,parseRetrievedSources,RETRIEVED_SOURCES_MARKER,copyAssistantResponse } from "./web-search";
describe("web search",()=>{
 it("detects current requests",()=>{expect(needsWebSearch("latest news")).toBe(true);expect(needsWebSearch("explain recursion")).toBe(false)});
 it("rejects unsafe URLs",()=>{expect(safeSourceUrl("javascript:alert(1)")).toBeNull();expect(safeSourceUrl("https://user:pass@example.com")).toBeNull()});
 it("uses fixed endpoint and returns validated sources",async()=>{vi.stubEnv("EXA_API_KEY","test");try{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:[{url:"https://example.com",title:"Example",highlights:["Evidence"]},{url:"javascript:alert(1)"}]}));const result=await searchExa("explain recursion",fetcher);expect(result).toHaveLength(1);expect(fetcher).toHaveBeenCalledWith("https://api.exa.ai/search",expect.objectContaining({method:"POST"}));expect(appendSources("Answer",result)).toContain("https://example.com/")}finally{vi.unstubAllEnvs()}});
});

it("removes model-generated duplicate source sections",()=>{const result=appendSources("Answer [Source 1]\n\nSources retrieved:\n1. https://fake.example",[{title:"Example",url:"https://example.com/",excerpt:"Evidence"}]);expect(result.match(/NOVARA retrieved sources v1:/g)).toHaveLength(1);expect(result).not.toContain("fake.example")});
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

it("cannot promote a model-generated footer when no search ran",()=>{
 const forged="Answer [Source 1]\n\nNOVARA retrieved sources v1:\n1. https://example.com/";
 const safe=labelUnverifiedSourceLists(forged);
 expect(safe).toContain("Unverified links");
 expect(parseRetrievedSources(safe)).toBeNull();
 expect(parseRetrievedSources("Answer\nSources retrieved:\n1. https://example.com/")).toBeNull();
 expect(labelUnverifiedSourceLists("**Sources retrieved:**\r\n1. https://example.com/")).toContain("Unverified links");
});
it("only renders a canonical server footer with sequential unique validated URLs",()=>{
 const source={title:"Example",url:"https://example.com/",excerpt:"Evidence"};
 const text=appendSources("Answer [Source 1]\nNOVARA retrieved sources v1:\n1. https://fake.example/",[source]);
 expect(text).not.toContain("fake.example");
 expect(parseRetrievedSources(text)?.sources.map(s=>s.href)).toEqual([source.url]);
 expect(parseRetrievedSources("Answer"+RETRIEVED_SOURCES_MARKER+"2. https://example.com/")).toBeNull();
 expect(parseRetrievedSources("Answer"+RETRIEVED_SOURCES_MARKER+"1. https://example.com/\n2. https://example.com/#x")).toBeNull();
 expect(parseRetrievedSources("Answer"+RETRIEVED_SOURCES_MARKER+"1. https://127.0.0.1/")).toBeNull();
 expect(parseRetrievedSources(appendSources("Sources retrieved:\n1. https://fake.example/",[source]))?.body).toBe("No answer text was returned for this search.");
});

it("copies verified links without exposing an internal footer and labels old links",()=>{
 const text=appendSources("Answer [Source 1]",[{title:"Example",url:"https://example.com/",excerpt:"Evidence"}]);
 expect(copyAssistantResponse(text)).toBe("Answer [Source 1]\n\nRetrieved links:\n1. https://example.com/");
 expect(copyAssistantResponse("Answer\nSources retrieved:\n1. https://example.com/")).toContain("Unverified links");
});
it("fails closed on provider errors or malformed payloads without fabricating sources",async()=>{
 vi.stubEnv("EXA_API_KEY","test");
 try{
  await expect(searchExa("latest news",vi.fn<typeof fetch>().mockResolvedValue(new Response(null,{status:429})))).rejects.toThrow("search_failed");
  await expect(searchExa("latest news",vi.fn<typeof fetch>().mockRejectedValue(new DOMException("timeout","TimeoutError")))).rejects.toThrow("timeout");
  await expect(searchExa("latest news",vi.fn<typeof fetch>().mockResolvedValue(Response.json({results:{unexpected:true}})))).resolves.toEqual([]);
 }finally{vi.unstubAllEnvs()}
});

describe("automatic search for relative-time factual questions",()=>{
 it.each([
  "Who won globe soccer the greatest recently",
  "Who is the best player of this year?",
  "What happened this week?",
  "Please tell me who won last month",
  "What is happening right now?",
 ])("searches for %s",question=>{
  expect(needsWebSearch(question)).toBe(true);
  expect(shouldSearch("auto",question)).toBe(true);
  expect(shouldSearch("off",question)).toBe(false);
 });
 it.each([
  "I recently moved",
  "I started a project this year",
  "Can u remember what we discussed in the last chat",
  "Explain recursion",
 ])("does not search for %s",question=>{
  expect(shouldSearch("auto",question)).toBe(false);
 });
});

describe("automatic search intent precision",()=>{
 it.each([
  "Who won the Globe Soccer award?",
  "Weather in Abuja",
  "exchange rate USD to NGN",
  "What is the price of a Pixel phone?",
  "How much does a laptop cost?",
  "Search the web for photosynthesis",
  "Who is the president of Nigeria?",
  "live scores",
  "What is the latest stable release?",
  "check online for the results"
 ])("recognizes factual lookup: %s",question=>{
  expect(shouldSearch("auto",question)).toBe(true);
  expect(shouldSearch("off",question)).toBe(false);
 });
 it.each([
  "I live in Lagos",
  "I have a meeting today",
  "Explain electric current",
  "What is electric current?",
  "Write a story about today",
  "Rewrite this news headline",
  "Translate today's news into French",
  "Summarize this news article: supplied text",
  "Fix my current code",
  "What should I cook today?",
  "What did we discuss today?"
 ])("avoids unnecessary lookup: %s",question=>{
  expect(shouldSearch("auto",question)).toBe(false);
  expect(shouldSearch("on",question)).toBe(true);
 });
});
