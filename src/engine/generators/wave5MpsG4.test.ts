import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { compareSymbol, mps401Generator } from './MPS401';
import { addMinutes, formatMvrFromLaari, mps402Generator, toLaari } from './MPS402';
import {
  digitSum,
  mps403Generator,
  solveNumberDetective,
  squareNumber,
  triangularNumber,
} from './MPS403';

const SYLLABUS = syllabusData as SyllabusOutcome[];
const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-9R2T', 'MV-7X3N'];

function getOutcome(code: string): SyllabusOutcome {
  const found = SYLLABUS.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Missing syllabus outcome ${code}`);
  }
  return found;
}

function runGenerator(
  generator: GeneratorModule,
  tier: DifficultyTier,
  questionCount: QuestionCount,
  seed: string,
) {
  const outcome = getOutcome(generator.outcomeCode);
  const rng = createRng(seed);
  const config: WorksheetConfig = {
    outcomeCode: generator.outcomeCode,
    tier,
    questionCount,
    seed: rng.seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Test School',
  };
  return generator.generate(config, outcome, rng);
}

describe('Wave 5 Grade 4 MPS Generators — Core Contract & Determinism', () => {
  const generators: readonly GeneratorModule[] = [
    mps401Generator,
    mps402Generator,
    mps403Generator,
  ];

  for (const gen of generators) {
    describe(gen.outcomeCode, () => {
      it('uses single-column defaultLayout', () => {
        expect(gen.defaultLayout).toBe('single-column');
        const ws = runGenerator(gen, 'core', 6, 'MV-4K9P');
        expect(ws.layout).toBe('single-column');
      });

      it('is deterministic for normalized seeds and varies across distinct seeds', () => {
        for (const tier of TIERS) {
          const wsUpper = runGenerator(gen, tier, 10, 'MV-4K9P');
          const wsLower = runGenerator(gen, tier, 10, '  mv-4k9p  ');
          const wsOther = runGenerator(gen, tier, 10, 'MV-9R2T');

          expect(wsUpper.questions).toEqual(wsLower.questions);
          const promptsA = wsUpper.questions.map((q) => q.prompt);
          const promptsB = wsOther.questions.map((q) => q.prompt);
          expect(promptsA).not.toEqual(promptsB);
        }
      });

      it('supports all 3 tiers × all 4 counts with zero duplicate prompts and non-empty answers/workingSteps', () => {
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const ws = runGenerator(gen, tier, count, 'MV-4K9P');
            expect(ws.questions).toHaveLength(count);
            expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(2);

            const seenPrompts = new Set<string>();
            for (const q of ws.questions) {
              expect(q.prompt.trim().length).toBeGreaterThan(20);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(Array.isArray(q.workingSteps)).toBe(true);
              expect((q.workingSteps ?? []).length).toBeGreaterThanOrEqual(1);
              expect(seenPrompts.has(q.prompt)).toBe(false);
              seenPrompts.add(q.prompt);
            }
          }
        }
      });
    });
  }
});

describe('MPS401 — Mathematical Verification of Reasoning, Errors & Connections', () => {
  it('mathematically verifies every generated calculation across all tiers and seeds', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = runGenerator(mps401Generator, tier, 10, seed);
        for (const q of ws.questions) {
          // 1. Addition strategy comparison
          const addMatch = q.prompt.match(/calculate the sum (\d+) \+ (\d+):/);
          if (addMatch) {
            const a = Number(addMatch[1]);
            const b = Number(addMatch[2]);
            expect(q.answer).toContain(`${a} + ${b} = ${a + b}`);
          }

          // 2. Subtraction error spotting (support)
          const subMatch = q.prompt.match(
            /find the difference (\d+) − (\d+) and wrote (\d+)/,
          );
          if (subMatch) {
            const a = Number(subMatch[1]);
            const b = Number(subMatch[2]);
            const wrong = Number(subMatch[3]);
            expect(wrong).not.toBe(a - b);
            expect(q.answer).toContain(`Correct difference = ${a - b}`);
          }

          // 3. Area model (1x2 or 2x2)
          if (q.visual?.type === 'area-model') {
            const topSum = q.visual.topParts.reduce((s, v) => s + v, 0);
            const leftSum = q.visual.leftParts.reduce((s, v) => s + v, 0);
            const expectedProduct = topSum * leftSum;
            expect(q.answer).toContain(`${expectedProduct}`);
          }

          // 4. Decimal grid (tenths or hundredths)
          if (q.visual?.type === 'decimal-grid-100') {
            if (q.visual.gridType === 'tenths') {
              const t = q.visual.shadedCount;
              expect(q.answer).toContain(`${t}/10`);
              expect(q.answer).toContain(`0.${t}`);
            } else {
              const h = q.visual.shadedCount;
              const dec = (h / 100).toFixed(2);
              expect(q.answer).toContain(`${h}/100 = ${dec}`);
              const cmpMatch = q.prompt.match(/Compare your decimal to (0\.\d)/);
              if (cmpMatch) {
                const rhs = Number(cmpMatch[1]);
                const sym = compareSymbol(h / 100, rhs);
                expect(q.answer).toContain(`${dec} ${sym} ${cmpMatch[1]}`);
              }
            }
          }

          // 5. Part-whole bond
          if (q.visual?.type === 'part-whole-bond') {
            const whole = Number(q.visual.whole);
            const right = Number(q.visual.rightPart);
            const multLeft = q.visual.leftPart.match(/^(\d+) × (\d+)$/);
            const left = multLeft
              ? Number(multLeft[1]) * Number(multLeft[2])
              : Number(q.visual.leftPart);
            expect(left + right).toBe(whole);
            expect(q.answer).toContain(`${right}`);
          }

          // 6. Product vs sum symbol comparison
          const prodSumMatch = q.prompt.match(
            /Compare the product of (\d+) and (\d+) with the sum of (\d+) and (\d+)/,
          );
          if (prodSumMatch) {
            const prod = Number(prodSumMatch[1]) * Number(prodSumMatch[2]);
            const sum = Number(prodSumMatch[3]) + Number(prodSumMatch[4]);
            const sym = compareSymbol(prod, sum);
            expect(q.answer).toContain(`Product = ${prod}, Sum = ${sum}`);
            expect(q.answer).toContain(`${prod} ${sym} ${sum}`);
          }

          // 7. Compensation strategy comparison
          const compMatch = q.prompt.match(
            /both calculate (\d+) \+ (\d+) using compensation/,
          );
          if (compMatch) {
            const exact = Number(compMatch[1]) + Number(compMatch[2]);
            expect(q.answer).toContain(`(${exact})`);
          }

          // 8. Perimeter vs Area error spot
          if (q.visual?.type === 'composite-grid' && q.visual.dimensions) {
            const l = Number(q.visual.dimensions.top.replace(/\D/g, ''));
            const w = Number(q.visual.dimensions.right.replace(/\D/g, ''));
            expect(q.answer).toContain(`${2 * (l + w)} m`);
            expect(q.answer).toContain(`${l * w} m²`);
          }

          // 9. Doubling and halving
          const dhMatch = q.prompt.match(/To compute (\d+) × (\d+) mentally/);
          if (dhMatch) {
            const exact = Number(dhMatch[1]) * Number(dhMatch[2]);
            expect(q.answer).toContain(`(${exact})`);
          }

          // 10. Multi-digit zero-borrowing subtraction
          const zeroBorrowMatch = q.prompt.match(
            /subtracted ([\d,]+) − ([\d,]+) and wrote ([\d,]+)/,
          );
          if (zeroBorrowMatch) {
            const a = Number(zeroBorrowMatch[1].replace(/,/g, ''));
            const b = Number(zeroBorrowMatch[2].replace(/,/g, ''));
            const wrong = Number(zeroBorrowMatch[3].replace(/,/g, ''));
            expect(wrong).not.toBe(a - b);
            expect(q.answer).toContain((a - b).toLocaleString('en-US'));
          }

          // 11. Fraction bar vs decimal comparison
          const fracDecMatch = q.prompt.match(
            /compares the fraction (\d+)\/(\d+).*with the decimal (0\.\d+)/,
          );
          if (fracDecMatch) {
            const v1 = Number(fracDecMatch[1]) / Number(fracDecMatch[2]);
            const v2 = Number(fracDecMatch[3]);
            const sym = compareSymbol(v1, v2);
            expect(q.answer).toContain(
              `${fracDecMatch[1]}/${fracDecMatch[2]} ${sym} ${fracDecMatch[3]}`,
            );
          }
        }
      }
    }
  });
});

describe('MPS402 — Mathematical Verification of MVR Budgets, Ferry Timelines & Perimeter/Area', () => {
  it('mathematically verifies every generated calculation across all tiers and seeds', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = runGenerator(mps402Generator, tier, 10, seed);
        for (const q of ws.questions) {
          // Every MPS402 prompt should ask for strategy/plan and reasonableness/check
          expect(q.prompt.toLowerCase()).toMatch(/strategy|plan/);
          expect(q.prompt.toLowerCase()).toMatch(/reasonable|check|verify|on time|enough/);

          // 1. Timeline ferry questions
          if (q.visual?.type === 'timeline') {
            const pts = q.visual.points;
            const jumps = q.visual.jumps;
            expect(pts.length).toBe(jumps.length + 1);

            const parseTime = (label: string) => {
              const [h, m] = label.split(':').map(Number);
              return { h, m };
            };
            const parseJumpMinutes = (label: string) => {
              const hm = label.match(/(\d+)\s*h\s*(\d+)\s*min/);
              if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
              const hOnly = label.match(/(\d+)\s*h/);
              if (hOnly) return Number(hOnly[1]) * 60;
              const mOnly = label.match(/(\d+)\s*min/);
              if (mOnly) return Number(mOnly[1]);
              throw new Error(`Unparsed timeline jump: ${label}`);
            };

            const start = parseTime(pts[0].label);
            let elapsed = 0;
            for (let idx = 0; idx < jumps.length; idx++) {
              elapsed += parseJumpMinutes(jumps[idx].label);
              const expectedPt = addMinutes(start.h, start.m, elapsed);
              expect(pts[idx + 1].label).toBe(expectedPt.label);
            }
            // Answer must reference either the final arrival or the start time (for backward planning)
            const mentionsEnd = q.answer.includes(pts[pts.length - 1].label);
            const mentionsStart = q.answer.includes(pts[0].label);
            expect(mentionsEnd || mentionsStart).toBe(true);
          }

          // 2. Composite-grid rectangle perimeter/area questions
          if (q.visual?.type === 'composite-grid' && q.visual.dimensions) {
            const l = Number(q.visual.dimensions.top.replace(/\D/g, ''));
            const w = Number(q.visual.dimensions.right.replace(/\D/g, ''));
            const expectedP = 2 * (l + w);
            const expectedA = l * w;

            const mentionsP = q.answer.includes(`${expectedP} m`);
            const mentionsA = q.answer.includes(`${expectedA} m²`);
            expect(mentionsP || mentionsA).toBe(true);

            // Verify fencing/turf/tile costs if present in prompt
            const fenceRateMatch = q.prompt.match(
              /Fencing costs MVR (\d+) per m|Perimeter fencing costs MVR (\d+) per m/,
            );
            if (fenceRateMatch) {
              const rate = Number(fenceRateMatch[1] ?? fenceRateMatch[2]);
              expect(q.answer).toContain(`MVR ${expectedP * rate}.00`);
            }
            const turfRateMatch = q.prompt.match(/grass turf costs MVR (\d+) per m²/);
            if (turfRateMatch) {
              const rate = Number(turfRateMatch[1]);
              expect(q.answer).toContain(`MVR ${expectedA * rate}.00`);
            }
            const tileRateMatch = q.prompt.match(/Carpet tiles cost MVR (\d+) per m²/);
            if (tileRateMatch) {
              const rate = Number(tileRateMatch[1]);
              expect(q.answer).toContain(`MVR ${expectedA * rate}.00`);
            }
          }

          // 3. MVR budget questions (2-item, 3-item, single-item, group, or bundle)
          const itemMatches = Array.from(
            q.prompt.matchAll(/(\d+) × [^,.\n]+?\(MVR (\d+\.\d{2})/g),
          );
          if (itemMatches.length >= 2) {
            let totalLaari = 0;
            for (const m of itemMatches) {
              totalLaari += Number(m[1]) * toLaari(Number(m[2]));
            }
            expect(q.answer).toContain(formatMvrFromLaari(totalLaari));

            const budgetMatch = q.prompt.match(
              /(?:budget of |manages a |has )(MVR (\d+\.\d{2}))/,
            );
            if (budgetMatch) {
              const budgetLaari = toLaari(Number(budgetMatch[2]));
              const remaining = budgetLaari - totalLaari;
              expect(remaining).toBeGreaterThanOrEqual(0);
              expect(q.answer).toContain(formatMvrFromLaari(remaining));
            }
          }

          // 4. Bundle discount budget
          const bundleMatch = q.prompt.match(
            /buys (\d+) study packs, each containing 1 [^\n]+?\(MVR (\d+\.\d{2})\) and 1 [^\n]+?\(MVR (\d+\.\d{2})\).*discount of MVR (\d+)\.00.*pays MVR (\d+\.\d{2})/s,
          );
          if (bundleMatch) {
            const qty = Number(bundleMatch[1]);
            const p1 = toLaari(Number(bundleMatch[2]));
            const p2 = toLaari(Number(bundleMatch[3]));
            const disc = Number(bundleMatch[4]) * 100;
            const paid = toLaari(Number(bundleMatch[5]));
            const regular = (p1 + p2) * qty;
            const discounted = regular - disc;
            const change = paid - discounted;
            expect(q.answer).toContain(formatMvrFromLaari(regular));
            expect(q.answer).toContain(formatMvrFromLaari(discounted));
            expect(q.answer).toContain(formatMvrFromLaari(change));
          }
        }
      }
    }
  });
});

describe('MPS403 — Mathematical Verification of Riddles, Unique Number Detectives & Patterns', () => {
  it('verifies every working-backwards riddle, unique number detective, pattern, and logic puzzle', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = runGenerator(mps403Generator, tier, 10, seed);
        for (const q of ws.questions) {
          // 1. Working-backwards 2-step riddle (support)
          const wb2 = q.prompt.match(
            /I multiply it by (\d+), then I (add|subtract) (\d+)\. My final result is (\d+)\./,
          );
          if (wb2) {
            const mult = Number(wb2[1]);
            const op = wb2[2];
            const offset = Number(wb2[3]);
            const target = Number(wb2[4]);
            const start = Number(q.answer);
            const computed = op === 'add' ? start * mult + offset : start * mult - offset;
            expect(computed).toBe(target);
          }

          // 2. Working-backwards 3-step riddle (core)
          const wb3 = q.prompt.match(
            /First I add (\d+), then I multiply the total by (\d+), and finally I subtract (\d+)\. My answer is (\d+)\./,
          );
          if (wb3) {
            const addFirst = Number(wb3[1]);
            const mult = Number(wb3[2]);
            const subLast = Number(wb3[3]);
            const target = Number(wb3[4]);
            const start = Number(q.answer);
            expect((start + addFirst) * mult - subLast).toBe(target);
          }

          // 3. Working-backwards 4-step riddle (challenge)
          const wb4 = q.prompt.match(
            /I multiply it by (\d+), add (\d+), divide the result by (\d+), and then subtract (\d+)\. My final number is (\d+)\./,
          );
          if (wb4) {
            const mult = Number(wb4[1]);
            const addVal = Number(wb4[2]);
            const div = Number(wb4[3]);
            const subVal = Number(wb4[4]);
            const target = Number(wb4[5]);
            const start = Number(q.answer);
            expect((start * mult + addVal) % div).toBe(0);
            expect((start * mult + addVal) / div - subVal).toBe(target);
          }

          // 4. Multi-clue Number Detective — independently brute-force verify UNIQUE integer solution!
          const detRange = q.prompt.match(
            /whole number from (\d+) to (\d+)/,
          );
          if (detRange) {
            const min = Number(detRange[1]);
            const max = Number(detRange[2]);
            const parityMatch = q.prompt.match(/I am an (even|odd) number/);
            const divMatch = q.prompt.match(
              /I am (?:a multiple of|divisible by) (\d+)/,
            );
            const dSumMatch = q.prompt.match(
              /sum of my (?:three )?digits is (\d+)/,
            );
            const hundredsMatch = q.prompt.match(/My hundreds digit is (\d+)/);
            const tensRelMatch = q.prompt.match(
              /my tens digit is (greater|less) than my ones digit/i,
            );

            expect(parityMatch).not.toBeNull();
            expect(divMatch).not.toBeNull();
            expect(dSumMatch).not.toBeNull();
            expect(tensRelMatch).not.toBeNull();

            const parity = parityMatch![1];
            const divisor = Number(divMatch![1]);
            const targetSum = Number(dSumMatch![1]);
            const tensGreater = tensRelMatch![1].toLowerCase() === 'greater';

            const preds: Array<(n: number) => boolean> = [
              (n) => (parity === 'even' ? n % 2 === 0 : n % 2 !== 0),
              (n) => n % divisor === 0,
              (n) => digitSum(n) === targetSum,
              (n) => {
                const t = Math.floor((n % 100) / 10);
                const o = n % 10;
                return tensGreater ? t > o : t < o;
              },
            ];
            if (hundredsMatch) {
              const h = Number(hundredsMatch[1]);
              preds.push((n) => Math.floor(n / 100) === h);
            }

            const solutions = solveNumberDetective(min, max, preds);
            expect(solutions).toHaveLength(1);
            expect(solutions[0]).toBe(Number(q.answer));
          }

          // 5. Dot-array patterns (square & triangular)
          if (q.visual?.type === 'dot-array') {
            if (q.visual.shape === 'square') {
              const askTerm = q.prompt.match(/Term (\d+)/g);
              expect(askTerm).not.toBeNull();
              const lastTermNum = Math.max(
                ...askTerm!.map((s) => Number(s.replace(/\D/g, ''))),
              );
              expect(q.answer).toContain(`${squareNumber(lastTermNum)}`);
            } else {
              const askTerm = q.prompt.match(/Term (\d+)/g);
              expect(askTerm).not.toBeNull();
              const maxTermNum = Math.max(
                ...askTerm!.map((s) => Number(s.replace(/\D/g, ''))),
              );
              expect(q.answer).toContain(`${triangularNumber(maxTermNum)}`);
            }
          }

          // 6. Part-whole box / sum-diff / ratio logic
          const boxMatch = q.prompt.match(
            /\(□ \+ □\) plus (\d+) make (\d+)/,
          );
          if (boxMatch) {
            const right = Number(boxMatch[1]);
            const whole = Number(boxMatch[2]);
            const box = (whole - right) / 2;
            expect(Number.isInteger(box)).toBe(true);
            expect(q.answer).toBe(`□ = ${box}`);
          }

          const sumDiffMatch = q.prompt.match(
            /sum of (\d+).*larger number is (\d+) more than the smaller/,
          );
          if (sumDiffMatch) {
            const sum = Number(sumDiffMatch[1]);
            const diff = Number(sumDiffMatch[2]);
            const small = (sum - diff) / 2;
            const large = small + diff;
            expect(q.answer).toContain(`Smaller = ${small}, Larger = ${large}`);
          }

          const ratioMatch = q.prompt.match(
            /collected (\d+) times as many cowrie shells.*Together they collected (\d+) shells/,
          );
          if (ratioMatch) {
            const ratio = Number(ratioMatch[1]);
            const total = Number(ratioMatch[2]);
            const unit = total / (ratio + 1);
            expect(Number.isInteger(unit)).toBe(true);
            expect(q.answer).toContain(`${unit} shells`);
            expect(q.answer).toContain(`${unit * ratio} shells`);
          }

          // 7. Dhoni & speedboat systematic logic
          const boatMatch = q.prompt.match(
            /(\d+) boats carry exactly (\d+) passengers.*dhoni carries (\d+) passengers and each speedboat carries (\d+) passengers/,
          );
          if (boatMatch) {
            const totalBoats = Number(boatMatch[1]);
            const totalPass = Number(boatMatch[2]);
            const dCap = Number(boatMatch[3]);
            const sCap = Number(boatMatch[4]);
            const ansMatch = q.answer.match(/(\d+) dhonis and (\d+) speedboats/);
            expect(ansMatch).not.toBeNull();
            const d = Number(ansMatch![1]);
            const s = Number(ansMatch![2]);
            expect(d + s).toBe(totalBoats);
            expect(d * dCap + s * sCap).toBe(totalPass);
          }
        }
      }
    }
  });
});
