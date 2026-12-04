import {
  MALDIVIAN_COUNT_CONTEXTS,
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
 * NAN405 (Grade 4 — Number concept (N)):
 * "Make estimations and round numbers to a specified place value and use the
 * appropriate vocabulary of estimation."
 *
 * Covers rounding 4-, 5-, and 6-digit numbers to the nearest 10, 100, 1,000,
 * 10,000, and 100,000 (NIE p. 29 style, e.g. 646,289 -> 600,000), number-line
 * rounding visuals, island population & MVR estimation contexts, and
 * reverse-rounding bounds.
 */

export type RoundingPlace = 10 | 100 | 1_000 | 10_000 | 100_000;

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const PLACE_LABEL: Record<RoundingPlace, string> = {
  10: 'ten (10)',
  100: 'hundred (100)',
  1_000: 'thousand (1,000)',
  10_000: 'ten thousand (10,000)',
  100_000: 'hundred thousand (100,000)',
};

const DECIDING_PLACE_NAME: Record<RoundingPlace, string> = {
  10: 'ones',
  100: 'tens',
  1_000: 'hundreds',
  10_000: 'thousands',
  100_000: 'ten-thousands',
};

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function formatWholeMvr(n: number): string {
  return formatMvr(n).replace('.00', '');
}

/**
 * Standard half-up rounding for non-negative integers to a power-of-10 place.
 * E.g. roundHalfUp(646289, 100000) === 600000; roundHalfUp(4500, 1000) === 5000.
 */
export function roundHalfUp(n: number, place: RoundingPlace): number {
  return Math.floor((n + place / 2) / place) * place;
}

/**
 * Returns the smallest and largest whole numbers that round half-up to `target`
 * when rounded to `place`.
 */
export function roundingBounds(
  target: number,
  place: RoundingPlace,
): { smallest: number; largest: number } {
  const half = place / 2;
  return {
    smallest: Math.max(0, target - half),
    largest: target + half - 1,
  };
}

function decidingDigit(n: number, place: RoundingPlace): number {
  return Math.floor((n % place) / (place / 10));
}

function roundingSteps(n: number, place: RoundingPlace): string[] {
  const lower = Math.floor(n / place) * place;
  const upper = lower + place;
  const d = decidingDigit(n, place);
  const rounded = roundHalfUp(n, place);
  const direction = d >= 5 ? '5 or more, so round up' : 'less than 5, so round down';
  return [
    `${formatNumber(n)} lies between ${formatNumber(lower)} and ${formatNumber(upper)}.`,
    `The ${DECIDING_PLACE_NAME[place]} digit is ${d} (${direction}) → ${formatNumber(rounded)}.`,
  ];
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (4- & 5-digit, nearest 10 / 100 / 1,000, number lines)
// ---------------------------------------------------------------------------

function buildSupportNumberLineRound100(qNum: number, rng: Rng): BuiltQuestion {
  const lower = rng.int(12, 88) * 100;
  const offset = rng.int(11, 89);
  const n = lower + offset;
  const upper = lower + 100;
  const rounded = roundHalfUp(n, 100);

  return {
    signature: `sup-nl-100:${n}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Use the number line to round ${formatNumber(n)} to the nearest hundred (100).`,
      visual: {
        type: 'number-line',
        min: lower,
        max: upper,
        step: 50,
        markers: [{ value: n, label: formatNumber(n) }],
        alt: `Number line from ${formatNumber(lower)} to ${formatNumber(upper)} with midpoint ${formatNumber(lower + 50)} and marker at ${formatNumber(n)}.`,
      },
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: roundingSteps(n, 100),
      marks: 1,
    },
  };
}

function buildSupportNumberLineRound1000(qNum: number, rng: Rng): BuiltQuestion {
  const useFiveDigit = rng.bool(0.45);
  const lower = (useFiveDigit ? rng.int(12, 48) : rng.int(2, 8)) * 1_000;
  const offset = rng.int(110, 890);
  const n = lower + offset;
  const upper = lower + 1_000;
  const rounded = roundHalfUp(n, 1_000);

  return {
    signature: `sup-nl-1000:${n}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Use the number line to round ${formatNumber(n)} to the nearest thousand (1,000).`,
      visual: {
        type: 'number-line',
        min: lower,
        max: upper,
        step: 500,
        markers: [{ value: n, label: formatNumber(n) }],
        alt: `Number line from ${formatNumber(lower)} to ${formatNumber(upper)} with midpoint ${formatNumber(lower + 500)} and marker at ${formatNumber(n)}.`,
      },
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: roundingSteps(n, 1_000),
      marks: 1,
    },
  };
}

