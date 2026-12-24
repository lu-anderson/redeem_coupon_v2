import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import BrandHeader from '../components/BrandHeader';
import { trackStoreCtaClick } from '../services/analytics';
import { trackMetaPageView, trackMetaStoreClick } from '../services/metaPixel';
import {
  adsLandingAppStoreUrl,
  adsLandingPlayStoreUrl,
  detectStorePlatform,
  resolveAdsLandingAttribution,
  type StorePlatform,
} from '../utils/storeLinks';

export const DOWNLOAD_TITLE = 'Baixe o Affetto - Cupons do Amor';

/** Delay before leaving for the store, so the pixel and GA4 events can be sent. */
export const STORE_REDIRECT_DELAY_MS = 300;

type StoreButtonPlatform = 'ios' | 'android';

const BENEFITS = [
  'Crie cupons personalizados de carinho',
  'Compartilhe por link com quem você ama',
  'Resgate e transforme gestos em momentos especiais',
] as const;

const BUTTON_BASE =
  'w-full h-[60px] rounded-2xl font-bold flex items-center justify-center gap-3 transition-all active:scale-[.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30';

const BUTTON_FILLED = 'bg-primary text-primary-on shadow-button hover:bg-primary-pressed active:bg-primary-pressed';

const BUTTON_OUTLINE = 'bg-white text-primary border-2 border-primary hover:bg-lilac active:bg-lilac';

const AppleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-7 h-7 flex-none" fill="currentColor" aria-hidden="true">
    <path d="M16.37 12.78c.03 3.2 2.8 4.26 2.83 4.28-.02.08-.44 1.52-1.46 3.01-.88 1.29-1.79 2.57-3.23 2.6-1.41.03-1.87-.84-3.48-.84-1.62 0-2.12.81-3.46.86-1.39.05-2.45-1.39-3.34-2.67C2.4 17.4 1 12.56 2.88 9.29c.93-1.62 2.6-2.65 4.41-2.68 1.36-.03 2.65.92 3.48.92.83 0 2.39-1.13 4.03-.97.69.03 2.61.28 3.85 2.09-.1.06-2.3 1.34-2.28 4.13ZM13.72 4.85c.74-.9 1.24-2.14 1.1-3.38-1.06.04-2.35.71-3.11 1.6-.68.79-1.28 2.06-1.12 3.27 1.19.09 2.39-.6 3.13-1.49Z" />
  </svg>
);

const GooglePlayIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-7 h-7 flex-none" aria-hidden="true">
    <path fill="#00D2FF" d="M3.6 2.3c-.3.3-.5.8-.5 1.4v16.6c0 .6.2 1.1.5 1.4l.1.1 9.3-9.3v-.2L3.7 2.2l-.1.1Z" />
    <path fill="#FFCE00" d="m16.1 15.6-3.1-3.1v-.2l3.1-3.1.1.1 3.7 2.1c1 .6 1 1.5 0 2.1l-3.7 2.1h-.1Z" />
    <path fill="#FF3A44" d="m16.2 15.5-3.2-3.2-9.4 9.4c.3.4.9.4 1.6 0l11-6.2Z" />
    <path fill="#00F076" d="M16.2 8.5 5.2 2.3c-.7-.4-1.3-.3-1.6 0l9.4 9.4 3.2-3.2Z" />
  </svg>
);

function readDevicePlatform(): StorePlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const touchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
  return detectStorePlatform(navigator.userAgent, touchPoints);
}

/** The SPA route keeps the query string on `window.location.search`. */
function readLandingSearch(): string {
  if (typeof window === 'undefined') return '';
  return window.location.search;
}

