"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Props = {
  conversationId: string;
  enabled: boolean;
};

const ERROR_MESSAGES: Record<string, string> = {
  usage_limit_reached: "Your current usage allowance has been reached. Try again after the policy window resets.",
  message_storage_unavailable: "The message could not be saved. The provider was not called; submit it again as a new request.",
  provider_rejected_request: "The provider rejected this request. You can submit it again as a new request.",
  provider_outcome_uncertain: "The provider outcome is uncertain. This request will not be repeated automatically.",
  response_persistence_uncertain: "The response could not be safely saved. The request is held for reconciliation.",
  request_awaiting_reconciliation: "This request is awaiting reconciliation. It will not be sent to the provider again.",
  request_already_in_progress: "This request is already in progress. Refresh this conversation later.",
  request_no_longer_retriable: "This request cannot be retried safely. Edit the message to create a new request.",
  generation_temporarily_unavailable: "Generation is temporarily unavailable. No new provider request was started.",
};

export function IntelligentMessageComposer({ conversationId, enabled }: Props) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
  }, [prompt]);

  function updatePrompt(value: string) {
    setPrompt(value);
    if (submittedPrompt !== null && value !== submittedPrompt) {
      setRequestKey(null);
      setSubmittedPrompt(null);
      setMessage("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentPrompt = prompt.trim();
    if (!enabled || sending || !currentPrompt) return;

    const key = requestKey ?? crypto.randomUUID();
    setRequestKey(key);
    setSubmittedPrompt(currentPrompt);
    setSending(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/app/intelligent/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": key,
          },
          body: JSON.stringify({ prompt: currentPrompt }),
        },
      );
      const body = await response.json().catch(() => ({})) as { error?: string; status?: string; userMessageId?: string };

      if (response.ok && response.status === 200) {
        setPrompt("");
        setRequestKey(null);
        setSubmittedPrompt(null);
        setMessage("");
        router.refresh();
        return;
      }

      if (body.error === "provider_rejected_request" || body.error === "message_storage_unavailable") {
        setRequestKey(null);
        setSubmittedPrompt(null);
      }

      if (body.userMessageId) router.refresh();

      setMessage(
        ERROR_MESSAGES[body.error ?? body.status ?? ""] ??
        "The request could not be completed. The same request key has been retained to prevent duplicate provider calls.",
      );
    } catch {
      setMessage("The connection was interrupted. Retry without changing the message to reuse the same request key.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="intelligent-composer" aria-label="Send a message">
      <form onSubmit={submit}>
        <label className="visually-hidden" htmlFor="intelligent-message-input">Write a message</label>
        <div className="composer-input-row">
        <textarea
          ref={inputRef}
          id="intelligent-message-input"
          value={prompt}
          onChange={(event) => updatePrompt(event.target.value)}
          maxLength={12_000}
          rows={1}
          placeholder="Ask anything..."
          disabled={sending}
        />
          <button className="primary-button" type="submit" disabled={!enabled || sending || !prompt.trim()}>
            {sending ? "Sending..." : requestKey ? "Retry" : "Send"}
          </button>
        </div>
        <p className="composer-disclaimer">{enabled ? "AI can make mistakes." : "AI service unavailable. Your message has not been sent."}</p>
      </form>
      {message && <p className="intelligent-composer-message" role="status">{message}</p>}
    </section>
  );
}
