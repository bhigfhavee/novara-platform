import { describe, expect, it, vi } from "vitest";
import { transcribeWithGroq } from "./groq-transcription";

const config = { apiKey: "test-key", model: "whisper-large-v3-turbo", enabled: true };
const file = new File(["synthetic audio"], "sample.wav", { type: "audio/wav" });

describe("Groq transcription adapter", () => {
  it("sends a bounded multipart request and extracts transcript and duration", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ text: "Hello", duration: 3.5 })));
    expect(await transcribeWithGroq({file, language:"en"}, {config,fetcher})).toEqual({text:"Hello",model:config.model,durationSeconds:3.5});
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
    expect(init?.headers).toEqual({Authorization:"Bearer test-key"});
    expect(init?.redirect).toBe("error");
    expect((init?.body as FormData).get("model")).toBe(config.model);
    expect((init?.body as FormData).get("response_format")).toBe("verbose_json");
    expect((init?.body as FormData).get("language")).toBe("en");
  });
  it("fails closed when disabled or missing credentials", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(transcribeWithGroq({file},{config:{...config,enabled:false},fetcher})).rejects.toMatchObject({code:"not_configured"});
    await expect(transcribeWithGroq({file},{config:{...config,apiKey:""},fetcher})).rejects.toMatchObject({code:"not_configured"});
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects unapproved models, empty files, unsupported extensions, oversized files and invalid language", async () => {
    const fetcher=vi.fn<typeof fetch>();
    await expect(transcribeWithGroq({file},{config:{...config,model:"arbitrary"},fetcher})).rejects.toMatchObject({code:"invalid_request"});
    for(const invalid of [new File([],"empty.wav"),new File(["x"],"x.exe"),new File([new Uint8Array(25000001)],"large.wav")]){
      await expect(transcribeWithGroq({file:invalid},{config,fetcher})).rejects.toMatchObject({code:"invalid_request"});
    }
    await expect(transcribeWithGroq({file,language:"english"},{config,fetcher})).rejects.toMatchObject({code:"invalid_request"});
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("does not retry or disclose provider failure bodies", async () => {
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response("private diagnostic",{status:429}));
    await expect(transcribeWithGroq({file},{config,fetcher})).rejects.toMatchObject({code:"provider_request_failed",status:429,message:"Groq transcription: provider_request_failed"});
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("rejects malformed responses and never invents duration", async () => {
    const fetcher=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({text:""}))).mockResolvedValueOnce(new Response(JSON.stringify({text:"Hello",duration:-1})));
    await expect(transcribeWithGroq({file},{config,fetcher})).rejects.toMatchObject({code:"invalid_response"});
    expect(await transcribeWithGroq({file},{config,fetcher})).toEqual({text:"Hello",model:config.model});
  });
});
