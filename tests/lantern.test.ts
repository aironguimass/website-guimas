import { describe, expect, it } from 'vitest';
import { lanternIndex, lanternProgress } from '../src/scene/lanternState';

describe('progresso da secção lanterna', () => {
  it('mapeia o topo da secção para 0 e o fim do sticky para 1', () => {
    expect(lanternProgress(0, 3960, 900)).toBe(0);
    expect(lanternProgress(-3060, 3960, 900)).toBe(1);
    expect(lanternProgress(-1530, 3960, 900)).toBeCloseTo(0.5);
  });

  it('limita o progresso entre 0 e 1', () => {
    expect(lanternProgress(500, 3960, 900)).toBe(0);
    expect(lanternProgress(-9000, 3960, 900)).toBe(1);
  });

  it('reparte os cartões igualmente pelo progresso', () => {
    expect([0, 0.25, 0.5, 0.75, 1].map((p) => lanternIndex(p, 5))).toEqual([0, 1, 2, 3, 4]);
    expect(lanternIndex(1, 1)).toBe(0);
  });
});
