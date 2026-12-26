import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { act, StrictMode, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COUPON_FETCH_TIMEOUT_MS } from '../utils/withTimeout';
import RedeemPage from './RedeemPage';

const analyticsMocks = vi.hoisted(() => ({
  trackCouponOpened: vi.fn(() => Promise.resolve()),
  trackCouponRedeemed: vi.fn((_params: { category: string; is_premium: boolean }) => Promise.resolve()),
  trackStoreCtaClick: vi.fn(() => Promise.resolve()),
  trackReturnCouponViewed: vi.fn((_params: { platform: string }) => Promise.resolve()),
  trackReturnCouponClick: vi.fn((_params: { platform: string; destination: string }) => Promise.resolve()),
  trackPageView: vi.fn(() => Promise.resolve()),
}));

vi.mock('../services/analytics', () => analyticsMocks);

const firebaseState = vi.hoisted(() => ({
  configured: true,
}));

const firestoreMocks = vi.hoisted(() => ({
  getDoc: vi.fn(),
  doc: vi.fn(() => ({ path: 'coupons/coupon-1' })),
  runTransaction: vi.fn(),
  collection: vi.fn(),
  serverTimestamp: vi.fn(),
}));

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

vi.mock('../services/firebase', () => {
  class FirebaseConfigError extends Error {
    constructor(missing: string[]) {
      super(
        `Firebase config is incomplete. Missing environment variables: ${missing.join(', ')}`,
      );
      this.name = 'FirebaseConfigError';
    }
  }

  const missing = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID',
  ];

  const assertFirebaseConfigured = () => {
    if (!firebaseState.configured) {
      throw new FirebaseConfigError(missing);
    }
  };

  return {
    FirebaseConfigError,
    db: null,
    isFirebaseConfigured: () => firebaseState.configured,
    assertFirebaseConfigured,
    requireDb: () => {
      assertFirebaseConfigured();
      return { name: 'mock-db' };
    },
  };
});

vi.mock('firebase/firestore', () => firestoreMocks);

const premiumCouponData = {
  userId: 'user-1',
  name: 'Noite surpresa',
  category: 'Picante +18 (Premium)',
  quantity: 2,
  originalQuantity: 2,
  isActive: true,
  observations: '',
  rarity: '⭐⭐⭐',
  expirationDate: null,
  createdAt: new Date('2026-08-01T00:00:00.000Z'),
};

function couponSnapshot(data: Record<string, unknown> = premiumCouponData) {
  return {
    exists: () => true,
    id: 'coupon-1',
    data: () => data,
  };
}

function redeemTree(path: string): ReactElement {
  return (
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/redeem" element={<RedeemPage />} />
        <Route path="/redeem/:id" element={<RedeemPage />} />
      </Routes>
    </MemoryRouter>
  );
}

function renderRedeem(path: string) {
  return render(redeemTree(path));
}

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8)';
const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

function mockNavigator(userAgent: string, maxTouchPoints = 0) {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(window.navigator, 'maxTouchPoints', {
    configurable: true,
    value: maxTouchPoints,
  });
}

