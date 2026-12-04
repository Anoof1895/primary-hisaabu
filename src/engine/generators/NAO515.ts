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
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * NAO515 (Grade 5 — Four operations (O)):
 * "Use efficient strategies to add and subtract integers."
 *
 * Covers +1 / -1 counter models (zero-pair cancellation), negative results from
 * subtraction, counting-backwards patterns, integer sequences, missing-addend
 * equations, and Maldivian coral-reef depth & cold-storage temperature contexts.
 */

type CounterVisual = Extract<QuestionVisual, { type: 'integer-counters' }>;

interface BuiltQuestion {
  item: QuestionItem;
  signature: string;
}

type TierQuestionBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function formatTerm(n: number): string {
  return n < 0 ? `(${n})` : String(n);
}

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

function buildCountersAlt(
  groups: CounterVisual['groups'],
  showZeroPairs: boolean,
): string {
  const parts = groups.map((group, idx) => {
    const prefix = group.label ? `${group.label}: ` : groups.length > 1 ? `Group ${idx + 1}: ` : '';
    const pieces: string[] = [];
    if (group.positive > 0) {
      pieces.push(`${group.positive} positive (+1) ${plural(group.positive, 'counter')}`);
    }
    if (group.negative > 0) {
      pieces.push(`${group.negative} negative (-1) ${plural(group.negative, 'counter')}`);
    }
    if (pieces.length === 0) {
      pieces.push('0 counters');
    }
    return `${prefix}${pieces.join(' and ')}`;
  });
  const suffix = showZeroPairs ? ' with zero pairs grouped' : '';
  return `Integer counter model showing ${parts.join('; ')}${suffix}.`;
}

// ============================================================================
// SUPPORT TIER (-6 to +6)
// ============================================================================

