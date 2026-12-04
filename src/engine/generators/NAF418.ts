import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MVR_SHOP_ITEMS,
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
 * NAF418 (Grade 4 — Fractions and decimals (F)):
 * "Recognise that the place value system can be extended to tenths and hundredths
 * and make connections between fractions and decimal notation."
 *
 * Covers:
 * - Tenths & hundredths visual grids (10-strip and 10×10 grid)
 * - Place-value partitioning up to 2 decimal places (e.g. 6.25 = 6 + 2/10 + 5/100)
 * - Fraction-decimal equivalence including common benchmarks (1/4, 1/2, 3/4, fifths)
 * - Part-whole number bond models mixing fractions and decimals
 * - Zero-tenths placeholders (e.g. 4.07 = 4 + 7/100) & Maldivian MVR / metric decimal links
 */

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function simplifyFraction(num: number, den: number): {
  num: number;
  den: number;
  text: string;
} {
  const d = gcd(num, den);
  const sn = num / d;
  const sd = den / d;
  return { num: sn, den: sd, text: sd === 1 ? `${sn}` : `${sn}/${sd}` };
}

/**
 * Formats an exact integer count of hundredths into decimal string notation.
 * When `trimTrailingZero` is true, 50 -> "0.5" and 100 -> "1"; otherwise 50 -> "0.50".
 */
function formatHundredths(hundredths: number, trimTrailingZero = true): string {
  const whole = Math.floor(hundredths / 100);
  const rem = hundredths % 100;
  if (trimTrailingZero) {
    if (rem === 0) return String(whole);
    if (rem % 10 === 0) return `${whole}.${rem / 10}`;
  }
  return `${whole}.${String(rem).padStart(2, '0')}`;
}

