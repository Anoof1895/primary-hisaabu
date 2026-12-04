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
 * CDH535 (Grade 5 — Chance and Handling Data — Handling Data (H), NIE p. 57):
 * "Sort information using Carroll diagrams and identify the appropriate situations
 *  where Carroll diagrams are used."
 *
 * Covers NIE indicators CDH535.a–c:
 * - Completing 2×2 Carroll diagrams for numbers (even/odd, multiples, primes, squares, thresholds)
 *   and 2D shapes (right angles, parallel sides, symmetry, 4 sides, equal sides)
 * - Reading, header-deduction, empty-box reasoning, and error-spotting tasks
 * - Identifying appropriate situations where Carroll diagrams are used (CDH535.c)
 *
 * INVARIANT: Every carroll-diagram visual's `cells` are generated strictly by evaluating
 * the exact row and column predicates so every cell satisfies its headers 100%.
 */

export interface Shape2DItem {
  name: string;
  rightAngle: boolean;
  parallel: boolean;
  symmetrical: boolean;
  fourSides: boolean;
  allSidesEqual: boolean;
}

export const CARROLL_SHAPES: readonly Shape2DItem[] = [
  { name: 'Square', rightAngle: true, parallel: true, symmetrical: true, fourSides: true, allSidesEqual: true },
  { name: 'Rectangle', rightAngle: true, parallel: true, symmetrical: true, fourSides: true, allSidesEqual: false },
  { name: 'Rhombus', rightAngle: false, parallel: true, symmetrical: true, fourSides: true, allSidesEqual: true },
  { name: 'Parallelogram', rightAngle: false, parallel: true, symmetrical: false, fourSides: true, allSidesEqual: false },
  { name: 'Kite', rightAngle: false, parallel: false, symmetrical: true, fourSides: true, allSidesEqual: false },
  { name: 'Equil. tri.', rightAngle: false, parallel: false, symmetrical: true, fourSides: false, allSidesEqual: true },
  { name: 'Isosc. tri.', rightAngle: false, parallel: false, symmetrical: true, fourSides: false, allSidesEqual: false },
  { name: 'Scalene tri.', rightAngle: false, parallel: false, symmetrical: false, fourSides: false, allSidesEqual: false },
  { name: 'Right scalene', rightAngle: true, parallel: false, symmetrical: false, fourSides: false, allSidesEqual: false },
  { name: 'Regular hex.', rightAngle: false, parallel: true, symmetrical: true, fourSides: false, allSidesEqual: true },
];

export function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) return false;
  }
  return true;
}

export function isSquare(n: number): boolean {
  if (n < 1 || !Number.isInteger(n)) return false;
  const r = Math.round(Math.sqrt(n));
  return r * r === n;
}

function buildCarrollCells<T>(
  items: readonly T[],
  toLabel: (item: T) => string,
  rowPred: (item: T) => boolean,
  colPred: (item: T) => boolean,
): [[string[], string[]], [string[], string[]]] {
  const r0c0: string[] = [];
  const r0c1: string[] = [];
  const r1c0: string[] = [];
  const r1c1: string[] = [];

  for (const item of items) {
    const r = rowPred(item);
    const c = colPred(item);
    const label = toLabel(item);
    if (r && c) r0c0.push(label);
    else if (r && !c) r0c1.push(label);
    else if (!r && c) r1c0.push(label);
    else r1c1.push(label);
  }

  return [
    [r0c0, r0c1],
    [r1c0, r1c1],
  ];
}

