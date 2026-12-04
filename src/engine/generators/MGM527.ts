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
 * MGM527 (Grade 5 — Measurement and Geometry — Measurement (M)):
 * "Selects and uses appropriate units to estimate, measure, and solve problems
 * involving the calculations of perimeters of polygons and areas of composite figures."
 *
 * Covers NIE indicators MGM527.a–c:
 * - Perimeters of regular and irregular polygons (3 to 6 sides)
 * - Areas and perimeters of rectilinear L-shape composite figures
 * - Deducing missing edges on L-shapes (Core/Challenge) with splitLine in Answer Key
 */

export interface LShapeGeometry {
  left: number;
  bottom: number;
  topLeft: number;
  innerVert: number;
  innerHoriz: number;
  right: number;
}

export function createLShapeGeometry(
  topLeft: number,
  innerHoriz: number,
  innerVert: number,
  right: number,
): LShapeGeometry {
  const bottom = topLeft + innerHoriz;
  const left = innerVert + right;
  return { left, bottom, topLeft, innerVert, innerHoriz, right };
}

export function lShapeArea(g: LShapeGeometry): number {
  return g.topLeft * g.left + g.innerHoriz * g.right;
}

export function lShapePerimeter(g: LShapeGeometry): number {
  return g.left + g.bottom + g.topLeft + g.innerVert + g.innerHoriz + g.right;
}

export function polygonPerimeter(sides: readonly number[]): number {
  return sides.reduce((acc, s) => acc + s, 0);
}

function buildPolygonDims(
  sides: readonly (number | '?')[],
  unit: string,
): Record<string, string> {
  const dims: Record<string, string> = {};
  sides.forEach((s, idx) => {
    dims[`s${idx + 1}`] = s === '?' ? '?' : `${s} ${unit}`;
  });
  return dims;
}

function buildLShapeDims(
  g: LShapeGeometry,
  unit: string,
  hiddenKeys: readonly (keyof LShapeGeometry)[] = [],
): Record<string, string> {
  const hidden = new Set(hiddenKeys);
  const fmt = (key: keyof LShapeGeometry) =>
    hidden.has(key) ? '?' : `${g[key]} ${unit}`;
  return {
    left: fmt('left'),
    bottom: fmt('bottom'),
    topLeft: fmt('topLeft'),
    innerVert: fmt('innerVert'),
    innerHoriz: fmt('innerHoriz'),
    right: fmt('right'),
  };
}

function sampleLShape(rng: Rng, minEdge: number, maxEdge: number): LShapeGeometry {
  const topLeft = rng.int(minEdge, maxEdge);
  const innerHoriz = rng.int(minEdge, maxEdge);
  const innerVert = rng.int(minEdge, maxEdge);
  const right = rng.int(minEdge, maxEdge);
  return createLShapeGeometry(topLeft, innerHoriz, innerVert, right);
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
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

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportRegularPolygon(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const shapes = [
    { name: 'equilateral triangle', sides: 3 },
    { name: 'regular pentagon', sides: 5 },
    { name: 'regular hexagon', sides: 6 },
  ] as const;
  const spec = shapes[state.variantCounter % shapes.length];
  state.variantCounter += 1;
  const sideLen = rng.int(4, 12);
  const sideArr = Array.from({ length: spec.sides }, () => sideLen);
  const perim = polygonPerimeter(sideArr);
  const unit = 'cm';

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `Find the perimeter of the ${spec.name} below, where each of the ${spec.sides} equal sides measures ${sideLen} ${unit}.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: buildPolygonDims(sideArr, unit),
      alt: `Regular ${spec.name} with all ${spec.sides} sides measuring ${sideLen} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `A ${spec.name} has ${spec.sides} equal sides of ${sideLen} ${unit}.`,
      `Perimeter = ${spec.sides} × ${sideLen} = ${perim} ${unit}.`,
    ],
    marks: 1,
  };
}

