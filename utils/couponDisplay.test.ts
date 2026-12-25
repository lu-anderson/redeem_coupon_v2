import { describe, expect, it } from 'vitest';
import { resolveCouponTexts, resolveCouponVisuals } from './couponDisplay';

const MASKED_GRANDES_MOMENTOS = [
  {
    stored: 'D** In***o Pl*****o por Mim',
    name: 'Dia Inteiro Planejado por Mim',
    description: 'Me deixe surpreender você.',
  },
  {
    stored: 'Mi** S** em Casa',
    name: 'Mini Spa em Casa',
    description: 'Óleos, velas e massagem.',
  },
  {
    stored: 'Noite Te****ca',
    name: 'Noite Temática',
    description: 'Itália, Japão, México… você escolhe.',
  },
  {
    stored: 'Vi**em Cu**a',
    name: 'Viagem Curta',
    description: 'Um fim de semana só nosso.',
  },
  {
    stored: 'Dia de Fo**s Juntos',
    name: 'Dia de Fotos Juntos',
    description: 'Memórias bonitas.',
  },
  {
    stored: 'Pi******ue',
    name: 'Piquenique',
    description: 'Uma cesta cheia de gostosuras e um lugar ao ar livre.',
  },
] as const;

describe('resolveCouponTexts', () => {
  it.each(MASKED_GRANDES_MOMENTOS)(
    'maps the masked Grandes Momentos name $stored to the real name',
    ({ stored, name, description }) => {
      expect(resolveCouponTexts({ name: stored })).toEqual({ name, description });
    },
  );

  it('keeps the real name of an already-sent Grandes Momentos coupon', () => {
    expect(resolveCouponTexts({ name: 'Dia Inteiro Planejado por Mim' })).toEqual({
      name: 'Dia Inteiro Planejado por Mim',
    });
    expect(resolveCouponTexts({ name: 'Sessão de Fotos do Casal' })).toEqual({
      name: 'Sessão de Fotos do Casal',
    });
  });

  it('still maps a masked Picante name to the real premium name', () => {
    expect(resolveCouponTexts({ name: 'Pedido ******** Específico' })).toEqual({
      name: 'Fantasia à sua escolha',
      description: 'Hoje você pode pedir uma fantasia ou atitude especial, dentro do que a gente combinou.',
    });
  });
});

describe('resolveCouponVisuals', () => {
  it('matches a masked Grandes Momentos template and a previous category name', () => {
    const visuals = resolveCouponVisuals({
      name: 'D** In***o Pl*****o por Mim',
      category: 'Grandes Momentos',
    });

    expect(visuals.rarity).toBe('⭐⭐⭐⭐');
    expect(visuals.icon).toBe('🗓️✨');
    expect(visuals.color).toBe('#AA00FF');
    expect(visuals.categoryLabel).toBe('Grandes Momentos');
  });

  it('does not treat a regular coupon as a Grandes Momentos template', () => {
    const visuals = resolveCouponVisuals({
      name: 'Jantar Feito à Mão',
      category: 'Românticos & Afetivos',
    });

    expect(visuals.rarity).toBe('⭐⭐');
    expect(visuals.icon).toBe('🍝');
    expect(visuals.color).toBe('#FF6F91');
  });

  it('matches an old real Grandes Momentos name after the catalog mask', () => {
    const visuals = resolveCouponVisuals({
      name: 'Sessão de Fotos do Casal',
      category: 'Experiências Premium',
    });

    expect(visuals.rarity).toBe('⭐⭐⭐⭐');
    expect(visuals.icon).toBe('📸');
    expect(visuals.color).toBe('#AA00FF');
    expect(visuals.categoryLabel).toBe('Experiências Premium');
  });
});