function formatCellsSummary(
  rowHeaders: [string, string],
  colHeaders: [string, string],
  cells: [[string[], string[]], [string[], string[]]],
): string {
  const fmt = (arr: string[]) => (arr.length > 0 ? arr.join(', ') : 'none');
  return `[${rowHeaders[0]} & ${colHeaders[0]}]: ${fmt(cells[0][0])}; [${rowHeaders[0]} & ${colHeaders[1]}]: ${fmt(cells[0][1])}; [${rowHeaders[1]} & ${colHeaders[0]}]: ${fmt(cells[1][0])}; [${rowHeaders[1]} & ${colHeaders[1]}]: ${fmt(cells[1][1])}`;
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextStudent(s: GenerationState): string {
  const v = s.students[s.studentIdx % s.students.length];
  s.studentIdx += 1;
  return v;
}

function nextIsland(s: GenerationState): MaldivianIsland {
  const v = s.islands[s.islandIdx % s.islands.length];
  s.islandIdx += 1;
  return v;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportSortEvenThreshold(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const threshold = rng.pick([10, 15, 20]);
  const lowNums = rng.uniqueInts(4, 2, threshold);
  const highNums = rng.uniqueInts(4, threshold + 1, threshold + 15);
  const nums = rng.shuffle([...lowNums, ...highNums]);
  const rowHeaders: [string, string] = ['Even', 'Not even'];
  const colHeaders: [string, string] = [`> ${threshold}`, `≤ ${threshold}`];
  const cells = buildCarrollCells(
    [...nums].sort((a, b) => a - b),
    String,
    (n) => n % 2 === 0,
    (n) => n > threshold,
  );

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} wants to sort these 8 numbers into the Carroll diagram below: ${nums.join(', ')}. Write each number in the correct box using the row and column rules.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Sorting Whole Numbers',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram with rows ${rowHeaders.join(' / ')} and columns ${colHeaders.join(' / ')}.`,
    },
    answerLines: 2,
    answer: formatCellsSummary(rowHeaders, colHeaders, cells),
    workingSteps: [
      `Check each number for Even (divisible by 2) vs Not even (odd), and whether it is > ${threshold} or ≤ ${threshold}.`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildSupportReadMult5Even(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const pool = rng.shuffle([5, 8, 10, 12, 15, 17, 20, 23, 25, 30]).slice(0, 8).sort((a, b) => a - b);
  const rowHeaders: [string, string] = ['Multiple of 5', 'Not mult. of 5'];
  const colHeaders: [string, string] = ['Even', 'Not even'];
  const cells = buildCarrollCells(pool, String, (n) => n % 5 === 0, (n) => n % 2 === 0);
  const bothCount = cells[0][0].length;
  const mult5Total = cells[0][0].length + cells[0][1].length;

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorted 8 numbers into the Carroll diagram below. (a) How many numbers are BOTH multiples of 5 and even? List them. (b) How many numbers are multiples of 5 altogether?`,
    visual: {
      type: 'carroll-diagram',
      title: 'Multiples of 5 & Even Numbers',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram sorting ${pool.join(', ')} by Multiple of 5 and Even.`,
    },
    answerLines: 2,
    answer: `(a) ${bothCount} (${cells[0][0].join(', ') || 'none'}); (b) ${mult5Total} numbers`,
    workingSteps: [
      `Top-left box (Multiple of 5 & Even): ${cells[0][0].join(', ') || 'none'} → ${bothCount}.`,
      `Top row total (all Multiples of 5): ${cells[0][0].length} + ${cells[0][1].length} = ${mult5Total}.`,
    ],
    marks: 2,
  };
}

function buildSupportSortShapesRightParallel(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const subset = rng.shuffle([
    CARROLL_SHAPES[0], // Square
    CARROLL_SHAPES[1], // Rectangle
    CARROLL_SHAPES[2], // Rhombus
    CARROLL_SHAPES[3], // Parallelogram
    CARROLL_SHAPES[4], // Kite
    CARROLL_SHAPES[8], // Right scalene
  ]);
  const rowHeaders: [string, string] = ['Right angle', 'No right angle'];
  const colHeaders: [string, string] = ['Parallel sides', 'No parallel'];
  const cells = buildCarrollCells(
    subset,
    (s) => s.name,
    (s) => s.rightAngle,
    (s) => s.parallel,
  );

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} is sorting 2D shapes in geometry class: ${subset.map((s) => s.name).join(', ')}. Write each shape in the correct box of the Carroll diagram below.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Sorting 2D Shapes',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting 2D shapes by Right angle and Parallel sides.`,
    },
    answerLines: 2,
    answer: formatCellsSummary(rowHeaders, colHeaders, cells),
    workingSteps: [
      `Check each shape for at least one right angle (90°) and at least one pair of parallel sides.`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 3,
  };
}

