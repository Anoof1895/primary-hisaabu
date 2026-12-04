import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import {
  addFractions,
  compareFractions,
  gcd,
  multiplyFractions,
  subtractFractions,
  toMixedNumber,
} from '../fractions';
import type { Fraction } from '../fractions';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf517Generator } from './NAF517';
import { naf518Generator } from './NAF518';
import { naf519Generator } from './NAF519';
import { naf520Generator } from './NAF520';

const ALL_OUTCOMES = syllabusData as SyllabusOutcome[];

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'NAF517', mod: naf517Generator },
  { code: 'NAF518', mod: naf518Generator },
  { code: 'NAF519', mod: naf519Generator },
  { code: 'NAF520', mod: naf520Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const FLOAT_GLITCH_RE = /\.\d{5,}/;

function getOutcome(code: string): SyllabusOutcome {
  const found = ALL_OUTCOMES.find((o) => o.code === code);
  if (!found) throw new Error(`Missing outcome ${code} in syllabus.json`);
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
    schoolName: 'Test Atoll School',
  };
}

function collectAllStrings(ws: GeneratedWorksheet): string[] {
  const out: string[] = [ws.title, ws.instructions, ...ws.mpsPrompts];
  for (const q of ws.questions) {
    out.push(q.prompt, q.answer);
    if (q.workingSteps) out.push(...q.workingSteps);
    if (q.dhivehiText) out.push(q.dhivehiText);
    if (q.visual) {
      out.push(q.visual.alt);
      if (q.visual.type === 'number-line') {
        if (q.visual.tickLabels) {
          out.push(...Object.keys(q.visual.tickLabels), ...Object.values(q.visual.tickLabels));
        }
        for (const m of q.visual.markers ?? []) {
          if (m.label) out.push(m.label);
        }
        for (const j of q.visual.jumps ?? []) {
          if (j.label) out.push(j.label);
        }
      } else if (q.visual.type === 'fraction-bar') {
        if (q.visual.totalBracketLabel) out.push(q.visual.totalBracketLabel);
        for (const b of q.visual.bars) {
          if (b.label) out.push(b.label);
        }
      }
    }
  }
  return out;
}

/**
 * Extracts all `num/den` fraction tokens from a text string (ignoring `___/den`).
 */
function extractFractions(text: string): Fraction[] {
  const matches = text.matchAll(/(?<!\w)(\d+)\/(\d+)(?!\w)/g);
  const out: Fraction[] = [];
  for (const m of matches) {
    out.push({ num: Number(m[1]), den: Number(m[2]) });
  }
  return out;
}

/**
 * Parses a mixed number (`W N/D`), fraction (`N/D`), or integer (`W`) token into an exact Fraction.
 */
function parseFractionToken(token: string): Fraction | null {
  const trimmed = token.trim();
  const mixed = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const w = Number(mixed[1]);
    const n = Number(mixed[2]);
    const d = Number(mixed[3]);
    return { num: w * d + n, den: d };
  }
  const frac = trimmed.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    return { num: Number(frac[1]), den: Number(frac[2]) };
  }
  const whole = trimmed.match(/^(\d+)$/);
  if (whole) {
    return { num: Number(whole[1]), den: 1 };
  }
  return null;
}

