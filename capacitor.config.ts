import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.formastudio.app',
  appName: 'Forma Design Studio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: ['api.github.com', 'github.com', 'esm.sh', 'cdn.tailwindcss.com'],
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
