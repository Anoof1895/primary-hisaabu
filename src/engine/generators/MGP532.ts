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
 * MGP532 (Grade 5 — Measurement and Geometry — Positions & directions (P)):
 * "Read and plot coordinates in the first quadrant of the cartesian plane."
 *
 * Covers NIE indicators MGP532.a–c:
 * - Recognising the horizontal x-axis and vertical y-axis
 * - Recognising that the x-axis and y-axis meet at right angles (90°) at (0, 0)
 * - Reading, plotting, and labelling (x, y) coordinates in the first quadrant
 * - Finding the missing fourth vertex of a rectangle or square on the plane
 */

export interface GridPoint {
  x: number;
  y: number;
  label: string;
  plotInAnswerOnly?: boolean;
}

/**
 * Verifies that 4 points form a valid, non-degenerate axis-aligned rectangle or square.
 */
export function isValidAxisAlignedRectangle(
  pts: readonly { x: number; y: number }[],
): boolean {
  if (pts.length !== 4) return false;
  const xs = Array.from(new Set(pts.map((p) => p.x))).sort((a, b) => a - b);
  const ys = Array.from(new Set(pts.map((p) => p.y))).sort((a, b) => a - b);
  if (xs.length !== 2 || ys.length !== 2) return false;
  const [x1, x2] = xs;
  const [y1, y2] = ys;
  if (x2 <= x1 || y2 <= y1) return false;

  const expected = new Set([
    `${x1},${y1}`,
    `${x2},${y1}`,
    `${x2},${y2}`,
    `${x1},${y2}`,
  ]);
  const actual = new Set(pts.map((p) => `${p.x},${p.y}`));
  if (actual.size !== 4) return false;
  for (const key of expected) {
    if (!actual.has(key)) return false;
  }
  return true;
}