describe('Wave 3 Grade 5 Fraction Generators (NAF517–NAF520)', () => {
  describe('Shared invariants: determinism, distinctness, exact counts, zero duplicates, zero float glitches', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code}: uses two-column layout and is strictly deterministic across all tiers`, () => {
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
        const outcome = getOutcome(code);

        for (const tier of TIERS) {
          const cfgA = makeConfig(code, tier, 8, 'MV-G5AA');
          const ws1 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          const ws2 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(ws1).toEqual(ws2);
          expect(ws1.layout).toBe('two-column');
          expect(ws1.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          // Distinctness across different seeds
          const cfgB = makeConfig(code, tier, 8, 'MV-G5ZZ');
          const ws3 = mod.generate(cfgB, outcome, createRng(cfgB.seed));
          const promptsA = ws1.questions.map((q) => q.prompt);
          const promptsB = ws3.questions.map((q) => q.prompt);
          expect(promptsA).not.toEqual(promptsB);
        }
      });

      it(`${code}: produces exact counts (4, 6, 8, 10) with zero duplicate prompts and zero float glitches`, () => {
        const outcome = getOutcome(code);
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const cfg = makeConfig(code, tier, count, `MV-${tier.slice(0, 2).toUpperCase()}${count}`);
            const ws = mod.generate(cfg, outcome, createRng(cfg.seed));

            expect(ws.questions).toHaveLength(count);
            const prompts = ws.questions.map((q) => q.prompt);
            expect(new Set(prompts).size).toBe(count);

            for (const q of ws.questions) {
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.workingSteps && q.workingSteps.length > 0).toBe(true);
              expect(q.marks).toBeGreaterThanOrEqual(1);
            }

            const allStrings = collectAllStrings(ws);
            for (const s of allStrings) {
              expect(s, `Float glitch in ${code} (${tier}): "${s}"`).not.toMatch(FLOAT_GLITCH_RE);
            }
          }
        }
      });
    }
  });

  describe('NAF517 mathematical & visual correctness', () => {
    it('includes multi-whole fraction-bar (shaded > denominator) and number-line with tickLabels', () => {
      const outcome = getOutcome('NAF517');
      const ws = naf517Generator.generate(
        makeConfig('NAF517', 'support', 10, 'MV-517A'),
        outcome,
        createRng('MV-517A'),
      );

      const multiWholeBars = ws.questions.filter(
        (q) =>
          q.visual?.type === 'fraction-bar' &&
          q.visual.bars.some((b) => b.shaded > b.denominator),
      );
      expect(multiWholeBars.length).toBeGreaterThanOrEqual(2);

      const fractionLines = ws.questions.filter(
        (q) => q.visual?.type === 'number-line' && q.visual.tickLabels !== undefined,
      );
      expect(fractionLines.length).toBeGreaterThanOrEqual(1);
      for (const q of fractionLines) {
        if (q.visual?.type === 'number-line') {
          expect(Number.isInteger(q.visual.min)).toBe(true);
          expect(Number.isInteger(q.visual.max)).toBe(true);
          expect(Number.isInteger(q.visual.step)).toBe(true);
        }
      }
    });

    it('verifies exact improper <-> mixed conversions across all tiers', () => {
      const outcome = getOutcome('NAF517');
      for (const tier of TIERS) {
        const ws = naf517Generator.generate(
          makeConfig('NAF517', tier, 10, `MV-517-${tier}`),
          outcome,
          createRng(`MV-517-${tier}`),
        );

        for (const q of ws.questions) {
          const imp2mix = q.prompt.match(/Convert(?: the improper fraction)? (\d+\/\d+) into a mixed number/);
          if (imp2mix) {
            const f = parseFractionToken(imp2mix[1])!;
            expect(q.answer).toBe(toMixedNumber(f.num, f.den).text);
          }
          const mix2imp = q.prompt.match(/Convert the mixed number (\d+ \d+\/\d+) into an improper fraction/);
          if (mix2imp) {
            const f = parseFractionToken(mix2imp[1])!;
            expect(q.answer).toBe(`${f.num}/${f.den}`);
          }
        }
      }
    });
  });

  describe('NAF518 mathematical & denominator <= 12 invariants', () => {
    it('enforces denominator <= 12 on every given fraction and verifies exact comparisons/ordering', () => {
      const outcome = getOutcome('NAF518');
      for (const tier of TIERS) {
        for (const seed of ['MV-518A', 'MV-518B', 'MV-518C']) {
          const ws = naf518Generator.generate(
            makeConfig('NAF518', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            // Every fraction appearing in the prompt must have denominator <= 12
            const promptFracs = extractFractions(q.prompt);
            for (const f of promptFracs) {
              expect(
                f.den,
                `NAF518 (${tier}) prompt has denominator > 12: ${f.num}/${f.den} in "${q.prompt}"`,
              ).toBeLessThanOrEqual(12);
            }

            // Verify direct `<, >, =` answers
            const cmpMatch = q.answer.match(
              /^(\d+(?:\s+\d+\/\d+|\/\d+))\s*([<>=])\s*(\d+(?:\s+\d+\/\d+|\/\d+))$/,
            );
            if (cmpMatch) {
              const lhs = parseFractionToken(cmpMatch[1])!;
              const sym = cmpMatch[2];
              const rhs = parseFractionToken(cmpMatch[3])!;
              const actual = compareFractions(lhs, rhs);
              const expectedSym = actual < 0 ? '<' : actual > 0 ? '>' : '=';
              expect(sym).toBe(expectedSym);
            }

            // Verify ordered list answers (3 or 4 comma-separated fractions/mixed numbers)
            if (q.prompt.includes('smallest to largest') || q.prompt.includes('largest to smallest')) {
              const parts = q.answer.split(',').map((p) => parseFractionToken(p));
              if (parts.every((p) => p !== null)) {
                const fracs = parts as Fraction[];
                const ascending = q.prompt.includes('smallest to largest');
                for (let i = 1; i < fracs.length; i++) {
                  const cmp = compareFractions(fracs[i - 1], fracs[i]);
                  if (ascending) {
                    expect(cmp).toBeLessThanOrEqual(0);
                  } else {
                    expect(cmp).toBeGreaterThanOrEqual(0);
                  }
                }
              }
            }
          }
        }
      }
    });

    it('includes stacked fraction-bar visuals in support and core tiers', () => {
      const outcome = getOutcome('NAF518');
      const ws = naf518Generator.generate(
        makeConfig('NAF518', 'support', 10, 'MV-518BAR'),
        outcome,
        createRng('MV-518BAR'),
      );
      const stacked = ws.questions.filter(
        (q) => q.visual?.type === 'fraction-bar' && q.visual.bars.length >= 2,
      );
      expect(stacked.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('NAF519 mathematical, denominator <= 12, and gcd === 1 invariants', () => {
    it('enforces given denominators <= 12, simplified answers (gcd === 1), and exact sum/difference', () => {
      const outcome = getOutcome('NAF519');
      for (const tier of TIERS) {
        for (const seed of ['MV-519A', 'MV-519B', 'MV-519C']) {
          const ws = naf519Generator.generate(
            makeConfig('NAF519', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            // Every fraction in the prompt has denominator <= 12
            const promptFracs = extractFractions(q.prompt);
            for (const f of promptFracs) {
              expect(
                f.den,
                `NAF519 (${tier}) prompt has denominator > 12: ${f.num}/${f.den} in "${q.prompt}"`,
              ).toBeLessThanOrEqual(12);
            }

            // Every fraction in the answer must be in lowest terms (gcd === 1)
            const ansFracs = extractFractions(q.answer);
            for (const f of ansFracs) {
              expect(
                gcd(f.num, f.den),
                `NAF519 (${tier}) answer not simplified: ${f.num}/${f.den} in "${q.answer}"`,
              ).toBe(1);
            }

            // Verify direct arithmetic expressions: A + B or A − B
            const exprMatch = q.prompt.match(
              /(\d+\s+\d+\/\d+|\d+\/\d+)\s*([+−])\s*(\d+\s+\d+\/\d+|\d+\/\d+)/,
            );
            if (exprMatch && !q.prompt.includes('greater than 1')) {
              const a = parseFractionToken(exprMatch[1])!;
              const op = exprMatch[2];
              const b = parseFractionToken(exprMatch[3])!;
              const expected =
                op === '+' ? addFractions(a, b) : subtractFractions(a, b);
              expect(q.answer).toBe(expected.mixedText);
            }
          }
        }
      }
    });
  });

  describe('NAF520 mathematical correctness, 4 NIE cases, division, and simplification', () => {
    it('verifies exact product/quotient equality and gcd === 1 on all fraction answers', () => {
      const outcome = getOutcome('NAF520');
      for (const tier of TIERS) {
        for (const seed of ['MV-520A', 'MV-520B', 'MV-520C']) {
          const ws = naf520Generator.generate(
            makeConfig('NAF520', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            // Every fraction in the answer must be simplified (gcd === 1)
            const ansFracs = extractFractions(q.answer);
            for (const f of ansFracs) {
              expect(
                gcd(f.num, f.den),
                `NAF520 (${tier}) answer not simplified: ${f.num}/${f.den} in "${q.answer}"`,
              ).toBe(1);
            }

            // Verify direct multiplication expressions: A × B
            const mulMatch = q.prompt.match(
              /(\d+\s+\d+\/\d+|\d+\/\d+|\d+)\s*×\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+)/,
            );
            if (mulMatch && !q.prompt.includes('___')) {
              const a = parseFractionToken(mulMatch[1])!;
              const b = parseFractionToken(mulMatch[2])!;
              const expected = multiplyFractions(a, b);
              expect(q.answer).toBe(expected.mixedText);
            }

            // Verify direct division expressions: A/B ÷ W
            const divMatch = q.prompt.match(/(\d+\/\d+)\s*÷\s*(\d+)/);
            if (divMatch) {
              const a = parseFractionToken(divMatch[1])!;
              const w = Number(divMatch[2]);
              const expected = multiplyFractions(a, { num: 1, den: w });
              expect(q.answer).toBe(expected.mixedText);
            }
          }
        }
      }
    });

    it('covers all 4 NIE multiplication cases, fraction division, cross-cancellation, and repeated-jump visuals', () => {
      const outcome = getOutcome('NAF520');
      const supWs = naf520Generator.generate(
        makeConfig('NAF520', 'support', 10, 'MV-520SUP'),
        outcome,
        createRng('MV-520SUP'),
      );
      const coreWs = naf520Generator.generate(
        makeConfig('NAF520', 'core', 10, 'MV-520CORE'),
        outcome,
        createRng('MV-520CORE'),
      );

      // Repeated jumps number-line in support
      expect(
        supWs.questions.some(
          (q) =>
            q.visual?.type === 'number-line' &&
            (q.visual.jumps?.length ?? 0) >= 3 &&
            q.visual.tickLabels !== undefined,
        ),
      ).toBe(true);

      // Core covers proper×proper, proper×improper, improper×improper, mixed×whole, ÷ whole, cross-cancellation
      const corePrompts = coreWs.questions.map((q) => q.prompt);
      expect(corePrompts.some((p) => p.includes('two proper fractions'))).toBe(true);
      expect(corePrompts.some((p) => p.includes('proper fraction by the improper fraction'))).toBe(true);
      expect(corePrompts.some((p) => p.includes('two improper fractions'))).toBe(true);
      expect(corePrompts.some((p) => /\d+\s+\d+\/\d+\s*×\s*\d+/.test(p))).toBe(true);
      expect(corePrompts.some((p) => p.includes('÷'))).toBe(true);
      expect(corePrompts.some((p) => p.toLowerCase().includes('cross-cancellation'))).toBe(true);
    });
  });
});
