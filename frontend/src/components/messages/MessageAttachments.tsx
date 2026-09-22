"use client";

export const MESSAGE_ATTACHMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,application/zip,application/x-zip-compressed";

export interface MessageAttachmentFields {
  image_url?: string | null;
  file_url?: string | null;
  file_name?: string | null;
}

export function isImageAttachmentFile(file: File): boolean {
  return file.type.startsWith("image/");
}

export function formatAttachmentSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function MessageAttachmentBubble({ message }: { message: MessageAttachmentFields }) {
  if (message.image_url) {
    return (
      <a
        href={message.image_url}
        target="_blank"
        rel="noopener noreferrer"
        className="mb-1 block"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={message.image_url}
          alt="添付画像"
          className="max-h-52 w-full rounded-lg object-cover"
        />
      </a>
    );
  }

  if (message.file_url) {
    return (
      <a
        href={message.file_url}
        target="_blank"
        rel="noopener noreferrer"
        download={message.file_name ?? undefined}
        className="mb-1 flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 hover:bg-zinc-50"
      >
        <span aria-hidden>📎</span>
        <span className="truncate">{message.file_name || "ファイル"}</span>
      </a>
    );
  }

  return null;
}

interface MessageAttachmentPreviewProps {
  file: File;
  previewUrl: string | null;
  onClear: () => void;
}

export function MessageAttachmentPreview({
  file,
  previewUrl,
  onClear,
}: MessageAttachmentPreviewProps) {
  return (
    <div className="relative mt-3 flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2">
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="プレビュー" className="h-14 w-14 rounded-lg object-cover" />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-zinc-50 text-xl">
          📎
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-zinc-700">{file.name}</p>
        <p className="text-[10px] text-zinc-500">{formatAttachmentSize(file.size)}</p>
      </div>
      <button
        type="button"
        onClick={onClear}
        className="rounded-full bg-black/70 px-2 py-0.5 text-xs text-zinc-700"
        aria-label="添付を削除"
      >
        ×
      </button>
    </div>
  );
}

interface MessageAttachButtonProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}

export function MessageAttachButton({ inputRef, onChange, disabled }: MessageAttachButtonProps) {
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={MESSAGE_ATTACHMENT_ACCEPT}
        className="hidden"
        onChange={onChange}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-500 disabled:opacity-50"
        aria-label="写真・ファイルを添付"
        title="写真・ファイルを添付"
      >
        📎
      </button>
    </>
  );
}
