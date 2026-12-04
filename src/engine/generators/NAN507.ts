import { MALDIVIAN_STUDENTS } from '../../data/maldivesContext';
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
 * NAN507 (Grade 5 — Number concept (N)):
 * Roman numerals strictly from 1 to 30 (I–XXX, NO zero):
 * converting both ways, comparing/ordering, real-life contexts,
 * and Challenge addition/subtraction statements within 1..30.
 */

const ROMAN_TABLE: readonly string[] = [
  '', // index 0 unused — Roman numerals have no zero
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
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
  'XX',
  'XXI',
  'XXII',
  'XXIII',
  'XXIV',
  'XXV',
  'XXVI',
  'XXVII',
  'XXVIII',
  'XXIX',
  'XXX',
] as const;

export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 30) {
    throw new RangeError(
      `toRoman expects an integer between 1 and 30 (received ${n}).`,
    );
  }
  return ROMAN_TABLE[n];
}

export function fromRoman(roman: string): number {
  const cleaned = roman.trim().toUpperCase();
  const idx = ROMAN_TABLE.indexOf(cleaned);
  if (idx < 1) {
    throw new RangeError(
      `fromRoman expects a valid Roman numeral from I to XXX (received "${roman}").`,
    );
  }
  return idx;
}

const SUBTRACTIVE_NUMS = [4, 9, 14, 19, 24, 29] as const;

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function pickValueForTier(rng: Rng, tier: DifficultyTier): number {
  if (tier === 'support') return rng.int(1, 15);
  if (tier === 'core') return rng.int(4, 30);
  return rng.bool(0.5) ? rng.pick(SUBTRACTIVE_NUMS) : rng.int(11, 30);
}

function buildRomanToArabicQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const value = pickValueForTier(rng, tier);
  const roman = toRoman(value);

  return {
    signature: `r2a-${value}`,
    item: {
      id: `nan507-q${qNum}`,
      number: qNum,
      prompt: `Write the Roman numeral ${roman} as a standard Hindu-Arabic number.`,
      answerLines: 1,
      answer: String(value),
      workingSteps: [
        `Break ${roman} into tens (X = 10), fives (V = 5), and ones (I = 1), noting any subtractive pairs (IV = 4, IX = 9).`,
        `${roman} = ${value}.`,
      ],
      marks: 1,
    },
  };
}

function buildArabicToRomanQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const value = pickValueForTier(rng, tier);
  const roman = toRoman(value);

  return {
    signature: `a2r-${value}`,
    item: {
      id: `nan507-q${qNum}`,
      number: qNum,
      prompt: `Write the number ${value} in Roman numerals.`,
      answerLines: 1,
      answer: roman,
      workingSteps: [
        `Split ${value} into tens (${Math.floor(value / 10) * 10}) and ones (${value % 10}).`,
        `Combine Roman symbols: ${roman}.`,
      ],
      marks: 1,
    },
  };
}

function buildRealLifeContextQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const contextType = rng.int(0, 2);

  if (contextType === 0) {
    // Clock face (1..12)
    const hour = tier === 'support' ? rng.int(1, 12) : rng.pick([4, 6, 7, 8, 9, 11, 12]);
    const romanHour = toRoman(hour);
    return {
      signature: `clock-${hour}`,
      item: {
        id: `nan507-q${qNum}`,
        number: qNum,
        prompt: `On a wall clock with Roman numerals, the hour hand points to ${romanHour}. What hour is it?`,
        answerLines: 1,
        answer: `${hour} o'clock (${hour})`,
        workingSteps: [
          `Read the Roman numeral ${romanHour} on the 1–12 clock face.`,
          `${romanHour} represents ${hour}.`,
        ],
        marks: 1,
      },
    };
  }

  if (contextType === 1) {
    // Book chapter (1..30)
    const chapter = tier === 'support' ? rng.int(3, 15) : rng.int(12, 29);
    const nextChapter = chapter + 1;
    return {
      signature: `chapter-${chapter}`,
      item: {
        id: `nan507-q${qNum}`,
        number: qNum,
        prompt: `${student} finished reading Chapter ${toRoman(chapter)} of a storybook. Write the next chapter number in Roman numerals.`,
        answerLines: 1,
        answer: `${toRoman(nextChapter)} (Chapter ${nextChapter})`,
        workingSteps: [
          `Chapter ${toRoman(chapter)} is Chapter ${chapter}.`,
          `The next chapter is ${nextChapter}, written as ${toRoman(nextChapter)}.`,
        ],
        marks: 1,
      },
    };
  }

  // Annual school inter-house athletics edition (1..30)
  const edition = tier === 'support' ? rng.int(4, 15) : rng.int(14, 30);
  const mod100 = edition % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? 'th'
      : edition % 10 === 1
        ? 'st'
        : edition % 10 === 2
          ? 'nd'
          : edition % 10 === 3
            ? 'rd'
            : 'th';
  return {
    signature: `edition-${edition}`,
    item: {
      id: `nan507-q${qNum}`,
      number: qNum,
      prompt: `A Maldivian school is hosting its ${edition}${suffix} Annual Sports Meet and wants the banner in Roman numerals. Write ${edition} in Roman numerals.`,
      answerLines: 1,
      answer: toRoman(edition),
      workingSteps: [
        `Decompose ${edition} into tens and ones.`,
        `${edition} in Roman numerals is ${toRoman(edition)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCompareOrOrderRomanQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'support') {
    const [a, b] = rng.uniqueInts(2, 1, 15);
    const sign = a > b ? '>' : '<';
    return {
      signature: `cmp-${a}-${b}`,
      item: {
        id: `nan507-q${qNum}`,
        number: qNum,
        prompt: `Compare ${toRoman(a)} and ${toRoman(b)} using < or >.`,
        answerLines: 1,
        answer: `${toRoman(a)} ${sign} ${toRoman(b)} (${a} ${sign} ${b})`,
        workingSteps: [
          `${toRoman(a)} = ${a} and ${toRoman(b)} = ${b}.`,
          `Therefore ${toRoman(a)} ${sign} ${toRoman(b)}.`,
        ],
        marks: 1,
      },
    };
  }

  const ascending = rng.bool(0.5);
  const dirLabel = ascending ? 'smallest to largest' : 'largest to smallest';
  const values =
    tier === 'core'
      ? rng.uniqueInts(4, 4, 30)
      : rng.uniqueInts(4, 9, 30);
  const presented = rng.shuffle(values);
  const sorted = [...values].sort((a, b) => (ascending ? a - b : b - a));

  return {
    signature: `ord-${ascending}-${sorted.join(',')}`,
    item: {
      id: `nan507-q${qNum}`,
      number: qNum,
      prompt: `Order these Roman numerals from ${dirLabel}: ${presented.map(toRoman).join(', ')}.`,
      answerLines: 2,
      answer: `${sorted.map(toRoman).join(', ')} (${sorted.join(', ')})`,
      workingSteps: [
        `Convert each numeral: ${presented.map((v) => `${toRoman(v)}=${v}`).join(', ')}.`,
        `Order ${dirLabel}: ${sorted.map(toRoman).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildSequenceOrArithmeticQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'challenge') {
    const isAddition = rng.bool(0.5);
    if (isAddition) {
      const a = rng.int(4, 19);
      const b = rng.int(3, 30 - a);
      const sum = a + b;
      return {
        signature: `add-${a}-${b}`,
        item: {
          id: `nan507-q${qNum}`,
          number: qNum,
          prompt: `Calculate ${toRoman(a)} + ${toRoman(b)} and write your answer in Roman numerals.`,
          answerLines: 1,
          answer: `${toRoman(sum)} (${sum})`,
          workingSteps: [
            `Convert to standard numbers: ${toRoman(a)} = ${a} and ${toRoman(b)} = ${b}.`,
            `${a} + ${b} = ${sum} → ${toRoman(sum)}.`,
          ],
          marks: 2,
        },
      };
    }

    const a = rng.int(12, 30);
    const b = rng.int(3, a - 1);
    const diff = a - b;
    return {
      signature: `sub-${a}-${b}`,
      item: {
        id: `nan507-q${qNum}`,
        number: qNum,
        prompt: `Calculate ${toRoman(a)} − ${toRoman(b)} and write your answer in Roman numerals.`,
        answerLines: 1,
        answer: `${toRoman(diff)} (${diff})`,
        workingSteps: [
          `Convert to standard numbers: ${toRoman(a)} = ${a} and ${toRoman(b)} = ${b}.`,
          `${a} − ${b} = ${diff} → ${toRoman(diff)}.`,
        ],
        marks: 2,
      },
    };
  }

  // Support / Core: complete a Roman sequence within 1..30
  const step = tier === 'support' ? rng.pick([1, 2, 3]) : rng.pick([2, 3, 4, 5]);
  const maxStart = (tier === 'support' ? 15 : 30) - step * 3;
  const start = rng.int(1, Math.max(1, maxStart));
  const seq = [start, start + step, start + step * 2, start + step * 3];

  return {
    signature: `seq-${seq.join(',')}`,
    item: {
      id: `nan507-q${qNum}`,
      number: qNum,
      prompt: `Find the next Roman numeral in the pattern: ${toRoman(seq[0])}, ${toRoman(seq[1])}, ${toRoman(seq[2])}, ____`,
      answerLines: 1,
      answer: `${toRoman(seq[3])} (${seq[3]})`,
      workingSteps: [
        `Convert the pattern: ${seq[0]}, ${seq[1]}, ${seq[2]} (increases by +${step}).`,
        `Next term: ${seq[2]} + ${step} = ${seq[3]} → ${toRoman(seq[3])}.`,
      ],
      marks: 1,
    },
  };
}

export const nan507Generator: GeneratorModule = {
  outcomeCode: 'NAN507',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = [
      buildRomanToArabicQuestion,
      buildArabicToRomanQuestion,
      buildRealLifeContextQuestion,
      buildCompareOrOrderRomanQuestion,
      buildSequenceOrArithmeticQuestion,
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
        'Use I (1), V (5), and X (10) to read and write Roman numerals from I to XV.',
      core:
        'Read, write, and order Roman numerals from I (1) to XXX (30). Remember there is no symbol for zero.',
      challenge:
        'Watch for subtractive pairs (IV, IX, XIV, XIX, XXIV, XXIX) and solve Roman numeral statements within 1–30.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Explain the rule that tells you why IV means 4 while VI means 6.',
        'Why do Roman numerals have no symbol for zero, and how does that make arithmetic harder than with Hindu-Arabic digits?',
        'How did you check your answer when adding or subtracting Roman numerals?',
      ],
    };
  },
};
