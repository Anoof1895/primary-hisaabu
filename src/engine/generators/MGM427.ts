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
 * MGM427 (Grade 4 — Measurement and Geometry — Measurement (M)):
 * "Estimate lengths, masses, capacity, area, perimeter and time using
 * appropriate units and explain the estimation process."
 *
 * Covers NIE indicators MGM427.a–c:
 * - Real-life benchmarks for 1 km, 1 ml, and 1 minute
 * - Estimating area and perimeter of figures drawn on a square grid by counting
 *   whole and half squares (composite-grid with shadedCells + halfCells)
 * - Developing a sense of time (prayer timeframes, everyday activity durations)
 */

export function estimateGridArea(wholeCount: number, halfCount: number): number {
  return wholeCount + halfCount * 0.5;
}

export function formatHalfArea(wholeCount: number, halfCount: number): string {
  const wholeFromHalves = Math.floor(halfCount / 2);
  const remHalf = halfCount % 2;
  const totalWhole = wholeCount + wholeFromHalves;
  return remHalf === 1 ? `${totalWhole}.5` : `${totalWhole}`;
}

export interface GridFigureTemplate {
  id: string;
  name: string;
  gridCols: number;
  gridRows: number;
  shadedCells: Array<[number, number]>;
  halfCells: Array<[number, number, 'tl' | 'tr' | 'bl' | 'br']>;
  unit: 'cm' | 'm';
}

/**
 * Curated grid figures using 0-indexed [col, row] (row=0 at top).
 * Every figure has non-overlapping shadedCells and halfCells strictly inside bounds.
 */
const SUPPORT_GRID_FIGURES: readonly GridFigureTemplate[] = [
  {
    id: 'house-small',
    name: 'small island house',
    gridCols: 6,
    gridRows: 5,
    shadedCells: [
      [2, 2],
      [3, 2],
      [2, 3],
      [3, 3],
    ],
    halfCells: [
      [2, 1, 'br'],
      [3, 1, 'bl'],
    ],
    unit: 'cm',
  },
  {
    id: 'dhoni-hull',
    name: 'dhoni boat hull',
    gridCols: 7,
    gridRows: 4,
    shadedCells: [
      [2, 1],
      [3, 1],
      [4, 1],
      [2, 2],
      [3, 2],
      [4, 2],
    ],
    halfCells: [
      [1, 1, 'tr'],
      [5, 1, 'tl'],
    ],
    unit: 'cm',
  },
  {
    id: 'trapezoid-a',
    name: 'sloped roof panel',
    gridCols: 6,
    gridRows: 4,
    shadedCells: [
      [2, 1],
      [3, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
    ],
    halfCells: [
      [1, 1, 'br'],
      [4, 1, 'bl'],
    ],
    unit: 'cm',
  },
  {
    id: 'diamond-4',
    name: 'coral diamond motif',
    gridCols: 6,
    gridRows: 5,
    shadedCells: [
      [2, 2],
      [3, 2],
    ],
    halfCells: [
      [2, 1, 'br'],
      [3, 1, 'bl'],
      [2, 3, 'tr'],
      [3, 3, 'tl'],
    ],
    unit: 'cm',
  },
];

const CORE_GRID_FIGURES: readonly GridFigureTemplate[] = [
  {
    id: 'sail-triangle',
    name: 'dhoni triangular sail',
    gridCols: 6,
    gridRows: 5,
    shadedCells: [
      [1, 2],
      [1, 3],
      [2, 3],
    ],
    halfCells: [
      [1, 1, 'bl'],
      [2, 2, 'bl'],
      [3, 3, 'bl'],
    ],
    unit: 'cm',
  },
  {
    id: 'island-lagoon',
    name: 'island lagoon patch',
    gridCols: 7,
    gridRows: 5,
    shadedCells: [
      [2, 1],
      [3, 1],
      [4, 1],
      [2, 2],
      [3, 2],
      [4, 2],
      [2, 3],
      [3, 3],
    ],
    halfCells: [
      [1, 2, 'tr'],
      [5, 2, 'tl'],
      [4, 3, 'tl'],
    ],
    unit: 'cm',
  },
  {
    id: 'arrow-sign',
    name: 'harbour direction sign',
    gridCols: 7,
    gridRows: 5,
    shadedCells: [
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [3, 1],
      [3, 3],
    ],
    halfCells: [
      [4, 1, 'bl'],
      [4, 3, 'tl'],
      [5, 2, 'tl'],
    ],
    unit: 'cm',
  },
  {
    id: 'reef-leaf',
    name: 'palm leaf outline',
    gridCols: 7,
    gridRows: 5,
    shadedCells: [
      [2, 2],
      [3, 2],
      [4, 2],
      [3, 1],
      [3, 3],
    ],
    halfCells: [
      [1, 2, 'br'],
      [2, 1, 'br'],
      [4, 1, 'bl'],
      [4, 3, 'tl'],
      [2, 3, 'tr'],
    ],
    unit: 'cm',
  },
];

const CHALLENGE_GRID_FIGURES: readonly GridFigureTemplate[] = [
  {
    id: 'octagon-plaza',
    name: 'island courtyard mosaic',
    gridCols: 7,
    gridRows: 6,
    shadedCells: [
      [2, 1],
      [3, 1],
      [4, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
      [1, 3],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 3],
      [2, 4],
      [3, 4],
      [4, 4],
    ],
    halfCells: [
      [1, 1, 'br'],
      [5, 1, 'bl'],
      [1, 4, 'tr'],
      [5, 4, 'tl'],
    ],
    unit: 'm',
  },
  {
    id: 'atoll-map',
    name: 'small coral island map',
    gridCols: 8,
    gridRows: 6,
    shadedCells: [
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
      [2, 3],
      [3, 3],
      [4, 3],
      [3, 1],
      [4, 1],
    ],
    halfCells: [
      [2, 1, 'br'],
      [5, 1, 'bl'],
      [1, 2, 'br'],
      [6, 2, 'tl'],
      [5, 3, 'tl'],
      [2, 4, 'tr'],
      [3, 4, 'tl'],
    ],
    unit: 'm',
  },
  {
    id: 'twin-roof-hall',
    name: 'school pavilion floor',
    gridCols: 8,
    gridRows: 5,
    shadedCells: [
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
      [6, 2],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 3],
    ],
    halfCells: [
      [1, 1, 'br'],
      [2, 1, 'bl'],
      [5, 1, 'br'],
      [6, 1, 'bl'],
      [1, 3, 'tr'],
      [6, 3, 'tl'],
    ],
    unit: 'm',
  },
];

