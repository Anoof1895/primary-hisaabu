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
 * NAN408 (Grade 4 — Number concept (N)):
 * "Recognize everyday situations that use integers (eg; temperature), the location
 * of negative whole numbers in relation to zero and place them on a number line."
 *
 * Covers negative-to-positive number-line SVGs (with hidden `?` or `A`/`B` markers),
 * ordering positive & negative integers, Maldivian coral reef-depth/sea-level and
 * cold-storage/weather temperature contexts, and negative-number sequences across zero.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const REEF_CREATURES = [
  'parrotfish',
  'hawksbill turtle',
  'manta ray',
  'reef shark',
  'clownfish',
] as const;

const ABOVE_SEA_ITEMS = [
  'white tern',
  'jetty deck',
  'dhoni mast',
  'palm tree top',
  'sea gull',
] as const;

/**
 * Sorts an array of integers in ascending or descending numerical order.
 */
export function sortIntegers(
  values: readonly number[],
  order: 'asc' | 'desc' = 'asc',
): number[] {
  return [...values].sort((a, b) => (order === 'asc' ? a - b : b - a));
}

/**
 * Generates an arithmetic integer sequence of given length from `start` with `step`.
 */
export function generateArithmeticSequence(
  start: number,
  step: number,
  length: number,
): number[] {
  const result: number[] = [];
  for (let i = 0; i < length; i++) {
    result.push(start + i * step);
  }
  return result;
}

