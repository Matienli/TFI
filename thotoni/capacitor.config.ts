import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.ionic.starter',
  appName: 'thotoni',
  webDir: 'www',
  plugins: {
    SplashScreen: {
      backgroundColor: '#9B1515',
      showSpinner: false,
      androidSplashResourceName: 'splash',
      launchAutoHide: false,
    },
  },
};

export default config;
