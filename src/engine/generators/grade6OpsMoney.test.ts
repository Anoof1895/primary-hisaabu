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
import { nao609Generator } from './NAO609';
import { formatMvr, nao610Generator } from './NAO610';
import { nao611Generator } from './NAO611';

const SYLLABUS = syllabusData as SyllabusOutcome[];

const GENERATORS: ReadonlyArray<{
  code: string;
  mod: GeneratorModule;
  outcome: SyllabusOutcome;
}> = [
  {
    code: 'NAO609',
    mod: nao609Generator,
    outcome: SYLLABUS.find((o) => o.code === 'NAO609')!,
  },
  {
    code: 'NAO610',
    mod: nao610Generator,
    outcome: SYLLABUS.find((o) => o.code === 'NAO610')!,
  },
  {
    code: 'NAO611',
    mod: nao611Generator,
    outcome: SYLLABUS.find((o) => o.code === 'NAO611')!,
  },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-9R2T', 'MV-7X2M', 'MV-2H8R'] as const;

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
    schoolName: 'Iskandhar School',
  };
}

function parseMvrLaari(str: string): number {
  const m = str.match(/MVR\s*(\d+\.\d{2})/);
  if (!m) throw new Error(`Could not parse exact MVR X.XX from "${str}"`);
  const [rufiyaa, laari] = m[1].split('.');
  return Number(rufiyaa) * 100 + Number(laari);
}

function parseAllMvrLaari(str: string): number[] {
  return [...str.matchAll(/MVR\s*(\d+\.\d{2})/g)].map((m) => {
    const [r, l] = m[1].split('.');
    return Number(r) * 100 + Number(l);
  });
}

function mvrItemsToLaari(
  items: ReadonlyArray<{ kind: 'note' | 'coin'; label: string; count: number }>,
): number {
  let total = 0;
  for (const item of items) {
    const mvrMatch = item.label.match(/^MVR\s*(\d+)$/);
    if (mvrMatch) {
      total += Number(mvrMatch[1]) * 100 * item.count;
      continue;
    }
    const laariMatch = item.label.match(/^(\d+)\s*L$/);
    if (laariMatch) {
      total += Number(laariMatch[1]) * item.count;
      continue;
    }
    throw new Error(`Unknown MVR denomination label: "${item.label}"`);
  }
  return total;
}

// ---------------------------------------------------------------------------
// PURE-TS SIGNED INTEGER BODMAS EVALUATOR (supports unary minus, () and [])
// ---------------------------------------------------------------------------

type IntToken =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' }
  | { type: 'lparen'; char: '(' | '[' }
  | { type: 'rparen'; char: ')' | ']' };

