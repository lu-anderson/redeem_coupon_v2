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

const IOS_URL = 'https://apps.apple.com/app/apple-store/id6756904115?pt=128372888&ct=crush_meta&mt=8';
const ANDROID_URL =
  'https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Dfacebook%26utm_medium%3Dcrush';

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36';
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130 Safari/537.36';

function renderDownload() {
  return render(
    <MemoryRouter>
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
    assign = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, assign },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('shows branding and both store links with the exact campaign URLs', () => {
    renderDownload();

    expect(screen.getByRole('heading', { level: 1, name: 'Affetto' })).toBeInTheDocument();
    expect(storeLink('ios')).toHaveAttribute('href', IOS_URL);
    expect(storeLink('android')).toHaveAttribute('href', ANDROID_URL);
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
    expect(analyticsMocks.trackStoreCtaClick).toHaveBeenCalledWith({ placement: 'ads_landing', platform: 'android' });
    expect(assign).not.toHaveBeenCalled();

    vi.advanceTimersByTime(STORE_REDIRECT_DELAY_MS);

    expect(assign).toHaveBeenCalledWith(ANDROID_URL);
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
