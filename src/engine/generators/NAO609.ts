import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * NAO609 (Grade 6 — Four operations (O), NIE p. 55):
 * "Select and apply appropriate strategies for addition, subtraction,
 * multiplication and division of integers, apply the order of operations
 * to calculations and use appropriate vocabulary."
 *
 * Covers:
 * - All four operations (+, −, ×, ÷) with positive and negative integers
 * - Exact integer divisions constructed as (divisor * quotient) ÷ divisor = quotient
 * - Associative, commutative, and distributive mental shortcuts
 * - BODMAS order of operations (two-step, brackets, nested brackets, insert-brackets)
 * - Integer-counters visual models (<= 10 per sign) on selected Support questions
 * - Maldivian sea-level dive depths, cold-storage temperatures, and integer stories
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

/** Formats a signed integer cleanly for prompts and expressions, wrapping negatives in parentheses. */
function fmtTerm(n: number): string {
  return n < 0 ? `(-${Math.abs(n)})` : String(n);
}

/** Formats a signed integer answer cleanly (never emits "-0"). */
function fmtAns(n: number): string {
  const safe = n === 0 ? 0 : Math.trunc(n);
  return String(safe);
}

/** Formats a signed integer with explicit + for positive net changes. */
function fmtSigned(n: number): string {
  const safe = n === 0 ? 0 : Math.trunc(n);
  return safe > 0 ? `+${safe}` : String(safe);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportCounterAddSub(qNum: number, rng: Rng): BuiltQuestion {
  const variant = rng.pick(['pos-neg', 'neg-pos', 'neg-neg'] as const);
  let a: number;
  let b: number;
  let g1Pos = 0;
  let g1Neg = 0;
  let g2Pos = 0;
  let g2Neg = 0;

  if (variant === 'pos-neg') {
    a = rng.int(3, 9);
    b = -rng.int(2, 9);
    if (a + b === 0) b = b === -9 ? -8 : b - 1;
    g1Pos = a;
    g2Neg = Math.abs(b);
  } else if (variant === 'neg-pos') {
    a = -rng.int(3, 9);
    b = rng.int(2, 9);
    if (a + b === 0) b = b === 9 ? 8 : b + 1;
    g1Neg = Math.abs(a);
    g2Pos = b;
  } else {
    a = -rng.int(2, 6);
    b = -rng.int(2, 5);
    g1Neg = Math.abs(a);
    g2Neg = Math.abs(b);
  }

  const total = a + b;
  const zeroPairs = Math.min(g1Pos + g2Pos, g1Neg + g2Neg);
  const expr = `${fmtTerm(a)} + ${fmtTerm(b)}`;

  return {
    signature: `sup-cnt-add:${a}:${b}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Use the integer counters below to evaluate: ${expr}`,
      visual: {
        type: 'integer-counters',
        groups: [
          { positive: g1Pos, negative: g1Neg, label: fmtSigned(a) },
          { positive: g2Pos, negative: g2Neg, label: fmtSigned(b) },
        ],
        showZeroPairs: false,
        alt: `Two groups of integer counters representing ${fmtSigned(a)} and ${fmtSigned(b)}.`,
      },
      answerLines: 1,
      answer: fmtAns(total),
      workingSteps:
        zeroPairs > 0
          ? [
              `Combine ${g1Pos + g2Pos} positive (+1) and ${g1Neg + g2Neg} negative (-1) counters.`,
              `Cancel ${zeroPairs} zero ${zeroPairs === 1 ? 'pair' : 'pairs'} to leave ${fmtAns(total)}.`,
            ]
          : [
              `Both groups contain negative (-1) counters: ${Math.abs(a)} and ${Math.abs(b)}.`,
              `Total negative counters: ${Math.abs(a)} + ${Math.abs(b)} = ${Math.abs(total)}, so the value is ${fmtAns(total)}.`,
            ],
      marks: 1,
    },
  };
}