function buildSupportIrregularPolygon(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isQuad = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const unit = 'cm';

  if (isQuad) {
    const sides = [rng.int(5, 11), rng.int(4, 9), rng.int(6, 12), rng.int(4, 10)];
    const perim = polygonPerimeter(sides);
    const figLabel = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);
    return {
      id: `mgm527-q${qNum}`,
      number: qNum,
      prompt: `Calculate the perimeter of irregular quadrilateral ${figLabel} with side lengths ${sides.map((s) => `${s} ${unit}`).join(', ')}.`,
      visual: {
        type: 'composite-grid',
        variant: 'dimensioned',
        shape: 'polygon',
        dimensions: buildPolygonDims(sides, unit),
        alt: `Irregular quadrilateral ${figLabel} with sides ${sides.join(', ')} ${unit}.`,
      },
      answerLines: 2,
      answer: `${perim} ${unit}`,
      workingSteps: [
        `Add all four side lengths: ${sides.join(' + ')}.`,
        `Perimeter = ${perim} ${unit}.`,
      ],
      marks: 1,
    };
  }

  // Valid scalene triangle satisfying triangle inequality
  const a = rng.int(6, 11);
  const b = rng.int(5, 10);
  const c = rng.int(Math.abs(a - b) + 2, a + b - 2);
  const sides = [a, b, c];
  const perim = polygonPerimeter(sides);
  const figLabel = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `Find the perimeter of triangle ${figLabel} with side lengths ${a} ${unit}, ${b} ${unit}, and ${c} ${unit}.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: buildPolygonDims(sides, unit),
      alt: `Triangle ${figLabel} with sides ${a} ${unit}, ${b} ${unit}, and ${c} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `Perimeter = ${a} + ${b} + ${c} = ${perim} ${unit}.`,
    ],
    marks: 1,
  };
}

function buildSupportLShapePerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 2, 6);
  const perim = lShapePerimeter(g);
  const unit = 'cm';
  const island = nextIsland(state);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `All six outer edges of this L-shaped classroom mat from ${island.display} are labelled below. Find its total perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, []),
      splitLine: true,
      alt: `L-shape with edges left ${g.left}, bottom ${g.bottom}, topLeft ${g.topLeft}, innerVert ${g.innerVert}, innerHoriz ${g.innerHoriz}, right ${g.right} ${unit}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `Add all six edges around the outside: ${g.left} + ${g.bottom} + ${g.topLeft} + ${g.innerVert} + ${g.innerHoriz} + ${g.right}.`,
      `Perimeter = ${perim} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildSupportLShapeArea(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 2, 6);
  const areaLeft = g.topLeft * g.left;
  const areaRight = g.innerHoriz * g.right;
  const totalArea = lShapeArea(g);
  const unit = 'cm';
  const figLabel = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `Split L-shape ${figLabel} into two rectangles to calculate its total area in ${unit}².`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, []),
      splitLine: true,
      alt: `L-shape ${figLabel} with edges left ${g.left}, bottom ${g.bottom}, topLeft ${g.topLeft}, innerVert ${g.innerVert}, innerHoriz ${g.innerHoriz}, right ${g.right} ${unit}.`,
    },
    answerLines: 3,
    answer: `${totalArea} ${unit}²`,
    workingSteps: [
      `Left rectangle area = ${g.topLeft} × ${g.left} = ${areaLeft} ${unit}².`,
      `Right rectangle area = ${g.innerHoriz} × ${g.right} = ${areaRight} ${unit}².`,
      `Total area = ${areaLeft} + ${areaRight} = ${totalArea} ${unit}².`,
    ],
    marks: 2,
  };
}

function buildSupportGardenFenceWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const sides = rng.pick([5, 6] as const);
  const name = sides === 5 ? 'regular pentagon' : 'regular hexagon';
  const edge = rng.int(5, 14);
  const perim = sides * edge;

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `${student} wants to put a wooden border around a ${name}-shaped flowerbed at a school in ${island.display}. Each side of the flowerbed is ${edge} m long. How many metres of border are needed?`,
    answerLines: 2,
    answer: `${perim} m`,
    workingSteps: [
      `A ${name} has ${sides} equal sides.`,
      `Perimeter = ${sides} × ${edge} m = ${perim} m.`,
    ],
    marks: 2,
  };
}

function buildSupportTwoRectCompositeWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const l1 = rng.int(6, 12);
  const w1 = rng.int(4, 8);
  const l2 = rng.int(3, 7);
  const w2 = rng.int(2, 5);
  const a1 = l1 * w1;
  const a2 = l2 * w2;
  const total = a1 + a2;

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `A school assembly area in ${island.display} is made of a rectangular hall (${l1} m × ${w1} m) joined to a rectangular stage (${l2} m × ${w2} m). What is the total floor area?`,
    answerLines: 3,
    answer: `${total} m²`,
    workingSteps: [
      `Hall area = ${l1} × ${w1} = ${a1} m².`,
      `Stage area = ${l2} × ${w2} = ${a2} m².`,
      `Total area = ${a1} + ${a2} = ${total} m².`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreIrregularPolygon(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isHex = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const count = isHex ? 6 : 5;
  const name = isHex ? 'irregular hexagon' : 'irregular pentagon';
  const unit = 'm';
  const sides = Array.from({ length: count }, () => rng.int(4, 15));
  const perim = polygonPerimeter(sides);
  const island = nextIsland(state);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `The diagram below shows an ${name} courtyard in ${island.display}. Calculate its perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: buildPolygonDims(sides, unit),
      alt: `${name} with side lengths ${sides.map((s) => `${s} ${unit}`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `${perim} ${unit}`,
    workingSteps: [
      `Add all ${count} sides: ${sides.join(' + ')}.`,
      `Perimeter = ${perim} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildCoreLShapeMissingInnerHoriz(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 3, 9);
  const area = lShapeArea(g);
  const perim = lShapePerimeter(g);
  const unit = 'cm';
  const figLabel = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `Find the missing horizontal edge (?) on composite figure ${figLabel}, then calculate both its perimeter and its total area.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, ['innerHoriz']),
      splitLine: true,
      alt: `L-shape ${figLabel} with left ${g.left} ${unit}, bottom ${g.bottom} ${unit}, topLeft ${g.topLeft} ${unit}, innerVert ${g.innerVert} ${unit}, right ${g.right} ${unit}, and missing innerHoriz edge.`,
    },
    answerLines: 3,
    answer: `Missing edge = ${g.innerHoriz} ${unit}; Perimeter = ${perim} ${unit}; Area = ${area} ${unit}²`,
    workingSteps: [
      `Missing horizontal edge = ${g.bottom} − ${g.topLeft} = ${g.innerHoriz} ${unit}.`,
      `Perimeter = ${g.left} + ${g.bottom} + ${g.topLeft} + ${g.innerVert} + ${g.innerHoriz} + ${g.right} = ${perim} ${unit}.`,
      `Area = (${g.topLeft} × ${g.left}) + (${g.innerHoriz} × ${g.right}) = ${g.topLeft * g.left} + ${g.innerHoriz * g.right} = ${area} ${unit}².`,
    ],
    marks: 3,
  };
}

function buildCoreLShapeMissingInnerVert(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 3, 9);
  const area = lShapeArea(g);
  const perim = lShapePerimeter(g);
  const unit = 'm';
  const island = nextIsland(state);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `The plan below shows an L-shaped jetty deck in ${island.display}. Deduce the missing vertical edge (?), then find the deck's area and perimeter.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, ['innerVert']),
      splitLine: true,
      alt: `L-shaped jetty deck with left ${g.left} ${unit}, bottom ${g.bottom} ${unit}, topLeft ${g.topLeft} ${unit}, innerHoriz ${g.innerHoriz} ${unit}, right ${g.right} ${unit}, and missing innerVert edge.`,
    },
    answerLines: 3,
    answer: `Missing edge = ${g.innerVert} ${unit}; Area = ${area} ${unit}²; Perimeter = ${perim} ${unit}`,
    workingSteps: [
      `Missing vertical edge = ${g.left} − ${g.right} = ${g.innerVert} ${unit}.`,
      `Area = (${g.topLeft} × ${g.left}) + (${g.innerHoriz} × ${g.right}) = ${g.topLeft * g.left} + ${g.innerHoriz * g.right} = ${area} ${unit}².`,
      `Perimeter = ${g.left} + ${g.bottom} + ${g.topLeft} + ${g.innerVert} + ${g.innerHoriz} + ${g.right} = ${perim} ${unit}.`,
    ],
    marks: 3,
  };
}

