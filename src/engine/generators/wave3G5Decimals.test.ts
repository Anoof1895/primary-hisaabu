import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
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
import { naf521Generator } from './NAF521';
import { naf522Generator } from './NAF522';
import { naf523Generator } from './NAF523';
import { naf524Generator } from './NAF524';

const outcomesByCode = new Map<string, SyllabusOutcome>(
  (syllabusData as SyllabusOutcome[]).map((o) => [o.code, o]),
);

const GENERATORS: ReadonlyArray<{ code: string; mod: GeneratorModule }> = [
  { code: 'NAF521', mod: naf521Generator },
  { code: 'NAF522', mod: naf522Generator },
  { code: 'NAF523', mod: naf523Generator },
  { code: 'NAF524', mod: naf524Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-G5D1', 'MV-G5D2', 'MV-G5D3', 'MV-G5D4', 'MV-G5D5'] as const;

const FLOAT_GLITCH_RE = /\.\d{5,}/;

function makeConfig(
  outcomeCode: string,
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode,
    tier: 'core',
    questionCount: 6,
    seed: 'MV-G5D1',
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'FAEC',
    ...overrides,
  };
}

function collectAllStringsFromQuestion(q: QuestionItem): string[] {
  const strings: string[] = [q.prompt, q.answer];
  if (q.workingSteps) {
    strings.push(...q.workingSteps);
  }
  if (q.visual) {
    strings.push(JSON.stringify(q.visual));
  }
  return strings;
}

function parseToThousandths(raw: string): number {
  const cleaned = raw.trim().replace(/,/g, '');
  const mixed = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    return Math.round(
      (Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])) * 1000,
    );
  }
  const frac = cleaned.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    return Math.round((Number(frac[1]) / Number(frac[2])) * 1000);
  }
  return Math.round(Number(cleaned) * 1000);
}

function parseExpandedSumToThousandths(expr: string): number {
  return expr
    .split('+')
    .map((part) => parseToThousandths(part))
    .reduce((acc, v) => acc + v, 0);
}

function parseToHundredths(raw: string): number {
  return Math.round(Number(raw.trim()) * 100);
}

function assertMaxDecimalPlaces(text: string, maxDp: number): void {
  const matches = text.match(/\b\d+\.\d+\b/g) ?? [];
  for (const m of matches) {
    const frac = m.split('.')[1];
    expect(
      frac.length,
      `Decimal "${m}" in "${text}" exceeds ${maxDp} decimal places`,
    ).toBeLessThanOrEqual(maxDp);
  }
}

describe('Wave 3 Grade 5 Decimals (NAF521–NAF524) — Shared Invariants', () => {
  it('exposes expected metadata and defaultLayout two-column for all 4 outcomes', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = outcomesByCode.get(code);
      expect(outcome).toBeDefined();
      expect(mod.outcomeCode).toBe(code);
      expect(mod.defaultLayout).toBe('two-column');
    }
  });

  it('is strictly deterministic for identical seeds across all 4 outcomes and all 3 tiers', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = outcomesByCode.get(code)!;
      for (const tier of TIERS) {
        const cfg = makeConfig(code, { tier, questionCount: 10, seed: 'MV-DET9' });
        const ws1 = mod.generate(cfg, outcome, createRng(cfg.seed));
        const ws2 = mod.generate(cfg, outcome, createRng(cfg.seed));
        expect(ws1).toEqual(ws2);
      }
    }
  });

  it('produces distinct worksheets across different seeds for all 4 outcomes and all 3 tiers', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = outcomesByCode.get(code)!;
      for (const tier of TIERS) {
        const cfgA = makeConfig(code, { tier, questionCount: 8, seed: 'MV-AAAA' });
        const cfgB = makeConfig(code, { tier, questionCount: 8, seed: 'MV-ZZZZ' });
        const wsA = mod.generate(cfgA, outcome, createRng(cfgA.seed));
        const wsB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
        expect(wsA.questions.map((q) => q.answer)).not.toEqual(
          wsB.questions.map((q) => q.answer),
        );
      }
    }
  });

  it('produces exact question counts (4, 6, 8, 10) with zero duplicate prompts and zero float glitches', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = outcomesByCode.get(code)!;
      for (const tier of TIERS) {
        for (const questionCount of COUNTS) {
          for (const seed of SEEDS) {
            const cfg = makeConfig(code, { tier, questionCount, seed });
            const ws = mod.generate(cfg, outcome, createRng(seed));

            expect(ws.questions).toHaveLength(questionCount);
            expect(ws.layout).toBe('two-column');
            expect(ws.title).toBe(outcome.shortTitle);
            expect(ws.instructions.length).toBeGreaterThan(10);
            expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(3);

            const seenPrompts = new Set<string>();
            const seenIds = new Set<string>();

            ws.questions.forEach((q, idx) => {
              expect(q.number).toBe(idx + 1);
              expect(q.id).toBe(`${code.toLowerCase()}-q${idx + 1}`);
              expect(q.prompt.trim().length).toBeGreaterThan(0);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.workingSteps && q.workingSteps.length).toBeGreaterThan(0);
              expect(q.marks && q.marks >= 1).toBe(true);
              expect(q.answerLines && q.answerLines >= 1).toBe(true);

              expect(seenIds.has(q.id)).toBe(false);
              seenIds.add(q.id);

              expect(
                seenPrompts.has(q.prompt),
                `Duplicate prompt in ${code} (${tier}, count=${questionCount}, seed=${seed}): ${q.prompt}`,
              ).toBe(false);
              seenPrompts.add(q.prompt);

              for (const text of collectAllStringsFromQuestion(q)) {
                expect(
                  FLOAT_GLITCH_RE.test(text),
                  `Floating-point glitch in ${code} (${tier}, seed=${seed}): ${text}`,
                ).toBe(false);
              }
            });
          }
        }
      }
    }
  });
});

