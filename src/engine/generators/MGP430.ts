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
 * MGP430 (Grade 4 — Measurement and Geometry — Positions and directions (P)):
 * "Identify and name types of angles (exclude reflex), estimate, measure, compare
 * using degrees and draw angles using a protractor."
 *
 * Covers NIE indicators MGP430.a–e:
 * - Identifying acute, right, obtuse, and straight angles (STRICTLY <= 180°, NO reflex)
 * - Naming angles using three-letter (∠ABC) and single-letter (∠a) notation
 * - Estimating, comparing, measuring, and drawing angles with a protractor
 * - Relating quarter, half, three-quarter, and complete turns to degrees
 *   (1/4 = 90°, 1/2 = 180°, 3/4 = 270°, full = 360°)
 * - Real-life angle applications (carpenters, pilots, engineers, artists, athletes, dhoni builders)
 */

export type Grade4AngleType = 'acute' | 'right' | 'obtuse' | 'straight';

/**
 * Classifies a Grade 4 angle strictly in (0°, 180°].
 * Throws if degrees > 180° (reflex angles are excluded from Grade 4 classification).
 */
export function classifyGrade4Angle(degrees: number): Grade4AngleType {
  if (!Number.isFinite(degrees) || degrees <= 0 || degrees > 180) {
    throw new RangeError(
      `Grade 4 classified angle must be in (0°, 180°] (received ${degrees}°).`,
    );
  }
  if (degrees < 90) return 'acute';
  if (degrees === 90) return 'right';
  if (degrees < 180) return 'obtuse';
  return 'straight';
}

function grade4AngleRule(degrees: number, type: Grade4AngleType): string {
  switch (type) {
    case 'acute':
      return `${degrees}° is less than 90°, so it is an acute angle.`;
    case 'right':
      return `${degrees}° equals exactly 90°, so it is a right angle.`;
    case 'obtuse':
      return `${degrees}° is greater than 90° and less than 180°, so it is an obtuse angle.`;
    case 'straight':
      return `${degrees}° equals exactly 180° (a straight line), so it is a straight angle.`;
  }
}

export interface FractionalTurn {
  fraction: string;
  words: string;
  degrees: number;
}

export const FRACTIONAL_TURNS: readonly FractionalTurn[] = [
  { fraction: '1/4', words: 'a quarter turn', degrees: 90 },
  { fraction: '1/2', words: 'a half turn', degrees: 180 },
  { fraction: '3/4', words: 'a three-quarter turn', degrees: 270 },
  { fraction: '1', words: 'a complete (full) turn', degrees: 360 },
] as const;

const VERTEX_TRIPLES: readonly [string, string, string][] = [
  ['A', 'B', 'C'],
  ['P', 'Q', 'R'],
  ['X', 'Y', 'Z'],
  ['D', 'E', 'F'],
  ['K', 'L', 'M'],
  ['R', 'S', 'T'],
  ['G', 'H', 'J'],
  ['M', 'N', 'P'],
  ['U', 'V', 'W'],
  ['E', 'F', 'G'],
  ['J', 'K', 'L'],
  ['S', 'T', 'U'],
];

const SINGLE_LETTERS = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'f',
  'g',
  'm',
  'n',
  'p',
  'x',
  'y',
] as const;

// Strictly <= 180° pools
const SUPPORT_ACUTE = [20, 30, 40, 45, 50, 60, 70, 75, 80] as const;
const SUPPORT_OBTUSE = [100, 105, 110, 120, 130, 135, 140, 150, 160, 170] as const;
const SUPPORT_DRAW = [30, 45, 60, 75, 90, 120, 135, 150] as const;

const CORE_ACUTE = [25, 35, 40, 55, 65, 70, 75, 85] as const;
const CORE_OBTUSE = [95, 105, 115, 125, 135, 145, 155, 165, 175] as const;
const CORE_DRAW = [35, 50, 65, 80, 90, 110, 125, 140, 160] as const;

const CHALLENGE_EXACT = [
  28, 37, 42, 54, 63, 72, 84, 90, 106, 118, 127, 136, 148, 159, 168, 180,
] as const;
const CHALLENGE_START_ANGLES = [20, 25, 30, 35, 40, 45, 55, 60, 70, 115, 130, 145] as const;

