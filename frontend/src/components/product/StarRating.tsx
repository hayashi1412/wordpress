interface StarRatingProps {
  rating: number;
  size?: "sm" | "md";
  showValue?: boolean;
}

export function StarRating({
  rating,
  size = "md",
  showValue = true,
}: StarRatingProps) {
  const starClass = size === "sm" ? "text-sm" : "text-base";
  const valueClass = size === "sm" ? "text-[10px]" : "text-xs";

  return (
    <div
      className={`flex items-center gap-0.5 text-[#C9A962] ${starClass}`}
      aria-label={`評価 ${rating.toFixed(1)}`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < Math.round(rating) ? "opacity-100" : "opacity-30"}>
          ★
        </span>
      ))}
      {showValue && (
        <span className={`ml-1 text-zinc-400 ${valueClass}`}>{rating.toFixed(1)}</span>
      )}
    </div>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (value: number) => void;
}

export function StarRatingInput({ value, onChange }: StarRatingInputProps) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="評価">
      {Array.from({ length: 5 }).map((_, index) => {
        const starValue = index + 1;
        return (
          <button
            key={starValue}
            type="button"
            role="radio"
            aria-checked={value === starValue}
            onClick={() => onChange(starValue)}
            className={`text-2xl transition ${
              starValue <= value ? "text-[#C9A962]" : "text-zinc-300 hover:text-[#C9A962]/60"
            }`}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}
