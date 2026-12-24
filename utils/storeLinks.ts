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

/** UTM keys forwarded from the `/baixar` query string, in Play referrer order. */
export const ADS_LANDING_UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
] as const;

export type AdsLandingUtmKey = (typeof ADS_LANDING_UTM_KEYS)[number];

/** Resolved `/baixar` attribution. Missing keys are omitted when any UTM was present. */
export type AdsLandingAttribution = Partial<Record<AdsLandingUtmKey, string>>;

/** Neutral Play/App Store attribution when `/baixar` is opened with no UTM params. */
export const DEFAULT_ADS_LANDING_ATTRIBUTION: Readonly<AdsLandingAttribution> = {
  utm_source: 'affetto_web',
  utm_medium: 'landing',
  utm_campaign: 'baixar',
};

const ADS_LANDING_UTM_MAX_LENGTH = 100;
const APPLE_CAMPAIGN_TOKEN_MAX_LENGTH = 40;
const APPLE_CAMPAIGN_TOKEN_FALLBACK = 'baixar';

function sanitizeUtmValue(value: string): string | undefined {
  const text = value.trim();
  if (text.length === 0) return undefined;
  return text.slice(0, ADS_LANDING_UTM_MAX_LENGTH);
}

/**
 * Reads utm_source, utm_medium, utm_campaign, utm_content, and utm_term from a
 * query string. Values are trimmed, empty values are ignored, and unrelated
 * params such as fbclid or ttclid are dropped. When none of the UTM keys is
 * present, returns the neutral `/baixar` defaults. When at least one is
 * present, forwards only the keys that were present.
 */
export function resolveAdsLandingAttribution(search: string): AdsLandingAttribution {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const resolved: AdsLandingAttribution = {};

  for (const key of ADS_LANDING_UTM_KEYS) {
    const raw = params.get(key);
    if (raw == null) continue;
    const sanitized = sanitizeUtmValue(raw);
    if (sanitized) resolved[key] = sanitized;
  }

  if (Object.keys(resolved).length === 0) {
    return { ...DEFAULT_ADS_LANDING_ATTRIBUTION };
  }

  return resolved;
}

/**
 * App Store campaign token (`ct`) for `/baixar`: utm_campaign, else utm_source,
 * else `baixar`. Characters outside `[A-Za-z0-9._-]` become `_`, then the
 * token is capped at 40 characters.
 */
export function adsLandingAppleCampaignToken(attribution: AdsLandingAttribution): string {
  const raw = attribution.utm_campaign ?? attribution.utm_source ?? APPLE_CAMPAIGN_TOKEN_FALLBACK;
  const sanitized = raw.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, APPLE_CAMPAIGN_TOKEN_MAX_LENGTH);
  return sanitized.length > 0 ? sanitized : APPLE_CAMPAIGN_TOKEN_FALLBACK;
}

function adsLandingPlayReferrer(attribution: AdsLandingAttribution): string {
  return ADS_LANDING_UTM_KEYS.flatMap((key) => {
    const value = attribution[key];
    if (value === undefined) return [];
    return [`${encodeURIComponent(key)}=${encodeURIComponent(value)}`];
  }).join('&');
}

/**
 * App Store link for the `/baixar` landing page. `pt` and `mt=8` stay the same
 * as other campaign links. `ct` comes from the resolved query attribution.
 */
export function adsLandingAppStoreUrl(search: string): string {
  return appStoreCampaignUrl(adsLandingAppleCampaignToken(resolveAdsLandingAttribution(search)));
}

/**
 * Google Play link for the `/baixar` landing page. Each UTM key and value is
 * encoded with encodeURIComponent, then URLSearchParams encodes the whole
 * referrer again, so `&` and `=` become `%26` and `%3D`.
 */
export function adsLandingPlayStoreUrl(search: string): string {
  const url = new URL(PLAY_STORE_URL);
  url.searchParams.set('referrer', adsLandingPlayReferrer(resolveAdsLandingAttribution(search)));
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
