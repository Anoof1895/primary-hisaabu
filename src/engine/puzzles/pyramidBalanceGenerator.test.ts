import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import type { DifficultyTier } from '../types';
import {
  generatePyramidBalanceSheet,
  solvePyramidStepByStep,
} from './pyramidBalanceGenerator';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];

describe('pyramidBalanceGenerator — Verified Unique Number Pyramids & Balance Scales', () => {
  it('generates step-by-step uniquely solvable pyramids (forward & backward) and exact balances across all 24 units × 3 tiers', () => {
    const seenModes = new Set<string>();

    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        const sheet = generatePyramidBalanceSheet({
          unitId: unit.id,
          tier,
          seed: 'MV-4K9P',
        });

        seenModes.add(sheet.numberMode);
        expect(sheet.pyramids.length).toBeGreaterThanOrEqual(2);
        expect(sheet.balances).toHaveLength(2);

        for (const pyr of sheet.pyramids) {
          expect(pyr.verifiedUniqueSolvable).toBe(true);

          // Confirm brick sum rule holds across the entire pyramid
          for (let r = 0; r < pyr.rows - 1; r++) {
            for (let c = 0; c <= r; c++) {
              expect(pyr.rawValues[r][c]).toBe(
                pyr.rawValues[r + 1][c] + pyr.rawValues[r + 1][c + 1],
              );
            }
          }

          // Confirm independent step-by-step solver recovers every brick using both forward & backward reasoning
          const check = solvePyramidStepByStep(pyr.rawValues, pyr.givenMask);
          expect(check.solved, `${unit.id} ${tier} ${pyr.id}`).toBe(true);
          expect(check.forwardSteps).toBeGreaterThanOrEqual(1);
          expect(check.backwardSteps).toBeGreaterThanOrEqual(1);
        }

        for (const bal of sheet.balances) {
          expect(bal.leftItemCount).toBeGreaterThan(bal.rightItemCount);
          const leftTotal = bal.leftItemCount * bal.solutionValue + bal.leftWeight;
          const rightTotal = bal.rightItemCount * bal.solutionValue + bal.rightWeight;
          expect(Math.abs(leftTotal - rightTotal)).toBeLessThan(1e-6);
          expect(bal.solutionValue).toBeGreaterThan(0);
          expect(bal.workingSteps.length).toBeGreaterThanOrEqual(2);
        }
      }
    }

    // All 4 unit-adaptive number modes must be exercised across the 16 NIE units
    expect(seenModes.has('whole')).toBe(true);
    expect(seenModes.has('decimal')).toBe(true);
    expect(seenModes.has('fraction')).toBe(true);
    expect(seenModes.has('integer')).toBe(true);
  });
});
