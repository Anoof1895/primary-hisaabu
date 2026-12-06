import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { gcd } from '../fractions';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf617Generator } from './NAF617';
import { naf618Generator } from './NAF618';
import { nar619Generator } from './NAR619';
import { nar620Generator } from './NAR620';

const outcomesByCode = new Map<string, SyllabusOutcome>(
  (syllabusData as SyllabusOutcome[]).map((o) => [o.code, o]),
);

const GENERATORS: ReadonlyArray<{ code: string; mod: GeneratorModule }> = [
  { code: 'NAF617', mod: naf617Generator },
  { code: 'NAF618', mod: naf618Generator },
  { code: 'NAR619', mod: nar619Generator },
  { code: 'NAR620', mod: nar620Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-9R2T', 'MV-G6P1', 'MV-G6P2', 'MV-G6P3'] as const;

const FLOAT_GLITCH_RE = /\.\d{5,}/;

function makeConfig(
  outcomeCode: string,
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode,
    tier: 'core',
    questionCount: 6,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'FAEC',
    ...overrides,
  };
}

function collectAllStringsFromQuestion(q: QuestionItem): string[] {
  const strings: string[] = [q.prompt, q.answer];
  if (q.dhivehiText) {
    strings.push(q.dhivehiText);
  }
  if (q.workingSteps) {
    strings.push(...q.workingSteps);
  }
  if (q.visual) {
    strings.push(JSON.stringify(q.visual));
  }
  return strings;
}

function questionCompositeKey(q: QuestionItem): string {
  return `${q.prompt}||${q.dhivehiText ?? ''}||${q.visual ? JSON.stringify(q.visual) : ''}`;
}

/**
 * Parses a fraction ("3/5"), decimal ("0.6"), or percentage ("60%" or "12.5%")
 * into exact thousandths of 1 (i.e. 1 = 1000, 100% = 1000, 12.5% = 125).
 */
function parseFdpToThousandths(raw: string): number {
  const s = raw.trim();
  const pctMatch = s.match(/^(\d+(?:\.\d+)?)%$/);
  if (pctMatch) {
    return Math.round(Number(pctMatch[1]) * 10);
  }
  const fracMatch = s.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    return Math.round((Number(fracMatch[1]) / Number(fracMatch[2])) * 1000);
  }
  return Math.round(Number(s) * 1000);
}

function parseMvrToLaari(raw: string): number {
  const cleaned = raw.replace(/MVR/i, '').trim();
  return Math.round(Number(cleaned) * 100);
}

