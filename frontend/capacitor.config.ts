import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'kg.finplatform.app',
  appName: 'ФинПлатформа',
  webDir: 'dist',
  // Android-проект лежит в корне репозитория: finplatform/android
  android: { path: '../android', allowMixedContent: false },
  plugins: {
    SplashScreen: { launchShowDuration: 1200, backgroundColor: '#059669', showSpinner: false },
  },
};
export default config;