function buildCoreRegularPolygonSideFromPerim(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const shapes = [
    { name: 'regular pentagon', sides: 5 },
    { name: 'regular hexagon', sides: 6 },
    { name: 'equilateral triangle', sides: 3 },
  ] as const;
  const spec = shapes[state.variantCounter % shapes.length];
  state.variantCounter += 1;
  const sideLen = rng.int(6, 18);
  const perim = spec.sides * sideLen;

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `${student} draws a ${spec.name} with a total perimeter of ${perim} cm. What is the length of one side?`,
    answerLines: 2,
    answer: `${sideLen} cm`,
    workingSteps: [
      `A ${spec.name} has ${spec.sides} equal sides.`,
      `One side = ${perim} ÷ ${spec.sides} = ${sideLen} cm.`,
    ],
    marks: 2,
  };
}

function buildCorePolygonMissingSide(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const unit = 'cm';
  const s1 = rng.int(5, 11);
  const s2 = rng.int(6, 12);
  const s3 = rng.int(5, 10);
  const s4 = rng.int(4, 11);
  const s5 = rng.int(6, 12);
  const total = s1 + s2 + s3 + s4 + s5;
  const knownSum = s1 + s2 + s3 + s4;

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `The pentagon below has a total perimeter of ${total} ${unit}. Find the length of the unknown side marked '?'.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: buildPolygonDims([s1, s2, s3, s4, '?'], unit),
      alt: `Pentagon with four known sides (${s1}, ${s2}, ${s3}, ${s4} ${unit}) and one unknown side.`,
    },
    answerLines: 2,
    answer: `${s5} ${unit}`,
    workingSteps: [
      `Sum of the 4 known sides = ${s1} + ${s2} + ${s3} + ${s4} = ${knownSum} ${unit}.`,
      `Unknown side = ${total} − ${knownSum} = ${s5} ${unit}.`,
    ],
    marks: 2,
  };
}

function buildCoreSchoolCompoundLShape(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 4, 10);
  const area = lShapeArea(g);
  const unit = 'm';
  const island = nextIsland(state);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `A school compound in ${island.display} has the L-shaped layout shown below. Deduce the missing edge (?) and calculate the total area of the compound.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, ['innerHoriz']),
      splitLine: true,
      alt: `L-shaped school compound with missing innerHoriz edge.`,
    },
    answerLines: 3,
    answer: `${area} ${unit}²`,
    workingSteps: [
      `Missing horizontal edge = ${g.bottom} − ${g.topLeft} = ${g.innerHoriz} ${unit}.`,
      `Split vertically: (${g.topLeft} × ${g.left}) + (${g.innerHoriz} × ${g.right}) = ${g.topLeft * g.left} + ${g.innerHoriz * g.right} = ${area} ${unit}².`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeLShapeTwoMissing(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 4, 11);
  const area = lShapeArea(g);
  const perim = lShapePerimeter(g);
  const unit = 'm';
  const figLabel = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `Two inner edges are missing on L-shaped courtyard ${figLabel} below. Deduce both missing lengths, then find the courtyard's perimeter and total area.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, ['innerHoriz', 'innerVert']),
      splitLine: true,
      alt: `L-shape ${figLabel} with outer edges left ${g.left}, bottom ${g.bottom}, topLeft ${g.topLeft}, right ${g.right} ${unit}, and both inner edges hidden.`,
    },
    answerLines: 3,
    answer: `Missing edges = ${g.innerVert} ${unit} and ${g.innerHoriz} ${unit}; Perimeter = ${perim} ${unit}; Area = ${area} ${unit}²`,
    workingSteps: [
      `Missing vertical edge = ${g.left} − ${g.right} = ${g.innerVert} ${unit}; missing horizontal edge = ${g.bottom} − ${g.topLeft} = ${g.innerHoriz} ${unit}.`,
      `Perimeter = 2 × (${g.left} + ${g.bottom}) = ${perim} ${unit}.`,
      `Area = (${g.topLeft} × ${g.left}) + (${g.innerHoriz} × ${g.right}) = ${g.topLeft * g.left} + ${g.innerHoriz * g.right} = ${area} ${unit}².`,
    ],
    marks: 4,
  };
}

function buildChallengeLShapeFencingCost(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 4, 10);
  const perim = lShapePerimeter(g);
  const costPerM = rng.pick([25, 30, 40, 50]);
  const totalCost = perim * costPerM;
  const island = nextIsland(state);
  const unit = 'm';

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `An island council in ${island.display} builds a safety railing around the entire perimeter of the L-shaped jetty below. Deduce the missing edge (?) and find the total cost if railing costs MVR ${costPerM} per metre.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, ['innerHoriz']),
      splitLine: true,
      alt: `L-shaped jetty with missing innerHoriz edge for railing cost calculation.`,
    },
    answerLines: 3,
    answer: `Perimeter = ${perim} m; Cost = MVR ${totalCost.toLocaleString('en-US')}`,
    workingSteps: [
      `Missing edge = ${g.bottom} − ${g.topLeft} = ${g.innerHoriz} m.`,
      `Perimeter = ${g.left} + ${g.bottom} + ${g.topLeft} + ${g.innerVert} + ${g.innerHoriz} + ${g.right} = ${perim} m.`,
      `Total cost = ${perim} × MVR ${costPerM} = MVR ${totalCost.toLocaleString('en-US')}.`,
    ],
    marks: 4,
  };
}

