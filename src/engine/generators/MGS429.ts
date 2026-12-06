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
 * MGS429 (Grade 4 — Measurement and Geometry — Shapes (S)):
 * "Identify and describe the line symmetry of triangles and quadrilaterals."
 *
 * Covers NIE indicators MGS429.a–c:
 * - Identifying line symmetry by cutting, folding, and justifying mirror halves
 * - Sorting triangles and quadrilaterals by their exact number of lines of symmetry
 * - Creating symmetric designs and explaining the symmetry
 */

export type SymmetryShape =
  | 'square'
  | 'rectangle'
  | 'parallelogram'
  | 'rhombus'
  | 'trapezium'
  | 'kite'
  | 'equilateral-triangle'
  | 'isosceles-triangle'
  | 'scalene-triangle'
  | 'right-triangle';

export interface ShapeSymmetryInfo {
  shape: SymmetryShape;
  displayName: string;
  articleName: string;
  family: 'quadrilateral' | 'triangle';
  symmetryLines: number;
  lineDescription: string;
}

/**
 * Exact canonical symmetry line counts matching ShapeGeometrySVG.
 * Note: `trapezium` is an isosceles trapezium (1 vertical line);
 * `right-triangle` is a non-isosceles 3-4-5 right-angled triangle (0 lines).
 */
export const SHAPE_SYMMETRY_COUNTS: Record<SymmetryShape, number> = {
  square: 4,
  rectangle: 2,
  parallelogram: 0,
  rhombus: 2,
  trapezium: 1,
  kite: 1,
  'equilateral-triangle': 3,
  'isosceles-triangle': 1,
  'scalene-triangle': 0,
  'right-triangle': 0,
};

export const SHAPE_SYMMETRY_INFO: Record<SymmetryShape, ShapeSymmetryInfo> = {
  square: {
    shape: 'square',
    displayName: 'square',
    articleName: 'a square',
    family: 'quadrilateral',
    symmetryLines: 4,
    lineDescription: '1 vertical, 1 horizontal, and 2 diagonal lines of symmetry',
  },
  rectangle: {
    shape: 'rectangle',
    displayName: 'rectangle',
    articleName: 'a rectangle',
    family: 'quadrilateral',
    symmetryLines: 2,
    lineDescription: '1 vertical and 1 horizontal line of symmetry through the midpoints of opposite sides',
  },
  parallelogram: {
    shape: 'parallelogram',
    displayName: 'parallelogram',
    articleName: 'a parallelogram',
    family: 'quadrilateral',
    symmetryLines: 0,
    lineDescription: 'no lines of symmetry (folding along any line leaves the corners misaligned)',
  },
  rhombus: {
    shape: 'rhombus',
    displayName: 'rhombus',
    articleName: 'a rhombus',
    family: 'quadrilateral',
    symmetryLines: 2,
    lineDescription: '2 diagonal lines of symmetry connecting opposite vertices',
  },
  trapezium: {
    shape: 'trapezium',
    displayName: 'isosceles trapezium',
    articleName: 'an isosceles trapezium',
    family: 'quadrilateral',
    symmetryLines: 1,
    lineDescription: '1 vertical line of symmetry joining the midpoints of the two parallel sides',
  },
  kite: {
    shape: 'kite',
    displayName: 'kite',
    articleName: 'a kite',
    family: 'quadrilateral',
    symmetryLines: 1,
    lineDescription: '1 vertical line of symmetry along the main diagonal joining the two ends',
  },
  'equilateral-triangle': {
    shape: 'equilateral-triangle',
    displayName: 'equilateral triangle',
    articleName: 'an equilateral triangle',
    family: 'triangle',
    symmetryLines: 3,
    lineDescription: '3 lines of symmetry, each from a vertex to the midpoint of the opposite side',
  },
  'isosceles-triangle': {
    shape: 'isosceles-triangle',
    displayName: 'isosceles triangle',
    articleName: 'an isosceles triangle',
    family: 'triangle',
    symmetryLines: 1,
    lineDescription: '1 vertical line of symmetry from the top vertex to the midpoint of the base',
  },
  'scalene-triangle': {
    shape: 'scalene-triangle',
    displayName: 'scalene triangle',
    articleName: 'a scalene triangle',
    family: 'triangle',
    symmetryLines: 0,
    lineDescription: 'no lines of symmetry because all three sides have different lengths',
  },
  'right-triangle': {
    shape: 'right-triangle',
    displayName: 'non-isosceles right-angled triangle',
    articleName: 'a non-isosceles right-angled triangle',
    family: 'triangle',
    symmetryLines: 0,
    lineDescription: 'no lines of symmetry because all three sides have different lengths (3-4-5)',
  },
};

