import { collectCloudflareStream, normalizeCloudflareUsage } from "./stream-lines";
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
type CloudflareOptions = { config?: CloudflareConfig; fetcher?: typeof fetch; onDelta?: (text:string)=>void };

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

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

function answer(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value.map(part => {
    const segment = record(part);
    return (segment?.type === "text" || segment?.type === "output_text") &&
      typeof segment.text === "string" ? segment.text : "";
  }).join("");
}

// Accept only explicitly generated content. Never fall back to stringifying
// the response, returning tool arguments, or exposing reasoning/diagnostics.
function extractCompletion(payload: unknown, status: number) {
  const envelope = record(payload);
  const raw = envelope && "result" in envelope ? envelope.result : envelope;
  const result = record(raw);
  for (const value of [envelope, result]) {
    if (value?.success === false || value?.error ||
      (Array.isArray(value?.errors) && value.errors.length > 0)) {
      throw new CloudflareWorkersAIError("provider_request_failed", "Provider reported a failure.", status);
    }
  }
  const choice = Array.isArray(result?.choices) ? record(result.choices[0]) : undefined;
  const message = record(choice?.message);
  const allowed = !message?.role || message.role === "assistant";
  const text = (typeof raw === "string" ? raw :
    answer(result?.response).trim() || (allowed ? answer(message?.content) : "") ||
    answer(choice?.text)).trim();
  if (!text) {
    console.warn("noxaya_empty_completion", {
      wrapped: Boolean(envelope && "result" in envelope),
      hasResponse: Boolean(result && "response" in result),
      hasChoices: Boolean(choice),
      hasUsage: Boolean(result?.usage || envelope?.usage),
    });
    throw new CloudflareWorkersAIError("empty_response", "Cloudflare Workers AI returned no text.", status);
  }
  return { text, usage: normalizeCloudflareUsage(result?.usage ?? envelope?.usage) };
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
  validateModel(config.model);
  const fetcher = options.fetcher ?? fetch;

  let response: Response;
  try {
    response = await fetcher(
      `${API_BASE}/${config.accountId}/ai/run/${config.model}`,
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
            { role: "user", content: request.prompt },
          ],
          max_tokens: request.maxOutputTokens ?? 512,
          ...(options.onDelta ? {stream:true} : {}),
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

  if (options.onDelta && response.headers.get("content-type")?.includes("text/event-stream")) {
    if (!response.body) throw new CloudflareWorkersAIError("empty_response","Missing provider stream.");
    let usage:TextGenerationResponse["usage"];
    const text=await collectCloudflareStream(response.body,options.onDelta,value=>{usage=value;});
    return {text,model:config.model,...(usage?{usage}:{})};
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CloudflareWorkersAIError("provider_request_failed", "Cloudflare Workers AI returned an unreadable response.", response.status);
  }

  return { ...extractCompletion(payload, response.status), model: config.model };
}

export const cloudflareWorkersAIProvider: AITextProvider = {
  id: "cloudflare-workers-ai",
  generateText: generateWithCloudflareWorkersAI,
};
