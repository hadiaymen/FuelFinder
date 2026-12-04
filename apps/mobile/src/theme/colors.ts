/**
 * CAMPUS FUEL — Stitch Earthy Luxury + Liquid Glass Colour System
 * Strict 5-colour palette + White (#FFFFFF) for map clarity & glass highlights.
 */
export const Colors = {
  espresso: '#291C0E',
  darkSurfaceContainer: '#211A15',
  darkSurfaceContainerLow: '#17130F',
  mocha: '#6E473B',
  taupe: '#A78D78',
  warmGrey: '#BEB5A9',
  cream: '#E1D4C2',
  lightSurfaceLow: '#F7F3ED',
  white: '#FFFFFF',

  // Glass surfaces (Espresso/Mocha translucency + Cream/White reflections)
  glassDark: 'rgba(41, 28, 14, 0.84)',
  glassCapsule: 'rgba(167, 141, 120, 0.92)',
  glassBorderLight: 'rgba(255, 255, 255, 0.22)',
  glassBorderCream: 'rgba(225, 212, 194, 0.25)',
} as const;

export const PRODUCTION_URL = 'https://campusfuel.app';

export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees % 1 === 0 ? rupees.toFixed(0) : rupees.toFixed(2)}`;
}
