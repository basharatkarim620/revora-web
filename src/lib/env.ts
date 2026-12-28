const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const rawApkUrl = (import.meta.env.VITE_APK_DOWNLOAD_URL || '').trim();
const rawAdsEnabled = (import.meta.env.VITE_ADS_ENABLED || '').trim().toLowerCase();

export const ENV = {
  SUPABASE_URL: rawUrl,
  SUPABASE_ANON_KEY: rawAnonKey,
  APK_DOWNLOAD_URL:
    rawApkUrl &&
    !rawApkUrl.includes('PASTE_YOUR_') &&
    /^https?:\/\//i.test(rawApkUrl)
      ? rawApkUrl
      : '',
  ADS_ENABLED: rawAdsEnabled === 'true',
  IS_SUPABASE_CONFIGURED:
    Boolean(rawUrl && rawAnonKey) &&
    !rawAnonKey.includes('PASTE_YOUR_') &&
    /^https?:\/\//i.test(rawUrl),
} as const;
