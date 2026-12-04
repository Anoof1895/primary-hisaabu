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
 * MGS529 (Grade 5 — Measurement and Geometry — Shapes (S)):
 * "Compare, describe and draw different types of quadrilaterals and triangles
 * and solve the related problems."
 *
 * Covers NIE indicators MGS529.a–c:
 * - Grouping triangles (equilateral, isosceles, scalene, right-angled) and
 *   quadrilaterals (square, rectangle, parallelogram, rhombus, isosceles
 *   trapezium, kite) by side and angle properties
 * - Identifying and justifying interior angle sums (180° for triangles,
 *   360° for quadrilaterals) and finding unknown angles
 * - Drawing triangles and quadrilaterals to given measurements
 */

type ShapeKind = Extract<QuestionVisual, { type: 'shape-geometry' }>['shape'];

export function sumAngles(angles: readonly number[]): number {
  return angles.reduce((acc, v) => acc + v, 0);
}

export function isValidTriangleAngles(a: number, b: number, c: number): boolean {
  return a > 0 && b > 0 && c > 0 && a + b + c === 180;
}

export function isValidQuadAngles(
  a: number,
  b: number,
  c: number,
  d: number,
): boolean {
  return a > 0 && b > 0 && c > 0 && d > 0 && a + b + c + d === 360;
}

interface TriangleMeta {
  shape:
    | 'equilateral-triangle'
    | 'isosceles-triangle'
    | 'scalene-triangle'
    | 'right-triangle';
  name: string;
  property: string;
  sides: [string, string, string];
  showRightAngles?: boolean;
  showEqualTicks?: boolean;
}

const SUPPORT_TRIANGLES: readonly TriangleMeta[] = [
  {
    shape: 'equilateral-triangle',
    name: 'Equilateral triangle',
    property: 'All 3 sides are equal in length and all 3 angles are 60°.',
    sides: ['6 cm', '6 cm', '6 cm'],
    showEqualTicks: true,
  },
  {
    shape: 'isosceles-triangle',
    name: 'Isosceles triangle',
    property: 'Exactly 2 sides are equal in length and the 2 base angles are equal.',
    sides: ['5 cm', '7 cm', '7 cm'],
    showEqualTicks: true,
  },
  {
    shape: 'scalene-triangle',
    name: 'Scalene triangle',
    property: 'All 3 sides have different lengths and all 3 angles have different sizes.',
    sides: ['7 cm', '6 cm', '5 cm'],
    showEqualTicks: false,
  },
  {
    shape: 'right-triangle',
    name: 'Right-angled triangle',
    property: 'It has one right angle measuring exactly 90°.',
    sides: ['4 cm', '5 cm', '3 cm'],
    showRightAngles: true,
  },
];

interface QuadMeta {
  shape:
    | 'square'
    | 'rectangle'
    | 'parallelogram'
    | 'rhombus'
    | 'trapezium'
    | 'kite';
  name: string;
  property: string;
  showRightAngles?: boolean;
  showEqualTicks?: boolean;
  showParallelArrows?: boolean;
}

const SUPPORT_QUADS: readonly QuadMeta[] = [
  {
    shape: 'square',
    name: 'Square',
    property: '4 equal sides, 2 pairs of parallel sides, and 4 right angles (90°).',
    showRightAngles: true,
    showEqualTicks: true,
    showParallelArrows: true,
  },
  {
    shape: 'rectangle',
    name: 'Rectangle',
    property: 'Opposite sides are equal and parallel, with 4 right angles (90°).',
    showRightAngles: true,
    showEqualTicks: true,
    showParallelArrows: true,
  },
  {
    shape: 'parallelogram',
    name: 'Parallelogram',
    property: '2 pairs of opposite sides are parallel and equal; opposite angles are equal.',
    showEqualTicks: true,
    showParallelArrows: true,
  },
  {
    shape: 'rhombus',
    name: 'Rhombus',
    property: 'All 4 sides are equal, opposite sides are parallel, and opposite angles are equal.',
    showEqualTicks: true,
    showParallelArrows: true,
  },
  {
    shape: 'trapezium',
    name: 'Isosceles trapezium',
    property: 'Exactly 1 pair of parallel sides, and the two non-parallel sides are equal.',
    showEqualTicks: true,
    showParallelArrows: true,
  },
  {
    shape: 'kite',
    name: 'Kite',
    property: '2 pairs of equal adjacent sides and 1 pair of equal opposite angles.',
    showEqualTicks: true,
  },
];

interface GroupingPrompt {
  prompt: string;
  answer: string;
  steps: string[];
}