function buildSupportReadShapesSymmetry(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const subset = rng.shuffle([
    CARROLL_SHAPES[0], // Square
    CARROLL_SHAPES[3], // Parallelogram
    CARROLL_SHAPES[4], // Kite
    CARROLL_SHAPES[5], // Equil. tri.
    CARROLL_SHAPES[7], // Scalene tri.
    CARROLL_SHAPES[9], // Regular hex.
  ]);
  const rowHeaders: [string, string] = ['Symmetrical', 'No symmetry'];
  const colHeaders: [string, string] = ['4 sides', 'Not 4 sides'];
  const cells = buildCarrollCells(
    subset,
    (s) => s.name,
    (s) => s.symmetrical,
    (s) => s.fourSides,
  );

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `Study ${student}'s completed Carroll diagram of 2D shapes below. (a) Which shapes are symmetrical AND have 4 sides? (b) Which shape has NO symmetry and does NOT have 4 sides?`,
    visual: {
      type: 'carroll-diagram',
      title: '2D Shapes: Symmetry & Sides',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram of 2D shapes sorted by Symmetrical and 4 sides.`,
    },
    answerLines: 2,
    answer: `(a) ${cells[0][0].join(', ')}; (b) ${cells[1][1].join(', ')}`,
    workingSteps: [
      `Top-left box (Symmetrical & 4 sides): ${cells[0][0].join(', ')}.`,
      `Bottom-right box (No symmetry & Not 4 sides): ${cells[1][1].join(', ')}.`,
    ],
    marks: 2,
  };
}

function buildSupportSortMult3Even(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = rng.shuffle([4, 6, 7, 9, 12, 14, 15, 19]).sort((a, b) => a - b);
  const promptOrder = rng.shuffle(nums);
  const rowHeaders: [string, string] = ['Multiple of 3', 'Not mult. of 3'];
  const colHeaders: [string, string] = ['Even', 'Not even'];
  const cells = buildCarrollCells(nums, String, (n) => n % 3 === 0, (n) => n % 2 === 0);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these 8 numbers: ${promptOrder.join(', ')}. Complete the Carroll diagram below by placing every number into its matching box.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Multiples of 3 & Even Numbers',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting numbers by Multiple of 3 and Even.`,
    },
    answerLines: 2,
    answer: formatCellsSummary(rowHeaders, colHeaders, cells),
    workingSteps: [
      `Test divisibility by 3 (row) and divisibility by 2 (column).`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildSupportAppropriateWhen(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const nums = rng.shuffle([3, 5, 8, 10, 14, 15, 20, 21]).sort((a, b) => a - b);
  const rowHeaders: [string, string] = ['Multiple of 5', 'Not mult. of 5'];
  const colHeaders: [string, string] = ['> 10', '≤ 10'];
  const cells = buildCarrollCells(nums, String, (n) => n % 5 === 0, (n) => n > 10);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student}'s class in ${island.display} used this Carroll diagram to sort numbers. (a) How many numbers are in the diagram altogether, and which numbers are multiples of 5 that are > 10? (b) Explain what kind of sorting task is best suited to a Carroll diagram (CDH535.c).`,
    visual: {
      type: 'carroll-diagram',
      title: 'Numbers by Two Yes/No Rules',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram sorting ${nums.join(', ')} by Multiple of 5 and > 10.`,
    },
    answerLines: 3,
    answer: `(a) ${nums.length} numbers total; Multiples of 5 and > 10: ${cells[0][0].join(', ')}; (b) A Carroll diagram is ideal for sorting objects, shapes, or numbers using two independent yes/no criteria into 4 clear boxes.`,
    workingSteps: [
      `Count all entries: ${cells[0][0].length} + ${cells[0][1].length} + ${cells[1][0].length} + ${cells[1][1].length} = ${nums.length}.`,
      `Top-left box (Multiple of 5 & > 10): ${cells[0][0].join(', ')}.`,
      `Appropriate use (CDH535.c): classifying items by two yes/no properties simultaneously.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreSortPrimeThreshold(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const threshold = rng.pick([10, 15]);
  const pool =
    threshold === 10
      ? [2, 4, 7, 9, 11, 13, 15, 18, 19, 21]
      : [3, 6, 11, 14, 17, 19, 20, 23, 25, 27];
  const chosen = rng.shuffle(pool).slice(0, 8).sort((a, b) => a - b);
  const promptOrder = rng.shuffle(chosen);
  const rowHeaders: [string, string] = ['Prime', 'Not prime'];
  const colHeaders: [string, string] = [`> ${threshold}`, `≤ ${threshold}`];
  const cells = buildCarrollCells(chosen, String, isPrime, (n) => n > threshold);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these 8 numbers into the Carroll diagram below: ${promptOrder.join(', ')}. Complete all four boxes and state how many prime numbers are greater than ${threshold}.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Primes & Size Threshold',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting numbers by Prime and > ${threshold}.`,
    },
    answerLines: 3,
    answer: `${formatCellsSummary(rowHeaders, colHeaders, cells)}; Primes > ${threshold}: ${cells[0][0].length}`,
    workingSteps: [
      `Prime numbers have exactly two factors (1 and themselves).`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildCoreSortMult4Threshold(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = rng.shuffle([8, 12, 15, 16, 18, 22, 24, 28, 30, 32]).slice(0, 8).sort((a, b) => a - b);
  const promptOrder = rng.shuffle(nums);
  const rowHeaders: [string, string] = ['Multiple of 4', 'Not mult. of 4'];
  const colHeaders: [string, string] = ['> 20', '≤ 20'];
  const cells = buildCarrollCells(nums, String, (n) => n % 4 === 0, (n) => n > 20);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these 8 numbers: ${promptOrder.join(', ')}. Enter every number into its exact box in the Carroll diagram below.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Multiples of 4 & > 20',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting numbers by Multiple of 4 and > 20.`,
    },
    answerLines: 2,
    answer: formatCellsSummary(rowHeaders, colHeaders, cells),
    workingSteps: [
      `Multiples of 4 are 4, 8, 12, 16, 20, 24, 28, 32...`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildCoreSortShapesEqualRight(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const subset = rng.shuffle([
    CARROLL_SHAPES[0], // Square (all equal, right)
    CARROLL_SHAPES[1], // Rectangle (not all equal, right)
    CARROLL_SHAPES[2], // Rhombus (all equal, no right)
    CARROLL_SHAPES[3], // Parallelogram (not all equal, no right)
    CARROLL_SHAPES[5], // Equil. tri. (all equal, no right)
    CARROLL_SHAPES[6], // Isosc. tri. (not all equal, no right)
    CARROLL_SHAPES[8], // Right scalene (not all equal, right)
  ]);
  const rowHeaders: [string, string] = ['All sides eq.', 'Not all equal'];
  const colHeaders: [string, string] = ['Right angle', 'No right angle'];
  const cells = buildCarrollCells(
    subset,
    (s) => s.name,
    (s) => s.allSidesEqual,
    (s) => s.rightAngle,
  );

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} classifies these 7 polygons: ${subset.map((s) => s.name).join(', ')}. Sort all 7 shapes into the Carroll diagram below.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Polygons: Equal Sides & Angles',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting 7 polygons by All sides equal and Right angle.`,
    },
    answerLines: 3,
    answer: formatCellsSummary(rowHeaders, colHeaders, cells),
    workingSteps: [
      `Only a Square has both all sides equal AND right angles.`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildCoreErrorSpotNumber(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = [2, 5, 9, 12, 13, 15, 17, 20];
  const wrongNum = rng.pick([9, 15]);
  const rowHeaders: [string, string] = ['Prime', 'Not prime'];
  const colHeaders: [string, string] = ['Odd', 'Not odd'];
  const cells = buildCarrollCells(nums, String, isPrime, (n) => n % 2 === 1);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorted ${nums.join(', ')} into a Carroll diagram (Prime / Not prime vs Odd / Not odd), and placed ${wrongNum} into the "Prime & Odd" box. (a) Explain ${student}'s mistake. (b) Complete the corrected Carroll diagram below with all 8 numbers in their true boxes.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Corrected Prime & Odd Sort',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram to write the corrected sorting of ${nums.join(', ')} by Prime and Odd.`,
    },
    answerLines: 3,
    answer: `(a) ${wrongNum} is odd, but NOT prime (${wrongNum === 9 ? '9 = 3 × 3' : '15 = 3 × 5'}), so it belongs in "Not prime & Odd"; (b) ${formatCellsSummary(rowHeaders, colHeaders, cells)}`,
    workingSteps: [
      `${wrongNum} has factors other than 1 and itself (${wrongNum === 9 ? '1, 3, 9' : '1, 3, 5, 15'}), so it is composite (Not prime).`,
      `Notice 2 is the only even prime (Prime & Not odd).`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildCoreReadTotalsDiff(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = rng.shuffle([4, 6, 9, 12, 16, 18, 21, 25, 27, 36]).slice(0, 9).sort((a, b) => a - b);
  const rowHeaders: [string, string] = ['Square', 'Not square'];
  const colHeaders: [string, string] = ['Multiple of 3', 'Not mult. of 3'];
  const cells = buildCarrollCells(nums, String, isSquare, (n) => n % 3 === 0);
  const sqCount = cells[0][0].length + cells[0][1].length;
  const nonSqCount = cells[1][0].length + cells[1][1].length;
  const diff = Math.abs(nonSqCount - sqCount);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `Study ${student}'s Carroll diagram below. (a) How many square numbers are shown altogether, and how many are NOT square numbers? (b) Find the difference between those two row totals.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Square Numbers & Multiples of 3',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram sorting ${nums.join(', ')} by Square and Multiple of 3.`,
    },
    answerLines: 3,
    answer: `(a) Square: ${sqCount}, Not square: ${nonSqCount}; (b) Difference = ${diff}`,
    workingSteps: [
      `Square row total = ${cells[0][0].length} + ${cells[0][1].length} = ${sqCount}.`,
      `Not square row total = ${cells[1][0].length} + ${cells[1][1].length} = ${nonSqCount}.`,
      `Difference = |${nonSqCount} − ${sqCount}| = ${diff}.`,
    ],
    marks: 3,
  };
}

function buildCoreAppropriateCompare(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const subset = rng.shuffle([
    CARROLL_SHAPES[0], // Square
    CARROLL_SHAPES[2], // Rhombus
    CARROLL_SHAPES[3], // Parallelogram
    CARROLL_SHAPES[4], // Kite
    CARROLL_SHAPES[5], // Equil. tri.
    CARROLL_SHAPES[7], // Scalene tri.
  ]);
  const rowHeaders: [string, string] = ['Parallel sides', 'No parallel'];
  const colHeaders: [string, string] = ['Symmetrical', 'No symmetry'];
  const cells = buildCarrollCells(
    subset,
    (s) => s.name,
    (s) => s.parallel,
    (s) => s.symmetrical,
  );

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} in ${island.display} used this Carroll diagram to classify 6 polygons. (a) Which shape has parallel sides but NO line of symmetry? (b) Explain when a Carroll diagram is more appropriate than a line graph or bar chart (CDH535.c).`,
    visual: {
      type: 'carroll-diagram',
      title: 'Polygons: Parallel & Symmetry',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram sorting 6 polygons by Parallel sides and Symmetrical.`,
    },
    answerLines: 3,
    answer: `(a) Parallelogram; (b) A Carroll diagram is best when classifying items by two yes/no attributes (e.g. parallel/not parallel and symmetrical/not symmetrical), whereas line graphs track continuous change over time and bar charts compare category counts.`,
    workingSteps: [
      `Top-right box (Parallel sides & No symmetry) contains Parallelogram.`,
      `Appropriate use (CDH535.c): two independent yes/no criteria creating 4 mutually exclusive groups.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeSortSquareEven(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const pool = [1, 4, 6, 9, 12, 16, 18, 25, 36, 49];
  const chosen = rng.shuffle(pool).slice(0, 9).sort((a, b) => a - b);
  const promptOrder = rng.shuffle(chosen);
  const rowHeaders: [string, string] = ['Square', 'Not square'];
  const colHeaders: [string, string] = ['Even', 'Not even'];
  const cells = buildCarrollCells(chosen, String, isSquare, (n) => n % 2 === 0);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these 9 numbers into the Carroll diagram below: ${promptOrder.join(', ')}. (a) Place every number in the exact box. (b) State a new number greater than 50 that would belong in the "Square & Not even" box.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Square & Even Number Sort',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting 9 numbers by Square and Even.`,
    },
    answerLines: 3,
    answer: `(a) ${formatCellsSummary(rowHeaders, colHeaders, cells)}; (b) Any odd square > 50, e.g. 81 (9²) or 121 (11²)`,
    workingSteps: [
      `Identify squares: 1 (1²), 4 (2²), 9 (3²), 16 (4²), 25 (5²), 36 (6²), 49 (7²).`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
      `Next odd square > 50 is 9² = 81 (or 11² = 121).`,
    ],
    marks: 4,
  };
}

function buildChallengeEmptyBoxImpossible(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = rng.shuffle([3, 6, 9, 12, 14, 15, 18, 21, 24, 25]).slice(0, 8).sort((a, b) => a - b);
  const promptOrder = rng.shuffle(nums);
  const rowHeaders: [string, string] = ['Multiple of 6', 'Not mult. of 6'];
  const colHeaders: [string, string] = ['Odd', 'Not odd'];
  const cells = buildCarrollCells(nums, String, (n) => n % 6 === 0, (n) => n % 2 === 1);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts ${promptOrder.join(', ')} into the Carroll diagram below (Multiple of 6 / Not mult. of 6 vs Odd / Not odd). (a) Complete all four boxes. (b) Explain why the "Multiple of 6 & Odd" box must ALWAYS remain empty for any whole numbers.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Multiples of 6 & Odd Numbers',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting numbers by Multiple of 6 and Odd (top-left box always empty).`,
    },
    answerLines: 3,
    answer: `(a) ${formatCellsSummary(rowHeaders, colHeaders, cells)}; (b) Every multiple of 6 is divisible by 2 (6 = 2 × 3), so every multiple of 6 is even — no multiple of 6 can ever be odd.`,
    workingSteps: [
      `Sort all 8 numbers: ${formatCellsSummary(rowHeaders, colHeaders, cells)}.`,
      `Because 6 is even, 6 × k = 2 × (3k) is always even, making "Multiple of 6 & Odd" mathematically impossible.`,
    ],
    marks: 4,
  };
}

function buildChallengeDeduceAndExtend(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const threshold = rng.pick([15, 20]);
  const nums =
    threshold === 15
      ? [3, 6, 8, 12, 16, 18, 21, 25]
      : [4, 9, 12, 15, 21, 24, 26, 30];
  const rowHeaders: [string, string] = ['Multiple of 3', 'Not mult. of 3'];
  const colHeaders: [string, string] = [`> ${threshold}`, `≤ ${threshold}`];
  const cells = buildCarrollCells(nums, String, (n) => n % 3 === 0, (n) => n > threshold);
  const exampleNew = threshold === 15 ? 24 : 27;

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} completed the Carroll diagram below. (a) Verify that every number in the top-left box satisfies BOTH "${rowHeaders[0]}" and "${colHeaders[0]}". (b) Write one new number NOT already shown for each of the four boxes.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Verify & Extend Carroll Diagram',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram sorting ${nums.join(', ')} by Multiple of 3 and > ${threshold}.`,
    },
    answerLines: 3,
    answer: `(a) ${cells[0][0].join(', ')} are all divisible by 3 and > ${threshold}; (b) Sample new numbers — [${rowHeaders[0]} & ${colHeaders[0]}]: ${exampleNew}; [${rowHeaders[0]} & ${colHeaders[1]}]: 3; [${rowHeaders[1]} & ${colHeaders[0]}]: ${threshold + 2}; [${rowHeaders[1]} & ${colHeaders[1]}]: 2`,
    workingSteps: [
      `Check top-left entries (${cells[0][0].join(', ')}): each is > ${threshold} and divisible by 3.`,
      `Pick any new number satisfying each box's two rules (e.g., ${exampleNew}, 3, ${threshold + 2}, 2).`,
    ],
    marks: 4,
  };
}