interface BenchmarkQuestion {
  prompt: string;
  answer: string;
  steps: string[];
}

const SUPPORT_ESTIMATE_CHOICES: readonly BenchmarkQuestion[] = [
  {
    prompt:
      'Which is the most reasonable estimate for the capacity of a single drop of water from a medicine dropper? (A) 1 ml, (B) 100 ml, (C) 1 L',
    answer: '(A) 1 ml (a few small drops make about 1 ml)',
    steps: [
      'A medicine dropper measures tiny amounts of liquid in millilitres (about 1 ml).',
      '100 ml is half a cup and 1 L is a large water bottle, which are far too large.',
    ],
  },
  {
    prompt:
      'Which is the most reasonable estimate for the distance from one end of an island main road to the harbour? (A) 1 cm, (B) 1 m, (C) 1 km',
    answer: '(C) 1 km',
    steps: [
      '1 km = 1,000 m, which matches a typical 10–15 minute walk between two island landmarks.',
    ],
  },
  {
    prompt:
      'Which activity takes about 1 minute? (A) Blinking your eyes once, (B) Brushing your teeth or tying both shoelaces carefully, (C) Sleeping overnight',
    answer: '(B) Brushing your teeth or tying both shoelaces carefully',
    steps: [
      'Blinking takes less than 1 second; sleeping takes about 8 hours; tying shoelaces or brushing teeth is close to 1 minute (60 seconds).',
    ],
  },
  {
    prompt:
      'Which is the most reasonable estimate for the mass of a Grade 4 Mathematics textbook? (A) 5 g, (B) 400 g, (C) 40 kg',
    answer: '(B) 400 g',
    steps: [
      '5 g is the mass of a paperclip, and 40 kg is heavier than most Grade 4 students.',
      'A textbook has a mass of roughly 400 g (just under half a kilogram).',
    ],
  },
  {
    prompt:
      'Which is the most reasonable estimate for the height of a classroom doorway? (A) 20 cm, (B) 2 m, (C) 2 km',
    answer: '(B) 2 m',
    steps: [
      'A standard classroom doorway is about 2 metres (200 cm) tall.',
    ],
  },
];

