import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  type MaldivianIsland,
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
 * MPS601 (Grade 6, NIE p. 52 — Reasoning, Communication & Connection):
 * "Recognise and use connections among mathematical procedures and mathematical
 * concepts, between mathematical concepts and other disciplines and provide
 * valid reasons by communicating mathematical thoughts using relevant vocabulary
 * and tools."
 *
 * Question families:
 * 1. "Always, Sometimes, or Never true?" mathematical proofs across Grade 6 topics:
 *    ratios, percentages, integers, prisms, pie charts, and angles.
 * 2. Comparing two Grade 6 algebraic, percentage, or ratio solution methods
 *    (reusing `double-number-line` where helpful).
 * 3. Spotting subtle Grade 6 calculation/conceptual errors and explaining why
 *    (integers, triangular prism volume, percentages, algebraic substitution, pie angles).
 */

export type TruthVerdict = 'Always' | 'Sometimes' | 'Never';

export interface Grade6AsnItem {
  id: string;
  topic: 'ratios' | 'percentages' | 'integers' | 'prisms' | 'pie-charts' | 'angles';
  tier: DifficultyTier;
  statement: string;
  verdict: TruthVerdict;
  justification: string;
  counterexample?: string;
}

export const GRADE6_ASN_BANK: readonly Grade6AsnItem[] = [
  // Support tier
  {
    id: 'g6-asn-s1',
    topic: 'ratios',
    tier: 'support',
    statement: 'The ratio a:b is the same as the ratio b:a.',
    verdict: 'Sometimes',
    justification:
      'Order matters in ratios. a:b equals b:a ONLY when a and b are equal (e.g. 3:3 = 3:3), and differs whenever a ≠ b.',
    counterexample: '2:5 (2 cups sugar to 5 cups flour) is NOT the same as 5:2.',
  },
  {
    id: 'g6-asn-s2',
    topic: 'pie-charts',
    tier: 'support',
    statement: 'The central angles of all sectors in a complete pie chart add up to 360°.',
    verdict: 'Always',
    justification:
      'A pie chart represents one complete circle (100% of the data), and one full turn around a centre point is always 360°.',
  },
  {
    id: 'g6-asn-s3',
    topic: 'integers',
    tier: 'support',
    statement: 'Any negative integer is smaller than 0.',
    verdict: 'Always',
    justification:
      'On a number line, all negative integers lie to the left of 0, so every negative integer is strictly less than 0.',
  },
  {
    id: 'g6-asn-s4',
    topic: 'angles',
    tier: 'support',
    statement: 'Two angles that lie next to each other on a straight line sum to 180°.',
    verdict: 'Always',
    justification:
      'A straight angle measures exactly 180°, so adjacent angles forming a straight line are supplementary and sum to 180°.',
  },
  {
    id: 'g6-asn-s5',
    topic: 'percentages',
    tier: 'support',
    statement: '50% of a positive number is equal to half of that number.',
    verdict: 'Always',
    justification:
      '50% means 50/100, which simplifies to 1/2, so 50% of any number is always half of it.',
  },
  {
    id: 'g6-asn-s6',
    topic: 'prisms',
    tier: 'support',
    statement: 'A triangular prism has 6 rectangular faces.',
    verdict: 'Never',
    justification:
      'A triangular prism has 5 faces in total: 2 congruent triangular bases and 3 rectangular lateral faces.',
    counterexample: 'Count its faces: 2 triangles + 3 rectangles = 5 faces.',
  },

  // Core tier
  {
    id: 'g6-asn-c1',
    topic: 'integers',
    tier: 'core',
    statement: 'The sum of two negative integers is positive.',
    verdict: 'Never',
    justification:
      'Starting below zero and moving further left on the number line always stays negative (e.g. −4 + (−3) = −7 < 0).',
    counterexample: '−2 + (−5) = −7, which is negative.',
  },
  {
    id: 'g6-asn-c2',
    topic: 'integers',
    tier: 'core',
    statement: 'The sum of a positive integer and a negative integer is positive.',
    verdict: 'Sometimes',
    justification:
      'It is positive when the positive integer has the larger absolute value, zero when they are opposites, and negative otherwise.',
    counterexample: '+7 + (−3) = +4 (positive), but +3 + (−7) = −4 (negative).',
  },
  {
    id: 'g6-asn-c3',
    topic: 'percentages',
    tier: 'core',
    statement: '20% of one amount is larger than 10% of another amount.',
    verdict: 'Sometimes',
    justification:
      'A percentage depends on the size of the whole. 20% of a small amount can be smaller than 10% of a much larger amount.',
    counterexample: '20% of MVR 50 = MVR 10, which is LESS than 10% of MVR 200 = MVR 20.',
  },
  {
    id: 'g6-asn-c4',
    topic: 'pie-charts',
    tier: 'core',
    statement: 'In two different pie charts, the sector with the larger central angle represents more people.',
    verdict: 'Sometimes',
    justification:
      'A larger angle means a larger fraction/percentage of its own chart, but if the other pie chart has a larger total survey size, a smaller angle can still represent more people.',
    counterexample: '180° of 40 people = 20 people, whereas 120° of 90 people = 30 people.',
  },
  {
    id: 'g6-asn-c5',
    topic: 'prisms',
    tier: 'core',
    statement: 'The volume of any right prism equals its base area multiplied by its length (height).',
    verdict: 'Always',
    justification:
      'Every right prism has a uniform cross-section along its length, so Volume = Area of cross-section (base) × length.',
  },
  {
    id: 'g6-asn-c6',
    topic: 'angles',
    tier: 'core',
    statement: 'A triangle can have two obtuse angles.',
    verdict: 'Never',
    justification:
      'Each obtuse angle is greater than 90°, so two obtuse angles alone would already exceed 180°, violating the 180° angle sum of a triangle.',
    counterexample: '95° + 100° = 195° > 180°, leaving no angle for the third vertex.',
  },

  // Challenge tier
  {
    id: 'g6-asn-h1',
    topic: 'percentages',
    tier: 'challenge',
    statement: 'Increasing a price by 20% and then decreasing the new price by 20% returns you to the original price.',
    verdict: 'Never',
    justification:
      'For any positive price P, increasing by 20% gives 1.2P; taking 20% off 1.2P subtracts 0.24P, leaving 0.96P (4% lower than P).',
    counterexample: 'MVR 100 + 20% = MVR 120; MVR 120 − 20% (MVR 24) = MVR 96 ≠ MVR 100.',
  },
  {
    id: 'g6-asn-h2',
    topic: 'ratios',
    tier: 'challenge',
    statement: 'Adding the same positive number k to both sides of a ratio a:b produces an equivalent ratio (a + k):(b + k).',
    verdict: 'Sometimes',
    justification:
      'Equivalent ratios come from MULTIPLYING or DIVIDING both terms by the same non-zero number. Adding k only preserves equivalence when a = b (ratio 1:1).',
    counterexample: '1:2 ≠ (1+1):(2+1) = 2:3, whereas 2:2 = 3:3 = 1:1.',
  },
  {
    id: 'g6-asn-h3',
    topic: 'prisms',
    tier: 'challenge',
    statement: 'Doubling the length, width, and height of a rectangular prism doubles its volume.',
    verdict: 'Never',
    justification:
      'When all three dimensions double, the new volume is (2l) × (2w) × (2h) = 8 × (lwh), which is 8 times (not 2 times) the original volume.',
    counterexample: 'A 2×3×4 cm prism has volume 24 cm³; doubling to 4×6×8 cm gives 192 cm³ = 8 × 24 cm³.',
  },
  {
    id: 'g6-asn-h4',
    topic: 'integers',
    tier: 'challenge',
    statement: 'Subtracting a negative integer from any integer makes the result greater than the starting integer.',
    verdict: 'Always',
    justification:
      'Subtracting −k (where k > 0) is equivalent to adding +k: a − (−k) = a + k > a, moving right on the number line.',
  },
  {
    id: 'g6-asn-h5',
    topic: 'angles',
    tier: 'challenge',
    statement: 'Vertically opposite angles formed by two intersecting straight lines are equal.',
    verdict: 'Always',
    justification:
      'Each pair of adjacent angles sums to 180° on a straight line, so opposite angles both equal 180° minus the same adjacent angle, making them always equal.',
  },
  {
    id: 'g6-asn-h6',
    topic: 'pie-charts',
    tier: 'challenge',
    statement: 'If one sector of a pie chart has central angle 180°, then the remaining sectors together represent exactly 50% of the data.',
    verdict: 'Always',
    justification:
      'Since 180° is half of 360° (50%), the remaining 360° − 180° = 180° must also represent exactly 50% of the total.',
  },
];

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  asnPool: Grade6AsnItem[];
  asnIdx: number;
}

