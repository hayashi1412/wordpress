"use client";

import { useEffect, useRef, useState } from "react";

interface MediaPlayerProps {
  src: string | null;
  isActive: boolean;
  alt: string;
  /** 親の feed-media-stage 内で高さを埋める */
  fillContainer?: boolean;
  objectFit?: "contain" | "cover";
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(url);
}

export function MediaPlayer({
  src,
  isActive,
  alt,
  fillContainer = false,
  objectFit = "contain",
}: MediaPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const showVideo = Boolean(src && isVideoUrl(src) && !failed);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !showVideo) return;
    if (isActive) el.play().catch(() => undefined);
    else {
      el.pause();
      el.currentTime = 0;
    }
  }, [isActive, showVideo]);

  const fade = `h-full w-full transition-opacity duration-700 ${
    isActive ? "opacity-100" : "opacity-50"
  }`;
  const sizeClass = fillContainer ? "absolute inset-0 h-full w-full" : "";
  const fitClass = objectFit === "cover" ? "object-cover" : "object-contain";

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center bg-zinc-900 ${fade} ${sizeClass}`}
      >
        <span className="text-xs text-zinc-500">No media</span>
      </div>
    );
  }

  if (showVideo) {
    return (
      <video
        ref={videoRef}
        src={isActive ? src : undefined}
        className={`${fade} ${sizeClass} ${fitClass} object-center`}
        playsInline
        muted
        loop
        preload={isActive ? "auto" : "none"}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className={`relative overflow-hidden bg-zinc-900 ${fade} ${sizeClass}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className={`h-full w-full ${fitClass} object-center`}
        draggable={false}
      />
    </div>
  );
}
