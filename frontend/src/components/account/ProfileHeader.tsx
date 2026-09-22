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
    <section className="profile-hero">
      <div className="flex items-start gap-3.5">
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
          aria-label={canChangeAvatar ? "プロフィール画像を変更" : "プロフィール画像"}
        >
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-zinc-50 text-lg font-semibold text-[#A88632] ring-1 ring-white/10">
            {displayAvatarSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={displayAvatarSrc} alt="" className="h-full w-full object-cover" />
            ) : (
              avatarLabel
            )}
          </div>
          {canChangeAvatar && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-zinc-50 text-[10px] font-medium text-white opacity-0 backdrop-blur-[2px] transition hover:opacity-100">
              {uploadingAvatar ? "…" : "変更"}
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="truncate text-base font-semibold text-zinc-900">{displayName}</p>
          <p className="truncate text-sm text-[#C9A962]/85">@{username}</p>
          <Link
            href={PROFILE_EDIT_HREF}
            className="mt-1.5 inline-block text-xs text-zinc-500 transition hover:text-[#C9A962]"
          >
            プロフィールを編集
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 pr-11">
          <Link
            href="/account/inbox"
            className="liquid-glass-chip relative flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition hover:text-zinc-900"
            aria-label="通知・メッセージ"
          >
            <BellIcon />
            {inboxUnread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-0.5 text-[9px] font-semibold text-white">
                {inboxUnread > 99 ? "99+" : inboxUnread}
              </span>
            )}
          </Link>
          <ProfileSettingsMenu onLogout={onLogout} />
        </div>
      </div>

      {avatarError && <p className="mt-2 text-xs text-rose-300">{avatarError}</p>}

      <div className="profile-stats">
        {stats.map((stat) => (
          <div key={stat.label} className="profile-stat">
            <p className="text-base font-semibold tabular-nums text-zinc-900">{stat.value}</p>
            <p className="mt-0.5 text-[10px] text-zinc-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {bio ? (
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">{bio}</p>
      ) : (
        <Link
          href={PROFILE_EDIT_HREF}
          className="mt-3 block text-sm text-zinc-500 transition hover:text-zinc-400"
        >
          自己紹介を追加しましょう
        </Link>
      )}
    </section>
  );
}