function createState(tier: DifficultyTier, rng: Rng): GenerationState {
  const tierItems = GRADE6_ASN_BANK.filter((i) => i.tier === tier);
  const otherItems = GRADE6_ASN_BANK.filter((i) => i.tier !== tier);
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    asnPool: [...rng.shuffle(tierItems), ...rng.shuffle(otherItems)],
    asnIdx: 0,
  };
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIdx % state.students.length];
  state.studentIdx += 1;
  return s;
}

function nextTwoStudents(state: GenerationState): [string, string] {
  const a = nextStudent(state);
  let b = nextStudent(state);
  if (a === b) b = nextStudent(state);
  return [a, b];
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  return isl;
}

function nextAsn(state: GenerationState): Grade6AsnItem {
  const item = state.asnPool[state.asnIdx % state.asnPool.length];
  state.asnIdx += 1;
  return item;
}

/* -------------------------------------------------------------------------- */
/*                  FAMILY 1: Always / Sometimes / Never Proofs               */
/* -------------------------------------------------------------------------- */

function buildAlwaysSometimesNever(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
): BuiltQuestion {
  const student = nextStudent(state);
  const item = nextAsn(state);

  const prompt =
    tier === 'support'
      ? `${student} states: "${item.statement}" Decide whether this statement is Always, Sometimes, or Never true, and write one clear mathematical reason or example.`
      : tier === 'core'
        ? `${student} makes this Grade 6 claim (${item.topic}): "${item.statement}" Classify it as Always, Sometimes, or Never true, and justify your answer using formal vocabulary (give a counterexample if Sometimes or Never).`
        : `Prove whether ${student}'s claim (${item.topic}) is Always, Sometimes, or Never true: "${item.statement}" Provide a rigorous Grade 6 explanation and an exact numerical example or counterexample.`;

  const answer = item.counterexample
    ? `${item.verdict} true. ${item.justification} Example/Counterexample: ${item.counterexample}`
    : `${item.verdict} true. ${item.justification}`;

  return {
    signature: `asn:${item.id}`,
    question: {
      id: `mps601-q${qNum}`,
      number: qNum,
      prompt,
      answerLines: 3,
      answer,
      workingSteps: [
        `Verdict: ${item.verdict} true.`,
        `Mathematical proof: ${item.justification}`,
        ...(item.counterexample ? [`Counterexample / check: ${item.counterexample}`] : []),
      ],
      marks: tier === 'support' ? 2 : 3,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*               FAMILY 2: Comparing Two Grade 6 Solution Methods             */
/* -------------------------------------------------------------------------- */

function buildCompareDiscountMethods(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const island = nextIsland(state);
  const items = [
    { name: 'school backpack', price: 200, pct: 20 },
    { name: 'snorkel set', price: 300, pct: 25 },
    { name: 'science kit', price: 240, pct: 15 },
    { name: 'solar lantern', price: 400, pct: 10 },
    { name: 'football boots', price: 500, pct: 20 },
    { name: 'drawing tablet', price: 600, pct: 15 },
  ] as const;
  const it = rng.pick(items);
  const discAmt = (it.price * it.pct) / 100;
  const finalPrice = it.price - discAmt;
  const keepPct = 100 - it.pct;

  return {
    signature: `cmp-disc:${it.price}:${it.pct}`,
    question: {
      id: `mps601-q${qNum}`,
      number: qNum,
      prompt: `A shop in ${island.display} offers a ${it.pct}% discount on a ${it.name} priced at MVR ${it.price}. To find the sale price:\n• ${s1}'s method: Find ${it.pct}% of MVR ${it.price} (= MVR ${discAmt}), then subtract ${it.price} − ${discAmt} = MVR ${finalPrice}.\n• ${s2}'s method: Calculate ${keepPct}% of MVR ${it.price} directly (${keepPct}/100 × ${it.price} = MVR ${finalPrice}).\n(a) Explain why both methods ALWAYS produce the exact same sale price. (b) Use the percentage bar model below to show how ${it.pct}% and ${keepPct}% connect to 100%, and state which method is faster when ${tier === 'challenge' ? 'calculating sale prices for 5 items in a row' : 'checking your work'}.`,
      visual: {
        type: 'double-number-line',
        variant: 'percent-bar',
        topLabel: 'Sale price',
        bottomLabel: `Total = MVR ${it.price}`,
        shadedPercent: keepPct,
        bracketLabel: `MVR ${finalPrice}`,
        bracketHiddenInQuestion: tier === 'challenge',
        ticks: [
          { topValue: '0%', bottomValue: '0' },
          { topValue: '25%', bottomValue: String(it.price * 0.25) },
          { topValue: '50%', bottomValue: String(it.price * 0.5) },
          { topValue: '75%', bottomValue: String(it.price * 0.75) },
          { topValue: '100%', bottomValue: String(it.price) },
        ],
        alt: `Percent bar showing ${keepPct}% shaded (MVR ${finalPrice}) out of MVR ${it.price} (100%).`,
      },
      answerLines: 4,
      answer: `(a) Both methods give MVR ${finalPrice} because 100% − ${it.pct}% = ${keepPct}% (distributive law: P − ${it.pct}%·P = (100% − ${it.pct}%)·P = ${keepPct}%·P); (b) ${s2}'s single-step method (${keepPct}% directly) is faster for repeated calculations, while ${s1}'s method also reveals the exact MVR ${discAmt} saved.`,
      workingSteps: [
        `${s1}: ${it.pct}% of ${it.price} = ${discAmt}; ${it.price} − ${discAmt} = MVR ${finalPrice}.`,
        `${s2}: (100% − ${it.pct}%) = ${keepPct}%; ${keepPct}% of ${it.price} = MVR ${finalPrice}.`,
        `Connection: Subtracting ${it.pct}% from 100% leaves ${keepPct}% of the whole.`,
      ],
      marks: 3,
    },
  };
}

function buildCompareAlgebraMethods(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const cases =
    tier === 'support'
      ? [
          { a: 2, b: 5, x: 6 },
          { a: 3, b: 4, x: 5 },
          { a: 4, b: 3, x: 4 },
          { a: 2, b: 9, x: 7 },
        ]
      : tier === 'core'
        ? [
            { a: 3, b: 7, x: 8 },
            { a: 4, b: 6, x: 9 },
            { a: 5, b: 8, x: 6 },
            { a: 6, b: 5, x: 7 },
          ]
        : [
            { a: 4, b: 11, x: 12 },
            { a: 5, b: 14, x: 13 },
            { a: 6, b: 9, x: 11 },
            { a: 7, b: 12, x: 9 },
          ];
  const c = rng.pick(cases);
  const rhs = c.a * c.x + c.b;

  return {
    signature: `cmp-alg:${c.a}:${c.b}:${c.x}`,
    question: {
      id: `mps601-q${qNum}`,
      number: qNum,
      prompt: `To solve the equation ${c.a}x + ${c.b} = ${rhs}:\n• ${s1} uses inverse operations (balancing): subtract ${c.b} from both sides to get ${c.a}x = ${rhs - c.b}, then divide both sides by ${c.a} to get x = ${c.x}.\n• ${s2} uses trial-and-improvement by substituting x = 1, 2, 3, ... until ${c.a}x + ${c.b} equals ${rhs}.\n(a) Verify that x = ${c.x} satisfies the equation. (b) Compare both strategies: why is ${s1}'s inverse-operation method more efficient and reliable, especially if the solution were a large number or a decimal?`,
      answerLines: 4,
      answer: `(a) Check: ${c.a}(${c.x}) + ${c.b} = ${c.a * c.x} + ${c.b} = ${rhs} ✓; (b) Inverse operations find the exact solution in just 2 steps for ANY number (even large numbers or decimals), whereas trial-and-improvement can take many guesses or miss non-integer answers.`,
      workingSteps: [
        `Inverse operations: ${c.a}x + ${c.b} − ${c.b} = ${rhs} − ${c.b} → ${c.a}x = ${rhs - c.b} → x = ${rhs - c.b} ÷ ${c.a} = ${c.x}.`,
        `Verification: ${c.a} × ${c.x} + ${c.b} = ${rhs}.`,
        `Comparison: balancing works systematically in 2 steps regardless of the size or type of x.`,
      ],
      marks: 3,
    },
  };
}

function buildCompareRatioMethods(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const recipes = [
    { top: 'Syrup (mL)', bot: 'Water (mL)', a: 2, b: 5, k: 4, total: 28 },
    { top: 'Tuna (cups)', bot: 'Coconut (cups)', a: 3, b: 4, k: 5, total: 35 },
    { top: 'Sugar (tbsp)', bot: 'Flour (cups)', a: 2, b: 3, k: 6, total: 30 },
    { top: 'Boys', bot: 'Girls', a: 4, b: 5, k: 4, total: 36 },
  ] as const;
  const r = rng.pick(recipes);
  const partA = r.a * r.k;
  const partB = r.b * r.k;

  return {
    signature: `cmp-ratio:${r.a}:${r.b}:${r.k}`,
    question: {
      id: `mps601-q${qNum}`,
      number: qNum,
      prompt: `A total of ${r.total} units is shared in the ratio ${r.a}:${r.b} (${r.top} to ${r.bot}).\n• ${s1} uses the unitary method: ${r.a} + ${r.b} = ${r.a + r.b} parts; 1 part = ${r.total} ÷ ${r.a + r.b} = ${r.k}; so ${r.a} × ${r.k} = ${partA} and ${r.b} × ${r.k} = ${partB}.\n• ${s2} extends the ratio double number line below step-by-step until the pair adds up to ${r.total}.\n(a) Show how ${s1}'s and ${s2}'s methods connect. (b) Verify that ${partA}:${partB} simplifies back to ${r.a}:${r.b} and sums to ${r.total}.`,
      visual: {
        type: 'double-number-line',
        variant: 'ratio',
        topLabel: r.top,
        bottomLabel: r.bot,
        ticks: Array.from({ length: r.k + 1 }, (_, idx) => ({
          topValue: String(idx * r.a),
          bottomValue: String(idx * r.b),
          hideBottomInQuestion: tier !== 'support' && idx === r.k,
          highlight: idx === r.k,
        })),
        alt: `Ratio double number line scaling ${r.a}:${r.b} up to ${partA}:${partB}.`,
      },
      answerLines: 3,
      answer: `(a) Both methods multiply the base ratio ${r.a}:${r.b} by the scale factor ${r.k} (each tick on the double number line adds 1 unit of ${r.a + r.b} total); (b) ${partA} + ${partB} = ${r.total} and dividing ${partA}:${partB} by ${r.k} gives ${r.a}:${r.b} ✓.`,
      workingSteps: [
        `Total ratio parts = ${r.a} + ${r.b} = ${r.a + r.b}; scale factor = ${r.total} ÷ ${r.a + r.b} = ${r.k}.`,
        `Step ${r.k} on the double number line aligns ${partA} with ${partB}.`,
        `Check: ${partA} + ${partB} = ${r.total} and ${partA}:${partB} ÷ ${r.k} = ${r.a}:${r.b}.`,
      ],
      marks: 3,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*            FAMILY 3: Spotting Subtle Grade 6 Calculation Errors            */
/* -------------------------------------------------------------------------- */

function buildErrorSpotGrade6(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const island = nextIsland(state);

  const errorCases = [
    {
      key: 'tri-prism-half',
      minTier: 'support',
      setup: `To find the volume of a triangular prism with triangle base 6 cm, triangle height 4 cm, and prism length 10 cm, ${student} writes: "Volume = 6 × 4 × 10 = 240 cm³."`,
      error: `${student} forgot to divide the triangular base area by 2 (Area of triangle = 1/2 × base × height = 1/2 × 6 × 4 = 12 cm², not 24 cm²).`,
      correct: '120 cm³ (1/2 × 6 × 4 × 10)',
      steps: [
        `Base is a triangle, not a rectangle: Base area = 1/2 × 6 × 4 = 12 cm².`,
        `Volume = Base area × length = 12 × 10 = 120 cm³.`,
        `${student}'s 240 cm³ is the volume of a rectangular cuboid (double the triangular prism).`,
      ],
    },
    {
      key: 'int-temp-diff',
      minTier: 'support',
      setup: `A cold-storage freezer on a fishing boat in ${island.display} is at −6°C, while the deck outside is +28°C. ${student} calculates the temperature difference as 28 − 6 = 22°C.`,
      error: `${student} ignored the negative sign and subtracted 6 instead of finding the distance across 0°C: 28 − (−6) = 28 + 6 = 34°C.`,
      correct: '34°C',
      steps: [
        `From −6°C up to 0°C is 6°C.`,
        `From 0°C up to +28°C is 28°C.`,
        `Total temperature difference = 6 + 28 = 34°C (28 − (−6) = 34°C).`,
      ],
    },
    {
      key: 'alg-sub-concat',
      minTier: 'support',
      setup: `To evaluate the algebraic expression 4n + 5 when n = 7, ${student} writes: "47 + 5 = 52."`,
      error: `${student} stuck the digits 4 and 7 together to make 47 instead of multiplying: in algebra, 4n means 4 × n.`,
      correct: '33 (4 × 7 + 5 = 28 + 5)',
      steps: [
        `In algebraic notation, 4n means 4 × n.`,
        `Substitute n = 7: 4 × 7 + 5 = 28 + 5 = 33.`,
      ],
    },
    {
      key: 'pct-div-15',
      minTier: 'core',
      setup: `To find 15% of MVR 300, ${student} calculates 300 ÷ 15 = MVR 20.`,
      error: `${student} confused "15%" with "1/15". 15% means 15/100 (15 hundredths), NOT dividing by 15.`,
      correct: 'MVR 45 (10% = 30, 5% = 15, so 15% = 45)',
      steps: [
        `15% = 15/100 = 0.15.`,
        `10% of 300 = 30; 5% of 300 = 15 → 15% of 300 = 30 + 15 = MVR 45.`,
        `Dividing by 15 finds 1/15 (≈ 6.67%), not 15%.`,
      ],
    },
    {
      key: 'pie-angle-100',
      minTier: 'core',
      setup: `In a survey of 40 students, 12 chose Football. To find the pie chart central angle, ${student} calculates (12 ÷ 40) × 100 = 30°`,
      error: `${student} multiplied by 100 (which gives 30%, the percentage) instead of 360° (the degrees in a full circle).`,
      correct: '108° ((12 ÷ 40) × 360° = 108°)',
      steps: [
        `12/40 = 3/10 = 30%.`,
        `A pie chart is a full circle of 360°, so central angle = (12 ÷ 40) × 360° = 108°.`,
      ],
    },
    {
      key: 'pct-stacked-disc',
      minTier: 'challenge',
      setup: `A shop advertises "20% off, plus an extra 10% off the reduced price!" on a MVR 500 bicycle. ${student} adds 20% + 10% = 30% off and says the final price is MVR 350.`,
      error: `${student} added the two percentages as if both applied to MVR 500. The second 10% applies to the ALREADY reduced price (MVR 400), not MVR 500.`,
      correct: 'MVR 360 (20% off 500 = 400; 10% off 400 = 360 — an effective 28% discount, not 30%)',
      steps: [
        `First discount (20% off MVR 500): 500 − 100 = MVR 400.`,
        `Second discount (10% off MVR 400): 400 − 40 = MVR 360.`,
        `Total discount = MVR 140 out of MVR 500 = 28%, NOT 30%.`,
      ],
    },
    {
      key: 'ratio-part-whole',
      minTier: 'core',
      setup: `The ratio of boys to girls in a club is 3:5, and there are 40 students in total. ${student} calculates boys = 3/5 × 40 = 24 boys.`,
      error: `${student} used the part-to-part ratio 3:5 as a fraction 3/5 instead of using the total parts 3 + 5 = 8 (fraction of boys = 3/8).`,
      correct: '15 boys and 25 girls (3/8 × 40 = 15)',
      steps: [
        `Total parts = 3 + 5 = 8 parts.`,
        `1 part = 40 ÷ 8 = 5 students.`,
        `Boys = 3 × 5 = 15; Girls = 5 × 5 = 25 (check: 15 + 25 = 40 and 15:25 = 3:5).`,
      ],
    },
    {
      key: 'angle-straight-reflex',
      minTier: 'challenge',
      setup: `Three angles meet at a single point on a flat surface: 115°, 130°, and x. ${student} writes x = 180° − (115° + 130°) and gets confused by a negative angle.`,
      error: `${student} used 180° (angles on a straight line) instead of 360° (angles around a full point).`,
      correct: 'x = 115° (360° − 245° = 115°)',
      steps: [
        `Angles around a point always sum to 360°, not 180°.`,
        `115° + 130° = 245° → x = 360° − 245° = 115°.`,
      ],
    },
  ] as const;

  const eligible =
    tier === 'support'
      ? errorCases.filter((e) => e.minTier === 'support' || e.key === 'ratio-part-whole')
      : tier === 'core'
        ? errorCases.filter((e) => e.minTier !== 'challenge')
        : errorCases;

  const picked = rng.pick(eligible);

  return {
    signature: `err:${picked.key}`,
    question: {
      id: `mps601-q${qNum}`,
      number: qNum,
      prompt: `Spot the Error: ${picked.setup}\n(a) Explain the exact mathematical mistake ${student} made. (b) Show the correct calculation and final answer.`,
      answerLines: 4,
      answer: `(a) ${picked.error} (b) Correct answer: ${picked.correct}`,
      workingSteps: [...picked.steps],
      marks: 3,
    },
  };
}

type QuestionBuilder = (
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
) => BuiltQuestion;

const BUILDERS: readonly QuestionBuilder[] = [
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
  buildErrorSpotGrade6,
  buildCompareDiscountMethods,
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
  buildCompareAlgebraMethods,
  buildErrorSpotGrade6,
  buildCompareRatioMethods,
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
  buildErrorSpotGrade6,
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
];

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Read each mathematical claim or solution carefully. Use clear Grade 6 vocabulary (ratio, percent, integer, prism, central angle) and give an example to justify your reasoning.',
  core:
    'Evaluate mathematical statements with counterexamples, compare competing solution strategies, and explain subtle Grade 6 calculation errors clearly.',
  challenge:
    'Write rigorous mathematical justifications connecting algebra, percentages, ratios, integers, geometry, and data, and prove why subtle errors fail.',
};

export const mps601Generator: GeneratorModule = {
  outcomeCode: 'MPS601',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const state = createState(config.tier, rng);
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = BUILDERS[i % BUILDERS.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 25; attempt++) {
        const candidate = builder(i + 1, config.tier, state, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.question.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallback of BUILDERS) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallback(i + 1, config.tier, state, rng);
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
        const candidate = builder(i + 1, config.tier, state, rng);
        chosen = {
          signature: `${candidate.signature}#${i + 1}`,
          question: {
            ...candidate.question,
            prompt: `Reasoning Task ${i + 1}: ${candidate.question.prompt}`,
          },
        };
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
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'Why does a single counterexample disprove an "Always true" statement, while one example is NOT enough to prove it?',
        'How does connecting percentages, fractions, ratios, and pie-chart angles help you check whether an answer makes sense?',
        'When comparing two valid solution strategies, what makes one strategy more efficient than the other?',
      ],
    };
  },
};
