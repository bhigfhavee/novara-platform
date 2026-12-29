import {describe,it,expect} from "vitest";
import {readPendingRequest,writePendingRequest,pendingRequestStorageKey} from "./pending-request";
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
