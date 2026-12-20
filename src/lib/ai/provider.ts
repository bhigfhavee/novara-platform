/**
 * Provider-neutral text generation contract.
 *
 * Product services depend on this interface, not on a vendor SDK or HTTP API.
 * Authentication, tenant policy, entitlements, quotas, and metering stay outside
 * provider implementations.
 */
export type TextGenerationRequest = {
  prompt: string;
  systemInstruction?: string;
  maxOutputTokens?: number;
  model?: string;
  images?: Array<{ name: string; mimeType: string; dataUrl: string }>;
};

export type TextGenerationResponse = {
  text: string;
  model: string;
  /** Provider-reported token counts; absent when the provider omits usage metadata. */
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
};

export interface AITextProvider {
  readonly id: string;
  generateText(request: TextGenerationRequest): Promise<TextGenerationResponse>;
}
