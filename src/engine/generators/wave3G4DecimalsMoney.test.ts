import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { gcd } from '../fractions';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf419Generator } from './NAF419';
import { naf420Generator } from './NAF420';
import { naf421Generator } from './NAF421';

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
  { code: 'NAF419', mod: naf419Generator },
  { code: 'NAF420', mod: naf420Generator },
  { code: 'NAF421', mod: naf421Generator },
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

function collectVisualStrings(visual: QuestionVisual | undefined): string[] {
  if (!visual) return [];
  const out: string[] = [visual.alt];
  if (visual.type === 'number-line') {
    if (visual.tickLabels) {
      out.push(...Object.keys(visual.tickLabels), ...Object.values(visual.tickLabels));
    }
    if (visual.markers) {
      for (const m of visual.markers) {
        if (m.label) out.push(m.label);
      }
    }
    if (visual.jumps) {
      for (const j of visual.jumps) {
        if (j.label) out.push(j.label);
      }
    }
  } else if (visual.type === 'part-whole-bond') {
    out.push(visual.whole, visual.leftPart, visual.rightPart);
  }
  return out;
}

function collectAllQuestionStrings(q: QuestionItem): string[] {
  return [
    q.prompt,
    q.answer,
    ...(q.workingSteps ?? []),
    ...collectVisualStrings(q.visual),
  ];
}

function toHundredths(numStr: string): number {
  const cleaned = numStr.replace(/MVR\s*/g, '').replace(/,/g, '').trim();
  return Math.round(Number(cleaned) * 100);
}

describe('Wave 3 Grade 4 Decimals & Money (NAF419–NAF421) — Universal Contracts', () => {
  it('verifies determinism (identical seeds deep-equal, different seeds differ) for all 3 generators and all 3 tiers', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = getOutcome(code);
      expect(mod.outcomeCode).toBe(code);
      expect(mod.defaultLayout).toBe('two-column');

      for (const tier of TIERS) {
        const cfg = makeConfig(code, tier, 10, 'MV-4K9P');
        const run1 = mod.generate(cfg, outcome, createRng(cfg.seed));
        const run2 = mod.generate(cfg, outcome, createRng(cfg.seed));
        expect(run1).toEqual(run2);

        const wsA = mod.generate(
          makeConfig(code, tier, 8, 'MV-4K9P'),
          outcome,
          createRng('MV-4K9P'),
        );
        const wsB = mod.generate(
          makeConfig(code, tier, 8, 'MV-9Q3W'),
          outcome,
          createRng('MV-9Q3W'),
        );
        expect(wsA.questions.map((q) => q.prompt)).not.toEqual(
          wsB.questions.map((q) => q.prompt),
        );
      }
    }
  });

  it('produces exact question counts (4, 6, 8, 10) with zero duplicate prompts and zero float glitches (/\\.\\d{5,}/)', () => {
    const floatGlitchRegex = /\.\d{5,}/;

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

              for (const text of collectAllQuestionStrings(q)) {
                expect(text).not.toMatch(floatGlitchRegex);
              }
            });
          }
        }
      }
    }
  });
});

describe('NAF419 Mathematical Verification (Decimals strictly <= 2 d.p., Comparisons & Number Lines)', () => {
  const outcome = getOutcome('NAF419');

  it('strictly enforces at most 2 decimal places across all prompts, answers, steps, and visuals', () => {
    const moreThan2Dp = /\d+\.\d{3,}/;
    let numberLineCount = 0;
    let comparisonCount = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf419Generator.generate(
          makeConfig('NAF419', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          for (const text of collectAllQuestionStrings(q)) {
            expect(text).not.toMatch(moreThan2Dp);
          }

          // Verify number-line hidden marker equals answer
          if (q.visual?.type === 'number-line') {
            numberLineCount++;
            const hiddenMarker = q.visual.markers?.find((m) => m.hidden);
            if (hiddenMarker) {
              expect(Math.round(hiddenMarker.value * 100)).toBe(
                toHundredths(q.answer),
              );
            }
          }

          // Verify comparison statements "<a > b>" or "<a < b>" or "<a = b>"
          const cmpMatch = q.answer.match(
            /^(\d+\.\d{1,2})\s*([<>=])\s*(\d+\.\d{1,2})$/,
          );
          if (cmpMatch) {
            comparisonCount++;
            const aH = toHundredths(cmpMatch[1]);
            const sym = cmpMatch[2];
            const bH = toHundredths(cmpMatch[3]);
            if (sym === '<') expect(aH).toBeLessThan(bH);
            if (sym === '>') expect(aH).toBeGreaterThan(bH);
            if (sym === '=') expect(aH).toBe(bH);
          }

          // Verify midpoint questions
          const midMatch = q.prompt.match(
            /halfway between (\d+\.\d{1,2}) and (\d+\.\d{1,2})/,
          );
          if (midMatch) {
            const aH = toHundredths(midMatch[1]);
            const bH = toHundredths(midMatch[2]);
            expect(toHundredths(q.answer)).toBe((aH + bH) / 2);
          }
        }
      }
    }

    expect(numberLineCount).toBeGreaterThanOrEqual(20);
    expect(comparisonCount).toBeGreaterThanOrEqual(12);
  });
});