describe('Grade 6 Percentages & Ratio (NAF617–NAR620) — Shared Invariants', () => {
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
        const cfg = makeConfig(code, { tier, questionCount: 10, seed: 'MV-4K9P' });
        const ws1 = mod.generate(cfg, outcome, createRng(cfg.seed));
        const ws2 = mod.generate(cfg, outcome, createRng(cfg.seed));
        expect(ws1).toEqual(ws2);
      }
    }
  });

  it('produces distinct questions arrays for MV-4K9P vs MV-9R2T across all 4 outcomes and all 3 tiers', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = outcomesByCode.get(code)!;
      for (const tier of TIERS) {
        const cfgA = makeConfig(code, { tier, questionCount: 6, seed: 'MV-4K9P' });
        const cfgB = makeConfig(code, { tier, questionCount: 6, seed: 'MV-9R2T' });
        const wsA = mod.generate(cfgA, outcome, createRng(cfgA.seed));
        const wsB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
        expect(wsA.questions).not.toEqual(wsB.questions);
      }
    }
  });

  it('produces exact question counts (4, 6, 8, 10) with zero duplicates and zero float drift', () => {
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

            const seenComposite = new Set<string>();
            const seenIds = new Set<string>();

            ws.questions.forEach((q, idx) => {
              expect(q.number).toBe(idx + 1);
              expect(q.id).toBe(`${code.toLowerCase()}-q${idx + 1}`);
              expect(q.prompt.trim().length).toBeGreaterThan(10);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.workingSteps && q.workingSteps.length).toBeGreaterThanOrEqual(1);
              expect(q.marks && q.marks >= 1).toBe(true);
              expect(q.answerLines && q.answerLines >= 1).toBe(true);

              expect(seenIds.has(q.id)).toBe(false);
              seenIds.add(q.id);

              const compKey = questionCompositeKey(q);
              expect(
                seenComposite.has(compKey),
                `Duplicate question in ${code} (${tier}, count=${questionCount}, seed=${seed}): ${q.prompt}`,
              ).toBe(false);
              seenComposite.add(compKey);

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

describe('NAF617 — Equivalent Fractions, Decimals & Percentages', () => {
  const outcome = outcomesByCode.get('NAF617')!;

  it('includes valid decimal-grid-100 and double-number-line visuals and verifies exact F/D/P equivalence', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf617Generator.generate(
          makeConfig('NAF617', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const grids = ws.questions.filter(
          (q) => q.visual?.type === 'decimal-grid-100',
        );
        const dnls = ws.questions.filter(
          (q) => q.visual?.type === 'double-number-line',
        );
        expect(grids.length).toBeGreaterThanOrEqual(1);
        expect(dnls.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          // Verify decimal-grid-100 questions
          if (q.visual?.type === 'decimal-grid-100') {
            expect(q.visual.gridType).toBe('hundredths');
            expect(q.visual.shadedCount).toBeGreaterThan(0);
            expect(q.visual.shadedCount).toBeLessThan(100);

            if (/UNSHADED/i.test(q.prompt)) {
              const expectedPct = 100 - q.visual.shadedCount;
              const parts = q.answer.split(' and ');
              expect(parts).toHaveLength(2);
              expect(parseFdpToThousandths(parts[0])).toBe(expectedPct * 10);
              expect(parseFdpToThousandths(parts[1])).toBe(expectedPct * 10);
            } else if (/greater than or less than/i.test(q.prompt)) {
              const fracMatch = q.prompt.match(/(\d+\/\d+)/);
              expect(fracMatch).toBeTruthy();
              const fracPct = parseFdpToThousandths(fracMatch![1]) / 10;
              const diff = Math.abs(q.visual.shadedCount - fracPct);
              const word = q.visual.shadedCount > fracPct ? 'greater than' : 'less than';
              expect(q.answer).toBe(`${word} ${fracMatch![1]} by ${diff}%`);
            } else {
              const parts = q.answer.split(',').map((s) => s.trim());
              expect(parts).toHaveLength(3);
              const expectedTh = q.visual.shadedCount * 10;
              expect(parseFdpToThousandths(parts[0])).toBe(expectedTh);
              expect(parseFdpToThousandths(parts[1])).toBe(expectedTh);
              expect(parseFdpToThousandths(parts[2])).toBe(expectedTh);
              // Fraction must be in simplest form
              const [n, d] = parts[2].split('/').map(Number);
              expect(gcd(n, d)).toBe(1);
            }
          }

          // Verify double-number-line F/D/P alignment
          if (q.visual?.type === 'double-number-line') {
            expect(q.visual.variant).toBe('ratio');
            for (const tick of q.visual.ticks) {
              expect(parseFdpToThousandths(tick.topValue)).toBe(
                parseFdpToThousandths(tick.bottomValue),
              );
              if (tick.hideTopInQuestion) {
                expect(q.answer).toBe(tick.topValue);
              }
              if (tick.hideBottomInQuestion) {
                expect(q.answer).toBe(tick.bottomValue);
              }
            }
          }

          // Verify "Convert the fraction a/b to a decimal and a percentage"
          const f2dpMatch = q.prompt.match(/Convert the fraction (\d+\/\d+)/);
          if (f2dpMatch) {
            const target = parseFdpToThousandths(f2dpMatch[1]);
            const [dec, pct] = q.answer.split(' and ');
            expect(parseFdpToThousandths(dec)).toBe(target);
            expect(parseFdpToThousandths(pct)).toBe(target);
          }

          // Verify "Convert X% into a decimal and a fraction"
          const p2fdMatch = q.prompt.match(/^Convert (\d+%) into a decimal/);
          if (p2fdMatch) {
            const target = parseFdpToThousandths(p2fdMatch[1]);
            const [dec, frac] = q.answer.split(' and ');
            expect(parseFdpToThousandths(dec)).toBe(target);
            expect(parseFdpToThousandths(frac)).toBe(target);
            const [n, d] = frac.split('/').map(Number);
            expect(gcd(n, d)).toBe(1);
          }

          // Verify "Write the decimal X as a percentage and as a fraction"
          const d2fpMatch = q.prompt.match(/^Write the decimal (0\.\d+) as a percentage/);
          if (d2fpMatch) {
            const target = parseFdpToThousandths(d2fpMatch[1]);
            const [pct, frac] = q.answer.split(' and ');
            expect(parseFdpToThousandths(pct)).toBe(target);
            expect(parseFdpToThousandths(frac)).toBe(target);
            const [n, d] = frac.split('/').map(Number);
            expect(gcd(n, d)).toBe(1);
          }

          // Verify ordered lists (ascending / descending)
          if (/Order these values from smallest to largest/i.test(q.prompt)) {
            const vals = q.answer.split(',').map((s) => parseFdpToThousandths(s));
            expect(vals).toHaveLength(4);
            for (let i = 1; i < vals.length; i++) {
              expect(vals[i]).toBeGreaterThan(vals[i - 1]);
            }
          }
          if (/Order these values from largest to smallest/i.test(q.prompt)) {
            const vals = q.answer.split(',').map((s) => parseFdpToThousandths(s));
            expect(vals).toHaveLength(4);
            for (let i = 1; i < vals.length; i++) {
              expect(vals[i]).toBeLessThan(vals[i - 1]);
            }
          }
        }
      }
    }
  });
});

describe('NAF618 — Calculating Percentages, Discounts & Best Buys', () => {
  const outcome = outcomesByCode.get('NAF618')!;

  it('verifies percent-bar visuals (bracketHiddenInQuestion) and exact percentage / MVR discount & best-buy math', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = naf618Generator.generate(
          makeConfig('NAF618', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const bars = ws.questions.filter(
          (q) =>
            q.visual?.type === 'double-number-line' &&
            q.visual.variant === 'percent-bar',
        );
        expect(bars.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          // Verify percent-bar visual contract
          if (
            q.visual?.type === 'double-number-line' &&
            q.visual.variant === 'percent-bar'
          ) {
            expect(q.visual.bracketHiddenInQuestion).toBe(true);
            expect(q.visual.shadedPercent).toBeGreaterThan(0);
            expect(q.visual.shadedPercent).toBeLessThan(100);
            expect(q.visual.bracketLabel).toBeDefined();

            const totalMatch = q.visual.bottomLabel.match(/^(\d+)\s+(\S+)$/);
            const bracketMatch = q.visual.bracketLabel!.match(/^(\d+)\s+(\S+)$/);
            expect(totalMatch).toBeTruthy();
            expect(bracketMatch).toBeTruthy();
            const totalVal = Number(totalMatch![1]);
            const bracketVal = Number(bracketMatch![1]);
            expect(bracketVal * 100).toBe(totalVal * q.visual.shadedPercent!);
            expect(bracketMatch![2]).toBe(totalMatch![2]);
          }

          // Verify direct "Calculate P% of N"
          const dirMatch = q.prompt.match(/^Calculate (\d+)% of (\d+)/);
          if (dirMatch) {
            const pct = Number(dirMatch[1]);
            const total = Number(dirMatch[2]);
            expect(Number(q.answer) * 100).toBe(pct * total);
          }

          // Verify "Buy 2, get 1 free" support
          const b2g1Match = q.prompt.match(
            /"Buy 2, get 1 free" on a .+ costing MVR (\d+) each\. How much do you pay for 3 items/,
          );
          if (b2g1Match) {
            const p = Number(b2g1Match[1]);
            expect(q.answer).toBe(`Pay MVR ${2 * p}, save MVR ${p}`);
          }

          // Verify "Buy 1, get the 2nd at half price" core
          const b1hMatch = q.prompt.match(
            /"Buy 1, get the 2nd at half price" on a .+ priced at MVR (\d+) each/,
          );
          if (b1hMatch) {
            const p = Number(b1hMatch[1]);
            const saveLaari = (p * 100) / 2;
            const costLaari = p * 100 + saveLaari;
            const ansParts = q.answer.match(/Cost (MVR [\d.]+), save (MVR [\d.]+)/);
            expect(ansParts).toBeTruthy();
            expect(parseMvrToLaari(ansParts![1])).toBe(costLaari);
            expect(parseMvrToLaari(ansParts![2])).toBe(saveLaari);
          }

          // Verify Challenge "Buy 2, get 1 free" vs "P% off all 3 items"
          const bestB2G1 = q.prompt.match(
            /need 3 .+ normally priced at MVR (\d+) each\. Shop A offers "Buy 2, get 1 free"\. Shop B offers "(\d+)% off all 3 items"/,
          );
          if (bestB2G1) {
            const p = Number(bestB2G1[1]);
            const pctB = Number(bestB2G1[2]);
            const costA = 2 * p * 100;
            const costB = 3 * p * (100 - pctB);
            const expectedWinner = costA < costB ? 'Shop A' : 'Shop B';
            const expectedDiff = Math.abs(costA - costB);
            const ansMatch = q.answer.match(/^(Shop [AB]) by (MVR [\d.]+)$/);
            expect(ansMatch).toBeTruthy();
            expect(ansMatch![1]).toBe(expectedWinner);
            expect(parseMvrToLaari(ansMatch![2])).toBe(expectedDiff);
          }

          // Verify Challenge "Buy 1, get the 2nd at half price" vs "P% off both items"
          const bestB1H = q.prompt.match(
            /buy 2 .+ priced at MVR (\d+) each\. Shop A offers "Buy 1, get the 2nd at half price"\. Shop B offers "(\d+)% off both items"/,
          );
          if (bestB1H) {
            const p = Number(bestB1H[1]);
            const pctB = Number(bestB1H[2]);
            const costA = 150 * p; // 1.5 * p * 100
            const costB = 2 * p * (100 - pctB);
            const expectedWinner = costA < costB ? 'Shop A' : 'Shop B';
            const expectedDiff = Math.abs(costA - costB);
            const ansMatch = q.answer.match(/^(Shop [AB]) by (MVR [\d.]+)$/);
            expect(ansMatch).toBeTruthy();
            expect(ansMatch![1]).toBe(expectedWinner);
            expect(parseMvrToLaari(ansMatch![2])).toBe(expectedDiff);
          }
        }
      }
    }
  });
});

describe('NAR619 — Ratio Notation & Visual Models', () => {
  const outcome = outcomesByCode.get('NAR619')!;

  it('verifies ratio double-number-line proportionality, order-sensitive a:b vs b:a, and fraction-bar ratios', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nar619Generator.generate(
          makeConfig('NAR619', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const dnls = ws.questions.filter(
          (q) =>
            q.visual?.type === 'double-number-line' &&
            q.visual.variant === 'ratio',
        );
        expect(dnls.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          // Verify ratio double-number-line tick proportionality
          if (
            q.visual?.type === 'double-number-line' &&
            q.visual.variant === 'ratio'
          ) {
            const ticks = q.visual.ticks;
            expect(ticks.length).toBeGreaterThanOrEqual(5);
            expect(Number(ticks[0].topValue)).toBe(0);
            expect(Number(ticks[0].bottomValue)).toBe(0);
            const a = Number(ticks[1].topValue);
            const b = Number(ticks[1].bottomValue);
            expect(a).toBeGreaterThan(0);
            expect(b).toBeGreaterThan(0);

            for (let k = 0; k < ticks.length; k++) {
              const tkTop = Number(ticks[k].topValue);
              const tkBot = Number(ticks[k].bottomValue);
              expect(tkTop).toBe(k * a);
              expect(tkBot).toBe(k * b);
              // Cross-product proportionality check
              expect(tkTop * b).toBe(tkBot * a);

              if (ticks[k].hideTopInQuestion) {
                expect(q.answer).toContain(String(tkTop));
              }
              if (ticks[k].hideBottomInQuestion) {
                expect(q.answer).toContain(String(tkBot));
              }
            }
          }

          // Verify fraction-bar ratio models
          if (q.visual?.type === 'fraction-bar') {
            const bar = q.visual.bars[0];
            expect(bar.shaded + (bar.secondShaded ?? 0)).toBe(bar.denominator);
            if (/light-hatched parts to dark-shaded parts/i.test(q.prompt)) {
              expect(q.answer).toBe(
                `${bar.secondShaded}:${bar.shaded} and ${bar.secondShaded}:${bar.denominator}`,
              );
            } else {
              expect(q.answer).toBe(
                `${bar.shaded}:${bar.secondShaded} and ${bar.secondShaded}:${bar.shaded}`,
              );
            }
          }

          // Verify reverse-order statement "For every A ..., there are B ..."
          const revMatch = q.prompt.match(/^For every (\d+) .+, there are (\d+) /);
          if (revMatch) {
            expect(q.answer).toBe(`${revMatch[2]}:${revMatch[1]}`);
          }
        }
      }
    }
  });
});

