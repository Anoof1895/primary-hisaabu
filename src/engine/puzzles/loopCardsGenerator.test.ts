import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import type { DifficultyTier } from '../types';
import {
  generateLoopCardsDeck,
  verifyLoopCardsCycle,
  type LoopCardCount,
} from './loopCardsGenerator';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly LoopCardCount[] = [16, 24];

describe('loopCardsGenerator — Verified Single-Cycle Class Loop Decks', () => {
  it('forms a single closed Hamiltonian cycle of length 16 and 24 with 0 duplicate answers across all 24 units × 3 tiers', () => {
    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        for (const cardCount of COUNTS) {
          const deck = generateLoopCardsDeck({
            unitId: unit.id,
            tier,
            cardCount,
            seed: 'MV-4K9P',
          });

          const check = verifyLoopCardsCycle(deck);
          expect(
            check.valid,
            `${unit.id} ${tier} (${cardCount} cards): ${check.reason}`,
          ).toBe(true);
          expect(check.cycleLength).toBe(cardCount);
          expect(deck.studentPages).toHaveLength(cardCount / 8);

          // Verify student cards are scrambled relative to master sequence
          const studentSeq = deck.studentPages.flat().map((c) => c.sequenceNumber);
          const masterSeq = deck.masterSequence.map((c) => c.sequenceNumber);
          expect(studentSeq).not.toEqual(masterSeq);
          expect([...studentSeq].sort((a, b) => a - b)).toEqual(masterSeq);
        }
      }
    }
  });
});
