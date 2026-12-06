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
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * MGM628 (Grade 6 — Measurement and Geometry — Measurement (M), NIE p. 62):
 * "Estimate lengths, masses, capacity, area, perimeter and time using appropriate units
 * and explain the estimation process."
 *
 * Covers NIE indicators MGM628.a–d:
 * - Choosing appropriate metric units across length (mm, cm, m, km), mass (g, kg),
 *   capacity (ml, L), area (cm², m²), perimeter (cm, m), and time (s, min, h)
 * - Estimating irregular/composite area on `composite-grid` using full and half cells
 * - Referent/benchmark estimation strategies and explaining the estimation process
 * - Bounding irregular areas (lower/upper/best estimates), critiquing unreasonable estimates,
 *   and Grade 6 estimation games
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

type HalfCorner = 'tl' | 'tr' | 'bl' | 'br';

export interface GridShapeSpec {
  id: string;
  name: string;
  gridCols: number;
  gridRows: number;
  shadedCells: Array<[number, number]>;
  halfCells: Array<[number, number, HalfCorner]>;
}

/**
 * Computes exact estimated grid area = fullCells + halfCells * 0.5.
 */
export function estimateGridArea(fullCells: number, halfCells: number): number {
  return (fullCells * 2 + halfCells) / 2;
}

/**
 * Formats an exact half-integer (e.g. 12 or 12.5) without floating-point artifacts.
 */
export function formatHalfArea(fullCells: number, halfCells: number): string {
  const doubleArea = fullCells * 2 + halfCells;
  if (doubleArea % 2 === 0) return String(doubleArea / 2);
  return `${Math.floor(doubleArea / 2)}.5`;
}

/**
 * Returns exact lower bound (full cells strictly inside), upper bound (full + partial cells),
 * and midpoint best estimate for an irregular grid shape.
 */
export function gridAreaBounds(
  fullCells: number,
  halfCells: number,
): { lower: number; upper: number; best: number } {
  return {
    lower: fullCells,
    upper: fullCells + halfCells,
    best: estimateGridArea(fullCells, halfCells),
  };
}

/**
 * Computes the exact outer perimeter (in unit-grid edges) of a contiguous set of full unit cells.
 */
export function computeGridPerimeter(
  cells: ReadonlyArray<readonly [number, number]>,
): number {
  const occupied = new Set(cells.map(([c, r]) => `${c},${r}`));
  let perimeter = 0;
  for (const [c, r] of cells) {
    if (!occupied.has(`${c - 1},${r}`)) perimeter += 1;
    if (!occupied.has(`${c + 1},${r}`)) perimeter += 1;
    if (!occupied.has(`${c},${r - 1}`)) perimeter += 1;
    if (!occupied.has(`${c},${r + 1}`)) perimeter += 1;
  }
  return perimeter;
}

