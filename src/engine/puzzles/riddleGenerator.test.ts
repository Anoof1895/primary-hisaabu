import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS, getUnitsByGrade } from '../curriculumUnits';
import { canonicalAnswerKey } from '../puzzlePairs';
import type { DifficultyTier } from '../types';
import {
  generateRiddleSheet,
  verifyIconCryptarithm,
} from './riddleGenerator';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];

describe('riddleGenerator — Multi-Term Verified Unique Cryptarithms & Unit Riddles', () => {
  it('generates verified unique multi-term icon cryptarithms, 3-format letter/digit cryptarithms, and 3 unique-answer riddles for all 24 units × 3 tiers', () => {
    const seenFormats = new Set<string>();
    let sawPairedIcon = false;
    expect(CURRICULUM_UNITS).toHaveLength(24);

    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        const sheet = generateRiddleSheet({
          unitId: unit.id,
          tier,
          seed: 'MV-4K9P',
        });

        // Icon cryptarithm: 3 symbols for Support/Core, 4 symbols for Challenge
        const expectedSymbols = tier === 'challenge' ? 4 : 3;
        expect(sheet.iconCryptarithm.icons).toHaveLength(expectedSymbols);
        expect(new Set(sheet.iconCryptarithm.icons).size).toBe(expectedSymbols);
        expect(new Set(sheet.iconCryptarithm.iconValues).size).toBe(expectedSymbols);
        expect(sheet.iconCryptarithm.equations).toHaveLength(expectedSymbols);
        expect(sheet.iconCryptarithm.verifiedUniqueSolutions).toBe(1);
        expect(verifyIconCryptarithm(sheet.iconCryptarithm)).toBe(1);

        // Every equation line must have 3+ effective icon/number terms
        for (const eq of sheet.iconCryptarithm.equations) {
          const itemCount = eq.terms.reduce((sum, term) => {
            if (term.kind === 'icon') {
              if (term.count === 2) sawPairedIcon = true;
              return sum + (term.count ?? 1);
            }
            if (term.kind === 'number') return sum + 1;
            return sum;
          }, 0);
          expect(itemCount).toBeGreaterThanOrEqual(3);
        }

        // Letter/missing-digit cryptarithm strictly unique
        expect(sheet.letterCryptarithm.verifiedUniqueSolutions).toBe(1);
        expect(sheet.letterCryptarithm.steps.length).toBeGreaterThanOrEqual(2);
        seenFormats.add(sheet.letterCryptarithm.format);

        // 3 deductive riddles mapped to outcomes in the unit with 0 duplicate answers
        expect(sheet.riddles).toHaveLength(3);
        const riddleAnsKeys = new Set<string>();
        for (const riddle of sheet.riddles) {
          expect(riddle.clues.length).toBeGreaterThanOrEqual(3);
          expect(riddle.answer.length).toBeGreaterThan(0);
          expect(unit.outcomeCodes).toContain(riddle.outcomeCode);
          const key = canonicalAnswerKey(riddle.answer);
          expect(
            riddleAnsKeys.has(key),
            `Duplicate riddle answer "${riddle.answer}" in ${unit.id} (${tier})`,
          ).toBe(false);
          riddleAnsKeys.add(key);
        }
      }
    }

    // All 3 classic/missing-digit formats must appear across the curriculum sweep
    expect(seenFormats.has('letter-equation')).toBe(true);
    expect(seenFormats.has('column-subtraction')).toBe(true);
    expect(seenFormats.has('column-multiplication')).toBe(true);
    expect(sawPairedIcon).toBe(true);
  });

  it('produces verified unique Grade 6 algebra, ratio & percentage cryptarithms across all 8 Grade 6 units and multiple seeds', () => {
    const seeds = ['MV-6A1P', 'MV-6B2Q', 'MV-6C3R', 'MV-6D4S', 'MV-6E5T', 'MV-6F6U'];
    const g6Units = getUnitsByGrade(6);
    expect(g6Units).toHaveLength(8);

    let sawG6AlgebraOrRatioOrPct = false;
    for (const unit of g6Units) {
      for (const seed of seeds) {
        const sheet = generateRiddleSheet({
          unitId: unit.id,
          tier: 'core',
          seed,
        });
        expect(sheet.grade).toBe(6);
        expect(verifyIconCryptarithm(sheet.iconCryptarithm)).toBe(1);
        expect(sheet.letterCryptarithm.verifiedUniqueSolutions).toBe(1);
        if (sheet.letterCryptarithm.title.startsWith('Grade 6 ')) {
          sawG6AlgebraOrRatioOrPct = true;
        }
        const ansKeys = new Set(sheet.riddles.map((r) => canonicalAnswerKey(r.answer)));
        expect(ansKeys.size).toBe(3);
      }
    }
    expect(sawG6AlgebraOrRatioOrPct).toBe(true);
  });

  it('produces unique verified solutions across 25 diverse seeds in Challenge BODMAS & all 3 letter/digit formats', () => {
    const seeds = Array.from({ length: 25 }, (_, i) => `MV-S${i + 10}K`);
    const seenLetterVariants = new Set<string>();

    for (const seed of seeds) {
      const sheet = generateRiddleSheet({
        unitId: 'G5-U2',
        tier: 'challenge',
        seed,
      });
      expect(verifyIconCryptarithm(sheet.iconCryptarithm)).toBe(1);
      expect(sheet.letterCryptarithm.verifiedUniqueSolutions).toBe(1);

      if (sheet.letterCryptarithm.variant === 'letter-equation' && sheet.letterCryptarithm.letterPuzzle) {
        const eq = sheet.letterCryptarithm.letterPuzzle.equation;
        if (eq.startsWith('AB + BA')) seenLetterVariants.add('ab-ba');
        else if (eq.startsWith('AA + B')) seenLetterVariants.add('aa-b');
        else if (eq.startsWith('AB + AB')) seenLetterVariants.add('ab-ab-c');
      }
    }

    expect(seenLetterVariants.size).toBeGreaterThanOrEqual(2);
  });
});
