import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { compareFractions, gcd } from '../fractions';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf414Generator } from './NAF414';
import { naf415Generator } from './NAF415';
import { naf416Generator } from './NAF416';
import { naf417Generator } from './NAF417';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const FLOAT_GLITCH_RE = /\.\d{5,}/;

const OUTCOMES = syllabusData as SyllabusOutcome[];

const GENERATORS: ReadonlyArray<{ code: string; mod: GeneratorModule }> = [
  { code: 'NAF414', mod: naf414Generator },
  { code: 'NAF415', mod: naf415Generator },
  { code: 'NAF416', mod: naf416Generator },
  { code: 'NAF417', mod: naf417Generator },
];

function getOutcome(code: string): SyllabusOutcome {
  const found = OUTCOMES.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Missing syllabus outcome ${code}`);
  }
  return found;
}

function makeConfig(
  outcomeCode: string,
  tier: DifficultyTier,
  questionCount: QuestionCount,
  seed: string,
): WorksheetConfig {
  return {
    outcomeCode,
    tier,
    questionCount,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Aminiya School',
  };
}

describe('Wave 3 Grade 4 Fractions generators (NAF414–NAF417)', () => {
  describe('Shared invariants: determinism, distinctness, counts, zero duplicates, zero float glitches', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code}: deterministic across identical seeds and distinct across different seeds (all 3 tiers)`, () => {
        const outcome = getOutcome(code);
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');

        for (const tier of TIERS) {
          const cfgA = makeConfig(code, tier, 10, 'MV-4K9P');
          const wsA1 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          const wsA2 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(wsA1).toEqual(wsA2);

          const cfgB = makeConfig(code, tier, 10, 'MV-8Z3Q');
          const wsB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
          const promptsA = wsA1.questions.map((q) => q.prompt);
          const promptsB = wsB.questions.map((q) => q.prompt);
          expect(promptsA).not.toEqual(promptsB);
        }
      });

      it(`${code}: exact question counts (4, 6, 8, 10), zero duplicate prompts, complete metadata, zero float glitches`, () => {
        const outcome = getOutcome(code);

        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const cfg = makeConfig(code, tier, count, `MV-${tier.slice(0, 2).toUpperCase()}${count}X`);
            const ws = mod.generate(cfg, outcome, createRng(cfg.seed));

            expect(ws.layout).toBe('two-column');
            expect(ws.questions).toHaveLength(count);
            expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(2);

            const promptSet = new Set<string>();
            for (let idx = 0; idx < ws.questions.length; idx++) {
              const q = ws.questions[idx];
              expect(q.number).toBe(idx + 1);
              expect(q.prompt.trim().length).toBeGreaterThan(0);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.workingSteps && q.workingSteps.length).toBeGreaterThan(0);
              expect(q.marks && q.marks >= 1).toBe(true);
              expect(q.answerLines && q.answerLines >= 1).toBe(true);

              expect(promptSet.has(q.prompt)).toBe(false);
              promptSet.add(q.prompt);

              // Zero floating-point glitches anywhere in text or visuals
              expect(q.prompt).not.toMatch(FLOAT_GLITCH_RE);
              expect(q.answer).not.toMatch(FLOAT_GLITCH_RE);
              for (const step of q.workingSteps ?? []) {
                expect(step).not.toMatch(FLOAT_GLITCH_RE);
              }
              if (q.visual) {
                expect(JSON.stringify(q.visual)).not.toMatch(FLOAT_GLITCH_RE);
              }
            }
          }
        }
      });
    }
  });

  describe('NAF414 mathematical correctness (Equivalent Fractions, denominators 2..12)', () => {
    it('strictly uses denominators in 2..12 across all tiers, seeds, and fraction-bar visuals', () => {
      const outcome = getOutcome('NAF414');
      let sawHideLabelBar = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-2A3B', 'MV-7C8D', 'MV-9E4F']) {
          const cfg = makeConfig('NAF414', tier, 10, seed);
          const ws = naf414Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            if (q.visual?.type === 'fraction-bar') {
              for (const bar of q.visual.bars) {
                expect(bar.denominator).toBeGreaterThanOrEqual(2);
                expect(bar.denominator).toBeLessThanOrEqual(12);
                if (bar.hideLabel) sawHideLabelBar = true;
              }
            }

            // Check every numeric fraction token a/b in prompt and answer
            const texts = [q.prompt, q.answer];
            for (const text of texts) {
              const matches = text.matchAll(/\b(\d+)\/(\d+)\b/g);
              for (const m of matches) {
                const den = Number(m[2]);
                expect(den).toBeGreaterThanOrEqual(2);
                expect(den).toBeLessThanOrEqual(12);
              }
            }
          }
        }
      }

      expect(sawHideLabelBar).toBe(true);
    });
  });

  describe('NAF415 mathematical correctness (Comparing Unit & Like Fractions)', () => {
    it('verifies all <, >, = inequalities mathematically and uses integer number-line ticks with tickLabels', () => {
      const outcome = getOutcome('NAF415');
      let sawStackedBar = false;
      let sawNumberLineWithLabels = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-3H5J', 'MV-6K8M', 'MV-9P2R']) {
          const cfg = makeConfig('NAF415', tier, 10, seed);
          const ws = naf415Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            if (q.visual?.type === 'fraction-bar' && q.visual.bars.length >= 2) {
              sawStackedBar = true;
            }
            if (q.visual?.type === 'number-line') {
              expect(Number.isInteger(q.visual.min)).toBe(true);
              expect(Number.isInteger(q.visual.max)).toBe(true);
              expect(Number.isInteger(q.visual.step)).toBe(true);
              expect(q.visual.tickLabels).toBeDefined();
              for (const marker of q.visual.markers ?? []) {
                expect(Number.isInteger(marker.value)).toBe(true);
              }
              sawNumberLineWithLabels = true;
            }

            // Verify pairwise fraction comparisons in answers
            const cmpMatches = q.answer.matchAll(
              /\b(\d+)\/(\d+)\s*([<>=])\s*(\d+)\/(\d+)\b/g,
            );
            for (const m of cmpMatches) {
              const lhs = { num: Number(m[1]), den: Number(m[2]) };
              const sym = m[3];
              const rhs = { num: Number(m[4]), den: Number(m[5]) };
              const actual = compareFractions(lhs, rhs);
              if (sym === '<') expect(actual).toBe(-1);
              if (sym === '>') expect(actual).toBe(1);
              if (sym === '=') expect(actual).toBe(0);
            }
          }
        }
      }

      expect(sawStackedBar).toBe(true);
      expect(sawNumberLineWithLabels).toBe(true);
    });
  });

  describe('NAF416 mathematical correctness (Add/Subtract Like Fractions & Mixed Numbers)', () => {
    it('always simplifies every fraction in final answers (gcd === 1) and includes two-shade fraction bars', () => {
      const outcome = getOutcome('NAF416');
      let sawTwoShadeBar = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-2T4V', 'MV-5W7X', 'MV-8Y3Z']) {
          const cfg = makeConfig('NAF416', tier, 10, seed);
          const ws = naf416Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            if (q.visual?.type === 'fraction-bar') {
              if (q.visual.bars.some((b) => (b.secondShaded ?? 0) > 0)) {
                sawTwoShadeBar = true;
              }
            }

            // Every fraction in q.answer must be reduced to lowest terms (gcd === 1, num < den)
            const fracMatches = q.answer.matchAll(/\b(\d+)\/(\d+)\b/g);
            for (const m of fracMatches) {
              const num = Number(m[1]);
              const den = Number(m[2]);
              expect(den).toBeGreaterThan(1);
              expect(num).toBeGreaterThan(0);
              expect(num).toBeLessThan(den);
              expect(gcd(num, den)).toBe(1);
            }
          }
        }
      }

      expect(sawTwoShadeBar).toBe(true);
    });
  });

  describe('NAF417 mathematical correctness (Fractions of a Quantity)', () => {
    it('guarantees exact whole-number quotients, uses totalBracketLabel, and covers Challenge remainder & find-the-whole', () => {
      const outcome = getOutcome('NAF417');
      let sawTotalBracket = false;
      let sawUnknownTotalBracket = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-4N6P', 'MV-7Q9R', 'MV-2S5T']) {
          const cfg = makeConfig('NAF417', tier, 10, seed);
          const ws = naf417Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            if (q.visual?.type === 'fraction-bar' && q.visual.totalBracketLabel) {
              sawTotalBracket = true;
              if (q.visual.totalBracketLabel === '?') {
                sawUnknownTotalBracket = true;
              }
            }

            // Answers must never contain decimal points (always exact whole numbers)
            expect(q.answer).not.toMatch(/\d+\.\d+/);

            // Check every explicit "a/b of [MVR ]N" pattern in prompts for exact divisibility
            const ofMatches = q.prompt.matchAll(
              /\b(\d+)\/(\d+)\s+of\s+(?:MVR\s+)?(\d+)\b/g,
            );
            for (const m of ofMatches) {
              const den = Number(m[2]);
              const total = Number(m[3]);
              expect(total % den).toBe(0);
            }
          }
        }
      }

      expect(sawTotalBracket).toBe(true);
      expect(sawUnknownTotalBracket).toBe(true);
    });
  });
});
