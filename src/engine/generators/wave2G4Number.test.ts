import { describe, expect, it, vi } from 'vitest';
import { getOutcomeByCode } from '../../data/syllabus';
import { toArabicIndic } from '../dhivehi';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  WorksheetConfig,
} from '../types';
import {
  nan405Generator,
  roundHalfUp,
  roundingBounds,
  type RoundingPlace,
} from './NAN405';
import {
  fromArabicIndic,
  isValidNan406Number,
  nan406Generator,
} from './NAN406';
import {
  fromRoman,
  nan407Generator,
  ROMAN_NUMERALS_1_TO_12,
  toRoman,
} from './NAN407';
import {
  generateArithmeticSequence,
  nan408Generator,
  sortIntegers,
} from './NAN408';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7H4Q', 'MV-2B9X', 'MV-9R2T'] as const;

const GENERATORS: readonly GeneratorModule[] = [
  nan405Generator,
  nan406Generator,
  nan407Generator,
  nan408Generator,
];

function makeConfig(
  outcomeCode: string,
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode,
    tier: 'core',
    questionCount: 10,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Iskandhar School',
    ...overrides,
  };
}

describe('Wave 2 Grade 4 Number Concept generators — shared contracts', () => {
  it('are strictly deterministic, seed-sensitive, and never call Math.random()', () => {
    const randomSpy = vi.spyOn(Math, 'random');

    for (const gen of GENERATORS) {
      const outcome = getOutcomeByCode(gen.outcomeCode)!;
      expect(outcome).toBeDefined();
      expect(gen.defaultLayout).toBe('two-column');

      for (const tier of TIERS) {
        const cfg1 = makeConfig(gen.outcomeCode, {
          tier,
          questionCount: 10,
          seed: 'MV-7H4Q',
        });
        const ws1 = gen.generate(cfg1, outcome, createRng(cfg1.seed));
        const ws2 = gen.generate(
          { ...cfg1, seed: 'mv-7h4q' },
          outcome,
          createRng('mv-7h4q'),
        );
        const ws3 = gen.generate(
          { ...cfg1, seed: 'MV-2B9X' },
          outcome,
          createRng('MV-2B9X'),
        );

        expect(ws1.questions).toEqual(ws2.questions);
        expect(ws1.questions).not.toEqual(ws3.questions);
      }
    }

    expect(randomSpy).not.toHaveBeenCalled();
    randomSpy.mockRestore();
  });

  it('guarantee zero duplicate prompts and compact A4 metadata across all tiers, counts & seeds', () => {
    for (const gen of GENERATORS) {
      const outcome = getOutcomeByCode(gen.outcomeCode)!;

      for (const tier of TIERS) {
        for (const questionCount of COUNTS) {
          for (const seed of SEEDS) {
            const cfg = makeConfig(gen.outcomeCode, {
              tier,
              questionCount,
              seed,
            });
            const ws = gen.generate(cfg, outcome, createRng(seed));

            expect(ws.layout).toBe('two-column');
            expect(ws.questions).toHaveLength(questionCount);
            expect(ws.mpsPrompts).toHaveLength(3);

            const prompts = new Set<string>();
            ws.questions.forEach((q, idx) => {
              expect(q.number).toBe(idx + 1);
              expect(q.id).toBe(`${gen.outcomeCode.toLowerCase()}-q${idx + 1}`);
              expect(q.prompt.length).toBeGreaterThan(15);
              expect(q.answer.length).toBeGreaterThan(0);
              expect(q.answerLines).toBeGreaterThanOrEqual(1);
              expect(q.answerLines).toBeLessThanOrEqual(2);
              expect(q.workingSteps?.length ?? 0).toBeGreaterThanOrEqual(1);
              expect(q.marks).toBeGreaterThanOrEqual(1);

              expect(prompts.has(q.prompt)).toBe(false);
              prompts.add(q.prompt);
            });
          }
        }
      }
    }
  });
});

