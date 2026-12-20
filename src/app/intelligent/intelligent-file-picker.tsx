"use client";

import { useRef, useState } from "react";

export type IntelligentImageAttachment = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

type Props = {
  onChange: (content: string, names: string[], images?: IntelligentImageAttachment[]) => void;
  disabled?: boolean;
};

const MAX_FILES = 3;
const MAX_DOCUMENT_BYTES = 8 * 1024;
const MAX_IMAGE_BYTES = 1_400_000;
const ALLOWED_EXTENSIONS = new Set(["txt", "md", "csv", "json", "log"]);
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif"]);

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("image_read_failed"));
    reader.onerror = () => reject(new Error("image_read_failed"));
    reader.readAsDataURL(file);
  });
}

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("image_processing_unavailable");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("image_processing_failed")), "image/jpeg", 0.82);
  });
  if (blob.size > MAX_IMAGE_BYTES) throw new Error("image_too_large");
  return blob;
}

export function IntelligentFilePicker({ onChange, disabled = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [names, setNames] = useState<string[]>([]);
  const [previews, setPreviews] = useState<IntelligentImageAttachment[]>([]);
  const [error, setError] = useState("");

  async function selectFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setError("");
    if (files.length > MAX_FILES) {
      setError("Attach up to three files at a time.");
      return;
    }

    const parts: string[] = [];
    const selectedNames: string[] = [];
    const images: IntelligentImageAttachment[] = [];
    let documentBytes = 0;
    let imageBytes = 0;

    try {
      for (const file of files) {
        const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
        // Mobile browsers sometimes report an empty or generic MIME type for
        // camera/library images. Decode and re-encode known image extensions
        // instead of rejecting them based on unreliable file.type metadata.
        const isImage = ALLOWED_IMAGE_TYPES.has(file.type) || file.type.startsWith("image/") || IMAGE_EXTENSIONS.has(extension);
        if (isImage) {
          if (images.length >= 2) {
            setError("Attach up to two pictures per message.");
            return;
          }
          const blob = await compressImage(file);
          imageBytes += blob.size;
          if (imageBytes > 2_800_000) {
            setError("Keep combined pictures under 2.8 MB.");
            return;
          }
          // Canvas encoders may return a different MIME type (commonly PNG as a
          // fallback) than the requested JPEG type. Always send the actual
          // encoded MIME type so the API's strict MIME/data-URL check agrees.
          if (!ALLOWED_IMAGE_TYPES.has(blob.type)) {
            setError("This browser could not convert the selected picture to JPG, PNG or WebP.");
            return;
          }
          const dataUrl = await readAsDataUrl(blob);
          const dataUrlMime = dataUrl.match(/^data:(image\\/(?:jpeg|png|webp));base64,/i)?.[1]?.toLowerCase();
          if (!dataUrlMime || dataUrlMime !== blob.type.toLowerCase()) {
            setError("The selected picture could not be prepared correctly. Try saving it as JPG or PNG and attach it again.");
            return;
          }
          images.push({ name: file.name.slice(0, 120), mimeType: dataUrlMime, dataUrl });
          selectedNames.push(file.name);
          continue;
        }

        if (!ALLOWED_EXTENSIONS.has(extension)) {
          setError("Supported pictures: JPG, PNG and WebP. Supported documents: TXT, Markdown, CSV, JSON and LOG.");
          return;
        }
        if (file.size > MAX_DOCUMENT_BYTES) {
          setError("Each text document must be 8 KB or smaller in this preview.");
          return;
        }
        documentBytes += file.size;
        if (documentBytes > MAX_DOCUMENT_BYTES) {
          setError("Keep combined text documents under 8 KB.");
          return;
        }
        parts.push(`[Attached document: ${file.name}]\n${await file.text()}`);
        selectedNames.push(file.name);
      }
    } catch {
      setError("The selected picture could not be prepared. Try another JPG, PNG or WebP image.");
      return;
    }

    setNames(selectedNames);
    setPreviews(images);
    onChange(parts.join("\n\n"), selectedNames, images);
  }

  function clearAttachments() {
    setNames([]);
    setPreviews([]);
    setError("");
    onChange("", [], []);
  }

  return (
    <div className="intelligent-attachments">
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json"
        onChange={selectFiles}
        disabled={disabled}
      />
      <button
        type="button"
        className="intelligent-attach-button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        aria-label="Attach pictures or files"
        title="Attach pictures or files"
      >＋</button>
      {previews.map((image) => (
        <img className="intelligent-image-preview" key={image.name} src={image.dataUrl} alt={image.name} />
      ))}
      {names.length ? <span className="intelligent-attachment-names">{names.join(", ")}</span> : null}
      {names.length ? <button type="button" className="intelligent-attachment-clear" onClick={clearAttachments} disabled={disabled}>Remove attachments</button> : null}
      {error ? <p className="intelligent-composer-message" role="alert">{error}</p> : null}
    </div>
  );
}
