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
 * NAN509 (Grade 5 — Number concept (N)):
 * Triangular numbers (1, 3, 6, 10, 15, 21, 28, 36, 45, 55) with dot-array
 * visuals (shape: 'triangular', hideLastLabel: true on visual continuation
 * items), +n sequences, Challenge T_n + T_{n+1} = (n+1)² connections, and
 * workspace: 'draw-box' on 1–2 dedicated "draw the next triangular array" items
 * (with answerLines: 1).
 */

export function triangularNumber(n: number): number {
  return (n * (n + 1)) / 2;
}

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function buildVisualContinuationQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const start = tier === 'challenge' ? rng.int(2, 3) : rng.int(1, 2);
  const terms = [start, start + 1, start + 2, start + 3];
  const lastN = terms[terms.length - 1];
  const lastTri = triangularNumber(lastN);
  const prevTri = triangularNumber(lastN - 1);

  return {
    signature: `vis-tri-${terms.join(',')}`,
    item: {
      id: `nan509-q${qNum}`,
      number: qNum,
      prompt: `Study the triangular dot pattern below. Find the missing triangular number (T${lastN}) for the last pyramid.`,
      visual: {
        type: 'dot-array',
        shape: 'triangular',
        terms,
        style: 'dots',
        hideLastLabel: true,
        alt: `Triangular dot pyramids for terms ${terms.join(', ')} with the last total hidden.`,
      },
      answerLines: 1,
      answer: `${lastTri} (${prevTri} + ${lastN} = ${lastTri})`,
      workingSteps: [
        `The previous triangle T${lastN - 1} has ${prevTri} dots.`,
        `Add a new bottom row of ${lastN} dots: ${prevTri} + ${lastN} = ${lastTri}.`,
      ],
      marks: 1,
    },
  };
}

function buildDrawNextTriangularQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const start = tier === 'challenge' ? rng.int(2, 3) : rng.int(1, 2);
  const shownTerms = [start, start + 1, start + 2];
  const nextN = start + 3;
  const nextTri = triangularNumber(nextN);

  return {
    signature: `draw-tri-${nextN}`,
    item: {
      id: `nan509-q${qNum}`,
      number: qNum,
      prompt: `Draw the next triangular dot array (T${nextN}) in the box below and write its total number of dots.`,
      visual: {
        type: 'dot-array',
        shape: 'triangular',
        terms: shownTerms,
        style: 'dots',
        hideLastLabel: false,
        alt: `Triangular dot pyramids for terms ${shownTerms.join(', ')} leading to term ${nextN}.`,
      },
      workspace: 'draw-box',
      answerLines: 1,
      answer: `T${nextN} = ${nextTri} dots (${Array.from({ length: nextN }, (_, i) => i + 1).join(' + ')})`,
      workingSteps: [
        `Draw ${nextN} rows with 1, 2, ..., ${nextN} dots.`,
        `Total dots: ${Array.from({ length: nextN }, (_, i) => i + 1).join(' + ')} = ${nextTri}.`,
      ],
      marks: 2,
    },
  };
}

function buildPlusNSequenceQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const startN =
    tier === 'support'
      ? rng.int(1, 3)
      : tier === 'core'
        ? rng.int(2, 4)
        : rng.int(4, 6);
  const shown = [
    triangularNumber(startN),
    triangularNumber(startN + 1),
    triangularNumber(startN + 2),
    triangularNumber(startN + 3),
  ];
  const nextN = startN + 4;
  const nextVal = triangularNumber(nextN);

  return {
    signature: `seq-tri-${startN}`,
    item: {
      id: `nan509-q${qNum}`,
      number: qNum,
      prompt: `Continue the triangular number sequence: ${shown.join(', ')}, ____. Explain the +n rule you used.`,
      answerLines: 2,
      answer: `${nextVal} (add +${nextN})`,
      workingSteps: [
        `Differences are +${startN + 1}, +${startN + 2}, +${startN + 3}.`,
        `Add +${nextN}: ${shown[3]} + ${nextN} = ${nextVal}.`,
      ],
      marks: 2,
    },
  };
}

function buildStackingContextQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const rows =
    tier === 'support'
      ? rng.int(4, 6)
      : tier === 'core'
        ? rng.int(6, 8)
        : rng.int(8, 10);
  const total = triangularNumber(rows);
  const item = rng.pick(['canned tuna tins', 'young coconuts (kurumba)', 'bowling pins']);

  return {
    signature: `stack-${rows}-${item}`,
    item: {
      id: `nan509-q${qNum}`,
      number: qNum,
      prompt: `${student} stacks ${item} in a triangular display at a ${island.display} shop: 1 on top, 2 in the second row, and so on for ${rows} rows. How many ${item} are there in total?`,
      answerLines: 1,
      answer: `${total} (T${rows} = ${total})`,
      workingSteps: [
        `Sum the rows: 1 + 2 + ... + ${rows}.`,
        `T${rows} = ${rows} × ${rows + 1} ÷ 2 = ${total}.`,
      ],
      marks: 2,
    },
  };
}

function buildIdentifyOrFindTermQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'challenge') {
    const n = rng.int(6, 10);
    const val = triangularNumber(n);
    return {
      signature: `find-n-${n}`,
      item: {
        id: `nan509-q${qNum}`,
        number: qNum,
        prompt: `A triangular dot pyramid contains ${val} dots in total. How many rows (n) does the pyramid have?`,
        answerLines: 2,
        answer: `${n} rows (T${n} = ${val})`,
        workingSteps: [
          `Add consecutive counting numbers until you reach ${val}: 1 + 2 + ... + ${n} = ${val}.`,
          `Check formula: ${n} × ${n + 1} ÷ 2 = ${val}.`,
        ],
        marks: 2,
      },
    };
  }

  const maxN = tier === 'support' ? 6 : 8;
  const triChoices = rng.uniqueInts(2, 2, maxN).map(triangularNumber);
  const nonTriPool = [4, 5, 7, 8, 9, 12, 14, 16, 18, 20, 24, 25, 30, 32];
  const nonTri = rng.shuffle(nonTriPool).slice(0, 2);
  const options = rng.shuffle([...triChoices, ...nonTri]);
  const sortedTri = [...triChoices].sort((a, b) => a - b);

  return {
    signature: `id-tri-${sortedTri.join(',')}-${nonTri.sort((a, b) => a - b).join(',')}`,
    item: {
      id: `nan509-q${qNum}`,
      number: qNum,
      prompt: `Which of these numbers are triangular numbers? ${options.join(', ')}`,
      answerLines: 1,
      answer: sortedTri.join(', '),
      workingSteps: [
        'List triangular numbers: 1, 3, 6, 10, 15, 21, 28, 36, 45, 55.',
        `Matching numbers: ${sortedTri.join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildSquareConnectionQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const n =
    tier === 'support'
      ? rng.int(2, 4)
      : tier === 'core'
        ? rng.int(3, 6)
        : rng.int(5, 9);
  const tn = triangularNumber(n);
  const tn1 = triangularNumber(n + 1);
  const sq = (n + 1) * (n + 1);

  if (tier === 'challenge') {
    return {
      signature: `tri-sq-chal-${n}`,
      item: {
        id: `nan509-q${qNum}`,
        number: qNum,
        prompt: `Show that adding the consecutive triangular numbers T${n} (${tn}) and T${n + 1} (${tn1}) produces a square number. Write the equation using n² notation.`,
        answerLines: 2,
        answer: `${tn} + ${tn1} = ${sq} = ${n + 1}²`,
        workingSteps: [
          `Add the two consecutive triangular numbers: ${tn} + ${tn1} = ${sq}.`,
          `Since ${n + 1} × ${n + 1} = ${sq}, T${n} + T${n + 1} = (${n + 1})².`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `tri-sq-basic-${n}`,
    item: {
      id: `nan509-q${qNum}`,
      number: qNum,
      prompt: `Add the two consecutive triangular numbers ${tn} and ${tn1}. What special type of number is the sum?`,
      answerLines: 1,
      answer: `${sq} (a square number, ${n + 1}²)`,
      workingSteps: [
        `${tn} + ${tn1} = ${sq}.`,
        `${sq} = ${n + 1} × ${n + 1} = ${n + 1}², a square number.`,
      ],
      marks: 1,
    },
  };
}

export const nan509Generator: GeneratorModule = {
  outcomeCode: 'NAN509',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    // Index 1 is the dedicated draw-box item: appears once for 4/6 Qs, twice for 8/10 Qs
    const builders = [
      buildVisualContinuationQuestion,
      buildDrawNextTriangularQuestion,
      buildPlusNSequenceQuestion,
      buildStackingContextQuestion,
      buildIdentifyOrFindTermQuestion,
      buildSquareConnectionQuestion,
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
        'Explore triangular numbers (1, 3, 6, 10, 15, 21) by adding one new row of dots each time.',
      core:
        'Use dot pyramids and the +n difference pattern to find triangular numbers up to T8 (36).',
      challenge:
        'Investigate triangular numbers up to T10 (55) and their connection T_n + T_{n+1} = (n+1)².',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does adding the next counting number (+2, +3, +4, +5...) create the triangular number sequence?',
        'Explain with a sketch why two consecutive triangular numbers always fit together to make a square.',
        'How can you find the 10th triangular number without drawing all 55 dots?',
      ],
    };
  },
};
