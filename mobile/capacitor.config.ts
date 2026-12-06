import type { CapacitorConfig } from '@capacitor/cli'

const isDev = process.env.CAP_DEV === '1'
const serverUrl =
  process.env.MATERNALCARE_SERVER_URL ||
  (isDev ? 'http://10.0.2.2:3000' : 'https://maternalcareplus.vercel.app')

const config: CapacitorConfig = {
  appId: 'com.maternalcareplus.app',
  appName: 'MaternalCare+',
  webDir: 'www',
  server: {
    url: serverUrl,
    cleartext: isDev,
    androidScheme: 'https',
    errorPath: 'index.html',
    allowNavigation: [
      'maternalcareplus.vercel.app',
      '*.vercel.app',
      '*.clerk.accounts.dev',
      '*.accounts.dev',
      '*.clerk.com',
      'clerk.*',
      'accounts.*',
      'accounts.google.com',
      '10.0.2.2',
      'localhost',
    ],
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#F6F4F3',
      showSpinner: true,
      spinnerColor: '#D48BA1',
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#F6F4F3',
    },
  },
}

export default config
