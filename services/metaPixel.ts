/**
 * Meta Pixel helpers for the ads landing page.
 *
 * The pixel is loaded lazily and only when `VITE_META_PIXEL_ID` is set, so the
 * rest of the site never loads the Meta script unless a page asks for it.
 * Every function is a no-op when the ID is missing or invalid.
 */

type FbqFunction = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
  }
}

export type MetaStorePlatform = 'ios' | 'android';

const META_PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';

let initializedPixelId: string | null = null;
let pageViewSent = false;

/** Returns the configured pixel ID, or undefined when missing or not numeric. */
export function getMetaPixelId(raw: unknown = import.meta.env.VITE_META_PIXEL_ID): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const id = raw.trim();
  return /^\d{5,20}$/.test(id) ? id : undefined;
}

/** Standard Meta base code, without the init/PageView calls (added separately). */
function installFbqStub(): FbqFunction {
  if (window.fbq) return window.fbq;

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) {
      fbq.callMethod(...args);
    } else {
      fbq.queue?.push(args);
    }
  } as FbqFunction;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;

  const script = document.createElement('script');
  script.async = true;
  script.src = META_PIXEL_SCRIPT_SRC;
  const firstScript = document.getElementsByTagName('script')[0];
  if (firstScript?.parentNode) {
    firstScript.parentNode.insertBefore(script, firstScript);
  } else {
    document.head.appendChild(script);
  }
  return fbq;
}

/** Loads and initializes the pixel once. Returns false when no pixel ID is configured. */
export function initMetaPixel(): boolean {
  const pixelId = getMetaPixelId();
  if (!pixelId || typeof window === 'undefined') return false;

  const fbq = installFbqStub();
  if (initializedPixelId !== pixelId) {
    fbq('init', pixelId);
    initializedPixelId = pixelId;
  }
  return true;
}

/** Sends one PageView per page load. Safe to call twice (for example React StrictMode). */
export function trackMetaPageView(): void {
  if (pageViewSent) return;
  if (!initMetaPixel()) return;
  pageViewSent = true;
  window.fbq?.('track', 'PageView');
}

/**
 * Sends three events for a /baixar store button click: the standard `Lead` event,
 * the custom `StoreClick` event, and the standard `CompleteRegistration` event
 * with `{ content_name: platform }`. Returns true when the events were queued to the pixel.
 */
export function trackMetaStoreClick(platform: MetaStorePlatform): boolean {
  try {
    if (!initMetaPixel()) return false;
    window.fbq?.('track', 'Lead', { platform, content_name: 'store_click' });
    window.fbq?.('trackCustom', 'StoreClick', { platform });
    window.fbq?.('track', 'CompleteRegistration', { content_name: platform });
    return true;
  } catch {
    return false;
  }
}

/** Test helper: resets module state between tests. */
export function resetMetaPixelForTests(): void {
  initializedPixelId = null;
  pageViewSent = false;
}