function buildSupportCounterNet(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const pos = rng.int(1, 6);
  const neg = rng.int(1, 6);
  const zeroPairs = Math.min(pos, neg);
  const net = pos - neg;

  const visual: CounterVisual = {
    type: 'integer-counters',
    groups: [{ positive: pos, negative: neg }],
    showZeroPairs: true,
    alt: buildCountersAlt([{ positive: pos, negative: neg }], true),
  };

  const leftoverDesc =
    net === 0
      ? 'No counters remain, so the net value is 0.'
      : `${Math.abs(net)} ${net > 0 ? 'positive (+1)' : 'negative (-1)'} ${plural(Math.abs(net), 'counter')} ${Math.abs(net) === 1 ? 'remains' : 'remain'}, giving a net value of ${net}.`;

  return {
    signature: `support-counter-net:${pos},${neg}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `${student} places the +1 and -1 counters shown below on a mat. How many zero pairs cancel out, and what is the net integer value?`,
      visual,
      answerLines: 2,
      answer: `${zeroPairs} zero ${plural(zeroPairs, 'pair')}; net value: ${net}`,
      workingSteps: [
        `Count ${pos} positive (+1) ${plural(pos, 'counter')} and ${neg} negative (-1) ${plural(neg, 'counter')}.`,
        `Match each (+1) with a (-1) to form ${zeroPairs} zero ${plural(zeroPairs, 'pair')} (each pair equals 0).`,
        leftoverDesc,
      ],
      marks: 2,
    },
  };
}

function buildSupportSubtractCrossingZero(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const a = rng.int(0, 5);
  const b = rng.int(a + 1, 6);
  const diff = a - b;
  const pastZero = b - a;

  const workingSteps =
    a === 0
      ? [`Start at 0 and count backwards ${b} ${plural(b, 'step')} below zero to reach ${diff}.`]
      : [
          `Start at ${a} and count backwards ${a} ${plural(a, 'step')} to reach 0.`,
          `Count backwards ${pastZero} more ${plural(pastZero, 'step')} below zero to reach ${diff}.`,
        ];

  return {
    signature: `support-sub-zero:${a}-${b}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Subtract by counting backwards past zero: ${a} - ${b} = ___`,
      answerLines: 1,
      answer: String(diff),
      workingSteps,
      marks: 1,
    },
  };
}

function buildSupportCounterAddition(qNum: number, rng: Rng): BuiltQuestion {
  const pos = rng.int(1, 6);
  const neg = rng.int(1, 6);
  const startPositive = rng.bool(0.5);
  const a = startPositive ? pos : -neg;
  const b = startPositive ? -neg : pos;
  const sum = a + b;
  const zeroPairs = Math.min(pos, neg);

  const visual: CounterVisual = {
    type: 'integer-counters',
    groups: [{ positive: pos, negative: neg }],
    showZeroPairs: false,
    alt: buildCountersAlt([{ positive: pos, negative: neg }], false),
  };

  return {
    signature: `support-counter-add:${a},${b}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Use the +1 and -1 counters to find the sum: ${a} + ${formatTerm(b)} = ___`,
      visual,
      answerLines: 1,
      answer: String(sum),
      workingSteps: [
        `There are ${pos} positive (+1) and ${neg} negative (-1) counters.`,
        `Cancel ${zeroPairs} zero ${plural(zeroPairs, 'pair')}; the remaining value is ${sum}.`,
      ],
      marks: 1,
    },
  };
}

const SUPPORT_SEQUENCES: ReadonlyArray<{ start: number; step: number }> = [
  { start: 4, step: 1 },
  { start: 3, step: 1 },
  { start: 2, step: 1 },
  { start: 1, step: 1 },
  { start: 0, step: 1 },
  { start: 6, step: 2 },
  { start: 5, step: 2 },
  { start: 4, step: 2 },
];

function buildSupportBackwardsSequence(qNum: number, rng: Rng): BuiltQuestion {
  const { start, step } = rng.pick(SUPPORT_SEQUENCES);
  const terms = Array.from({ length: 6 }, (_, idx) => start - idx * step);

  return {
    signature: `support-seq:${start},${step}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Count backwards in steps of ${step} to write the next two integers: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 1,
      answer: `${terms[4]}, ${terms[5]}`,
      workingSteps: [
        `The pattern rule is subtract ${step} each time.`,
        `${terms[3]} - ${step} = ${terms[4]}, and ${terms[4]} - ${step} = ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTwoGroupCounters(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const startPositive = rng.bool(0.5);
  const magA = rng.int(1, 5);
  const magB = rng.int(1, 5);
  const a = startPositive ? magA : -magA;
  const b = startPositive ? -magB : magB;
  const sum = a + b;
  const totalPos = startPositive ? magA : magB;
  const totalNeg = startPositive ? magB : magA;
  const zeroPairs = Math.min(totalPos, totalNeg);

  const groups: CounterVisual['groups'] = [
    {
      positive: a > 0 ? a : 0,
      negative: a < 0 ? -a : 0,
      label: 'Start',
    },
    {
      positive: b > 0 ? b : 0,
      negative: b < 0 ? -b : 0,
      label: 'Add',
    },
  ];

  const visual: CounterVisual = {
    type: 'integer-counters',
    groups,
    showZeroPairs: false,
    alt: buildCountersAlt(groups, false),
  };

  return {
    signature: `support-two-group:${a},${b}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `${student} combines the two groups of counters shown below. Write the addition equation and the final integer.`,
      visual,
      answerLines: 2,
      answer: `${a} + ${formatTerm(b)} = ${sum}`,
      workingSteps: [
        `The Start group shows ${a} and the Add group shows ${b}.`,
        `Together there are ${totalPos} (+1) and ${totalNeg} (-1) counters. Cancelling ${zeroPairs} zero ${plural(zeroPairs, 'pair')} leaves ${sum}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportContextWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const useReef = rng.bool(0.5);

  if (useReef) {
    const startDepth = rng.int(2, 6);
    const start = -startDepth;
    const rise = rng.int(1, startDepth);
    const end = start + rise;

    return {
      signature: `support-ctx:reef:${start},${rise}`,
      item: {
        id: `nao515-q${qNum}`,
        number: qNum,
        prompt: `${student} is snorkelling near ${island.display} at a depth of ${startDepth} m below sea level (${start} m). ${student} swims up ${rise} m. What is ${student}'s new position relative to sea level?`,
        answerLines: 2,
        answer: `${end} m`,
        workingSteps: [
          `Start at ${start} m and add ${rise} m for swimming upwards.`,
          `${start} + ${rise} = ${end} m.`,
        ],
        marks: 1,
      },
    };
  }

  const start = rng.int(1, 3);
  const drop = rng.int(start + 1, Math.min(6, start + 5));
  const end = start - drop;

  return {
    signature: `support-ctx:temp:${start},${drop}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `A chilled fish storage box in ${island.display} is at ${start} °C. The temperature drops by ${drop} °C. What is the new temperature?`,
      answerLines: 2,
      answer: `${end} °C`,
      workingSteps: [
        `Start at ${start} °C and subtract ${drop} °C.`,
        `${start} - ${drop} = ${end} °C.`,
      ],
      marks: 1,
    },
  };
}

// ============================================================================
// CORE TIER (-15 to +15)
// ============================================================================

function buildCoreCounterEquation(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const startPositive = rng.bool(0.5);
  const magA = rng.int(2, 9);
  const magB = rng.int(2, 9);
  const a = startPositive ? magA : -magA;
  const b = startPositive ? -magB : magB;
  const sum = a + b;
  const totalPos = startPositive ? magA : magB;
  const totalNeg = startPositive ? magB : magA;
  const zeroPairs = Math.min(totalPos, totalNeg);

  const groups: CounterVisual['groups'] = [
    {
      positive: a > 0 ? a : 0,
      negative: a < 0 ? -a : 0,
      label: 'Start',
    },
    {
      positive: b > 0 ? b : 0,
      negative: b < 0 ? -b : 0,
      label: 'Add',
    },
  ];

  const visual: CounterVisual = {
    type: 'integer-counters',
    groups,
    showZeroPairs: false,
    alt: buildCountersAlt(groups, false),
  };

  return {
    signature: `core-counter-eq:${a},${b}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `${student} models an integer addition using the two groups of counters below. Write the addition equation and find the sum.`,
      visual,
      answerLines: 2,
      answer: `${a} + ${formatTerm(b)} = ${sum}`,
      workingSteps: [
        `Start group represents ${a}; Add group represents ${b}.`,
        `Combine ${totalPos} (+1) and ${totalNeg} (-1) counters and cancel ${zeroPairs} zero ${plural(zeroPairs, 'pair')}.`,
        `${a} + ${formatTerm(b)} = ${sum}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreAddSubIntegers(qNum: number, rng: Rng): BuiltQuestion {
  const variant = rng.int(0, 3);
  let expr: string;
  let result: number;
  let workingSteps: string[];

  if (variant === 0) {
    // Positive minus larger positive -> negative result
    const a = rng.int(2, 10);
    const b = rng.int(a + 2, 15);
    result = a - b;
    expr = `${a} - ${b}`;
    workingSteps = [
      `Count backwards ${a} from ${a} to reach 0.`,
      `Count backwards ${b - a} more below 0: ${a} - ${b} = ${result}.`,
    ];
  } else if (variant === 1) {
    // Positive plus negative
    const a = rng.int(2, 12);
    let b = rng.int(3, 15);
    if (b === a) b = a === 15 ? 14 : a + 1;
    result = a - b;
    expr = `${a} + (-${b})`;
    const zp = Math.min(a, b);
    workingSteps = [
      `Model ${a} positive (+1) counters and ${b} negative (-1) counters.`,
      `Cancel ${zp} zero ${plural(zp, 'pair')} to get ${result}.`,
    ];
  } else if (variant === 2) {
    // Negative plus positive
    const a = rng.int(3, 15);
    let b = rng.int(2, 15);
    if (b === a) b = a === 15 ? 14 : a + 1;
    result = -a + b;
    expr = `-${a} + ${b}`;
    const zp = Math.min(a, b);
    workingSteps = [
      `Model ${a} negative (-1) counters and ${b} positive (+1) counters.`,
      `Cancel ${zp} zero ${plural(zp, 'pair')} to get ${result}.`,
    ];
  } else {
    // Negative minus positive
    const a = rng.int(2, 9);
    const b = rng.int(2, 15 - a);
    result = -a - b;
    expr = `-${a} - ${b}`;
    workingSteps = [
      `Start at -${a} and move ${b} steps further in the negative direction.`,
      `-${a} - ${b} = ${result}.`,
    ];
  }

  return {
    signature: `core-addsub:${expr}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Calculate: ${expr} = ___`,
      answerLines: 1,
      answer: String(result),
      workingSteps,
      marks: 1,
    },
  };
}

function buildCoreBackwardsSequence(qNum: number, rng: Rng): BuiltQuestion {
  const step = rng.pick([2, 3, 4, 5] as const);
  const minStart = Math.max(1, 5 * step - 15);
  const maxStart = Math.min(15, 5 * step - 1);
  const start = rng.int(minStart, maxStart);
  const terms = Array.from({ length: 6 }, (_, idx) => start - idx * step);

  return {
    signature: `core-seq:${start},${step}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Continue this counting-backwards integer sequence and state the rule: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (rule: subtract ${step})`,
      workingSteps: [
        `Each term decreases by ${step}: ${terms[0]} - ${step} = ${terms[1]}.`,
        `Next two terms: ${terms[3]} - ${step} = ${terms[4]}, and ${terms[4]} - ${step} = ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreReefDepth(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const goesDeeper = rng.bool(0.5);

  if (goesDeeper) {
    const startDepth = rng.int(3, 11);
    const start = -startDepth;
    const change = rng.int(2, 15 - startDepth);
    const end = start - change;

    return {
      signature: `core-reef:${start},-${change}`,
      item: {
        id: `nao515-q${qNum}`,
        number: qNum,
        prompt: `While diving at a coral reef near ${island.display}, ${student} is at a depth of ${startDepth} m below sea level (${start} m). ${student} then dives ${change} m deeper. What is ${student}'s new position relative to sea level?`,
        answerLines: 2,
        answer: `${end} m`,
        workingSteps: [
          `Diving deeper means subtracting ${change} m from ${start} m.`,
          `${start} - ${change} = ${end} m.`,
        ],
        marks: 2,
      },
    };
  }

  const startDepth = rng.int(5, 15);
  const start = -startDepth;
  const change = rng.int(2, startDepth);
  const end = start + change;

  return {
    signature: `core-reef:${start},+${change}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `While diving at a coral reef near ${island.display}, ${student} is at a depth of ${startDepth} m below sea level (${start} m). ${student} then rises ${change} m toward the surface. What is ${student}'s new position relative to sea level?`,
      answerLines: 2,
      answer: `${end} m`,
      workingSteps: [
        `Rising toward sea level means adding ${change} m to ${start} m.`,
        `${start} + ${change} = ${end} m.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreTemperatureShift(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const rises = rng.bool(0.5);

  if (rises) {
    const start = rng.int(-14, -3);
    const maxRise = Math.min(15, 15 - start);
    const change = rng.int(3, maxRise);
    const end = start + change;

    return {
      signature: `core-temp:${start},+${change}`,
      item: {
        id: `nao515-q${qNum}`,
        number: qNum,
        prompt: `A tuna cold-storage room in ${island.display} is at ${start} °C. The temperature rises by ${change} °C. What is the new temperature?`,
        answerLines: 2,
        answer: `${end} °C`,
        workingSteps: [
          `A temperature rise means adding ${change} °C.`,
          `${start} + ${change} = ${end} °C.`,
        ],
        marks: 2,
      },
    };
  }

  const start = rng.int(2, 9);
  const maxDrop = Math.min(15, start + 14);
  const change = rng.int(start + 2, maxDrop);
  const end = start - change;

  return {
    signature: `core-temp:${start},-${change}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `A fish cold-storage room in ${island.display} is at ${start} °C. The temperature drops by ${change} °C. What is the new temperature?`,
      answerLines: 2,
      answer: `${end} °C`,
      workingSteps: [
        `A temperature drop means subtracting ${change} °C.`,
        `${start} - ${change} = ${end} °C.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSingleGroupCounter(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const pos = rng.int(3, 10);
  let neg = rng.int(3, 10);
  if (neg === pos) {
    neg = pos === 10 ? 9 : pos + 1;
  }
  const zeroPairs = Math.min(pos, neg);
  const net = pos - neg;

  const visual: CounterVisual = {
    type: 'integer-counters',
    groups: [{ positive: pos, negative: neg }],
    showZeroPairs: false,
    alt: buildCountersAlt([{ positive: pos, negative: neg }], false),
  };

  return {
    signature: `core-single-counter:${pos},${neg}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `${student} arranged the +1 and -1 counters shown below. Cancel the zero pairs to write the addition equation and net integer value.`,
      visual,
      answerLines: 2,
      answer: `${pos} + (-${neg}) = ${net}`,
      workingSteps: [
        `There are ${pos} positive (+1) counters and ${neg} negative (-1) counters.`,
        `Cancel ${zeroPairs} zero ${plural(zeroPairs, 'pair')}; ${Math.abs(net)} ${net > 0 ? 'positive (+1)' : 'negative (-1)'} ${plural(Math.abs(net), 'counter')} ${Math.abs(net) === 1 ? 'remains' : 'remain'}, so ${pos} + (-${neg}) = ${net}.`,
      ],
      marks: 2,
    },
  };
}

// ============================================================================
// CHALLENGE TIER (-50 to +50)
// ============================================================================

function buildChallengeSubtractNegative(qNum: number, rng: Rng): BuiltQuestion {
  const negMag = rng.int(4, 24);
  const b = -negMag;
  // Ensure a is non-zero and a - b = a + negMag stays in [-50, 50]
  const minA = -35;
  const maxA = 50 - negMag;
  let a = rng.int(minA, maxA);
  if (a === 0) a = -5;
  const result = a - b;

  return {
    signature: `chal-sub-neg:${a},${b}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Calculate by rewriting subtraction of a negative integer: ${a} - (${b}) = ___`,
      answerLines: 2,
      answer: String(result),
      workingSteps: [
        `Subtracting ${b} is equivalent to adding ${negMag}.`,
        `${a} + ${negMag} = ${result}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingAddend(qNum: number, rng: Rng): BuiltQuestion {
  const firstBlank = rng.bool(0.4);
  const aSign = rng.bool(0.5) ? -1 : 1;
  const a = aSign * rng.int(4, 28);
  // Pick missing integer with opposite sign most of the time so it crosses zero
  const opposite = rng.bool(0.75);
  const mSign = opposite ? -aSign : -1;
  const maxMag = opposite ? 30 : Math.min(25, 50 - Math.abs(a));
  const missing = mSign * rng.int(4, Math.max(4, maxMag));
  const target = a + missing;

  const equation = firstBlank
    ? `___ + ${formatTerm(a)} = ${target}`
    : `${a} + ___ = ${target}`;
  const checkExpr = firstBlank
    ? `${missing} + ${formatTerm(a)}`
    : `${a} + ${formatTerm(missing)}`;

  return {
    signature: `chal-missing:${firstBlank ? 'L' : 'R'}:${a},${missing}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Find the missing integer that makes the equation true: ${equation}`,
      answerLines: 2,
      answer: String(missing),
      workingSteps: [
        `Use the inverse operation: ${target} - ${formatTerm(a)} = ${missing}.`,
        `Check: ${checkExpr} = ${target}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepDepth(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const ascendFirst = rng.bool(0.5);

  if (ascendFirst) {
    const startDepth = rng.int(12, 32);
    const start = -startDepth;
    const up = rng.int(5, Math.min(18, startDepth - 2));
    const mid = start + up;
    const maxDown = Math.min(26, 50 + mid);
    const down = rng.int(6, maxDown);
    const end = mid - down;

    return {
      signature: `chal-depth:UD:${start},${up},${down}`,
      item: {
        id: `nao515-q${qNum}`,
        number: qNum,
        prompt: `During a coral reef survey near ${island.display}, ${student} begins at a depth of ${startDepth} m below sea level (${start} m). ${student} rises ${up} m and then dives ${down} m deeper. What is ${student}'s final position relative to sea level?`,
        answerLines: 2,
        answer: `${end} m`,
        workingSteps: [
          `Step 1 (rise ${up} m): ${start} + ${up} = ${mid} m.`,
          `Step 2 (dive ${down} m deeper): ${mid} - ${down} = ${end} m.`,
        ],
        marks: 2,
      },
    };
  }

  const startDepth = rng.int(10, 26);
  const start = -startDepth;
  const down = rng.int(6, Math.min(20, 48 - startDepth));
  const mid = start - down;
  const up = rng.int(5, Math.min(24, -mid));
  const end = mid + up;

  return {
    signature: `chal-depth:DU:${start},${down},${up}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `During a coral reef survey near ${island.display}, ${student} begins at a depth of ${startDepth} m below sea level (${start} m). ${student} dives ${down} m deeper and then rises ${up} m. What is ${student}'s final position relative to sea level?`,
      answerLines: 2,
      answer: `${end} m`,
      workingSteps: [
        `Step 1 (dive ${down} m deeper): ${start} - ${down} = ${mid} m.`,
        `Step 2 (rise ${up} m): ${mid} + ${up} = ${end} m.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepTemp(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const start = rng.int(-30, -6);
  const rise = rng.int(10, 28);
  const mid = start + rise;
  const maxDrop = Math.min(32, mid + 50);
  let drop = rng.int(10, maxDrop);
  if (drop === rise) {
    drop = rise < maxDrop ? rise + 2 : rise - 2;
  }
  const end = mid - drop;

  return {
    signature: `chal-temp:${start},${rise},${drop}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `A fish cold-storage chamber in ${island.display} is at ${start} °C. During defrosting, the temperature rises by ${rise} °C, and then the freezer cools it down by ${drop} °C. What is the final temperature?`,
      answerLines: 2,
      answer: `${end} °C`,
      workingSteps: [
        `Step 1 (warming): ${start} + ${rise} = ${mid} °C.`,
        `Step 2 (cooling): ${mid} - ${drop} = ${end} °C.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeIntegerSequence(qNum: number, rng: Rng): BuiltQuestion {
  const step = rng.pick([6, 7, 8, 9, 11, 12] as const);
  const minStart = Math.max(step + 1, 5 * step - 50);
  const maxStart = Math.min(50, 4 * step - 1);
  const start = rng.int(minStart, maxStart);
  const terms = Array.from({ length: 6 }, (_, idx) => start - idx * step);

  return {
    signature: `chal-seq:${start},${step}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Find the constant rule and fill in the two missing integers: ${terms[0]}, ___, ${terms[2]}, ${terms[3]}, ${terms[4]}, ___`,
      answerLines: 2,
      answer: `${terms[1]} and ${terms[5]} (rule: subtract ${step})`,
      workingSteps: [
        `Find the constant step from consecutive terms: ${terms[3]} - ${formatTerm(terms[2])} = -${step} (subtract ${step}).`,
        `First blank: ${terms[0]} - ${step} = ${terms[1]}. Last blank: ${terms[4]} - ${step} = ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiGroupCounters(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const groups: CounterVisual['groups'] = [1, 2, 3].map((round) => {
    const pos = rng.int(1, 6);
    let neg = rng.int(1, 6);
    if (neg === pos && round === 1) {
      neg = pos === 6 ? 5 : pos + 1;
    }
    return { positive: pos, negative: neg, label: `Round ${round}` };
  });

  const nets = groups.map((g) => g.positive - g.negative);
  const total = nets[0] + nets[1] + nets[2];

  const visual: CounterVisual = {
    type: 'integer-counters',
    groups,
    showZeroPairs: false,
    alt: buildCountersAlt(groups, false),
  };

  return {
    signature: `chal-3groups:${groups.map((g) => `${g.positive}-${g.negative}`).join('|')}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `${student} recorded three rounds of integer game scores using the counter groups below. Find the value of each round and the combined total.`,
      visual,
      answerLines: 2,
      answer: `Rounds: ${nets.join(', ')}; Total: ${total}`,
      workingSteps: [
        `Cancel zero pairs in each round: Round 1 = ${nets[0]}, Round 2 = ${nets[1]}, Round 3 = ${nets[2]}.`,
        `Combined total: ${nets[0]} + ${formatTerm(nets[1])} + ${formatTerm(nets[2])} = ${total}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeThreeTermExpression(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Compute a + (b) - (c) where b < 0, c < 0, all terms & intermediate/final values in [-50, 50]
  const a = rng.int(-24, 24) || -12;
  const b = -rng.int(4, 22);
  const mid = a + b;
  // Clamp c so mid - c = mid + (-c) stays in [-50, 50]
  const maxNegC = Math.min(22, 50 - mid);
  const negC = rng.int(4, Math.max(4, maxNegC));
  const c = -negC;
  const result = mid - c;

  return {
    signature: `chal-3term:${a},${b},${c}`,
    item: {
      id: `nao515-q${qNum}`,
      number: qNum,
      prompt: `Evaluate step by step: ${a} + (${b}) - (${c}) = ___`,
      answerLines: 2,
      answer: String(result),
      workingSteps: [
        `First add: ${a} + (${b}) = ${mid}.`,
        `Next rewrite subtracting ${c} as adding ${negC}: ${mid} + ${negC} = ${result}.`,
      ],
      marks: 2,
    },
  };
}

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierQuestionBuilder[]> = {
  support: [
    buildSupportCounterNet,
    buildSupportSubtractCrossingZero,
    buildSupportCounterAddition,
    buildSupportBackwardsSequence,
    buildSupportTwoGroupCounters,
    buildSupportContextWordProblem,
  ],
  core: [
    buildCoreCounterEquation,
    buildCoreAddSubIntegers,
    buildCoreBackwardsSequence,
    buildCoreReefDepth,
    buildCoreTemperatureShift,
    buildCoreSingleGroupCounter,
  ],
  challenge: [
    buildChallengeSubtractNegative,
    buildChallengeMissingAddend,
    buildChallengeMultiStepDepth,
    buildChallengeMultiStepTemp,
    buildChallengeIntegerSequence,
    buildChallengeMultiGroupCounters,
    buildChallengeThreeTermExpression,
  ],
};

export const nao515Generator: GeneratorModule = {
  outcomeCode: 'NAO515',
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
      const qNum = i + 1;
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 50; attempt++) {
        const candidate = builder(qNum, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.item.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        // Fallback across other builders in the tier if a tight pool collides
        for (const altBuilder of builders) {
          const candidate = altBuilder(qNum, rng);
          if (
            !seenSignatures.has(candidate.signature) &&
            !seenPrompts.has(candidate.item.prompt)
          ) {
            chosen = candidate;
            break;
          }
        }
      }

      const finalChoice = chosen ?? builder(qNum, rng);
      seenSignatures.add(finalChoice.signature);
      seenPrompts.add(finalChoice.item.prompt);
      questions.push(finalChoice.item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use the +1 and -1 counter models and zero-pair cancellation to add and subtract small integers. Show your working clearly.',
      core:
        'Add and subtract positive and negative integers using counter models, number lines, and zero pairs. Include units where needed.',
      challenge:
        'Apply integer strategies—including subtracting negative numbers and inverse operations—to solve each multi-step problem accurately.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How do zero pairs (+1 and -1) help explain why adding a negative integer lowers the total?',
        'Why does subtracting a negative integer (like 7 - (-4)) move in the positive direction?',
        'How can you check whether a reef-depth or cold-storage answer makes sense in real life?',
      ],
    };
  },
};
