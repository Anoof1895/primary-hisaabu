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
 * MGM423 (Grade 4 — Measurement and Geometry — Measurement (M)):
 * "Measures, records, compares and estimates areas and perimeters using cm and m."
 *
 * Covers NIE indicators MGM423.a–f:
 * - Choosing appropriate standard area units (cm² vs m²)
 * - Area and perimeter of rectangles, squares, and composite L-shapes
 * - Composite-grid unit-grid and dimensioned L-shape visuals (splitLine: true)
 * - Real-life area problems for squares, rectangles, and right-triangles
 */

export interface LShapeMetrics {
  totalW: number;
  totalH: number;
  topLeftW: number;
  rightH: number;
  innerHoriz: number;
  innerVert: number;
  area: number;
  perimeter: number;
}

export function calcRectArea(length: number, width: number): number {
  return length * width;
}

export function calcRectPerimeter(length: number, width: number): number {
  return 2 * (length + width);
}

export function calcRightTriangleArea(base: number, height: number): number {
  return (base * height) / 2;
}

export function calcLShapeMetrics(
  totalW: number,
  totalH: number,
  topLeftW: number,
  rightH: number,
): LShapeMetrics {
  const innerHoriz = totalW - topLeftW;
  const innerVert = totalH - rightH;
  const leftRectArea = topLeftW * totalH;
  const rightRectArea = innerHoriz * rightH;
  return {
    totalW,
    totalH,
    topLeftW,
    rightH,
    innerHoriz,
    innerVert,
    area: leftRectArea + rightRectArea,
    perimeter: 2 * (totalW + totalH),
  };
}

/**
 * Computes exact perimeter of a 4-connected set of unit cells on a grid.
 */
export function calcUnitGridPerimeter(cells: ReadonlyArray<[number, number]>): number {
  const set = new Set(cells.map(([c, r]) => `${c},${r}`));
  let perimeter = 0;
  for (const [c, r] of cells) {
    if (!set.has(`${c - 1},${r}`)) perimeter += 1;
    if (!set.has(`${c + 1},${r}`)) perimeter += 1;
    if (!set.has(`${c},${r - 1}`)) perimeter += 1;
    if (!set.has(`${c},${r + 1}`)) perimeter += 1;
  }
  return perimeter;
}

interface AreaUnitScenario {
  object: string;
  unit: 'cm²' | 'm²';
  reason: string;
}

const AREA_UNIT_SCENARIOS: readonly AreaUnitScenario[] = [
  {
    object: 'a Grade 4 student desk top',
    unit: 'cm²',
    reason: 'A desk top is small enough to measure in centimetres, so square centimetres (cm²) are suitable.',
  },
  {
    object: 'a classroom floor',
    unit: 'm²',
    reason: 'A classroom floor is several metres long and wide, so square metres (m²) are suitable.',
  },
  {
    object: 'the cover of a Mathematics exercise book',
    unit: 'cm²',
    reason: 'An exercise book cover is measured in centimetres, so cm² is the appropriate unit.',
  },
  {
    object: 'an island school football pitch',
    unit: 'm²',
    reason: 'A football pitch is very large and measured in metres, so m² is the appropriate unit.',
  },
  {
    object: 'a school noticeboard poster',
    unit: 'cm²',
    reason: 'A poster is measured in centimetres, so square centimetres (cm²) are suitable.',
  },
  {
    object: 'the veranda floor of a school hall',
    unit: 'm²',
    reason: 'A school hall veranda is measured in metres, so square metres (m²) are suitable.',
  },
  {
    object: 'a rectangular Maldivian postage stamp',
    unit: 'cm²',
    reason: 'A stamp is only a few centimetres wide, so cm² is the appropriate unit.',
  },
  {
    object: 'an island community vegetable garden',
    unit: 'm²',
    reason: 'A vegetable garden spans several metres, so m² is the appropriate unit.',
  },
];

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  unitScenarios: AreaUnitScenario[];
  unitScenarioIndex: number;
  usedKeys: Set<string>;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    unitScenarios: rng.shuffle(AREA_UNIT_SCENARIOS),
    unitScenarioIndex: 0,
    usedKeys: new Set<string>(),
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

