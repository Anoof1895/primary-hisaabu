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
 * MGM424 (Grade 4 — Measurement and Geometry — Measurement (M)):
 * "Selects and uses the appropriate unit and tools and measures perimeters of basic shapes."
 *
 * Covers NIE indicators MGM424.a–c:
 * - Measuring and calculating perimeters of basic shapes using LINEAR units (cm, m)
 * - NEVER uses square units (cm² / m²) for perimeter
 * - Investigating shapes with the SAME perimeter but DIFFERENT dimensions
 * - Selecting appropriate linear units (cm vs m) and measuring tools (ruler, tape measure, trundle wheel)
 */

export function calcPolygonPerimeter(sides: readonly number[]): number {
  return sides.reduce((sum, s) => sum + s, 0);
}

/**
 * Returns all distinct whole-number rectangle pairs [length, width] (length >= width >= 1)
 * that have the given even perimeter.
 */
export function rectanglesWithPerimeter(
  perimeter: number,
): Array<[number, number]> {
  if (perimeter < 4 || perimeter % 2 !== 0) {
    return [];
  }
  const half = perimeter / 2;
  const pairs: Array<[number, number]> = [];
  for (let w = 1; w <= Math.floor(half / 2); w++) {
    const l = half - w;
    pairs.push([l, w]);
  }
  return pairs;
}

interface PerimeterUnitScenario {
  object: string;
  unit: 'cm' | 'm';
  tool: string;
  reason: string;
}

const PERIMETER_UNIT_SCENARIOS: readonly PerimeterUnitScenario[] = [
  {
    object: 'the outer edge of a Mathematics exercise book',
    unit: 'cm',
    tool: '30 cm ruler',
    reason: 'An exercise book is small and measured in centimetres using a 30 cm ruler.',
  },
  {
    object: 'the fence around an island school garden',
    unit: 'm',
    tool: 'measuring tape or trundle wheel',
    reason: 'A school garden is several metres long, so metres and a tape measure or trundle wheel are best.',
  },
  {
    object: 'the wooden frame of a classroom noticeboard',
    unit: 'cm',
    tool: 'metre ruler or measuring tape',
    reason: 'A noticeboard frame is conveniently measured in centimetres.',
  },
  {
    object: 'the boundary line of a school football court',
    unit: 'm',
    tool: 'trundle wheel or long measuring tape',
    reason: 'A football court is large, so metres are the appropriate linear unit.',
  },
  {
    object: 'the border of a rectangular birthday card',
    unit: 'cm',
    tool: '30 cm ruler',
    reason: 'A card is small, so centimetres with a 30 cm ruler give an accurate perimeter.',
  },
  {
    object: 'the outer wall of a school assembly hall',
    unit: 'm',
    tool: 'measuring tape or trundle wheel',
    reason: 'A building wall spans many metres, so metres are the right linear unit.',
  },
  {
    object: 'the edge of a student whiteboard',
    unit: 'cm',
    tool: '30 cm ruler',
    reason: 'A mini whiteboard is compact and best measured in centimetres.',
  },
  {
    object: 'the walking path around an island park',
    unit: 'm',
    tool: 'trundle wheel',
    reason: 'An island park path is long, so metres with a trundle wheel are suitable.',
  },
];

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  scenarios: PerimeterUnitScenario[];
  scenarioIndex: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    scenarios: rng.shuffle(PERIMETER_UNIT_SCENARIOS),
    scenarioIndex: 0,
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

function nextScenario(state: GenerationState): PerimeterUnitScenario {
  const sc = state.scenarios[state.scenarioIndex % state.scenarios.length];
  state.scenarioIndex += 1;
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

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportRectPerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const length = rng.int(6, 14);
  const width = rng.int(2, Math.min(7, length - 1));
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;
  const perim = calcPolygonPerimeter([length, width, length, width]);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Find the perimeter of Rectangle ${String.fromCharCode(64 + qNum)} (${length} ${unit} by ${width} ${unit}) shown below. Remember to write the linear unit (${unit}).`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} ${unit}`,
        right: `${width} ${unit}`,
        bottom: `${length} ${unit}`,
        left: `${width} ${unit}`,
      },
      alt: `Rectangle with sides ${length} ${unit}, ${width} ${unit}, ${length} ${unit}, and ${width} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `Add all four outer side lengths: ${length} + ${width} + ${length} + ${width} = ${perim} ${unit}.`,
    ],
    marks: 1,
  };
}

function buildSupportTrianglePerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const triangles: readonly [number, number, number][] = [
    [5, 6, 7],
    [6, 8, 10],
    [4, 7, 8],
    [7, 9, 11],
    [5, 8, 9],
    [6, 6, 8],
    [9, 10, 12],
    [5, 12, 13],
  ];
  const [s1, s2, s3] = rng.pick(triangles);
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;
  const perim = calcPolygonPerimeter([s1, s2, s3]);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Calculate the perimeter of Triangle ${String.fromCharCode(64 + qNum)} (sides ${s1} ${unit}, ${s2} ${unit}, ${s3} ${unit}) by adding all three side lengths.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: {
        s1: `${s1} ${unit}`,
        s2: `${s2} ${unit}`,
        s3: `${s3} ${unit}`,
      },
      alt: `Triangle with side lengths ${s1} ${unit}, ${s2} ${unit}, and ${s3} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [`Perimeter = ${s1} + ${s2} + ${s3} = ${perim} ${unit}.`],
    marks: 1,
  };
}