describe('NAN405 — Estimation & Rounding math verification', () => {
  it('computes exact half-up rounding including NIE p. 29 example, midpoints, and rollovers', () => {
    // NIE p. 29 official example
    expect(roundHalfUp(646_289, 100_000)).toBe(600_000);
    expect(roundHalfUp(646_289, 10_000)).toBe(650_000);
    expect(roundHalfUp(646_289, 1_000)).toBe(646_000);
    expect(roundHalfUp(646_289, 100)).toBe(646_300);
    expect(roundHalfUp(646_289, 10)).toBe(646_290);

    // Exact midpoint half-up cases
    expect(roundHalfUp(4_500, 1_000)).toBe(5_000);
    expect(roundHalfUp(4_499, 1_000)).toBe(4_000);
    expect(roundHalfUp(25_000, 10_000)).toBe(30_000);
    expect(roundHalfUp(350_000, 100_000)).toBe(400_000);
    expect(roundHalfUp(1_250, 100)).toBe(1_300);
    expect(roundHalfUp(1_245, 10)).toBe(1_250);

    // Rollover across 9s
    expect(roundHalfUp(399_640, 1_000)).toBe(400_000);
    expect(roundHalfUp(596_420, 10_000)).toBe(600_000);
    expect(roundHalfUp(999_500, 1_000)).toBe(1_000_000);
  });

  it('computes exact reverse-rounding bounds for every supported place', () => {
    const cases: Array<[number, RoundingPlace]> = [
      [4_000, 1_000],
      [25_000, 1_000],
      [60_000, 10_000],
      [500_000, 100_000],
      [1_300, 100],
      [240, 10],
    ];

    for (const [target, place] of cases) {
      const { smallest, largest } = roundingBounds(target, place);
      expect(roundHalfUp(smallest, place)).toBe(target);
      expect(roundHalfUp(smallest - 1, place)).toBe(target - place);
      expect(roundHalfUp(largest, place)).toBe(target);
      expect(roundHalfUp(largest + 1, place)).toBe(target + place);
    }
  });

  it('includes number-line visuals on Support and mathematically valid answers across tiers', () => {
    const outcome = getOutcomeByCode('NAN405')!;

    for (const tier of TIERS) {
      const ws = nan405Generator.generate(
        makeConfig('NAN405', { tier, questionCount: 10, seed: 'MV-5K8N' }),
        outcome,
        createRng('MV-5K8N'),
      );

      const nlQuestions = ws.questions.filter(
        (q) => q.visual?.type === 'number-line',
      );
      if (tier === 'support') {
        expect(nlQuestions.length).toBeGreaterThanOrEqual(2);
      }
      for (const q of nlQuestions) {
        if (q.visual?.type === 'number-line') {
          expect(q.visual.min).toBeLessThan(q.visual.max);
          expect(q.visual.step).toBe((q.visual.max - q.visual.min) / 2);
          for (const m of q.visual.markers ?? []) {
            expect(m.value).toBeGreaterThanOrEqual(q.visual.min);
            expect(m.value).toBeLessThanOrEqual(q.visual.max);
          }
        }
      }

      // Verify direct rounding prompts mathematically
      for (const q of ws.questions) {
        const directMatch = q.prompt.match(
          /^Round ([\d,]+) to the nearest [\w\s-]+\(([\d,]+)\)\./,
        );
        if (directMatch) {
          const n = Number(directMatch[1].replace(/,/g, ''));
          const place = Number(directMatch[2].replace(/,/g, '')) as RoundingPlace;
          expect(q.answer).toBe(roundHalfUp(n, place).toLocaleString('en-US'));
        }
      }
    }
  });
});

describe('NAN406 — Arabic-Indic Numerals (0..30) & Hijri dates verification', () => {
  it('round-trips toArabicIndic <-> fromArabicIndic strictly for all integers 0..30 (including zero)', () => {
    expect(toArabicIndic(0)).toBe('٠');
    expect(fromArabicIndic('٠')).toBe(0);
    expect(toArabicIndic(30)).toBe('٣٠');
    expect(fromArabicIndic('٣٠')).toBe(30);

    for (let n = 0; n <= 30; n++) {
      expect(isValidNan406Number(n)).toBe(true);
      const arabic = toArabicIndic(n);
      expect(/^[٠-٩]+$/.test(arabic)).toBe(true);
      expect(fromArabicIndic(arabic)).toBe(n);
    }

    expect(isValidNan406Number(-1)).toBe(false);
    expect(isValidNan406Number(31)).toBe(false);
    expect(isValidNan406Number(1.5)).toBe(false);
  });

  it('keeps every generated Arabic-Indic numeral strictly within 0..30 and includes Hijri contexts', () => {
    const outcome = getOutcomeByCode('NAN406')!;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nan406Generator.generate(
          makeConfig('NAN406', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        let hijriMentioned = false;
        for (const q of ws.questions) {
          const combined = `${q.prompt} ${q.answer}`;
          const tokens = combined.match(/[٠-٩]+/g) ?? [];
          expect(tokens.length).toBeGreaterThanOrEqual(1);
          for (const tok of tokens) {
            const val = fromArabicIndic(tok);
            expect(val).toBeGreaterThanOrEqual(0);
            expect(val).toBeLessThanOrEqual(30);
          }

          if (
            /Ramadan|Hajj|Arafah|Eid|Muharram|Shawwal|Dhul-Hijjah|Rajab|Hijri/i.test(
              q.prompt,
            )
          ) {
            hijriMentioned = true;
          }
        }
        expect(hijriMentioned).toBe(true);
      }
    }
  });
});