describe('NAF521 — Thousandths & Decimal Partitioning (3 d.p.)', () => {
  const outcome = outcomesByCode.get('NAF521')!;

  it('respects 3 d.p. bounds and verifies place-value charts, bonds, and partitions', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf521Generator.generate(
          makeConfig('NAF521', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const charts = ws.questions.filter(
          (q) => q.visual?.type === 'decimal-place-value',
        );
        const bonds = ws.questions.filter(
          (q) => q.visual?.type === 'part-whole-bond',
        );
        expect(charts.length).toBeGreaterThanOrEqual(1);
        expect(bonds.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          assertMaxDecimalPlaces(q.prompt, 3);
          assertMaxDecimalPlaces(q.answer, 3);

          if (q.visual?.type === 'decimal-place-value') {
            expect(q.visual.variant).toBe('comparison-table');
            const row = q.visual.rows[0];
            const dpIdx = q.visual.decimalPointAfterIndex;
            const intPart = row.values
              .slice(0, dpIdx + 1)
              .map(String)
              .join('');
            const fracPart = row.values
              .slice(dpIdx + 1)
              .map(String)
              .join('');
            const expectedDec = `${Number(intPart)}.${fracPart}`;
            expect(q.answer).toContain(expectedDec);
          }

          if (q.visual?.type === 'part-whole-bond') {
            const v = q.visual;
            const wTh = parseToThousandths(v.whole);
            const lTh = parseToThousandths(v.leftPart);
            const rTh = parseToThousandths(v.rightPart);
            expect(lTh + rTh).toBe(wTh);
            const target =
              v.missingSlot === 'whole'
                ? wTh
                : v.missingSlot === 'left'
                  ? lTh
                  : rTh;
            expect(parseToThousandths(q.answer)).toBe(target);
          }

          // Verify partitioning answers like "6 + 2/10 + 5/100 + 3/1000"
          const partMatch = q.prompt.match(/partition (\d+\.\d{1,3})/i);
          if (partMatch && !q.answer.includes('=')) {
            expect(parseExpandedSumToThousandths(q.answer)).toBe(
              parseToThousandths(partMatch[1]),
            );
          }
        }

        if (tier === 'challenge') {
          const hasZeroPlaceholder = ws.questions.some((q) =>
            /\b\d+\.0\d{1,2}\b|\b\d+\.\d0\d\b/.test(`${q.prompt} ${q.answer}`),
          );
          expect(hasZeroPlaceholder).toBe(true);
        }
      }
    }
  });
});

