import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server: /api is proxied to the live backend (or VITE_API_URL when set),
// so the browser never hits CORS. In production on Vercel the same proxying
// is done by vercel.json rewrites and the app calls relative /api paths.
const apiTarget =
  process.env.VITE_API_URL?.replace(/\/api\/?$/, '') ||
  'https://petro-zqb6.onrender.com';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // React and ReactDOM are loaded from a CDN via the import map in
      // index.html (pinned, versioned). They are external here because the
      // react-dom bundle alone (~130 KB) exceeds what the Vercel connector
      // can upload in a single call (one CLI argument is capped at ~128 KB).
      external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
      output: {
        // Keep each output chunk small for the same reason: no emitted file
        // may exceed ~96 KB, so heavy pages are lazy-loaded (see App.tsx).
        manualChunks(id) {
          if (id.includes('node_modules/react-router')) return 'router';
          if (id.includes('node_modules/@radix-ui')) return 'radix';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        secure: true,
      },
    },
  },
  preview: {
    port: 4173,
  },
});
