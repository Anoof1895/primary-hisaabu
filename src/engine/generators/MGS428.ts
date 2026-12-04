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
 * MGS428 (Grade 4 — Measurement and Geometry — Shapes (S)):
 * "Compare and describe features of quadrilaterals and create models using different shapes."
 *
 * Covers NIE indicators MGS428.a–d:
 * - Identifying right angles in quadrilaterals
 * - Grouping parallelograms, rectangles, rhombuses, squares, trapeziums, and kites
 *   by parallel sides, adjacent sides, opposite sides, and right angles
 * - Creating, identifying, and extending geometric patterns
 * - Creating models using different types of shapes and explaining the process
 */

export type QuadrilateralShape =
  | 'square'
  | 'rectangle'
  | 'parallelogram'
  | 'rhombus'
  | 'trapezium'
  | 'kite';

export interface QuadrilateralProperties {
  shape: QuadrilateralShape;
  name: string;
  articleName: string;
  rightAngles: number;
  parallelPairs: number;
  allSidesEqual: boolean;
  oppositeSidesEqual: boolean;
  adjacentEqualPairs: boolean;
  summary: string;
}

export const QUADRILATERAL_PROPERTIES: Record<
  QuadrilateralShape,
  QuadrilateralProperties
> = {
  square: {
    shape: 'square',
    name: 'square',
    articleName: 'a square',
    rightAngles: 4,
    parallelPairs: 2,
    allSidesEqual: true,
    oppositeSidesEqual: true,
    adjacentEqualPairs: true,
    summary: '4 equal sides, 4 right angles, and 2 pairs of parallel sides',
  },
  rectangle: {
    shape: 'rectangle',
    name: 'rectangle',
    articleName: 'a rectangle',
    rightAngles: 4,
    parallelPairs: 2,
    allSidesEqual: false,
    oppositeSidesEqual: true,
    adjacentEqualPairs: false,
    summary: '2 pairs of equal opposite sides, 4 right angles, and 2 pairs of parallel sides',
  },
  parallelogram: {
    shape: 'parallelogram',
    name: 'parallelogram',
    articleName: 'a parallelogram',
    rightAngles: 0,
    parallelPairs: 2,
    allSidesEqual: false,
    oppositeSidesEqual: true,
    adjacentEqualPairs: false,
    summary: '2 pairs of equal opposite sides, 2 pairs of parallel sides, and 0 right angles',
  },
  rhombus: {
    shape: 'rhombus',
    name: 'rhombus',
    articleName: 'a rhombus',
    rightAngles: 0,
    parallelPairs: 2,
    allSidesEqual: true,
    oppositeSidesEqual: true,
    adjacentEqualPairs: true,
    summary: '4 equal sides, 2 pairs of parallel sides, and 0 right angles (in this slanted form)',
  },
  trapezium: {
    shape: 'trapezium',
    name: 'isosceles trapezium',
    articleName: 'an isosceles trapezium',
    rightAngles: 0,
    parallelPairs: 1,
    allSidesEqual: false,
    oppositeSidesEqual: false,
    adjacentEqualPairs: false,
    summary: 'exactly 1 pair of parallel sides, 1 pair of equal non-parallel sides, and 0 right angles',
  },
  kite: {
    shape: 'kite',
    name: 'kite',
    articleName: 'a kite',
    rightAngles: 0,
    parallelPairs: 0,
    allSidesEqual: false,
    oppositeSidesEqual: false,
    adjacentEqualPairs: true,
    summary: '2 pairs of equal adjacent sides, 0 pairs of parallel sides, and 0 right angles',
  },
};

export const ALL_QUADRILATERALS: readonly QuadrilateralShape[] = [
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'trapezium',
  'kite',
] as const;

const SUPPORT_SHAPES: readonly QuadrilateralShape[] = [
  'square',
  'rectangle',
  'parallelogram',
  'trapezium',
] as const;

interface GroupingRule {
  id: string;
  description: string;
  predicate: (p: QuadrilateralProperties) => boolean;
  explanation: string;
}

