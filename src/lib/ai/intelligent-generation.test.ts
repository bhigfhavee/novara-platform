import { describe, expect, it, vi } from "vitest";
import { IntelligentUsageLedgerError } from "./usage-ledger";
import { OpenAIProviderError } from "@/lib/ai/openai";
import {
  buildIntelligentProviderPrompt,
  estimateReservedInputTokens,
  runIntelligentGeneration,
  type IntelligentGenerationDependencies,
  type IntelligentGenerationInput,
} from "./intelligent-generation";

const baseInput: IntelligentGenerationInput = {
  ownerId: "11111111-1111-4111-8111-111111111111",
  workspaceId: null,
  conversationId: "22222222-2222-4222-8222-222222222222",
  prompt: "Explain database transactions.",
  idempotencyKey: "request-key-0001",
  requestFingerprint: "a".repeat(64),
  providerPrompt: "USER:\nExplain database transactions.",
  systemInstruction: "Be precise.",
  model: "openai-test",
  providerId: "openai",
  maxOutputTokens: 256,
};

function makeDependencies(
  overrides: Partial<IntelligentGenerationDependencies> = {},
): IntelligentGenerationDependencies {
  return {
    reserve: vi.fn().mockResolvedValue({
      reservation_id: "33333333-3333-4333-8333-333333333333",
      reservation_status: "reserved",
      replayed: false,
    }),
    insertUserMessage: vi.fn().mockResolvedValue({ id: "44444444-4444-4444-8444-444444444444" }),
    getAssistantMessage: vi.fn().mockResolvedValue(null),
    generate: vi.fn().mockResolvedValue({
      text: "A database transaction groups operations atomically.",
      model: "openai-test",
      usage: { inputTokens: 18, outputTokens: 12 },
    }),
    finalize: vi.fn().mockResolvedValue({
      usage_event_id: "55555555-5555-4555-8555-555555555555",
      message_id: "66666666-6666-4666-8666-666666666666",
      replayed: false,
    }),
    release: vi.fn().mockResolvedValue(true),
    markUncertain: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe("Intelligent generation orchestration", () => {
  it("builds a bounded prompt with the newest conversation context and preserves the current prompt", () => {
    const providerPrompt = buildIntelligentProviderPrompt(
      [
        { role: "user", content: "First question" },
        { role: "assistant", content: "First answer" },
        { role: "user", content: "Recent question" },
      ],
      "Continue from there.",
    );

    expect(providerPrompt).toContain("USER:\nFirst question");
    expect(providerPrompt).toContain("ASSISTANT:\nFirst answer");
    expect(providerPrompt).toContain("CURRENT USER REQUEST:\nContinue from there.");
    expect(providerPrompt.length).toBeLessThanOrEqual(12_000);
  });

  it("does not truncate a maximum-length current prompt", () => {
    const prompt = "x".repeat(12_000);
    expect(buildIntelligentProviderPrompt([], prompt)).toBe(prompt);
  });

  it("bounds replayed context without truncating messages or the current request", () => {
    const result = buildIntelligentProviderPrompt([
      {role:"user",content:"old".repeat(3000)},
      {role:"assistant",content:"recent answer"},
      {role:"user",content:"recent question"},
    ], "Follow up");
    expect(result).toContain("[Earlier conversation context omitted.]");
    expect(result).toContain("ASSISTANT:\nrecent answer");
    expect(result).toContain("USER:\nrecent question");
    expect(result).not.toContain("oldold");
    expect(result.endsWith("CURRENT USER REQUEST:\nFollow up")).toBe(true);
  });

  it("preserves near-limit user requests without exceeding the provider limit", () => {
    const prompt="x".repeat(11999);
    expect(buildIntelligentProviderPrompt([{role:"user",content:"old"}],prompt)).toBe(prompt);
  });

  it("bounds UTF-8 history bytes rather than only JavaScript characters", () => {
    const result=buildIntelligentProviderPrompt([
      {role:"assistant",content:"界".repeat(2100)},
      {role:"user",content:"recent"},
    ],"continue");
    expect(result).not.toContain("界");
    expect(result).toContain("USER:\nrecent");
  });

  it("uses a conservative input-token reservation instead of dividing characters by four", () => {
    expect(estimateReservedInputTokens("x".repeat(100), "system")).toBe(106);
  });

  it("reserves, persists the prompt, generates, and atomically finalizes the response", async () => {
    const dependencies = makeDependencies();
    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result.status).toBe(200);
    expect(dependencies.reserve).toHaveBeenCalledWith(expect.objectContaining({
      providerId: "openai",
      model: "openai-test",
      idempotencyKey: "request-key-0001",
      requestFingerprint: "a".repeat(64),
      promptCharacters: baseInput.prompt.length,
    }));
    expect(dependencies.insertUserMessage).toHaveBeenCalledWith(baseInput.prompt);
    expect(dependencies.generate).toHaveBeenCalledOnce();
    expect(dependencies.finalize).toHaveBeenCalledWith(expect.objectContaining({
      providerId: "openai",
      model: "openai-test",
      inputTokens: 18,
      outputTokens: 12,
      content: "A database transaction groups operations atomically.",
    }));
    expect(dependencies.release).not.toHaveBeenCalled();
    expect(dependencies.markUncertain).not.toHaveBeenCalled();
  });

  it("returns the committed response on an idempotent retry without another provider call", async () => {
    const dependencies = makeDependencies({
      reserve: vi.fn().mockResolvedValue({
        reservation_id: "33333333-3333-4333-8333-333333333333",
        reservation_status: "committed",
        replayed: true,
      }),
      getAssistantMessage: vi.fn().mockResolvedValue({
        id: "66666666-6666-4666-8666-666666666666",
        content: "Previously completed response.",
        created_at: "2026-12-15T20:00:00.000Z",
        model: "openai-test",
      }),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      replayed: true,
      message: { content: "Previously completed response." },
    });
    expect(dependencies.insertUserMessage).not.toHaveBeenCalled();
    expect(dependencies.generate).not.toHaveBeenCalled();
    expect(dependencies.finalize).not.toHaveBeenCalled();
  });

  it("does not repeat a provider call while the original reservation is active", async () => {
    const dependencies = makeDependencies({
      reserve: vi.fn().mockResolvedValue({
        reservation_id: "33333333-3333-4333-8333-333333333333",
        reservation_status: "reserved",
        replayed: true,
      }),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result.status).toBe(202);
    expect(dependencies.generate).not.toHaveBeenCalled();
    expect(dependencies.insertUserMessage).not.toHaveBeenCalled();
  });

  it("releases a reservation when the user prompt cannot be stored before provider invocation", async () => {
    const dependencies = makeDependencies({
      insertUserMessage: vi.fn().mockRejectedValue(new Error("database unavailable")),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result).toMatchObject({
      status: 503,
      body: { error: "message_storage_unavailable" },
    });
    expect(dependencies.release).toHaveBeenCalledOnce();
    expect(dependencies.markUncertain).not.toHaveBeenCalled();
    expect(dependencies.generate).not.toHaveBeenCalled();
  });

  it("marks a prompt-storage reservation uncertain if release fails", async () => {
    const dependencies = makeDependencies({
      insertUserMessage: vi.fn().mockRejectedValue(new Error("database unavailable")),
      release: vi.fn().mockResolvedValue(false),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result).toMatchObject({
      status: 503,
      body: { error: "provider_outcome_uncertain" },
    });
    expect(dependencies.markUncertain).toHaveBeenCalledOnce();
    expect(dependencies.generate).not.toHaveBeenCalled();
  });

  it("releases a reservation when the provider definitively rejects the request", async () => {
    const dependencies = makeDependencies({
      generate: vi.fn().mockRejectedValue(
        new OpenAIProviderError("provider_request_failed", "Rejected", 429),
      ),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result.status).toBe(502);
    expect(dependencies.release).toHaveBeenCalledOnce();
    expect(dependencies.markUncertain).not.toHaveBeenCalled();
    expect(dependencies.finalize).not.toHaveBeenCalled();
  });

  it("does not invite a new request when definite rejection cannot release its reservation", async () => {
    const dependencies = makeDependencies({generate: vi.fn().mockRejectedValue(new OpenAIProviderError("provider_request_failed", "Rejected", 429)), release: vi.fn().mockResolvedValue(false)});
    const result = await runIntelligentGeneration(baseInput, dependencies);
    expect(result.body.error).toBe("provider_outcome_uncertain");
    expect(dependencies.markUncertain).toHaveBeenCalledOnce();
  });

  it("marks a timeout as uncertain and never releases or retries it", async () => {
    const dependencies = makeDependencies({
      generate: vi.fn().mockRejectedValue(
        new OpenAIProviderError("request_timeout", "Timed out"),
      ),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result.status).toBe(502);
    expect(dependencies.markUncertain).toHaveBeenCalledOnce();
    expect(dependencies.release).not.toHaveBeenCalled();
    expect(dependencies.finalize).not.toHaveBeenCalled();
  });

  it("uses reserved token ceilings when the provider omits usage metadata", async () => {
    const dependencies = makeDependencies({
      generate: vi.fn().mockResolvedValue({
        text: "Response without usage metadata.",
        model: "openai-test",
      }),
    });

    await runIntelligentGeneration(baseInput, dependencies);

    expect(dependencies.finalize).toHaveBeenCalledWith(expect.objectContaining({
      inputTokens: estimateReservedInputTokens(baseInput.providerPrompt, baseInput.systemInstruction),
      outputTokens: baseInput.maxOutputTokens,
    }));
  });

  it("marks usage uncertain when atomic response persistence fails", async () => {
    const dependencies = makeDependencies({
      finalize: vi.fn().mockRejectedValue(new Error("database unavailable")),
    });

    const result = await runIntelligentGeneration(baseInput, dependencies);

    expect(result.status).toBe(503);
    expect(dependencies.markUncertain).toHaveBeenCalledOnce();
    expect(dependencies.release).not.toHaveBeenCalled();
  });

  it("rejects 499 overlapping attempts without generating or storing duplicates", async () => {
    let occupied = false;
    const deps = makeDependencies({
      reserve: async () => {
        if (occupied) throw new IntelligentUsageLedgerError("reserve", "provider-capacity");
        occupied = true;
        return {reservation_id:"mock-lease",reservation_status:"reserved",replayed:false};
      },
    });
    const outcomes = await Promise.all(Array.from({length:500}, (_, i) =>
      runIntelligentGeneration({...baseInput,idempotencyKey:"stress-request-"+i},deps)));
    expect(outcomes.filter(x=>x.status===200)).toHaveLength(1);
    expect(outcomes.filter(x=>x.status===429 && x.body.error==="provider_capacity_reached")).toHaveLength(499);
    expect(deps.generate).toHaveBeenCalledOnce();
    expect(deps.insertUserMessage).toHaveBeenCalledOnce();
    expect(deps.finalize).toHaveBeenCalledOnce();
  });

  it("keeps an unapproved account out of generation", async () => {
    const deps = makeDependencies({
      reserve: async () => { throw new IntelligentUsageLedgerError("reserve","preview-access"); },
    });
    expect(await runIntelligentGeneration(baseInput,deps)).toMatchObject({
      status:403,body:{error:"preview_access_required"},
    });
    expect(deps.generate).not.toHaveBeenCalled();
  });
});