// Curated irregular shapes with disjoint full & half cells strictly inside grid bounds
const IRREGULAR_GRID_SHAPES: readonly GridShapeSpec[] = [
  {
    id: 'dhoni-sail',
    name: 'triangular dhoni sail sketch',
    gridCols: 6,
    gridRows: 5,
    shadedCells: [
      [1, 3],
      [2, 2],
      [2, 3],
      [3, 1],
      [3, 2],
      [3, 3],
      [4, 2],
      [4, 3],
    ],
    halfCells: [
      [1, 2, 'br'],
      [2, 1, 'br'],
      [3, 0, 'br'],
      [4, 1, 'bl'],
    ],
  },
  {
    id: 'coral-island',
    name: 'small coral island map',
    gridCols: 7,
    gridRows: 5,
    shadedCells: [
      [2, 1],
      [3, 1],
      [4, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
      [2, 3],
      [3, 3],
      [4, 3],
    ],
    halfCells: [
      [1, 1, 'br'],
      [5, 1, 'bl'],
      [1, 3, 'tr'],
      [5, 3, 'tl'],
    ],
  },
  {
    id: 'manta-wing',
    name: 'manta ray silhouette',
    gridCols: 7,
    gridRows: 5,
    shadedCells: [
      [2, 2],
      [3, 1],
      [3, 2],
      [3, 3],
      [4, 2],
    ],
    halfCells: [
      [1, 2, 'tr'],
      [2, 1, 'br'],
      [4, 1, 'bl'],
      [5, 2, 'tl'],
      [2, 3, 'tr'],
      [4, 3, 'tl'],
    ],
  },
  {
    id: 'breadfruit-leaf',
    name: 'breadfruit leaf outline',
    gridCols: 6,
    gridRows: 5,
    shadedCells: [
      [2, 1],
      [3, 1],
      [2, 2],
      [3, 2],
      [2, 3],
      [3, 3],
    ],
    halfCells: [
      [1, 1, 'br'],
      [4, 1, 'bl'],
      [1, 2, 'tr'],
      [4, 2, 'tl'],
      [2, 4, 'tr'],
      [3, 4, 'tl'],
    ],
  },
  {
    id: 'lagoon-sandbank',
    name: 'lagoon sandbank outline',
    gridCols: 7,
    gridRows: 4,
    shadedCells: [
      [2, 1],
      [3, 1],
      [4, 1],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
    ],
    halfCells: [
      [1, 1, 'br'],
      [1, 2, 'tr'],
      [5, 1, 'bl'],
      [6, 2, 'tl'],
    ],
  },
  {
    id: 'reef-arrow',
    name: 'harbour direction sign',
    gridCols: 7,
    gridRows: 5,
    shadedCells: [
      [1, 2],
      [2, 2],
      [3, 1],
      [3, 2],
      [3, 3],
      [4, 2],
    ],
    halfCells: [
      [4, 1, 'bl'],
      [4, 3, 'tl'],
      [5, 2, 'tl'],
      [3, 0, 'bl'],
    ],
  },
  {
    id: 'seagrass-patch',
    name: 'seagrass bed survey plot',
    gridCols: 6,
    gridRows: 5,
    shadedCells: [
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [2, 3],
      [3, 3],
    ],
    halfCells: [
      [4, 1, 'bl'],
      [1, 3, 'tr'],
      [4, 3, 'tl'],
      [2, 4, 'tr'],
      [3, 4, 'tl'],
    ],
  },
] as const;

const FULL_CELL_PERIMETER_SHAPES: ReadonlyArray<{
  id: string;
  name: string;
  gridCols: number;
  gridRows: number;
  cells: Array<[number, number]>;
}> = [
  {
    id: 'l-jetty',
    name: 'L-shaped jetty deck',
    gridCols: 6,
    gridRows: 5,
    cells: [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 3],
      [3, 3],
      [4, 3],
    ],
  },
  {
    id: 't-stage',
    name: 'T-shaped assembly stage',
    gridCols: 7,
    gridRows: 5,
    cells: [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
      [3, 2],
      [3, 3],
    ],
  },
  {
    id: 'stepped-garden',
    name: 'stepped school garden bed',
    gridCols: 6,
    gridRows: 5,
    cells: [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [2, 3],
      [3, 3],
      [4, 3],
    ],
  },
  {
    id: 'u-courtyard',
    name: 'U-shaped veranda',
    gridCols: 7,
    gridRows: 5,
    cells: [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 3],
      [5, 2],
      [5, 1],
    ],
  },
  {
    id: 'plus-plaza',
    name: 'island square tile pattern',
    gridCols: 5,
    gridRows: 5,
    cells: [
      [2, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [2, 3],
    ],
  },
] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportBestMetricUnit(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    {
      id: 'coin-thick',
      item: 'the thickness of a 2-Rufiyaa coin',
      choices: 'mm, cm, m, or km',
      unit: 'mm',
      reason: 'A coin is only about 2 mm thick, much smaller than 1 cm.',
    },
    {
      id: 'bridge-dist',
      item: 'the road distance across the Sinamalé Bridge from Malé to Hulhumalé',
      choices: 'mm, cm, m, or km',
      unit: 'km',
      reason: 'Long travel distances between islands are measured in kilometres (km).',
    },
    {
      id: 'jetty-len',
      item: 'the length of an island harbour jetty',
      choices: 'mm, cm, m, or km',
      unit: 'm',
      reason: 'A jetty is tens of metres long—too long for cm and shorter than 1 km.',
    },
    {
      id: 'pencil-len',
      item: 'the length of a Grade 6 student’s pencil',
      choices: 'mm, cm, m, or km',
      unit: 'cm',
      reason: 'A pencil is about 15–18 cm long.',
    },
    {
      id: 'rice-mass',
      item: 'the mass of a large sack of rice unloaded from a supply dhoni',
      choices: 'g or kg',
      unit: 'kg',
      reason: 'Heavy sacks weigh many kilograms (typically 25–50 kg).',
    },
    {
      id: 'apple-mass',
      item: 'the mass of a single ripe mango',
      choices: 'g or kg',
      unit: 'g',
      reason: 'One mango is lighter than 1 kg (roughly 200–300 g).',
    },
    {
      id: 'spoon-cap',
      item: 'the capacity of a teaspoon of cough medicine',
      choices: 'ml or L',
      unit: 'ml',
      reason: 'A teaspoon holds only about 5 ml, far less than 1 litre.',
    },
    {
      id: 'tank-cap',
      item: 'the capacity of a school rainwater storage tank',
      choices: 'ml or L',
      unit: 'L',
      reason: 'Large water tanks hold hundreds or thousands of litres.',
    },
    {
      id: 'hall-area',
      item: 'the floor area of a school classroom',
      choices: 'cm² or m²',
      unit: 'm²',
      reason: 'Room floors are measured in square metres (about 40–60 m²).',
    },
    {
      id: 'stamp-area',
      item: 'the area of a postage stamp or textbook cover',
      choices: 'cm² or m²',
      unit: 'cm²',
      reason: 'Small flat surfaces are much smaller than 1 m², so cm² is appropriate.',
    },
    {
      id: 'sprint-time',
      item: 'the time to run a 100 m race on Sports Day',
      choices: 's, min, or h',
      unit: 's',
      reason: 'A 100 m sprint takes about 14–18 seconds.',
    },
    {
      id: 'ferry-time',
      item: 'the duration of an MTCC ferry crossing from Malé to Villingili',
      choices: 's, min, or h',
      unit: 'min',
      reason: 'The short harbour crossing takes about 7–10 minutes.',
    },
  ] as const;

  const entry = rng.pick(items);
  return {
    signature: `sup-unit:${entry.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `Choose the most appropriate metric unit (${entry.choices}) to measure ${entry.item}, and write one sentence explaining why.`,
      answerLines: 2,
      answer: `${entry.unit} — ${entry.reason}`,
      workingSteps: [
        `Compare the size of ${entry.item} against standard metric benchmarks.`,
        `Best unit: ${entry.unit}. ${entry.reason}`,
      ],
      marks: 2,
    },
  };
}

function buildSupportGridAreaFullAndHalf(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Support uses shapes with an even number of half cells for whole-number estimates
  const evenShapes = IRREGULAR_GRID_SHAPES.filter(
    (s) => s.halfCells.length % 2 === 0,
  );
  const spec = rng.pick(evenShapes);
  const full = spec.shadedCells.length;
  const half = spec.halfCells.length;
  const areaStr = formatHalfArea(full, half);

  return {
    signature: `sup-grid:${spec.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `Estimate the area of this ${spec.name} on the 1 cm² grid by counting full squares and pairing half squares (2 half squares = 1 full square). Explain your count.`,
      visual: {
        type: 'composite-grid',
        variant: 'unit-grid',
        gridCols: spec.gridCols,
        gridRows: spec.gridRows,
        shadedCells: spec.shadedCells,
        halfCells: spec.halfCells,
        unitLabel: 'Each square = 1 cm²',
        alt: `Unit grid (${spec.gridCols} by ${spec.gridRows}) showing ${spec.name} with ${full} full shaded squares and ${half} half squares.`,
      },
      answerLines: 2,
      answer: `${areaStr} cm² (${full} full + ${half} halves = ${full} + ${half / 2})`,
      workingSteps: [
        `Count full shaded squares: ${full} cm².`,
        `Count half squares: ${half} halves = ${half / 2} full squares.`,
        `Total estimated area = ${full} + ${half / 2} = ${areaStr} cm².`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBenchmarkChoice(qNum: number, rng: Rng): BuiltQuestion {
  const choices = [
    {
      id: 'water-bottle',
      promptObj: 'the capacity of a student’s reusable water bottle',
      options: '7 ml, 700 ml, or 70 L',
      best: '700 ml',
      benchmark: 'A standard drinking bottle holds between 500 ml and 1 L (1,000 ml).',
    },
    {
      id: 'classroom-door',
      promptObj: 'the height of a classroom door',
      options: '20 cm, 2 m, or 20 m',
      best: '2 m',
      benchmark: 'A doorway is slightly taller than an adult (about 2 metres).',
    },
    {
      id: 'textbook-mass',
      promptObj: 'the mass of one Grade 6 Mathematics textbook',
      options: '5 g, 450 g, or 45 kg',
      best: '450 g',
      benchmark: 'A textbook feels roughly half as heavy as a 1 kg bag of sugar (about 400–500 g).',
    },
    {
      id: 'dhoni-length',
      promptObj: 'the length of a traditional Maldivian fishing dhoni',
      options: '15 cm, 15 m, or 15 km',
      best: '15 m',
      benchmark: 'A fishing boat is several times longer than a car (about 12–20 m).',
    },
    {
      id: 'school-period',
      promptObj: 'the duration of one Mathematics lesson at school',
      options: '40 s, 40 min, or 40 h',
      best: '40 min',
      benchmark: 'A single school period lasts around 35–45 minutes.',
    },
    {
      id: 'desk-area',
      promptObj: 'the surface area of a student’s desk top',
      options: '30 cm², 3,000 cm², or 300 m²',
      best: '3,000 cm²',
      benchmark: 'A desk is roughly 60 cm × 50 cm = 3,000 cm² (about 0.3 m²).',
    },
    {
      id: 'kurumba-cap',
      promptObj: 'the amount of coconut water inside one young coconut (kurumba)',
      options: '3 ml, 350 ml, or 35 L',
      best: '350 ml',
      benchmark: 'A kurumba fills roughly one tall drinking glass (300–400 ml).',
    },
  ] as const;

  const c = rng.pick(choices);
  return {
    signature: `sup-bench:${c.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `Which is the most reasonable estimate for ${c.promptObj}: ${c.options}? Explain your reasoning using a familiar benchmark.`,
      answerLines: 2,
      answer: `${c.best} — ${c.benchmark}`,
      workingSteps: [
        `Test each option against a real-life referent benchmark.`,
        `${c.benchmark} So ${c.best} is the only reasonable estimate.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPerimeterGridCount(qNum: number, rng: Rng): BuiltQuestion {
  const spec = rng.pick(FULL_CELL_PERIMETER_SHAPES);
  const perim = computeGridPerimeter(spec.cells);
  const area = spec.cells.length;

  return {
    signature: `sup-perim-grid:${spec.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `The grid below shows a model of a ${spec.name} where each square edge represents 1 cm. Find (a) its perimeter around the outside, and (b) its area in cm².`,
      visual: {
        type: 'composite-grid',
        variant: 'unit-grid',
        gridCols: spec.gridCols,
        gridRows: spec.gridRows,
        shadedCells: spec.cells,
        unitLabel: 'Each square side = 1 cm (area = 1 cm²)',
        alt: `Grid shape (${spec.name}) made of ${area} unit squares with perimeter ${perim} cm.`,
      },
      answerLines: 2,
      answer: `(a) ${perim} cm; (b) ${area} cm²`,
      workingSteps: [
        `Count every exposed outer grid edge around the boundary: Perimeter = ${perim} cm.`,
        `Count the shaded squares inside: Area = ${area} cm².`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTimeEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const activities = [
    {
      id: 'tie-shoes',
      activity: 'tying both shoelaces before school',
      estimate: 'About 20–30 s',
      unit: 's',
      explain: 'Takes less than one minute, so seconds (s) is best.',
    },
    {
      id: 'brush-teeth',
      activity: 'brushing your teeth thoroughly',
      estimate: 'About 2 min',
      unit: 'min',
      explain: 'Health guidelines recommend roughly 2 minutes.',
    },
    {
      id: 'assembly',
      activity: 'morning school assembly',
      estimate: 'About 15 min',
      unit: 'min',
      explain: 'Assembly is shorter than a full lesson and takes roughly 10–15 minutes.',
    },
    {
      id: 'school-day',
      activity: 'a full morning session at a Maldivian primary school',
      estimate: 'About 5 h',
      unit: 'h',
      explain: 'A morning school session runs from around 07:30 to 12:30 (about 5 hours).',
    },
    {
      id: 'flight-addu',
      activity: 'a domestic flight from Malé to Addu (Gan)',
      estimate: 'About 1 h 30 min (1.5 h)',
      unit: 'h',
      explain: 'Flying across the atolls to the far south takes roughly 1.5 hours.',
    },
  ] as const;

  const a = rng.pick(activities);
  return {
    signature: `sup-time:${a.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `Give a reasonable time estimate (using s, min, or h) for ${a.activity}, and explain how you chose the unit.`,
      answerLines: 2,
      answer: `${a.estimate} (${a.explain})`,
      workingSteps: [
        `Choose the unit (${a.unit}) that matches the everyday duration of the activity.`,
        `Reasonable benchmark estimate: ${a.estimate}. ${a.explain}`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPairedEstimates(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    {
      id: 'length-pair',
      a: 'width of a fingernail',
      unitA: 'mm (about 10 mm)',
      b: 'length of a school football pitch',
      unitB: 'm (about 90–100 m)',
    },
    {
      id: 'mass-pair',
      a: 'a wooden pencil',
      unitA: 'g (about 10 g)',
      b: 'a Grade 6 student’s packed school bag',
      unitB: 'kg (about 4–5 kg)',
    },
    {
      id: 'cap-pair',
      a: 'a small juice carton',
      unitA: 'ml (about 200–250 ml)',
      b: 'a classroom water-dispenser bottle',
      unitB: 'L (about 18–20 L)',
    },
    {
      id: 'area-pair',
      a: 'an exercise book page',
      unitA: 'cm² (about 350–400 cm²)',
      b: 'an island futsal court',
      unitB: 'm² (about 600–800 m²)',
    },
  ] as const;
  const p = rng.pick(pairs);

  return {
    signature: `sup-pair:${p.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `State an appropriate metric unit and a reasonable approximate measurement for BOTH (a) ${p.a}, and (b) ${p.b}.`,
      answerLines: 2,
      answer: `(a) ${p.unitA}; (b) ${p.unitB}`,
      workingSteps: [
        `Item (a) is small, so use the smaller metric unit: ${p.unitA}.`,
        `Item (b) is much larger, so use the larger metric unit: ${p.unitB}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreGridIrregularArea(qNum: number, rng: Rng): BuiltQuestion {
  const spec = rng.pick(IRREGULAR_GRID_SHAPES);
  const full = spec.shadedCells.length;
  const half = spec.halfCells.length;
  const areaStr = formatHalfArea(full, half);
  const unit = rng.pick(['cm²', 'm²'] as const);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-grid:${spec.id}:${unit}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `A Grade 6 project in ${island.display} draws a ${spec.name} on the grid below (each square = 1 ${unit}). Estimate its total area using full and half squares, and explain your estimation process.`,
      visual: {
        type: 'composite-grid',
        variant: 'unit-grid',
        gridCols: spec.gridCols,
        gridRows: spec.gridRows,
        shadedCells: spec.shadedCells,
        halfCells: spec.halfCells,
        unitLabel: `Each square = 1 ${unit}`,
        alt: `Grid showing ${spec.name} with ${full} full squares and ${half} half squares (1 ${unit} per square).`,
      },
      answerLines: 3,
      answer: `Approximately ${areaStr} ${unit} (${full} full squares + ${half} half squares)`,
      workingSteps: [
        `Count completely shaded squares: ${full} ${unit}.`,
        `Count half squares: ${half} × ½ = ${half / 2} ${unit}.`,
        `Estimated area = ${full} + ${half / 2} = ${areaStr} ${unit}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreReferentLengthOrArea(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const mode = rng.int(0, 2);

  if (mode === 0) {
    const tileCm = rng.pick([25, 30, 40, 50] as const);
    const count = rng.pick([12, 16, 18, 20, 24] as const);
    const totalCm = tileCm * count;
    const totalM = totalCm / 100;
    const mStr = Number.isInteger(totalM) ? String(totalM) : totalM.toFixed(1);
    return {
      signature: `core-ref-tile:${tileCm}:${count}`,
      question: {
        id: `mgm628-q${qNum}`,
        number: qNum,
        prompt: `${student} knows that one classroom floor tile is ${tileCm} cm wide. Counting across the room, ${student} sees approximately ${count} tiles from wall to wall. Estimate the width of the classroom in centimetres and metres, explaining your benchmark strategy.`,
        answerLines: 3,
        answer: `About ${totalCm.toLocaleString('en-US')} cm (${mStr} m)`,
        workingSteps: [
          `Use 1 floor tile (${tileCm} cm) as a referent benchmark.`,
          `Estimated width = ${count} × ${tileCm} cm = ${totalCm.toLocaleString('en-US')} cm.`,
          `Convert to metres: ${totalCm.toLocaleString('en-US')} ÷ 100 = ${mStr} m.`,
        ],
        marks: 3,
      },
    };
  }

  if (mode === 1) {
    const spanCm = rng.pick([15, 16, 18, 20] as const);
    const spans = rng.pick([8, 10, 12, 15] as const);
    const totalCm = spanCm * spans;
    return {
      signature: `core-ref-span:${spanCm}:${spans}`,
      question: {
        id: `mgm628-q${qNum}`,
        number: qNum,
        prompt: `${student}’s handspan is about ${spanCm} cm. Using handspans as a referent, ${student} measures the classroom whiteboard to be about ${spans} handspans wide. Estimate the width of the whiteboard in cm and explain why a referent is helpful when no ruler is available.`,
        answerLines: 3,
        answer: `About ${totalCm} cm (using ${spans} × ${spanCm} cm)`,
        workingSteps: [
          `Multiply the benchmark handspan by the count: ${spans} × ${spanCm} cm = ${totalCm} cm.`,
          `A known body referent lets us estimate quickly and reasonably without measuring tools.`,
        ],
        marks: 3,
      },
    };
  }

  const matArea = rng.pick([2, 3, 4] as const);
  const matsAlong = rng.int(4, 6);
  const matsAcross = rng.int(3, 5);
  const totalMats = matsAlong * matsAcross;
  const estArea = totalMats * matArea;
  return {
    signature: `core-ref-area:${matArea}:${matsAlong}:${matsAcross}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `One prayer mat covers approximately ${matArea} m². About ${matsAlong} mats fit along the length of a hall and ${matsAcross} mats fit across its width. Estimate the total floor area of the hall in m² and explain your steps.`,
      answerLines: 3,
      answer: `Approximately ${estArea} m² (${totalMats} mats × ${matArea} m²)`,
      workingSteps: [
        `Total mats that cover the floor ≈ ${matsAlong} × ${matsAcross} = ${totalMats} mats.`,
        `Estimated area ≈ ${totalMats} × ${matArea} m² = ${estArea} m².`,
      ],
      marks: 3,
    },
  };
}

function buildCoreReferentMassCapacity(qNum: number, rng: Rng): BuiltQuestion {
  const isCapacity = rng.bool();
  const student = rng.pick(MALDIVIAN_STUDENTS);

  if (isCapacity) {
    const bottleMl = rng.pick([250, 500] as const);
    const pours = bottleMl === 250 ? rng.pick([12, 16, 20, 24] as const) : rng.pick([8, 10, 12, 14, 16, 18] as const);
    const totalMl = bottleMl * pours;
    const totalL = totalMl / 1000;
    const lStr = Number.isInteger(totalL) ? String(totalL) : totalL.toFixed(1);
    return {
      signature: `core-ref-cap:${bottleMl}:${pours}`,
      question: {
        id: `mgm628-q${qNum}`,
        number: qNum,
        prompt: `${student} uses a ${bottleMl} ml water bottle as a benchmark to estimate the capacity of a plastic cooler. It takes roughly ${pours} full bottles to fill the cooler. Estimate the cooler’s capacity in litres (L) and explain your calculation.`,
        answerLines: 3,
        answer: `About ${lStr} L (${totalMl.toLocaleString('en-US')} ml)`,
        workingSteps: [
          `Total volume ≈ ${pours} × ${bottleMl} ml = ${totalMl.toLocaleString('en-US')} ml.`,
          `Since 1,000 ml = 1 L, estimated capacity ≈ ${totalMl.toLocaleString('en-US')} ÷ 1,000 = ${lStr} L.`,
        ],
        marks: 3,
      },
    };
  }

  const bookG = rng.pick([250, 300, 400, 500] as const);
  const count = bookG === 300 ? rng.pick([10, 15, 20] as const) : rng.pick([8, 10, 12, 14, 16] as const);
  const totalG = bookG * count;
  const totalKg = totalG / 1000;
  const kgStr = Number.isInteger(totalKg) ? String(totalKg) : totalKg.toFixed(1);
  return {
    signature: `core-ref-mass:${bookG}:${count}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `One library hardcover book has a mass of approximately ${bookG} g. Estimate the total mass in kilograms (kg) of a stack of ${count} similar books carried to a classroom, and explain your estimation process.`,
      answerLines: 3,
      answer: `About ${kgStr} kg (${totalG.toLocaleString('en-US')} g)`,
      workingSteps: [
        `Multiply the benchmark mass by the number of books: ${count} × ${bookG} g = ${totalG.toLocaleString('en-US')} g.`,
        `Convert to kilograms (1,000 g = 1 kg): ${totalG.toLocaleString('en-US')} ÷ 1,000 = ${kgStr} kg.`,
      ],
      marks: 3,
    },
  };
}

function buildCorePerimeterStrideEstimate(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const paceCm = rng.pick([50, 60, 75, 80] as const);
  const lenPaces = rng.pick([20, 24, 28, 30, 32, 40] as const);
  const widPaces = rng.pick([12, 16, 18, 20] as const);
  const totalPaces = 2 * (lenPaces + widPaces);
  const totalCm = totalPaces * paceCm;
  const totalM = totalCm / 100;
  const mStr = Number.isInteger(totalM) ? String(totalM) : totalM.toFixed(1);

  return {
    signature: `core-perim-stride:${paceCm}:${lenPaces}:${widPaces}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `To estimate the perimeter of a rectangular school courtyard in ${island.display}, ${student} paces ${lenPaces} steps along the length and ${widPaces} steps along the width. Each step is about ${paceCm} cm. Estimate the courtyard’s perimeter in metres (m) and explain your method.`,
      answerLines: 3,
      answer: `About ${mStr} m (${totalPaces} steps × ${paceCm} cm)`,
      workingSteps: [
        `Total steps around all 4 sides = 2 × (${lenPaces} + ${widPaces}) = ${totalPaces} steps.`,
        `Estimated perimeter in cm = ${totalPaces} × ${paceCm} = ${totalCm.toLocaleString('en-US')} cm.`,
        `Convert to metres: ${totalCm.toLocaleString('en-US')} ÷ 100 = ${mStr} m.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreTimeRateEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const templates = [
    () => {
      const minPerPage = rng.pick([2, 3] as const);
      const pages = rng.pick([15, 20, 25, 30] as const);
      const totalMin = minPerPage * pages;
      return {
        sig: `read:${minPerPage}:${pages}`,
        prompt: `${student} reads 1 page of a Dhivehi storybook in about ${minPerPage} minutes. Estimate how long it will take ${student} to finish a ${pages}-page chapter, and explain your estimation process.`,
        answer: `About ${totalMin} min${totalMin >= 60 ? ` (${Math.floor(totalMin / 60)} h ${totalMin % 60 === 0 ? '' : `${totalMin % 60} min`})`.replace(' )', ')') : ''}`,
        steps: [
          `Use 1 page ≈ ${minPerPage} min as a benchmark rate.`,
          `${pages} pages × ${minPerPage} min = ${totalMin} min.`,
        ],
      };
    },
    () => {
      const minPerLap = rng.pick([3, 4, 5] as const);
      const laps = rng.pick([6, 8, 9, 10] as const);
      const totalMin = minPerLap * laps;
      return {
        sig: `lap:${minPerLap}:${laps}`,
        prompt: `Walking once around the island sports track takes about ${minPerLap} minutes. Estimate how long it takes ${student} to walk ${laps} laps at a steady pace, and explain how you estimated.`,
        answer: `About ${totalMin} min`,
        steps: [
          `1 lap ≈ ${minPerLap} min.`,
          `${laps} laps × ${minPerLap} min ≈ ${totalMin} min.`,
        ],
      };
    },
    () => {
      const secPerProblem = rng.pick([30, 45] as const);
      const count = secPerProblem === 30 ? rng.pick([10, 12, 16, 20] as const) : rng.pick([8, 12, 16] as const);
      const totalSec = secPerProblem * count;
      const totalMin = totalSec / 60;
      return {
        sig: `quiz:${secPerProblem}:${count}`,
        prompt: `Each mental-maths question takes ${student} roughly ${secPerProblem} seconds to answer. Estimate how many minutes ${student} needs for ${count} questions, and explain your steps.`,
        answer: `About ${totalMin} min (${totalSec} s)`,
        steps: [
          `Total seconds ≈ ${count} × ${secPerProblem} s = ${totalSec} s.`,
          `Convert to minutes: ${totalSec} ÷ 60 = ${totalMin} min.`,
        ],
      };
    },
  ];
  const built = rng.pick(templates)();

  return {
    signature: `core-time:${built.sig}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: built.prompt,
      answerLines: 2,
      answer: built.answer,
      workingSteps: built.steps,
      marks: 2,
    },
  };
}

function buildCoreFieldTripTwoAttributes(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const scenarios = [
    {
      id: 'harbour-tuna',
      context: `visiting the ${island.display} fish market`,
      attr1: 'mass of one fresh skipjack tuna (kalhubilamas)',
      est1: 'About 2–4 kg',
      attr2: 'length of the fishing dhoni tied at the quay',
      est2: 'About 12–18 m',
    },
    {
      id: 'reef-snorkel',
      context: `joining a reef-survey boat trip near ${island.display}`,
      attr1: 'capacity of a large boat ice cooler',
      est1: 'About 40–60 L',
      attr2: 'time for the speedboat ride to the outer reef',
      est2: 'About 15–25 min',
    },
    {
      id: 'school-garden',
      context: `measuring the school science garden in ${island.display}`,
      attr1: 'perimeter of a rectangular vegetable bed',
      est1: 'About 10–14 m',
      attr2: 'area of the same vegetable bed',
      est2: 'About 6–12 m²',
    },
  ] as const;
  const sc = rng.pick(scenarios);

  return {
    signature: `core-field:${sc.id}:${island.name}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `While ${sc.context}, Grade 6 students must estimate two measurements: (a) the ${sc.attr1}, and (b) the ${sc.attr2}. Give a reasonable estimate with the right metric unit for each and state the benchmark you used.`,
      answerLines: 3,
      answer: `(a) ${sc.est1}; (b) ${sc.est2}`,
      workingSteps: [
        `For (a): choose the metric unit suited to everyday size → ${sc.est1}.`,
        `For (b): compare against a known real-world referent → ${sc.est2}.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeGridLowerUpperBounds(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const spec = rng.pick(IRREGULAR_GRID_SHAPES);
  const full = spec.shadedCells.length;
  const half = spec.halfCells.length;
  const bounds = gridAreaBounds(full, half);
  const bestStr = formatHalfArea(full, half);

  return {
    signature: `chal-bounds:${spec.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `Use the 1 m² grid of this ${spec.name} to find: (a) the lower-bound area (counting only full squares strictly inside), (b) the upper-bound area (counting all full and partial squares), and (c) the best estimate using full + half squares. Explain why the true area lies between (a) and (b).`,
      visual: {
        type: 'composite-grid',
        variant: 'unit-grid',
        gridCols: spec.gridCols,
        gridRows: spec.gridRows,
        shadedCells: spec.shadedCells,
        halfCells: spec.halfCells,
        unitLabel: 'Each square = 1 m²',
        alt: `Irregular grid map (${spec.name}) with ${full} full 1 m² squares and ${half} half squares.`,
      },
      answerLines: 3,
      answer: `(a) Lower = ${bounds.lower} m²; (b) Upper = ${bounds.upper} m²; (c) Best estimate = ${bestStr} m²`,
      workingSteps: [
        `Lower bound = ${full} completely covered squares = ${bounds.lower} m² (an underestimate because partial squares are ignored).`,
        `Upper bound = ${full} + ${half} = ${bounds.upper} m² (an overestimate because partial squares are counted as whole squares).`,
        `Best estimate = ${full} + (${half} ÷ 2) = ${bestStr} m², halfway between ${bounds.lower} m² and ${bounds.upper} m².`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeCritiqueUnreasonable(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const errors = [
    {
      id: 'class-cm2',
      claim: 'our classroom floor has an area of 48 cm²',
      flaw: '48 cm² is smaller than a postcard (e.g. 8 cm × 6 cm)—the unit should be m², not cm².',
      fix: 'About 48 m²',
    },
    {
      id: 'bottle-50l',
      claim: 'my school water bottle holds 50 L of water',
      flaw: '50 L weighs 50 kg and equals 100 standard 500 ml bottles—far too heavy to carry to school.',
      fix: 'About 500 ml to 1 L',
    },
    {
      id: 'book-35kg',
      claim: 'a Grade 6 Science textbook has a mass of 35 kg',
      flaw: '35 kg is about the mass of a whole Grade 6 student; they confused grams with kilograms.',
      fix: 'About 350–500 g',
    },
    {
      id: 'sprint-2h',
      claim: 'running 100 metres across the school ground takes 2 hours',
      flaw: 'In 2 hours you could walk 8–10 km; a 100 m run takes seconds, not hours.',
      fix: 'About 15–20 s',
    },
    {
      id: 'jetty-200km',
      claim: 'our island harbour jetty is 200 km long',
      flaw: '200 km is the distance across several atolls; a jetty is measured in metres.',
      fix: 'About 50–200 m',
    },
    {
      id: 'perim-12cm',
      claim: 'the perimeter of the school football field is 300 cm',
      flaw: '300 cm is only 3 metres—smaller than a single classroom! It should be in metres.',
      fix: 'About 250–300 m',
    },
  ] as const;

  const e = rng.pick(errors);
  return {
    signature: `chal-critique:${e.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `${student} writes: “I estimate that ${e.claim}.” Critique this estimate: explain clearly why it is unreasonable (overestimate or underestimate), identify the unit or scale mistake, and suggest a realistic estimate.`,
      answerLines: 3,
      answer: `Unreasonable: ${e.flaw} Realistic estimate: ${e.fix}.`,
      workingSteps: [
        `Test the claimed value against a concrete benchmark: ${e.flaw}`,
        `Replace with a realistic estimate and appropriate metric unit: ${e.fix}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeScaledGridArea(qNum: number, rng: Rng): BuiltQuestion {
  const spec = rng.pick(IRREGULAR_GRID_SHAPES);
  const scaleSide = rng.pick([2, 3, 4] as const);
  const sqArea = scaleSide * scaleSide; // 4, 9, or 16 m² per square
  const full = spec.shadedCells.length;
  const half = spec.halfCells.length;
  // doubleArea = 2 * full + half; totalArea = (doubleArea * sqArea) / 2
  const doubleScaled = (full * 2 + half) * sqArea;
  const scaledStr =
    doubleScaled % 2 === 0
      ? String(doubleScaled / 2)
      : `${Math.floor(doubleScaled / 2)}.5`;
  const rawStr = formatHalfArea(full, half);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `chal-scaled-grid:${spec.id}:${scaleSide}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `On this map of a ${spec.name} in ${island.display}, each grid square measures ${scaleSide} m × ${scaleSide} m (so 1 grid square = ${sqArea} m²). Estimate the real area of the shaded region in m² and explain your two steps.`,
      visual: {
        type: 'composite-grid',
        variant: 'unit-grid',
        gridCols: spec.gridCols,
        gridRows: spec.gridRows,
        shadedCells: spec.shadedCells,
        halfCells: spec.halfCells,
        unitLabel: `1 grid square = ${scaleSide} m × ${scaleSide} m = ${sqArea} m²`,
        alt: `Scaled grid map of ${spec.name} with ${full} full squares and ${half} half squares, where each square equals ${sqArea} m².`,
      },
      answerLines: 3,
      answer: `Approximately ${scaledStr} m² (${rawStr} squares × ${sqArea} m²)`,
      workingSteps: [
        `Count grid area: ${full} full + ${half} halves = ${rawStr} grid squares.`,
        `Multiply by the scale area per square (${sqArea} m²): ${rawStr} × ${sqArea} = ${scaledStr} m².`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeEstimationGameClosest(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const names = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 3);
  const games = [
    {
      id: 'jetty-len',
      item: 'length of the school walkway',
      unit: 'm',
      actual: 48,
      guesses: [42, 53, 46] as const,
    },
    {
      id: 'cooler-cap',
      item: 'capacity of a picnic water cooler',
      unit: 'L',
      actual: 24,
      guesses: [21, 26, 30] as const,
    },
    {
      id: 'coconut-mass',
      item: 'mass of a basket of coconuts',
      unit: 'g',
      actual: 1850,
      guesses: [1600, 1950, 2100] as const,
    },
    {
      id: 'hall-area',
      item: 'area of the school library floor',
      unit: 'm²',
      actual: 72,
      guesses: [65, 76, 84] as const,
    },
    {
      id: 'ferry-sec',
      item: 'duration of a science video clip',
      unit: 's',
      actual: 145,
      guesses: [120, 152, 165] as const,
    },
  ] as const;

  const g = rng.pick(games);
  const diffs = g.guesses.map((val) => Math.abs(val - g.actual));
  const minDiff = Math.min(...diffs);
  const winnerIdx = diffs.indexOf(minDiff);
  const winner = names[winnerIdx];
  const underNames = names.filter((_, i) => g.guesses[i] < g.actual);
  const overNames = names.filter((_, i) => g.guesses[i] > g.actual);

  return {
    signature: `chal-game:${g.id}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `In a Grade 6 estimation game for the ${g.item}, ${names[0]} estimated ${g.guesses[0]} ${g.unit}, ${names[1]} estimated ${g.guesses[1]} ${g.unit}, and ${names[2]} estimated ${g.guesses[2]} ${g.unit}. The actual measurement was ${g.actual} ${g.unit}. (a) Who made the closest estimate and by how much did they differ? (b) Identify who underestimated and who overestimated.`,
      answerLines: 3,
      answer: `(a) ${winner} (off by ${minDiff} ${g.unit}); (b) Underestimated: ${underNames.join(', ')}; Overestimated: ${overNames.join(', ')}`,
      workingSteps: [
        `Find each error: ${names[0]} = |${g.guesses[0]} − ${g.actual}| = ${diffs[0]} ${g.unit}; ${names[1]} = ${diffs[1]} ${g.unit}; ${names[2]} = ${diffs[2]} ${g.unit}.`,
        `Smallest error is ${minDiff} ${g.unit}, so ${winner} wins.`,
        `Below ${g.actual} ${g.unit} (underestimated): ${underNames.join(', ')}. Above ${g.actual} ${g.unit} (overestimated): ${overNames.join(', ')}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeRoundedRectOverUnder(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const roundUp = rng.bool();
  const baseL = rng.int(11, 18);
  const baseW = rng.int(6, 10);
  // 1 d.p. dimensions stored as tenths for zero float drift
  const lTenths = roundUp ? baseL * 10 - rng.pick([1, 2]) : baseL * 10 + rng.pick([1, 2]);
  const wTenths = roundUp ? baseW * 10 - rng.pick([1, 2]) : baseW * 10 + rng.pick([1, 2]);
  const lStr = `${Math.floor(lTenths / 10)}.${lTenths % 10}`;
  const wStr = `${Math.floor(wTenths / 10)}.${wTenths % 10}`;
  const estPerim = 2 * (baseL + baseW);
  const estArea = baseL * baseW;
  const boundType = roundUp ? 'overestimate' : 'underestimate';

  return {
    signature: `chal-round-rect:${lTenths}:${wTenths}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `A rectangular playground court in ${island.display} measures ${lStr} m by ${wStr} m. Round each side to the nearest whole metre to estimate (a) its perimeter and (b) its area. State whether your estimates are overestimates or underestimates and explain why.`,
      answerLines: 3,
      answer: `(a) About ${estPerim} m; (b) About ${estArea} m² (both are ${boundType}s because both dimensions were rounded ${roundUp ? 'up' : 'down'})`,
      workingSteps: [
        `Round to nearest whole metre: ${lStr} m → ${baseL} m and ${wStr} m → ${baseW} m.`,
        `Estimated perimeter = 2 × (${baseL} + ${baseW}) = ${estPerim} m; Estimated area = ${baseL} × ${baseW} = ${estArea} m².`,
        `Since both sides were rounded ${roundUp ? 'up' : 'down'}, both estimates are ${boundType}s.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeTimeCapacityMultiStep(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const jugL = rng.pick([2, 4, 5] as const);
  const secPerJug = rng.pick([12, 15, 20, 30] as const);
  const jugsNeeded = rng.pick([12, 16, 20, 24] as const);
  const tankL = jugL * jugsNeeded;
  const totalSec = jugsNeeded * secPerJug;
  const mins = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  const timeStr = remSec === 0 ? `${mins} min` : `${mins} min ${remSec} s`;
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `chal-tap:${jugL}:${secPerJug}:${jugsNeeded}`,
    question: {
      id: `mgm628-q${qNum}`,
      number: qNum,
      prompt: `At a rainwater tap in ${island.display}, it takes approximately ${secPerJug} seconds to fill a ${jugL} L jug. Estimate how long it will take the same tap to fill an empty ${tankL} L drum, giving your answer in minutes${remSec > 0 ? ' and seconds' : ''}, and explain your estimation steps.`,
      answerLines: 3,
      answer: `About ${timeStr} (${totalSec} s)`,
      workingSteps: [
        `Number of ${jugL} L jugs in ${tankL} L = ${tankL} ÷ ${jugL} = ${jugsNeeded} jugs.`,
        `Estimated time = ${jugsNeeded} × ${secPerJug} s = ${totalSec} s.`,
        `Convert to minutes: ${totalSec} s = ${timeStr}.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportBestMetricUnit,
    buildSupportGridAreaFullAndHalf,
    buildSupportBenchmarkChoice,
    buildSupportPerimeterGridCount,
    buildSupportTimeEstimate,
    buildSupportPairedEstimates,
  ],
  core: [
    buildCoreGridIrregularArea,
    buildCoreReferentLengthOrArea,
    buildCoreReferentMassCapacity,
    buildCorePerimeterStrideEstimate,
    buildCoreTimeRateEstimate,
    buildCoreFieldTripTwoAttributes,
  ],
  challenge: [
    buildChallengeGridLowerUpperBounds,
    buildChallengeCritiqueUnreasonable,
    buildChallengeScaledGridArea,
    buildChallengeEstimationGameClosest,
    buildChallengeRoundedRectOverUnder,
    buildChallengeTimeCapacityMultiStep,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Choose the best metric unit (mm, cm, m, km; g, kg; ml, L; cm², m²; s, min, h) and estimate each measurement using everyday benchmarks or grid squares. Always explain your thinking.',
  core:
    'Estimate area on unit grids using full and half squares, and use referent benchmarks to estimate length, perimeter, mass, capacity, and time. Explain your estimation process clearly.',
  challenge:
    'Bound irregular areas between lower and upper estimates, critique unreasonable estimates, and solve multi-step estimation problems. Justify whether each estimate is an overestimate or underestimate.',
};

export const mgm628Generator: GeneratorModule = {
  outcomeCode: 'MGM628',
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
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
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

      const finalItem = chosen ?? builder(i + 1, rng);
      seenSignatures.add(finalItem.signature);
      seenPrompts.add(finalItem.question.prompt);
      questions.push(finalItem.question);
    }

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: INSTRUCTIONS_BY_TIER[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'What is a "referent" (benchmark), and how does it help you make a more reasonable estimate of length, mass, or capacity?',
        'When estimating the area of an irregular island on a grid, why do we pair half-shaded squares instead of ignoring them or counting each as a whole square?',
        'How can you quickly tell if a classmate’s measurement estimate uses the wrong metric unit?',
      ],
    };
  },
};
