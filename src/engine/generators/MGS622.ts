import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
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
 * MGS622 (Grade 6 — Measurement and Geometry — Shapes (S), NIE p. 61):
 * "Identify and describe the line and rotational symmetry of polygons."
 *
 * Covers NIE indicators MGS622.a–c:
 * - Determining lines (axes) of symmetry and order of rotational symmetry of
 *   special quadrilaterals (square, rectangle, parallelogram, rhombus, trapezium, kite),
 *   triangles (equilateral, isosceles, scalene, right-angled) via `shape-geometry` SVGs,
 *   AND regular polygons (regular pentagon, regular hexagon, regular octagon)
 * - Calculating smallest angles of rotation (360° ÷ order)
 * - Using accurate symmetry vocabulary (axis/line of symmetry, center of rotation,
 *   order of rotational symmetry, regular vs irregular polygon)
 */

export type ShapeGeometryKind = Extract<
  QuestionVisual,
  { type: 'shape-geometry' }
>['shape'];

export interface PolygonSymmetrySpec {
  id: string;
  displayName: string;
  sides: number;
  lineSymmetry: number;
  rotationalOrder: number;
  visualShape?: ShapeGeometryKind;
  lineNote: string;
  rotationalNote: string;
}

export const SHAPE_GEOMETRY_SYMMETRY: Record<
  ShapeGeometryKind,
  PolygonSymmetrySpec & { visualShape: ShapeGeometryKind }
> = {
  square: {
    id: 'square',
    displayName: 'square',
    sides: 4,
    lineSymmetry: 4,
    rotationalOrder: 4,
    visualShape: 'square',
    lineNote: '4 lines of symmetry: 1 vertical, 1 horizontal, and 2 diagonals.',
    rotationalNote: 'Rotational order 4: matches itself every 90° (90°, 180°, 270°, 360°).',
  },
  rectangle: {
    id: 'rectangle',
    displayName: 'rectangle',
    sides: 4,
    lineSymmetry: 2,
    rotationalOrder: 2,
    visualShape: 'rectangle',
    lineNote: '2 lines of symmetry through opposite midpoints (vertical and horizontal; diagonals are not mirror lines).',
    rotationalNote: 'Rotational order 2: matches itself at 180° and 360°.',
  },
  parallelogram: {
    id: 'parallelogram',
    displayName: 'parallelogram',
    sides: 4,
    lineSymmetry: 0,
    rotationalOrder: 2,
    visualShape: 'parallelogram',
    lineNote: '0 lines of symmetry: no fold maps both halves onto each other.',
    rotationalNote: 'Rotational order 2: matches itself after a half-turn (180°) and full turn (360°).',
  },
  rhombus: {
    id: 'rhombus',
    displayName: 'rhombus',
    sides: 4,
    lineSymmetry: 2,
    rotationalOrder: 2,
    visualShape: 'rhombus',
    lineNote: '2 lines of symmetry running along its two diagonals.',
    rotationalNote: 'Rotational order 2: matches itself at 180° and 360°.',
  },
  trapezium: {
    id: 'trapezium',
    displayName: 'isosceles trapezium',
    sides: 4,
    lineSymmetry: 1,
    rotationalOrder: 1,
    visualShape: 'trapezium',
    lineNote: '1 vertical line of symmetry joining the midpoints of the two parallel sides.',
    rotationalNote: 'Rotational order 1: only matches itself after a full 360° turn.',
  },
  kite: {
    id: 'kite',
    displayName: 'kite',
    sides: 4,
    lineSymmetry: 1,
    rotationalOrder: 1,
    visualShape: 'kite',
    lineNote: '1 line of symmetry along the main vertical diagonal between unequal vertex angles.',
    rotationalNote: 'Rotational order 1: only matches itself after a full 360° turn.',
  },
  'equilateral-triangle': {
    id: 'equilateral-triangle',
    displayName: 'equilateral triangle',
    sides: 3,
    lineSymmetry: 3,
    rotationalOrder: 3,
    visualShape: 'equilateral-triangle',
    lineNote: '3 lines of symmetry, each from a vertex to the midpoint of the opposite side.',
    rotationalNote: 'Rotational order 3: matches itself every 120° (120°, 240°, 360°).',
  },
  'isosceles-triangle': {
    id: 'isosceles-triangle',
    displayName: 'isosceles triangle',
    sides: 3,
    lineSymmetry: 1,
    rotationalOrder: 1,
    visualShape: 'isosceles-triangle',
    lineNote: '1 vertical line of symmetry from the apex to the midpoint of the base.',
    rotationalNote: 'Rotational order 1: only matches itself after a full 360° turn.',
  },
  'scalene-triangle': {
    id: 'scalene-triangle',
    displayName: 'scalene triangle',
    sides: 3,
    lineSymmetry: 0,
    rotationalOrder: 1,
    visualShape: 'scalene-triangle',
    lineNote: '0 lines of symmetry because all three sides have different lengths.',
    rotationalNote: 'Rotational order 1: only matches itself after a full 360° turn.',
  },
  'right-triangle': {
    id: 'right-triangle',
    displayName: 'scalene right-angled triangle',
    sides: 3,
    lineSymmetry: 0,
    rotationalOrder: 1,
    visualShape: 'right-triangle',
    lineNote: '0 lines of symmetry because all three sides (3-4-5 proportions) are unequal.',
    rotationalNote: 'Rotational order 1: only matches itself after a full 360° turn.',
  },
};

