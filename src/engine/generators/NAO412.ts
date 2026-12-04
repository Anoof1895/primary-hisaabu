import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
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
 * NAO412 (Grade 4 — Four operations (O)):
 * "Apply the relationships of odd or even number pairs established to check the
 * accuracy of calculations and use estimation and rounding to check the
 * reasonableness of answers to calculations."
 *
 * Covers odd/even parity rules for sums, differences, and products;
 * rounding-based estimation (NIE p. 32 style, e.g. `352 + 231 ≈ 350 + 230 = 580`);
 * MVR market basket estimation; and Challenge error-spotting using parity
 * and estimation bounds.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const MARKET_ITEMS = [
  'tuna fillets',
  'fresh mangoes',
  'rice bag',
  'coconut oil bottle',
  'kurumba bunch',
  'spice pack',
  'breadfruit',
  'flour sack',
] as const;

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export function parityOf(n: number): 'Even' | 'Odd' {
  return Math.abs(n) % 2 === 0 ? 'Even' : 'Odd';
}

export function roundToNearest(n: number, place: 10 | 100 | 1000): number {
  return Math.round(n / place) * place;
}

function makeWithParity(
  rng: Rng,
  min: number,
  max: number,
  wantEven: boolean,
): number {
  let v = rng.int(min, max);
  if ((v % 2 === 0) !== wantEven) {
    v = v + 1 <= max ? v + 1 : v - 1;
  }
  return v;
}