const GROUPING_RULES: readonly GroupingRule[] = [
  {
    id: 'right-angles',
    description: '4 right angles',
    predicate: (p) => p.rightAngles === 4,
    explanation: 'Squares and rectangles are the quadrilaterals with 4 right angles (90° corners).',
  },
  {
    id: 'two-parallel',
    description: '2 pairs of parallel sides',
    predicate: (p) => p.parallelPairs === 2,
    explanation: 'Squares, rectangles, parallelograms, and rhombuses all have 2 pairs of parallel sides.',
  },
  {
    id: 'all-equal',
    description: 'all 4 sides equal in length',
    predicate: (p) => p.allSidesEqual,
    explanation: 'Only squares and rhombuses have all 4 sides equal in length.',
  },
  {
    id: 'one-parallel',
    description: 'exactly 1 pair of parallel sides',
    predicate: (p) => p.parallelPairs === 1,
    explanation: 'A trapezium has exactly 1 pair of parallel sides.',
  },
  {
    id: 'zero-parallel',
    description: 'no parallel sides',
    predicate: (p) => p.parallelPairs === 0,
    explanation: 'A kite has 0 pairs of parallel sides (its equal sides are adjacent, not opposite).',
  },
  {
    id: 'adjacent-equal',
    description: '2 pairs of equal adjacent sides',
    predicate: (p) => p.adjacentEqualPairs,
    explanation: 'Kites, rhombuses, and squares have 2 pairs of equal adjacent sides.',
  },
];

interface ComparisonPair {
  a: QuadrilateralShape;
  b: QuadrilateralShape;
  similarity: string;
  difference: string;
}

const COMPARISON_PAIRS: readonly ComparisonPair[] = [
  {
    a: 'rectangle',
    b: 'parallelogram',
    similarity: 'Both have 2 pairs of parallel sides and 2 pairs of equal opposite sides.',
    difference: 'A rectangle has 4 right angles, whereas this parallelogram has 0 right angles.',
  },
  {
    a: 'square',
    b: 'rhombus',
    similarity: 'Both have 4 equal sides and 2 pairs of parallel sides.',
    difference: 'A square always has 4 right angles, whereas this rhombus has 0 right angles.',
  },
  {
    a: 'square',
    b: 'rectangle',
    similarity: 'Both have 4 right angles and 2 pairs of parallel sides.',
    difference: 'A square has all 4 sides equal, whereas a non-square rectangle only has opposite sides equal.',
  },
  {
    a: 'kite',
    b: 'rhombus',
    similarity: 'Both have 2 pairs of equal adjacent sides (and 4 sides in total).',
    difference: 'A rhombus has all 4 sides equal and 2 pairs of parallel sides, whereas a kite has 0 pairs of parallel sides.',
  },
  {
    a: 'trapezium',
    b: 'parallelogram',
    similarity: 'Both are 4-sided polygons (quadrilaterals) with at least 1 pair of parallel sides.',
    difference: 'A trapezium has exactly 1 pair of parallel sides, whereas a parallelogram has 2 pairs of parallel sides.',
  },
  {
    a: 'kite',
    b: 'trapezium',
    similarity: 'Both are quadrilaterals with 0 right angles (in these standard forms).',
    difference: 'An isosceles trapezium has 1 pair of parallel sides, whereas a kite has 0 pairs of parallel sides and 2 pairs of equal adjacent sides.',
  },
];

interface HierarchyStatement {
  statement: string;
  isTrue: boolean;
  reason: string;
}