describe('RedeemPage', () => {
  beforeEach(() => {
    firebaseState.configured = true;
    firestoreMocks.getDoc.mockReset();
    firestoreMocks.doc.mockClear();
    analyticsMocks.trackCouponOpened.mockClear();
    analyticsMocks.trackCouponRedeemed.mockClear();
    analyticsMocks.trackStoreCtaClick.mockClear();
    analyticsMocks.trackReturnCouponViewed.mockClear();
    analyticsMocks.trackReturnCouponClick.mockClear();
    vi.stubEnv('VITE_APPLE_PROVIDER_TOKEN', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('renders the redeem UI for a premium coupon with a null expiration date', async () => {
    firestoreMocks.getDoc.mockResolvedValue(couponSnapshot());

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Resgatar Cupom' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Noite surpresa' })).toBeInTheDocument();
    expect(screen.getByText('Picante +18 (Premium)')).toBeInTheDocument();
    expect(screen.getByText('Sem validade')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Raridade: 3 estrelas' })).toBeInTheDocument();
    expect(screen.getByTestId('coupon-card-header').querySelector('[data-art="luc:flame"]')).not.toBeNull();
    expect(screen.queryByText(/observações/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resgatar Agora' })).toBeInTheDocument();
    expect(screen.getByText('Affetto')).toBeInTheDocument();
    expect(firestoreMocks.getDoc).toHaveBeenCalledTimes(1);
  });

  it('shows an error with retry when the coupon fetch is rejected', async () => {
    firestoreMocks.getDoc.mockRejectedValueOnce(new Error('network down'));

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro ao carregar o cupom. Tente novamente.');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(analyticsMocks.trackCouponOpened).not.toHaveBeenCalled();

    firestoreMocks.getDoc.mockResolvedValueOnce(couponSnapshot());
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('heading', { name: 'Resgatar Cupom' })).toBeInTheDocument();
    expect(firestoreMocks.getDoc).toHaveBeenCalledTimes(2);
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledTimes(1);
  });

  it('shows an error when the coupon fetch never resolves', async () => {
    firestoreMocks.getDoc.mockImplementation(() => new Promise(() => {}));
    vi.useFakeTimers();

    renderRedeem('/redeem/coupon-1');

    expect(screen.getByRole('status', { name: 'Carregando cupom' })).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(COUPON_FETCH_TIMEOUT_MS);
    });

    expect(screen.getByRole('heading', { name: 'Ops! Algo deu errado' })).toBeInTheDocument();
    expect(screen.getByText('Erro ao carregar o cupom. Tente novamente.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(analyticsMocks.trackCouponOpened).not.toHaveBeenCalled();
  });

  it('shows an error when Firebase config is invalid and does not fetch', async () => {
    firebaseState.configured = false;

    renderRedeem('/redeem/coupon-1');

    expect(
      await screen.findByText('Não foi possível conectar ao serviço. Tente novamente mais tarde.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(firestoreMocks.getDoc).not.toHaveBeenCalled();
    expect(analyticsMocks.trackCouponOpened).not.toHaveBeenCalled();
  });

  it('shows an error when the coupon id is missing', async () => {
    renderRedeem('/redeem');

    expect(await screen.findByText('Link inválido. Nenhum cupom foi informado.')).toBeInTheDocument();
    expect(firestoreMocks.getDoc).not.toHaveBeenCalled();
    expect(analyticsMocks.trackCouponOpened).not.toHaveBeenCalled();
  });

  it('does not fire coupon_opened when the coupon does not exist', async () => {
    firestoreMocks.getDoc.mockResolvedValue({ exists: () => false });

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByText('Cupom não encontrado ou inválido.')).toBeInTheDocument();
    expect(analyticsMocks.trackCouponOpened).not.toHaveBeenCalled();
  });

  it('shows the premium name and description for a masked Picante coupon', async () => {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({ ...premiumCouponData, name: 'Pedido ******** Específico' }),
    );

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Fantasia à sua escolha' })).toBeInTheDocument();
    expect(screen.queryByText('Pedido ******** Específico')).not.toBeInTheDocument();
    expect(screen.getByTestId('coupon-premium-description')).toHaveTextContent(
      'Hoje você pode pedir uma fantasia ou atitude especial, dentro do que a gente combinou.',
    );
    expect(screen.getByTestId('coupon-card-header').querySelector('[data-art="mask"]')).not.toBeNull();
  });

  it('shows the premium name and description for a masked Grandes Momentos coupon', async () => {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({
        ...premiumCouponData,
        name: 'D** In***o Pl*****o por Mim',
        category: 'Grandes Momentos (Premium)',
      }),
    );

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Dia Inteiro Planejado por Mim' })).toBeInTheDocument();
    expect(screen.queryByText('D** In***o Pl*****o por Mim')).not.toBeInTheDocument();
    expect(screen.getByTestId('coupon-premium-description')).toHaveTextContent('Me deixe surpreender você.');
    expect(screen.getByText('Grandes Momentos (Premium)')).toBeInTheDocument();
    expect(screen.getByTestId('coupon-card-header').querySelector('[data-art="calendar-star"]')).not.toBeNull();
  });

  it('keeps the real name and art of an already-sent Grandes Momentos coupon', async () => {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({
        ...premiumCouponData,
        name: 'Dia Inteiro Planejado por Mim',
        category: 'Grandes Momentos',
      }),
    );

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Dia Inteiro Planejado por Mim' })).toBeInTheDocument();
    expect(screen.getByText('Grandes Momentos')).toBeInTheDocument();
    expect(screen.getByTestId('coupon-card-header').querySelector('[data-art="calendar-star"]')).not.toBeNull();
  });

  it('prefers premium texts stored on the coupon document', async () => {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({
        ...premiumCouponData,
        name: 'Pedido ******** Específico',
        premiumName: 'Nome do documento',
        premiumDescription: 'Descrição do documento',
      }),
    );

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Nome do documento' })).toBeInTheDocument();
    expect(screen.getByText('Descrição do documento')).toBeInTheDocument();
  });

  it('does not show a premium description for regular coupons', async () => {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({ ...premiumCouponData, name: 'Jantar Feito à Mão', category: 'Românticos & Afetivos' }),
    );

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Jantar Feito à Mão' })).toBeInTheDocument();
    expect(screen.queryByTestId('coupon-premium-description')).not.toBeInTheDocument();
  });

  it.each([
    ['active', 'active', { expirationDate: new Date('2099-06-01T00:00:00.000Z') }],
    ['expired', 'expired', { expirationDate: new Date('2020-01-01T00:00:00.000Z') }],
    ['used-up', 'used_up', { quantity: 0 }],
    ['inactive', 'used_up', { isActive: false }],
    [
      'expired even when inactive and out of uses',
      'expired',
      { expirationDate: new Date('2020-01-01T00:00:00.000Z'), quantity: 0, isActive: false },
    ],
  ] as const)('fires coupon_opened once for a %s coupon', async (_label, status, overrides) => {
    firestoreMocks.getDoc.mockResolvedValue(couponSnapshot({ ...premiumCouponData, ...overrides }));

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByTestId('coupon-card')).toBeInTheDocument();
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledTimes(1);
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledWith({
      viewer: 'recipient',
      category: 'Picante +18 (Premium)',
      is_premium: true,
      status,
    });
    const serialized = JSON.stringify(analyticsMocks.trackCouponOpened.mock.calls);
    expect(serialized).not.toContain('Noite surpresa');
    expect(serialized).not.toContain('coupon-1');
    expect(serialized).not.toContain('user-1');
  });

  it('logs the category name and premium flag, not the masked coupon text', async () => {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({
        ...premiumCouponData,
        name: 'Pedido ******** Específico',
        premiumName: 'Fantasia à sua escolha',
        premiumDescription: 'Hoje você pode pedir uma fantasia',
        observations: 'Só hoje',
        message: 'com carinho',
      }),
    );

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Fantasia à sua escolha' })).toBeInTheDocument();
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledTimes(1);
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledWith({
      viewer: 'recipient',
      category: 'Picante +18 (Premium)',
      is_premium: true,
      status: 'active',
    });
    const serialized = JSON.stringify(analyticsMocks.trackCouponOpened.mock.calls);
    expect(serialized).not.toContain('Fantasia');
    expect(serialized).not.toContain('Pedido');
    expect(serialized).not.toContain('Só hoje');
    expect(serialized).not.toContain('com carinho');
    expect(serialized).not.toContain('coupon-1');
  });

  it('does not fire coupon_opened twice when the page re-renders', async () => {
    firestoreMocks.getDoc.mockResolvedValue(couponSnapshot());
    const view = renderRedeem('/redeem/coupon-1');

    fireEvent.change(await screen.findByLabelText('Quem vai aproveitar?'), { target: { value: 'Ana' } });
    view.rerender(redeemTree('/redeem/coupon-1'));

    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledTimes(1);
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledWith({
      viewer: 'recipient',
      category: 'Picante +18 (Premium)',
      is_premium: true,
      status: 'active',
    });
    expect(JSON.stringify(analyticsMocks.trackCouponOpened.mock.calls)).not.toContain('Ana');
  });

  it('does not fire coupon_opened twice when StrictMode runs the load effect twice', async () => {
    firestoreMocks.getDoc.mockResolvedValue(couponSnapshot());

    render(
      <StrictMode>
        {redeemTree('/redeem/coupon-1')}
      </StrictMode>,
    );

    expect(await screen.findByRole('heading', { name: 'Resgatar Cupom' })).toBeInTheDocument();
    expect(analyticsMocks.trackCouponOpened).toHaveBeenCalledTimes(1);
  });

  it('shows the unavailable notice and a dimmed card when no uses are left', async () => {
    firestoreMocks.getDoc.mockResolvedValue(couponSnapshot({ ...premiumCouponData, quantity: 0 }));

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByText('Este cupom não está mais disponível.')).toBeInTheDocument();
    expect(screen.getByText('Ele já foi usado ou expirou.')).toBeInTheDocument();
    expect(screen.getByTestId('coupon-card')).toHaveClass('opacity-60');
    expect(screen.queryByRole('button', { name: 'Resgatar Agora' })).not.toBeInTheDocument();
  });

  async function redeemPremiumCoupon() {
    firestoreMocks.getDoc.mockResolvedValue(
      couponSnapshot({ ...premiumCouponData, name: 'Pedido ******** Específico', observations: 'Só hoje' }),
    );
    firestoreMocks.runTransaction.mockResolvedValue(undefined);

    renderRedeem('/redeem/coupon-1');

    fireEvent.change(await screen.findByLabelText('Quem vai aproveitar?'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resgatar Agora' }));

    expect(await screen.findByRole('heading', { name: 'Resgatado!' })).toBeInTheDocument();
  }

  const RETURN_COUPON_HREF = '/baixar?utm_source=redeem_page&utm_medium=web_return_coupon';

  function expectReturnCouponCard(platform: 'ios' | 'android' | 'desktop') {
    expect(screen.getByRole('heading', { name: 'Crie um vale de volta' })).toBeInTheDocument();
    expect(
      screen.getByText('Retribua o carinho: escolha um gesto e surpreenda quem enviou este cupom para você.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Gostou da surpresa\?/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Baixar o App' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Baixar na App Store' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Baixar no Google Play' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fechar Janela' })).toBeInTheDocument();

    const link = screen.getByRole('link', { name: 'Crie um vale de volta' });
    expect(link).toHaveAttribute('href', RETURN_COUPON_HREF);
    expect(link).not.toHaveAttribute('target', '_blank');

    expect(analyticsMocks.trackReturnCouponViewed).toHaveBeenCalledTimes(1);
    expect(analyticsMocks.trackReturnCouponViewed).toHaveBeenCalledWith({ platform });
    const viewedSerialized = JSON.stringify(analyticsMocks.trackReturnCouponViewed.mock.calls);
    expect(viewedSerialized).not.toContain('coupon-1');
    expect(viewedSerialized).not.toContain('Ana');
    expect(viewedSerialized).not.toContain('Noite surpresa');
    expect(analyticsMocks.trackStoreCtaClick).not.toHaveBeenCalled();
  }

  it('logs a premium redemption and shows the return-coupon card on iOS', async () => {
    mockNavigator(IPHONE_UA);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    await redeemPremiumCoupon();

    expect(screen.getByText('Fantasia à sua escolha')).toBeInTheDocument();
    expect(screen.getByText('Só hoje')).toBeInTheDocument();
    expectReturnCouponCard('ios');

    expect(analyticsMocks.trackCouponRedeemed).toHaveBeenCalledTimes(1);
    const payload = analyticsMocks.trackCouponRedeemed.mock.calls[0][0];
    expect(payload).toEqual({ category: 'Picante +18 (Premium)', is_premium: true });
    expect(payload).not.toHaveProperty('userName');
    expect(JSON.stringify(analyticsMocks.trackCouponRedeemed.mock.calls)).not.toContain('Ana');

    fireEvent.click(screen.getByRole('link', { name: 'Crie um vale de volta' }));
    expect(openSpy).not.toHaveBeenCalled();
    expect(analyticsMocks.trackReturnCouponClick).toHaveBeenCalledTimes(1);
    expect(analyticsMocks.trackReturnCouponClick).toHaveBeenCalledWith({
      platform: 'ios',
      destination: 'baixar',
    });
    const clickSerialized = JSON.stringify(analyticsMocks.trackReturnCouponClick.mock.calls);
    expect(clickSerialized).not.toContain('coupon-1');
    expect(clickSerialized).not.toContain('Ana');
  });

  it('shows the return-coupon card and logs the click on Android', async () => {
    mockNavigator(ANDROID_UA);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    await redeemPremiumCoupon();

    expectReturnCouponCard('android');

    fireEvent.click(screen.getByRole('link', { name: 'Crie um vale de volta' }));
    expect(openSpy).not.toHaveBeenCalled();
    expect(analyticsMocks.trackReturnCouponClick).toHaveBeenCalledWith({
      platform: 'android',
      destination: 'baixar',
    });
  });

  it('shows the return-coupon card and logs the click on desktop', async () => {
    mockNavigator(DESKTOP_UA);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    await redeemPremiumCoupon();

    expectReturnCouponCard('desktop');

    fireEvent.click(screen.getByRole('link', { name: 'Crie um vale de volta' }));
    expect(openSpy).not.toHaveBeenCalled();
    expect(analyticsMocks.trackReturnCouponClick).toHaveBeenCalledWith({
      platform: 'desktop',
      destination: 'baixar',
    });
  });

  it('does not fire return_coupon_viewed before the success state', async () => {
    firestoreMocks.getDoc.mockResolvedValue(couponSnapshot());

    renderRedeem('/redeem/coupon-1');

    expect(await screen.findByRole('heading', { name: 'Resgatar Cupom' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Crie um vale de volta' })).not.toBeInTheDocument();
    expect(analyticsMocks.trackReturnCouponViewed).not.toHaveBeenCalled();
  });

  it('fires return_coupon_viewed once when the success card is shown', async () => {
    mockNavigator(DESKTOP_UA);
    await redeemPremiumCoupon();

    expect(screen.getByRole('heading', { name: 'Crie um vale de volta' })).toBeInTheDocument();
    expect(analyticsMocks.trackReturnCouponViewed).toHaveBeenCalledTimes(1);
    expect(analyticsMocks.trackReturnCouponViewed).toHaveBeenCalledWith({ platform: 'desktop' });
  });
});