describe('NAR620 — Equivalent Ratios & Simplest Form', () => {
  const outcome = outcomesByCode.get('NAR620')!;

  it('verifies simplest form gcd === 1, cross-product equality a*d === b*c, ratio-to-F/% links, and DNL proportionality', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nar620Generator.generate(
          makeConfig('NAR620', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );

        const dnls = ws.questions.filter(
          (q) =>
            q.visual?.type === 'double-number-line' &&
            q.visual.variant === 'ratio',
        );
        expect(dnls.length).toBeGreaterThanOrEqual(1);

        for (const q of ws.questions) {
          // Verify simplify ratio prompts: "Write/Express the ratio a:b in its simplest form"
          const simpMatch = q.prompt.match(
            /(?:Write|Express) the ratio (\d+):(\d+) in its simplest form/,
          );
          if (simpMatch) {
            const a = Number(simpMatch[1]);
            const b = Number(simpMatch[2]);
            const ansParts = q.answer.split(':').map(Number);
            expect(ansParts).toHaveLength(2);
            const [p, r] = ansParts;
            expect(gcd(p, r)).toBe(1);
            expect(a * r).toBe(b * p);
          }

          // Verify equivalent ratio missing term: "a:b = c:___" or "a:b = ___:d"
          const eqRight = q.prompt.match(/(\d+):(\d+) = (\d+):___/);
          if (eqRight) {
            const a = Number(eqRight[1]);
            const b = Number(eqRight[2]);
            const c = Number(eqRight[3]);
            const d = Number(q.answer);
            expect(Number.isInteger(d)).toBe(true);
            expect(a * d).toBe(b * c);
          }

          const eqLeft = q.prompt.match(/(\d+):(\d+) = ___:(\d+)/);
          if (eqLeft) {
            const a = Number(eqLeft[1]);
            const b = Number(eqLeft[2]);
            const d = Number(eqLeft[3]);
            const c = Number(q.answer);
            expect(Number.isInteger(c)).toBe(true);
            expect(a * d).toBe(b * c);
          }

          // Verify recipe scaling (NIE p. 60 style): "uses A ... for B people. How many ... for D people?"
          const recipeMatch = q.prompt.match(
            /uses (\d+) .+ for (\d+) people\. How many .+ for (\d+) people/,
          );
          if (recipeMatch) {
            const a = Number(recipeMatch[1]);
            const b = Number(recipeMatch[2]);
            const d = Number(recipeMatch[3]);
            const cMatch = q.answer.match(/^(\d+)\s+/);
            expect(cMatch).toBeTruthy();
            const c = Number(cMatch![1]);
            expect(a * d).toBe(b * c);
          }

          // Verify ratio-to-fraction-and-percentage connection
          const rfpSupport = q.prompt.match(
            /Two parts are in the ratio (\d+):(\d+)\. What fraction/,
          );
          if (rfpSupport) {
            const a = Number(rfpSupport[1]);
            const b = Number(rfpSupport[2]);
            const [frac, pct] = q.answer.split(' and ');
            const expectedTh = Math.round((a / (a + b)) * 1000);
            expect(parseFdpToThousandths(frac)).toBe(expectedTh);
            expect(parseFdpToThousandths(pct)).toBe(expectedTh);
            const [fn, fd] = frac.split('/').map(Number);
            expect(gcd(fn, fd)).toBe(1);
          }

          // Verify percent-to-simplest-ratio
          const p2rMatch = q.prompt.match(/(\d+)% of students choose football/);
          if (p2rMatch) {
            const pct = Number(p2rMatch[1]);
            const other = 100 - pct;
            const [p, r] = q.answer.split(':').map(Number);
            expect(gcd(p, r)).toBe(1);
            expect(pct * r).toBe(other * p);
          }

          // Verify double-number-line ticks & cross-product equality
          if (
            q.visual?.type === 'double-number-line' &&
            q.visual.variant === 'ratio'
          ) {
            const ticks = q.visual.ticks;
            const p = Number(ticks[1].topValue);
            const r = Number(ticks[1].bottomValue);
            expect(gcd(p, r)).toBe(1);
            for (let k = 0; k < ticks.length; k++) {
              const tkTop = Number(ticks[k].topValue);
              const tkBot = Number(ticks[k].bottomValue);
              expect(tkTop * r).toBe(tkBot * p);
            }
          }
        }
      }
    }
  });
});
