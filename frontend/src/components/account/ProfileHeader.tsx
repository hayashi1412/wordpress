"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProfileSettingsMenu } from "@/components/account/ProfileSettingsMenu";

const PROFILE_EDIT_HREF = "/account/profile/edit";

const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

interface ProfileStat {
  label: string;
  value: string | number;
}

interface ProfileHeaderProps {
  displayName: string;
  username: string;
  avatarLabel: string;
  avatarUrl?: string | null;
  stats: ProfileStat[];
  bio?: string;
  onLogout: () => void;
  inboxUnread?: number;
  onUploadAvatar?: (file: File) => Promise<void>;
}
function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 01-3.46 0" />
    </svg>
  );
}

export function ProfileHeader({
  displayName,
  username,
  avatarLabel,
  avatarUrl,
  stats,
  bio = "",
  onLogout,
  inboxUnread = 0,
  onUploadAvatar,
}: ProfileHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  const displayAvatarSrc = avatarPreview ?? avatarUrl ?? null;
  const canChangeAvatar = Boolean(onUploadAvatar);

  const handleAvatarClick = () => {
    if (uploadingAvatar) return;
    if (onUploadAvatar) {
      setAvatarError(null);
      fileInputRef.current?.click();
    }
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadAvatar) return;

    if (!file.type.startsWith("image/")) {
      setAvatarError("画像ファイルを選択してください");
      return;
    }

    const preview = URL.createObjectURL(file);
    setAvatarPreview(preview);
    setUploadingAvatar(true);
    setAvatarError(null);

    try {
      await onUploadAvatar(file);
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

  return (
    <section className="profile-card profile-card-top relative overflow-hidden rounded-t-3xl border border-b-0 border-white/10 p-5">
      <div
        className="pointer-events-none absolute -top-10 -right-6 h-28 w-28 rounded-full bg-[#C9A962]/12 blur-3xl"
        aria-hidden
      />

      <div className="relative flex items-start gap-4">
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
          className={`profile-avatar-ring relative shrink-0 rounded-full p-[2px] ${
            canChangeAvatar ? "cursor-pointer" : ""
          } ${uploadingAvatar ? "opacity-70" : ""}`}
          aria-label={canChangeAvatar ? "プロフィール画像を変更" : "プロフィール画像を編集"}
        >
          <div className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full bg-zinc-950 text-xl font-semibold text-[#E8D5A3]">
            {displayAvatarSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={displayAvatarSrc} alt="" className="h-full w-full object-cover" />
            ) : (
              avatarLabel
            )}
          </div>
          {canChangeAvatar && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-[10px] font-semibold text-white opacity-0 transition hover:opacity-100">
              {uploadingAvatar ? "登録中…" : "変更"}
            </span>
          )}
        </button>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate font-semibold text-zinc-100">{displayName}</p>
          <p className="truncate text-sm text-[#C9A962]/90">@{username}</p>
          <Link
            href={PROFILE_EDIT_HREF}
            className="mt-1 inline-block text-xs font-medium text-zinc-500 hover:text-[#C9A962]"
          >
            プロフィールを編集
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/account/inbox"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition hover:bg-white/10"
            aria-label="通知・メッセージ"
          >
            <BellIcon />
            {inboxUnread > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white">
                {inboxUnread > 99 ? "99+" : inboxUnread}
              </span>
            )}
          </Link>
          <ProfileSettingsMenu onLogout={onLogout} />
        </div>
      </div>

      {avatarError && (
        <p className="relative mt-2 text-xs text-rose-300">{avatarError}</p>
      )}

      <div className="relative mt-4 flex justify-around gap-1 text-center">        {stats.map((stat) => (
          <div key={stat.label} className="min-w-0 flex-1">
            <p className="text-lg font-semibold tabular-nums text-zinc-50">{stat.value}</p>
            <p className="text-[11px] text-zinc-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {bio ? (
        <p className="relative mt-3 text-sm leading-relaxed text-zinc-400">{bio}</p>
      ) : (
        <p className="relative mt-3 text-sm text-zinc-600">自己紹介を追加しましょう</p>
      )}

      <div className="relative mt-4 flex gap-2">
        <Link
          href="/sell"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#C9A962]/60 bg-[#C9A962] text-2xl font-light text-zinc-950 shadow-lg shadow-[#C9A962]/20 transition hover:scale-105 active:scale-95"
          aria-label="出品"
        >
          +
        </Link>
        <Link
          href="/account/eve"
          className="flex flex-1 items-center justify-center rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-[0.98]"
        >
          Eve
        </Link>
      </div>

    </section>
  );
}
