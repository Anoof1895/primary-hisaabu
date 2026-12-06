import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { gcd, simplifyFraction } from '../fractions';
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
 * NAR620 (Grade 6 — Ratio (R), NIE p. 60):
 * "Make connections between simplifying fractions, equivalent fractions, find
 * equivalent ratios (equivalent ratios of fractions and percentages) and
 * express ratios in simplest forms."
 *
 * Covers:
 * - Expressing ratios in simplest form (`gcd(a, b) === 1`)
 * - Connecting ratios to fractions & percentages (`1:1 -> 1/2 = 50%`, `1:3 -> 1/4 = 25%`, `2:3 -> 2/5 = 40%`)
 * - Equivalent ratio chains (`6:9 = 2:3 = 8:?`) and recipe scaling (NIE p. 60: 9 eggs for 6 people -> 12 eggs for 8 people)
 * - Sharing quantities in a given ratio & simplifying ratios with metric unit conversions
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function makeRatioDoubleNumberLine(
  topLabel: string,
  bottomLabel: string,
  p: number,
  q: number,
  steps: number,
  hide: { index: number; side: 'top' | 'bottom' },
): Extract<QuestionVisual, { type: 'double-number-line' }> {
  const ticks = Array.from({ length: steps + 1 }, (_, k) => ({
    topValue: String(k * p),
    bottomValue: String(k * q),
    hideTopInQuestion: hide.side === 'top' && hide.index === k,
    hideBottomInQuestion: hide.side === 'bottom' && hide.index === k,
    highlight: hide.index === k,
  }));

  return {
    type: 'double-number-line',
    variant: 'ratio',
    topLabel,
    bottomLabel,
    ticks,
    alt: `Double number line showing equivalent ratios of ${p}:${q} for ${topLabel} to ${bottomLabel}.`,
  };
}

