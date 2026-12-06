import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from './curriculumUnits';
import {
  createInitialTeams,
  generateDailyBrainteasers,
  generateProjectorQuiz,
  type QuizRoundCount,
} from './projectorQuiz';
import { canonicalAnswerKey } from './puzzlePairs';
import type { DifficultyTier } from './types';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const ROUND_COUNTS: readonly QuizRoundCount[] = [8, 12];

describe('projectorQuiz engine (Phase 2B — 1-Computer Whole-Class Quiz & Brainteasers)', () => {
  it('produces valid, deterministic 8-round and 12-round quizzes with unique answers across ALL 24 NIE Units × 3 tiers', () => {
    expect(CURRICULUM_UNITS).toHaveLength(24);
    for (const unit of CURRICULUM_UNITS) {
      for (const tier of TIERS) {
        for (const roundCount of ROUND_COUNTS) {
          const q1 = generateProjectorQuiz({
            unitId: unit.id,
            tier,
            roundCount,
            seed: 'MV-4K9P',
          });
          const q2 = generateProjectorQuiz({
            unitId: unit.id,
            tier,
            roundCount,
            seed: 'MV-4K9P',
          });

          // Strict determinism
          expect(q1).toEqual(q2);
          expect(q1.rounds).toHaveLength(roundCount);
          expect(q1.grade).toBe(unit.grade);

          // 100% outcome coverage for the chosen NIE unit
          const coveredCodes = new Set(
            q1.indicatorCoverage.map((item) => item.outcomeCode),
          );
          for (const code of unit.outcomeCodes) {
            expect(
              coveredCodes.has(code),
              `${unit.id} (${tier}, ${roundCount}r) must cover ${code}`,
            ).toBe(true);
          }

          // Zero duplicate answers across Visual Challenge, Mental Sprint, Progressive Riddle & Cryptarithm rounds
          const seenRoundAns = new Set<string>();
          for (const r of q1.rounds) {
            const rawAns =
              r.kind === 'visual-challenge' || r.kind === 'mental-sprint'
                ? r.answer
                : r.kind === 'progressive-riddle'
                  ? r.riddle.answer
                  : r.kind === 'cryptarithm'
                    ? r.cryptarithm.answer
                    : null;
            if (rawAns !== null) {
              const key = canonicalAnswerKey(rawAns);
              expect(
                seenRoundAns.has(key),
                `Duplicate answer "${rawAns}" in ${unit.id} (${tier}, ${roundCount}r)`,
              ).toBe(false);
              seenRoundAns.add(key);
            }
          }

          // Must include Odd One Out, Progressive Riddle, and verified Cryptarithm
          const oddRounds = q1.rounds.filter((r) => r.kind === 'odd-one-out');
          const riddleRounds = q1.rounds.filter(
            (r) => r.kind === 'progressive-riddle',
          );
          const cryptRounds = q1.rounds.filter((r) => r.kind === 'cryptarithm');

          expect(oddRounds.length).toBeGreaterThanOrEqual(
            roundCount === 12 ? 2 : 1,
          );
          expect(riddleRounds.length).toBeGreaterThanOrEqual(
            roundCount === 12 ? 2 : 1,
          );
          expect(cryptRounds).toHaveLength(1);

          // Validate Odd One Out structure (4 unique cards, exactly 1 impostor)
          for (const r of oddRounds) {
            if (r.kind === 'odd-one-out') {
              expect(r.oddOneOut.cards).toHaveLength(4);
              expect(new Set(r.oddOneOut.cards.map((c) => c.text)).size).toBe(4);
              const impostors = r.oddOneOut.cards.filter((c) => c.isImpostor);
              expect(impostors).toHaveLength(1);
              expect(r.oddOneOut.cards[r.oddOneOut.impostorIndex].isImpostor).toBe(
                true,
              );
              expect(r.oddOneOut.ruleSummary.length).toBeGreaterThan(8);
              expect(r.oddOneOut.impostorReason.length).toBeGreaterThan(8);
            }
          }

          // Validate Progressive-Clue Riddle structure (3 clues, 3-2-1 pts)
          for (const r of riddleRounds) {
            if (r.kind === 'progressive-riddle') {
              expect(r.riddle.clues).toHaveLength(3);
              expect(r.riddle.pointScale).toEqual([3, 2, 1]);
              expect(r.riddle.answer.trim().length).toBeGreaterThan(0);
              expect(r.riddle.explanation.trim().length).toBeGreaterThan(5);
            }
          }

          // Validate Cryptarithm uniqueness
          for (const r of cryptRounds) {
            if (r.kind === 'cryptarithm') {
              expect(r.cryptarithm.verifiedUniqueSolutions).toBe(1);
            }
          }
        }
      }
    }
  });

  it('includes crisp SVG visual challenges on visual-rich units (Grades 4–6)', () => {
    const visualUnits = [
      'G4-U3',
      'G4-U5',
      'G4-U6',
      'G5-U3',
      'G5-U5',
      'G5-U6',
      'G6-U2',
      'G6-U6',
      'G6-U7',
      'G6-U8',
    ] as const;
    for (const unitId of visualUnits) {
      const quiz = generateProjectorQuiz({
        unitId,
        tier: 'core',
        roundCount: 8,
        seed: 'MV-7X2Q',
      });
      const visualRounds = quiz.rounds.filter(
        (r) => r.kind === 'visual-challenge',
      );
      expect(
        visualRounds.length,
        `${unitId} should include SVG visual rounds`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it('generates all 5 Daily Brainteaser starter boards with unique KenKen & Pyramid/Balance across all 24 NIE Units', () => {
    for (const unit of CURRICULUM_UNITS) {
      const deck3 = generateDailyBrainteasers({
        unitId: unit.id,
        tier: 'core',
        kenkenSize: 3,
        seed: 'MV-4K9P',
      });
      expect(deck3.boards).toHaveLength(5);
      expect(deck3.boards.map((b) => b.kind)).toEqual([
        'cryptarithm',
        'progressive-riddle',
        'odd-one-out',
        'interactive-kenken',
        'interactive-pyramid-balance',
      ]);

      const kenken = deck3.boards[3];
      if (kenken.kind === 'interactive-kenken') {
        expect(kenken.puzzle.size).toBe(3);
        expect(kenken.puzzle.verifiedUniqueSolutions).toBe(1);
      }

      const pyrBal = deck3.boards[4];
      if (pyrBal.kind === 'interactive-pyramid-balance') {
        expect(pyrBal.pyramid.verifiedUniqueSolvable).toBe(true);
        expect(pyrBal.balance.solutionValue).toBeGreaterThan(0);
      }
    }

    // Also verify 4×4 KenKen uniqueness
    const deck4 = generateDailyBrainteasers({
      unitId: 'G5-U2',
      tier: 'core',
      kenkenSize: 4,
      seed: 'MV-9B5M',
    });
    const kk4 = deck4.boards[3];
    expect(kk4.kind).toBe('interactive-kenken');
    if (kk4.kind === 'interactive-kenken') {
      expect(kk4.puzzle.size).toBe(4);
      expect(kk4.puzzle.verifiedUniqueSolutions).toBe(1);
    }
  });

  it('creates Maldivian default team entries cleanly for 2, 3, and 4 teams', () => {
    expect(createInitialTeams(2).map((t) => t.name)).toEqual([
      'Team Dhoni',
      'Team Coral',
    ]);
    expect(createInitialTeams(4).map((t) => t.name)).toEqual([
      'Team Dhoni',
      'Team Coral',
      'Team Palm',
      'Team Reef',
    ]);
  });

  it('generates zero-duplicate 12-round Projector Quizzes across all 8 Grade 6 units and multiple seeds', () => {
    const g6Units = CURRICULUM_UNITS.filter((u) => u.grade === 6);
    expect(g6Units).toHaveLength(8);
    const seeds = ['MV-6Q1A', 'MV-6Q2B', 'MV-6Q3C'];

    for (const unit of g6Units) {
      for (const seed of seeds) {
        const quiz = generateProjectorQuiz({
          unitId: unit.id,
          tier: 'core',
          roundCount: 12,
          seed,
        });
        expect(quiz.grade).toBe(6);
        expect(quiz.rounds).toHaveLength(12);
        const seenAns = new Set<string>();
        for (const r of quiz.rounds) {
          const ans =
            r.kind === 'visual-challenge' || r.kind === 'mental-sprint'
              ? r.answer
              : r.kind === 'progressive-riddle'
                ? r.riddle.answer
                : r.kind === 'cryptarithm'
                  ? r.cryptarithm.answer
                  : null;
          if (ans !== null) {
            const key = canonicalAnswerKey(ans);
            expect(
              seenAns.has(key),
              `Duplicate answer "${ans}" in ${unit.id} (${seed})`,
            ).toBe(false);
            seenAns.add(key);
          }
        }
      }
    }
  });
});
