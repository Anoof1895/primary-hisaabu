import { describe, expect, it } from 'vitest';
import { toArabicIndic } from '../dhivehi';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { expandedTermsG5, nan504Generator } from './NAN504';
import { nan505Generator, roundToPlace } from './NAN505';
import { fromArabicIndic, nan506Generator } from './NAN506';
import { fromRoman, nan507Generator, toRoman } from './NAN507';
import { nan508Generator, squareNumber } from './NAN508';
import { nan509Generator, triangularNumber } from './NAN509';
import {
  isPrime,
  nan510Generator,
  primeFactorization,
  testDivisibility,
} from './NAN510';

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];

const GENERATORS: readonly GeneratorModule[] = [
  nan504Generator,
  nan505Generator,
  nan506Generator,
  nan507Generator,
  nan508Generator,
  nan509Generator,
  nan510Generator,
];

function makeOutcome(code: string): SyllabusOutcome {
  return {
    code,
    grade: 5,
    strandId: 'NA',
    strandName: 'Number and Algebra',
    subStrand: 'Number concept (N)',
    shortTitle: `Outcome ${code}`,
    outcomeText: `Grade 5 outcome ${code}`,
    indicators: [],
    isProcessSkill: false,
    visuals: [],
    localization: [],
    tierSummary: {
      support: 'Support tier',
      core: 'Core tier',
      challenge: 'Challenge tier',
    },
    status: 'ready',
  };
}

function makeConfig(
  outcomeCode: string,
  tier: DifficultyTier,
  questionCount: QuestionCount,
  seed = 'MV-G5N2',
): WorksheetConfig {
  return {
    outcomeCode,
    tier,
    questionCount,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Malé Primary School',
  };
}

describe('Wave 2 Grade 5 Number Concept generators — structural & determinism invariants', () => {
  for (const gen of GENERATORS) {
    it(`${gen.outcomeCode}: deterministic output, zero duplicate prompts, compact layout across all tiers × counts`, () => {
      const outcome = makeOutcome(gen.outcomeCode);
      expect(gen.defaultLayout).toBe('two-column');

      for (const tier of TIERS) {
        for (const count of COUNTS) {
          const cfg = makeConfig(gen.outcomeCode, tier, count, `MV-${gen.outcomeCode}-${tier}-${count}`);
          const ws1 = gen.generate(cfg, outcome, createRng(cfg.seed));
          const ws2 = gen.generate(cfg, outcome, createRng(cfg.seed));

          expect(ws1).toEqual(ws2);
          expect(ws1.layout).toBe('two-column');
          expect(ws1.questions).toHaveLength(count);
          expect(ws1.mpsPrompts).toHaveLength(3);

          const prompts = ws1.questions.map((q) => q.prompt);
          expect(new Set(prompts).size).toBe(count);

          for (let i = 0; i < ws1.questions.length; i++) {
            const q = ws1.questions[i];
            expect(q.number).toBe(i + 1);
            expect(q.prompt.trim().length).toBeGreaterThan(0);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            expect(q.answerLines).toBeDefined();
            expect(q.answerLines!).toBeGreaterThanOrEqual(1);
            expect(q.answerLines!).toBeLessThanOrEqual(2);
            expect(q.workingSteps && q.workingSteps.length).toBeGreaterThanOrEqual(2);
            expect(q.marks).toBeGreaterThanOrEqual(1);
          }
        }
      }
    });
  }
});

describe('NAN504 mathematical invariants (7- and 8-digit numbers, expanded notation, place-value charts)', () => {
  it('expanded notation sum equals original 7- and 8-digit number for every non-zero digit', () => {
    const samples = [21_652_291, 4_050_309, 99_999_999, 10_000_001, 7_804_120];
    for (const n of samples) {
      const terms = expandedTermsG5(n);
      const sum = terms.reduce((acc, t) => acc + t, 0);
      expect(sum).toBe(n);
      const nonZeroDigits = String(n)
        .split('')
        .filter((d) => d !== '0').length;
      expect(terms).toHaveLength(nonZeroDigits);
    }

    // Verify generated standard->expanded questions directly
    const outcome = makeOutcome('NAN504');
    for (const tier of TIERS) {
      const ws = nan504Generator.generate(
        makeConfig('NAN504', tier, 10, `MV-504-${tier}`),
        outcome,
        createRng(`MV-504-${tier}`),
      );
      const pvQ = ws.questions.find((q) => q.visual?.type === 'place-value-chart');
      expect(pvQ?.visual?.type).toBe('place-value-chart');
      if (pvQ?.visual?.type === 'place-value-chart') {
        expect(pvQ.visual.digits.length).toBe(tier === 'support' ? 7 : 8);
      }

      for (const q of ws.questions) {
        const m = q.prompt.match(/^Write ([\d,]+) in expanded notation\.$/);
        if (m) {
          const original = Number(m[1].replace(/,/g, ''));
          const answerTerms = q.answer
            .split('+')
            .map((part) => Number(part.trim().replace(/,/g, '')));
          const sum = answerTerms.reduce((acc, v) => acc + v, 0);
          expect(sum).toBe(original);
        }
      }
    }
  });
});

