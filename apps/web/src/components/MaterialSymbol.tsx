type MaterialSymbolProps = {
  /** Material Symbols Outlined glyph name, e.g. "home", "local_shipping". */
  name: string;
  /** Icon size in px (the project sets text-[Npx] on the glyph). */
  size?: number;
  /** Filled variant (FILL 1) — used for the active bottom-nav tab. */
  filled?: boolean;
  className?: string;
};

/**
 * Material Symbols Outlined glyph — the Stitch project's icon set.
 * Use this everywhere in the student UI instead of lucide icons.
 */
export function MaterialSymbol({ name, size = 20, filled = false, className }: MaterialSymbolProps) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined ${className ?? ''}`}
      style={{ fontSize: size, fontVariationSettings: filled ? "'FILL' 1" : undefined }}
    >
      {name}
    </span>
  );
}
