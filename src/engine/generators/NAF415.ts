import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { compareFractions } from '../fractions';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { fractionModelStyleFor } from '../visualVariety';

/**
 * NAF415 (Grade 4 — Fractions and decimals (F), NIE p. 34):
 * "Represent and compare two-unit fractions and two like fractions (fractions
 * with the same denominator) and explain the role of numerators and
 * denominators in comparing fractions."
 *
 * Covers:
 * - Comparing two unit fractions (1/a vs 1/b) using <, >, =
 * - Comparing two like fractions (same denominator) using <, >, =
 * - Stacked `fraction-bar` visual comparisons
 * - Ordering fractions on a `number-line` using exact integer tick coordinates
 *   0..N paired with `tickLabels` (zero floating-point drift)
 * - Explaining numerator & denominator roles in fraction comparisons
 * - Maldivian recipe & drink measurement contexts
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function compareSymbol(
  a: { num: number; den: number },
  b: { num: number; den: number },
): '<' | '=' | '>' {
  const cmp = compareFractions(a, b);
  if (cmp < 0) return '<';
  if (cmp > 0) return '>';
  return '=';
}

function buildFractionTickLabels(den: number): Record<string, string> {
  const labels: Record<string, string> = {};
  for (let i = 0; i <= den; i++) {
    if (i === 0) {
      labels['0'] = '0';
    } else if (i === den) {
      labels[String(den)] = '1';
    } else {
      labels[String(i)] = `${i}/${den}`;
    }
  }
  return labels;
}

const RECIPE_INGREDIENTS = [
  { item: 'mango juice', unit: 'litre' },
  { item: 'kurumba water', unit: 'litre' },
  { item: 'coconut milk', unit: 'cup' },
  { item: 'roshi flour', unit: 'kg' },
  { item: 'sugar syrup', unit: 'cup' },
  { item: 'lime cordial', unit: 'litre' },
] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportLikeStripCompare(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 5, 6, 8, 10] as const);
  const [n1, n2] = rng.uniqueInts(2, 1, den - 1);
  const sym = compareSymbol({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-like-strip:${n1}/${den}-vs-${n2}/${den}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Look at the two fraction strips below. Compare ${n1}/${den} and ${n2}/${den} using <, >, or =.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: den, shaded: n1, label: `${n1}/${den}` },
          { denominator: den, shaded: n2, label: `${n2}/${den}` },
        ],
        alt: `Two stacked fraction strips divided into ${den} equal parts: top strip has ${n1} shaded (${n1}/${den}), bottom strip has ${n2} shaded (${n2}/${den}).`,
      },
      answerLines: 1,
      answer: `${n1}/${den} ${sym} ${n2}/${den}`,
      workingSteps: [
        `Both strips have the same denominator (${den}), so every part is the same size.`,
        `Compare the numerators: ${n1} ${sym} ${n2}, so ${n1}/${den} ${sym} ${n2}/${den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportUnitStripCompare(qNum: number, rng: Rng): BuiltQuestion {
  const [d1, d2] = rng.shuffle(
    rng.pick([
      [2, 3],
      [2, 4],
      [2, 5],
      [3, 4],
      [3, 6],
      [4, 6],
      [4, 8],
      [3, 5],
      [5, 8],
      [6, 8],
    ] as const),
  );
  const sym = compareSymbol({ num: 1, den: d1 }, { num: 1, den: d2 });

  return {
    signature: `sup-unit-strip:1/${d1}-vs-1/${d2}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction strips below to compare the unit fractions 1/${d1} and 1/${d2} using <, >, or =.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: d1, shaded: 1, label: `1/${d1}` },
          { denominator: d2, shaded: 1, label: `1/${d2}` },
        ],
        alt: `Two stacked fraction strips: top bar shows 1/${d1} shaded, bottom bar shows 1/${d2} shaded.`,
      },
      answerLines: 1,
      answer: `1/${d1} ${sym} 1/${d2}`,
      workingSteps: [
        `Both fractions have numerator 1 (unit fractions).`,
        `A smaller denominator means larger equal pieces: 1/${Math.min(d1, d2)} is longer than 1/${Math.max(d1, d2)}, so 1/${d1} ${sym} 1/${d2}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLineLike(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 5, 6, 8] as const);
  const [n1, n2] = rng.uniqueInts(2, 1, den - 1);
  const tickLabels = buildFractionTickLabels(den);
  const sym = compareSymbol({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-nl-like:${n1}/${den}-vs-${n2}/${den}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Look at the two marked fractions on the number line below. Write a comparison statement using < or >.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: den,
        step: 1,
        tickLabels,
        markers: [
          { value: n1, label: `${n1}/${den}` },
          { value: n2, label: `${n2}/${den}` },
        ],
        alt: `Number line from 0 to 1 divided into ${den} equal parts with markers at ${n1}/${den} and ${n2}/${den}.`,
      },
      answerLines: 1,
      answer: `${n1}/${den} ${sym} ${n2}/${den}`,
      workingSteps: [
        `On a number line, numbers farther to the right are greater.`,
        `${Math.max(n1, n2)}/${den} is to the right of ${Math.min(n1, n2)}/${den}, so ${n1}/${den} ${sym} ${n2}/${den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCompareLikeDirect(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([5, 6, 7, 8, 9, 10] as const);
  const isEqual = rng.bool(0.18);
  let n1: number;
  let n2: number;
  if (isEqual) {
    n1 = rng.int(1, den - 1);
    n2 = n1;
  } else {
    [n1, n2] = rng.uniqueInts(2, 1, den - 1);
  }
  const sym = compareSymbol({ num: n1, den }, { num: n2, den });
  const modelStyle = fractionModelStyleFor(den, qNum);

  return {
    signature: `sup-like-dir:${n1}/${den}-vs-${n2}/${den}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Write <, >, or = in the blank:   ${n1}/${den}  ___  ${n2}/${den}`,
      visual: {
        type: 'fraction-model',
        style: modelStyle,
        denominator: den,
        shaded: n1,
        label: `${n1}/${den}`,
        compareWith: {
          denominator: den,
          shaded: n2,
          label: `${n2}/${den}`,
        },
        alt: `Two ${modelStyle} models divided into ${den} equal parts comparing ${n1}/${den} and ${n2}/${den}.`,
      },
      answerLines: 1,
      answer: `${n1}/${den} ${sym} ${n2}/${den}`,
      workingSteps: [
        `Both fractions have the same denominator (${den}).`,
        `Compare numerators: ${n1} ${sym} ${n2}, so ${n1}/${den} ${sym} ${n2}/${den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportContextRecipeLike(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const ing = rng.pick(RECIPE_INGREDIENTS);
  const den = rng.pick([5, 6, 8, 10] as const);
  const [n1, n2] = rng.uniqueInts(2, 1, den - 1);
  const winner = n1 > n2 ? studentA : studentB;
  const sym = compareSymbol({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-ctx-like:${n1}/${den}-vs-${n2}/${den}:${ing.item}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `${studentA} pours ${n1}/${den} ${ing.unit} of ${ing.item} and ${studentB} pours ${n2}/${den} ${ing.unit}. Who poured more ${ing.item}? Write a comparison using < or >.`,
      visual: {
        type: 'fraction-model',
        style: 'chocolate-bar',
        denominator: den,
        shaded: n1,
        label: `${n1}/${den}`,
        compareWith: {
          denominator: den,
          shaded: n2,
          label: `${n2}/${den}`,
        },
        alt: `Two scored bar models comparing ${n1}/${den} and ${n2}/${den}.`,
      },
      answerLines: 2,
      answer: `${winner} (${n1}/${den} ${sym} ${n2}/${den})`,
      workingSteps: [
        `Both amounts have the same denominator (${den}).`,
        `Since ${n1} ${sym} ${n2}, ${n1}/${den} ${sym} ${n2}/${den}, so ${winner} poured more.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportOrderThreeLike(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 7, 8, 9, 10] as const);
  const nums = rng.uniqueInts(3, 1, den - 1);
  const sorted = [...nums].sort((a, b) => a - b);
  const unsorted = rng.shuffle(nums);
  if (unsorted.every((v, idx) => v === sorted[idx])) {
    const tmp = unsorted[0];
    unsorted[0] = unsorted[2];
    unsorted[2] = tmp;
  }

  return {
    signature: `sup-ord3:${den}:${sorted.join('-')}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Order these like fractions from smallest to greatest:   ${unsorted.map((n) => `${n}/${den}`).join(',   ')}`,
      answerLines: 1,
      answer: sorted.map((n) => `${n}/${den}`).join(' < '),
      workingSteps: [
        `All denominators are ${den}, so order by the numerators: ${sorted.join(' < ')}.`,
        `Result: ${sorted.map((n) => `${n}/${den}`).join(' < ')}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreUnitStripCompare(qNum: number, rng: Rng): BuiltQuestion {
  const [d1, d2] = rng.uniqueInts(2, 2, 12);
  const sym = compareSymbol({ num: 1, den: d1 }, { num: 1, den: d2 });

  return {
    signature: `core-unit-strip:1/${d1}-vs-1/${d2}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Compare 1/${d1} and 1/${d2} using <, >, or =, and explain how the denominators help you decide.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: d1, shaded: 1, label: `1/${d1}` },
          { denominator: d2, shaded: 1, label: `1/${d2}` },
        ],
        alt: `Two stacked fraction strips: top bar shows 1/${d1} shaded, bottom bar shows 1/${d2} shaded.`,
      },
      answerLines: 2,
      answer: `1/${d1} ${sym} 1/${d2}`,
      workingSteps: [
        `Both numerators are 1, so compare the size of each equal part.`,
        `Splitting a whole into ${Math.min(d1, d2)} parts gives larger pieces than splitting it into ${Math.max(d1, d2)} parts, so 1/${d1} ${sym} 1/${d2}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCompareUnitDirect(qNum: number, rng: Rng): BuiltQuestion {
  const [d1, d2] = rng.uniqueInts(2, 2, 12);
  const sym = compareSymbol({ num: 1, den: d1 }, { num: 1, den: d2 });

  return {
    signature: `core-unit-dir:1/${d1}-vs-1/${d2}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Write <, >, or = to compare these two unit fractions:   1/${d1}  ___  1/${d2}`,
      answerLines: 1,
      answer: `1/${d1} ${sym} 1/${d2}`,
      workingSteps: [
        `For unit fractions (numerator 1), a smaller denominator means a larger fraction.`,
        `Since ${Math.min(d1, d2)} < ${Math.max(d1, d2)}, 1/${d1} ${sym} 1/${d2}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreNumberLineOrder(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 8, 10] as const);
  const nums = rng.uniqueInts(3, 1, den - 1);
  const sorted = [...nums].sort((a, b) => a - b);
  const shuffled = rng.shuffle(nums);
  const tickLabels = buildFractionTickLabels(den);

  return {
    signature: `core-nl-ord:${den}:${sorted.join('-')}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Use the number line below to place ${shuffled.map((n) => `${n}/${den}`).join(', ')} in order from smallest to greatest.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: den,
        step: 1,
        tickLabels,
        markers: sorted.map((n) => ({ value: n, label: `${n}/${den}` })),
        alt: `Number line from 0 to 1 marked in ${den}ths with markers at ${sorted.map((n) => `${n}/${den}`).join(', ')}.`,
      },
      answerLines: 1,
      answer: sorted.map((n) => `${n}/${den}`).join(' < '),
      workingSteps: [
        `Read the marked positions from left (closest to 0) to right (closest to 1).`,
        `Order from smallest to greatest: ${sorted.map((n) => `${n}/${den}`).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCompareLikeExplain(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([7, 8, 9, 10, 11, 12] as const);
  const [n1, n2] = rng.uniqueInts(2, 1, den - 1);
  const sym = compareSymbol({ num: n1, den }, { num: n2, den });

  return {
    signature: `core-like-exp:${n1}/${den}-vs-${n2}/${den}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Compare ${n1}/${den} and ${n2}/${den} using <, >, or =. Explain what the numerator tells you when the denominators are the same.`,
      answerLines: 2,
      answer: `${n1}/${den} ${sym} ${n2}/${den}`,
      workingSteps: [
        `The denominator (${den}) is the same, meaning both fractions count parts of the exact same size (1/${den}).`,
        `The numerator counts how many parts we have: ${n1} ${sym} ${n2}, so ${n1}/${den} ${sym} ${n2}/${den}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreContextDrinkUnit(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const ing = rng.pick(RECIPE_INGREDIENTS);
  const [d1, d2] = rng.uniqueInts(2, 2, 10);
  const winner = d1 < d2 ? studentA : studentB;
  const sym = compareSymbol({ num: 1, den: d1 }, { num: 1, den: d2 });

  return {
    signature: `core-ctx-unit:1/${d1}-vs-1/${d2}:${ing.item}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `In a cooking class in ${island.display}, ${studentA} measures 1/${d1} ${ing.unit} of ${ing.item} and ${studentB} measures 1/${d2} ${ing.unit}. Who measured the larger amount? Write an inequality to show your answer.`,
      answerLines: 2,
      answer: `${winner} (1/${d1} ${sym} 1/${d2})`,
      workingSteps: [
        `Compare the unit fractions 1/${d1} and 1/${d2}.`,
        `Smaller denominator = larger piece, so 1/${d1} ${sym} 1/${d2}; ${winner} measured more.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderFourUnit(qNum: number, rng: Rng): BuiltQuestion {
  const dens = rng.uniqueInts(4, 2, 12);
  // Smallest fraction has the largest denominator
  const sortedAsc = [...dens].sort((a, b) => b - a);
  const shuffled = rng.shuffle(dens);

  return {
    signature: `core-ord4-unit:${sortedAsc.join('-')}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Arrange these unit fractions from smallest to greatest:   ${shuffled.map((d) => `1/${d}`).join(',   ')}`,
      answerLines: 1,
      answer: sortedAsc.map((d) => `1/${d}`).join(' < '),
      workingSteps: [
        `For unit fractions, a larger denominator means a smaller fraction.`,
        `Order denominators from largest to smallest (${sortedAsc.join(', ')}) to get ${sortedAsc.map((d) => `1/${d}`).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeExplainUnitRule(qNum: number, rng: Rng): BuiltQuestion {
  const [smallD, bigD] = rng.uniqueInts(2, 2, 12).sort((a, b) => a - b);

  return {
    signature: `chal-exp-unit:1/${smallD}>1/${bigD}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Explain clearly why 1/${smallD} > 1/${bigD} even though ${smallD} < ${bigD}. Refer to the role of the denominator in your explanation.`,
      answerLines: 3,
      answer: `1/${smallD} > 1/${bigD} because splitting 1 whole into ${smallD} equal parts makes larger pieces than splitting the same whole into ${bigD} equal parts.`,
      workingSteps: [
        `The denominator tells how many equal parts 1 whole is divided into.`,
        `Fewer parts (${smallD}) means each part is larger; more parts (${bigD}) means each part is smaller.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNumberLineBenchmarks(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Use exact integer coordinates on 0..12 so 1/12, 1/6, 1/4, 1/3, 1/2 align with zero float drift!
  const unitMarks = [
    { pos: 1, label: '1/12', den: 12 },
    { pos: 2, label: '1/6', den: 6 },
    { pos: 3, label: '1/4', den: 4 },
    { pos: 4, label: '1/3', den: 3 },
    { pos: 6, label: '1/2', den: 2 },
  ] as const;

  const picked = rng.shuffle(unitMarks).slice(0, 3);
  const sortedAsc = [...picked].sort((a, b) => a.pos - b.pos);

  const tickLabels: Record<string, string> = {
    '0': '0',
    '1': '1/12',
    '2': '1/6',
    '3': '1/4',
    '4': '1/3',
    '6': '1/2',
    '8': '2/3',
    '9': '3/4',
    '10': '5/6',
    '12': '1',
  };

  return {
    signature: `chal-nl-bench:${sortedAsc.map((m) => m.label).join('-')}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Look at the unit fractions marked on the 0-to-1 number line below. Write them in order from greatest to smallest.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 12,
        step: 1,
        tickLabels,
        markers: sortedAsc.map((m) => ({ value: m.pos, label: m.label })),
        alt: `Number line from 0 to 1 divided into twelfths with unit fraction markers at ${sortedAsc.map((m) => m.label).join(', ')}.`,
      },
      answerLines: 1,
      answer: [...sortedAsc]
        .reverse()
        .map((m) => m.label)
        .join(' > '),
      workingSteps: [
        `Read the marked fractions from right (greatest) to left (smallest).`,
        `Order from greatest to smallest: ${[...sortedAsc].reverse().map((m) => m.label).join(' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOrderFiveUnitDesc(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const dens = rng.uniqueInts(5, 2, 12);
  // Greatest fraction has smallest denominator
  const sortedDesc = [...dens].sort((a, b) => a - b);
  const shuffled = rng.shuffle(dens);

  return {
    signature: `chal-ord5-desc:${sortedDesc.join('-')}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Order these five unit fractions from greatest to smallest:   ${shuffled.map((d) => `1/${d}`).join(',   ')}`,
      answerLines: 2,
      answer: sortedDesc.map((d) => `1/${d}`).join(' > '),
      workingSteps: [
        `For unit fractions, smaller denominators give larger fractions.`,
        `Order denominators from smallest to largest (${sortedDesc.join(', ')}): ${sortedDesc.map((d) => `1/${d}`).join(' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingNumberCompare(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const isUnit = rng.bool(0.5);
  if (isUnit) {
    const den = rng.pick([4, 5, 6, 7, 8, 9, 10, 12] as const);
    const largestValidDen = den - 1;
    return {
      signature: `chal-miss-unit:1/?>1/${den}`,
      question: {
        id: `naf415-q${qNum}`,
        number: qNum,
        prompt: `What is the largest whole number denominator that makes this inequality true?   1 / ___  >  1/${den}`,
        answerLines: 1,
        answer: `${largestValidDen} (1/${largestValidDen} > 1/${den})`,
        workingSteps: [
          `For 1/□ to be greater than 1/${den}, the denominator □ must be smaller than ${den}.`,
          `The largest whole number smaller than ${den} is ${largestValidDen}.`,
        ],
        marks: 2,
      },
    };
  }

  const den = rng.pick([7, 8, 9, 10, 11, 12] as const);
  const num = rng.int(3, den - 1);
  const largestValidNum = num - 1;
  return {
    signature: `chal-miss-like:?/${den}<${num}/${den}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `What is the largest whole number numerator that makes this inequality true?   ___ / ${den}  <  ${num}/${den}`,
      answerLines: 1,
      answer: `${largestValidNum} (${largestValidNum}/${den} < ${num}/${den})`,
      workingSteps: [
        `Both fractions have denominator ${den}, so the numerator must be less than ${num}.`,
        `The largest whole number less than ${num} is ${largestValidNum}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreeBarUnitChain(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const dens = rng.uniqueInts(3, 2, 10);
  const sortedAsc = [...dens].sort((a, b) => b - a); // smallest fraction first
  const shuffled = rng.shuffle(dens);

  return {
    signature: `chal-3bar-unit:${sortedAsc.join('-')}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `Use the three fraction strips below to write an inequality chain from smallest to greatest (e.g. a < b < c).`,
      visual: {
        type: 'fraction-bar',
        bars: shuffled.map((d) => ({
          denominator: d,
          shaded: 1,
          label: `1/${d}`,
        })),
        alt: `Three stacked unit fraction strips showing ${shuffled.map((d) => `1/${d}`).join(', ')}.`,
      },
      answerLines: 1,
      answer: sortedAsc.map((d) => `1/${d}`).join(' < '),
      workingSteps: [
        `Compare the shaded lengths: larger denominators produce shorter pieces.`,
        `From smallest to greatest: ${sortedAsc.map((d) => `1/${d}`).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeContextMisconception(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const ing = rng.pick(RECIPE_INGREDIENTS);
  const [smallD, bigD] = rng.uniqueInts(2, 3, 12).sort((a, b) => a - b);

  return {
    signature: `chal-ctx-misc:1/${smallD}-vs-1/${bigD}:${ing.item}`,
    question: {
      id: `naf415-q${qNum}`,
      number: qNum,
      prompt: `${student} says, "1/${bigD} ${ing.unit} of ${ing.item} is more than 1/${smallD} ${ing.unit} because ${bigD} is greater than ${smallD}." Is ${student} correct? Explain your reasoning and write the correct comparison.`,
      answerLines: 3,
      answer: `No — 1/${smallD} > 1/${bigD} (dividing into ${bigD} parts makes smaller pieces than dividing into ${smallD} parts).`,
      workingSteps: [
        `${student} compared the denominators as whole numbers instead of thinking about part sizes.`,
        `1/${smallD} has fewer, larger parts than 1/${bigD}, so 1/${smallD} > 1/${bigD}.`,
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
    buildSupportLikeStripCompare,
    buildSupportUnitStripCompare,
    buildSupportNumberLineLike,
    buildSupportCompareLikeDirect,
    buildSupportContextRecipeLike,
    buildSupportOrderThreeLike,
  ],
  core: [
    buildCoreUnitStripCompare,
    buildCoreCompareUnitDirect,
    buildCoreNumberLineOrder,
    buildCoreCompareLikeExplain,
    buildCoreContextDrinkUnit,
    buildCoreOrderFourUnit,
  ],
  challenge: [
    buildChallengeExplainUnitRule,
    buildChallengeNumberLineBenchmarks,
    buildChallengeOrderFiveUnitDesc,
    buildChallengeMissingNumberCompare,
    buildChallengeThreeBarUnitChain,
    buildChallengeContextMisconception,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the fraction strips and number lines to compare like fractions and unit fractions with <, >, or =.',
  core:
    'Compare unit fractions and like fractions using <, >, and =, and order fractions accurately on number lines.',
  challenge:
    'Order sets of unit fractions, solve missing-number inequalities, and explain how numerators and denominators determine fraction size.',
};

export const naf415Generator: GeneratorModule = {
  outcomeCode: 'NAF415',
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

      for (let attempt = 0; attempt < 40; attempt++) {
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
          for (let attempt = 0; attempt < 20; attempt++) {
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
        'When two fractions have the same denominator, why do we only need to compare their numerators?',
        'Why does a larger denominator make a unit fraction smaller?',
        'How does placing fractions on a 0-to-1 number line help you check your comparison?',
      ],
    };
  },
};