describe('NAF420 Mathematical Verification (Decimal Number Bonds Strictly Sum to 1)', () => {
  const outcome = getOutcome('NAF420');

  it('verifies every part-whole bond, grid bond, equation bond, and 3-part puzzle sums strictly to 1', () => {
    let checkedBonds = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf420Generator.generate(
          makeConfig('NAF420', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Part-whole bonds
          if (q.visual?.type === 'part-whole-bond') {
            checkedBonds++;
            expect(q.visual.whole).toBe('1');
            const leftH = toHundredths(q.visual.leftPart);
            const rightH = toHundredths(q.visual.rightPart);
            expect(leftH + rightH).toBe(100);
            const expectedAns =
              q.visual.missingSlot === 'left' ? leftH : rightH;
            expect(toHundredths(q.answer)).toBe(expectedAns);
            continue;
          }

          // Decimal grid bonds
          if (q.visual?.type === 'decimal-grid-100') {
            checkedBonds++;
            const shadedH =
              q.visual.gridType === 'tenths'
                ? q.visual.shadedCount * 10
                : q.visual.shadedCount;
            const ansH = toHundredths(q.answer);
            expect(shadedH + ansH).toBe(100);
            continue;
          }

          // 3-part equation: a + b + ___ = 1
          const threeEq = q.prompt.match(
            /(\d+\.\d{1,2})\s*\+\s*(\d+\.\d{1,2})\s*\+\s*___\s*=\s*1/,
          );
          if (threeEq) {
            checkedBonds++;
            const aH = toHundredths(threeEq[1]);
            const bH = toHundredths(threeEq[2]);
            const cH = toHundredths(q.answer);
            expect(aH + bH + cH).toBe(100);
            continue;
          }

          // Equal-split bond: a + □ + □ = 1
          const eqSplit = q.prompt.match(
            /(\d+\.\d{1,2})\s*\+\s*□\s*\+\s*□\s*=\s*1/,
          );
          if (eqSplit) {
            checkedBonds++;
            const aH = toHundredths(eqSplit[1]);
            const xH = toHundredths(q.answer);
            expect(aH + xH + xH).toBe(100);
            continue;
          }

          // Difference puzzle: "larger and smaller"
          const diffAns = q.answer.match(
            /^(\d+\.\d{1,2})\s+and\s+(\d+\.\d{1,2})$/,
          );
          if (diffAns) {
            checkedBonds++;
            const aH = toHundredths(diffAns[1]);
            const bH = toHundredths(diffAns[2]);
            expect(aH + bH).toBe(100);
            const diffPrompt = q.prompt.match(/(\d+\.\d{1,2})\s+greater/);
            expect(diffPrompt).not.toBeNull();
            expect(aH - bH).toBe(toHundredths(diffPrompt![1]));
            continue;
          }

          // Complete addition sentence answer: "0.3 + 0.7 = 1"
          const fullEq = q.answer.match(
            /^(\d+\.\d{1,2})\s*\+\s*(\d+\.\d{1,2})\s*=\s*1$/,
          );
          if (fullEq) {
            checkedBonds++;
            expect(toHundredths(fullEq[1]) + toHundredths(fullEq[2])).toBe(100);
            continue;
          }

          // 2-part equation or MVR or game prompts: extract given decimal and verify sum to 1
          const decMatches = q.prompt.match(/0\.\d{1,2}/g);
          if (decMatches && decMatches.length === 1) {
            checkedBonds++;
            const givenH = toHundredths(decMatches[0]);
            const ansH = toHundredths(q.answer);
            expect(givenH + ansH).toBe(100);
          } else if (decMatches && decMatches.length === 2) {
            // 3-part ribbon word problem: two cuts + remaining = 1 m
            checkedBonds++;
            const aH = toHundredths(decMatches[0]);
            const bH = toHundredths(decMatches[1]);
            const cH = toHundredths(q.answer.replace(/\s*m$/, ''));
            expect(aH + bH + cH).toBe(100);
          }
        }
      }
    }

    expect(checkedBonds).toBeGreaterThanOrEqual(110);
  });
});