function buildSupportGridPerimeter(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const dims: readonly [number, number][] = [
    [4, 2],
    [5, 2],
    [4, 3],
    [5, 3],
    [3, 3],
    [6, 2],
    [6, 3],
  ];
  const [w, h] = rng.pick(dims);
  const perim = 2 * (w + h);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Each grid edge measures 1 cm. Count around the outside edge of shaded Rectangle ${String.fromCharCode(64 + qNum)} to find its perimeter in cm.`,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: Math.max(7, w + 2),
      gridRows: Math.max(5, h + 2),
      shadedCells: buildRectCells(1, 1, w, h),
      unitLabel: '1 grid edge = 1 cm',
      alt: `Shaded ${w} cm by ${h} cm rectangle on a 1 cm grid.`,
    },
    answerLines: 2,
    answer: `${perim} cm`,
    workingSteps: [
      `Top = ${w} cm, bottom = ${w} cm, left = ${h} cm, right = ${h} cm.`,
      `Perimeter = ${w} + ${h} + ${w} + ${h} = ${perim} cm.`,
    ],
    marks: 1,
  };
}

function buildSupportChooseUnitAndTool(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const s1 = nextScenario(state);
  const s2 = nextScenario(state);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Choose the best linear unit (cm or m) and measuring tool to measure the perimeter of: (a) ${s1.object}, and (b) ${s2.object}.`,
    answerLines: 2,
    answer: `(a) ${s1.unit} (${s1.tool}); (b) ${s2.unit} (${s2.tool})`,
    workingSteps: [`(a) ${s1.reason}`, `(b) ${s2.reason}`],
    marks: 2,
  };
}

function buildSupportRegularPolygon(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const sideCount = state.variantCounter % 2 === 0 ? 5 : 6;
  state.variantCounter += 1;
  const shapeName = sideCount === 5 ? 'pentagon' : 'hexagon';
  const side = rng.int(3, 9);
  const unit = rng.pick(['cm', 'm'] as const);
  const perim = sideCount * side;

  const dims: Record<string, string> = {};
  for (let i = 1; i <= sideCount; i++) {
    dims[`s${i}`] = `${side} ${unit}`;
  }

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `All sides of regular ${shapeName} ${String.fromCharCode(64 + qNum)} measure ${side} ${unit}. Find its perimeter in ${unit}.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: dims,
      alt: `Regular ${shapeName} with every side measuring ${side} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `A regular ${shapeName} has ${sideCount} equal sides of ${side} ${unit}.`,
      `Perimeter = ${sideCount} × ${side} = ${perim} ${unit}.`,
    ],
    marks: 1,
  };
}