function nextUnitScenario(state: GenerationState): AreaUnitScenario {
  const sc = state.unitScenarios[state.unitScenarioIndex % state.unitScenarios.length];
  state.unitScenarioIndex += 1;
  return sc;
}

function buildRectCells(
  startCol: number,
  startRow: number,
  width: number,
  height: number,
): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let r = startRow; r < startRow + height; r++) {
    for (let c = startCol; c < startCol + width; c++) {
      cells.push([c, r]);
    }
  }
  return cells;
}

function buildLShapeCells(
  totalW: number,
  totalH: number,
  topLeftW: number,
  rightH: number,
): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < totalH; r++) {
    for (let c = 0; c < totalW; c++) {
      const inLeftBar = c < topLeftW;
      const inBottomFoot = r >= totalH - rightH;
      if (inLeftBar || inBottomFoot) {
        cells.push([c, r]);
      }
    }
  }
  return cells;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportUnitGridRect(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pairs: readonly [number, number][] = [
    [4, 2],
    [5, 2],
    [4, 3],
    [5, 3],
    [6, 2],
    [3, 3],
    [6, 3],
    [4, 4],
  ];
  const [w, h] = rng.pick(pairs);
  const cols = Math.max(7, w + 2);
  const rows = Math.max(5, h + 2);
  const cells = buildRectCells(1, 1, w, h);
  const area = calcRectArea(w, h);
  const perimeter = calcRectPerimeter(w, h);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Each square on the grid represents 1 cm × 1 cm (area = 1 cm²). Find the area and perimeter of shaded Figure ${String.fromCharCode(64 + qNum)} (${w === h ? 'square' : 'rectangle'}).`,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: cols,
      gridRows: rows,
      shadedCells: cells,
      unitLabel: '1 square = 1 cm²',
      alt: `A ${w} cm by ${h} cm shaded rectangle on a centimetre grid.`,
    },
    answerLines: 2,
    answer: `Area = ${area} cm², Perimeter = ${perimeter} cm`,
    workingSteps: [
      `Count rows and columns: length = ${w} cm, width = ${h} cm.`,
      `Area = ${w} × ${h} = ${area} cm².`,
      `Perimeter = 2 × (${w} + ${h}) = ${perimeter} cm.`,
    ],
    marks: 2,
  };
}

function buildSupportDimensionedRect(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const length = rng.int(5, 11);
  const width = rng.int(2, Math.min(6, length - 1));
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;
  const area = calcRectArea(length, width);
  const perimeter = calcRectPerimeter(length, width);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Calculate the area and perimeter of Rectangle ${String.fromCharCode(64 + qNum)} (${length} ${unit} by ${width} ${unit}) shown below.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} ${unit}`,
        right: `${width} ${unit}`,
      },
      alt: `Rectangle measuring ${length} ${unit} by ${width} ${unit}.`,
    },
    answerLines: 2,
    answer: `Area = ${area} ${unit}², Perimeter = ${perimeter} ${unit}`,
    workingSteps: [
      `Area = length × width = ${length} × ${width} = ${area} ${unit}².`,
      `Perimeter = ${length} + ${width} + ${length} + ${width} = ${perimeter} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildSupportChooseUnit(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const s1 = nextUnitScenario(state);
  const s2 = nextUnitScenario(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Choose the most suitable unit of area (cm² or m²) to measure: (a) ${s1.object}, and (b) ${s2.object}.`,
    answerLines: 2,
    answer: `(a) ${s1.unit}; (b) ${s2.unit}`,
    workingSteps: [`(a) ${s1.reason}`, `(b) ${s2.reason}`],
    marks: 2,
  };
}

