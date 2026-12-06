import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import {
  addFractions,
  gcd,
  multiplyFractions,
  simplifyFraction,
  subtractFractions,
} from '../fractions';
import type { Fraction } from '../fractions';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionCount,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf612Generator } from './NAF612';
import { naf613Generator } from './NAF613';
import { naf614Generator } from './NAF614';
import { naf615Generator } from './NAF615';
import { naf616Generator } from './NAF616';

const ALL_OUTCOMES = syllabusData as SyllabusOutcome[];

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'NAF612', mod: naf612Generator },
  { code: 'NAF613', mod: naf613Generator },
  { code: 'NAF614', mod: naf614Generator },
  { code: 'NAF615', mod: naf615Generator },
  { code: 'NAF616', mod: naf616Generator },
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

function questionUniquenessKey(q: QuestionItem): string {
  return JSON.stringify({
    prompt: q.prompt,
    dhivehiText: q.dhivehiText ?? null,
    visual: q.visual ?? null,
  });
}

function collectAllStrings(ws: GeneratedWorksheet): string[] {
  const out: string[] = [ws.title, ws.instructions, ...ws.mpsPrompts];
  for (const q of ws.questions) {
    out.push(q.prompt, q.answer);
    if (q.workingSteps) out.push(...q.workingSteps);
    if (q.dhivehiText) out.push(q.dhivehiText);
    if (q.visual) {
      out.push(q.visual.alt);
      if (q.visual.type === 'fraction-bar') {
        if (q.visual.totalBracketLabel) out.push(q.visual.totalBracketLabel);
        for (const b of q.visual.bars) {
          if (b.label) out.push(b.label);
        }
      } else if (q.visual.type === 'fraction-model') {
        if (q.visual.label) out.push(q.visual.label);
        if (q.visual.compareWith?.label) out.push(q.visual.compareWith.label);
      } else if (q.visual.type === 'decimal-place-value') {
        out.push(...q.visual.columns);
        for (const row of q.visual.rows) {
          if (row.label) out.push(row.label);
          for (const v of row.values) out.push(String(v));
        }
      }
    }
  }
  return out;
}

function extractFractions(text: string): Fraction[] {
  const matches = text.matchAll(/(?<!\w)(\d+)\/(\d+)(?!\w)/g);
  const out: Fraction[] = [];
  for (const m of matches) {
    out.push({ num: Number(m[1]), den: Number(m[2]) });
  }
  return out;
}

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

/**
 * Parses a non-negative decimal string into an exact rational { num: BigInt, den: BigInt }.
 */
function parseExactDecimal(text: string): { num: bigint; den: bigint } {
  const clean = text.trim();
  const parts = clean.split('.');
  if (parts.length === 1) {
    return { num: BigInt(parts[0]), den: 1n };
  }
  const intPart = parts[0];
  const fracPart = parts[1];
  const den = 10n ** BigInt(fracPart.length);
  const num = BigInt(intPart + fracPart);
  return { num, den };
}

function decimalsEqual(a: { num: bigint; den: bigint }, b: { num: bigint; den: bigint }): boolean {
  return a.num * b.den === b.num * a.den;
}

