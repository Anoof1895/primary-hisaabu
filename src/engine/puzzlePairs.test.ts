import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from './curriculumUnits';
import { canonicalAnswerKey, generateUnitPuzzlePairs } from './puzzlePairs';
import { createRng } from './rng';
import type { DifficultyTier } from './types';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];

describe('puzzlePairs — Unique-Answer Unit Pair Engine', () => {
  it('canonicalizes equivalent numeric/fraction/MVR answers accurately', () => {
    expect(canonicalAnswerKey('1/2')).toBe(canonicalAnswerKey('2/4'));
    expect(canonicalAnswerKey('0.5')).toBe(canonicalAnswerKey('1/2'));
    expect(canonicalAnswerKey('1.50')).toBe(canonicalAnswerKey('1.5'));
    expect(canonicalAnswerKey('4,000')).toBe(canonicalAnswerKey('4000'));
    expect(canonicalAnswerKey('MVR 12.00')).toBe(canonicalAnswerKey('MVR 12'));
    expect(canonicalAnswerKey('−5')).toBe(canonicalAnswerKey('-5'));
  });

  it('produces 100% unique canonical answers and valid non-colliding distractors across all 24 units × 3 tiers', () => {
    expect(CURRICULUM_UNITS).toHaveLength(24);
    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        const rng = createRng(`TEST-${unit.id}-${tier}`);
        const pairs = generateUnitPuzzlePairs(unit.id, tier, 24, rng);

        expect(pairs, `${unit.id} ${tier}`).toHaveLength(24);

        const seenAnswerKeys = new Set<string>();
        const seenPrompts = new Set<string>();
        const coveredOutcomes = new Set<string>();

        for (const pair of pairs) {
          expect(pair.prompt.length).toBeGreaterThan(0);
          expect(pair.answer.length).toBeGreaterThan(0);
          expect(pair.indicatorId).toMatch(/^[A-Z]{3}\d{3}\.[a-z]$/);
          expect(pair.distractorAnswers.length).toBeGreaterThanOrEqual(2);

          const ansKey = canonicalAnswerKey(pair.answer);
          expect(
            seenAnswerKeys.has(ansKey),
            `Duplicate answer "${pair.answer}" in ${unit.id} (${tier})`,
          ).toBe(false);
          seenAnswerKeys.add(ansKey);

          const pKey = pair.prompt.trim().toLowerCase();
          expect(seenPrompts.has(pKey)).toBe(false);
          seenPrompts.add(pKey);

          for (const d of pair.distractorAnswers) {
            expect(canonicalAnswerKey(d)).not.toBe(ansKey);
          }
          coveredOutcomes.add(pair.outcomeCode);
        }

        // Every unit with 2+ outcomes must span multiple outcomes inside a 20-pair set
        expect(coveredOutcomes.size).toBeGreaterThanOrEqual(
          Math.min(2, unit.outcomeCodes.length),
        );
      }
    }
  });

  it('is strictly deterministic for identical seeds (Grades 4–6)', () => {
    const a = generateUnitPuzzlePairs('G4-U3', 'core', 18, createRng('MV-4K9P'));
    const b = generateUnitPuzzlePairs('G4-U3', 'core', 18, createRng('MV-4K9P'));
    expect(a).toEqual(b);

    const g6a = generateUnitPuzzlePairs('G6-U5', 'challenge', 24, createRng('MV-6X2K'));
    const g6b = generateUnitPuzzlePairs('G6-U5', 'challenge', 24, createRng('MV-6X2K'));
    expect(g6a).toEqual(g6b);
    expect(g6a.every((p) => !p.id.includes('-fb-'))).toBe(true);
  });

  it('produces 24 unique non-fallback pairs across all 8 Grade 6 units × 3 tiers × 5 seeds', () => {
    const g6Units = CURRICULUM_UNITS.filter((u) => u.grade === 6);
    expect(g6Units).toHaveLength(8);
    const seeds = ['MV-6A1K', 'MV-6B2L', 'MV-6C3M', 'MV-6D4N', 'MV-6E5P'];

    for (const unit of g6Units) {
      for (const tier of TIERS) {
        for (const seed of seeds) {
          const pairs = generateUnitPuzzlePairs(
            unit.id,
            tier,
            24,
            createRng(`${seed}-${unit.id}-${tier}`),
          );
          expect(pairs).toHaveLength(24);
          expect(
            pairs.every((p) => !p.id.includes('-fb-')),
            `${unit.id} (${tier}, ${seed}) should not require safety fallback`,
          ).toBe(true);
          const keys = new Set(pairs.map((p) => canonicalAnswerKey(p.answer)));
          expect(keys.size).toBe(24);
        }
      }
    }
  });
});
