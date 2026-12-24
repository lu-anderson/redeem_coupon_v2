import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DownloadPage, { STORE_REDIRECT_DELAY_MS } from './DownloadPage';

const analyticsMocks = vi.hoisted(() => ({
  trackStoreCtaClick: vi.fn(() => Promise.resolve()),
  trackPageView: vi.fn(() => Promise.resolve()),
  trackCouponRedeemed: vi.fn(() => Promise.resolve()),
}));

const pixelMocks = vi.hoisted(() => ({
  trackMetaPageView: vi.fn(),
  trackMetaStoreClick: vi.fn(() => true),
}));

vi.mock('../services/analytics', () => analyticsMocks);
vi.mock('../services/metaPixel', () => pixelMocks);

const DEFAULT_IOS_URL = 'https://apps.apple.com/app/apple-store/id6756904115?pt=128372888&ct=baixar&mt=8';
const DEFAULT_ANDROID_URL =
  'https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Daffetto_web%26utm_medium%3Dlanding%26utm_campaign%3Dbaixar';

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36';
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130 Safari/537.36';

function stubLocation(search = '') {
  const assign = vi.fn();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, assign, search },
  });
  return assign;
}

function renderDownload(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/baixar${search}`]}>
      <DownloadPage />
    </MemoryRouter>,
  );
}

function storeLink(store: 'ios' | 'android') {
  const link = document.querySelector(`a[data-store="${store}"]`);
  if (!link) throw new Error(`Missing ${store} store link`);
  return link as HTMLAnchorElement;
}

describe('DownloadPage', () => {
  let assign: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_APPLE_PROVIDER_TOKEN', '');
    analyticsMocks.trackStoreCtaClick.mockClear();
    pixelMocks.trackMetaPageView.mockClear();
    pixelMocks.trackMetaStoreClick.mockClear();
    assign = stubLocation();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('shows branding and both store links with the default campaign URLs', () => {
    renderDownload();

    expect(screen.getByRole('heading', { level: 1, name: 'Affetto' })).toBeInTheDocument();
    expect(storeLink('ios')).toHaveAttribute('href', DEFAULT_IOS_URL);
    expect(storeLink('android')).toHaveAttribute('href', DEFAULT_ANDROID_URL);
    expect(pixelMocks.trackMetaPageView).toHaveBeenCalledTimes(1);
  });

  it('highlights the App Store button on iPhone', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(IPHONE_UA);
    renderDownload();

    expect(storeLink('ios')).toHaveAttribute('data-highlighted', 'true');
    expect(storeLink('android')).toHaveAttribute('data-highlighted', 'false');
  });

  it('highlights the Google Play button on Android', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(ANDROID_UA);
    renderDownload();

    expect(storeLink('ios')).toHaveAttribute('data-highlighted', 'false');
    expect(storeLink('android')).toHaveAttribute('data-highlighted', 'true');
  });

  it('shows both buttons equally on desktop', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(DESKTOP_UA);
    renderDownload();

    expect(storeLink('ios')).toHaveAttribute('data-highlighted', 'true');
    expect(storeLink('android')).toHaveAttribute('data-highlighted', 'true');
  });

  it('fires pixel and GA4 events, then navigates to the store after a short delay', () => {
    renderDownload();

    fireEvent.click(storeLink('android'));

    expect(pixelMocks.trackMetaStoreClick).toHaveBeenCalledWith('android');
    expect(analyticsMocks.trackStoreCtaClick).toHaveBeenCalledWith({
      placement: 'ads_landing',
      platform: 'android',
      utm_source: 'affetto_web',
      utm_campaign: 'baixar',
    });
    expect(assign).not.toHaveBeenCalled();

    vi.advanceTimersByTime(STORE_REDIRECT_DELAY_MS);

    expect(assign).toHaveBeenCalledWith(DEFAULT_ANDROID_URL);
  });

  it('forwards incoming UTMs from the URL to the store links and GA4 event', () => {
    const search = '?utm_source=tiktok&utm_medium=paid&utm_campaign=winter&fbclid=abc';
    assign = stubLocation(search);
    renderDownload(search);

    const iosUrl = 'https://apps.apple.com/app/apple-store/id6756904115?pt=128372888&ct=winter&mt=8';
    const androidUrl =
      'https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Dtiktok%26utm_medium%3Dpaid%26utm_campaign%3Dwinter';

    expect(storeLink('ios')).toHaveAttribute('href', iosUrl);
    expect(storeLink('android')).toHaveAttribute('href', androidUrl);

    fireEvent.click(storeLink('ios'));

    expect(pixelMocks.trackMetaStoreClick).toHaveBeenCalledWith('ios');
    expect(analyticsMocks.trackStoreCtaClick).toHaveBeenCalledWith({
      placement: 'ads_landing',
      platform: 'ios',
      utm_source: 'tiktok',
      utm_campaign: 'winter',
    });

    vi.advanceTimersByTime(STORE_REDIRECT_DELAY_MS);

    expect(assign).toHaveBeenCalledWith(iosUrl);
  });

  it('omits missing UTM fields on the GA4 event when only some params are present', () => {
    const search = '?utm_medium=paid';
    assign = stubLocation(search);
    renderDownload(search);

    fireEvent.click(storeLink('android'));

    expect(analyticsMocks.trackStoreCtaClick).toHaveBeenCalledWith({
      placement: 'ads_landing',
      platform: 'android',
    });
    expect(storeLink('ios')).toHaveAttribute(
      'href',
      'https://apps.apple.com/app/apple-store/id6756904115?pt=128372888&ct=baixar&mt=8',
    );
  });

  it('does not intercept clicks that open a new tab', () => {
    renderDownload();

    const link = storeLink('ios');
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link, { metaKey: true });
    vi.advanceTimersByTime(STORE_REDIRECT_DELAY_MS * 2);

    expect(pixelMocks.trackMetaStoreClick).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});
