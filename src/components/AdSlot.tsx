import { ENV } from '../lib/env';

interface AdSlotProps {
  format: 'horizontal' | 'rectangle';
  slotId: string;
  className?: string;
}

/**
 * Modular ad slot gated strictly by VITE_ADS_ENABLED.
 * Renders nothing when disabled. Place ONLY on Home (below banners)
 * and Tournament Details (below rules) — never on Auth or Wallet screens.
 */
export function AdSlot({ format, slotId, className = '' }: AdSlotProps) {
  if (!ENV.ADS_ENABLED) return null;

  const dimensions =
    format === 'horizontal'
      ? 'min-h-[90px] w-full'
      : 'min-h-[250px] w-full max-w-[336px] mx-auto';

  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={slotId}
      data-ad-format={format}
      className={`revora-card flex flex-col items-center justify-center px-4 py-3 text-center ${dimensions} ${className}`}
    >
      <span className="text-[10px] font-medium tracking-[0.12em] uppercase text-ink-muted mb-1">
        Advertisement
      </span>
      <span className="text-xs text-ink-muted">Ad slot {slotId}</span>
    </aside>
  );
}
