import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf413Generator } from './NAF413';
import { nao409Generator } from './NAO409';
import { formatDivisionAnswer, nao411Generator } from './NAO411';
import { nao412Generator, parityOf, roundToNearest } from './NAO412';

const outcomes = syllabusData as SyllabusOutcome[];
const getOutcome = (code: string): SyllabusOutcome => {
  const found = outcomes.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Missing syllabus outcome ${code}`);
  }
  return found;
};

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7X2M', 'MV-9Q3W', 'MV-2H8R'] as const;

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'NAO409', mod: nao409Generator },
  { code: 'NAO411', mod: nao411Generator },
  { code: 'NAO412', mod: nao412Generator },
  { code: 'NAF413', mod: naf413Generator },
];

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
    schoolName: 'FAEC',
  };
}

function parseIntFormatted(text: string): number {
  return Number(text.replace(/,/g, ''));
}

describe('Wave 2 Grade 4 Four Operations & Patterns — Universal Contracts', () => {
  it('verifies determinism (identical seeds deep-equal, different seeds differ) for all 4 generators', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = getOutcome(code);
      expect(mod.outcomeCode).toBe(code);
      expect(mod.defaultLayout).toBe('two-column');

      for (const tier of TIERS) {
        const cfg = makeConfig(code, tier, 10, 'MV-4K9P');
        const run1 = mod.generate(cfg, outcome, createRng(cfg.seed));
        const run2 = mod.generate(cfg, outcome, createRng(cfg.seed));
        expect(run1).toEqual(run2);
      }

      const wsA = mod.generate(
        makeConfig(code, 'core', 8, 'MV-4K9P'),
        outcome,
        createRng('MV-4K9P'),
      );
      const wsB = mod.generate(
        makeConfig(code, 'core', 8, 'MV-9Q3W'),
        outcome,
        createRng('MV-9Q3W'),
      );
      expect(wsA.questions.map((q) => q.prompt)).not.toEqual(
        wsB.questions.map((q) => q.prompt),
      );
    }
  });

  it('guarantees zero duplicate prompts, exact questionCount, compact answerLines (1-2), and 3 mpsPrompts across all 3 tiers × 4 counts', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = getOutcome(code);
      for (const tier of TIERS) {
        for (const count of COUNTS) {
          for (const seed of SEEDS) {
            const cfg = makeConfig(code, tier, count, seed);
            const ws = mod.generate(cfg, outcome, createRng(seed));

            expect(ws.layout).toBe('two-column');
            expect(ws.questions).toHaveLength(count);
            expect(ws.mpsPrompts).toHaveLength(3);
            expect(ws.instructions.trim().length).toBeGreaterThan(10);

            const prompts = ws.questions.map((q) => q.prompt);
            expect(new Set(prompts).size).toBe(count);

            const ids = ws.questions.map((q) => q.id);
            expect(new Set(ids).size).toBe(count);

            ws.questions.forEach((q, idx) => {
              expect(q.number).toBe(idx + 1);
              expect(q.id).toBe(`${code.toLowerCase()}-q${idx + 1}`);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.answerLines).toBeGreaterThanOrEqual(1);
              expect(q.answerLines).toBeLessThanOrEqual(2);
              expect(q.workingSteps).toBeDefined();
              expect(q.workingSteps!.length).toBeGreaterThanOrEqual(2);
              expect(q.workingSteps!.length).toBeLessThanOrEqual(3);
              expect(q.marks).toBeGreaterThanOrEqual(1);
            });
          }
        }
      }
    }
  });
});

describe('NAO409 Mathematical Verification (Addition, Subtraction, Jumps & Part-Whole)', () => {
  const outcome = getOutcome('NAO409');

  it('verifies jump-arc sum equality, continuity, and exactness for all number-line questions', () => {
    let jumpQuestionCount = 0;
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao409Generator.generate(
          makeConfig('NAO409', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          if (q.visual?.type === 'number-line' && q.visual.jumps) {
            jumpQuestionCount++;
            const { jumps, min, max, markers } = q.visual;
            expect(jumps.length).toBeGreaterThanOrEqual(2);

            let netJump = 0;
            for (let i = 0; i < jumps.length; i++) {
              const j = jumps[i];
              expect(j.from).toBeGreaterThanOrEqual(min);
              expect(j.from).toBeLessThanOrEqual(max);
              expect(j.to).toBeGreaterThanOrEqual(min);
              expect(j.to).toBeLessThanOrEqual(max);
              netJump += j.to - j.from;
              if (i > 0) {
                expect(j.from).toBe(jumps[i - 1].to);
              }
            }

            const startVal = jumps[0].from;
            const endVal = jumps[jumps.length - 1].to;
            expect(startVal + netJump).toBe(endVal);
            expect(parseIntFormatted(q.answer)).toBe(endVal);

            // Hidden marker should match endVal
            expect(markers).toBeDefined();
            expect(markers!.some((m) => m.hidden && m.value === endVal)).toBe(true);
          }

          if (q.visual?.type === 'part-whole-bond') {
            const pw = q.visual as Extract<
              QuestionVisual,
              { type: 'part-whole-bond' }
            >;
            const whole = parseIntFormatted(pw.whole);
            const left = parseIntFormatted(pw.leftPart);
            const right = parseIntFormatted(pw.rightPart);
            expect(left + right).toBe(whole);
            const expectedAns =
              pw.missingSlot === 'whole'
                ? whole
                : pw.missingSlot === 'left'
                  ? left
                  : right;
            expect(parseIntFormatted(q.answer)).toBe(expectedAns);
          }
        }
      }
    }
    expect(jumpQuestionCount).toBeGreaterThanOrEqual(12);
  });

  it('verifies exact arithmetic on direct addition, subtraction, and complement prompts', () => {
    for (const tier of TIERS) {
      const ws = nao409Generator.generate(
        makeConfig('NAO409', tier, 10, 'MV-4K9P'),
        outcome,
        createRng('MV-4K9P'),
      );
      for (const q of ws.questions) {
        if (q.visual || q.answer.startsWith('MVR ') || /\s[a-z]+$/.test(q.answer)) {
          continue;
        }
        const compMatch = q.prompt.match(/([\d,]+)\s*\+\s*___\s*=\s*([\d,]+)/);
        if (compMatch) {
          const part = parseIntFormatted(compMatch[1]);
          const target = parseIntFormatted(compMatch[2]);
          expect(part + parseIntFormatted(q.answer)).toBe(target);
          continue;
        }
        const missAdd = q.prompt.match(/___\s*\+\s*([\d,]+)\s*=\s*([\d,]+)/);
        if (missAdd) {
          const known = parseIntFormatted(missAdd[1]);
          const total = parseIntFormatted(missAdd[2]);
          expect(parseIntFormatted(q.answer) + known).toBe(total);
          continue;
        }
        const missSub = q.prompt.match(/([\d,]+)\s*−\s*___\s*=\s*([\d,]+)/);
        if (missSub) {
          const minuend = parseIntFormatted(missSub[1]);
          const diff = parseIntFormatted(missSub[2]);
          expect(minuend - parseIntFormatted(q.answer)).toBe(diff);
          continue;
        }
        const addMatch = q.prompt.match(/([\d,]+)\s*\+\s*([\d,]+)$/);
        if (addMatch) {
          expect(parseIntFormatted(q.answer)).toBe(
            parseIntFormatted(addMatch[1]) + parseIntFormatted(addMatch[2]),
          );
          continue;
        }
        const subMatch = q.prompt.match(/([\d,]+)\s*−\s*([\d,]+)/);
        if (subMatch && !q.prompt.includes('Given that')) {
          expect(parseIntFormatted(q.answer)).toBe(
            parseIntFormatted(subMatch[1]) - parseIntFormatted(subMatch[2]),
          );
        }
      }
    }
  });
});

describe('NAO411 Mathematical Verification (Division Identity q*d + r === n & Remainder Formatting)', () => {
  const outcome = getOutcome('NAO411');

  it('formats exact divisions without R 0 and remainder divisions as q R r', () => {
    expect(formatDivisionAnswer(118, 0)).toBe('118');
    expect(formatDivisionAnswer(118, 1)).toBe('118 R 1');
    expect(formatDivisionAnswer(1240, 0)).toBe('1,240');
    expect(formatDivisionAnswer(1240, 3)).toBe('1,240 R 3');
  });

  it('never emits R 0 and satisfies q * d + r === n with 0 <= r < d across all tiers and seeds', () => {
    let checkedDivisions = 0;
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao411Generator.generate(
          makeConfig('NAO411', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          expect(q.answer).not.toMatch(/R\s*0\b/);

          // Direct division prompt: "<dividend> ÷ <divisor>"
          const divMatch = q.prompt.match(/([\d,]+)\s*÷\s*([\d,]+)/);
          if (divMatch && !q.prompt.includes('___') && !q.prompt.includes('Use the multiplication fact')) {
            const n = parseIntFormatted(divMatch[1]);
            const d = parseIntFormatted(divMatch[2]);
            const remMatch = q.answer.match(/^([\d,]+)(?:\s+R\s+(\d+))?$/);
            if (remMatch) {
              checkedDivisions++;
              const quotient = parseIntFormatted(remMatch[1]);
              const remainder = remMatch[2] ? Number(remMatch[2]) : 0;
              expect(remainder).toBeGreaterThanOrEqual(0);
              expect(remainder).toBeLessThan(d);
              expect(quotient * d + remainder).toBe(n);
            }
          }

          // Missing dividend prompt: "divided by <d> gives <q> R <r>"
          const missDivMatch = q.prompt.match(
            /divided by (\d+) gives ([\d,]+) R (\d+)/,
          );
          if (missDivMatch) {
            checkedDivisions++;
            const d = Number(missDivMatch[1]);
            const quotient = parseIntFormatted(missDivMatch[2]);
            const remainder = Number(missDivMatch[3]);
            expect(remainder).toBeGreaterThan(0);
            expect(remainder).toBeLessThan(d);
            expect(parseIntFormatted(q.answer)).toBe(quotient * d + remainder);
          }

          // Missing power of 10 prompt: "<n> ÷ ___ = <q>"
          const missPow = q.prompt.match(/([\d,]+)\s*÷\s*___\s*=\s*([\d,]+)/);
          if (missPow) {
            checkedDivisions++;
            const n = parseIntFormatted(missPow[1]);
            const quotient = parseIntFormatted(missPow[2]);
            const d = parseIntFormatted(q.answer);
            expect([10, 100, 1000]).toContain(d);
            expect(n / d).toBe(quotient);
          }
        }
      }
    }
    expect(checkedDivisions).toBeGreaterThanOrEqual(40);
  });
});

describe('NAO412 Mathematical Verification (Parity Rules & Rounding Estimation)', () => {
  const outcome = getOutcome('NAO412');

  it('satisfies all fundamental odd/even parity rules', () => {
    expect(parityOf(14 + 28)).toBe('Even'); // even + even = even
    expect(parityOf(15 + 27)).toBe('Even'); // odd + odd = even
    expect(parityOf(14 + 27)).toBe('Odd'); // even + odd = odd
    expect(parityOf(27 - 15)).toBe('Even'); // odd - odd = even
    expect(parityOf(28 - 15)).toBe('Odd'); // even - odd = odd
    expect(parityOf(7 * 9)).toBe('Odd'); // odd * odd = odd
    expect(parityOf(8 * 9)).toBe('Even'); // even * odd = even
    expect(parityOf(8 * 6)).toBe('Even'); // even * even = even
  });

  it('verifies parity predictions and rounding estimates across generated worksheets', () => {
    let checkedParity = 0;
    let checkedEstimates = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao412Generator.generate(
          makeConfig('NAO412', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Parity-only answers
          if (q.answer === 'Even' || q.answer === 'Odd') {
            const twoTerm = q.prompt.match(/([\d,]+)\s*([+−×])\s*([\d,]+)/);
            const threeTermAdd = q.prompt.match(
              /(\d+)\s*\+\s*(\d+)\s*\+\s*(\d+)/,
            );
            const threeTermMul = q.prompt.match(
              /\((\d+)\s*×\s*(\d+)\)\s*\+\s*(\d+)/,
            );

            if (threeTermMul) {
              checkedParity++;
              const val =
                Number(threeTermMul[1]) * Number(threeTermMul[2]) +
                Number(threeTermMul[3]);
              expect(q.answer).toBe(parityOf(val));
            } else if (threeTermAdd) {
              checkedParity++;
              const val =
                Number(threeTermAdd[1]) +
                Number(threeTermAdd[2]) +
                Number(threeTermAdd[3]);
              expect(q.answer).toBe(parityOf(val));
            } else if (twoTerm) {
              checkedParity++;
              const a = parseIntFormatted(twoTerm[1]);
              const op = twoTerm[2];
              const b = parseIntFormatted(twoTerm[3]);
              const res = op === '+' ? a + b : op === '−' ? a - b : a * b;
              expect(q.answer).toBe(parityOf(res));
            }
          }

          // Rounding to nearest 10 or 100 estimation prompts
          const est10 = q.prompt.match(
            /nearest 10 to estimate:\s*([\d,]+)\s*([+−])\s*([\d,]+)/,
          );
          if (est10) {
            checkedEstimates++;
            const ra = roundToNearest(parseIntFormatted(est10[1]), 10);
            const rb = roundToNearest(parseIntFormatted(est10[3]), 10);
            const expected = est10[2] === '+' ? ra + rb : ra - rb;
            expect(parseIntFormatted(q.answer)).toBe(expected);
          }

          const est100 = q.prompt.match(
            /nearest 100 to estimate:\s*([\d,]+)\s*([+−])\s*([\d,]+)/,
          );
          if (est100) {
            checkedEstimates++;
            const ra = roundToNearest(parseIntFormatted(est100[1]), 100);
            const rb = roundToNearest(parseIntFormatted(est100[3]), 100);
            const expected = est100[2] === '+' ? ra + rb : ra - rb;
            expect(parseIntFormatted(q.answer)).toBe(expected);
          }

          const estMul = q.prompt.match(
            /nearest 100 to estimate the product:\s*([\d,]+)\s*×\s*(\d+)/,
          );
          if (estMul) {
            checkedEstimates++;
            const ra = roundToNearest(parseIntFormatted(estMul[1]), 100);
            const b = Number(estMul[2]);
            expect(parseIntFormatted(q.answer)).toBe(ra * b);
          }
        }
      }
    }

    expect(checkedParity).toBeGreaterThanOrEqual(20);
    expect(checkedEstimates).toBeGreaterThanOrEqual(12);
  });
});

describe('NAF413 Mathematical Verification (Multiplicative & Exact Division Patterns)', () => {
  const outcome = getOutcome('NAF413');

  it('verifies multiplicative & exact integer division step rules across all tiers and seeds', () => {
    let checkedSequences = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf413Generator.generate(
          makeConfig('NAF413', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Continue multiplication pattern: 4 shown terms, answer has 2 terms
          if (q.prompt.startsWith('Continue the multiplication pattern')) {
            checkedSequences++;
            const seqStr = q.prompt.split(':')[1].split(', ___')[0].trim();
            const terms = seqStr.split(', ').map(parseIntFormatted);
            const ratio = terms[1] / terms[0];
            expect(Number.isInteger(ratio)).toBe(true);
            for (let i = 1; i < terms.length; i++) {
              expect(terms[i]).toBe(terms[i - 1] * ratio);
            }
            const nextTerms = q.answer.split(', ').map(parseIntFormatted);
            expect(nextTerms).toEqual([
              terms[terms.length - 1] * ratio,
              terms[terms.length - 1] * ratio * ratio,
            ]);
          }

          // Continue division pattern: 3 shown terms, answer has 2 exact integer terms
          if (q.prompt.startsWith('Continue the division pattern')) {
            checkedSequences++;
            const seqStr = q.prompt.split(':')[1].split(', ___')[0].trim();
            const terms = seqStr.split(', ').map(parseIntFormatted);
            const divisor = terms[0] / terms[1];
            expect(Number.isInteger(divisor)).toBe(true);
            for (let i = 1; i < terms.length; i++) {
              expect(terms[i - 1] % divisor).toBe(0);
              expect(terms[i]).toBe(terms[i - 1] / divisor);
            }
            const nextTerms = q.answer.split(', ').map(parseIntFormatted);
            expect(terms[terms.length - 1] % divisor).toBe(0);
            const t4 = terms[terms.length - 1] / divisor;
            expect(t4 % divisor).toBe(0);
            const t5 = t4 / divisor;
            expect(nextTerms).toEqual([t4, t5]);
          }

          // Core missing division term: verify exact integer division everywhere
          if (q.prompt.startsWith('Find the missing term in this division pattern:')) {
            checkedSequences++;
            const rawTokens = q.prompt
              .split(':')[1]
              .trim()
              .split(', ');
            const filled = rawTokens.map((tok) =>
              tok === '___' ? parseIntFormatted(q.answer) : parseIntFormatted(tok),
            );
            const divisor = filled[0] / filled[1];
            expect(Number.isInteger(divisor)).toBe(true);
            expect(divisor).toBeGreaterThan(1);
            for (let i = 1; i < filled.length; i++) {
              expect(filled[i - 1] % divisor).toBe(0);
              expect(filled[i]).toBe(filled[i - 1] / divisor);
            }
          }

          // Core missing multiplication term
          if (q.prompt.startsWith('Find the missing term in this multiplication pattern:')) {
            checkedSequences++;
            const rawTokens = q.prompt
              .split(':')[1]
              .trim()
              .split(', ');
            const filled = rawTokens.map((tok) =>
              tok === '___' ? parseIntFormatted(q.answer) : parseIntFormatted(tok),
            );
            const ratio = filled[1] / filled[0];
            expect(Number.isInteger(ratio)).toBe(true);
            expect(ratio).toBeGreaterThan(1);
            for (let i = 1; i < filled.length; i++) {
              expect(filled[i]).toBe(filled[i - 1] * ratio);
            }
          }

          // Challenge alternating ×m, ÷d pattern: verify exact integers
          const altMatch = q.prompt.match(
            /alternating rule \(×(\d+), then ÷(\d+)\):\s*(.+),\s*___,\s*___/,
          );
          if (altMatch) {
            checkedSequences++;
            const mult = Number(altMatch[1]);
            const div = Number(altMatch[2]);
            const shown = altMatch[3].split(', ').map(parseIntFormatted);
            const nextTwo = q.answer.split(', ').map(parseIntFormatted);
            const full = [...shown, ...nextTwo];
            for (let i = 1; i < full.length; i++) {
              if (i % 2 === 1) {
                expect(full[i]).toBe(full[i - 1] * mult);
              } else {
                expect(full[i - 1] % div).toBe(0);
                expect(full[i]).toBe(full[i - 1] / div);
              }
            }
          }

          // Challenge two-step ÷2, then +add pattern: verify exact integer division
          const divStepMatch = q.prompt.match(
            /rule "÷2, then \+(\d+)" to find the 5th term:\s*(.+),\s*___/,
          );
          if (divStepMatch) {
            checkedSequences++;
            const add = Number(divStepMatch[1]);
            const shown = divStepMatch[2].split(', ').map(parseIntFormatted);
            const full = [...shown, parseIntFormatted(q.answer)];
            for (let i = 1; i < full.length; i++) {
              expect(full[i - 1] % 2).toBe(0);
              expect(full[i]).toBe(full[i - 1] / 2 + add);
            }
          }
        }
      }
    }

    expect(checkedSequences).toBeGreaterThanOrEqual(40);
  });
});