function sampleDistinctCoords(
  count: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  rng: Rng,
): Array<{ x: number; y: number }> {
  const chosen: Array<{ x: number; y: number }> = [];
  const seen = new Set<string>();
  let guard = 0;
  while (chosen.length < count && guard < 200) {
    guard += 1;
    const x = rng.int(minX, maxX);
    const y = rng.int(minY, maxY);
    const key = `${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      chosen.push({ x, y });
    }
  }
  return chosen;
}

function makeAxisAlignedBox(
  maxX: number,
  maxY: number,
  forceSquare: boolean,
  rng: Rng,
): [
  { x: number; y: number },
  { x: number; y: number },
  { x: number; y: number },
  { x: number; y: number },
] {
  if (forceSquare) {
    const side = rng.int(2, Math.min(5, maxX - 2, maxY - 2));
    const x1 = rng.int(1, maxX - side - 1);
    const y1 = rng.int(1, maxY - side - 1);
    const x2 = x1 + side;
    const y2 = y1 + side;
    return [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ];
  }

  let w = rng.int(2, Math.min(6, maxX - 2));
  let h = rng.int(2, Math.min(5, maxY - 2));
  if (w === h) {
    w = w + 1 <= maxX - 2 ? w + 1 : Math.max(2, w - 1);
  }
  const x1 = rng.int(1, maxX - w - 1);
  const y1 = rng.int(1, maxY - h - 1);
  const x2 = x1 + w;
  const y2 = y1 + h;
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

const LABEL_SETS_3: readonly [string, string, string][] = [
  ['A', 'B', 'C'],
  ['P', 'Q', 'R'],
  ['D', 'E', 'F'],
  ['K', 'L', 'M'],
  ['X', 'Y', 'Z'],
  ['G', 'H', 'J'],
];

const LABEL_SETS_4: readonly [string, string, string, string][] = [
  ['A', 'B', 'C', 'D'],
  ['P', 'Q', 'R', 'S'],
  ['J', 'K', 'L', 'M'],
  ['E', 'F', 'G', 'H'],
  ['W', 'X', 'Y', 'Z'],
];

const LANDMARK_SETS: readonly [
  { code: string; name: string },
  { code: string; name: string },
  { code: string; name: string },
][] = [
  [
    { code: 'J', name: 'Jetty' },
    { code: 'M', name: 'Mosque' },
    { code: 'S', name: 'School' },
  ],
  [
    { code: 'H', name: 'Harbour' },
    { code: 'L', name: 'Library' },
    { code: 'P', name: 'Park' },
  ],
  [
    { code: 'B', name: 'Buoy' },
    { code: 'F', name: 'Ferry Terminal' },
    { code: 'C', name: 'Clinic' },
  ],
];

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  labelSets3: [string, string, string][];
  label3Idx: number;
  labelSets4: [string, string, string, string][];
  label4Idx: number;
  landmarkSets: [
    { code: string; name: string },
    { code: string; name: string },
    { code: string; name: string },
  ][];
  landmarkIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    labelSets3: rng.shuffle(LABEL_SETS_3),
    label3Idx: 0,
    labelSets4: rng.shuffle(LABEL_SETS_4),
    label4Idx: 0,
    landmarkSets: rng.shuffle(LANDMARK_SETS),
    landmarkIdx: 0,
    usedPrompts: new Set<string>(),
    variantCounter: 0,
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

function nextLabels3(state: GenerationState): [string, string, string] {
  const set = state.labelSets3[state.label3Idx % state.labelSets3.length];
  state.label3Idx += 1;
  return set;
}

function nextLabels4(state: GenerationState): [string, string, string, string] {
  const set = state.labelSets4[state.label4Idx % state.labelSets4.length];
  state.label4Idx += 1;
  return set;
}

function nextLandmarks(state: GenerationState) {
  const set = state.landmarkSets[state.landmarkIdx % state.landmarkSets.length];
  state.landmarkIdx += 1;
  return set;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportReadPoints(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const labels = nextLabels3(state);
  const coords = sampleDistinctCoords(3, 1, 6, 1, 6, rng);
  const points: GridPoint[] = coords.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: false,
  }));

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Read the coordinates (x, y) of points ${labels.join(', ')} on the first-quadrant grid below. Remember to read across the horizontal x-axis first, then up the vertical y-axis.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 6,
      points,
      alt: `First-quadrant Cartesian grid (0 to 6) with points ${points.map((p) => `${p.label} at (${p.x}, ${p.y})`).join(', ')}.`,
    },
    answerLines: 2,
    answer: points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', '),
    workingSteps: points.map(
      (p) => `${p.label}: move ${p.x} along the x-axis and ${p.y} up the y-axis → (${p.x}, ${p.y}).`,
    ),
    marks: 3,
  };
}

function buildSupportPlotPoints(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const labels = nextLabels3(state);
  const coords = sampleDistinctCoords(3, 1, 6, 1, 6, rng);
  const points: GridPoint[] = coords.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: true,
  }));

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Plot and label these three points on the Cartesian grid below: ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 6,
      points,
      alt: `Blank first-quadrant Cartesian grid (0 to 6) for plotting ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}.`,
    },
    answerLines: 1,
    answer: `Plotted ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}`,
    workingSteps: points.map(
      (p) => `For ${p.label}(${p.x}, ${p.y}), start at (0, 0), go ${p.x} right along the x-axis, then ${p.y} up along the y-axis.`,
    ),
    marks: 3,
  };
}

function buildSupportAxesRightAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const px = rng.int(1, 5);
  const py = rng.int(1, 5);

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `${student} looks at the Cartesian plane below. (a) What is the name of the horizontal axis? (b) What is the name of the vertical axis? (c) What angle do the two axes form where they meet at the origin (0, 0)? (d) Write the coordinates of point P.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 6,
      points: [{ x: px, y: py, label: 'P', plotInAnswerOnly: false }],
      alt: `First-quadrant Cartesian plane showing x-axis, y-axis meeting at 90 degrees, and point P at (${px}, ${py}).`,
    },
    answerLines: 3,
    answer: `(a) x-axis; (b) y-axis; (c) right angle (90°); (d) P(${px}, ${py})`,
    workingSteps: [
      `The horizontal number line is the x-axis and the vertical number line is the y-axis.`,
      `The x-axis and y-axis meet perpendicularly at a right angle (90°) at the origin (0, 0).`,
      `Point P is ${px} units right and ${py} units up → (${px}, ${py}).`,
    ],
    marks: 3,
  };
}

