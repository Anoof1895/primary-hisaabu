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
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * MGS530 (Grade 5 — Measurement and Geometry — Shapes (S)):
 * "Identify, draw and describe the line and rotational symmetry of shapes,
 * create designs using symmetrical patterns using shapes."
 *
 * Covers NIE indicators MGS530.a–d:
 * - Drawing reflections and symmetrical shapes/designs
 * - Identifying exact lines of symmetry and order of rotational symmetry
 * - Sorting triangles and quadrilaterals by line & rotational symmetry
 * - Creating symmetrical fabric and architectural tile designs
 */

export type SymmetryShapeKind = Extract<
  QuestionVisual,
  { type: 'shape-geometry' }
>['shape'];

export interface ShapeSymmetryInfo {
  shape: SymmetryShapeKind;
  displayName: string;
  lineSymmetry: number;
  rotationalOrder: number;
  lineNote: string;
  rotationalNote: string;
}

/**
 * Exact mathematical line-symmetry counts and rotational-symmetry orders
 * for all 10 supported shapes in ShapeGeometrySVG.
 */
export const SHAPE_SYMMETRY_TABLE: Record<SymmetryShapeKind, ShapeSymmetryInfo> = {
  square: {
    shape: 'square',
    displayName: 'square',
    lineSymmetry: 4,
    rotationalOrder: 4,
    lineNote: '1 vertical, 1 horizontal, and 2 diagonal lines of symmetry (4 total).',
    rotationalNote: 'Matches itself every 90° (90°, 180°, 270°, 360°), so order 4.',
  },
  rectangle: {
    shape: 'rectangle',
    displayName: 'rectangle',
    lineSymmetry: 2,
    rotationalOrder: 2,
    lineNote: '1 vertical and 1 horizontal line of symmetry through opposite midpoints (2 total; diagonals are NOT lines of symmetry).',
    rotationalNote: 'Matches itself at 180° and 360°, so order 2.',
  },
  parallelogram: {
    shape: 'parallelogram',
    displayName: 'parallelogram',
    lineSymmetry: 0,
    rotationalOrder: 2,
    lineNote: '0 lines of symmetry — folding along any line does not make the two halves match.',
    rotationalNote: 'Matches itself after a half-turn (180°) and a full turn (360°), so order 2.',
  },
  rhombus: {
    shape: 'rhombus',
    displayName: 'rhombus',
    lineSymmetry: 2,
    rotationalOrder: 2,
    lineNote: '2 lines of symmetry along its two diagonals.',
    rotationalNote: 'Matches itself at 180° and 360°, so order 2.',
  },
  trapezium: {
    shape: 'trapezium',
    displayName: 'isosceles trapezium',
    lineSymmetry: 1,
    rotationalOrder: 1,
    lineNote: '1 vertical line of symmetry joining the midpoints of the two parallel sides.',
    rotationalNote: 'Only matches itself after a full 360° turn, so order 1.',
  },
  kite: {
    shape: 'kite',
    displayName: 'kite',
    lineSymmetry: 1,
    rotationalOrder: 1,
    lineNote: '1 line of symmetry along the main diagonal joining the top and bottom vertices.',
    rotationalNote: 'Only matches itself after a full 360° turn, so order 1.',
  },
  'equilateral-triangle': {
    shape: 'equilateral-triangle',
    displayName: 'equilateral triangle',
    lineSymmetry: 3,
    rotationalOrder: 3,
    lineNote: '3 lines of symmetry, each from a vertex to the midpoint of the opposite side.',
    rotationalNote: 'Matches itself every 120° (120°, 240°, 360°), so order 3.',
  },
  'isosceles-triangle': {
    shape: 'isosceles-triangle',
    displayName: 'isosceles triangle',
    lineSymmetry: 1,
    rotationalOrder: 1,
    lineNote: '1 vertical line of symmetry from the apex to the midpoint of the base.',
    rotationalNote: 'Only matches itself after a full 360° turn, so order 1.',
  },
  'scalene-triangle': {
    shape: 'scalene-triangle',
    displayName: 'scalene triangle',
    lineSymmetry: 0,
    rotationalOrder: 1,
    lineNote: '0 lines of symmetry because all three sides have different lengths.',
    rotationalNote: 'Only matches itself after a full 360° turn, so order 1.',
  },
  'right-triangle': {
    shape: 'right-triangle',
    displayName: 'right-angled triangle (non-isosceles)',
    lineSymmetry: 0,
    rotationalOrder: 1,
    lineNote: '0 lines of symmetry because its three sides (3-4-5 proportions) all have different lengths.',
    rotationalNote: 'Only matches itself after a full 360° turn, so order 1.',
  },
};

