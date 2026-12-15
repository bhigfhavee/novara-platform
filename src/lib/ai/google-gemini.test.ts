import { afterEach, describe, expect, it, vi } from "vitest";
import { generateWithGoogleAI, GoogleAIError } from "./google-gemini";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Google Gemini adapter", () => {
  it("sends a server-side request and returns generated text", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "test-secret");
    vi.stubEnv("GOOGLE_AI_MODEL", "test-model");

    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: "Hello " }, { text: "from Gemini." }] } },
          ],
          usageMetadata: {
            promptTokenCount: 8,
            candidatesTokenCount: 12,
            totalTokenCount: 20,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await generateWithGoogleAI(
      { prompt: "Say hello", systemInstruction: "Be concise" },
      { fetcher },
    );

    expect(result).toEqual({
      text: "Hello \nfrom Gemini.",
      model: "test-model",
      usage: { inputTokens: 8, outputTokens: 12, totalTokens: 20 },
    });
    expect(fetcher).toHaveBeenCalledOnce();

    const [url, init] = fetcher.mock.calls[0];
    expect(url).toContain("/models/test-model:generateContent");
    expect(init?.headers).toMatchObject({ "x-goog-api-key": "test-secret" });
    expect(init?.body).toContain("Say hello");
    expect(url).not.toContain("test-secret");
  });

  it("fails closed when provider credentials or model configuration are missing", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "");
    vi.stubEnv("GOOGLE_AI_MODEL", "");

    await expect(generateWithGoogleAI({ prompt: "Hello" })).rejects.toMatchObject({
      code: "not_configured",
    });
  });

  it("rejects empty and oversized prompts before making a provider request", async () => {
    const fetcher = vi.fn<typeof fetch>();

    await expect(
      generateWithGoogleAI({ prompt: "   " }, {
        config: { apiKey: "test-secret", model: "test-model" },
        fetcher,
      }),
    ).rejects.toBeInstanceOf(GoogleAIError);

    await expect(
      generateWithGoogleAI({ prompt: "x".repeat(12_001) }, {
        config: { apiKey: "test-secret", model: "test-model" },
        fetcher,
      }),
    ).rejects.toMatchObject({ code: "invalid_request" });

    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not expose provider response details when Google rejects a request", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("sensitive provider diagnostic", { status: 429 }),
    );

    await expect(
      generateWithGoogleAI(
        { prompt: "Hello" },
        {
          config: { apiKey: "test-secret", model: "test-model" },
          fetcher,
        },
      ),
    ).rejects.toMatchObject({
      code: "provider_request_failed",
      status: 429,
      message: "Google AI rejected the generation request.",
    });
  });

  it("reports a successful response with no text as an empty response", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
    );

    await expect(
      generateWithGoogleAI(
        { prompt: "Hello" },
        {
          config: { apiKey: "test-secret", model: "test-model" },
          fetcher,
        },
      ),
    ).rejects.toMatchObject({ code: "empty_response" });
  });
});

describe("Google Gemini token usage metadata", () => {
  it("omits zero token counts so generation uses conservative reservation fallbacks", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: "A response." }] } }],
        usageMetadata: {
          promptTokenCount: 0,
          candidatesTokenCount: 0,
          totalTokenCount: 0,
        },
      }), { status: 200 }),
    );

    const result = await generateWithGoogleAI(
      { prompt: "Hello" },
      {
        config: { apiKey: "test-secret", model: "test-model" },
        fetcher,
      },
    );

    expect(result.usage).toBeUndefined();
  });

  it("omits usage when the provider does not return valid token counts", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: "A response." }] } }],
        usageMetadata: {
          promptTokenCount: "unknown",
          candidatesTokenCount: -1,
          totalTokenCount: null,
        },
      }), { status: 200 }),
    );

    const result = await generateWithGoogleAI(
      { prompt: "Hello" },
      {
        config: { apiKey: "test-secret", model: "test-model" },
        fetcher,
      },
    );

    expect(result).toEqual({ text: "A response.", model: "test-model", usage: undefined });
  });
});
