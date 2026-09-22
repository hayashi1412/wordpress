"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { getToken } from "@/lib/auth";
import {
  fetchShopFollowStatus,
  FOLLOW_UPDATED_EVENT,
  toggleShopFollow,
} from "@/lib/follows";

interface ShopProfileActionsProps {
  shopId: number;
  shopName: string;
  onFollowerCountChange?: (count: number) => void;
}

function MessageIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  );
}

export function ShopProfileActions({
  shopId,
  shopName,
  onFollowerCountChange,
}: ShopProfileActionsProps) {
  const [following, setFollowing] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [followError, setFollowError] = useState<string | null>(null);

  const applyStatus = useCallback(
    (nextFollowing: boolean, count: number) => {
      setFollowing(nextFollowing);
      onFollowerCountChange?.(count);
    },
    [onFollowerCountChange]
  );

  const loadFollowStatus = useCallback(async () => {
    try {
      const status = await fetchShopFollowStatus(shopId);
      applyStatus(status.following, status.follower_count);
      setFollowError(null);
    } catch {
      setFollowError("フォロー情報を読み込めませんでした");
    }
  }, [applyStatus, shopId]);

  useEffect(() => {
    setHasToken(!!getToken());
    void loadFollowStatus();
  }, [loadFollowStatus]);

  useEffect(() => {
    const onUpdate = () => void loadFollowStatus();
    window.addEventListener(FOLLOW_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(FOLLOW_UPDATED_EVENT, onUpdate);
  }, [loadFollowStatus]);

  const handleFollow = async () => {
    if (!hasToken || followLoading) return;
    setFollowLoading(true);
    setFollowError(null);
    try {
      const status = await toggleShopFollow(shopId, following);
      applyStatus(status.following, status.follower_count);
    } catch (err) {
      setFollowError(err instanceof Error ? err.message : "フォロー操作に失敗しました");
    } finally {
      setFollowLoading(false);
    }
  };

  const messageHref = hasToken ? `/shop/${shopId}/message` : "/account";
  const followClass = following
    ? "liquid-glass-chip text-zinc-700"
    : "liquid-glass-accent border-0 text-white shadow-none";

  return (
    <div className="flex shrink-0 flex-col items-end gap-1 pr-11">
      <div className="flex items-center gap-1.5">
        {hasToken ? (
          <button
            type="button"
            onClick={() => void handleFollow()}
            disabled={followLoading}
            className={`flex h-9 shrink-0 items-center justify-center rounded-full px-3 text-[10px] font-semibold tracking-wide transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${followClass}`}
            aria-pressed={following}
          >
            {followLoading ? "…" : following ? "フォロー中" : "フォロー"}
          </button>
        ) : (
          <Link
            href="/account"
            className="liquid-glass-accent flex h-9 shrink-0 items-center justify-center rounded-full border-0 px-3 text-[10px] font-semibold text-white shadow-none transition active:scale-[0.98]"
          >
            フォロー
          </Link>
        )}
        <Link
          href={messageHref}
          className="liquid-glass-chip flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition hover:text-zinc-900"
          aria-label={`${shopName}にメッセージ`}
        >
          <MessageIcon />
        </Link>
      </div>
      {followError && (
        <p className="max-w-[9rem] text-right text-[9px] leading-tight text-rose-300">
          {followError}
        </p>
      )}
    </div>
  );
}