function buildSupportDirectRound(qNum: number, rng: Rng): BuiltQuestion {
  const place: RoundingPlace = rng.pick([10, 100, 1_000] as const);
  const n =
    place === 1_000
      ? rng.int(10_120, 48_890)
      : rng.int(1_214, 8_986);
  const rounded = roundHalfUp(n, place);

  return {
    signature: `sup-direct:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(n)} to the nearest ${PLACE_LABEL[place]}.`,
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: roundingSteps(n, place),
      marks: 1,
    },
  };
}

function buildSupportIslandPopulationEstimate(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const place: RoundingPlace = rng.pick([100, 1_000] as const);
  const pop = rng.int(1_240, 8_940);
  const rounded = roundHalfUp(pop, place);

  return {
    signature: `sup-pop:${island.name}:${pop}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `An island census recorded ${formatNumber(pop)} residents in ${island.display}. Estimate this population to the nearest ${PLACE_LABEL[place]}.`,
      answerLines: 1,
      answer: `About ${formatNumber(rounded)} residents`,
      workingSteps: roundingSteps(pop, place),
      marks: 1,
    },
  };
}

function buildSupportMvrEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const place: RoundingPlace = rng.pick([100, 1_000] as const);
  const a = place === 100 ? rng.int(1_120, 3_880) : rng.int(2_150, 6_850);
  const b = place === 100 ? rng.int(1_120, 3_880) : rng.int(1_150, 5_850);
  const ra = roundHalfUp(a, place);
  const rb = roundHalfUp(b, place);
  const est = ra + rb;

  return {
    signature: `sup-mvr-est:${a}+${b}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `${student}'s school spent ${formatWholeMvr(a)} on library books and ${formatWholeMvr(b)} on sports gear. Round each amount to the nearest ${PLACE_LABEL[place]} to estimate the total.`,
      answerLines: 2,
      answer: `About ${formatWholeMvr(est)}`,
      workingSteps: [
        `Round each amount: ${formatWholeMvr(a)} → ${formatWholeMvr(ra)}; ${formatWholeMvr(b)} → ${formatWholeMvr(rb)}.`,
        `Estimated total: ${formatNumber(ra)} + ${formatNumber(rb)} = ${formatWholeMvr(est)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMidpointRound(qNum: number, rng: Rng): BuiltQuestion {
  const place: RoundingPlace = rng.pick([100, 1_000] as const);
  const lower =
    place === 100 ? rng.int(14, 79) * 100 : rng.int(2, 18) * 1_000;
  const n = lower + place / 2;
  const upper = lower + place;
  const rounded = roundHalfUp(n, place);

  return {
    signature: `sup-mid:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `${formatNumber(n)} is exactly halfway between ${formatNumber(lower)} and ${formatNumber(upper)}. Round ${formatNumber(n)} to the nearest ${PLACE_LABEL[place]}.`,
      visual: {
        type: 'number-line',
        min: lower,
        max: upper,
        step: place / 2,
        markers: [{ value: n, label: formatNumber(n) }],
        alt: `Number line from ${formatNumber(lower)} to ${formatNumber(upper)} with marker at the midpoint ${formatNumber(n)}.`,
      },
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: [
        `${formatNumber(n)} is at the exact midpoint between ${formatNumber(lower)} and ${formatNumber(upper)}.`,
        `By the half-up rule (digit 5 rounds up), ${formatNumber(n)} rounds to ${formatNumber(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (5- & 6-digit, nearest 1,000 / 10,000 / 100,000)
// ---------------------------------------------------------------------------

function buildCoreNumberLineRound(qNum: number, rng: Rng): BuiltQuestion {
  const place: RoundingPlace = rng.pick([10_000, 100_000] as const);
  const lower =
    place === 100_000
      ? rng.int(1, 8) * 100_000
      : rng.int(12, 88) * 10_000;
  const offset =
    place === 100_000
      ? rng.int(12_150, 88_950)
      : rng.int(1_120, 8_890);
  const n = lower + offset;
  const upper = lower + place;
  const rounded = roundHalfUp(n, place);

  return {
    signature: `core-nl:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Use the number line to round ${formatNumber(n)} to the nearest ${PLACE_LABEL[place]}.`,
      visual: {
        type: 'number-line',
        min: lower,
        max: upper,
        step: place / 2,
        markers: [{ value: n, label: formatNumber(n) }],
        alt: `Number line from ${formatNumber(lower)} to ${formatNumber(upper)} with midpoint ${formatNumber(lower + place / 2)} and marker at ${formatNumber(n)}.`,
      },
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: roundingSteps(n, place),
      marks: 1,
    },
  };
}

function buildCoreDirectRound6Digit(qNum: number, rng: Rng): BuiltQuestion {
  const place: RoundingPlace = rng.pick([100_000, 10_000, 1_000] as const);
  const n = rng.int(124_115, 889_945);
  const rounded = roundHalfUp(n, place);

  return {
    signature: `core-6d:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(n)} to the nearest ${PLACE_LABEL[place]}.`,
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: roundingSteps(n, place),
      marks: 1,
    },
  };
}

function buildCoreMultiPlaceRound(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(142_180, 878_920);
  const p1: RoundingPlace = 1_000;
  const p2: RoundingPlace = rng.pick([10_000, 100_000] as const);
  const r1 = roundHalfUp(n, p1);
  const r2 = roundHalfUp(n, p2);

  return {
    signature: `core-multi:${n}:${p2}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(n)} to: (a) the nearest 1,000, and (b) the nearest ${formatNumber(p2)}.`,
      answerLines: 2,
      answer: `(a) ${formatNumber(r1)}; (b) ${formatNumber(r2)}`,
      workingSteps: [
        `Nearest 1,000: hundreds digit is ${decidingDigit(n, p1)} → ${formatNumber(r1)}.`,
        `Nearest ${formatNumber(p2)}: ${DECIDING_PLACE_NAME[p2]} digit is ${decidingDigit(n, p2)} → ${formatNumber(r2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreIslandContextEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const islandA = rng.pick(MALDIVIAN_ISLANDS);
  let islandB = rng.pick(MALDIVIAN_ISLANDS);
  if (islandB.name === islandA.name) {
    islandB = MALDIVIAN_ISLANDS[0].name === islandA.name ? MALDIVIAN_ISLANDS[1] : MALDIVIAN_ISLANDS[0];
  }
  const context = rng.pick(MALDIVIAN_COUNT_CONTEXTS);
  const place: RoundingPlace = rng.pick([1_000, 10_000] as const);
  const a = place === 1_000 ? rng.int(12_150, 48_850) : rng.int(112_400, 388_600);
  const b = place === 1_000 ? rng.int(11_250, 46_750) : rng.int(108_300, 365_700);
  const ra = roundHalfUp(a, place);
  const rb = roundHalfUp(b, place);
  const total = ra + rb;

  return {
    signature: `core-ctx:${a}+${b}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Records show ${formatNumber(a)} ${context} for ${islandA.display} and ${formatNumber(b)} for ${islandB.display}. Round each to the nearest ${formatNumber(place)} to estimate the combined total.`,
      answerLines: 2,
      answer: `About ${formatNumber(total)}`,
      workingSteps: [
        `Round to nearest ${formatNumber(place)}: ${formatNumber(a)} → ${formatNumber(ra)}; ${formatNumber(b)} → ${formatNumber(rb)}.`,
        `Estimated sum: ${formatNumber(ra)} + ${formatNumber(rb)} = ${formatNumber(total)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrBudgetEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const isDiff = rng.bool(0.45);
  const place: RoundingPlace = 1_000;
  const a = rng.int(42_150, 94_850);
  const b = rng.int(12_150, 38_850);
  const ra = roundHalfUp(a, place);
  const rb = roundHalfUp(b, place);
  const result = isDiff ? ra - rb : ra + rb;

  return {
    signature: `core-mvr:${isDiff ? 'sub' : 'add'}:${a}:${b}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: isDiff
        ? `An island council in ${island.display} budgeted ${formatWholeMvr(a)} and spent ${formatWholeMvr(b)}. Round each to the nearest 1,000 to estimate how much remains.`
        : `A school in ${island.display} raised ${formatWholeMvr(a)} in Term 1 and ${formatWholeMvr(b)} in Term 2. Round each to the nearest 1,000 to estimate the total raised.`,
      answerLines: 2,
      answer: `About ${formatWholeMvr(result)}`,
      workingSteps: [
        `Round to nearest 1,000: ${formatWholeMvr(a)} → ${formatWholeMvr(ra)}; ${formatWholeMvr(b)} → ${formatWholeMvr(rb)}.`,
        `Estimated ${isDiff ? 'remaining amount' : 'total'}: ${formatNumber(ra)} ${isDiff ? '−' : '+'} ${formatNumber(rb)} = ${formatWholeMvr(result)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDirectRound5Digit(qNum: number, rng: Rng): BuiltQuestion {
  const place: RoundingPlace = rng.pick([100, 1_000, 10_000] as const);
  const n = rng.int(14_125, 89_875);
  const rounded = roundHalfUp(n, place);

  return {
    signature: `core-5d:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(n)} to the nearest ${PLACE_LABEL[place]}.`,
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: roundingSteps(n, place),
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (reverse-rounding bounds, rollover, justification)
// ---------------------------------------------------------------------------

function buildChallengeReverseRoundingBounds(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const place: RoundingPlace = rng.pick([1_000, 10_000, 100_000] as const);
  const target =
    place === 100_000
      ? rng.int(2, 8) * 100_000
      : place === 10_000
        ? rng.int(12, 65) * 10_000
        : rng.int(15, 85) * 1_000;
  const { smallest, largest } = roundingBounds(target, place);

  return {
    signature: `chal-rev:${target}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `A whole number rounded to the nearest ${formatNumber(place)} is ${formatNumber(target)}. Find the smallest and largest possible whole numbers it could be.`,
      answerLines: 2,
      answer: `Smallest: ${formatNumber(smallest)}; Largest: ${formatNumber(largest)}`,
      workingSteps: [
        `Half of ${formatNumber(place)} is ${formatNumber(place / 2)}.`,
        `Smallest: ${formatNumber(target)} − ${formatNumber(place / 2)} = ${formatNumber(smallest)}.`,
        `Largest: ${formatNumber(target)} + ${formatNumber(place / 2)} − 1 = ${formatNumber(largest)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeReverseRoundingContext(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const place: RoundingPlace = rng.pick([1_000, 10_000] as const);
  const target =
    place === 10_000
      ? rng.int(2, 9) * 10_000
      : rng.int(4, 25) * 1_000;
  const { smallest, largest } = roundingBounds(target, place);

  return {
    signature: `chal-rev-ctx:${island.name}:${target}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `A report states that ${island.display} welcomed about ${formatNumber(target)} ferry passengers (rounded to the nearest ${formatNumber(place)}). What are the least and greatest exact numbers of passengers?`,
      answerLines: 2,
      answer: `Least: ${formatNumber(smallest)}; Greatest: ${formatNumber(largest)}`,
      workingSteps: [
        `Subtract half of ${formatNumber(place)} for the least: ${formatNumber(target)} − ${formatNumber(place / 2)} = ${formatNumber(smallest)}.`,
        `Add ${formatNumber(place / 2 - 1)} for the greatest: ${formatNumber(largest)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRolloverRound(qNum: number, rng: Rng): BuiltQuestion {
  const place: RoundingPlace = rng.pick([1_000, 10_000] as const);
  const lead = rng.int(2, 8);
  const n =
    place === 1_000
      ? lead * 100_000 + 99_000 + rng.int(510, 985)
      : lead * 100_000 + 90_000 + rng.int(5_120, 9_890);
  const rounded = roundHalfUp(n, place);

  return {
    signature: `chal-rollover:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Round ${formatNumber(n)} to the nearest ${PLACE_LABEL[place]}. Watch how the 9s regroup!`,
      answerLines: 1,
      answer: formatNumber(rounded),
      workingSteps: [
        `The ${DECIDING_PLACE_NAME[place]} digit is ${decidingDigit(n, place)} (≥ 5), so round up.`,
        `Regrouping across the 9s gives ${formatNumber(rounded)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeReasonablenessCheck(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const a = rng.int(24_120, 58_850);
  const b = rng.int(16_150, 38_850);
  const ra = roundHalfUp(a, 1_000);
  const rb = roundHalfUp(b, 1_000);
  const est = ra + rb;
  const exact = a + b;
  const isError = rng.bool(0.6);
  const claimed = isError ? exact - 10_000 : exact;

  return {
    signature: `chal-reason:${a}+${b}:${isError}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `${student} calculated ${formatWholeMvr(a)} + ${formatWholeMvr(b)} and got ${formatWholeMvr(claimed)}. Estimate to the nearest 1,000 and state whether ${student}'s answer is reasonable.`,
      answerLines: 2,
      answer: `Estimate: ${formatWholeMvr(est)}; ${isError ? 'Not reasonable' : 'Reasonable'}`,
      workingSteps: [
        `Round to nearest 1,000: ${formatNumber(ra)} + ${formatNumber(rb)} = ${formatNumber(est)}.`,
        isError
          ? `${formatNumber(claimed)} is about 10,000 too low compared to the estimate ${formatNumber(est)}, so it is not reasonable.`
          : `${formatNumber(claimed)} is very close to the estimate ${formatNumber(est)}, so it is reasonable.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOverUnderEstimate(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const bothUp = rng.bool(0.5);
  const a = bothUp ? rng.int(12, 45) * 1_000 + rng.int(620, 940) : rng.int(12, 45) * 1_000 + rng.int(110, 390);
  const b = bothUp ? rng.int(11, 39) * 1_000 + rng.int(580, 910) : rng.int(11, 39) * 1_000 + rng.int(120, 380);
  const ra = roundHalfUp(a, 1_000);
  const rb = roundHalfUp(b, 1_000);
  const est = ra + rb;
  const verdict = bothUp ? 'Overestimate' : 'Underestimate';

  return {
    signature: `chal-overunder:${a}+${b}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `Estimate ${formatNumber(a)} + ${formatNumber(b)} by rounding both numbers to the nearest 1,000. State whether your estimate is an overestimate or an underestimate.`,
      answerLines: 2,
      answer: `${formatNumber(est)} (${verdict})`,
      workingSteps: [
        `${formatNumber(a)} → ${formatNumber(ra)} and ${formatNumber(b)} → ${formatNumber(rb)}; sum = ${formatNumber(est)}.`,
        `Both numbers were rounded ${bothUp ? 'up' : 'down'}, so ${formatNumber(est)} is an ${verdict.toLowerCase()}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNumberLineReverse(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const place: RoundingPlace = rng.pick([10_000, 100_000] as const);
  const lower =
    place === 100_000 ? rng.int(2, 7) * 100_000 : rng.int(15, 75) * 10_000;
  const upper = lower + place;
  const mid = lower + place / 2;
  const roundUp = rng.bool(0.5);
  const n = roundUp
    ? mid + rng.int(place * 0.05, place * 0.42)
    : lower + rng.int(place * 0.08, place * 0.45);
  const rounded = roundHalfUp(n, place);

  return {
    signature: `chal-nl-rev:${n}:${place}`,
    question: {
      id: `nan405-q${qNum}`,
      number: qNum,
      prompt: `On the number line, ${formatNumber(n)} lies between ${formatNumber(lower)} and ${formatNumber(upper)}. Round it to the nearest ${formatNumber(place)} and find how far it is from that rounded value.`,
      visual: {
        type: 'number-line',
        min: lower,
        max: upper,
        step: place / 2,
        markers: [{ value: n, label: formatNumber(n) }],
        alt: `Number line from ${formatNumber(lower)} to ${formatNumber(upper)} with marker at ${formatNumber(n)}.`,
      },
      answerLines: 2,
      answer: `${formatNumber(rounded)}; distance: ${formatNumber(Math.abs(rounded - n))}`,
      workingSteps: [
        ...roundingSteps(n, place),
        `Distance = |${formatNumber(rounded)} − ${formatNumber(n)}| = ${formatNumber(Math.abs(rounded - n))}.`,
      ],
      marks: 2,
    },
  };
}

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportNumberLineRound100,
    buildSupportNumberLineRound1000,
    buildSupportDirectRound,
    buildSupportIslandPopulationEstimate,
    buildSupportMvrEstimate,
    buildSupportMidpointRound,
  ],
  core: [
    buildCoreNumberLineRound,
    buildCoreDirectRound6Digit,
    buildCoreMultiPlaceRound,
    buildCoreIslandContextEstimate,
    buildCoreMvrBudgetEstimate,
    buildCoreDirectRound5Digit,
  ],
  challenge: [
    buildChallengeReverseRoundingBounds,
    buildChallengeRolloverRound,
    buildChallengeReverseRoundingContext,
    buildChallengeReasonablenessCheck,
    buildChallengeOverUnderEstimate,
    buildChallengeNumberLineReverse,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the number lines and the deciding digit to round each 4- or 5-digit number carefully.',
  core:
    'Round each 5- or 6-digit number to the specified place value and show your estimation steps clearly.',
  challenge:
    'Use half-up rounding bounds, regrouping, and estimation reasoning to solve each problem.',
};

export const nan405Generator: GeneratorModule = {
  outcomeCode: 'NAN405',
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
        'Which digit do you always check when rounding to the nearest 10,000 or 100,000, and why?',
        'When is an estimate more useful than an exact calculation in everyday island life or MVR shopping?',
        'How can you tell before calculating whether rounding both numbers will produce an overestimate or an underestimate?',
      ],
    };
  },
};