const HIERARCHY_STATEMENTS: readonly HierarchyStatement[] = [
  {
    statement: 'Every square is also a rectangle.',
    isTrue: true,
    reason: 'A rectangle only requires 4 right angles and 2 pairs of equal opposite parallel sides; a square satisfies all of these.',
  },
  {
    statement: 'Every rectangle is also a square.',
    isTrue: false,
    reason: 'A square must have all 4 sides equal, whereas a rectangle can have a longer length than width.',
  },
  {
    statement: 'Every square is also a rhombus.',
    isTrue: true,
    reason: 'A rhombus is a quadrilateral with 4 equal sides (and 2 pairs of parallel sides), which every square has.',
  },
  {
    statement: 'Every rhombus is also a square.',
    isTrue: false,
    reason: 'A rhombus does not need to have 90° right angles, whereas a square must have 4 right angles.',
  },
  {
    statement: 'Every rectangle is also a parallelogram.',
    isTrue: true,
    reason: 'A parallelogram requires 2 pairs of parallel opposite sides, which every rectangle has.',
  },
  {
    statement: 'Every parallelogram is also a rectangle.',
    isTrue: false,
    reason: 'A parallelogram can have slanted acute and obtuse angles instead of 4 right angles.',
  },
  {
    statement: 'A standard kite always has 1 pair of parallel sides.',
    isTrue: false,
    reason: 'A standard kite has 0 pairs of parallel sides; it is defined by 2 pairs of equal adjacent sides.',
  },
  {
    statement: 'An isosceles trapezium has 2 pairs of parallel sides.',
    isTrue: false,
    reason: 'A trapezium has exactly 1 pair of parallel sides; its other two sides slope inward.',
  },
];

interface GenerationState {
  allShapes: QuadrilateralShape[];
  allShapeIdx: number;
  supportShapes: QuadrilateralShape[];
  supportShapeIdx: number;
  rules: GroupingRule[];
  ruleIdx: number;
  pairs: ComparisonPair[];
  pairIdx: number;
  statements: HierarchyStatement[];
  stmtIdx: number;
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  patternVariant: number;
  modelVariant: number;
  vennVariant: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    allShapes: rng.shuffle(ALL_QUADRILATERALS),
    allShapeIdx: 0,
    supportShapes: rng.shuffle(SUPPORT_SHAPES),
    supportShapeIdx: 0,
    rules: rng.shuffle(GROUPING_RULES),
    ruleIdx: 0,
    pairs: rng.shuffle(COMPARISON_PAIRS),
    pairIdx: 0,
    statements: rng.shuffle(HIERARCHY_STATEMENTS),
    stmtIdx: 0,
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    patternVariant: 0,
    modelVariant: 0,
    vennVariant: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextAllShape(state: GenerationState): QuadrilateralShape {
  const s = state.allShapes[state.allShapeIdx % state.allShapes.length];
  state.allShapeIdx += 1;
  return s;
}

function nextSupportShape(state: GenerationState): QuadrilateralShape {
  const s = state.supportShapes[state.supportShapeIdx % state.supportShapes.length];
  state.supportShapeIdx += 1;
  return s;
}

function nextRule(state: GenerationState): GroupingRule {
  const r = state.rules[state.ruleIdx % state.rules.length];
  state.ruleIdx += 1;
  return r;
}

function nextPair(state: GenerationState): ComparisonPair {
  const p = state.pairs[state.pairIdx % state.pairs.length];
  state.pairIdx += 1;
  return p;
}

function nextStatement(state: GenerationState): HierarchyStatement {
  const st = state.statements[state.stmtIdx % state.statements.length];
  state.stmtIdx += 1;
  return st;
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIdx % state.students.length];
  state.studentIdx += 1;
  return s;
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const i = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  return i;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportIdentifyRightAngles(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextSupportShape(state);
  const props = QUADRILATERAL_PROPERTIES[shape];
  const figLabel = String.fromCharCode(65 + ((qNum - 1) % 26));

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Look at Figure ${figLabel} below. Name the quadrilateral and state how many right angles (90° corners) it has.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showRightAngles: true,
      showEqualTicks: true,
      alt: `Figure ${figLabel}: a ${props.name} showing equal side ticks and any right-angle corner marks.`,
    },
    answerLines: 2,
    answer: `${props.name}; ${props.rightAngles} right angles`,
    workingSteps: [
      `Count the small square corner marks indicating 90° right angles: ${props.rightAngles}.`,
      `Check the side tick marks: ${props.summary}.`,
      `Therefore, Figure ${figLabel} is ${props.articleName}.`,
    ],
    marks: 2,
  };
}

