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
 * NAN506 (Grade 5 — Number concept (N)):
 * Arabic-Indic numerals from 0 to 30 and beyond:
 * - Support: 0..99 (2-digit numerals) + simple Hijri day/year reading
 * - Core: 3- and 4-digit numbers + Hijri years/dates (1446–1448 -> ١٤٤٦–١٤٤٨)
 *   for Ramadan, Hajj, Eid-ul-Fitr, Eid-ul-Adha
 * - Challenge: Ordering 4-digit Arabic-Indic numerals and Hijri date/year intervals
 */

const ARABIC_TO_WESTERN: Record<string, string> = {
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

export function fromArabicIndic(input: string): string {
  return input.replace(/[٠-٩]/g, (ch) => ARABIC_TO_WESTERN[ch] ?? ch);
}

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function pickNumberForTier(rng: Rng, tier: DifficultyTier): number {
  if (tier === 'support') {
    // Mix 0..30 and 31..99
    return rng.bool(0.45) ? rng.int(0, 30) : rng.int(31, 99);
  }
  if (tier === 'core') {
    return rng.bool(0.5) ? rng.int(105, 998) : rng.int(1_020, 4_995);
  }
  return rng.int(1_100, 9_899);
}

function buildArabicIndicToWesternQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const num = pickNumberForTier(rng, tier);
  const arabic = toArabicIndic(num);

  return {
    signature: `a2w-${num}`,
    item: {
      id: `nan506-q${qNum}`,
      number: qNum,
      prompt: `Write the Arabic-Indic numeral ${arabic} in standard Hindu-Arabic (Western) digits.`,
      answerLines: 1,
      answer: String(num),
      workingSteps: [
        `Convert each Arabic-Indic digit from left to right: ${arabic}.`,
        `Standard numeral: ${num}.`,
      ],
      marks: 1,
    },
  };
}

function buildWesternToArabicIndicQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const num = pickNumberForTier(rng, tier);
  const arabic = toArabicIndic(num);

  return {
    signature: `w2a-${num}`,
    item: {
      id: `nan506-q${qNum}`,
      number: qNum,
      prompt: `Write ${num} using Arabic-Indic numerals.`,
      answerLines: 1,
      answer: arabic,
      workingSteps: [
        `Replace each digit of ${num} with its Arabic-Indic symbol (٠–٩).`,
        `Result: ${arabic}.`,
      ],
      marks: 1,
    },
  };
}

function buildHijriObservanceDateQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const obs = rng.pick(HIJRI_OBSERVANCES);
  const year = rng.int(1445, 1450);
  const arabicDay = toArabicIndic(obs.hijriDay);
  const arabicYear = toArabicIndic(year);

  if (tier === 'support') {
    return {
      signature: `hijri-s-${obs.name}-${year}`,
      item: {
        id: `nan506-q${qNum}`,
        number: qNum,
        prompt: `${obs.name} is on ${obs.hijriDay} ${obs.hijriMonth}. Write the day number (${obs.hijriDay}) and the Hijri year ${year} in Arabic-Indic numerals.`,
        answerLines: 1,
        answer: `${arabicDay} ${obs.hijriMonth} ${arabicYear}`,
        workingSteps: [
          `Convert day ${obs.hijriDay} → ${arabicDay}.`,
          `Convert year ${year} → ${arabicYear}.`,
        ],
        marks: 2,
      },
    };
  }

  const decodeMode = rng.bool(0.5);
  if (decodeMode) {
    return {
      signature: `hijri-dec-${obs.name}-${year}`,
      item: {
        id: `nan506-q${qNum}`,
        number: qNum,
        prompt: `A Maldives Islamic calendar banner displays ${obs.name}: ${arabicDay} ${obs.hijriMonth} ${arabicYear} AH. Write this date in standard digits.`,
        answerLines: 1,
        answer: `${obs.hijriDay} ${obs.hijriMonth} ${year} AH`,
        workingSteps: [
          `Read day ${arabicDay} as ${obs.hijriDay}.`,
          `Read Hijri year ${arabicYear} as ${year}.`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `hijri-enc-${obs.name}-${year}`,
    item: {
      id: `nan506-q${qNum}`,
      number: qNum,
      prompt: `Write the Hijri date for ${obs.name}, ${obs.hijriDay} ${obs.hijriMonth} ${year} AH, using Arabic-Indic numerals for the day and year.`,
      answerLines: 1,
      answer: `${arabicDay} ${obs.hijriMonth} ${arabicYear} AH`,
      workingSteps: [
        `Day: ${obs.hijriDay} → ${arabicDay}.`,
        `Year: ${year} → ${arabicYear}.`,
      ],
      marks: 2,
    },
  };
}

function buildCompareOrOrderArabicIndicQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'support') {
    const [a, b] = rng.uniqueInts(2, 11, 98);
    const sign = a > b ? '>' : '<';
    return {
      signature: `cmp-${a}-${b}`,
      item: {
        id: `nan506-q${qNum}`,
        number: qNum,
        prompt: `Compare ${toArabicIndic(a)} and ${toArabicIndic(b)} using < or >. Also write both in standard digits.`,
        answerLines: 1,
        answer: `${toArabicIndic(a)} ${sign} ${toArabicIndic(b)} (${a} ${sign} ${b})`,
        workingSteps: [
          `Convert: ${toArabicIndic(a)} = ${a}, ${toArabicIndic(b)} = ${b}.`,
          `Since ${a} ${sign} ${b}, write ${toArabicIndic(a)} ${sign} ${toArabicIndic(b)}.`,
        ],
        marks: 1,
      },
    };
  }

  const ascending = rng.bool(0.5);
  const dirLabel = ascending ? 'smallest to largest' : 'largest to smallest';
  let nums: number[];

  if (tier === 'core') {
    nums = rng.uniqueInts(4, 120, 980);
  } else {
    // Challenge: close 4-digit Arabic-Indic numerals (e.g. 14xx or 4xxx)
    const thousands = rng.pick([1, 2, 3, 4, 6, 7]) * 1_000;
    const offsets = rng.uniqueInts(4, 105, 895);
    nums = offsets.map((o) => thousands + o);
  }

  const presented = rng.shuffle(nums);
  const sorted = [...nums].sort((a, b) => (ascending ? a - b : b - a));

  return {
    signature: `ord-${ascending}-${sorted.join(',')}`,
    item: {
      id: `nan506-q${qNum}`,
      number: qNum,
      prompt: `Order these Arabic-Indic numerals from ${dirLabel}: ${formatArabicIndicList(presented)}.`,
      answerLines: 2,
      answer: `${formatArabicIndicList(sorted)} (${sorted.join(', ')})`,
      workingSteps: [
        `Convert to standard digits: ${presented.join(', ')}.`,
        `Order ${dirLabel}: ${sorted.join(', ')} → ${formatArabicIndicList(sorted)}.`,
      ],
      marks: 2,
    },
  };
}

function buildHijriIntervalQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const student = rng.pick(MALDIVIAN_STUDENTS);

  if (tier === 'support') {
    const start = rng.int(14, 88);
    const step = rng.pick([1, 2, 5, 10]);
    const nextVal = start + step;
    return {
      signature: `seq-${start}-${step}`,
      item: {
        id: `nan506-q${qNum}`,
        number: qNum,
        prompt: `${student} counts forward by ${step} from ${toArabicIndic(start)}. Write the next number in Arabic-Indic numerals.`,
        answerLines: 1,
        answer: `${toArabicIndic(nextVal)} (${nextVal})`,
        workingSteps: [
          `${toArabicIndic(start)} = ${start}.`,
          `${start} + ${step} = ${nextVal} → ${toArabicIndic(nextVal)}.`,
        ],
        marks: 1,
      },
    };
  }

  if (tier === 'core') {
    const year1 = rng.int(1438, 1445);
    const diff = rng.int(2, 6);
    const year2 = year1 + diff;
    return {
      signature: `int-core-${year1}-${year2}`,
      item: {
        id: `nan506-q${qNum}`,
        number: qNum,
        prompt: `How many Hijri years are between Ramadan ${toArabicIndic(year1)} and Ramadan ${toArabicIndic(year2)}? Write your answer in Arabic-Indic numerals.`,
        answerLines: 1,
        answer: `${toArabicIndic(diff)} years (${diff})`,
        workingSteps: [
          `Convert years: ${toArabicIndic(year1)} = ${year1} and ${toArabicIndic(year2)} = ${year2}.`,
          `${year2} − ${year1} = ${diff} → ${toArabicIndic(diff)}.`,
        ],
        marks: 2,
      },
    };
  }

  // Challenge: Hijri date/year interval
  if (rng.bool(0.5)) {
    const year1 = rng.int(1415, 1439);
    const span = rng.int(8, 25);
    const year2 = year1 + span;
    const obs = rng.pick(HIJRI_OBSERVANCES);
    return {
      signature: `int-chal-yr-${year1}-${year2}-${obs.name}`,
      item: {
        id: `nan506-q${qNum}`,
        number: qNum,
        prompt: `${student} saw an island mosque plaque dated ${obs.name} ${toArabicIndic(year1)} AH. How many Hijri years later is ${obs.name} ${toArabicIndic(year2)} AH? Write your answer in both standard and Arabic-Indic numerals.`,
        answerLines: 2,
        answer: `${span} years (${toArabicIndic(span)})`,
        workingSteps: [
          `Convert ${toArabicIndic(year1)} = ${year1} and ${toArabicIndic(year2)} = ${year2}.`,
          `Interval: ${year2} − ${year1} = ${span} (${toArabicIndic(span)}).`,
        ],
        marks: 2,
      },
    };
  }

  const startDay = rng.int(1, 14);
  const endDay = startDay + rng.int(5, 15);
  const daysBetween = endDay - startDay;
  const year = rng.int(1446, 1449);
  return {
    signature: `int-chal-day-${startDay}-${endDay}-${year}`,
    item: {
      id: `nan506-q${qNum}`,
      number: qNum,
      prompt: `During Ramadan ${toArabicIndic(year)}, a school reading challenge ran from ${toArabicIndic(startDay)} Ramadan to ${toArabicIndic(endDay)} Ramadan. Find the difference in days and write it in Arabic-Indic numerals.`,
      answerLines: 2,
      answer: `${toArabicIndic(daysBetween)} days (${daysBetween})`,
      workingSteps: [
        `Convert dates: ${toArabicIndic(startDay)} = ${startDay} and ${toArabicIndic(endDay)} = ${endDay}.`,
        `${endDay} − ${startDay} = ${daysBetween} → ${toArabicIndic(daysBetween)}.`,
      ],
      marks: 2,
    },
  };
}

export const nan506Generator: GeneratorModule = {
  outcomeCode: 'NAN506',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = [
      buildArabicIndicToWesternQuestion,
      buildWesternToArabicIndicQuestion,
      buildHijriObservanceDateQuestion,
      buildCompareOrOrderArabicIndicQuestion,
      buildHijriIntervalQuestion,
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
        'Use the Arabic-Indic digits (٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩) to read and write numbers up to 99 and Hijri dates.',
      core:
        'Convert between Arabic-Indic and standard numerals up to 4 digits, including Hijri years for Islamic observances.',
      challenge:
        'Read, order, and calculate intervals with 4-digit Arabic-Indic numerals and Hijri calendar dates.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Which Arabic-Indic digits (like ٢ and ٦, or ٧ and ٨) are easiest to confuse, and how do you tell them apart?',
        'How does place value work the same way in ٤-digit Arabic-Indic Hijri years as in standard numerals?',
        'Where do you see Arabic-Indic numerals used in everyday life in the Maldives?',
      ],
    };
  },
};