const SUPPORT_GROUPINGS: readonly GroupingPrompt[] = [
  {
    prompt:
      'From the shapes [square, rectangle, parallelogram, rhombus], list all quadrilaterals that always have four right angles (90°).',
    answer: 'Square and rectangle',
    steps: [
      'A square has 4 equal sides and 4 right angles (90°).',
      'A rectangle has equal opposite sides and 4 right angles (90°).',
      'A general parallelogram and rhombus have slanted angles that do not have to be 90°.',
    ],
  },
  {
    prompt:
      'From the shapes [square, rectangle, rhombus, kite], list the quadrilaterals that always have all four sides equal in length.',
    answer: 'Square and rhombus',
    steps: [
      'A square has 4 equal sides and 4 right angles.',
      'A rhombus has 4 equal sides with opposite angles equal.',
      'A rectangle and kite only have 2 pairs of equal sides.',
    ],
  },
  {
    prompt:
      'From the shapes [equilateral triangle, isosceles triangle, scalene triangle], which triangle has no equal sides and no equal angles?',
    answer: 'Scalene triangle',
    steps: [
      'Equilateral triangles have 3 equal sides and 3 equal angles (60°).',
      'Isosceles triangles have 2 equal sides and 2 equal base angles.',
      'Scalene triangles have all 3 sides and all 3 angles different.',
    ],
  },
  {
    prompt:
      'From the shapes [rectangle, parallelogram, isosceles trapezium, kite], which quadrilateral has exactly ONE pair of parallel sides?',
    answer: 'Isosceles trapezium',
    steps: [
      'Rectangles and parallelograms have 2 pairs of parallel sides.',
      'Kites have 0 pairs of parallel sides.',
      'An isosceles trapezium has exactly 1 pair of parallel sides.',
    ],
  },
];

interface DrawPrompt {
  prompt: string;
  answer: string;
  steps: string[];
}

const SUPPORT_DRAW_PROMPTS: readonly DrawPrompt[] = [
  {
    prompt:
      'Use a ruler to draw a right-angled triangle with perpendicular sides measuring 4 cm and 6 cm. Mark the 90° right angle with a corner square.',
    answer: 'Right-angled triangle with 4 cm and 6 cm legs meeting at 90°',
    steps: [
      'Draw a horizontal base of 6 cm using a ruler.',
      'At one end, draw a 4 cm vertical segment at 90°.',
      'Join the two open endpoints to form the hypotenuse and mark the 90° corner.',
    ],
  },
  {
    prompt:
      'Use a ruler to draw an isosceles triangle with a horizontal base of 4 cm and a height of 5 cm. Add equal-side tick marks to the two equal sides.',
    answer: 'Isosceles triangle with 4 cm base, 5 cm height, and 2 equal slanted sides',
    steps: [
      'Draw a horizontal base of 4 cm and mark its midpoint at 2 cm.',
      'Measure 5 cm straight up from the midpoint to place the top apex.',
      'Join the apex to both ends of the base and add equal tick marks to the two equal sides.',
    ],
  },
  {
    prompt:
      'Use a ruler to draw a rectangle with length 6 cm and width 3 cm. Mark all four right angles and label the side lengths.',
    answer: 'Rectangle 6 cm × 3 cm with 4 right angles',
    steps: [
      'Draw a 6 cm horizontal base.',
      'Draw 3 cm vertical sides at 90° from both ends of the base.',
      'Join the tops with a 6 cm segment and mark all four 90° corners.',
    ],
  },
  {
    prompt:
      'Use a ruler to draw a square with side length 4 cm. Mark equal-side ticks and all four 90° right angles.',
    answer: 'Square with all 4 sides = 4 cm and all 4 angles = 90°',
    steps: [
      'Draw a 4 cm horizontal base.',
      'Draw two 4 cm vertical sides at 90° from each endpoint and close the top with a 4 cm line.',
      'Add equal tick marks on all 4 sides and right-angle squares at the 4 corners.',
    ],
  },
];

interface ComparePair {
  shapeA: string;
  shapeB: string;
  similarity: string;
  difference: string;
}

const CORE_COMPARE_PAIRS: readonly ComparePair[] = [
  {
    shapeA: 'square',
    shapeB: 'rhombus',
    similarity: 'Both have 4 equal sides and 2 pairs of parallel sides.',
    difference: 'A square always has four 90° right angles, whereas a rhombus does not need right angles.',
  },
  {
    shapeA: 'rectangle',
    shapeB: 'parallelogram',
    similarity: 'Both have 2 pairs of equal, parallel opposite sides and interior angles summing to 360°.',
    difference: 'A rectangle always has four 90° right angles, whereas a parallelogram can have acute and obtuse angles.',
  },
  {
    shapeA: 'isosceles trapezium',
    shapeB: 'parallelogram',
    similarity: 'Both are quadrilaterals whose four interior angles add up to 360°.',
    difference: 'An isosceles trapezium has only 1 pair of parallel sides, whereas a parallelogram has 2 pairs of parallel sides.',
  },
  {
    shapeA: 'kite',
    shapeB: 'rhombus',
    similarity: 'Both are quadrilaterals with equal-length sides and angles summing to 360°.',
    difference: 'A rhombus has all 4 sides equal and 2 pairs of parallel sides; a kite has 2 pairs of adjacent equal sides and no parallel sides.',
  },
  {
    shapeA: 'equilateral triangle',
    shapeB: 'isosceles triangle',
    similarity: 'Both have equal sides, equal angles, and interior angles summing to 180°.',
    difference: 'An equilateral triangle has 3 equal sides (all angles 60°), while an isosceles triangle has 2 equal sides and 2 equal base angles.',
  },
];

