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
 * MPS603 (Grade 6, NIE p. 53 — Non-Routine Mathematical Thinking):
 * "Use mathematical thinking to solve non-routine problems systematically and
 * efficiently in Mathematics class and real-life contexts."
 *
 * Non-routine Grade 6 problem families:
 * 1. Algebraic Balance & Two-Variable Equation Riddles (exact verified integer solutions).
 * 2. Systematic Combinatorics & Boat-Charter Cost Optimization (organized tables).
 * 3. Multi-Clue Integer, Prime, Ratio & Angle Deductions (programmatically verified UNIQUE solutions).
 * 4. 4-Quadrant Coordinate Geometry & Pattern Generalization (`cartesian-4q` and `dot-array`).
 * 5. Multi-Clue Logic Puzzles (unique verified matching of Maldivian students/islands/roles).
 */

export function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

export function digitSum(n: number): number {
  return Math.abs(n)
    .toString()
    .split('')
    .reduce((acc, ch) => acc + Number(ch), 0);
}

export interface Grade6RiddleClue {
  text: string;
  test: (n: number) => boolean;
}

export interface Grade6RiddleSpec {
  id: string;
  tier: DifficultyTier;
  category: 'integer' | 'prime' | 'angle' | 'ratio';
  min: number;
  max: number;
  clues: readonly Grade6RiddleClue[];
  answer: number;
}

export function solveGrade6Riddle(
  min: number,
  max: number,
  clues: readonly Grade6RiddleClue[],
): number[] {
  const hits: number[] = [];
  for (let n = min; n <= max; n++) {
    if (clues.every((c) => c.test(n))) {
      hits.push(n);
    }
  }
  return hits;
}

export const GRADE6_RIDDLE_BANK: readonly Grade6RiddleSpec[] = [
  // Support tier
  {
    id: 'g6-rid-s1',
    tier: 'support',
    category: 'integer',
    min: -20,
    max: 0,
    clues: [
      { text: 'I am a negative even integer.', test: (n) => n < 0 && n % 2 === 0 },
      { text: 'I am a multiple of 3.', test: (n) => n % 3 === 0 },
      { text: 'I lie strictly between −15 and −7.', test: (n) => n > -15 && n < -7 },
    ],
    answer: -12,
  },
  {
    id: 'g6-rid-s2',
    tier: 'support',
    category: 'prime',
    min: 30,
    max: 50,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'The sum of my digits is 7.', test: (n) => digitSum(n) === 7 },
    ],
    answer: 43,
  },
  {
    id: 'g6-rid-s3',
    tier: 'support',
    category: 'angle',
    min: 10,
    max: 170,
    clues: [
      { text: 'I am an acute angle (less than 90°).', test: (n) => n < 90 },
      { text: 'I am a multiple of 15.', test: (n) => n % 15 === 0 },
      { text: 'Adding 35° to me gives a right angle (90°) + 20° = 110°.', test: (n) => n + 35 === 110 },
    ],
    answer: 75,
  },

  // Core tier
  {
    id: 'g6-rid-c1',
    tier: 'core',
    category: 'integer',
    min: -40,
    max: -1,
    clues: [
      { text: 'I am a negative integer divisible by 5.', test: (n) => n < 0 && n % 5 === 0 },
      { text: 'Adding 18 to me gives a negative integer.', test: (n) => n + 18 < 0 },
      { text: 'My distance from 0 is less than 24.', test: (n) => Math.abs(n) < 24 },
    ],
    answer: -20,
  },
  {
    id: 'g6-rid-c2',
    tier: 'core',
    category: 'prime',
    min: 50,
    max: 100,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'When divided by 6, I leave a remainder of 5.', test: (n) => n % 6 === 5 },
      { text: 'The sum of my digits is 14.', test: (n) => digitSum(n) === 14 },
    ],
    answer: 59,
  },
  {
    id: 'g6-rid-c3',
    tier: 'core',
    category: 'ratio',
    min: 10,
    max: 60,
    clues: [
      { text: 'Two numbers are in the ratio 3:5 and I am the SMALLER number.', test: (n) => n % 3 === 0 },
      { text: 'Together, the two numbers sum to 64.', test: (n) => n + (n * 5) / 3 === 64 },
    ],
    answer: 24,
  },

  // Challenge tier
  {
    id: 'g6-rid-h1',
    tier: 'challenge',
    category: 'prime',
    min: 60,
    max: 120,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'Subtracting 2 from me gives ANOTHER prime number (we are twin primes).', test: (n) => isPrime(n - 2) },
      { text: 'I am greater than 100.', test: (n) => n > 100 },
      { text: 'I am less than 106.', test: (n) => n < 106 },
    ],
    answer: 103,
  },
  {
    id: 'g6-rid-h2',
    tier: 'challenge',
    category: 'integer',
    min: -50,
    max: 50,
    clues: [
      { text: 'I am a negative integer.', test: (n) => n < 0 },
      { text: 'Multiplying me by −3 and subtracting 11 gives a number between 60 and 75.', test: (n) => -3 * n - 11 >= 60 && -3 * n - 11 <= 75 },
      { text: 'I am divisible by 4.', test: (n) => n % 4 === 0 },
      { text: 'My distance from 0 is NOT divisible by 8.', test: (n) => Math.abs(n) % 8 !== 0 },
    ],
    answer: -28,
  },
  {
    id: 'g6-rid-h3',
    tier: 'challenge',
    category: 'angle',
    min: 1,
    max: 179,
    clues: [
      { text: 'The three interior angles of a triangle are in the ratio 2:3:4, and I am the LARGEST angle.', test: (n) => n % 4 === 0 },
      { text: 'All three angles sum to 180°.', test: (n) => (n * 2) / 4 + (n * 3) / 4 + n === 180 },
    ],
    answer: 80,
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
  riddles: Grade6RiddleSpec[];
  riddleIdx: number;
}

