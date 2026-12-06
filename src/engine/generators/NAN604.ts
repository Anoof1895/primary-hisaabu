import {
  MALDIVIAN_COUNT_CONTEXTS,
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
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
 * NAN604 (Grade 6 — Number concept (N), NIE p. 53):
 * "Round numbers to a specified place value (include rounding decimals),
 * e.g. round 6 462 893 to the nearest million and use vocabulary related to estimation."
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmtWhole(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Exact half-up rounding of a non-negative integer to the nearest `place`
 * (e.g. 1_000, 10_000, 100_000, 1_000_000).
 */
function roundWholeToPlace(n: number, place: number): number {
  return Math.floor((n + Math.floor(place / 2)) / place) * place;
}

/**
 * Exact half-up rounding of an integer-scaled decimal `scaledInt / 10^fromDp`
 * to `toDp` decimal places. Returns the rounded scaled integer at `toDp`.
 */
function roundScaledInt(
  scaledInt: number,
  fromDp: number,
  toDp: number,
): number {
  const shift = fromDp - toDp;
  if (shift <= 0) return scaledInt;
  const divisor = 10 ** shift;
  return Math.floor((scaledInt + Math.floor(divisor / 2)) / divisor);
}

function digitsOf(n: number): number[] {
  return String(n)
    .split('')
    .map((ch) => Number(ch));
}

function placeName(place: number): string {
  switch (place) {
    case 1_000:
      return 'thousand';
    case 10_000:
      return 'ten thousand';
    case 100_000:
      return 'hundred thousand';
    case 1_000_000:
      return 'million';
    default:
      return fmtWhole(place);
  }
}

function deciderDigitForWhole(n: number, place: number): number {
  const nextPlace = Math.floor(place / 10);
  return Math.floor(n / nextPlace) % 10;
}

function buildDecimalTickLabels(
  baseScaled: number,
  dp: number,
): Record<string, string> {
  const labels: Record<string, string> = {};
  for (let i = 0; i <= 10; i++) {
    labels[String(i)] = formatScaledDecimal(baseScaled + i, dp, false);
  }
  return labels;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (6-digit whole numbers & 1-d.p. decimals)
// ---------------------------------------------------------------------------

function buildSupportPlaceValueWhole(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(120_000, 985_000);
  const place = rng.pick([10_000, 100_000] as const);
  const rounded = roundWholeToPlace(n, place);
  const digits = digitsOf(n); // 6 digits: [HTh, TTh, Th, H, T, O]
  const highlightIndex = place === 100_000 ? 0 : 1;
  const decider = deciderDigitForWhole(n, place);
  const direction = decider >= 5 ? 'round up' : 'round down';

  return {
    signature: `sup-pv:${n}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Use the place-value chart below to round ${fmtWhole(n)} to the nearest ${placeName(place)}.`,
      visual: {
        type: 'place-value-chart',
        digits,
        highlightIndex,
        showLabels: true,
        alt: `Six-digit place-value chart for ${fmtWhole(n)} with the ${placeName(place)} column highlighted.`,
      },
      answerLines: 1,
      answer: fmtWhole(rounded),
      workingSteps: [
        `Identify the ${placeName(place)} digit (${digits[highlightIndex]}) and look at the digit to its right (${decider}).`,
        `Since ${decider} is ${decider >= 5 ? '5 or more' : 'less than 5'}, ${direction}: ${fmtWhole(n)} ≈ ${fmtWhole(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLineWhole(qNum: number, rng: Rng): BuiltQuestion {
  const baseTenThousands = rng.int(12, 88);
  const lo = baseTenThousands * 10_000;
  const hi = lo + 10_000;
  const offsetThousands = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const n = lo + offsetThousands * 1_000;
  const rounded = roundWholeToPlace(n, 10_000);

  const tickLabels: Record<string, string> = {};
  for (let i = 0; i <= 10; i++) {
    tickLabels[String(i)] = fmtWhole(lo + i * 1_000);
  }

  return {
    signature: `sup-nl-whole:${n}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Look at the number line from ${fmtWhole(lo)} to ${fmtWhole(hi)}. Round ${fmtWhole(n)} to the nearest ten thousand.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 10,
        step: 1,
        tickLabels,
        markers: [{ value: offsetThousands, label: fmtWhole(n) }],
        alt: `Number line from ${fmtWhole(lo)} to ${fmtWhole(hi)} marking ${fmtWhole(n)}.`,
      },
      answerLines: 1,
      answer: fmtWhole(rounded),
      workingSteps: [
        `The halfway point between ${fmtWhole(lo)} and ${fmtWhole(hi)} is ${fmtWhole(lo + 5_000)}.`,
        `${fmtWhole(n)} is ${offsetThousands >= 5 ? 'at or past' : 'before'} halfway, so it rounds to ${fmtWhole(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDecimalNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(3, 24);
  const tenth = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const scaled = whole * 10 + tenth;
  const decText = formatScaledDecimal(scaled, 1, false);
  const rounded = roundScaledInt(scaled, 1, 0);
  const tickLabels = buildDecimalTickLabels(whole * 10, 1);

  return {
    signature: `sup-nl-dec:${scaled}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Use the number line below to round ${decText} to the nearest whole number.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 10,
        step: 1,
        tickLabels,
        markers: [{ value: tenth, label: decText }],
        alt: `Number line from ${whole}.0 to ${whole + 1}.0 with ${decText} marked.`,
      },
      answerLines: 1,
      answer: String(rounded),
      workingSteps: [
        `Look at the tenths digit of ${decText}, which is ${tenth}.`,
        `Since ${tenth} is ${tenth >= 5 ? '5 or more, round up' : 'less than 5, round down'} to ${rounded}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMaldivesWhole(qNum: number, rng: Rng): BuiltQuestion {
  const context = rng.pick(MALDIVIAN_COUNT_CONTEXTS);
  const n = rng.int(115_000, 895_000);
  const place = rng.pick([10_000, 100_000] as const);
  const rounded = roundWholeToPlace(n, place);
  const decider = deciderDigitForWhole(n, place);

  return {
    signature: `sup-mv-whole:${n}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `An atoll report recorded ${fmtWhole(n)} ${context}. Approximately how many is this to the nearest ${placeName(place)}?`,
      answerLines: 1,
      answer: fmtWhole(rounded),
      workingSteps: [
        `Round ${fmtWhole(n)} to the nearest ${placeName(place)}.`,
        `The deciding digit is ${decider}, so the estimate is approximately ${fmtWhole(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDecimalContext(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const whole = rng.int(18, 45);
  const tenth = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const scaled = whole * 10 + tenth;
  const decText = formatScaledDecimal(scaled, 1, false);
  const rounded = roundScaledInt(scaled, 1, 0);
  const measure = rng.pick([
    { desc: `noon feels-like temperature in ${island.display}`, unit: '°C' },
    { desc: `fresh skipjack tuna catch landed at ${island.display}`, unit: 'kg' },
    { desc: `distance across the lagoon near ${island.display}`, unit: 'km' },
  ] as const);

  return {
    signature: `sup-dec-ctx:${scaled}:${measure.unit}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `The ${measure.desc} was ${decText} ${measure.unit}. About how many ${measure.unit} is this to the nearest whole number?`,
      answerLines: 1,
      answer: `${rounded} ${measure.unit}`,
      workingSteps: [
        `Check the tenths digit in ${decText}: it is ${tenth}.`,
        `${tenth >= 5 ? 'Round up' : 'Round down'} to the nearest whole number: about ${rounded} ${measure.unit}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDirectWhole(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(105_000, 994_000);
  const place = rng.pick([1_000, 10_000, 100_000] as const);
  const rounded = roundWholeToPlace(n, place);
  const decider = deciderDigitForWhole(n, place);

  return {
    signature: `sup-direct:${n}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Estimate ${fmtWhole(n)} by rounding it to the nearest ${placeName(place)}.`,
      answerLines: 1,
      answer: fmtWhole(rounded),
      workingSteps: [
        `Look at the digit immediately right of the ${placeName(place)} place: ${decider}.`,
        `Rounding ${decider >= 5 ? 'up' : 'down'} gives ${fmtWhole(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (up to millions & decimals to nearest whole, 1 d.p., 2 d.p.)
// ---------------------------------------------------------------------------

function buildCoreMillionsPlaceValue(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(1_150_000, 8_949_999);
  const place = rng.pick([100_000, 1_000_000] as const);
  const rounded = roundWholeToPlace(n, place);
  const digits = digitsOf(n); // 7 digits: [M, HTh, TTh, Th, H, T, O]
  const highlightIndex = place === 1_000_000 ? 0 : 1;
  const decider = deciderDigitForWhole(n, place);

  return {
    signature: `core-pv-mil:${n}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Use the place-value chart to round ${fmtWhole(n)} to the nearest ${placeName(place)}.`,
      visual: {
        type: 'place-value-chart',
        digits,
        highlightIndex,
        showLabels: true,
        alt: `Seven-digit place-value chart for ${fmtWhole(n)} highlighting the ${placeName(place)} column.`,
      },
      answerLines: 1,
      answer: fmtWhole(rounded),
      workingSteps: [
        `The ${placeName(place)} digit is ${digits[highlightIndex]} and the next digit to the right is ${decider}.`,
        `Since ${decider} is ${decider >= 5 ? '5 or more, round up' : 'less than 5, round down'} to ${fmtWhole(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreMillionsContext(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(1_210_000, 8_890_000);
  const place = rng.pick([100_000, 1_000_000] as const);
  const rounded = roundWholeToPlace(n, place);
  const decider = deciderDigitForWhole(n, place);
  const scenario = rng.pick([
    `Annual ferry passenger journeys across the Maldives totalled ${fmtWhole(n)}.`,
    `A national fisheries database recorded ${fmtWhole(n)} kg of tuna landed in a season.`,
    `A marine conservation project surveyed ${fmtWhole(n)} square metres of coral reef.`,
    `An island infrastructure budget was set at MVR ${fmtWhole(n)}.`,
  ] as const);

  return {
    signature: `core-mil-ctx:${n}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `${scenario} Round this figure to the nearest ${placeName(place)} to give an approximate value.`,
      answerLines: 1,
      answer: fmtWhole(rounded),
      workingSteps: [
        `Locate the ${placeName(place)} place in ${fmtWhole(n)}; the deciding digit to its right is ${decider}.`,
        `Rounding ${decider >= 5 ? 'up' : 'down'} gives approximately ${fmtWhole(rounded)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreDecimalTo1Dp(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(2, 65);
  const tenths = rng.int(0, 8);
  const hundredths = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const scaled = whole * 100 + tenths * 10 + hundredths;
  const origText = formatScaledDecimal(scaled, 2, false);
  const roundedScaled = roundScaledInt(scaled, 2, 1);
  const ansText = formatScaledDecimal(roundedScaled, 1, false);

  return {
    signature: `core-dec-1dp:${scaled}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Round ${origText} to 1 decimal place (the nearest tenth).`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Look at the hundredths digit in ${origText}, which is ${hundredths}.`,
        `Since ${hundredths} is ${hundredths >= 5 ? '5 or more, round the tenths digit up' : 'less than 5, keep the tenths digit'}: ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreDecimalTo2Dp(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 35);
  const tenths = rng.int(0, 9);
  const hundredths = rng.int(0, 8);
  const thousandths = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const scaled = whole * 1000 + tenths * 100 + hundredths * 10 + thousandths;
  const origText = formatScaledDecimal(scaled, 3, false);
  const roundedScaled = roundScaledInt(scaled, 3, 2);
  const ansText = formatScaledDecimal(roundedScaled, 2, false);

  return {
    signature: `core-dec-2dp:${scaled}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Round ${origText} to 2 decimal places (the nearest hundredth).`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Look at the thousandths digit in ${origText}, which is ${thousandths}.`,
        `Since ${thousandths} is ${thousandths >= 5 ? '5 or more, round the hundredths digit up' : 'less than 5, keep the hundredths digit'}: ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreDecimalNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const baseTenths = rng.int(12, 85); // e.g. 4.2 -> 42 tenths
  const hundredths = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const scaled = baseTenths * 10 + hundredths;
  const origText = formatScaledDecimal(scaled, 2, false);
  const roundedScaled = roundScaledInt(scaled, 2, 1);
  const ansText = formatScaledDecimal(roundedScaled, 1, false);
  const loText = formatScaledDecimal(baseTenths * 10, 2, false);
  const hiText = formatScaledDecimal((baseTenths + 1) * 10, 2, false);
  const tickLabels = buildDecimalTickLabels(baseTenths * 10, 2);

  return {
    signature: `core-nl-dec:${scaled}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Use the number line from ${loText} to ${hiText} to round ${origText} to the nearest tenth (1 decimal place).`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 10,
        step: 1,
        tickLabels,
        markers: [{ value: hundredths, label: origText }],
        alt: `Number line from ${loText} to ${hiText} with ${origText} marked.`,
      },
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `The midpoint between ${loText} and ${hiText} is ${formatScaledDecimal(baseTenths * 10 + 5, 2, false)}.`,
        `${origText} rounds to ${ansText} to 1 decimal place.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreEstimateSum(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(1_230_000, 4_870_000);
  const b = rng.int(1_140_000, 3_960_000);
  const place = 100_000;
  const ra = roundWholeToPlace(a, place);
  const rb = roundWholeToPlace(b, place);
  const est = ra + rb;

  return {
    signature: `core-est-sum:${a}:${b}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Estimate ${fmtWhole(a)} + ${fmtWhole(b)} by rounding each number to the nearest hundred thousand first.`,
      answerLines: 2,
      answer: fmtWhole(est),
      workingSteps: [
        `Round each number to the nearest hundred thousand: ${fmtWhole(a)} ≈ ${fmtWhole(ra)} and ${fmtWhole(b)} ≈ ${fmtWhole(rb)}.`,
        `Add the rounded estimates: ${fmtWhole(ra)} + ${fmtWhole(rb)} = ${fmtWhole(est)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (ranges, carry-over decimals, justification, digit cards)
// ---------------------------------------------------------------------------

function buildChallengeRangeWhole(qNum: number, rng: Rng): BuiltQuestion {
  const place = rng.pick([10_000, 100_000, 1_000_000] as const);
  const mult =
    place === 1_000_000
      ? rng.int(2, 8)
      : place === 100_000
        ? rng.int(12, 85)
        : rng.int(15, 95);
  const target = mult * place;
  const half = Math.floor(place / 2);
  const smallest = target - half;
  const largest = target + half - 1;

  return {
    signature: `chal-range-w:${target}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `A whole number rounds to ${fmtWhole(target)} when rounded to the nearest ${placeName(place)}. Find the smallest and largest possible whole numbers it could be.`,
      answerLines: 2,
      answer: `Smallest: ${fmtWhole(smallest)}, Largest: ${fmtWhole(largest)}`,
      workingSteps: [
        `Half of ${fmtWhole(place)} is ${fmtWhole(half)}.`,
        `Smallest whole number that rounds up to ${fmtWhole(target)} is ${fmtWhole(target)} − ${fmtWhole(half)} = ${fmtWhole(smallest)}.`,
        `Largest whole number that rounds down to ${fmtWhole(target)} is ${fmtWhole(target)} + ${fmtWhole(half)} − 1 = ${fmtWhole(largest)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRangeDecimal(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(2, 45);
  const tenth = rng.int(1, 8);
  const targetScaled = whole * 10 + tenth;
  const targetText = formatScaledDecimal(targetScaled, 1, false);
  const smallestText = formatScaledDecimal(targetScaled * 10 - 5, 2, false);
  const largestText = formatScaledDecimal(targetScaled * 10 + 4, 2, false);

  return {
    signature: `chal-range-d:${targetScaled}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `A 2-decimal-place number rounds to ${targetText} to the nearest tenth (1 d.p.). What are the smallest and largest possible 2-decimal-place numbers?`,
      answerLines: 2,
      answer: `Smallest: ${smallestText}, Largest: ${largestText}`,
      workingSteps: [
        `Numbers from ${smallestText} up to ${formatScaledDecimal(targetScaled * 10 - 1, 2, false)} have hundredths 5–9 and round up to ${targetText}.`,
        `Numbers from ${formatScaledDecimal(targetScaled * 10, 2, false)} up to ${largestText} have hundredths 0–4 and round down to ${targetText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiPlaceRound(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(1_250_000, 8_949_999);
  const toHTh = roundWholeToPlace(n, 100_000);
  const toMil = roundWholeToPlace(n, 1_000_000);

  return {
    signature: `chal-multi:${n}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Round ${fmtWhole(n)} to the nearest hundred thousand AND to the nearest million.`,
      answerLines: 2,
      answer: `Nearest hundred thousand: ${fmtWhole(toHTh)}; Nearest million: ${fmtWhole(toMil)}`,
      workingSteps: [
        `Nearest hundred thousand (decider ${deciderDigitForWhole(n, 100_000)}): ${fmtWhole(toHTh)}.`,
        `Nearest million (decider ${deciderDigitForWhole(n, 1_000_000)}): ${fmtWhole(toMil)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCarryOverDecimal(qNum: number, rng: Rng): BuiltQuestion {
  const to2Dp = rng.bool();
  if (to2Dp) {
    const whole = rng.int(3, 49);
    const thousandths = rng.pick([5, 6, 7, 8, 9] as const);
    const scaled = whole * 1000 + 990 + thousandths; // e.g. 14.996
    const origText = formatScaledDecimal(scaled, 3, false);
    const roundedScaled = roundScaledInt(scaled, 3, 2);
    const ansText = formatScaledDecimal(roundedScaled, 2, false);

    return {
      signature: `chal-carry2:${scaled}`,
      question: {
        id: `nan604-q${qNum}`,
        number: qNum,
        prompt: `Round ${origText} to 2 decimal places. Explain why the whole-number part changes.`,
        answerLines: 2,
        answer: ansText,
        workingSteps: [
          `The thousandths digit is ${thousandths} (≥ 5), so the hundredths digit 9 rounds up to 10.`,
          `Carrying 1 to the tenths (9 + 1 = 10) and then to the ones (${whole} + 1 = ${whole + 1}) gives ${ansText}.`,
        ],
        marks: 2,
      },
    };
  }

  const whole = rng.int(4, 69);
  const hundredths = rng.pick([5, 6, 7, 8, 9] as const);
  const scaled = whole * 100 + 90 + hundredths; // e.g. 19.96
  const origText = formatScaledDecimal(scaled, 2, false);
  const roundedScaled = roundScaledInt(scaled, 2, 1);
  const ansText = formatScaledDecimal(roundedScaled, 1, false);

  return {
    signature: `chal-carry1:${scaled}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Round ${origText} to 1 decimal place. Explain why the ones digit changes.`,
      answerLines: 2,
      answer: ansText,
      workingSteps: [
        `The hundredths digit is ${hundredths} (≥ 5), so 9 tenths rounds up to 10 tenths (= 1 whole).`,
        `Adding 1 to ${whole} gives ${ansText} (keeping .0 to show 1 decimal place).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeEstimateJustify(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const aScaled = rng.int(12, 34) * 100 + rng.pick([15, 25, 35, 65, 75, 85] as const);
  const bScaled = rng.int(14, 38) * 100 + rng.pick([20, 40, 60, 80, 90] as const);
  const cScaled = rng.int(11, 29) * 100 + rng.pick([10, 30, 55, 70, 95] as const);

  const ra = roundScaledInt(aScaled, 2, 0);
  const rb = roundScaledInt(bScaled, 2, 0);
  const rc = roundScaledInt(cScaled, 2, 0);
  const estTotal = ra + rb + rc;
  const exactTotalScaled = aScaled + bScaled + cScaled;
  const budget = estTotal + rng.pick([-15, 15] as const);
  const enough = exactTotalScaled <= budget * 100;

  return {
    signature: `chal-just:${aScaled}:${bScaled}:${cScaled}:${budget}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `At a shop in ${island.display}, ${student} wants to buy three items priced at MVR ${formatScaledDecimal(aScaled, 2, false)}, MVR ${formatScaledDecimal(bScaled, 2, false)}, and MVR ${formatScaledDecimal(cScaled, 2, false)}. Estimate the total by rounding each price to the nearest whole rufiyaa, and state whether MVR ${budget} is enough.`,
      answerLines: 2,
      answer: `About MVR ${estTotal}; ${enough ? 'Yes, MVR ' + budget + ' is enough' : 'No, MVR ' + budget + ' is not enough'}`,
      workingSteps: [
        `Round each price to the nearest whole rufiyaa: MVR ${ra} + MVR ${rb} + MVR ${rc} = MVR ${estTotal} (approximate total).`,
        `Exact total is MVR ${formatScaledDecimal(exactTotalScaled, 2, false)}, so MVR ${budget} is ${enough ? 'enough' : 'not enough'}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeDigitCardRounding(qNum: number, rng: Rng): BuiltQuestion {
  const digits = rng.uniqueInts(7, 1, 9);
  const largest = Number([...digits].sort((a, b) => b - a).join(''));
  const place = rng.pick([100_000, 1_000_000] as const);
  const rounded = roundWholeToPlace(largest, place);

  return {
    signature: `chal-cards:${digits.join('')}:${place}`,
    question: {
      id: `nan604-q${qNum}`,
      number: qNum,
      prompt: `Using each of the digit cards [${digits.join(', ')}] once, form the largest possible 7-digit number and round it to the nearest ${placeName(place)}.`,
      answerLines: 2,
      answer: `${fmtWhole(largest)} rounds to ${fmtWhole(rounded)}`,
      workingSteps: [
        `Arrange the digits from largest to smallest: ${fmtWhole(largest)}.`,
        `Round ${fmtWhole(largest)} to the nearest ${placeName(place)} (decider digit ${deciderDigitForWhole(largest, place)}): ${fmtWhole(rounded)}.`,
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
    buildSupportPlaceValueWhole,
    buildSupportNumberLineWhole,
    buildSupportDecimalNumberLine,
    buildSupportMaldivesWhole,
    buildSupportDecimalContext,
    buildSupportDirectWhole,
  ],
  core: [
    buildCoreMillionsPlaceValue,
    buildCoreMillionsContext,
    buildCoreDecimalTo1Dp,
    buildCoreDecimalTo2Dp,
    buildCoreDecimalNumberLine,
    buildCoreEstimateSum,
  ],
  challenge: [
    buildChallengeRangeWhole,
    buildChallengeRangeDecimal,
    buildChallengeMultiPlaceRound,
    buildChallengeCarryOverDecimal,
    buildChallengeEstimateJustify,
    buildChallengeDigitCardRounding,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use place-value charts and number lines to round 6-digit whole numbers and 1-decimal-place numbers.',
  core:
    'Round large numbers up to millions and decimals to the nearest whole number, tenth (1 d.p.), or hundredth (2 d.p.).',
  challenge:
    'Find rounding ranges, handle carry-over decimals, and justify real-life estimates clearly.',
};

export const nan604Generator: GeneratorModule = {
  outcomeCode: 'NAN604',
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
        'Why do we look at the digit immediately to the right of the rounding place when rounding both whole numbers and decimals?',
        'When is an approximate estimate more useful than an exact figure in Maldivian daily life?',
        'Explain why 19.96 rounded to 1 decimal place is written as 20.0 rather than 19.9.',
      ],
    };
  },
};