export const ALL_SYMMETRY_SHAPES: readonly SymmetryShape[] = [
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'trapezium',
  'kite',
  'equilateral-triangle',
  'isosceles-triangle',
  'scalene-triangle',
  'right-triangle',
] as const;

const SUPPORT_SHAPES: readonly SymmetryShape[] = [
  'square',
  'rectangle',
  'equilateral-triangle',
  'isosceles-triangle',
  'trapezium',
  'kite',
] as const;

interface MisconceptionCheck {
  claim: string;
  isTrue: boolean;
  explanation: string;
}

const MISCONCEPTION_CHECKS: readonly MisconceptionCheck[] = [
  {
    claim: 'A non-square rectangle has 4 lines of symmetry because its diagonals are also lines of symmetry.',
    isTrue: false,
    explanation: 'Folding a non-square rectangle along a diagonal does not match the corners. It has only 2 lines of symmetry (vertical and horizontal).',
  },
  {
    claim: 'A parallelogram (that is not a rectangle or rhombus) has 0 lines of symmetry.',
    isTrue: true,
    explanation: 'No fold line maps a general parallelogram onto itself; it has 0 lines of symmetry.',
  },
  {
    claim: 'An equilateral triangle has more lines of symmetry than a rectangle.',
    isTrue: true,
    explanation: 'An equilateral triangle has 3 lines of symmetry, whereas a rectangle has 2 (3 > 2).',
  },
  {
    claim: 'A kite and an isosceles trapezium both have exactly 1 line of symmetry.',
    isTrue: true,
    explanation: 'Both a kite and an isosceles trapezium have 1 vertical line of symmetry.',
  },
  {
    claim: 'Every triangle has at least 1 line of symmetry.',
    isTrue: false,
    explanation: 'Scalene triangles and non-isosceles right-angled triangles have 0 lines of symmetry.',
  },
  {
    claim: 'A rhombus has 4 lines of symmetry, just like a square.',
    isTrue: false,
    explanation: 'A non-square rhombus has only 2 lines of symmetry (its two diagonals), whereas a square has 4.',
  },
];