export const REGULAR_POLYGON_SYMMETRY: readonly PolygonSymmetrySpec[] = [
  {
    id: 'regular-pentagon',
    displayName: 'regular pentagon',
    sides: 5,
    lineSymmetry: 5,
    rotationalOrder: 5,
    lineNote: '5 lines of symmetry, each from a vertex to the midpoint of the opposite side.',
    rotationalNote: 'Rotational order 5: matches itself every 360° ÷ 5 = 72°.',
  },
  {
    id: 'regular-hexagon',
    displayName: 'regular hexagon',
    sides: 6,
    lineSymmetry: 6,
    rotationalOrder: 6,
    lineNote: '6 lines of symmetry: 3 through opposite vertices and 3 through midpoints of opposite sides.',
    rotationalNote: 'Rotational order 6: matches itself every 360° ÷ 6 = 60°.',
  },
  {
    id: 'regular-octagon',
    displayName: 'regular octagon',
    sides: 8,
    lineSymmetry: 8,
    rotationalOrder: 8,
    lineNote: '8 lines of symmetry: 4 through opposite vertices and 4 through midpoints of opposite sides.',
    rotationalNote: 'Rotational order 8: matches itself every 360° ÷ 8 = 45°.',
  },
  {
    id: 'regular-decagon',
    displayName: 'regular decagon',
    sides: 10,
    lineSymmetry: 10,
    rotationalOrder: 10,
    lineNote: '10 lines of symmetry (5 vertex-to-vertex and 5 midpoint-to-midpoint).',
    rotationalNote: 'Rotational order 10: matches itself every 360° ÷ 10 = 36°.',
  },
];

const SPECIAL_QUADS: readonly ShapeGeometryKind[] = [
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'trapezium',
  'kite',
];

const ALL_VISUAL_SHAPES: readonly ShapeGeometryKind[] = [
  ...SPECIAL_QUADS,
  'equilateral-triangle',
  'isosceles-triangle',
  'scalene-triangle',
  'right-triangle',
];

const ROTATIONAL_VISUAL_SHAPES: readonly ShapeGeometryKind[] = [
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'equilateral-triangle',
];

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function pluralLines(n: number): string {
  return `${n} ${n === 1 ? 'line' : 'lines'} of symmetry`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportVisualLineSymmetry(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick([
    'square',
    'rectangle',
    'equilateral-triangle',
    'isosceles-triangle',
    'trapezium',
    'kite',
    'rhombus',
  ] as const);
  const spec = SHAPE_GEOMETRY_SYMMETRY[shape];

  return {
    signature: `sup-vis-line:${shape}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `Look at the ${spec.displayName} below. Draw all of its axes (lines) of symmetry with dashed lines and write how many lines of symmetry it has.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showSymmetryLinesInAnswer: true,
        rotationalOrderInAnswer: spec.rotationalOrder,
        alt: `${spec.displayName} for drawing its ${pluralLines(spec.lineSymmetry)}.`,
      },
      answerLines: 2,
      answer: `${pluralLines(spec.lineSymmetry)}`,
      workingSteps: [spec.lineNote, spec.rotationalNote],
      marks: 2,
    },
  };
}

function buildSupportVisualBothSymmetries(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(ALL_VISUAL_SHAPES);
  const spec = SHAPE_GEOMETRY_SYMMETRY[shape];

  return {
    signature: `sup-vis-both:${shape}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `Examine the ${spec.displayName} shown below. State (a) its number of lines of symmetry, and (b) its order of rotational symmetry.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showSymmetryLinesInAnswer: true,
        rotationalOrderInAnswer: spec.rotationalOrder,
        alt: `${spec.displayName} with ${pluralLines(spec.lineSymmetry)} and rotational order ${spec.rotationalOrder}.`,
      },
      answerLines: 2,
      answer: `(a) ${pluralLines(spec.lineSymmetry)}; (b) rotational order ${spec.rotationalOrder}`,
      workingSteps: [spec.lineNote, spec.rotationalNote],
      marks: 2,
    },
  };
}

