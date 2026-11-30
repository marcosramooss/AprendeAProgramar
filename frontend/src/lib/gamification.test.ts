import { describe, expect, it } from 'vitest';
import { computeStreak, dayKey, levelInfo, xpForLevel } from './gamification';

describe('niveles', () => {
  it('empieza en el nivel 1', () => {
    expect(levelInfo(0).level).toBe(1);
    expect(xpForLevel(1)).toBe(0);
  });

  it('sube de nivel al alcanzar el umbral', () => {
    expect(levelInfo(xpForLevel(2) - 1).level).toBe(1);
    expect(levelInfo(xpForLevel(2)).level).toBe(2);
    expect(levelInfo(xpForLevel(5) + 10).level).toBe(5);
  });

  it('calcula el progreso dentro del nivel', () => {
    const info = levelInfo(xpForLevel(2) + (xpForLevel(3) - xpForLevel(2)) / 2);
    expect(info.progress).toBeCloseTo(0.5);
  });
});

describe('racha', () => {
  const today = new Date(2026, 10, 30);
  const daysAgo = (n: number) => dayKey(new Date(2026, 10, 30 - n));

  it('cuenta días consecutivos hasta hoy', () => {
    expect(computeStreak([daysAgo(0), daysAgo(1), daysAgo(2), daysAgo(5)], today)).toBe(3);
  });

  it('mantiene la racha si la última actividad fue ayer', () => {
    expect(computeStreak([daysAgo(1), daysAgo(2)], today)).toBe(2);
  });

  it('se rompe tras un día sin actividad', () => {
    expect(computeStreak([daysAgo(2), daysAgo(3)], today)).toBe(0);
  });
});