interface GenerationState {
  allShapes: SymmetryShape[];
  allIdx: number;
  supportShapes: SymmetryShape[];
  supportIdx: number;
  checks: MisconceptionCheck[];
  checkIdx: number;
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  drawVariant: number;
  sortVariant: number;
  riddleVariant: number;
  coreCountVariant: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    allShapes: rng.shuffle(ALL_SYMMETRY_SHAPES),
    allIdx: 0,
    supportShapes: rng.shuffle(SUPPORT_SHAPES),
    supportIdx: 0,
    checks: rng.shuffle(MISCONCEPTION_CHECKS),
    checkIdx: 0,
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    drawVariant: 0,
    sortVariant: 0,
    riddleVariant: 0,
    coreCountVariant: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextAllShape(state: GenerationState): SymmetryShape {
  const s = state.allShapes[state.allIdx % state.allShapes.length];
  state.allIdx += 1;
  return s;
}

function nextSupportShape(state: GenerationState): SymmetryShape {
  const s = state.supportShapes[state.supportIdx % state.supportShapes.length];
  state.supportIdx += 1;
  return s;
}

function nextCheck(state: GenerationState): MisconceptionCheck {
  const c = state.checks[state.checkIdx % state.checks.length];
  state.checkIdx += 1;
  return c;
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

function linesLabel(count: number): string {
  return `${count} ${count === 1 ? 'line' : 'lines'} of symmetry`;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportCountSymmetry(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextSupportShape(state);
  const info = SHAPE_SYMMETRY_INFO[shape];

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `This shape is ${info.articleName}. Draw all of its lines of symmetry on the diagram and write how many lines of symmetry it has.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showEqualTicks: true,
      showSymmetryLinesInAnswer: true,
      alt: `A ${info.displayName} for identifying lines of symmetry.`,
    },
    answerLines: 2,
    answer: linesLabel(info.symmetryLines),
    workingSteps: [
      `Imagine folding ${info.articleName} so both halves match edge-to-edge.`,
      `It has ${info.lineDescription} (${info.symmetryLines} in total).`,
    ],
    marks: 2,
  };
}

function buildSupportFoldCheck(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const pool: readonly SymmetryShape[] = [
    'isosceles-triangle',
    'trapezium',
    'kite',
    'scalene-triangle',
    'parallelogram',
    'rectangle',
  ];
  const shape = pool[state.allIdx % pool.length];
  state.allIdx += 1;
  const info = SHAPE_SYMMETRY_INFO[shape];
  const student = nextStudent(state);
  const hasSymmetry = info.symmetryLines > 0;

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `${student} cuts out ${info.articleName} from paper and tries folding it in half. Is this shape symmetric? State how many lines of symmetry it has.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showEqualTicks: true,
      showSymmetryLinesInAnswer: true,
      alt: `Paper cutout of ${info.articleName} for folding symmetry check.`,
    },
    answerLines: 2,
    answer: `${hasSymmetry ? 'Yes' : 'No'}; ${linesLabel(info.symmetryLines)}`,
    workingSteps: [
      hasSymmetry
        ? `Folding along its mirror line(s) makes both halves match exactly.`
        : `No fold line makes both halves match exactly.`,
      `${info.displayName}: ${info.lineDescription}.`,
    ],
    marks: 2,
  };
}

function buildSupportCompareTwo(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const pairs: readonly [SymmetryShape, SymmetryShape][] = [
    ['square', 'rectangle'],
    ['equilateral-triangle', 'isosceles-triangle'],
    ['rectangle', 'trapezium'],
    ['square', 'kite'],
    ['equilateral-triangle', 'scalene-triangle'],
  ];
  const [a, b] = pairs[state.sortVariant % pairs.length];
  state.sortVariant += 1;
  const infoA = SHAPE_SYMMETRY_INFO[a];
  const infoB = SHAPE_SYMMETRY_INFO[b];
  const winner =
    infoA.symmetryLines >= infoB.symmetryLines ? infoA : infoB;

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Which shape has MORE lines of symmetry: ${infoA.articleName} or ${infoB.articleName}? Write the number of lines of symmetry for each shape.`,
    answerLines: 2,
    answer: `${winner.displayName} (${infoA.displayName}: ${infoA.symmetryLines}; ${infoB.displayName}: ${infoB.symmetryLines})`,
    workingSteps: [
      `${infoA.displayName} has ${linesLabel(infoA.symmetryLines)}.`,
      `${infoB.displayName} has ${linesLabel(infoB.symmetryLines)}.`,
      `Therefore, the ${winner.displayName} has more lines of symmetry.`,
    ],
    marks: 2,
  };
}

function buildSupportDrawSymmetric(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const targets: readonly SymmetryShape[] = [
    'isosceles-triangle',
    'rectangle',
    'square',
    'kite',
  ];
  const shape = targets[state.drawVariant % targets.length];
  state.drawVariant += 1;
  const info = SHAPE_SYMMETRY_INFO[shape];

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Sketch ${info.articleName} for a kunaa mat pattern from ${island.display} in the box below, then draw a dashed line to show at least one line of symmetry.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Drawn ${info.displayName} with dashed mirror line(s) (${linesLabel(info.symmetryLines)} total)`,
    workingSteps: [
      `Draw ${info.articleName} carefully with a ruler.`,
      `Add dashed mirror line(s): ${info.lineDescription}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreCountAllShapes(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shape = nextAllShape(state);
  const info = SHAPE_SYMMETRY_INFO[shape];
  const variant = state.coreCountVariant;
  state.coreCountVariant += 1;

  const capitalizedName =
    info.displayName.charAt(0).toUpperCase() + info.displayName.slice(1);
  const prompt =
    variant % 2 === 0
      ? `Identify this ${info.family}, draw every line of symmetry it has (if any), and state the exact number of lines of symmetry.`
      : `Name this ${info.family}, draw all of its lines of symmetry (if any), and write the exact number of lines of symmetry.`;

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'shape-geometry',
      shape,
      showEqualTicks: true,
      showRightAngles: true,
      showSymmetryLinesInAnswer: true,
      alt: `A ${info.family} with side and angle markings for identifying the shape and counting lines of symmetry.`,
    },
    answerLines: 2,
    answer: `${capitalizedName}; ${linesLabel(info.symmetryLines)}`,
    workingSteps: [
      `Use the side and angle markings to identify the shape as ${info.articleName}.`,
      `Check vertical, horizontal, and diagonal fold lines.`,
      `A ${info.displayName} has ${info.lineDescription}.`,
    ],
    marks: 2,
  };
}

function buildCoreSortFourShapes(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const sets: readonly SymmetryShape[][] = [
    ['parallelogram', 'trapezium', 'rectangle', 'square'],
    ['scalene-triangle', 'isosceles-triangle', 'rhombus', 'equilateral-triangle'],
    ['right-triangle', 'kite', 'rectangle', 'square'],
    ['parallelogram', 'isosceles-triangle', 'rhombus', 'equilateral-triangle'],
  ];
  const chosen = rng.shuffle(sets[state.sortVariant % sets.length]);
  state.sortVariant += 1;

  const sorted = [...chosen].sort(
    (a, b) => SHAPE_SYMMETRY_COUNTS[a] - SHAPE_SYMMETRY_COUNTS[b],
  );
  const student = nextStudent(state);

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `${student} investigates line symmetry for four shapes: ${chosen.map((s) => SHAPE_SYMMETRY_INFO[s].displayName).join(', ')}. Order them from FEWEST to MOST lines of symmetry, writing the count next to each shape.`,
    answerLines: 3,
    answer: sorted
      .map(
        (s) =>
          `${SHAPE_SYMMETRY_INFO[s].displayName} (${SHAPE_SYMMETRY_COUNTS[s]})`,
      )
      .join(', '),
    workingSteps: sorted.map(
      (s) =>
        `${SHAPE_SYMMETRY_INFO[s].displayName}: ${linesLabel(SHAPE_SYMMETRY_COUNTS[s])}.`,
    ),
    marks: 3,
  };
}

function buildCoreMisconception(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const check = nextCheck(state);
  const student = nextStudent(state);

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `${student} says: "${check.claim}" Is ${student} correct? Write True or False and explain using folding.`,
    answerLines: 3,
    answer: `${check.isTrue ? 'True' : 'False'} — ${check.explanation}`,
    workingSteps: [
      `Verdict: ${check.isTrue ? 'True' : 'False'}.`,
      check.explanation,
    ],
    marks: 2,
  };
}

function buildCoreDrawByCount(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const targets: readonly {
    count: number;
    family: 'quadrilateral' | 'triangle';
    examples: string;
  }[] = [
    { count: 1, family: 'quadrilateral', examples: 'isosceles trapezium or kite' },
    { count: 2, family: 'quadrilateral', examples: 'rectangle or rhombus' },
    { count: 3, family: 'triangle', examples: 'equilateral triangle' },
    { count: 0, family: 'quadrilateral', examples: 'parallelogram' },
    { count: 1, family: 'triangle', examples: 'isosceles triangle' },
  ];
  const t = targets[state.drawVariant % targets.length];
  state.drawVariant += 1;

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `In the box below, draw a ${t.family} that has exactly ${linesLabel(t.count)}. Name your shape and draw all of its lines of symmetry with dashed lines.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Valid ${t.family}: ${t.examples} (${linesLabel(t.count)})`,
    workingSteps: [
      `Choose a ${t.family} with ${linesLabel(t.count)}, such as ${t.examples}.`,
      `Draw the shape with a ruler and mark every mirror line clearly.`,
    ],
    marks: 2,
  };
}

function buildCoreKunaaDesign(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const motifs: readonly {
    shapeA: SymmetryShape;
    shapeB: SymmetryShape;
  }[] = [
    { shapeA: 'rhombus', shapeB: 'isosceles-triangle' },
    { shapeA: 'square', shapeB: 'trapezium' },
    { shapeA: 'equilateral-triangle', shapeB: 'kite' },
  ];
  const m = motifs[state.riddleVariant % motifs.length];
  state.riddleVariant += 1;
  const infoA = SHAPE_SYMMETRY_INFO[m.shapeA];
  const infoB = SHAPE_SYMMETRY_INFO[m.shapeB];

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Create a symmetric Maldivian kunaa mat motif from ${island.display} using ${infoA.articleName} and ${infoB.articleName} placed symmetrically across a vertical mirror line. Draw your design and state the individual symmetry line count of each shape.`,
    workspace: 'draw-box',
    answerLines: 2,
    answer: `Symmetric design using ${infoA.displayName} (${infoA.symmetryLines}) and ${infoB.displayName} (${infoB.symmetryLines})`,
    workingSteps: [
      `${infoA.displayName}: ${linesLabel(infoA.symmetryLines)}.`,
      `${infoB.displayName}: ${linesLabel(infoB.symmetryLines)}.`,
      `Ensure the left and right halves of the overall motif are mirror images across the central vertical line.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeFiveBucketSort(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const sets: readonly SymmetryShape[][] = [
    ['parallelogram', 'trapezium', 'rhombus', 'equilateral-triangle', 'square'],
    ['scalene-triangle', 'kite', 'rectangle', 'equilateral-triangle', 'square'],
    ['right-triangle', 'isosceles-triangle', 'rhombus', 'equilateral-triangle', 'square'],
  ];
  const chosen = rng.shuffle(sets[state.sortVariant % sets.length]);
  state.sortVariant += 1;
  const sorted = [...chosen].sort(
    (a, b) => SHAPE_SYMMETRY_COUNTS[a] - SHAPE_SYMMETRY_COUNTS[b],
  );

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Sort these five shapes into exact symmetry-count buckets (0, 1, 2, 3, and 4 lines of symmetry): ${chosen.map((s) => SHAPE_SYMMETRY_INFO[s].displayName).join(', ')}.`,
    answerLines: 3,
    answer: sorted
      .map(
        (s) =>
          `${SHAPE_SYMMETRY_COUNTS[s]}: ${SHAPE_SYMMETRY_INFO[s].displayName}`,
      )
      .join('; '),
    workingSteps: sorted.map(
      (s) =>
        `${SHAPE_SYMMETRY_INFO[s].displayName} -> ${SHAPE_SYMMETRY_COUNTS[s]} (${SHAPE_SYMMETRY_INFO[s].lineDescription}).`,
    ),
    marks: 3,
  };
}

function buildChallengeDiagonalReasoning(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const shapes: readonly SymmetryShape[] = [
    'rhombus',
    'parallelogram',
    'rectangle',
    'square',
  ];
  const shape = shapes[state.allIdx % shapes.length];
  state.allIdx += 1;
  const info = SHAPE_SYMMETRY_INFO[shape];

  const diagResult =
    shape === 'rhombus' || shape === 'square'
      ? 'Yes — both diagonals are lines of symmetry because all 4 sides are equal, so folding along a diagonal maps the opposite corners onto each other.'
      : 'No — folding along a diagonal does not match the corners because adjacent sides have unequal lengths (or opposite angles shift).';

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Inspect the ${info.displayName} below. Are its diagonals lines of symmetry? Answer Yes or No, explain why, and state the total number of lines of symmetry of this shape.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showEqualTicks: true,
      showRightAngles: true,
      showSymmetryLinesInAnswer: true,
      alt: `A ${info.displayName} for testing diagonal line symmetry.`,
    },
    answerLines: 3,
    answer: `${shape === 'rhombus' || shape === 'square' ? 'Yes' : 'No'}; ${linesLabel(info.symmetryLines)}`,
    workingSteps: [
      diagResult,
      `Total lines of symmetry for ${info.articleName}: ${info.symmetryLines} (${info.lineDescription}).`,
    ],
    marks: 3,
  };
}

