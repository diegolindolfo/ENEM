import { describe, expect, it } from 'vitest';
import {
  BIRD_AVATARS,
  getDefaultBirdAvatarId,
  isBirdAvatarSrc,
  parseBirdAvatarId,
  resolveAvatarSelection,
  toBirdAvatarSrc,
} from './avatars';

describe('avatars', () => {
  it('exposes 8 valid bird presets with unique ids', () => {
    expect(BIRD_AVATARS).toHaveLength(8);
    const ids = new Set(BIRD_AVATARS.map((a) => a.id));
    expect(ids.size).toBe(8);
    for (const preset of BIRD_AVATARS) {
      expect(preset.label.trim().length).toBeGreaterThan(0);
      expect(preset.bg).toMatch(/^#/);
      expect(preset.body).toMatch(/^#/);
    }
  });

  it('round-trips bird avatar src strings', () => {
    for (const preset of BIRD_AVATARS) {
      const src = toBirdAvatarSrc(preset.id);
      expect(src).toBe(`bird:${preset.id}`);
      expect(isBirdAvatarSrc(src)).toBe(true);
      expect(parseBirdAvatarId(src)).toBe(preset.id);
    }
    expect(isBirdAvatarSrc('bird:inexistente')).toBe(false);
    expect(parseBirdAvatarId('bird:inexistente')).toBeNull();
    expect(isBirdAvatarSrc('https://example.com/photo.jpg')).toBe(false);
    expect(parseBirdAvatarId(null)).toBeNull();
    expect(parseBirdAvatarId('')).toBeNull();
  });

  it('picks a deterministic bird avatar for any name seed', () => {
    const first = getDefaultBirdAvatarId('Marina Oliveira');
    const second = getDefaultBirdAvatarId('  marina oliveira  ');
    expect(first).toBe(second);
    expect(BIRD_AVATARS.some((a) => a.id === first)).toBe(true);
    expect(getDefaultBirdAvatarId(null)).toBe(getDefaultBirdAvatarId(''));
  });

  it('resolves bird, external image, and deterministic fallback correctly', () => {
    expect(resolveAvatarSelection('bird:leitor', 'Marina')).toEqual({
      kind: 'bird',
      birdId: 'leitor',
    });
    expect(resolveAvatarSelection('https://lh3.googleusercontent.com/a/foo', 'Marina')).toEqual({
      kind: 'image',
      url: 'https://lh3.googleusercontent.com/a/foo',
    });
    expect(resolveAvatarSelection('', 'Marina Oliveira')).toEqual({
      kind: 'bird',
      birdId: getDefaultBirdAvatarId('Marina Oliveira'),
    });
    expect(resolveAvatarSelection(undefined, 'Ana')).toEqual({
      kind: 'bird',
      birdId: getDefaultBirdAvatarId('Ana'),
    });
  });
});
