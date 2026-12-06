import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naa605Generator } from './NAA605';
import { naa606Generator } from './NAA606';
import { naa607Generator } from './NAA607';
import { naa608Generator } from './NAA608';
import { nan604Generator } from './NAN604';

const ALL_OUTCOMES = syllabusData as SyllabusOutcome[];

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'NAN604', mod: nan604Generator },
  { code: 'NAA605', mod: naa605Generator },
  { code: 'NAA606', mod: naa606Generator },
  { code: 'NAA607', mod: naa607Generator },
  { code: 'NAA608', mod: naa608Generator },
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
    schoolName: 'Malé Primary School',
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
          out.push(
            ...Object.keys(q.visual.tickLabels),
            ...Object.values(q.visual.tickLabels),
          );
        }
        for (const m of q.visual.markers ?? []) {
          if (m.label) out.push(m.label);
        }
        for (const j of q.visual.jumps ?? []) {
          if (j.label) out.push(j.label);
        }
      } else if (q.visual.type === 'cartesian-4q') {
        for (const p of q.visual.points) {
          if (p.label) out.push(p.label);
        }
      } else if (q.visual.type === 'part-whole-bond') {
        out.push(q.visual.whole, q.visual.leftPart, q.visual.rightPart);
      }
    }
  }
  return out;
}

function parseWholeNumber(str: string): number {
  return Number(str.replace(/,/g, ''));
}

function roundHalfUpWhole(n: number, place: number): number {
  return Math.floor((n + Math.floor(place / 2)) / place) * place;
}

