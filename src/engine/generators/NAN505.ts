import {
  MALDIVIAN_COUNT_CONTEXTS,
  MALDIVIAN_ISLANDS,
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
 * NAN505 (Grade 5 — Number concept (N)):
 * Estimate and round 6- to 8-digit numbers to specified place values including
 * nearest hundred thousand and nearest million (NIE p. 45 style), estimation
 * contexts, and Challenge upper/lower rounding bounds.
 */

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Exact half-up integer rounding to a power-of-10 place value (e.g. 100_000 or 1_000_000).
 */
export function roundToPlace(n: number, place: number): number {
  return Math.floor((n + place / 2) / place) * place;
}

function placeLabel(place: number): string {
  switch (place) {
    case 1_000:
      return 'nearest thousand';
    case 10_000:
      return 'nearest ten thousand';
    case 100_000:
      return 'nearest hundred thousand';
    case 1_000_000:
      return 'nearest million';
    default:
      return `nearest ${formatNumber(place)}`;
  }
}

function decidingDigitInfo(
  n: number,
  place: number,
): { digit: number; placeName: string; action: string } {
  const decidingPlace = place / 10;
  const digit = Math.floor(n / decidingPlace) % 10;
  const names: Record<number, string> = {
    100: 'hundreds',
    1_000: 'thousands',
    10_000: 'ten-thousands',
    100_000: 'hundred-thousands',
  };
  const placeName = names[decidingPlace] ?? `${formatNumber(decidingPlace)}s`;
  const action =
    digit >= 5
      ? `${digit} ≥ 5, so round up`
      : `${digit} < 5, so keep the digit and round down`;
  return { digit, placeName, action };
}

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function generateNumForTier(
  rng: Rng,
  tier: DifficultyTier,
  place: number,
): number {
  if (tier === 'support') {
    if (place === 1_000_000) {
      return rng.int(1, 8) * 1_000_000 + rng.int(102_100, 898_900);
    }
    return rng.int(1, 8) * 100_000 + rng.int(10_200, 89_800);
  }
  if (tier === 'core') {
    // 7- and 8-digit numbers, NIE p. 45 style (e.g. 4,562,145 -> 5,000,000)
    const is8Digit = rng.bool(0.5);
    const min = is8Digit ? 10_100_000 : 1_100_000;
    const max = is8Digit ? 89_899_999 : 9_899_999;
    return rng.int(min, max);
  }
  // Challenge: include 9-rollover cases (e.g. 19,962,410 -> 20,000,000)
  if (rng.bool(0.45)) {
    const base = rng.int(1, 8) * 10_000_000 + 9_000_000;
    if (place === 100_000) {
      return base + 900_000 + rng.int(51_000, 98_999);
    }
    return base + rng.int(510_000, 989_999);
  }
  return rng.int(10_050_000, 98_949_999);
}

function buildDirectRoundQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const places =
    tier === 'support'
      ? [10_000, 100_000, 1_000_000]
      : [100_000, 1_000_000];
  const place = rng.pick(places);
  const num = generateNumForTier(rng, tier, place);
  const rounded = roundToPlace(num, place);
  const info = decidingDigitInfo(num, place);

  return {
    signature: `direct-${num}-${place}`,
    item: {
      id: `nan505-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(num)} to the ${placeLabel(place)}.`,
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: [
        `Check the ${info.placeName} digit (${info.digit}): ${info.action}.`,
        `${formatNumber(num)} rounds to ${formatNumber(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildContextRoundQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const context = rng.pick(MALDIVIAN_COUNT_CONTEXTS);
  const place =
    tier === 'support'
      ? rng.pick([100_000, 1_000_000])
      : rng.pick([100_000, 1_000_000]);
  const num =
    tier === 'support'
      ? rng.int(1_120_000, 8_890_000)
      : rng.int(2_150_000, 48_950_000);
  const rounded = roundToPlace(num, place);
  const info = decidingDigitInfo(num, place);

  return {
    signature: `ctx-${num}-${place}`,
    item: {
      id: `nan505-q${qNum}`,
      number: qNum,
      prompt: `A report recorded ${formatNumber(num)} ${context} near ${island.display}. Round this figure to the ${placeLabel(place)}.`,
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: [
        `Look at the ${info.placeName} digit (${info.digit}): ${info.action}.`,
        `Rounded figure: ${formatNumber(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildEstimateCalculationQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const isAddition = rng.bool(0.55);
  const place = tier === 'support' ? 100_000 : 1_000_000;
  let a: number;
  let b: number;

  if (tier === 'support') {
    a = rng.int(420_000, 890_000);
    b = rng.int(120_000, 390_000);
  } else if (tier === 'core') {
    a = rng.int(4_150_000, 9_850_000);
    b = rng.int(1_250_000, 3_850_000);
  } else {
    a = rng.int(15_250_000, 48_850_000);
    b = rng.int(4_150_000, 14_850_000);
  }

  const rA = roundToPlace(a, place);
  const rB = roundToPlace(b, place);
  const estimate = isAddition ? rA + rB : rA - rB;
  const opWord = isAddition ? 'sum' : 'difference';
  const opSym = isAddition ? '+' : '−';
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `est-${isAddition}-${a}-${b}-${place}`,
    item: {
      id: `nan505-q${qNum}`,
      number: qNum,
      prompt: `Estimate the ${opWord} of ${formatMvr(a).replace('.00', '')} and ${formatMvr(b).replace('.00', '')} for a ${island.display} project by rounding each to the ${placeLabel(place)} first.`,
      answerLines: 2,
      answer: `MVR ${formatNumber(estimate)}`,
      workingSteps: [
        `Round to ${placeLabel(place)}: ${formatNumber(rA)} and ${formatNumber(rB)}.`,
        `Estimate: ${formatNumber(rA)} ${opSym} ${formatNumber(rB)} = MVR ${formatNumber(estimate)}.`,
      ],
      marks: 2,
    },
  };
}

function buildDualPlaceRoundQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const num =
    tier === 'support'
      ? rng.int(1_150_000, 8_850_000)
      : tier === 'core'
        ? rng.int(3_120_000, 29_850_000)
        : rng.int(12_450_000, 89_960_000);
  const toHundredThousand = roundToPlace(num, 100_000);
  const toMillion = roundToPlace(num, 1_000_000);

  return {
    signature: `dual-${num}`,
    item: {
      id: `nan505-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(num)} to: (a) the nearest hundred thousand, and (b) the nearest million.`,
      answerLines: 2,
      answer: `(a) ${formatNumber(toHundredThousand)}; (b) ${formatNumber(toMillion)}`,
      workingSteps: [
        `Nearest hundred thousand: check ten-thousands digit → ${formatNumber(toHundredThousand)}.`,
        `Nearest million: check hundred-thousands digit → ${formatNumber(toMillion)}.`,
      ],
      marks: 2,
    },
  };
}

function buildBoundsOrMatchQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'challenge') {
    const place = rng.pick([100_000, 1_000_000]);
    const target =
      place === 1_000_000
        ? rng.int(3, 45) * 1_000_000
        : rng.int(12, 85) * 100_000;
    const half = place / 2;
    const lower = target - half;
    const upper = target + half - 1;

    return {
      signature: `bounds-${target}-${place}`,
      item: {
        id: `nan505-q${qNum}`,
        number: qNum,
        prompt: `A whole number rounded to the ${placeLabel(place)} is ${formatNumber(target)}. Find the smallest and largest possible whole numbers it could be.`,
        answerLines: 2,
        answer: `Smallest: ${formatNumber(lower)}; Largest: ${formatNumber(upper)}`,
        workingSteps: [
          `Half of ${formatNumber(place)} is ${formatNumber(half)}.`,
          `Smallest that rounds up: ${formatNumber(target)} − ${formatNumber(half)} = ${formatNumber(lower)}.`,
          `Largest that rounds down: ${formatNumber(target)} + ${formatNumber(half)} − 1 = ${formatNumber(upper)}.`,
        ],
        marks: 2,
      },
    };
  }

  const place = tier === 'support' ? 100_000 : 1_000_000;
  const target =
    place === 1_000_000
      ? rng.int(3, 18) * 1_000_000
      : rng.int(12, 48) * 100_000;
  const half = place / 2;
  const correct = target + rng.int(-half + 15_000, half - 15_000);
  const wrongLow = target - half - rng.int(20_000, 180_000);
  const wrongHigh = target + half + rng.int(20_000, 180_000);
  const options = rng.shuffle([correct, wrongLow, wrongHigh]);

  return {
    signature: `match-${target}-${correct}`,
    item: {
      id: `nan505-q${qNum}`,
      number: qNum,
      prompt: `Which of these numbers rounds to ${formatNumber(target)} to the ${placeLabel(place)}? ${options.map(formatNumber).join('  |  ')}`,
      answerLines: 1,
      answer: formatNumber(correct),
      workingSteps: [
        `Numbers between ${formatNumber(target - half)} and ${formatNumber(target + half - 1)} round to ${formatNumber(target)}.`,
        `Only ${formatNumber(correct)} lies in this range.`,
      ],
      marks: 1,
    },
  };
}

export const nan505Generator: GeneratorModule = {
  outcomeCode: 'NAN505',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = [
      buildDirectRoundQuestion,
      buildContextRoundQuestion,
      buildEstimateCalculationQuestion,
      buildDualPlaceRoundQuestion,
      buildBoundsOrMatchQuestion,
    ];

    const seenSignatures = new Set<string>();
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let built: BuiltItem | null = null;
      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = builder(i + 1, config.tier, rng);
        if (!seenSignatures.has(candidate.signature)) {
          built = candidate;
          seenSignatures.add(candidate.signature);
          break;
        }
      }
      if (!built) {
        built = builder(i + 1, config.tier, rng);
      }
      questions.push(built.item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Underline the rounding place and check the digit to its right (5 or more rounds up).',
      core:
        'Round each 7- or 8-digit number to the stated place value and use rounded figures to estimate.',
      challenge:
        'Apply rounding rules carefully, including 9-digit rollovers and exact lower/upper rounding bounds.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Which digit do you always check when rounding a number to the nearest million?',
        'Why is rounding to the nearest hundred thousand useful when estimating a national or atoll budget?',
        'How did you find the smallest and largest numbers that round to a given million?',
      ],
    };
  },
};
