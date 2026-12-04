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
 * NAN407 (Grade 4 — Number concept (N)):
 * "Recognize and write Roman numerals up to 12 and use Roman numerals in necessary situations."
 *
 * Strictly scoped to integers 1..12 (I–XII, NO zero!). Covers bidirectional
 * conversion, comparing/ordering, analogue clock-face & chapter numbering contexts,
 * additive/subtractive pattern explanations (IV, VI, IX, XI), and clock-hour puzzles.
 */

export const ROMAN_NUMERALS_1_TO_12 = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
] as const;

export type RomanNumeral1To12 = (typeof ROMAN_NUMERALS_1_TO_12)[number];

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const BOOK_TITLES = [
  'Maldives Island Stories',
  'Atoll Science Reader',
  'Dhivehi Folktales',
  'Coral Reef Explorers',
  'Grade 4 History Book',
] as const;

const CLOCK_EVENTS = [
  'school assembly',
  'Dhivehi reading club',
  'football practice',
  'ferry crossing',
  'library session',
  'Quran class',
] as const;

/**
 * Converts an integer in [1, 12] to its Roman numeral ('I'..'XII').
 * Strictly excludes 0 and values > 12.
 */
export function toRoman(n: number): RomanNumeral1To12 {
  if (!Number.isInteger(n) || n < 1 || n > 12) {
    throw new RangeError(
      `NAN407 Roman numerals are strictly defined for integers 1 to 12 (received ${n}).`,
    );
  }
  return ROMAN_NUMERALS_1_TO_12[n - 1];
}

/**
 * Converts a Roman numeral in 'I'..'XII' to its integer value in [1, 12].
 */
export function fromRoman(roman: string): number {
  const cleaned = roman.trim().toUpperCase();
  const idx = (ROMAN_NUMERALS_1_TO_12 as readonly string[]).indexOf(cleaned);
  if (idx === -1) {
    throw new RangeError(
      `Expected a Roman numeral from I to XII (received "${roman}").`,
    );
  }
  return idx + 1;
}

function wrapClockHour(hour: number): number {
  const mod = ((hour - 1) % 12 + 12) % 12;
  return mod + 1;
}

function romanBreakdownNote(n: number): string {
  switch (n) {
    case 1:
      return 'I = 1';
    case 2:
      return 'II = 1 + 1 = 2';
    case 3:
      return 'III = 1 + 1 + 1 = 3';
    case 4:
      return 'IV = 5 − 1 = 4 (subtractive)';
    case 5:
      return 'V = 5';
    case 6:
      return 'VI = 5 + 1 = 6 (additive)';
    case 7:
      return 'VII = 5 + 1 + 1 = 7';
    case 8:
      return 'VIII = 5 + 1 + 1 + 1 = 8';
    case 9:
      return 'IX = 10 − 1 = 9 (subtractive)';
    case 10:
      return 'X = 10';
    case 11:
      return 'XI = 10 + 1 = 11 (additive)';
    case 12:
      return 'XII = 10 + 1 + 1 = 12';
    default:
      return `${toRoman(n)} = ${n}`;
  }
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (matching I–XII, chapter labels, clock o'clock, compare)
// ---------------------------------------------------------------------------

function buildSupportRomanToArabic(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(1, 12);
  const roman = toRoman(n);

  return {
    signature: `sup-r2a:${n}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Write the Roman numeral ${roman} as a standard number.`,
      answerLines: 1,
      answer: String(n),
      workingSteps: [romanBreakdownNote(n)],
      marks: 1,
    },
  };
}

function buildSupportArabicToRoman(qNum: number, rng: Rng): BuiltQuestion {
  const n = rng.int(1, 12);
  const roman = toRoman(n);

  return {
    signature: `sup-a2r:${n}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Write the number ${n} as a Roman numeral.`,
      answerLines: 1,
      answer: roman,
      workingSteps: [romanBreakdownNote(n)],
      marks: 1,
    },
  };
}

