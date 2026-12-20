"use client";

import { useRef, useState } from "react";

type Props = {
  onChange: (content: string, names: string[]) => void;
  disabled?: boolean;
};

const MAX_FILES = 3;
const MAX_FILE_BYTES = 8 * 1024;
const MAX_TOTAL_BYTES = 8 * 1024;
const ALLOWED_EXTENSIONS = new Set(["txt", "md", "csv", "json", "log"]);

export function IntelligentFilePicker({ onChange, disabled = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [names, setNames] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function selectFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setError("");
    if (files.length > MAX_FILES) {
      setError("Attach up to three text documents at a time.");
      return;
    }

    const parts: string[] = [];
    const selectedNames: string[] = [];
    let total = 0;
    for (const file of files) {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXTENSIONS.has(extension)) {
        setError("This first release supports TXT, Markdown, CSV, JSON and LOG files. Image and PDF understanding is not enabled yet.");
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError("Each document must be 10 KB or smaller in this preview.");
        return;
      }
      total += file.size;
      if (total > MAX_TOTAL_BYTES) {
        setError("Keep combined attachments under 8 KB for this preview.");
        return;
      }
      parts.push(`[Attached document: ${file.name}]\n${await file.text()}`);
      selectedNames.push(file.name);
    }
    setNames(selectedNames);
    onChange(parts.join("\n\n"), selectedNames);
  }

  return (
    <div className="intelligent-attachments">
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        multiple
        accept=".txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json"
        onChange={selectFiles}
        disabled={disabled}
      />
      <button
        type="button"
        className="intelligent-attach-button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        aria-label="Attach text documents"
        title="Attach text documents"
      >＋</button>
      {names.length ? <span className="intelligent-attachment-names">{names.join(", ")}</span> : null}
      {error ? <p className="intelligent-composer-message" role="alert">{error}</p> : null}
    </div>
  );
}
