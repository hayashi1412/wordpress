"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getToken } from "@/lib/auth";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime";

/** FastAPI の detail（文字列 or バリデーション配列）を表示用テキストに変換 */
function formatApiError(body: unknown, status: number): string {
  if (!body || typeof body !== "object") {
    return `出品に失敗しました（HTTP ${status}）`;
  }
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: string }).msg);
        }
        return JSON.stringify(item);
      })
      .filter(Boolean);
    if (msgs.length) return msgs.join(" / ");
  }
  return `出品に失敗しました（HTTP ${status}）`;
}

export function ProductListingForm() {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHasToken(!!getToken());
  }, []);

  const applyFile = useCallback(
    (file: File) => {
      if (mediaFile && previewUrl) URL.revokeObjectURL(previewUrl);
      setMediaFile(file);
      if (file.type.startsWith("image/")) {
        setPreviewUrl(URL.createObjectURL(file));
      } else {
        setPreviewUrl(null);
      }
    },
    [mediaFile, previewUrl]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) applyFile(file);
    },
    [applyFile]
  );

  const clearMedia = () => {
    setMediaFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const token = getToken();
    if (!token) {
      setMessage({ type: "err", text: "出品にはログインが必要です" });
      return;
    }

    const priceNum = parseInt(price, 10);
    if (!title.trim() || !description.trim() || !priceNum || priceNum <= 0) {
      setMessage({ type: "err", text: "商品名・価格・説明を入力してください" });
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("price", String(priceNum));
    formData.append("description", description.trim());
    if (mediaFile) formData.append("file", mediaFile);

    setLoading(true);
    try {
      const res = await fetch("/api/products/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const body: unknown = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(formatApiError(body, res.status));
      }
      setMessage({
        type: "ok",
        text: `「${body.title ?? title}」を出品しました（商品ID: ${body.product_id ?? "—"}）`,
      });
      setTitle("");
      setPrice("");
      setDescription("");
      clearMedia();
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "出品に失敗しました",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="glass-panel rounded-2xl border-[#C9A962]/20 p-4 text-xs leading-relaxed text-zinc-500">
        管理者 / ショップ管理者アカウントでログイン後、WordPress メディア → WooCommerce へ自動登録されます。
      </div>

      {!hasToken && (
        <div className="glass-panel rounded-2xl border-[#C9A962]/30 p-4 text-sm text-zinc-300">
          出品するには
          <Link href="/account" className="mx-1 text-[#E8D5A3] underline">
            ログイン
          </Link>
          してください。
        </div>
      )}

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          商品名
        </span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="例：淡水パール ピアス"
          maxLength={200}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50"
          required
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          価格（円）
        </span>
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="3800"
          min={1}
          step={1}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50"
          required
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          商品説明
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="素材、サイズ、お手入れ方法など"
          rows={5}
          className="glass-panel w-full resize-none rounded-xl px-4 py-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50"
          required
        />
      </label>

      <div>
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          商品画像 / 動画（file）
        </span>
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`relative flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-all duration-300 ${
            dragOver
              ? "border-[#C9A962] bg-[#C9A962]/10"
              : "border-white/20 bg-zinc-900/50 hover:border-[#C9A962]/40 hover:bg-zinc-900/80"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            name="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && applyFile(e.target.files[0])}
          />

          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="プレビュー"
              className="mb-3 max-h-32 rounded-lg object-contain"
            />
          ) : (
            <svg
              className="mb-3 text-[#C9A962]/80"
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M12 16V4M12 4L8 8M12 4l4 4" />
              <path d="M4 20h16" />
            </svg>
          )}

          <p className="text-sm font-medium text-zinc-200">
            ドラッグ＆ドロップ、またはタップして選択
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            画像または動画 1 ファイル
          </p>
          {mediaFile && (
            <p className="mt-3 text-xs text-zinc-400">{mediaFile.name}</p>
          )}
        </div>

        {mediaFile && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearMedia();
            }}
            className="mt-2 text-xs text-zinc-500 hover:text-rose-400"
          >
            ファイルをクリア
          </button>
        )}
      </div>

      {message && (
        <p
          className={`whitespace-pre-wrap break-words rounded-xl px-4 py-3 text-sm ${
            message.type === "ok"
              ? "border border-[#C9A962]/30 bg-[#C9A962]/10 text-[#E8D5A3]"
              : "border border-rose-500/30 bg-rose-950/40 text-rose-300"
          }`}
        >
          {message.text}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !hasToken}
        className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 py-4 text-base font-bold tracking-wide text-[#E8D5A3] transition hover:bg-[#C9A962]/35 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "出品中…" : "出品する"}
      </button>
    </form>
  );
}
