import { describe, expect, it } from 'vitest';
import {
  PUBLIC_THEMES,
  PUBLIC_THEME_AXES,
  getPublicThemeBySlug,
  getRelatedThemes,
  slugifyTheme,
} from '../catalog';

describe('public themes catalog', () => {
  it('contains all 22 curated themes with unique URL-safe slugs', () => {
    expect(PUBLIC_THEMES).toHaveLength(22);

    const slugs = new Set<string>();
    const ids = new Set<string>();

    for (const theme of PUBLIC_THEMES) {
      expect(theme.slug).toBe(slugifyTheme(theme.title));
      expect(theme.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(slugs.has(theme.slug)).toBe(false);
      expect(ids.has(theme.id)).toBe(false);
      slugs.add(theme.slug);
      ids.add(theme.id);
    }
  });

  it('orders official themes first (newest year first) followed by unpublished themes', () => {
    const firstUnpublishedIdx = PUBLIC_THEMES.findIndex((t) => t.source === 'inedito');
    expect(firstUnpublishedIdx).toBe(7);

    const officialYears = PUBLIC_THEMES.slice(0, firstUnpublishedIdx).map((t) => t.year);
    expect(officialYears).toEqual([2025, 2024, 2023, 2022, 2021, 2020, 2016]);

    const unpublishedYears = PUBLIC_THEMES.slice(firstUnpublishedIdx).map((t) => t.year);
    for (let i = 1; i < unpublishedYears.length; i += 1) {
      expect(unpublishedYears[i - 1]).toBeGreaterThanOrEqual(unpublishedYears[i]);
    }
  });

  it('ensures every theme has non-empty prompt, motivatingTexts and axis', () => {
    expect(PUBLIC_THEME_AXES.length).toBeGreaterThanOrEqual(8);

    for (const theme of PUBLIC_THEMES) {
      expect(theme.prompt.trim().length).toBeGreaterThan(50);
      expect(theme.motivatingTexts.trim().length).toBeGreaterThan(100);
      expect(theme.motivatingTexts).toContain('TEXTO I');
      expect(PUBLIC_THEME_AXES).toContain(theme.axis);
    }
  });

  it('finds themes by slug and returns undefined for unknown slugs', () => {
    const sample = PUBLIC_THEMES[0];
    expect(getPublicThemeBySlug(sample.slug)).toEqual(sample);
    expect(getPublicThemeBySlug(sample.slug.toUpperCase())).toEqual(sample);
    expect(getPublicThemeBySlug('slug-que-nao-existe')).toBeUndefined();
    expect(getPublicThemeBySlug('')).toBeUndefined();
  });

  it('returns related themes without including the theme itself', () => {
    for (const theme of PUBLIC_THEMES) {
      const related = getRelatedThemes(theme, 3);
      expect(related).toHaveLength(3);
      expect(related.some((item) => item.id === theme.id)).toBe(false);
    }

    const sample = PUBLIC_THEMES.find((t) => t.axis === 'Saúde');
    expect(sample).toBeDefined();
    if (sample) {
      const related = getRelatedThemes(sample, 2);
      expect(related.every((item) => item.axis === 'Saúde')).toBe(true);
    }
  });

  it('slugifies accented titles deterministically', () => {
    expect(
      slugifyTheme('A democratização do acesso às bibliotecas públicas e ao livro no Brasil contemporâneo')
    ).toBe('a-democratizacao-do-acesso-as-bibliotecas-publicas-e-ao-livro-no-brasil-contemporaneo');
    expect(slugifyTheme('  Invisibilidade e registro civil: garantia de acesso!  ')).toBe(
      'invisibilidade-e-registro-civil-garantia-de-acesso'
    );
  });
});
