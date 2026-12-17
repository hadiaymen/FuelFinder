import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cusat.petro',
  appName: 'PETRO',
  webDir: 'dist',
  // Dark charcoal status bar to match the PETRO theme; the bar never
  // overlays app content (the web UI already reserves safe-area space).
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#303030',
    },
  },
};

export default config;
