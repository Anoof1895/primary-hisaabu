import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
import { formatScaledDecimal } from '../fractions';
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
 * NAF420 (Grade 4 — Fractions and decimals (F), NIE p. 36–37):
 * "Explore and recognize decimal number bonds of 1."
 *
 * Covers:
 * - Support: Tenths bonds to 1 (0.3 + 0.7 = 1) using 10-strip `decimal-grid-100`,
 *   `part-whole-bond`, direct equations, group bond games, and 1 MVR Laari coins.
 * - Core: Hundredths bonds to 1 (0.37 + ? = 1) using 100-square `decimal-grid-100`,
 *   `part-whole-bond`, zero-tenths bonds (0.07 + 0.93 = 1), Laari-to-1-MVR, and games.
 * - Challenge: 3-part decimal bonds to 1 (0.25 + 0.38 + ? = 1), equal-split bonds,
 *   difference-based missing-bond puzzles, and Maldivian measurement contexts.
 *
 * All calculations use exact integer-scaled tenths/hundredths arithmetic
 * formatted with `formatScaledDecimal` so every bond sums strictly to 1.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmtTenths(t: number): string {
  return formatScaledDecimal(t, 1, false);
}

function fmtHundredths(h: number): string {
  return formatScaledDecimal(h, 2, false);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (Tenths bonds to 1)
// ---------------------------------------------------------------------------

function buildSupportGridTenthsBond(qNum: number, rng: Rng): BuiltQuestion {
  const shaded = rng.int(1, 9);
  const unshaded = 10 - shaded;
  const shadedDec = fmtTenths(shaded);
  const unshadedDec = fmtTenths(unshaded);

  return {
    signature: `sup-grid:${shaded}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `The 10-strip represents 1 whole, and ${shadedDec} is shaded. What decimal part is unshaded to complete the bond to 1?`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: shaded,
        gridType: 'tenths',
        alt: `Tenths strip divided into 10 equal parts with ${shaded} parts (${shadedDec}) shaded and ${unshaded} parts unshaded.`,
      },
      answerLines: 1,
      answer: unshadedDec,
      workingSteps: [
        `There are 10 tenths in 1 whole, and ${shaded} ${shaded === 1 ? 'tenth is' : 'tenths are'} shaded.`,
        `10 tenths − ${shaded} tenths = ${unshaded} tenths, so ${shadedDec} + ${unshadedDec} = 1.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPartWholeTenths(qNum: number, rng: Rng): BuiltQuestion {
  const left = rng.int(1, 9);
  const right = 10 - left;
  const leftDec = fmtTenths(left);
  const rightDec = fmtTenths(right);
  const missingSlot = rng.bool(0.5) ? 'right' : 'left';
  const givenDec = missingSlot === 'right' ? leftDec : rightDec;
  const answerDec = missingSlot === 'right' ? rightDec : leftDec;

  return {
    signature: `sup-pw:${left}:${missingSlot}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Complete the decimal number bond to 1. Find the missing decimal part paired with ${givenDec}.`,
      visual: {
        type: 'part-whole-bond',
        whole: '1',
        leftPart: leftDec,
        rightPart: rightDec,
        missingSlot,
        alt: `Part-whole number bond with whole 1, left part ${missingSlot === 'left' ? 'missing' : leftDec}, and right part ${missingSlot === 'right' ? 'missing' : rightDec}.`,
      },
      answerLines: 1,
      answer: answerDec,
      workingSteps: [
        `Think of 1 whole as 10 tenths.`,
        `Since ${givenDec} + ${answerDec} = 1, the missing part is ${answerDec}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportEquationTenths(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(1, 9);
  const b = 10 - a;
  const aDec = fmtTenths(a);
  const bDec = fmtTenths(b);
  const blankFirst = rng.bool(0.45);
  const equation = blankFirst
    ? `___ + ${aDec} = 1`
    : `${aDec} + ___ = 1`;

  return {
    signature: `sup-eq:${a}:${blankFirst ? 'first' : 'second'}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Fill in the missing decimal to make 1: ${equation}`,
      answerLines: 1,
      answer: bDec,
      workingSteps: [
        `Use the bond to 10: ${a} + ${b} = 10.`,
        `In tenths: ${aDec} + ${bDec} = 1.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportBondGameCard(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const a = rng.int(1, 9);
  const b = 10 - a;
  const aDec = fmtTenths(a);
  const bDec = fmtTenths(b);

  return {
    signature: `sup-game:${a}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `In a classroom "Make 1" card game, ${student} draws the decimal card ${aDec}. Which card completes the bond to 1?`,
      answerLines: 1,
      answer: bDec,
      workingSteps: [
        `To make 1 whole (10 tenths) from ${a} tenths, we need ${b} tenths.`,
        `${aDec} + ${bDec} = 1, so ${student} needs ${bDec}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportLaariTenthsMvr(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const t = rng.int(1, 9);
  const needT = 10 - t;
  const hasLaari = t * 10;
  const needLaari = needT * 10;
  const hasMvr = formatMvr(hasLaari / 100);
  const needMvr = formatMvr(needLaari / 100);

  return {
    signature: `sup-mvr:${t}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${hasMvr} (${hasLaari} Laari) in coins. How much more is needed to make MVR 1.00?`,
      answerLines: 1,
      answer: needMvr,
      workingSteps: [
        `1 Rufiyaa = 100 Laari (MVR 1.00).`,
        `${hasLaari} Laari + ${needLaari} Laari = 100 Laari, so ${hasMvr} + ${needMvr} = MVR 1.00.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportWriteEquationTenths(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const a = rng.int(1, 9);
  const b = 10 - a;
  const aDec = fmtTenths(a);
  const bDec = fmtTenths(b);

  return {
    signature: `sup-write:${a}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Write a complete addition sentence showing the decimal bond to 1 starting with ${aDec}.`,
      answerLines: 1,
      answer: `${aDec} + ${bDec} = 1`,
      workingSteps: [
        `${a} tenths plus ${b} tenths makes 10 tenths (1 whole).`,
        `Addition sentence: ${aDec} + ${bDec} = 1.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (Hundredths bonds to 1)
// ---------------------------------------------------------------------------

const CORE_HUNDREDTHS_POOL = [
  12, 14, 16, 18, 23, 25, 27, 29, 32, 34, 35, 37, 38, 41, 43, 46, 48, 52, 54,
  57, 59, 62, 64, 65, 67, 71, 73, 75, 78, 82, 84, 86, 89,
] as const;

function buildCoreGridHundredthsBond(qNum: number, rng: Rng): BuiltQuestion {
  const shaded = rng.pick(CORE_HUNDREDTHS_POOL);
  const unshaded = 100 - shaded;
  const shadedDec = fmtHundredths(shaded);
  const unshadedDec = fmtHundredths(unshaded);

  return {
    signature: `core-grid:${shaded}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `The 100-square grid represents 1 whole. ${shadedDec} is shaded. What decimal represents the unshaded part to make 1?`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: shaded,
        gridType: 'hundredths',
        alt: `10 by 10 hundredths grid with ${shaded} squares (${shadedDec}) shaded out of 100.`,
      },
      answerLines: 1,
      answer: unshadedDec,
      workingSteps: [
        `Count from ${shaded} hundredths up to 100 hundredths: 100 − ${shaded} = ${unshaded} hundredths.`,
        `Check the bond to 1: ${shadedDec} + ${unshadedDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePartWholeHundredths(qNum: number, rng: Rng): BuiltQuestion {
  const left = rng.pick(CORE_HUNDREDTHS_POOL);
  const right = 100 - left;
  const leftDec = fmtHundredths(left);
  const rightDec = fmtHundredths(right);
  const missingSlot = rng.bool(0.5) ? 'right' : 'left';
  const givenDec = missingSlot === 'right' ? leftDec : rightDec;
  const answerDec = missingSlot === 'right' ? rightDec : leftDec;

  return {
    signature: `core-pw:${left}:${missingSlot}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Complete the hundredths number bond to 1. Find the missing part paired with ${givenDec}.`,
      visual: {
        type: 'part-whole-bond',
        whole: '1',
        leftPart: leftDec,
        rightPart: rightDec,
        missingSlot,
        alt: `Part-whole number bond with whole 1, left part ${missingSlot === 'left' ? 'missing' : leftDec}, and right part ${missingSlot === 'right' ? 'missing' : rightDec}.`,
      },
      answerLines: 1,
      answer: answerDec,
      workingSteps: [
        `1 whole equals 100 hundredths.`,
        `100 − ${missingSlot === 'right' ? left : right} = ${missingSlot === 'right' ? right : left} hundredths, so ${givenDec} + ${answerDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreEquationHundredths(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.pick(CORE_HUNDREDTHS_POOL);
  const b = 100 - a;
  const aDec = fmtHundredths(a);
  const bDec = fmtHundredths(b);
  const useSub = rng.bool(0.4);
  const expr = useSub ? `1 − ${aDec} = ___` : `${aDec} + ___ = 1`;

  return {
    signature: `core-eq:${a}:${useSub ? 'sub' : 'add'}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Find the missing decimal bond to 1: ${expr}`,
      answerLines: 1,
      answer: bDec,
      workingSteps: [
        `Think in hundredths: 100 − ${a} = ${b} hundredths.`,
        `Check: ${aDec} + ${bDec} = 1.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreLaariHundredthsMvr(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const hasLaari = rng.pick([
    15, 25, 35, 45, 55, 65, 75, 85, 20, 30, 40, 60, 70, 80,
  ] as const);
  const needLaari = 100 - hasLaari;
  const hasMvr = formatMvr(hasLaari / 100);
  const needMvr = formatMvr(needLaari / 100);

  return {
    signature: `core-mvr:${hasLaari}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `${student} collects ${hasLaari} Laari (${hasMvr}) in coins. How much more in MVR is needed to make exactly MVR 1.00?`,
      answerLines: 1,
      answer: needMvr,
      workingSteps: [
        `MVR 1.00 = 100 Laari.`,
        `100 − ${hasLaari} = ${needLaari} Laari = ${needMvr} (check: ${hasMvr} + ${needMvr} = MVR 1.00).`,
      ],
      marks: 2,
    },
  };
}

function buildCoreZeroTenthsBond(qNum: number, rng: Rng): BuiltQuestion {
  const small = rng.int(2, 9);
  const large = 100 - small;
  const smallDec = fmtHundredths(small);
  const largeDec = fmtHundredths(large);
  const askLarge = rng.bool(0.5);
  const shown = askLarge ? smallDec : largeDec;
  const ans = askLarge ? largeDec : smallDec;

  return {
    signature: `core-zero:${small}:${askLarge ? 'lg' : 'sm'}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Find the missing decimal in this bond to 1 (watch the tenths placeholder!): ${shown} + ___ = 1`,
      answerLines: 1,
      answer: ans,
      workingSteps: [
        `${smallDec} is ${small} hundredths and ${largeDec} is ${large} hundredths.`,
        `${small} + ${large} = 100 hundredths, so ${smallDec} + ${largeDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreGroupGameHundredths(qNum: number, rng: Rng): BuiltQuestion {
  const [s1, s2] = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 2);
  const a = rng.pick(CORE_HUNDREDTHS_POOL);
  const b = 100 - a;
  const aDec = fmtHundredths(a);
  const bDec = fmtHundredths(b);

  return {
    signature: `core-game:${a}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `${s1} and ${s2} play a group decimal-bond game to make 1. ${s1} plays ${aDec}. What decimal must ${s2} play to complete the bond to 1?`,
      answerLines: 1,
      answer: bDec,
      workingSteps: [
        `Find the hundredths complement: 100 − ${a} = ${b}.`,
        `Check: ${aDec} + ${bDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (3-part bonds to 1 & missing-bond puzzles)
// ---------------------------------------------------------------------------

function buildChallengeThreePartEquation(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const a = rng.int(12, 42);
  const b = rng.int(14, 44);
  const c = 100 - a - b;
  const aDec = fmtHundredths(a);
  const bDec = fmtHundredths(b);
  const cDec = fmtHundredths(c);

  return {
    signature: `chal-3eq:${a}:${b}:${c}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Complete this 3-part decimal bond to 1: ${aDec} + ${bDec} + ___ = 1`,
      answerLines: 2,
      answer: cDec,
      workingSteps: [
        `Add the two known parts in hundredths: ${a} + ${b} = ${a + b} hundredths (${fmtHundredths(a + b)}).`,
        `Subtract from 100 hundredths: 100 − ${a + b} = ${c} hundredths = ${cDec}.`,
        `Check: ${aDec} + ${bDec} + ${cDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreePartGrid(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(15, 38);
  const b = rng.int(15, 38);
  const c = 100 - a - b;
  const aDec = fmtHundredths(a);
  const bDec = fmtHundredths(b);
  const cDec = fmtHundredths(c);

  return {
    signature: `chal-3grid:${a}:${b}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Two parts of a 3-part bond to 1 are ${aDec} and ${bDec} (shown combined as the shaded region on the 100-grid). Find the third decimal part.`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: a + b,
        gridType: 'hundredths',
        alt: `10 by 10 hundredths grid with ${a + b} squares shaded representing ${aDec} + ${bDec}.`,
      },
      answerLines: 2,
      answer: cDec,
      workingSteps: [
        `Total shaded: ${aDec} + ${bDec} = ${fmtHundredths(a + b)} (${a + b} squares).`,
        `Unshaded squares: 100 − ${a + b} = ${c}, so the third part is ${cDec}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePartWholeTricky(qNum: number, rng: Rng): BuiltQuestion {
  const tricky = rng.pick([
    4, 6, 7, 8, 9, 13, 17, 19, 28, 36, 47, 58, 69, 83, 91, 94,
  ] as const);
  const comp = 100 - tricky;
  const leftDec = fmtHundredths(tricky);
  const rightDec = fmtHundredths(comp);
  const missingSlot = rng.bool(0.5) ? 'right' : 'left';
  const givenDec = missingSlot === 'right' ? leftDec : rightDec;
  const ansDec = missingSlot === 'right' ? rightDec : leftDec;

  return {
    signature: `chal-pw:${tricky}:${missingSlot}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Find the missing hundredths value in this decimal bond to 1 (paired with ${givenDec}).`,
      visual: {
        type: 'part-whole-bond',
        whole: '1',
        leftPart: leftDec,
        rightPart: rightDec,
        missingSlot,
        alt: `Part-whole bond with whole 1, left part ${missingSlot === 'left' ? 'missing' : leftDec}, and right part ${missingSlot === 'right' ? 'missing' : rightDec}.`,
      },
      answerLines: 1,
      answer: ansDec,
      workingSteps: [
        `Subtract from 100 hundredths: 100 − ${missingSlot === 'right' ? tricky : comp} = ${missingSlot === 'right' ? comp : tricky} hundredths.`,
        `Check: ${leftDec} + ${rightDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDifferenceBondPuzzle(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // a + b = 100 and a - b = diff (even) => a = (100 + diff)/2, b = (100 - diff)/2
  const diff = rng.pick([8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48] as const);
  const larger = (100 + diff) / 2;
  const smaller = (100 - diff) / 2;
  const diffDec = fmtHundredths(diff);
  const largerDec = fmtHundredths(larger);
  const smallerDec = fmtHundredths(smaller);

  return {
    signature: `chal-diff:${diff}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Two decimal parts form a bond to 1. One part is ${diffDec} greater than the other. Find both decimal parts.`,
      answerLines: 2,
      answer: `${largerDec} and ${smallerDec}`,
      workingSteps: [
        `Start from equal halves (0.50 and 0.50) and shift half of ${diffDec} (${fmtHundredths(diff / 2)}) from one part to the other.`,
        `0.50 + ${fmtHundredths(diff / 2)} = ${largerDec} and 0.50 − ${fmtHundredths(diff / 2)} = ${smallerDec}.`,
        `Check: ${largerDec} + ${smallerDec} = 1 and ${largerDec} − ${smallerDec} = ${diffDec}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreePartWordContext(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const a = rng.int(16, 40);
  const b = rng.int(16, 40);
  const c = 100 - a - b;
  const aDec = fmtHundredths(a);
  const bDec = fmtHundredths(b);
  const cDec = fmtHundredths(c);

  return {
    signature: `chal-word:${a}:${b}:${island.name}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `For a craft project in ${island.display}, ${student} cuts ${aDec} m and ${bDec} m from a 1 m ribbon. What decimal length of ribbon remains?`,
      answerLines: 2,
      answer: `${cDec} m`,
      workingSteps: [
        `Total ribbon used: ${aDec} + ${bDec} = ${fmtHundredths(a + b)} m.`,
        `Remaining length: 1 − ${fmtHundredths(a + b)} = ${cDec} m.`,
        `Check bond to 1: ${aDec} + ${bDec} + ${cDec} = 1.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeEqualSplitBond(qNum: number, rng: Rng): BuiltQuestion {
  // a + x + x = 100 with a even => x = (100 - a) / 2
  const a = rng.pick([
    14, 18, 22, 24, 28, 32, 36, 42, 46, 52, 56, 62, 68, 74,
  ] as const);
  const x = (100 - a) / 2;
  const aDec = fmtHundredths(a);
  const xDec = fmtHundredths(x);

  return {
    signature: `chal-eqsplit:${a}`,
    question: {
      id: `naf420-q${qNum}`,
      number: qNum,
      prompt: `Find the value of □ in this 3-part decimal bond to 1: ${aDec} + □ + □ = 1`,
      answerLines: 2,
      answer: xDec,
      workingSteps: [
        `Subtract ${aDec} from 1: 1 − ${aDec} = ${fmtHundredths(100 - a)}.`,
        `Split ${fmtHundredths(100 - a)} into two equal parts: ${100 - a} ÷ 2 = ${x} hundredths = ${xDec}.`,
        `Check: ${aDec} + ${xDec} + ${xDec} = 1.`,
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
    buildSupportGridTenthsBond,
    buildSupportPartWholeTenths,
    buildSupportEquationTenths,
    buildSupportBondGameCard,
    buildSupportLaariTenthsMvr,
    buildSupportWriteEquationTenths,
  ],
  core: [
    buildCoreGridHundredthsBond,
    buildCorePartWholeHundredths,
    buildCoreEquationHundredths,
    buildCoreLaariHundredthsMvr,
    buildCoreZeroTenthsBond,
    buildCoreGroupGameHundredths,
  ],
  challenge: [
    buildChallengeThreePartEquation,
    buildChallengeThreePartGrid,
    buildChallengePartWholeTricky,
    buildChallengeDifferenceBondPuzzle,
    buildChallengeThreePartWordContext,
    buildChallengeEqualSplitBond,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the 10-strips, part-whole bonds, and 1 MVR coin pairs to find decimal number bonds in tenths that sum to 1.',
  core:
    'Use hundredths grids and part-whole bonds to find exact 2-decimal-place complements that sum to 1.',
  challenge:
    'Solve 3-part decimal bonds to 1 and missing-bond puzzles using exact hundredths reasoning.',
};

export const naf420Generator: GeneratorModule = {
  outcomeCode: 'NAF420',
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
        'How do whole-number bonds to 10 and 100 help you find decimal bonds to 1?',
        'Why is 0.37 + 0.73 NOT equal to 1? Explain the common mistake with tenths and hundredths.',
        'How is making MVR 1.00 from Laari coins the same as finding a decimal bond to 1?',
      ],
    };
  },
};