function makeNonRound(
  rng: Rng,
  min: number,
  max: number,
  place: 10 | 100,
): number {
  for (let i = 0; i < 20; i++) {
    const v = rng.int(min, max);
    if (v % place !== 0) return v;
  }
  return min + 3;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportParitySum(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.pick(['ee', 'oo', 'eo', 'oe'] as const);
  const a = makeWithParity(rng, 24, 398, mode[0] === 'e');
  const b = makeWithParity(rng, 21, 397, mode[1] === 'e');
  const pa = parityOf(a);
  const pb = parityOf(b);
  const resultParity = parityOf(a + b);

  return {
    signature: `sup-par-sum:${a}+${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Without calculating the exact sum, predict whether ${a} + ${b} will be Even or Odd.`,
      answerLines: 1,
      answer: resultParity,
      workingSteps: [
        `${a} is ${pa.toLowerCase()} and ${b} is ${pb.toLowerCase()}.`,
        `Rule: ${pa.toLowerCase()} + ${pb.toLowerCase()} = ${resultParity.toLowerCase()}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportParityDiff(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.pick(['ee', 'oo', 'eo', 'oe'] as const);
  const b = makeWithParity(rng, 24, 240, mode[1] === 'e');
  const a = makeWithParity(rng, b + 35, 598, mode[0] === 'e');
  const pa = parityOf(a);
  const pb = parityOf(b);
  const resultParity = parityOf(a - b);

  return {
    signature: `sup-par-diff:${a}-${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Without subtracting, predict whether ${a} − ${b} will be Even or Odd.`,
      answerLines: 1,
      answer: resultParity,
      workingSteps: [
        `${a} is ${pa.toLowerCase()} and ${b} is ${pb.toLowerCase()}.`,
        `Rule: ${pa.toLowerCase()} − ${pb.toLowerCase()} = ${resultParity.toLowerCase()}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRoundEstimate10(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.6);
  if (isAdd) {
    const a = makeNonRound(rng, 112, 488, 10);
    const b = makeNonRound(rng, 112, 488, 10);
    const ra = roundToNearest(a, 10);
    const rb = roundToNearest(b, 10);
    const est = ra + rb;

    return {
      signature: `sup-est10-add:${a}+${b}`,
      question: {
        id: `nao412-q${qNum}`,
        number: qNum,
        prompt: `Round each number to the nearest 10 to estimate: ${a} + ${b}`,
        answerLines: 1,
        answer: fmt(est),
        workingSteps: [
          `Round to the nearest 10: ${a} ≈ ${ra} and ${b} ≈ ${rb}.`,
          `Estimate: ${ra} + ${rb} = ${fmt(est)}.`,
        ],
        marks: 1,
      },
    };
  }

  const b = makeNonRound(rng, 112, 348, 10);
  const a = makeNonRound(rng, b + 125, 788, 10);
  const ra = roundToNearest(a, 10);
  const rb = roundToNearest(b, 10);
  const est = ra - rb;

  return {
    signature: `sup-est10-sub:${a}-${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Round each number to the nearest 10 to estimate: ${a} − ${b}`,
      answerLines: 1,
      answer: fmt(est),
      workingSteps: [
        `Round to the nearest 10: ${a} ≈ ${ra} and ${b} ≈ ${rb}.`,
        `Estimate: ${ra} − ${rb} = ${fmt(est)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRoundNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const base = rng.int(1, 8) * 100;
  const offset = rng.pick([14, 23, 37, 42, 58, 64, 76, 83] as const);
  const val = base + offset;
  const rounded = roundToNearest(val, 100);

  return {
    signature: `sup-nl-round:${val}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Use the number line to round ${val} to the nearest 100.`,
      visual: {
        type: 'number-line',
        min: base,
        max: base + 100,
        step: 10,
        markers: [{ value: val, label: String(val) }],
        alt: `Number line from ${base} to ${base + 100} in steps of 10 with a marker at ${val}.`,
      },
      answerLines: 1,
      answer: fmt(rounded),
      workingSteps: [
        `${val} lies between ${base} and ${base + 100} (midpoint ${base + 50}).`,
        `${val} is closer to ${rounded}, so it rounds to ${rounded}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportParityProduct(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.pick(['ee', 'oo', 'eo', 'oe'] as const);
  const a = makeWithParity(rng, 11, 49, mode[0] === 'e');
  const b = makeWithParity(rng, 3, 9, mode[1] === 'e');
  const pa = parityOf(a);
  const pb = parityOf(b);
  const resultParity = parityOf(a * b);

  return {
    signature: `sup-par-mul:${a}x${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Without multiplying, predict whether ${a} × ${b} will be Even or Odd.`,
      answerLines: 1,
      answer: resultParity,
      workingSteps: [
        `${a} is ${pa.toLowerCase()} and ${b} is ${pb.toLowerCase()}.`,
        `Rule: ${pa.toLowerCase()} × ${pb.toLowerCase()} = ${resultParity.toLowerCase()}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMvrEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const [item1, item2] = rng.shuffle(MARKET_ITEMS).slice(0, 2);
  const p1 = makeNonRound(rng, 22, 98, 10);
  const p2 = makeNonRound(rng, 22, 98, 10);
  const r1 = roundToNearest(p1, 10);
  const r2 = roundToNearest(p2, 10);
  const est = r1 + r2;

  return {
    signature: `sup-mvr-est:${p1}+${p2}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `At the market in ${island.display}, ${student} picks ${item1} (${formatMvr(p1)}) and ${item2} (${formatMvr(p2)}). Round each price to the nearest MVR 10 to estimate the total.`,
      answerLines: 2,
      answer: formatMvr(est),
      workingSteps: [
        `Round to nearest MVR 10: ${p1} ≈ ${r1} and ${p2} ≈ ${r2}.`,
        `Estimated total: ${r1} + ${r2} = ${formatMvr(est)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreParityRuleCheck(qNum: number, rng: Rng): BuiltQuestion {
  const op = rng.pick(['+', '−', '×'] as const);
  const mode = rng.pick(['ee', 'oo', 'eo', 'oe'] as const);
  let a: number;
  let b: number;
  let exact: number;

  if (op === '×') {
    a = makeWithParity(rng, 105, 495, mode[0] === 'e');
    b = makeWithParity(rng, 12, 49, mode[1] === 'e');
    exact = a * b;
  } else if (op === '−') {
    b = makeWithParity(rng, 215, 1850, mode[1] === 'e');
    a = makeWithParity(rng, b + 310, 4985, mode[0] === 'e');
    exact = a - b;
  } else {
    a = makeWithParity(rng, 425, 3895, mode[0] === 'e');
    b = makeWithParity(rng, 315, 2985, mode[1] === 'e');
    exact = a + b;
  }

  const pa = parityOf(a);
  const pb = parityOf(b);
  const resParity = parityOf(exact);

  return {
    signature: `core-par:${a}${op}${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Will ${fmt(a)} ${op} ${fmt(b)} be Even or Odd? State the odd/even rule you used.`,
      answerLines: 1,
      answer: resParity,
      workingSteps: [
        `${fmt(a)} is ${pa.toLowerCase()} and ${fmt(b)} is ${pb.toLowerCase()}.`,
        `Rule: ${pa.toLowerCase()} ${op} ${pb.toLowerCase()} = ${resParity.toLowerCase()}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreEstimateNearest100(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.55);
  if (isAdd) {
    const a = makeNonRound(rng, 1215, 4885, 100);
    const b = makeNonRound(rng, 1115, 3885, 100);
    const ra = roundToNearest(a, 100);
    const rb = roundToNearest(b, 100);
    const est = ra + rb;

    return {
      signature: `core-est100-add:${a}+${b}`,
      question: {
        id: `nao412-q${qNum}`,
        number: qNum,
        prompt: `Round both numbers to the nearest 100 to estimate: ${fmt(a)} + ${fmt(b)}`,
        answerLines: 1,
        answer: fmt(est),
        workingSteps: [
          `Round to nearest 100: ${fmt(a)} ≈ ${fmt(ra)} and ${fmt(b)} ≈ ${fmt(rb)}.`,
          `Estimate: ${fmt(ra)} + ${fmt(rb)} = ${fmt(est)}.`,
        ],
        marks: 1,
      },
    };
  }

  const b = makeNonRound(rng, 1115, 2985, 100);
  const a = makeNonRound(rng, b + 1250, 7885, 100);
  const ra = roundToNearest(a, 100);
  const rb = roundToNearest(b, 100);
  const est = ra - rb;

  return {
    signature: `core-est100-sub:${a}-${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Round both numbers to the nearest 100 to estimate: ${fmt(a)} − ${fmt(b)}`,
      answerLines: 1,
      answer: fmt(est),
      workingSteps: [
        `Round to nearest 100: ${fmt(a)} ≈ ${fmt(ra)} and ${fmt(b)} ≈ ${fmt(rb)}.`,
        `Estimate: ${fmt(ra)} − ${fmt(rb)} = ${fmt(est)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreEstimateNIEStyle(qNum: number, rng: Rng): BuiltQuestion {
  const a = makeNonRound(rng, 212, 788, 10);
  const b = makeNonRound(rng, 112, 688, 10);
  const ra = roundToNearest(a, 10);
  const rb = roundToNearest(b, 10);
  const est = ra + rb;

  return {
    signature: `core-nie:${a}+${b}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Estimate ${a} + ${b} by rounding each number to the nearest 10 (e.g. 352 + 231 ≈ 350 + 230).`,
      answerLines: 1,
      answer: fmt(est),
      workingSteps: [
        `${a} rounds to ${ra}, and ${b} rounds to ${rb}.`,
        `${a} + ${b} ≈ ${ra} + ${rb} = ${fmt(est)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreEstimateProduct(qNum: number, rng: Rng): BuiltQuestion {
  const factorA = makeNonRound(rng, 185, 785, 100);
  const factorB = rng.int(3, 9);
  const roundedA = roundToNearest(factorA, 100);
  const est = roundedA * factorB;

  return {
    signature: `core-est-mul:${factorA}x${factorB}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Round ${factorA} to the nearest 100 to estimate the product: ${factorA} × ${factorB}`,
      answerLines: 1,
      answer: fmt(est),
      workingSteps: [
        `Round ${factorA} to the nearest 100: ${roundedA}.`,
        `Estimated product: ${roundedA} × ${factorB} = ${fmt(est)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreParityVerifyClaim(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const isWrong = rng.bool(0.65);
  const op = rng.pick(['+', '×'] as const);
  const a = rng.int(125, 685);
  const b = op === '+' ? rng.int(115, 585) : rng.int(3, 9);
  const exact = op === '+' ? a + b : a * b;
  const claimed = isWrong ? exact + 1 : exact;
  const expectedParity = parityOf(exact);
  const claimedParity = parityOf(claimed);

  return {
    signature: `core-claim:${a}${op}${b}:${claimed}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote ${a} ${op} ${b} = ${fmt(claimed)}. Using ONLY odd/even rules, could this answer be reasonable, or is it definitely wrong?`,
      answerLines: 2,
      answer: isWrong ? 'Definitely wrong' : 'Could be correct',
      workingSteps: [
        `${a} (${parityOf(a).toLowerCase()}) ${op} ${b} (${parityOf(b).toLowerCase()}) must be ${expectedParity.toLowerCase()}.`,
        `${fmt(claimed)} is ${claimedParity.toLowerCase()}, so the answer ${isWrong ? 'is definitely wrong' : 'matches the expected parity'}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrMarketBasket(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const [i1, i2, i3] = rng.shuffle(MARKET_ITEMS).slice(0, 3);
  const p1 = makeNonRound(rng, 115, 385, 10);
  const p2 = makeNonRound(rng, 85, 285, 10);
  const p3 = makeNonRound(rng, 45, 195, 10);
  const r1 = roundToNearest(p1, 10);
  const r2 = roundToNearest(p2, 10);
  const r3 = roundToNearest(p3, 10);
  const est = r1 + r2 + r3;

  return {
    signature: `core-mvr:${p1}+${p2}+${p3}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} buys ${i1} (${formatMvr(p1)}), ${i2} (${formatMvr(p2)}), and ${i3} (${formatMvr(p3)}). Round each price to the nearest MVR 10 to estimate the total bill.`,
      answerLines: 2,
      answer: formatMvr(est),
      workingSteps: [
        `Rounded prices: MVR ${r1}, MVR ${r2}, and MVR ${r3}.`,
        `Estimated bill: ${r1} + ${r2} + ${r3} = ${formatMvr(est)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (error-spotting via parity & estimation bounds)
// ---------------------------------------------------------------------------

function buildChallengeSpotErrorParity(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const op = rng.pick(['+', '−', '×'] as const);
  let a: number;
  let b: number;
  let exact: number;

  if (op === '×') {
    a = makeWithParity(rng, 131, 499, false);
    b = makeWithParity(rng, 13, 39, false);
    exact = a * b; // odd × odd = odd
  } else if (op === '−') {
    b = makeWithParity(rng, 1121, 2499, false);
    a = makeWithParity(rng, b + 1200, 6899, false);
    exact = a - b; // odd − odd = even
  } else {
    a = makeWithParity(rng, 1231, 4899, false);
    b = makeWithParity(rng, 1141, 3799, false);
    exact = a + b; // odd + odd = even
  }

  // Corrupt by ±1 so estimation is close, ONLY parity catches it!
  const wrongAnswer = exact + (rng.bool(0.5) ? 1 : -1);
  const expectedParity = parityOf(exact);

  return {
    signature: `chal-spot-par:${a}${op}${b}:${wrongAnswer}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `${student} calculated ${fmt(a)} ${op} ${fmt(b)} = ${fmt(wrongAnswer)}. Without working out the full answer, prove using parity rules why this must be wrong.`,
      answerLines: 2,
      answer: `Wrong — answer must be ${expectedParity} (exact: ${fmt(exact)})`,
      workingSteps: [
        `${fmt(a)} is ${parityOf(a).toLowerCase()} and ${fmt(b)} is ${parityOf(b).toLowerCase()}, so ${fmt(a)} ${op} ${fmt(b)} must be ${expectedParity.toLowerCase()}.`,
        `${fmt(wrongAnswer)} is ${parityOf(wrongAnswer).toLowerCase()}, which is impossible.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSpotErrorEstimate(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const a = makeNonRound(rng, 2150, 4850, 100);
  const b = makeNonRound(rng, 1450, 3250, 100);
  const exact = a + b;
  const ra = roundToNearest(a, 100);
  const rb = roundToNearest(b, 100);
  const est = ra + rb;
  // Same parity as exact, but off by 1,000 or 2,000 so estimation catches it!
  const shift = rng.pick([-1000, -2000, 1000, 2000] as const);
  const wrongAnswer = exact + shift;
  const direction = shift < 0 ? 'too low' : 'too high';

  return {
    signature: `chal-spot-est:${a}+${b}:${wrongAnswer}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote ${fmt(a)} + ${fmt(b)} = ${fmt(wrongAnswer)}. Use rounding to the nearest 100 to show why this answer is unreasonable.`,
      answerLines: 2,
      answer: `Unreasonable (${direction}); estimate ≈ ${fmt(est)}`,
      workingSteps: [
        `Round to nearest 100: ${fmt(a)} ≈ ${fmt(ra)} and ${fmt(b)} ≈ ${fmt(rb)}.`,
        `Estimate: ${fmt(ra)} + ${fmt(rb)} = ${fmt(est)}, so ${fmt(wrongAnswer)} is far ${direction}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiTermParity(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(121, 598);
  const b = rng.int(111, 498);
  const c = rng.int(105, 398);
  const useMult = rng.bool(0.5);

  if (useMult) {
    const val = a * b + c;
    const res = parityOf(val);
    return {
      signature: `chal-3par-mul:${a}x${b}+${c}`,
      question: {
        id: `nao412-q${qNum}`,
        number: qNum,
        prompt: `Predict whether (${a} × ${b}) + ${c} is Even or Odd without calculating. Explain your steps.`,
        answerLines: 1,
        answer: res,
        workingSteps: [
          `${a} (${parityOf(a).toLowerCase()}) × ${b} (${parityOf(b).toLowerCase()}) = ${parityOf(a * b).toLowerCase()}.`,
          `${parityOf(a * b).toLowerCase()} + ${c} (${parityOf(c).toLowerCase()}) = ${res.toLowerCase()}.`,
        ],
        marks: 2,
      },
    };
  }

  const val = a + b + c;
  const res = parityOf(val);
  return {
    signature: `chal-3par-add:${a}+${b}+${c}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `Predict whether ${a} + ${b} + ${c} is Even or Odd without adding. Show your parity reasoning.`,
      answerLines: 1,
      answer: res,
      workingSteps: [
        `Parities: ${parityOf(a).toLowerCase()} + ${parityOf(b).toLowerCase()} = ${parityOf(a + b).toLowerCase()}.`,
        `${parityOf(a + b).toLowerCase()} + ${parityOf(c).toLowerCase()} = ${res.toLowerCase()}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBudgetBounds(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const isEnough = rng.bool(0.5);
  const budget = 1000;

  let p1: number;
  let p2: number;
  let p3: number;
  if (isEnough) {
    // Round-up overestimate <= 900 < 1000 so definitely enough
    p1 = rng.int(212, 288);
    p2 = rng.int(212, 288);
    p3 = rng.int(212, 288);
  } else {
    // Round-down underestimate >= 1100 > 1000 so definitely NOT enough
    p1 = rng.int(412, 488);
    p2 = rng.int(355, 395);
    p3 = rng.int(355, 395);
  }

  const upBound =
    Math.ceil(p1 / 100) * 100 +
    Math.ceil(p2 / 100) * 100 +
    Math.ceil(p3 / 100) * 100;
  const downBound =
    Math.floor(p1 / 100) * 100 +
    Math.floor(p2 / 100) * 100 +
    Math.floor(p3 / 100) * 100;

  return {
    signature: `chal-budget:${p1}:${p2}:${p3}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${formatMvr(budget)} in ${island.display} to buy three items priced at MVR ${p1}, MVR ${p2}, and MVR ${p3}. Use estimation bounds (without exact addition) to decide if MVR 1,000 is enough.`,
      answerLines: 2,
      answer: isEnough ? 'Yes, enough' : 'No, not enough',
      workingSteps: isEnough
        ? [
            `Round each price UP to the next hundred: upper bound = MVR ${fmt(upBound)}.`,
            `Since MVR ${fmt(upBound)} ≤ MVR 1,000, the budget is definitely enough.`,
          ]
        : [
            `Round each price DOWN to the hundred below: lower bound = MVR ${fmt(downBound)}.`,
            `Since MVR ${fmt(downBound)} > MVR 1,000, the budget is definitely not enough.`,
          ],
      marks: 2,
    },
  };
}

function buildChallengeBothChecks(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const a = makeWithParity(rng, 215, 485, true);
  const b = makeWithParity(rng, 4, 8, true);
  const exact = a * b; // even × even = even
  const est = roundToNearest(a, 100) * b;
  // Wrong by both parity (odd) AND magnitude (off by ~500)
  const wrong = exact + 501;

  return {
    signature: `chal-both:${a}x${b}:${wrong}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote ${a} × ${b} = ${fmt(wrong)}. Give TWO reasons why this answer is wrong: one using parity and one using rounding.`,
      answerLines: 2,
      answer: `Must be Even and close to ${fmt(est)} (exact: ${fmt(exact)})`,
      workingSteps: [
        `Parity check: even × even must be even, but ${fmt(wrong)} is odd.`,
        `Estimation check: ${roundToNearest(a, 100)} × ${b} = ${fmt(est)}, so ${fmt(wrong)} is much too high.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRoundingBounds(qNum: number, rng: Rng): BuiltQuestion {
  const target = rng.int(3, 9) * 100;
  const askSmallest = rng.bool(0.5);
  const ans = askSmallest ? target - 50 : target + 49;

  return {
    signature: `chal-rbound:${target}:${askSmallest ? 'min' : 'max'}`,
    question: {
      id: `nao412-q${qNum}`,
      number: qNum,
      prompt: `What is the ${askSmallest ? 'smallest' : 'largest'} whole number that rounds to ${target} when rounded to the nearest 100?`,
      answerLines: 1,
      answer: fmt(ans),
      workingSteps: [
        `Numbers from ${target - 50} to ${target + 49} round to ${target} (nearest 100).`,
        `The ${askSmallest ? 'smallest' : 'largest'} such whole number is ${ans}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportParitySum,
    buildSupportRoundEstimate10,
    buildSupportParityDiff,
    buildSupportRoundNumberLine,
    buildSupportParityProduct,
    buildSupportMvrEstimate,
  ],
  core: [
    buildCoreParityRuleCheck,
    buildCoreEstimateNIEStyle,
    buildCoreEstimateNearest100,
    buildCoreEstimateProduct,
    buildCoreParityVerifyClaim,
    buildCoreMvrMarketBasket,
  ],
  challenge: [
    buildChallengeSpotErrorParity,
    buildChallengeSpotErrorEstimate,
    buildChallengeMultiTermParity,
    buildChallengeBudgetBounds,
    buildChallengeBothChecks,
    buildChallengeRoundingBounds,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use odd/even rules to predict answers without calculating, and round numbers to the nearest 10 or 100 to estimate.',
  core:
    'Apply odd/even parity rules and rounding to the nearest 10 or 100 to estimate and check multi-digit calculations.',
  challenge:
    'Spot calculation errors using odd/even parity and estimation bounds. Explain your reasoning concisely.',
};

export const nao412Generator: GeneratorModule = {
  outcomeCode: 'NAO412',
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

      for (let attempt = 0; attempt < 30; attempt++) {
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
          const candidate = fallbackBuilder(i + 1, rng);
          if (
            !seenSignatures.has(candidate.signature) &&
            !seenPrompts.has(candidate.question.prompt)
          ) {
            chosen = candidate;
            break;
          }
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
        'Can odd/even rules catch every calculation mistake? Explain why we also need rounding estimation.',
        'When shopping in MVR, why is rounding prices UP sometimes safer than rounding to the nearest 10?',
        'State all three odd/even rules for multiplication and test each one with your own example.',
      ],
    };
  },
};