function buildSupportParallelSides(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextAllShape(state);
  const props = QUADRILATERAL_PROPERTIES[shape];
  const figLabel = String.fromCharCode(65 + ((qNum - 1) % 26));

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Look at the parallel-arrow markings on Figure ${figLabel} below. How many pairs of parallel sides does it have, and what is the quadrilateral called?`,
    visual: {
      type: 'shape-geometry',
      shape,
      showParallelArrows: true,
      showRightAngles: true,
      alt: `Figure ${figLabel}: a ${props.name} with parallel arrow markings and right-angle marks where applicable.`,
    },
    answerLines: 2,
    answer: `${props.parallelPairs} ${props.parallelPairs === 1 ? 'pair' : 'pairs'} of parallel sides; ${props.name}`,
    workingSteps: [
      `Matching arrows show sides that stay the same distance apart (parallel): ${props.parallelPairs} ${props.parallelPairs === 1 ? 'pair' : 'pairs'}.`,
      `Key features: ${props.summary}.`,
    ],
    marks: 2,
  };
}

function buildSupportEqualSides(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextAllShape(state);
  const props = QUADRILATERAL_PROPERTIES[shape];
  const island = nextIsland(state);

  const sideDesc = props.allSidesEqual
    ? 'All 4 sides are equal in length'
    : props.oppositeSidesEqual
      ? 'Opposite sides are equal in length (2 pairs)'
      : props.adjacentEqualPairs
        ? '2 pairs of adjacent sides are equal in length'
        : 'Only 1 pair of slanted opposite sides is equal in length';

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `A Maldivian craft tile from ${island.display} is shaped like the quadrilateral below. Use the tick marks to describe its equal sides and name the quadrilateral.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showEqualTicks: true,
      showRightAngles: true,
      alt: `A ${props.name} craft tile showing equal side tick marks.`,
    },
    answerLines: 2,
    answer: `${props.name} (${sideDesc})`,
    workingSteps: [
      `Sides with the same number of tick marks are equal in length: ${sideDesc}.`,
      `Combined with its ${props.rightAngles} right angles, this shape is ${props.articleName}.`,
    ],
    marks: 2,
  };
}

function buildSupportPattern(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const student = nextStudent(state);
  const variant = state.patternVariant % 3;
  state.patternVariant += 1;

  if (variant === 0) {
    return {
      id: `mgs428-q${qNum}`,
      number: qNum,
      prompt: `${student} arranges woven kunaa mat tiles in a repeating pattern: square, rectangle, trapezium, square, rectangle, trapezium, ___, ___. Write the next two shapes and state the total number of sides in 5 quadrilaterals.`,
      answerLines: 2,
      answer: `square, rectangle; 20 sides`,
      workingSteps: [
        `The repeating unit has 3 shapes: square, rectangle, trapezium.`,
        `After trapezium, the next two shapes are square and rectangle.`,
        `Every quadrilateral has 4 sides, so 5 quadrilaterals have 5 × 4 = 20 sides.`,
      ],
      marks: 2,
    };
  }

  if (variant === 1) {
    return {
      id: `mgs428-q${qNum}`,
      number: qNum,
      prompt: `${student} counts the right angles in a row of squares: 1 square has 4 right angles, 2 squares have 8 right angles, 3 squares have 12 right angles. Complete the pattern for 4 squares and 5 squares.`,
      answerLines: 2,
      answer: `4 squares: 16 right angles; 5 squares: 20 right angles`,
      workingSteps: [
        `Rule: add 4 right angles for each new square (number of squares × 4).`,
        `4 × 4 = 16 right angles; 5 × 4 = 20 right angles.`,
      ],
      marks: 2,
    };
  }

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `${student} lines up lacquer-work tiles in the pattern: rhombus, kite, square, rhombus, kite, square, ___, ___. Write the next two tiles and name which tile in the repeating unit has 4 right angles.`,
    answerLines: 2,
    answer: `rhombus, kite; square`,
    workingSteps: [
      `The repeating unit is (rhombus, kite, square), so after square come rhombus and kite.`,
      `Only the square has 4 right angles.`,
    ],
    marks: 2,
  };
}

