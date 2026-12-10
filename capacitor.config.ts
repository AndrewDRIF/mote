import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'io.github.andrewdrif.mote', appName: '拾念', webDir: 'dist',
  backgroundColor: '#f7f6f2',
  android: { backgroundColor: '#f7f6f2' },
  plugins: { SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover', style: 'LIGHT' } }
};
export default config;