function pluralize(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

interface BenchmarkFraction {
  num: number;
  den: number;
  hundredths: number;
  fractionText: string;
  decimalText: string;
}

const CORE_BENCHMARKS: readonly BenchmarkFraction[] = [
  { num: 1, den: 4, hundredths: 25, fractionText: '1/4', decimalText: '0.25' },
  { num: 1, den: 2, hundredths: 50, fractionText: '1/2', decimalText: '0.5' },
  { num: 3, den: 4, hundredths: 75, fractionText: '3/4', decimalText: '0.75' },
  { num: 1, den: 5, hundredths: 20, fractionText: '1/5', decimalText: '0.2' },
  { num: 2, den: 5, hundredths: 40, fractionText: '2/5', decimalText: '0.4' },
  { num: 3, den: 5, hundredths: 60, fractionText: '3/5', decimalText: '0.6' },
  { num: 4, den: 5, hundredths: 80, fractionText: '4/5', decimalText: '0.8' },
  { num: 1, den: 10, hundredths: 10, fractionText: '1/10', decimalText: '0.1' },
  { num: 3, den: 10, hundredths: 30, fractionText: '3/10', decimalText: '0.3' },
  { num: 7, den: 10, hundredths: 70, fractionText: '7/10', decimalText: '0.7' },
  { num: 9, den: 10, hundredths: 90, fractionText: '9/10', decimalText: '0.9' },
] as const;

interface ChallengeBondSpec {
  whole: string;
  wholeH: number;
  leftPart: string;
  leftH: number;
  rightPart: string;
  rightH: number;
  note: string;
}

const CHALLENGE_BONDS: readonly ChallengeBondSpec[] = [
  { whole: '3/4', wholeH: 75, leftPart: '0.35', leftH: 35, rightPart: '0.4', rightH: 40, note: '3/4 = 0.75' },
  { whole: '3/4', wholeH: 75, leftPart: '1/5', leftH: 20, rightPart: '0.55', rightH: 55, note: '3/4 = 0.75 and 1/5 = 0.20' },
  { whole: '4/5', wholeH: 80, leftPart: '1/4', leftH: 25, rightPart: '0.55', rightH: 55, note: '4/5 = 0.80 and 1/4 = 0.25' },
  { whole: '1', wholeH: 100, leftPart: '3/4', leftH: 75, rightPart: '0.25', rightH: 25, note: '3/4 = 0.75' },
  { whole: '1', wholeH: 100, leftPart: '2/5', leftH: 40, rightPart: '0.6', rightH: 60, note: '2/5 = 0.40' },
  { whole: '9/10', wholeH: 90, leftPart: '1/4', leftH: 25, rightPart: '0.65', rightH: 65, note: '9/10 = 0.90 and 1/4 = 0.25' },
  { whole: '1/2', wholeH: 50, leftPart: '0.18', leftH: 18, rightPart: '0.32', rightH: 32, note: '1/2 = 0.50' },
  { whole: '7/10', wholeH: 70, leftPart: '1/4', leftH: 25, rightPart: '0.45', rightH: 45, note: '7/10 = 0.70 and 1/4 = 0.25' },
  { whole: '4/5', wholeH: 80, leftPart: '0.37', leftH: 37, rightPart: '0.43', rightH: 43, note: '4/5 = 0.80' },
  { whole: '3/5', wholeH: 60, leftPart: '1/4', leftH: 25, rightPart: '0.35', rightH: 35, note: '3/5 = 0.60 and 1/4 = 0.25' },
  { whole: '1', wholeH: 100, leftPart: '3/5', leftH: 60, rightPart: '0.4', rightH: 40, note: '3/5 = 0.60' },
  { whole: '1', wholeH: 100, leftPart: '1/4', leftH: 25, rightPart: '0.75', rightH: 75, note: '1/4 = 0.25' },
] as const;

interface GenerationState {
  usedKeys: Set<string>;
  usedPrompts: Set<string>;
}

function claimUnique<T>(
  state: GenerationState,
  namespace: string,
  rng: Rng,
  candidates: readonly T[],
  keyOf: (item: T) => string,
): T {
  const shuffled = rng.shuffle(candidates);
  for (const item of shuffled) {
    const fullKey = `${namespace}:${keyOf(item)}`;
    if (!state.usedKeys.has(fullKey)) {
      state.usedKeys.add(fullKey);
      return item;
    }
  }
  // Fallback: should not occur for questionCount <= 10 with well-sized pools
  const picked = shuffled[0];
  state.usedKeys.add(`${namespace}:${keyOf(picked)}:${state.usedKeys.size}`);
  return picked;
}

function buildDecimalGridQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
  state: GenerationState,
  pass: number,
): QuestionItem {
  if (tier === 'support') {
    const shadedCount = claimUnique(
      state,
      'grid-tenths',
      rng,
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      String,
    );
    const decimal = `0.${shadedCount}`;
    const fraction = `${shadedCount}/10`;
    const prompt =
      pass === 0
        ? 'Look at the shaded 10-strip below. Write the shaded part as a fraction in tenths and as a decimal.'
        : 'Each equal section in the strip below is one tenth. Express the shaded part as a fraction and as a decimal.';

    const steps = [
      `Count the shaded sections out of 10 equal parts: ${shadedCount} out of 10 = ${fraction}.`,
      `Write ${pluralize(shadedCount, 'tenth')} as a decimal: ${decimal}.`,
    ];
    if (shadedCount === 5) {
      steps.push('Notice that 5/10 is also equivalent to 1/2 (0.5).');
    }

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt,
      visual: {
        type: 'decimal-grid-100',
        shadedCount,
        gridType: 'tenths',
        alt: `Tenths strip divided into 10 equal parts with ${pluralize(shadedCount, 'part')} shaded.`,
      },
      answerLines: 2,
      answer: `${fraction} and ${decimal}`,
      workingSteps: steps,
      marks: 2,
    };
  }

  if (tier === 'core') {
    // Non-multiple-of-10 hundredths (11-98) so 2 decimal places are unambiguous, including 25 and 75
    const pool = [
      12, 16, 18, 23, 25, 28, 34, 37, 42, 46, 53, 58, 64, 67, 72, 75, 81, 86,
      93,
    ];
    const shadedCount = claimUnique(state, 'grid-hundredths', rng, pool, String);
    const decimal = formatHundredths(shadedCount, false);
    const fraction = `${shadedCount}/100`;
    const simplified = simplifyFraction(shadedCount, 100);
    const tenths = Math.floor(shadedCount / 10);
    const hundredths = shadedCount % 10;

    const prompt =
      pass === 0
        ? 'The 10 × 10 grid below represents 1 whole. Write the shaded area as a fraction out of 100 and as a decimal.'
        : 'Each small square in this hundredths grid represents 1/100. Express the shaded part as a fraction out of 100 and as a decimal.';

    const answer =
      shadedCount === 25 || shadedCount === 75
        ? `${fraction} = ${decimal} (also ${simplified.text})`
        : `${fraction} and ${decimal}`;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt,
      visual: {
        type: 'decimal-grid-100',
        shadedCount,
        gridType: 'hundredths',
        alt: `10 by 10 hundredths grid with ${shadedCount} out of 100 squares shaded.`,
      },
      answerLines: 2,
      answer,
      workingSteps: [
        `There ${tenths === 1 ? 'is' : 'are'} ${pluralize(tenths, 'full column')} of 10 (${tenths * 10} squares) plus ${pluralize(hundredths, 'extra square')} = ${shadedCount} squares out of 100.`,
        `As a fraction: ${fraction}${simplified.text !== fraction ? ` (simplifies to ${simplified.text})` : ''}.`,
        `As a decimal: ${pluralize(tenths, 'tenth')} and ${pluralize(hundredths, 'hundredth')} = ${decimal}.`,
      ],
      marks: 2,
    };
  }

  // Challenge tier: pass 0 uses zero-tenths placeholder (< 10 hundredths); pass 1 uses benchmark fraction grid
  if (pass === 0) {
    const shadedCount = claimUnique(
      state,
      'grid-zero-tenths',
      rng,
      [2, 3, 4, 5, 6, 7, 8, 9],
      String,
    );
    const decimal = formatHundredths(shadedCount, false);
    const fraction = `${shadedCount}/100`;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt:
        'Look closely at the 100-square grid below. Write the shaded part as a fraction out of 100 and as a decimal (watch the tenths placeholder!).',
      visual: {
        type: 'decimal-grid-100',
        shadedCount,
        gridType: 'hundredths',
        alt: `10 by 10 hundredths grid with ${shadedCount} small squares shaded out of 100.`,
      },
      answerLines: 2,
      answer: `${fraction} = ${decimal}`,
      workingSteps: [
        `Count the shaded squares: ${shadedCount} out of 100 = ${fraction}.`,
        `There are 0 full tenths columns and ${shadedCount} hundredths, so place a 0 in the tenths column: ${decimal}.`,
      ],
      marks: 2,
    };
  }

  const benchmarkCount = claimUnique(
    state,
    'grid-benchmark',
    rng,
    [20, 25, 40, 50, 60, 75, 80],
    String,
  );
  const simplified = simplifyFraction(benchmarkCount, 100);
  const decimal = formatHundredths(benchmarkCount, true);

  return {
    id: `naf418-q${qNum}`,
    number: qNum,
    prompt:
      'The 10 × 10 grid represents 1 whole. Express the shaded region as a decimal, a fraction out of 100, and a simplified fraction.',
    visual: {
      type: 'decimal-grid-100',
      shadedCount: benchmarkCount,
      gridType: 'hundredths',
      alt: `10 by 10 hundredths grid with ${benchmarkCount} squares shaded out of 100.`,
    },
    answerLines: 2,
    answer: `${decimal} = ${benchmarkCount}/100 = ${simplified.text}`,
    workingSteps: [
      `Count the shaded squares: ${benchmarkCount} out of 100 = ${benchmarkCount}/100.`,
      `Convert to decimal: ${decimal}.`,
      `Simplify ${benchmarkCount}/100 by dividing numerator and denominator by ${gcd(benchmarkCount, 100)}: ${simplified.text}.`,
    ],
    marks: 2,
  };
}

function buildPartitioningQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
  state: GenerationState,
  pass: number,
): QuestionItem {
  if (tier === 'support') {
    const pair = claimUnique(
      state,
      'part-1dp',
      rng,
      [
        [1, 3],
        [2, 4],
        [3, 7],
        [4, 2],
        [5, 6],
        [6, 8],
        [7, 1],
        [8, 5],
        [9, 3],
        [2, 9],
      ] as const,
      ([w, t]) => `${w}.${t}`,
    );
    const [whole, tenths] = pair;
    const dec = `${whole}.${tenths}`;

    if (pass === 0) {
      return {
        id: `naf418-q${qNum}`,
        number: qNum,
        prompt: `Partition ${dec} into ones and tenths using fraction notation (e.g. 3.4 = 3 + 4/10).`,
        answerLines: 1,
        answer: `${whole} + ${tenths}/10`,
        workingSteps: [
          `${whole} is in the ones place (value ${whole}).`,
          `${tenths} is in the tenths place (value ${tenths}/10).`,
          `${dec} = ${whole} + ${tenths}/10.`,
        ],
        marks: 1,
      };
    }

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `Combine these place-value parts to write a decimal number: ${whole} + ${tenths}/10.`,
      answerLines: 1,
      answer: dec,
      workingSteps: [
        `${pluralize(whole, 'one')} plus ${pluralize(tenths, 'tenth')} (${tenths}/10 = 0.${tenths}).`,
        `Write together as ${dec}.`,
      ],
      marks: 1,
    };
  }

  if (tier === 'core') {
    const triple = claimUnique(
      state,
      'part-2dp',
      rng,
      [
        [6, 2, 5],
        [3, 4, 8],
        [5, 7, 2],
        [8, 1, 9],
        [4, 6, 3],
        [7, 3, 6],
        [2, 9, 4],
        [9, 5, 1],
        [12, 3, 7],
        [14, 8, 2],
      ] as const,
      ([w, t, h]) => `${w}.${t}${h}`,
    );
    const [whole, tenths, hundredths] = triple;
    const dec = `${whole}.${tenths}${hundredths}`;

    if (pass === 0) {
      return {
        id: `naf418-q${qNum}`,
        number: qNum,
        prompt: `Use place value to partition ${dec} into ones, tenths, and hundredths (using fraction notation).`,
        answerLines: 2,
        answer: `${whole} + ${tenths}/10 + ${hundredths}/100`,
        workingSteps: [
          `Identify each place: ${pluralize(whole, 'one')}, ${pluralize(tenths, 'tenth')} (${tenths}/10), and ${pluralize(hundredths, 'hundredth')} (${hundredths}/100).`,
          `${dec} = ${whole} + ${tenths}/10 + ${hundredths}/100.`,
        ],
        marks: 2,
      };
    }

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `Write the standard decimal number represented by: ${whole} + ${tenths}/10 + ${hundredths}/100.`,
      answerLines: 1,
      answer: dec,
      workingSteps: [
        `Ones: ${whole}, tenths: ${tenths}, hundredths: ${hundredths}.`,
        `Standard decimal form: ${dec}.`,
      ],
      marks: 1,
    };
  }

  // Challenge: zero-tenths placeholders (e.g., 4.07 = 4 + 7/100)
  const pair = claimUnique(
    state,
    'part-zero-tenths',
    rng,
    [
      [4, 7],
      [6, 3],
      [9, 5],
      [7, 2],
      [5, 8],
      [8, 4],
      [11, 6],
      [13, 9],
      [3, 1],
      [15, 7],
    ] as const,
    ([w, h]) => `${w}.0${h}`,
  );
  const [whole, hundredths] = pair;
  const dec = `${whole}.0${hundredths}`;

  if (pass === 0) {
    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `Partition ${dec} using place-value fractions, and explain the role of the digit 0 in the tenths place.`,
      answerLines: 2,
      answer: `${whole} + ${hundredths}/100`,
      workingSteps: [
        `${whole} is in the ones place, 0 is in the tenths place (0/10), and ${hundredths} is in the hundredths place (${hundredths}/100).`,
        `The 0 holds the tenths column so ${hundredths} represents hundredths: ${dec} = ${whole} + ${hundredths}/100.`,
      ],
      marks: 2,
    };
  }

  return {
    id: `naf418-q${qNum}`,
    number: qNum,
    prompt: `Write the decimal number equal to ${whole} + ${hundredths}/100. Check your tenths placeholder carefully!`,
    answerLines: 1,
    answer: dec,
    workingSteps: [
      `There are ${pluralize(whole, 'one')}, 0 tenths, and ${pluralize(hundredths, 'hundredth')}.`,
      `Insert 0 in the tenths place: ${dec} (not ${whole}.${hundredths}).`,
    ],
    marks: 2,
  };
}

function buildPartWholeBondQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
  state: GenerationState,
  pass: number,
): QuestionItem {
  if (tier === 'support') {
    const spec = claimUnique(
      state,
      'bond-tenths',
      rng,
      [
        { w: 10, l: 3, r: 7 },
        { w: 10, l: 4, r: 6 },
        { w: 10, l: 2, r: 8 },
        { w: 9, l: 4, r: 5 },
        { w: 8, l: 3, r: 5 },
        { w: 9, l: 2, r: 7 },
        { w: 7, l: 3, r: 4 },
        { w: 8, l: 2, r: 6 },
      ] as const,
      (b) => `${b.w}-${b.l}-${b.r}`,
    );
    const wholeStr = spec.w === 10 ? '1' : `0.${spec.w}`;
    const leftStr = `0.${spec.l}`;
    const rightStr = `0.${spec.r}`;
    const missingSlot = pass === 0 ? 'right' : 'left';
    const answerVal = missingSlot === 'right' ? rightStr : leftStr;
    const givenPart = missingSlot === 'right' ? leftStr : rightStr;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt:
        pass === 0
          ? 'Complete the tenths part-whole number bond below. Write the missing decimal part.'
          : 'Find the missing decimal value needed to complete this part-whole bond.',
      visual: {
        type: 'part-whole-bond',
        whole: wholeStr,
        leftPart: leftStr,
        rightPart: rightStr,
        missingSlot,
        alt: `Part-whole number bond with whole ${wholeStr}, left part ${missingSlot === 'left' ? 'missing' : leftStr}, and right part ${missingSlot === 'right' ? 'missing' : rightStr}.`,
      },
      answerLines: 1,
      answer: answerVal,
      workingSteps: [
        `Think in tenths: ${spec.w} tenths minus ${missingSlot === 'right' ? spec.l : spec.r} tenths equals ${missingSlot === 'right' ? spec.r : spec.l} tenths.`,
        `Check: ${givenPart} + ${answerVal} = ${wholeStr}.`,
      ],
      marks: 1,
    };
  }

  if (tier === 'core') {
    // Hundredths fraction whole split into decimal parts (directly matching NIE NAF418.d)
    const spec = claimUnique(
      state,
      'bond-core',
      rng,
      [
        { w: 75, l: 25, r: 50 },
        { w: 80, l: 35, r: 45 },
        { w: 90, l: 35, r: 55 },
        { w: 65, l: 25, r: 40 },
        { w: 85, l: 30, r: 55 },
        { w: 95, l: 45, r: 50 },
        { w: 70, l: 28, r: 42 },
        { w: 60, l: 24, r: 36 },
        { w: 100, l: 35, r: 65 },
      ] as const,
      (b) => `${b.w}-${b.l}-${b.r}`,
    );

    const wholeFrac = spec.w === 100 ? '100/100' : `${spec.w}/100`;
    const wholeDec = formatHundredths(spec.w, true);
    const leftDec = formatHundredths(spec.l, true);
    const rightDec = formatHundredths(spec.r, true);

    if (pass === 0) {
      return {
        id: `naf418-q${qNum}`,
        number: qNum,
        prompt:
          'Complete the fraction-and-decimal part-whole bond below. Write the missing part as a decimal.',
        visual: {
          type: 'part-whole-bond',
          whole: wholeFrac,
          leftPart: leftDec,
          rightPart: rightDec,
          missingSlot: 'right',
          alt: `Part-whole number bond with whole ${wholeFrac}, left part ${leftDec}, and missing right part.`,
        },
        answerLines: 2,
        answer: rightDec,
        workingSteps: [
          `Convert the whole ${wholeFrac} into a decimal: ${wholeDec}.`,
          `Subtract the known part: ${wholeDec} − ${leftDec} = ${rightDec}.`,
          `Check: ${leftDec} + ${rightDec} = ${wholeDec} = ${wholeFrac}.`,
        ],
        marks: 2,
      };
    }

    const leftFrac = `${spec.l}/100`;
    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt:
        'Find the missing whole (as a decimal) in the part-whole model below.',
      visual: {
        type: 'part-whole-bond',
        whole: wholeDec,
        leftPart: leftFrac,
        rightPart: rightDec,
        missingSlot: 'whole',
        alt: `Part-whole number bond with missing whole, left part ${leftFrac}, and right part ${rightDec}.`,
      },
      answerLines: 2,
      answer: wholeDec,
      workingSteps: [
        `Convert ${leftFrac} to a decimal: ${leftDec}.`,
        `Add the two parts: ${leftDec} + ${rightDec} = ${wholeDec}.`,
      ],
      marks: 2,
    };
  }

  // Challenge: mixed common fraction & decimal bonds
  const bondPool =
    pass === 0
      ? CHALLENGE_BONDS
      : CHALLENGE_BONDS.filter((b) => b.leftPart.includes('/'));
  const spec = claimUnique(
    state,
    'bond-challenge',
    rng,
    bondPool,
    (b) => `${b.whole}-${b.leftPart}-${b.rightPart}`,
  );
  const wholeDec = formatHundredths(spec.wholeH, true);
  const leftDec = formatHundredths(spec.leftH, true);
  const rightDec = formatHundredths(spec.rightH, true);

  if (pass === 0) {
    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt:
        'Complete the mixed fraction-and-decimal part-whole model below. Express the missing part as a decimal.',
      visual: {
        type: 'part-whole-bond',
        whole: spec.whole,
        leftPart: spec.leftPart,
        rightPart: spec.rightPart,
        missingSlot: 'right',
        alt: `Part-whole number bond with whole ${spec.whole}, left part ${spec.leftPart}, and missing right part.`,
      },
      answerLines: 2,
      answer: rightDec,
      workingSteps: [
        `Convert fractions to decimals: ${spec.note}.`,
        `Subtract: ${wholeDec} − ${leftDec} = ${rightDec}.`,
        `Verify: ${leftDec} + ${rightDec} = ${wholeDec}.`,
      ],
      marks: 2,
    };
  }

  // Pass 1: find missing whole from mixed fraction + decimal parts
  return {
    id: `naf418-q${qNum}`,
    number: qNum,
    prompt:
      'Combine the fraction part and decimal part in the bond below to find the missing whole as a decimal.',
    visual: {
      type: 'part-whole-bond',
      whole: wholeDec,
      leftPart: spec.leftPart,
      rightPart: spec.rightPart,
      missingSlot: 'whole',
      alt: `Part-whole number bond with missing whole, left part ${spec.leftPart}, and right part ${spec.rightPart}.`,
    },
    answerLines: 2,
    answer: wholeDec,
    workingSteps: [
      `Convert any fraction part to hundredths/decimals (${spec.note}).`,
      `Add both parts: ${leftDec} + ${rightDec} = ${wholeDec}.`,
    ],
    marks: 2,
  };
}

function buildFractionDecimalEquivalenceQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
  state: GenerationState,
  pass: number,
): QuestionItem {
  if (tier === 'support') {
    const n = claimUnique(
      state,
      'equiv-tenths',
      rng,
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      String,
    );
    if (pass === 0) {
      return {
        id: `naf418-q${qNum}`,
        number: qNum,
        prompt: `Write the fraction ${n}/10 as a decimal.`,
        answerLines: 1,
        answer: `0.${n}`,
        workingSteps: [
          `The denominator 10 tells us the digit ${n} goes in the tenths place.`,
          `${n}/10 = 0.${n}.`,
        ],
        marks: 1,
      };
    }

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `Write the decimal 0.${n} as a fraction with denominator 10.`,
      answerLines: 1,
      answer: `${n}/10`,
      workingSteps: [
        `0.${n} represents ${pluralize(n, 'tenth')}.`,
        `As a fraction, ${pluralize(n, 'tenth')} is written as ${n}/10.`,
      ],
      marks: 1,
    };
  }

  if (tier === 'core') {
    const benchmark = claimUnique(
      state,
      'equiv-core',
      rng,
      CORE_BENCHMARKS,
      (b) => b.fractionText,
    );
    const scale = 100 / benchmark.den;

    if (pass === 0) {
      return {
        id: `naf418-q${qNum}`,
        number: qNum,
        prompt: `Convert the common fraction ${benchmark.fractionText} into an equivalent fraction out of 100, and write its decimal form.`,
        answerLines: 2,
        answer: `${benchmark.hundredths}/100 = ${benchmark.decimalText}`,
        workingSteps: [
          `Multiply numerator and denominator by ${scale}: (${benchmark.num} × ${scale}) / (${benchmark.den} × ${scale}) = ${benchmark.hundredths}/100.`,
          `Write ${benchmark.hundredths}/100 as a decimal: ${benchmark.decimalText}.`,
        ],
        marks: 2,
      };
    }

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `Write ${benchmark.decimalText} as a fraction out of 100, then simplify it to lowest terms.`,
      answerLines: 2,
      answer: `${benchmark.hundredths}/100 = ${benchmark.fractionText}`,
      workingSteps: [
        `Rewrite ${benchmark.decimalText} in hundredths: ${benchmark.hundredths}/100.`,
        `Divide top and bottom by ${gcd(benchmark.hundredths, 100)} to simplify: ${benchmark.fractionText}.`,
      ],
      marks: 2,
    };
  }

  // Challenge: mixed benchmark fraction <-> decimal OR comparing fraction vs 2 d.p. decimal
  if (pass === 0) {
    const mixed = claimUnique(
      state,
      'equiv-mixed',
      rng,
      [
        { whole: 1, frac: '1/4', h: 25 },
        { whole: 2, frac: '3/4', h: 75 },
        { whole: 3, frac: '1/2', h: 50 },
        { whole: 4, frac: '1/5', h: 20 },
        { whole: 2, frac: '3/5', h: 60 },
        { whole: 5, frac: '4/5', h: 80 },
        { whole: 3, frac: '3/4', h: 75 },
        { whole: 6, frac: '1/4', h: 25 },
      ] as const,
      (m) => `${m.whole}-${m.frac}`,
    );
    const decPart = formatHundredths(mixed.h, true);
    const totalDec = formatHundredths(mixed.whole * 100 + mixed.h, true);

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `Express the mixed number ${mixed.whole} ${mixed.frac} as a decimal.`,
      answerLines: 2,
      answer: totalDec,
      workingSteps: [
        `Convert the fractional part ${mixed.frac} to hundredths: ${mixed.h}/100 = ${decPart}.`,
        `Add to the whole number: ${mixed.whole} + ${decPart} = ${totalDec}.`,
      ],
      marks: 2,
    };
  }

  const comparison = claimUnique(
    state,
    'equiv-compare',
    rng,
    [
      { frac: '3/4', fracH: 75, dec: '0.72', decH: 72 },
      { frac: '1/4', fracH: 25, dec: '0.25', decH: 25 },
      { frac: '2/5', fracH: 40, dec: '0.45', decH: 45 },
      { frac: '3/5', fracH: 60, dec: '0.58', decH: 58 },
      { frac: '1/4', fracH: 25, dec: '0.4', decH: 40 },
      { frac: '4/5', fracH: 80, dec: '0.80', decH: 80 },
      { frac: '1/2', fracH: 50, dec: '0.49', decH: 49 },
      { frac: '3/4', fracH: 75, dec: '0.8', decH: 80 },
    ] as const,
    (c) => `${c.frac}-vs-${c.dec}`,
  );
  const symbol =
    comparison.fracH === comparison.decH
      ? '='
      : comparison.fracH > comparison.decH
        ? '>'
        : '<';
  const fracAsDec = formatHundredths(comparison.fracH, false);

  return {
    id: `naf418-q${qNum}`,
    number: qNum,
    prompt: `Compare ${comparison.frac} and ${comparison.dec} using <, >, or =. Convert the fraction to a decimal to justify your answer.`,
    answerLines: 2,
    answer: `${comparison.frac} ${symbol} ${comparison.dec}`,
    workingSteps: [
      `Convert ${comparison.frac} to hundredths: ${comparison.fracH}/100 = ${fracAsDec}.`,
      `Compare ${fracAsDec} and ${comparison.dec}: ${comparison.frac} ${symbol} ${comparison.dec}.`,
    ],
    marks: 2,
  };
}

function buildMaldivesContextQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
  state: GenerationState,
  pass: number,
): QuestionItem {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  if (tier === 'support') {
    const spec = claimUnique(
      state,
      'mv-support',
      rng,
      [
        [1, 4],
        [2, 3],
        [3, 6],
        [4, 8],
        [2, 7],
        [5, 2],
        [1, 9],
      ] as const,
      ([w, t]) => `${w}.${t}`,
    );
    const [whole, tenths] = spec;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `${student} measures a fishing line in ${island.display} that is ${pluralize(whole, 'whole metre')} and ${pluralize(tenths, 'tenth')} of a metre long. Write this length as a decimal in metres.`,
      answerLines: 1,
      answer: `${whole}.${tenths} m`,
      workingSteps: [
        `${pluralize(whole, 'metre')} + ${tenths}/10 metres = ${whole} + 0.${tenths} m.`,
        `Total length = ${whole}.${tenths} m.`,
      ],
      marks: 1,
    };
  }

  if (tier === 'core') {
    if (pass === 0) {
      const shopItemsWithLaari = MVR_SHOP_ITEMS.filter(
        (item) => Math.round(item.priceMvr * 100) % 100 !== 0,
      );
      const item = claimUnique(
        state,
        'mv-mvr-core',
        rng,
        shopItemsWithLaari,
        (i) => i.name,
      );
      const totalLaari = Math.round(item.priceMvr * 100);
      const wholeMvr = Math.floor(totalLaari / 100);
      const laari = totalLaari % 100;
      const formatted = formatMvr(totalLaari / 100);

      return {
        id: `naf418-q${qNum}`,
        number: qNum,
        prompt: `${student} buys a ${item.name.toLowerCase()} in ${island.display} for ${wholeMvr} Rufiyaa and ${laari} Laari. Since 100 Laari = 1 MVR, write this price as a mixed fraction and in decimal MVR notation.`,
        answerLines: 2,
        answer: `${wholeMvr} ${laari}/100 MVR = ${formatted}`,
        workingSteps: [
          `${laari} Laari is ${laari}/100 of a Rufiyaa (0.${String(laari).padStart(2, '0')} MVR).`,
          `Combine with ${wholeMvr} Rufiyaa: ${wholeMvr} ${laari}/100 MVR = ${formatted}.`,
        ],
        marks: 2,
      };
    }

    const length = claimUnique(
      state,
      'mv-metric-core',
      rng,
      [
        [1, 35],
        [2, 48],
        [3, 65],
        [1, 75],
        [4, 25],
        [2, 84],
      ] as const,
      ([m, cm]) => `${m}-${cm}`,
    );
    const [metres, cm] = length;
    const decMetres = `${metres}.${String(cm).padStart(2, '0')} m`;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `At a school craft fair in ${island.display}, ${student} cuts a fabric strip measuring ${metres} m ${cm} cm. Since 100 cm = 1 m, express this length as a mixed fraction and as a decimal in metres.`,
      answerLines: 2,
      answer: `${metres} ${cm}/100 m = ${decMetres}`,
      workingSteps: [
        `${cm} cm = ${cm}/100 m = 0.${String(cm).padStart(2, '0')} m.`,
        `Add to ${metres} m: ${metres} ${cm}/100 m = ${decMetres}.`,
      ],
      marks: 2,
    };
  }

  // Challenge: MVR & metric links with zero-tenths (< 10 Laari or < 10 cm)
  if (pass === 0) {
    const price = claimUnique(
      state,
      'mv-mvr-challenge',
      rng,
      [
        [12, 5],
        [18, 9],
        [24, 5],
        [9, 7],
        [15, 4],
        [32, 8],
      ] as const,
      ([r, l]) => `${r}-${l}`,
    );
    const [wholeMvr, laari] = price;
    const formatted = formatMvr(wholeMvr + laari / 100);

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `${student} paid ${wholeMvr} Rufiyaa and ${laari} Laari at an island store in ${island.display}. Write this amount as a mixed fraction in hundredths and in decimal MVR notation (watch the tenths place!).`,
      answerLines: 2,
      answer: `${wholeMvr} ${laari}/100 MVR = ${formatted}`,
      workingSteps: [
        `Since 100 Laari = 1 MVR, ${laari} Laari = ${laari}/100 MVR = 0.0${laari} MVR.`,
        `There are 0 tenths of a Rufiyaa and ${laari} hundredths, giving ${formatted}.`,
      ],
      marks: 2,
    };
  }

  const length = claimUnique(
    state,
    'mv-metric-challenge',
    rng,
    [
      [2, 6],
      [3, 8],
      [4, 5],
      [1, 9],
      [5, 3],
      [6, 7],
    ] as const,
    ([m, cm]) => `${m}-${cm}`,
  );
  const [metres, cm] = length;

  return {
    id: `naf418-q${qNum}`,
    number: qNum,
    prompt: `A dhoni wooden spar in ${island.display} measures ${metres} m and ${cm} cm. Express its length in metres as a decimal and as a partitioned sum of ones and hundredths.`,
    answerLines: 2,
    answer: `${metres}.0${cm} m (${metres} + ${cm}/100 m)`,
    workingSteps: [
      `Since 100 cm = 1 m, ${cm} cm = ${cm}/100 m = 0.0${cm} m.`,
      `Total length = ${metres}.0${cm} m = ${metres} + ${cm}/100 m.`,
    ],
    marks: 2,
  };
}

function buildPlaceValueAndReasoningQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
  state: GenerationState,
  pass: number,
): QuestionItem {
  if (tier === 'support') {
    const pair = claimUnique(
      state,
      'pv-support',
      rng,
      [
        [3, 5],
        [4, 7],
        [6, 2],
        [8, 9],
        [5, 1],
        [7, 4],
        [2, 8],
      ] as const,
      ([w, t]) => `${w}.${t}`,
    );
    const [whole, tenths] = pair;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `In the decimal number ${whole}.${tenths}, state the place of the digit ${tenths} and write its value as both a fraction and a decimal.`,
      answerLines: 2,
      answer: `tenths; ${tenths}/10 or 0.${tenths}`,
      workingSteps: [
        `The first digit after the decimal point is in the tenths place.`,
        `So the digit ${tenths} has value ${tenths}/10, which is 0.${tenths}.`,
      ],
      marks: 2,
    };
  }

  if (tier === 'core') {
    // All 3 digits distinct so the target digit is unambiguous
    const triple = claimUnique(
      state,
      'pv-core',
      rng,
      [
        [4, 3, 7],
        [6, 2, 9],
        [8, 5, 1],
        [3, 7, 4],
        [5, 8, 2],
        [9, 4, 6],
        [7, 1, 8],
      ] as const,
      ([w, t, h]) => `${w}.${t}${h}`,
    );
    const [whole, tenths, hundredths] = triple;
    const askHundredths = pass === 0;
    const targetDigit = askHundredths ? hundredths : tenths;
    const placeName = askHundredths ? 'hundredths' : 'tenths';
    const fracVal = askHundredths ? `${hundredths}/100` : `${tenths}/10`;
    const decVal = askHundredths ? `0.0${hundredths}` : `0.${tenths}`;

    return {
      id: `naf418-q${qNum}`,
      number: qNum,
      prompt: `In the decimal number ${whole}.${tenths}${hundredths}, name the place of the digit ${targetDigit} and write its value as a fraction and as a decimal.`,
      answerLines: 2,
      answer: `${placeName}; ${fracVal} or ${decVal}`,
      workingSteps: [
        `In ${whole}.${tenths}${hundredths}, ${whole} is ones, ${tenths} is tenths, and ${hundredths} is hundredths.`,
        `Therefore the digit ${targetDigit} is in the ${placeName} place with value ${fracVal} = ${decVal}.`,
      ],
      marks: 2,
    };
  }

  // Challenge: zero-tenths misconception & error spotting
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const pair = claimUnique(
    state,
    'pv-challenge',
    rng,
    [
      [5, 6],
      [7, 4],
      [3, 8],
      [9, 2],
      [6, 7],
      [8, 3],
    ] as const,
    ([w, h]) => `${w}.0${h}`,
  );
  const [whole, hundredths] = pair;

  return {
    id: `naf418-q${qNum}`,
    number: qNum,
    prompt: `${student} writes that ${whole} + ${hundredths}/100 = ${whole}.${hundredths}. Is ${student} correct? Write the correct decimal and explain why.`,
    answerLines: 2,
    answer: `No; the correct decimal is ${whole}.0${hundredths}`,
    workingSteps: [
      `${whole}.${hundredths} means ${whole} + ${hundredths}/10 (${hundredths} tenths), not ${hundredths}/100.`,
      `Since there are 0 tenths and ${hundredths} hundredths, the correct decimal is ${whole}.0${hundredths}.`,
    ],
    marks: 2,
  };
}

