interface EveConsultIconProps {
  size?: number;
  active?: boolean;
  className?: string;
}

/** Eve相談の共通アイコン（チャット + スパークル） */
export function EveConsultIcon({
  size = 22,
  active = false,
  className = "",
}: EveConsultIconProps) {
  const stroke = active ? 2.2 : 1.75;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
    >
      <path
        d="M5 4.5h11.5a2.5 2.5 0 012.5 2.5v7a2.5 2.5 0 01-2.5 2.5H10l-3.5 2.8V7a2.5 2.5 0 012.5-2.5z"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinejoin="round"
      />
      <path
        d="M9.5 9.5l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z"
        stroke="currentColor"
        strokeWidth={stroke * 0.85}
        strokeLinejoin="round"
      />
      <path
        d="M17.5 6.5l.6 1.2 1.2.6-1.2.6-.6 1.2-.6-1.2-1.2-.6 1.2-.6.6-1.2z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}