const PRAYER_TIMEFRAME_SCENARIOS: readonly BenchmarkQuestion[] = [
  {
    prompt:
      'Estimate how long each daily routine usually takes, choosing seconds, minutes, or hours: (a) Performing Wudu before prayer, (b) The gap between Dhuhr and Asr prayers, (c) Saying "Bismillah".',
    answer: '(a) about 2–3 minutes; (b) about 3 hours; (c) about 1–2 seconds',
    steps: [
      'Wudu takes a few minutes.',
      'Dhuhr (~12:15) to Asr (~15:35) is roughly 3 hours.',
      'Saying a single word takes only 1–2 seconds.',
    ],
  },
  {
    prompt:
      'In the Maldives, Maghrib prayer is around 18:10 and Isha prayer is around 19:25. Is the time between Maghrib and Isha closer to 10 minutes, 1 hour 15 minutes, or 5 hours? Explain your estimate.',
    answer: 'About 1 hour 15 minutes',
    steps: [
      'From 18:10 to 19:10 is 1 hour, and from 19:10 to 19:25 is 15 minutes.',
      'So 1 hour 15 minutes is the reasonable timeframe between Maghrib and Isha.',
    ],
  },
  {
    prompt:
      'Estimate whether each school event takes about 1 minute, 15 minutes, or 1 hour: (a) Singing the national anthem at assembly, (b) Morning break interval, (c) A double Mathematics lesson.',
    answer: '(a) about 1–2 minutes; (b) about 15–20 minutes; (c) about 1 hour',
    steps: [
      'The national anthem lasts roughly 1–2 minutes.',
      'School break interval is around 15–20 minutes, while a double lesson is close to 1 hour.',
    ],
  },
];

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  supportFigures: GridFigureTemplate[];
  supportFigIndex: number;
  coreFigures: GridFigureTemplate[];
  coreFigIndex: number;
  challengeFigures: GridFigureTemplate[];
  challengeFigIndex: number;
  supportChoices: BenchmarkQuestion[];
  supportChoiceIndex: number;
  prayerScenarios: BenchmarkQuestion[];
  prayerIndex: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    supportFigures: rng.shuffle(SUPPORT_GRID_FIGURES),
    supportFigIndex: 0,
    coreFigures: rng.shuffle(CORE_GRID_FIGURES),
    coreFigIndex: 0,
    challengeFigures: rng.shuffle(CHALLENGE_GRID_FIGURES),
    challengeFigIndex: 0,
    supportChoices: rng.shuffle(SUPPORT_ESTIMATE_CHOICES),
    supportChoiceIndex: 0,
    prayerScenarios: rng.shuffle(PRAYER_TIMEFRAME_SCENARIOS),
    prayerIndex: 0,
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

function nextSupportFigure(state: GenerationState): GridFigureTemplate {
  const f = state.supportFigures[state.supportFigIndex % state.supportFigures.length];
  state.supportFigIndex += 1;
  return f;
}

function nextCoreFigure(state: GenerationState): GridFigureTemplate {
  const f = state.coreFigures[state.coreFigIndex % state.coreFigures.length];
  state.coreFigIndex += 1;
  return f;
}

function nextChallengeFigure(state: GenerationState): GridFigureTemplate {
  const f =
    state.challengeFigures[state.challengeFigIndex % state.challengeFigures.length];
  state.challengeFigIndex += 1;
  return f;
}

