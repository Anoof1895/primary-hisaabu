import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import type { DifficultyTier } from '../types';
import {
  CODEBREAKER_PHRASES,
  extractDistinctLetters,
  generateCodebreakerPuzzle,
  verifyCodebreakerMapping,
} from './codebreakerGenerator';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];

describe('codebreakerGenerator — Unambiguous Secret Message Decoder', () => {
  it('contains 20+ clean uppercase phrases with valid distinct-letter counts', () => {
    expect(CODEBREAKER_PHRASES.length).toBeGreaterThanOrEqual(20);
    for (const phrase of CODEBREAKER_PHRASES) {
      expect(phrase.text).toMatch(/^[A-Z ]+$/);
      const distinct = extractDistinctLetters(phrase.text);
      expect(distinct.length).toBeGreaterThanOrEqual(7);
      expect(distinct.length).toBeLessThanOrEqual(17);
    }
  });

  it('decodes unambiguously to the exact secret phrase across all 24 NIE units × 3 tiers', () => {
    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        const puzzle = generateCodebreakerPuzzle({
          unitId: unit.id,
          tier,
          seed: 'MV-4K9P',
        });

        const check = verifyCodebreakerMapping(puzzle);
        expect(check.valid, `${unit.id} ${tier}: ${check.reason}`).toBe(true);
        expect(check.decodedText).toBe(puzzle.phrase.text);
        expect(puzzle.decoderTiles).toHaveLength(puzzle.clues.length);
      }
    }
  });

  it('verifies every curated Maldivian fact and math joke decodes cleanly', () => {
    for (const phrase of CODEBREAKER_PHRASES) {
      const puzzle = generateCodebreakerPuzzle({
        unitId: 'G4-U2',
        tier: 'core',
        seed: 'MV-4K9P',
        phraseId: phrase.id,
      });
      const check = verifyCodebreakerMapping(puzzle);
      expect(check.valid, `${phrase.id}: ${check.reason}`).toBe(true);
      expect(check.decodedText).toBe(phrase.text);
    }
  });
});
