import { afterEach, describe, expect, it, vi } from "vitest";
import { generateWithOpenAI, OpenAIProviderError } from "./openai";

afterEach(() => vi.unstubAllEnvs());

describe("OpenAI Responses adapter", () => {
  it("sends a server-side Responses API request and normalizes text and usage", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-secret");
    vi.stubEnv("OPENAI_MODEL", "test-model");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      output: [{ type: "message", content: [{ type: "output_text", text: "Hello from OpenAI." }] }],
      usage: { input_tokens: 11, output_tokens: 7, total_tokens: 18 },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const result = await generateWithOpenAI(
      { prompt: "Say hello", systemInstruction: "Be concise", maxOutputTokens: 256 },
      { fetcher },
    );

    expect(result).toEqual({
      text: "Hello from OpenAI.",
      model: "test-model",
      usage: { inputTokens: 11, outputTokens: 7, totalTokens: 18 },
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer test-secret" });
    expect(init?.body).toContain('"store":false');
    expect(init?.body).toContain('"instructions":"Be concise"');
    expect(url).not.toContain("test-secret");
  });

  it("fails closed when credentials or model are missing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("OPENAI_MODEL", "");
    await expect(generateWithOpenAI({ prompt: "Hello" })).rejects.toMatchObject({ code: "not_configured" });
  });

  it("rejects invalid prompts and output limits before calling the provider", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const config = { apiKey: "test-secret", model: "test-model" };
    await expect(generateWithOpenAI({ prompt: " " }, { config, fetcher })).rejects.toBeInstanceOf(OpenAIProviderError);
    await expect(generateWithOpenAI({ prompt: "x".repeat(12_001) }, { config, fetcher })).rejects.toMatchObject({ code: "invalid_request" });
    await expect(generateWithOpenAI({ prompt: "hello", maxOutputTokens: 0 }, { config, fetcher })).rejects.toMatchObject({ code: "invalid_request" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not expose provider response details on rejection", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("sensitive diagnostic", { status: 429 }));
    await expect(generateWithOpenAI({ prompt: "Hello" }, {
      config: { apiKey: "test-secret", model: "test-model" }, fetcher,
    })).rejects.toMatchObject({
      code: "provider_request_failed",
      status: 429,
      message: "OpenAI rejected the generation request.",
    });
  });

  it("rejects successful responses without text", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ output: [] }), { status: 200 }));
    await expect(generateWithOpenAI({ prompt: "Hello" }, {
      config: { apiKey: "test-secret", model: "test-model" }, fetcher,
    })).rejects.toMatchObject({ code: "empty_response" });
  });

  it("omits invalid and zero token usage", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      output_text: "Response", usage: { input_tokens: 0, output_tokens: -1, total_tokens: "unknown" },
    }), { status: 200 }));
    const result = await generateWithOpenAI({ prompt: "Hello" }, {
      config: { apiKey: "test-secret", model: "test-model" }, fetcher,
    });
    expect(result.usage).toBeUndefined();
  });
});