interface GenerationState {
  triples: [string, string, string][];
  tripleIdx: number;
  letters: string[];
  letterIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  students: string[];
  studentIdx: number;
  startAngles: number[];
  startIdx: number;
  usedMeasure: Set<number>;
  usedDraw: Set<number>;
  turnVariant: number;
  profVariant: number;
  specialIdx: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    triples: rng.shuffle(VERTEX_TRIPLES),
    tripleIdx: 0,
    letters: rng.shuffle(SINGLE_LETTERS),
    letterIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    startAngles: rng.shuffle(CHALLENGE_START_ANGLES),
    startIdx: 0,
    usedMeasure: new Set<number>(),
    usedDraw: new Set<number>(),
    turnVariant: 0,
    profVariant: 0,
    specialIdx: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextTriple(s: GenerationState): [string, string, string] {
  const t = s.triples[s.tripleIdx % s.triples.length];
  s.tripleIdx += 1;
  return t;
}

function nextLetter(s: GenerationState): string {
  const l = s.letters[s.letterIdx % s.letters.length];
  s.letterIdx += 1;
  return l;
}

function nextIsland(s: GenerationState): MaldivianIsland {
  const i = s.islands[s.islandIdx % s.islands.length];
  s.islandIdx += 1;
  return i;
}

function nextStudent(s: GenerationState): string {
  const st = s.students[s.studentIdx % s.students.length];
  s.studentIdx += 1;
  return st;
}

function nextStartAngle(s: GenerationState): number {
  const a = s.startAngles[s.startIdx % s.startAngles.length];
  s.startIdx += 1;
  return a;
}

function pickUnused(pool: readonly number[], used: Set<number>, rng: Rng): number {
  const fresh = pool.filter((v) => !used.has(v));
  const choice = fresh.length > 0 ? rng.pick(fresh) : rng.pick(pool);
  used.add(choice);
  return choice;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportReadVertexAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pool = qNum % 2 === 1 ? SUPPORT_ACUTE : SUPPORT_OBTUSE;
  const degrees = pickUnused(pool, state.usedMeasure, rng);
  const type = classifyGrade4Angle(degrees);
  const [a, b, c] = nextTriple(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Use the protractor below to read the size of ∠${a}${b}${c} in degrees, then classify it as acute, right, obtuse, or straight.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Angle ${a}${b}${c} on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Start at 0° on ray ${b}${c} and read the scale to ray ${b}${a}: ${degrees}°.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportReadSingleLetter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const specials = [90, 180];
  let degrees: number;
  if (
    state.specialIdx < specials.length &&
    !state.usedMeasure.has(specials[state.specialIdx])
  ) {
    degrees = specials[state.specialIdx];
    state.specialIdx += 1;
    state.usedMeasure.add(degrees);
  } else {
    degrees = pickUnused(
      [...SUPPORT_ACUTE, ...SUPPORT_OBTUSE],
      state.usedMeasure,
      rng,
    );
  }
  const type = classifyGrade4Angle(degrees);
  const letter = nextLetter(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Read the measurement of ∠${letter} on the protractor below and state whether it is acute, right, obtuse, or straight.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: letter,
      alt: `Angle ${letter} on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${letter} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Read from 0° along the baseline ray to the second ray: ${degrees}°.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportFractionalTurn(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const turn = FRACTIONAL_TURNS[state.turnVariant % FRACTIONAL_TURNS.length];
  state.turnVariant += 1;
  const student = nextStudent(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `${student} turns through ${turn.words} (${turn.fraction} turn) during a PE drill on the school field. How many degrees is ${turn.words}?`,
    answerLines: 2,
    answer: `${turn.degrees}°`,
    workingSteps: [
      `A complete turn is 360°, and a 1/4 turn is 90°.`,
      `${turn.fraction} turn = ${turn.degrees}°.`,
    ],
    marks: 1,
  };
}

function buildSupportDrawAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(SUPPORT_DRAW, state.usedDraw, rng);
  const type = classifyGrade4Angle(degrees);
  const [a, b, c] = nextTriple(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Use a ruler and protractor to draw ∠${a}${b}${c} = ${degrees}° in the box below. Label vertex ${b} and classify the angle as acute, right, obtuse, or straight.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Drawn ∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Draw horizontal baseline ray ${b}${c} with a ruler.`,
      `Place the protractor center on ${b} with 0° on ${b}${c}, mark ${degrees}°, and draw ray ${b}${a}.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportProfessionAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const [a, b, c] = nextTriple(state);
  const variant = state.profVariant % 4;
  state.profVariant += 1;

  let degrees: number;
  let prompt: string;
  if (variant === 0) {
    degrees = pickUnused([45, 60, 120, 135], state.usedMeasure, rng);
    prompt = `A carpenter in ${island.display} checks the wooden frame angle ∠${a}${b}${c} on the protractor below. Read its size in degrees and classify it.`;
  } else if (variant === 1) {
    degrees = pickUnused([30, 40, 110, 150], state.usedMeasure, rng);
    prompt = `A seaplane pilot approaching ${island.display} checks the wing flap angle ∠${a}${b}${c} shown on the protractor. Record its measurement and angle type.`;
  } else if (variant === 2) {
    degrees = pickUnused([90, 50, 130, 140], state.usedMeasure, rng);
    prompt = `An artist painting a mural in ${island.display} measures geometric angle ∠${a}${b}${c} on the protractor below. State its size and classify it.`;
  } else {
    degrees = pickUnused([75, 105, 160, 180], state.usedMeasure, rng);
    prompt = `An engineer inspecting a jetty ramp in ${island.display} reads angle ∠${a}${b}${c} on the protractor. Write its degree size and classification.`;
  }

  const type = classifyGrade4Angle(degrees);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Real-life angle ${a}${b}${c} on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Read the protractor scale from 0° on ray ${b}${c} to ray ${b}${a}: ${degrees}°.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportClassifyFour(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const acute = rng.pick(SUPPORT_ACUTE);
  const obtuse = rng.pick(SUPPORT_OBTUSE);
  const student = nextStudent(state);
  const angles = rng.shuffle([acute, 90, obtuse, 180]);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `${student} found four angles in the classroom: ${angles.map((d) => `${d}°`).join(', ')}. Classify each angle as acute, right, obtuse, or straight.`,
    answerLines: 2,
    answer: angles.map((d) => `${d}°: ${classifyGrade4Angle(d)}`).join('; '),
    workingSteps: angles.map((d) =>
      grade4AngleRule(d, classifyGrade4Angle(d)),
    ),
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreNameAndMeasure(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(
    [...CORE_ACUTE, 90, ...CORE_OBTUSE, 180],
    state.usedMeasure,
    rng,
  );
  const type = classifyGrade4Angle(degrees);
  const [a, b, c] = nextTriple(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Write the three-letter name for the angle with vertex ${b} below, read its measure to the nearest 5° on the protractor, and classify it (acute, right, obtuse, or straight).`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Angle ${a}${b}${c} on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} (or ∠${c}${b}${a}) = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Put the vertex letter ${b} in the middle: ∠${a}${b}${c} (or ∠${c}${b}${a}).`,
      `Read the scale from 0° on ray ${b}${c} to ray ${b}${a}: ${degrees}°.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildCoreEstimateAndMeasure(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(
    [...CORE_ACUTE, ...CORE_OBTUSE],
    state.usedMeasure,
    rng,
  );
  const type = classifyGrade4Angle(degrees);
  const letter = nextLetter(state);
  const benchmark =
    degrees < 90
      ? 'less than a 90° right angle'
      : 'between a 90° right angle and a 180° straight angle';

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `First estimate whether ∠${letter} below is acute or obtuse by comparing it to a 90° right angle. Then measure ∠${letter} with your own protractor to the nearest 5°.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: false,
      label: letter,
      alt: `Unmarked angle ${letter} measuring ${degrees} degrees for estimation and measurement.`,
    },
    answerLines: 2,
    answer: `∠${letter} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Visual benchmark: ∠${letter} is ${benchmark}, so it is ${type}.`,
      `Using a protractor centered on the vertex with 0° on the baseline ray gives ${degrees}°.`,
    ],
    marks: 2,
  };
}

function buildCoreTurnContext(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.turnVariant % 4;
  state.turnVariant += 1;

  if (variant === 0) {
    return {
      id: `mgp430-q${qNum}`,
      number: qNum,
      prompt: `A lighthouse beam near ${island.display} sweeps through a 3/4 turn. How many degrees has the beam turned, and how many degrees remain to complete 1 full turn (360°)?`,
      answerLines: 2,
      answer: `270° turned; 90° (1/4 turn) remaining`,
      workingSteps: [
        `1/4 turn = 90°, so 3/4 turn = 3 × 90° = 270°.`,
        `Remaining to reach a full turn: 360° − 270° = 90° (a 1/4 turn).`,
      ],
      marks: 2,
    };
  }
  if (variant === 1) {
    return {
      id: `mgp430-q${qNum}`,
      number: qNum,
      prompt: `A dhoni captain leaving ${island.display} harbour makes a 1/4 turn to port, then another 1/4 turn in the same direction. What fraction of a full turn has the dhoni made, and how many degrees is that?`,
      answerLines: 2,
      answer: `1/2 turn = 180°`,
      workingSteps: [
        `1/4 turn + 1/4 turn = 2/4 = 1/2 turn.`,
        `90° + 90° = 180° (a half turn).`,
      ],
      marks: 2,
    };
  }
  if (variant === 2) {
    return {
      id: `mgp430-q${qNum}`,
      number: qNum,
      prompt: `An athlete on ${island.display} performs a 1/2 turn followed by a 1/4 turn in the same direction during gymnastics practice. State the total turn as a fraction of a full turn and in degrees.`,
      answerLines: 2,
      answer: `3/4 turn = 270°`,
      workingSteps: [
        `1/2 turn = 180° and 1/4 turn = 90°.`,
        `Total = 180° + 90° = 270°, which is a 3/4 turn.`,
      ],
      marks: 2,
    };
  }
  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Match each turn to its exact angle in degrees: (a) 1/4 turn, (b) 1/2 turn, (c) 3/4 turn, (d) complete turn.`,
    answerLines: 2,
    answer: `(a) 90°; (b) 180°; (c) 270°; (d) 360°`,
    workingSteps: [
      `Each quarter turn equals 90°: 1/4 = 90°, 1/2 = 180°, 3/4 = 270°, full = 360°.`,
    ],
    marks: 2,
  };
}

function buildCoreDrawAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(CORE_DRAW, state.usedDraw, rng);
  const type = classifyGrade4Angle(degrees);
  const [a, b, c] = nextTriple(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Draw ∠${a}${b}${c} = ${degrees}° using a ruler and protractor. Mark the angle arc, label all three letters with ${b} at the vertex, and state its angle type.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Drawn ∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Draw baseline ray ${b}${c} with a ruler.`,
      `Align protractor center at ${b} and 0° along ${b}${c}, mark ${degrees}°, and draw ray ${b}${a}.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildCoreProfessionCompare(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const [a, b, c] = nextTriple(state);
  const degrees = pickUnused([...CORE_ACUTE, ...CORE_OBTUSE], state.usedMeasure, rng);
  const type = classifyGrade4Angle(degrees);
  const diffFromRight = Math.abs(90 - degrees);
  const relation = degrees < 90 ? 'smaller than' : 'greater than';

  const professions = [
    `A dhoni carpenter in ${island.display} shapes a timber rib at ∠${a}${b}${c}.`,
    `An island engineer in ${island.display} sets a solar-panel support at ∠${a}${b}${c}.`,
    `A seaplane pilot over ${island.display} checks a climb indicator at ∠${a}${b}${c}.`,
    `An athlete training in ${island.display} bends an elbow joint at ∠${a}${b}${c}.`,
  ];
  const intro = professions[state.profVariant % professions.length];
  state.profVariant += 1;

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `${intro} Read ∠${a}${b}${c} on the protractor, classify it, and state how many degrees ${relation} a right angle (90°) it is.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Angle ${a}${b}${c} on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} = ${degrees}° (${type}); ${diffFromRight}° ${relation} 90°`,
    workingSteps: [
      `Read protractor scale: ∠${a}${b}${c} = ${degrees}° (${type}).`,
      `Difference from a right angle: |${degrees}° − 90°| = ${diffFromRight}° ${relation} 90°.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeRotatedProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(CHALLENGE_EXACT, state.usedMeasure, rng);
  const type = classifyGrade4Angle(degrees);
  const startAngleDeg = nextStartAngle(state);
  const [a, b, c] = nextTriple(state);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Ray ${b}${c} is rotated away from horizontal. Read ∠${a}${b}${c} accurately to the nearest degree on the aligned protractor below and classify it as acute, right, obtuse, or straight.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Rotated angle ${a}${b}${c} starting at ${startAngleDeg} degrees on an aligned protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Locate 0° aligned along the rotated ray ${b}${c} and read counter-clockwise to ray ${b}${a}: ${degrees}°.`,
      grade4AngleRule(degrees, type),
    ],
    marks: 2,
  };
}

function buildChallengeEstimateCompareRotated(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pool = CHALLENGE_EXACT.filter((d) => d !== 90 && d !== 180);
  const degrees = pickUnused(pool, state.usedMeasure, rng);
  const type = classifyGrade4Angle(degrees);
  const startAngleDeg = nextStartAngle(state);
  const letter = nextLetter(state);
  const toStraight = 180 - degrees;

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Estimate ∠${letter} below, then align your protractor along the slanted baseline ray to measure ∠${letter}. Classify it and calculate how many more degrees are needed to make a straight angle (180°).`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg,
      showProtractor: false,
      label: letter,
      alt: `Rotated angle ${letter} starting at ${startAngleDeg} degrees and measuring ${degrees} degrees.`,
    },
    answerLines: 3,
    answer: `∠${letter} = ${degrees}° (${type}); ${toStraight}° needed to make 180°`,
    workingSteps: [
      `Place the protractor center on the vertex with 0° along the slanted baseline ray: ∠${letter} = ${degrees}°.`,
      grade4AngleRule(degrees, type),
      `Degrees needed to reach a straight angle: 180° − ${degrees}° = ${toStraight}°.`,
    ],
    marks: 3,
  };
}

function buildChallengeOrderAndCompare(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const acute = rng.pick([38, 47, 64, 73]);
  const obtuse = rng.pick([108, 124, 142, 165]);
  const student = nextStudent(state);
  const entries = rng.shuffle([
    { label: `${acute}°`, deg: acute },
    { label: 'a right angle (1/4 turn)', deg: 90 },
    { label: `${obtuse}°`, deg: obtuse },
    { label: 'a straight angle (1/2 turn)', deg: 180 },
  ]);
  const sorted = [...entries].sort((x, y) => x.deg - y.deg);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `${student} compares four angles: ${entries.map((e) => e.label).join(', ')}. Order them from SMALLEST to LARGEST in degrees and classify each as acute, right, obtuse, or straight.`,
    answerLines: 3,
    answer: sorted
      .map((e) => `${e.deg}° (${classifyGrade4Angle(e.deg)})`)
      .join(' < '),
    workingSteps: [
      `Convert turn descriptions to degrees: right angle = 90°, straight angle = 180°.`,
      `Order ascending: ${sorted.map((e) => `${e.deg}°`).join(' < ')}.`,
    ],
    marks: 3,
  };
}

function buildChallengeStraightOrRightSplit(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.profVariant % 2;
  state.profVariant += 1;

  if (variant === 0) {
    const part = rng.pick([26, 34, 41, 53, 62, 74]);
    const missing = 90 - part;
    return {
      id: `mgp430-q${qNum}`,
      number: qNum,
      prompt: `A carpenter in ${island.display} divides a 90° right-angle corner into two smaller angles. One angle measures ${part}°. Find the size of the second angle and classify both angles.`,
      answerLines: 2,
      answer: `${missing}° (both ${part}° and ${missing}° are acute angles)`,
      workingSteps: [
        `A right angle equals 90°.`,
        `Second angle = 90° − ${part}° = ${missing}°.`,
        `Both ${part}° and ${missing}° are less than 90°, so both are acute angles.`,
      ],
      marks: 2,
    };
  }

  const part = rng.pick([38, 46, 55, 67, 112, 128, 145]);
  const missing = 180 - part;
  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `An engineer in ${island.display} marks a straight line (180°) with a jetty brace meeting it at ${part}°. Calculate the adjacent angle on the straight line and classify both angles.`,
    answerLines: 2,
    answer: `${missing}° (${part}° is ${classifyGrade4Angle(part)}; ${missing}° is ${classifyGrade4Angle(missing)})`,
    workingSteps: [
      `Angles on a straight line add up to 180°.`,
      `Adjacent angle = 180° − ${part}° = ${missing}°.`,
      `${grade4AngleRule(part, classifyGrade4Angle(part))} ${grade4AngleRule(missing, classifyGrade4Angle(missing))}`,
    ],
    marks: 3,
  };
}

function buildChallengeExactDraw(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pool = [38, 47, 64, 78, 112, 126, 142, 158];
  const degrees = pickUnused(pool, state.usedDraw, rng);
  const type = classifyGrade4Angle(degrees);
  const [a, b, c] = nextTriple(state);
  const diff90 = Math.abs(90 - degrees);

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `Use a ruler and protractor to draw ∠${a}${b}${c} = ${degrees}° to the nearest degree. Classify ∠${a}${b}${c} and state how many degrees it differs from a right angle (90°).`,
    workspace: 'draw-box',
    answerLines: 2,
    answer: `Drawn ∠${a}${b}${c} = ${degrees}° (${type}); differs from 90° by ${diff90}°`,
    workingSteps: [
      `Draw ray ${b}${c}, center your protractor at ${b} with 0° on ${b}${c}, mark ${degrees}°, and draw ray ${b}${a}.`,
      grade4AngleRule(degrees, type),
      `Difference from 90°: |${degrees}° − 90°| = ${diff90}°.`,
    ],
    marks: 3,
  };
}

function buildChallengeTurnSteps(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.turnVariant % 2;
  state.turnVariant += 1;

  if (variant === 0) {
    return {
      id: `mgp430-q${qNum}`,
      number: qNum,
      prompt: `A seaplane circling above ${island.display} completes a 1/4 turn clockwise, then a 1/2 turn clockwise. How many degrees has it turned in total, and what fraction of a complete turn is still needed to reach 360°?`,
      answerLines: 3,
      answer: `270° turned (3/4 turn); 1/4 turn (90°) remaining`,
      workingSteps: [
        `1/4 turn = 90°; 1/2 turn = 180°.`,
        `Total turn = 90° + 180° = 270° (3/4 of a complete turn).`,
        `Remaining to reach 360°: 360° − 270° = 90° = 1/4 turn.`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgp430-q${qNum}`,
    number: qNum,
    prompt: `A wind-vane at ${island.display} weather station makes 3 quarter turns clockwise from North. How many degrees did it turn, and how many more quarter turns would bring it back to a complete 360° turn?`,
    answerLines: 2,
    answer: `270°; 1 more quarter turn (90°)`,
    workingSteps: [
      `3 × 90° = 270° (a 3/4 turn).`,
      `4 quarter turns make 360°, so 4 − 3 = 1 more quarter turn (90°) is needed.`,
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
    buildSupportReadVertexAngle,
    buildSupportReadSingleLetter,
    buildSupportFractionalTurn,
    buildSupportDrawAngle,
    buildSupportProfessionAngle,
    buildSupportClassifyFour,
  ],
  core: [
    buildCoreNameAndMeasure,
    buildCoreEstimateAndMeasure,
    buildCoreTurnContext,
    buildCoreDrawAngle,
    buildCoreProfessionCompare,
  ],
  challenge: [
    buildChallengeRotatedProtractor,
    buildChallengeEstimateCompareRotated,
    buildChallengeOrderAndCompare,
    buildChallengeStraightOrRightSplit,
    buildChallengeExactDraw,
    buildChallengeTurnSteps,
  ],
};

export const mgp430Generator: GeneratorModule = {
  outcomeCode: 'MGP430',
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
        'Read each angle from 0° on the protractor. Classify angles up to 180° as acute, right, obtuse, or straight, and connect quarter/half/full turns to degrees.',
      core:
        'Name angles using ∠ABC or ∠a notation, estimate before measuring with a protractor, draw exact angles, and relate fractional turns to degrees.',
      challenge:
        'Measure rotated angles accurately to the nearest degree, compare angles against 90° and 180° benchmarks, and solve multi-step turn and profession problems.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does comparing an angle to a 90° right angle help you check whether your protractor reading is reasonable?',
        'Explain why the vertex letter must always go in the middle when writing a three-letter angle name like ∠ABC.',
        'Describe one way a carpenter, pilot, engineer, artist, or athlete relies on accurate angle measurements.',
      ],
    };
  },
};