function buildSupportDimensionedSquare(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const side = rng.int(3, 9);
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;
  const area = calcRectArea(side, side);
  const perimeter = calcRectPerimeter(side, side);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `A square tile has sides of ${side} ${unit}. Find its area and perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${side} ${unit}`,
        right: `${side} ${unit}`,
      },
      alt: `Square with side length ${side} ${unit}.`,
    },
    answerLines: 2,
    answer: `Area = ${area} ${unit}², Perimeter = ${perimeter} ${unit}`,
    workingSteps: [
      `Area of a square = side × side = ${side} × ${side} = ${area} ${unit}².`,
      `Perimeter of a square = 4 × side = 4 × ${side} = ${perimeter} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildSupportUnitGridLShape(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const configs: readonly [number, number, number, number][] = [
    [4, 4, 2, 2],
    [5, 4, 2, 2],
    [5, 3, 2, 1],
    [4, 3, 2, 1],
    [5, 4, 3, 2],
  ];
  const [totalW, totalH, topLeftW, rightH] = rng.pick(configs);
  const cells = buildLShapeCells(totalW, totalH, topLeftW, rightH);
  const metrics = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Count the shaded unit squares to find the area, and count the outer edges to find the perimeter of L-shaped Figure ${String.fromCharCode(64 + qNum)}.`,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: totalW + 1,
      gridRows: totalH + 1,
      shadedCells: cells,
      unitLabel: '1 square = 1 cm²',
      alt: `Shaded L-shape on a centimetre grid with area ${metrics.area} square centimetres and perimeter ${metrics.perimeter} centimetres.`,
    },
    answerLines: 2,
    answer: `Area = ${metrics.area} cm², Perimeter = ${metrics.perimeter} cm`,
    workingSteps: [
      `Left vertical bar: ${topLeftW} × ${totalH} = ${topLeftW * totalH} squares; right foot: ${metrics.innerHoriz} × ${rightH} = ${metrics.innerHoriz * rightH} squares.`,
      `Total Area = ${topLeftW * totalH} + ${metrics.innerHoriz * rightH} = ${metrics.area} cm².`,
      `Total outer boundary edges (Perimeter) = ${metrics.perimeter} cm.`,
    ],
    marks: 2,
  };
}

function buildSupportRealLifeRect(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const length = rng.int(6, 12);
  const width = rng.int(3, Math.min(6, length - 1));
  const area = calcRectArea(length, width);
  const perimeter = calcRectPerimeter(length, width);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `A school garden bed on ${island.display} is a rectangle ${length} m long and ${width} m wide. Find its area in m² and its perimeter in m.`,
    answerLines: 2,
    answer: `Area = ${area} m², Perimeter = ${perimeter} m`,
    workingSteps: [
      `Area = ${length} m × ${width} m = ${area} m².`,
      `Perimeter = 2 × (${length} + ${width}) = ${perimeter} m.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

const CORE_L_SHAPES: readonly [number, number, number, number][] = [
  [8, 6, 3, 2],
  [9, 7, 4, 3],
  [10, 6, 4, 2],
  [10, 8, 3, 3],
  [11, 7, 4, 3],
  [12, 8, 5, 3],
  [9, 6, 3, 2],
  [12, 7, 4, 2],
];

function buildCoreDimensionedLShape(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [totalW, totalH, topLeftW, rightH] = rng.pick(CORE_L_SHAPES);
  const m = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Split composite L-shape ${String.fromCharCode(64 + qNum)} (${m.totalW} ${unit} wide × ${m.totalH} ${unit} tall) into two rectangles to find its total area (in ${unit}²) and perimeter (in ${unit}).`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      splitLine: true,
      dimensions: {
        left: `${m.totalH} ${unit}`,
        bottom: `${m.totalW} ${unit}`,
        topLeft: `${m.topLeftW} ${unit}`,
        innerVert: `${m.innerVert} ${unit}`,
        innerHoriz: `${m.innerHoriz} ${unit}`,
        right: `${m.rightH} ${unit}`,
      },
      alt: `Dimensioned L-shape with overall width ${m.totalW} ${unit} and overall height ${m.totalH} ${unit}.`,
    },
    answerLines: 3,
    answer: `Area = ${m.area} ${unit}², Perimeter = ${m.perimeter} ${unit}`,
    workingSteps: [
      `Left rectangle: ${m.topLeftW} × ${m.totalH} = ${m.topLeftW * m.totalH} ${unit}².`,
      `Right rectangle: ${m.innerHoriz} × ${m.rightH} = ${m.innerHoriz * m.rightH} ${unit}².`,
      `Total Area = ${m.topLeftW * m.totalH} + ${m.innerHoriz * m.rightH} = ${m.area} ${unit}²; Perimeter = ${m.totalH} + ${m.totalW} + ${m.rightH} + ${m.innerHoriz} + ${m.innerVert} + ${m.topLeftW} = ${m.perimeter} ${unit}.`,
    ],
    marks: 3,
  };
}