describe('NAF522 — Comparing & Ordering Decimals (3 d.p.)', () => {
  const outcome = outcomesByCode.get('NAF522')!;

  it('respects 3 d.p. bounds and mathematically verifies comparisons, orderings, and visuals', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf522Generator.generate(
          makeConfig('NAF522', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const tables = ws.questions.filter(
          (q) => q.visual?.type === 'decimal-place-value',
        );
        const lines = ws.questions.filter(
          (q) => q.visual?.type === 'number-line',
        );
        expect(tables.length).toBeGreaterThanOrEqual(1);
        expect(lines.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          assertMaxDecimalPlaces(q.prompt, 3);
          assertMaxDecimalPlaces(q.answer, 3);

          // Verify binary comparison answers: "a < b", "a > b", "a = b"
          const cmpMatch = q.answer.match(
            /^(\d+(?:\.\d{1,3})?)\s*([<>=])\s*(\d+(?:\.\d{1,3})?)$/,
          );
          if (cmpMatch) {
            const aTh = parseToThousandths(cmpMatch[1]);
            const sym = cmpMatch[2];
            const bTh = parseToThousandths(cmpMatch[3]);
            if (sym === '<') expect(aTh).toBeLessThan(bTh);
            if (sym === '>') expect(aTh).toBeGreaterThan(bTh);
            if (sym === '=') expect(aTh).toBe(bTh);
          }

          // Verify ordered list answers (comma-separated decimals)
          if (
            /smallest to largest|lightest to heaviest/i.test(q.prompt) &&
            /^\d/.test(q.answer)
          ) {
            const vals = q.answer
              .split(',')
              .map((s) => parseToThousandths(s.replace(/kg/i, '')));
            for (let i = 1; i < vals.length; i++) {
              expect(vals[i]).toBeGreaterThanOrEqual(vals[i - 1]);
            }
          }

          if (
            /largest to smallest/i.test(q.prompt) &&
            /^\d/.test(q.answer)
          ) {
            const sep = q.answer.includes('>') ? '>' : ',';
            const vals = q.answer.split(sep).map((s) => parseToThousandths(s));
            for (let i = 1; i < vals.length; i++) {
              expect(vals[i]).toBeLessThanOrEqual(vals[i - 1]);
            }
          }

          // Verify hidden marker on number line matches answer
          if (q.visual?.type === 'number-line') {
            const hiddenMarker = q.visual.markers?.find((m) => m.hidden);
            if (hiddenMarker) {
              expect(Math.round(hiddenMarker.value * 1000)).toBe(
                parseToThousandths(q.answer),
              );
            }
          }
        }
      }
    }
  });
});

describe('NAF523 — Adding, Subtracting & Rounding Decimals (2 d.p.)', () => {
  const outcome = outcomesByCode.get('NAF523')!;

  it('verifies exact arithmetic for bonds, counters, same/different d.p. ops, rounding, and MVR problems', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf523Generator.generate(
          makeConfig('NAF523', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        if (tier === 'core') {
          const counterCharts = ws.questions.filter(
            (q) =>
              q.visual?.type === 'decimal-place-value' &&
              q.visual.variant === 'counters',
          );
          expect(counterCharts.length).toBeGreaterThanOrEqual(1);
        }

        for (const q of ws.questions) {
          assertMaxDecimalPlaces(q.prompt, 2);
          assertMaxDecimalPlaces(q.answer, 2);

          // Verify decimal-grid-100 bond to 1
          if (q.visual?.type === 'decimal-grid-100') {
            expect(q.visual.shadedCount + parseToHundredths(q.answer)).toBe(100);
          }

          // Verify part-whole-bond
          if (q.visual?.type === 'part-whole-bond') {
            const wH = parseToHundredths(q.visual.whole);
            const lH = parseToHundredths(q.visual.leftPart);
            const rH = parseToHundredths(q.visual.rightPart);
            expect(lH + rH).toBe(wH);
            expect(parseToHundredths(q.answer)).toBe(rH);
          }

          // Verify counters chart sum
          if (
            q.visual?.type === 'decimal-place-value' &&
            q.visual.variant === 'counters'
          ) {
            const rowSumH = q.visual.rows.reduce((sum, row) => {
              const ones = Number(row.values[0]) || 0;
              const tenths = Number(row.values[1]) || 0;
              const hundredths = Number(row.values[2]) || 0;
              return sum + ones * 100 + tenths * 10 + hundredths;
            }, 0);
            expect(parseToHundredths(q.answer)).toBe(rowSumH);
          }

          // Verify direct addition/subtraction prompts
          const addMatch = q.prompt.match(
            /(?:points:|sum:)\s*(\d+(?:\.\d{1,2})?)\s*\+\s*(\d+(?:\.\d{1,2})?)$/,
          );
          if (addMatch) {
            expect(parseToHundredths(q.answer)).toBe(
              parseToHundredths(addMatch[1]) + parseToHundredths(addMatch[2]),
            );
          }

          const subMatch = q.prompt.match(
            /(?:decimals:|Calculate)\s*(\d+(?:\.\d{1,2})?)\s*−\s*(\d+(?:\.\d{1,2})?)/,
          );
          if (subMatch) {
            expect(parseToHundredths(q.answer)).toBe(
              parseToHundredths(subMatch[1]) - parseToHundredths(subMatch[2]),
            );
          }

          // Verify rounding to nearest whole
          const rndWholeMatch = q.prompt.match(
            /^Round (\d+\.\d{2}) to the nearest whole number\.$/,
          );
          if (rndWholeMatch) {
            const expected = Math.floor((parseToHundredths(rndWholeMatch[1]) + 50) / 100);
            expect(Number(q.answer)).toBe(expected);
          }

          // Verify rounding to 1 d.p.
          const rnd1dpMatch = q.prompt.match(
            /^Round (\d+\.\d{2}) to 1 decimal place/,
          );
          if (rnd1dpMatch) {
            const expectedTenths = Math.floor(
              (parseToHundredths(rnd1dpMatch[1]) + 5) / 10,
            );
            expect(Math.round(Number(q.answer) * 10)).toBe(expectedTenths);
          }
        }
      }
    }
  });
});

