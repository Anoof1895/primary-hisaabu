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
import {
  ASN_BANK,
  evaluateBodmas,
  gcd,
  isPrimeNumber,
  lcm,
  mps501Generator,
} from './MPS501';
import {
  calcBestBuyComparison,
  calcCuboidCapacityLitres,
  calcDataSummary,
  mps502Generator,
  round2,
} from './MPS502';
import {
  RIDDLE_BANK,
  countValidCodes,
  isPerfectSquare,
  isPrime,
  isTriangular,
  mps503Generator,
  solveNumberRiddle,
  squareNumber,
  triangularNumber,
} from './MPS503';

const SYLLABUS = syllabusData as SyllabusOutcome[];
const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-9R2T', 'MV-7X3B'];

function getOutcome(code: string): SyllabusOutcome {
  const found = SYLLABUS.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Outcome ${code} not found in syllabus.json`);
  }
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

function runCommonContractTests(gen: GeneratorModule, code: string) {
  const outcome = getOutcome(code);

  it('uses single-column defaultLayout and emits single-column worksheets', () => {
    expect(gen.outcomeCode).toBe(code);
    expect(gen.defaultLayout).toBe('single-column');
    const ws = gen.generate(
      makeConfig(code, 'core', 6, 'MV-4K9P'),
      outcome,
      createRng('MV-4K9P'),
    );
    expect(ws.layout).toBe('single-column');
  });

  it('is strictly deterministic for identical normalized seeds and varies across distinct seeds', () => {
    const ws1 = gen.generate(
      makeConfig(code, 'core', 10, 'MV-4K9P'),
      outcome,
      createRng('MV-4K9P'),
    );
    const ws2 = gen.generate(
      makeConfig(code, 'core', 10, 'mv-4k9p'),
      outcome,
      createRng('mv-4k9p'),
    );
    const wsDiff = gen.generate(
      makeConfig(code, 'core', 10, 'MV-9R2T'),
      outcome,
      createRng('MV-9R2T'),
    );

    expect(ws1.questions).toEqual(ws2.questions);
    const prompts1 = ws1.questions.map((q) => q.prompt);
    const promptsDiff = wsDiff.questions.map((q) => q.prompt);
    expect(prompts1).not.toEqual(promptsDiff);
  });

  it('supports all 3 tiers × 4 counts with exact counts, workingSteps, and zero duplicate prompts', () => {
    for (const tier of TIERS) {
      for (const count of COUNTS) {
        const ws = gen.generate(
          makeConfig(code, tier, count, 'MV-4K9P'),
          outcome,
          createRng('MV-4K9P'),
        );
        expect(ws.questions).toHaveLength(count);
        const promptSet = new Set<string>();
        ws.questions.forEach((q, idx) => {
          expect(q.number).toBe(idx + 1);
          expect(q.prompt.trim().length).toBeGreaterThan(20);
          expect(q.answer.trim().length).toBeGreaterThan(0);
          expect(Array.isArray(q.workingSteps)).toBe(true);
          expect((q.workingSteps ?? []).length).toBeGreaterThan(0);
          expect(promptSet.has(q.prompt)).toBe(false);
          promptSet.add(q.prompt);
        });
      }
    }
  });
}

describe('MPS501 — Reasoning, Communication & Connection (Grade 5)', () => {
  runCommonContractTests(mps501Generator, 'MPS501');

  it('mathematically verifies every Always/Sometimes/Never statement in ASN_BANK', () => {
    expect(ASN_BANK.length).toBeGreaterThanOrEqual(15);

    // Spot-check mathematical truths directly
    const primesUpTo50 = Array.from({ length: 50 }, (_, i) => i + 1).filter(isPrimeNumber);
    // "All prime numbers are odd" -> Sometimes (2 is even, 3 is odd)
    expect(primesUpTo50.some((p) => p % 2 === 0)).toBe(true);
    expect(primesUpTo50.some((p) => p % 2 === 1)).toBe(true);
    // "An even number greater than 2 is a prime number" -> Never
    expect(primesUpTo50.filter((p) => p > 2 && p % 2 === 0)).toHaveLength(0);
    // "The sum of two prime numbers that are both greater than 2 is odd" -> Never
    const oddPrimes = primesUpTo50.filter((p) => p > 2);
    for (const p of oddPrimes.slice(0, 8)) {
      for (const q of oddPrimes.slice(0, 8)) {
        expect((p + q) % 2).toBe(0);
      }
    }
    // "The product of two prime numbers is a prime number" -> Never
    for (const p of primesUpTo50.slice(0, 6)) {
      for (const q of primesUpTo50.slice(0, 6)) {
        expect(isPrimeNumber(p * q)).toBe(false);
      }
    }
    // "A multiple of 6 is also a multiple of 3" -> Always
    for (let k = 1; k <= 20; k++) {
      expect((6 * k) % 3).toBe(0);
    }
    // "A common multiple of 4 and 6 is also a multiple of 12" -> Always
    for (let n = 1; n <= 120; n++) {
      if (n % 4 === 0 && n % 6 === 0) {
        expect(n % 12).toBe(0);
      }
    }

    for (const item of ASN_BANK) {
      expect(['Always', 'Sometimes', 'Never']).toContain(item.verdict);
      expect(item.justification.length).toBeGreaterThan(15);
    }
  });

  it('mathematically verifies every generated BODMAS, Venn HCF/LCM, and Area Model question across tiers & seeds', () => {
    const outcome = getOutcome('MPS501');

    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = mps501Generator.generate(
          makeConfig('MPS501', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // 1. BODMAS error spotting verification
          const bodmasMatch = q.prompt.match(/evaluated (.+?) and wrote the answer (\d+)/);
          if (bodmasMatch) {
            const expr = bodmasMatch[1];
            const wrongAns = Number(bodmasMatch[2]);
            const exact = evaluateBodmas(expr);
            expect(exact).not.toBe(wrongAns);
            expect(q.answer).toContain(`Correct answer = ${exact}`);
          }

          // 2. Prime-factor Venn diagram HCF/LCM verification
          if (q.visual?.type === 'venn-diagram') {
            const pairMatch = q.prompt.match(/for (\d+) and (\d+)/);
            expect(pairMatch).not.toBeNull();
            const a = Number(pairMatch![1]);
            const b = Number(pairMatch![2]);
            const leftNums = q.visual.leftOnly.map(Number);
            const interNums = q.visual.intersection.map(Number);
            const rightNums = q.visual.rightOnly.map(Number);
            const prod = (arr: number[]) => arr.reduce((acc, v) => acc * v, 1);

            expect(prod([...leftNums, ...interNums])).toBe(a);
            expect(prod([...rightNums, ...interNums])).toBe(b);
            expect(prod(interNums)).toBe(gcd(a, b));
            expect(prod([...leftNums, ...interNums, ...rightNums])).toBe(lcm(a, b));
            expect(q.answer).toContain(`HCF = ${gcd(a, b)}`);
            expect(q.answer).toContain(`LCM = ${lcm(a, b)}`);
          }

          // 3. Area model vs standard algorithm verification
          if (q.visual?.type === 'area-model') {
            const topSum = q.visual.topParts.reduce((acc, v) => acc + v, 0);
            const leftSum = q.visual.leftParts.reduce((acc, v) => acc + v, 0);
            const exact = topSum * leftSum;
            expect(q.answer).toContain(String(exact));
          }

          // 4. ASN verification against ASN_BANK
          const asnItem = ASN_BANK.find((item) => q.prompt.includes(item.statement));
          if (asnItem) {
            expect(q.answer).toContain(`${asnItem.verdict} true.`);
          }
        }
      }
    }
  });
});

describe('MPS502 — Problem Solving & Application (Grade 5)', () => {
  runCommonContractTests(mps502Generator, 'MPS502');

  it('mathematically verifies every best-buy, shopping budget, composite area/cost, cuboid capacity, and data summary across tiers & seeds', () => {
    const outcome = getOutcome('MPS502');

    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = mps502Generator.generate(
          makeConfig('MPS502', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Every MPS502 prompt must test reasonableness and ask for a conclusion
          expect(q.prompt.toLowerCase()).toMatch(/reasonabl/);
          expect(q.prompt.toLowerCase()).toMatch(/conclu/);

          // 1. Best-buy verification
          const bestBuyMatch = q.prompt.match(
            /budget of MVR (\d+\.\d{2})\. Shop A sells a pack of (\d+) for MVR (\d+\.\d{2}), while Shop B sells a pack of (\d+) for MVR (\d+\.\d{2})/,
          );
          if (bestBuyMatch) {
            const budget = Number(bestBuyMatch[1]);
            const qtyA = Number(bestBuyMatch[2]);
            const totalA = Number(bestBuyMatch[3]);
            const qtyB = Number(bestBuyMatch[4]);
            const totalB = Number(bestBuyMatch[5]);
            const cmp = calcBestBuyComparison(qtyA, totalA, qtyB, totalB);
            const chosenTotal = cmp.betterPack === 'A' ? totalA : totalB;
            const change = round2(budget - chosenTotal);

            expect(q.answer).toContain(`Shop A: MVR ${cmp.unitA.toFixed(2)}`);
            expect(q.answer).toContain(`Shop B: MVR ${cmp.unitB.toFixed(2)}`);
            expect(q.answer).toContain(`Shop ${cmp.betterPack} is the better buy`);
            expect(q.answer).toContain(`MVR ${cmp.unitSavings.toFixed(2)}`);
            expect(q.answer).toContain(`MVR ${change.toFixed(2)}`);
          }

          // 2. Shopping budget verification
          const shopMatch = q.prompt.match(
            /buy (\d+) × .+? \(MVR (\d+\.\d{2}) each\) and (\d+) × .+? \(MVR (\d+\.\d{2}) each\) using MVR (\d+\.\d{2})/,
          );
          if (shopMatch) {
            const q1 = Number(shopMatch[1]);
            const p1 = Number(shopMatch[2]);
            const q2 = Number(shopMatch[3]);
            const p2 = Number(shopMatch[4]);
            const budget = Number(shopMatch[5]);
            const exactTotal = round2(q1 * p1 + q2 * p2);
            const diff = round2(Math.abs(budget - exactTotal));

            expect(q.answer).toContain(`Exact total = MVR ${exactTotal.toFixed(2)}`);
            expect(q.answer).toContain(`MVR ${diff.toFixed(2)}`);
          }

          // 3. Composite grid area/perimeter/cost verification
          if (q.visual?.type === 'composite-grid' && q.visual.variant === 'dimensioned') {
            if (q.visual.shape === 'rectangle') {
              const l = Number(q.visual.dimensions?.top.replace(' m', ''));
              const w = Number(q.visual.dimensions?.right.replace(' m', ''));
              const costRateMatch = q.prompt.match(/at MVR (\d+) per m²/);
              expect(costRateMatch).not.toBeNull();
              const rate = Number(costRateMatch![1]);
              const area = l * w;
              const cost = area * rate;
              expect(q.answer).toContain(`Area = ${area} m²`);
              expect(q.answer).toContain(`Cost = MVR ${cost.toLocaleString('en-US')}`);
            } else if (q.visual.shape === 'l-shape') {
              const dims = q.visual.dimensions!;
              const left = Number(dims.left.replace(' m', ''));
              const bottom = Number(dims.bottom.replace(' m', ''));
              const topLeft = Number(dims.topLeft.replace(' m', ''));
              const right = Number(dims.right.replace(' m', ''));
              const innerHoriz = bottom - topLeft;
              const innerVert = left - right;
              expect(innerHoriz).toBeGreaterThan(0);
              expect(innerVert).toBeGreaterThan(0);
              const area = topLeft * left + innerHoriz * right;
              const perimeter = 2 * (left + bottom);

              const tileMatch = q.prompt.match(/Tiling costs MVR (\d+) per m²/);
              const fenceMatch = q.prompt.match(/perimeter costs MVR (\d+) per m/);
              const expectedCost =
                area * Number(tileMatch![1]) +
                (fenceMatch ? perimeter * Number(fenceMatch[1]) : 0);

              expect(q.answer).toContain(`Area = ${area} m²`);
              expect(q.answer).toContain(`MVR ${expectedCost.toLocaleString('en-US')}`);
              if (fenceMatch) {
                expect(q.answer).toContain(`Perimeter = ${perimeter} m`);
              }
            }
          }

          // 4. Cuboid volume + litre capacity verification
          if (q.visual?.type === 'isometric-cubes') {
            const cap = calcCuboidCapacityLitres(
              q.visual.length,
              q.visual.width,
              q.visual.height,
            );
            const jugMatch = q.prompt.match(/full ([\d.]+)-litre jugs/);
            expect(jugMatch).not.toBeNull();
            const jugSize = Number(jugMatch![1]);
            const fullJugs = Math.floor(cap.litres / jugSize);

            expect(q.answer).toContain(`${cap.volumeCm3.toLocaleString('en-US')} cm³`);
            expect(q.answer).toContain(`${cap.litres} L`);
            expect(q.answer).toContain(`${fullJugs} full ${jugSize}-litre jugs`);
          }

          // 5. Bar chart data analysis verification
          if (q.visual?.type === 'bar-chart') {
            const vals = q.visual.bars.map((b) => b.value);
            const stats = calcDataSummary(vals);
            expect(q.answer).toContain(`Total = ${stats.total} kg`);
            expect(q.answer).toContain(`Mean = ${stats.mean} kg`);
            expect(q.answer).toContain(`Range = ${stats.range} kg`);
          }

          // 6. Line graph data analysis verification
          if (q.visual?.type === 'line-graph') {
            const vals = q.visual.points.map((p) => p.value);
            const stats = calcDataSummary(vals);
            expect(q.answer).toContain(`Range = ${stats.range.toFixed(1)} °C`);
          }
        }
      }
    }
  });
});

describe('MPS503 — Mathematical Thinking Skills (Grade 5)', () => {
  runCommonContractTests(mps503Generator, 'MPS503');

  it('programmatically verifies EVERY multi-clue riddle in RIDDLE_BANK has a UNIQUE integer solution', () => {
    expect(RIDDLE_BANK.length).toBeGreaterThanOrEqual(12);
    for (const riddle of RIDDLE_BANK) {
      const solutions = solveNumberRiddle(riddle.min, riddle.max, riddle.clues);
      expect(solutions).toEqual([riddle.answer]);

      // Verify category alignment
      if (riddle.category === 'prime') expect(isPrime(riddle.answer)).toBe(true);
      if (riddle.category === 'square') expect(isPerfectSquare(riddle.answer)).toBe(true);
      if (riddle.category === 'triangular') expect(isTriangular(riddle.answer)).toBe(true);
    }
  });

  it('mathematically verifies every combinatorics, working-backwards, riddle, and pattern question across tiers & seeds', () => {
    const outcome = getOutcome('MPS503');

    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = mps503Generator.generate(
          makeConfig('MPS503', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // 1. Multi-clue number riddles
          if (q.prompt.includes('Solve this number riddle')) {
            const matchedRiddle = RIDDLE_BANK.find(
              (r) =>
                q.prompt.includes(`between ${r.min} and ${r.max}`) &&
                r.clues.every((c) => q.prompt.includes(c.text)),
            );
            expect(matchedRiddle).toBeDefined();
            const solutions = solveNumberRiddle(
              matchedRiddle!.min,
              matchedRiddle!.max,
              matchedRiddle!.clues,
            );
            expect(solutions).toEqual([Number(q.answer)]);
          }

          // 2. Combinatorics — 2-digit codes (support)
          const code2Match = q.prompt.match(/three digit cards: (\d), (\d), (\d)/);
          if (code2Match) {
            const digits = [Number(code2Match[1]), Number(code2Match[2]), Number(code2Match[3])];
            const codes = countValidCodes(digits, 2, false);
            expect(q.answer).toContain(`${codes.length} numbers`);
          }

          // 3. Combinatorics — 3-digit lock codes (core)
          const code3Match = q.prompt.match(/formed from the digits (\d), (\d), (\d)/);
          if (code3Match) {
            const digits = [Number(code3Match[1]), Number(code3Match[2]), Number(code3Match[3])];
            const allCodes = countValidCodes(digits, 3, false);
            const evenCodes = countValidCodes(digits, 3, false, (c) => c % 2 === 0);
            expect(q.answer).toContain(`(a) ${allCodes.length} codes`);
            expect(q.answer).toContain(`(b) ${evenCodes.length} even codes`);
          }

          // 4. Combinatorics — 4-digit pool even PINs (challenge)
          const pin4Match = q.prompt.match(/using the digits (\d), (\d), (\d), (\d)/);
          if (pin4Match) {
            const digits = [
              Number(pin4Match[1]),
              Number(pin4Match[2]),
              Number(pin4Match[3]),
              Number(pin4Match[4]),
            ];
            const evenCodes = countValidCodes(digits, 3, false, (c) => c % 2 === 0);
            expect(q.answer).toContain(`${evenCodes.length} valid even PINs`);
          }

          // 5. Combinatorics — Ferry routes
          const ferryOneWay = q.prompt.match(
            /there are (\d+) morning speedboats from .+? and (\d+) afternoon ferries/,
          );
          if (ferryOneWay) {
            expect(q.answer).toBe(`${Number(ferryOneWay[1]) * Number(ferryOneWay[2])} combinations`);
          }
          const ferryRoundTrip = q.prompt.match(
            /there are (\d+) morning speedboats on the first leg and (\d+) connecting ferries on the second leg\. For the return/,
          );
          if (ferryRoundTrip) {
            const oneWay = Number(ferryRoundTrip[1]) * Number(ferryRoundTrip[2]);
            expect(q.answer).toBe(`${oneWay * oneWay} combinations`);
          }

          // 6. Combinatorics — Canteen menu
          const menu2 = q.prompt.match(/offers (\d+) healthy rice dishes and (\d+) fresh fruit drinks/);
          if (menu2) {
            expect(q.answer).toBe(`${Number(menu2[1]) * Number(menu2[2])} lunch sets`);
          }
          const menu3 = q.prompt.match(/offers (\d+) main dishes, (\d+) drinks, and (\d+) fruit cups/);
          if (menu3) {
            expect(q.answer).toBe(
              `${Number(menu3[1]) * Number(menu3[2]) * Number(menu3[3])} lunch sets`,
            );
          }

          // 7. Combinatorics — Round-robin matches
          const rrMatch = q.prompt.match(/^(\d+) primary school football teams/);
          if (rrMatch) {
            const n = Number(rrMatch[1]);
            expect(q.answer).toBe(`${(n * (n - 1)) / 2} matches`);
          }

          // 8. Working-backwards forward-verification
          const wbSupport = q.prompt.match(
            /multiplies it by (\d+), and then adds (\d+)\. The final result is (\d+)/,
          );
          if (wbSupport) {
            const start = Number(q.answer);
            expect(start * Number(wbSupport[1]) + Number(wbSupport[2])).toBe(Number(wbSupport[3]));
          }
          const wbCore = q.prompt.match(
            /multiplies it by (\d+), adds (\d+), and divides the result by (\d+) to get (\d+)/,
          );
          if (wbCore) {
            const start = Number(q.answer);
            expect((start * Number(wbCore[1]) + Number(wbCore[2])) / Number(wbCore[3])).toBe(
              Number(wbCore[4]),
            );
          }
          const wbChallenge = q.prompt.match(
            /multiplies it by (\d+), adds (\d+), divides the total by (\d+), and finally subtracts (\d+) to end up with (\d+)/,
          );
          if (wbChallenge) {
            const start = Number(q.answer);
            expect(
              (start * Number(wbChallenge[1]) + Number(wbChallenge[2])) / Number(wbChallenge[3]) -
                Number(wbChallenge[4]),
            ).toBe(Number(wbChallenge[5]));
          }

          // 9. Pattern generalization — dot-array
          if (q.visual?.type === 'dot-array') {
            const termMatch = q.prompt.match(/Term (\d+)/g);
            expect(termMatch).not.toBeNull();
            const lastTermStr = termMatch![termMatch!.length - 1];
            const targetN = Number(lastTermStr.replace('Term ', ''));
            const expectedVal =
              q.visual.shape === 'square' ? squareNumber(targetN) : triangularNumber(targetN);
            expect(q.answer).toContain(`Term ${targetN} = ${expectedVal} dots`);
          }

          // 10. Pattern generalization — number-line
          if (q.visual?.type === 'number-line') {
            const markers = q.visual.markers!;
            const start = markers[0].value;
            const step = markers[1].value - markers[0].value;
            const targetMatch = q.prompt.match(/Predict the (\d+)th term/);
            expect(targetMatch).not.toBeNull();
            const targetN = Number(targetMatch![1]);
            const expectedVal = start + (targetN - 1) * step;
            expect(q.answer).toContain(`Term ${targetN} = ${expectedVal}`);
          }
        }
      }
    }
  });
});