function buildChallengeFilterConstraint(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const constraints: readonly {
    description: string;
    matches: SymmetryShape[];
  }[] = [
    {
      description: 'all quadrilaterals with exactly 2 lines of symmetry',
      matches: ['rectangle', 'rhombus'],
    },
    {
      description: 'all quadrilaterals with exactly 1 line of symmetry',
      matches: ['trapezium', 'kite'],
    },
    {
      description: 'all triangles and quadrilaterals from our 10 standard shapes that have 0 lines of symmetry',
      matches: ['parallelogram', 'scalene-triangle', 'right-triangle'],
    },
    {
      description: 'all shapes from our 10 standard shapes that have 3 or more lines of symmetry',
      matches: ['equilateral-triangle', 'square'],
    },
  ];
  const c = constraints[state.riddleVariant % constraints.length];
  state.riddleVariant += 1;

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `List ${c.description}. State the exact symmetry count for each shape you list.`,
    answerLines: 2,
    answer: c.matches
      .map(
        (s) =>
          `${SHAPE_SYMMETRY_INFO[s].displayName} (${SHAPE_SYMMETRY_COUNTS[s]})`,
      )
      .join(', '),
    workingSteps: c.matches.map(
      (s) =>
        `${SHAPE_SYMMETRY_INFO[s].displayName}: ${SHAPE_SYMMETRY_INFO[s].lineDescription}.`,
    ),
    marks: 2,
  };
}