const ALL_SHAPES: readonly SymmetryShapeKind[] = [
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
];

const ROTATIONAL_SHAPES: readonly SymmetryShapeKind[] = [
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'equilateral-triangle',
];

const SUPPORT_LINE_SHAPES: readonly SymmetryShapeKind[] = [
  'square',
  'rectangle',
  'equilateral-triangle',
  'isosceles-triangle',
  'trapezium',
  'kite',
];

const FIGURE_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'] as const;

interface DrawDesignTask {
  prompt: string;
  answer: string;
  steps: string[];
}

const SUPPORT_DRAW_TASKS: readonly DrawDesignTask[] = [
  {
    prompt:
      'Draw a vertical mirror line down the center of the box. On the left side, draw half of an island mosque arch or diamond tile, then draw its exact reflection on the right side so the completed shape has 1 line of symmetry.',
    answer: 'Symmetrical reflected shape with 1 vertical line of symmetry',
    steps: [
      'Draw a straight dashed vertical mirror line through the center.',
      'Draw one half of your design touching the mirror line.',
      'Measure equal perpendicular distances across the mirror line to plot and join the reflected half.',
    ],
  },
  {
    prompt:
      'Draw a horizontal mirror line across the box and create a symmetrical Maldives sea-star or leaf pattern that matches when folded top-to-bottom (1 line of symmetry).',
    answer: 'Symmetrical reflected design with 1 horizontal line of symmetry',
    steps: [
      'Draw a dashed horizontal mirror line across the middle of the box.',
      'Sketch the top half of the motif and reflect every vertex an equal distance below the mirror line.',
    ],
  },
  {
    prompt:
      'Draw an isosceles triangle in the box and use a dashed line to mark its 1 line of symmetry from the top vertex to the midpoint of the base.',
    answer: 'Isosceles triangle with 1 vertical dashed line of symmetry',
    steps: [
      'Draw a horizontal base and mark its exact midpoint.',
      'Place the top vertex directly above the midpoint and connect to both ends of the base.',
      'Draw a dashed vertical line from the apex to the base midpoint.',
    ],
  },
];

const CORE_DRAW_TASKS: readonly DrawDesignTask[] = [
  {
    prompt:
      'Design a geometric floor tile inspired by Maldivian mosque tilework inside a rectangle. Draw BOTH its vertical and horizontal mirror lines so the tile has exactly 2 lines of symmetry and rotational symmetry of order 2.',
    answer: 'Rectangular tile motif with 2 lines of symmetry (vertical & horizontal) and rotational order 2',
    steps: [
      'Draw a rectangle with dashed vertical and horizontal center lines.',
      'Place identical corner motifs in all four quadrants reflected across both mirror lines.',
      'Verify that turning the tile 180° maps it onto itself (rotational order 2).',
    ],
  },
  {
    prompt:
      'Create a decorative fabric border pattern using repeating isosceles triangles and diamonds. Mark at least 2 lines of symmetry on your completed motif with dashed lines.',
    answer: 'Symmetrical fabric border pattern with dashed lines of symmetry marked',
    steps: [
      'Draw a central vertical axis and build a balanced left-right arrangement of triangles and diamonds.',
      'Reflect vertically as well if adding a second horizontal symmetry axis, and label each mirror line.',
    ],
  },
  {
    prompt:
      'Draw a square tile design that has 4 lines of symmetry and rotational symmetry of order 4. Draw all 4 dashed lines of symmetry on your tile.',
    answer: 'Square tile design with 4 lines of symmetry (vertical, horizontal, 2 diagonals) and rotational order 4',
    steps: [
      'Draw a square and mark its 4 dashed lines of symmetry (vertical, horizontal, and both diagonals).',
      'Repeat the same motif in all 8 triangular wedges so every 90° rotation and every fold matches.',
    ],
  },
];

