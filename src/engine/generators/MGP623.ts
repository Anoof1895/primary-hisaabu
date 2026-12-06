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
 * MGP623 (Grade 6 — Measurement and Geometry — Positions & directions (P), NIE p. 61):
 * "Measure and construct angles and shapes of specified degrees using a protractor
 * and ruler, and classify them as acute, right, obtuse, reflex or straight angles."
 *
 * Covers NIE indicators MGP623.a–e:
 * - Measuring angles up to 360° on `protractor-angle` SVGs (with & without overlay,
 *   horizontal & rotated baselines)
 * - Classifying acute (< 90°), right (= 90°), obtuse (91°–179°), straight (= 180°),
 *   and reflex (181°–359°) angles
 * - Constructing benchmark angles (30°, 45°, 60°, 90°, 120°, 180°) and reflex angles
 *   using a ruler and protractor (`workspace: 'draw-box'`)
 * - Drawing triangles and special quadrilaterals to specified side & angle measurements
 *   (including NIE example: scalene triangle with a 35° angle and a 10 cm side)
 * - Using mathematical angle notation (∠ABC and ∠a)
 */

export type AngleClassification =
  | 'acute'
  | 'right'
  | 'obtuse'
  | 'straight'
  | 'reflex';

export function classifyAngle(degrees: number): AngleClassification {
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

function classificationRule(degrees: number, type: AngleClassification): string {
  switch (type) {
    case 'acute':
      return `${degrees}° is strictly between 0° and 90°, so it is an acute angle.`;
    case 'right':
      return `${degrees}° equals exactly 90°, so it is a right angle.`;
    case 'obtuse':
      return `${degrees}° is between 90° and 180°, so it is an obtuse angle.`;
    case 'straight':
      return `${degrees}° equals exactly 180° (half turn), so it is a straight angle.`;
    case 'reflex':
      return `${degrees}° is between 180° and 360°, so it is a reflex angle.`;
  }
}

export const BENCHMARK_ANGLES = [30, 45, 60, 90, 120, 180] as const;

const VERTEX_TRIPLES: readonly [string, string, string][] = [
  ['A', 'B', 'C'],
  ['P', 'Q', 'R'],
  ['D', 'E', 'F'],
  ['X', 'Y', 'Z'],
  ['K', 'L', 'M'],
  ['R', 'S', 'T'],
  ['G', 'H', 'J'],
  ['U', 'V', 'W'],
];

const ANGLE_LETTERS = ['a', 'b', 'c', 'd', 'e', 'm', 'n', 'p', 'x', 'y'] as const;

const SUPPORT_ANGLES = [25, 30, 40, 45, 50, 60, 75, 90, 110, 120, 135, 150, 165, 180] as const;
const CORE_REFLEX_ANGLES = [
  195, 210, 220, 225, 240, 250, 260, 270, 285, 300, 315, 330, 345,
] as const;
const CORE_STANDARD_ANGLES = [
  30, 35, 45, 55, 60, 70, 90, 105, 120, 135, 145, 160, 180,
] as const;
const ROTATED_STARTS = [20, 30, 35, 45, 60, 115, 135, 150, 210, 240, 300] as const;

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportReadBenchmarkProtractor(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick(BENCHMARK_ANGLES);
  const type = classifyAngle(degrees);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `sup-bench:${degrees}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Read the size of ∠${a}${b}${c} on the protractor below, and classify it as acute, right, obtuse, or straight.`,
      visual: {
        type: 'protractor-angle',
        degrees,
        startAngleDeg: 0,
        showProtractor: true,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Benchmark angle ${a}${b}${c} measuring ${degrees} degrees on a 180-degree protractor.`,
      },
      answerLines: 2,
      answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
      workingSteps: [
        `Start at 0° on ray ${b}${c} and read counter-clockwise to ray ${b}${a}: ${degrees}°.`,
        classificationRule(degrees, type),
      ],
      marks: 2,
    },
  };
}

function buildSupportReadSingleLetterProtractor(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick(SUPPORT_ANGLES);
  const type = classifyAngle(degrees);
  const letter = rng.pick(ANGLE_LETTERS);

  return {
    signature: `sup-letter:${degrees}:${letter}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Use the protractor below to read angle ∠${letter}, then classify ∠${letter} as acute, right, obtuse, or straight.`,
      visual: {
        type: 'protractor-angle',
        degrees,
        startAngleDeg: 0,
        showProtractor: true,
        label: letter,
        alt: `Angle ${letter} measuring ${degrees} degrees on a protractor.`,
      },
      answerLines: 2,
      answer: `∠${letter} = ${degrees}° (${type} angle)`,
      workingSteps: [
        `Align 0° with the horizontal baseline ray and read where the second ray crosses the scale: ${degrees}°.`,
        classificationRule(degrees, type),
      ],
      marks: 2,
    },
  };
}

function buildSupportConstructBenchmarkAngle(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick(BENCHMARK_ANGLES);
  const type = classifyAngle(degrees);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `sup-draw-bench:${degrees}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Use a ruler and protractor to construct ∠${a}${b}${c} = ${degrees}°. Label vertex ${b}, mark the angle arc, and state its classification.`,
      workspace: 'draw-box',
      answerLines: 1,
      answer: `Constructed ∠${a}${b}${c} = ${degrees}° (${type} angle)`,
      workingSteps: [
        `Draw a straight baseline ray ${b}${c} with a ruler.`,
        `Place the protractor center on ${b} with 0° along ${b}${c}, mark ${degrees}°, and join to draw ray ${b}${a}.`,
        classificationRule(degrees, type),
      ],
      marks: 2,
    },
  };
}

function buildSupportMaldivesContextMeasure(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);
  const scenarios = [
    {
      key: 'sail',
      degrees: rng.pick([30, 45, 60, 75] as const),
      text: (isl: string) =>
        `A dhoni sailor in ${isl} adjusts the wooden sail boom to angle ∠${a}${b}${c} shown on the protractor. Record the angle size and classify it.`,
    },
    {
      key: 'jetty',
      degrees: rng.pick([120, 135, 150, 90] as const),
      text: (isl: string) =>
        `An engineer inspecting a jetty brace in ${isl} checks ∠${a}${b}${c} on the protractor below. Measure the angle and classify it.`,
    },
    {
      key: 'carpenter',
      degrees: rng.pick([45, 90, 120, 180] as const),
      text: (isl: string) =>
        `A carpenter in ${isl} measures a timber roof joint ∠${a}${b}${c} using the protractor. State the measurement in degrees and its angle type.`,
    },
  ] as const;

  const chosen = rng.pick(scenarios);
  const type = classifyAngle(chosen.degrees);

  return {
    signature: `sup-ctx:${chosen.key}:${chosen.degrees}:${island.name}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: chosen.text(island.display),
      visual: {
        type: 'protractor-angle',
        degrees: chosen.degrees,
        startAngleDeg: 0,
        showProtractor: true,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Real-world angle ${a}${b}${c} measuring ${chosen.degrees} degrees on a protractor.`,
      },
      answerLines: 2,
      answer: `∠${a}${b}${c} = ${chosen.degrees}° (${type} angle)`,
      workingSteps: [
        `Read the protractor from ray ${b}${c} (0°) to ray ${b}${a}: ${chosen.degrees}°.`,
        classificationRule(chosen.degrees, type),
      ],
      marks: 2,
    },
  };
}

function buildSupportClassifyFourAngles(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const acute = rng.pick([25, 30, 45, 60, 72] as const);
  const obtuse = rng.pick([105, 120, 135, 150, 165] as const);
  const list = rng.shuffle([acute, 90, obtuse, 180]);

  return {
    signature: `sup-cls4:${acute}:${obtuse}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `${student} measured four angles using a classroom geometry set: ${list.map((d) => `${d}°`).join(', ')}. Classify each angle as acute, right, obtuse, or straight.`,
      answerLines: 2,
      answer: list.map((d) => `${d}°: ${classifyAngle(d)}`).join('; '),
      workingSteps: list.map((d) => classificationRule(d, classifyAngle(d))),
      marks: 2,
    },
  };
}

function buildSupportDrawSimpleShape(qNum: number, rng: Rng): BuiltQuestion {
  const tasks = [
    {
      key: 'right-tri',
      prompt:
        'Use a ruler and protractor to draw a right-angled triangle with a 6 cm base, a 90° corner at the left end, and a 4 cm vertical side. Label the measurements.',
      answer: 'Right-angled triangle with 6 cm base, 4 cm perpendicular side, and 90° angle marked',
      steps: [
        'Draw a 6 cm horizontal base AB with a ruler.',
        'Use a protractor at A to mark 90° and draw a 4 cm vertical segment AC.',
        'Connect C to B and mark the right angle with a square symbol.',
      ],
    },
    {
      key: 'rect-7-4',
      prompt:
        'Use a ruler and protractor to construct a rectangle measuring 7 cm long and 4 cm wide. Verify that all four corners measure 90°.',
      answer: 'Rectangle 7 cm × 4 cm with four 90° right angles',
      steps: [
        'Draw a 7 cm horizontal base.',
        'Construct 90° right angles at both ends and mark 4 cm sides upward.',
        'Connect the tops with a 7 cm line and check all four corners equal 90°.',
      ],
    },
    {
      key: 'tri-60',
      prompt:
        'Use a ruler and protractor to construct an equilateral triangle with side length 5 cm and 60° angles. Label the sides and angles.',
      answer: 'Equilateral triangle with three 5 cm sides and three 60° angles',
      steps: [
        'Draw a 5 cm horizontal base AB.',
        'Use a protractor to draw rays at 60° inward from both A and B until they meet at C.',
        'Measure AC and BC (5 cm each) and ∠ACB (60°).',
      ],
    },
  ] as const;

  const chosen = rng.pick(tasks);

  return {
    signature: `sup-draw-shape:${chosen.key}`,
    question: {
      id: `mgp623-q${qNum}`,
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

function buildCoreMeasureReflexProtractor(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick(CORE_REFLEX_ANGLES);
  const type = classifyAngle(degrees);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `core-reflex:${degrees}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Read the marked angle ∠${a}${b}${c} on the 360° protractor below. Write its measurement in degrees and classify it (acute, right, obtuse, straight, or reflex).`,
      visual: {
        type: 'protractor-angle',
        degrees,
        startAngleDeg: 0,
        showProtractor: true,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Reflex angle ${a}${b}${c} measuring ${degrees} degrees on a 360-degree protractor.`,
      },
      answerLines: 2,
      answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
      workingSteps: [
        `Follow the outer angle arc counter-clockwise from 0° on ray ${b}${c} past 180° to ray ${b}${a}: ${degrees}°.`,
        classificationRule(degrees, type),
      ],
      marks: 2,
    },
  };
}

function buildCoreMeasurePhysicalProtractor(qNum: number, rng: Rng): BuiltQuestion {
  const useReflex = rng.bool(0.45);
  const degrees = useReflex
    ? rng.pick(CORE_REFLEX_ANGLES)
    : rng.pick(CORE_STANDARD_ANGLES);
  const type = classifyAngle(degrees);
  const letter = rng.pick(ANGLE_LETTERS);

  return {
    signature: `core-phys:${degrees}:${letter}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Use your own protractor to measure ∠${letter} below to the nearest 5°, then classify it as acute, right, obtuse, straight, or reflex.`,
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
      workingSteps:
        type === 'reflex'
          ? [
              `Measure the smaller inner angle (${360 - degrees}°) with a 180° protractor (or read directly with a 360° protractor).`,
              `Subtract from 360°: 360° − ${360 - degrees}° = ${degrees}°.`,
              classificationRule(degrees, type),
            ]
          : [
              `Center your protractor on the vertex with 0° aligned along the horizontal ray and read the scale: ${degrees}°.`,
              classificationRule(degrees, type),
            ],
      marks: 2,
    },
  };
}

function buildCoreConstructAngle(qNum: number, rng: Rng): BuiltQuestion {
  const drawReflex = rng.bool(0.45);
  const degrees = drawReflex
    ? rng.pick([210, 225, 240, 270, 300, 315] as const)
    : rng.pick(BENCHMARK_ANGLES);
  const type = classifyAngle(degrees);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `core-draw-ang:${degrees}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Using a ruler and protractor, construct ∠${a}${b}${c} = ${degrees}°. Clearly mark the ${type === 'reflex' ? 'outer reflex arc' : 'angle arc'}, label the vertices, and classify the angle.`,
      workspace: 'draw-box',
      answerLines: 1,
      answer: `Constructed ∠${a}${b}${c} = ${degrees}° (${type} angle)`,
      workingSteps:
        type === 'reflex'
          ? [
              `Draw baseline ray ${b}${c}.`,
              `Calculate the smaller inner angle: 360° − ${degrees}° = ${360 - degrees}° (or extend past 180° by ${degrees - 180}°).`,
              `Draw ray ${b}${a} and mark the wide outer reflex arc for ${degrees}°.`,
            ]
          : [
              `Draw baseline ray ${b}${c} with a ruler.`,
              `Align your protractor at ${b} with 0° on ${b}${c}, mark ${degrees}°, and draw ray ${b}${a}.`,
              classificationRule(degrees, type),
            ],
      marks: 2,
    },
  };
}

function buildCoreConstructShapeSpec(qNum: number, rng: Rng): BuiltQuestion {
  const tasks = [
    {
      key: 'nie-scalene-35-10',
      prompt:
        'Use a ruler and protractor to construct a scalene triangle ABC with base AB = 10 cm, ∠CAB = 35°, and side AC = 6 cm. Label the measurements and classify ∠CAB.',
      answer: 'Scalene triangle ABC with AB = 10 cm, AC = 6 cm, ∠CAB = 35° (acute angle), and BC ≈ 6.1 cm',
      steps: [
        'Use a ruler to draw horizontal base AB = 10 cm.',
        'Place the protractor at A, mark 35° (acute), and draw segment AC = 6 cm along that ray.',
        'Join C to B to complete scalene triangle ABC and label AB = 10 cm, AC = 6 cm, ∠CAB = 35°.',
      ],
    },
    {
      key: 'para-7-5-60',
      prompt:
        'Use a ruler and protractor to construct a parallelogram with a 7 cm base, a 5 cm slanted side, and a 60° bottom-left angle. Label all four interior angles.',
      answer: 'Parallelogram (7 cm × 5 cm) with interior angles 60°, 120°, 60°, 120°',
      steps: [
        'Draw a 7 cm base AB and construct a 60° angle at A.',
        'Mark 5 cm along the 60° ray to locate D; at B construct 120° (= 180° − 60°) and mark 5 cm to locate C.',
        'Join D to C (7 cm) and label the angles 60°, 120°, 60°, 120°.',
      ],
    },
    {
      key: 'iso-8-50',
      prompt:
        'Use a ruler and protractor to construct an isosceles triangle with an 8 cm base and equal base angles of 50° at both ends. Measure and state the top apex angle.',
      answer: 'Isosceles triangle with 8 cm base, base angles 50° and 50°, and apex angle 80°',
      steps: [
        'Draw an 8 cm horizontal base.',
        'Measure 50° inward from both ends of the base and extend the rays until they meet.',
        'Check apex angle = 180° − (50° + 50°) = 80°.',
      ],
    },
    {
      key: 'right-tri-8-30',
      prompt:
        'Use a ruler and protractor to construct a right-angled triangle with an 8 cm horizontal base, a 90° angle at the left end, and a 30° angle at the right end. State the third angle.',
      answer: 'Right-angled triangle with angles 90°, 30°, and 60°',
      steps: [
        'Draw an 8 cm base AB.',
        'Construct a 90° vertical ray from A and a 30° ray inward from B until they intersect at C.',
        'Verify ∠ACB = 180° − 90° − 30° = 60°.',
      ],
    },
  ] as const;

  const chosen = rng.pick(tasks);

  return {
    signature: `core-shape-draw:${chosen.key}`,
    question: {
      id: `mgp623-q${qNum}`,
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

function buildCoreClassifyAllFive(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const acute = rng.pick([28, 35, 45, 62, 75] as const);
  const obtuse = rng.pick([98, 115, 120, 142, 165] as const);
  const reflex = rng.pick([195, 225, 260, 295, 330] as const);
  const list = rng.shuffle([acute, 90, obtuse, 180, reflex]);

  return {
    signature: `core-cls5:${acute}:${obtuse}:${reflex}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `${student} recorded five angles during a navigation survey: ${list.map((d) => `${d}°`).join(', ')}. Classify every angle as acute, right, obtuse, straight, or reflex.`,
      answerLines: 3,
      answer: list.map((d) => `${d}°: ${classifyAngle(d)}`).join('; '),
      workingSteps: list.map((d) => classificationRule(d, classifyAngle(d))),
      marks: 3,
    },
  };
}

function buildCoreRotatedProtractor(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick([30, 45, 60, 75, 90, 120, 135, 150] as const);
  const startAngleDeg = rng.pick([20, 30, 40, 50, 120, 140] as const);
  const type = classifyAngle(degrees);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `core-rot:${degrees}:${startAngleDeg}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Notice that baseline ray ${b}${c} is tilted. Read the size of ∠${a}${b}${c} from the aligned protractor below and classify it.`,
      visual: {
        type: 'protractor-angle',
        degrees,
        startAngleDeg,
        showProtractor: true,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Rotated angle ${a}${b}${c} starting at ${startAngleDeg} degrees, measuring ${degrees} degrees on an aligned protractor.`,
      },
      answerLines: 2,
      answer: `∠${a}${b}${c} = ${degrees}° (${type} angle)`,
      workingSteps: [
        `Start at 0° aligned along the tilted ray ${b}${c}.`,
        `Read counter-clockwise along the scale to ray ${b}${a}: ${degrees}°.`,
        classificationRule(degrees, type),
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeRotatedReflexProtractor(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick([195, 215, 235, 255, 270, 290, 315, 335] as const);
  const startAngleDeg = rng.pick(ROTATED_STARTS);
  const type = classifyAngle(degrees);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `chal-rot-ref:${degrees}:${startAngleDeg}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Ray ${b}${c} is rotated away from horizontal. Use the aligned 360° protractor below to read reflex angle ∠${a}${b}${c}, and state the size of the smaller inner angle.`,
      visual: {
        type: 'protractor-angle',
        degrees,
        startAngleDeg,
        showProtractor: true,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Rotated reflex angle ${a}${b}${c} measuring ${degrees} degrees on an aligned 360-degree protractor.`,
      },
      answerLines: 2,
      answer: `Reflex ∠${a}${b}${c} = ${degrees}° (${type}); inner angle = ${360 - degrees}°`,
      workingSteps: [
        `Read counter-clockwise from 0° on ray ${b}${c} along the marked arc to ray ${b}${a}: ${degrees}°.`,
        `Inner angle = 360° − ${degrees}° = ${360 - degrees}°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeReflexFromInner(qNum: number, rng: Rng): BuiltQuestion {
  const inner = rng.pick([28, 35, 42, 54, 65, 78, 95, 112, 128, 145, 162] as const);
  const reflex = 360 - inner;
  const innerType = classifyAngle(inner);
  const startAngleDeg = rng.pick(ROTATED_STARTS);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);

  return {
    signature: `chal-inner-ref:${inner}:${startAngleDeg}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Without using a protractor, calculate the marked reflex angle ∠${a}${b}${c} if the smaller inner angle between rays ${b}${a} and ${b}${c} measures ${inner}° (${innerType}). Form an equation using 360°.`,
      visual: {
        type: 'protractor-angle',
        degrees: reflex,
        startAngleDeg,
        showProtractor: false,
        label: '?',
        vertexLabels: [a, b, c],
        alt: `Rotated reflex angle ${a}${b}${c} whose inner angle is ${inner} degrees.`,
      },
      answerLines: 2,
      answer: `∠${a}${b}${c} = ${reflex}° (reflex angle)`,
      workingSteps: [
        `Angles around a full point add up to 360°: ${inner}° + x = 360°.`,
        `x = 360° − ${inner}° = ${reflex}° (reflex angle, since 180° < ${reflex}° < 360°).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeConstructMultiConstraintShape(qNum: number, rng: Rng): BuiltQuestion {
  const tasks = [
    {
      key: 'chal-scalene-35-10',
      prompt:
        'Using a ruler and protractor, construct a scalene triangle PQR with base PQ = 10 cm, ∠RPQ = 35°, and ∠RQP = 55°. Calculate ∠PRQ before measuring your drawing to verify.',
      answer: 'Scalene right-angled triangle PQR: PQ = 10 cm, ∠P = 35°, ∠Q = 55°, ∠R = 90°',
      steps: [
        'Draw base PQ = 10 cm with a ruler.',
        'Construct 35° at P and 55° at Q so the two rays meet at R.',
        'Calculate ∠PRQ = 180° − (35° + 55°) = 90° and verify with your protractor.',
      ],
    },
    {
      key: 'chal-rhombus-5-70',
      prompt:
        'Using a ruler and protractor, construct a rhombus with all sides 5 cm and an acute interior angle of 70°. Calculate and label all four interior angles.',
      answer: 'Rhombus (5 cm sides) with interior angles 70°, 110°, 70°, 110°',
      steps: [
        'Adjacent angles in a rhombus sum to 180°, so the obtuse angles are 180° − 70° = 110°.',
        'Draw a 5 cm base, measure 70° at the left end and 110° at the right end, mark 5 cm along both rays, and join the top with a 5 cm line.',
      ],
    },
    {
      key: 'chal-trap-8-65',
      prompt:
        'Construct an isosceles trapezium with an 8 cm bottom base, equal base angles of 65°, and non-parallel sides of 4 cm. Calculate and label the two top interior angles.',
      answer: 'Isosceles trapezium with interior angles 65°, 65°, 115°, 115°',
      steps: [
        'Co-interior angles between the parallel sides sum to 180°: 180° − 65° = 115°.',
        'Draw the 8 cm base, construct 65° inward at both ends, mark 4 cm sides, and join the top endpoints horizontally.',
      ],
    },
    {
      key: 'chal-para-7-4-125',
      prompt:
        'Construct a parallelogram with a 7 cm base, 4 cm slanted sides, and an obtuse interior angle of 125°. Calculate and label all four angles.',
      answer: 'Parallelogram (7 cm × 4 cm) with angles 55°, 125°, 55°, 125°',
      steps: [
        'Adjacent angles are supplementary: 180° − 125° = 55°.',
        'Draw a 7 cm base, construct 55° at the left corner and 125° at the right corner, mark 4 cm sides, and close the top parallel side.',
      ],
    },
  ] as const;

  const chosen = rng.pick(tasks);

  return {
    signature: `chal-draw-shape:${chosen.key}`,
    question: {
      id: `mgp623-q${qNum}`,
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

function buildChallengeConstructReflexWith180(qNum: number, rng: Rng): BuiltQuestion {
  const degrees = rng.pick([215, 235, 250, 285, 310, 325] as const);
  const [a, b, c] = rng.pick(VERTEX_TRIPLES);
  const inner = 360 - degrees;

  return {
    signature: `chal-draw-ref180:${degrees}:${a}${b}${c}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `Using ONLY a 180° semicircular protractor and ruler, construct reflex angle ∠${a}${b}${c} = ${degrees}°. Explain how you used 360° (or 180°) to draw it accurately and mark the reflex arc.`,
      workspace: 'draw-box',
      answerLines: 1,
      answer: `Constructed reflex ∠${a}${b}${c} = ${degrees}° by drawing inner angle ${inner}° (= 360° − ${degrees}°) and marking the outer reflex arc`,
      workingSteps: [
        `Calculate the complementary inner angle: 360° − ${degrees}° = ${inner}°.`,
        `Draw baseline ray ${b}${c}, measure ${inner}° clockwise (or ${degrees - 180}° past a 180° straight line), and draw ray ${b}${a}.`,
        `Draw the wide outer arc around vertex ${b} to denote the ${degrees}° reflex angle.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeNavigationTurn(qNum: number, rng: Rng): BuiltQuestion {
  const islandA = rng.pick(MALDIVIAN_ISLANDS);
  const turn1 = rng.pick([55, 65, 75, 85, 95, 110] as const);
  const turn2 = rng.pick([45, 50, 60, 70, 80] as const);
  const remaining = 360 - turn1 - turn2;
  const remType = classifyAngle(remaining);
  const letter = rng.pick(ANGLE_LETTERS);

  return {
    signature: `chal-nav:${turn1}:${turn2}:${islandA.name}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `A seaplane circling above ${islandA.display} makes two consecutive turns of ${turn1}° and ${turn2}° before completing the final turn ∠${letter} to finish a full 360° circle. Calculate ∠${letter} and classify it.`,
      visual: {
        type: 'protractor-angle',
        degrees: remaining,
        startAngleDeg: rng.pick([20, 35, 50] as const),
        showProtractor: false,
        label: letter,
        alt: `Seaplane final turn angle ${letter} measuring ${remaining} degrees.`,
      },
      answerLines: 2,
      answer: `∠${letter} = ${remaining}° (${remType} angle)`,
      workingSteps: [
        `Total angle in one complete turn = 360°.`,
        `${turn1}° + ${turn2}° = ${turn1 + turn2}°.`,
        `∠${letter} = 360° − ${turn1 + turn2}° = ${remaining}° (${remType} angle).`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeScaleErrorCritique(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const actual = rng.pick([35, 45, 50, 65, 125, 140] as const);
  const wrongRead = 180 - actual;
  const actualType = classifyAngle(actual);
  const wrongType = classifyAngle(wrongRead);

  return {
    signature: `chal-err:${actual}:${student}`,
    question: {
      id: `mgp623-q${qNum}`,
      number: qNum,
      prompt: `${student} measures the angle shown below on a 180° protractor and writes "${wrongRead}°". Explain what mistake ${student} made, state the true measurement, and classify the angle.`,
      visual: {
        type: 'protractor-angle',
        degrees: actual,
        startAngleDeg: 0,
        showProtractor: true,
        label: '?',
        alt: `Angle measuring ${actual} degrees (${actualType}) on a 180-degree protractor.`,
      },
      answerLines: 3,
      answer: `True angle = ${actual}° (${actualType}); ${student} read the wrong scale (180° − ${actual}° = ${wrongRead}°, which is ${wrongType})`,
      workingSteps: [
        `Visually check the opening: the angle is clearly ${actualType} (${actual < 90 ? 'less than 90°' : 'greater than 90°'}).`,
        `${wrongRead}° is ${wrongType} because ${student} read the opposite scale starting from 180° instead of 0°.`,
        `Reading from 0° on the baseline gives ${actual}° (${actualType}).`,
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
    buildSupportReadBenchmarkProtractor,
    buildSupportReadSingleLetterProtractor,
    buildSupportConstructBenchmarkAngle,
    buildSupportMaldivesContextMeasure,
    buildSupportClassifyFourAngles,
    buildSupportDrawSimpleShape,
  ],
  core: [
    buildCoreMeasureReflexProtractor,
    buildCoreMeasurePhysicalProtractor,
    buildCoreConstructAngle,
    buildCoreConstructShapeSpec,
    buildCoreClassifyAllFive,
    buildCoreRotatedProtractor,
  ],
  challenge: [
    buildChallengeRotatedReflexProtractor,
    buildChallengeReflexFromInner,
    buildChallengeConstructMultiConstraintShape,
    buildChallengeConstructReflexWith180,
    buildChallengeNavigationTurn,
    buildChallengeScaleErrorCritique,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Measure and classify acute, right, obtuse, and straight angles using ∠ABC notation, and construct benchmark angles with a ruler and protractor.',
  core:
    'Measure and classify angles up to 360° (including reflex angles), and construct specified angles and triangles using a ruler and protractor.',
  challenge:
    'Work with rotated protractors, calculate reflex angles from 360°, critique protractor-scale errors, and construct multi-constraint polygons.',
};

export const mgp623Generator: GeneratorModule = {
  outcomeCode: 'MGP623',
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
        'How does estimating whether an angle is acute or obtuse prevent you from reading the wrong scale on a 180° protractor?',
        'Explain two different ways to construct a reflex angle such as 240° using a standard 180° protractor.',
        'Why do we always write the vertex letter in the middle when naming ∠ABC?',
      ],
    };
  },
};
