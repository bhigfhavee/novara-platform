import type { AITextProvider, TextGenerationRequest, TextGenerationResponse } from "./provider";

export type CloudflareWorkersAIErrorCode =
  | "not_configured"
  | "invalid_request"
  | "request_timeout"
  | "provider_request_failed"
  | "empty_response";

export class CloudflareWorkersAIError extends Error {
  constructor(
    public readonly code: CloudflareWorkersAIErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "CloudflareWorkersAIError";
  }
}

type CloudflareConfig = { accountId: string; apiToken: string; model: string };
type CloudflareOptions = { config?: CloudflareConfig; fetcher?: typeof fetch };

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_PROMPT_LENGTH = 12_000;
const API_BASE = "https://api.cloudflare.com/client/v4/accounts";

function readConfig(): CloudflareConfig {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const model = process.env.CLOUDFLARE_AI_MODEL ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  if (!accountId || !apiToken || !model) {
    throw new CloudflareWorkersAIError(
      "not_configured",
      "Cloudflare Workers AI is not configured.",
    );
  }
  return { accountId, apiToken, model };
}

function validateModel(model: string): void {
  // Model names are part of the URL path. Accept only published @cf model IDs.
  if (!/^@cf\/[a-z0-9-]+\/[a-z0-9._-]+$/i.test(model)) {
    throw new CloudflareWorkersAIError("invalid_request", "Cloudflare model identifier is invalid.");
  }
}

function extractText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const result = (payload as { result?: unknown }).result;
  if (!result || typeof result !== "object") return "";
  const response = (result as { response?: unknown }).response;
  return typeof response === "string" ? response.trim() : "";
}

function extractUsage(payload: unknown): TextGenerationResponse["usage"] {
  if (!payload || typeof payload !== "object") return undefined;
  const result = (payload as { result?: { usage?: unknown } }).result;
  if (!result || typeof result !== "object" || !result.usage || typeof result.usage !== "object") {
    return undefined;
  }
  const usage = result.usage as { input_tokens?: unknown; output_tokens?: unknown; total_tokens?: unknown };
  const normalized: NonNullable<TextGenerationResponse["usage"]> = {};
  if (Number.isSafeInteger(usage.input_tokens) && (usage.input_tokens as number) > 0) normalized.inputTokens = usage.input_tokens as number;
  if (Number.isSafeInteger(usage.output_tokens) && (usage.output_tokens as number) > 0) normalized.outputTokens = usage.output_tokens as number;
  if (Number.isSafeInteger(usage.total_tokens) && (usage.total_tokens as number) > 0) normalized.totalTokens = usage.total_tokens as number;
  return Object.keys(normalized).length ? normalized : undefined;
}

/** Server-side Cloudflare Workers AI adapter using the account-scoped REST API. */
export async function generateWithCloudflareWorkersAI(
  request: TextGenerationRequest,
  options: CloudflareOptions = {},
): Promise<TextGenerationResponse> {
  if (typeof request.prompt !== "string" || !request.prompt.trim() || request.prompt.length > MAX_PROMPT_LENGTH) {
    throw new CloudflareWorkersAIError("invalid_request", "Prompt is empty or exceeds the supported length.");
  }
  if (request.maxOutputTokens !== undefined &&
      (!Number.isSafeInteger(request.maxOutputTokens) || request.maxOutputTokens < 1 || request.maxOutputTokens > 8_192)) {
    throw new CloudflareWorkersAIError("invalid_request", "maxOutputTokens must be an integer between 1 and 8192.");
  }

  const config = options.config ?? readConfig();
  const model = request.model ?? config.model;
  validateModel(model);
  if (request.images && (request.images.length < 1 || request.images.length > 2 || request.images.some((image) => !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image.dataUrl)))) {
    throw new CloudflareWorkersAIError("invalid_request", "Image attachments are invalid or exceed the supported count.");
  }
  const fetcher = options.fetcher ?? fetch;

  let response: Response;
  try {
    response = await fetcher(
      `${API_BASE}/${config.accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiToken}`,
        },
        body: JSON.stringify({
          messages: [
            {
              role: "system",
              content: request.systemInstruction ?? "You are NOVARA Intelligent, a precise and helpful general-purpose assistant.",
            },
            {
              role: "user",
              content: request.images?.length
                ? [
                    { type: "text", text: request.prompt },
                    ...request.images.map((image) => ({ type: "image_url", image_url: { url: image.dataUrl } })),
                  ]
                : request.prompt,
            },
          ],
          max_tokens: request.maxOutputTokens ?? 512,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      },
    );
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new CloudflareWorkersAIError("request_timeout", "Cloudflare Workers AI request timed out.");
    }
    throw new CloudflareWorkersAIError("provider_request_failed", "Cloudflare Workers AI could not be reached.");
  }

  if (!response.ok) {
    throw new CloudflareWorkersAIError(
      "provider_request_failed",
      "Cloudflare Workers AI rejected the generation request.",
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CloudflareWorkersAIError("provider_request_failed", "Cloudflare Workers AI returned an unreadable response.", response.status);
  }

  const text = extractText(payload);
  if (!text) throw new CloudflareWorkersAIError("empty_response", "Cloudflare Workers AI returned no text.", response.status);
  return { text, model, usage: extractUsage(payload) };
}

export const cloudflareWorkersAIProvider: AITextProvider = {
  id: "cloudflare-workers-ai",
  generateText: generateWithCloudflareWorkersAI,
};