function createState(tier: DifficultyTier, rng: Rng): GenerationState {
  const tierRiddles = GRADE6_RIDDLE_BANK.filter((r) => r.tier === tier);
  const otherRiddles = GRADE6_RIDDLE_BANK.filter((r) => r.tier !== tier);
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    riddles: [...rng.shuffle(tierRiddles), ...rng.shuffle(otherRiddles)],
    riddleIdx: 0,
  };
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIdx % state.students.length];
  state.studentIdx += 1;
  return s;
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  return isl;
}

function nextRiddle(state: GenerationState): Grade6RiddleSpec {
  const r = state.riddles[state.riddleIdx % state.riddles.length];
  state.riddleIdx += 1;
  return r;
}

/* -------------------------------------------------------------------------- */
/*              FAMILY 1: Algebraic Balance / Equation Riddles                */
/* -------------------------------------------------------------------------- */

function buildAlgebraBalanceRiddle(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const pairs = [
    { itemA: 'kurumba', itemB: 'mango juice', pluralA: 'kurumbas', pluralB: 'mango juices' },
    { itemA: 'coral tile', itemB: 'shell marker', pluralA: 'coral tiles', pluralB: 'shell markers' },
    { itemA: 'exercise book', itemB: 'pen', pluralA: 'exercise books', pluralB: 'pens' },
    { itemA: 'tuna tin', itemB: 'roshi pack', pluralA: 'tuna tins', pluralB: 'roshi packs' },
  ] as const;
  const p = rng.pick(pairs);

  if (tier === 'support') {
    const a = rng.int(12, 24);
    const b = rng.int(6, 11);
    const sum1 = a + b;
    const sum2 = 2 * a + b;
    return {
      signature: `bal-s:${a}:${b}:${p.itemA}`,
      question: {
        id: `mps603-q${qNum}`,
        number: qNum,
        prompt: `At a school stall in ${island.display}:\n• 1 ${p.itemA} + 1 ${p.itemB} costs MVR ${sum1}.\n• 2 ${p.pluralA} + 1 ${p.itemB} costs MVR ${sum2}.\nUse logical subtraction to find the exact cost of 1 ${p.itemA} and 1 ${p.itemB}.`,
        answerLines: 3,
        answer: `1 ${p.itemA} = MVR ${a}; 1 ${p.itemB} = MVR ${b}`,
        workingSteps: [
          `Compare the two totals: the second bundle has 1 extra ${p.itemA}, costing ${sum2} − ${sum1} = MVR ${a}.`,
          `Substitute back into the first equation: 1 ${p.itemB} = ${sum1} − ${a} = MVR ${b}.`,
          `Check: 2(${a}) + ${b} = ${sum2} ✓.`,
        ],
        marks: 3,
      },
    };
  }

  if (tier === 'core') {
    const a = rng.int(14, 26);
    const b = rng.int(8, 16);
    const eq1 = a + 2 * b;
    const eq2 = 3 * a + 2 * b;
    return {
      signature: `bal-c:${a}:${b}:${p.itemA}`,
      question: {
        id: `mps603-q${qNum}`,
        number: qNum,
        prompt: `Balance Riddle in ${island.display}: Let x = price of 1 ${p.itemA} and y = price of 1 ${p.itemB}.\n• x + 2y = MVR ${eq1}\n• 3x + 2y = MVR ${eq2}\nFind the exact values of x and y systematically, then calculate the cost of 2 ${p.pluralA} + 3 ${p.pluralB}.`,
        answerLines: 4,
        answer: `x = MVR ${a}, y = MVR ${b}; 2x + 3y = MVR ${2 * a + 3 * b}`,
        workingSteps: [
          `Subtract Equation 1 from Equation 2: (3x + 2y) − (x + 2y) = 2x = ${eq2} − ${eq1} = ${2 * a} → x = MVR ${a}.`,
          `Substitute x = ${a} into x + 2y = ${eq1}: 2y = ${eq1 - a} → y = MVR ${b}.`,
          `Cost of 2x + 3y = 2(${a}) + 3(${b}) = ${2 * a} + ${3 * b} = MVR ${2 * a + 3 * b}.`,
        ],
        marks: 4,
      },
    };
  }

  // Challenge: 2a + b = eq1 and a + 2b = eq2 (add & subtract symmetry!)
  const a = rng.int(16, 28);
  let b = rng.int(10, 22);
  if (b === a) b += 2;
  const eq1 = 2 * a + b;
  const eq2 = a + 2 * b;
  const sumAB = a + b;

  return {
    signature: `bal-h:${a}:${b}:${p.itemA}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `Non-Routine Algebra Puzzle in ${island.display}: Let a = cost of 1 ${p.itemA} and b = cost of 1 ${p.itemB}.\n• 2a + b = MVR ${eq1}\n• a + 2b = MVR ${eq2}\n(a) Add both equations together to find a + b first without solving individually. (b) Use a + b to deduce the exact values of a and b.`,
      answerLines: 4,
      answer: `(a) 3(a + b) = ${eq1 + eq2} → a + b = MVR ${sumAB}; (b) a = MVR ${a}, b = MVR ${b}`,
      workingSteps: [
        `Add equations: (2a + b) + (a + 2b) = 3a + 3b = ${eq1 + eq2} → divide by 3: a + b = ${sumAB}.`,
        `Subtract (a + b) from (2a + b): a = ${eq1} − ${sumAB} = MVR ${a}.`,
        `Then b = ${sumAB} − ${a} = MVR ${b}. Check: ${a} + 2(${b}) = ${eq2} ✓.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*          FAMILY 2: Systematic Combinatorics & Cost Optimization            */
/* -------------------------------------------------------------------------- */

function buildBoatCharterOptimization(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const cases =
    tier === 'support'
      ? [
          { people: 26, smallCap: 6, smallCost: 400, largeCap: 10, largeCost: 600 },
          { people: 32, smallCap: 6, smallCost: 450, largeCap: 10, largeCost: 700 },
          { people: 28, smallCap: 5, smallCost: 350, largeCap: 8, largeCost: 500 },
        ]
      : tier === 'core'
        ? [
            { people: 44, smallCap: 6, smallCost: 420, largeCap: 10, largeCost: 650 },
            { people: 52, smallCap: 8, smallCost: 550, largeCap: 12, largeCost: 750 },
            { people: 38, smallCap: 6, smallCost: 400, largeCap: 11, largeCost: 680 },
          ]
        : [
            { people: 68, smallCap: 8, smallCost: 520, largeCap: 14, largeCost: 850 },
            { people: 74, smallCap: 10, smallCost: 620, largeCap: 15, largeCost: 900 },
            { people: 58, smallCap: 7, smallCost: 480, largeCap: 12, largeCost: 780 },
          ];

  const c = rng.pick(cases);
  let bestCost = Infinity;
  let bestSmall = 0;
  let bestLarge = 0;
  const maxLarge = Math.ceil(c.people / c.largeCap);
  const options: string[] = [];

  for (let lg = 0; lg <= maxLarge; lg++) {
    const rem = Math.max(0, c.people - lg * c.largeCap);
    const sm = Math.ceil(rem / c.smallCap);
    const cost = lg * c.largeCost + sm * c.smallCost;
    options.push(`${lg} large + ${sm} small = MVR ${cost.toLocaleString('en-US')}`);
    if (cost < bestCost) {
      bestCost = cost;
      bestLarge = lg;
      bestSmall = sm;
    }
  }

  return {
    signature: `opt-boat:${c.people}:${c.smallCap}:${c.largeCap}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} needs to transport ${c.people} people to an inter-atoll sports meet. Two boat sizes are available:\n• Small launch: holds up to ${c.smallCap} people, costs MVR ${c.smallCost}\n• Large dhoni: holds up to ${c.largeCap} people, costs MVR ${c.largeCost}\nMake an organized table of valid combinations (0, 1, 2, ... large dhonis) to find the CHEAPEST way to transport all ${c.people} people.`,
      answerLines: 4,
      answer: `${bestLarge} large dhoni${bestLarge === 1 ? '' : 's'} + ${bestSmall} small launch${bestSmall === 1 ? '' : 'es'} = MVR ${bestCost.toLocaleString('en-US')}`,
      workingSteps: [
        `Test each number of large dhonis systematically: ${options.join('; ')}.`,
        `Minimum cost is MVR ${bestCost.toLocaleString('en-US')} using ${bestLarge} large + ${bestSmall} small (capacity ${bestLarge * c.largeCap + bestSmall * c.smallCap} ≥ ${c.people}).`,
      ],
      marks: 4,
    },
  };
}

function buildConstrainedCombinatorics(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);

  if (tier === 'support') {
    const digits = rng.shuffle([2, 3, 5, 7]).slice(0, 3).sort((a, b) => a - b);
    // 3-digit numbers with distinct digits
    const allCount = 6;
    const gt = digits[1] * 100;
    const validFirst = digits.filter((d) => d >= digits[1]).length;
    const gtCount = validFirst * 2;
    return {
      signature: `comb-s:${digits.join('-')}`,
      question: {
        id: `mps603-q${qNum}`,
        number: qNum,
        prompt: `${student} has three digit cards: ${digits.join(', ')}. Using each card exactly once, how many 3-digit codes can be made? How many of those codes are greater than ${gt}? Show your systematic list.`,
        answerLines: 3,
        answer: `${allCount} codes in total; ${gtCount} codes are greater than ${gt}`,
        workingSteps: [
          `Total permutations of 3 distinct digits = 3 × 2 × 1 = ${allCount}.`,
          `To be > ${gt}, the hundreds digit must be ${digits.filter((d) => d >= digits[1]).join(' or ')} (${validFirst} choices × 2 arrangements of remaining digits = ${gtCount}).`,
        ],
        marks: 3,
      },
    };
  }

  if (tier === 'core') {
    const n = rng.pick([5, 6, 7] as const);
    const pairs = (n * (n - 1)) / 2;
    const island = nextIsland(state);
    return {
      signature: `comb-c:teams-${n}`,
      question: {
        id: `mps603-q${qNum}`,
        number: qNum,
        prompt: `${n} islands in ${island.atoll} Atoll each send 1 debate team. Every team debates every other team TWICE (once at home and once away). Use a systematic counting pattern to find the total number of debates.`,
        answerLines: 3,
        answer: `${pairs * 2} debates (${n} × ${n - 1})`,
        workingSteps: [
          `Single round-robin pairs = (${n} × ${n - 1}) ÷ 2 = ${pairs} pairs.`,
          `Since each pair plays twice (home and away), total debates = 2 × ${pairs} = ${pairs * 2}.`,
        ],
        marks: 3,
      },
    };
  }

  // Challenge: 4 distinct digits including 0, count 3-digit multiples of 5 (ending in 0 or 5)
  const extras = rng.shuffle([2, 3, 4, 7, 8]).slice(0, 2).sort((a, b) => a - b);
  const digits = [0, ...extras, 5].sort((a, b) => a - b);
  // Ending in 0: 3 * 2 = 6; Ending in 5: hundreds digit cannot be 0 -> 2 choices, tens -> 2 remaining choices = 4; total = 10
  return {
    signature: `comb-h:${digits.join('-')}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `${student} forms 3-digit numbers using the four digit cards {${digits.join(', ')}} with NO repeated digits and NO leading zero. How many of these 3-digit numbers are exact multiples of 5? Split your counting carefully into two cases (ending in 0 vs ending in 5).`,
      answerLines: 4,
      answer: `10 valid 3-digit multiples of 5 (6 ending in 0 + 4 ending in 5)`,
      workingSteps: [
        `Case 1 (last digit = 0): 3 choices for hundreds × 2 remaining for tens = 6 numbers.`,
        `Case 2 (last digit = 5): hundreds digit cannot be 0, so 2 choices (${extras.join(' or ')}) × 2 remaining for tens (including 0) = 4 numbers.`,
        `Total = 6 + 4 = 10 valid 3-digit multiples of 5.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*          FAMILY 3: Multi-Clue Unique Number / Angle / Ratio Riddles        */
/* -------------------------------------------------------------------------- */

function buildMultiClueRiddle(
  qNum: number,
  state: GenerationState,
): BuiltQuestion {
  const riddle = nextRiddle(state);
  const sols = solveGrade6Riddle(riddle.min, riddle.max, riddle.clues);
  if (sols.length !== 1 || sols[0] !== riddle.answer) {
    throw new Error(
      `Grade 6 riddle ${riddle.id} failed unique solution check (expected ${riddle.answer}, got [${sols.join(', ')}]).`,
    );
  }
  const clueLines = riddle.clues.map((c, idx) => `• Clue ${idx + 1}: ${c.text}`).join('\n');

  return {
    signature: `rid:${riddle.id}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `Multi-Clue Deduction (${riddle.category}): Find the UNIQUE integer between ${riddle.min} and ${riddle.max} (inclusive) that satisfies all clues:\n${clueLines}\nShow how you systematically narrowed down the possibilities.`,
      answerLines: 3,
      answer: `${riddle.answer}${riddle.category === 'angle' ? '°' : ''}`,
      workingSteps: [
        `List candidates in [${riddle.min}, ${riddle.max}] satisfying Clue 1.`,
        `Eliminate candidates using Clues 2–${riddle.clues.length} one by one.`,
        `Only ${riddle.answer}${riddle.category === 'angle' ? '°' : ''} satisfies every clue.`,
      ],
      marks: 3,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*      FAMILY 4: 4-Quadrant Coordinates & Generalizing Growing Patterns      */
/* -------------------------------------------------------------------------- */

function buildCoordinateGeometryPuzzle(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const rects =
    tier === 'support'
      ? [
          { x1: -2, x2: 3, y1: -1, y2: 3 }, // w=5, h=4, A=20
          { x1: -3, x2: 2, y1: -2, y2: 2 }, // w=5, h=4, A=20
          { x1: -4, x2: 1, y1: -1, y2: 4 }, // w=5, h=5, A=25
        ]
      : tier === 'core'
        ? [
            { x1: -4, x2: 3, y1: -2, y2: 3 }, // w=7, h=5, A=35
            { x1: -3, x2: 4, y1: -3, y2: 2 }, // w=7, h=5, A=35
            { x1: -5, x2: 2, y1: -1, y2: 4 }, // w=7, h=5, A=35
          ]
        : [
            { x1: -4, x2: 4, y1: -3, y2: 4 }, // w=8, h=7, A=56
            { x1: -5, x2: 3, y1: -4, y2: 2 }, // w=8, h=6, A=48
            { x1: -3, x2: 5, y1: -2, y2: 4 }, // w=8, h=6, A=48
          ];

  const r = rng.pick(rects);
  const w = r.x2 - r.x1;
  const h = r.y2 - r.y1;
  const area = w * h;
  const perim = 2 * (w + h);

  return {
    signature: `coord4q:${r.x1}:${r.x2}:${r.y1}:${r.y2}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `${student} maps a coral-restoration rectangle ABCD on the 4-quadrant grid below. Three vertices are plotted: A(${r.x1}, ${r.y2}), B(${r.x2}, ${r.y2}), and C(${r.x2}, ${r.y1}). (a) Deduce the exact coordinates of the missing fourth vertex D and name its quadrant. (b) Calculate the area and perimeter of rectangle ABCD in grid units.`,
      visual: {
        type: 'cartesian-4q',
        maxX: 5,
        maxY: 5,
        showQuadrantLabels: true,
        connectPoints: true,
        points: [
          { x: r.x1, y: r.y2, label: 'A' },
          { x: r.x2, y: r.y2, label: 'B' },
          { x: r.x2, y: r.y1, label: 'C' },
          { x: r.x1, y: r.y1, label: 'D', plotInAnswerOnly: true },
        ],
        alt: `4-quadrant coordinate grid plotting A(${r.x1},${r.y2}), B(${r.x2},${r.y2}), C(${r.x2},${r.y1}) with D(${r.x1},${r.y1}) revealed in answer mode.`,
      },
      answerLines: 3,
      answer: `(a) D(${r.x1}, ${r.y1}) in Quadrant III; (b) Width = ${w}, Height = ${h}, Area = ${area} sq units, Perimeter = ${perim} units`,
      workingSteps: [
        `D shares x-coordinate with A (${r.x1}) and y-coordinate with C (${r.y1}) → D(${r.x1}, ${r.y1}), Quadrant III (both coordinates negative).`,
        `Width = ${r.x2} − (${r.x1}) = ${w}; Height = ${r.y2} − (${r.y1}) = ${h}.`,
        `Area = ${w} × ${h} = ${area} sq units; Perimeter = 2 × (${w} + ${h}) = ${perim} units.`,
      ],
      marks: 4,
    },
  };
}

function buildPatternGeneralizationBackwards(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const cases =
    tier === 'support'
      ? [
          { a: 3, b: 1, askN: 10, backN: 12 }, // 4, 7, 10, 13 -> 3n+1
          { a: 4, b: 1, askN: 8, backN: 11 },  // 5, 9, 13, 17 -> 4n+1
          { a: 2, b: 3, askN: 12, backN: 15 }, // 5, 7, 9, 11 -> 2n+3
        ]
      : tier === 'core'
        ? [
            { a: 4, b: 2, askN: 15, backN: 20 },
            { a: 5, b: 3, askN: 14, backN: 18 },
            { a: 6, b: 1, askN: 12, backN: 16 },
          ]
        : [
            { a: 7, b: 4, askN: 20, backN: 25 },
            { a: 8, b: 3, askN: 18, backN: 24 },
            { a: 9, b: 5, askN: 15, backN: 22 },
          ];

  const c = rng.pick(cases);
  const first4 = [1, 2, 3, 4].map((n) => c.a * n + c.b);
  const askVal = c.a * c.askN + c.b;
  const backVal = c.a * c.backN + c.b;

  return {
    signature: `pat-gen:${c.a}:${c.b}:${c.askN}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `${student} builds tile frames in a growing sequence: Term 1 = ${first4[0]}, Term 2 = ${first4[1]}, Term 3 = ${first4[2]}, Term 4 = ${first4[3]}. (a) Write an algebraic rule for the number of tiles in Term n. (b) Use your rule to find Term ${c.askN}. (c) Which term number uses exactly ${backVal} tiles?`,
      answerLines: 4,
      answer: `(a) ${c.a}n + ${c.b}; (b) Term ${c.askN} = ${askVal} tiles; (c) Term ${c.backN} (${c.a}n + ${c.b} = ${backVal} → n = ${c.backN})`,
      workingSteps: [
        `Constant difference = +${c.a} per step, so rule has the form ${c.a}n + b.`,
        `Check Term 1: ${c.a}(1) + b = ${first4[0]} → b = ${c.b}. Rule: ${c.a}n + ${c.b}.`,
        `Term ${c.askN} = ${c.a}(${c.askN}) + ${c.b} = ${askVal}.`,
        `Solve ${c.a}n + ${c.b} = ${backVal} → ${c.a}n = ${backVal - c.b} → n = ${c.backN}.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                    FAMILY 5: Multi-Clue Logic Grid Puzzle                  */
/* -------------------------------------------------------------------------- */

function buildLogicDeductionPuzzle(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const names = [nextStudent(state), nextStudent(state), nextStudent(state)];
  if (tier === 'support') {
    const roles = rng.shuffle(['Captain', 'Navigator', 'Recorder']);
    // Assign: names[0] -> roles[0], names[1] -> roles[1], names[2] -> roles[2]
    return {
      signature: `logic-s:${names.join('-')}:${roles[0]}`,
      question: {
        id: `mps603-q${qNum}`,
        number: qNum,
        prompt: `Three Grade 6 students (${names.join(', ')}) each take one unique role on a reef-survey boat: ${roles.join(', ')}.\n• Clue 1: ${names[0]} is NOT the ${roles[1]} and NOT the ${roles[2]}.\n• Clue 2: ${names[2]} is NOT the ${roles[1]}.\nUse a 3×3 logic grid to determine each student's exact role.`,
        answerLines: 3,
        answer: `${names[0]} = ${roles[0]}, ${names[1]} = ${roles[1]}, ${names[2]} = ${roles[2]}`,
        workingSteps: [
          `From Clue 1, ${names[0]} can only be ${roles[0]}.`,
          `From Clue 2, ${names[2]} cannot be ${roles[1]} (and ${roles[0]} is taken), so ${names[2]} must be ${roles[2]}.`,
          `Therefore ${names[1]} must be ${roles[1]}.`,
        ],
        marks: 3,
      },
    };
  }

  // Core & Challenge: 4-item ordering/assignment logic puzzle
  const fourth = nextStudent(state);
  const all4 = [...names, fourth];
  const times = ['07:30', '08:15', '09:00', '09:45'];
  // Unique order: all4[0]=07:30, all4[1]=08:15, all4[2]=09:00, all4[3]=09:45
  return {
    signature: `logic-4:${all4.join('-')}`,
    question: {
      id: `mps603-q${qNum}`,
      number: qNum,
      prompt: `Four students (${all4.join(', ')}) catch four different morning ferries departing at ${times.join(', ')}.\n• Clue 1: ${all4[2]} leaves 45 minutes AFTER ${all4[1]}.\n• Clue 2: ${all4[0]} catches the very first ferry.\n• Clue 3: ${all4[3]} does NOT leave at 08:15 and leaves AFTER ${all4[2]}.\nDeduce systematically which ferry time each student catches and prove the assignment is unique.`,
      answerLines: 4,
      answer: `${all4[0]}: 07:30, ${all4[1]}: 08:15, ${all4[2]}: 09:00, ${all4[3]}: 09:45`,
      workingSteps: [
        `Clue 2 fixes ${all4[0]} = 07:30, leaving {08:15, 09:00, 09:45} for the other three.`,
        `Clue 1 says ${all4[1]} < ${all4[2]} by 45 min, and Clue 3 says ${all4[2]} < ${all4[3]}.`,
        `The only strictly increasing assignment of three remaining times is ${all4[1]} = 08:15, ${all4[2]} = 09:00, ${all4[3]} = 09:45.`,
      ],
      marks: 4,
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
  buildAlgebraBalanceRiddle,
  buildBoatCharterOptimization,
  (q, _t, s) => buildMultiClueRiddle(q, s),
  buildCoordinateGeometryPuzzle,
  buildConstrainedCombinatorics,
  buildPatternGeneralizationBackwards,
  buildLogicDeductionPuzzle,
  (q, _t, s) => buildMultiClueRiddle(q, s),
  buildAlgebraBalanceRiddle,
  buildPatternGeneralizationBackwards,
];

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Tackle each non-routine puzzle step by step using organized lists, tables, grids, or simple equations. Always verify your final answer against every clue.',
  core:
    'Choose an efficient systematic strategy (table, logic grid, coordinate plot, or algebraic balance) to solve each non-routine problem and prove your solution works.',
  challenge:
    'Apply algebraic reasoning, systematic combinatorics, optimization tables, and multi-clue deduction to prove why your non-routine solution is unique or optimal.',
};

export const mps603Generator: GeneratorModule = {
  outcomeCode: 'MPS603',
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
            prompt: `Challenge ${i + 1}: ${candidate.question.prompt}`,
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
        'How does organizing your work into a table or case-by-case list guarantee you did not miss a better or hidden solution?',
        'When solving a multi-clue riddle, which clue is smartest to apply first, and why?',
        'How can you prove mathematically that your solution to a balance puzzle or boat-charter problem is the ONLY or CHEAPEST answer?',
      ],
    };
  },
};