function buildGridAreaQuestion(
  qNum: number,
  fig: GridFigureTemplate,
  promptText: string,
): QuestionItem {
  const whole = fig.shadedCells.length;
  const half = fig.halfCells.length;
  const areaStr = formatHalfArea(whole, half);
  const unitSq = `${fig.unit}²`;

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: promptText,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: fig.gridCols,
      gridRows: fig.gridRows,
      shadedCells: fig.shadedCells,
      halfCells: fig.halfCells,
      unitLabel: `1 square = 1 ${unitSq}`,
      alt: `Grid figure (${fig.name}) with ${whole} whole shaded squares and ${half} half-squares on a 1 ${fig.unit} grid.`,
    },
    answerLines: 2,
    answer: `${areaStr} ${unitSq} (${whole} whole + ${half} half squares)`,
    workingSteps: [
      `Count whole shaded squares: ${whole}.`,
      `Count half-squares: ${half} half-squares = ${formatHalfArea(0, half)} whole squares.`,
      `Total estimated area = ${whole} + ${formatHalfArea(0, half)} = ${areaStr} ${unitSq}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportGridArea(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const fig = nextSupportFigure(state);
  return buildGridAreaQuestion(
    qNum,
    fig,
    `Estimate the area of this ${fig.name} on the 1 cm square grid by counting the whole shaded squares and combining the half-squares.`,
  );
}

function buildSupportReasonableChoice(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const item =
    state.supportChoices[state.supportChoiceIndex % state.supportChoices.length];
  state.supportChoiceIndex += 1;
  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    answerLines: 2,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 1,
  };
}

function buildSupportPrayerTimeframe(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const item =
    state.prayerScenarios[state.prayerIndex % state.prayerScenarios.length];
  state.prayerIndex += 1;
  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    answerLines: 2,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 2,
  };
}

function buildSupportChooseUnits(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const sets = [
    {
      items: ['the length of a pencil', 'the capacity of a school water bottle', 'the mass of a bag of rice'],
      units: ['cm', 'ml or L', 'kg'],
    },
    {
      items: ['the distance between two islands', 'the capacity of a medicine spoon', 'the mass of an eraser'],
      units: ['km', 'ml', 'g'],
    },
    {
      items: ['the height of a coconut tree', 'the capacity of a water tank', 'the time for morning assembly'],
      units: ['m', 'L', 'min'],
    },
  ];
  const chosen = sets[state.variantCounter % sets.length];
  state.variantCounter += 1;
  const student = nextStudent(state);
  void rng;

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `${student} wants to estimate three measurements. Write the most appropriate unit (cm, m, km, g, kg, ml, L, or min) for: (a) ${chosen.items[0]}, (b) ${chosen.items[1]}, and (c) ${chosen.items[2]}.`,
    answerLines: 2,
    answer: `(a) ${chosen.units[0]}; (b) ${chosen.units[1]}; (c) ${chosen.units[2]}`,
    workingSteps: [
      `Match each everyday object to the metric or time unit that fits its size: (a) ${chosen.units[0]}, (b) ${chosen.units[1]}, (c) ${chosen.units[2]}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreGridArea(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const fig = nextCoreFigure(state);
  return buildGridAreaQuestion(
    qNum,
    fig,
    `Count the whole squares and half-squares to find the area of this ${fig.name} drawn on the 1 cm² grid. Show how you combined the half-squares.`,
  );
}

function buildCoreBenchmarkScaling(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;
  const student = nextStudent(state);
  const island = nextIsland(state);

  if (variant === 0) {
    const minsPerKm = rng.pick([10, 12, 15]);
    const distKm = rng.pick([2, 3]);
    const estMin = minsPerKm * distKm;
    return {
      id: `mgm427-q${qNum}`,
      number: qNum,
      prompt: `${student} knows it takes about ${minsPerKm} minutes to walk 1 km along the ${island.display} ring road. Estimate how long it will take ${student} to walk ${distKm} km at the same steady pace, and explain your benchmark.`,
      answerLines: 2,
      answer: `About ${estMin} minutes`,
      workingSteps: [
        `Use the 1 km benchmark (${minsPerKm} min per km).`,
        `Multiply by ${distKm}: ${distKm} × ${minsPerKm} = ${estMin} minutes.`,
      ],
      marks: 2,
    };
  }

  if (variant === 1) {
    const dropsPerMl = 20;
    const mlCount = rng.pick([3, 4, 5]);
    const estDrops = dropsPerMl * mlCount;
    return {
      id: `mgm427-q${qNum}`,
      number: qNum,
      prompt: `Using a science dropper, 1 ml of water is roughly ${dropsPerMl} drops. Estimate how many drops of water are in a ${mlCount} ml teaspoon, and explain how you used the 1 ml benchmark.`,
      answerLines: 2,
      answer: `About ${estDrops} drops`,
      workingSteps: [
        `Benchmark: 1 ml ≈ ${dropsPerMl} drops.`,
        `${mlCount} ml ≈ ${mlCount} × ${dropsPerMl} = ${estDrops} drops.`,
      ],
      marks: 2,
    };
  }

  const wordsPerMin = rng.pick([15, 20, 25]);
  const mins = rng.pick([4, 5, 6]);
  const estWords = wordsPerMin * mins;
  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `${student} can neatly write about ${wordsPerMin} words in 1 minute. Using this 1-minute benchmark, estimate how many words ${student} can write in ${mins} minutes.`,
    answerLines: 2,
    answer: `About ${estWords} words`,
    workingSteps: [
      `Benchmark: ${wordsPerMin} words per 1 minute.`,
      `In ${mins} minutes: ${mins} × ${wordsPerMin} = ${estWords} words.`,
    ],
    marks: 2,
  };
}

