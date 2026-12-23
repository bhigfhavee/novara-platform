import {describe,it,expect} from "vitest";
import {collectCloudflareStream,streamLines} from "./stream-lines";
function body(parts:string[]){return new ReadableStream<Uint8Array>({start(c){for(const part of parts)c.enqueue(new TextEncoder().encode(part));c.close()}})}
describe("provider streaming",()=>{
 it("emits real deltas across fragmented frames",async()=>{const chunks:string[]=[];expect(await collectCloudflareStream(body(['data: {"res','ponse":"Hello"}\r\n\r\n','data: {"response":" world"}\n\n','data: [DONE]\n\n']),x=>chunks.push(x))).toBe("Hello world");expect(chunks).toEqual(["Hello"," world"])});
 it("rejects truncated streams",async()=>{await expect(collectCloudflareStream(body(['data: {"response":"partial"}\n\n']),()=>{})).rejects.toThrow("provider_stream_incomplete")});
 it("reads fragmented NDJSON",async()=>{const lines:string[]=[];for await(const line of streamLines(body(["one\n","tw","o\n"])))lines.push(line);expect(lines).toEqual(["one","two"])});
});
