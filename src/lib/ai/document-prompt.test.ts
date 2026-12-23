import {describe,it,expect} from "vitest";
import {composeDocumentPrompt} from "./document-prompt";
describe("document prompt",()=>{
 it("includes the question and document with an untrusted-content warning",()=>{const p=composeDocumentPrompt("Summarise","notes.txt","Important facts.");expect(p).toContain("Important facts.");expect(p).toContain("untrusted reference material");});
 it("rejects unsupported, empty, binary and oversized files",()=>{for(const [name,text] of [["a.exe","text"],["a.txt"," "],["a.txt","\u0000"],["a.txt","x".repeat(8001)]])expect(()=>composeDocumentPrompt("Question",name,text)).toThrow();});
 it("rejects a combined prompt exceeding storage limits",()=>expect(()=>composeDocumentPrompt("x".repeat(12000),"a.txt","content")).toThrow());
});
