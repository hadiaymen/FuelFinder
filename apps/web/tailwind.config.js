/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          espresso: '#291C0E',
          mocha: '#6E473B',
          taupe: '#A78D78',
          warm: '#BEB5A9',
          cream: '#E1D4C2',
          surface: '#F7F3ED',
          dark: '#211A15',
          darker: '#17130F',
          brick: '#9C3B2E',
          amber: '#9A6B2F',
        },
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        serif: ['Georgia', 'ui-serif', 'serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(41, 28, 14, 0.08), 0 4px 16px rgba(41, 28, 14, 0.06)',
      },
    },
  },
  plugins: [],
};
