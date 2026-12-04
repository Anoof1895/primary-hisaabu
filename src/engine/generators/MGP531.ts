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
 * MGP531 (Grade 5 — Measurement and Geometry — Positions & directions (P)):
 * "Measure and draw angles up to 360° using a protractor, and classify them as
 * acute, right, obtuse, reflex or straight angles."
 *
 * Covers NIE indicators MGP531.a–d:
 * - Measuring angles up to 360° with a protractor
 * - Naming angles using three-letter (∠ABC) and single-letter (∠a) notation
 * - Drawing acute, right, obtuse, straight, and reflex angles
 * - Real-life angle applications (carpenters, pilots, engineers, dhoni builders)
 */

export type AngleType = 'acute' | 'right' | 'obtuse' | 'straight' | 'reflex';

/**
 * Classifies an angle in degrees (1°–359°) according to standard NIE thresholds:
 * - acute:    < 90°
 * - right:    = 90°
 * - obtuse:   91°–179°
 * - straight: = 180°
 * - reflex:   181°–359°
 */
export function classifyAngle(degrees: number): AngleType {
  if (!Number.isFinite(degrees) || degrees <= 0 || degrees >= 360) {
    throw new RangeError(
      `Angle must be strictly between 0° and 360° (received ${degrees}°).`,
    );
  }
  if (degrees < 90) return 'acute';
  if (degrees === 90) return 'right';
  if (degrees < 180) return 'obtuse';
  if (degrees === 180) return 'straight';
  return 'reflex';
}

/**
 * Calculates the reflex angle corresponding to a smaller inner angle (1°–179°).
 */
export function calculateReflexAngle(innerDegrees: number): number {
  if (!Number.isFinite(innerDegrees) || innerDegrees <= 0 || innerDegrees >= 180) {
    throw new RangeError(
      `Inner angle must be strictly between 0° and 180° (received ${innerDegrees}°).`,
    );
  }
  return 360 - innerDegrees;
}

function angleTypeRuleNote(degrees: number, type: AngleType): string {
  switch (type) {
    case 'acute':
      return `${degrees}° is less than 90°, so it is an acute angle.`;
    case 'right':
      return `${degrees}° equals exactly 90°, so it is a right angle.`;
    case 'obtuse':
      return `${degrees}° is greater than 90° and less than 180°, so it is an obtuse angle.`;
    case 'straight':
      return `${degrees}° equals exactly 180° (a straight line), so it is a straight angle.`;
    case 'reflex':
      return `${degrees}° is greater than 180° and less than 360°, so it is a reflex angle.`;
  }
}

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

const SINGLE_ANGLE_LETTERS = [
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

// Support tier: multiples of 10° and 15° up to 180°
const SUPPORT_ACUTE_ANGLES = [20, 30, 40, 45, 50, 60, 70, 75, 80] as const;
const SUPPORT_OBTUSE_ANGLES = [
  100, 105, 110, 120, 130, 135, 140, 150, 160, 165, 170,
] as const;
const SUPPORT_DRAW_ANGLES = [30, 45, 60, 75, 90, 120, 135, 150] as const;

// Core tier: multiples of 5°/10° including reflex 190°–350°
const CORE_ACUTE_ANGLES = [25, 35, 40, 45, 55, 65, 70, 75, 85] as const;
const CORE_OBTUSE_ANGLES = [95, 105, 115, 125, 135, 145, 155, 165, 175] as const;
const CORE_REFLEX_ANGLES = [
  190, 195, 200, 210, 215, 220, 225, 230, 240, 250, 255, 260, 270, 280, 285,
  290, 300, 310, 315, 320, 330, 340, 345, 350,
] as const;

// Challenge tier: rotated start angles (strictly non-horizontal) and inner angles for 360° - inner
const CHALLENGE_START_ANGLES = [
  20, 25, 30, 35, 40, 45, 55, 60, 70, 110, 125, 135, 145, 155, 205, 215, 225,
  240, 295, 315,
] as const;

const CHALLENGE_INNER_ANGLES = [
  25, 35, 42, 48, 55, 64, 72, 78, 85, 95, 108, 115, 124, 132, 145, 156, 162,
  168,
] as const;

const CHALLENGE_MEASURE_ANGLES = [
  35, 55, 75, 90, 115, 130, 155, 180, 195, 215, 235, 250, 275, 290, 310, 335,
] as const;

interface GenerationState {
  vertexTriples: [string, string, string][];
  vertexIndex: number;
  letters: string[];
  letterIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  students: string[];
  studentIndex: number;
  startAngles: number[];
  startAngleIndex: number;
  usedMeasureDegrees: Set<number>;
  usedDrawDegrees: Set<number>;
  usedInnerDegrees: Set<number>;
  usedPrompts: Set<string>;
  realLifeVariant: number;
  navVariant: number;
  carpentryVariant: number;
  supportSpecialIndex: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    vertexTriples: rng.shuffle(VERTEX_TRIPLES),
    vertexIndex: 0,
    letters: rng.shuffle(SINGLE_ANGLE_LETTERS),
    letterIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    startAngles: rng.shuffle(CHALLENGE_START_ANGLES),
    startAngleIndex: 0,
    usedMeasureDegrees: new Set<number>(),
    usedDrawDegrees: new Set<number>(),
    usedInnerDegrees: new Set<number>(),
    usedPrompts: new Set<string>(),
    realLifeVariant: 0,
    navVariant: 0,
    carpentryVariant: 0,
    supportSpecialIndex: 0,
  };
}

