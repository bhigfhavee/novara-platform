import type { AITextProvider, TextGenerationRequest, TextGenerationResponse } from "./provider";

export type OpenAIErrorCode =
  | "not_configured"
  | "invalid_request"
  | "request_timeout"
  | "provider_request_failed"
  | "empty_response";

export class OpenAIProviderError extends Error {
  constructor(
    public readonly code: OpenAIErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "OpenAIProviderError";
  }
}

type OpenAIConfig = { apiKey: string; model: string };
type OpenAIOptions = { config?: OpenAIConfig; fetcher?: typeof fetch };

const MAX_PROMPT_LENGTH = 12_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 1_024;
const REQUEST_TIMEOUT_MS = 30_000;
const OPENAI_RESPONSES_API = "https://api.openai.com/v1/responses";

function readConfig(): OpenAIConfig {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) {
    throw new OpenAIProviderError(
      "not_configured",
      "OpenAI is not configured. Set OPENAI_API_KEY and OPENAI_MODEL.",
    );
  }
  return { apiKey, model };
}

function validateRequest(request: TextGenerationRequest): void {
  if (typeof request.prompt !== "string" || !request.prompt.trim() || request.prompt.length > MAX_PROMPT_LENGTH) {
    throw new OpenAIProviderError("invalid_request", `Prompt must contain between 1 and ${MAX_PROMPT_LENGTH} characters.`);
  }
  if (request.systemInstruction !== undefined &&
      (typeof request.systemInstruction !== "string" || request.systemInstruction.length > MAX_PROMPT_LENGTH)) {
    throw new OpenAIProviderError("invalid_request", "System instruction is invalid or too long.");
  }
  if (request.maxOutputTokens !== undefined &&
      (!Number.isSafeInteger(request.maxOutputTokens) || request.maxOutputTokens < 1 || request.maxOutputTokens > 8_192)) {
    throw new OpenAIProviderError("invalid_request", "maxOutputTokens must be an integer between 1 and 8192.");
  }
}

function extractText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as {
    output_text?: unknown;
    output?: Array<{ content?: Array<{ type?: unknown; text?: unknown }> }>;
  };
  if (typeof record.output_text === "string" && record.output_text.trim()) return record.output_text.trim();
  if (!Array.isArray(record.output)) return "";
  return record.output
    .flatMap((item) => Array.isArray(item.content) ? item.content : [])
    .filter((item) => item.type === "output_text" && typeof item.text === "string")
    .map((item) => item.text as string)
    .join("\n")
    .trim();
}

function extractUsage(payload: unknown): TextGenerationResponse["usage"] {
  if (!payload || typeof payload !== "object") return undefined;
  const usage = (payload as { usage?: { input_tokens?: unknown; output_tokens?: unknown; total_tokens?: unknown } }).usage;
  if (!usage || typeof usage !== "object") return undefined;
  const result: NonNullable<TextGenerationResponse["usage"]> = {};
  if (Number.isSafeInteger(usage.input_tokens) && (usage.input_tokens as number) > 0) result.inputTokens = usage.input_tokens as number;
  if (Number.isSafeInteger(usage.output_tokens) && (usage.output_tokens as number) > 0) result.outputTokens = usage.output_tokens as number;
  if (Number.isSafeInteger(usage.total_tokens) && (usage.total_tokens as number) > 0) result.totalTokens = usage.total_tokens as number;
  return Object.keys(result).length ? result : undefined;
}

/** Server-side OpenAI Responses API adapter. Credentials are never exposed to clients. */
export async function generateWithOpenAI(
  request: TextGenerationRequest,
  options: OpenAIOptions = {},
): Promise<TextGenerationResponse> {
  validateRequest(request);
  const config = options.config ?? readConfig();
  const fetcher = options.fetcher ?? fetch;
  let response: Response;
  try {
    response = await fetcher(OPENAI_RESPONSES_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        ...(request.systemInstruction ? { instructions: request.systemInstruction } : {}),
        input: request.prompt,
        max_output_tokens: request.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
        store: false,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new OpenAIProviderError("request_timeout", "OpenAI request timed out.");
    }
    throw new OpenAIProviderError("provider_request_failed", "OpenAI could not be reached.");
  }

  if (!response.ok) {
    throw new OpenAIProviderError(
      "provider_request_failed",
      "OpenAI rejected the generation request.",
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new OpenAIProviderError("provider_request_failed", "OpenAI returned an unreadable response.", response.status);
  }

  const text = extractText(payload);
  if (!text) throw new OpenAIProviderError("empty_response", "OpenAI did not return any text.", response.status);
  return { text, model: config.model, usage: extractUsage(payload) };
}

export const openAIProvider: AITextProvider = {
  id: "openai",
  generateText: generateWithOpenAI,
};
