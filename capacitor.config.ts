import type { CapacitorConfig } from '@capacitor/cli';

const siteUrl = new URL(process.env.CAPACITOR_SITE_URL ?? 'https://tvplusv2.vercel.app');
const privateIpv4 = /^(?:10\.\d+|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+$/;
const isLocalHttp = siteUrl.protocol === 'http:' && (
  ['localhost', '127.0.0.1', '[::1]'].includes(siteUrl.hostname) ||
  privateIpv4.test(siteUrl.hostname)
);

if ((siteUrl.protocol !== 'https:' && !isLocalHttp) || siteUrl.username || siteUrl.password) {
  throw new Error('CAPACITOR_SITE_URL doit utiliser HTTPS ou une adresse HTTP privée pour les tests.');
}

const config: CapacitorConfig = {
  appId: 'com.tvplusafrique.app',
  appName: 'TV+ Afrique',
  webDir: 'mobile',
  ios: {
    contentInset: 'always',
  },
  server: {
    url: siteUrl.href,
    errorPath: 'index.html',
  },
};

export default config;
