import {describe,it,expect} from "vitest";
import {regenerationContext,editingContext,type RegenerationMessage} from "./regeneration";
const history:RegenerationMessage[]=[{id:"u1",role:"user",content:"Earlier"},{id:"a1",role:"assistant",content:"Earlier answer"},{id:"u2",role:"user",content:"Question"},{id:"a2",role:"assistant",content:"Answer"},{id:"a3",role:"assistant",content:"Alternative"}];
describe("regeneration context",()=>{
 it("uses the original prompt without including its previous answers",()=>expect(regenerationContext(history,"a3")).toEqual({user:history[2],history:history.slice(0,2)}));
 it("rejects older turns and non-assistant targets",()=>{expect(regenerationContext(history,"a1")).toBeNull();expect(regenerationContext(history,"u2")).toBeNull();expect(regenerationContext(history,"missing")).toBeNull()});
});

it("uses only the history preceding an edited user message",()=>{expect(editingContext(history,"u2")).toEqual(history.slice(0,2));expect(editingContext(history,"a2")).toBeNull();expect(editingContext(history,"missing")).toBeNull()});