function buildCoreRightTriangleArea(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pairs: readonly [number, number][] = [
    [6, 4],
    [8, 5],
    [10, 6],
    [12, 5],
    [8, 7],
    [10, 4],
    [12, 7],
    [14, 6],
  ];
  const [base, height] = rng.pick(pairs);
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;
  const area = calcRightTriangleArea(base, height);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Find the area of right-angled Triangle ${String.fromCharCode(64 + qNum)} (base ${base} ${unit}, height ${height} ${unit}) shown below. (Remember: Area of a triangle = ½ × base × height)`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: {
        base: `${base} ${unit}`,
        height: `${height} ${unit}`,
      },
      alt: `Right-angled triangle with base ${base} ${unit} and height ${height} ${unit}.`,
    },
    answerLines: 2,
    answer: `${area} ${unit}²`,
    workingSteps: [
      `A right triangle is half of a ${base} ${unit} by ${height} ${unit} rectangle.`,
      `Area = ½ × ${base} × ${height} = ${base * height} ÷ 2 = ${area} ${unit}².`,
    ],
    marks: 2,
  };
}

function buildCoreContextLShape(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [totalW, totalH, topLeftW, rightH] = rng.pick(CORE_L_SHAPES);
  const m = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);
  const island = nextIsland(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `The diagram shows the L-shaped floor plan of a library reading corner at a school in ${island.display}. Find the floor area to be tiled (in m²) and the perimeter of the room (in m).`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      splitLine: true,
      dimensions: {
        left: `${m.totalH} m`,
        bottom: `${m.totalW} m`,
        topLeft: `${m.topLeftW} m`,
        innerVert: `${m.innerVert} m`,
        innerHoriz: `${m.innerHoriz} m`,
        right: `${m.rightH} m`,
      },
      alt: `L-shaped school library floor plan measuring ${m.totalW} m by ${m.totalH} m.`,
    },
    answerLines: 3,
    answer: `Area = ${m.area} m², Perimeter = ${m.perimeter} m`,
    workingSteps: [
      `Split vertically: (${m.topLeftW} × ${m.totalH}) + (${m.innerHoriz} × ${m.rightH}) = ${m.topLeftW * m.totalH} + ${m.innerHoriz * m.rightH} = ${m.area} m².`,
      `Add all 6 sides for perimeter: ${m.totalH} + ${m.totalW} + ${m.rightH} + ${m.innerHoriz} + ${m.innerVert} + ${m.topLeftW} = ${m.perimeter} m.`,
    ],
    marks: 3,
  };
}

function buildCoreUnitGridComposite(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const configs: readonly [number, number, number, number][] = [
    [6, 4, 2, 2],
    [6, 5, 3, 2],
    [7, 4, 3, 2],
    [6, 4, 3, 1],
    [7, 5, 2, 2],
  ];
  const [totalW, totalH, topLeftW, rightH] = rng.pick(configs);
  const cells = buildLShapeCells(totalW, totalH, topLeftW, rightH);
  const m = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Find the exact area and perimeter of shaded composite Figure ${String.fromCharCode(64 + qNum)} drawn on the 1 cm square grid below.`,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: totalW + 1,
      gridRows: totalH + 1,
      shadedCells: cells,
      unitLabel: '1 square = 1 cm²',
      alt: `Composite L-shape on a 1 cm grid covering ${m.area} squares.`,
    },
    answerLines: 2,
    answer: `Area = ${m.area} cm², Perimeter = ${m.perimeter} cm`,
    workingSteps: [
      `Area = (${topLeftW} × ${totalH}) + (${m.innerHoriz} × ${rightH}) = ${m.area} cm².`,
      `Perimeter = 2 × (${totalW} + ${totalH}) = ${m.perimeter} cm.`,
    ],
    marks: 2,
  };
}