function nextVertexTriple(state: GenerationState): [string, string, string] {
  const triple = state.vertexTriples[state.vertexIndex % state.vertexTriples.length];
  state.vertexIndex += 1;
  return triple;
}

function nextLetter(state: GenerationState): string {
  const letter = state.letters[state.letterIndex % state.letters.length];
  state.letterIndex += 1;
  return letter;
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const island = state.islands[state.islandIndex % state.islands.length];
  state.islandIndex += 1;
  return island;
}

function nextStudent(state: GenerationState): string {
  const student = state.students[state.studentIndex % state.students.length];
  state.studentIndex += 1;
  return student;
}

function nextStartAngle(state: GenerationState): number {
  const angle = state.startAngles[state.startAngleIndex % state.startAngles.length];
  state.startAngleIndex += 1;
  return angle;
}

function pickUnused(
  pool: readonly number[],
  used: Set<number>,
  rng: Rng,
): number {
  const fresh = pool.filter((v) => !used.has(v));
  const choice = fresh.length > 0 ? rng.pick(fresh) : rng.pick(pool);
  used.add(choice);
  return choice;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportProtractorVertex(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pool =
    qNum % 2 === 1
      ? [...SUPPORT_ACUTE_ANGLES, ...SUPPORT_OBTUSE_ANGLES]
      : [...SUPPORT_OBTUSE_ANGLES, ...SUPPORT_ACUTE_ANGLES];
  const degrees = pickUnused(pool, state.usedMeasureDegrees, rng);
  const type = classifyAngle(degrees);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Use the protractor below to read the size of ∠${a}${b}${c}. Then classify it as acute, right, obtuse, or straight.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Angle ${a}${b}${c} placed on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `${degrees}° (${type} angle)`,
    workingSteps: [
      `Start at 0° along baseline ray ${b}${c} and read counter-clockwise to ray ${b}${a}: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportProtractorLetter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const specialOrder = [90, 180];
  let degrees: number;
  if (
    state.supportSpecialIndex < specialOrder.length &&
    !state.usedMeasureDegrees.has(specialOrder[state.supportSpecialIndex])
  ) {
    degrees = specialOrder[state.supportSpecialIndex];
    state.supportSpecialIndex += 1;
    state.usedMeasureDegrees.add(degrees);
  } else {
    degrees = pickUnused(
      [...SUPPORT_ACUTE_ANGLES, ...SUPPORT_OBTUSE_ANGLES],
      state.usedMeasureDegrees,
      rng,
    );
  }
  const type = classifyAngle(degrees);
  const letter = nextLetter(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Read the size of angle ∠${letter} on the protractor below and classify it as acute, right, obtuse, or straight.`,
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
      `Align 0° with the horizontal baseline ray and read the scale at the second ray: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportRealLifeProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const [a, b, c] = nextVertexTriple(state);
  const variant = state.realLifeVariant % 4;
  state.realLifeVariant += 1;

  let degrees: number;
  let prompt: string;

  if (variant === 0) {
    degrees = pickUnused([45, 60, 120, 135], state.usedMeasureDegrees, rng);
    prompt = `A dhoni builder in ${island.display} checks the timber bow brace angle ∠${a}${b}${c} shown on the protractor. Read its size in degrees and classify the angle.`;
  } else if (variant === 1) {
    degrees = pickUnused([30, 40, 110, 150], state.usedMeasureDegrees, rng);
    prompt = `A seaplane pilot preparing to land at ${island.display} checks the approach angle ∠${a}${b}${c} on the protractor below. State its measurement and angle type.`;
  } else if (variant === 2) {
    degrees = pickUnused([90, 45, 135, 120], state.usedMeasureDegrees, rng);
    prompt = `A carpenter building a school desk in ${island.display} measures corner joint ∠${a}${b}${c} with a protractor. Read the angle size and classify it.`;
  } else {
    degrees = pickUnused([180, 150, 75, 60], state.usedMeasureDegrees, rng);
    prompt = `An island engineer in ${island.display} inspects a jetty handrail angle ∠${a}${b}${c} using the protractor below. Record its size in degrees and classify it.`;
  }

  const type = classifyAngle(degrees);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Real-life angle ${a}${b}${c} shown on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `${degrees}° (${type} angle)`,
    workingSteps: [
      `Read the protractor scale from ray ${b}${c} (0°) to ray ${b}${a}: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportDrawAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(SUPPORT_DRAW_ANGLES, state.usedDrawDegrees, rng);
  const type = classifyAngle(degrees);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Use a ruler and protractor to draw ∠${a}${b}${c} = ${degrees}°. Label vertex ${b}, mark the angle, and state whether it is acute, right, obtuse, or straight.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Drawn ∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Draw a straight horizontal baseline ray ${b}${c} using a ruler.`,
      `Place the protractor center on vertex ${b} with 0° along ray ${b}${c}, mark ${degrees}°, and draw ray ${b}${a}.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportNameAndMeasure(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(
    [...SUPPORT_OBTUSE_ANGLES, ...SUPPORT_ACUTE_ANGLES],
    state.usedMeasureDegrees,
    rng,
  );
  const type = classifyAngle(degrees);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Write the three-letter name of the angle below (remember to put vertex ${b} in the middle), read its size on the protractor, and classify it.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Angle with rays ${b}${a} and ${b}${c} on a 180-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} (or ∠${c}${b}${a}) = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Vertex ${b} sits in the middle of the three-letter angle name: ∠${a}${b}${c} (or ∠${c}${b}${a}).`,
      `The ray ${b}${a} points to ${degrees}° on the protractor scale.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildSupportClassifySet(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const acute = rng.pick(SUPPORT_ACUTE_ANGLES);
  const obtuse = rng.pick(SUPPORT_OBTUSE_ANGLES);
  const student = nextStudent(state);
  const angles = rng.shuffle([acute, 90, obtuse, 180]);

  const answerParts = angles.map((d) => `${d}°: ${classifyAngle(d)}`);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `${student} measured four angles around the classroom: ${angles.map((d) => `${d}°`).join(', ')}. Classify each angle as acute, right, obtuse, or straight.`,
    answerLines: 2,
    answer: answerParts.join('; '),
    workingSteps: angles.map((d) => angleTypeRuleNote(d, classifyAngle(d))),
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreReflexProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(CORE_REFLEX_ANGLES, state.usedMeasureDegrees, rng);
  const type = classifyAngle(degrees);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Use the 360° protractor below to read reflex angle ∠${a}${b}${c}. Write its measurement in degrees and state why it is classified as a ${type} angle.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: true,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Reflex angle ${a}${b}${c} on a 360-degree protractor measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `${degrees}° (${type} angle)`,
    workingSteps: [
      `Follow the marked outer arc counter-clockwise from 0° on ray ${b}${c} past 180° to ray ${b}${a}: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildCoreStandardProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pool = [...CORE_ACUTE_ANGLES, 90, ...CORE_OBTUSE_ANGLES, 180];
  const degrees = pickUnused(pool, state.usedMeasureDegrees, rng);
  const type = classifyAngle(degrees);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Name the angle with vertex ${b} below using three-letter notation, measure it to the nearest 5° using the protractor, and classify it (acute, right, obtuse, straight, or reflex).`,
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
      `Place the vertex ${b} in the center of the name: ∠${a}${b}${c}.`,
      `Read from 0° on ray ${b}${c} to ray ${b}${a}: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildCoreMeasureWithoutProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const useReflex = state.usedMeasureDegrees.size % 2 === 1;
  const pool = useReflex
    ? CORE_REFLEX_ANGLES
    : [...CORE_ACUTE_ANGLES, ...CORE_OBTUSE_ANGLES];
  const degrees = pickUnused(pool, state.usedMeasureDegrees, rng);
  const type = classifyAngle(degrees);
  const letter = nextLetter(state);

  const steps =
    type === 'reflex'
      ? [
          `Measure the smaller inner angle with a 180° protractor (${360 - degrees}°), or use a 360° protractor directly.`,
          `Subtract from 360°: 360° - ${360 - degrees}° = ${degrees}°.`,
          angleTypeRuleNote(degrees, type),
        ]
      : [
          `Place the center of your protractor on the vertex with 0° along the horizontal ray.`,
          `Read where the second ray crosses the scale: ${degrees}°.`,
          angleTypeRuleNote(degrees, type),
        ];

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Use your own protractor to measure angle ∠${letter} below to the nearest 5°, then classify it as acute, right, obtuse, straight, or reflex.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor: false,
      label: letter,
      alt: `Angle ${letter} measuring ${degrees} degrees for measurement with a physical protractor.`,
    },
    answerLines: 2,
    answer: `∠${letter} = ${degrees}° (${type} angle)`,
    workingSteps: steps,
    marks: 2,
  };
}

function buildCoreClassifyAllFive(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const acute = rng.pick(CORE_ACUTE_ANGLES);
  const obtuse = rng.pick(CORE_OBTUSE_ANGLES);
  const reflex = rng.pick(CORE_REFLEX_ANGLES);
  const student = nextStudent(state);
  const angles = rng.shuffle([acute, 90, obtuse, 180, reflex]);

  const answerParts = angles.map((d) => `${d}°: ${classifyAngle(d)}`);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `${student} recorded five angle sizes during a geometry investigation: ${angles.map((d) => `${d}°`).join(', ')}. Classify every angle as acute, right, obtuse, straight, or reflex.`,
    answerLines: 3,
    answer: answerParts.join('; '),
    workingSteps: angles.map((d) => angleTypeRuleNote(d, classifyAngle(d))),
    marks: 3,
  };
}

function buildCoreDrawAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const drawReflex = state.usedDrawDegrees.size % 2 === 0;
  const pool = drawReflex
    ? [200, 215, 225, 240, 255, 270, 285, 300, 315, 330]
    : [35, 55, 65, 90, 115, 135, 145, 165];
  const degrees = pickUnused(pool, state.usedDrawDegrees, rng);
  const type = classifyAngle(degrees);
  const [a, b, c] = nextVertexTriple(state);

  const workingSteps =
    type === 'reflex'
      ? [
          `Draw baseline ray ${b}${c} with a ruler.`,
          `Find the inner angle: 360° - ${degrees}° = ${360 - degrees}° (or extend past 180° by ${degrees - 180}°).`,
          `Draw ray ${b}${a} and mark the outer reflex arc to show ∠${a}${b}${c} = ${degrees}°.`,
        ]
      : [
          `Draw baseline ray ${b}${c} with a ruler.`,
          `Center your protractor at ${b} with 0° on ${b}${c}, mark ${degrees}°, and draw ray ${b}${a}.`,
          angleTypeRuleNote(degrees, type),
        ];

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Use a ruler and protractor to draw ∠${a}${b}${c} = ${degrees}°. Clearly mark the ${type === 'reflex' ? 'outer reflex arc' : 'angle arc'} and write its classification.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Drawn ∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps,
    marks: 2,
  };
}

function buildCoreRealLifeApplication(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const [a, b, c] = nextVertexTriple(state);
  const variant = state.realLifeVariant % 4;
  state.realLifeVariant += 1;

  let degrees: number;
  let showProtractor: boolean;
  let prompt: string;

  if (variant === 0) {
    degrees = pickUnused([210, 225, 240, 255, 270], state.usedMeasureDegrees, rng);
    showProtractor = true;
    prompt = `A seaplane pilot flying from ${island.display} turns through reflex heading angle ∠${a}${b}${c} shown on the 360° protractor. Measure ∠${a}${b}${c} and classify it.`;
  } else if (variant === 1) {
    degrees = pickUnused([55, 65, 115, 125, 135], state.usedMeasureDegrees, rng);
    showProtractor = false;
    prompt = `A dhoni builder in ${island.display} shapes a wooden hull rib forming ∠${a}${b}${c}. Use your protractor to measure ∠${a}${b}${c} and state its angle type.`;
  } else if (variant === 2) {
    degrees = pickUnused([35, 45, 90, 145], state.usedMeasureDegrees, rng);
    showProtractor = true;
    prompt = `A carpenter crafting a timber roof truss in ${island.display} checks joint ∠${a}${b}${c} on the protractor. Record the angle measure and classify it.`;
  } else {
    degrees = pickUnused([200, 230, 285, 310], state.usedMeasureDegrees, rng);
    showProtractor = false;
    prompt = `An engineer calibrating a harbour beacon in ${island.display} sets the light sweep to ∠${a}${b}${c}. Measure the marked angle with your protractor and classify it.`;
  }

  const type = classifyAngle(degrees);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg: 0,
      showProtractor,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Applied angle ${a}${b}${c} measuring ${degrees} degrees${showProtractor ? ' with a protractor overlay' : ''}.`,
    },
    answerLines: 2,
    answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
    workingSteps: [
      showProtractor
        ? `Read the protractor scale from 0° on ray ${b}${c} to ray ${b}${a}: ${degrees}°.`
        : `Align your protractor at vertex ${b} along ray ${b}${c} and measure the marked sweep: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeReflexFromInner(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const inner = pickUnused(CHALLENGE_INNER_ANGLES, state.usedInnerDegrees, rng);
  const reflex = calculateReflexAngle(inner);
  const innerType = classifyAngle(inner);
  const startAngleDeg = nextStartAngle(state);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `In the rotated diagram below, the smaller inner angle between rays ${b}${a} and ${b}${c} measures ${inner}° (${innerType}). Without a protractor, calculate the marked reflex angle ∠${a}${b}${c}.`,
    visual: {
      type: 'protractor-angle',
      degrees: reflex,
      startAngleDeg,
      showProtractor: false,
      label: '?',
      vertexLabels: [a, b, c],
      alt: `Rotated reflex angle ${a}${b}${c} starting at ${startAngleDeg} degrees with inner angle ${inner} degrees and reflex angle ${reflex} degrees.`,
    },
    answerLines: 2,
    answer: `${reflex}° (reflex angle)`,
    workingSteps: [
      `Angles around vertex ${b} form a full turn of 360°.`,
      `Reflex ∠${a}${b}${c} = 360° - ${inner}° = ${reflex}°.`,
      angleTypeRuleNote(reflex, 'reflex'),
    ],
    marks: 2,
  };
}

function buildChallengeRotatedProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(
    CHALLENGE_MEASURE_ANGLES,
    state.usedMeasureDegrees,
    rng,
  );
  const type = classifyAngle(degrees);
  const startAngleDeg = nextStartAngle(state);
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Ray ${b}${c} is rotated away from horizontal. Use the aligned protractor below to read ∠${a}${b}${c} accurately, and classify it as acute, right, obtuse, straight, or reflex.`,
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
      `Locate 0° aligned along the rotated baseline ray ${b}${c}.`,
      `Follow the scale counter-clockwise along the marked arc to ray ${b}${a}: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildChallengeNavigationApplied(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const islandA = nextIsland(state);
  const islandB = nextIsland(state);
  const variant = state.navVariant % 2;
  state.navVariant += 1;

  if (variant === 0) {
    const inner = pickUnused(CHALLENGE_INNER_ANGLES, state.usedInnerDegrees, rng);
    const reflex = calculateReflexAngle(inner);
    const startAngleDeg = nextStartAngle(state);
    const letter = nextLetter(state);

    return {
      id: `mgp531-q${qNum}`,
      number: qNum,
      prompt: `A seaplane pilot departing ${islandA.display} toward ${islandB.display} steers around a weather cell. The smaller inner angle between the original and new flight paths is ${inner}°. Calculate the wide outer turn ∠${letter} shown below and classify it.`,
      visual: {
        type: 'protractor-angle',
        degrees: reflex,
        startAngleDeg,
        showProtractor: false,
        label: letter,
        alt: `Seaplane flight path reflex turn angle ${letter} starting at ${startAngleDeg} degrees, measuring ${reflex} degrees.`,
      },
      answerLines: 2,
      answer: `∠${letter} = ${reflex}° (reflex angle)`,
      workingSteps: [
        `A full compass turn around a point is 360°.`,
        `Outer turn ∠${letter} = 360° - ${inner}° = ${reflex}°.`,
        angleTypeRuleNote(reflex, 'reflex'),
      ],
      marks: 2,
    };
  }

  const turn1 = rng.pick([65, 75, 85, 95, 110, 125]);
  const turn2 = rng.pick([45, 55, 60, 70, 80]);
  const remaining = 360 - (turn1 + turn2);
  const remainingType = classifyAngle(remaining);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `A dhoni captain navigating the channel near ${islandA.display} turns ${turn1}° to clear a reef, then turns a further ${turn2}° in the same direction. What angle must the dhoni still turn to complete a full 360° circle? Classify this remaining angle.`,
    answerLines: 3,
    answer: `${remaining}° (${remainingType} angle)`,
    workingSteps: [
      `Total turn completed so far: ${turn1}° + ${turn2}° = ${turn1 + turn2}°.`,
      `Remaining angle to complete 360°: 360° - ${turn1 + turn2}° = ${remaining}°.`,
      angleTypeRuleNote(remaining, remainingType),
    ],
    marks: 3,
  };
}

function buildChallengeCarpentryApplied(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.carpentryVariant % 2;
  state.carpentryVariant += 1;

  if (variant === 0) {
    const inner = pickUnused(CHALLENGE_INNER_ANGLES, state.usedInnerDegrees, rng);
    const reflex = calculateReflexAngle(inner);
    const innerType = classifyAngle(inner);
    const startAngleDeg = nextStartAngle(state);
    const [a, b, c] = nextVertexTriple(state);

    return {
      id: `mgp531-q${qNum}`,
      number: qNum,
      prompt: `A carpenter building a dhoni cabin roof in ${island.display} joins two rafters at an interior angle of ${inner}°. Calculate the exterior reflex angle ∠${a}${b}${c} around the outside of the joint, and classify both the interior and exterior angles.`,
      visual: {
        type: 'protractor-angle',
        degrees: reflex,
        startAngleDeg,
        showProtractor: false,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Rotated carpentry rafter joint showing exterior reflex angle ${a}${b}${c} of ${reflex} degrees.`,
      },
      answerLines: 3,
      answer: `Exterior ∠${a}${b}${c} = ${reflex}° (reflex); interior = ${inner}° (${innerType})`,
      workingSteps: [
        `Exterior reflex angle = 360° - ${inner}° = ${reflex}°.`,
        `Interior angle: ${angleTypeRuleNote(inner, innerType)}`,
        `Exterior angle: ${angleTypeRuleNote(reflex, 'reflex')}`,
      ],
      marks: 3,
    };
  }

  const cutAngle = rng.pick([32, 38, 46, 54, 62, 74, 118, 126, 134]);
  const adjacent = 180 - cutAngle;
  const reflexOutside = calculateReflexAngle(cutAngle);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `An engineer in ${island.display} marks a straight steel beam (180°) with a brace set at ${cutAngle}° to one side. Find (a) the supplementary angle on the other side of the straight beam, and (b) the reflex angle on the outside of the ${cutAngle}° corner. Classify both answers.`,
    answerLines: 3,
    answer: `(a) ${adjacent}° (${classifyAngle(adjacent)}); (b) ${reflexOutside}° (reflex)`,
    workingSteps: [
      `(a) Angles on a straight line add to 180°: 180° - ${cutAngle}° = ${adjacent}° (${classifyAngle(adjacent)}).`,
      `(b) Angles around a point add to 360°: 360° - ${cutAngle}° = ${reflexOutside}° (reflex).`,
    ],
    marks: 3,
  };
}

