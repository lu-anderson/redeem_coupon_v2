import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import { readFirebaseWebConfig } from '../config/firebaseEnv';
import { getFirebaseApp } from './firebase';

export type AnalyticsParams = Record<string, string | boolean>;

export type StoreCtaPlacement = 'home' | 'redeem_success' | 'ads_landing';
export type StoreCtaPlatform = 'ios' | 'android' | 'desktop';

export type CouponOpenedViewer = 'recipient';
/** Inactive coupons are reported as `used_up` by the redeem page. */
export type CouponOpenedStatus = 'active' | 'expired' | 'used_up';

let analyticsPromise: Promise<Analytics | null> | null = null;

/**
 * Lazily creates Analytics only when a measurement ID is configured and the
 * SDK reports support. Reuses the Firebase app from `services/firebase.ts`.
 * Failures resolve to null so callers can no-op.
 */
function loadAnalytics(): Promise<Analytics | null> {
  if (!analyticsPromise) {
    analyticsPromise = createAnalytics().catch(() => null);
  }
  return analyticsPromise;
}

async function createAnalytics(): Promise<Analytics | null> {
  const { measurementId } = readFirebaseWebConfig(import.meta.env);
  if (!measurementId) return null;

  const supported = await isSupported();
  if (!supported) return null;

  const app = getFirebaseApp();
  if (!app) return null;

  return getAnalytics(app as Parameters<typeof getAnalytics>[0]);
}

/** Never throws and never rejects. Missing config, blocked SDKs, and log failures are ignored. */
export function logAnalyticsEvent(eventName: string, params?: AnalyticsParams): Promise<void> {
  return loadAnalytics()
    .then((analytics) => {
      if (!analytics) return;
      logEvent(analytics, eventName, params);
    })
    .catch(() => {
      // Analytics must not break redemption or navigation.
    });
}

export function trackPageView(pagePath: string): Promise<void> {
  return logAnalyticsEvent('page_view', { page_path: pagePath });
}

/** Category and premium flag only. Do not pass names, emails, or other PII. */
export function trackCouponRedeemed(params: { category: string; is_premium: boolean }): Promise<void> {
  return logAnalyticsEvent('coupon_redeemed', {
    category: params.category,
    is_premium: params.is_premium,
  });
}

/**
 * Coupon opened on the redeem page. Category name, premium flag, and coarse
 * status only. Do not pass names, notes, ids, or the redeem link.
 */
export function trackCouponOpened(params: {
  viewer: CouponOpenedViewer;
  category: string;
  is_premium: boolean;
  status: CouponOpenedStatus;
}): Promise<void> {
  return logAnalyticsEvent('coupon_opened', {
    viewer: params.viewer,
    category: params.category,
    is_premium: params.is_premium,
    status: params.status,
  });
}

export function trackStoreCtaClick(params: {
  placement: StoreCtaPlacement;
  platform: StoreCtaPlatform;
  utm_source?: string;
  utm_campaign?: string;
}): Promise<void> {
  const eventParams: AnalyticsParams = {
    placement: params.placement,
    platform: params.platform,
  };
  if (params.utm_source !== undefined) eventParams.utm_source = params.utm_source;
  if (params.utm_campaign !== undefined) eventParams.utm_campaign = params.utm_campaign;
  return logAnalyticsEvent('store_cta_click', eventParams);
}

export type ReturnCouponDestination = 'baixar';

/** Return-coupon card shown after a successful redeem. Platform only. No coupon id or PII. */
export function trackReturnCouponViewed(params: { platform: StoreCtaPlatform }): Promise<void> {
  return logAnalyticsEvent('return_coupon_viewed', {
    platform: params.platform,
  });
}

/** Return-coupon CTA click. Platform and destination only. No coupon id or PII. */
export function trackReturnCouponClick(params: {
  platform: StoreCtaPlatform;
  destination: ReturnCouponDestination;
}): Promise<void> {
  return logAnalyticsEvent('return_coupon_click', {
    platform: params.platform,
    destination: params.destination,
  });
}
