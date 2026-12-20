"use client";

import { useState } from "react";

export function CopyMessage({ content }: { content: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setStatus("Copied");
    } catch {
      setStatus("Copy unavailable. Select the text to copy manually.");
    }
  }
  return <div className="ni-message-actions"><button type="button" className="text-button" onClick={copy}>Copy</button>{status ? <span role="status">{status}</span> : null}</div>;
}
