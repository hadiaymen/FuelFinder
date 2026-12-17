import { formatPaise } from '../lib/format';

/**
 * 270° radial quantity controller — Stitch 02 (Order Petrol), rebuilt as React.
 *
 * The arc fill and the centre figures are computed from the ACTUAL selected
 * quantity (0.5–2 L scale) and the live price: arc length = qty / 2 L ×
 * 414.69 (the 270° arc of an r=88 circle, circumference 552.92).
 */
export function QuantityRing({
  quantityMl,
  pricePaise,
  maxMl = 2000,
  className,
}: {
  quantityMl: number;
  pricePaise: number;
  maxMl?: number;
  className?: string;
}) {
  const litres = quantityMl / 1000;
  const frac = Math.max(0, Math.min(1, quantityMl / maxMl));
  const arc = frac * 414.69;

  return (
    <div
      className={`relative flex h-[224px] w-[224px] items-center justify-center ${className ?? ''}`}
      role="img"
      aria-label={`${litres.toFixed(1)} litres, ${formatPaise(pricePaise)}`}
    >
      <svg
        className="h-full w-full -rotate-[225deg]"
        viewBox="0 0 220 220"
        aria-hidden="true"
      >
        <circle
          cx="110"
          cy="110"
          r="88"
          fill="none"
          stroke="#E9E9E9"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray="414.69 552.92"
        />
        <circle
          cx="110"
          cy="110"
          r="88"
          fill="none"
          stroke="#12AEEB"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${arc.toFixed(2)} 552.92`}
          className="transition-all duration-surface-enter ease-surface-enter"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="font-display text-display-lg tabular-nums text-main-text">
          {`${litres.toFixed(1)} L`}
        </span>
        <span className="mt-1 font-label text-label-md text-muted-text">
          Selected Petrol Quantity
        </span>
        <span className="mt-1.5 font-title text-title-sm tabular-nums text-main-text">
          Estimated Price: {formatPaise(pricePaise)}
        </span>
      </div>

      <span className="absolute bottom-3 left-3 font-label text-label-sm tabular-nums text-main-text">
        0.5 L •
      </span>
      <span className="absolute bottom-3 right-3 font-label text-label-sm tabular-nums text-main-text">
        • 2.0 L
      </span>
    </div>
  );
}