function buildSupportRegularPolygonBasic(qNum: number, rng: Rng): BuiltQuestion {
  const poly = rng.pick([
    SHAPE_GEOMETRY_SYMMETRY['equilateral-triangle'],
    SHAPE_GEOMETRY_SYMMETRY.square,
    ...REGULAR_POLYGON_SYMMETRY.slice(0, 3), // pentagon, hexagon, octagon
  ]);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `sup-reg-poly:${poly.id}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `A traditional coral-stone mosque tile in ${island.display} is cut as a ${poly.displayName} (${poly.sides} equal sides and ${poly.sides} equal angles). State its number of lines of symmetry and its order of rotational symmetry.`,
      ...(poly.visualShape
        ? {
            visual: {
              type: 'shape-geometry' as const,
              shape: poly.visualShape,
              showEqualTicks: true,
              showSymmetryLinesInAnswer: true,
              rotationalOrderInAnswer: poly.rotationalOrder,
              alt: `Regular polygon (${poly.displayName}) showing equal sides.`,
            },
          }
        : {}),
      answerLines: 2,
      answer: `${pluralLines(poly.lineSymmetry)}; rotational order ${poly.rotationalOrder}`,
      workingSteps: [
        `For any regular polygon with n equal sides, lines of symmetry = n and rotational order = n.`,
        poly.lineNote,
        poly.rotationalNote,
      ],
      marks: 2,
    },
  };
}

function buildSupportRotationalOrderVisual(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(ROTATIONAL_VISUAL_SHAPES);
  const spec = SHAPE_GEOMETRY_SYMMETRY[shape];

  return {
    signature: `sup-rot:${shape}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `If you rotate the ${spec.displayName} below through one complete 360° turn around its center, how many times does it fit exactly onto its original outline? Write its order of rotational symmetry.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showSymmetryLinesInAnswer: true,
        rotationalOrderInAnswer: spec.rotationalOrder,
        alt: `${spec.displayName} for finding rotational symmetry order.`,
      },
      answerLines: 2,
      answer: `Order ${spec.rotationalOrder}`,
      workingSteps: [spec.rotationalNote],
      marks: 2,
    },
  };
}

function buildSupportSortLineSymmetry(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const pool = [
    ...ALL_VISUAL_SHAPES.map((s) => SHAPE_GEOMETRY_SYMMETRY[s]),
    ...REGULAR_POLYGON_SYMMETRY.slice(0, 3),
  ];
  const chosen = rng.shuffle(pool).slice(0, 4);
  const withLine = chosen.filter((p) => p.lineSymmetry >= 1).map((p) => p.displayName);
  const zeroLine = chosen.filter((p) => p.lineSymmetry === 0).map((p) => p.displayName);

  return {
    signature: `sup-sort:${chosen.map((c) => c.id).sort().join('|')}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `${student} investigates four polygons: ${chosen.map((p) => p.displayName).join(', ')}. Group them into (a) polygons with at least 1 line of symmetry and (b) polygons with 0 lines of symmetry.`,
      answerLines: 3,
      answer: `(a) At least 1 line: ${withLine.length ? withLine.join(', ') : 'none'}; (b) 0 lines: ${zeroLine.length ? zeroLine.join(', ') : 'none'}`,
      workingSteps: chosen.map((p) => `${p.displayName}: ${pluralLines(p.lineSymmetry)}.`),
      marks: 2,
    },
  };
}