function buildSupportWordProblem(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const length = rng.int(8, 16);
  const width = rng.int(4, Math.min(9, length - 2));
  const perim = 2 * (length + width);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `${student} wants to put wooden edging around a rectangular school garden in ${island.display} that is ${length} m long and ${width} m wide. How many metres of edging are needed?`,
    answerLines: 2,
    answer: `${perim} m`,
    workingSteps: [
      `Opposite sides of a rectangle are equal: ${length} m, ${width} m, ${length} m, ${width} m.`,
      `Perimeter = 2 × (${length} + ${width}) = ${perim} m.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreSamePerimeterFromGrid(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const perim = rng.pick([12, 14, 16, 18]);
  const allPairs = rectanglesWithPerimeter(perim);
  const shown = allPairs[0]; // e.g. [5, 1] or [6, 1]
  const others = allPairs.slice(1);
  const [w, h] = shown;

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Find the perimeter of shaded Rectangle ${String.fromCharCode(64 + qNum)} (${w} cm × ${h} cm) below (1 grid edge = 1 cm). Then write the length and width of TWO different rectangles that have the exact same perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: Math.max(8, w + 2),
      gridRows: Math.max(4, h + 2),
      shadedCells: buildRectCells(1, 1, w, h),
      unitLabel: '1 grid edge = 1 cm',
      alt: `Shaded ${w} cm by ${h} cm rectangle with perimeter ${perim} cm on a 1 cm edge grid.`,
    },
    answerLines: 2,
    answer: `Perimeter = ${perim} cm; other rectangles: ${others
      .slice(0, 2)
      .map(([l, wd]) => `${l} cm × ${wd} cm`)
      .join(' and ')}`,
    workingSteps: [
      `Shown rectangle perimeter = 2 × (${w} + ${h}) = ${perim} cm (half-perimeter = ${perim / 2} cm).`,
      `Any pair of positive whole numbers adding to ${perim / 2} gives a rectangle with perimeter ${perim} cm: ${allPairs.map(([l, wd]) => `${l} cm × ${wd} cm`).join(', ')}.`,
    ],
    marks: 2,
  };
}

function buildCoreQuadrilateralPerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const s1 = rng.int(7, 13);
  const s2 = rng.int(5, 11);
  const s3 = rng.int(6, 12);
  const s4 = rng.int(4, 10);
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;
  const perim = calcPolygonPerimeter([s1, s2, s3, s4]);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Find the perimeter of four-sided Polygon ${String.fromCharCode(64 + qNum)} (sides ${s1} ${unit}, ${s2} ${unit}, ${s3} ${unit}, ${s4} ${unit}). Include the correct linear unit.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: {
        s1: `${s1} ${unit}`,
        s2: `${s2} ${unit}`,
        s3: `${s3} ${unit}`,
        s4: `${s4} ${unit}`,
      },
      alt: `Quadrilateral with sides ${s1} ${unit}, ${s2} ${unit}, ${s3} ${unit}, and ${s4} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `Add all four side lengths: ${s1} + ${s2} + ${s3} + ${s4} = ${perim} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildCoreDrawTwoSamePerimeter(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const perim = rng.pick([12, 14, 16, 18, 20]);
  const pairs = rectanglesWithPerimeter(perim);
  const examplePairs = pairs.slice(0, 2);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Sketch and label TWO rectangles with different dimensions that BOTH have a perimeter of ${perim} cm. Show the perimeter calculation for each rectangle.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Any two of: ${pairs.map(([l, w]) => `${l} cm × ${w} cm`).join(', ')} (e.g. ${examplePairs.map(([l, w]) => `${l} cm × ${w} cm`).join(' and ')})`,
    workingSteps: [
      `Half-perimeter = ${perim} ÷ 2 = ${perim / 2} cm, so length + width must equal ${perim / 2} cm.`,
      `Valid whole-number rectangles: ${pairs.map(([l, w]) => `${l} cm × ${w} cm (P = ${perim} cm)`).join('; ')}.`,
    ],
    marks: 2,
  };
}

function buildCoreVerifySamePerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const perim = rng.pick([16, 20, 24, 28]);
  const pairs = rectanglesWithPerimeter(perim);
  const [l1, w1] = pairs[0];
  const [l2, w2] = pairs[pairs.length - 1];
  const s1 = nextStudent(state);
  const s2 = nextStudent(state);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `${s1} builds a rectangular noticeboard frame measuring ${l1} cm by ${w1} cm. ${s2} builds a different frame measuring ${l2} cm by ${w2} cm. Calculate both perimeters and explain what you notice.`,
    answerLines: 2,
    answer: `Both frames have a perimeter of ${perim} cm despite having different dimensions.`,
    workingSteps: [
      `${s1}'s frame: 2 × (${l1} + ${w1}) = 2 × ${l1 + w1} = ${perim} cm.`,
      `${s2}'s frame: 2 × (${l2} + ${w2}) = 2 × ${l2 + w2} = ${perim} cm.`,
      `Different rectangles can share the exact same perimeter when their length + width sums are equal.`,
    ],
    marks: 2,
  };
}