describe('NAF524 — Decimal Number Sequences', () => {
  const outcome = outcomesByCode.get('NAF524')!;

  it('verifies exact decimal sequence arithmetic, rules, and number-line jump chains', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf524Generator.generate(
          makeConfig('NAF524', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const nlQuestions = ws.questions.filter(
          (q) => q.visual?.type === 'number-line',
        );
        expect(nlQuestions.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          assertMaxDecimalPlaces(q.prompt, 2);
          assertMaxDecimalPlaces(q.answer, 2);

          // Verify number-line jumps chain cleanly & hidden landing marker equals answer
          if (q.visual?.type === 'number-line') {
            const nl = q.visual as Extract<QuestionVisual, { type: 'number-line' }>;
            expect(nl.jumps && nl.jumps.length).toBeGreaterThanOrEqual(3);
            const jumps = nl.jumps!;
            for (let i = 1; i < jumps.length; i++) {
              expect(Math.round(jumps[i].from * 100)).toBe(
                Math.round(jumps[i - 1].to * 100),
              );
            }
            const hiddenMarker = nl.markers?.find((m) => m.hidden);
            expect(hiddenMarker).toBeDefined();
            const finalLandingH = Math.round(jumps[jumps.length - 1].to * 100);
            expect(Math.round(hiddenMarker!.value * 100)).toBe(finalLandingH);
            expect(parseToHundredths(q.answer)).toBe(finalLandingH);
          }

          // Verify "next two terms" arithmetic sequences
          const contMatch = q.prompt.match(
            /^Continue.*next two terms:\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*___,\s*___$/,
          );
          if (contMatch) {
            const t0 = parseToHundredths(contMatch[1]);
            const t1 = parseToHundredths(contMatch[2]);
            const t2 = parseToHundredths(contMatch[3]);
            const t3 = parseToHundredths(contMatch[4]);
            const step = t1 - t0;
            expect(t2 - t1).toBe(step);
            expect(t3 - t2).toBe(step);
            const ansParts = q.answer.split(',').map(parseToHundredths);
            expect(ansParts).toEqual([t3 + step, t3 + 2 * step]);
          }

          // Verify "State the rule and write the next two terms" sequences
          const ruleNextMatch = q.prompt.match(
            /^State the rule and write the next two terms:\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*___,\s*___$/,
          );
          if (ruleNextMatch) {
            const t0 = parseToHundredths(ruleNextMatch[1]);
            const t1 = parseToHundredths(ruleNextMatch[2]);
            const t3 = parseToHundredths(ruleNextMatch[4]);
            const step = t1 - t0;
            const nextPart = q.answer.split('Next:')[1];
            expect(nextPart).toBeDefined();
            const ansParts = nextPart.split(',').map(parseToHundredths);
            expect(ansParts).toEqual([t3 + step, t3 + 2 * step]);
          }

          // Verify "missing first term" arithmetic sequences
          const firstMatch = q.prompt.match(
            /missing first term[^:]*:\s*___,\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+)$/,
          );
          if (firstMatch) {
            const t1 = parseToHundredths(firstMatch[1]);
            const t2 = parseToHundredths(firstMatch[2]);
            const step = t2 - t1;
            expect(parseToHundredths(q.answer)).toBe(t1 - step);
          }
        }
      }
    }
  });
});