function buildSupportLandmarksRead(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const landmarks = nextLandmarks(state);
  const coords = sampleDistinctCoords(3, 1, 6, 1, 6, rng);
  const points: GridPoint[] = coords.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: landmarks[idx].code,
    plotInAnswerOnly: false,
  }));

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `The grid maps three landmarks in ${island.display}: ${landmarks.map((l) => `${l.code} (${l.name})`).join(', ')}. Write the (x, y) coordinates of each landmark.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 6,
      points,
      alt: `Map of ${island.display} on a 0-to-6 grid with landmarks ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}.`,
    },
    answerLines: 2,
    answer: points
      .map((p, idx) => `${landmarks[idx].name} ${p.label}(${p.x}, ${p.y})`)
      .join(', '),
    workingSteps: points.map(
      (p, idx) => `${landmarks[idx].name} (${p.label}) is at x = ${p.x}, y = ${p.y} → (${p.x}, ${p.y}).`,
    ),
    marks: 3,
  };
}

function buildSupportPointsOnAxes(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [l1, l2, l3] = nextLabels3(state);
  const xOnly = rng.int(2, 6);
  const yOnly = rng.int(2, 6);
  const midX = rng.int(1, 5);
  const midY = rng.int(1, 5);
  const points: GridPoint[] = [
    { x: xOnly, y: 0, label: l1, plotInAnswerOnly: false },
    { x: 0, y: yOnly, label: l2, plotInAnswerOnly: false },
    { x: midX, y: midY, label: l3, plotInAnswerOnly: false },
  ];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Write the coordinates of points ${l1}, ${l2}, and ${l3} on the grid below. Pay close attention to points that sit directly on the x-axis or y-axis.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 6,
      points,
      alt: `Grid with ${l1}(${xOnly}, 0) on the x-axis, ${l2}(0, ${yOnly}) on the y-axis, and ${l3}(${midX}, ${midY}).`,
    },
    answerLines: 2,
    answer: `${l1}(${xOnly}, 0), ${l2}(0, ${yOnly}), ${l3}(${midX}, ${midY})`,
    workingSteps: [
      `${l1} lies on the x-axis at ${xOnly} with height 0 → (${xOnly}, 0).`,
      `${l2} lies on the y-axis at height ${yOnly} with x = 0 → (0, ${yOnly}).`,
      `${l3} is ${midX} right and ${midY} up → (${midX}, ${midY}).`,
    ],
    marks: 3,
  };
}

function buildSupportPlotBuoys(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const coords = sampleDistinctCoords(3, 1, 6, 1, 6, rng);
  const points: GridPoint[] = coords.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: `B${idx + 1}`,
    plotInAnswerOnly: true,
  }));

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Harbour staff in ${island.display} place three reef marker buoys at ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}. Plot and label each buoy on the grid below.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 6,
      points,
      alt: `0-to-6 harbour grid for plotting buoys ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}.`,
    },
    answerLines: 1,
    answer: `Plotted ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}`,
    workingSteps: points.map(
      (p) => `Plot ${p.label} at x = ${p.x} along the horizontal axis and y = ${p.y} up the vertical axis.`,
    ),
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreReadFourPoints(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const labels = nextLabels4(state);
  const coords = sampleDistinctCoords(4, 0, 8, 0, 8, rng);
  const points: GridPoint[] = coords.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: false,
  }));

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Write the (x, y) coordinates of all four plotted points ${labels.join(', ')} on the first-quadrant coordinate plane below.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 8,
      maxY: 8,
      points,
      alt: `0-to-8 Cartesian grid showing points ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}.`,
    },
    answerLines: 2,
    answer: points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', '),
    workingSteps: points.map(
      (p) => `${p.label}: x = ${p.x}, y = ${p.y} → (${p.x}, ${p.y}).`,
    ),
    marks: 3,
  };
}

function buildCorePlotTriangle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [l1, l2, l3] = nextLabels3(state);
  const x1 = rng.int(1, 3);
  const y1 = rng.int(1, 3);
  const dx = rng.int(3, 4);
  const dy = rng.int(3, 4);
  const points: GridPoint[] = [
    { x: x1, y: y1, label: l1, plotInAnswerOnly: true },
    { x: x1 + dx, y: y1, label: l2, plotInAnswerOnly: true },
    { x: x1, y: y1 + dy, label: l3, plotInAnswerOnly: true },
  ];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Plot and label ${l1}(${points[0].x}, ${points[0].y}), ${l2}(${points[1].x}, ${points[1].y}), and ${l3}(${points[2].x}, ${points[2].y}) on the grid below. Join the vertices in order to form a triangle and classify it by its angles.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 8,
      maxY: 8,
      points,
      connectPoints: true,
      alt: `0-to-8 grid for plotting right-angled triangle ${l1}${l2}${l3}.`,
    },
    answerLines: 2,
    answer: `Right-angled triangle (right angle at ${l1}(${points[0].x}, ${points[0].y}))`,
    workingSteps: [
      `Plot ${l1}(${points[0].x}, ${points[0].y}), ${l2}(${points[1].x}, ${points[1].y}), and ${l3}(${points[2].x}, ${points[2].y}).`,
      `Segment ${l1}${l2} is horizontal (length ${dx}) and segment ${l1}${l3} is vertical (length ${dy}), so they meet at 90° (a right-angled triangle).`,
    ],
    marks: 3,
  };
}

function buildCorePlotRectangle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const labels = nextLabels4(state);
  const isSquare = state.variantCounter % 2 === 1;
  state.variantCounter += 1;
  const box = makeAxisAlignedBox(8, 8, isSquare, rng);
  const points: GridPoint[] = box.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: true,
  }));
  const width = box[1].x - box[0].x;
  const height = box[2].y - box[1].y;
  const shapeName = width === height ? 'square' : 'rectangle';

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Plot and label ${points.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')} on the grid below. Join the points in order to close the quadrilateral and name the shape formed.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 8,
      maxY: 8,
      points,
      connectPoints: true,
      alt: `0-to-8 grid for plotting ${shapeName} ${labels.join('')}.`,
    },
    answerLines: 2,
    answer: `${shapeName[0].toUpperCase()}${shapeName.slice(1)} (${width} units × ${height} units)`,
    workingSteps: [
      `Plot all four vertices and connect ${labels[0]} → ${labels[1]} → ${labels[2]} → ${labels[3]} → ${labels[0]}.`,
      `Horizontal sides = ${width} units, vertical sides = ${height} units, all corners = 90° → ${shapeName}.`,
    ],
    marks: 3,
  };
}

function buildCoreOrderMatters(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const a = rng.int(1, 3);
  const b = rng.int(5, 8);
  const points: GridPoint[] = [
    { x: a, y: b, label: 'A', plotInAnswerOnly: false },
    { x: b, y: a, label: 'B', plotInAnswerOnly: false },
  ];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `${student} says points A and B on the grid below have the same coordinates because both use the numbers ${a} and ${b}. Write the coordinates of A and B, and explain why the order of (x, y) matters.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 8,
      maxY: 8,
      points,
      alt: `0-to-8 grid showing A(${a}, ${b}) and B(${b}, ${a}) at distinct positions.`,
    },
    answerLines: 3,
    answer: `A(${a}, ${b}) and B(${b}, ${a}) — they are different points because x (horizontal) is always written first and y (vertical) second.`,
    workingSteps: [
      `Point A is ${a} units right and ${b} units up → (${a}, ${b}).`,
      `Point B is ${b} units right and ${a} units up → (${b}, ${a}).`,
      `Swapping x and y moves the point to a completely different location.`,
    ],
    marks: 2,
  };
}

