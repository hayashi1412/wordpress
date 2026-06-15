"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { getCachedSessionUser, getToken } from "@/lib/auth";
import {
  fetchMyProfile,
  updateMyProfile,
  uploadProfileAvatar,
  type UserProfile,
} from "@/lib/profile";

const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const BIO_MAX = 500;

function avatarLabelFromName(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "ME";
}

function usernameFromEmail(email: string): string {
  const saved =
    typeof window !== "undefined" ? localStorage.getItem("user_nicename") : null;
  if (saved?.trim()) return saved.trim();
  return email.split("@")[0].replace(/[^a-zA-Z0-9._]/g, "").toLowerCase() || "user";
}

export function ProfileEditClient() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [email, setEmail] = useState("");

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  useEffect(() => {
    const token = getToken();
    const user = getCachedSessionUser();
    if (!token || !user) {
      setLoading(false);
      return;
    }
    setEmail(user.email);

    void fetchMyProfile()
      .then((data) => {
        setProfile(data);
        setDisplayName(data.display_name?.trim() || user.full_name?.trim() || user.email.split("@")[0]);
        setBio(data.bio ?? "");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "プロフィールの読み込みに失敗しました");
      })
      .finally(() => setLoading(false));
  }, []);

  const avatarUrl = avatarPreview ?? profile?.avatar_url ?? null;
  const username = email ? usernameFromEmail(email) : "";
  const avatarLabel = avatarLabelFromName(displayName || "User");
  const bioCount = bio.length;
  const isLoggedIn = Boolean(getToken() && getCachedSessionUser());

  const handleAvatarClick = () => {
    if (uploadingAvatar) return;
    setAvatarError(null);
    fileInputRef.current?.click();
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setAvatarError("画像ファイルを選択してください");
      return;
    }

    const preview = URL.createObjectURL(file);
    setAvatarPreview(preview);
    setUploadingAvatar(true);
    setAvatarError(null);

    try {
      const updated = await uploadProfileAvatar(file);
      setProfile(updated);
      setAvatarPreview(null);
      URL.revokeObjectURL(preview);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "画像の登録に失敗しました");
      setAvatarPreview(null);
      URL.revokeObjectURL(preview);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setError("表示名を入力してください");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const updated = await updateMyProfile({
        display_name: trimmedName,
        bio: bio.trim() || null,
      });
      setProfile(updated);
      localStorage.setItem("user_display_name", trimmedName);
      router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存に失敗しました");
    } finally {
      setSaving(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <PageShell
        title="Profile"
        subtitle="プロフィール編集"
        backHref="/account"
        variant="tab"
      >
        <div className="px-[var(--space-page-x)] py-10 text-center">
          <p className="text-sm text-zinc-400">ログインが必要です</p>
          <Link
            href="/account"
            className="mt-4 inline-block rounded-full border border-white/15 px-5 py-2.5 text-sm text-zinc-200"
          >
            マイページへ
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Profile"
      subtitle="プロフィール編集"
      backHref="/account"
      variant="tab"
      stickyFooter={
        <div className="px-[var(--space-page-x)] py-3">
          <button
            type="button"
            disabled={saving || loading || uploadingAvatar}
            onClick={() => void handleSave()}
            className="w-full rounded-full bg-[#C9A962] py-3.5 text-sm font-semibold text-zinc-950 transition active:scale-[0.98] disabled:opacity-50"
          >
            {saving ? "保存中…" : "変更を保存"}
          </button>
        </div>
      }
    >
      <div className="px-[var(--space-page-x)] pb-6 pt-2">
        {loading ? (
          <p className="py-12 text-center text-sm text-zinc-500">読み込み中…</p>
        ) : (
          <div className="space-y-6">
            <section className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-6">
              <input
                ref={fileInputRef}
                type="file"
                accept={AVATAR_ACCEPT}
                className="sr-only"
                aria-hidden
                onChange={(e) => void handleAvatarFile(e)}
              />
              <button
                type="button"
                onClick={handleAvatarClick}
                disabled={uploadingAvatar}
                className="profile-avatar-ring relative rounded-full p-[3px] disabled:opacity-70"
                aria-label="プロフィール画像を変更"
              >
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-zinc-950 text-2xl font-semibold text-[#E8D5A3]">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    avatarLabel
                  )}
                </div>
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-xs font-semibold text-white">
                  {uploadingAvatar ? "登録中…" : "写真を変更"}
                </span>
              </button>
              <p className="mt-3 text-center text-xs text-zinc-500">
                タップしてカメラまたはファイルから選択
              </p>
              {avatarError && (
                <p className="mt-2 text-xs text-rose-300">{avatarError}</p>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-xs font-semibold tracking-wide text-[#C9A962] uppercase">
                基本情報
              </h2>
              <div>
                <label htmlFor="display-name" className="mb-1.5 block text-xs text-zinc-500">
                  表示名
                </label>
                <input
                  id="display-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={128}
                  placeholder="あなたの名前"
                  className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-3 text-sm text-zinc-100 outline-none focus:border-[#C9A962]/40"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-zinc-500">ユーザー名</label>
                <p className="rounded-xl border border-white/10 bg-zinc-900/60 px-3 py-3 text-sm text-zinc-500">
                  @{username}
                </p>
                <p className="mt-1 text-[11px] text-zinc-600">ユーザー名は変更できません</p>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-wide text-[#C9A962] uppercase">
                  自己紹介
                </h2>
                <span
                  className={`text-[11px] tabular-nums ${
                    bioCount > BIO_MAX ? "text-rose-400" : "text-zinc-600"
                  }`}
                >
                  {bioCount}/{BIO_MAX}
                </span>
              </div>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
                rows={5}
                placeholder="あなたやお店のことを自由に書いてみましょう"
                className="w-full resize-none rounded-xl border border-white/15 bg-zinc-900 px-3 py-3 text-sm leading-relaxed text-zinc-100 outline-none focus:border-[#C9A962]/40"
              />
            </section>

            <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-xs font-semibold tracking-wide text-[#C9A962] uppercase">
                アカウント
              </h2>
              <div>
                <label className="mb-1.5 block text-xs text-zinc-500">メールアドレス</label>
                <p className="rounded-xl border border-white/10 bg-zinc-900/60 px-3 py-3 text-sm text-zinc-500">
                  {email || "—"}
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-dashed border-white/15 p-5">
              <p className="mb-3 text-xs font-semibold tracking-wide text-zinc-500 uppercase">
                プレビュー
              </p>
              <div className="flex items-start gap-3">
                <div className="profile-avatar-ring shrink-0 rounded-full p-[2px]">
                  <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-zinc-950 text-sm font-semibold text-[#E8D5A3]">
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      avatarLabel
                    )}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-zinc-100">
                    {displayName.trim() || "表示名"}
                  </p>
                  <p className="truncate text-sm text-[#C9A962]/90">@{username}</p>
                  {bio.trim() ? (
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-400">
                      {bio.trim()}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-zinc-600">自己紹介が未設定です</p>
                  )}
                </div>
              </div>
            </section>

            {error && (
              <p className="text-center text-sm text-rose-300">{error}</p>
            )}
          </div>
        )}
      </div>
    </PageShell>
  );
}