const CHALLENGE_DRAW_TASKS: readonly DrawDesignTask[] = [
  {
    prompt:
      'Create a pinwheel or coral-wave tile design inside a square that has rotational symmetry of order 2 (matches at 180°) but 0 lines of symmetry. Explain why folding fails while a 180° turn succeeds.',
    answer: 'Rotational order 2 design with 0 lines of symmetry (e.g., S-curve or directional pinwheel blades)',
    steps: [
      'Draw a central point and add two curved or slanted blades pointing in opposite rotational directions.',
      'Check that a 180° rotation maps blade 1 onto blade 2 (order 2), while no mirror line produces an exact reflection (0 lines).',
    ],
  },
  {
    prompt:
      'Design a Maldivian geometric ceiling tile with rotational symmetry of order 4 AND 4 lines of symmetry. Label the center of rotation, draw all 4 mirror lines, and state the smallest rotation angle that maps the design onto itself.',
    answer: 'Order-4 symmetrical tile with 4 mirror lines; smallest rotation angle = 90°',
    steps: [
      'Draw a square with 4 dashed mirror lines meeting at the center of rotation.',
      'Reflect a base motif across all 4 axes so it repeats every 360° ÷ 4 = 90°.',
    ],
  },
  {
    prompt:
      'Design a triangular roof emblem with 3 lines of symmetry and rotational symmetry of order 3. Mark all 3 lines of symmetry and state the angle of each turn.',
    answer: 'Equilateral-triangle emblem with 3 lines of symmetry, rotational order 3, turn angle 120°',
    steps: [
      'Start with an equilateral triangle and draw its 3 lines of symmetry meeting at the center.',
      'Repeat an identical corner pattern at all 3 vertices; each matching rotation is 360° ÷ 3 = 120°.',
    ],
  },
];

interface RiddleItem {
  clues: string;
  answer: string;
  steps: string[];
}

const CHALLENGE_RIDDLES: readonly RiddleItem[] = [
  {
    clues:
      'I am a quadrilateral with 0 lines of symmetry, rotational symmetry of order 2, and 2 pairs of parallel sides.',
    answer: 'Parallelogram',
    steps: [
      '2 pairs of parallel sides narrows the shape to square, rectangle, rhombus, or parallelogram.',
      'Only a non-rectangular, non-rhombus parallelogram has 0 lines of symmetry and rotational order 2.',
    ],
  },
  {
    clues:
      'I am a quadrilateral with 2 lines of symmetry along my diagonals, rotational symmetry of order 2, and all 4 sides equal (no right angles).',
    answer: 'Rhombus',
    steps: [
      'All 4 sides equal with no right angles identifies a rhombus.',
      'A rhombus has 2 diagonal lines of symmetry and rotational order 2.',
    ],
  },
  {
    clues:
      'I am a quadrilateral with exactly 1 line of symmetry, rotational symmetry of order 1, and exactly 1 pair of parallel sides.',
    answer: 'Isosceles trapezium',
    steps: [
      'Exactly 1 pair of parallel sides defines a trapezium.',
      'Having 1 vertical line of symmetry and rotational order 1 confirms it is an isosceles trapezium.',
    ],
  },
  {
    clues:
      'I am a triangle with 3 lines of symmetry and rotational symmetry of order 3.',
    answer: 'Equilateral triangle',
    steps: [
      'A regular 3-sided polygon has 3 lines of symmetry and rotational order 3.',
      'This is an equilateral triangle (all sides equal, all angles 60°).',
    ],
  },
  {
    clues:
      'I am a quadrilateral with 1 line of symmetry, rotational symmetry of order 1, and 0 pairs of parallel sides.',
    answer: 'Kite',
    steps: [
      '0 pairs of parallel sides with 1 line of symmetry along its main diagonal identifies a kite.',
      'A kite only maps onto itself after a full 360° turn (rotational order 1).',
    ],
  },
];

interface MisconceptionItem {
  claim: (student: string) => string;
  answer: string;
  steps: string[];
}