function buildCoreReadAndDescribeMove(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const [lm1, lm2] = nextLandmarks(state);
  const x1 = rng.int(1, 3);
  const y1 = rng.int(1, 3);
  const dx = rng.int(2, 4);
  const dy = rng.int(2, 4);
  const x2 = x1 + dx;
  const y2 = y1 + dy;

  const points: GridPoint[] = [
    { x: x1, y: y1, label: lm1.code, plotInAnswerOnly: false },
    { x: x2, y: y2, label: lm2.code, plotInAnswerOnly: false },
  ];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `On this map of ${island.display}, write the coordinates of ${lm1.name} (${lm1.code}) and ${lm2.name} (${lm2.code}). Then state how many units right (along x) and up (along y) you move to go from ${lm1.code} to ${lm2.code}.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 8,
      maxY: 8,
      points,
      alt: `0-to-8 island map with ${lm1.code}(${x1}, ${y1}) and ${lm2.code}(${x2}, ${y2}).`,
    },
    answerLines: 2,
    answer: `${lm1.code}(${x1}, ${y1}), ${lm2.code}(${x2}, ${y2}); move ${dx} units right and ${dy} units up`,
    workingSteps: [
      `Read ${lm1.code}(${x1}, ${y1}) and ${lm2.code}(${x2}, ${y2}).`,
      `Horizontal change: ${x2} − ${x1} = ${dx} units right. Vertical change: ${y2} − ${y1} = ${dy} units up.`,
    ],
    marks: 3,
  };
}

function buildCoreOriginAndAxesPlot(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [l1, l2] = nextLabels3(state);
  const x = rng.int(2, 7);
  const y = rng.int(2, 7);
  const points: GridPoint[] = [
    { x: 0, y: 0, label: 'O', plotInAnswerOnly: false },
    { x, y: 0, label: l1, plotInAnswerOnly: true },
    { x, y, label: l2, plotInAnswerOnly: true },
  ];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Starting from the origin O(0, 0) where the x-axis and y-axis meet at right angles, move ${x} units along the x-axis and plot ${l1}. From ${l1}, move ${y} units vertically up and plot ${l2}. Write the coordinates of both ${l1} and ${l2}.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 8,
      maxY: 8,
      points,
      connectPoints: true,
      alt: `0-to-8 grid starting at O(0, 0) to plot ${l1}(${x}, 0) and ${l2}(${x}, ${y}).`,
    },
    answerLines: 2,
    answer: `${l1}(${x}, 0) and ${l2}(${x}, ${y})`,
    workingSteps: [
      `Moving ${x} units right along the x-axis from (0, 0) reaches ${l1}(${x}, 0).`,
      `Moving ${y} units straight up (parallel to the y-axis) reaches ${l2}(${x}, ${y}).`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeMissing4thVertex(
  qNum: number,
  state: GenerationState,
  rng: Rng,
  forceSquare: boolean,
): QuestionItem {
  const labels = nextLabels4(state);
  const box = makeAxisAlignedBox(10, 10, forceSquare, rng);
  const hideIdx = rng.int(0, 3);
  const points: GridPoint[] = box.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: idx === hideIdx,
  }));

  const missing = points[hideIdx];
  const given = points.filter((_, idx) => idx !== hideIdx);
  const shapeName = forceSquare ? 'square' : 'rectangle';
  const width = box[1].x - box[0].x;
  const height = box[2].y - box[1].y;

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Three vertices of ${shapeName} ${labels.join('')} are plotted on the grid below: ${given.map((p) => `${p.label}(${p.x}, ${p.y})`).join(', ')}. Find the coordinates of the missing fourth vertex ${missing.label}, then plot and label ${missing.label} on the grid.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 10,
      maxY: 10,
      points,
      connectPoints: true,
      alt: `0-to-10 grid with 3 vertices of ${shapeName} ${labels.join('')} visible and missing 4th vertex ${missing.label}(${missing.x}, ${missing.y}).`,
    },
    answerLines: 2,
    answer: `${missing.label}(${missing.x}, ${missing.y})`,
    workingSteps: [
      `Match x-coordinates of vertical sides and y-coordinates of horizontal sides of the ${shapeName} (${width} × ${height} units).`,
      `The missing vertex ${missing.label} must align at x = ${missing.x} and y = ${missing.y} → ${missing.label}(${missing.x}, ${missing.y}).`,
    ],
    marks: 3,
  };
}

function buildChallengeMissing4thRect(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  return buildChallengeMissing4thVertex(qNum, state, rng, false);
}

function buildChallengeMissing4thSquare(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  return buildChallengeMissing4thVertex(qNum, state, rng, true);
}

function buildChallengeRect4thAndPerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const labels = nextLabels4(state);
  const box = makeAxisAlignedBox(10, 10, false, rng);
  const hideIdx = rng.int(0, 3);
  const points: GridPoint[] = box.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: idx === hideIdx,
  }));
  const missing = points[hideIdx];
  const width = box[1].x - box[0].x;
  const height = box[2].y - box[1].y;
  const perimeter = 2 * (width + height);

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Three corners of rectangular garden ${labels.join('')} are shown on the grid below. (a) Find and plot the missing fourth corner ${missing.label}. (b) Calculate the perimeter of the rectangle in grid units.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 10,
      maxY: 10,
      points,
      connectPoints: true,
      alt: `0-to-10 grid showing 3 corners of rectangle ${labels.join('')} with missing corner ${missing.label}(${missing.x}, ${missing.y}).`,
    },
    answerLines: 3,
    answer: `(a) ${missing.label}(${missing.x}, ${missing.y}); (b) Perimeter = ${perimeter} units`,
    workingSteps: [
      `Use horizontal and vertical alignment to locate ${missing.label}(${missing.x}, ${missing.y}).`,
      `Rectangle length = ${width} units, width = ${height} units.`,
      `Perimeter = 2 × (${width} + ${height}) = ${perimeter} units.`,
    ],
    marks: 3,
  };
}

function buildChallengeHarbourSwimmingZone(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const box = makeAxisAlignedBox(10, 10, false, rng);
  const hideIdx = rng.int(0, 3);
  const labels = ['B1', 'B2', 'B3', 'B4'];
  const points: GridPoint[] = box.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: idx === hideIdx,
  }));
  const missing = points[hideIdx];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `Lifeguards at ${island.display} mark a rectangular swimming zone with four corner buoys. Three buoys are plotted below. Find the coordinates of the fourth buoy ${missing.label} and plot it on the grid.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 10,
      maxY: 10,
      points,
      connectPoints: true,
      alt: `0-to-10 harbour grid for ${island.display} with 3 swimming-zone buoys visible and 4th buoy ${missing.label}(${missing.x}, ${missing.y}) hidden.`,
    },
    answerLines: 2,
    answer: `${missing.label}(${missing.x}, ${missing.y})`,
    workingSteps: [
      `Opposite sides of a rectangle on a Cartesian grid share the same x-coordinate (vertical) or y-coordinate (horizontal).`,
      `Therefore ${missing.label} sits at (${missing.x}, ${missing.y}).`,
    ],
    marks: 3,
  };
}