describe('Grade 6 Wave A Fractions & Decimals Generators (NAF612–NAF616)', () => {
  describe('Shared invariants: determinism, seed divergence, uniqueness, metadata, zero float drift, valid visuals', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code}: is strictly deterministic and diverges between MV-4K9P and MV-9R2T`, () => {
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
        const outcome = getOutcome(code);

        for (const tier of TIERS) {
          const cfgA = makeConfig(code, tier, 8, 'MV-4K9P');
          const ws1 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          const ws2 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(ws1).toEqual(ws2);
          expect(ws1.layout).toBe('two-column');
          expect(ws1.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          const cfgB = makeConfig(code, tier, 8, 'MV-9R2T');
          const wsB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
          expect(ws1.questions).not.toEqual(wsB.questions);
        }
      });

      it(`${code}: produces exact counts (4, 6, 8, 10) with zero duplicate questions, valid fields, and zero float drift`, () => {
        const outcome = getOutcome(code);
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            for (const seed of ['MV-4K9P', 'MV-9R2T', `MV-${tier.slice(0, 2).toUpperCase()}${count}`]) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(cfg.seed));

              expect(ws.questions).toHaveLength(count);
              const keys = ws.questions.map(questionUniquenessKey);
              expect(
                new Set(keys).size,
                `Duplicate question in ${code} (${tier}, count=${count}, seed=${seed})`,
              ).toBe(count);

              for (const q of ws.questions) {
                expect(q.prompt.trim().length).toBeGreaterThan(10);
                expect(q.answer.trim().length).toBeGreaterThan(0);
                expect(q.workingSteps && q.workingSteps.length >= 1).toBe(true);
                expect(q.marks).toBeGreaterThanOrEqual(1);

                // Validate visuals when present
                if (q.visual?.type === 'fraction-model') {
                  expect(q.visual.denominator).toBeGreaterThanOrEqual(2);
                  expect(q.visual.denominator).toBeLessThanOrEqual(20);
                  expect(q.visual.shaded).toBeGreaterThanOrEqual(1);
                } else if (q.visual?.type === 'fraction-bar') {
                  expect(q.visual.bars.length).toBeGreaterThanOrEqual(1);
                  for (const b of q.visual.bars) {
                    expect(b.denominator).toBeGreaterThanOrEqual(2);
                    expect(b.shaded).toBeGreaterThanOrEqual(1);
                  }
                } else if (q.visual?.type === 'decimal-place-value') {
                  expect(q.visual.columns.length).toBeGreaterThanOrEqual(3);
                  expect(q.visual.rows.length).toBeGreaterThanOrEqual(1);
                  expect(q.visual.decimalPointAfterIndex).toBeGreaterThanOrEqual(0);
                  expect(q.visual.decimalPointAfterIndex).toBeLessThan(q.visual.columns.length - 1);
                  for (const row of q.visual.rows) {
                    expect(row.values.length).toBe(q.visual.columns.length);
                  }
                }
              }

              for (const s of collectAllStrings(ws)) {
                expect(
                  s,
                  `Float glitch in ${code} (${tier}, seed=${seed}): "${s}"`,
                ).not.toMatch(FLOAT_GLITCH_RE);
              }
            }
          }
        }
      });
    }
  });

  describe('NAF612: Add & subtract 3+ unlike fractions and mixed numbers in simplest form', () => {
    it('verifies exact 3-fraction & 4-fraction rational arithmetic, non-negative answers, and gcd === 1', () => {
      const outcome = getOutcome('NAF612');
      for (const tier of TIERS) {
        for (const seed of ['MV-4K9P', 'MV-9R2T', 'MV-612C']) {
          const ws = naf612Generator.generate(
            makeConfig('NAF612', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            expect(q.answer.startsWith('-')).toBe(false);
            for (const f of extractFractions(q.answer)) {
              expect(
                gcd(f.num, f.den),
                `NAF612 answer not simplified: ${f.num}/${f.den} in "${q.answer}"`,
              ).toBe(1);
            }

            // Verify direct 3-term or 4-term expressions: A (+|−) B (+|−) C [(+|−) D]
            const exprMatch = q.prompt.match(
              /(\d+\s+\d+\/\d+|\d+\/\d+)\s*([+−])\s*(\d+\s+\d+\/\d+|\d+\/\d+)\s*([+−])\s*(\d+\s+\d+\/\d+|\d+\/\d+)(?:\s*([+−])\s*(\d+\s+\d+\/\d+|\d+\/\d+))?/,
            );
            if (exprMatch && !q.prompt.includes('greater than') && !q.prompt.includes('___')) {
              let acc = parseFractionToken(exprMatch[1])!;
              const b = parseFractionToken(exprMatch[3])!;
              acc = exprMatch[2] === '+' ? addFractions(acc, b) : subtractFractions(acc, b);
              const c = parseFractionToken(exprMatch[5])!;
              acc = exprMatch[4] === '+' ? addFractions(acc, c) : subtractFractions(acc, c);
              if (exprMatch[6] && exprMatch[7]) {
                const d = parseFractionToken(exprMatch[7])!;
                acc = exprMatch[6] === '+' ? addFractions(acc, d) : subtractFractions(acc, d);
              }
              expect(acc.num).toBeGreaterThanOrEqual(0);
              const expected = simplifyFraction(acc.num, acc.den);
              const expectedRes = addFractions(expected, { num: 0, den: 1 });
              expect(q.answer).toBe(expectedRes.mixedText);
            }
          }
        }
      }
    });

    it('reuses fraction-bar and fraction-model visuals on Support questions', () => {
      const outcome = getOutcome('NAF612');
      const ws = naf612Generator.generate(
        makeConfig('NAF612', 'support', 10, 'MV-4K9P'),
        outcome,
        createRng('MV-4K9P'),
      );
      expect(ws.questions.some((q) => q.visual?.type === 'fraction-bar')).toBe(true);
      expect(ws.questions.some((q) => q.visual?.type === 'fraction-model')).toBe(true);
    });
  });

  describe('NAF613: Multiply 3+ fractions (proper, improper, mixed) with cross-cancellation', () => {
    it('verifies exact 3-fraction & 4-fraction multiplication, gcd === 1, and cross-cancellation steps', () => {
      const outcome = getOutcome('NAF613');
      for (const tier of TIERS) {
        for (const seed of ['MV-4K9P', 'MV-9R2T', 'MV-613C']) {
          const ws = naf613Generator.generate(
            makeConfig('NAF613', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            for (const f of extractFractions(q.answer)) {
              expect(
                gcd(f.num, f.den),
                `NAF613 answer not simplified: ${f.num}/${f.den} in "${q.answer}"`,
              ).toBe(1);
            }

            // Direct 3-factor or 4-factor products
            const mulMatch = q.prompt.match(
              /(\d+\s+\d+\/\d+|\d+\/\d+)\s*×\s*(\d+\s+\d+\/\d+|\d+\/\d+)\s*×\s*(\d+\s+\d+\/\d+|\d+\/\d+)(?:\s*×\s*(\d+\s+\d+\/\d+|\d+\/\d+))?/,
            );
            if (mulMatch && !q.prompt.includes('___')) {
              let acc = multiplyFractions(
                parseFractionToken(mulMatch[1])!,
                parseFractionToken(mulMatch[2])!,
              );
              acc = multiplyFractions(acc, parseFractionToken(mulMatch[3])!);
              if (mulMatch[4]) {
                acc = multiplyFractions(acc, parseFractionToken(mulMatch[4])!);
              }
              const ansValue = q.answer.split(' ')[0] === acc.mixedText.split(' ')[0]
                ? q.answer.replace(/\s+(kg|litres|m|m²|m³)$/, '')
                : q.answer;
              expect(ansValue).toBe(acc.mixedText);

              // Explicit cross-cancellation step present
              expect(
                q.workingSteps?.some((s) => s.toLowerCase().includes('cross-cancel')),
                `Missing cross-cancellation in workingSteps for "${q.prompt}"`,
              ).toBe(true);
            }
          }
        }
      }
    });
  });

  describe('NAF614: Divide fractions by whole numbers, reciprocals, and 2-fraction division', () => {
    it('verifies exact division, gcd === 1, pizza/pie models, and reciprocal explanations', () => {
      const outcome = getOutcome('NAF614');
      let sawPizzaOrPie = false;
      let sawReciprocalWhy = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-4K9P', 'MV-9R2T', 'MV-614C']) {
          const ws = naf614Generator.generate(
            makeConfig('NAF614', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (
              q.visual?.type === 'fraction-model' &&
              (q.visual.style === 'pizza' || q.visual.style === 'pie')
            ) {
              sawPizzaOrPie = true;
            }
            if (
              q.prompt.toLowerCase().includes('reciprocal') &&
              (q.prompt.toLowerCase().includes('explain') || q.prompt.toLowerCase().includes('justify'))
            ) {
              sawReciprocalWhy = true;
            }

            for (const f of extractFractions(q.answer)) {
              expect(
                gcd(f.num, f.den),
                `NAF614 answer not simplified: ${f.num}/${f.den} in "${q.answer}"`,
              ).toBe(1);
            }

            // Verify direct A ÷ B prompts (excluding missing-term, 2-step bracket, and dual-answer prompts)
            const divMatch = q.prompt.match(
              /(\d+\s+\d+\/\d+|\d+\/\d+)\s*÷\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+)/,
            );
            if (
              divMatch &&
              !q.prompt.includes('___') &&
              !q.prompt.includes('(') &&
              !q.answer.includes('Reciprocal:')
            ) {
              const a = parseFractionToken(divMatch[1])!;
              const b = parseFractionToken(divMatch[2])!;
              const expected = multiplyFractions(a, { num: b.den, den: b.num });
              expect(q.answer).toBe(expected.mixedText);
            }
          }
        }
      }

      expect(sawPizzaOrPie).toBe(true);
      expect(sawReciprocalWhy).toBe(true);
    });
  });

  describe('NAF615: Multiply & divide decimals by 10, 100, 1000 & metric conversions', () => {
    it('verifies exact powers-of-10 arithmetic, metric conversions, and decimal-place-value visuals', () => {
      const outcome = getOutcome('NAF615');
      const seenUnits = new Set<string>();
      let sawPlaceValueVisual = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-4K9P', 'MV-9R2T', 'MV-615C']) {
          const ws = naf615Generator.generate(
            makeConfig('NAF615', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual?.type === 'decimal-place-value') {
              sawPlaceValueVisual = true;
            }
            if (q.prompt.includes(' km') || q.answer.includes(' km')) seenUnits.add('km');
            if (q.prompt.includes(' cm') || q.answer.includes(' cm')) seenUnits.add('cm');
            if (q.prompt.includes(' kg') || q.answer.includes(' kg')) seenUnits.add('kg');
            if (q.prompt.includes(' ml') || q.answer.includes(' ml')) seenUnits.add('ml');

            // Verify direct `X × 10|100|1000` or `X ÷ 10|100|1000`
            const directMatch = q.prompt.match(/(\d+(?:\.\d+)?)\s*([×÷])\s*(10|100|1000)(?!\d)/);
            if (directMatch && !q.prompt.includes('(') && !q.prompt.includes('___')) {
              const val = parseExactDecimal(directMatch[1]);
              const pow = BigInt(directMatch[3]);
              const expected =
                directMatch[2] === '×'
                  ? { num: val.num * pow, den: val.den }
                  : { num: val.num, den: val.den * pow };
              const actual = parseExactDecimal(q.answer);
              expect(
                decimalsEqual(actual, expected),
                `NAF615 mismatch: "${q.prompt}" -> "${q.answer}"`,
              ).toBe(true);
            }
          }
        }
      }

      expect(sawPlaceValueVisual).toBe(true);
      expect(seenUnits.has('km')).toBe(true);
      expect(seenUnits.has('cm')).toBe(true);
      expect(seenUnits.has('kg')).toBe(true);
      expect(seenUnits.has('ml')).toBe(true);
    });
  });

  describe('NAF616: Multiply & divide decimals by whole numbers with exact terminating quotients', () => {
    it('verifies exact integer-scaled decimal multiplication, exact terminating division, and counter/table visuals', () => {
      const outcome = getOutcome('NAF616');
      let sawCounters = false;
      let sawTable = false;
      let saw3dpChallenge = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-4K9P', 'MV-9R2T', 'MV-616C']) {
          const ws = naf616Generator.generate(
            makeConfig('NAF616', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual?.type === 'decimal-place-value') {
              if (q.visual.variant === 'counters') sawCounters = true;
              if (q.visual.variant === 'comparison-table') sawTable = true;
            }
            if (tier === 'challenge' && /\d+\.\d{3}\b/.test(q.prompt)) {
              saw3dpChallenge = true;
            }

            // Direct multiplication: `D × W`
            const mulMatch = q.prompt.match(/(\d+\.\d+)\s*×\s*(\d+)/);
            if (mulMatch) {
              const d = parseExactDecimal(mulMatch[1]);
              const w = BigInt(mulMatch[2]);
              const expected = { num: d.num * w, den: d.den };
              const actual = parseExactDecimal(q.answer);
              expect(
                decimalsEqual(actual, expected),
                `NAF616 mul mismatch: "${q.prompt}" -> "${q.answer}"`,
              ).toBe(true);
            }

            // Direct division: `D ÷ W` (must be exact terminating: quotient * W === D)
            const divMatch = q.prompt.match(/(\d+(?:\.\d+)?)\s*÷\s*(\d+)/);
            if (divMatch) {
              const dividend = parseExactDecimal(divMatch[1]);
              const divisor = BigInt(divMatch[2]);
              const quotient = parseExactDecimal(q.answer);
              expect(
                decimalsEqual(
                  { num: quotient.num * divisor, den: quotient.den },
                  dividend,
                ),
                `NAF616 div mismatch: "${q.prompt}" -> "${q.answer}"`,
              ).toBe(true);
            }
          }
        }
      }

      expect(sawCounters).toBe(true);
      expect(sawTable).toBe(true);
      expect(saw3dpChallenge).toBe(true);
    });
  });
});