describe('NAN505 mathematical invariants (million-scale rounding & bounds)', () => {
  it('accurately rounds 6- to 8-digit numbers including NIE p. 45 example and halfway-up', () => {
    expect(roundToPlace(4_562_145, 1_000_000)).toBe(5_000_000);
    expect(roundToPlace(4_499_999, 1_000_000)).toBe(4_000_000);
    expect(roundToPlace(4_500_000, 1_000_000)).toBe(5_000_000);
    expect(roundToPlace(19_962_410, 100_000)).toBe(20_000_000);
    expect(roundToPlace(12_349_999, 100_000)).toBe(12_300_000);
    expect(roundToPlace(12_350_000, 100_000)).toBe(12_400_000);

    // Verify generated direct rounding answers
    const outcome = makeOutcome('NAN505');
    for (const tier of TIERS) {
      const ws = nan505Generator.generate(
        makeConfig('NAN505', tier, 10, `MV-505-${tier}`),
        outcome,
        createRng(`MV-505-${tier}`),
      );
      for (const q of ws.questions) {
        const directMatch = q.prompt.match(
          /^Round ([\d,]+) to the nearest (ten thousand|hundred thousand|million)\.$/,
        );
        if (directMatch) {
          const n = Number(directMatch[1].replace(/,/g, ''));
          const place =
            directMatch[2] === 'ten thousand'
              ? 10_000
              : directMatch[2] === 'hundred thousand'
                ? 100_000
                : 1_000_000;
          expect(Number(q.answer.replace(/,/g, ''))).toBe(roundToPlace(n, place));
        }
      }
    }
  });
});

describe('NAN506 mathematical invariants (Arabic-Indic >30 & Hijri years)', () => {
  it('converts numbers beyond 30 and 4-digit Hijri years accurately both ways', () => {
    expect(toArabicIndic(1446)).toBe('١٤٤٦');
    expect(toArabicIndic(1447)).toBe('١٤٤٧');
    expect(toArabicIndic(1448)).toBe('١٤٤٨');
    expect(fromArabicIndic('١٤٤٦')).toBe('1446');
    expect(fromArabicIndic(toArabicIndic(9876))).toBe('9876');

    const outcome = makeOutcome('NAN506');
    const wsCore = nan506Generator.generate(
      makeConfig('NAN506', 'core', 10, 'MV-506-CORE'),
      outcome,
      createRng('MV-506-CORE'),
    );
    const hasGreaterThan30 = wsCore.questions.some((q) => {
      const converted = fromArabicIndic(q.prompt + ' ' + q.answer);
      const matches = converted.match(/\d+/g) ?? [];
      return matches.some((m) => Number(m) > 30);
    });
    expect(hasGreaterThan30).toBe(true);
  });
});

