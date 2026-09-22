"use client";

import { useEffect, useState } from "react";

import { EveConsultIcon } from "@/components/eve/EveConsultIcon";
import { fetchEveProfile } from "@/lib/eve";

interface EveConsultAvatarProps {
  size?: number;
  className?: string;
}

/** Eve のプロフィール画像（取得できない場合はアイコン） */
export function EveConsultAvatar({ size = 40, className = "" }: EveConsultAvatarProps) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchEveProfile().then((profile) => {
      if (alive) {
        setAvatarUrl(profile?.avatar_url?.trim() || null);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt=""
        width={size}
        height={size}
        className={`rounded-full object-cover ${className}`}
        draggable={false}
      />
    );
  }

  return (
    <span
      className={`flex items-center justify-center rounded-full bg-[#C9A962]/20 text-[#A88632] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <EveConsultIcon size={Math.round(size * 0.5)} />
    </span>
  );
}