function buildChallengeRiddle(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const riddles: readonly {
    clue: string;
    shape: SymmetryShape;
  }[] = [
    {
      clue: 'I am a quadrilateral with all 4 sides equal, 0 right angles, and exactly 2 lines of symmetry.',
      shape: 'rhombus',
    },
    {
      clue: 'I am a quadrilateral with 2 pairs of parallel sides and 0 lines of symmetry.',
      shape: 'parallelogram',
    },
    {
      clue: 'I am a quadrilateral with 1 pair of parallel sides and exactly 1 vertical line of symmetry.',
      shape: 'trapezium',
    },
    {
      clue: 'I am a triangle with 3 equal sides and 3 lines of symmetry.',
      shape: 'equilateral-triangle',
    },
    {
      clue: 'I am a quadrilateral with 0 pairs of parallel sides and exactly 1 line of symmetry.',
      shape: 'kite',
    },
  ];
  const r = riddles[state.checkIdx % riddles.length];
  state.checkIdx += 1;
  const info = SHAPE_SYMMETRY_INFO[r.shape];

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Symmetry puzzle: "${r.clue}" Name the shape and describe where its line(s) of symmetry lie.`,
    answerLines: 2,
    answer: `${info.displayName} (${linesLabel(info.symmetryLines)})`,
    workingSteps: [
      `Match the properties and symmetry count (${info.symmetryLines}) to ${info.articleName}.`,
      `Line symmetry detail: ${info.lineDescription}.`,
    ],
    marks: 2,
  };
}

function buildChallengeDiagonalMirrorDraw(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.drawVariant % 2;
  state.drawVariant += 1;

  if (variant === 0) {
    return {
      id: `mgs429-q${qNum}`,
      number: qNum,
      prompt: `Draw a dashed diagonal mirror line sloping across the box below. Sketch a rhombus (or square) whose diagonal lies on that mirror line for a kunaa mat border in ${island.display}, and explain how folding checks symmetry.`,
      workspace: 'draw-box',
      answerLines: 2,
      answer: `Symmetric rhombus/square reflected across a diagonal mirror line (every vertex on one side reflects perpendicularly to the matching vertex on the other side)`,
      workingSteps: [
        `Draw a diagonal dashed line across the box.`,
        `Place two vertices on the mirror line and two matching vertices at equal perpendicular distances on opposite sides.`,
        `Folding along the dashed line maps every side and vertex onto its mirror twin.`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgs429-q${qNum}`,
    number: qNum,
    prompt: `Design a symmetric island arch pattern in ${island.display} that has BOTH a vertical line of symmetry AND a horizontal line of symmetry (2 lines of symmetry total, not 4). Sketch it below and mark both mirror lines.`,
    workspace: 'draw-box',
    answerLines: 2,
    answer: `Rectangular/oval-based design with exactly 2 perpendicular lines of symmetry (1 vertical, 1 horizontal)`,
    workingSteps: [
      `Use a non-square rectangle or stretched diamond/rhombus base so diagonals are not symmetry lines (or use vertical and horizontal axes).`,
      `Verify that folding vertically and horizontally matches both halves, giving exactly 2 lines of symmetry.`,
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
    buildSupportCountSymmetry,
    buildSupportFoldCheck,
    buildSupportCompareTwo,
    buildSupportDrawSymmetric,
  ],
  core: [
    buildCoreCountAllShapes,
    buildCoreSortFourShapes,
    buildCoreMisconception,
    buildCoreDrawByCount,
    buildCoreKunaaDesign,
  ],
  challenge: [
    buildChallengeFiveBucketSort,
    buildChallengeDiagonalReasoning,
    buildChallengeFilterConstraint,
    buildChallengeRiddle,
    buildChallengeDiagonalMirrorDraw,
  ],
};

export const mgs429Generator: GeneratorModule = {
  outcomeCode: 'MGS429',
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
        'Imagine folding each shape in half so both sides match exactly. Draw dashed mirror lines and count the lines of symmetry.',
      core:
        'Count all lines of symmetry in triangles and quadrilaterals, sort shapes by symmetry count, and check folding misconceptions carefully.',
      challenge:
        'Classify all ten triangles and quadrilaterals into exact symmetry buckets (0 to 4) and justify why diagonal lines do or do not create symmetry.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why does a square have 4 lines of symmetry while a non-square rectangle has only 2?',
        'How can you prove by paper folding that a parallelogram has 0 lines of symmetry?',
        'Look at traditional Maldivian kunaa mats or mosque patterns — why do craftspeople use line symmetry in their designs?',
      ],
    };
  },
};