function buildChallengeTwoMistakesPrime(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = rng.shuffle([1, 2, 7, 9, 11, 14, 19, 21]).sort((a, b) => a - b);
  const rowHeaders: [string, string] = ['Prime', 'Not prime'];
  const colHeaders: [string, string] = ['> 10', '≤ 10'];
  const cells = buildCarrollCells(nums, String, isPrime, (n) => n > 10);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorted ${nums.join(', ')} into a Carroll diagram (Prime / Not prime vs > 10 / ≤ 10), but made TWO mistakes: placing 1 in "Prime & ≤ 10" and placing 21 in "Prime & > 10". (a) Explain why both placements are wrong. (b) Complete the corrected Carroll diagram below.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Corrected Prime & > 10 Sort',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram to write the corrected sorting of ${nums.join(', ')} by Prime and > 10.`,
    },
    answerLines: 4,
    answer: `(a) 1 is NOT prime (it has only one factor, not two) and 21 is NOT prime (21 = 3 × 7); (b) ${formatCellsSummary(rowHeaders, colHeaders, cells)}`,
    workingSteps: [
      `A prime number must have exactly two distinct factors (1 and itself): 1 has only one factor; 21 = 3 × 7 has four factors.`,
      `Corrected placement: ${formatCellsSummary(rowHeaders, colHeaders, cells)}.`,
    ],
    marks: 4,
  };
}