function tokenizeIntBodmas(expr: string): IntToken[] {
  const tokens: IntToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      let s = '';
      while (i < expr.length && expr[i] >= '0' && expr[i] <= '9') {
        s += expr[i];
        i++;
      }
      tokens.push({ type: 'num', value: Number(s) });
      continue;
    }
    if (ch === '+') {
      tokens.push({ type: 'op', value: '+' });
      i++;
      continue;
    }
    if (ch === '-' || ch === '−') {
      tokens.push({ type: 'op', value: '-' });
      i++;
      continue;
    }
    if (ch === '*' || ch === '×') {
      tokens.push({ type: 'op', value: '*' });
      i++;
      continue;
    }
    if (ch === '/' || ch === '÷') {
      tokens.push({ type: 'op', value: '/' });
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'lparen', char: ch });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'rparen', char: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected char "${ch}" in "${expr}"`);
  }
  return tokens;
}

function evaluateIntBodmas(expr: string): {
  value: number;
  allDivisionsExact: boolean;
} {
  const tokens = tokenizeIntBodmas(expr);
  let pos = 0;
  let allDivisionsExact = true;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type !== 'op' || (tok.value !== '+' && tok.value !== '-')) break;
      pos++;
      const right = parseTerm();
      left = tok.value === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type !== 'op' || (tok.value !== '*' && tok.value !== '/')) break;
      pos++;
      const right = parseFactor();
      if (tok.value === '*') {
        left = left * right;
      } else {
        if (right === 0 || left % right !== 0) {
          allDivisionsExact = false;
        }
        left = left / right;
      }
    }
    return left;
  }

  function parseFactor(): number {
    const tok = tokens[pos];
    if (!tok) throw new Error(`Unexpected end of "${expr}"`);
    if (tok.type === 'op' && tok.value === '-') {
      pos++;
      return -parseFactor();
    }
    if (tok.type === 'op' && tok.value === '+') {
      pos++;
      return parseFactor();
    }
    if (tok.type === 'num') {
      pos++;
      return tok.value;
    }
    if (tok.type === 'lparen') {
      pos++;
      const expected = tok.char === '(' ? ')' : ']';
      const val = parseExpression();
      const closeTok = tokens[pos];
      if (!closeTok || closeTok.type !== 'rparen' || closeTok.char !== expected) {
        throw new Error(`Mismatched bracket in "${expr}"`);
      }
      pos++;
      return val;
    }
    throw new Error(`Unexpected token in "${expr}"`);
  }

  const value = parseExpression();
  if (pos !== tokens.length) {
    throw new Error(`Trailing tokens in "${expr}"`);
  }
  return { value: value === 0 ? 0 : value, allDivisionsExact };
}

// ---------------------------------------------------------------------------
// SHARED QUALITY CONTRACTS
// ---------------------------------------------------------------------------

describe('Grade 6 Wave A Ops & Money Generators (NAO609–NAO611) — Shared Contracts', () => {
  for (const { code, mod, outcome } of GENERATORS) {
    describe(code, () => {
      it('aligns with syllabus metadata and uses two-column layout', () => {
        expect(outcome).toBeDefined();
        expect(outcome.grade).toBe(6);
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
      });

      it('is strictly deterministic and diverges between MV-4K9P and MV-9R2T', () => {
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
            makeConfig(code, tier, 8, 'MV-9R2T'),
            outcome,
            createRng('MV-9R2T'),
          );
          expect(wsA.questions).not.toEqual(wsB.questions);
        }
      });

      it('produces zero duplicates, valid fields, and zero float drift across all tiers, counts & seeds', () => {
        const floatDriftRegex = /\.\d{5,}/;

        for (const tier of TIERS) {
          for (const count of COUNTS) {
            for (const seed of SEEDS) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(seed));

              expect(ws.questions).toHaveLength(count);
              expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(3);
              expect(ws.instructions.trim().length).toBeGreaterThan(15);

              const compositeKeys = ws.questions.map((q) =>
                JSON.stringify({
                  prompt: q.prompt,
                  dhivehiText: q.dhivehiText ?? null,
                  visual: q.visual ?? null,
                }),
              );
              expect(new Set(compositeKeys).size).toBe(count);

              const ids = ws.questions.map((q) => q.id);
              expect(new Set(ids).size).toBe(count);

              ws.questions.forEach((q, idx) => {
                expect(q.number).toBe(idx + 1);
                expect(q.prompt.trim().length).toBeGreaterThan(10);
                expect(q.answer.trim().length).toBeGreaterThan(0);
                expect(q.workingSteps).toBeDefined();
                expect(q.workingSteps!.length).toBeGreaterThanOrEqual(1);
                expect(q.marks).toBeGreaterThanOrEqual(1);

                // Zero floating-point drift anywhere
                expect(q.prompt).not.toMatch(floatDriftRegex);
                expect(q.answer).not.toMatch(floatDriftRegex);
                for (const step of q.workingSteps!) {
                  expect(step).not.toMatch(floatDriftRegex);
                }
                if (q.visual) {
                  expect(JSON.stringify(q.visual)).not.toMatch(floatDriftRegex);
                }
              });
            }
          }
        }
      });
    });
  }
});

// ---------------------------------------------------------------------------
// NAO609 MATHEMATICAL VERIFICATION
// ---------------------------------------------------------------------------

describe('NAO609 Mathematical Verification (Integer Operations, Laws & BODMAS)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO609')!;

  it('produces valid integer-counters visuals (<= 10 per sign) on Support questions', () => {
    let visualCount = 0;
    for (const seed of SEEDS) {
      const ws = nao609Generator.generate(
        makeConfig('NAO609', 'support', 10, seed),
        outcome,
        createRng(seed),
      );
      for (const q of ws.questions) {
        if (q.visual?.type === 'integer-counters') {
          visualCount++;
          expect(q.visual.groups.length).toBeGreaterThanOrEqual(1);
          expect(q.visual.alt.trim().length).toBeGreaterThan(5);
          let net = 0;
          for (const g of q.visual.groups) {
            expect(g.positive).toBeGreaterThanOrEqual(0);
            expect(g.positive).toBeLessThanOrEqual(10);
            expect(g.negative).toBeGreaterThanOrEqual(0);
            expect(g.negative).toBeLessThanOrEqual(10);
            net += g.positive - g.negative;
          }
          expect(Number(q.answer)).toBe(net);
        }
      }
    }
    expect(visualCount).toBeGreaterThan(8);
  });

  it('verifies every NAO609 expression, exact integer division, bracket insertion & word problem', () => {
    let exprCount = 0;
    let insertCount = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao609Generator.generate(
          makeConfig('NAO609', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // 1. Insert brackets
          const insMatch = q.prompt.match(
            /make the integer equation true:\s*([^=]+)=\s*(-?\d+)$/,
          );
          if (insMatch) {
            insertCount++;
            const rawExpr = insMatch[1].trim();
            const target = Number(insMatch[2]);
            const unbracketed = evaluateIntBodmas(rawExpr);
            expect(unbracketed.allDivisionsExact).toBe(true);
            expect(unbracketed.value).not.toBe(target);

            const [ansExpr, ansRhs] = q.answer.split('=').map((s) => s.trim());
            expect(Number(ansRhs)).toBe(target);
            const bracketed = evaluateIntBodmas(ansExpr);
            expect(bracketed.allDivisionsExact).toBe(true);
            expect(bracketed.value).toBe(target);
            continue;
          }

          // 2. Missing integer
          const missMatch = q.prompt.match(
            /make the equation true:\s*(.+)=\s*(-?\d+)$/,
          );
          if (missMatch) {
            exprCount++;
            const lhsTemplate = missMatch[1].trim();
            const rhs = Number(missMatch[2]);
            const ansVal = Number(q.answer);
            const filled = lhsTemplate.replace(
              '___',
              ansVal < 0 ? `(-${Math.abs(ansVal)})` : String(ansVal),
            );
            const res = evaluateIntBodmas(filled);
            expect(res.allDivisionsExact).toBe(true);
            expect(res.value).toBe(rhs);
            continue;
          }

          // 3. Direct evaluate / division / law / counter expressions
          const evalMatch = q.prompt.match(
            /(?:evaluate|mentally|division):\s*(.+)$/i,
          );
          if (evalMatch) {
            exprCount++;
            const res = evaluateIntBodmas(evalMatch[1].trim());
            expect(res.allDivisionsExact).toBe(true);
            expect(res.value).toBe(Number(q.answer));
            continue;
          }

          // 4. Core practical dive
          const diveMatch = q.prompt.match(
            /diver at\s*(-?\d+)\s*m below sea level.+descends\s*(\d+)\s*m every minute for\s*(\d+)\s*minutes, then ascends\s*(\d+)\s*m/,
          );
          if (diveMatch) {
            const expected =
              Number(diveMatch[1]) -
              Number(diveMatch[2]) * Number(diveMatch[3]) +
              Number(diveMatch[4]);
            expect(q.answer).toBe(`${expected} m`);
            continue;
          }

          // 5. Core cold storage
          const coldMatch = q.prompt.match(
            /starts at\s*(-?\d+)°C.+drops by\s*(\d+)°C every hour for\s*(\d+)\s*hours/,
          );
          if (coldMatch) {
            const expected =
              Number(coldMatch[1]) - Number(coldMatch[2]) * Number(coldMatch[3]);
            expect(q.answer).toBe(`${expected}°C`);
            continue;
          }

          // 6. Challenge chiller cooling rate
          const rateMatch = q.prompt.match(
            /cools evenly from\s*(-?\d+)°C to\s*(-?\d+)°C over\s*(\d+)\s*hours/,
          );
          if (rateMatch) {
            const diff = Number(rateMatch[2]) - Number(rateMatch[1]);
            const hrs = Number(rateMatch[3]);
            expect(Math.abs(diff) % hrs).toBe(0);
            expect(q.answer).toBe(`${diff / hrs}°C per hour`);
            continue;
          }

          // 7. Challenge quiz game score
          const gameMatch = q.prompt.match(
            /earn \+(\d+) points.+?(-?\d+) points for each wrong answer, and (-?\d+) points.+gets (\d+) correct, (\d+) wrong, and (\d+)/,
          );
          if (gameMatch) {
            const expected =
              Number(gameMatch[4]) * Number(gameMatch[1]) +
              Number(gameMatch[5]) * Number(gameMatch[2]) +
              Number(gameMatch[6]) * Number(gameMatch[3]);
            expect(q.answer).toBe(`${expected} points`);
            continue;
          }

          // 8. Challenge drone story
          const droneMatch = q.prompt.match(
            /starts at\s*(-?\d+)\s*m, makes\s*(\d+)\s*equal downward drops of\s*(\d+)\s*m each, and then rises\s*(\d+)\s*m/,
          );
          if (droneMatch) {
            const expected =
              Number(droneMatch[1]) -
              Number(droneMatch[2]) * Number(droneMatch[3]) +
              Number(droneMatch[4]);
            expect(q.answer).toBe(`${expected} m`);
            continue;
          }

          throw new Error(`Unhandled NAO609 prompt: "${q.prompt}"`);
        }
      }
    }

    expect(exprCount).toBeGreaterThan(50);
    expect(insertCount).toBeGreaterThan(4);
  });
});

// ---------------------------------------------------------------------------
// NAO610 MATHEMATICAL VERIFICATION (Rufiyaa & Laari Exact Arithmetic)
// ---------------------------------------------------------------------------

describe('NAO610 Mathematical Verification (Exact Laari & MVR X.XX Formatting)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO610')!;

  it('formats MVR amounts to exact 2 decimal places via formatMvr', () => {
    expect(formatMvr(0)).toBe('MVR 0.00');
    expect(formatMvr(75)).toBe('MVR 0.75');
    expect(formatMvr(1250)).toBe('MVR 12.50');
    expect(formatMvr(24500)).toBe('MVR 245.00');
  });

  it('verifies mvr-money visuals, exact MVR X.XX format, and arithmetic across all tiers & seeds', () => {
    let mvrVisualCount = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao610Generator.generate(
          makeConfig('NAO610', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Every MVR occurrence in prompt & answer must have exact 2 d.p.
          for (const text of [q.prompt, q.answer]) {
            const rawMvrs = text.match(/MVR\s*[\d.,]+/g) ?? [];
            for (const m of rawMvrs) {
              const cleaned = m.replace(/[.,]+$/, '');
              expect(cleaned).toMatch(/^MVR \d+\.\d{2}$/);
            }
          }

          if (q.visual?.type === 'mvr-money') {
            mvrVisualCount++;
            expect(q.visual.items.length).toBeGreaterThan(0);
            expect(q.visual.alt.trim().length).toBeGreaterThan(5);
            for (const it of q.visual.items) {
              expect(it.count).toBeGreaterThan(0);
              expect(it.label.trim().length).toBeGreaterThan(0);
            }
          }

          // Verify exact laari arithmetic per pattern
          if (q.prompt.includes('notes and Laari coins shown below')) {
            const visL = mvrItemsToLaari(
              (q.visual as Extract<typeof q.visual, { type: 'mvr-money' }>).items,
            );
            const extraL = parseMvrLaari(q.prompt);
            expect(parseMvrLaari(q.answer)).toBe(visL + extraL);
            continue;
          }

          if (q.prompt.includes('money shown below in a purse')) {
            const visL = mvrItemsToLaari(
              (q.visual as Extract<typeof q.visual, { type: 'mvr-money' }>).items,
            );
            const m = q.prompt.match(/buys (\d+) notebooks at MVR (\d+\.\d{2}) each/);
            expect(m).not.toBeNull();
            const unitL = parseMvrLaari(`MVR ${m![2]}`);
            expect(parseMvrLaari(q.answer)).toBe(visL - Number(m![1]) * unitL);
            continue;
          }

          const supTwo = q.prompt.match(
            /buys 1 .+ for MVR (\d+\.\d{2}) and 1 .+ for MVR (\d+\.\d{2})/,
          );
          if (supTwo) {
            expect(parseMvrLaari(q.answer)).toBe(
              parseMvrLaari(`MVR ${supTwo[1]}`) + parseMvrLaari(`MVR ${supTwo[2]}`),
            );
            continue;
          }

          const supChg = q.prompt.match(
            /costing MVR (\d+\.\d{2}) and pays with the note\(s\) shown below \(MVR (\d+\.\d{2})\)/,
          );
          if (supChg) {
            const visL = mvrItemsToLaari(
              (q.visual as Extract<typeof q.visual, { type: 'mvr-money' }>).items,
            );
            const paidL = parseMvrLaari(`MVR ${supChg[2]}`);
            expect(visL).toBe(paidL);
            expect(parseMvrLaari(q.answer)).toBe(
              paidL - parseMvrLaari(`MVR ${supChg[1]}`),
            );
            continue;
          }

          const supMul = q.prompt.match(/buys (\d+) × .+ at MVR (\d+\.\d{2}) each/);
          if (supMul) {
            expect(parseMvrLaari(q.answer)).toBe(
              Number(supMul[1]) * parseMvrLaari(`MVR ${supMul[2]}`),
            );
            continue;
          }

          const supDiv = q.prompt.match(
            /^(\d+) Grade 6 friends .+ bill of MVR (\d+\.\d{2}) equally/,
          );
          if (supDiv) {
            const n = Number(supDiv[1]);
            const tot = parseMvrLaari(`MVR ${supDiv[2]}`);
            expect(tot % n).toBe(0);
            expect(parseMvrLaari(q.answer)).toBe(tot / n);
            continue;
          }

          const supSave = q.prompt.match(
            /saves MVR (\d+\.\d{2}) every day for (\d+) days/,
          );
          if (supSave) {
            expect(parseMvrLaari(q.answer)).toBe(
              parseMvrLaari(`MVR ${supSave[1]}`) * Number(supSave[2]),
            );
            continue;
          }

          const coreChg2 = q.prompt.match(
            /buys (\d+) × .+ \(MVR (\d+\.\d{2}) each\) and (\d+) × .+ \(MVR (\d+\.\d{2}) each\), and pays with MVR (\d+\.\d{2})/,
          );
          if (coreChg2) {
            const tot =
              Number(coreChg2[1]) * parseMvrLaari(`MVR ${coreChg2[2]}`) +
              Number(coreChg2[3]) * parseMvrLaari(`MVR ${coreChg2[4]}`);
            const paid = parseMvrLaari(`MVR ${coreChg2[5]}`);
            expect(parseMvrLaari(q.answer)).toBe(paid - tot);
            continue;
          }

          const coreSplit = q.prompt.match(
            /group of (\d+) students .+ spends MVR (\d+\.\d{2}) .+ and MVR (\d+\.\d{2})/,
          );
          if (coreSplit) {
            const n = Number(coreSplit[1]);
            const tot =
              parseMvrLaari(`MVR ${coreSplit[2]}`) +
              parseMvrLaari(`MVR ${coreSplit[3]}`);
            expect(tot % n).toBe(0);
            expect(parseMvrLaari(q.answer)).toBe(tot / n);
            continue;
          }

          const coreBB = q.prompt.match(
            /Pack A has (\d+) .+ for MVR (\d+\.\d{2})\. Pack B has (\d+) .+ for MVR (\d+\.\d{2})/,
          );
          if (coreBB) {
            const uA = parseMvrLaari(`MVR ${coreBB[2]}`) / Number(coreBB[1]);
            const uB = parseMvrLaari(`MVR ${coreBB[4]}`) / Number(coreBB[3]);
            expect(Number.isInteger(uA)).toBe(true);
            expect(Number.isInteger(uB)).toBe(true);
            expect(q.answer.startsWith(uA < uB ? 'Pack A' : 'Pack B')).toBe(true);
            expect(parseMvrLaari(q.answer)).toBe(Math.abs(uA - uB));
            continue;
          }

          const coreGoal = q.prompt.match(
            /costing MVR (\d+\.\d{2}) and has already saved MVR (\d+\.\d{2}).+saves MVR (\d+\.\d{2}) every week/,
          );
          if (coreGoal) {
            const rem =
              parseMvrLaari(`MVR ${coreGoal[1]}`) -
              parseMvrLaari(`MVR ${coreGoal[2]}`);
            const wk = parseMvrLaari(`MVR ${coreGoal[3]}`);
            expect(rem % wk).toBe(0);
            expect(q.answer).toBe(`${rem / wk} weeks`);
            continue;
          }

          const coreDir = q.prompt.match(
            /Calculate the exact money amount: MVR (\d+\.\d{2}) ([+−×÷]) (?:MVR )?(\d+(?:\.\d{2})?)$/,
          );
          if (coreDir) {
            const a = parseMvrLaari(`MVR ${coreDir[1]}`);
            const op = coreDir[2];
            if (op === '+') {
              expect(parseMvrLaari(q.answer)).toBe(
                a + parseMvrLaari(`MVR ${coreDir[3]}`),
              );
            } else if (op === '−') {
              expect(parseMvrLaari(q.answer)).toBe(
                a - parseMvrLaari(`MVR ${coreDir[3]}`),
              );
            } else if (op === '×') {
              expect(parseMvrLaari(q.answer)).toBe(a * Number(coreDir[3]));
            } else {
              const k = Number(coreDir[3]);
              expect(a % k).toBe(0);
              expect(parseMvrLaari(q.answer)).toBe(a / k);
            }
            continue;
          }

          const chalRec = q.prompt.match(
            /buys (\d+) tins of tuna \(MVR (\d+\.\d{2}) each\), (\d+) juice packs \(MVR (\d+\.\d{2}) each\), and (\d+) pencil boxes \(MVR (\d+\.\d{2}) each\).+a MVR (\d+\.\d{2}) loyalty discount.+pays with MVR (\d+\.\d{2})/,
          );
          if (chalRec) {
            const sub =
              Number(chalRec[1]) * parseMvrLaari(`MVR ${chalRec[2]}`) +
              Number(chalRec[3]) * parseMvrLaari(`MVR ${chalRec[4]}`) +
              Number(chalRec[5]) * parseMvrLaari(`MVR ${chalRec[6]}`);
            const disc = parseMvrLaari(`MVR ${chalRec[7]}`);
            const paid = parseMvrLaari(`MVR ${chalRec[8]}`);
            expect(parseMvrLaari(q.answer)).toBe(paid - (sub - disc));
            continue;
          }

          const chalBulk = q.prompt.match(
            /needs (\d+) exercise books\. One book costs MVR (\d+\.\d{2}), while a value pack of (\d+) books costs MVR (\d+\.\d{2}).+buying (\d+) value packs and (\d+) single/,
          );
          if (chalBulk) {
            const total = Number(chalBulk[1]);
            const single = parseMvrLaari(`MVR ${chalBulk[2]}`);
            const pack = parseMvrLaari(`MVR ${chalBulk[4]}`);
            const packs = Number(chalBulk[5]);
            const extras = Number(chalBulk[6]);
            expect(parseMvrLaari(q.answer)).toBe(
              total * single - (packs * pack + extras * single),
            );
            continue;
          }

          const chalSpon = q.prompt.match(
            /costs MVR (\d+\.\d{2}) in total\. The school PTA sponsors MVR (\d+\.\d{2}), and the remaining cost is shared equally among (\d+) students/,
          );
          if (chalSpon) {
            const rem =
              parseMvrLaari(`MVR ${chalSpon[1]}`) -
              parseMvrLaari(`MVR ${chalSpon[2]}`);
            const n = Number(chalSpon[3]);
            expect(rem % n).toBe(0);
            expect(parseMvrLaari(q.answer)).toBe(rem / n);
            continue;
          }

          const chalMiss = q.prompt.match(
            /total of MVR (\d+\.\d{2}) for (\d+) geometry sets at MVR (\d+\.\d{2}) each and (\d+) identical storybooks/,
          );
          if (chalMiss) {
            const rem =
              parseMvrLaari(`MVR ${chalMiss[1]}`) -
              Number(chalMiss[2]) * parseMvrLaari(`MVR ${chalMiss[3]}`);
            const qB = Number(chalMiss[4]);
            expect(rem % qB).toBe(0);
            expect(parseMvrLaari(q.answer)).toBe(rem / qB);
            continue;
          }

          const chalEcon = q.prompt.match(
            /from MVR (\d+\.\d{2}) to MVR (\d+\.\d{2}) for (\d+) school days and adds MVR (\d+\.\d{2}).+costing MVR (\d+\.\d{2})/,
          );
          if (chalEcon) {
            const saved =
              (parseMvrLaari(`MVR ${chalEcon[1]}`) -
                parseMvrLaari(`MVR ${chalEcon[2]}`)) *
                Number(chalEcon[3]) +
              parseMvrLaari(`MVR ${chalEcon[4]}`);
            const goal = parseMvrLaari(`MVR ${chalEcon[5]}`);
            expect(parseMvrLaari(q.answer)).toBe(goal - saved);
            continue;
          }

          const chalStory = q.prompt.match(
            /(\d+) students each buy a museum ticket costing MVR (\d+\.\d{2}), and they share a group dhoni charter costing MVR (\d+\.\d{2}) equally/,
          );
          if (chalStory) {
            const n = Number(chalStory[1]);
            const ticket = parseMvrLaari(`MVR ${chalStory[2]}`);
            const boat = parseMvrLaari(`MVR ${chalStory[3]}`);
            expect(boat % n).toBe(0);
            expect(parseMvrLaari(q.answer)).toBe(ticket + boat / n);
            continue;
          }

          throw new Error(`Unhandled NAO610 prompt: "${q.prompt}"`);
        }
      }
    }

    expect(mvrVisualCount).toBeGreaterThan(10);
  });
});

// ---------------------------------------------------------------------------
// NAO611 MATHEMATICAL VERIFICATION (Budgets & Spreadsheet =SUM)
// ---------------------------------------------------------------------------

describe('NAO611 Mathematical Verification (Budgets, Balances & Spreadsheet =SUM)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO611')!;

  it('verifies exact budget subtotals, grand totals, remaining balances & =SUM formulas across all tiers', () => {
    let sumFormulaCount = 0;
    let mvrVisualCount = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao611Generator.generate(
          makeConfig('NAO611', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Exact 2 d.p. MVR formatting check
          for (const text of [q.prompt, q.answer]) {
            const rawMvrs = text.match(/MVR\s*[\d.,]+/g) ?? [];
            for (const m of rawMvrs) {
              const cleaned = m.replace(/[.,;)]+$/, '');
              expect(cleaned).toMatch(/^MVR \d+\.\d{2}$/);
            }
          }

          if (q.visual?.type === 'mvr-money') {
            mvrVisualCount++;
            expect(q.visual.items.length).toBeGreaterThan(0);
            expect(mvrItemsToLaari(q.visual.items)).toBe(parseMvrLaari(q.prompt));
          }

          if (q.answer.includes('=SUM(') || q.prompt.includes('=SUM(')) {
            sumFormulaCount++;
          }

          // 1. Support 3-item budget
          const sup3 = q.prompt.match(
            /3 items: (\d+) .+? at MVR (\d+\.\d{2}) each, (\d+) .+? at MVR (\d+\.\d{2}) each, and (\d+) .+? at MVR (\d+\.\d{2}) each/,
          );
          if (sup3) {
            const tot =
              Number(sup3[1]) * parseMvrLaari(`MVR ${sup3[2]}`) +
              Number(sup3[3]) * parseMvrLaari(`MVR ${sup3[4]}`) +
              Number(sup3[5]) * parseMvrLaari(`MVR ${sup3[6]}`);
            expect(parseMvrLaari(q.answer)).toBe(tot);
            continue;
          }

          // 2. Support budget remaining
          if (q.prompt.includes('budget cash shown below')) {
            const [cap, c1, c2, c3] = parseAllMvrLaari(q.prompt);
            const [ansTot, ansRem] = parseAllMvrLaari(q.answer);
            expect(ansTot).toBe(c1 + c2 + c3);
            expect(ansRem).toBe(cap - ansTot);
            continue;
          }

          // 3. Support spreadsheet SUM
          if (q.prompt.includes('Column D lists four line totals')) {
            const [d2, d3, d4, d5] = parseAllMvrLaari(q.prompt);
            expect(q.answer).toContain('=SUM(D2:D5)');
            expect(parseMvrLaari(q.answer)).toBe(d2 + d3 + d4 + d5);
            continue;
          }

          // 4. Support within budget check
          if (q.prompt.includes('Is the plan within budget')) {
            const [cap, a, b, c] = parseAllMvrLaari(q.prompt);
            const tot = a + b + c;
            const diff = Math.abs(cap - tot);
            expect(q.answer.startsWith(tot <= cap ? 'Yes' : 'No')).toBe(true);
            expect(parseMvrLaari(q.answer)).toBe(diff);
            continue;
          }

          // 5. Support wise spending choice
          if (q.prompt.includes('avoid waste (israf)')) {
            const [pA, pB] = parseAllMvrLaari(q.prompt);
            expect(parseMvrLaari(q.answer)).toBe(pA - pB);
            continue;
          }

          // 6. Support fill series
          const supSer = q.prompt.match(
            /Week 1 to Week (\d+) \(rows 2 to (\d+)\), saving MVR (\d+\.\d{2})/,
          );
          if (supSer) {
            const weeks = Number(supSer[1]);
            const lastRow = Number(supSer[2]);
            const wk = parseMvrLaari(`MVR ${supSer[3]}`);
            expect(q.answer).toContain(`=SUM(B2:B${lastRow})`);
            expect(parseMvrLaari(q.answer)).toBe(weeks * wk);
            continue;
          }

          // 7. Core 4-item budget balance
          if (q.prompt.includes('Planned items:')) {
            const cap = parseMvrLaari(q.prompt);
            const itemMatches = [
              ...q.prompt.matchAll(/(\d+) [a-zA-Z\- ]+ \(MVR (\d+\.\d{2}) each\)/g),
            ];
            expect(itemMatches.length).toBe(4);
            const tot = itemMatches.reduce(
              (s, m) => s + Number(m[1]) * parseMvrLaari(`MVR ${m[2]}`),
              0,
            );
            const [ansTot, ansRem] = parseAllMvrLaari(q.answer);
            expect(ansTot).toBe(tot);
            expect(ansRem).toBe(cap - tot);
            continue;
          }

          // 8. Core spreadsheet =B2*C2 and =SUM(D2:D5)
          if (q.prompt.includes('Qty in Column B, Unit Price in Column C')) {
            const rowMatches = [
              ...q.prompt.matchAll(/Row \d+: (\d+) × MVR (\d+\.\d{2})/g),
            ];
            expect(rowMatches.length).toBe(4);
            const tot = rowMatches.reduce(
              (s, m) => s + Number(m[1]) * parseMvrLaari(`MVR ${m[2]}`),
              0,
            );
            expect(q.answer).toContain('=B2*C2');
            expect(q.answer).toContain('=SUM(D2:D5)');
            expect(parseMvrLaari(q.answer)).toBe(tot);
            continue;
          }

          // 9. Core per-student contribution
          const coreShare = q.prompt.match(/A class of (\d+) students/);
          if (coreShare) {
            const n = Number(coreShare[1]);
            const [t, f, a] = parseAllMvrLaari(q.prompt);
            const tot = t + f + a;
            expect(tot % n).toBe(0);
            const [ansTot, ansPer] = parseAllMvrLaari(q.answer);
            expect(ansTot).toBe(tot);
            expect(ansPer).toBe(tot / n);
            continue;
          }

          // 10. Core wise spending trim
          if (q.prompt.includes('wasteful balloons are removed')) {
            const [cap, e1, e2, e3, waste] = parseAllMvrLaari(q.prompt);
            const [ansOver, ansRem] = parseAllMvrLaari(q.answer);
            expect(ansOver).toBe(e1 + e2 + e3 + waste - cap);
            expect(ansRem).toBe(cap - (e1 + e2 + e3));
            continue;
          }

          // 11. Core charity reserve
          const coreChar = q.prompt.match(
            /raises MVR (\d+\.\d{2}).+set aside MVR (\d+\.\d{2}).+spend (\d+) × MVR (\d+\.\d{2}) on snacks and (\d+) × MVR (\d+\.\d{2})/,
          );
          if (coreChar) {
            const avail =
              parseMvrLaari(`MVR ${coreChar[1]}`) -
              parseMvrLaari(`MVR ${coreChar[2]}`);
            const spent =
              Number(coreChar[3]) * parseMvrLaari(`MVR ${coreChar[4]}`) +
              Number(coreChar[5]) * parseMvrLaari(`MVR ${coreChar[6]}`);
            expect(parseMvrLaari(q.answer)).toBe(avail - spent);
            continue;
          }

          // 12. Core missing budget line
          const coreMiss = q.prompt.match(/Qty = (\d+)/);
          if (coreMiss) {
            const [tot, d2, d3, d5] = parseAllMvrLaari(q.prompt);
            const qty4 = Number(coreMiss[1]);
            const d4 = tot - (d2 + d3 + d5);
            expect(d4 % qty4).toBe(0);
            const [ansD4, ansUnit] = parseAllMvrLaari(q.answer);
            expect(ansD4).toBe(d4);
            expect(ansUnit).toBe(d4 / qty4);
            continue;
          }

          // 13. Challenge max whole qty
          const chalMax = q.prompt.match(
            /strict MVR (\d+\.\d{2}) budget cap.+take (\d+) × MVR (\d+\.\d{2}) and (\d+) × MVR (\d+\.\d{2}).+of MVR (\d+\.\d{2}) snack packs/,
          );
          if (chalMax) {
            const cap = parseMvrLaari(`MVR ${chalMax[1]}`);
            const fixed =
              Number(chalMax[2]) * parseMvrLaari(`MVR ${chalMax[3]}`) +
              Number(chalMax[4]) * parseMvrLaari(`MVR ${chalMax[5]}`);
            const unit3 = parseMvrLaari(`MVR ${chalMax[6]}`);
            const rem = cap - fixed;
            const maxQ = Math.floor(rem / unit3);
            const left = rem - maxQ * unit3;
            expect(q.answer).toBe(`${maxQ} packs (${formatMvr(left)} left)`);
            continue;
          }

          // 14. Challenge spreadsheet audit
          if (q.prompt.startsWith('Audit this spreadsheet budget')) {
            const cap = parseMvrLaari(q.prompt);
            const rows = [
              ...q.prompt.matchAll(
                /Row (\d+): (\d+) × MVR (\d+\.\d{2}) = MVR (\d+\.\d{2})/g,
              ),
            ];
            expect(rows.length).toBe(4);
            let trueSum = 0;
            let wrongRowNum = '';
            let trueRowVal = 0;
            for (const r of rows) {
              const expected = Number(r[2]) * parseMvrLaari(`MVR ${r[3]}`);
              const shown = parseMvrLaari(`MVR ${r[4]}`);
              trueSum += expected;
              if (expected !== shown) {
                wrongRowNum = r[1];
                trueRowVal = expected;
              }
            }
            expect(wrongRowNum).toBe('3');
            const [ansRowVal, ansSum, ansRem] = parseAllMvrLaari(q.answer);
            expect(ansRowVal).toBe(trueRowVal);
            expect(ansSum).toBe(trueSum);
            expect(ansRem).toBe(cap - trueSum);
            continue;
          }

          // 15. Challenge prioritize essentials
          if (q.prompt.includes('Extra Option A')) {
            const [cap, ess, optA, optB] = parseAllMvrLaari(q.prompt);
            const [ansSaved, ansRem] = parseAllMvrLaari(q.answer);
            expect(q.answer.startsWith('Option B')).toBe(true);
            expect(ansSaved).toBe(optA - optB);
            expect(ansRem).toBe(cap - (ess + optB));
            continue;
          }

          // 16. Challenge fundraiser break-even
          const chalFund = q.prompt.match(/sell (\d+) homemade snack packs/);
          if (chalFund) {
            const packs = Number(chalFund[1]);
            const [c1, c2, c3, sell] = parseAllMvrLaari(q.prompt);
            const cost = c1 + c2 + c3;
            const rev = packs * sell;
            const [ansCost, ansRev, ansSurp] = parseAllMvrLaari(q.answer);
            expect(ansCost).toBe(cost);
            expect(ansRev).toBe(rev);
            expect(ansSurp).toBe(rev - cost);
            continue;
          }

          // 17. Challenge spreadsheet series + SUM
          const chalSer = q.prompt.match(/tracks Weeks 1 to (\d+)/);
          if (chalSer) {
            const weeks = Number(chalSer[1]);
            const [inc, exp, target] = parseAllMvrLaari(q.prompt);
            const totalNet = (inc - exp) * weeks;
            expect(parseMvrLaari(q.answer)).toBe(totalNet);
            expect(
              q.answer.includes(
                totalNet >= target ? 'Yes, meets target' : 'No, short of target',
              ),
            ).toBe(true);
            continue;
          }

          // 18. Challenge multi-constraint plan
          const chalMulti = q.prompt.match(
            /(\d+) students each contribute MVR (\d+\.\d{2}) and the school adds a MVR (\d+\.\d{2}) grant/,
          );
          if (chalMulti) {
            const funds =
              Number(chalMulti[1]) * parseMvrLaari(`MVR ${chalMulti[2]}`) +
              parseMvrLaari(`MVR ${chalMulti[3]}`);
            const items = [
              ...q.prompt.matchAll(/(\d+) [a-zA-Z\- ]+ \(MVR (\d+\.\d{2}) each\)/g),
            ];
            expect(items.length).toBe(3);
            const exp = items.reduce(
              (s, m) => s + Number(m[1]) * parseMvrLaari(`MVR ${m[2]}`),
              0,
            );
            const [ansFunds, ansExp, ansSurp] = parseAllMvrLaari(q.answer);
            expect(ansFunds).toBe(funds);
            expect(ansExp).toBe(exp);
            expect(ansSurp).toBe(funds - exp);
            continue;
          }

          throw new Error(`Unhandled NAO611 prompt: "${q.prompt}"`);
        }
      }
    }

    expect(sumFormulaCount).toBeGreaterThan(20);
    expect(mvrVisualCount).toBeGreaterThan(4);
  });
});