const CORE_DRAW_PROMPTS: readonly DrawPrompt[] = [
  {
    prompt:
      'Use a ruler and protractor to draw a triangle with a 6 cm base, a 5 cm side, and an included angle of 60° between them. Label the measurements.',
    answer: 'Triangle with 6 cm base, 5 cm side, and 60° included angle',
    steps: [
      'Draw a 6 cm horizontal base AB with a ruler.',
      'Place the protractor at A, mark 60°, and draw a 5 cm side AC along the 60° ray.',
      'Join C to B to complete triangle ABC.',
    ],
  },
  {
    prompt:
      'Use a ruler and protractor to draw a parallelogram with a 6 cm base, a 4 cm slanted side, and a 65° bottom-left angle. Label all four interior angles.',
    answer: 'Parallelogram (6 cm × 4 cm) with angles 65°, 115°, 65°, 115°',
    steps: [
      'Draw a 6 cm horizontal base and measure 65° at the bottom-left vertex.',
      'Draw the 4 cm side along the 65° ray; the adjacent bottom-right angle is 180° − 65° = 115°.',
      'Complete the parallel top (6 cm) and right (4 cm) sides; angles are 65°, 115°, 65°, 115° (sum = 360°).',
    ],
  },
  {
    prompt:
      'Use a ruler and protractor to draw an equilateral triangle with side length 5 cm. Measure and label all three interior angles to verify their sum.',
    answer: 'Equilateral triangle with 5 cm sides and three 60° angles (sum = 180°)',
    steps: [
      'Draw a 5 cm horizontal base.',
      'Measure 60° from both ends of the base and draw two rays that meet at the top vertex.',
      'Check that all three sides measure 5 cm and 60° + 60° + 60° = 180°.',
    ],
  },
  {
    prompt:
      'Use a ruler and protractor to draw a right-angled triangle with a 5 cm horizontal base and a 40° angle at the bottom-right corner. Calculate and label the top angle.',
    answer: 'Right-angled triangle with angles 90°, 40°, and 50°',
    steps: [
      'Draw a 5 cm horizontal base AB.',
      'Draw a vertical ray at 90° from A and a ray at 40° from B until they intersect at C.',
      'Top angle = 180° − 90° − 40° = 50°.',
    ],
  },
];

const CHALLENGE_DRAW_PROMPTS: readonly DrawPrompt[] = [
  {
    prompt:
      'Draw an isosceles triangle with a 6 cm base and base angles of 55° each using a ruler and protractor. Calculate the apex angle before measuring to check your drawing.',
    answer: 'Isosceles triangle with 6 cm base, base angles 55° and 55°, apex angle 70°',
    steps: [
      'Sum of the two base angles = 55° + 55° = 110°.',
      'Apex angle = 180° − 110° = 70°.',
      'Draw the 6 cm base, measure 55° inward from each endpoint, and extend rays to meet at 70°.',
    ],
  },
  {
    prompt:
      'Draw a rhombus with side length 5 cm and an acute angle of 70° using a ruler and protractor. Calculate and label all four interior angles.',
    answer: 'Rhombus (5 cm sides) with interior angles 70°, 110°, 70°, 110°',
    steps: [
      'Opposite angles in a rhombus are equal, and adjacent angles add to 180°: 180° − 70° = 110°.',
      'Draw a 5 cm base, measure 70° at the left end and 110° at the right end, marking 5 cm sides.',
      'Join the top endpoints with a 5 cm line; check 70° + 110° + 70° + 110° = 360°.',
    ],
  },
  {
    prompt:
      'Draw an isosceles trapezium with a 7 cm bottom base, equal base angles of 65°, and slanted sides of 4 cm. Calculate and label the two top interior angles.',
    answer: 'Isosceles trapezium with angles 65°, 65°, 115°, 115°',
    steps: [
      'Co-interior angles between the parallel top and bottom bases add to 180°: 180° − 65° = 115°.',
      'Draw the 7 cm base, measure 65° inward at both ends, and draw 4 cm slanted sides.',
      'Connect the top endpoints horizontally; check 65° + 65° + 115° + 115° = 360°.',
    ],
  },
  {
    prompt:
      'Draw a right-angled isosceles triangle whose two equal perpendicular sides each measure 5 cm. Calculate and label all three interior angles.',
    answer: 'Right-angled isosceles triangle with angles 90°, 45°, 45°',
    steps: [
      'The remaining two equal angles sum to 180° − 90° = 90°.',
      'Each acute angle = 90° ÷ 2 = 45°.',
      'Draw two 5 cm sides meeting at 90° and join the endpoints; label 90°, 45°, 45°.',
    ],
  },
];

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  supportTriangles: TriangleMeta[];
  supportTriIdx: number;
  supportQuads: QuadMeta[];
  supportQuadIdx: number;
  supportGroupings: GroupingPrompt[];
  supportGroupIdx: number;
  supportDraws: DrawPrompt[];
  supportDrawIdx: number;
  coreCompares: ComparePair[];
  coreCompareIdx: number;
  coreDraws: DrawPrompt[];
  coreDrawIdx: number;
  challengeDraws: DrawPrompt[];
  challengeDrawIdx: number;
  usedAngleKeys: Set<string>;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    supportTriangles: rng.shuffle(SUPPORT_TRIANGLES),
    supportTriIdx: 0,
    supportQuads: rng.shuffle(SUPPORT_QUADS),
    supportQuadIdx: 0,
    supportGroupings: rng.shuffle(SUPPORT_GROUPINGS),
    supportGroupIdx: 0,
    supportDraws: rng.shuffle(SUPPORT_DRAW_PROMPTS),
    supportDrawIdx: 0,
    coreCompares: rng.shuffle(CORE_COMPARE_PAIRS),
    coreCompareIdx: 0,
    coreDraws: rng.shuffle(CORE_DRAW_PROMPTS),
    coreDrawIdx: 0,
    challengeDraws: rng.shuffle(CHALLENGE_DRAW_PROMPTS),
    challengeDrawIdx: 0,
    usedAngleKeys: new Set<string>(),
    usedPrompts: new Set<string>(),
    variantCounter: 0,
  };
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIndex % state.students.length];
  state.studentIndex += 1;
  return s;
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIndex % state.islands.length];
  state.islandIndex += 1;
  return isl;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportClassifyTriangle(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const meta =
    state.supportTriangles[state.supportTriIdx % state.supportTriangles.length];
  state.supportTriIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `Classify the triangle shown below (equilateral, isosceles, scalene, or right-angled) and write one key property of its sides or angles.`,
    visual: {
      type: 'shape-geometry',
      shape: meta.shape,
      showEqualTicks: meta.showEqualTicks,
      showRightAngles: meta.showRightAngles,
      sideLabels: [...meta.sides],
      alt: `${meta.name} with side lengths ${meta.sides.join(', ')}.`,
    },
    answerLines: 2,
    answer: `${meta.name} — ${meta.property}`,
    workingSteps: [
      `Observe the side markings and corner symbols on the diagram.`,
      meta.property,
    ],
    marks: 2,
  };
}

