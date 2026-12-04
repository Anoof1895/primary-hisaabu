import { MALDIVIAN_ISLANDS, MALDIVIAN_STUDENTS } from '../../data/maldivesContext';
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
 * NAN508 (Grade 5 — Number concept (N)):
 * Square numbers (1²–12²) with dot-array visuals (shape: 'square', mixing
 * 'grid' and 'dots', hideLastLabel: true on pattern items), odd-difference
 * patterns, Challenge sum-of-consecutive-odd-numbers patterns, and
 * workspace: 'draw-box' on 1–2 dedicated "draw the next square array" items
 * (with answerLines: 1).
 */

export function squareNumber(n: number): number {
  return n * n;
}

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function buildVisualPatternQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const start = tier === 'support' ? rng.int(1, 2) : rng.int(2, 3);
  const terms = [start, start + 1, start + 2];
  const lastN = terms[terms.length - 1];
  const lastSq = squareNumber(lastN);
  const style: 'grid' | 'dots' = rng.bool(0.5) ? 'grid' : 'dots';

  return {
    signature: `vis-pat-${terms.join(',')}-${style}`,
    item: {
      id: `nan508-q${qNum}`,
      number: qNum,
      prompt: `Study the square number pattern shown below. Find the missing square number for the last ${style === 'grid' ? 'grid' : 'dot array'} (${lastN} × ${lastN}).`,
      visual: {
        type: 'dot-array',
        shape: 'square',
        terms,
        style,
        hideLastLabel: true,
        alt: `Square ${style} pattern showing ${terms.map((t) => `${t}×${t}`).join(', ')} with the final total hidden.`,
      },
      answerLines: 1,
      answer: `${lastSq} (${lastN}² = ${lastN} × ${lastN})`,
      workingSteps: [
        `Count the side length of the last square: ${lastN} rows of ${lastN}.`,
        `${lastN} × ${lastN} = ${lastSq}.`,
      ],
      marks: 1,
    },
  };
}

function buildDrawNextSquareQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const start = tier === 'challenge' ? rng.int(2, 3) : rng.int(1, 2);
  const shownTerms = [start, start + 1, start + 2];
  const nextN = start + 3;
  const nextSq = squareNumber(nextN);
  const style: 'grid' | 'dots' = rng.bool(0.5) ? 'dots' : 'grid';

  return {
    signature: `draw-sq-${nextN}-${style}`,
    item: {
      id: `nan508-q${qNum}`,
      number: qNum,
      prompt: `Draw the next square array (${nextN} × ${nextN}) in the box below and write its total number of ${style === 'grid' ? 'squares' : 'dots'}.`,
      visual: {
        type: 'dot-array',
        shape: 'square',
        terms: shownTerms,
        style,
        hideLastLabel: false,
        alt: `Square ${style} sequence ${shownTerms.map((t) => `${t}×${t}`).join(', ')} leading to ${nextN}×${nextN}.`,
      },
      workspace: 'draw-box',
      answerLines: 1,
      answer: `${nextN} × ${nextN} square array = ${nextSq}`,
      workingSteps: [
        `The side lengths increase by 1 each step: ${shownTerms.join(', ')}, ${nextN}.`,
        `Draw ${nextN} rows of ${nextN} (${nextSq} in total).`,
      ],
      marks: 2,
    },
  };
}

function buildComputeOrIdentifySquareQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const minN = tier === 'support' ? 2 : tier === 'core' ? 4 : 6;
  const maxN = tier === 'support' ? 7 : tier === 'core' ? 10 : 12;

  if (rng.bool(0.5)) {
    const n = rng.int(minN, maxN);
    const sq = squareNumber(n);
    return {
      signature: `calc-${n}`,
      item: {
        id: `nan508-q${qNum}`,
        number: qNum,
        prompt: `Calculate ${n}² and write it as a multiplication statement.`,
        answerLines: 1,
        answer: `${sq} (${n} × ${n} = ${sq})`,
        workingSteps: [
          `${n}² means ${n} multiplied by itself.`,
          `${n} × ${n} = ${sq}.`,
        ],
        marks: 1,
      },
    };
  }

  // Identify which numbers in a list are square numbers
  const sqCandidates = rng.uniqueInts(2, minN, maxN).map(squareNumber);
  const nonSquaresPool = [10, 12, 18, 20, 24, 28, 32, 40, 45, 50, 60, 72, 90, 110, 120, 132];
  const nonSquares = rng.shuffle(nonSquaresPool).slice(0, 2);
  const options = rng.shuffle([...sqCandidates, ...nonSquares]);
  const sortedSquares = [...sqCandidates].sort((a, b) => a - b);

  return {
    signature: `ident-${sortedSquares.join(',')}-${nonSquares.sort((a, b) => a - b).join(',')}`,
    item: {
      id: `nan508-q${qNum}`,
      number: qNum,
      prompt: `Circle or list all the square numbers from this set: ${options.join(', ')}.`,
      answerLines: 1,
      answer: sortedSquares.join(', '),
      workingSteps: [
        'Test each number to see if it equals a whole number multiplied by itself.',
        sortedSquares
          .map((s) => `${s} = ${Math.round(Math.sqrt(s))} × ${Math.round(Math.sqrt(s))}`)
          .join('; '),
      ],
      marks: 2,
    },
  };
}

function buildOddDifferencePatternQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const startN =
    tier === 'support'
      ? rng.int(1, 3)
      : tier === 'core'
        ? rng.int(3, 6)
        : rng.int(5, 8);
  const seq = [
    squareNumber(startN),
    squareNumber(startN + 1),
    squareNumber(startN + 2),
    squareNumber(startN + 3),
  ];
  const nextN = startN + 4;
  const nextVal = squareNumber(nextN);
  const lastDiff = nextVal - seq[3];

  return {
    signature: `odddiff-${startN}`,
    item: {
      id: `nan508-q${qNum}`,
      number: qNum,
      prompt: `Look at the square number sequence: ${seq.join(', ')}, ____. Find the next number and state the odd difference you added.`,
      answerLines: 2,
      answer: `${nextVal} (added +${lastDiff})`,
      workingSteps: [
        `Differences between consecutive terms: +${seq[1] - seq[0]}, +${seq[2] - seq[1]}, +${seq[3] - seq[2]}.`,
        `Next odd difference is +${lastDiff}: ${seq[3]} + ${lastDiff} = ${nextVal} (${nextN}²).`,
      ],
      marks: 2,
    },
  };
}

function buildSideLengthContextQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const n =
    tier === 'support'
      ? rng.int(3, 7)
      : tier === 'core'
        ? rng.int(6, 10)
        : rng.int(8, 12);
  const area = squareNumber(n);

  return {
    signature: `side-${n}`,
    item: {
      id: `nan508-q${qNum}`,
      number: qNum,
      prompt: `${student} arranges ${area} square coral tiles to form a large square courtyard in ${island.display}. How many tiles are along each side?`,
      answerLines: 1,
      answer: `${n} tiles (${n} × ${n} = ${area})`,
      workingSteps: [
        `Find the whole number that multiplies by itself to make ${area}.`,
        `${n} × ${n} = ${area}, so each side has ${n} tiles.`,
      ],
      marks: 1,
    },
  };
}

function buildConsecutiveOddsOrBetweenQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'challenge') {
    const n = rng.int(5, 11);
    const odds = Array.from({ length: n }, (_, idx) => 2 * idx + 1);
    const total = squareNumber(n);

    return {
      signature: `sumodds-${n}`,
      item: {
        id: `nan508-q${qNum}`,
        number: qNum,
        prompt: `Use the square-number pattern to find the sum of the first ${n} odd numbers without adding one by one: ${odds.slice(0, 4).join(' + ')} + ... + ${odds[odds.length - 1]}.`,
        answerLines: 2,
        answer: `${total} (${n}² = ${total})`,
        workingSteps: [
          'The sum of the first n consecutive odd numbers always equals n².',
          `Here n = ${n}, so the sum is ${n}² = ${n} × ${n} = ${total}.`,
        ],
        marks: 2,
      },
    };
  }

  // Support / Core: sum of first 3–6 odd numbers shown explicitly
  const n = tier === 'support' ? rng.int(3, 5) : rng.int(4, 7);
  const odds = Array.from({ length: n }, (_, idx) => 2 * idx + 1);
  const total = squareNumber(n);

  return {
    signature: `oddsum-basic-${n}`,
    item: {
      id: `nan508-q${qNum}`,
      number: qNum,
      prompt: `Find the sum ${odds.join(' + ')} and write your answer as a square number (n²).`,
      answerLines: 1,
      answer: `${total} = ${n}²`,
      workingSteps: [
        `There are ${n} consecutive odd numbers starting from 1.`,
        `Sum = ${total}, which is ${n} × ${n} = ${n}².`,
      ],
      marks: 1,
    },
  };
}

export const nan508Generator: GeneratorModule = {
  outcomeCode: 'NAN508',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    // Index 1 is the dedicated draw-box item: appears once for 4/6 Qs, twice for 8/10 Qs
    const builders = [
      buildVisualPatternQuestion,
      buildDrawNextSquareQuestion,
      buildComputeOrIdentifySquareQuestion,
      buildOddDifferencePatternQuestion,
      buildSideLengthContextQuestion,
      buildConsecutiveOddsOrBetweenQuestion,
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
        'Explore square numbers (1² to 7²) using grids, dots, and equal rows × columns.',
      core:
        'Use arrays and odd-number differences to find square numbers up to 10² (100).',
      challenge:
        'Apply square number facts up to 12² (144) and the sum-of-consecutive-odd-numbers rule.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do the differences between consecutive square numbers (+3, +5, +7, +9...) increase by 2 each time?',
        'How does drawing a square dot array prove that 1 + 3 + 5 + 7 = 4²?',
        'How can you tell quickly that a number like 40 or 50 is NOT a square number?',
      ],
    };
  },
};