const CHALLENGE_MISCONCEPTIONS: readonly MisconceptionItem[] = [
  {
    claim: (s) =>
      `${s} says: "A rectangle has 4 lines of symmetry because you can fold it along both diagonals." Is ${s} correct? Explain your reasoning.`,
    answer: `No — a non-square rectangle has only 2 lines of symmetry (vertical and horizontal). Folding along a diagonal does not line up the corners.`,
    steps: [
      'When you fold a non-square rectangle along a diagonal, the shorter side does not match the longer side.',
      'Therefore a rectangle has exactly 2 lines of symmetry and rotational symmetry of order 2.',
    ],
  },
  {
    claim: (s) =>
      `${s} says: "Because a parallelogram has rotational symmetry of order 2, it must also have 2 lines of symmetry." Is ${s} right? Justify your answer.`,
    answer: `No — a parallelogram has rotational symmetry of order 2 (180° turn), but 0 lines of symmetry.`,
    steps: [
      'Turning a parallelogram 180° maps opposite sides and opposite angles onto each other (order 2).',
      'Folding a parallelogram across any line causes its slanted corners to miss each other (0 lines of symmetry).',
    ],
  },
  {
    claim: (s) =>
      `${s} says: "Every triangle has at least 1 line of symmetry." Test ${s}'s claim using different types of triangles.`,
    answer: `False — a scalene triangle (and a non-isosceles right-angled triangle) has 0 lines of symmetry.`,
    steps: [
      'Equilateral triangles have 3 lines of symmetry and isosceles triangles have 1 line of symmetry.',
      'Scalene triangles have 3 unequal sides, so no fold produces matching halves (0 lines of symmetry).',
    ],
  },
];

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  allShapes: SymmetryShapeKind[];
  allShapeIdx: number;
  rotShapes: SymmetryShapeKind[];
  rotShapeIdx: number;
  supLineShapes: SymmetryShapeKind[];
  supLineIdx: number;
  supDraws: DrawDesignTask[];
  supDrawIdx: number;
  coreDraws: DrawDesignTask[];
  coreDrawIdx: number;
  chalDraws: DrawDesignTask[];
  chalDrawIdx: number;
  riddles: RiddleItem[];
  riddleIdx: number;
  misconceptions: MisconceptionItem[];
  misconceptionIdx: number;
  figureIdx: number;
  usedPrompts: Set<string>;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    allShapes: rng.shuffle(ALL_SHAPES),
    allShapeIdx: 0,
    rotShapes: rng.shuffle(ROTATIONAL_SHAPES),
    rotShapeIdx: 0,
    supLineShapes: rng.shuffle(SUPPORT_LINE_SHAPES),
    supLineIdx: 0,
    supDraws: rng.shuffle(SUPPORT_DRAW_TASKS),
    supDrawIdx: 0,
    coreDraws: rng.shuffle(CORE_DRAW_TASKS),
    coreDrawIdx: 0,
    chalDraws: rng.shuffle(CHALLENGE_DRAW_TASKS),
    chalDrawIdx: 0,
    riddles: rng.shuffle(CHALLENGE_RIDDLES),
    riddleIdx: 0,
    misconceptions: rng.shuffle(CHALLENGE_MISCONCEPTIONS),
    misconceptionIdx: 0,
    figureIdx: 0,
    usedPrompts: new Set<string>(),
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

function nextFigureLabel(state: GenerationState): string {
  const lbl = FIGURE_LABELS[state.figureIdx % FIGURE_LABELS.length];
  state.figureIdx += 1;
  return lbl;
}

function nextAllShape(state: GenerationState): ShapeSymmetryInfo {
  const key = state.allShapes[state.allShapeIdx % state.allShapes.length];
  state.allShapeIdx += 1;
  return SHAPE_SYMMETRY_TABLE[key];
}

function nextRotShape(state: GenerationState): ShapeSymmetryInfo {
  const key = state.rotShapes[state.rotShapeIdx % state.rotShapes.length];
  state.rotShapeIdx += 1;
  return SHAPE_SYMMETRY_TABLE[key];
}

function nextSupLineShape(state: GenerationState): ShapeSymmetryInfo {
  const key = state.supLineShapes[state.supLineIdx % state.supLineShapes.length];
  state.supLineIdx += 1;
  return SHAPE_SYMMETRY_TABLE[key];
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportLineSymmetry(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const info = nextSupLineShape(state);
  const fig = nextFigureLabel(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `Figure ${fig} shows a ${info.displayName}. Draw all lines of symmetry on the shape using dashed lines and write how many lines of symmetry it has.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} for identifying its ${info.lineSymmetry} line(s) of symmetry.`,
    },
    answerLines: 2,
    answer: `${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry (rotational order ${info.rotationalOrder})`,
    workingSteps: [info.lineNote, info.rotationalNote],
    marks: 2,
  };
}