function buildCoreRealLifeTriangleOrRect(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const base = rng.pick([6, 8, 10, 12]);
  const height = rng.pick([4, 5, 6, 7, 8]);
  const area = calcRightTriangleArea(base, height);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `${student} is sewing a triangular pennant banner for ${island.display} School Sports Day. The right-angled triangular banner has a base of ${base} m and a height of ${height} m. What is the area of fabric needed?`,
    answerLines: 2,
    answer: `${area} m²`,
    workingSteps: [
      `Area of a right triangle = ½ × base × height.`,
      `Area = ½ × ${base} m × ${height} m = ${area} m².`,
    ],
    marks: 2,
  };
}

function buildCoreChooseUnitJustify(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const s1 = nextUnitScenario(state);
  const s2 = nextUnitScenario(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Would you use cm² or m² to measure the area of (a) ${s1.object} and (b) ${s2.object}? Briefly explain why for each.`,
    answerLines: 3,
    answer: `(a) ${s1.unit}; (b) ${s2.unit}`,
    workingSteps: [`(a) ${s1.reason}`, `(b) ${s2.reason}`],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

const CHALLENGE_L_SHAPES: readonly [number, number, number, number][] = [
  [12, 9, 5, 4],
  [14, 10, 6, 4],
  [15, 9, 5, 3],
  [13, 8, 4, 3],
  [16, 10, 7, 4],
  [11, 9, 4, 4],
  [14, 8, 5, 3],
  [15, 11, 6, 5],
];

function buildChallengeMissingInnerSidesLShape(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [totalW, totalH, topLeftW, rightH] = rng.pick(CHALLENGE_L_SHAPES);
  const m = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);
  const unit = state.variantCounter % 2 === 0 ? 'm' : 'cm';
  state.variantCounter += 1;

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `Two inner side lengths are missing (?) on L-shape ${String.fromCharCode(64 + qNum)} (${m.totalW} ${unit} by ${m.totalH} ${unit}). First calculate both missing sides, then find the total area and perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      splitLine: true,
      dimensions: {
        left: `${m.totalH} ${unit}`,
        bottom: `${m.totalW} ${unit}`,
        topLeft: `${m.topLeftW} ${unit}`,
        innerVert: '?',
        innerHoriz: '?',
        right: `${m.rightH} ${unit}`,
      },
      alt: `Composite L-shape with missing inner vertical and inner horizontal side lengths, overall ${m.totalW} ${unit} by ${m.totalH} ${unit}.`,
    },
    answerLines: 3,
    answer: `Missing sides = ${m.innerVert} ${unit} and ${m.innerHoriz} ${unit}; Area = ${m.area} ${unit}², Perimeter = ${m.perimeter} ${unit}`,
    workingSteps: [
      `Missing vertical side = ${m.totalH} − ${m.rightH} = ${m.innerVert} ${unit}; missing horizontal side = ${m.totalW} − ${m.topLeftW} = ${m.innerHoriz} ${unit}.`,
      `Area = (${m.topLeftW} × ${m.totalH}) + (${m.innerHoriz} × ${m.rightH}) = ${m.topLeftW * m.totalH} + ${m.innerHoriz * m.rightH} = ${m.area} ${unit}².`,
      `Perimeter = 2 × (${m.totalW} + ${m.totalH}) = ${m.perimeter} ${unit}.`,
    ],
    marks: 3,
  };
}

