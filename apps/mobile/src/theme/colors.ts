/**
 * CAMPUS FUEL — Earthy Luxury + Liquid Glass Colour System
 * Strict 5-colour palette + White (#FFFFFF) for map clarity & glass highlights.
 * Zero lime, neon green, cyan, blue, purple, or pink.
 */
export const Colors = {
  espresso: '#291C0E',
  mocha: '#6E473B',
  taupe: '#A78D78',
  warmGrey: '#BEB5A9',
  cream: '#E1D4C2',
  white: '#FFFFFF',

  // Semantic aliases mapped strictly to the 5-colour system
  darkBg: '#291C0E',
  lightBg: '#E1D4C2',
  cardLight: '#FFFFFF',
  cardCream: '#E1D4C2',
  cardMocha: '#6E473B',
  border: '#BEB5A9',
  textPrimary: '#291C0E',
  textSecondary: '#6E473B',
  textMuted: '#A78D78',
  textOnDark: '#E1D4C2',

  // Glass surfaces (Espresso/Mocha translucency + Cream/White reflections)
  glassDark: 'rgba(41, 28, 14, 0.88)',
  glassMocha: 'rgba(110, 71, 59, 0.72)',
  glassLight: 'rgba(225, 212, 194, 0.88)',
  glassBorderLight: 'rgba(255, 255, 255, 0.22)',
  glassBorderCream: 'rgba(225, 212, 194, 0.30)',
} as const;

export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees % 1 === 0 ? rupees.toFixed(0) : rupees.toFixed(2)}`;
}
