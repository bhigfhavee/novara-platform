import {describe,it,expect} from "vitest";
import {collectCloudflareStream,streamLines,normalizeCloudflareUsage} from "./stream-lines";
function body(parts:string[]){return new ReadableStream<Uint8Array>({start(c){for(const part of parts)c.enqueue(new TextEncoder().encode(part));c.close()}})}
describe("provider streaming",()=>{
 it("emits real deltas across fragmented frames",async()=>{const chunks:string[]=[];expect(await collectCloudflareStream(body(['data: {"res','ponse":"Hello"}\r\n\r\n','data: {"response":" world"}\n\n','data: [DONE]\n\n']),x=>chunks.push(x))).toBe("Hello world");expect(chunks).toEqual(["Hello"," world"])});
 it("rejects truncated streams",async()=>{await expect(collectCloudflareStream(body(['data: {"response":"partial"}\n\n']),()=>{})).rejects.toThrow("provider_stream_incomplete")});
 it("reads fragmented NDJSON",async()=>{const lines:string[]=[];for await(const line of streamLines(body(["one\n","tw","o\n"])))lines.push(line);expect(lines).toEqual(["one","two"])});
});

describe("stream usage metadata",()=>{
 it("captures final provider usage without changing streamed text",async()=>{const usage:unknown[]=[];const result=await collectCloudflareStream(body(['data: {"response":"Hi"}\n\n','data: {"usage":{"prompt_tokens":25,"completion_tokens":2,"total_tokens":27}}\n\n','data: [DONE]\n\n']),()=>{},u=>usage.push(u));expect(result).toBe("Hi");expect(usage).toEqual([{inputTokens:25,outputTokens:2,totalTokens:27}]);});
 it("does not report usage from incomplete streams",async()=>{const usage:unknown[]=[];await expect(collectCloudflareStream(body(['data: {"response":"Hi","usage":{"input_tokens":25}}\n\n']),()=>{},u=>usage.push(u))).rejects.toThrow();expect(usage).toEqual([]);});
 it("rejects invalid token values",()=>expect(normalizeCloudflareUsage({input_tokens:-1,output_tokens:1.2,total_tokens:"20"})).toBeUndefined());
});

it("collects chat completion deltas without reasoning fields",async()=>{
  const parts:string[]=[];
  const text=await collectCloudflareStream(body([
    'data: {"choices":[{"delta":{"reasoning_content":"hidden"}}]}\n',
    'data: {"choices":[{"delta":{"content":"O"}}]}\n',
    'data: {"choices":[{"delta":{"content":"K"}}]}\ndata: [DONE]\n',
  ]),part=>parts.push(part));
  expect(text).toBe("OK");
  expect(parts).toEqual(["O","K"]);
});

describe("stream framing and split usage",()=>{
  async function lines(parts:string[]){
    const result:string[]=[];
    for await(const line of streamLines(body(parts)))result.push(line);
    return result;
  }
  it("accepts a large network chunk containing individually bounded frames",async()=>{
    const frame="a".repeat(1000);
    expect(await lines([(frame+"\n").repeat(300)])).toEqual(Array(300).fill(frame));
  });
  it("rejects an oversized individual frame whether complete or fragmented",async()=>{
    await expect(lines(["x".repeat(256001)+"\n"])).rejects.toThrow("stream_frame_too_large");
    await expect(lines(["x".repeat(200000),"x".repeat(60001)])).rejects.toThrow("stream_frame_too_large");
  });
  it("preserves UTF-8 characters across binary chunk boundaries",async()=>{
    const bytes=new TextEncoder().encode("A😀B\r\n");
    const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(bytes.slice(0,3));c.enqueue(bytes.slice(3));c.close()}});
    const result:string[]=[];
    for await(const line of streamLines(stream))result.push(line);
    expect(result).toEqual(["A😀B"]);
  });
  it("merges usage fields from separate reports and tolerates empty data frames",async()=>{
    const usage:unknown[]=[];
    expect(await collectCloudflareStream(body([
      'data: {"response":"Hi","usage":{"input_tokens":25}}\n',
      'data:\n',
      'data: {"usage":{"output_tokens":2,"total_tokens":27}}\ndata: [DONE]\n'
    ]),()=>{},value=>usage.push(value))).toBe("Hi");
    expect(usage).toEqual([{inputTokens:25,outputTokens:2,totalTokens:27}]);
  });
  it("rejects malformed non-object provider events",async()=>{
    await expect(collectCloudflareStream(body(["data: null\n"]),()=>{})).rejects.toThrow("provider_stream_invalid_frame");
  });
});
