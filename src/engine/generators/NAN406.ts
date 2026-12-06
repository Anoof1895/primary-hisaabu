import {
  HIJRI_OBSERVANCES,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatArabicIndicList, toArabicIndic } from '../dhivehi';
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
 * NAN406 (Grade 4 — Number concept (N)):
 * "Recognize Arabic Indic (Hindu Arabic, Eg: ٠ . ١ . ٢ . ٣ . ٤ . ٥ . ٦ . ٧ . ٨ . ٩)
 * numerals, including zero up to 30."
 *
 * Strictly scoped to integers 0..30 (٠–٣٠, INCLUDING zero), using `toArabicIndic`,
 * converting Arabic-Indic <-> Western numerals, reading/writing Hijri calendar dates
 * via `HIJRI_OBSERVANCES`, and solving calendar-interval problems in Arabic-Indic numerals.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const ARABIC_TO_WESTERN_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  'Dhul-Hijjah',
] as const;

/**
 * Converts an Arabic-Indic numeral string (e.g. '٠', '١٧', '٣٠') back to a Western integer.
 */
export function fromArabicIndic(input: string): number {
  const trimmed = input.trim();
  if (!/^[٠-٩]+$/.test(trimmed)) {
    throw new RangeError(`Expected Arabic-Indic digits only (received "${input}").`);
  }
  const western = trimmed.replace(/[٠-٩]/g, (ch) => ARABIC_TO_WESTERN_MAP[ch]);
  return Number(western);
}

/**
 * Validates that a value is strictly within the NAN406 syllabus range [0, 30].
 */
export function isValidNan406Number(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= 30;
}

function aiList(values: readonly number[]): string {
  for (const n of values) {
    if (!isValidNan406Number(n)) {
      throw new RangeError(`NAN406 numeral must be between 0 and 30 (received ${n}).`);
    }
  }
  return formatArabicIndicList(values);
}