function buildSupportPairConvert(qNum: number, rng: Rng): BuiltQuestion {
  const [a, b] = rng.uniqueInts(2, 1, 12);
  const toArabic = rng.bool(0.5);

  if (toArabic) {
    return {
      signature: `sup-pair-r2a:${a}-${b}`,
      question: {
        id: `nan407-q${qNum}`,
        number: qNum,
        prompt: `Write both Roman numerals as standard numbers: ${toRoman(a)} and ${toRoman(b)}.`,
        answerLines: 1,
        answer: `${a} and ${b}`,
        workingSteps: [romanBreakdownNote(a), romanBreakdownNote(b)],
        marks: 1,
      },
    };
  }

  return {
    signature: `sup-pair-a2r:${a}-${b}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Write both numbers as Roman numerals: ${a} and ${b}.`,
      answerLines: 1,
      answer: `${toRoman(a)} and ${toRoman(b)}`,
      workingSteps: [romanBreakdownNote(a), romanBreakdownNote(b)],
      marks: 1,
    },
  };
}

function buildSupportChapterContext(qNum: number, rng: Rng): BuiltQuestion {
  const book = rng.pick(BOOK_TITLES);
  const n = rng.int(2, 12);
  const askRoman = rng.bool(0.5);

  return {
    signature: `sup-chap:${askRoman ? 'w' : 'r'}:${n}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: askRoman
        ? `The contents page of "${book}" uses Roman numerals. How should Chapter ${n} be written?`
        : `In "${book}", a student opens to Chapter ${toRoman(n)}. Which chapter number is this?`,
      answerLines: 1,
      answer: askRoman ? `Chapter ${toRoman(n)}` : `Chapter ${n}`,
      workingSteps: [romanBreakdownNote(n)],
      marks: 1,
    },
  };
}

function buildSupportClockHourRead(qNum: number, rng: Rng): BuiltQuestion {
  const hour = rng.int(1, 12);
  const roman = toRoman(hour);

  return {
    signature: `sup-clock:${hour}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `On an analogue clock with Roman numerals, the short hour hand points to ${roman} and the long minute hand points to XII. What time is shown?`,
      answerLines: 1,
      answer: `${hour}:00 (${hour} o'clock)`,
      workingSteps: [
        `${romanBreakdownNote(hour)}; XII = 12 (o'clock).`,
        `The clock shows ${hour} o'clock (${hour}:00).`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCompareRoman(qNum: number, rng: Rng): BuiltQuestion {
  const [a, b] = rng.uniqueInts(2, 1, 12);
  const sym = a < b ? '<' : '>';

  return {
    signature: `sup-cmp:${a}:${b}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Compare ${toRoman(a)} and ${toRoman(b)} using < or >. Also write their standard values.`,
      answerLines: 1,
      answer: `${toRoman(a)} ${sym} ${toRoman(b)} (${a} ${sym} ${b})`,
      workingSteps: [
        `${toRoman(a)} = ${a} and ${toRoman(b)} = ${b}.`,
        `Since ${a} ${sym} ${b}, ${toRoman(a)} ${sym} ${toRoman(b)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (ordering, clock faces, chapter ranges, differences)
// ---------------------------------------------------------------------------

function buildCoreOrderRoman(qNum: number, rng: Rng): BuiltQuestion {
  const ascending = rng.bool(0.5);
  const nums = rng.uniqueInts(4, 1, 12);
  const sorted = [...nums].sort((a, b) => (ascending ? a - b : b - a));

  return {
    signature: `core-order:${ascending ? 'asc' : 'desc'}:${nums.join('-')}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Order these Roman numerals from ${ascending ? 'smallest to largest' : 'largest to smallest'}: ${nums.map(toRoman).join(', ')}.`,
      answerLines: 1,
      answer: `${sorted.map(toRoman).join(', ')} (${sorted.join(', ')})`,
      workingSteps: [
        `Values: ${nums.map((v) => `${toRoman(v)}=${v}`).join(', ')}.`,
        `${ascending ? 'Smallest to largest' : 'Largest to smallest'}: ${sorted.map(toRoman).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreClockFaceTime(qNum: number, rng: Rng): BuiltQuestion {
  const hour = rng.int(1, 12);
  const minuteKind = rng.pick(['half', 'quarter-past', 'oclock'] as const);

  if (minuteKind === 'half') {
    return {
      signature: `core-clock-half:${hour}`,
      question: {
        id: `nan407-q${qNum}`,
        number: qNum,
        prompt: `On a Roman-numeral clock, the hour hand is halfway past ${toRoman(hour)} and the minute hand points to VI. What time is it?`,
        answerLines: 1,
        answer: `${hour}:30 (half past ${hour})`,
        workingSteps: [
          `${toRoman(hour)} = ${hour}; minute hand on VI (6) means 30 minutes.`,
          `Time shown: ${hour}:30.`,
        ],
        marks: 1,
      },
    };
  }

  if (minuteKind === 'quarter-past') {
    return {
      signature: `core-clock-qpast:${hour}`,
      question: {
        id: `nan407-q${qNum}`,
        number: qNum,
        prompt: `On a Roman-numeral clock, the hour hand is just past ${toRoman(hour)} and the minute hand points to III. What time is it?`,
        answerLines: 1,
        answer: `${hour}:15 (quarter past ${hour})`,
        workingSteps: [
          `${toRoman(hour)} = ${hour}; minute hand on III (3) means 15 minutes.`,
          `Time shown: ${hour}:15.`,
        ],
        marks: 1,
      },
    };
  }

  return {
    signature: `core-clock-oclock:${hour}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Write the Roman numerals that the hour hand and minute hand point to at ${hour}:00 on an analogue clock.`,
      answerLines: 1,
      answer: `Hour hand: ${toRoman(hour)}; Minute hand: XII`,
      workingSteps: [
        `${hour} in Roman numerals is ${toRoman(hour)}.`,
        `At o'clock (:00), the minute hand points to 12, which is XII.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreTripleConvert(qNum: number, rng: Rng): BuiltQuestion {
  const nums = rng.uniqueInts(3, 1, 12);
  const toArabic = rng.bool(0.5);

  return {
    signature: `core-3:${toArabic ? 'r2a' : 'a2r'}:${nums.join('-')}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: toArabic
        ? `Convert these Roman numerals to standard numbers: ${nums.map(toRoman).join(', ')}.`
        : `Write these numbers in Roman numerals: ${nums.join(', ')}.`,
      answerLines: 1,
      answer: toArabic ? nums.join(', ') : nums.map(toRoman).join(', '),
      workingSteps: [
        nums.map((v) => `${toRoman(v)} = ${v}`).join('; ') + '.',
      ],
      marks: 1,
    },
  };
}

function buildCoreChapterProgress(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const book = rng.pick(BOOK_TITLES);
  const start = rng.int(1, 8);
  const add = rng.int(2, 12 - start);
  const end = start + add;

  return {
    signature: `core-chap:${start}+${add}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `${student} finishes Chapter ${toRoman(start)} of "${book}" and reads ${add} more chapters. Write the Roman numeral of the chapter ${student} reaches.`,
      answerLines: 1,
      answer: `Chapter ${toRoman(end)} (Chapter ${end})`,
      workingSteps: [
        `Chapter ${toRoman(start)} is Chapter ${start}.`,
        `${start} + ${add} = ${end}, which is Chapter ${toRoman(end)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCompareAndDiff(qNum: number, rng: Rng): BuiltQuestion {
  const [x, y] = rng.uniqueInts(2, 1, 12);
  const larger = Math.max(x, y);
  const smaller = Math.min(x, y);
  const diff = larger - smaller;

  return {
    signature: `core-diff:${x}:${y}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Which Roman numeral is greater: ${toRoman(x)} or ${toRoman(y)}? Write the difference between them as a Roman numeral.`,
      answerLines: 1,
      answer: `Greater: ${toRoman(larger)}; Difference: ${toRoman(diff)} (${diff})`,
      workingSteps: [
        `${toRoman(x)} = ${x} and ${toRoman(y)} = ${y}, so ${toRoman(larger)} is greater.`,
        `Difference: ${larger} − ${smaller} = ${diff} = ${toRoman(diff)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreClockOpposite(qNum: number, rng: Rng): BuiltQuestion {
  const start = rng.int(1, 12);
  const opposite = wrapClockHour(start + 6);

  return {
    signature: `core-opp:${start}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `On a round Roman-numeral clock face, which Roman numeral sits directly opposite ${toRoman(start)} (6 hours away)?`,
      answerLines: 1,
      answer: `${toRoman(opposite)} (${opposite})`,
      workingSteps: [
        `${toRoman(start)} is ${start} on the clock.`,
        `6 hours across from ${start} is ${opposite}, written as ${toRoman(opposite)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (additive/subtractive rules, clock wrap, puzzles)
// ---------------------------------------------------------------------------

interface RulePairSpec {
  id: string;
  a: number;
  b: number;
  explanation: string;
}

const RULE_PAIRS: readonly RulePairSpec[] = [
  {
    id: 'IV-VI',
    a: 4,
    b: 6,
    explanation:
      'In IV, I comes before V so we subtract (5 − 1 = 4); in VI, I comes after V so we add (5 + 1 = 6).',
  },
  {
    id: 'IX-XI',
    a: 9,
    b: 11,
    explanation:
      'In IX, I comes before X so we subtract (10 − 1 = 9); in XI, I comes after X so we add (10 + 1 = 11).',
  },
  {
    id: 'IV-IX',
    a: 4,
    b: 9,
    explanation:
      'Both use the subtractive rule: IV = 5 − 1 = 4 and IX = 10 − 1 = 9.',
  },
  {
    id: 'VI-XI',
    a: 6,
    b: 11,
    explanation:
      'Both use the additive rule: VI = 5 + 1 = 6 and XI = 10 + 1 = 11.',
  },
];

function buildChallengeAdditiveSubtractive(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const pair = rng.pick(RULE_PAIRS);
  const rA = toRoman(pair.a);
  const rB = toRoman(pair.b);

  return {
    signature: `chal-rule:${pair.id}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Compare ${rA} and ${rB}. State both values and explain how the position of I changes each value.`,
      answerLines: 2,
      answer: `${rA} = ${pair.a}, ${rB} = ${pair.b}. ${pair.explanation}`,
      workingSteps: [
        `${romanBreakdownNote(pair.a)}.`,
        `${romanBreakdownNote(pair.b)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeClockWrapForward(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const event = rng.pick(CLOCK_EVENTS);
  const start = rng.int(7, 11);
  const duration = rng.int(12 - start + 1, 7);
  const end = wrapClockHour(start + duration);

  return {
    signature: `chal-wrap-fwd:${start}+${duration}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `A ${event} in ${island.display} starts when the hour hand is on ${toRoman(start)} and lasts ${duration} hours. Which Roman numeral does the hour hand point to when it ends?`,
      answerLines: 1,
      answer: `${toRoman(end)} (${end} o'clock)`,
      workingSteps: [
        `Start at ${toRoman(start)} (${start}) and count forward ${duration} hours past XII (12).`,
        `${start} + ${duration} − 12 = ${end} → ${toRoman(end)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeClockWrapBackward(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const event = rng.pick(CLOCK_EVENTS);
  const end = rng.int(1, 5);
  const duration = rng.int(end + 1, 6);
  const start = wrapClockHour(end - duration);

  return {
    signature: `chal-wrap-bwd:${end}-${duration}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `${student}'s ${event} ended at ${toRoman(end)} o'clock after lasting ${duration} hours. At which Roman numeral did it begin?`,
      answerLines: 1,
      answer: `${toRoman(start)} (${start} o'clock)`,
      workingSteps: [
        `Start at ${toRoman(end)} (${end}) and count back ${duration} hours past XII (12).`,
        `${end} + 12 − ${duration} = ${start} → ${toRoman(start)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRomanArithmetic(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.5);
  if (isAdd) {
    const a = rng.int(2, 9);
    const b = rng.int(2, 12 - a);
    const sum = a + b;
    return {
      signature: `chal-arith:+:${a}:${b}`,
      question: {
        id: `nan407-q${qNum}`,
        number: qNum,
        prompt: `Calculate ${toRoman(a)} + ${toRoman(b)} and write your answer as a Roman numeral.`,
        answerLines: 1,
        answer: `${toRoman(sum)} (${sum})`,
        workingSteps: [
          `Convert: ${toRoman(a)} = ${a} and ${toRoman(b)} = ${b}.`,
          `${a} + ${b} = ${sum} = ${toRoman(sum)}.`,
        ],
        marks: 1,
      },
    };
  }

  const a = rng.int(5, 12);
  const b = rng.int(1, a - 1);
  const diff = a - b;
  return {
    signature: `chal-arith:-:${a}:${b}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${toRoman(a)} − ${toRoman(b)} and write your answer as a Roman numeral.`,
      answerLines: 1,
      answer: `${toRoman(diff)} (${diff})`,
      workingSteps: [
        `Convert: ${toRoman(a)} = ${a} and ${toRoman(b)} = ${b}.`,
        `${a} − ${b} = ${diff} = ${toRoman(diff)}.`,
      ],
      marks: 1,
    },
  };
}

interface MistakeSpec {
  id: string;
  wrong: string;
  target: number;
  reason: string;
}

const ROMAN_MISTAKES: readonly MistakeSpec[] = [
  {
    id: 'IIII',
    wrong: 'IIII',
    target: 4,
    reason: 'A symbol is not repeated four times; write 4 as 5 − 1 = IV.',
  },
  {
    id: 'VIIII',
    wrong: 'VIIII',
    target: 9,
    reason: 'I cannot be repeated four times; write 9 as 10 − 1 = IX.',
  },
  {
    id: 'VV',
    wrong: 'VV',
    target: 10,
    reason: 'V is never repeated; 10 has its own symbol X.',
  },
  {
    id: 'IIX',
    wrong: 'IIX',
    target: 8,
    reason: 'Only one I may be subtracted; write 8 additively as 5 + 3 = VIII.',
  },
  {
    id: 'VVII',
    wrong: 'VVII',
    target: 12,
    reason: 'Use X for 10 instead of VV; 12 is written as XII.',
  },
];

function buildChallengeSpotTheMistake(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const spec = rng.pick(ROMAN_MISTAKES);
  const correct = toRoman(spec.target);

  return {
    signature: `chal-mistake:${spec.id}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote "${spec.wrong}" for the number ${spec.target}. Explain the mistake and write the correct Roman numeral.`,
      answerLines: 2,
      answer: `${correct}. ${spec.reason}`,
      workingSteps: [
        `Rule check: ${spec.reason}`,
        `Correct Roman numeral for ${spec.target}: ${correct}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeClockElapsedHours(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const start = rng.int(8, 12);
  const elapsed = rng.int(2, 7);
  const end = wrapClockHour(start + elapsed);

  return {
    signature: `chal-elapsed:${start}->${end}`,
    question: {
      id: `nan407-q${qNum}`,
      number: qNum,
      prompt: `The hour hand on a Roman-numeral clock moves clockwise from ${toRoman(start)} past XII to ${toRoman(end)}. How many hours passed? Write the answer in Roman numerals.`,
      answerLines: 1,
      answer: `${toRoman(elapsed)} (${elapsed} hours)`,
      workingSteps: [
        `From ${start} to 12 is ${12 - start} hours, then ${end} more hours to ${end}.`,
        `Total: ${12 - start} + ${end} = ${elapsed} hours = ${toRoman(elapsed)}.`,
      ],
      marks: 2,
    },
  };
}

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportRomanToArabic,
    buildSupportArabicToRoman,
    buildSupportClockHourRead,
    buildSupportChapterContext,
    buildSupportPairConvert,
    buildSupportCompareRoman,
  ],
  core: [
    buildCoreOrderRoman,
    buildCoreClockFaceTime,
    buildCoreTripleConvert,
    buildCoreChapterProgress,
    buildCoreCompareAndDiff,
    buildCoreClockOpposite,
  ],
  challenge: [
    buildChallengeAdditiveSubtractive,
    buildChallengeClockWrapForward,
    buildChallengeRomanArithmetic,
    buildChallengeSpotTheMistake,
    buildChallengeClockWrapBackward,
    buildChallengeClockElapsedHours,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Match and write Roman numerals from I (1) to XII (12) using I = 1, V = 5, and X = 10.',
  core:
    'Read Roman-numeral clocks, order numerals from I to XII, and solve chapter and comparison questions.',
  challenge:
    'Apply the additive and subtractive rules of Roman numerals (I–XII) to solve clock-wrap and reasoning puzzles.',
};

export const nan407Generator: GeneratorModule = {
  outcomeCode: 'NAN407',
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
        'How does knowing the subtractive rule (IV = 4, IX = 9) help you avoid mistakes when reading a clock face?',
        'Why is there no Roman numeral for zero (0) in the I–XII system?',
        'Where have you seen Roman numerals used in books, clocks, or buildings around the Maldives?',
      ],
    };
  },
};
