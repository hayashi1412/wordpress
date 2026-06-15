"use client";

type ShopLogoSize = "sm" | "md";

function ShopNoImagePlaceholder({ size = "md" }: { size?: ShopLogoSize }) {
  const isSmall = size === "sm";

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center border border-dashed border-zinc-600/80 bg-zinc-900/90 text-zinc-500 ${
        isSmall ? "px-0.5" : "px-2"
      }`}
      aria-label="店舗ロゴなし"
    >
      {isSmall ? (
        <span className="text-center text-[7px] font-semibold leading-tight tracking-wide uppercase">
          No
          <br />
          Image
        </span>
      ) : (
        <span className="text-center text-[10px] font-semibold tracking-wide uppercase">
          No Image
        </span>
      )}
    </div>
  );
}

interface ShopLogoProps {
  imageUrl?: string | null;
  alt?: string;
  className?: string;
  size?: ShopLogoSize;
}

export function ShopLogo({
  imageUrl,
  alt = "",
  className = "",
  size = "md",
}: ShopLogoProps) {
  const url = imageUrl?.trim();
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={alt}
        className={`h-full w-full object-cover ${className}`}
        draggable={false}
      />
    );
  }

  return (
    <div className={className}>
      <ShopNoImagePlaceholder size={size} />
    </div>
  );
}
