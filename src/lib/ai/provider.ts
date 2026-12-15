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
};

export type TextGenerationResponse = {
  text: string;
  model: string;
};

export interface AITextProvider {
  readonly id: string;
  generateText(request: TextGenerationRequest): Promise<TextGenerationResponse>;
}