function buildSupportDrawModel(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const drawTargets: readonly QuadrilateralShape[] = ['square', 'rectangle', 'parallelogram', 'trapezium'];
  const shape = drawTargets[state.modelVariant % drawTargets.length];
  state.modelVariant += 1;
  const props = QUADRILATERAL_PROPERTIES[shape];

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Use a ruler to draw ${props.articleName} in the box below. Mark any right angles with small squares and parallel sides with matching arrows.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Drawn ${props.name} with ${props.summary}`,
    workingSteps: [
      `Draw 4 straight sides forming ${props.articleName}.`,
      `Verify features: ${props.summary}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreClassifyFull(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextAllShape(state);
  const props = QUADRILATERAL_PROPERTIES[shape];
  const figLabel = String.fromCharCode(65 + ((qNum - 1) % 26));

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Identify Quadrilateral ${figLabel} below. State: (a) its number of right angles, (b) its pairs of parallel sides, and (c) which sides are equal in length.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showRightAngles: true,
      showEqualTicks: true,
      showParallelArrows: true,
      alt: `Quadrilateral ${figLabel}: a ${props.name} showing right angles, equal side ticks, and parallel arrows.`,
    },
    answerLines: 3,
    answer: `${props.name}: (a) ${props.rightAngles} right angles; (b) ${props.parallelPairs} ${props.parallelPairs === 1 ? 'pair' : 'pairs'} of parallel sides; (c) ${props.allSidesEqual ? 'all 4 sides equal' : props.oppositeSidesEqual ? 'opposite sides equal' : props.adjacentEqualPairs ? '2 pairs of adjacent sides equal' : '1 pair of non-parallel sides equal'}`,
    workingSteps: [
      `Inspect the markings on Quadrilateral ${figLabel}: ${props.summary}.`,
      `This uniquely identifies the quadrilateral as ${props.articleName}.`,
    ],
    marks: 3,
  };
}

function buildCoreGroupByAttribute(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const rule = nextRule(state);
  const student = nextStudent(state);
  const list = rng.shuffle(ALL_QUADRILATERALS);
  const matches = list
    .filter((s) => rule.predicate(QUADRILATERAL_PROPERTIES[s]))
    .map((s) => QUADRILATERAL_PROPERTIES[s].name);

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `${student} is sorting these six quadrilaterals: ${list.map((s) => QUADRILATERAL_PROPERTIES[s].name).join(', ')}. List ALL shapes from this set that have ${rule.description}.`,
    answerLines: 2,
    answer: matches.join(', '),
    workingSteps: [
      rule.explanation,
      `Matching shapes: ${matches.join(', ')}.`,
    ],
    marks: 2,
  };
}

function buildCoreComparePair(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const pair = nextPair(state);
  const propA = QUADRILATERAL_PROPERTIES[pair.a];
  const propB = QUADRILATERAL_PROPERTIES[pair.b];

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Compare ${propA.articleName} and ${propB.articleName}. Write one geometric feature they share and one feature that makes them different.`,
    answerLines: 3,
    answer: `Similarity: ${pair.similarity} Difference: ${pair.difference}`,
    workingSteps: [
      `${propA.name}: ${propA.summary}.`,
      `${propB.name}: ${propB.summary}.`,
      `Similarity: ${pair.similarity}`,
      `Difference: ${pair.difference}`,
    ],
    marks: 2,
  };
}

function buildCoreRiddle(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextAllShape(state);
  const props = QUADRILATERAL_PROPERTIES[shape];
  const clues: Record<QuadrilateralShape, string> = {
    square: 'I have 4 right angles, 2 pairs of parallel sides, and all 4 of my sides are equal.',
    rectangle: 'I have 4 right angles and 2 pairs of parallel sides, and my opposite sides are equal, but my adjacent sides have different lengths.',
    parallelogram: 'I have 2 pairs of parallel opposite sides and 2 pairs of equal opposite sides, with 0 right angles and unequal adjacent sides.',
    rhombus: 'All 4 of my sides are equal and I have 2 pairs of parallel sides, but none of my corners are right angles.',
    trapezium: 'I am a quadrilateral with exactly 1 pair of parallel sides and 0 right angles.',
    kite: 'I have 2 pairs of equal adjacent sides, 0 pairs of parallel sides, and 0 right angles.',
  };

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Quadrilateral riddle: "${clues[shape]}" Which quadrilateral am I? Explain how the clues prove your answer.`,
    answerLines: 2,
    answer: `${props.name}`,
    workingSteps: [
      `Match the clues to quadrilateral properties: ${props.summary}.`,
      `Therefore, the mystery quadrilateral is ${props.articleName}.`,
    ],
    marks: 2,
  };
}