describe('NAN507 mathematical invariants (Roman numerals strictly 1..30, no zero)', () => {
  it('round-trips every integer 1..30 and rejects 0 and >30', () => {
    for (let n = 1; n <= 30; n++) {
      const roman = toRoman(n);
      expect(roman.length).toBeGreaterThan(0);
      expect(fromRoman(roman)).toBe(n);
    }
    expect(() => toRoman(0)).toThrow(RangeError);
    expect(() => toRoman(31)).toThrow(RangeError);
    expect(() => toRoman(-1)).toThrow(RangeError);
    expect(() => fromRoman('')).toThrow(RangeError);
    expect(() => fromRoman('XXXI')).toThrow(RangeError);

    // Ensure generated worksheets never contain zero as a Roman numeral target
    const outcome = makeOutcome('NAN507');
    for (const tier of TIERS) {
      const ws = nan507Generator.generate(
        makeConfig('NAN507', tier, 10, `MV-507-${tier}`),
        outcome,
        createRng(`MV-507-${tier}`),
      );
      for (const q of ws.questions) {
        const m = q.prompt.match(/^Write the number (\d+) in Roman numerals\.$/);
        if (m) {
          const val = Number(m[1]);
          expect(val).toBeGreaterThanOrEqual(1);
          expect(val).toBeLessThanOrEqual(30);
          expect(q.answer).toBe(toRoman(val));
        }
      }
    }
  });
});

describe('NAN508 mathematical invariants (Square numbers n*n & draw-box compactness)', () => {
  it('verifies n*n formula up to 12² and draw-box visual configuration', () => {
    for (let n = 1; n <= 12; n++) {
      expect(squareNumber(n)).toBe(n * n);
    }

    const outcome = makeOutcome('NAN508');
    for (const tier of TIERS) {
      const ws = nan508Generator.generate(
        makeConfig('NAN508', tier, 10, `MV-508-${tier}`),
        outcome,
        createRng(`MV-508-${tier}`),
      );
      const drawBoxes = ws.questions.filter((q) => q.workspace === 'draw-box');
      expect(drawBoxes.length).toBeGreaterThanOrEqual(1);
      expect(drawBoxes.length).toBeLessThanOrEqual(2);
      for (const q of drawBoxes) {
        expect(q.answerLines).toBe(1);
      }
      const hiddenVisual = ws.questions.find(
        (q) => q.visual?.type === 'dot-array' && q.visual.hideLastLabel === true,
      );
      expect(hiddenVisual).toBeDefined();
    }
  });
});

describe('NAN509 mathematical invariants (Triangular numbers n*(n+1)/2 & T_n + T_{n+1} = (n+1)²)', () => {
  it('verifies triangular formula and consecutive sum equals square number', () => {
    const expected = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55];
    for (let n = 1; n <= 10; n++) {
      expect(triangularNumber(n)).toBe((n * (n + 1)) / 2);
      expect(triangularNumber(n)).toBe(expected[n - 1]);
      if (n < 10) {
        expect(triangularNumber(n) + triangularNumber(n + 1)).toBe((n + 1) * (n + 1));
      }
    }

    const outcome = makeOutcome('NAN509');
    for (const tier of TIERS) {
      const ws = nan509Generator.generate(
        makeConfig('NAN509', tier, 10, `MV-509-${tier}`),
        outcome,
        createRng(`MV-509-${tier}`),
      );
      const drawBoxes = ws.questions.filter((q) => q.workspace === 'draw-box');
      expect(drawBoxes.length).toBeGreaterThanOrEqual(1);
      expect(drawBoxes.length).toBeLessThanOrEqual(2);
      for (const q of drawBoxes) {
        expect(q.answerLines).toBe(1);
      }
      const hiddenVisual = ws.questions.find(
        (q) =>
          q.visual?.type === 'dot-array' &&
          q.visual.shape === 'triangular' &&
          q.visual.hideLastLabel === true,
      );
      expect(hiddenVisual).toBeDefined();
    }
  });
});

describe('NAN510 mathematical invariants (Divisibility rules 2,3,4,5,6,10 & prime factorization)', () => {
  it('verifies divisibility tests, primality (including 1 neither), and prime factorizations up to 100', () => {
    const divisors = [2, 3, 4, 5, 6, 10] as const;
    for (const n of [12, 30, 45, 64, 72, 100, 1_236, 4_515]) {
      for (const d of divisors) {
        expect(testDivisibility(n, d)).toBe(n % d === 0);
      }
    }

    expect(isPrime(1)).toBe(false);
    expect(isPrime(2)).toBe(true);
    expect(isPrime(97)).toBe(true);
    expect(isPrime(91)).toBe(false);

    for (let n = 2; n <= 100; n++) {
      const factors = primeFactorization(n);
      const product = factors.reduce((acc, f) => acc * f, 1);
      expect(product).toBe(n);
      for (const f of factors) {
        expect(isPrime(f)).toBe(true);
      }
    }
  });
});