function buildChallengeLShapeTilingCost(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 3, 9);
  const area = lShapeArea(g);
  const costPerSqM = rng.pick([40, 50, 60, 80]);
  const totalCost = area * costPerSqM;
  const island = nextIsland(state);
  const unit = 'm';

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `A mosque veranda in ${island.display} has the L-shaped floor plan below. Deduce the missing vertical edge (?), calculate the total floor area, and find the tiling cost at MVR ${costPerSqM} per m².`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, ['innerVert']),
      splitLine: true,
      alt: `L-shaped veranda floor plan with missing innerVert edge.`,
    },
    answerLines: 3,
    answer: `Area = ${area} m²; Cost = MVR ${totalCost.toLocaleString('en-US')}`,
    workingSteps: [
      `Missing vertical edge = ${g.left} − ${g.right} = ${g.innerVert} m.`,
      `Area = (${g.topLeft} × ${g.left}) + (${g.innerHoriz} × ${g.right}) = ${g.topLeft * g.left} + ${g.innerHoriz * g.right} = ${area} m².`,
      `Total tiling cost = ${area} × MVR ${costPerSqM} = MVR ${totalCost.toLocaleString('en-US')}.`,
    ],
    marks: 4,
  };
}

function buildChallengeHexagonMissingSide(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const unit = 'm';
  const known = [
    rng.int(5, 13),
    rng.int(6, 14),
    rng.int(4, 12),
    rng.int(7, 15),
    rng.int(5, 12),
  ];
  const missing = rng.int(6, 16);
  const total = polygonPerimeter(known) + missing;
  const knownSum = polygonPerimeter(known);
  const island = nextIsland(state);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `The 6-sided park boundary in ${island.display} shown below has a total perimeter of ${total} ${unit}. Find the length of the unknown side marked '?'.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: buildPolygonDims([...known, '?'], unit),
      alt: `Irregular hexagon with 5 known sides and 1 unknown side.`,
    },
    answerLines: 2,
    answer: `${missing} ${unit}`,
    workingSteps: [
      `Sum of 5 known sides = ${known.join(' + ')} = ${knownSum} ${unit}.`,
      `Missing side = ${total} − ${knownSum} = ${missing} ${unit}.`,
    ],
    marks: 3,
  };
}

function buildChallengeLShapeMissingOuter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 3, 8);
  const hideLeft = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const hiddenKey: keyof LShapeGeometry = hideLeft ? 'left' : 'bottom';
  const missingVal = g[hiddenKey];
  const area = lShapeArea(g);
  const perim = lShapePerimeter(g);
  const unit = 'cm';
  const figLabel = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  const deduceStep = hideLeft
    ? `Missing outer left edge = ${g.innerVert} + ${g.right} = ${g.left} ${unit}.`
    : `Missing outer bottom edge = ${g.topLeft} + ${g.innerHoriz} = ${g.bottom} ${unit}.`;

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `On L-shape ${figLabel} below, one outer edge is marked '?'. Deduce its length, then calculate the area and perimeter of the figure.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: buildLShapeDims(g, unit, [hiddenKey]),
      splitLine: true,
      alt: `L-shape ${figLabel} with missing outer ${hiddenKey} edge.`,
    },
    answerLines: 3,
    answer: `Missing edge = ${missingVal} ${unit}; Area = ${area} ${unit}²; Perimeter = ${perim} ${unit}`,
    workingSteps: [
      deduceStep,
      `Area = (${g.topLeft} × ${g.left}) + (${g.innerHoriz} × ${g.right}) = ${g.topLeft * g.left} + ${g.innerHoriz * g.right} = ${area} ${unit}².`,
      `Perimeter = 2 × (${g.left} + ${g.bottom}) = ${perim} ${unit}.`,
    ],
    marks: 4,
  };
}

