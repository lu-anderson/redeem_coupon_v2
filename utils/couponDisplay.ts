import { couponCategories } from '../constants/coupons';
import { PREMIUM_TEXTS } from '../constants/premiumTexts';
import { Coupon } from '../types';

const LEGACY_CATEGORY_COLORS: Record<string, string> = {
  carinho: '#FFB3BA',
  romance: '#FFFFBA',
  aventura: '#FFDFBA',
  diversao: '#BAFFC9',
  surpresa: '#BAE1FF',
  'noite-livre': '#E2E8F0',
};

const DEFAULT_COLOR = '#F3F4F6';

/** Previous Grandes Momentos category names, so already-sent coupons still match the catalog. */
const CATEGORY_ALIASES: Record<string, string> = {
  'Grandes Momentos': 'Grandes Momentos (Premium)',
  'Experiências Premium': 'Grandes Momentos (Premium)',
};

/** Previous photo coupon name, so already-sent coupons still match the template. */
const TEMPLATE_NAME_ALIASES: Record<string, string> = {
  'Sessão de Fotos do Casal': 'Dia de Fotos Juntos',
};

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function coerceDate(value: unknown): Date | null {
  if (value == null || value === '') return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'object' && 'toDate' in value) {
    const toDate = (value as { toDate?: unknown }).toDate;
    if (typeof toDate === 'function') {
      const converted = toDate.call(value);
      if (converted instanceof Date && !Number.isNaN(converted.getTime())) {
        return converted;
      }
    }
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

/** Null, empty, and unparseable values render as "Sem validade" (never "Invalid Date"). */
export function formatExpirationDate(expirationDate: unknown): string {
  const date = coerceDate(expirationDate);
  if (!date) return 'Sem validade';
  return date.toLocaleDateString('pt-BR');
}

/** Blank observations are treated as absent so the card does not render an empty box. */
export function normalizeObservations(observations: unknown): string | undefined {
  return nonEmptyString(observations);
}

export interface CouponVisuals {
  color: string;
  /** String icon when the coupon, template, or category provides one. */
  icon?: string;
  rarity?: string;
  observations?: string;
  expirationLabel: string;
  categoryLabel: string;
}

/**
 * Resolves display fields for the current coupon schema, including
 * expirationDate: null, observations: "", a missing color, and category
 * labels such as "Picante +18 (Premium)" that are not legacy slugs.
 */
export function resolveCouponVisuals(
  coupon: Pick<
    Coupon,
    'name' | 'category' | 'color' | 'icon' | 'rarity' | 'observations' | 'expirationDate'
  >,
): CouponVisuals {
  const aliasedName = TEMPLATE_NAME_ALIASES[coupon.name];
  const template = couponCategories
    .flatMap((category) =>
      category.cupons.map((item) => ({
        name: item.nome,
        premiumName: item.premiumName,
        rarity: item.raridade,
        icon: item.icone,
        categoryColor: category.cor,
        categoryIcon: category.icone,
      })),
    )
    .find(
      (item) =>
        item.name === coupon.name ||
        item.premiumName === coupon.name ||
        (aliasedName !== undefined && item.premiumName === aliasedName),
    );

  const catalogCategory = CATEGORY_ALIASES[String(coupon.category)] ?? coupon.category;
  const categoryMatch = couponCategories.find(
    (category) => category.nome === coupon.category || category.nome === catalogCategory,
  );
  const legacyColor = LEGACY_CATEGORY_COLORS[String(coupon.category)] ?? DEFAULT_COLOR;

  const color =
    nonEmptyString(coupon.color) ||
    nonEmptyString(template?.categoryColor) ||
    nonEmptyString(categoryMatch?.cor) ||
    legacyColor;

  const icon =
    nonEmptyString(coupon.icon) ||
    nonEmptyString(template?.icon) ||
    nonEmptyString(template?.categoryIcon) ||
    nonEmptyString(categoryMatch?.icone);

  const rarity = nonEmptyString(coupon.rarity) || nonEmptyString(template?.rarity);

  return {
    color,
    icon,
    rarity,
    observations: normalizeObservations(coupon.observations),
    expirationLabel: formatExpirationDate(coupon.expirationDate),
    categoryLabel: nonEmptyString(coupon.category) || 'Cupom',
  };
}

export function availableQuantity(quantity: unknown): number {
  return typeof quantity === 'number' && Number.isFinite(quantity) ? quantity : 0;
}

export interface CouponTexts {
  /** Name to show; the unmasked premium name for Picante (18+) and Grandes Momentos coupons. */
  name: string;
  /** Premium description, only for Picante (18+) and Grandes Momentos coupons. */
  description?: string;
}

/**
 * Picante (18+) and Grandes Momentos coupons store the masked template name
 * ("Pedido ******** Específico", "D** In***o Pl*****o por Mim"). The redeem
 * page shows `premiumName`/`premiumDescription`: the coupon document's own
 * fields first, then the bundled seed keyed by the stored name. Already-sent
 * coupons may still store the old real name, which is shown as-is. Other
 * coupons show their stored name.
 */
export function resolveCouponTexts(coupon: Pick<Coupon, 'name' | 'premiumName' | 'premiumDescription'>): CouponTexts {
  const seed = PREMIUM_TEXTS[coupon.name];
  const name = nonEmptyString(coupon.premiumName) || nonEmptyString(seed?.name) || coupon.name;
  const description = nonEmptyString(coupon.premiumDescription) || nonEmptyString(seed?.description);
  return description ? { name, description } : { name };
}
