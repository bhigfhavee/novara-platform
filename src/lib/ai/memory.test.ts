import { describe, expect, it } from "vitest";
import { buildMemoryContext, validateMemoryPreferences, MAX_MEMORY_CONTEXT_BYTES } from "./memory";

describe("personal memory preferences", () => {
  it("normalizes explicit notes", () => {
    expect(validateMemoryPreferences({enabled:true,notes:["  concise answers  "]})).toEqual({enabled:true,notes:["concise answers"]});
  });
  it.each([
    null, {}, {enabled:"true",notes:[]}, {enabled:true,notes:[""]},
    {enabled:true,notes:["a"," a "]}, {enabled:true,notes:["a\nb"]},
    {enabled:true,notes:["😀".repeat(65)]},
    {enabled:true,notes:Array.from({length:9},(_,i)=>String(i))},
    {enabled:true,notes:[42]}
  ])("rejects invalid preference input %#", (input) => {
    expect(validateMemoryPreferences(input)).toBeNull();
  });
  it("retains notes when disabled but never includes them in context", () => {
    const input={enabled:false,notes:["private"]};
    expect(validateMemoryPreferences(input)).toEqual(input);
    expect(buildMemoryContext(input,null)).toBe("");
  });
});

describe("personal memory context", () => {
  it.each([null,{enabled:true,notes:[]},{enabled:true,notes:["a\nb"]}])("fails closed for absent, empty or invalid memory %#", input => {
    expect(buildMemoryContext(input,null)).toBe("");
  });
  it("never includes personal memory in workspace requests", () => {
    expect(buildMemoryContext({enabled:true,notes:["private"]},"workspace")).toBe("");
  });
  it("labels explicitly saved memory as untrusted context", () => {
    const context=buildMemoryContext({enabled:true,notes:["prefer short answers"]},null);
    expect(context).toContain("untrusted context");
    expect(context).toContain("prefer short answers");
    expect(new TextEncoder().encode(context).length).toBeLessThanOrEqual(MAX_MEMORY_CONTEXT_BYTES);
  });
  it("rejects context whose escaped representation exceeds the budget", () => {
    const notes=Array.from({length:8},(_,i)=>"\\".repeat(255)+i);
    expect(buildMemoryContext({enabled:true,notes},null)).toBe("");
  });
});