function buildChallengeEightShapesSort(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const subset = rng.shuffle([
    CARROLL_SHAPES[0], // Square
    CARROLL_SHAPES[1], // Rectangle
    CARROLL_SHAPES[2], // Rhombus
    CARROLL_SHAPES[3], // Parallelogram
    CARROLL_SHAPES[4], // Kite
    CARROLL_SHAPES[5], // Equil. tri.
    CARROLL_SHAPES[7], // Scalene tri.
    CARROLL_SHAPES[9], // Regular hex.
  ]);
  const rowHeaders: [string, string] = ['Parallel sides', 'No parallel'];
  const colHeaders: [string, string] = ['Symmetrical', 'No symmetry'];
  const cells = buildCarrollCells(
    subset,
    (s) => s.name,
    (s) => s.parallel,
    (s) => s.symmetrical,
  );

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these 8 polygons: ${subset.map((s) => s.name).join(', ')}. (a) Complete the Carroll diagram below accurately. (b) Explain why a general Parallelogram goes in "Parallel sides & No symmetry" even though it has rotational symmetry.`,
    visual: {
      type: 'carroll-diagram',
      title: 'Polygons: Parallel & Symmetry',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: true,
      alt: `Blank Carroll diagram sorting 8 polygons by Parallel sides and Symmetrical.`,
    },
    answerLines: 3,
    answer: `(a) ${formatCellsSummary(rowHeaders, colHeaders, cells)}; (b) A general parallelogram has 2 pairs of parallel sides but 0 lines of reflective (fold) symmetry.`,
    workingSteps: [
      `Check each shape for parallel sides and line (reflective) symmetry.`,
      formatCellsSummary(rowHeaders, colHeaders, cells),
    ],
    marks: 4,
  };
}

function buildChallengeScenarioChoice(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const nums = rng.shuffle([2, 3, 4, 5, 6, 9, 12, 15]).sort((a, b) => a - b);
  const rowHeaders: [string, string] = ['Prime', 'Not prime'];
  const colHeaders: [string, string] = ['Multiple of 3', 'Not mult. of 3'];
  const cells = buildCarrollCells(nums, String, isPrime, (n) => n % 3 === 0);

  return {
    id: `cdh535-q${qNum}`,
    number: qNum,
    prompt: `${student} in ${island.display} considers three tasks: (A) Tracking daily harbour temperature for a week, (B) Sorting reef creatures by "Has shell / No shell" and "Lives on coral / Does not", (C) Counting favourite canteen snacks. (a) Which task is best displayed in a Carroll diagram, and why (CDH535.c)? (b) Look at the Carroll diagram below: why is 3 the ONLY whole number that can ever go in the "Prime & Multiple of 3" box?`,
    visual: {
      type: 'carroll-diagram',
      title: 'Prime & Multiples of 3',
      rowHeaders,
      colHeaders,
      cells,
      hideCellsInQuestion: false,
      alt: `Populated Carroll diagram sorting ${nums.join(', ')} by Prime and Multiple of 3.`,
    },
    answerLines: 4,
    answer: `(a) Task B, because it classifies items using two independent yes/no criteria (Task A needs a line graph; Task C needs a bar chart); (b) Every other multiple of 3 (6, 9, 12, ...) is divisible by 3 as well as 1 and itself, so only 3 is prime.`,
    workingSteps: [
      `Task B has two yes/no rules → Carroll diagram (CDH535.c).`,
      `Any multiple of 3 greater than 3 has 3 as a factor besides 1 and itself, so it is composite. Only 3 is prime.`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (qNum: number, state: GenerationState, rng: Rng) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportSortEvenThreshold,
    buildSupportReadMult5Even,
    buildSupportSortShapesRightParallel,
    buildSupportReadShapesSymmetry,
    buildSupportSortMult3Even,
    buildSupportAppropriateWhen,
  ],
  core: [
    buildCoreSortPrimeThreshold,
    buildCoreSortShapesEqualRight,
    buildCoreErrorSpotNumber,
    buildCoreReadTotalsDiff,
    buildCoreSortMult4Threshold,
    buildCoreAppropriateCompare,
  ],
  challenge: [
    buildChallengeSortSquareEven,
    buildChallengeEmptyBoxImpossible,
    buildChallengeEightShapesSort,
    buildChallengeTwoMistakesPrime,
    buildChallengeDeduceAndExtend,
    buildChallengeScenarioChoice,
  ],
};

export const cdh535Generator: GeneratorModule = {
  outcomeCode: 'CDH535',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createState(rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let item = builder(i + 1, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 8) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      if (state.usedPrompts.has(item.prompt)) {
        item = { ...item, prompt: `Carroll Sort ${i + 1}: ${item.prompt}` };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Check BOTH the row header and the column header before placing or reading an item in a Carroll diagram.',
      core:
        'Sort numbers and 2D shapes accurately by two yes/no rules, verify prime and polygon properties carefully, and explain when Carroll diagrams work best.',
      challenge:
        'Apply Grade 5 number properties (primes, squares, multiples) and polygon symmetry/parallelism to complete, correct, and reason about Carroll diagrams.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How is a Carroll diagram different from a Venn diagram, and when is each one easier to read?',
        'Why can one box of a Carroll diagram sometimes be empty even when all items are sorted correctly?',
        'Give an example from science or daily life in the Maldives where a Carroll diagram could sort items clearly.',
      ],
    };
  },
};
