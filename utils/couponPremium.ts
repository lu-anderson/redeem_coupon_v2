import { couponCategories } from '../constants/coupons';
import { PREMIUM_TEXTS } from '../constants/premiumTexts';
import { Coupon } from '../types';

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Previous Grandes Momentos category names, kept so already-sent coupons stay premium. */
const LEGACY_PREMIUM_CATEGORIES = new Set(['Grandes Momentos', 'Experiências Premium']);

/** Previous photo coupon name, kept so already-sent coupons still match the template. */
const TEMPLATE_NAME_ALIASES: Record<string, string> = {
  'Sessão de Fotos do Casal': 'Dia de Fotos Juntos',
};

/**
 * True when the coupon is premium, without reading the redeemer name or any other PII.
 * A coupon is premium when its category name contains "Premium", its category is a
 * previous Grandes Momentos name, the matching template has `premium: true`, it
 * carries a `premiumName`, or its stored name is an entry in `PREMIUM_TEXTS`.
 */
export function isPremiumCoupon(
  coupon: Pick<Coupon, 'name' | 'category'> & Partial<Pick<Coupon, 'premiumName'>>,
): boolean {
  const category = text(coupon.category);
  if (category.includes('Premium') || LEGACY_PREMIUM_CATEGORIES.has(category)) return true;

  const name = text(coupon.name);
  if (name) {
    const aliasedName = TEMPLATE_NAME_ALIASES[name];
    const template = couponCategories
      .flatMap((entry) => entry.cupons)
      .find(
        (item) =>
          item.nome === name ||
          item.premiumName === name ||
          (aliasedName !== undefined && item.premiumName === aliasedName),
      );
    if (template?.premium === true) return true;
    if (Object.hasOwn(PREMIUM_TEXTS, name)) return true;
  }

  return text(coupon.premiumName).length > 0;
}
