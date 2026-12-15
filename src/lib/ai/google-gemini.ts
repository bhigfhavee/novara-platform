import type { AITextProvider, TextGenerationRequest, TextGenerationResponse } from "./provider";

export type GoogleAITextRequest = TextGenerationRequest;
export type GoogleAITextResponse = TextGenerationResponse;

export type GoogleAIErrorCode =
  | "not_configured"
  | "invalid_request"
  | "request_timeout"
  | "provider_request_failed"
  | "empty_response";

export class GoogleAIError extends Error {
  constructor(
    public readonly code: GoogleAIErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "GoogleAIError";
  }
}

type GoogleAIConfig = {
  apiKey: string;
  model: string;
};

type GoogleAIOptions = {
  config?: GoogleAIConfig;
  fetcher?: typeof fetch;
};

const MAX_PROMPT_LENGTH = 12_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 1_024;
const REQUEST_TIMEOUT_MS = 30_000;
const GOOGLE_GENERATIVE_LANGUAGE_API =
  "https://generativelanguage.googleapis.com/v1beta/models";

function readConfig(): GoogleAIConfig {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  const model = process.env.GOOGLE_AI_MODEL;

  if (!apiKey || !model) {
    throw new GoogleAIError(
      "not_configured",
      "Google AI is not configured. Set GOOGLE_AI_API_KEY and GOOGLE_AI_MODEL.",
    );
  }

  return { apiKey, model };
}

function validateRequest(request: GoogleAITextRequest): void {
  if (
    typeof request.prompt !== "string" ||
    request.prompt.trim().length === 0 ||
    request.prompt.length > MAX_PROMPT_LENGTH
  ) {
    throw new GoogleAIError(
      "invalid_request",
      `Prompt must contain between 1 and ${MAX_PROMPT_LENGTH} characters.`,
    );
  }

  if (
    request.systemInstruction !== undefined &&
    (typeof request.systemInstruction !== "string" ||
      request.systemInstruction.length > MAX_PROMPT_LENGTH)
  ) {
    throw new GoogleAIError(
      "invalid_request",
      `System instruction must not exceed ${MAX_PROMPT_LENGTH} characters.`,
    );
  }

  if (
    request.maxOutputTokens !== undefined &&
    (!Number.isInteger(request.maxOutputTokens) ||
      request.maxOutputTokens < 1 ||
      request.maxOutputTokens > 8_192)
  ) {
    throw new GoogleAIError(
      "invalid_request",
      "maxOutputTokens must be an integer between 1 and 8192.",
    );
  }
}

function extractText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";

  const candidates = (payload as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
  }).candidates;

  if (!Array.isArray(candidates)) return "";

  return candidates
    .flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n")
    .trim();
}

function extractUsage(payload: unknown): TextGenerationResponse["usage"] {
  if (!payload || typeof payload !== "object") return undefined;
  const metadata = (payload as {
    usageMetadata?: {
      promptTokenCount?: unknown;
      candidatesTokenCount?: unknown;
      totalTokenCount?: unknown;
    };
  }).usageMetadata;
  if (!metadata || typeof metadata !== "object") return undefined;

  const usage: NonNullable<TextGenerationResponse["usage"]> = {};
  if (Number.isSafeInteger(metadata.promptTokenCount) && (metadata.promptTokenCount as number) >= 0) {
    usage.inputTokens = metadata.promptTokenCount as number;
  }
  if (Number.isSafeInteger(metadata.candidatesTokenCount) && (metadata.candidatesTokenCount as number) >= 0) {
    usage.outputTokens = metadata.candidatesTokenCount as number;
  }
  if (Number.isSafeInteger(metadata.totalTokenCount) && (metadata.totalTokenCount as number) >= 0) {
    usage.totalTokens = metadata.totalTokenCount as number;
  }
  return Object.keys(usage).length ? usage : undefined;
}

/**
 * Server-side Google Gemini text generation.
 *
 * This adapter deliberately handles one prompt per request. Conversation
 * persistence, user quotas, tenant attribution, and streaming belong in the
 * application service layer and must be implemented before exposing an API route.
 */
export async function generateWithGoogleAI(
  request: GoogleAITextRequest,
  options: GoogleAIOptions = {},
): Promise<GoogleAITextResponse> {
  validateRequest(request);

  const config = options.config ?? readConfig();
  const fetcher = options.fetcher ?? fetch;
  const endpoint = `${GOOGLE_GENERATIVE_LANGUAGE_API}/${encodeURIComponent(config.model)}:generateContent`;

  const body = {
    ...(request.systemInstruction
      ? { systemInstruction: { parts: [{ text: request.systemInstruction }] } }
      : {}),
    contents: [{ role: "user", parts: [{ text: request.prompt }] }],
    generationConfig: {
      maxOutputTokens: request.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
    },
  };

  let response: Response;
  try {
    response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new GoogleAIError("request_timeout", "Google AI request timed out.");
    }
    throw new GoogleAIError(
      "provider_request_failed",
      "Google AI could not be reached.",
    );
  }

  if (!response.ok) {
    throw new GoogleAIError(
      "provider_request_failed",
      "Google AI rejected the generation request.",
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GoogleAIError(
      "provider_request_failed",
      "Google AI returned an unreadable response.",
      response.status,
    );
  }

  const text = extractText(payload);
  if (!text) {
    throw new GoogleAIError(
      "empty_response",
      "Google AI did not return any text.",
      response.status,
    );
  }

  return { text, model: config.model, usage: extractUsage(payload) };
}

/** First provider implementation for NOVARA's provider-neutral AI contract. */
export const googleGeminiProvider: AITextProvider = {
  id: "google-gemini",
  generateText: generateWithGoogleAI,
};