describe('NAF421 Mathematical Verification (MVR Notation, Friendly Division Remainders & Value for Money)', () => {
  const outcome = getOutcome('NAF421');

  it('verifies division remainder fractions mathematically equal their terminating decimals with divisors in {2, 4, 5, 10}', () => {
    let checkedDivisions = 0;
    let checkedMvrNotation = 0;
    let checkedMoneyBonds = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf421Generator.generate(
          makeConfig('NAF421', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Direct division prompts: "dividend ÷ divisor"
          const divPrompt = q.prompt.match(/(\d+)\s*÷\s*(\d+)/);
          if (divPrompt) {
            checkedDivisions++;
            const dividend = Number(divPrompt[1]);
            const divisor = Number(divPrompt[2]);
            expect([2, 4, 5, 10]).toContain(divisor);
            expect(dividend % divisor).not.toBe(0);

            const ansMatch = q.answer.match(
              /^(\d+)\s+(\d+)\/(\d+)\s*=\s*(\d+\.\d{1,2})$/,
            );
            expect(ansMatch).not.toBeNull();
            const whole = Number(ansMatch![1]);
            const num = Number(ansMatch![2]);
            const den = Number(ansMatch![3]);
            const decH = toHundredths(ansMatch![4]);

            // Simplified fraction check
            expect(gcd(num, den)).toBe(1);
            // Exact equality: (whole * den + num) / den === dividend / divisor === decH / 100
            expect((whole * den + num) * divisor).toBe(dividend * den);
            expect((whole * den + num) * 100).toBe(decH * den);
          }

          // Word problem sharing division: "<dividend> m of rope ... <divisor> pieces"
          const ropeMatch = q.prompt.match(
            /shares (\d+) m of rope equally into (\d+) pieces/,
          );
          if (ropeMatch) {
            checkedDivisions++;
            const dividend = Number(ropeMatch[1]);
            const divisor = Number(ropeMatch[2]);
            expect([2, 4, 5, 10]).toContain(divisor);

            const ansMatch = q.answer.match(
              /^(\d+)\s+(\d+)\/(\d+)\s*m\s*=\s*(\d+\.\d{1,2})\s*m$/,
            );
            expect(ansMatch).not.toBeNull();
            const whole = Number(ansMatch![1]);
            const num = Number(ansMatch![2]);
            const den = Number(ansMatch![3]);
            const decH = toHundredths(ansMatch![4]);
            expect(gcd(num, den)).toBe(1);
            expect((whole * den + num) * 100).toBe(decH * den);
            expect((whole * den + num) * divisor).toBe(dividend * den);
          }

          // Split canteen bill: "<friends> students ... MVR <bill>.00"
          const splitMatch = q.prompt.match(
            /^(\d+) students .* MVR (\d+)\.00 equally/,
          );
          if (splitMatch) {
            checkedDivisions++;
            const divisor = Number(splitMatch[1]);
            const dividend = Number(splitMatch[2]);
            expect([2, 4, 5, 10]).toContain(divisor);

            const ansMatch = q.answer.match(
              /^(\d+)\s+(\d+)\/(\d+)\s*Rufiyaa\s*=\s*MVR\s*(\d+\.\d{2})$/,
            );
            expect(ansMatch).not.toBeNull();
            const whole = Number(ansMatch![1]);
            const num = Number(ansMatch![2]);
            const den = Number(ansMatch![3]);
            const decH = toHundredths(ansMatch![4]);
            expect(gcd(num, den)).toBe(1);
            expect((whole * den + num) * 100).toBe(decH * den);
            expect((whole * den + num) * divisor).toBe(dividend * den);
          }

          // Rufiyaa & Laari notation: "Write <r> Rufiyaa and <l> Laari..."
          const rlMatch = q.prompt.match(
            /Write (\d+) Rufiyaa and (\d+) Laari/,
          );
          if (rlMatch) {
            checkedMvrNotation++;
            const r = Number(rlMatch[1]);
            const l = Number(rlMatch[2]);
            const ansMatch = q.answer.match(
              /^(\d+)\s+(\d+)\/100\s*=\s*MVR\s*(\d+\.\d{2})$/,
            );
            expect(ansMatch).not.toBeNull();
            expect(Number(ansMatch![1])).toBe(r);
            expect(Number(ansMatch![2])).toBe(l);
            expect(toHundredths(ansMatch![3])).toBe(r * 100 + l);
          }

          // MVR part-whole bonds
          if (q.visual?.type === 'part-whole-bond') {
            checkedMoneyBonds++;
            const wholeL = toHundredths(q.visual.whole);
            const leftL = toHundredths(q.visual.leftPart);
            const rightL = toHundredths(q.visual.rightPart);
            expect(leftL + rightL).toBe(wholeL);
            expect(toHundredths(q.answer)).toBe(rightL);
          }
        }
      }
    }

    expect(checkedDivisions).toBeGreaterThanOrEqual(24);
    expect(checkedMvrNotation).toBeGreaterThanOrEqual(12);
    expect(checkedMoneyBonds).toBeGreaterThanOrEqual(10);
  });
});