describe('NAN407 — Roman Numerals (1..12, NO zero) verification', () => {
  it('round-trips toRoman <-> fromRoman strictly for 1..12 and rejects zero & out-of-range values', () => {
    expect(ROMAN_NUMERALS_1_TO_12).toEqual([
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VI',
      'VII',
      'VIII',
      'IX',
      'X',
      'XI',
      'XII',
    ]);

    for (let n = 1; n <= 12; n++) {
      const r = toRoman(n);
      expect(fromRoman(r)).toBe(n);
    }

    // Zero is strictly excluded from Roman numerals
    expect(() => toRoman(0)).toThrow(RangeError);
    expect(() => toRoman(-1)).toThrow(RangeError);
    expect(() => toRoman(13)).toThrow(RangeError);
    expect(() => fromRoman('')).toThrow(RangeError);
    expect(() => fromRoman('XIII')).toThrow(RangeError);
    expect(() => fromRoman('0')).toThrow(RangeError);
  });

  it('verifies Roman numeral conversions and arithmetic in generated worksheets', () => {
    const outcome = getOutcomeByCode('NAN407')!;

    for (const tier of TIERS) {
      const ws = nan407Generator.generate(
        makeConfig('NAN407', { tier, questionCount: 10, seed: 'MV-4K9P' }),
        outcome,
        createRng('MV-4K9P'),
      );

      for (const q of ws.questions) {
        // Direct Roman -> standard conversion check
        const r2a = q.prompt.match(
          /^Write the Roman numeral ([IVX]+) as a standard number\.$/,
        );
        if (r2a) {
          expect(Number(q.answer)).toBe(fromRoman(r2a[1]));
        }

        // Direct standard -> Roman conversion check
        const a2r = q.prompt.match(
          /^Write the number (\d+) as a Roman numeral\.$/,
        );
        if (a2r) {
          const n = Number(a2r[1]);
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(12);
          expect(q.answer).toBe(toRoman(n));
        }

        // Challenge arithmetic check (result must remain in 1..12)
        const arith = q.prompt.match(
          /^Calculate ([IVX]+) ([+−]) ([IVX]+) and write your answer as a Roman numeral\.$/,
        );
        if (arith) {
          const a = fromRoman(arith[1]);
          const b = fromRoman(arith[3]);
          const expected = arith[2] === '+' ? a + b : a - b;
          expect(expected).toBeGreaterThanOrEqual(1);
          expect(expected).toBeLessThanOrEqual(12);
          expect(q.answer).toContain(toRoman(expected));
        }
      }
    }
  });
});

describe('NAN408 — Integers & Negative Numbers verification', () => {
  it('sorts integers and generates negative-crossing arithmetic sequences accurately', () => {
    expect(sortIntegers([3, -7, 0, -2, 5, -10], 'asc')).toEqual([
      -10, -7, -2, 0, 3, 5,
    ]);
    expect(sortIntegers([3, -7, 0, -2, 5, -10], 'desc')).toEqual([
      5, 3, 0, -2, -7, -10,
    ]);

    expect(generateArithmeticSequence(5, -3, 5)).toEqual([5, 2, -1, -4, -7]);
    expect(generateArithmeticSequence(-6, 4, 5)).toEqual([-6, -2, 2, 6, 10]);
  });

  it('generates valid negative-to-positive number-line visuals, ordering, and step sequences', () => {
    const outcome = getOutcomeByCode('NAN408')!;

    for (const tier of TIERS) {
      const ws = nan408Generator.generate(
        makeConfig('NAN408', { tier, questionCount: 10, seed: 'MV-4K9P' }),
        outcome,
        createRng('MV-4K9P'),
      );

      const nlQuestions = ws.questions.filter(
        (q) => q.visual?.type === 'number-line',
      );
      expect(nlQuestions.length).toBeGreaterThanOrEqual(1);

      for (const q of nlQuestions) {
        if (q.visual?.type === 'number-line') {
          expect(q.visual.min).toBeLessThan(0);
          expect(q.visual.max).toBeGreaterThan(0);
          expect(q.visual.step).toBeGreaterThan(0);
          expect(q.visual.markers?.some((m) => m.hidden)).toBe(true);
          for (const m of q.visual.markers ?? []) {
            expect(m.value).toBeGreaterThanOrEqual(q.visual.min);
            expect(m.value).toBeLessThanOrEqual(q.visual.max);
          }
        }
      }

      // Verify sequence arithmetic directly from generated prompts
      for (const q of ws.questions) {
        const seqMatch = q.prompt.match(
          /(-?\d+), (-?\d+), (-?\d+), ___, ___/,
        );
        if (seqMatch) {
          const t0 = Number(seqMatch[1]);
          const t1 = Number(seqMatch[2]);
          const t2 = Number(seqMatch[3]);
          const step = t1 - t0;
          expect(t2 - t1).toBe(step);
          const next1 = t2 + step;
          const next2 = next1 + step;
          expect(q.answer).toContain(`${next1}, ${next2}`);
        }
      }
    }
  });
});