function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function formatTemp(c: number): string {
  return `${c}°C`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (-10 to +10 number lines, sea-level, temps, ±1 seq)
// ---------------------------------------------------------------------------

function buildSupportNumberLineHiddenSingle(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const useTen = rng.bool(0.5);
  const min = useTen ? -10 : -5;
  const max = useTen ? 10 : 5;
  const step = useTen ? 2 : 1;
  const candidates: number[] = [];
  for (let v = min + step; v < 0; v += step) {
    candidates.push(v);
  }
  const value = rng.pick(candidates);

  return {
    signature: `sup-nl-1:${min}:${max}:${value}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Look at the number line below. What negative integer is marked by ?`,
      visual: {
        type: 'number-line',
        min,
        max,
        step,
        markers: [{ value, label: '?', hidden: true }],
        alt: `Integer number line from ${min} to ${max} in steps of ${step} with a hidden marker ? at ${value}.`,
      },
      answerLines: 1,
      answer: String(value),
      workingSteps: [
        `Each tick represents ${step} unit${step === 1 ? '' : 's'}.`,
        `Counting left from 0 reaches ${value}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLineTwoLetters(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const min = -10;
  const max = 10;
  const step = 2;
  const valA = rng.pick([-8, -6, -4, -2] as const);
  const valB = rng.pick([2, 4, 6, 8] as const);

  return {
    signature: `sup-nl-ab:${valA}:${valB}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Write the integers represented by letters A and B on the number line.`,
      visual: {
        type: 'number-line',
        min,
        max,
        step,
        markers: [
          { value: valA, label: 'A', hidden: true },
          { value: valB, label: 'B', hidden: true },
        ],
        alt: `Integer number line from -10 to 10 in steps of 2 with hidden markers A and B.`,
      },
      answerLines: 1,
      answer: `A = ${valA}, B = ${valB}`,
      workingSteps: [
        `Point A is ${Math.abs(valA)} units to the left of 0, so A = ${valA}.`,
        `Point B is ${valB} units to the right of 0, so B = ${valB}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSeaLevelInterpret(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const creature = rng.pick(REEF_CREATURES);
  const aboveItem = rng.pick(ABOVE_SEA_ITEMS);
  const depth = rng.int(2, 10);
  const height = rng.int(2, 9);

  return {
    signature: `sup-sea:${depth}:${height}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Near a reef in ${island.display}, sea level is 0 m. Write integers for: (a) a ${creature} swimming ${depth} m below sea level, and (b) a ${aboveItem} ${height} m above sea level.`,
      answerLines: 1,
      answer: `(a) -${depth} m; (b) +${height} m (or ${height} m)`,
      workingSteps: [
        `Below sea level is negative: ${depth} m below = -${depth} m.`,
        `Above sea level is positive: ${height} m above = +${height} m.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportCompareTwoIntegers(qNum: number, rng: Rng): BuiltQuestion {
  const bothNeg = rng.bool(0.5);
  const [a, b] = bothNeg
    ? rng.uniqueInts(2, -10, -1)
    : [rng.int(-10, -1), rng.int(0, 10)];
  const pair = rng.bool(0.5) ? [a, b] : [b, a];
  const sym = pair[0] < pair[1] ? '<' : '>';

  return {
    signature: `sup-cmp:${pair[0]}:${pair[1]}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Compare the integers ${pair[0]} and ${pair[1]} using < or >.`,
      answerLines: 1,
      answer: `${pair[0]} ${sym} ${pair[1]}`,
      workingSteps: [
        `On a horizontal number line, numbers further to the right are greater.`,
        `${Math.max(pair[0], pair[1])} is to the right of ${Math.min(pair[0], pair[1])}, so ${pair[0]} ${sym} ${pair[1]}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportColdStorageCompare(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const [t1, t2] = rng.uniqueInts(2, -10, -1);
  const colder = Math.min(t1, t2);

  return {
    signature: `sup-temp:${t1}:${t2}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Two tuna cold-storage rooms read ${formatTemp(t1)} and ${formatTemp(t2)}. Which temperature is colder, and why?`,
      answerLines: 1,
      answer: `${formatTemp(colder)} is colder`,
      workingSteps: [
        `Compare ${t1} and ${t2}: ${colder} is further below 0°C than ${Math.max(t1, t2)}.`,
        `Therefore, ${formatTemp(colder)} is colder.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCountAcrossZero(qNum: number, rng: Rng): BuiltQuestion {
  const descending = rng.bool(0.6);
  const step = descending ? -1 : 1;
  const start = descending ? rng.int(1, 3) : rng.int(-4, -2);
  const seq = generateArithmeticSequence(start, step, 6);
  const shown = seq.slice(0, 4).join(', ');
  const missing = seq.slice(4);

  return {
    signature: `sup-seq:${start}:${step}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Continue this integer sequence across zero: ${shown}, ___, ___.`,
      answerLines: 1,
      answer: missing.join(', '),
      workingSteps: [
        `Rule: ${step < 0 ? 'subtract 1 each time' : 'add 1 each time'}.`,
        `Next two integers: ${missing.join(', ')}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (ordering, number lines with jumps, reef/temp, step ±2/3/4)
// ---------------------------------------------------------------------------

function buildCoreNumberLineHiddenAB(qNum: number, rng: Rng): BuiltQuestion {
  const min = -10;
  const max = 10;
  const step = 2;
  const valA = rng.pick([-9, -7, -5, -3] as const);
  const valB = rng.pick([1, 3, 5, 7] as const);
  const greater = valA > valB ? 'A' : 'B';

  return {
    signature: `core-nl-ab:${valA}:${valB}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Identify the integers at A and B on the number line (note the scale of 2) and state which is greater.`,
      visual: {
        type: 'number-line',
        min,
        max,
        step,
        markers: [
          { value: valA, label: 'A', hidden: true },
          { value: valB, label: 'B', hidden: true },
        ],
        alt: `Integer number line from -10 to 10 in steps of 2 with hidden markers A at ${valA} and B at ${valB}.`,
      },
      answerLines: 2,
      answer: `A = ${valA}, B = ${valB}; ${greater} (${valB}) is greater`,
      workingSteps: [
        `Each midpoint between labelled ticks is an odd integer: A = ${valA}, B = ${valB}.`,
        `Since ${valB} is to the right of ${valA}, ${greater} is greater.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderIntegers(qNum: number, rng: Rng): BuiltQuestion {
  const ascending = rng.bool(0.55);
  const negs = rng.uniqueInts(2, -15, -1);
  const pos = rng.uniqueInts(2, 1, 15);
  const values = rng.shuffle([...negs, 0, ...pos]);
  const sorted = sortIntegers(values, ascending ? 'asc' : 'desc');

  return {
    signature: `core-order:${ascending ? 'asc' : 'desc'}:${values.join(',')}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Order these integers from ${ascending ? 'least to greatest' : 'greatest to least'}: ${values.join(', ')}.`,
      answerLines: 1,
      answer: sorted.join(', '),
      workingSteps: [
        `Negative integers are less than 0; positive integers are greater than 0.`,
        `${ascending ? 'Least to greatest' : 'Greatest to least'}: ${sorted.join(ascending ? ' < ' : ' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreReefDepthOrder(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const depths = rng.uniqueInts(3, -18, -2);
  const above = rng.int(1, 5);
  const items = rng.shuffle([
    { label: 'coral table', val: depths[0] },
    { label: 'manta station', val: depths[1] },
    { label: 'reef ledge', val: depths[2] },
    { label: 'jetty deck', val: above },
  ]);
  const sorted = [...items].sort((a, b) => a.val - b.val);

  return {
    signature: `core-reef:${depths.join(',')}:${above}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `At ${island.display}, four elevations relative to sea level (0 m) are: ${items.map((x) => `${x.label} (${formatSigned(x.val)} m)`).join(', ')}. Order the integers from deepest to highest.`,
      answerLines: 2,
      answer: sorted.map((x) => `${formatSigned(x.val)} m`).join(', '),
      workingSteps: [
        `Deepest has the most negative integer (${sorted[0].val} m).`,
        `Order from deepest to highest: ${sorted.map((x) => `${formatSigned(x.val)} m`).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreTemperatureJumpAcrossZero(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const drop = rng.bool(0.55);
  const start = drop ? rng.int(2, 6) : rng.int(-8, -3);
  const change = drop ? rng.int(start + 2, 10) : rng.int(Math.abs(start) + 2, 10);
  const end = drop ? start - change : start + change;

  return {
    signature: `core-temp-jump:${start}:${drop ? '-' : '+'}${change}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `A fish-storage thermometer starts at ${formatTemp(start)} and ${drop ? 'drops' : 'rises'} by ${change}°C. Use the number line to find the new temperature.`,
      visual: {
        type: 'number-line',
        min: -10,
        max: 10,
        step: 2,
        jumps: [{ from: start, to: end, label: drop ? `-${change}` : `+${change}` }],
        markers: [{ value: end, label: '?', hidden: true }],
        alt: `Number line from -10 to 10 showing a jump from ${start} by ${drop ? -change : change} to a hidden temperature.`,
      },
      answerLines: 1,
      answer: formatTemp(end),
      workingSteps: [
        `Start at ${formatTemp(start)} and move ${change} units to the ${drop ? 'left' : 'right'} across 0°C.`,
        `${start} ${drop ? '−' : '+'} ${change} = ${formatTemp(end)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreNegativeSequence(qNum: number, rng: Rng): BuiltQuestion {
  const stepMag = rng.pick([2, 3, 4] as const);
  const descending = rng.bool(0.65);
  const step = descending ? -stepMag : stepMag;
  const start = descending
    ? rng.int(stepMag + 1, stepMag * 2 + 2)
    : -rng.int(stepMag * 2 + 1, stepMag * 3 + 2);
  const seq = generateArithmeticSequence(start, step, 5);
  const shown = seq.slice(0, 3).join(', ');
  const missing = seq.slice(3);

  return {
    signature: `core-seq:${start}:${step}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Continue the integer sequence and state the rule: ${shown}, ___, ___.`,
      answerLines: 2,
      answer: `${missing.join(', ')} (Rule: ${step < 0 ? `subtract ${stepMag}` : `add ${stepMag}`})`,
      workingSteps: [
        `Difference between consecutive terms is ${step > 0 ? `+${step}` : step}.`,
        `Continue the pattern: ${seq[2]} ${step < 0 ? `− ${stepMag}` : `+ ${stepMag}`} = ${missing[0]}, then ${missing[1]}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDistanceFromZero(qNum: number, rng: Rng): BuiltQuestion {
  const negDist = rng.int(2, 12);
  let posDist = rng.int(2, 12);
  if (posDist === negDist) {
    posDist = negDist === 12 ? 11 : negDist + 1;
  }
  const negVal = -negDist;
  const closer = negDist < posDist ? negVal : posDist;
  const diff = Math.abs(negDist - posDist);

  return {
    signature: `core-dist0:${negVal}:${posDist}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Which integer is closer to 0 on a number line: ${negVal} or ${posDist}? By how many units?`,
      answerLines: 1,
      answer: `${closer}, by ${diff} unit${diff === 1 ? '' : 's'}`,
      workingSteps: [
        `Distance from 0: |${negVal}| = ${negDist} units; |${posDist}| = ${posDist} units.`,
        `${closer} is closer to 0 by ${Math.max(negDist, posDist)} − ${Math.min(negDist, posDist)} = ${diff} unit${diff === 1 ? '' : 's'}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (scaled number lines, reef/temp ranges, sequences)
// ---------------------------------------------------------------------------

function buildChallengeNumberLineScaled(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const useFive = rng.bool(0.5);
  const min = useFive ? -20 : -15;
  const max = useFive ? 20 : 15;
  const step = useFive ? 5 : 3;
  const valA = useFive
    ? rng.pick([-15, -10, -5] as const)
    : rng.pick([-12, -9, -6] as const);
  const valB = useFive
    ? rng.pick([5, 10, 15] as const)
    : rng.pick([3, 6, 9, 12] as const);
  const dist = valB - valA;

  return {
    signature: `chal-nl-scaled:${step}:${valA}:${valB}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Find the integers at A and B on the number line, then calculate the distance between A and B.`,
      visual: {
        type: 'number-line',
        min,
        max,
        step,
        markers: [
          { value: valA, label: 'A', hidden: true },
          { value: valB, label: 'B', hidden: true },
        ],
        alt: `Scaled integer number line from ${min} to ${max} in steps of ${step} with hidden markers A and B.`,
      },
      answerLines: 2,
      answer: `A = ${valA}, B = ${valB}; Distance = ${dist} units`,
      workingSteps: [
        `Using steps of ${step}: A = ${valA} and B = ${valB}.`,
        `Distance from ${valA} to 0 is ${Math.abs(valA)}, plus ${valB} to B = ${dist} units.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBackwardSequence(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const stepMag = rng.pick([3, 4, 5, 6] as const);
  const start = rng.int(stepMag + 1, stepMag * 2 + 3);
  const seq = generateArithmeticSequence(start, -stepMag, 6);
  const shown = seq.slice(0, 3).join(', ');
  const missing = seq.slice(3);

  return {
    signature: `chal-bwd-seq:${start}:-${stepMag}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Find the rule and write the next three integers in this sequence: ${shown}, ___, ___, ___.`,
      answerLines: 2,
      answer: `${missing.join(', ')} (Rule: subtract ${stepMag})`,
      workingSteps: [
        `Each term decreases by ${stepMag} (${seq[0]} → ${seq[1]} → ${seq[2]}).`,
        `Crossing zero: ${missing.join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeReefMultiStep(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const startDepth = -rng.int(4, 12);
  const diveMore = rng.int(4, 10);
  const ascend = rng.int(3, Math.abs(startDepth) + diveMore - 2);
  const afterDive = startDepth - diveMore;
  const finalDepth = afterDive + ascend;

  return {
    signature: `chal-reef-ms:${startDepth}:${diveMore}:${ascend}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `At a coral reef near ${island.display}, ${student}'s underwater camera starts at ${startDepth} m, descends ${diveMore} m deeper, then rises ${ascend} m. What is its final depth as an integer?`,
      answerLines: 2,
      answer: `${finalDepth} m`,
      workingSteps: [
        `Descend ${diveMore} m deeper: ${startDepth} − ${diveMore} = ${afterDive} m.`,
        `Rise ${ascend} m: ${afterDive} + ${ascend} = ${finalDepth} m.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTemperatureRange(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const freezerTemp = -rng.int(12, 22);
  const outdoorTemp = rng.int(28, 33);
  const diff = outdoorTemp - freezerTemp;

  return {
    signature: `chal-temp-range:${freezerTemp}:${outdoorTemp}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, the afternoon temperature is ${formatTemp(outdoorTemp)} while a tuna cold-storage freezer is at ${formatTemp(freezerTemp)}. How many degrees warmer is it outside than inside the freezer?`,
      answerLines: 2,
      answer: `${diff}°C warmer`,
      workingSteps: [
        `From ${formatTemp(freezerTemp)} up to 0°C is ${Math.abs(freezerTemp)}°C.`,
        `From 0°C up to ${formatTemp(outdoorTemp)} is ${outdoorTemp}°C; total difference = ${Math.abs(freezerTemp)} + ${outdoorTemp} = ${diff}°C.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingMiddleSequence(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const stepMag = rng.pick([2, 3, 4, 5] as const);
  const descending = rng.bool(0.6);
  const step = descending ? -stepMag : stepMag;
  const start = descending
    ? rng.int(stepMag + 1, stepMag * 2 + 2)
    : -rng.int(stepMag * 2 + 1, stepMag * 3 + 2);
  const seq = generateArithmeticSequence(start, step, 5);

  return {
    signature: `chal-mid-seq:${start}:${step}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Find the two missing integers and the rule in this arithmetic sequence: ${seq[0]}, ${seq[1]}, ___, ${seq[3]}, ___.`,
      answerLines: 2,
      answer: `${seq[2]} and ${seq[4]} (Rule: ${step < 0 ? `subtract ${stepMag}` : `add ${stepMag}`})`,
      workingSteps: [
        `From ${seq[0]} to ${seq[1]}, the step is ${step > 0 ? `+${step}` : step}.`,
        `Middle term: ${seq[1]} ${step < 0 ? `− ${stepMag}` : `+ ${stepMag}`} = ${seq[2]}; last term: ${seq[3]} ${step < 0 ? `− ${stepMag}` : `+ ${stepMag}`} = ${seq[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOrderAndSpan(qNum: number, rng: Rng): BuiltQuestion {
  const negs = rng.uniqueInts(3, -18, -2);
  const pos = rng.uniqueInts(2, 2, 16);
  const values = rng.shuffle([...negs, 0, ...pos]);
  const sorted = sortIntegers(values, 'asc');
  const least = sorted[0];
  const greatest = sorted[sorted.length - 1];
  const span = greatest - least;

  return {
    signature: `chal-span:${sorted.join(',')}`,
    question: {
      id: `nan408-q${qNum}`,
      number: qNum,
      prompt: `Order these integers from least to greatest: ${values.join(', ')}. Then find the difference between the greatest and least integers.`,
      answerLines: 2,
      answer: `${sorted.join(', ')}; Difference: ${span}`,
      workingSteps: [
        `Ascending order: ${sorted.join(' < ')}.`,
        `Difference from ${least} to ${greatest}: ${Math.abs(least)} + ${greatest} = ${span}.`,
      ],
      marks: 2,
    },
  };
}

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportNumberLineHiddenSingle,
    buildSupportSeaLevelInterpret,
    buildSupportNumberLineTwoLetters,
    buildSupportCompareTwoIntegers,
    buildSupportColdStorageCompare,
    buildSupportCountAcrossZero,
  ],
  core: [
    buildCoreNumberLineHiddenAB,
    buildCoreOrderIntegers,
    buildCoreTemperatureJumpAcrossZero,
    buildCoreReefDepthOrder,
    buildCoreNegativeSequence,
    buildCoreDistanceFromZero,
  ],
  challenge: [
    buildChallengeNumberLineScaled,
    buildChallengeBackwardSequence,
    buildChallengeReefMultiStep,
    buildChallengeTemperatureRange,
    buildChallengeMissingMiddleSequence,
    buildChallengeOrderAndSpan,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the number lines and zero (0) as your reference to read, compare, and write negative and positive integers.',
  core:
    'Locate integers on number lines, order positive and negative values, and solve reef-depth and temperature problems.',
  challenge:
    'Use scaled number lines, distance across zero, and integer sequence rules to solve each problem clearly.',
};

export const nan408Generator: GeneratorModule = {
  outcomeCode: 'NAN408',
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
        'Why is -8 less than -3 even though 8 is greater than 3? Explain using a number line or sea level.',
        'How does zero (0) help you find the distance between a negative integer and a positive integer?',
        'Name two everyday situations in the Maldives where negative numbers are useful.',
      ],
    };
  },
};