function buildCoreChooseUnitExplain(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const s1 = nextScenario(state);
  const s2 = nextScenario(state);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `State whether centimetres (cm) or metres (m) is the better unit to measure the perimeter of (a) ${s1.object} and (b) ${s2.object}. Give a reason for each choice.`,
    answerLines: 3,
    answer: `(a) ${s1.unit}; (b) ${s2.unit}`,
    workingSteps: [`(a) ${s1.reason}`, `(b) ${s2.reason}`],
    marks: 2,
  };
}

function buildCoreNoticeboardRibbon(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const length = rng.int(45, 95);
  const width = rng.int(25, 42);
  const perim = 2 * (length + width);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `${student} is decorating a rectangular classroom display board at ${island.display} School. The board is ${length} cm long and ${width} cm wide. How many centimetres of ribbon are needed to go all the way around the border?`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} cm`,
        right: `${width} cm`,
      },
      alt: `Display board rectangle measuring ${length} cm by ${width} cm.`,
    },
    answerLines: 2,
    answer: `${perim} cm`,
    workingSteps: [
      `Perimeter = 2 × (${length} cm + ${width} cm) = 2 × ${length + width} cm = ${perim} cm.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeListAllRectangles(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const perim = rng.pick([14, 16, 18, 20, 22]);
  const pairs = rectanglesWithPerimeter(perim);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Find ALL different whole-number rectangles (length and width in cm) that have a perimeter of ${perim} cm. How many distinct rectangles are there?`,
    answerLines: 3,
    answer: `${pairs.length} rectangles: ${pairs.map(([l, w]) => `${l} cm × ${w} cm`).join(', ')}`,
    workingSteps: [
      `Half-perimeter = ${perim} ÷ 2 = ${perim / 2} cm, so length + width = ${perim / 2} cm.`,
      `List all distinct whole-number pairs adding to ${perim / 2}: ${pairs.map(([l, w]) => `${l} + ${w}`).join(', ')} (${pairs.length} rectangles).`,
    ],
    marks: 3,
  };
}

function buildChallengeMissingSideRect(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const length = rng.int(9, 18);
  const width = rng.int(4, Math.min(10, length - 2));
  const perim = 2 * (length + width);
  const unit = state.variantCounter % 2 === 0 ? 'm' : 'cm';
  state.variantCounter += 1;

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `The rectangle below has a total perimeter of ${perim} ${unit} and a length of ${length} ${unit}. Find the missing width (?).`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} ${unit}`,
        right: '?',
      },
      alt: `Rectangle with top length ${length} ${unit}, unknown width, and perimeter ${perim} ${unit}.`,
    },
    answerLines: 2,
    answer: `${width} ${unit}`,
    workingSteps: [
      `Half-perimeter (length + width) = ${perim} ÷ 2 = ${perim / 2} ${unit}.`,
      `Missing width = ${perim / 2} − ${length} = ${width} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildChallengeSamePerimeterSquare(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const side = rng.pick([6, 7, 8, 9, 10, 12]);
  const perim = side * 4;
  const delta = rng.pick([2, 3, 4]);
  const rectL = side + delta;
  const rectW = side - delta;
  const student = nextStudent(state);

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `${student} bends a piece of wire into a rectangle ${rectL} cm long and ${rectW} cm wide. Then ${student} straightens the same wire and reshapes it into a square. What is the side length of the square?`,
    answerLines: 3,
    answer: `${side} cm`,
    workingSteps: [
      `Wire length (perimeter of rectangle) = 2 × (${rectL} + ${rectW}) = ${perim} cm.`,
      `A square has 4 equal sides, so each side = ${perim} ÷ 4 = ${side} cm.`,
    ],
    marks: 3,
  };
}

function buildChallengeMissingPolygonSide(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const s1 = rng.int(6, 12);
  const s2 = rng.int(5, 11);
  const s3 = rng.int(7, 13);
  const s4 = rng.int(4, 10);
  const perim = calcPolygonPerimeter([s1, s2, s3, s4]);
  const unit = state.variantCounter % 2 === 0 ? 'cm' : 'm';
  state.variantCounter += 1;

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `This four-sided plot has a total perimeter of ${perim} ${unit}. Calculate the missing side length (?).`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: {
        s1: `${s1} ${unit}`,
        s2: `${s2} ${unit}`,
        s3: `${s3} ${unit}`,
        s4: '?',
      },
      alt: `Quadrilateral with three known sides ${s1} ${unit}, ${s2} ${unit}, ${s3} ${unit}, one missing side, and perimeter ${perim} ${unit}.`,
    },
    answerLines: 2,
    answer: `${s4} ${unit}`,
    workingSteps: [
      `Sum of the three known sides = ${s1} + ${s2} + ${s3} = ${s1 + s2 + s3} ${unit}.`,
      `Missing side = ${perim} − ${s1 + s2 + s3} = ${s4} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildChallengeGardenFenceWithGate(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const length = rng.int(12, 22);
  const width = rng.int(7, 11);
  const gate = rng.pick([2, 3]);
  const fullPerim = 2 * (length + width);
  const fenceNeeded = fullPerim - gate;

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `A rectangular vegetable garden on ${island.display} is ${length} m long and ${width} m wide. A fence is built all around the perimeter except for a ${gate} m wide gate entrance. How many metres of fencing are needed?`,
    answerLines: 3,
    answer: `${fenceNeeded} m`,
    workingSteps: [
      `Full perimeter of the garden = 2 × (${length} + ${width}) = ${fullPerim} m.`,
      `Subtract the ${gate} m gate opening: ${fullPerim} − ${gate} = ${fenceNeeded} m.`,
    ],
    marks: 3,
  };
}

function buildChallengeLShapeLinearPerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const configs: readonly [number, number, number, number][] = [
    [10, 7, 4, 3],
    [12, 8, 5, 3],
    [11, 6, 4, 2],
    [14, 9, 6, 4],
    [13, 8, 5, 3],
  ];
  const [totalW, totalH, topLeftW, rightH] = rng.pick(configs);
  const innerHoriz = totalW - topLeftW;
  const innerVert = totalH - rightH;
  const perim = 2 * (totalW + totalH);
  const unit = state.variantCounter % 2 === 0 ? 'm' : 'cm';
  state.variantCounter += 1;

  return {
    id: `mgm424-q${qNum}`,
    number: qNum,
    prompt: `Find the total perimeter of the L-shaped border below in ${unit}. Explain why it equals the perimeter of a ${totalW} ${unit} by ${totalH} ${unit} rectangle.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: {
        left: `${totalH} ${unit}`,
        bottom: `${totalW} ${unit}`,
        topLeft: `${topLeftW} ${unit}`,
        innerVert: `${innerVert} ${unit}`,
        innerHoriz: `${innerHoriz} ${unit}`,
        right: `${rightH} ${unit}`,
      },
      alt: `L-shape with outer width ${totalW} ${unit} and outer height ${totalH} ${unit}.`,
    },
    answerLines: 3,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `Add all 6 edges: ${totalH} + ${totalW} + ${rightH} + ${innerHoriz} + ${innerVert} + ${topLeftW} = ${perim} ${unit}.`,
      `Notice ${topLeftW} + ${innerHoriz} = ${totalW} ${unit} and ${innerVert} + ${rightH} = ${totalH} ${unit}, so the perimeter matches 2 × (${totalW} + ${totalH}) = ${perim} ${unit}.`,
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
    buildSupportRectPerimeter,
    buildSupportTrianglePerimeter,
    buildSupportGridPerimeter,
    buildSupportChooseUnitAndTool,
    buildSupportRegularPolygon,
    buildSupportWordProblem,
  ],
  core: [
    buildCoreSamePerimeterFromGrid,
    buildCoreQuadrilateralPerimeter,
    buildCoreDrawTwoSamePerimeter,
    buildCoreVerifySamePerimeter,
    buildCoreChooseUnitExplain,
    buildCoreNoticeboardRibbon,
  ],
  challenge: [
    buildChallengeListAllRectangles,
    buildChallengeMissingSideRect,
    buildChallengeSamePerimeterSquare,
    buildChallengeMissingPolygonSide,
    buildChallengeGardenFenceWithGate,
    buildChallengeLShapeLinearPerimeter,
  ],
};

export const mgm424Generator: GeneratorModule = {
  outcomeCode: 'MGM424',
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
        'Find the perimeter of each shape by adding all outer side lengths. Always record perimeter in linear units (cm or m).',
      core:
        'Calculate perimeters in linear units (cm or m), choose suitable measuring tools, and explore how different rectangles can have the exact same perimeter.',
      challenge:
        'Use half-perimeter reasoning and systematic listing to find missing sides and all rectangles sharing a given perimeter. Record every answer in linear units (cm or m).',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do we always measure perimeter in linear units like cm or m rather than square units?',
        'How can two rectangles have different lengths and widths yet have the exact same perimeter?',
        'Which measuring tool would you choose to measure the perimeter of your school playground, and why?',
      ],
    };
  },
};
