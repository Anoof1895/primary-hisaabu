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
 * NAR619 (Grade 6 — Ratio (R), NIE p. 59):
 * "Interpret and use ratio notation, represent a:b and b:a, where a and b are whole numbers."
 *
 * Covers:
 * - Writing part-to-part ratios `a:b` and `b:a` (order matters!)
 * - Representing ratios with `double-number-line` (`variant: 'ratio'`) matching NIE p. 59 sugar:flour 2:5
 * - Using `fraction-bar` visuals for part-to-part and part-to-whole comparisons
 * - Maldivian recipe (kulhi boakibaa, foni boakibaa, mas huni), classroom, and atoll contexts
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function makeRatioDoubleNumberLine(
  topLabel: string,
  bottomLabel: string,
  a: number,
  b: number,
  steps: number,
  hide?: { index: number; side: 'top' | 'bottom' },
): Extract<QuestionVisual, { type: 'double-number-line' }> {
  const ticks = Array.from({ length: steps + 1 }, (_, k) => ({
    topValue: String(k * a),
    bottomValue: String(k * b),
    hideTopInQuestion: hide?.side === 'top' && hide.index === k,
    hideBottomInQuestion: hide?.side === 'bottom' && hide.index === k,
    highlight: hide ? hide.index === k : k === 1,
  }));

  return {
    type: 'double-number-line',
    variant: 'ratio',
    topLabel,
    bottomLabel,
    ticks,
    alt: `Double number line showing the ratio ${a}:${b} for ${topLabel} to ${bottomLabel}.`,
  };
}