function ai(n: number): string {
  if (!isValidNan406Number(n)) {
    throw new RangeError(`NAN406 numeral must be between 0 and 30 (received ${n}).`);
  }
  return toArabicIndic(n);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (0–20 including zero, matching & simple Hijri dates)
// ---------------------------------------------------------------------------

function buildSupportArabicToWesternSingle(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const n = rng.bool(0.18) ? 0 : rng.int(1, 20);
  const arabic = ai(n);

  return {
    signature: `sup-a2w-1:${n}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Write the Arabic-Indic numeral ${arabic} as a Western numeral.`,
      answerLines: 1,
      answer: String(n),
      workingSteps: [
        `Match each Arabic-Indic digit in ${arabic} to its Western digit.`,
        `${arabic} = ${n}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportWesternToArabicSingle(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const n = rng.bool(0.18) ? 0 : rng.int(1, 20);
  const arabic = ai(n);

  return {
    signature: `sup-w2a-1:${n}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Write the number ${n} in Arabic-Indic numerals.`,
      answerLines: 1,
      answer: arabic,
      workingSteps: [
        `Convert each digit of ${n} into its Arabic-Indic symbol.`,
        `${n} = ${arabic}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportArabicTripleConvert(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const nums = rng.uniqueInts(3, 0, 20);
  const arabicList = aiList(nums);
  const westernList = nums.join(', ');

  return {
    signature: `sup-a2w-3:${nums.join('-')}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Convert these Arabic-Indic numerals to Western numerals: ${arabicList}.`,
      answerLines: 1,
      answer: westernList,
      workingSteps: [
        `Read each numeral carefully: ${nums.map((v) => `${ai(v)} = ${v}`).join('; ')}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportWesternTripleConvert(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const nums = rng.uniqueInts(3, 0, 20);
  const westernList = nums.join(', ');
  const arabicList = aiList(nums);

  return {
    signature: `sup-w2a-3:${nums.join('-')}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Write these numbers in Arabic-Indic numerals: ${westernList}.`,
      answerLines: 1,
      answer: arabicList,
      workingSteps: [
        `Convert each number: ${nums.map((v) => `${v} = ${ai(v)}`).join('; ')}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportHijriDayRead(qNum: number, rng: Rng): BuiltQuestion {
  const obs = rng.pick(HIJRI_OBSERVANCES);
  const arabicDay = ai(obs.hijriDay);

  return {
    signature: `sup-hijri-read:${obs.name}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `On the Hijri calendar, ${obs.name} is on ${arabicDay} ${obs.hijriMonth}. Write this date using a Western numeral.`,
      answerLines: 1,
      answer: `${obs.hijriDay} ${obs.hijriMonth}`,
      workingSteps: [
        `Arabic-Indic ${arabicDay} equals Western ${obs.hijriDay}.`,
        `Date: ${obs.hijriDay} ${obs.hijriMonth}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCompareArabicIndic(qNum: number, rng: Rng): BuiltQuestion {
  const [a, b] = rng.uniqueInts(2, 0, 20);
  const symbol = a < b ? '<' : '>';

  return {
    signature: `sup-cmp:${a}:${b}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Compare ${ai(a)} and ${ai(b)} using < or >. Also write both as Western numerals.`,
      answerLines: 1,
      answer: `${ai(a)} ${symbol} ${ai(b)} (${a} ${symbol} ${b})`,
      workingSteps: [
        `Convert both: ${ai(a)} = ${a} and ${ai(b)} = ${b}.`,
        `Since ${a} ${symbol} ${b}, write ${ai(a)} ${symbol} ${ai(b)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (0–30, Hijri observances, ordering, calendar neighbours)
// ---------------------------------------------------------------------------

function buildCoreArabicToWesternList(qNum: number, rng: Rng): BuiltQuestion {
  const includeZero = rng.bool(0.35);
  const pool = includeZero
    ? [0, ...rng.uniqueInts(2, 11, 30)]
    : [rng.int(1, 19), ...rng.uniqueInts(2, 20, 30)];
  const nums = rng.shuffle(pool);

  return {
    signature: `core-a2w:${nums.join('-')}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Write these Arabic-Indic numerals as Western numerals: ${aiList(nums)}.`,
      answerLines: 1,
      answer: nums.join(', '),
      workingSteps: [
        `Read tens and ones digits left-to-right: ${nums.map((v) => `${ai(v)} = ${v}`).join('; ')}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreWesternToArabicList(qNum: number, rng: Rng): BuiltQuestion {
  const includeZero = rng.bool(0.35);
  const pool = includeZero
    ? [0, ...rng.uniqueInts(2, 12, 30)]
    : [rng.int(2, 19), ...rng.uniqueInts(2, 20, 30)];
  const nums = rng.shuffle(pool);

  return {
    signature: `core-w2a:${nums.join('-')}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Write these Western numerals in Arabic-Indic numerals: ${nums.join(', ')}.`,
      answerLines: 1,
      answer: aiList(nums),
      workingSteps: [
        `Convert each digit using ٠–٩: ${nums.map((v) => `${v} = ${ai(v)}`).join('; ')}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreHijriObservanceWrite(qNum: number, rng: Rng): BuiltQuestion {
  const obs = rng.pick(HIJRI_OBSERVANCES);
  const arabicDay = ai(obs.hijriDay);

  return {
    signature: `core-hijri-write:${obs.name}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `${obs.name} falls on ${obs.hijriDay} ${obs.hijriMonth}. Write this Hijri date using Arabic-Indic numerals.`,
      answerLines: 1,
      answer: `${arabicDay} ${obs.hijriMonth}`,
      workingSteps: [
        `Convert day ${obs.hijriDay} to Arabic-Indic: ${arabicDay}.`,
        `Full date: ${arabicDay} ${obs.hijriMonth}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreHijriObservanceIdentify(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const obs = rng.pick(HIJRI_OBSERVANCES);
  const arabicDay = ai(obs.hijriDay);

  return {
    signature: `core-hijri-id:${obs.name}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `A Maldivian calendar highlights ${arabicDay} ${obs.hijriMonth}. Write the day in Western numerals and name the religious observance.`,
      answerLines: 2,
      answer: `${obs.hijriDay} ${obs.hijriMonth} — ${obs.name}`,
      workingSteps: [
        `${arabicDay} in Western numerals is ${obs.hijriDay}.`,
        `${obs.hijriDay} ${obs.hijriMonth} is ${obs.name}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderArabicIndic(qNum: number, rng: Rng): BuiltQuestion {
  const ascending = rng.bool(0.5);
  const nums = rng.uniqueInts(4, 0, 30);
  const sorted = [...nums].sort((a, b) => (ascending ? a - b : b - a));

  return {
    signature: `core-order:${ascending ? 'asc' : 'desc'}:${nums.join('-')}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Order these Arabic-Indic numerals from ${ascending ? 'smallest to largest' : 'largest to smallest'}: ${aiList(nums)}.`,
      answerLines: 1,
      answer: `${aiList(sorted)} (${sorted.join(', ')})`,
      workingSteps: [
        `Convert to Western values: ${nums.map((v) => `${ai(v)}=${v}`).join(', ')}.`,
        `Order ${ascending ? 'ascending' : 'descending'}: ${aiList(sorted)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCalendarNeighbours(qNum: number, rng: Rng): BuiltQuestion {
  const month = rng.pick(HIJRI_MONTHS);
  const day = rng.int(2, 29);

  return {
    signature: `core-neigh:${month}:${day}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Today is ${ai(day)} ${month}. Write yesterday's date and tomorrow's date in Arabic-Indic numerals.`,
      answerLines: 1,
      answer: `Yesterday: ${ai(day - 1)} ${month}; Tomorrow: ${ai(day + 1)} ${month}`,
      workingSteps: [
        `${ai(day)} = ${day}, so yesterday is ${day - 1} (${ai(day - 1)}) and tomorrow is ${day + 1} (${ai(day + 1)}).`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (calendar intervals, countdowns to ٠, sequences)
// ---------------------------------------------------------------------------

function buildChallengeHijriDaysLater(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const month = rng.pick(['Ramadan', 'Shawwal', 'Dhul-Hijjah', 'Muharram'] as const);
  const startDay = rng.int(1, 21);
  const addDays = rng.int(3, Math.min(9, 30 - startDay));
  const endDay = startDay + addDays;

  return {
    signature: `chal-later:${month}:${startDay}+${addDays}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `${student}'s school holds an assembly on ${ai(startDay)} ${month}. A community event is ${ai(addDays)} days later. Write the event date in Arabic-Indic numerals.`,
      answerLines: 1,
      answer: `${ai(endDay)} ${month} (${endDay} ${month})`,
      workingSteps: [
        `Convert to Western numerals: ${ai(startDay)} = ${startDay} and ${ai(addDays)} = ${addDays}.`,
        `${startDay} + ${addDays} = ${endDay}, which is ${ai(endDay)} ${month}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeHijriDaysEarlier(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const month = rng.pick(['Ramadan', 'Dhul-Hijjah', 'Shawwal', 'Rajab'] as const);
  const eventDay = rng.int(12, 30);
  const subDays = rng.int(3, Math.min(11, eventDay - 1));
  const startDay = eventDay - subDays;

  return {
    signature: `chal-earlier:${month}:${eventDay}-${subDays}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `A Quran recitation contest is on ${ai(eventDay)} ${month}. ${student} begins practising ${ai(subDays)} days earlier. Write the start date in Arabic-Indic numerals.`,
      answerLines: 1,
      answer: `${ai(startDay)} ${month} (${startDay} ${month})`,
      workingSteps: [
        `Convert: ${ai(eventDay)} = ${eventDay} and ${ai(subDays)} = ${subDays}.`,
        `${eventDay} − ${subDays} = ${startDay} → ${ai(startDay)} ${month}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeObservanceInterval(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const mode = rng.int(0, 2);
  if (mode === 0) {
    // Ramadan interval between 1 Ramadan and a late-Ramadan date (15..30)
    const targetDay = rng.int(15, 30);
    const diff = targetDay - 1;
    return {
      signature: `chal-ramadan-gap:${targetDay}`,
      question: {
        id: `nan406-q${qNum}`,
        number: qNum,
        prompt: `Ramadan begins on ${ai(1)} Ramadan. How many days pass from ${ai(1)} Ramadan to ${ai(targetDay)} Ramadan? Write your answer in Arabic-Indic numerals.`,
        answerLines: 1,
        answer: `${ai(diff)} days (${diff} days)`,
        workingSteps: [
          `Convert dates: ${ai(1)} = 1 and ${ai(targetDay)} = ${targetDay}.`,
          `Interval: ${targetDay} − 1 = ${diff} → ${ai(diff)} days.`,
        ],
        marks: 2,
      },
    };
  }

  if (mode === 1) {
    // Dhul-Hijjah observances (Start of Hajj 8, Day of Arafah 9, Eid-ul-Adha 10)
    const startDay = rng.int(1, 7);
    const targetObs = rng.pick(HIJRI_OBSERVANCES.slice(3)); // Hajj (8), Arafah (9), Eid-ul-Adha (10)
    const diff = targetObs.hijriDay - startDay;
    return {
      signature: `chal-dhul-gap:${startDay}:${targetObs.hijriDay}`,
      question: {
        id: `nan406-q${qNum}`,
        number: qNum,
        prompt: `It is ${ai(startDay)} Dhul-Hijjah. ${targetObs.name} is on ${ai(targetObs.hijriDay)} Dhul-Hijjah. How many days away is ${targetObs.name}? Answer in Arabic-Indic numerals.`,
        answerLines: 1,
        answer: `${ai(diff)} days (${diff} days)`,
        workingSteps: [
          `Convert: ${ai(targetObs.hijriDay)} = ${targetObs.hijriDay} and ${ai(startDay)} = ${startDay}.`,
          `${targetObs.hijriDay} − ${startDay} = ${diff} → ${ai(diff)} days.`,
        ],
        marks: 2,
      },
    };
  }

  // General within-month interval
  const month = rng.pick(HIJRI_MONTHS);
  const d1 = rng.int(2, 16);
  const d2 = rng.int(d1 + 4, 30);
  const diff = d2 - d1;
  return {
    signature: `chal-month-gap:${month}:${d1}:${d2}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Find the number of days from ${ai(d1)} ${month} to ${ai(d2)} ${month}. Write the difference in Arabic-Indic numerals.`,
      answerLines: 1,
      answer: `${ai(diff)} days (${diff} days)`,
      workingSteps: [
        `Convert: ${ai(d2)} = ${d2} and ${ai(d1)} = ${d1}.`,
        `${d2} − ${d1} = ${diff} → ${ai(diff)} days.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCountdownWithZero(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const total = rng.int(8, 30);
  const done = rng.bool(0.45) ? total : rng.int(Math.max(1, total - 9), total - 1);
  const left = total - done;

  return {
    signature: `chal-zero:${total}-${done}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `${student} planned ${ai(total)} daily reading tasks during Ramadan and has completed ${ai(done)} of them. How many tasks remain? Write your answer in Arabic-Indic numerals.`,
      answerLines: 1,
      answer: `${ai(left)} (${left})`,
      workingSteps: [
        `Convert: ${ai(total)} = ${total} and ${ai(done)} = ${done}.`,
        `Remaining: ${total} − ${done} = ${left} → ${ai(left)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeArabicIndicSequence(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const descending = rng.bool(0.5);
  const step = rng.pick([2, 3, 4, 5] as const);
  let terms: number[];
  if (descending) {
    // End at 0 or a small non-negative number so ٠ appears naturally
    const end = rng.bool(0.5) ? 0 : rng.int(1, 4);
    const start = end + step * 4;
    terms = [start, start - step, start - step * 2, start - step * 3, end];
  } else {
    const start = rng.int(0, Math.min(8, 30 - step * 4));
    terms = [start, start + step, start + step * 2, start + step * 3, start + step * 4];
  }

  const shown = aiList(terms.slice(0, 3));
  const missing = terms.slice(3);

  return {
    signature: `chal-seq:${terms.join('-')}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `Continue this Arabic-Indic number pattern by writing the next two numerals: ${shown}, ___, ___.`,
      answerLines: 1,
      answer: `${aiList(missing)} (${missing.join(', ')})`,
      workingSteps: [
        `Convert the first three terms: ${terms.slice(0, 3).join(', ')} (rule: ${descending ? `subtract ${step}` : `add ${step}`}).`,
        `Next two terms: ${missing.join(', ')} → ${aiList(missing)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeHijriNoticeTranslate(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const d1 = rng.int(1, 14);
  const d2 = rng.int(d1 + 5, 30);
  const gap = d2 - d1;
  const month = rng.pick(['Ramadan', 'Shawwal', 'Muharram'] as const);

  return {
    signature: `chal-notice:${month}:${d1}:${d2}`,
    question: {
      id: `nan406-q${qNum}`,
      number: qNum,
      prompt: `A school notice lists two dates: ${ai(d1)} ${month} and ${ai(d2)} ${month}. Write both dates in Western numerals and give the number of days between them in Arabic-Indic numerals.`,
      answerLines: 2,
      answer: `${d1} ${month} and ${d2} ${month}; gap: ${ai(gap)} days`,
      workingSteps: [
        `Convert: ${ai(d1)} = ${d1} and ${ai(d2)} = ${d2}.`,
        `Gap: ${d2} − ${d1} = ${gap} → ${ai(gap)} days.`,
      ],
      marks: 2,
    },
  };
}

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportArabicToWesternSingle,
    buildSupportWesternToArabicSingle,
    buildSupportHijriDayRead,
    buildSupportArabicTripleConvert,
    buildSupportWesternTripleConvert,
    buildSupportCompareArabicIndic,
  ],
  core: [
    buildCoreArabicToWesternList,
    buildCoreHijriObservanceWrite,
    buildCoreWesternToArabicList,
    buildCoreHijriObservanceIdentify,
    buildCoreOrderArabicIndic,
    buildCoreCalendarNeighbours,
  ],
  challenge: [
    buildChallengeHijriDaysLater,
    buildChallengeObservanceInterval,
    buildChallengeHijriDaysEarlier,
    buildChallengeCountdownWithZero,
    buildChallengeArabicIndicSequence,
    buildChallengeHijriNoticeTranslate,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the Arabic-Indic digits (٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩) to read and write numbers from 0 to 20 and Hijri calendar dates.',
  core:
    'Convert between Arabic-Indic (٠–٣٠) and Western numerals, order numbers, and read or write Hijri observance dates.',
  challenge:
    'Solve each Hijri calendar interval and pattern problem carefully, writing your final answers in Arabic-Indic numerals (٠–٣٠).',
};

export const nan406Generator: GeneratorModule = {
  outcomeCode: 'NAN406',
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
        'Which Arabic-Indic digits look easiest to mix up (for example ٢ and ٣, or ٧ and ٨), and how do you tell them apart?',
        'How is zero (٠) used in two-digit Arabic-Indic numbers like ١٠, ٢٠, and ٣٠?',
        'Why is it helpful to read Arabic-Indic numerals on a Hijri calendar in the Maldives?',
      ],
    };
  },
};
