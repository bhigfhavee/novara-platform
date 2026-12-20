"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createIntelligentConversationForPrompt } from "@/app/app/intelligent/actions";
import { IntelligentFilePicker, type IntelligentImageAttachment } from "./intelligent-file-picker";

export function IntelligentStartComposer() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [attachmentContent, setAttachmentContent] = useState("");
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);
  const [images, setImages] = useState<IntelligentImageAttachment[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = prompt.trim();
    const fullPrompt = [value, attachmentContent].filter(Boolean).join("\n\n");
    if ((!fullPrompt && images.length === 0) || sending) return;
    if (fullPrompt.length > 12_000) {
      setError("Your message and attachments must stay under 12,000 characters combined.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const title = (value || attachmentNames.join(", ") || "Image analysis").slice(0, 72);
      const { id } = await createIntelligentConversationForPrompt(title);
      const response = await fetch("/api/app/intelligent/conversations/" + id + "/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ prompt: fullPrompt, images }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        router.push("/intelligent/" + id);
        router.refresh();
        setError(body.error ?? "The message could not be sent. You can retry in the conversation.");
        return;
      }
      setPrompt("");
      setAttachmentContent("");
      setAttachmentNames([]);
      setImages([]);
      router.push("/intelligent/" + id);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error && cause.message === "authentication_required"
        ? "Your session has expired. Sign in again."
        : "A new conversation could not be started. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="intelligent-composer intelligent-start-composer" aria-label="Start a conversation">
      <form onSubmit={submit}>
        <label className="visually-hidden" htmlFor="intelligent-start-prompt">Message NOVARA Intelligent</label>
        <textarea
          id="intelligent-start-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          maxLength={12_000}
          rows={3}
          placeholder="What's on your mind?"
          disabled={sending}
        />
        <IntelligentFilePicker
          disabled={sending}
          onChange={(content, names, selectedImages) => {
            setAttachmentContent(content);
            setAttachmentNames(names);
            setImages(selectedImages ?? []);
          }}
        />
        <div className="intelligent-composer-footer">
          <p>Usage limits are checked before every provider request.</p>
          <button className="primary-button" type="submit" disabled={sending || (!prompt.trim() && !attachmentContent && images.length === 0)}>
            {sending ? "Starting..." : "Send message"}
          </button>
        </div>
      </form>
      {error ? <p className="intelligent-composer-message" role="alert">{error}</p> : null}
    </section>
  );
}