function buildSupportRotationalBasic(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const info = nextRotShape(state);
  const fig = nextFigureLabel(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `Figure ${fig} shows a ${info.displayName}. When you turn it through one full 360° rotation around its center, how many times does it look exactly the same? State its order of rotational symmetry.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} with rotational symmetry of order ${info.rotationalOrder}.`,
    },
    answerLines: 2,
    answer: `Order ${info.rotationalOrder} (lines of symmetry: ${info.lineSymmetry})`,
    workingSteps: [info.rotationalNote, info.lineNote],
    marks: 2,
  };
}

function buildSupportBothSymmetries(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const info = nextAllShape(state);
  const fig = nextFigureLabel(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `Inspect the ${info.displayName} in Figure ${fig}. State (a) its number of lines of symmetry, and (b) its order of rotational symmetry.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} with ${info.lineSymmetry} line(s) of symmetry and rotational order ${info.rotationalOrder}.`,
    },
    answerLines: 2,
    answer: `(a) ${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry; (b) rotational order ${info.rotationalOrder}`,
    workingSteps: [info.lineNote, info.rotationalNote],
    marks: 2,
  };
}

function buildSupportSortTwoGroups(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const subset = rng.shuffle(ALL_SHAPES).slice(0, 4).map((s) => SHAPE_SYMMETRY_TABLE[s]);
  const withLine = subset.filter((i) => i.lineSymmetry >= 1).map((i) => i.displayName);
  const noLine = subset.filter((i) => i.lineSymmetry === 0).map((i) => i.displayName);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `${student} cuts out four shapes: ${subset.map((i) => i.displayName).join(', ')}. Sort them into two groups: shapes with at least 1 line of symmetry, and shapes with 0 lines of symmetry.`,
    answerLines: 3,
    answer: `At least 1 line: ${withLine.length > 0 ? withLine.join(', ') : 'none'} | 0 lines: ${noLine.length > 0 ? noLine.join(', ') : 'none'}`,
    workingSteps: subset.map(
      (i) => `${i.displayName}: ${i.lineSymmetry} ${i.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry.`,
    ),
    marks: 2,
  };
}

function buildSupportDrawReflection(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const task = state.supDraws[state.supDrawIdx % state.supDraws.length];
  state.supDrawIdx += 1;

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: task.prompt,
    workspace: 'draw-box',
    answerLines: 1,
    answer: task.answer,
    workingSteps: task.steps,
    marks: 2,
  };
}

function buildSupportFoldingCheck(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const info = nextAllShape(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `In an art lesson in ${island.display}, ${student} folds a paper ${info.displayName} to test its symmetry. How many different fold lines make the two halves match exactly, and what is its order of rotational symmetry?`,
    answerLines: 2,
    answer: `${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry; rotational order ${info.rotationalOrder}`,
    workingSteps: [info.lineNote, info.rotationalNote],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreLineAndRotational(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const info = nextAllShape(state);
  const fig = nextFigureLabel(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `For the ${info.displayName} in Figure ${fig}, draw any lines of symmetry using dashed lines. Then record BOTH its number of lines of symmetry and its order of rotational symmetry.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} showing symmetry properties (${info.lineSymmetry} lines, order ${info.rotationalOrder}).`,
    },
    answerLines: 2,
    answer: `${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry; rotational order ${info.rotationalOrder}`,
    workingSteps: [info.lineNote, info.rotationalNote],
    marks: 2,
  };
}

function buildCoreSortByLineSymmetry(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const chosen = rng.shuffle(ALL_SHAPES).slice(0, 5).map((s) => SHAPE_SYMMETRY_TABLE[s]);
  const sorted = [...chosen].sort((a, b) => a.lineSymmetry - b.lineSymmetry);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `${student} investigates these five shapes: ${chosen.map((i) => i.displayName).join(', ')}. Write the number of lines of symmetry for each shape and list them from fewest to most lines of symmetry.`,
    answerLines: 3,
    answer: sorted
      .map((i) => `${i.displayName} (${i.lineSymmetry})`)
      .join(', '),
    workingSteps: sorted.map(
      (i) => `${i.displayName}: ${i.lineSymmetry} ${i.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry.`,
    ),
    marks: 3,
  };
}

