import {describe,it,expect} from "vitest";
import {readPendingRequest,writePendingRequest,pendingRequestStorageKey,mayStartFreshAfterFailure} from "./pending-request";
describe("pending request storage",()=>{
  it("recovers only an opaque request ID across remounts and isolates conversations",()=>{
    const values=new Map<string,string>();
    const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)},removeItem:(key:string)=>{values.delete(key)}};
    const key="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    writePendingRequest(storage,"a",key);
    expect(readPendingRequest(storage,"a")).toBe(key);
    expect(readPendingRequest(storage,"b")).toBeNull();
    expect([...values.values()]).toEqual([key]);
    writePendingRequest(storage,"a",null);
    expect(values.has(pendingRequestStorageKey("a"))).toBe(false);
  });
  it("ignores malformed IDs and safely handles blocked storage",()=>{
    expect(readPendingRequest({getItem:()=>"not a uuid"},"a")).toBeNull();
    expect(readPendingRequest({getItem:()=>{throw Error("blocked")}},"a")).toBeNull();
    expect(()=>writePendingRequest({setItem:()=>{throw Error("blocked")},removeItem:()=>{}},"a","key")).not.toThrow();
  });
});

describe("generation failure recovery",()=>{
  it("clears a key only after a known definitive failure with the matching status",()=>{
    for(const [status, error] of [[400,"search_query_sensitive"],[429,"usage_limit_reached"],[502,"provider_rejected_request"],[503,"message_storage_unavailable"]] as const) {
      expect(mayStartFreshAfterFailure(status,error)).toBe(true);
      expect(mayStartFreshAfterFailure(200,error)).toBe(false);
    }
  });
  it("retains the key for uncertain, gateway, malformed and successful-but-incomplete responses",()=>{
    for(const [status,error] of [[503,"generation_temporarily_unavailable"],[502,"provider_outcome_uncertain"],[409,"idempotency_key_conflict"],[200,undefined],[504,undefined],[202,undefined],[503,"response_persistence_uncertain"],[503,"constructor"],[503,"__proto__"],[502,null]] as const) {
      expect(mayStartFreshAfterFailure(status,error)).toBe(false);
    }
  });
});