function questionKey(q: QuestionItem): string {
  return `${q.prompt}||${q.dhivehiText ?? ''}||${q.visual ? JSON.stringify(q.visual) : ''}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (writing a:b and b:a from visual models & DNL)
// ---------------------------------------------------------------------------

function buildSupportDoubleLineReadRatio(qNum: number, rng: Rng): BuiltQuestion {
  const recipes = [
    { top: 'Sugar (cups)', bot: 'Flour (cups)', a: 2, b: 5, dish: 'foni boakibaa' },
    { top: 'Tuna (cups)', bot: 'Coconut (cups)', a: 3, b: 4, dish: 'mas huni' },
    { top: 'Rice (cups)', bot: 'Water (cups)', a: 1, b: 2, dish: 'steamed rice' },
    { top: 'Syrup (tbsp)', bot: 'Water (cups)', a: 2, b: 7, dish: 'rose drink' },
    { top: 'Fish (cups)', bot: 'Rice (cups)', a: 3, b: 5, dish: 'kulhi boakibaa' },
    { top: 'Sugar (tbsp)', bot: 'Milk (cups)', a: 3, b: 2, dish: 'saagu bondibaiy' },
    { top: 'Chilli (tsp)', bot: 'Onion (tbsp)', a: 1, b: 4, dish: 'lonumirus' },
    { top: 'Oats (cups)', bot: 'Milk (cups)', a: 2, b: 3, dish: 'porridge' },
  ] as const;
  const r = rng.pick(recipes);

  return {
    signature: `sup-dnl-read:${r.a}:${r.b}:${r.dish}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `The double number line below models a ${r.dish} recipe. Write (i) the ratio of ${r.top} to ${r.bot}, and (ii) the ratio of ${r.bot} to ${r.top}.`,
      visual: makeRatioDoubleNumberLine(r.top, r.bot, r.a, r.b, 4),
      answerLines: 2,
      answer: `${r.a}:${r.b} and ${r.b}:${r.a}`,
      workingSteps: [
        `At the first non-zero tick, ${r.a} aligns with ${r.b}, so ${r.top} to ${r.bot} is ${r.a}:${r.b}.`,
        `Order matters in ratios: ${r.bot} to ${r.top} is ${r.b}:${r.a}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBarWriteBoth(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    { a: 2, b: 3, labelA: 'shaded', labelB: 'hatched' },
    { a: 3, b: 5, labelA: 'shaded', labelB: 'hatched' },
    { a: 4, b: 3, labelA: 'shaded', labelB: 'hatched' },
    { a: 5, b: 2, labelA: 'shaded', labelB: 'hatched' },
    { a: 3, b: 4, labelA: 'shaded', labelB: 'hatched' },
    { a: 1, b: 4, labelA: 'shaded', labelB: 'hatched' },
    { a: 5, b: 4, labelA: 'shaded', labelB: 'hatched' },
    { a: 2, b: 7, labelA: 'shaded', labelB: 'hatched' },
  ] as const;
  const p = rng.pick(pairs);

  return {
    signature: `sup-bar:${p.a}:${p.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `Look at the bar model split into ${p.a + p.b} equal parts (${p.a} dark-shaded, ${p.b} light-hatched). Write the ratio of dark-shaded parts to light-hatched parts, and the reverse ratio.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: p.a + p.b,
            shaded: p.a,
            secondShaded: p.b,
            hideLabel: true,
          },
        ],
        alt: `Bar divided into ${p.a + p.b} equal parts with ${p.a} dark-shaded and ${p.b} light-hatched.`,
      },
      answerLines: 2,
      answer: `${p.a}:${p.b} and ${p.b}:${p.a}`,
      workingSteps: [
        `Count dark-shaded (${p.a}) and light-hatched (${p.b}) parts.`,
        `Dark to light = ${p.a}:${p.b}; light to dark = ${p.b}:${p.a}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWordOrderMatters(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const scenarios = [
    { a: 11, b: 13, itemA: 'boys', itemB: 'girls', place: 'a Grade 6 class' },
    { a: 7, b: 4, itemA: 'dhonis', itemB: 'speedboats', place: 'the harbour' },
    { a: 5, b: 9, itemA: 'mangoes', itemB: 'bananas', place: 'a market stall' },
    { a: 8, b: 5, itemA: 'red chairs', itemB: 'blue chairs', place: 'the school hall' },
    { a: 9, b: 7, itemA: 'coconut palms', itemB: 'breadfruit trees', place: 'a garden' },
    { a: 6, b: 11, itemA: 'pencils', itemB: 'pens', place: 'a stationery box' },
    { a: 13, b: 9, itemA: 'girls', itemB: 'boys', place: 'a reading club' },
  ] as const;
  const s = rng.pick(scenarios);

  return {
    signature: `sup-word:${s.a}:${s.b}:${s.itemA}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `In ${s.place} in ${island.display}, there are ${s.a} ${s.itemA} and ${s.b} ${s.itemB}. Write the ratio of (i) ${s.itemA} to ${s.itemB}, and (ii) ${s.itemB} to ${s.itemA}.`,
      answerLines: 2,
      answer: `${s.a}:${s.b} and ${s.b}:${s.a}`,
      workingSteps: [
        `Match the order named in the question: ${s.itemA} first, ${s.itemB} second → ${s.a}:${s.b}.`,
        `Reversing the order (${s.itemB} to ${s.itemA}) gives ${s.b}:${s.a}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDoubleLineNextTick(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    { top: 'Sugar', bot: 'Flour', a: 2, b: 5 },
    { top: 'Syrup', bot: 'Water', a: 1, b: 3 },
    { top: 'Tuna', bot: 'Rice', a: 2, b: 3 },
    { top: 'Boys', bot: 'Girls', a: 3, b: 4 },
    { top: 'Limes', bot: 'Cups', a: 2, b: 7 },
    { top: 'Red', bot: 'Blue', a: 3, b: 5 },
  ] as const;
  const p = rng.pick(pairs);
  const side: 'top' | 'bottom' = rng.bool(0.5) ? 'bottom' : 'top';
  const hideIdx = 4;
  const ans = side === 'bottom' ? hideIdx * p.b : hideIdx * p.a;

  return {
    signature: `sup-dnl-next:${p.a}:${p.b}:${side}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `The double number line shows the ratio ${p.a}:${p.b} (${p.top} to ${p.bot}). Find the missing number (?) at the last tick.`,
      visual: makeRatioDoubleNumberLine(p.top, p.bot, p.a, p.b, 4, {
        index: hideIdx,
        side,
      }),
      answerLines: 1,
      answer: String(ans),
      workingSteps: [
        `Each step adds ${p.a} on the ${p.top} line and ${p.b} on the ${p.bot} line.`,
        `At step ${hideIdx}: ${hideIdx} × ${side === 'bottom' ? p.b : p.a} = ${ans}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportReverseStatement(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    { a: 2, b: 5, first: 'spoons of sugar', second: 'cups of flour' },
    { a: 3, b: 7, first: 'blue tiles', second: 'white tiles' },
    { a: 4, b: 9, first: 'teachers', second: 'classrooms' },
    { a: 1, b: 6, first: 'tablespoons of curry powder', second: 'cups of coconut milk' },
    { a: 3, b: 8, first: 'tuna tins', second: 'roshi packs' },
    { a: 5, b: 3, first: 'volleyballs', second: 'footballs' },
  ] as const;
  const p = rng.pick(pairs);

  return {
    signature: `sup-rev:${p.a}:${p.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `For every ${p.a} ${p.first}, there are ${p.b} ${p.second}. Write the ratio of ${p.second} to ${p.first}.`,
      answerLines: 1,
      answer: `${p.b}:${p.a}`,
      workingSteps: [
        `Read the requested order carefully: ${p.second} comes first (${p.b}), then ${p.first} (${p.a}).`,
        `So the ratio is ${p.b}:${p.a} (not ${p.a}:${p.b}).`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPartToWhole(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const pairs = [
    { a: 3, b: 5, itemA: 'white shells', itemB: 'brown shells', all: 'shells' },
    { a: 4, b: 7, itemA: 'green marbles', itemB: 'yellow marbles', all: 'marbles' },
    { a: 5, b: 6, itemA: 'fiction books', itemB: 'science books', all: 'books' },
    { a: 2, b: 9, itemA: 'red markers', itemB: 'black markers', all: 'markers' },
    { a: 7, b: 4, itemA: 'skipjack tuna', itemB: 'reef fish', all: 'fish' },
    { a: 3, b: 8, itemA: 'mango saplings', itemB: 'papaya saplings', all: 'saplings' },
  ] as const;
  const p = rng.pick(pairs);
  const total = p.a + p.b;

  return {
    signature: `sup-ptw:${p.a}:${p.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `${student} collects ${p.a} ${p.itemA} and ${p.b} ${p.itemB}. Write the ratio of ${p.itemA} to ALL ${p.all}.`,
      answerLines: 2,
      answer: `${p.a}:${total}`,
      workingSteps: [
        `Total ${p.all} = ${p.a} + ${p.b} = ${total}.`,
        `Ratio of ${p.itemA} to all ${p.all} = ${p.a}:${total}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (interpreting order & extending double number lines)
// ---------------------------------------------------------------------------

function buildCoreDoubleLineExtend(qNum: number, rng: Rng): BuiltQuestion {
  const recipes = [
    { top: 'Sugar', bot: 'Flour', a: 2, b: 5, dish: 'foni boakibaa' },
    { top: 'Fish', bot: 'Coconut', a: 3, b: 5, dish: 'kulhi boakibaa' },
    { top: 'Tuna', bot: 'Onion', a: 4, b: 3, dish: 'mas huni' },
    { top: 'Syrup', bot: 'Water', a: 2, b: 9, dish: 'mango cordial' },
    { top: 'Flour', bot: 'Water', a: 5, b: 2, dish: 'roshi dough' },
    { top: 'Cement', bot: 'Sand', a: 1, b: 4, dish: 'harbour wall mix' },
    { top: 'Boys', bot: 'Girls', a: 4, b: 5, dish: 'inter-atoll relay team' },
  ] as const;
  const r = rng.pick(recipes);
  const hideIdx = rng.pick([2, 3, 4] as const);
  const side: 'top' | 'bottom' = rng.bool(0.5) ? 'bottom' : 'top';
  const ans = side === 'bottom' ? hideIdx * r.b : hideIdx * r.a;

  return {
    signature: `core-dnl:${r.a}:${r.b}:${hideIdx}:${side}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `The double number line models the ratio ${r.a}:${r.b} (${r.top} to ${r.bot}) for ${r.dish}. Find the missing value (?) and state the ratio of ${r.bot} to ${r.top}.`,
      visual: makeRatioDoubleNumberLine(r.top, r.bot, r.a, r.b, 4, {
        index: hideIdx,
        side,
      }),
      answerLines: 2,
      answer: `${ans}; ratio ${r.b}:${r.a}`,
      workingSteps: [
        `Multiply the base tick (${r.a}, ${r.b}) by ${hideIdx}: ${hideIdx} × ${side === 'bottom' ? r.b : r.a} = ${ans}.`,
        `The reverse ratio (${r.bot} to ${r.top}) is ${r.b}:${r.a}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderErrorSpotting(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { a: 3, b: 7, itemA: 'cups of sugar', itemB: 'cups of flour' },
    { a: 5, b: 8, itemA: 'boys', itemB: 'girls' },
    { a: 4, b: 9, itemA: 'fishing boats', itemB: 'ferries' },
    { a: 2, b: 11, itemA: 'teachers', itemB: 'students' },
    { a: 7, b: 5, itemA: 'blue flags', itemB: 'green flags' },
    { a: 9, b: 4, itemA: 'mangoes', itemB: 'papayas' },
  ] as const;
  const c = rng.pick(cases);

  return {
    signature: `core-err:${c.a}:${c.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `There are ${c.a} ${c.itemA} and ${c.b} ${c.itemB}. ${student} writes the ratio of ${c.itemB} to ${c.itemA} as ${c.a}:${c.b}. Explain ${student}'s mistake and write the correct ratio.`,
      answerLines: 2,
      answer: `${c.b}:${c.a}`,
      workingSteps: [
        `${student} reversed the order of the two quantities.`,
        `Since ${c.itemB} is named first (${c.b}) and ${c.itemA} second (${c.a}), the correct ratio is ${c.b}:${c.a}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreInterpretMeaning(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: 2, b: 5, itemA: 'cups of sugar', itemB: 'cups of flour' },
    { a: 3, b: 4, itemA: 'boys', itemB: 'girls' },
    { a: 5, b: 2, itemA: 'coconuts', itemB: 'tins of tuna' },
    { a: 4, b: 7, itemA: 'white tiles', itemB: 'grey tiles' },
    { a: 3, b: 8, itemA: 'boats', itemB: 'passengers' },
    { a: 7, b: 3, itemA: 'non-fiction books', itemB: 'storybooks' },
  ] as const;
  const c = rng.pick(cases);
  const mult = rng.pick([2, 3, 4] as const);

  return {
    signature: `core-interp:${c.a}:${c.b}:${mult}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `The ratio of ${c.itemA} to ${c.itemB} is ${c.a}:${c.b}. Explain what this means, and find how many ${c.itemB} match ${mult * c.a} ${c.itemA}.`,
      answerLines: 2,
      answer: `${mult * c.b} ${c.itemB}`,
      workingSteps: [
        `The ratio ${c.a}:${c.b} means for every ${c.a} ${c.itemA}, there are ${c.b} ${c.itemB}.`,
        `Since ${mult * c.a} = ${mult} × ${c.a}, multiply ${c.b} by ${mult}: ${mult} × ${c.b} = ${mult * c.b} ${c.itemB}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreThreeRatios(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { a: 5, b: 8, itemA: 'skipjack tuna', itemB: 'yellowfin tuna', all: 'tuna' },
    { a: 7, b: 6, itemA: 'girls', itemB: 'boys', all: 'students' },
    { a: 4, b: 9, itemA: 'dhonis', itemB: 'launches', all: 'boats' },
    { a: 9, b: 5, itemA: 'red pens', itemB: 'blue pens', all: 'pens' },
    { a: 6, b: 11, itemA: 'palm trees', itemB: 'almond trees', all: 'trees' },
    { a: 8, b: 7, itemA: 'kurumbas', itemB: 'mangoes', all: 'fruits' },
  ] as const;
  const c = rng.pick(cases);
  const total = c.a + c.b;

  return {
    signature: `core-three:${c.a}:${c.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, a count records ${c.a} ${c.itemA} and ${c.b} ${c.itemB}. Write: (a) ${c.itemA} to ${c.itemB}, (b) ${c.itemB} to ${c.itemA}, and (c) ${c.itemA} to all ${c.all}.`,
      answerLines: 2,
      answer: `(a) ${c.a}:${c.b}, (b) ${c.b}:${c.a}, (c) ${c.a}:${total}`,
      workingSteps: [
        `Part-to-part ratios: ${c.a}:${c.b} and ${c.b}:${c.a}.`,
        `Total ${c.all} = ${c.a} + ${c.b} = ${total}, so part-to-whole is ${c.a}:${total}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreBarReverseOrder(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    { a: 2, b: 5 },
    { a: 3, b: 7 },
    { a: 4, b: 5 },
    { a: 5, b: 3 },
    { a: 3, b: 8 },
    { a: 7, b: 4 },
  ] as const;
  const p = rng.pick(pairs);

  return {
    signature: `core-bar-rev:${p.a}:${p.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `The bar model below has ${p.a} dark-shaded parts and ${p.b} light-hatched parts. Write the ratio of light-hatched parts to dark-shaded parts, and light-hatched parts to the whole bar.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: p.a + p.b,
            shaded: p.a,
            secondShaded: p.b,
            hideLabel: true,
          },
        ],
        alt: `Bar model with ${p.a} dark-shaded parts and ${p.b} light-hatched parts out of ${p.a + p.b} equal parts.`,
      },
      answerLines: 2,
      answer: `${p.b}:${p.a} and ${p.b}:${p.a + p.b}`,
      workingSteps: [
        `Light-hatched (${p.b}) to dark-shaded (${p.a}) = ${p.b}:${p.a}.`,
        `Total parts = ${p.a} + ${p.b} = ${p.a + p.b}, so light-hatched to whole = ${p.b}:${p.a + p.b}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDoubleLineFindStep(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    { top: 'Cups A', bot: 'Cups B', a: 2, b: 3 },
    { top: 'Sugar', bot: 'Flour', a: 2, b: 5 },
    { top: 'Juice', bot: 'Water', a: 3, b: 7 },
    { top: 'Red', bot: 'White', a: 4, b: 5 },
    { top: 'Boys', bot: 'Girls', a: 3, b: 5 },
    { top: 'Tuna', bot: 'Rice', a: 5, b: 4 },
  ] as const;
  const p = rng.pick(pairs);
  const hideIdx = rng.pick([3, 4, 5] as const);
  const side: 'top' | 'bottom' = rng.bool(0.5) ? 'top' : 'bottom';
  const ans = side === 'top' ? hideIdx * p.a : hideIdx * p.b;

  return {
    signature: `core-dnl5:${p.a}:${p.b}:${hideIdx}:${side}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `Extend the ratio ${p.a}:${p.b} on the double number line below to find the missing value (?).`,
      visual: makeRatioDoubleNumberLine(p.top, p.bot, p.a, p.b, 5, {
        index: hideIdx,
        side,
      }),
      answerLines: 1,
      answer: String(ans),
      workingSteps: [
        `The missing tick is ${hideIdx} steps from 0.`,
        `Multiply the base value (${side === 'top' ? p.a : p.b}) by ${hideIdx}: ${hideIdx} × ${side === 'top' ? p.a : p.b} = ${ans}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (part-to-whole -> part-to-part, reasoning)
// ---------------------------------------------------------------------------

function buildChallengePartWholeToPartPart(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { partA: 3, total: 8, itemA: 'cyclists', itemB: 'walkers' },
    { partA: 5, total: 12, itemA: 'ferry riders', itemB: 'walkers' },
    { partA: 4, total: 11, itemA: 'swimmers', itemB: 'runners' },
    { partA: 7, total: 10, itemA: 'solar homes', itemB: 'generator homes' },
    { partA: 2, total: 9, itemA: 'left-handed students', itemB: 'right-handed students' },
    { partA: 5, total: 9, itemA: 'girls', itemB: 'boys' },
    { partA: 7, total: 12, itemA: 'skipjack tuna', itemB: 'yellowfin tuna' },
  ] as const;
  const c = rng.pick(cases);
  const partB = c.total - c.partA;

  return {
    signature: `chal-p2w:${c.partA}:${c.total}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${c.partA} out of every ${c.total} are ${c.itemA}, and the rest are ${c.itemB}. Write the part-to-part ratio of (i) ${c.itemA} to ${c.itemB} and (ii) ${c.itemB} to ${c.itemA}.`,
      answerLines: 2,
      answer: `${c.partA}:${partB} and ${partB}:${c.partA}`,
      workingSteps: [
        `Out of ${c.total} parts, ${c.partA} are ${c.itemA}, leaving ${c.total} − ${c.partA} = ${partB} parts for ${c.itemB}.`,
        `So ${c.itemA} to ${c.itemB} is ${c.partA}:${partB}, and ${c.itemB} to ${c.itemA} is ${partB}:${c.partA}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeFractionToRatio(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { num: 3, den: 7, itemA: 'coconut', itemB: 'tuna' },
    { num: 2, den: 9, itemA: 'sugar', itemB: 'flour' },
    { num: 5, den: 8, itemA: 'girls', itemB: 'boys' },
    { num: 4, den: 9, itemA: 'red tiles', itemB: 'white tiles' },
    { num: 5, den: 11, itemA: 'dhonis', itemB: 'launches' },
    { num: 7, den: 12, itemA: 'storybooks', itemB: 'reference books' },
  ] as const;
  const c = rng.pick(cases);
  const rest = c.den - c.num;

  return {
    signature: `chal-f2r:${c.num}/${c.den}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `In a mix, ${c.num}/${c.den} of the total is ${c.itemA} and the rest is ${c.itemB}. Write the ratio of ${c.itemA} to ${c.itemB}, and explain how you found the second number.`,
      answerLines: 2,
      answer: `${c.num}:${rest}`,
      workingSteps: [
        `The whole has ${c.den} equal parts, and ${c.num} parts are ${c.itemA}.`,
        `The remaining ${c.den} − ${c.num} = ${rest} parts are ${c.itemB}, giving ${c.num}:${rest}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDoubleLineExtendBeyond(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const pairs = [
    { top: 'Sugar', bot: 'Flour', a: 2, b: 5, targetMult: 6 },
    { top: 'Tuna', bot: 'Coconut', a: 3, b: 4, targetMult: 6 },
    { top: 'Syrup', bot: 'Water', a: 2, b: 7, targetMult: 7 },
    { top: 'Rice', bot: 'Water', a: 3, b: 5, targetMult: 8 },
    { top: 'Flour', bot: 'Oil', a: 5, b: 2, targetMult: 6 },
    { top: 'Milk', bot: 'Sugar', a: 4, b: 3, targetMult: 7 },
  ] as const;
  const p = rng.pick(pairs);
  const hideIdx = 4;

  return {
    signature: `chal-dnl-ext:${p.a}:${p.b}:${p.targetMult}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `Find the missing value (?) at tick 4 on the double number line below, then predict how much ${p.bot} is needed for ${p.targetMult * p.a} ${p.top}.`,
      visual: makeRatioDoubleNumberLine(p.top, p.bot, p.a, p.b, 4, {
        index: hideIdx,
        side: 'bottom',
      }),
      answerLines: 2,
      answer: `${hideIdx * p.b} and ${p.targetMult * p.b}`,
      workingSteps: [
        `At tick 4: 4 × ${p.b} = ${hideIdx * p.b}.`,
        `Since ${p.targetMult * p.a} = ${p.targetMult} × ${p.a}, multiply ${p.b} by ${p.targetMult}: ${p.targetMult * p.b}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCompareMixes(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: 2, b1: 5, b2: 7, itemA: 'mango syrup', itemB: 'water', stronger: 'Mix A' },
    { a: 3, b1: 8, b2: 5, itemA: 'rose syrup', itemB: 'water', stronger: 'Mix B' },
    { a: 2, b1: 3, b2: 5, itemA: 'cocoa', itemB: 'milk', stronger: 'Mix A' },
    { a: 4, b1: 9, b2: 7, itemA: 'lime juice', itemB: 'water', stronger: 'Mix B' },
    { a: 3, b1: 4, b2: 7, itemA: 'sugar', itemB: 'flour', stronger: 'Mix A' },
    { a: 2, b1: 9, b2: 5, itemA: 'honey', itemB: 'water', stronger: 'Mix B' },
  ] as const;
  const c = rng.pick(cases);

  return {
    signature: `chal-mix:${c.a}:${c.b1}:${c.b2}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `Mix A uses ${c.itemA} to ${c.itemB} in the ratio ${c.a}:${c.b1}. Mix B uses ${c.itemA} to ${c.itemB} in the ratio ${c.a}:${c.b2}. Which mix has a stronger concentration of ${c.itemA}? Explain why.`,
      answerLines: 2,
      answer: c.stronger,
      workingSteps: [
        `Both mixes have the same amount of ${c.itemA} (${c.a} parts).`,
        `${c.stronger} uses less ${c.itemB} (${Math.min(c.b1, c.b2)} parts instead of ${Math.max(c.b1, c.b2)} parts), so it is stronger.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTotalFromRatio(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: 2, b: 5, k: 3, itemA: 'sugar', itemB: 'flour', unit: 'cups' },
    { a: 3, b: 4, k: 4, itemA: 'boys', itemB: 'girls', unit: 'students' },
    { a: 2, b: 3, k: 5, itemA: 'tuna', itemB: 'coconut', unit: 'cups' },
    { a: 4, b: 5, k: 3, itemA: 'red', itemB: 'blue', unit: 'beads' },
    { a: 3, b: 7, k: 4, itemA: 'dhonis', itemB: 'launches', unit: 'boats' },
    { a: 5, b: 2, k: 4, itemA: 'coconuts', itemB: 'mangoes', unit: 'fruits' },
  ] as const;
  const c = rng.pick(cases);
  const total = c.k * (c.a + c.b);

  return {
    signature: `chal-tot:${c.a}:${c.b}:${c.k}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `A group of ${total} ${c.unit} has ${c.itemA} and ${c.itemB} in the ratio ${c.a}:${c.b}. How many of each are there?`,
      answerLines: 2,
      answer: `${c.k * c.a} ${c.itemA} and ${c.k * c.b} ${c.itemB}`,
      workingSteps: [
        `Total ratio parts = ${c.a} + ${c.b} = ${c.a + c.b} parts.`,
        `1 part = ${total} ÷ ${c.a + c.b} = ${c.k}.`,
        `${c.itemA}: ${c.a} × ${c.k} = ${c.k * c.a}; ${c.itemB}: ${c.b} × ${c.k} = ${c.k * c.b}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeExplainInequality(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { a: 3, b: 7, itemA: 'flour', itemB: 'coconut' },
    { a: 2, b: 5, itemA: 'sugar', itemB: 'rice' },
    { a: 4, b: 9, itemA: 'teachers', itemB: 'volunteers' },
    { a: 3, b: 8, itemA: 'boats', itemB: 'crew members' },
    { a: 5, b: 9, itemA: 'blue tiles', itemB: 'white tiles' },
    { a: 2, b: 7, itemA: 'spoons of chilli', itemB: 'spoons of onion' },
  ] as const;
  const c = rng.pick(cases);
  const diff = c.b - c.a;

  return {
    signature: `chal-ineq:${c.a}:${c.b}`,
    question: {
      id: `nar619-q${qNum}`,
      number: qNum,
      prompt: `In a recipe, the ratio of ${c.itemA} to ${c.itemB} is ${c.a}:${c.b}. ${student} claims there is more ${c.itemA} than ${c.itemB}. Is ${student} correct? By how many parts do they differ for every ${c.a} parts of ${c.itemA}?`,
      answerLines: 2,
      answer: `No, ${c.itemB} has ${diff} more parts`,
      workingSteps: [
        `In ${c.a}:${c.b}, ${c.itemA} has ${c.a} parts and ${c.itemB} has ${c.b} parts.`,
        `Since ${c.b} > ${c.a}, there is more ${c.itemB} by ${c.b} − ${c.a} = ${diff} parts.`,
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
    buildSupportDoubleLineReadRatio,
    buildSupportBarWriteBoth,
    buildSupportWordOrderMatters,
    buildSupportDoubleLineNextTick,
    buildSupportReverseStatement,
    buildSupportPartToWhole,
  ],
  core: [
    buildCoreDoubleLineExtend,
    buildCoreOrderErrorSpotting,
    buildCoreInterpretMeaning,
    buildCoreThreeRatios,
    buildCoreBarReverseOrder,
    buildCoreDoubleLineFindStep,
  ],
  challenge: [
    buildChallengePartWholeToPartPart,
    buildChallengeDoubleLineExtendBeyond,
    buildChallengeFractionToRatio,
    buildChallengeCompareMixes,
    buildChallengeTotalFromRatio,
    buildChallengeExplainInequality,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the bar models and double number lines to write part-to-part ratios a:b and b:a. Pay close attention to the order.',
  core:
    'Interpret ratio order carefully (a:b vs b:a) and extend ratio double number lines to find missing values.',
  challenge:
    'Translate part-to-whole statements and fractions into part-to-part ratios, compare mixtures, and explain your reasoning.',
};

export const nar619Generator: GeneratorModule = {
  outcomeCode: 'NAR619',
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
        'Explain why the ratio 2:5 is NOT the same as 5:2 using a recipe for foni boakibaa.',
        'How does a double number line help you keep two quantities in the exact same ratio?',
        'If 3 out of 8 students in a group walk to school, explain how to find the part-to-part ratio of walkers to non-walkers.',
      ],
    };
  },
};