function buildCoreSortByRotationalOrder(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const chosen = rng.shuffle(ALL_SHAPES).slice(0, 5).map((s) => SHAPE_SYMMETRY_TABLE[s]);
  const sorted = [...chosen].sort((a, b) => a.rotationalOrder - b.rotationalOrder);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `A Grade 5 class in ${island.display} turns five cutout shapes around their centers: ${chosen.map((i) => i.displayName).join(', ')}. State the order of rotational symmetry for each and order them from lowest to highest order.`,
    answerLines: 3,
    answer: sorted
      .map((i) => `${i.displayName} (order ${i.rotationalOrder})`)
      .join(', '),
    workingSteps: sorted.map(
      (i) => `${i.displayName}: rotational order ${i.rotationalOrder}.`,
    ),
    marks: 3,
  };
}

function buildCoreParallelogramVsRhombus(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const useParallelogram = qNum % 2 === 1;
  const info = SHAPE_SYMMETRY_TABLE[useParallelogram ? 'parallelogram' : 'rhombus'];
  const fig = nextFigureLabel(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: useParallelogram
      ? `Figure ${fig} shows a parallelogram. State its number of lines of symmetry and its order of rotational symmetry, and explain why it still has rotational symmetry even with 0 lines of symmetry.`
      : `Figure ${fig} shows a rhombus. Draw its lines of symmetry, state its number of lines of symmetry, and state its order of rotational symmetry.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} for investigating line and rotational symmetry.`,
    },
    answerLines: 3,
    answer: `${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry; rotational order ${info.rotationalOrder}`,
    workingSteps: [info.lineNote, info.rotationalNote],
    marks: 2,
  };
}

function buildCoreDrawPattern(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const task = state.coreDraws[state.coreDrawIdx % state.coreDraws.length];
  state.coreDrawIdx += 1;

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: task.prompt,
    workspace: 'draw-box',
    answerLines: 1,
    answer: task.answer,
    workingSteps: task.steps,
    marks: 3,
  };
}

function buildCoreThreeShapeTable(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const trio = rng.shuffle(ALL_SHAPES).slice(0, 3).map((s) => SHAPE_SYMMETRY_TABLE[s]);
  const student = nextStudent(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `${student} is making a symmetry reference chart for three shapes: ${trio.map((i) => i.displayName).join(', ')}. Write both the number of lines of symmetry and the order of rotational symmetry for each shape.`,
    answerLines: 3,
    answer: trio
      .map(
        (i) =>
          `${i.displayName}: ${i.lineSymmetry} ${i.lineSymmetry === 1 ? 'line' : 'lines'}, order ${i.rotationalOrder}`,
      )
      .join('; '),
    workingSteps: trio.map(
      (i) =>
        `${i.displayName} — ${i.lineSymmetry} ${i.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry, rotational order ${i.rotationalOrder}.`,
    ),
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeRiddle(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const riddle = state.riddles[state.riddleIdx % state.riddles.length];
  state.riddleIdx += 1;

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `Shape Mystery: "${riddle.clues}" Identify the exact shape and justify your answer.`,
    answerLines: 2,
    answer: riddle.answer,
    workingSteps: riddle.steps,
    marks: 3,
  };
}

function buildChallengeRotationAngleVisual(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const info = nextRotShape(state);
  const fig = nextFigureLabel(state);
  const turnAngle = 360 / info.rotationalOrder;
  const allAngles = Array.from(
    { length: info.rotationalOrder },
    (_, i) => `${turnAngle * (i + 1)}°`,
  );

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `Figure ${fig} shows a ${info.displayName}. State (a) its number of lines of symmetry, (b) its order of rotational symmetry, and (c) the smallest angle of rotation (in degrees) that maps the shape onto itself.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} with ${info.lineSymmetry} line(s) of symmetry and rotational order ${info.rotationalOrder}.`,
    },
    answerLines: 3,
    answer: `(a) ${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'}; (b) order ${info.rotationalOrder}; (c) ${turnAngle}°`,
    workingSteps: [
      info.lineNote,
      info.rotationalNote,
      `Smallest matching turn = 360° ÷ ${info.rotationalOrder} = ${turnAngle}° (matches at ${allAngles.join(', ')}).`,
    ],
    marks: 3,
  };
}

