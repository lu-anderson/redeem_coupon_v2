/** Store listings for the Affetto app. */
export const ANDROID_PACKAGE = 'com.luanderson_eng_software.affetto';
export const IOS_APP_STORE_ID = '6756904115';

/** Default App Store Connect campaign provider token (`pt`). Overridable via env. */
export const DEFAULT_APPLE_PROVIDER_TOKEN = '128372888';

export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
/** Official App Store product page used as the campaign-link base. */
export const APP_STORE_URL = `https://apps.apple.com/app/apple-store/id${IOS_APP_STORE_ID}`;

export type StorePlatform = 'ios' | 'android' | 'desktop';

/** iPhone, iPad and iPadOS (which reports a Mac user agent with touch). */
export function isAppleMobile(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

/**
 * Legacy helper: App Store on iOS, Google Play everywhere else.
 * Redeem and home CTAs must use `appStoreCampaignUrl` instead. The Play
 * listing is not available yet.
 */
export function appStoreUrlFor(userAgent: string, maxTouchPoints = 0): string {
  return isAppleMobile(userAgent, maxTouchPoints) ? APP_STORE_URL : PLAY_STORE_URL;
}

/** iOS (including iPadOS), Android, or everything else. */
export function detectStorePlatform(userAgent: string, maxTouchPoints = 0): StorePlatform {
  if (isAppleMobile(userAgent, maxTouchPoints)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'desktop';
}

function trimmed(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text.length > 0 ? text : undefined;
}

/**
 * Official App Store campaign link:
 * https://apps.apple.com/app/apple-store/id{appId}?pt={token}&ct={campaign}&mt=8
 *
 * Query order: `pt`, then `ct`, then `mt=8`.
 * An explicit non-empty `providerToken` wins, then `VITE_APPLE_PROVIDER_TOKEN`,
 * then `DEFAULT_APPLE_PROVIDER_TOKEN`.
 */
export function appStoreCampaignUrl(campaignToken: string, providerToken?: string): string {
  const url = new URL(APP_STORE_URL);
  const pt =
    trimmed(providerToken) ??
    trimmed(import.meta.env.VITE_APPLE_PROVIDER_TOKEN) ??
    DEFAULT_APPLE_PROVIDER_TOKEN;
  url.searchParams.append('pt', pt);
  url.searchParams.append('ct', campaignToken);
  url.searchParams.append('mt', '8');
  return url.toString();
}

/** App Store Connect campaign token (`ct`) for the Meta ads landing page. */
export const ADS_LANDING_APPLE_CAMPAIGN = 'crush_meta';

/** Google Play install referrer for the Meta ads landing page. */
export const ADS_LANDING_PLAY_REFERRER = 'utm_source=facebook&utm_medium=crush';

/**
 * App Store link for the Meta ads landing page:
 * https://apps.apple.com/app/apple-store/id6756904115?pt=128372888&ct=crush_meta&mt=8
 */
export function adsLandingAppStoreUrl(): string {
  return appStoreCampaignUrl(ADS_LANDING_APPLE_CAMPAIGN);
}

/**
 * Google Play link for the Meta ads landing page. URLSearchParams encodes the
 * referrer value, so `&` and `=` inside it become `%26` and `%3D`:
 * https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Dfacebook%26utm_medium%3Dcrush
 */
export function adsLandingPlayStoreUrl(): string {
  const url = new URL(PLAY_STORE_URL);
  url.searchParams.set('referrer', ADS_LANDING_PLAY_REFERRER);
  return url.toString();
}

/** Google Play install referrer for the home page store button. */
export const HOME_PLAY_REFERRER = 'utm_source=affetto_web&utm_medium=web_home';

/**
 * Google Play link for the home page:
 * https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Daffetto_web%26utm_medium%3Dweb_home
 */
export function homePlayStoreUrl(): string {
  const url = new URL(PLAY_STORE_URL);
  url.searchParams.set('referrer', HOME_PLAY_REFERRER);
  return url.toString();
}

/** Google Play install referrer for the redeem success store button. */
export const REDEEM_PLAY_REFERRER = 'utm_source=affetto_web&utm_medium=web_redeem';

/**
 * Google Play link for the redeem success screen:
 * https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Daffetto_web%26utm_medium%3Dweb_redeem
 */
export function redeemPlayStoreUrl(): string {
  const url = new URL(PLAY_STORE_URL);
  url.searchParams.set('referrer', REDEEM_PLAY_REFERRER);
  return url.toString();
}