function buildCorePrayerTimeEstimation(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const item =
    state.prayerScenarios[state.prayerIndex % state.prayerScenarios.length];
  state.prayerIndex += 1;
  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: item.prompt,
    answerLines: 2,
    answer: item.answer,
    workingSteps: item.steps,
    marks: 2,
  };
}

function buildCoreEstimateObjectSet(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const benchLen = rng.pick([120, 150, 180]);
  const count = rng.pick([3, 4, 5]);
  const totalCm = benchLen * count;
  const totalM = totalCm / 100;

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `A classroom bench at ${island.display} School is about ${benchLen} cm long. ${student} estimates that ${count} benches fit end-to-end along the back wall. Estimate the length of the back wall in centimetres and in metres.`,
    answerLines: 2,
    answer: `About ${totalCm} cm (${totalM} m)`,
    workingSteps: [
      `Multiply the benchmark length by ${count}: ${count} × ${benchLen} cm = ${totalCm} cm.`,
      `Convert to metres: ${totalCm} cm = ${totalM} m.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeGridAreaAndBounds(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const fig = nextChallengeFigure(state);
  const whole = fig.shadedCells.length;
  const half = fig.halfCells.length;
  const areaStr = formatHalfArea(whole, half);
  const totalGridArea = fig.gridCols * fig.gridRows;

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `Each square on this map grid represents 1 m². Count the whole squares and half-squares to find the area of the ${fig.name}. Then explain why your answer must be less than the full ${fig.gridCols} m × ${fig.gridRows} m grid (${totalGridArea} m²).`,
    visual: {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: fig.gridCols,
      gridRows: fig.gridRows,
      shadedCells: fig.shadedCells,
      halfCells: fig.halfCells,
      unitLabel: '1 square = 1 m²',
      alt: `Map grid of ${fig.name} with ${whole} whole squares and ${half} half-squares.`,
    },
    answerLines: 3,
    answer: `${areaStr} m² (${whole} whole + ${half} half squares, which is less than ${totalGridArea} m²)`,
    workingSteps: [
      `Whole squares = ${whole}; half-squares = ${half} (= ${formatHalfArea(0, half)} whole squares).`,
      `Total area = ${whole} + ${formatHalfArea(0, half)} = ${areaStr} m².`,
      `Reasonableness check: ${areaStr} m² < ${totalGridArea} m² because unshaded border squares remain outside the figure.`,
    ],
    marks: 3,
  };
}

function buildChallengeSpotUnreasonableEstimates(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const student = nextStudent(state);
  const variant = state.variantCounter % 2;
  state.variantCounter += 1;

  if (variant === 0) {
    return {
      id: `mgm427-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote three estimates in a notebook: (a) A pencil is 15 m long, (b) A school water bottle holds 500 L, (c) Tying shoelaces takes 1 hour. Explain why each estimate is unreasonable and write a sensible replacement estimate.`,
      answerLines: 3,
      answer: `(a) About 15 cm (not 15 m); (b) About 500 ml (not 500 L); (c) About 1 minute (not 1 hour)`,
      workingSteps: [
        `(a) 15 m is longer than a classroom; a pencil is around 15 cm.`,
        `(b) 500 L would fill a large water tank; a personal bottle holds around 500 ml (0.5 L).`,
        `(c) Tying shoelaces takes about 1 minute, not 1 hour.`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `${student} made three estimates: (a) A mango weighs 300 kg, (b) A teaspoon holds 5 L of medicine, (c) The walk across a 1 km island road takes 10 seconds. Identify the unit mistake in each and give a reasonable estimate.`,
    answerLines: 3,
    answer: `(a) About 300 g (not 300 kg); (b) About 5 ml (not 5 L); (c) About 10–15 minutes (not 10 seconds)`,
    workingSteps: [
      `(a) 300 kg is as heavy as a motorbike; a mango is about 300 g.`,
      `(b) A teaspoon holds about 5 ml, not 5 L.`,
      `(c) Walking 1 km takes about 10–15 minutes, not 10 seconds.`,
    ],
    marks: 3,
  };
}

function buildChallengeCompareTwoBenchmarks(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const bottleMl = rng.pick([500, 600, 750]);
  const studentsCount = rng.pick([6, 8, 10]);
  const totalMl = bottleMl * studentsCount;
  const totalL = totalMl / 1000;

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `Each student on a ${island.display} clean-up team carries a reusable water bottle holding about ${bottleMl} ml. Estimate the total litres of water carried by a team of ${studentsCount} students, and explain your estimation steps.`,
    answerLines: 3,
    answer: `About ${totalL} L (${totalMl.toLocaleString('en-US')} ml)`,
    workingSteps: [
      `Multiply bottle capacity by ${studentsCount} students: ${studentsCount} × ${bottleMl} ml = ${totalMl.toLocaleString('en-US')} ml.`,
      `Convert to litres (÷ 1,000): ${totalL} L.`,
    ],
    marks: 3,
  };
}

function buildChallengeDailyTimeBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const wuduMin = 3;
  const prayerMin = 7;
  const hwMin = rng.pick([25, 30, 35]);
  const dinnerMin = rng.pick([20, 25]);
  const totalMin = wuduMin + prayerMin + hwMin + dinnerMin;

  return {
    id: `mgm427-q${qNum}`,
    number: qNum,
    prompt: `Between Maghrib (18:10) and Isha (19:25) — about 75 minutes — ${student} plans to spend about ${wuduMin} min on Wudu, ${prayerMin} min on Maghrib prayer, ${hwMin} min on homework, and ${dinnerMin} min on dinner. Estimate the total time needed and explain whether ${student} will finish before Isha.`,
    answerLines: 3,
    answer: `About ${totalMin} min — ${totalMin <= 75 ? `yes, with about ${75 - totalMin} min to spare` : `no, ${totalMin - 75} min over`}`,
    workingSteps: [
      `Add estimated durations: ${wuduMin} + ${prayerMin} + ${hwMin} + ${dinnerMin} = ${totalMin} min.`,
      `Compare with 75 min available between Maghrib and Isha: ${totalMin <= 75 ? `${75 - totalMin} min remaining` : `${totalMin - 75} min short`}.`,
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
    buildSupportGridArea,
    buildSupportReasonableChoice,
    buildSupportPrayerTimeframe,
    buildSupportChooseUnits,
    buildSupportGridArea,
    buildSupportReasonableChoice,
  ],
  core: [
    buildCoreGridArea,
    buildCoreBenchmarkScaling,
    buildCorePrayerTimeEstimation,
    buildCoreEstimateObjectSet,
    buildCoreGridArea,
    buildCoreBenchmarkScaling,
  ],
  challenge: [
    buildChallengeGridAreaAndBounds,
    buildChallengeSpotUnreasonableEstimates,
    buildChallengeCompareTwoBenchmarks,
    buildChallengeDailyTimeBudget,
    buildChallengeGridAreaAndBounds,
    buildChallengeSpotUnreasonableEstimates,
  ],
};

export const mgm427Generator: GeneratorModule = {
  outcomeCode: 'MGM427',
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
        'Use familiar benchmarks (1 km, 1 ml, 1 minute) to choose reasonable estimates, and count whole and half squares on each grid to estimate area.',
      core:
        'Combine whole squares and half-squares (2 half-squares = 1 whole square) to find grid areas, and explain how you use benchmarks for length, capacity, and time estimates.',
      challenge:
        'Check whether estimates are reasonable using real-life benchmarks, justify your grid area counts against the bounding grid, and explain every estimation step.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does knowing a personal benchmark for 1 km, 1 ml, or 1 minute help you spot an unreasonable answer?',
        'Why do we pair two half-squares together as 1 whole square when estimating area on a grid?',
        'How can estimating timeframes help you plan homework and daily prayers on time?',
      ],
    };
  },
};