function buildSupportClassifyQuad(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const meta = state.supportQuads[state.supportQuadIdx % state.supportQuads.length];
  state.supportQuadIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `Name the quadrilateral shown below and describe one property of its sides or angles.`,
    visual: {
      type: 'shape-geometry',
      shape: meta.shape,
      showEqualTicks: meta.showEqualTicks,
      showParallelArrows: meta.showParallelArrows,
      showRightAngles: meta.showRightAngles,
      alt: `${meta.name} with geometric side and angle markings.`,
    },
    answerLines: 2,
    answer: `${meta.name} — ${meta.property}`,
    workingSteps: [
      `Count the equal-side tick marks, parallel arrows, and right-angle corners.`,
      meta.property,
    ],
    marks: 2,
  };
}

function buildSupportTriangleAngleSum(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  // Friendly multiples of 5/10 for scalene triangle summing to 180°
  const candidates: [number, number, number][] = [
    [50, 60, 70],
    [40, 65, 75],
    [45, 55, 80],
    [35, 65, 80],
    [50, 45, 85],
    [40, 50, 90],
    [55, 60, 65],
    [30, 70, 80],
  ];
  const fresh = candidates.filter(
    (t) => !state.usedAngleKeys.has(`sup-tri-${t.join('-')}`),
  );
  const [a, b, c] = rng.pick(fresh.length > 0 ? fresh : candidates);
  state.usedAngleKeys.add(`sup-tri-${a}-${b}-${c}`);

  const hiddenIdx = rng.pick([0, 1, 2]);
  const angles = [a, b, c];
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `The interior angles of a triangle always add up to 180°. Find the missing angle marked ? in the triangle below.`,
    visual: {
      type: 'shape-geometry',
      shape: 'scalene-triangle',
      angleLabels: angles.map((deg, idx) => ({
        label: `${deg}°`,
        hiddenInQuestion: idx === hiddenIdx,
      })),
      alt: `Triangle with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
    },
    answerLines: 2,
    answer: `${unknown}°`,
    workingSteps: [
      `Add the two known angles: ${known[0]}° + ${known[1]}° = ${known[0] + known[1]}°.`,
      `Subtract from 180°: 180° − ${known[0] + known[1]}° = ${unknown}°.`,
    ],
    marks: 2,
  };
}

function buildSupportRightTriangleAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const acutePool = [25, 30, 35, 40, 45, 50, 55, 60, 65];
  const fresh = acutePool.filter((a) => !state.usedAngleKeys.has(`sup-rt-${a}`));
  const a1 = rng.pick(fresh.length > 0 ? fresh : acutePool);
  state.usedAngleKeys.add(`sup-rt-${a1}`);
  const a2 = 90 - a1;
  // Vertex 0 is bottom-left 90°, vertex 1 is bottom-right, vertex 2 is top
  const hideTop = rng.bool(0.5);
  const angles = [90, a1, a2];
  const hiddenIdx = hideTop ? 2 : 1;
  const knownAcute = hideTop ? a1 : a2;
  const unknownAcute = hideTop ? a2 : a1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `Find the missing angle marked ? in this right-angled triangle.`,
    visual: {
      type: 'shape-geometry',
      shape: 'right-triangle',
      showRightAngles: true,
      angleLabels: angles.map((deg, idx) => ({
        label: `${deg}°`,
        hiddenInQuestion: idx === hiddenIdx,
      })),
      alt: `Right-angled triangle with angles 90°, ${a1}°, and ${a2}° with one acute angle hidden.`,
    },
    answerLines: 2,
    answer: `${unknownAcute}°`,
    workingSteps: [
      `A right angle measures 90°. Sum of known angles = 90° + ${knownAcute}° = ${90 + knownAcute}°.`,
      `Missing angle = 180° − ${90 + knownAcute}° = ${unknownAcute}°.`,
    ],
    marks: 2,
  };
}

function buildSupportGrouping(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const item =
    state.supportGroupings[state.supportGroupIdx % state.supportGroupings.length];
  state.supportGroupIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    answerLines: 2,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 2,
  };
}

function buildSupportDraw(qNum: number, state: GenerationState): QuestionItem {
  const item =
    state.supportDraws[state.supportDrawIdx % state.supportDraws.length];
  state.supportDrawIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    workspace: 'draw-box',
    answerLines: 1,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreTriangleUnknown(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const candidates: [number, number, number][] = [
    [38, 67, 75],
    [42, 59, 79],
    [34, 68, 78],
    [47, 58, 75],
    [29, 64, 87],
    [52, 61, 67],
    [36, 49, 95],
    [44, 53, 83],
  ];
  const fresh = candidates.filter(
    (t) => !state.usedAngleKeys.has(`core-tri-${t.join('-')}`),
  );
  const [a, b, c] = rng.pick(fresh.length > 0 ? fresh : candidates);
  state.usedAngleKeys.add(`core-tri-${a}-${b}-${c}`);

  const hiddenIdx = rng.pick([0, 1, 2]);
  const angles = [a, b, c];
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `Calculate the unknown interior angle marked ? in the scalene triangle below. Show your working.`,
    visual: {
      type: 'shape-geometry',
      shape: 'scalene-triangle',
      angleLabels: angles.map((deg, idx) => ({
        label: `${deg}°`,
        hiddenInQuestion: idx === hiddenIdx,
      })),
      alt: `Scalene triangle with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
    },
    answerLines: 2,
    answer: `${unknown}°`,
    workingSteps: [
      `Interior angles in a triangle sum to 180°.`,
      `${known[0]}° + ${known[1]}° = ${known[0] + known[1]}°.`,
      `Missing angle = 180° − ${known[0] + known[1]}° = ${unknown}°.`,
    ],
    marks: 2,
  };
}

