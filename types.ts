export type CouponCategory = 'carinho' | 'diversao' | 'surpresa' | 'romance' | 'aventura' | 'noite-livre' | string;

export interface CouponTemplate {
  nome: string;
  descricao: string;
  raridade: string;
  icone: string;
  imagem_sugerida?: string;
  premium: boolean;
  enabled: boolean;
  /** Unmasked name shown on the redeem page for Picante (18+) and Grandes Momentos. */
  premiumName?: string;
  /** Unmasked description shown on the redeem page for Picante (18+) and Grandes Momentos. */
  premiumDescription?: string;
}

export interface CategoryData {
  nome: string;
  cor: string;
  icone: string;
  cupons: CouponTemplate[];
}

export interface Coupon {
  id: string;
  userId: string;
  name: string;
  category: CouponCategory;
  quantity: number;
  originalQuantity: number;
  expirationDate?: any; // Firestore Timestamp or Date
  createdAt: any;
  isActive: boolean;
  message?: string; // Optional description
  // New fields
  rarity?: string;
  icon?: string;
  color?: string;
  observations?: string;
  /** Unmasked texts, when the coupon document carries them (Picante 18+ or Grandes Momentos). */
  premiumName?: string;
  premiumDescription?: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'coupon_used' | 'coupon_expired' | 'coupon_shared';
  title: string;
  message: string;
  couponId?: string;
  couponName?: string;
  usedBy?: string;
  createdAt: Date;
  isRead: boolean;
  sent?: boolean;
}