function buildCoreDesignModel(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const combos: readonly [QuadrilateralShape, QuadrilateralShape][] = [
    ['rhombus', 'trapezium'],
    ['square', 'kite'],
    ['rectangle', 'parallelogram'],
  ];
  const [s1, s2] = combos[state.modelVariant % combos.length];
  state.modelVariant += 1;
  const p1 = QUADRILATERAL_PROPERTIES[s1];
  const p2 = QUADRILATERAL_PROPERTIES[s2];

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Design a traditional Maldivian lacquer-work border for a craft exhibition in ${island.display} by combining ${p1.articleName} and ${p2.articleName}. Sketch your model below and state the total number of parallel-side pairs across both shapes.`,
    workspace: 'draw-box',
    answerLines: 2,
    answer: `Model combining ${p1.name} (${p1.parallelPairs} parallel pairs) and ${p2.name} (${p2.parallelPairs} parallel pairs); total = ${p1.parallelPairs + p2.parallelPairs} pairs of parallel sides`,
    workingSteps: [
      `${p1.name}: ${p1.parallelPairs} ${p1.parallelPairs === 1 ? 'pair' : 'pairs'} of parallel sides.`,
      `${p2.name}: ${p2.parallelPairs} ${p2.parallelPairs === 1 ? 'pair' : 'pairs'} of parallel sides.`,
      `Total parallel pairs = ${p1.parallelPairs} + ${p2.parallelPairs} = ${p1.parallelPairs + p2.parallelPairs}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeHierarchyTrueFalse(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const item = nextStatement(state);

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Decide whether this statement is TRUE or FALSE, and justify your answer using quadrilateral properties: "${item.statement}"`,
    answerLines: 3,
    answer: `${item.isTrue ? 'True' : 'False'} — ${item.reason}`,
    workingSteps: [
      `Verdict: ${item.isTrue ? 'True' : 'False'}.`,
      item.reason,
    ],
    marks: 2,
  };
}

function buildChallengeCombinedFilter(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const filters: readonly {
    prompt: string;
    answer: string;
    steps: string[];
  }[] = [
    {
      prompt:
        'From the six quadrilateral families (square, rectangle, parallelogram, rhombus, isosceles trapezium, kite), list every shape that has BOTH 2 pairs of parallel sides AND all 4 sides equal.',
      answer: 'square, rhombus',
      steps: [
        '2 pairs of parallel sides: square, rectangle, parallelogram, rhombus.',
        'All 4 sides equal: square, rhombus.',
        'Intersection: square and rhombus.',
      ],
    },
    {
      prompt:
        'From the six quadrilateral families (square, rectangle, parallelogram, rhombus, isosceles trapezium, kite), list every shape that has BOTH 0 right angles AND at least 1 pair of parallel sides.',
      answer: 'parallelogram, rhombus, isosceles trapezium',
      steps: [
        '0 right angles (standard forms): parallelogram, rhombus, isosceles trapezium, kite.',
        'At least 1 pair of parallel sides excludes the kite (0 pairs).',
        'Answer: parallelogram, rhombus, isosceles trapezium.',
      ],
    },
    {
      prompt:
        'From the six quadrilateral families (square, rectangle, parallelogram, rhombus, isosceles trapezium, kite), list every shape that has BOTH 2 pairs of equal adjacent sides AND 0 right angles.',
      answer: 'rhombus, kite',
      steps: [
        '2 pairs of equal adjacent sides: square, rhombus, kite.',
        '0 right angles excludes the square (4 right angles).',
        'Answer: rhombus and kite.',
      ],
    },
    {
      prompt:
        'From the six quadrilateral families (square, rectangle, parallelogram, rhombus, isosceles trapezium, kite), list every shape that has BOTH 2 pairs of equal opposite sides AND 4 right angles.',
      answer: 'square, rectangle',
      steps: [
        '4 right angles: square, rectangle.',
        'Both also have 2 pairs of equal opposite sides.',
        'Answer: square and rectangle.',
      ],
    },
  ];

  const chosen = filters[state.vennVariant % filters.length];
  state.vennVariant += 1;

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: chosen.prompt,
    answerLines: 2,
    answer: chosen.answer,
    workingSteps: chosen.steps,
    marks: 2,
  };
}

function buildChallengePartialCues(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const trickyShapes: readonly QuadrilateralShape[] = [
    'rhombus',
    'parallelogram',
    'trapezium',
    'kite',
  ];
  const shape = trickyShapes[state.allShapeIdx % trickyShapes.length];
  state.allShapeIdx += 1;
  const props = QUADRILATERAL_PROPERTIES[shape];
  const contrastMap: Record<QuadrilateralShape, string> = {
    rhombus: 'a square (which has 4 right angles)',
    parallelogram: 'a rectangle (which has 4 right angles)',
    trapezium: 'a parallelogram (which has 2 pairs of parallel sides)',
    kite: 'a rhombus (which has all 4 sides equal and 2 pairs of parallel sides)',
    square: 'a rhombus',
    rectangle: 'a parallelogram',
  };

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Examine the quadrilateral below carefully. Name the shape, list all its side and parallel-line properties, and explain clearly how it differs from ${contrastMap[shape]}.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showEqualTicks: true,
      showParallelArrows: true,
      alt: `A ${props.name} with equal side ticks and parallel arrows for classification.`,
    },
    answerLines: 3,
    answer: `${props.name} (${props.summary})`,
    workingSteps: [
      `Observe equal side ticks and parallel arrows: ${props.summary}.`,
      `Unlike ${contrastMap[shape]}, this figure is ${props.articleName}.`,
    ],
    marks: 3,
  };
}

function buildChallengeGrowingPattern(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.patternVariant % 3;
  state.patternVariant += 1;

  if (variant === 0) {
    // Joining squares edge-to-edge in a row: 1 sq = 4 outer edges, 2 sq = 6, 3 sq = 8 -> 2n + 2
    const n = 7;
    const outerEdges = 2 * n + 2;
    return {
      id: `mgs428-q${qNum}`,
      number: qNum,
      prompt: `A weaver in ${island.display} joins congruent square tiles edge-to-edge in a straight strip. 1 square has 4 outer edges, 2 squares have 6 outer edges, and 3 squares have 8 outer edges. State the pattern rule and calculate how many outer edges ${n} joined squares have.`,
      answerLines: 3,
      answer: `${outerEdges} outer edges (Rule: 2 × number of squares + 2, or add 2 each time)`,
      workingSteps: [
        `Sequence of outer edges: 4, 6, 8, 10, 12, 14, 16 (increases by 2 for each extra square).`,
        `Formula: 2 × ${n} + 2 = ${outerEdges} outer edges.`,
      ],
      marks: 3,
    };
  }

  if (variant === 1) {
    // Joining isosceles trapeziums alternating up/down: 1 trap = 4 outer edges, 2 = 6, 3 = 8 -> 2n + 2; ask for n=8
    const n = 8;
    const outerEdges = 2 * n + 2;
    return {
      id: `mgs428-q${qNum}`,
      number: qNum,
      prompt: `An artist in ${island.display} joins isosceles trapezium tiles side-by-side along their slanted edges to form a border. 1 tile has 4 outer sides, 2 tiles have 6 outer sides, and 3 tiles have 8 outer sides. Find the number of outer sides for ${n} tiles and explain the rule.`,
      answerLines: 3,
      answer: `${outerEdges} outer sides (Rule: add 2 outer sides per added tile, or 2n + 2)`,
      workingSteps: [
        `Each added trapezium covers 1 existing edge and adds 3 new outer edges: net change = +2.`,
        `For ${n} tiles: 4 + (${n - 1} × 2) = ${outerEdges} outer sides.`,
      ],
      marks: 3,
    };
  }

  // Right-angle count pattern in alternating square-rectangle-parallelogram strip
  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `A kunaa mat border in ${island.display} repeats the 3-shape block (square, rectangle, parallelogram). How many right angles are there in total across the first 4 complete blocks (12 shapes)? Explain your reasoning.`,
    answerLines: 3,
    answer: `32 right angles`,
    workingSteps: [
      `In 1 block: square (4) + rectangle (4) + parallelogram (0) = 8 right angles.`,
      `Across 4 complete blocks: 4 × 8 = 32 right angles.`,
    ],
    marks: 3,
  };
}

function buildChallengeCompositeModel(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const variant = state.modelVariant % 2;
  state.modelVariant += 1;

  if (variant === 0) {
    return {
      id: `mgs428-q${qNum}`,
      number: qNum,
      prompt: `Draw a composite shape model made from 3 different quadrilaterals so that the three shapes together contain exactly 4 right angles and a total of 5 pairs of parallel sides. Label each quadrilateral and verify your totals.`,
      workspace: 'draw-box',
      answerLines: 2,
      answer: `Valid example: rectangle (4 right angles, 2 parallel pairs) + parallelogram (0, 2) + isosceles trapezium (0, 1) — or square + rhombus + isosceles trapezium (4 right angles, 5 parallel pairs total)`,
      workingSteps: [
        `Choose 1 shape with 4 right angles (square or rectangle: 2 parallel pairs).`,
        `Choose 1 shape with 0 right angles and 2 parallel pairs (parallelogram or rhombus).`,
        `Choose isosceles trapezium (0 right angles, 1 parallel pair). Totals: 4 + 0 + 0 = 4 right angles; 2 + 2 + 1 = 5 parallel pairs.`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgs428-q${qNum}`,
    number: qNum,
    prompt: `Draw a composite shape model made from 3 different quadrilaterals so that NONE of the shapes have right angles, and the three shapes together have a total of 3 pairs of parallel sides. Label each shape and show the count.`,
    workspace: 'draw-box',
    answerLines: 2,
    answer: `Valid example: parallelogram (2 parallel pairs) + isosceles trapezium (1 parallel pair) + kite (0 parallel pairs) — or rhombus + isosceles trapezium + kite (0 right angles, 3 parallel pairs total)`,
    workingSteps: [
      `Exclude squares and rectangles (they have right angles).`,
      `Combine parallelogram or rhombus (2 parallel pairs) + isosceles trapezium (1 parallel pair) + kite (0 parallel pairs) = 3 parallel pairs.`,
    ],
    marks: 3,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportIdentifyRightAngles,
    buildSupportParallelSides,
    buildSupportEqualSides,
    buildSupportPattern,
    buildSupportDrawModel,
  ],
  core: [
    buildCoreClassifyFull,
    buildCoreGroupByAttribute,
    buildCoreComparePair,
    buildCoreRiddle,
    buildCoreDesignModel,
  ],
  challenge: [
    buildChallengeHierarchyTrueFalse,
    buildChallengeCombinedFilter,
    buildChallengePartialCues,
    buildChallengeGrowingPattern,
    buildChallengeCompositeModel,
  ],
};

export const mgs428Generator: GeneratorModule = {
  outcomeCode: 'MGS428',
  defaultLayout: 'two-column',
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
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Look closely at the corner squares (right angles), side tick marks (equal sides), and arrows (parallel sides) to name and describe each quadrilateral.',
      core:
        'Classify all six quadrilateral families using parallel sides, equal opposite or adjacent sides, and right angles. Show clear reasoning for comparisons and groupings.',
      challenge:
        'Test hierarchy statements carefully, combine multiple quadrilateral attributes, and justify your geometric pattern rules.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Explain why every square is both a rectangle and a rhombus, yet not every rhombus is a square.',
        'Which single attribute separates a kite from a parallelogram? Explain how you know.',
        'Where do you see quadrilaterals like rectangles, rhombuses, and trapeziums in Maldivian architecture or kunaa mats?',
      ],
    };
  },
};
