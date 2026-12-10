import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMetaPixelId, resetMetaPixelForTests, trackMetaPageView, trackMetaStoreClick } from './metaPixel';

function pixelScripts() {
  return document.querySelectorAll(`script[src="https://connect.facebook.net/en_US/fbevents.js"]`);
}

describe('metaPixel', () => {
  beforeEach(() => {
    resetMetaPixelForTests();
    delete window.fbq;
    delete window._fbq;
    pixelScripts().forEach((node) => node.remove());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('accepts only numeric pixel IDs', () => {
    expect(getMetaPixelId('1234567890')).toBe('1234567890');
    expect(getMetaPixelId(' 1234567890 ')).toBe('1234567890');
    expect(getMetaPixelId('')).toBeUndefined();
    expect(getMetaPixelId(undefined)).toBeUndefined();
    expect(getMetaPixelId('abc123')).toBeUndefined();
  });

  it('does nothing when no pixel ID is configured', () => {
    vi.stubEnv('VITE_META_PIXEL_ID', '');

    trackMetaPageView();

    expect(trackMetaStoreClick('ios')).toBe(false);
    expect(window.fbq).toBeUndefined();
    expect(pixelScripts()).toHaveLength(0);
  });

  it('loads the pixel and sends PageView once', () => {
    vi.stubEnv('VITE_META_PIXEL_ID', '1234567890');
    const fbq = vi.fn();
    window.fbq = fbq as unknown as Window['fbq'];

    trackMetaPageView();
    trackMetaPageView();

    expect(fbq.mock.calls).toEqual([
      ['init', '1234567890'],
      ['track', 'PageView'],
    ]);
  });

  it('sends Lead and the custom StoreClick event on a store click', () => {
    vi.stubEnv('VITE_META_PIXEL_ID', '1234567890');
    const fbq = vi.fn();
    window.fbq = fbq as unknown as Window['fbq'];

    expect(trackMetaStoreClick('android')).toBe(true);

    expect(fbq.mock.calls).toEqual([
      ['init', '1234567890'],
      ['track', 'Lead', { platform: 'android', content_name: 'store_click' }],
      ['trackCustom', 'StoreClick', { platform: 'android' }],
      ['track', 'CompleteRegistration', { content_name: 'android' }],
    ]);
  });

  it('injects the Meta script when the pixel is configured', () => {
    vi.stubEnv('VITE_META_PIXEL_ID', '1234567890');

    trackMetaPageView();

    expect(pixelScripts()).toHaveLength(1);
    expect(window.fbq?.queue).toEqual([
      ['init', '1234567890'],
      ['track', 'PageView'],
    ]);
  });

  it('sends CompleteRegistration with content_name ios on an iOS store click', () => {
    vi.stubEnv('VITE_META_PIXEL_ID', '1234567890');
    const fbq = vi.fn();
    window.fbq = fbq as unknown as Window['fbq'];

    expect(trackMetaStoreClick('ios')).toBe(true);

    expect(fbq).toHaveBeenCalledWith('track', 'CompleteRegistration', { content_name: 'ios' });
  });
});
