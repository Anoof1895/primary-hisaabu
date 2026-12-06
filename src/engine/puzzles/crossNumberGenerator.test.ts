import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import type { DifficultyTier } from '../types';
import {
  generateCrossNumberPuzzle,
  verifyCrossNumberIntersections,
} from './crossNumberGenerator';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];

describe('crossNumberGenerator — Interlocking Self-Checking Math Crosswords', () => {
  it('guarantees identical digits at every Across × Down intersection across all 24 units × 3 tiers', () => {
    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        const puzzle = generateCrossNumberPuzzle({
          unitId: unit.id,
          tier,
          seed: 'MV-4K9P',
        });

        expect(puzzle.rows).toBe(tier === 'support' ? 6 : tier === 'core' ? 7 : 9);
        expect(puzzle.cols).toBe(puzzle.rows);
        expect(puzzle.acrossClues.length).toBeGreaterThanOrEqual(5);
        expect(puzzle.downClues.length).toBeGreaterThanOrEqual(5);

        const check = verifyCrossNumberIntersections(puzzle);
        expect(check.valid, `${unit.id} ${tier}: ${check.reason}`).toBe(true);
        expect(check.intersectionCount).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('is strictly deterministic for identical seeds', () => {
    const a = generateCrossNumberPuzzle({ unitId: 'G5-U5', tier: 'core', seed: 'MV-8Z2Q' });
    const b = generateCrossNumberPuzzle({ unitId: 'G5-U5', tier: 'core', seed: 'MV-8Z2Q' });
    expect(a).toEqual(b);
  });
});