function questionKey(q: QuestionItem): string {
  return `${q.prompt}||${q.dhivehiText ?? ''}||${q.visual ? JSON.stringify(q.visual) : ''}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (simplifying basic ratios, DNL scaling, basic F/% links)
// ---------------------------------------------------------------------------

function buildSupportSimplifyBasic(qNum: number, rng: Rng): BuiltQuestion {
  const bases = [
    [1, 2],
    [1, 3],
    [2, 3],
    [3, 4],
    [2, 5],
    [3, 5],
    [4, 5],
    [3, 2],
    [5, 3],
    [1, 4],
  ] as const;
  const [p, q] = rng.pick(bases);
  const k = rng.pick([2, 3, 4, 5] as const);
  const a = p * k;
  const b = q * k;

  return {
    signature: `sup-simp:${a}:${b}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Write the ratio ${a}:${b} in its simplest form.`,
      answerLines: 1,
      answer: `${p}:${q}`,
      workingSteps: [
        `The highest common factor of ${a} and ${b} is ${k}.`,
        `Divide both sides by ${k}: (${a} ÷ ${k}) : (${b} ÷ ${k}) = ${p}:${q}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDoubleLineEquiv(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { top: 'Eggs', bot: 'People', p: 3, q: 2 },
    { top: 'Sugar', bot: 'Flour', p: 2, q: 5 },
    { top: 'Cups', bot: 'Litres', p: 4, q: 1 },
    { top: 'Tuna', bot: 'Rice', p: 2, q: 3 },
    { top: 'Boys', bot: 'Girls', p: 3, q: 4 },
    { top: 'Syrup', bot: 'Water', p: 1, q: 3 },
  ] as const;
  const c = rng.pick(cases);
  const hideIdx = rng.pick([2, 3, 4] as const);
  const side: 'top' | 'bottom' = rng.bool(0.5) ? 'top' : 'bottom';
  const ans = side === 'top' ? hideIdx * c.p : hideIdx * c.q;

  return {
    signature: `sup-dnl:${c.p}:${c.q}:${hideIdx}:${side}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Use the double number line below to find the missing value (?) in the equivalent ratio for ${c.p}:${c.q}.`,
      visual: makeRatioDoubleNumberLine(c.top, c.bot, c.p, c.q, 4, {
        index: hideIdx,
        side,
      }),
      answerLines: 1,
      answer: String(ans),
      workingSteps: [
        `Tick ${hideIdx} scales the simplest ratio ${c.p}:${c.q} by ${hideIdx}.`,
        `${hideIdx} × ${side === 'top' ? c.p : c.q} = ${ans}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMissingTermMultiply(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const bases = [
    [1, 3],
    [2, 3],
    [2, 5],
    [3, 4],
    [3, 5],
    [4, 5],
    [3, 7],
    [5, 2],
  ] as const;
  const [p, q] = rng.pick(bases);
  const k = rng.pick([2, 3, 4, 5] as const);
  const hideSecond = rng.bool(0.5);
  const ans = hideSecond ? k * q : k * p;

  return {
    signature: `sup-miss:${p}:${q}:${k}:${hideSecond ? 'r' : 'l'}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: hideSecond
        ? `Find the missing number to make the ratios equivalent: ${p}:${q} = ${k * p}:___`
        : `Find the missing number to make the ratios equivalent: ${p}:${q} = ___:${k * q}`,
      answerLines: 1,
      answer: String(ans),
      workingSteps: [
        `Scale factor = ${k} (since ${hideSecond ? `${k * p} ÷ ${p}` : `${k * q} ÷ ${q}`} = ${k}).`,
        `Multiply the other term by ${k}: ${hideSecond ? q : p} × ${k} = ${ans}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRatioToFracPct(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: 1, b: 1, frac: '1/2', pct: 50 },
    { a: 1, b: 3, frac: '1/4', pct: 25 },
    { a: 3, b: 1, frac: '3/4', pct: 75 },
    { a: 1, b: 4, frac: '1/5', pct: 20 },
    { a: 2, b: 3, frac: '2/5', pct: 40 },
    { a: 3, b: 2, frac: '3/5', pct: 60 },
    { a: 4, b: 1, frac: '4/5', pct: 80 },
    { a: 1, b: 9, frac: '1/10', pct: 10 },
    { a: 3, b: 7, frac: '3/10', pct: 30 },
    { a: 7, b: 3, frac: '7/10', pct: 70 },
  ] as const;
  const c = rng.pick(cases);
  const total = c.a + c.b;

  return {
    signature: `sup-rfp:${c.a}:${c.b}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Two parts are in the ratio ${c.a}:${c.b}. What fraction (in simplest form) and what percentage of the whole does the first part represent?`,
      answerLines: 2,
      answer: `${c.frac} and ${c.pct}%`,
      workingSteps: [
        `Total parts = ${c.a} + ${c.b} = ${total}.`,
        `First part as a fraction = ${c.a}/${total} = ${c.frac}.`,
        `Convert ${c.frac} to a percentage: ${c.pct}%.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSimplifyContext(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { a: 12, b: 16, itemA: 'boys', itemB: 'girls' },
    { a: 10, b: 15, itemA: 'mangoes', itemB: 'bananas' },
    { a: 8, b: 12, itemA: 'dhonis', itemB: 'launches' },
    { a: 9, b: 15, itemA: 'red chairs', itemB: 'blue chairs' },
    { a: 14, b: 21, itemA: 'palm trees', itemB: 'breadfruit trees' },
    { a: 6, b: 18, itemA: 'teachers', itemB: 'classrooms' },
    { a: 15, b: 20, itemA: 'storybooks', itemB: 'notebooks' },
  ] as const;
  const c = rng.pick(cases);
  const d = gcd(c.a, c.b);
  const p = c.a / d;
  const q = c.b / d;

  return {
    signature: `sup-ctx:${c.a}:${c.b}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, a count records ${c.a} ${c.itemA} and ${c.b} ${c.itemB}. Write the ratio of ${c.itemA} to ${c.itemB} in simplest form.`,
      answerLines: 2,
      answer: `${p}:${q}`,
      workingSteps: [
        `Start with ${c.a}:${c.b}. The HCF of ${c.a} and ${c.b} is ${d}.`,
        `Divide both sides by ${d}: ${p}:${q}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportIdentifyEquiv(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { base: '2:3', right: '8:12', wrong1: '6:12', wrong2: '4:9' },
    { base: '3:5', right: '9:15', wrong1: '6:15', wrong2: '9:10' },
    { base: '1:4', right: '5:20', wrong1: '4:12', wrong2: '3:16' },
    { base: '4:5', right: '12:15', wrong1: '8:15', wrong2: '12:20' },
    { base: '3:2', right: '12:8', wrong1: '9:8', wrong2: '12:6' },
    { base: '2:7', right: '6:21', wrong1: '4:21', wrong2: '6:14' },
  ] as const;
  const c = rng.pick(cases);
  const choices = rng.shuffle([c.right, c.wrong1, c.wrong2]);

  return {
    signature: `sup-id:${c.base}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Which of these ratios is equivalent to ${c.base}? ${choices.join(', ')}`,
      answerLines: 1,
      answer: c.right,
      workingSteps: [
        `Simplify each option: ${c.right} simplifies to ${c.base}.`,
        `Therefore ${c.right} is equivalent to ${c.base}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (two-digit simplify, equivalent chains, NIE p. 60 scaling)
// ---------------------------------------------------------------------------

function buildCoreSimplifyTwoDigit(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    [18, 24],
    [24, 36],
    [20, 35],
    [28, 42],
    [30, 45],
    [16, 40],
    [27, 36],
    [32, 48],
    [25, 40],
    [14, 35],
    [36, 48],
    [21, 28],
    [24, 40],
    [18, 45],
  ] as const;
  const [a, b] = rng.pick(pool);
  const d = gcd(a, b);
  const p = a / d;
  const q = b / d;

  return {
    signature: `core-simp:${a}:${b}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Express the ratio ${a}:${b} in its simplest form.`,
      answerLines: 1,
      answer: `${p}:${q}`,
      workingSteps: [
        `Find the highest common factor of ${a} and ${b}: HCF(${a}, ${b}) = ${d}.`,
        `Divide both terms by ${d}: ${a} ÷ ${d} = ${p}, ${b} ÷ ${d} = ${q} → ${p}:${q}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreEquivalentChain(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { p: 2, q: 3, k1: 3, k2: 4 }, // 6:9 = 2:3 = 8:? -> 12
    { p: 3, q: 2, k1: 3, k2: 4 }, // 9:6 = 3:2 = 12:? -> 8
    { p: 3, q: 4, k1: 2, k2: 5 }, // 6:8 = 3:4 = 15:? -> 20
    { p: 2, q: 5, k1: 3, k2: 4 }, // 6:15 = 2:5 = 8:? -> 20
    { p: 4, q: 3, k1: 3, k2: 5 }, // 12:9 = 4:3 = 20:? -> 15
    { p: 5, q: 4, k1: 2, k2: 3 }, // 10:8 = 5:4 = 15:? -> 12
    { p: 3, q: 5, k1: 4, k2: 3 }, // 12:20 = 3:5 = 9:? -> 15
    { p: 4, q: 5, k1: 3, k2: 2 }, // 12:15 = 4:5 = 8:? -> 10
  ] as const;
  const c = rng.pick(cases);
  const a1 = c.k1 * c.p;
  const b1 = c.k1 * c.q;
  const a2 = c.k2 * c.p;
  const b2 = c.k2 * c.q;

  return {
    signature: `core-chain:${a1}:${b1}:${a2}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Find the missing number in the equivalent ratio: ${a1}:${b1} = ${a2}:___`,
      answerLines: 2,
      answer: String(b2),
      workingSteps: [
        `First simplify ${a1}:${b1} by dividing by ${c.k1}: ${c.p}:${c.q}.`,
        `Scale ${c.p}:${c.q} by ${c.k2} (since ${a2} ÷ ${c.p} = ${c.k2}): ${c.q} × ${c.k2} = ${b2}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRecipeScaling(qNum: number, rng: Rng): BuiltQuestion {
  // Matches NIE p. 60: 9 eggs for 6 people -> 12 eggs for 8 people
  const cases = [
    { p: 3, q: 2, k1: 3, k2: 4, item: 'eggs', dish: 'foni boakibaa' }, // 9 for 6 -> 12 for 8
    { p: 2, q: 3, k1: 3, k2: 5, item: 'cups of sugar', dish: 'saagu bondibaiy' }, // 6 for 9 -> 10 for 15
    { p: 3, q: 4, k1: 2, k2: 3, item: 'tins of tuna', dish: 'mas huni' }, // 6 for 8 -> 9 for 12
    { p: 5, q: 3, k1: 2, k2: 4, item: 'cups of flour', dish: 'roshi' }, // 10 for 6 -> 20 for 12
    { p: 4, q: 3, k1: 3, k2: 5, item: 'coconuts', dish: 'kulhi boakibaa' }, // 12 for 9 -> 20 for 15
    { p: 2, q: 5, k1: 3, k2: 4, item: 'litres of mango syrup', dish: 'feast punch' }, // 6 for 15 -> 8 for 20
    { p: 5, q: 2, k1: 2, k2: 3, item: 'cups of rice', dish: 'biryani' }, // 10 for 4 -> 15 for 6
  ] as const;
  const c = rng.pick(cases);
  const givenItem = c.k1 * c.p;
  const givenPeople = c.k1 * c.q;
  const targetPeople = c.k2 * c.q;
  const targetItem = c.k2 * c.p;

  return {
    signature: `core-recipe:${givenItem}:${givenPeople}:${targetPeople}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `A ${c.dish} recipe uses ${givenItem} ${c.item} for ${givenPeople} people. How many ${c.item} are needed for ${targetPeople} people?`,
      answerLines: 2,
      answer: `${targetItem} ${c.item}`,
      workingSteps: [
        `Simplify the ratio ${givenItem}:${givenPeople} by dividing by ${c.k1} to get ${c.p}:${c.q} (${c.p} ${c.item} for every ${c.q} people).`,
        `Multiply by ${c.k2} to reach ${targetPeople} people: ${c.p} × ${c.k2} = ${targetItem} ${c.item}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDoubleLineScaling(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { top: 'Eggs', bot: 'People', p: 3, q: 2 },
    { top: 'Sugar', bot: 'Flour', p: 2, q: 5 },
    { top: 'Fish', bot: 'Guests', p: 4, q: 3 },
    { top: 'Juice', bot: 'Water', p: 3, q: 5 },
    { top: 'Rice', bot: 'People', p: 5, q: 4 },
    { top: 'Coconuts', bot: 'Trays', p: 3, q: 4 },
  ] as const;
  const c = rng.pick(cases);
  const hideIdx = rng.pick([3, 4, 5] as const);
  const side: 'top' | 'bottom' = rng.bool(0.5) ? 'top' : 'bottom';
  const ans = side === 'top' ? hideIdx * c.p : hideIdx * c.q;

  return {
    signature: `core-dnl:${c.p}:${c.q}:${hideIdx}:${side}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Use the equivalent-ratio double number line below to find the missing value (?) and state the simplest ratio of ${c.top} to ${c.bot}.`,
      visual: makeRatioDoubleNumberLine(c.top, c.bot, c.p, c.q, 5, {
        index: hideIdx,
        side,
      }),
      answerLines: 2,
      answer: `${ans}; simplest ratio ${c.p}:${c.q}`,
      workingSteps: [
        `The simplest ratio at step 1 is ${c.p}:${c.q}.`,
        `At step ${hideIdx}: ${hideIdx} × ${side === 'top' ? c.p : c.q} = ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRatioToFracPct(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: 4, b: 6, simpA: 2, simpB: 3, frac: '2/5', pct: 40 },
    { a: 6, b: 14, simpA: 3, simpB: 7, frac: '3/10', pct: 30 },
    { a: 5, b: 15, simpA: 1, simpB: 3, frac: '1/4', pct: 25 },
    { a: 12, b: 4, simpA: 3, simpB: 1, frac: '3/4', pct: 75 },
    { a: 9, b: 11, simpA: 9, simpB: 11, frac: '9/20', pct: 45 },
    { a: 7, b: 13, simpA: 7, simpB: 13, frac: '7/20', pct: 35 },
    { a: 12, b: 8, simpA: 3, simpB: 2, frac: '3/5', pct: 60 },
    { a: 14, b: 6, simpA: 7, simpB: 3, frac: '7/10', pct: 70 },
  ] as const;
  const c = rng.pick(cases);
  const total = c.simpA + c.simpB;

  return {
    signature: `core-rfp:${c.a}:${c.b}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `A mixture has ingredients A and B in the ratio ${c.a}:${c.b}. Write this ratio in simplest form, then give the fraction (simplest form) and percentage of the whole that is ingredient A.`,
      answerLines: 2,
      answer: `${c.simpA}:${c.simpB}; ${c.frac} and ${c.pct}%`,
      workingSteps: [
        `Simplify ${c.a}:${c.b} to ${c.simpA}:${c.simpB} (total = ${total} parts).`,
        `Ingredient A is ${c.simpA}/${total} = ${c.frac} = ${c.pct}% of the whole.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreMapScale(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { mapCm: 1, realM: 50, queryCm: 7 },
    { mapCm: 1, realM: 25, queryCm: 9 },
    { mapCm: 2, realM: 150, queryCm: 6 },
    { mapCm: 2, realM: 90, queryCm: 8 },
    { mapCm: 3, realM: 120, queryCm: 5 },
    { mapCm: 1, realM: 40, queryCm: 12 },
  ] as const;
  const c = rng.pick(cases);
  const perCm = c.realM / c.mapCm;
  const ans = perCm * c.queryCm;

  return {
    signature: `core-map:${c.mapCm}:${c.realM}:${c.queryCm}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `On a map of ${island.display}, ${c.mapCm} cm represents ${c.realM} m in real life. What real-life distance is represented by ${c.queryCm} cm on the map?`,
      answerLines: 2,
      answer: `${ans} m`,
      workingSteps: [
        `Find the unit scale: 1 cm represents ${c.realM} ÷ ${c.mapCm} = ${perCm} m.`,
        `Multiply by ${c.queryCm}: ${c.queryCm} × ${perCm} m = ${ans} m.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (sharing in a ratio, unit conversion, % -> ratio)
// ---------------------------------------------------------------------------

function buildChallengeShareInRatio(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const cases = [
    { p: 2, q: 3, k: 24, unit: 'MVR' },
    { p: 3, q: 5, k: 15, unit: 'MVR' },
    { p: 4, q: 3, k: 20, unit: 'MVR' },
    { p: 5, q: 2, k: 18, unit: 'kg of fish' },
    { p: 3, q: 7, k: 12, unit: 'MVR' },
    { p: 5, q: 4, k: 15, unit: 'MVR' },
    { p: 2, q: 5, k: 25, unit: 'MVR' },
  ] as const;
  const c = rng.pick(cases);
  const total = c.k * (c.p + c.q);
  const shareA = c.k * c.p;
  const shareB = c.k * c.q;
  const fmt = (n: number) =>
    c.unit === 'MVR' ? `MVR ${n}` : `${n} ${c.unit}`;

  return {
    signature: `chal-share:${c.p}:${c.q}:${c.k}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `${studentA} and ${studentB} share ${fmt(total)} in the ratio ${c.p}:${c.q}. How much does each person receive?`,
      answerLines: 2,
      answer: `${studentA}: ${fmt(shareA)}, ${studentB}: ${fmt(shareB)}`,
      workingSteps: [
        `Total parts = ${c.p} + ${c.q} = ${c.p + c.q}.`,
        `1 part = ${total} ÷ ${c.p + c.q} = ${c.k}.`,
        `${studentA} gets ${c.p} × ${c.k} = ${fmt(shareA)}; ${studentB} gets ${c.q} × ${c.k} = ${fmt(shareB)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeGivenOneShare(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const cases = [
    { p: 3, q: 5, k: 16 },
    { p: 2, q: 7, k: 15 },
    { p: 4, q: 5, k: 12 },
    { p: 5, q: 3, k: 14 },
    { p: 3, q: 4, k: 25 },
    { p: 7, q: 4, k: 10 },
  ] as const;
  const c = rng.pick(cases);
  const shareA = c.k * c.p;
  const shareB = c.k * c.q;
  const total = shareA + shareB;

  return {
    signature: `chal-one:${c.p}:${c.q}:${c.k}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `${studentA} and ${studentB} share earnings in the ratio ${c.p}:${c.q}. If ${studentA} receives MVR ${shareA}, how much does ${studentB} receive and what was the total amount shared?`,
      answerLines: 2,
      answer: `${studentB}: MVR ${shareB}, Total: MVR ${total}`,
      workingSteps: [
        `${c.p} parts = MVR ${shareA}, so 1 part = ${shareA} ÷ ${c.p} = MVR ${c.k}.`,
        `${studentB} receives ${c.q} × MVR ${c.k} = MVR ${shareB}.`,
        `Total = MVR ${shareA} + MVR ${shareB} = MVR ${total}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePercentToSimplestRatio(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const pct = rng.pick([20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80] as const);
  const other = 100 - pct;
  const simp = simplifyFraction(pct, other);

  return {
    signature: `chal-p2r:${pct}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `At a school in ${island.display}, ${pct}% of students choose football and the rest choose volleyball. Write the ratio of football players to volleyball players in simplest form.`,
      answerLines: 2,
      answer: `${simp.num}:${simp.den}`,
      workingSteps: [
        `Volleyball percentage = 100% − ${pct}% = ${other}%.`,
        `Write as a ratio ${pct}:${other} and divide by HCF(${pct}, ${other}) = ${gcd(pct, other)} → ${simp.num}:${simp.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSimplifyDifferentUnits(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const cases = [
    { left: '400 g', right: '1 kg', a: 400, b: 1000, unit: 'g' },
    { left: '25 cm', right: '1 m', a: 25, b: 100, unit: 'cm' },
    { left: '600 mL', right: '1.5 L', a: 600, b: 1500, unit: 'mL' },
    { left: '30 min', right: '2 hours', a: 30, b: 120, unit: 'min' },
    { left: '750 g', right: '2 kg', a: 750, b: 2000, unit: 'g' },
    { left: '40 cm', right: '2 m', a: 40, b: 200, unit: 'cm' },
    { left: '45 min', right: '1 hour', a: 45, b: 60, unit: 'min' },
    { left: '350 mL', right: '1 L', a: 350, b: 1000, unit: 'mL' },
  ] as const;
  const c = rng.pick(cases);
  const d = gcd(c.a, c.b);
  const p = c.a / d;
  const q = c.b / d;

  return {
    signature: `chal-unit:${c.left}:${c.right}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `Express the ratio ${c.left} : ${c.right} in its simplest form.`,
      answerLines: 2,
      answer: `${p}:${q}`,
      workingSteps: [
        `Convert both quantities to ${c.unit}: ${c.a} ${c.unit} : ${c.b} ${c.unit}.`,
        `Divide by HCF(${c.a}, ${c.b}) = ${d}: ${p}:${q}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDoubleLineFeastScale(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const cases = [
    { top: 'Eggs', bot: 'People', p: 3, q: 2, dish: 'Eid cake' },
    { top: 'Coconuts', bot: 'Guests', p: 2, q: 3, dish: 'mas huni' },
    { top: 'Flour', bot: 'People', p: 5, q: 3, dish: 'roshi' },
    { top: 'Fish', bot: 'Guests', p: 4, q: 5, dish: 'garudhiya' },
    { top: 'Syrup', bot: 'Jug', p: 3, q: 7, dish: 'mango drink' },
  ] as const;
  const c = rng.pick(cases);
  const hideIdx = 5;
  const side: 'top' | 'bottom' = rng.bool(0.5) ? 'top' : 'bottom';
  const ans = side === 'top' ? hideIdx * c.p : hideIdx * c.q;

  return {
    signature: `chal-dnl-feast:${c.p}:${c.q}:${side}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `A ${c.dish} recipe is shown on the double number line below. Find the missing value (?) at tick 5 and verify that ${2 * c.p}:${2 * c.q} = ${hideIdx * c.p}:${hideIdx * c.q}.`,
      visual: makeRatioDoubleNumberLine(c.top, c.bot, c.p, c.q, 5, {
        index: hideIdx,
        side,
      }),
      answerLines: 2,
      answer: String(ans),
      workingSteps: [
        `Scale the unit ratio ${c.p}:${c.q} by 5: 5 × ${side === 'top' ? c.p : c.q} = ${ans}.`,
        `Cross-product check: ${2 * c.p} × ${hideIdx * c.q} = ${2 * c.p * hideIdx * c.q} and ${2 * c.q} × ${hideIdx * c.p} = ${2 * c.q * hideIdx * c.p}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDifferenceInRatio(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const cases = [
    { p: 2, q: 5, k: 8, itemA: 'boys', itemB: 'girls' }, // diff 24
    { p: 3, q: 7, k: 6, itemA: 'dhonis', itemB: 'speedboats' }, // diff 24
    { p: 2, q: 7, k: 5, itemA: 'tins of tuna', itemB: 'packs of roshi' }, // diff 25
    { p: 3, q: 5, k: 9, itemA: 'mangoes', itemB: 'bananas' }, // diff 18
    { p: 4, q: 7, k: 7, itemA: 'red chairs', itemB: 'blue chairs' }, // diff 21
    { p: 3, q: 8, k: 4, itemA: 'teachers', itemB: 'volunteers' }, // diff 20
  ] as const;
  const c = rng.pick(cases);
  const diff = c.k * (c.q - c.p);

  return {
    signature: `chal-diff:${c.p}:${c.q}:${c.k}`,
    question: {
      id: `nar620-q${qNum}`,
      number: qNum,
      prompt: `The ratio of ${c.itemA} to ${c.itemB} is ${c.p}:${c.q}. There are ${diff} more ${c.itemB} than ${c.itemA}. How many ${c.itemA} and how many ${c.itemB} are there?`,
      answerLines: 2,
      answer: `${c.k * c.p} ${c.itemA} and ${c.k * c.q} ${c.itemB}`,
      workingSteps: [
        `Difference in ratio parts: ${c.q} − ${c.p} = ${c.q - c.p} parts.`,
        `1 part = ${diff} ÷ ${c.q - c.p} = ${c.k}.`,
        `${c.itemA}: ${c.p} × ${c.k} = ${c.k * c.p}; ${c.itemB}: ${c.q} × ${c.k} = ${c.k * c.q}.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportSimplifyBasic,
    buildSupportDoubleLineEquiv,
    buildSupportMissingTermMultiply,
    buildSupportRatioToFracPct,
    buildSupportSimplifyContext,
    buildSupportIdentifyEquiv,
  ],
  core: [
    buildCoreSimplifyTwoDigit,
    buildCoreEquivalentChain,
    buildCoreRecipeScaling,
    buildCoreDoubleLineScaling,
    buildCoreRatioToFracPct,
    buildCoreMapScale,
  ],
  challenge: [
    buildChallengeShareInRatio,
    buildChallengeDoubleLineFeastScale,
    buildChallengePercentToSimplestRatio,
    buildChallengeSimplifyDifferentUnits,
    buildChallengeGivenOneShare,
    buildChallengeDifferenceInRatio,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Simplify ratios by dividing by a common factor, complete equivalent ratios on double number lines, and connect simple ratios to fractions and percentages.',
  core:
    'Express ratios in simplest form, find missing terms in equivalent ratio chains, and scale recipes accurately.',
  challenge:
    'Solve multi-step ratio sharing, unit-conversion simplification, and percentage-to-ratio problems. Show all working clearly.',
};

export const nar620Generator: GeneratorModule = {
  outcomeCode: 'NAR620',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenKeys = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = builder(i + 1, rng);
        const key = questionKey(candidate.question);
        if (!seenSignatures.has(candidate.signature) && !seenKeys.has(key)) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 20; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
            const key = questionKey(candidate.question);
            if (!seenSignatures.has(candidate.signature) && !seenKeys.has(key)) {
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
      seenKeys.add(questionKey(chosen.question));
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
        'Explain how simplifying a ratio like 18:24 is similar to simplifying the fraction 18/24.',
        'A recipe uses 9 eggs for 6 people. Explain how simplifying to 3:2 helps you find the eggs needed for 8 people.',
        'If two parts are in the ratio 2:3, why is the first part 40% of the whole and NOT 2/3?',
      ],
    };
  },
};