function buildChallengeMidpointReefLine(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const horizontal = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  let x1: number;
  let y1: number;
  let x2: number;
  let y2: number;

  if (horizontal) {
    const half = rng.int(2, 4);
    x1 = rng.int(1, 10 - 2 * half);
    x2 = x1 + 2 * half;
    y1 = rng.int(1, 9);
    y2 = y1;
  } else {
    const half = rng.int(2, 4);
    y1 = rng.int(1, 10 - 2 * half);
    y2 = y1 + 2 * half;
    x1 = rng.int(1, 9);
    x2 = x1;
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  const points: GridPoint[] = [
    { x: x1, y: y1, label: 'A', plotInAnswerOnly: false },
    { x: mx, y: my, label: 'M', plotInAnswerOnly: true },
    { x: x2, y: y2, label: 'B', plotInAnswerOnly: false },
  ];

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `A straight jetty in ${island.display} runs between A(${x1}, ${y1}) and B(${x2}, ${y2}) on the grid below. Find the coordinates of the exact midpoint M halfway between A and B, and plot M on the grid.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 10,
      maxY: 10,
      points,
      connectPoints: true,
      alt: `0-to-10 grid with endpoints A(${x1}, ${y1}) and B(${x2}, ${y2}) and hidden midpoint M(${mx}, ${my}).`,
    },
    answerLines: 2,
    answer: `M(${mx}, ${my})`,
    workingSteps: [
      `Average the x-coordinates: (${x1} + ${x2}) ÷ 2 = ${mx}.`,
      `Average the y-coordinates: (${y1} + ${y2}) ÷ 2 = ${my}.`,
      `Midpoint M = (${mx}, ${my}).`,
    ],
    marks: 3,
  };
}

function buildChallengeSquareRightAngleJustify(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const labels = nextLabels4(state);
  const box = makeAxisAlignedBox(10, 10, true, rng);
  const hideIdx = rng.int(0, 3);
  const points: GridPoint[] = box.map((c, idx) => ({
    x: c.x,
    y: c.y,
    label: labels[idx],
    plotInAnswerOnly: idx === hideIdx,
  }));
  const missing = points[hideIdx];
  const side = box[1].x - box[0].x;

  return {
    id: `mgp532-q${qNum}`,
    number: qNum,
    prompt: `${student} plots three corners of square ${labels.join('')} on the Cartesian plane below. (a) Find and plot the fourth corner ${missing.label}. (b) Explain how knowing the x-axis and y-axis meet at right angles guarantees all four corners of ${labels.join('')} are 90°.`,
    visual: {
      type: 'cartesian-q1',
      maxX: 10,
      maxY: 10,
      points,
      connectPoints: true,
      alt: `0-to-10 grid showing 3 corners of square ${labels.join('')} (side ${side}) with hidden 4th corner ${missing.label}(${missing.x}, ${missing.y}).`,
    },
    answerLines: 3,
    answer: `(a) ${missing.label}(${missing.x}, ${missing.y}); (b) Horizontal sides are parallel to the x-axis and vertical sides are parallel to the y-axis, which meet at 90°, so every corner is 90°.`,
    workingSteps: [
      `Locate ${missing.label}(${missing.x}, ${missing.y}) so all four sides measure ${side} units.`,
      `Because the x-axis and y-axis are perpendicular (90°), every horizontal grid line meets every vertical grid line at 90°.`,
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
    buildSupportReadPoints,
    buildSupportPlotPoints,
    buildSupportAxesRightAngle,
    buildSupportLandmarksRead,
    buildSupportPointsOnAxes,
    buildSupportPlotBuoys,
  ],
  core: [
    buildCoreReadFourPoints,
    buildCorePlotTriangle,
    buildCorePlotRectangle,
    buildCoreOrderMatters,
    buildCoreReadAndDescribeMove,
    buildCoreOriginAndAxesPlot,
  ],
  challenge: [
    buildChallengeMissing4thRect,
    buildChallengeMissing4thSquare,
    buildChallengeRect4thAndPerimeter,
    buildChallengeHarbourSwimmingZone,
    buildChallengeMidpointReefLine,
    buildChallengeSquareRightAngleJustify,
  ],
};

export const mgp532Generator: GeneratorModule = {
  outcomeCode: 'MGP532',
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
          prompt: `Grid ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Always read and write coordinates in the order (x, y): move across the horizontal x-axis first, then up the vertical y-axis.',
      core:
        'Read, plot, and label coordinates carefully on the 0–8 first-quadrant grid. Use a ruler to connect vertices when forming polygons.',
      challenge:
        'Use horizontal and vertical alignment on the 0–10 Cartesian plane to deduce missing rectangle/square vertices, midpoints, and perimeters.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do (3, 5) and (5, 3) land in two different places on the Cartesian plane?',
        'How does knowing that the x-axis and y-axis meet at right angles help you find the missing fourth vertex of a rectangle?',
        'How might harbour planners or island mappers in the Maldives use a coordinate grid?',
      ],
    };
  },
};