function buildChallengeRotatedNoProtractor(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const degrees = pickUnused(
    CHALLENGE_MEASURE_ANGLES,
    state.usedMeasureDegrees,
    rng,
  );
  const type = classifyAngle(degrees);
  const startAngleDeg = nextStartAngle(state);
  const [a, b, c] = nextVertexTriple(state);
  const letter = nextLetter(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Ray ${b}${c} is slanted rather than horizontal. Align your protractor carefully along ray ${b}${c} to measure ∠${letter} (∠${a}${b}${c}) to the nearest 5°, then classify it.`,
    visual: {
      type: 'protractor-angle',
      degrees,
      startAngleDeg,
      showProtractor: false,
      label: letter,
      vertexLabels: [a, b, c],
      alt: `Rotated angle ${a}${b}${c} labelled ${letter}, starting at ${startAngleDeg} degrees and measuring ${degrees} degrees.`,
    },
    answerLines: 2,
    answer: `∠${letter} = ${degrees}° (${type} angle)`,
    workingSteps: [
      `Rotate your protractor so its center rests on vertex ${b} and 0° lies directly on ray ${b}${c}.`,
      type === 'reflex'
        ? `Measure the inner angle (${360 - degrees}°) and subtract from 360°: 360° - ${360 - degrees}° = ${degrees}°.`
        : `Read the scale from 0° on ray ${b}${c} to ray ${b}${a}: ${degrees}°.`,
      angleTypeRuleNote(degrees, type),
    ],
    marks: 2,
  };
}

function buildChallengeDrawReflexVia360(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const reflexPool = [205, 215, 230, 245, 260, 280, 295, 310, 325, 340];
  const degrees = pickUnused(reflexPool, state.usedDrawDegrees, rng);
  const inner = 360 - degrees;
  const [a, b, c] = nextVertexTriple(state);

  return {
    id: `mgp531-q${qNum}`,
    number: qNum,
    prompt: `Using only a 180° protractor and ruler, first calculate the inner angle (360° − ${degrees}°) and then draw reflex angle ∠${a}${b}${c} = ${degrees}° starting from a slanted ray ${b}${c}. Mark the outer reflex arc clearly.`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Inner angle = ${inner}°; drawn reflex ∠${a}${b}${c} = ${degrees}° (reflex angle)`,
    workingSteps: [
      `Calculate the smaller inner angle: 360° - ${degrees}° = ${inner}°.`,
      `Draw a slanted baseline ray ${b}${c}, measure ${inner}° on the opposite side of the reflex sweep, and draw ray ${b}${a}.`,
      `Mark the outer arc around vertex ${b} to indicate reflex angle ∠${a}${b}${c} = ${degrees}°.`,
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
    buildSupportProtractorVertex,
    buildSupportProtractorLetter,
    buildSupportRealLifeProtractor,
    buildSupportDrawAngle,
    buildSupportNameAndMeasure,
    buildSupportClassifySet,
  ],
  core: [
    buildCoreReflexProtractor,
    buildCoreStandardProtractor,
    buildCoreMeasureWithoutProtractor,
    buildCoreClassifyAllFive,
    buildCoreDrawAngle,
    buildCoreRealLifeApplication,
  ],
  challenge: [
    buildChallengeReflexFromInner,
    buildChallengeRotatedProtractor,
    buildChallengeNavigationApplied,
    buildChallengeCarpentryApplied,
    buildChallengeRotatedNoProtractor,
    buildChallengeDrawReflexVia360,
  ],
};

export const mgp531Generator: GeneratorModule = {
  outcomeCode: 'MGP531',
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

      // Structural duplicate guard: retry if prompt collides on the same sheet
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
        'Read each angle carefully on the printed protractor starting from 0°. Name angles with the vertex in the middle and classify each as acute, right, obtuse, or straight.',
      core:
        'Measure, name (∠ABC or ∠a), draw, and classify angles up to 360° — including reflex angles. Read the protractor scale carefully to the nearest 5°.',
      challenge:
        'Pay close attention to rotated baseline rays and use 360° − inner angle for reflex calculations. Show clear working for every navigation and carpentry problem.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How can you tell immediately from a diagram whether an angle is acute, obtuse, or reflex before measuring it?',
        'Explain how a 180° protractor can still be used to measure or draw a reflex angle like 250°.',
        'Why is accurate angle measurement essential for Maldivian dhoni builders, carpenters, and seaplane pilots?',
      ],
    };
  },
};
