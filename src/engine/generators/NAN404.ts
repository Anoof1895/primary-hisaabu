import {
  MALDIVIAN_COUNT_CONTEXTS,
  MALDIVIAN_ISLANDS,
} from '../../data/maldivesContext';
import { formatMvr, numberToDhivehiWords } from '../dhivehi';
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
 * NAN404 (Grade 4 — Number concept (N)):
 * "Recognize, read, represent, write and order up to 6-digit (5 digit & 6 digit)
 * numbers in English and Dhivehi."
 *
 * Strictly focuses on 5-digit and 6-digit numbers (10,000-999,999):
 * place value, expanded notation, comparing/ordering, and English/Dhivehi
 * reading & writing. Rounding is intentionally excluded (belongs to NAN405).
 */

const PLACE_NAMES_6 = [
  'hundred thousands',
  'ten thousands',
  'thousands',
  'hundreds',
  'tens',
  'ones',
] as const;

const PLACE_NAMES_5 = [
  'ten thousands',
  'thousands',
  'hundreds',
  'tens',
  'ones',
] as const;

const PLACE_VALUES_6 = [100_000, 10_000, 1_000, 100, 10, 1] as const;
const PLACE_VALUES_5 = [10_000, 1_000, 100, 10, 1] as const;

const ENGLISH_ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
] as const;

const ENGLISH_TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
] as const;

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function underThousandToWords(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;

  if (hundreds > 0) {
    parts.push(`${ENGLISH_ONES[hundreds]} hundred`);
  }
  if (rem > 0) {
    if (hundreds > 0) {
      parts.push('and');
    }
    if (rem < 20) {
      parts.push(ENGLISH_ONES[rem]);
    } else {
      const tens = Math.floor(rem / 10);
      const ones = rem % 10;
      parts.push(
        ones > 0
          ? `${ENGLISH_TENS[tens]}-${ENGLISH_ONES[ones]}`
          : ENGLISH_TENS[tens],
      );
    }
  }
  return parts.join(' ');
}

export function numberToEnglishWords(n: number): string {
  if (n === 0) return 'Zero';
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const parts: string[] = [];

  if (thousands > 0) {
    parts.push(`${underThousandToWords(thousands)} thousand`);
  }
  if (rest > 0) {
    if (thousands > 0 && rest < 100) {
      parts.push(`and ${underThousandToWords(rest)}`);
    } else {
      parts.push(underThousandToWords(rest));
    }
  }
  const sentence = parts.join(rest >= 100 && thousands > 0 ? ', ' : ' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

function toDigits(n: number, length: 5 | 6): number[] {
  return String(n)
    .padStart(length, '0')
    .split('')
    .map((d) => Number(d));
}

function expandedTerms(n: number): number[] {
  const str = String(n);
  const terms: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const digit = Number(str[i]);
    if (digit !== 0) {
      terms.push(digit * Math.pow(10, str.length - 1 - i));
    }
  }
  return terms;
}

function generateMultiDigitNumber(
  rng: Rng,
  digitsCount: 5 | 6,
  includeInternalZero: boolean,
): number {
  const digits: number[] = [];
  digits.push(rng.int(1, 9));
  for (let i = 1; i < digitsCount; i++) {
    digits.push(rng.int(1, 9));
  }
  if (includeInternalZero) {
    const zeroPos = rng.int(1, digitsCount - 2);
    digits[zeroPos] = 0;
  }
  return Number(digits.join(''));
}

function buildPlaceValueChartQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): QuestionItem {
  const digitCount: 5 | 6 = tier === 'support' ? 5 : 6;
  const num = generateMultiDigitNumber(rng, digitCount, tier === 'challenge');
  const digits = toDigits(num, digitCount);
  const nonZeroIndices = digits
    .map((d, idx) => (d > 0 ? idx : -1))
    .filter((idx) => idx >= 0);
  const highlightIndex = rng.pick(nonZeroIndices);
  const placeNames = digitCount === 6 ? PLACE_NAMES_6 : PLACE_NAMES_5;
  const placeValues = digitCount === 6 ? PLACE_VALUES_6 : PLACE_VALUES_5;
  const highlightedDigit = digits[highlightIndex];
  const placeName = placeNames[highlightIndex];
  const digitValue = highlightedDigit * placeValues[highlightIndex];

  return {
    id: `nan404-q${qNum}`,
    number: qNum,
    prompt:
      'Study the place-value chart below. Write the full number in numerals, and state the place and value of the shaded digit.',
    visual: {
      type: 'place-value-chart',
      digits,
      highlightIndex,
      showLabels: tier !== 'challenge',
      alt: `Place-value chart displaying ${formatNumber(num)} with digit ${highlightedDigit} in the ${placeName} column highlighted.`,
    },
    answerLines: 2,
    answer: `${formatNumber(num)}; place: ${placeName}; value: ${formatNumber(digitValue)}`,
    workingSteps: [
      `Read across the columns from left to right: ${formatNumber(num)}.`,
      `The shaded digit ${highlightedDigit} is in the ${placeName} place, so its value is ${highlightedDigit} × ${formatNumber(placeValues[highlightIndex])} = ${formatNumber(digitValue)}.`,
    ],
    marks: 2,
  };
}

function buildStandardToExpandedQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): QuestionItem {
  const digitCount: 5 | 6 = tier === 'support' ? 5 : 6;
  const num = generateMultiDigitNumber(rng, digitCount, tier === 'challenge');
  const terms = expandedTerms(num);
  const expanded = terms.map(formatNumber).join(' + ');

  return {
    id: `nan404-q${qNum}`,
    number: qNum,
    prompt: `Write ${formatNumber(num)} in expanded notation.`,
    answerLines: 2,
    answer: expanded,
    workingSteps: [
      `Break ${formatNumber(num)} into the value of each non-zero digit.`,
      `${formatNumber(num)} = ${expanded}`,
    ],
    marks: 1,
  };
}

function buildExpandedToStandardQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): QuestionItem {
  const digitCount: 5 | 6 = tier === 'support' ? 5 : 6;
  const num = generateMultiDigitNumber(rng, digitCount, tier !== 'support');
  const orderedTerms = expandedTerms(num);
  const shownTerms =
    tier === 'challenge' ? rng.shuffle(orderedTerms) : orderedTerms;
  const expression = shownTerms.map(formatNumber).join(' + ');

  return {
    id: `nan404-q${qNum}`,
    number: qNum,
    prompt:
      tier === 'challenge'
        ? `Combine these place-value parts (note the order!) to write the standard 6-digit numeral: ${expression}`
        : `Write the standard numeral for: ${expression}`,
    answerLines: 1,
    answer: formatNumber(num),
    workingSteps: [
      `Align each term by its place value: ${orderedTerms.map(formatNumber).join(' + ')}.`,
      `Standard numeral: ${formatNumber(num)}.`,
    ],
    marks: 1,
  };
}

function buildDhivehiReadWriteQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): QuestionItem {
  let value: number;
  if (tier === 'support') {
    // Clean 5-digit number with trailing zero (e.g., 34,500 or 52,320)
    value = rng.int(1, 9) * 10_000 + rng.int(1, 9) * 1_000 + rng.int(1, 9) * 100;
  } else if (tier === 'core') {
    value =
      rng.int(1, 9) * 100_000 +
      rng.int(1, 9) * 10_000 +
      rng.int(1, 9) * 1_000 +
      rng.int(1, 9) * 100 +
      rng.int(1, 9) * 10;
  } else {
    // Challenge: 6-digit number with internal zero placeholder
    value = generateMultiDigitNumber(rng, 6, true);
  }

  const dhivehi = numberToDhivehiWords(value);
  const english = numberToEnglishWords(value);

  return {
    id: `nan404-q${qNum}`,
    number: qNum,
    prompt:
      'Read the number written in Dhivehi below. Write it in numerals and in English words.',
    dhivehiText: dhivehi,
    answerLines: 2,
    answer: `${formatNumber(value)} (${english})`,
    workingSteps: [
      `Translate the Dhivehi place-value groups into numerals: ${formatNumber(value)}.`,
      `English words: ${english}.`,
    ],
    marks: 2,
  };
}

function buildOrderingQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): QuestionItem {
  const ascending = rng.bool(0.5);
  const directionLabel = ascending
    ? 'smallest to largest (ascending order)'
    : 'largest to smallest (descending order)';

  let values: number[];
  if (tier === 'support') {
    const baseThousands = rng.uniqueInts(4, 12, 89);
    values = baseThousands.map((t) => t * 1000 + rng.int(105, 985));
  } else if (tier === 'core') {
    const baseTenThousands = rng.uniqueInts(4, 12, 95);
    values = baseTenThousands.map((t) => t * 10_000 + rng.int(1_020, 9_890));
  } else {
    const lead = rng.int(2, 8) * 100_000;
    const mid = rng.int(1, 7) * 10_000;
    const offsets = rng.uniqueInts(4, 105, 9_850);
    values = offsets.map((o) => lead + mid + o);
  }

  const presented = rng.shuffle(values);
  const sorted = [...values].sort((a, b) => (ascending ? a - b : b - a));
  const itemContext = rng.pick(MALDIVIAN_COUNT_CONTEXTS);

  return {
    id: `nan404-q${qNum}`,
    number: qNum,
    prompt: `Order these counts of ${itemContext} from ${directionLabel}: ${presented.map(formatNumber).join(', ')}.`,
    answerLines: 2,
    answer: sorted.map(formatNumber).join(', '),
    workingSteps: [
      'Compare digits from the leftmost place value column first.',
      `${ascending ? 'Ascending' : 'Descending'} order: ${sorted.map(formatNumber).join(ascending ? ' < ' : ' > ')}.`,
    ],
    marks: 2,
  };
}

function buildWordContextWriteQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): QuestionItem {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const digitCount: 5 | 6 = tier === 'support' ? 5 : 6;
  const num = generateMultiDigitNumber(rng, digitCount, tier === 'challenge');
  const english = numberToEnglishWords(num);

  if (tier === 'challenge') {
    const digitPool = rng.uniqueInts(6, 0, 9);
    const descDigits = [...digitPool].sort((a, b) => b - a);
    const largest = Number(descDigits.join(''));
    const ascDigits = [...digitPool].sort((a, b) => a - b);
    if (ascDigits[0] === 0) {
      const firstNonZero = ascDigits.findIndex((d) => d > 0);
      ascDigits[0] = ascDigits[firstNonZero];
      ascDigits[firstNonZero] = 0;
    }
    const smallest = Number(ascDigits.join(''));

    return {
      id: `nan404-q${qNum}`,
      number: qNum,
      prompt: `Using each digit card [ ${digitPool.join(' , ')} ] exactly once, form the largest and the smallest 6-digit numbers possible.`,
      answerLines: 2,
      answer: `Largest: ${formatNumber(largest)}; Smallest: ${formatNumber(smallest)}`,
      workingSteps: [
        `For the largest number, arrange digits from greatest to least: ${formatNumber(largest)}.`,
        `For the smallest 6-digit number, place the smallest non-zero digit in the hundred-thousands place: ${formatNumber(smallest)}.`,
      ],
      marks: 2,
    };
  }

  return {
    id: `nan404-q${qNum}`,
    number: qNum,
    prompt: `A community project in ${island.display} budgeted ${formatMvr(num).replace('.00', '')}. Write this amount in English words.`,
    answerLines: 2,
    answer: `MVR ${english}`,
    workingSteps: [
      `Group the digits into thousands and ones periods: ${formatNumber(num)}.`,
      `Write in words: ${english}.`,
    ],
    marks: 1,
  };
}

export const nan404Generator: GeneratorModule = {
  outcomeCode: 'NAN404',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = [
      buildPlaceValueChartQuestion,
      buildStandardToExpandedQuestion,
      buildDhivehiReadWriteQuestion,
      buildOrderingQuestion,
      buildExpandedToStandardQuestion,
      buildWordContextWriteQuestion,
    ];

    const questions: QuestionItem[] = [];
    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      questions.push(builder(i + 1, config.tier, rng));
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Read each 5-digit number carefully using place value columns. Show your working clearly in the space provided.',
      core:
        'Read, expand, write, and order each 5-digit or 6-digit number carefully. Check the place value of every digit.',
      challenge:
        'Pay close attention to zero placeholders and place-value order in each 6-digit number. Explain or show your steps clearly.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Which place-value strategy helped you compare or read the largest number today?',
        'How did you check that your expanded notation or Dhivehi reading had no missing zero placeholders?',
        'Which question was the most challenging, and what would you explain to a classmate to help them solve it?',
      ],
    };
  },
};
