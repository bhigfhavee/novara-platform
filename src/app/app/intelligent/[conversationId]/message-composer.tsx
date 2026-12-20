"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { IntelligentFilePicker, type IntelligentImageAttachment } from "@/app/intelligent/intelligent-file-picker";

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
  const [attachmentContent, setAttachmentContent] = useState("");\n  const [images, setImages] = useState<IntelligentImageAttachment[]>([]);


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
    const typedPrompt = prompt.trim();
    const currentPrompt = [typedPrompt, attachmentContent].filter(Boolean).join("\n\n");
    if (!enabled || sending || (!currentPrompt && images.length === 0)) return;
    if (currentPrompt.length > 12_000) { setMessage("Your message and attachments must stay under 12,000 characters combined."); return; }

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
          body: JSON.stringify({ prompt: currentPrompt, images }),
        },
      );
      const body = await response.json().catch(() => ({})) as { error?: string; status?: string; userMessageId?: string };

      if (response.ok && response.status === 200) {
        setPrompt("");
        setAttachmentContent("");\n        setImages([]);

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

  if (!enabled) {
    return (
      <section className="intelligent-generation-notice" aria-label="Generation status">
        <p className="eyebrow">GENERATION NOT ENABLED</p>
        <p>
          The generation adapters are implemented, but generation remains disabled until provider eligibility, server-side credentials, and approved user, workspace, and provider-wide usage budgets are verified.
        </p>
      </section>
    );
  }

  return (
    <section className="intelligent-composer" aria-label="Send a message">
      <form onSubmit={submit}>
        <label className="visually-hidden" htmlFor="intelligent-message-input">Write a message</label>
        <textarea
          id="intelligent-message-input"
          value={prompt}
          onChange={(event) => updatePrompt(event.target.value)}
          maxLength={12_000}
          rows={3}
          placeholder="Write a message to NOVARA Intelligent..."
          disabled={sending}
        />
        <IntelligentFilePicker disabled={sending} onChange={(content, _names, selectedImages) => { setAttachmentContent(content); setImages(selectedImages ?? []); setRequestKey(null); setSubmittedPrompt(null); setMessage(""); }} />
        <div className="intelligent-composer-footer">
          <p>Usage limits are checked before every provider request.</p>
          <button className="primary-button" type="submit" disabled={sending || (!prompt.trim() && !attachmentContent && images.length === 0)}>
            {sending ? "Sending..." : requestKey ? "Retry same request" : "Send message"}
          </button>
        </div>
      </form>
      {message && <p className="intelligent-composer-message" role="status">{message}</p>}
    </section>
  );
}