function buildSupportCounterMultiply(qNum: number, rng: Rng): BuiltQuestion {
  const groupsCount = rng.int(2, 4);
  const perGroup = rng.int(2, 5);
  const negVal = -perGroup;
  const prod = groupsCount * negVal;
  const groups = Array.from({ length: groupsCount }, (_, i) => ({
    positive: 0,
    negative: perGroup,
    label: `Group ${i + 1}`,
  }));

  return {
    signature: `sup-cnt-mul:${groupsCount}x${negVal}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `The counter diagram shows ${groupsCount} equal groups of ${fmtTerm(negVal)}. Evaluate: ${groupsCount} × ${fmtTerm(negVal)}`,
      visual: {
        type: 'integer-counters',
        groups,
        showZeroPairs: false,
        alt: `${groupsCount} equal groups each containing ${perGroup} negative (-1) counters.`,
      },
      answerLines: 1,
      answer: fmtAns(prod),
      workingSteps: [
        `Repeated addition of ${groupsCount} groups of ${fmtTerm(negVal)} gives ${groupsCount} × ${perGroup} = ${Math.abs(prod)} negative counters.`,
        `A positive integer times a negative integer is negative: ${groupsCount} × ${fmtTerm(negVal)} = ${fmtAns(prod)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportIntegerDivExact(qNum: number, rng: Rng): BuiltQuestion {
  const signPattern = rng.pick(['neg-pos', 'pos-neg', 'neg-neg'] as const);
  const absDivisor = rng.int(2, 9);
  const absQuotient = rng.int(2, 12);
  let divisor: number;
  let quotient: number;

  if (signPattern === 'neg-pos') {
    divisor = absDivisor;
    quotient = -absQuotient;
  } else if (signPattern === 'pos-neg') {
    divisor = -absDivisor;
    quotient = -absQuotient;
  } else {
    divisor = -absDivisor;
    quotient = absQuotient;
  }

  const dividend = divisor * quotient;
  const expr = `${fmtTerm(dividend)} ÷ ${fmtTerm(divisor)}`;

  return {
    signature: `sup-div:${dividend}/${divisor}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Evaluate the integer division: ${expr}`,
      answerLines: 1,
      answer: fmtAns(quotient),
      workingSteps: [
        `Divide the magnitudes: ${Math.abs(dividend)} ÷ ${Math.abs(divisor)} = ${Math.abs(quotient)}.`,
        `${(dividend < 0) === (divisor < 0) ? 'Same signs give a positive quotient' : 'Different signs give a negative quotient'}: ${expr} = ${fmtAns(quotient)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCommutativeAssociative(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.55);
  if (isAdd) {
    const cancel = rng.int(6, 25);
    const middle = rng.int(11, 45) * (rng.bool(0.4) ? -1 : 1);
    const firstNeg = rng.bool(0.5);
    const a = firstNeg ? -cancel : cancel;
    const c = -a;
    const expr = `${fmtTerm(a)} + ${fmtTerm(middle)} + ${fmtTerm(c)}`;
    return {
      signature: `sup-comm-add:${a}:${middle}:${c}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Use the commutative and associative laws as a mental shortcut to evaluate: ${expr}`,
        answerLines: 2,
        answer: fmtAns(middle),
        workingSteps: [
          `Reorder and group opposite integers: (${fmtTerm(a)} + ${fmtTerm(c)}) + ${fmtTerm(middle)}.`,
          `${fmtTerm(a)} + ${fmtTerm(c)} = 0, so 0 + ${fmtTerm(middle)} = ${fmtAns(middle)}.`,
        ],
        marks: 2,
      },
    };
  }

  const pair = rng.pick([
    { x: 2, y: 5, prod: 10 },
    { x: 4, y: 25, prod: 100 },
    { x: 5, y: 20, prod: 100 },
    { x: 8, y: 5, prod: 40 },
    { x: 2, y: 50, prod: 100 },
  ] as const);
  const mid = -rng.int(3, 12);
  const expr = `${pair.x} × ${fmtTerm(mid)} × ${pair.y}`;
  const ans = pair.prod * mid;

  return {
    signature: `sup-comm-mul:${pair.x}:${mid}:${pair.y}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Use the commutative and associative laws to calculate mentally: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Group friendly factors first: (${pair.x} × ${pair.y}) × ${fmtTerm(mid)} = ${pair.prod} × ${fmtTerm(mid)}.`,
        `Multiply: ${pair.prod} × ${fmtTerm(mid)} = ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDistributiveShortcut(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.pick([-6, -5, -4, -3, 3, 4, 5, 6, 7, 8] as const);
  const b = rng.pick([10, 20, 30] as const);
  const c = rng.pick([-4, -3, -2, 2, 3, 4] as const);
  const ans = a * (b + c);
  const opStr = c < 0 ? `${b} − ${Math.abs(c)}` : `${b} + ${c}`;
  const expr = `${fmtTerm(a)} × (${opStr})`;

  return {
    signature: `sup-dist:${a}:${b}:${c}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Apply the distributive law to evaluate: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Distribute ${fmtTerm(a)}: (${fmtTerm(a)} × ${b}) + (${fmtTerm(a)} × ${fmtTerm(c)}) = ${fmtAns(a * b)} + ${fmtTerm(a * c)}.`,
        `Combine to get ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTwoStepBodmas(qNum: number, rng: Rng): BuiltQuestion {
  const pattern = rng.pick(['add-mul', 'sub-mul', 'div-add'] as const);
  if (pattern === 'add-mul') {
    const a = rng.int(5, 24);
    const b = -rng.int(2, 7);
    const c = rng.int(2, 6);
    const ans = a + b * c;
    const expr = `${a} + ${fmtTerm(b)} × ${c}`;
    return {
      signature: `sup-bod-am:${a}:${b}:${c}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Apply BODMAS to evaluate: ${expr}`,
        answerLines: 2,
        answer: fmtAns(ans),
        workingSteps: [
          `Multiply first: ${fmtTerm(b)} × ${c} = ${fmtAns(b * c)}.`,
          `Then add: ${a} + ${fmtTerm(b * c)} = ${fmtAns(ans)}.`,
        ],
        marks: 2,
      },
    };
  }

  if (pattern === 'sub-mul') {
    const a = rng.int(6, 25);
    const b = rng.int(2, 6);
    const c = -rng.int(2, 6);
    const ans = a - b * c;
    const expr = `${a} − ${b} × ${fmtTerm(c)}`;
    return {
      signature: `sup-bod-sm:${a}:${b}:${c}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Apply BODMAS to evaluate: ${expr}`,
        answerLines: 2,
        answer: fmtAns(ans),
        workingSteps: [
          `Multiply first: ${b} × ${fmtTerm(c)} = ${fmtAns(b * c)}.`,
          `Subtracting a negative adds: ${a} − ${fmtTerm(b * c)} = ${a} + ${Math.abs(b * c)} = ${fmtAns(ans)}.`,
        ],
        marks: 2,
      },
    };
  }

  const divisor = rng.int(2, 8);
  const quotient = -rng.int(2, 9);
  const dividend = divisor * quotient;
  const addend = rng.int(4, 18);
  const ans = quotient + addend;
  const expr = `${fmtTerm(dividend)} ÷ ${divisor} + ${addend}`;

  return {
    signature: `sup-bod-da:${dividend}/${divisor}+${addend}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Apply BODMAS to evaluate: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Divide first: ${fmtTerm(dividend)} ÷ ${divisor} = ${fmtAns(quotient)}.`,
        `Then add: ${fmtTerm(quotient)} + ${addend} = ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreFourOpMix(qNum: number, rng: Rng): BuiltQuestion {
  const variant = rng.bool(0.5);
  if (variant) {
    const a = -rng.int(6, 18);
    const b = rng.int(2, 11);
    const c = -rng.int(2, 6);
    const d = rng.int(3, 15);
    const bracketVal = a + b;
    const prod = bracketVal * c;
    const ans = prod - d;
    const expr = `(${fmtTerm(a)} + ${b}) × ${fmtTerm(c)} − ${d}`;
    return {
      signature: `core-mix1:${a}:${b}:${c}:${d}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Apply BODMAS to evaluate: ${expr}`,
        answerLines: 2,
        answer: fmtAns(ans),
        workingSteps: [
          `Brackets first: ${fmtTerm(a)} + ${b} = ${fmtAns(bracketVal)}.`,
          `Multiply: ${fmtTerm(bracketVal)} × ${fmtTerm(c)} = ${fmtAns(prod)}.`,
          `Subtract: ${fmtAns(prod)} − ${d} = ${fmtAns(ans)}.`,
        ],
        marks: 2,
      },
    };
  }

  const a = rng.int(8, 28);
  const b = -rng.int(2, 7);
  const c = rng.int(2, 7);
  const d = rng.int(c + 2, c + 9);
  const bracketVal = c - d;
  const prod = b * bracketVal;
  const ans = a - prod;
  const expr = `${a} − ${fmtTerm(b)} × (${c} − ${d})`;

  return {
    signature: `core-mix2:${a}:${b}:${c}:${d}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Apply BODMAS to evaluate: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Brackets first: ${c} − ${d} = ${fmtAns(bracketVal)}.`,
        `Multiply: ${fmtTerm(b)} × ${fmtTerm(bracketVal)} = ${fmtAns(prod)}.`,
        `Subtract: ${a} − ${fmtTerm(prod)} = ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDivBodmas(qNum: number, rng: Rng): BuiltQuestion {
  const variant = rng.bool(0.5);
  if (variant) {
    const divisor = -rng.int(3, 9);
    const quotient = rng.int(2, 9);
    const dividend = divisor * quotient;
    const m1 = -rng.int(2, 7);
    const m2 = rng.int(2, 6);
    const ans = quotient + m1 * m2;
    const expr = `${fmtTerm(dividend)} ÷ ${fmtTerm(divisor)} + ${fmtTerm(m1)} × ${m2}`;
    return {
      signature: `core-div1:${dividend}/${divisor}:${m1}x${m2}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Apply BODMAS to evaluate: ${expr}`,
        answerLines: 2,
        answer: fmtAns(ans),
        workingSteps: [
          `Division and multiplication first: ${fmtTerm(dividend)} ÷ ${fmtTerm(divisor)} = ${fmtAns(quotient)} and ${fmtTerm(m1)} × ${m2} = ${fmtAns(m1 * m2)}.`,
          `Add results: ${fmtAns(quotient)} + ${fmtTerm(m1 * m2)} = ${fmtAns(ans)}.`,
        ],
        marks: 2,
      },
    };
  }

  const divisor = -rng.int(3, 9);
  const quotient = rng.int(3, 9);
  const totalInBracket = divisor * quotient; // negative
  const part1 = -rng.int(4, Math.abs(totalInBracket) - 3);
  const part2 = totalInBracket - part1; // negative
  const subVal = -rng.int(2, 12);
  const ans = quotient - subVal;
  const expr = `(${fmtTerm(part1)} + ${fmtTerm(part2)}) ÷ ${fmtTerm(divisor)} − ${fmtTerm(subVal)}`;

  return {
    signature: `core-div2:${part1}:${part2}/${divisor}-${subVal}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Apply BODMAS to evaluate: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Brackets first: ${fmtTerm(part1)} + ${fmtTerm(part2)} = ${fmtAns(totalInBracket)}.`,
        `Divide: ${fmtTerm(totalInBracket)} ÷ ${fmtTerm(divisor)} = ${fmtAns(quotient)}.`,
        `Subtract: ${fmtAns(quotient)} − ${fmtTerm(subVal)} = ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDistributiveFactor(qNum: number, rng: Rng): BuiltQuestion {
  const k = rng.pick([-9, -8, -7, -6, -5, 6, 7, 8, 9] as const);
  const sumTarget = rng.pick([20, 30, 40, 50, 100] as const);
  const b = rng.int(6, Math.min(37, sumTarget - 6));
  const c = sumTarget - b;
  const useNegPair = k > 0;
  const t1 = useNegPair ? -b : b;
  const t2 = useNegPair ? -c : c;
  const ans = k * (t1 + t2);
  const expr = `${fmtTerm(k)} × ${fmtTerm(t1)} + ${fmtTerm(k)} × ${fmtTerm(t2)}`;

  return {
    signature: `core-dist:${k}:${t1}:${t2}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Use the distributive law as a mental shortcut to evaluate: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Factor out the common integer ${fmtTerm(k)}: ${fmtTerm(k)} × (${fmtTerm(t1)} + ${fmtTerm(t2)}).`,
        `Simplify inside brackets: ${fmtTerm(t1)} + ${fmtTerm(t2)} = ${fmtAns(t1 + t2)}, then ${fmtTerm(k)} × ${fmtTerm(t1 + t2)} = ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePracticalDive(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const startDepth = -rng.int(4, 14);
  const rate = rng.int(2, 5);
  const mins = rng.int(3, 6);
  const ascend = rng.int(4, 15);
  const finalDepth = startDepth - rate * mins + ascend;

  return {
    signature: `core-dive:${startDepth}:${rate}x${mins}+${ascend}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Near ${island.display}, ${student} observes a marine diver at ${startDepth} m below sea level. The diver descends ${rate} m every minute for ${mins} minutes, then ascends ${ascend} m. What is the diver's final position relative to sea level?`,
      answerLines: 2,
      answer: `${fmtAns(finalDepth)} m`,
      workingSteps: [
        `Write the integer expression: ${fmtTerm(startDepth)} + ${mins} × ${fmtTerm(-rate)} + ${ascend}.`,
        `Multiply first: ${mins} × ${fmtTerm(-rate)} = ${fmtAns(-rate * mins)}.`,
        `Combine: ${fmtTerm(startDepth)} + ${fmtTerm(-rate * mins)} + ${ascend} = ${fmtAns(finalDepth)} m.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePracticalColdStorage(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const startTemp = rng.int(4, 12);
  const dropPerHr = rng.int(3, 6);
  const hours = rng.int(4, 7);
  const finalTemp = startTemp - dropPerHr * hours;

  return {
    signature: `core-cold:${startTemp}-${dropPerHr}x${hours}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `A tuna cold-storage unit in ${island.display} starts at ${startTemp}°C. Its temperature drops by ${dropPerHr}°C every hour for ${hours} hours. Calculate the final temperature.`,
      answerLines: 2,
      answer: `${fmtAns(finalTemp)}°C`,
      workingSteps: [
        `Total temperature change: ${hours} × ${fmtTerm(-dropPerHr)} = ${fmtAns(-dropPerHr * hours)}°C.`,
        `Final temperature: ${startTemp} + ${fmtTerm(-dropPerHr * hours)} = ${fmtAns(finalTemp)}°C.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMissingInteger(qNum: number, rng: Rng): BuiltQuestion {
  const isMul = rng.bool(0.55);
  if (isMul) {
    const x = rng.int(2, 9) * (rng.bool(0.5) ? -1 : 1);
    const mult = -rng.int(3, 8);
    const add = rng.int(4, 15);
    const rhs = x * mult + add;
    return {
      signature: `core-miss-m:${x}x${mult}+${add}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Find the missing integer to make the equation true: ___ × ${fmtTerm(mult)} + ${add} = ${fmtAns(rhs)}`,
        answerLines: 2,
        answer: fmtAns(x),
        workingSteps: [
          `Subtract ${add} from both sides: ___ × ${fmtTerm(mult)} = ${fmtAns(rhs)} − ${add} = ${fmtAns(rhs - add)}.`,
          `Divide by ${fmtTerm(mult)}: ${fmtTerm(rhs - add)} ÷ ${fmtTerm(mult)} = ${fmtAns(x)}.`,
        ],
        marks: 2,
      },
    };
  }

  const x = -rng.int(3, 9);
  const q = rng.int(3, 9) * (rng.bool(0.5) ? -1 : 1);
  const dividend = x * q;
  const sub = rng.int(2, 10);
  const rhs = q - sub;

  return {
    signature: `core-miss-d:${dividend}/${x}-${sub}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Find the missing integer to make the equation true: ${fmtTerm(dividend)} ÷ ___ − ${sub} = ${fmtAns(rhs)}`,
      answerLines: 2,
      answer: fmtAns(x),
      workingSteps: [
        `Add ${sub} to both sides: ${fmtTerm(dividend)} ÷ ___ = ${fmtAns(rhs)} + ${sub} = ${fmtAns(q)}.`,
        `Divide ${fmtTerm(dividend)} by ${fmtTerm(q)}: ${fmtTerm(dividend)} ÷ ${fmtTerm(q)} = ${fmtAns(x)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeNestedBodmas(qNum: number, rng: Rng): BuiltQuestion {
  const outer = rng.int(10, 32);
  const m = -rng.int(2, 5);
  const p = rng.int(3, 9);
  const q = rng.int(p + 3, p + 9);
  const divisor = rng.int(2, 6);
  const quot = -rng.int(2, 7);
  const dividend = divisor * quot;

  const innerParen = p - q; // negative
  const prod = m * innerParen; // positive
  const bracketSum = prod + quot;
  const ans = outer - bracketSum;
  const expr = `${outer} − [${fmtTerm(m)} × (${p} − ${q}) + ${fmtTerm(dividend)} ÷ ${divisor}]`;

  return {
    signature: `chal-nest:${outer}:${m}:${p}-${q}:${dividend}/${divisor}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Apply BODMAS with nested brackets to evaluate: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Inner parentheses: ${p} − ${q} = ${fmtAns(innerParen)}.`,
        `Inside square brackets: ${fmtTerm(m)} × ${fmtTerm(innerParen)} = ${fmtAns(prod)} and ${fmtTerm(dividend)} ÷ ${divisor} = ${fmtAns(quot)}, so [${fmtAns(prod)} + ${fmtTerm(quot)}] = ${fmtAns(bracketSum)}.`,
        `Final subtraction: ${outer} − ${fmtTerm(bracketSum)} = ${fmtAns(ans)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeInsertBrackets(qNum: number, rng: Rng): BuiltQuestion {
  // Construct `(a − b) × c + d = target` where unbracketed `a − b × c + d !== target`
  const variant = rng.bool(0.5);
  if (variant) {
    const a = rng.int(8, 20);
    const b = rng.int(2, 7);
    const c = -rng.int(2, 6);
    const d = rng.int(3, 14);
    const target = (a - b) * c + d;
    const unbracketed = a - b * c + d;
    const rawExpr = `${a} − ${b} × ${fmtTerm(c)} + ${d}`;
    const bracketedExpr = `(${a} − ${b}) × ${fmtTerm(c)} + ${d}`;

    return {
      signature: `chal-ins1:${a}:${b}:${c}:${d}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Insert one pair of brackets to make the integer equation true: ${rawExpr} = ${fmtAns(target)}`,
        answerLines: 2,
        answer: `${bracketedExpr} = ${fmtAns(target)}`,
        workingSteps: [
          `Without brackets, ${rawExpr} = ${fmtAns(unbracketed)}, which does not equal ${fmtAns(target)}.`,
          `Placing brackets around (${a} − ${b}) gives ${a - b} × ${fmtTerm(c)} + ${d} = ${fmtAns((a - b) * c)} + ${d} = ${fmtAns(target)}.`,
        ],
        marks: 2,
      },
    };
  }

  // Construct `(a + b) ÷ c − d = target` with exact division for BOTH unbracketed & bracketed!
  const c = -rng.int(2, 6);
  const q1 = rng.int(2, 6);
  const q2 = -rng.int(2, 6);
  const a = Math.abs(c) * q1; // positive multiple of |c|
  const b = Math.abs(c) * q2; // negative multiple of |c|
  const d = rng.int(2, 10);
  const target = (a + b) / c - d;
  const unbracketed = a + b / c - d;
  const rawExpr = `${a} + ${fmtTerm(b)} ÷ ${fmtTerm(c)} − ${d}`;
  const bracketedExpr = `(${a} + ${fmtTerm(b)}) ÷ ${fmtTerm(c)} − ${d}`;

  return {
    signature: `chal-ins2:${a}:${b}/${c}:${d}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Insert one pair of brackets to make the integer equation true: ${rawExpr} = ${fmtAns(target)}`,
      answerLines: 2,
      answer: `${bracketedExpr} = ${fmtAns(target)}`,
      workingSteps: [
        `Without brackets, ${rawExpr} = ${fmtAns(unbracketed)}.`,
        `With brackets: (${a} + ${fmtTerm(b)}) ÷ ${fmtTerm(c)} − ${d} = ${fmtTerm(a + b)} ÷ ${fmtTerm(c)} − ${d} = ${fmtAns((a + b) / c)} − ${d} = ${fmtAns(target)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeAssociativeDistributiveLarge(qNum: number, rng: Rng): BuiltQuestion {
  const isAssoc = rng.bool(0.5);
  if (isAssoc) {
    const pair = rng.pick([
      { x: -25, y: -4, prod: 100 },
      { x: -50, y: -2, prod: 100 },
      { x: -20, y: -5, prod: 100 },
      { x: -125, y: -8, prod: 1000 },
    ] as const);
    const mid = rng.int(11, 29);
    const offset = -rng.int(2, 9) * 50;
    const ans = pair.prod * mid + offset;
    const expr = `${fmtTerm(pair.x)} × ${mid} × ${fmtTerm(pair.y)} + ${fmtTerm(offset)}`;
    return {
      signature: `chal-assoc:${pair.x}:${mid}:${pair.y}:${offset}`,
      question: {
        id: `nao609-q${qNum}`,
        number: qNum,
        prompt: `Use commutative and associative shortcuts to evaluate: ${expr}`,
        answerLines: 2,
        answer: fmtAns(ans),
        workingSteps: [
          `Pair ${fmtTerm(pair.x)} × ${fmtTerm(pair.y)} = ${pair.prod}.`,
          `Multiply by ${mid}: ${pair.prod} × ${mid} = ${pair.prod * mid}, then add ${fmtTerm(offset)} = ${fmtAns(ans)}.`,
        ],
        marks: 2,
      },
    };
  }

  const k = -rng.int(11, 19);
  const b = rng.int(32, 68);
  const c = 100 - b;
  const ans = k * 100;
  const expr = `${fmtTerm(k)} × ${b} + ${fmtTerm(k)} × ${c}`;

  return {
    signature: `chal-dist100:${k}:${b}:${c}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `Use the distributive law to evaluate mentally: ${expr}`,
      answerLines: 2,
      answer: fmtAns(ans),
      workingSteps: [
        `Factor out ${fmtTerm(k)}: ${fmtTerm(k)} × (${b} + ${c}) = ${fmtTerm(k)} × 100.`,
        `Multiply: ${fmtTerm(k)} × 100 = ${fmtAns(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepDiveTemp(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const hours = rng.int(4, 8);
  const rate = -rng.int(2, 6);
  const startTemp = rng.int(6, 18);
  const endTemp = startTemp + hours * rate;

  return {
    signature: `chal-rate:${startTemp}:${endTemp}:${hours}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `At a fish-processing plant in ${island.display}, a chiller cools evenly from ${startTemp}°C to ${endTemp}°C over ${hours} hours. What is the integer change in temperature per hour?`,
      answerLines: 2,
      answer: `${fmtAns(rate)}°C per hour`,
      workingSteps: [
        `Find total temperature change: ${fmtTerm(endTemp)} − ${startTemp} = ${fmtAns(endTemp - startTemp)}°C.`,
        `Divide equally by ${hours} hours: ${fmtTerm(endTemp - startTemp)} ÷ ${hours} = ${fmtAns(rate)}°C per hour.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeGameScore(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const correctPts = rng.int(4, 6);
  const wrongPts = -rng.int(2, 4);
  const penaltyPts = -rng.int(2, 5);
  const correctCnt = rng.int(5, 10);
  const wrongCnt = rng.int(3, 8);
  const penaltyCnt = rng.int(1, 3);
  const total = correctCnt * correctPts + wrongCnt * wrongPts + penaltyCnt * penaltyPts;

  return {
    signature: `chal-game:${correctCnt}x${correctPts}:${wrongCnt}x${wrongPts}:${penaltyCnt}x${penaltyPts}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `In a Grade 6 maths quiz game, players earn +${correctPts} points for each correct answer, ${wrongPts} points for each wrong answer, and ${penaltyPts} points for each time-out penalty. ${student} gets ${correctCnt} correct, ${wrongCnt} wrong, and ${penaltyCnt} ${penaltyCnt === 1 ? 'penalty' : 'penalties'}. Write an integer expression and find ${student}'s final score.`,
      answerLines: 2,
      answer: `${fmtAns(total)} points`,
      workingSteps: [
        `Expression: ${correctCnt} × ${correctPts} + ${wrongCnt} × ${fmtTerm(wrongPts)} + ${penaltyCnt} × ${fmtTerm(penaltyPts)}.`,
        `Evaluate products: ${correctCnt * correctPts} + ${fmtTerm(wrongCnt * wrongPts)} + ${fmtTerm(penaltyCnt * penaltyPts)} = ${fmtAns(total)} points.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeStoryAndEval(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const start = -rng.int(8, 18);
  const dives = rng.int(2, 4);
  const eachDive = -rng.int(3, 6);
  const rise = rng.int(6, 16);
  const finalPos = start + dives * eachDive + rise;

  return {
    signature: `chal-story:${start}:${dives}x${eachDive}+${rise}`,
    question: {
      id: `nao609-q${qNum}`,
      number: qNum,
      prompt: `${student} writes an integer story for a coral survey off ${island.display}: "An underwater drone starts at ${start} m, makes ${dives} equal downward drops of ${Math.abs(eachDive)} m each, and then rises ${rise} m." Write a matching BODMAS expression and find the drone's final depth.`,
      answerLines: 2,
      answer: `${fmtAns(finalPos)} m`,
      workingSteps: [
        `Matching expression: ${fmtTerm(start)} + ${dives} × ${fmtTerm(eachDive)} + ${rise}.`,
        `Multiply first: ${dives} × ${fmtTerm(eachDive)} = ${fmtAns(dives * eachDive)}, then ${fmtTerm(start)} + ${fmtTerm(dives * eachDive)} + ${rise} = ${fmtAns(finalPos)} m.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportCounterAddSub,
    buildSupportCounterMultiply,
    buildSupportIntegerDivExact,
    buildSupportCommutativeAssociative,
    buildSupportDistributiveShortcut,
    buildSupportTwoStepBodmas,
  ],
  core: [
    buildCoreFourOpMix,
    buildCoreDivBodmas,
    buildCoreDistributiveFactor,
    buildCorePracticalDive,
    buildCorePracticalColdStorage,
    buildCoreMissingInteger,
  ],
  challenge: [
    buildChallengeNestedBodmas,
    buildChallengeInsertBrackets,
    buildChallengeAssociativeDistributiveLarge,
    buildChallengeMultiStepDiveTemp,
    buildChallengeGameScore,
    buildChallengeStoryAndEval,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use integer counters, number laws, and BODMAS to add, subtract, multiply, and divide positive and negative integers.',
  core:
    'Apply BODMAS, the distributive law, and exact integer operations to evaluate expressions and solve Maldivian practical problems.',
  challenge:
    'Solve multi-step integer problems with nested brackets, insert brackets to reach target values, and justify your mental shortcuts.',
};

export const nao609Generator: GeneratorModule = {
  outcomeCode: 'NAO609',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 35; attempt++) {
        const candidate = builder(i + 1, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.question.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
            if (
              !seenSignatures.has(candidate.signature) &&
              !seenPrompts.has(candidate.question.prompt)
            ) {
              chosen = candidate;
              break;
            }
          }
          if (chosen) break;
        }
      }

      if (!chosen) {
        chosen = builder(i + 1, rng);
      }

      seenSignatures.add(chosen.signature);
      seenPrompts.add(chosen.question.prompt);
      questions.push(chosen.question);
    }

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: INSTRUCTIONS_BY_TIER[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Explain why (−4) × (−5) gives a positive integer, while 4 × (−5) gives a negative integer.',
        'How can the commutative, associative, or distributive law save time when calculating with negative integers?',
        'Create your own short Maldivian story (about diving or cold-storage temperatures) that matches (−12) + 3 × (−4).',
      ],
    };
  },
};
