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
import { nao512Generator, partitionNumber } from './NAO512';
import { formatQuotientRemainder, nao513Generator } from './NAO513';
import { nao514Generator } from './NAO514';
import { nao516Generator } from './NAO516';

const SYLLABUS = syllabusData as SyllabusOutcome[];

const GENERATORS: ReadonlyArray<{
  code: string;
  mod: GeneratorModule;
  outcome: SyllabusOutcome;
}> = [
  { code: 'NAO512', mod: nao512Generator, outcome: SYLLABUS.find((o) => o.code === 'NAO512')! },
  { code: 'NAO513', mod: nao513Generator, outcome: SYLLABUS.find((o) => o.code === 'NAO513')! },
  { code: 'NAO514', mod: nao514Generator, outcome: SYLLABUS.find((o) => o.code === 'NAO514')! },
  { code: 'NAO516', mod: nao516Generator, outcome: SYLLABUS.find((o) => o.code === 'NAO516')! },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7X2M', 'MV-9Q3W', 'MV-2H8R'] as const;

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

function parseIntFormatted(str: string): number {
  return Number(str.replace(/,/g, ''));
}

function parseMvrLaari(str: string): number {
  const m = str.match(/MVR\s*([\d,]+(?:\.\d{2})?)/);
  if (!m) throw new Error(`Could not parse MVR from "${str}"`);
  return Math.round(Number(m[1].replace(/,/g, '')) * 100);
}

// ---------------------------------------------------------------------------
// PURE-TYPESCRIPT BODMAS EXPRESSION EVALUATOR (NO eval / NO Function)
// ---------------------------------------------------------------------------

type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' }
  | { type: 'lparen'; char: '(' | '[' }
  | { type: 'rparen'; char: ')' | ']' };

function tokenizeBodmas(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      let numStr = '';
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === ',')) {
        if (expr[i] !== ',') numStr += expr[i];
        i++;
      }
      tokens.push({ type: 'num', value: Number(numStr) });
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
    throw new Error(`Unexpected character "${ch}" in expression "${expr}"`);
  }
  return tokens;
}

interface EvalResult {
  value: number;
  allDivisionsExact: boolean;
  allIntermediatesNonNegative: boolean;
}

