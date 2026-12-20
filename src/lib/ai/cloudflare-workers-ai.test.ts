import { afterEach, describe, expect, it, vi } from "vitest";
import { generateWithCloudflareWorkersAI, CloudflareWorkersAIError } from "./cloudflare-workers-ai";

afterEach(() => vi.unstubAllEnvs());

describe("Cloudflare Workers AI adapter", () => {
  const config = {
    accountId: "account-123",
    apiToken: "test-secret",
    model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  };

  it("sends an authenticated account-scoped inference request and normalizes the response", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      result: {
        response: "Hello from Workers AI.",
        usage: { input_tokens: 12, output_tokens: 8, total_tokens: 20 },
      },
      success: true,
      errors: [],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const result = await generateWithCloudflareWorkersAI(
      { prompt: "Say hello", systemInstruction: "Be concise", maxOutputTokens: 128 },
      { config, fetcher },
    );

    expect(result).toEqual({
      text: "Hello from Workers AI.",
      model: config.model,
      usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/account-123/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer test-secret" });
    expect(init?.body).toContain('"role":"system"');
    expect(init?.body).toContain('"content":"Be concise"');
    expect(init?.body).toContain('"max_tokens":128');
    expect(url).not.toContain("test-secret");
  });

  it("reads server-only environment variables and fails closed when they are missing", async () => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "");
    await expect(generateWithCloudflareWorkersAI({ prompt: "Hello" })).rejects.toMatchObject({ code: "not_configured" });
  });

  it("rejects malformed model identifiers and invalid request limits before network access", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(generateWithCloudflareWorkersAI({ prompt: "Hello" }, {
      config: { ...config, model: "https://attacker.example/model" }, fetcher,
    })).rejects.toBeInstanceOf(CloudflareWorkersAIError);
    await expect(generateWithCloudflareWorkersAI({ prompt: " " }, { config, fetcher })).rejects.toMatchObject({ code: "invalid_request" });
    await expect(generateWithCloudflareWorkersAI({ prompt: "Hello", maxOutputTokens: 0 }, { config, fetcher })).rejects.toMatchObject({ code: "invalid_request" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not expose provider response details on rejection", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("sensitive diagnostic", { status: 429 }));
    await expect(generateWithCloudflareWorkersAI({ prompt: "Hello" }, { config, fetcher })).rejects.toMatchObject({
      code: "provider_request_failed",
      status: 429,
      message: "Cloudflare Workers AI rejected the generation request.",
    });
  });

  it("rejects successful responses without generated text", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ result: {}, success: true }), { status: 200 }));
    await expect(generateWithCloudflareWorkersAI({ prompt: "Hello" }, { config, fetcher })).rejects.toMatchObject({ code: "empty_response" });
  });
  it("routes image prompts to a vision model and sends the image as multimodal content", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      result: {
        response: "The image shows a red car.",
        usage: { input_tokens: 120, output_tokens: 9, total_tokens: 129 },
      },
      success: true,
      errors: [],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const image = {
      name: "car.jpg",
      mimeType: "image/jpeg",
      dataUrl: "data:image/jpeg;base64,aGVsbG8=",
    };
    const result = await generateWithCloudflareWorkersAI({
      prompt: "Describe this picture.",
      model: "@cf/qwen/qwen3.8-27b",
      images: [image],
      maxOutputTokens: 128,
    }, { config, fetcher });

    expect(result.model).toBe("@cf/qwen/qwen3.8-27b");
    expect(result.text).toBe("The image shows a red car.");
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toContain("/ai/run/@cf/qwen/qwen3.8-27b");
    const body = JSON.parse(String(init?.body));
    expect(body.messages[1].content).toEqual([
      { type: "text", text: "Describe this picture." },
      { type: "image_url", image_url: { url: image.dataUrl } },
    ]);
  });

  it("rejects malformed image data before calling the provider", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(generateWithCloudflareWorkersAI({
      prompt: "Describe this picture.",
      images: [{ name: "bad.svg", mimeType: "image/svg+xml", dataUrl: "data:image/svg+xml;base64,PHN2Zz4=" }],
    }, { config, fetcher })).rejects.toMatchObject({ code: "invalid_request" });
    expect(fetcher).not.toHaveBeenCalled();
  });

});