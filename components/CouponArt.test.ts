import { describe, expect, it } from 'vitest';
import { artKeyFor } from './CouponArt';

const GRANDES_MOMENTOS_ART = [
  {
    masked: 'D** In***o Pl*****o por Mim',
    real: 'Dia Inteiro Planejado por Mim',
    art: 'calendar-star',
  },
  { masked: 'Mi** S** em Casa', real: 'Mini Spa em Casa', art: 'spa' },
  { masked: 'Pi******ue', real: 'Piquenique', art: 'picnic' },
  { masked: 'Dia de Fo**s Juntos', real: 'Dia de Fotos Juntos', art: 'camera' },
  { masked: 'Noite Te****ca', real: 'Noite Temática', art: 'themed-table' },
  { masked: 'Vi**em Cu**a', real: 'Viagem Curta', art: 'luggage' },
] as const;

describe('artKeyFor Grandes Momentos', () => {
  it.each(GRANDES_MOMENTOS_ART)(
    'resolves art for the masked name $masked and the real name $real',
    ({ masked, real, art }) => {
      expect(artKeyFor(masked, 'Grandes Momentos (Premium)')).toBe(art);
      expect(artKeyFor(real, 'Grandes Momentos')).toBe(art);
    },
  );

  it('keeps art for the previous photo coupon name', () => {
    expect(artKeyFor('Sessão de Fotos do Casal', 'Experiências Premium')).toBe('camera');
  });

  it('falls back to sparkles for previous and current Grandes Momentos categories', () => {
    expect(artKeyFor('Novo template', 'Grandes Momentos')).toBe('luc:sparkles');
    expect(artKeyFor('Novo template', 'Grandes Momentos (Premium)')).toBe('luc:sparkles');
    expect(artKeyFor('Novo template', 'Experiências Premium')).toBe('luc:sparkles');
  });
});