function buildSupportSketchAxis(qNum: number, rng: Rng): BuiltQuestion {
  const tasks = [
    {
      key: 'sq',
      prompt:
        'Sketch a square in the box and draw all 4 of its lines of symmetry using dashed lines.',
      answer: 'Square with 4 dashed lines of symmetry (vertical, horizontal, and both diagonals)',
      steps: [
        'Draw a square with 4 equal sides and 4 right angles.',
        'Draw 1 vertical line, 1 horizontal line through side midpoints, and 2 diagonal lines corner-to-corner.',
      ],
    },
    {
      key: 'rect',
      prompt:
        'Sketch a non-square rectangle in the box and draw all of its lines of symmetry using dashed lines.',
      answer: 'Rectangle with 2 dashed lines of symmetry (vertical and horizontal through midpoints; no diagonals)',
      steps: [
        'Draw a rectangle whose length is clearly longer than its width.',
        'Draw 1 vertical and 1 horizontal dashed mirror line through opposite side midpoints.',
      ],
    },
    {
      key: 'hex',
      prompt:
        'Sketch a regular hexagon (6 equal sides) and mark at least 3 of its 6 lines of symmetry with dashed lines.',
      answer: 'Regular hexagon with dashed axes of symmetry (6 axes total: 3 vertex-to-vertex, 3 midpoint-to-midpoint)',
      steps: [
        'Draw a 6-sided regular hexagon with opposite sides parallel.',
        'Draw dashed mirror lines connecting opposite vertices and midpoints of opposite sides.',
      ],
    },
  ] as const;

  const chosen = rng.pick(tasks);

  return {
    signature: `sup-sketch:${chosen.key}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: chosen.prompt,
      workspace: 'draw-box',
      answerLines: 1,
      answer: chosen.answer,
      workingSteps: [...chosen.steps],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreSpecialQuadSymmetry(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(SPECIAL_QUADS);
  const spec = SHAPE_GEOMETRY_SYMMETRY[shape];

  return {
    signature: `core-quad:${shape}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `For the ${spec.displayName} shown below, draw all lines of symmetry (if any), and state BOTH (a) the number of axes of symmetry and (b) the order of rotational symmetry.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showEqualTicks: shape === 'square' || shape === 'rhombus' || shape === 'kite',
        showParallelArrows: shape === 'parallelogram' || shape === 'trapezium',
        showSymmetryLinesInAnswer: true,
        rotationalOrderInAnswer: spec.rotationalOrder,
        alt: `Special quadrilateral (${spec.displayName}) for line and rotational symmetry analysis.`,
      },
      answerLines: 2,
      answer: `(a) ${pluralLines(spec.lineSymmetry)}; (b) rotational order ${spec.rotationalOrder}`,
      workingSteps: [spec.lineNote, spec.rotationalNote],
      marks: 2,
    },
  };
}

function buildCoreTriangleSymmetry(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick([
    'equilateral-triangle',
    'isosceles-triangle',
    'scalene-triangle',
    'right-triangle',
  ] as const);
  const spec = SHAPE_GEOMETRY_SYMMETRY[shape];

  return {
    signature: `core-tri:${shape}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `Analyse the symmetry of the ${spec.displayName} below. State its number of lines of symmetry, its order of rotational symmetry, and explain how its side lengths determine its symmetry.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showEqualTicks: shape === 'equilateral-triangle' || shape === 'isosceles-triangle',
        showRightAngles: shape === 'right-triangle',
        showSymmetryLinesInAnswer: true,
        rotationalOrderInAnswer: spec.rotationalOrder,
        alt: `${spec.displayName} for investigating line and rotational symmetry.`,
      },
      answerLines: 3,
      answer: `${pluralLines(spec.lineSymmetry)}; rotational order ${spec.rotationalOrder}`,
      workingSteps: [spec.lineNote, spec.rotationalNote],
      marks: 2,
    },
  };
}

function buildCoreRegularPolygonAngle(qNum: number, rng: Rng): BuiltQuestion {
  const poly = rng.pick(REGULAR_POLYGON_SYMMETRY.slice(0, 3)); // pentagon, hexagon, octagon
  const turnAngle = 360 / poly.rotationalOrder;
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `core-reg-angle:${poly.id}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `${student} designs a Maldivian lacquerware lid shaped like a ${poly.displayName} (${poly.sides} equal sides). Determine (a) its number of lines of symmetry, (b) its order of rotational symmetry, and (c) the smallest angle of rotation that maps the polygon onto itself.`,
      answerLines: 3,
      answer: `(a) ${pluralLines(poly.lineSymmetry)}; (b) order ${poly.rotationalOrder}; (c) ${turnAngle}°`,
      workingSteps: [
        poly.lineNote,
        poly.rotationalNote,
        `Smallest angle of rotation = 360° ÷ ${poly.rotationalOrder} = ${turnAngle}°.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreCompareTwoPolygons(qNum: number, rng: Rng): BuiltQuestion {
  const pairs: readonly [PolygonSymmetrySpec, PolygonSymmetrySpec][] = [
    [SHAPE_GEOMETRY_SYMMETRY.rectangle, SHAPE_GEOMETRY_SYMMETRY.parallelogram],
    [SHAPE_GEOMETRY_SYMMETRY.square, SHAPE_GEOMETRY_SYMMETRY.rhombus],
    [SHAPE_GEOMETRY_SYMMETRY.kite, SHAPE_GEOMETRY_SYMMETRY.trapezium],
    [REGULAR_POLYGON_SYMMETRY[0], SHAPE_GEOMETRY_SYMMETRY.square], // pentagon vs square
    [REGULAR_POLYGON_SYMMETRY[1], SHAPE_GEOMETRY_SYMMETRY['equilateral-triangle']], // hexagon vs equilateral tri
    [REGULAR_POLYGON_SYMMETRY[2], SHAPE_GEOMETRY_SYMMETRY.rectangle], // octagon vs rectangle
  ];
  const [a, b] = rng.pick(pairs);

  return {
    signature: `core-cmp:${a.id}:${b.id}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `Compare the symmetry of a ${a.displayName} and a ${b.displayName}. Give the number of lines of symmetry and order of rotational symmetry for each polygon, and state one key difference.`,
      answerLines: 3,
      answer: `${a.displayName}: ${a.lineSymmetry} lines, order ${a.rotationalOrder}; ${b.displayName}: ${b.lineSymmetry} lines, order ${b.rotationalOrder}`,
      workingSteps: [
        `${a.displayName} — ${a.lineNote} ${a.rotationalNote}`,
        `${b.displayName} — ${b.lineNote} ${b.rotationalNote}`,
      ],
      marks: 3,
    },
  };
}