function buildChallengeMissingSideFromArea(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const length = rng.int(7, 14);
  const width = rng.int(4, Math.min(9, length - 1));
  const area = calcRectArea(length, width);
  const perimeter = calcRectPerimeter(length, width);
  const island = nextIsland(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `A rectangular classroom floor in ${island.display} has an area of ${area} m² and a length of ${length} m. Find (a) the width of the classroom, and (b) its perimeter.`,
    answerLines: 3,
    answer: `(a) Width = ${width} m; (b) Perimeter = ${perimeter} m`,
    workingSteps: [
      `Width = Area ÷ Length = ${area} ÷ ${length} = ${width} m.`,
      `Perimeter = 2 × (${length} + ${width}) = 2 × ${length + width} = ${perimeter} m.`,
    ],
    marks: 3,
  };
}

function buildChallengeTwoTrianglesBanner(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const base = rng.pick([8, 10, 12, 14]);
  const height = rng.pick([5, 6, 7, 8, 9]);
  const oneArea = calcRightTriangleArea(base, height);
  const totalArea = oneArea * 2;
  const island = nextIsland(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `A dhoni builder in ${island.display} cuts two identical right-angled triangular sail panels, each with base ${base} m and height ${height} m. Find (a) the area of one panel, and (b) the total area of both panels.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: {
        base: `${base} m`,
        height: `${height} m`,
      },
      alt: `Right-angled triangular dhoni sail panel with base ${base} m and height ${height} m.`,
    },
    answerLines: 3,
    answer: `(a) ${oneArea} m²; (b) ${totalArea} m²`,
    workingSteps: [
      `Area of one triangle = ½ × ${base} × ${height} = ${oneArea} m².`,
      `Two identical triangles form a full ${base} m × ${height} m rectangle: 2 × ${oneArea} = ${totalArea} m².`,
    ],
    marks: 3,
  };
}

function buildChallengeCompareSquareAndRect(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const side = rng.pick([6, 8, 10, 12]);
  const delta = rng.pick([2, 3, 4]);
  const rectL = side + delta;
  const rectW = side - delta;
  const sqArea = calcRectArea(side, side);
  const rectArea = calcRectArea(rectL, rectW);
  const perim = calcRectPerimeter(side, side);
  const student = nextStudent(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `${student} compares a ${side} m × ${side} m square garden with a ${rectL} m × ${rectW} m rectangular garden. Show that both have the same perimeter, then find which garden has the greater area and by how many m².`,
    answerLines: 3,
    answer: `Both have perimeter ${perim} m; the square has greater area by ${sqArea - rectArea} m² (${sqArea} m² vs ${rectArea} m²)`,
    workingSteps: [
      `Square perimeter = 4 × ${side} = ${perim} m; Rectangle perimeter = 2 × (${rectL} + ${rectW}) = ${perim} m.`,
      `Square area = ${side} × ${side} = ${sqArea} m²; Rectangle area = ${rectL} × ${rectW} = ${rectArea} m².`,
      `Difference = ${sqArea} − ${rectArea} = ${sqArea - rectArea} m² in favour of the square.`,
    ],
    marks: 3,
  };
}

function buildChallengeOuterMinusCutout(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [totalW, totalH, topLeftW, rightH] = rng.pick(CHALLENGE_L_SHAPES);
  const m = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);
  const outerArea = m.totalW * m.totalH;
  const cutoutArea = m.innerHoriz * m.innerVert;
  const island = nextIsland(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `A school courtyard in ${island.display} was a ${m.totalW} m by ${m.totalH} m rectangle before a ${m.innerHoriz} m by ${m.innerVert} m rectangular corner was fenced off for a flowerbed. Use subtraction to find the remaining L-shaped courtyard area, and state its perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      splitLine: true,
      dimensions: {
        left: `${m.totalH} m`,
        bottom: `${m.totalW} m`,
        topLeft: `${m.topLeftW} m`,
        innerVert: `${m.innerVert} m`,
        innerHoriz: `${m.innerHoriz} m`,
        right: `${m.rightH} m`,
      },
      alt: `L-shaped school courtyard formed by removing a ${m.innerHoriz} m by ${m.innerVert} m corner from a ${m.totalW} m by ${m.totalH} m rectangle.`,
    },
    answerLines: 3,
    answer: `Area = ${m.area} m², Perimeter = ${m.perimeter} m`,
    workingSteps: [
      `Full rectangle area = ${m.totalW} × ${m.totalH} = ${outerArea} m².`,
      `Removed corner area = ${m.innerHoriz} × ${m.innerVert} = ${cutoutArea} m²; Remaining area = ${outerArea} − ${cutoutArea} = ${m.area} m².`,
      `Perimeter = 2 × (${m.totalW} + ${m.totalH}) = ${m.perimeter} m.`,
    ],
    marks: 3,
  };
}

function buildChallengeSquareFromPerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const side = rng.int(6, 13);
  const perim = side * 4;
  const area = side * side;
  const student = nextStudent(state);

  return {
    id: `mgm423-q${qNum}`,
    number: qNum,
    prompt: `${student} uses ${perim} cm of decorative border strip to frame a square painting exactly around its outer edge. What is the side length and area of the painting?`,
    answerLines: 2,
    answer: `Side = ${side} cm, Area = ${area} cm²`,
    workingSteps: [
      `Side length of square = Perimeter ÷ 4 = ${perim} ÷ 4 = ${side} cm.`,
      `Area = ${side} cm × ${side} cm = ${area} cm².`,
    ],
    marks: 2,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportUnitGridRect,
    buildSupportDimensionedRect,
    buildSupportChooseUnit,
    buildSupportDimensionedSquare,
    buildSupportUnitGridLShape,
    buildSupportRealLifeRect,
  ],
  core: [
    buildCoreDimensionedLShape,
    buildCoreRightTriangleArea,
    buildCoreContextLShape,
    buildCoreUnitGridComposite,
    buildCoreRealLifeTriangleOrRect,
    buildCoreChooseUnitJustify,
  ],
  challenge: [
    buildChallengeMissingInnerSidesLShape,
    buildChallengeMissingSideFromArea,
    buildChallengeTwoTrianglesBanner,
    buildChallengeCompareSquareAndRect,
    buildChallengeOuterMinusCutout,
    buildChallengeSquareFromPerimeter,
  ],
};

export const mgm423Generator: GeneratorModule = {
  outcomeCode: 'MGM423',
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
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Find the area (in cm² or m²) and perimeter (in cm or m) of each shape. Remember: area uses square units, and perimeter uses linear units.',
      core:
        'Split composite L-shapes into two rectangles to find their total area, and add all outer side lengths to find the perimeter. Use ½ × base × height for right-angled triangles.',
      challenge:
        'Find any missing side lengths before calculating area and perimeter. Show clear splitting or subtraction steps for every composite figure.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Explain why area is measured in square units (cm² or m²) while perimeter is measured in linear units (cm or m).',
        'Show two different ways to split an L-shape into rectangles and explain why both give the same area.',
        'Why is the area of a right-angled triangle equal to half of the rectangle with the same base and height?',
      ],
    };
  },
};