export const naf418Generator: GeneratorModule = {
  outcomeCode: 'NAF418',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = [
      buildDecimalGridQuestion,
      buildPartitioningQuestion,
      buildPartWholeBondQuestion,
      buildFractionDecimalEquivalenceQuestion,
      buildMaldivesContextQuestion,
      buildPlaceValueAndReasoningQuestion,
    ];

    const state: GenerationState = {
      usedKeys: new Set<string>(),
      usedPrompts: new Set<string>(),
    };

    const questions: QuestionItem[] = [];
    for (let i = 0; i < config.questionCount; i++) {
      const builderIndex = i % builders.length;
      const pass = Math.floor(i / builders.length);
      const item = builders[builderIndex](i + 1, config.tier, rng, state, pass);

      // Guarantee distinct prompt text across the entire worksheet
      let finalItem = item;
      if (state.usedPrompts.has(finalItem.prompt)) {
        finalItem = {
          ...finalItem,
          prompt: `Part ${i + 1}: ${finalItem.prompt}`,
        };
      }
      state.usedPrompts.add(finalItem.prompt);
      questions.push(finalItem);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use the 10-strips and number bonds to link tenths fractions and decimals. Write each answer neatly in the space provided.',
      core:
        'Use 100-grids, place-value partitioning, and part-whole bonds to connect fractions and decimals up to two decimal places.',
      challenge:
        'Convert between common fractions and decimals, watch carefully for zero-tenths placeholders, and explain your reasoning clearly.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does a 10 × 10 hundredths grid help you see why 0.4 and 0.40 are equal, while 0.04 is ten times smaller?',
        'Which benchmark fraction (such as 1/4, 1/2, or 3/4) was easiest to convert to a decimal, and how did you check it?',
        'How do Maldivian Rufiyaa and Laari (100 Laari = 1 MVR) help you remember decimal hundredths?',
      ],
    };
  },
};