function buildCoreOrderPolygonsBySymmetry(qNum: number, rng: Rng): BuiltQuestion {
  const byRotational = rng.bool();
  const pool: PolygonSymmetrySpec[] = [
    SHAPE_GEOMETRY_SYMMETRY.square,
    SHAPE_GEOMETRY_SYMMETRY.rectangle,
    SHAPE_GEOMETRY_SYMMETRY.parallelogram,
    SHAPE_GEOMETRY_SYMMETRY.rhombus,
    SHAPE_GEOMETRY_SYMMETRY.kite,
    SHAPE_GEOMETRY_SYMMETRY['equilateral-triangle'],
    REGULAR_POLYGON_SYMMETRY[0], // pentagon
    REGULAR_POLYGON_SYMMETRY[1], // hexagon
    REGULAR_POLYGON_SYMMETRY[2], // octagon
  ];
  const chosen = rng.shuffle(pool).slice(0, 4);
  const sorted = [...chosen].sort((x, y) =>
    byRotational
      ? x.rotationalOrder - y.rotationalOrder
      : x.lineSymmetry - y.lineSymmetry,
  );
  const metricLabel = byRotational
    ? 'order of rotational symmetry'
    : 'number of lines of symmetry';

  return {
    signature: `core-order:${byRotational ? 'rot' : 'line'}:${chosen.map((c) => c.id).sort().join('|')}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `State the ${metricLabel} for each polygon, then list them from least to greatest: ${chosen.map((c) => c.displayName).join(', ')}.`,
      answerLines: 3,
      answer: sorted
        .map((p) =>
          byRotational
            ? `${p.displayName} (order ${p.rotationalOrder})`
            : `${p.displayName} (${p.lineSymmetry})`,
        )
        .join(', '),
      workingSteps: sorted.map((p) =>
        byRotational
          ? `${p.displayName}: rotational order ${p.rotationalOrder}.`
          : `${p.displayName}: ${pluralLines(p.lineSymmetry)}.`,
      ),
      marks: 3,
    },
  };
}

function buildCoreDrawSymmetricalTile(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const tasks = [
    {
      key: 'lacquer-4',
      prompt: `Design a square coral-stone tile motif for a courtyard in ${island.display} that has 4 lines of symmetry and rotational symmetry of order 4. Draw all 4 dashed lines of symmetry.`,
      answer: 'Square tile motif with 4 dashed mirror lines and rotational order 4 (matches every 90°)',
      steps: [
        'Draw a square with vertical, horizontal, and both diagonal dashed symmetry lines.',
        'Repeat an identical corner pattern in every wedge so both folds and 90° turns match.',
      ],
    },
    {
      key: 'rect-2',
      prompt: `Draw a rectangular lacquerware tray pattern from ${island.display} that has exactly 2 lines of symmetry and rotational order 2. Mark both dashed axes of symmetry.`,
      answer: 'Rectangular design with 2 dashed axes (vertical & horizontal) and rotational order 2 (matches at 180°)',
      steps: [
        'Draw a rectangle with dashed vertical and horizontal center lines.',
        'Reflect your motif across both lines so the design matches after a 180° turn.',
      ],
    },
    {
      key: 'tri-3',
      prompt: `Draw an equilateral triangular sail emblem with 3 lines of symmetry and rotational symmetry of order 3. Mark all 3 dashed axes of symmetry.`,
      answer: 'Equilateral triangle motif with 3 dashed lines of symmetry and rotational order 3 (120° turns)',
      steps: [
        'Draw an equilateral triangle and connect each vertex to the midpoint of the opposite side with dashed lines.',
        'Place an identical pattern in each corner so every 120° turn maps the emblem onto itself.',
      ],
    },
  ] as const;

  const chosen = rng.pick(tasks);

  return {
    signature: `core-draw:${chosen.key}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: chosen.prompt,
      workspace: 'draw-box',
      answerLines: 1,
      answer: chosen.answer,
      workingSteps: [...chosen.steps],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeVisualTurnAngle(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(ROTATIONAL_VISUAL_SHAPES);
  const spec = SHAPE_GEOMETRY_SYMMETRY[shape];
  const turn = 360 / spec.rotationalOrder;
  const turns = Array.from(
    { length: spec.rotationalOrder },
    (_, i) => `${turn * (i + 1)}°`,
  );

  return {
    signature: `chal-vis-turn:${shape}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `For the ${spec.displayName} below, determine (a) its number of lines of symmetry, (b) its order of rotational symmetry, and (c) every angle of rotation (from 1° to 360°) that maps the polygon onto itself.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showSymmetryLinesInAnswer: true,
        rotationalOrderInAnswer: spec.rotationalOrder,
        alt: `${spec.displayName} with ${pluralLines(spec.lineSymmetry)} and rotational order ${spec.rotationalOrder}.`,
      },
      answerLines: 3,
      answer: `(a) ${spec.lineSymmetry}; (b) order ${spec.rotationalOrder}; (c) ${turns.join(', ')}`,
      workingSteps: [
        spec.lineNote,
        spec.rotationalNote,
        `Smallest turn = 360° ÷ ${spec.rotationalOrder} = ${turn}°, so matching rotations are ${turns.join(', ')}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeReverseRegularPolygon(qNum: number, rng: Rng): BuiltQuestion {
  const poly = rng.pick(REGULAR_POLYGON_SYMMETRY); // pentagon 72°, hexagon 60°, octagon 45°, decagon 36°
  const turn = 360 / poly.rotationalOrder;

  return {
    signature: `chal-rev-reg:${poly.id}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `A regular polygon matches itself for the first time after a ${turn}° rotation about its center. (a) Find its order of rotational symmetry. (b) Name the polygon. (c) State how many lines of symmetry it has.`,
      answerLines: 3,
      answer: `(a) Order ${poly.rotationalOrder}; (b) ${poly.displayName}; (c) ${pluralLines(poly.lineSymmetry)}`,
      workingSteps: [
        `Order of rotational symmetry = 360° ÷ ${turn}° = ${poly.rotationalOrder}.`,
        `A regular polygon of rotational order ${poly.rotationalOrder} has ${poly.sides} equal sides → a ${poly.displayName}.`,
        `Every regular n-gon has n lines of symmetry, so it has ${pluralLines(poly.lineSymmetry)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePolygonRiddle(qNum: number, rng: Rng): BuiltQuestion {
  const riddles = [
    {
      key: 'para',
      clues:
        'I am a quadrilateral with 2 pairs of parallel sides, 0 lines of symmetry, and rotational symmetry of order 2.',
      answer: 'Parallelogram',
      steps: [
        '2 pairs of parallel sides points to square, rectangle, rhombus, or parallelogram.',
        'Having 0 lines of symmetry with rotational order 2 uniquely identifies a general parallelogram.',
      ],
    },
    {
      key: 'rhom',
      clues:
        'I have 4 equal sides, no right angles, 2 diagonal lines of symmetry, and rotational order 2.',
      answer: 'Rhombus',
      steps: [
        '4 equal sides with no right angles identifies a rhombus.',
        'Both diagonals are axes of symmetry (2 lines) and a 180° turn maps it onto itself (order 2).',
      ],
    },
    {
      key: 'hex',
      clues:
        'I am a regular polygon with 6 lines of symmetry and a smallest matching rotation angle of 60°.',
      answer: 'Regular hexagon',
      steps: [
        '360° ÷ 60° = 6, giving rotational order 6 and 6 equal sides.',
        'A regular 6-sided polygon is a regular hexagon.',
      ],
    },
    {
      key: 'oct',
      clues:
        'I am a regular polygon with 8 lines of symmetry and a smallest matching rotation angle of 45°.',
      answer: 'Regular octagon',
      steps: [
        '360° ÷ 45° = 8, giving rotational order 8 and 8 equal sides.',
        'A regular 8-sided polygon is a regular octagon.',
      ],
    },
    {
      key: 'pent',
      clues:
        'I am a regular polygon with an odd number of sides, 5 lines of symmetry, and rotational order 5 (72° turn).',
      answer: 'Regular pentagon',
      steps: [
        '5 lines of symmetry and 360° ÷ 5 = 72° identify a regular 5-sided polygon.',
        'This polygon is a regular pentagon.',
      ],
    },
    {
      key: 'trap',
      clues:
        'I am a quadrilateral with exactly 1 pair of parallel sides, 1 vertical line of symmetry, and rotational order 1.',
      answer: 'Isosceles trapezium',
      steps: [
        'Exactly 1 pair of parallel sides defines a trapezium.',
        'Having 1 line of symmetry and rotational order 1 confirms an isosceles trapezium.',
      ],
    },
  ] as const;

  const chosen = rng.pick(riddles);

  return {
    signature: `chal-riddle:${chosen.key}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `Polygon Classification Mystery: "${chosen.clues}" Name the exact polygon and justify your answer using symmetry vocabulary.`,
      answerLines: 2,
      answer: chosen.answer,
      workingSteps: [...chosen.steps],
      marks: 3,
    },
  };
}

function buildChallengeMisconception(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const claims = [
    {
      key: 'rect-diag',
      prompt: `${student} claims: "A non-square rectangle has 4 lines of symmetry because both diagonals split it into two equal triangles." Is ${student} correct? Explain why or why not.`,
      answer: `No — although a diagonal splits a rectangle into two congruent triangles, folding along a diagonal does not align the vertices. A non-square rectangle has only 2 lines of symmetry.`,
      steps: [
        'Congruent halves alone do not guarantee line symmetry; one half must be the mirror reflection of the other.',
        'Folding along a rectangle diagonal sends the short side onto the long side, so diagonals are NOT lines of symmetry.',
      ],
    },
    {
      key: 'para-sym',
      prompt: `${student} says: "Any polygon with rotational symmetry of order 2 must have at least 1 line of symmetry." Use a special quadrilateral to disprove ${student}'s claim.`,
      answer: `False — a general parallelogram has rotational symmetry of order 2 (matches at 180°), yet it has 0 lines of symmetry.`,
      steps: [
        'Counterexample: a parallelogram (with non-90° angles and unequal adjacent sides).',
        'Rotating it 180° maps it onto itself (order 2), but no mirror line reflects it onto itself (0 lines of symmetry).',
      ],
    },
    {
      key: 'irreg-hex',
      prompt: `${student} states: "Every hexagon has 6 lines of symmetry and rotational symmetry of order 6." Is this always true? Explain carefully.`,
      answer: `No — only a REGULAR hexagon (all sides and angles equal) has 6 lines of symmetry and order 6. An irregular hexagon can have 0, 1, 2, or 3 lines of symmetry.`,
      steps: [
        'The rule "n lines of symmetry and order n" applies strictly to regular n-gons.',
        'Stretching or altering side lengths breaks axes of symmetry, leaving an irregular hexagon with fewer (or zero) symmetries.',
      ],
    },
    {
      key: 'pent-10',
      prompt: `${student} thinks a regular pentagon has 10 lines of symmetry (5 through vertices and 5 through side midpoints). Correct ${student}'s reasoning.`,
      answer: `A regular pentagon has 5 lines of symmetry, not 10 — each axis passes through BOTH a vertex AND the midpoint of the opposite side.`,
      steps: [
        'In regular polygons with an odd number of sides (n = 3, 5, 7...), every symmetry line joins one vertex to the opposite side midpoint.',
        'Therefore each of the 5 lines was counted twice by mistake; the true count is 5.',
      ],
    },
  ] as const;

  const chosen = rng.pick(claims);

  return {
    signature: `chal-misc:${chosen.key}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: chosen.prompt,
      answerLines: 3,
      answer: chosen.answer,
      workingSteps: [...chosen.steps],
      marks: 3,
    },
  };
}

function buildChallengeConstraintFilter(qNum: number, rng: Rng): BuiltQuestion {
  const specs: PolygonSymmetrySpec[] = [
    SHAPE_GEOMETRY_SYMMETRY.square,
    SHAPE_GEOMETRY_SYMMETRY.rectangle,
    SHAPE_GEOMETRY_SYMMETRY.parallelogram,
    SHAPE_GEOMETRY_SYMMETRY.rhombus,
    SHAPE_GEOMETRY_SYMMETRY.trapezium,
    SHAPE_GEOMETRY_SYMMETRY.kite,
    REGULAR_POLYGON_SYMMETRY[0],
    REGULAR_POLYGON_SYMMETRY[1],
    REGULAR_POLYGON_SYMMETRY[2],
  ];
  const chosen = rng.shuffle(specs).slice(0, 5);
  const rules = [
    {
      key: 'both-ge2',
      desc: 'BOTH at least 2 lines of symmetry AND rotational symmetry of order 2 or higher',
      test: (p: PolygonSymmetrySpec) => p.lineSymmetry >= 2 && p.rotationalOrder >= 2,
    },
    {
      key: 'equal-lr',
      desc: 'the SAME number of lines of symmetry as its order of rotational symmetry (and at least 2)',
      test: (p: PolygonSymmetrySpec) => p.lineSymmetry === p.rotationalOrder && p.lineSymmetry >= 2,
    },
    {
      key: 'diff-lr',
      desc: 'a DIFFERENT number of lines of symmetry from its order of rotational symmetry',
      test: (p: PolygonSymmetrySpec) => p.lineSymmetry !== p.rotationalOrder,
    },
  ] as const;
  const rule = rng.pick(rules);
  const matching = chosen.filter(rule.test).map((p) => p.displayName);

  return {
    signature: `chal-filter:${rule.key}:${chosen.map((c) => c.id).sort().join('|')}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: `From this set of polygons [${chosen.map((c) => c.displayName).join(', ')}], list ALL polygons that have ${rule.desc}. Justify each choice.`,
      answerLines: 3,
      answer: matching.length > 0 ? matching.join(', ') : 'None of the listed polygons',
      workingSteps: chosen.map(
        (p) =>
          `${p.displayName}: ${p.lineSymmetry} lines, order ${p.rotationalOrder} → ${rule.test(p) ? 'matches' : 'does not match'}.`,
      ),
      marks: 3,
    },
  };
}

function buildChallengeDesignConstraint(qNum: number, rng: Rng): BuiltQuestion {
  const designs = [
    {
      key: 'pinwheel-2-0',
      prompt:
        'Design a geometric motif inside a square that has rotational symmetry of order 2 (matches at 180°) but 0 lines of symmetry. Mark the center of rotation and explain why no mirror line works.',
      answer: 'Directional S-curve or 2-blade pinwheel motif with rotational order 2 and 0 lines of symmetry',
      steps: [
        'Draw a central dot and attach two identical curved or slanted blades pointing in opposite rotational senses.',
        'A 180° turn maps blade 1 onto blade 2 (order 2), while reflection reverses the swirl direction (0 mirror lines).',
      ],
    },
    {
      key: 'oct-8',
      prompt:
        'Sketch a regular octagon motif with rotational symmetry of order 8 and 8 lines of symmetry. Draw at least 4 axes of symmetry and write the smallest angle of rotation.',
      answer: 'Regular octagon design with 8 axes of symmetry, rotational order 8, smallest turn 45°',
      steps: [
        'Draw an 8-sided regular octagon and mark axes through opposite vertices and opposite side midpoints.',
        'Smallest matching rotation = 360° ÷ 8 = 45°.',
      ],
    },
  ] as const;

  const chosen = rng.pick(designs);

  return {
    signature: `chal-design:${chosen.key}`,
    question: {
      id: `mgs622-q${qNum}`,
      number: qNum,
      prompt: chosen.prompt,
      workspace: 'draw-box',
      answerLines: 1,
      answer: chosen.answer,
      workingSteps: [...chosen.steps],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportVisualLineSymmetry,
    buildSupportVisualBothSymmetries,
    buildSupportRegularPolygonBasic,
    buildSupportRotationalOrderVisual,
    buildSupportSortLineSymmetry,
    buildSupportSketchAxis,
  ],
  core: [
    buildCoreSpecialQuadSymmetry,
    buildCoreTriangleSymmetry,
    buildCoreRegularPolygonAngle,
    buildCoreCompareTwoPolygons,
    buildCoreOrderPolygonsBySymmetry,
    buildCoreDrawSymmetricalTile,
  ],
  challenge: [
    buildChallengeVisualTurnAngle,
    buildChallengeReverseRegularPolygon,
    buildChallengePolygonRiddle,
    buildChallengeMisconception,
    buildChallengeConstraintFilter,
    buildChallengeDesignConstraint,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Count and draw lines (axes) of symmetry and find the order of rotational symmetry for triangles, quadrilaterals, and regular polygons.',
  core:
    'Determine both line symmetry and order of rotational symmetry for special quadrilaterals, triangles, and regular pentagons, hexagons, and octagons.',
  challenge:
    'Calculate angles of rotation, classify polygons by combined symmetry constraints, and test geometric claims with counterexamples.',
};

export const mgs622Generator: GeneratorModule = {
  outcomeCode: 'MGS622',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 35; attempt++) {
        const candidate = builder(i + 1, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.question.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallback of builders) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallback(i + 1, rng);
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
        chosen = builder(i + 1, rng);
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
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does a parallelogram prove that a polygon can have rotational symmetry without having any lines of symmetry?',
        'What pattern connects the number of sides of a regular polygon to its lines of symmetry and smallest angle of rotation?',
        'Why are the diagonals of a square lines of symmetry, whereas the diagonals of a non-square rectangle are not?',
      ],
    };
  },
};