function buildCoreQuadUnknown(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;

  let shape: ShapeKind;
  let shapeLabel: string;
  let angles: [number, number, number, number];
  let showParallelArrows = false;
  let showEqualTicks = false;

  if (variant === 0) {
    // Isosceles trapezium: [acute, acute, obtuse, obtuse]
    const basePool = [58, 62, 65, 68, 72, 74];
    const fresh = basePool.filter((b) => !state.usedAngleKeys.has(`core-trap-${b}`));
    const base = rng.pick(fresh.length > 0 ? fresh : basePool);
    state.usedAngleKeys.add(`core-trap-${base}`);
    const top = 180 - base;
    shape = 'trapezium';
    shapeLabel = 'isosceles trapezium';
    angles = [base, base, top, top];
    showParallelArrows = true;
  } else if (variant === 1) {
    // Kite: [bottom, side, top, side]
    const kiteSets: [number, number, number, number][] = [
      [54, 108, 90, 108],
      [48, 106, 100, 106],
      [52, 112, 84, 112],
      [60, 105, 90, 105],
      [46, 110, 94, 110],
    ];
    const fresh = kiteSets.filter(
      (k) => !state.usedAngleKeys.has(`core-kite-${k.join('-')}`),
    );
    angles = rng.pick(fresh.length > 0 ? fresh : kiteSets);
    state.usedAngleKeys.add(`core-kite-${angles.join('-')}`);
    shape = 'kite';
    shapeLabel = 'kite';
    showEqualTicks = true;
  } else {
    // Parallelogram: [acute, obtuse, acute, obtuse]
    const acutePool = [56, 62, 64, 68, 74, 76];
    const fresh = acutePool.filter((a) => !state.usedAngleKeys.has(`core-par-${a}`));
    const acute = rng.pick(fresh.length > 0 ? fresh : acutePool);
    state.usedAngleKeys.add(`core-par-${acute}`);
    const obtuse = 180 - acute;
    shape = 'parallelogram';
    shapeLabel = 'parallelogram';
    angles = [acute, obtuse, acute, obtuse];
    showParallelArrows = true;
  }

  const hiddenIdx = rng.pick([0, 1, 2, 3]);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const knownSum = sumAngles(known);

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `The four interior angles of any quadrilateral add up to 360°. Calculate the unknown angle marked ? in the ${shapeLabel} below.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showParallelArrows,
      showEqualTicks,
      angleLabels: angles.map((deg, idx) => ({
        label: `${deg}°`,
        hiddenInQuestion: idx === hiddenIdx,
      })),
      alt: `${shapeLabel} with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
    },
    answerLines: 2,
    answer: `${unknown}°`,
    workingSteps: [
      `Sum of the three known angles = ${known.map((d) => `${d}°`).join(' + ')} = ${knownSum}°.`,
      `Missing angle = 360° − ${knownSum}° = ${unknown}°.`,
    ],
    marks: 2,
  };
}

function buildCoreIsoscelesAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const basePool = [52, 56, 58, 62, 64, 68, 72, 74];
  const fresh = basePool.filter((b) => !state.usedAngleKeys.has(`core-iso-${b}`));
  const base = rng.pick(fresh.length > 0 ? fresh : basePool);
  state.usedAngleKeys.add(`core-iso-${base}`);
  const apex = 180 - 2 * base;
  // Vertices: [bottomLeft=base, bottomRight=base, top=apex]

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `The diagram shows an isosceles triangle with two equal sides marked. Given one base angle of ${base}°, find the top apex angle marked ?.`,
    visual: {
      type: 'shape-geometry',
      shape: 'isosceles-triangle',
      showEqualTicks: true,
      angleLabels: [
        { label: `${base}°`, hiddenInQuestion: false },
        { label: `${base}°`, hiddenInQuestion: false },
        { label: `${apex}°`, hiddenInQuestion: true },
      ],
      alt: `Isosceles triangle with equal base angles ${base}° and unknown apex angle ${apex}°.`,
    },
    answerLines: 2,
    answer: `${apex}°`,
    workingSteps: [
      `Both base angles are equal: ${base}° + ${base}° = ${2 * base}°.`,
      `Apex angle = 180° − ${2 * base}° = ${apex}°.`,
    ],
    marks: 2,
  };
}

function buildCoreCompareShapes(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const pair =
    state.coreCompares[state.coreCompareIdx % state.coreCompares.length];
  state.coreCompareIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `Compare a ${pair.shapeA} and a ${pair.shapeB}. Write ONE property they share and ONE property that makes them different.`,
    answerLines: 3,
    answer: `Same: ${pair.similarity} Different: ${pair.difference}`,
    workingSteps: [
      `Similarity: ${pair.similarity}`,
      `Difference: ${pair.difference}`,
    ],
    marks: 2,
  };
}

function buildCoreDrawShape(qNum: number, state: GenerationState): QuestionItem {
  const item = state.coreDraws[state.coreDrawIdx % state.coreDraws.length];
  state.coreDrawIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    workspace: 'draw-box',
    answerLines: 1,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 2,
  };
}

function buildCoreMaldivesContextAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const acutePool = [28, 32, 36, 42, 48, 52, 58, 62];
  const fresh = acutePool.filter((a) => !state.usedAngleKeys.has(`core-ctx-${a}`));
  const a1 = rng.pick(fresh.length > 0 ? fresh : acutePool);
  state.usedAngleKeys.add(`core-ctx-${a1}`);
  const a2 = 90 - a1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `A dhoni builder in ${island.display} cuts a triangular sail shaped like the right-angled triangle below. One acute angle measures ${a1}°. Calculate the missing angle marked ? at the top of the sail.`,
    visual: {
      type: 'shape-geometry',
      shape: 'right-triangle',
      showRightAngles: true,
      angleLabels: [
        { label: '90°', hiddenInQuestion: false },
        { label: `${a1}°`, hiddenInQuestion: false },
        { label: `${a2}°`, hiddenInQuestion: true },
      ],
      alt: `Right-angled dhoni sail triangle with angles 90°, ${a1}°, and unknown top angle ${a2}°.`,
    },
    answerLines: 2,
    answer: `${a2}°`,
    workingSteps: [
      `Angles in a triangle add up to 180°.`,
      `Known angles: 90° + ${a1}° = ${90 + a1}°.`,
      `Top sail angle = 180° − ${90 + a1}° = ${a2}°.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeIsoscelesFromApex(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const apexPool = [32, 36, 42, 46, 52, 64, 68, 76, 84];
  const fresh = apexPool.filter((a) => !state.usedAngleKeys.has(`chal-iso-${a}`));
  const apex = rng.pick(fresh.length > 0 ? fresh : apexPool);
  state.usedAngleKeys.add(`chal-iso-${apex}`);
  const base = (180 - apex) / 2;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `In the isosceles triangle below, the apex angle is ${apex}°. Calculate and justify the size of each unknown base angle marked ?.`,
    visual: {
      type: 'shape-geometry',
      shape: 'isosceles-triangle',
      showEqualTicks: true,
      angleLabels: [
        { label: `${base}°`, hiddenInQuestion: true },
        { label: `${base}°`, hiddenInQuestion: true },
        { label: `${apex}°`, hiddenInQuestion: false },
      ],
      alt: `Isosceles triangle with apex angle ${apex}° and two equal unknown base angles of ${base}°.`,
    },
    answerLines: 3,
    answer: `Each base angle = ${base}° (angles: ${base}°, ${base}°, ${apex}°)`,
    workingSteps: [
      `The two base angles of an isosceles triangle are equal.`,
      `Sum of both base angles = 180° − ${apex}° = ${180 - apex}°.`,
      `Each base angle = ${180 - apex}° ÷ 2 = ${base}°.`,
    ],
    marks: 3,
  };
}

function buildChallengeParallelogramOneAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const useRhombus = state.variantCounter % 2 === 1;
  state.variantCounter += 1;

  const acutePool = [52, 58, 63, 67, 72, 76, 82];
  const fresh = acutePool.filter((a) => !state.usedAngleKeys.has(`chal-par-${a}`));
  const acute = rng.pick(fresh.length > 0 ? fresh : acutePool);
  state.usedAngleKeys.add(`chal-par-${acute}`);
  const obtuse = 180 - acute;
  const shape = useRhombus ? 'rhombus' : 'parallelogram';

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `Only one interior angle (${acute}°) is given in this ${shape}. Find all three remaining angles marked ? and justify your answers using angle properties.`,
    visual: {
      type: 'shape-geometry',
      shape,
      showParallelArrows: true,
      showEqualTicks: useRhombus,
      angleLabels: [
        { label: `${acute}°`, hiddenInQuestion: false },
        { label: `${obtuse}°`, hiddenInQuestion: true },
        { label: `${acute}°`, hiddenInQuestion: true },
        { label: `${obtuse}°`, hiddenInQuestion: true },
      ],
      alt: `${shape} with one given acute angle of ${acute}° and three unknown angles (${obtuse}°, ${acute}°, ${obtuse}°).`,
    },
    answerLines: 3,
    answer: `${obtuse}°, ${acute}°, and ${obtuse}°`,
    workingSteps: [
      `Opposite angles in a ${shape} are equal, so the opposite angle is ${acute}°.`,
      `Adjacent angles between parallel sides sum to 180°: 180° − ${acute}° = ${obtuse}°.`,
      `Check total: ${acute}° + ${obtuse}° + ${acute}° + ${obtuse}° = 360°.`,
    ],
    marks: 3,
  };
}

function buildChallengeTrapeziumOneAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const basePool = [54, 62, 66, 70, 74, 78];
  const fresh = basePool.filter((b) => !state.usedAngleKeys.has(`chal-trap-${b}`));
  const base = rng.pick(fresh.length > 0 ? fresh : basePool);
  state.usedAngleKeys.add(`chal-trap-${base}`);
  const top = 180 - base;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `The diagram shows an isosceles trapezium with one base angle of ${base}°. Find the other three interior angles marked ? and explain your reasoning.`,
    visual: {
      type: 'shape-geometry',
      shape: 'trapezium',
      showParallelArrows: true,
      showEqualTicks: true,
      angleLabels: [
        { label: `${base}°`, hiddenInQuestion: false },
        { label: `${base}°`, hiddenInQuestion: true },
        { label: `${top}°`, hiddenInQuestion: true },
        { label: `${top}°`, hiddenInQuestion: true },
      ],
      alt: `Isosceles trapezium with one given base angle ${base}° and unknown angles ${base}°, ${top}°, ${top}°.`,
    },
    answerLines: 3,
    answer: `Other base angle = ${base}°; both top angles = ${top}° each`,
    workingSteps: [
      `By symmetry of an isosceles trapezium, the other bottom base angle is also ${base}°.`,
      `Co-interior angles between the parallel sides add to 180°: 180° − ${base}° = ${top}°.`,
      `Check total: ${base}° + ${base}° + ${top}° + ${top}° = 360°.`,
    ],
    marks: 3,
  };
}

function buildChallengeKiteSymmetricAngles(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const kiteConfigs: [number, number, number][] = [
    [44, 96, 110],
    [52, 88, 110],
    [48, 102, 105],
    [56, 92, 106],
    [40, 104, 108],
    [60, 84, 108],
  ];
  const fresh = kiteConfigs.filter(
    (k) => !state.usedAngleKeys.has(`chal-kite-${k.join('-')}`),
  );
  const [bottom, top, side] = rng.pick(fresh.length > 0 ? fresh : kiteConfigs);
  state.usedAngleKeys.add(`chal-kite-${bottom}-${top}-${side}`);

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `In the kite below, the top angle is ${top}° and the bottom angle is ${bottom}°. The left and right angles are equal. Calculate the size of each unknown side angle marked ?.`,
    visual: {
      type: 'shape-geometry',
      shape: 'kite',
      showEqualTicks: true,
      angleLabels: [
        { label: `${bottom}°`, hiddenInQuestion: false },
        { label: `${side}°`, hiddenInQuestion: true },
        { label: `${top}°`, hiddenInQuestion: false },
        { label: `${side}°`, hiddenInQuestion: true },
      ],
      alt: `Kite with bottom angle ${bottom}°, top angle ${top}°, and two equal unknown side angles of ${side}°.`,
    },
    answerLines: 3,
    answer: `Each side angle = ${side}°`,
    workingSteps: [
      `Sum of the four angles of a kite = 360°.`,
      `Remaining sum for the two equal side angles = 360° − (${top}° + ${bottom}°) = ${360 - top - bottom}°.`,
      `Each equal side angle = ${360 - top - bottom}° ÷ 2 = ${side}°.`,
    ],
    marks: 3,
  };
}

function buildChallengeJustifyClaim(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;

  if (variant === 0) {
    const a = rng.pick([95, 102, 108]);
    const b = rng.pick([88, 92, 96]);
    const c = rng.pick([84, 86, 90]);
    const d = rng.pick([98, 104, 110]);
    const total = a + b + c + d;
    return {
      id: `mgs529-q${qNum}`,
      number: qNum,
      prompt: `${student} measures four interior angles of a courtyard tile in ${island.display} as ${a}°, ${b}°, ${c}°, and ${d}°. Can these four angles form a quadrilateral? Justify your answer mathematically.`,
      answerLines: 3,
      answer: `No — the angles sum to ${total}°, not 360°.`,
      workingSteps: [
        `Add the four angles: ${a}° + ${b}° + ${c}° + ${d}° = ${total}°.`,
        `A quadrilateral must have interior angles summing to exactly 360°. Since ${total}° ≠ 360°, it is impossible.`,
      ],
      marks: 3,
    };
  }

  if (variant === 1) {
    return {
      id: `mgs529-q${qNum}`,
      number: qNum,
      prompt: `${student} claims: "Every square is a special type of rhombus, but not every rhombus is a square." Decide whether ${student} is right and justify using side and angle properties.`,
      answerLines: 3,
      answer: `${student} is correct: a square has 4 equal sides (meeting the rhombus definition), but a rhombus does not have to have four 90° right angles.`,
      workingSteps: [
        `A rhombus is defined as a quadrilateral with 4 equal sides.`,
        `Every square has 4 equal sides, so every square is a rhombus.`,
        `However, a rhombus can have acute and obtuse angles (e.g., 60° and 120°), so it is not always a square.`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: `${student} tries to draw a triangle with two obtuse angles (both greater than 90°). Explain using the 180° angle-sum property why this is impossible.`,
    answerLines: 3,
    answer: `Impossible — two obtuse angles already add to more than 180°, leaving nothing (> 0°) for the third angle.`,
    workingSteps: [
      `Each obtuse angle is strictly greater than 90°.`,
      `Two obtuse angles together exceed 90° + 90° = 180°.`,
      `Since all three angles of a triangle must add to exactly 180°, a triangle can have at most one obtuse angle.`,
    ],
    marks: 3,
  };
}

function buildChallengeDraw(qNum: number, state: GenerationState): QuestionItem {
  const item =
    state.challengeDraws[state.challengeDrawIdx % state.challengeDraws.length];
  state.challengeDrawIdx += 1;

  return {
    id: `mgs529-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    workspace: 'draw-box',
    answerLines: 1,
    answer: item.answer,
    workingSteps: item.steps,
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
    buildSupportClassifyTriangle,
    buildSupportTriangleAngleSum,
    buildSupportClassifyQuad,
    buildSupportRightTriangleAngle,
    buildSupportGrouping,
    buildSupportDraw,
  ],
  core: [
    buildCoreTriangleUnknown,
    buildCoreQuadUnknown,
    buildCoreIsoscelesAngle,
    buildCoreCompareShapes,
    buildCoreDrawShape,
    buildCoreMaldivesContextAngle,
  ],
  challenge: [
    buildChallengeIsoscelesFromApex,
    buildChallengeParallelogramOneAngle,
    buildChallengeTrapeziumOneAngle,
    buildChallengeKiteSymmetricAngles,
    buildChallengeJustifyClaim,
    buildChallengeDraw,
  ],
};

export const mgs529Generator: GeneratorModule = {
  outcomeCode: 'MGS529',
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
      // If a repeat still occurs on 10-question sheets, disambiguate cleanly
      if (state.usedPrompts.has(item.prompt)) {
        item = {
          ...item,
          prompt: `Part ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use the equal-side tick marks, parallel arrows, and right-angle squares to classify each shape. Remember that interior angles of a triangle add up to 180°.',
      core:
        'Use the triangle angle sum (180°) and quadrilateral angle sum (360°) to calculate each unknown angle. Use a ruler and protractor for drawing tasks.',
      challenge:
        'Apply symmetry, parallel-line, and equal-side properties of triangles and quadrilaterals to deduce and justify all unknown angles.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does splitting any quadrilateral along one diagonal explain why its interior angles always add up to 360°?',
        'Why do two equal sides in an isosceles triangle always produce two equal angles opposite them?',
        'Where can you spot triangular trusses and quadrilaterals in Maldivian dhonis and island buildings?',
      ],
    };
  },
};