describe('Grade 6 Wave A Number, Patterns & Algebra Generators (NAN604–NAA608)', () => {
  describe('Shared invariants across all 5 generators', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code}: is strictly deterministic and diverges across different seeds (MV-4K9P vs MV-9R2T)`, () => {
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
        const outcome = getOutcome(code);

        for (const tier of TIERS) {
          const cfgA = makeConfig(code, tier, 8, 'MV-4K9P');
          const ws1 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          const ws2 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(ws1).toEqual(ws2);
          expect(ws1.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          const cfgB = makeConfig(code, tier, 8, 'MV-9R2T');
          const wsB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
          expect(ws1.questions).not.toEqual(wsB.questions);
        }
      });

      it(`${code}: produces exact counts (4, 6, 8, 10), zero duplicate questions, valid fields, and zero float drift`, () => {
        const outcome = getOutcome(code);
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            for (const seed of ['MV-4K9P', 'MV-9R2T', `MV-${tier.slice(0, 2).toUpperCase()}${count}`]) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(cfg.seed));

              expect(ws.questions).toHaveLength(count);
              const keys = ws.questions.map(
                (q) => `${q.prompt}::${q.dhivehiText ?? ''}::${JSON.stringify(q.visual ?? null)}`,
              );
              expect(new Set(keys).size).toBe(count);

              for (const q of ws.questions) {
                expect(q.prompt.trim().length).toBeGreaterThan(10);
                expect(q.answer.trim().length).toBeGreaterThan(0);
                expect(q.workingSteps && q.workingSteps.length >= 1).toBe(true);
                expect(q.marks).toBeGreaterThanOrEqual(1);
              }

              for (const s of collectAllStrings(ws)) {
                expect(s, `Float drift in ${code} (${tier}): "${s}"`).not.toMatch(
                  FLOAT_GLITCH_RE,
                );
              }
            }
          }
        }
      });
    }
  });

  describe('NAN604: Rounding whole numbers up to millions & decimals', () => {
    it('verifies exact whole-number and decimal rounding answers and estimation vocabulary', () => {
      const outcome = getOutcome('NAN604');
      const placeMap: Record<string, number> = {
        thousand: 1_000,
        'ten thousand': 10_000,
        'hundred thousand': 100_000,
        million: 1_000_000,
      };

      let wholeVerified = 0;
      let decimalVerified = 0;
      let hasEstimationVocab = false;

      for (const tier of TIERS) {
        const ws = nan604Generator.generate(
          makeConfig('NAN604', tier, 10, `MV-604-${tier}`),
          outcome,
          createRng(`MV-604-${tier}`),
        );

        for (const q of ws.questions) {
          if (/\b(approximately|about|nearest|estimate)\b/i.test(q.prompt)) {
            hasEstimationVocab = true;
          }

          // Direct whole number rounding check
          const wholeMatch = q.prompt.match(
            /round ([\d,]+) to the nearest (thousand|ten thousand|hundred thousand|million)\./i,
          );
          if (wholeMatch) {
            const n = parseWholeNumber(wholeMatch[1]);
            const place = placeMap[wholeMatch[2].toLowerCase()];
            const expected = roundHalfUpWhole(n, place).toLocaleString('en-US');
            expect(q.answer).toBe(expected);
            wholeVerified++;
          }

          // Direct 1 d.p. or 2 d.p. decimal rounding check
          const decMatch = q.prompt.match(
            /Round (\d+\.\d+) to (1|2) decimal places?/,
          );
          if (decMatch) {
            const raw = decMatch[1];
            const targetDp = Number(decMatch[2]);
            const [, frac] = raw.split('.');
            const intVal = Number(raw.replace('.', ''));
            const shift = frac.length - targetDp;
            const div = 10 ** shift;
            const rounded = Math.floor((intVal + Math.floor(div / 2)) / div);
            const expected = (rounded / 10 ** targetDp).toFixed(targetDp);
            expect(q.answer).toBe(expected);
            decimalVerified++;
          }
        }
      }

      expect(hasEstimationVocab).toBe(true);
      expect(wholeVerified).toBeGreaterThanOrEqual(3);
      expect(decimalVerified).toBeGreaterThanOrEqual(2);
    });

    it('includes place-value-chart and number-line visuals with clean integer ticks', () => {
      const outcome = getOutcome('NAN604');
      const ws = nan604Generator.generate(
        makeConfig('NAN604', 'support', 10, 'MV-604VIS'),
        outcome,
        createRng('MV-604VIS'),
      );
      expect(ws.questions.some((q) => q.visual?.type === 'place-value-chart')).toBe(true);
      const nls = ws.questions.filter((q) => q.visual?.type === 'number-line');
      expect(nls.length).toBeGreaterThanOrEqual(2);
      for (const q of nls) {
        if (q.visual?.type === 'number-line') {
          expect(Number.isInteger(q.visual.min)).toBe(true);
          expect(Number.isInteger(q.visual.max)).toBe(true);
          expect(Number.isInteger(q.visual.step)).toBe(true);
        }
      }
    });
  });

  describe('NAA605: Integer, fraction & decimal sequences', () => {
    it('verifies exact constant step in integer and decimal sequences and integer-tick number lines', () => {
      const outcome = getOutcome('NAA605');
      let intSeqVerified = 0;
      let decSeqVerified = 0;

      for (const tier of TIERS) {
        const ws = naa605Generator.generate(
          makeConfig('NAA605', tier, 10, `MV-605-${tier}`),
          outcome,
          createRng(`MV-605-${tier}`),
        );

        for (const q of ws.questions) {
          if (q.visual?.type === 'number-line') {
            expect(Number.isInteger(q.visual.min)).toBe(true);
            expect(Number.isInteger(q.visual.max)).toBe(true);
            expect(Number.isInteger(q.visual.step)).toBe(true);
            expect(q.visual.tickLabels).toBeDefined();
          }

          // Verify constant-step integer sequence continuation: "a, b, c, d, ___, ___"
          const intMatch = q.prompt.match(
            /(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*___,\s*___/,
          );
          if (intMatch && !q.prompt.includes('Look closely at how this pattern grows')) {
            const t = [1, 2, 3, 4].map((i) => Number(intMatch[i]));
            const d1 = t[1] - t[0];
            const d2 = t[2] - t[1];
            const d3 = t[3] - t[2];
            expect(d1).toBe(d2);
            expect(d2).toBe(d3);
            const expectedNext = `${t[3] + d1}, ${t[3] + 2 * d1}`;
            expect(q.answer).toContain(expectedNext);
            intSeqVerified++;
          }

          // Verify decimal sequence continuation: "a.x, b.y, c.z, d.w, ___, ___"
          const decMatch = q.prompt.match(
            /(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*(\d+\.\d+),\s*___,\s*___/,
          );
          if (decMatch) {
            const dp = decMatch[1].split('.')[1].length;
            const scale = 10 ** dp;
            const t = [1, 2, 3, 4].map((i) => Math.round(Number(decMatch[i]) * scale));
            const d1 = t[1] - t[0];
            const d2 = t[2] - t[1];
            const d3 = t[3] - t[2];
            expect(d1).toBe(d2);
            expect(d2).toBe(d3);
            const next1 = ((t[3] + d1) / scale).toFixed(dp);
            const next2 = ((t[3] + 2 * d1) / scale).toFixed(dp);
            expect(q.answer).toContain(`${next1}, ${next2}`);
            decSeqVerified++;
          }
        }
      }

      expect(intSeqVerified).toBeGreaterThanOrEqual(2);
      expect(decSeqVerified).toBeGreaterThanOrEqual(2);
    });
  });

  describe('NAA606: Tables of values & 4-quadrant Cartesian plane', () => {
    it('covers all 4 quadrants, plotInAnswerOnly, showQuadrantLabels on Support/Core, and maxX/maxY in 4..6', () => {
      const outcome = getOutcome('NAA606');
      let seenQ1 = false;
      let seenQ2 = false;
      let seenQ3 = false;
      let seenQ4 = false;
      let seenPlotInAnswerOnly = false;
      let seenReadPlotted = false;
      let seenDotArray = false;

      for (const tier of TIERS) {
        const ws = naa606Generator.generate(
          makeConfig('NAA606', tier, 10, `MV-606-${tier}`),
          outcome,
          createRng(`MV-606-${tier}`),
        );

        for (const q of ws.questions) {
          if (q.visual?.type === 'dot-array') {
            seenDotArray = true;
          }
          if (q.visual?.type === 'cartesian-4q') {
            const mx = q.visual.maxX ?? 5;
            const my = q.visual.maxY ?? 5;
            expect(mx).toBeGreaterThanOrEqual(4);
            expect(mx).toBeLessThanOrEqual(6);
            expect(my).toBeGreaterThanOrEqual(4);
            expect(my).toBeLessThanOrEqual(6);

            if (tier === 'support' || tier === 'core') {
              expect(q.visual.showQuadrantLabels).toBe(true);
            }

            for (const pt of q.visual.points) {
              expect(Math.abs(pt.x)).toBeLessThanOrEqual(mx);
              expect(Math.abs(pt.y)).toBeLessThanOrEqual(my);
              if (pt.x > 0 && pt.y > 0) seenQ1 = true;
              if (pt.x < 0 && pt.y > 0) seenQ2 = true;
              if (pt.x < 0 && pt.y < 0) seenQ3 = true;
              if (pt.x > 0 && pt.y < 0) seenQ4 = true;
              if (pt.plotInAnswerOnly) seenPlotInAnswerOnly = true;
              else seenReadPlotted = true;
            }
          }

          // Verify decreasing table rule: y = C − x
          const decTab = q.prompt.match(/y = (\d+) − x.*x = \[1, 2, 3, 4, 5\]/);
          if (decTab) {
            const c = Number(decTab[1]);
            expect(q.answer).toContain(String(c - 4));
            expect(q.answer).toContain(String(c - 5));
          }
        }
      }

      expect(seenQ1 && seenQ2 && seenQ3 && seenQ4).toBe(true);
      expect(seenPlotInAnswerOnly).toBe(true);
      expect(seenReadPlotted).toBe(true);
      expect(seenDotArray).toBe(true);
    });
  });

  describe('NAA607: Translating between scenarios and algebraic expressions', () => {
    it('produces accurate algebraic expressions and reuses part-whole-bond visuals', () => {
      const outcome = getOutcome('NAA607');
      let bondCount = 0;
      let exprVerified = 0;

      for (const tier of TIERS) {
        const ws = naa607Generator.generate(
          makeConfig('NAA607', tier, 10, `MV-607-${tier}`),
          outcome,
          createRng(`MV-607-${tier}`),
        );

        for (const q of ws.questions) {
          if (q.visual?.type === 'part-whole-bond') {
            bondCount++;
          }

          // Verify "k times v" / "the product of k and v" -> kv
          const mulPhrase = q.prompt.match(
            /"(?:(\d+) times ([a-z])|the product of (\d+) and ([a-z])|(\d+) groups of ([a-z]))"/,
          );
          if (mulPhrase) {
            const k = mulPhrase[1] ?? mulPhrase[3] ?? mulPhrase[5];
            const v = mulPhrase[2] ?? mulPhrase[4] ?? mulPhrase[6];
            expect(q.answer).toBe(`${k}${v}`);
            exprVerified++;
          }

          // Verify "v divided by k" -> v/k
          const divPhrase = q.prompt.match(/"([a-z]) (?:divided by|shared equally among) (\d+)/);
          if (divPhrase) {
            expect(q.answer).toBe(`${divPhrase[1]}/${divPhrase[2]}`);
            exprVerified++;
          }

          // Verify part-whole bond missing whole: whole === left + right
          if (q.visual?.type === 'part-whole-bond' && q.visual.missingSlot === 'whole') {
            expect(q.answer).toBe(`${q.visual.leftPart} + ${q.visual.rightPart}`);
            exprVerified++;
          }
        }
      }

      expect(bondCount).toBeGreaterThanOrEqual(3);
      expect(exprVerified).toBeGreaterThanOrEqual(4);
    });
  });

  describe('NAA608: Substitution, like terms, and exact-integer linear equations', () => {
    it('verifies every linear equation solves to an exact integer that satisfies LHS === RHS, plus substitution accuracy', () => {
      const outcome = getOutcome('NAA608');
      let eqChecked = 0;
      let subChecked = 0;

      for (const tier of TIERS) {
        for (const seed of ['MV-608A', 'MV-608B', 'MV-608C']) {
          const ws = naa608Generator.generate(
            makeConfig('NAA608', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            // 1. Check 1-step & 2-step equations: [a]v [+/- b] = rhs
            const eqMatch = q.prompt.match(
              /equation (\d*)([a-z])(?:\s*([+-])\s*(\d+))?\s*=\s*(\d+)/,
            );
            if (eqMatch) {
              const a = eqMatch[1] ? Number(eqMatch[1]) : 1;
              const v = eqMatch[2];
              const op = eqMatch[3];
              const b = eqMatch[4] ? Number(eqMatch[4]) : 0;
              const rhs = Number(eqMatch[5]);

              const solMatch = q.answer.match(new RegExp(`${v}\\s*=\\s*(-?\\d+)`));
              expect(solMatch, `Missing integer solution in "${q.answer}"`).not.toBeNull();
              const xSol = Number(solMatch![1]);
              expect(Number.isInteger(xSol)).toBe(true);

              const lhs = op === '+' ? a * xSol + b : op === '-' ? a * xSol - b : a * xSol;
              expect(lhs).toBe(rhs);
              eqChecked++;
            }

            // 2. Check combined-term equations: c1*v + c2*v + b = rhs
            const combEqMatch = q.prompt.match(
              /(\d+)([a-z])\s*\+\s*(\d+)\2\s*\+\s*(\d+)\s*=\s*(\d+)/,
            );
            if (combEqMatch) {
              const c1 = Number(combEqMatch[1]);
              const v = combEqMatch[2];
              const c2 = Number(combEqMatch[3]);
              const b = Number(combEqMatch[4]);
              const rhs = Number(combEqMatch[5]);

              const solMatch = q.answer.match(new RegExp(`${v}\\s*=\\s*(-?\\d+)`));
              expect(solMatch).not.toBeNull();
              const xSol = Number(solMatch![1]);
              expect((c1 + c2) * xSol + b).toBe(rhs);
              eqChecked++;
            }

            // 3. Check 2-step substitution: "Find the value of ax +/- b when v = val"
            const sub2Match = q.prompt.match(
              /Find the value of (\d+)([a-z])\s*([+-])\s*(\d+) when \2 = (\d+)/,
            );
            if (sub2Match) {
              const a = Number(sub2Match[1]);
              const op = sub2Match[3];
              const b = Number(sub2Match[4]);
              const val = Number(sub2Match[5]);
              const expected = op === '+' ? a * val + b : a * val - b;
              expect(Number(q.answer)).toBe(expected);
              subChecked++;
            }

            // 4. Check 2-variable substitution: "Evaluate ax + by (- c) when x = X and y = Y"
            const sub2vMatch = q.prompt.match(
              /Evaluate (\d+)x\s*\+\s*(\d+)y(?:\s*-\s*(\d+))? when x = (\d+) and y = (\d+)/,
            );
            if (sub2vMatch) {
              const a = Number(sub2vMatch[1]);
              const b = Number(sub2vMatch[2]);
              const c = sub2vMatch[3] ? Number(sub2vMatch[3]) : 0;
              const xv = Number(sub2vMatch[4]);
              const yv = Number(sub2vMatch[5]);
              expect(Number(q.answer)).toBe(a * xv + b * yv - c);
              subChecked++;
            }
          }
        }
      }

      expect(eqChecked).toBeGreaterThanOrEqual(15);
      expect(subChecked).toBeGreaterThanOrEqual(8);
    });
  });
});
