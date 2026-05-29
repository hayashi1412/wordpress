"use client";

import { useEffect, useRef, useState } from "react";

interface MediaPlayerProps {
  src: string | null;
  isActive: boolean;
  alt: string;
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(url);
}

export function MediaPlayer({ src, isActive, alt }: MediaPlayerProps) {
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

  const fade = `h-full w-full transition-opacity duration-700 ${isActive ? "opacity-100" : "opacity-50"}`;

  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-zinc-900 ${fade}`}>
        <span className="text-xs text-zinc-500">No media</span>
      </div>
    );
  }

  if (showVideo) {
    return (
      <video
        ref={videoRef}
        src={src}
        className={`${fade} object-cover object-center`}
        playsInline
        muted
        loop
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className={`relative overflow-hidden bg-zinc-900 ${fade}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-xl" />
      <div className="relative flex h-full w-full items-center justify-center p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />
      </div>
    </div>
  );
}