function buildChallengeCutoutComparison(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = sampleLShape(rng, 4, 9);
  const fullRectArea = g.bottom * g.left;
  const cutoutArea = g.innerHoriz * g.innerVert;
  const lArea = lShapeArea(g);
  const rectPerim = 2 * (g.bottom + g.left);
  const student = nextStudent(state);

  return {
    id: `mgm527-q${qNum}`,
    number: qNum,
    prompt: `${student} cuts a ${g.innerHoriz} cm × ${g.innerVert} cm rectangular corner out of a ${g.bottom} cm × ${g.left} cm poster board to make an L-shape. Find (a) the area of the remaining L-shape, and (b) its perimeter.`,
    answerLines: 3,
    answer: `(a) ${lArea} cm²; (b) ${rectPerim} cm`,
    workingSteps: [
      `Original rectangle area = ${g.bottom} × ${g.left} = ${fullRectArea} cm²; cut-out area = ${g.innerHoriz} × ${g.innerVert} = ${cutoutArea} cm².`,
      `Remaining area = ${fullRectArea} − ${cutoutArea} = ${lArea} cm².`,
      `Cutting out a corner leaves the perimeter unchanged: 2 × (${g.bottom} + ${g.left}) = ${rectPerim} cm.`,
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
    buildSupportRegularPolygon,
    buildSupportIrregularPolygon,
    buildSupportLShapePerimeter,
    buildSupportLShapeArea,
    buildSupportGardenFenceWord,
    buildSupportTwoRectCompositeWord,
  ],
  core: [
    buildCoreIrregularPolygon,
    buildCoreLShapeMissingInnerHoriz,
    buildCoreLShapeMissingInnerVert,
    buildCoreRegularPolygonSideFromPerim,
    buildCorePolygonMissingSide,
    buildCoreSchoolCompoundLShape,
  ],
  challenge: [
    buildChallengeLShapeTwoMissing,
    buildChallengeLShapeFencingCost,
    buildChallengeLShapeTilingCost,
    buildChallengeHexagonMissingSide,
    buildChallengeLShapeMissingOuter,
    buildChallengeCutoutComparison,
  ],
};

export const mgm527Generator: GeneratorModule = {
  outcomeCode: 'MGM527',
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
      while (state.usedPrompts.has(item.prompt) && attempts < 10) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Find the perimeter of each polygon by adding all outer side lengths. For L-shapes, split the figure into two rectangles to calculate the total area.',
      core:
        'First deduce any missing edge marked "?" using opposite parallel sides. Then calculate the perimeter (in cm or m) and area (in cm² or m²).',
      challenge:
        'Deduce all unknown edges carefully before splitting each composite figure into rectangles. Show every step, including MVR cost calculations.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Explain two different ways you can split an L-shape into rectangles (or subtract a cut-out) to verify that you get the exact same area.',
        'Why does cutting a rectangular corner out of a rectangle decrease its area while keeping its perimeter the same?',
        'How do opposite parallel edges help you deduce a missing side length on a rectilinear figure?',
      ],
    };
  },
};
