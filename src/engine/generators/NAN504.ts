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
 * NAN504 (Grade 5 — Number concept (N)):
 * Recognize, read, write, expand, and order 7- and 8-digit numbers
 * (up to 99,999,999) in English and Dhivehi.
 */

const PLACE_NAMES_7 = [
  'millions',
  'hundred thousands',
  'ten thousands',
  'thousands',
  'hundreds',
  'tens',
  'ones',
] as const;

const PLACE_NAMES_8 = [
  'ten millions',
  'millions',
  'hundred thousands',
  'ten thousands',
  'thousands',
  'hundreds',
  'tens',
  'ones',
] as const;

const PLACE_VALUES_7 = [
  1_000_000, 100_000, 10_000, 1_000, 100, 10, 1,
] as const;

const PLACE_VALUES_8 = [
  10_000_000, 1_000_000, 100_000, 10_000, 1_000, 100, 10, 1,
] as const;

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

export function numberToEnglishWordsG5(n: number): string {
  if (n === 0) return 'Zero';
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const rest = n % 1_000;

  const segments: string[] = [];
  if (millions > 0) {
    segments.push(`${underThousandToWords(millions)} million`);
  }
  if (thousands > 0) {
    segments.push(`${underThousandToWords(thousands)} thousand`);
  }
  if (rest > 0) {
    const restWords = underThousandToWords(rest);
    if ((millions > 0 || thousands > 0) && rest < 100) {
      segments.push(`and ${restWords}`);
    } else {
      segments.push(restWords);
    }
  }

  let sentence = '';
  for (let i = 0; i < segments.length; i++) {
    if (i === 0) {
      sentence = segments[i];
    } else if (segments[i].startsWith('and ')) {
      sentence += ` ${segments[i]}`;
    } else {
      sentence += `, ${segments[i]}`;
    }
  }
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function expandedTermsG5(n: number): number[] {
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

function toDigits(n: number, length: 7 | 8): number[] {
  return String(n)
    .padStart(length, '0')
    .split('')
    .map((d) => Number(d));
}

function generateLargeNumber(
  rng: Rng,
  digitCount: 7 | 8,
  zeroCount: number,
): number {
  const digits: number[] = [rng.int(1, 9)];
  for (let i = 1; i < digitCount; i++) {
    digits.push(rng.int(1, 9));
  }
  if (zeroCount > 0) {
    const positions = rng.uniqueInts(
      Math.min(zeroCount, digitCount - 2),
      1,
      digitCount - 2,
    );
    for (const pos of positions) {
      digits[pos] = 0;
    }
  }
  return Number(digits.join(''));
}

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function buildPlaceValueChartQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const digitCount: 7 | 8 = tier === 'support' ? 7 : 8;
  const zeroCount = tier === 'challenge' ? 2 : tier === 'core' ? 1 : 0;
  const num = generateLargeNumber(rng, digitCount, zeroCount);
  const digits = toDigits(num, digitCount);
  const nonZeroIndices = digits
    .map((d, idx) => (d > 0 ? idx : -1))
    .filter((idx) => idx >= 0);
  const highlightIndex = rng.pick(nonZeroIndices);
  const placeNames = digitCount === 8 ? PLACE_NAMES_8 : PLACE_NAMES_7;
  const placeValues = digitCount === 8 ? PLACE_VALUES_8 : PLACE_VALUES_7;
  const highlightedDigit = digits[highlightIndex];
  const placeName = placeNames[highlightIndex];
  const digitValue = highlightedDigit * placeValues[highlightIndex];

  return {
    signature: `pv-${num}-${highlightIndex}`,
    item: {
      id: `nan504-q${qNum}`,
      number: qNum,
      prompt: `Study this ${digitCount}-digit place-value chart (shaded digit ${highlightedDigit} in column ${highlightIndex + 1}). Write the full number in numerals, and state the place and value of the shaded digit.`,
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
        `Read the ${digitCount} columns from left to right: ${formatNumber(num)}.`,
        `Shaded digit ${highlightedDigit} is in the ${placeName} place: ${highlightedDigit} × ${formatNumber(placeValues[highlightIndex])} = ${formatNumber(digitValue)}.`,
      ],
      marks: 2,
    },
  };
}

function buildStandardToExpandedQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const digitCount: 7 | 8 = tier === 'support' ? 7 : 8;
  const zeroCount = tier === 'challenge' ? 2 : tier === 'core' ? 1 : 0;
  const num = generateLargeNumber(rng, digitCount, zeroCount);
  const terms = expandedTermsG5(num);
  const expanded = terms.map(formatNumber).join(' + ');

  return {
    signature: `std2exp-${num}`,
    item: {
      id: `nan504-q${qNum}`,
      number: qNum,
      prompt: `Write ${formatNumber(num)} in expanded notation.`,
      answerLines: 2,
      answer: expanded,
      workingSteps: [
        `List the place value of every non-zero digit in ${formatNumber(num)}.`,
        `${formatNumber(num)} = ${expanded}`,
      ],
      marks: 2,
    },
  };
}

function buildExpandedToStandardQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const digitCount: 7 | 8 = tier === 'support' ? 7 : 8;
  const zeroCount = tier === 'support' ? 1 : 2;
  const num = generateLargeNumber(rng, digitCount, zeroCount);
  const orderedTerms = expandedTermsG5(num);
  let shownTerms = orderedTerms;
  if (tier === 'challenge') {
    shownTerms = rng.shuffle(orderedTerms);
    if (shownTerms.every((v, idx) => v === orderedTerms[idx]) && shownTerms.length > 1) {
      const tmp = shownTerms[0];
      shownTerms[0] = shownTerms[1];
      shownTerms[1] = tmp;
    }
  }
  const expression = shownTerms.map(formatNumber).join(' + ');

  return {
    signature: `exp2std-${num}`,
    item: {
      id: `nan504-q${qNum}`,
      number: qNum,
      prompt:
        tier === 'challenge'
          ? `Combine these shuffled place-value parts to write the standard 8-digit numeral: ${expression}`
          : `Write the standard numeral for: ${expression}`,
      answerLines: 1,
      answer: formatNumber(num),
      workingSteps: [
        `Order the parts from greatest place value to ones: ${orderedTerms.map(formatNumber).join(' + ')}.`,
        `Place 0 in any missing columns to get ${formatNumber(num)}.`,
      ],
      marks: 1,
    },
  };
}

function buildDhivehiReadWriteQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  let value: number;
  if (tier === 'support') {
    value =
      rng.int(1, 9) * 1_000_000 +
      rng.int(1, 9) * 100_000 +
      rng.int(1, 9) * 10_000 +
      rng.int(1, 9) * 1_000 +
      rng.int(1, 9) * 100;
  } else if (tier === 'core') {
    value =
      rng.int(1, 8) * 10_000_000 +
      rng.int(1, 9) * 1_000_000 +
      rng.int(1, 9) * 100_000 +
      rng.int(1, 9) * 10_000 +
      rng.int(1, 9) * 1_000 +
      rng.int(1, 9) * 10;
  } else {
    value = generateLargeNumber(rng, 8, 2);
  }

  const dhivehi = numberToDhivehiWords(value);
  const english = numberToEnglishWordsG5(value);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `dhivehi-${value}`,
    item: {
      id: `nan504-q${qNum}`,
      number: qNum,
      prompt: `Read this ${island.display} report figure written in Dhivehi below. Write it in numerals and in English words.`,
      dhivehiText: dhivehi,
      answerLines: 2,
      answer: `${formatNumber(value)} (${english})`,
      workingSteps: [
        `Group the Dhivehi scales (މިލިއަން, ލައްކަ, ހާސް, ސަތޭކަ) into digits: ${formatNumber(value)}.`,
        `English words: ${english}.`,
      ],
      marks: 2,
    },
  };
}

function buildOrderingQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const ascending = rng.bool(0.5);
  const directionLabel = ascending
    ? 'smallest to largest (ascending)'
    : 'largest to smallest (descending)';

  let values: number[];
  if (tier === 'support') {
    const baseMillions = rng.uniqueInts(4, 1, 9);
    values = baseMillions.map(
      (m) => m * 1_000_000 + rng.int(100, 999) * 1_000 + rng.int(105, 985),
    );
  } else if (tier === 'core') {
    const tenMil = rng.int(1, 8) * 10_000_000;
    const baseMil = rng.uniqueInts(4, 1, 9);
    values = baseMil.map(
      (m) => tenMil + m * 1_000_000 + rng.int(10, 98) * 10_000 + rng.int(105, 985),
    );
  } else {
    // Close ordering: share both ten-millions and millions digits
    const prefix = rng.int(12, 89) * 1_000_000;
    const offsets = rng.uniqueInts(4, 10_200, 985_000);
    values = offsets.map((o) => prefix + o);
  }

  const presented = rng.shuffle(values);
  const sorted = [...values].sort((a, b) => (ascending ? a - b : b - a));
  const context = rng.pick(MALDIVIAN_COUNT_CONTEXTS);

  return {
    signature: `order-${ascending}-${sorted.join(',')}`,
    item: {
      id: `nan504-q${qNum}`,
      number: qNum,
      prompt: `Order these counts of ${context} from ${directionLabel}: ${presented.map(formatNumber).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map(formatNumber).join(', '),
      workingSteps: [
        'Compare digits from the leftmost column (ten millions / millions) moving right.',
        `${ascending ? 'Ascending' : 'Descending'}: ${sorted.map(formatNumber).join(ascending ? ' < ' : ' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildWordContextOrDigitCardQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'challenge') {
    const digitPool = rng.uniqueInts(8, 0, 9);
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
      signature: `cards-${descDigits.join('')}`,
      item: {
        id: `nan504-q${qNum}`,
        number: qNum,
        prompt: `Use each digit card [ ${digitPool.join(' , ')} ] once to make the largest and smallest 8-digit numbers.`,
        answerLines: 2,
        answer: `Largest: ${formatNumber(largest)}; Smallest: ${formatNumber(smallest)}`,
        workingSteps: [
          `Largest: place digits from greatest to least → ${formatNumber(largest)}.`,
          `Smallest: place the smallest non-zero digit in ten millions, then ascending → ${formatNumber(smallest)}.`,
        ],
        marks: 2,
      },
    };
  }

  const island = rng.pick(MALDIVIAN_ISLANDS);
  const digitCount: 7 | 8 = tier === 'support' ? 7 : 8;
  const num = generateLargeNumber(rng, digitCount, tier === 'core' ? 1 : 0);
  const english = numberToEnglishWordsG5(num);

  return {
    signature: `word-${num}`,
    item: {
      id: `nan504-q${qNum}`,
      number: qNum,
      prompt: `A harbour upgrade in ${island.display} cost ${formatMvr(num).replace('.00', '')}. Write this amount in English words.`,
      answerLines: 2,
      answer: `MVR ${english}`,
      workingSteps: [
        `Split ${formatNumber(num)} into millions, thousands, and ones periods.`,
        `In words: ${english}.`,
      ],
      marks: 1,
    },
  };
}

export const nan504Generator: GeneratorModule = {
  outcomeCode: 'NAN504',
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
      buildWordContextOrDigitCardQuestion,
    ];

    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let built: BuiltItem | null = null;
      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = builder(i + 1, config.tier, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.item.prompt)
        ) {
          built = candidate;
          seenSignatures.add(candidate.signature);
          seenPrompts.add(candidate.item.prompt);
          break;
        }
      }
      if (!built) {
        built = builder(i + 1, config.tier, rng);
        seenSignatures.add(built.signature);
        seenPrompts.add(built.item.prompt);
      }
      questions.push(built.item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Read each 7-digit number using place-value columns up to millions. Show your working clearly.',
      core:
        'Read, expand, write, and order each 8-digit number carefully in English and Dhivehi.',
      challenge:
        'Watch for zero placeholders and shuffled place values in 8-digit numbers up to 99,999,999.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does grouping digits into millions, thousands, and ones help you read 8-digit numbers accurately?',
        'How did you make sure no non-zero digit was missed in expanded notation or Dhivehi words?',
        'When ordering close 8-digit numbers, how did you decide which column settled the order?',
      ],
    };
  },
};
