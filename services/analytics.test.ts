import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const analyticsSdk = vi.hoisted(() => ({
  getAnalytics: vi.fn(() => ({ name: 'analytics' })),
  isSupported: vi.fn(async () => true),
  logEvent: vi.fn(),
}));

const firebaseApp = vi.hoisted(() => ({
  current: { name: 'app' } as { name: string } | null,
}));

vi.mock('firebase/analytics', () => ({
  getAnalytics: analyticsSdk.getAnalytics,
  isSupported: analyticsSdk.isSupported,
  logEvent: analyticsSdk.logEvent,
}));

vi.mock('./firebase', () => ({
  getFirebaseApp: () => firebaseApp.current,
}));

async function loadAnalytics() {
  vi.resetModules();
  return import('./analytics');
}

describe('analytics', () => {
  beforeEach(() => {
    analyticsSdk.getAnalytics.mockReset();
    analyticsSdk.getAnalytics.mockReturnValue({ name: 'analytics' });
    analyticsSdk.isSupported.mockReset();
    analyticsSdk.isSupported.mockResolvedValue(true);
    analyticsSdk.logEvent.mockReset();
    firebaseApp.current = { name: 'app' };
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('does not initialize when the measurement id is missing', async () => {
    const { trackPageView } = await loadAnalytics();

    await expect(trackPageView('/')).resolves.toBeUndefined();
    expect(analyticsSdk.isSupported).not.toHaveBeenCalled();
    expect(analyticsSdk.getAnalytics).not.toHaveBeenCalled();
    expect(analyticsSdk.logEvent).not.toHaveBeenCalled();
  });

  it('does not initialize when analytics is not supported', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    analyticsSdk.isSupported.mockResolvedValue(false);
    const { trackStoreCtaClick } = await loadAnalytics();

    await expect(
      trackStoreCtaClick({ placement: 'home', platform: 'android' }),
    ).resolves.toBeUndefined();
    expect(analyticsSdk.getAnalytics).not.toHaveBeenCalled();
    expect(analyticsSdk.logEvent).not.toHaveBeenCalled();
  });

  it('does not throw when support detection or initialization fails', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    analyticsSdk.isSupported.mockRejectedValue(new Error('unavailable'));
    const rejected = await loadAnalytics();
    await expect(rejected.trackPageView('/')).resolves.toBeUndefined();

    analyticsSdk.isSupported.mockResolvedValue(true);
    analyticsSdk.getAnalytics.mockImplementation(() => {
      throw new Error('init failed');
    });
    const initFailed = await loadAnalytics();
    await expect(initFailed.trackPageView('/')).resolves.toBeUndefined();
    expect(analyticsSdk.logEvent).not.toHaveBeenCalled();

    firebaseApp.current = null;
    analyticsSdk.getAnalytics.mockReturnValue({ name: 'analytics' });
    const missingApp = await loadAnalytics();
    await expect(missingApp.trackPageView('/')).resolves.toBeUndefined();
    expect(analyticsSdk.logEvent).not.toHaveBeenCalled();
  });

  it('logs page views, redemptions, and store clicks when analytics is supported', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    const { trackPageView, trackCouponRedeemed, trackStoreCtaClick } = await loadAnalytics();

    await trackPageView('/redeem/coupon-1?src=share');
    await trackCouponRedeemed({ category: 'Picante +18 (Premium)', is_premium: true });
    await trackStoreCtaClick({ placement: 'redeem_success', platform: 'ios' });

    expect(analyticsSdk.getAnalytics).toHaveBeenCalledTimes(1);
    expect(analyticsSdk.getAnalytics).toHaveBeenCalledWith({ name: 'app' });
    expect(analyticsSdk.logEvent).toHaveBeenNthCalledWith(1, { name: 'analytics' }, 'page_view', {
      page_path: '/redeem/coupon-1?src=share',
    });
    expect(analyticsSdk.logEvent).toHaveBeenNthCalledWith(2, { name: 'analytics' }, 'coupon_redeemed', {
      category: 'Picante +18 (Premium)',
      is_premium: true,
    });
    expect(analyticsSdk.logEvent).toHaveBeenNthCalledWith(3, { name: 'analytics' }, 'store_cta_click', {
      placement: 'redeem_success',
      platform: 'ios',
    });
    expect(analyticsSdk.logEvent.mock.calls[1][2]).not.toHaveProperty('userName');
  });

  it('includes optional utm_source and utm_campaign on store clicks and omits them when undefined', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    const { trackStoreCtaClick } = await loadAnalytics();

    await trackStoreCtaClick({
      placement: 'ads_landing',
      platform: 'android',
      utm_source: 'tiktok',
      utm_campaign: 'winter',
    });
    await trackStoreCtaClick({ placement: 'home', platform: 'ios' });

    expect(analyticsSdk.logEvent).toHaveBeenNthCalledWith(1, { name: 'analytics' }, 'store_cta_click', {
      placement: 'ads_landing',
      platform: 'android',
      utm_source: 'tiktok',
      utm_campaign: 'winter',
    });
    expect(analyticsSdk.logEvent).toHaveBeenNthCalledWith(2, { name: 'analytics' }, 'store_cta_click', {
      placement: 'home',
      platform: 'ios',
    });
    expect(analyticsSdk.logEvent.mock.calls[1][2]).not.toHaveProperty('utm_source');
    expect(analyticsSdk.logEvent.mock.calls[1][2]).not.toHaveProperty('utm_campaign');
  });

  it('does not throw when logEvent fails', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    analyticsSdk.logEvent.mockImplementation(() => {
      throw new Error('blocked');
    });
    const { trackCouponRedeemed } = await loadAnalytics();

    await expect(
      trackCouponRedeemed({ category: 'Românticos & Afetivos', is_premium: false }),
    ).resolves.toBeUndefined();
  });

  it('logs coupon_opened with viewer, category, premium, and status', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    const { trackCouponOpened } = await loadAnalytics();

    await trackCouponOpened({
      viewer: 'recipient',
      category: 'Picante +18 (Premium)',
      is_premium: true,
      status: 'expired',
    });

    expect(analyticsSdk.logEvent).toHaveBeenCalledTimes(1);
    expect(analyticsSdk.logEvent).toHaveBeenCalledWith({ name: 'analytics' }, 'coupon_opened', {
      viewer: 'recipient',
      category: 'Picante +18 (Premium)',
      is_premium: true,
      status: 'expired',
    });
  });

  it('does not log coupon_opened when the measurement id is missing', async () => {
    const { trackCouponOpened } = await loadAnalytics();

    await expect(
      trackCouponOpened({
        viewer: 'recipient',
        category: 'Românticos & Afetivos',
        is_premium: false,
        status: 'used_up',
      }),
    ).resolves.toBeUndefined();
    expect(analyticsSdk.isSupported).not.toHaveBeenCalled();
    expect(analyticsSdk.getAnalytics).not.toHaveBeenCalled();
    expect(analyticsSdk.logEvent).not.toHaveBeenCalled();
  });

  it('does not reject when coupon_opened logging fails', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    analyticsSdk.logEvent.mockImplementation(() => {
      throw new Error('blocked');
    });
    const { trackCouponOpened } = await loadAnalytics();

    await expect(
      trackCouponOpened({
        viewer: 'recipient',
        category: 'Românticos & Afetivos',
        is_premium: false,
        status: 'active',
      }),
    ).resolves.toBeUndefined();
  });

  it('logs return_coupon_viewed with platform only', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    const { trackReturnCouponViewed } = await loadAnalytics();

    await trackReturnCouponViewed({ platform: 'ios' });

    expect(analyticsSdk.logEvent).toHaveBeenCalledTimes(1);
    expect(analyticsSdk.logEvent).toHaveBeenCalledWith({ name: 'analytics' }, 'return_coupon_viewed', {
      platform: 'ios',
    });
    expect(analyticsSdk.logEvent.mock.calls[0][2]).not.toHaveProperty('couponId');
    expect(analyticsSdk.logEvent.mock.calls[0][2]).not.toHaveProperty('userName');
  });

  it('logs return_coupon_click with platform and destination baixar', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    const { trackReturnCouponClick } = await loadAnalytics();

    await trackReturnCouponClick({ platform: 'android', destination: 'baixar' });

    expect(analyticsSdk.logEvent).toHaveBeenCalledTimes(1);
    expect(analyticsSdk.logEvent).toHaveBeenCalledWith({ name: 'analytics' }, 'return_coupon_click', {
      platform: 'android',
      destination: 'baixar',
    });
    expect(analyticsSdk.logEvent.mock.calls[0][2]).not.toHaveProperty('couponId');
    expect(analyticsSdk.logEvent.mock.calls[0][2]).not.toHaveProperty('userName');
  });

  it('does not log return-coupon events when the measurement id is missing', async () => {
    const { trackReturnCouponViewed, trackReturnCouponClick } = await loadAnalytics();

    await expect(trackReturnCouponViewed({ platform: 'desktop' })).resolves.toBeUndefined();
    await expect(
      trackReturnCouponClick({ platform: 'desktop', destination: 'baixar' }),
    ).resolves.toBeUndefined();
    expect(analyticsSdk.isSupported).not.toHaveBeenCalled();
    expect(analyticsSdk.getAnalytics).not.toHaveBeenCalled();
    expect(analyticsSdk.logEvent).not.toHaveBeenCalled();
  });

  it('does not reject when return-coupon logging fails', async () => {
    vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST');
    analyticsSdk.logEvent.mockImplementation(() => {
      throw new Error('blocked');
    });
    const { trackReturnCouponViewed, trackReturnCouponClick } = await loadAnalytics();

    await expect(trackReturnCouponViewed({ platform: 'ios' })).resolves.toBeUndefined();
    await expect(
      trackReturnCouponClick({ platform: 'ios', destination: 'baixar' }),
    ).resolves.toBeUndefined();
  });
});