const DownloadPage: React.FC = () => {
  const [device] = useState<StorePlatform>(readDevicePlatform);
  const [search] = useState(readLandingSearch);
  const attribution = resolveAdsLandingAttribution(search);
  const iosStoreUrl = adsLandingAppStoreUrl(search);
  const androidStoreUrl = adsLandingPlayStoreUrl(search);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = DOWNLOAD_TITLE;
    trackMetaPageView();
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const storeUrl = (platform: StoreButtonPlatform) => (platform === 'ios' ? iosStoreUrl : androidStoreUrl);

  const handleStoreClick = (event: React.MouseEvent<HTMLAnchorElement>, platform: StoreButtonPlatform) => {
    // Let the browser handle new-tab / new-window gestures (Ctrl, Cmd, Shift, middle click).
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();

    trackMetaStoreClick(platform);
    void trackStoreCtaClick({
      placement: 'ads_landing',
      platform,
      ...(attribution.utm_source !== undefined ? { utm_source: attribution.utm_source } : {}),
      ...(attribution.utm_campaign !== undefined ? { utm_campaign: attribution.utm_campaign } : {}),
    });

    const url = storeUrl(platform);
    window.setTimeout(() => {
      window.location.assign(url);
    }, STORE_REDIRECT_DELAY_MS);
  };

  const isHighlighted = (platform: StoreButtonPlatform) => device === 'desktop' || device === platform;

  const buttonClass = (platform: StoreButtonPlatform) =>
    `${BUTTON_BASE} ${isHighlighted(platform) ? BUTTON_FILLED : BUTTON_OUTLINE}`;

  const deviceHint =
    device === 'ios'
      ? 'No seu iPhone ou iPad, baixe pela App Store.'
      : device === 'android'
        ? 'No seu Android, baixe pelo Google Play.'
        : 'Escolha a loja do seu celular: App Store para iPhone e iPad, Google Play para Android.';

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <BrandHeader />
      <main className="flex-1 w-full max-w-md mx-auto px-5 pt-8 pb-12 flex flex-col gap-8">
        <section className="flex flex-col items-center text-center gap-3">
          <h1 className="text-[40px] leading-none font-extrabold tracking-[-.4px] text-ink">Affetto</h1>
          <p className="text-lg font-extrabold text-primary">Cupons do Amor para casais</p>
          <p className="max-w-xl text-[15px] leading-6 text-ink-soft">
            Transforme pequenos gestos em grandes momentos. Crie cupons de carinho, compartilhe com quem você ama e
            surpreenda com experiências especiais.
          </p>
        </section>

        <section aria-labelledby="download-stores-title" className="flex flex-col gap-3">
          <h2 id="download-stores-title" className="sr-only">
            Baixar o Affetto
          </h2>
          <a
            href={storeUrl('ios')}
            onClick={(event) => handleStoreClick(event, 'ios')}
            className={buttonClass('ios')}
            data-highlighted={isHighlighted('ios') ? 'true' : 'false'}
            data-store="ios"
          >
            <AppleIcon />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-[11px] font-semibold opacity-80">Baixar na</span>
              <span className="text-lg font-extrabold">App Store</span>
            </span>
          </a>
          <a
            href={storeUrl('android')}
            onClick={(event) => handleStoreClick(event, 'android')}
            className={buttonClass('android')}
            data-highlighted={isHighlighted('android') ? 'true' : 'false'}
            data-store="android"
          >
            <GooglePlayIcon />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-[11px] font-semibold opacity-80">Disponível no</span>
              <span className="text-lg font-extrabold">Google Play</span>
            </span>
          </a>
          <p className="text-center text-xs text-ink-soft">{deviceHint}</p>
        </section>

        <ul className="bg-white border border-line rounded-[20px] shadow-card p-4 flex flex-col gap-3">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-3 text-sm leading-5 text-ink">
              <span className="w-6 h-6 rounded-full bg-lilac flex items-center justify-center text-primary flex-none">
                <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
              </span>
              {benefit}
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t border-line px-5 py-6">
        <nav
          aria-label="Links legais"
          className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm"
        >
          <Link to="/privacy" className="font-extrabold text-primary hover:underline">
            Política de Privacidade
          </Link>
          <Link to="/terms" className="font-extrabold text-primary hover:underline">
            Termos de Uso
          </Link>
          <Link to="/delete-account" className="font-extrabold text-primary hover:underline">
            Excluir conta
          </Link>
        </nav>
        <p className="mt-3 text-center text-sm text-ink-soft">© Affetto</p>
      </footer>
    </div>
  );
};

export default DownloadPage;
