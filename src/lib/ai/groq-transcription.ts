import { Buffer } from "node:buffer";

export type GroqTranscriptionModel = "whisper-large-v3-turbo" | "whisper-large-v3";
export type GroqTranscriptionRequest = { file: File; language?: string };
export type GroqTranscriptionResponse = { text: string; model: GroqTranscriptionModel; durationSeconds?: number };
export type GroqErrorCode = "not_configured" | "invalid_request" | "request_timeout" | "provider_request_failed" | "invalid_response";

export class GroqTranscriptionError extends Error {
  constructor(readonly code: GroqErrorCode, readonly status?: number) {
    super("Groq transcription: " + code);
    this.name = "GroqTranscriptionError";
  }
}

const MAX_BYTES = 25_000_000;
const EXTENSIONS = /\.(flac|mp3|mp4|mpeg|mpga|m4a|ogg|wav|webm)$/i;
const ENDPOINT = "https://api.groq.com/openai/v1/audio/transcriptions";

type Options = { fetcher?: typeof fetch; config?: { apiKey: string; model: string; enabled: boolean } };

/** Internal adapter only. A metered, authenticated application service must authorize
 * and reserve audio usage before invoking it. No customer endpoint is exposed. */
export async function transcribeWithGroq(request: GroqTranscriptionRequest, options: Options = {}): Promise<GroqTranscriptionResponse> {
  const config = options.config ?? {
    apiKey: process.env.GROQ_API_KEY ?? "",
    model: process.env.GROQ_TRANSCRIPTION_MODEL ?? "whisper-large-v3-turbo",
    enabled: process.env.NOVARA_GROQ_TRANSCRIPTION_ENABLED === "true",
  };
  if (!config.enabled || !Buffer.byteLength(config.apiKey.trim())) throw new GroqTranscriptionError("not_configured");
  if (config.model !== "whisper-large-v3-turbo" && config.model !== "whisper-large-v3") throw new GroqTranscriptionError("invalid_request");
  if (!(request.file instanceof File) || request.file.size < 1 || request.file.size > MAX_BYTES || !EXTENSIONS.test(request.file.name)) throw new GroqTranscriptionError("invalid_request");
  if (request.language !== undefined && !/^[a-z]{2}$/.test(request.language)) throw new GroqTranscriptionError("invalid_request");

  const body = new FormData();
  body.set("file", request.file);
  body.set("model", config.model);
  body.set("response_format", "verbose_json");
  if (request.language) body.set("language", request.language);
  let response: Response;
  try {
    response = await (options.fetcher ?? fetch)(ENDPOINT, {
      method: "POST",
      headers: { Authorization: "Bearer " + config.apiKey },
      body,
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
      redirect: "error",
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new GroqTranscriptionError("request_timeout");
    throw new GroqTranscriptionError("provider_request_failed");
  }
  if (!response.ok) throw new GroqTranscriptionError("provider_request_failed", response.status);
  let payload: unknown;
  try { payload = await response.json(); } catch { throw new GroqTranscriptionError("invalid_response"); }
  if (!payload || typeof payload !== "object") throw new GroqTranscriptionError("invalid_response");
  const result = payload as Record<string, unknown>;
  if (typeof result.text !== "string" || !result.text.trim()) throw new GroqTranscriptionError("invalid_response");
  const duration = result.duration;
  return {
    text: result.text.trim(), model: config.model,
    ...(typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? { durationSeconds: duration } : {}),
  };
}