function evaluateBodmasPure(expr: string): EvalResult {
  const tokens = tokenizeBodmas(expr);
  let pos = 0;
  let allDivisionsExact = true;
  let allIntermediatesNonNegative = true;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type !== 'op' || (tok.value !== '+' && tok.value !== '-')) {
        break;
      }
      pos++;
      const right = parseTerm();
      left = tok.value === '+' ? left + right : left - right;
      if (left < 0) allIntermediatesNonNegative = false;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type !== 'op' || (tok.value !== '*' && tok.value !== '/')) {
        break;
      }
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
      if (left < 0) allIntermediatesNonNegative = false;
    }
    return left;
  }

  function parseFactor(): number {
    const tok = tokens[pos];
    if (!tok) throw new Error(`Unexpected end of expression "${expr}"`);
    if (tok.type === 'num') {
      pos++;
      return tok.value;
    }
    if (tok.type === 'lparen') {
      pos++;
      const expectedClose = tok.char === '(' ? ')' : ']';
      const val = parseExpression();
      const closeTok = tokens[pos];
      if (!closeTok || closeTok.type !== 'rparen' || closeTok.char !== expectedClose) {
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
  if (value < 0) allIntermediatesNonNegative = false;
  return { value, allDivisionsExact, allIntermediatesNonNegative };
}

// ---------------------------------------------------------------------------
// SHARED CONTRACT TESTS (Determinism, Zero Duplicates, Compact A4 Layout)
// ---------------------------------------------------------------------------

describe('Wave 2 Grade 5 Four Operations Generators — Shared Contracts', () => {
  for (const { code, mod, outcome } of GENERATORS) {
    describe(code, () => {
      it('aligns with syllabus metadata and uses two-column layout', () => {
        expect(outcome).toBeDefined();
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
      });

      it('is strictly deterministic for identical seeds and varies across different seeds', () => {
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
      });

      it('produces zero duplicate prompts across all 3 tiers × all 4 counts with compact A4 metadata', () => {
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            for (const seed of SEEDS) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(seed));

              expect(ws.layout).toBe('two-column');
              expect(ws.questions).toHaveLength(count);
              expect(ws.mpsPrompts).toHaveLength(3);
              expect(ws.instructions.trim().length).toBeGreaterThan(15);

              const prompts = ws.questions.map((q) => q.prompt);
              expect(new Set(prompts).size).toBe(count);

              const ids = ws.questions.map((q) => q.id);
              expect(new Set(ids).size).toBe(count);

              ws.questions.forEach((q, idx) => {
                expect(q.number).toBe(idx + 1);
                expect(q.prompt.trim().length).toBeGreaterThan(10);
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
      });
    });
  }
});

// ---------------------------------------------------------------------------
// NAO512 MATHEMATICAL VERIFICATION
// ---------------------------------------------------------------------------

describe('NAO512 Mathematical Verification (4×2 Multiplication & Area Models)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO512')!;

  it('partitions 3- and 4-digit numbers into non-zero place-value parts', () => {
    expect(partitionNumber(345)).toEqual([300, 40, 5]);
    expect(partitionNumber(2045)).toEqual([2000, 40, 5]);
    expect(partitionNumber(4892)).toEqual([4000, 800, 90, 2]);
  });

  it('verifies every area-model partial-product sum === exact product across all tiers', () => {
    let areaModelCount = 0;
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao512Generator.generate(
          makeConfig('NAO512', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          if (q.visual?.type === 'area-model') {
            areaModelCount++;
            const { topParts, leftParts } = q.visual;
            const factorA = topParts.reduce((s, v) => s + v, 0);
            const factorB = leftParts.reduce((s, v) => s + v, 0);
            expect(factorA).toBeGreaterThanOrEqual(100);
            expect(factorA).toBeLessThanOrEqual(9999);
            expect(factorB).toBeGreaterThanOrEqual(10);
            expect(factorB).toBeLessThanOrEqual(99);

            let partialSum = 0;
            for (const l of leftParts) {
              for (const t of topParts) {
                partialSum += l * t;
              }
            }
            const exact = factorA * factorB;
            expect(partialSum).toBe(exact);

            if (q.answer.startsWith('Missing:')) {
              const totalMatch = q.answer.match(/Total:\s*([\d,]+)/);
              expect(totalMatch).not.toBeNull();
              expect(parseIntFormatted(totalMatch![1])).toBe(exact);
            } else {
              expect(parseIntFormatted(q.answer)).toBe(exact);
            }
          }
        }
      }
    }
    expect(areaModelCount).toBeGreaterThan(20);
  });

  it('verifies exact products for all direct, pattern, compensation, and word-problem items', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao512Generator.generate(
          makeConfig('NAO512', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          if (q.visual?.type === 'area-model') continue;

          // Direct / splitting / compensation / pattern with `A × B`
          const multMatches = [...q.prompt.matchAll(/([\d,]+)\s*×\s*([\d,]+)/g)];
          if (multMatches.length > 0) {
            const last = multMatches[multMatches.length - 1];
            const a = parseIntFormatted(last[1]);
            const b = parseIntFormatted(last[2]);
            expect(parseIntFormatted(q.answer)).toBe(a * b);
            continue;
          }

          // MVR wholesale with discount
          const discMatch = q.prompt.match(
            /sells\s+(\d+).+at\s+MVR\s+([\d,]+(?:\.\d{2})?)\s+each.+discount\s+of\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (discMatch) {
            const qty = Number(discMatch[1]);
            const unit = Number(discMatch[2].replace(/,/g, ''));
            const disc = Number(discMatch[3].replace(/,/g, ''));
            expect(parseMvrLaari(q.answer)).toBe(Math.round((qty * unit - disc) * 100));
            continue;
          }

          // MVR wholesale without discount
          const mvrMatch = q.prompt.match(
            /(?:orders|buys)\s+(\d+).+at\s+MVR\s+([\d,]+(?:\.\d{2})?)\s+each/,
          );
          if (mvrMatch) {
            const qty = Number(mvrMatch[1]);
            const unit = Number(mvrMatch[2].replace(/,/g, ''));
            expect(parseMvrLaari(q.answer)).toBe(Math.round(qty * unit * 100));
            continue;
          }

          // Fishery export with local share subtraction
          const fishSubMatch = q.prompt.match(
            /fills\s+(\d+).+holding\s+([\d,]+)\s+(?:tins|packs|kg).+If\s+([\d,]+)\s+(?:tins|packs|kg)/,
          );
          if (fishSubMatch) {
            const crates = Number(fishSubMatch[1]);
            const per = parseIntFormatted(fishSubMatch[2]);
            const local = parseIntFormatted(fishSubMatch[3]);
            const ansNum = parseIntFormatted(q.answer.match(/^([\d,]+)/)![1]);
            expect(ansNum).toBe(crates * per - local);
            continue;
          }

          // Fishery export simple product
          const fishSimple = q.prompt.match(
            /(?:packs|carries)\s+([\d,]+)\s+(?:tins|packs|kg).+in\s+(\d+)/,
          );
          if (fishSimple) {
            const per = parseIntFormatted(fishSimple[1]);
            const count = Number(fishSimple[2]);
            const ansNum = parseIntFormatted(q.answer.match(/^([\d,]+)/)![1]);
            expect(ansNum).toBe(per * count);
            continue;
          }

          throw new Error(`Unhandled NAO512 prompt pattern: "${q.prompt}"`);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// NAO513 MATHEMATICAL VERIFICATION
// ---------------------------------------------------------------------------

describe('NAO513 Mathematical Verification (3÷2 Division Identity & Remainders)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO513')!;
  const FRIENDLY = new Set([10, 12, 15, 20, 25]);

  it('formats quotients cleanly and never emits "R 0"', () => {
    expect(formatQuotientRemainder(24, 0)).toBe('24');
    expect(formatQuotientRemainder(24, 7)).toBe('24 R 7');
  });

  it('verifies q * d + r === n with 0 <= r < d across all tiers and seeds', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao513Generator.generate(
          makeConfig('NAO513', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          expect(q.answer).not.toMatch(/R\s*0\b/);

          // Case 1: direct `n ÷ d` (including error spotting)
          const divMatch = q.prompt.match(/(\d{3})\s*÷\s*(\d{2})/);
          if (divMatch) {
            const n = Number(divMatch[1]);
            const d = Number(divMatch[2]);
            expect(n).toBeGreaterThanOrEqual(100);
            expect(n).toBeLessThanOrEqual(999);
            expect(d).toBeGreaterThanOrEqual(10);
            expect(d).toBeLessThanOrEqual(99);

            if (tier === 'support') {
              expect(FRIENDLY.has(d)).toBe(true);
              expect(n % d).toBe(0);
              expect(Number(q.answer)).toBe(n / d);
            } else {
              const remMatch = q.answer.match(/^(\d+)\s*R\s*(\d+)$/);
              if (remMatch) {
                const quot = Number(remMatch[1]);
                const rem = Number(remMatch[2]);
                expect(rem).toBeGreaterThan(0);
                expect(rem).toBeLessThan(d);
                expect(quot * d + rem).toBe(n);
              } else {
                const quot = Number(q.answer);
                expect(n % d).toBe(0);
                expect(quot * d).toBe(n);
              }
            }
            continue;
          }

          // Case 2: "Divide n by d"
          const divByMatch = q.prompt.match(/Divide\s+(\d{3})\s+by\s+(\d{2})/);
          if (divByMatch) {
            const n = Number(divByMatch[1]);
            const d = Number(divByMatch[2]);
            expect(FRIENDLY.has(d)).toBe(true);
            expect(n % d).toBe(0);
            expect(Number(q.answer)).toBe(n / d);
            continue;
          }

          // Case 3: Missing dividend
          const missMatch = q.prompt.match(
            /divided by\s+(\d{2}),\s+the quotient is\s+(\d+)\s+and the remainder is\s+(\d+)/,
          );
          if (missMatch) {
            const d = Number(missMatch[1]);
            const quot = Number(missMatch[2]);
            const rem = Number(missMatch[3]);
            const n = Number(q.answer);
            expect(rem).toBeGreaterThanOrEqual(0);
            expect(rem).toBeLessThan(d);
            expect(quot * d + rem).toBe(n);
            expect(n).toBeGreaterThanOrEqual(100);
            expect(n).toBeLessThanOrEqual(999);
            continue;
          }

          // Case 4: Support exact ferry/books word problems
          const supWord = q.prompt.match(
            /(\d{3})\s+(?:passengers|school textbooks).+(?:holds|cartons of)\s+(\d{2})/,
          );
          if (supWord) {
            const n = Number(supWord[1]);
            const d = Number(supWord[2]);
            expect(FRIENDLY.has(d)).toBe(true);
            expect(n % d).toBe(0);
            const ansQ = Number(q.answer.match(/^(\d+)/)![1]);
            expect(ansQ * d).toBe(n);
            continue;
          }

          // Case 5: Core cartons/kurumba with remainder
          const coreWord = q.prompt.match(
            /packs\s+(\d{3})\s+(?:library books|kurumba)\s+into\s+(?:cartons|crates)\s+of\s+(\d{2})/,
          );
          if (coreWord) {
            const n = Number(coreWord[1]);
            const d = Number(coreWord[2]);
            const ans = q.answer.match(/^(\d+)\s*R\s*(\d+)/)!;
            const quot = Number(ans[1]);
            const rem = Number(ans[2]);
            expect(rem).toBeGreaterThan(0);
            expect(rem).toBeLessThan(d);
            expect(quot * d + rem).toBe(n);
            continue;
          }

          // Case 6: Challenge round-up ferry
          const ferryUp = q.prompt.match(
            /^(\d{3})\s+students.+holds\s+(\d{2})\s+seats/,
          );
          if (ferryUp) {
            const n = Number(ferryUp[1]);
            const d = Number(ferryUp[2]);
            const ansBoats = Number(q.answer.match(/^(\d+)/)![1]);
            expect(n % d).toBeGreaterThan(0);
            expect(ansBoats).toBe(Math.ceil(n / d));
            continue;
          }

          // Case 7: Challenge round-down MVR budget
          const budgetDown = q.prompt.match(
            /has\s+MVR\s+([\d,]+(?:\.\d{2})?)\s+to buy storybooks costing\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (budgetDown) {
            const n = Math.round(Number(budgetDown[1].replace(/,/g, '')));
            const d = Math.round(Number(budgetDown[2].replace(/,/g, '')));
            const ansMatch = q.answer.match(/^(\d+)\s+books\s+\(MVR\s+([\d,]+(?:\.\d{2})?)\s+left\)/)!;
            const quot = Number(ansMatch[1]);
            const rem = Math.round(Number(ansMatch[2].replace(/,/g, '')));
            expect(rem).toBeGreaterThan(0);
            expect(rem).toBeLessThan(d);
            expect(quot * d + rem).toBe(n);
            continue;
          }

          // Case 8: Challenge multi-step damaged notebooks
          const msCarton = q.prompt.match(
            /receives\s+(\d+)\s+notebooks,\s+but\s+(\d+)\s+are damaged.+cartons of\s+(\d{2})/,
          );
          if (msCarton) {
            const n = Number(msCarton[1]) - Number(msCarton[2]);
            const d = Number(msCarton[3]);
            const ans = q.answer.match(/^(\d+)\s*R\s*(\d+)/)!;
            const quot = Number(ans[1]);
            const rem = Number(ans[2]);
            expect(rem).toBeGreaterThan(0);
            expect(rem).toBeLessThan(d);
            expect(quot * d + rem).toBe(n);
            continue;
          }

          // Case 9: Challenge multi-step Grade 4 + Grade 5 dhoni round-up
          const msDhoni = q.prompt.match(
            /^(\d+)\s+Grade 4 students and\s+(\d+)\s+Grade 5 students.+carries\s+(\d{2})/,
          );
          if (msDhoni) {
            const n = Number(msDhoni[1]) + Number(msDhoni[2]);
            const d = Number(msDhoni[3]);
            const ansBoats = Number(q.answer.match(/^(\d+)/)![1]);
            expect(n % d).toBeGreaterThan(0);
            expect(ansBoats).toBe(Math.ceil(n / d));
            continue;
          }

          throw new Error(`Unhandled NAO513 prompt pattern: "${q.prompt}"`);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// NAO514 MATHEMATICAL VERIFICATION (Pure-TS BODMAS Evaluator)
// ---------------------------------------------------------------------------

describe('NAO514 Mathematical Verification (Pure-TS BODMAS & Bracket Insertion)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO514')!;

  it('evaluates every generated NAO514 expression with exact integer division & non-negative intermediates', () => {
    let insertCount = 0;
    let evalCount = 0;

    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao514Generator.generate(
          makeConfig('NAO514', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // Insert-brackets question
          const insMatch = q.prompt.match(
            /make the equation true:\s*([^=]+)=\s*([\d,]+)$/,
          );
          if (insMatch) {
            insertCount++;
            const rawExpr = insMatch[1].trim();
            const target = parseIntFormatted(insMatch[2]);
            const unbracketed = evaluateBodmasPure(rawExpr);
            expect(unbracketed.allDivisionsExact).toBe(true);
            expect(unbracketed.allIntermediatesNonNegative).toBe(true);
            expect(unbracketed.value).not.toBe(target);

            const ansParts = q.answer.split('=');
            expect(ansParts).toHaveLength(2);
            const bracketedExpr = ansParts[0].trim();
            const ansTarget = parseIntFormatted(ansParts[1].trim());
            expect(ansTarget).toBe(target);
            // Removing brackets from answer must match rawExpr
            expect(bracketedExpr.replace(/[()]/g, '')).toBe(rawExpr);

            const bracketed = evaluateBodmasPure(bracketedExpr);
            expect(bracketed.allDivisionsExact).toBe(true);
            expect(bracketed.allIntermediatesNonNegative).toBe(true);
            expect(bracketed.value).toBe(target);
            continue;
          }

          // Direct Evaluate / Order of Operations
          const directMatch = q.prompt.match(/evaluate:\s*(.+)$/i);
          if (directMatch) {
            evalCount++;
            const expr = directMatch[1].trim();
            const res = evaluateBodmasPure(expr);
            expect(res.allDivisionsExact).toBe(true);
            expect(res.allIntermediatesNonNegative).toBe(true);
            expect(res.value).toBe(parseIntFormatted(q.answer));
            continue;
          }

          // Support MVR receipt: `written as (a + b) × q MVR`
          const supMvrMatch = q.prompt.match(/written as\s+(.+?)\s+MVR/);
          if (supMvrMatch) {
            evalCount++;
            const res = evaluateBodmasPure(supMvrMatch[1].trim());
            expect(res.allDivisionsExact).toBe(true);
            expect(res.allIntermediatesNonNegative).toBe(true);
            expect(parseMvrLaari(q.answer)).toBe(res.value * 100);
            continue;
          }

          // Core MVR receipt: `shown by 200 − [2 × (15 + 10)].`
          const coreMvrMatch = q.prompt.match(/shown by\s+(.+?)\.\s+Evaluate/);
          if (coreMvrMatch) {
            evalCount++;
            const res = evaluateBodmasPure(coreMvrMatch[1].trim());
            expect(res.allDivisionsExact).toBe(true);
            expect(res.allIntermediatesNonNegative).toBe(true);
            expect(parseMvrLaari(q.answer)).toBe(res.value * 100);
            continue;
          }

          throw new Error(`Unhandled NAO514 prompt pattern: "${q.prompt}"`);
        }
      }
    }

    expect(insertCount).toBeGreaterThan(10);
    expect(evalCount).toBeGreaterThan(60);
  });
});

// ---------------------------------------------------------------------------
// NAO516 MATHEMATICAL VERIFICATION (Daily-Life Arithmetic & Best Buys)
// ---------------------------------------------------------------------------

describe('NAO516 Mathematical Verification (MVR Bills, Best Buys, Conservation & Metric)', () => {
  const outcome = SYLLABUS.find((o) => o.code === 'NAO516')!;

  it('arithmetically verifies every NAO516 answer across all tiers and seeds', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = nao516Generator.generate(
          makeConfig('NAO516', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        for (const q of ws.questions) {
          // 1. Support MVR change
          const supChg = q.prompt.match(
            /buys\s+(\d+).+at\s+MVR\s+([\d,]+(?:\.\d{2})?)\s+each.+pays with\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (supChg) {
            const qty = Number(supChg[1]);
            const priceL = Math.round(Number(supChg[2].replace(/,/g, '')) * 100);
            const paidL = Math.round(Number(supChg[3].replace(/,/g, '')) * 100);
            expect(parseMvrLaari(q.answer)).toBe(paidL - qty * priceL);
            continue;
          }

          // 2. Core MVR + Laari change (check before two-item bill since both mention two items)
          const coreMvr = q.prompt.match(
            /buys\s+(\d+)\s+×.+\(MVR\s+([\d,]+(?:\.\d{2})?)\s+each\)\s+and\s+(\d+)\s+×.+\(MVR\s+([\d,]+(?:\.\d{2})?)\s+each\).+from\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (coreMvr) {
            const q1 = Number(coreMvr[1]);
            const p1 = Math.round(Number(coreMvr[2].replace(/,/g, '')) * 100);
            const q2 = Number(coreMvr[3]);
            const p2 = Math.round(Number(coreMvr[4].replace(/,/g, '')) * 100);
            const paid = Math.round(Number(coreMvr[5].replace(/,/g, '')) * 100);
            expect(parseMvrLaari(q.answer)).toBe(paid - (q1 * p1 + q2 * p2));
            continue;
          }

          // 3. Support two-item bill
          const supBill = q.prompt.match(
            /buys\s+(\d+).+\(MVR\s+([\d,]+(?:\.\d{2})?)\s+each\)\s+and\s+(\d+).+\(MVR\s+([\d,]+(?:\.\d{2})?)\s+each\)\.\s+What is the total bill\?/,
          );
          if (supBill) {
            const q1 = Number(supBill[1]);
            const p1 = Math.round(Number(supBill[2].replace(/,/g, '')) * 100);
            const q2 = Number(supBill[3]);
            const p2 = Math.round(Number(supBill[4].replace(/,/g, '')) * 100);
            expect(parseMvrLaari(q.answer)).toBe(q1 * p1 + q2 * p2);
            continue;
          }

          // 4. Support / Core best buy
          const bbMatch = q.prompt.match(
            /(Pack|Shop) A (?:has|sells)\s+(\d+).+for\s+MVR\s+([\d,]+(?:\.\d{2})?)\.\s+(Pack|Shop) B (?:has|sells)\s+(\d+).+for\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (bbMatch) {
            const label = bbMatch[1];
            const nA = Number(bbMatch[2]);
            const pA = Math.round(Number(bbMatch[3].replace(/,/g, '')) * 100);
            const nB = Number(bbMatch[5]);
            const pB = Math.round(Number(bbMatch[6].replace(/,/g, '')) * 100);
            const uA = pA / nA;
            const uB = pB / nB;
            expect(Number.isInteger(uA)).toBe(true);
            expect(Number.isInteger(uB)).toBe(true);
            const expectedWinner = uA < uB ? `${label} A` : `${label} B`;
            expect(q.answer.startsWith(expectedWinner)).toBe(true);
            expect(parseMvrLaari(q.answer)).toBe(Math.abs(uA - uB));
            continue;
          }

          // 5. Support resource saving
          const supSave = q.prompt.match(
            /saves\s+(\d+)\s+sheets.+in\s+(\d+)\s+school days/,
          );
          if (supSave) {
            const expected = Number(supSave[1]) * Number(supSave[2]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 6. Core classroom conservation
          const coreCons = q.prompt.match(
            /has\s+(\d+)\s+classrooms.+from\s+(\d+)\s+sheets to\s+(\d+)\s+sheets.+in\s+(\d+)\s+weeks/,
          );
          if (coreCons) {
            const expected =
              Number(coreCons[1]) *
              (Number(coreCons[2]) - Number(coreCons[3])) *
              Number(coreCons[4]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 7. Support mass (kg - g)
          const supMass = q.prompt.match(
            /buys a\s+(\d+)\s+kg bag.+uses\s+([\d,]+)\s+g/,
          );
          if (supMass) {
            const expected = Number(supMass[1]) * 1000 - parseIntFormatted(supMass[2]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 8. Support capacity (L - cups * mL)
          const supCap = q.prompt.match(
            /holds\s+(\d+)\s+L.+pouring\s+(\d+)\s+cups of\s+(\d+)\s+mL/,
          );
          if (supCap) {
            const expected = Number(supCap[1]) * 1000 - Number(supCap[2]) * Number(supCap[3]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 9. Core length (m - pieces * cm)
          const coreLen = q.prompt.match(
            /a\s+(\d+)\s+m roll.+cuts\s+(\d+)\s+strips of\s+(\d+)\s+cm/,
          );
          if (coreLen) {
            const expected = Number(coreLen[1]) * 100 - Number(coreLen[2]) * Number(coreLen[3]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 10. Core mass (kg - bags * g)
          const coreMass = q.prompt.match(
            /starts with\s+(\d+)\s+kg.+packs\s+(\d+)\s+portions of\s+(\d+)\s+g/,
          );
          if (coreMass) {
            const expected = Number(coreMass[1]) * 1000 - Number(coreMass[2]) * Number(coreMass[3]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 11. Core capacity (targetL - bottles * bottleMl)
          const coreCap = q.prompt.match(
            /^(\d+)\s+bottles holding\s+(\d+)\s+mL.+into a\s+(\d+)\s+L cooler/,
          );
          if (coreCap) {
            const expected = Number(coreCap[3]) * 1000 - Number(coreCap[1]) * Number(coreCap[2]);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 12. Challenge budget optimization
          const chalBud = q.prompt.match(
            /budget of\s+MVR\s+([\d,]+(?:\.\d{2})?)\.\s+After spending\s+MVR\s+([\d,]+(?:\.\d{2})?).+costing\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (chalBud) {
            const budget = Math.round(Number(chalBud[1].replace(/,/g, '')));
            const spent = Math.round(Number(chalBud[2].replace(/,/g, '')));
            const price = Math.round(Number(chalBud[3].replace(/,/g, '')));
            const rem = budget - spent;
            const qty = Math.floor(rem / price);
            const left = rem - qty * price;
            const ansMatch = q.answer.match(/^(\d+)\s+storybooks\s+\(MVR\s+([\d,]+(?:\.\d{2})?)\s+left\)/)!;
            expect(Number(ansMatch[1])).toBe(qty);
            expect(Math.round(Number(ansMatch[2].replace(/,/g, '')))).toBe(left);
            continue;
          }

          // 13. Challenge bulk savings
          const chalBulk = q.prompt.match(
            /singly at\s+MVR\s+([\d,]+(?:\.\d{2})?)\s+each,\s+or in packs of\s+(\d+)\s+for\s+MVR\s+([\d,]+(?:\.\d{2})?).+buying\s+(\d+)/,
          );
          if (chalBulk) {
            const singleP = Math.round(Number(chalBulk[1].replace(/,/g, '')) * 100);
            const packSize = Number(chalBulk[2]);
            const packP = Math.round(Number(chalBulk[3].replace(/,/g, '')) * 100);
            const totalQty = Number(chalBulk[4]);
            const expected = totalQty * singleP - (totalQty / packSize) * packP;
            expect(parseMvrLaari(q.answer)).toBe(expected);
            continue;
          }

          // 14. Challenge waste cost savings
          const chalWaste = q.prompt.match(
            /has\s+(\d+)\s+classes.+saves\s+(\d+)\s+sheets.+costs\s+MVR\s+([\d,]+(?:\.\d{2})?).+in\s+(\d+)\s+weeks/,
          );
          if (chalWaste) {
            const sheets = Number(chalWaste[1]) * Number(chalWaste[2]) * Number(chalWaste[4]);
            expect(sheets % 500).toBe(0);
            const reamCostL = Math.round(Number(chalWaste[3].replace(/,/g, '')) * 100);
            expect(parseMvrLaari(q.answer)).toBe((sheets / 500) * reamCostL);
            continue;
          }

          // 15. Challenge mass + delivery cost
          const chalMassCost = q.prompt.match(
            /orders\s+(\d+)\s+packs of\s+(\d+)\s+g.+at\s+MVR\s+([\d,]+(?:\.\d{2})?)\s+per kg,\s+plus a\s+MVR\s+([\d,]+(?:\.\d{2})?)/,
          );
          if (chalMassCost) {
            const totalKg = (Number(chalMassCost[1]) * Number(chalMassCost[2])) / 1000;
            const perKgL = Math.round(Number(chalMassCost[3].replace(/,/g, '')) * 100);
            const delivL = Math.round(Number(chalMassCost[4].replace(/,/g, '')) * 100);
            expect(parseMvrLaari(q.answer)).toBe(totalKg * perKgL + delivL);
            continue;
          }

          // 16. Challenge dispenser capacity
          const chalCap = q.prompt.match(
            /starts with\s+(\d+)\s+L\.\s+After\s+(\d+)\s+students.+fill a\s+(\d+)\s+mL.+,\s+(\d+)\s+L is added/,
          );
          if (chalCap) {
            const expected =
              Number(chalCap[1]) * 1000 -
              Number(chalCap[2]) * Number(chalCap[3]) +
              Number(chalCap[4]) * 1000;
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          // 17. Challenge wall banner length
          const chalLen = q.prompt.match(
            /hang\s+(\d+)\s+posters,\s+each\s+(\d+)\s+cm.+with a\s+(\d+)\s+cm gap.+along a\s+(\d+)\s+m wall/,
          );
          if (chalLen) {
            const n = Number(chalLen[1]);
            const w = Number(chalLen[2]);
            const gap = Number(chalLen[3]);
            const wallCm = Number(chalLen[4]) * 100;
            const expected = wallCm - (n * w + (n - 1) * gap);
            expect(parseIntFormatted(q.answer.match(/^([\d,]+)/)![1])).toBe(expected);
            continue;
          }

          throw new Error(`Unhandled NAO516 prompt pattern: "${q.prompt}"`);
        }
      }
    }
  });
});
