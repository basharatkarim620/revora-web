interface RevoraLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

/**
 * Geometric Revora emblem matching app/src/main/res/drawable/ic_revora_logo.xml,
 * refined for the restrained dark charcoal editorial system.
 */
export function RevoraLogo({ size = 28, showWordmark = true, className = '' }: RevoraLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 108 108"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M54 10 L92 32 L92 76 L54 98 L16 76 L16 32 Z"
          fill="#111722"
          stroke="#0095F6"
          strokeWidth="3.5"
        />
        <path d="M34 30 H45 V78 H34 Z" fill="#F4F7FB" />
        <path
          d="M48 30 H68 L78 40 V49 L68 57 H48 V47 H64 L67 44.5 V42.5 L64 40 H48 Z"
          fill="#0095F6"
        />
        <path d="M53 59 H66 L79 78 H66 Z" fill="#9BA8BE" />
      </svg>
      {showWordmark && (
        <span className="text-[15px] font-semibold tracking-[0.14em] text-ink">
          REVORA
        </span>
      )}
    </span>
  );
}