function buildChallengeMatrixSort(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const pool = rng
    .shuffle([
      'square',
      'rectangle',
      'parallelogram',
      'rhombus',
      'trapezium',
      'kite',
      'equilateral-triangle',
      'isosceles-triangle',
      'scalene-triangle',
    ] as SymmetryShapeKind[])
    .slice(0, 5)
    .map((s) => SHAPE_SYMMETRY_TABLE[s]);

  const equal = pool
    .filter((i) => i.lineSymmetry === i.rotationalOrder)
    .map((i) => `${i.displayName} (${i.lineSymmetry})`);
  const diff = pool
    .filter((i) => i.lineSymmetry !== i.rotationalOrder)
    .map(
      (i) =>
        `${i.displayName} (${i.lineSymmetry} lines, order ${i.rotationalOrder})`,
    );

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these five shapes: ${pool.map((i) => i.displayName).join(', ')}. Separate them into: (A) shapes where lines of symmetry EQUAL rotational order, and (B) shapes where lines of symmetry DO NOT equal rotational order.`,
    answerLines: 3,
    answer: `(A) Equal: ${equal.length > 0 ? equal.join(', ') : 'none'} | (B) Not equal: ${diff.length > 0 ? diff.join(', ') : 'none'}`,
    workingSteps: pool.map(
      (i) =>
        `${i.displayName}: ${i.lineSymmetry} ${i.lineSymmetry === 1 ? 'line' : 'lines'} vs order ${i.rotationalOrder}.`,
    ),
    marks: 3,
  };
}

function buildChallengeDesignPattern(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const task = state.chalDraws[state.chalDrawIdx % state.chalDraws.length];
  state.chalDrawIdx += 1;

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: task.prompt,
    workspace: 'draw-box',
    answerLines: 1,
    answer: task.answer,
    workingSteps: task.steps,
    marks: 3,
  };
}

function buildChallengeMisconception(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const student = nextStudent(state);
  const item =
    state.misconceptions[state.misconceptionIdx % state.misconceptions.length];
  state.misconceptionIdx += 1;

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: item.claim(student),
    answerLines: 3,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 3,
  };
}

function buildChallengeAsymmetricVisual(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const info = nextAllShape(state);
  const fig = nextFigureLabel(state);

  return {
    id: `mgs530-q${qNum}`,
    number: qNum,
    prompt: `Examine the ${info.displayName} in Figure ${fig}. Determine its exact lines of symmetry and order of rotational symmetry, and explain how you can verify both by folding and turning.`,
    visual: {
      type: 'shape-geometry',
      shape: info.shape,
      showSymmetryLinesInAnswer: true,
      rotationalOrderInAnswer: info.rotationalOrder,
      alt: `${info.displayName} for verifying line symmetry (${info.lineSymmetry}) and rotational order (${info.rotationalOrder}).`,
    },
    answerLines: 3,
    answer: `${info.lineSymmetry} ${info.lineSymmetry === 1 ? 'line' : 'lines'} of symmetry; rotational order ${info.rotationalOrder}`,
    workingSteps: [info.lineNote, info.rotationalNote],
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
    buildSupportLineSymmetry,
    buildSupportRotationalBasic,
    buildSupportBothSymmetries,
    buildSupportSortTwoGroups,
    buildSupportDrawReflection,
    buildSupportFoldingCheck,
  ],
  core: [
    buildCoreLineAndRotational,
    buildCoreSortByLineSymmetry,
    buildCoreParallelogramVsRhombus,
    buildCoreSortByRotationalOrder,
    buildCoreDrawPattern,
    buildCoreThreeShapeTable,
  ],
  challenge: [
    buildChallengeRotationAngleVisual,
    buildChallengeRiddle,
    buildChallengeMatrixSort,
    buildChallengeMisconception,
    buildChallengeDesignPattern,
    buildChallengeAsymmetricVisual,
  ],
};

export const mgs530Generator: GeneratorModule = {
  outcomeCode: 'MGS530',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createGenerationState(rng);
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
        item = {
          ...item,
          prompt: `Task ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use dashed lines to mark lines of symmetry where a shape folds cleanly in half. Remember that rotational symmetry counts how many times a shape matches itself in one full 360° turn.',
      core:
        'Determine both the number of lines of symmetry and the order of rotational symmetry for each triangle and quadrilateral. Watch carefully for shapes like parallelograms that have rotational symmetry without line symmetry.',
      challenge:
        'Justify symmetry properties using folding, rotation angles (360° ÷ order), and geometric definitions, and create original symmetrical designs.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How is it possible for a parallelogram to have rotational symmetry of order 2 even though it has 0 lines of symmetry?',
        'What pattern do you notice between the number of sides, lines of symmetry, and rotational order of regular polygons (equilateral triangle, square)?',
        'Where do you see line symmetry and rotational symmetry in Maldivian mosque tilework, handicrafts, or nature?',
      ],
    };
  },
};
