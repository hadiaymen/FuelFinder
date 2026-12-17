import { MaterialSymbol } from './MaterialSymbol';

/**
 * PETRO brand mark — the live Stitch project's logo: a charcoal rounded-sm
 * square with the Material Symbols `local_gas_station` glyph in cyan-blue,
 * filled. (The old fuel-drop SVG is gone.)
 */
export function PetroMark({ size = 52, className }: { size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label="PETRO mark"
      className={`flex items-center justify-center rounded-sm bg-charcoal ${className ?? ''}`}
      style={{ width: size, height: size }}
    >
      <MaterialSymbol
        name="local_gas_station"
        size={Math.round(size * 0.65)}
        filled
        className="text-cyan-blue"
      />
    </span>
  );
}

/** Charcoal rounded tile carrying the mark, as on the splash screen. */
export function PetroLogoTile({ size = 96 }: { size?: number }) {
  return (
    <PetroMark
      size={size}
      className="shadow-[0_10px_24px_rgba(48,48,48,0.18)]"
    />
  );
}

/** Wordmark + tagline lockup used on auth screens. */
export function PetroWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span
        className={
          compact
            ? 'font-headline text-headline-md text-main-text'
            : 'font-display text-display-lg-mobile text-main-text'
        }
      >
        Petro
      </span>
      <span className="font-body text-body-md text-muted-text">Fuel when you need it.</span>
    </div>
  );
}
