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
 * MGP624 (Grade 6 — Measurement and Geometry — Positions & directions (P), NIE p. 61):
 * "Use angle properties of triangles to find unknown angles and explain the process."
 *
 * Covers NIE indicators MGP624.a–c:
 * - Applying the 180° interior angle sum of any triangle
 * - Forming algebraic equations (e.g. 60° + 25° + x = 180°, apex + 2x = 180°,
 *   x + 2x + 3x = 180°) and solving for unknown angles
 * - Using properties of right-angled, isosceles, equilateral, and scalene triangles,
 *   plus straight-line / exterior angle connections on Challenge
 * - Mathematically guarantees EVERY triangle's 3 interior angles are positive integers
 *   summing strictly to 180°.
 */

export function isValidTriangleAngles(a: number, b: number, c: number): boolean {
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    Number.isInteger(c) &&
    a > 0 &&
    b > 0 &&
    c > 0 &&
    a + b + c === 180
  );
}

function assertTriangleAngles(a: number, b: number, c: number): [number, number, number] {
  if (!isValidTriangleAngles(a, b, c)) {
    throw new Error(`Invalid triangle interior angles: (${a}, ${b}, ${c}) — sum = ${a + b + c}`);
  }
  return [a, b, c];
}

const VAR_LETTERS = ['x', 'y', 'a', 'm', 'p', 'k'] as const;

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportScaleneEquation(qNum: number, rng: Rng): BuiltQuestion {
  // Includes exact NIE p. 61 example (60°, 25°, 95°) plus other friendly multiples of 5°
  const triples: readonly [number, number, number][] = [
    [60, 25, 95],
    [50, 60, 70],
    [45, 55, 80],
    [40, 65, 75],
    [35, 65, 80],
    [50, 45, 85],
    [30, 70, 80],
    [55, 60, 65],
    [40, 55, 85],
    [35, 50, 95],
  ];
  const [a, b, c] = assertTriangleAngles(...rng.pick(triples));
  const angles = [a, b, c];
  const hiddenIdx = rng.pick([0, 1, 2] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `sup-scal:${a}-${b}-${c}:${hiddenIdx}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The interior angles of a triangle add up to 180°. Let the missing angle marked ? be ${v}. Write an equation (${known[0]}° + ${known[1]}° + ${v} = 180°) and solve for ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'scalene-triangle',
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Scalene triangle with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `Form the equation: ${known[0]}° + ${known[1]}° + ${v} = 180°.`,
        `Simplify: ${known[0] + known[1]}° + ${v} = 180°.`,
        `Subtract: ${v} = 180° − ${known[0] + known[1]}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportRightTriangleEquation(qNum: number, rng: Rng): BuiltQuestion {
  const acute = rng.pick([20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70] as const);
  const other = 90 - acute;
  // ShapeGeometrySVG right-triangle vertex order: [bottomLeft=90°, bottomRight, top]
  const [a0, a1, a2] = assertTriangleAngles(90, acute, other);
  const hideTop = rng.bool();
  const hiddenIdx = hideTop ? 2 : 1;
  const knownAcute = hideTop ? a1 : a2;
  const unknown = hideTop ? a2 : a1;
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `sup-rt:${a1}:${hiddenIdx}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `In the right-angled triangle below, let the unknown angle marked ? be ${v}. Form an equation using 90° and 180°, then solve for ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'right-triangle',
        showRightAngles: true,
        angleLabels: [
          { label: `${a0}°`, hiddenInQuestion: false },
          { label: `${a1}°`, hiddenInQuestion: hiddenIdx === 1 },
          { label: `${a2}°`, hiddenInQuestion: hiddenIdx === 2 },
        ],
        alt: `Right-angled triangle with angles 90°, ${a1}°, and ${a2}° with one acute angle hidden.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `The square corner equals 90°: 90° + ${knownAcute}° + ${v} = 180°.`,
        `${90 + knownAcute}° + ${v} = 180° → ${v} = 180° − ${90 + knownAcute}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportIsoscelesApex(qNum: number, rng: Rng): BuiltQuestion {
  const base = rng.pick([40, 45, 50, 55, 65, 70, 75] as const);
  const apex = 180 - 2 * base;
  // ShapeGeometrySVG isosceles-triangle vertex order: [bottomLeft=base, bottomRight=base, top=apex]
  assertTriangleAngles(base, base, apex);
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `sup-iso-apex:${base}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The isosceles triangle below has two equal base angles of ${base}° each. Let the top apex angle marked ? be ${v}. Write an equation and solve for ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'isosceles-triangle',
        showEqualTicks: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: false },
          { label: `${base}°`, hiddenInQuestion: false },
          { label: `${apex}°`, hiddenInQuestion: true },
        ],
        alt: `Isosceles triangle with equal base angles ${base}° and unknown apex angle ${apex}°.`,
      },
      answerLines: 2,
      answer: `${v} = ${apex}°`,
      workingSteps: [
        `Form the equation: ${base}° + ${base}° + ${v} = 180°.`,
        `${2 * base}° + ${v} = 180° → ${v} = 180° − ${2 * base}° = ${apex}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportEquilateralProperty(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const v = rng.pick(VAR_LETTERS);
  assertTriangleAngles(60, 60, 60);

  return {
    signature: `sup-equil:${island.name}:${v}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `A triangular harbour warning sign in ${island.display} is an equilateral triangle with 3 equal sides and 3 equal angles (each labelled ${v}). Write the equation ${v} + ${v} + ${v} = 180° and find the size of each angle.`,
      visual: {
        type: 'shape-geometry',
        shape: 'equilateral-triangle',
        showEqualTicks: true,
        angleLabels: [
          { label: '60°', hiddenInQuestion: true },
          { label: '60°', hiddenInQuestion: true },
          { label: '60°', hiddenInQuestion: true },
        ],
        alt: `Equilateral triangle with three equal unknown interior angles of 60 degrees.`,
      },
      answerLines: 2,
      answer: `${v} = 60° (all three angles are 60°)`,
      workingSteps: [
        `All 3 angles in an equilateral triangle are equal: ${v} + ${v} + ${v} = 180°, so 3${v} = 180°.`,
        `Divide by 3: ${v} = 180° ÷ 3 = 60°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDhoniSailContext(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const pairs: readonly [number, number][] = [
    [35, 65],
    [40, 75],
    [45, 70],
    [50, 55],
    [30, 85],
    [55, 65],
  ];
  const [a, b] = rng.pick(pairs);
  const c = 180 - a - b;
  assertTriangleAngles(a, b, c);

  return {
    signature: `sup-sail:${a}:${b}:${island.name}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `A triangular dhoni sail sewn in ${island.display} has bottom corners measuring ${a}° and ${b}°. Let the top mast angle be x. Form an equation and calculate x.`,
      visual: {
        type: 'shape-geometry',
        shape: 'scalene-triangle',
        angleLabels: [
          { label: `${a}°`, hiddenInQuestion: false },
          { label: `${b}°`, hiddenInQuestion: false },
          { label: `${c}°`, hiddenInQuestion: true },
        ],
        alt: `Triangular dhoni sail with angles ${a}°, ${b}°, and unknown top angle ${c}°.`,
      },
      answerLines: 2,
      answer: `x = ${c}°`,
      workingSteps: [
        `Equation: ${a}° + ${b}° + x = 180°.`,
        `${a + b}° + x = 180° → x = 180° − ${a + b}° = ${c}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPossibleTriangleCheck(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const isPossible = rng.bool();
  const cases: readonly (readonly [number, number, number])[] = isPossible
    ? ([
        [45, 60, 75],
        [30, 55, 95],
        [65, 65, 50],
        [90, 42, 48],
      ] as const)
    : ([
        [50, 60, 80],
        [45, 55, 70],
        [90, 50, 50],
        [65, 65, 60],
      ] as const);
  const [a, b, c] = rng.pick(cases);
  const total = a + b + c;

  return {
    signature: `sup-poss:${a}-${b}-${c}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `${student} tries to draw a triangle with interior angles ${a}°, ${b}°, and ${c}°. Is this triangle possible? Show the sum and explain your reason.`,
      answerLines: 2,
      answer: isPossible
        ? `Yes — ${a}° + ${b}° + ${c}° = 180°`
        : `No — ${a}° + ${b}° + ${c}° = ${total}°, which does not equal 180°`,
      workingSteps: [
        `Add the three angles: ${a}° + ${b}° + ${c}° = ${total}°.`,
        isPossible
          ? `Since the sum equals exactly 180° (and all angles are positive), the triangle is possible.`
          : `Because the interior angles of every triangle must sum to exactly 180°, ${total}° is impossible.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreScaleneAlgebraic(qNum: number, rng: Rng): BuiltQuestion {
  const triples: readonly [number, number, number][] = [
    [38, 67, 75],
    [42, 59, 79],
    [34, 68, 78],
    [47, 58, 75],
    [29, 64, 87],
    [52, 61, 67],
    [36, 49, 95],
    [44, 53, 83],
    [27, 74, 79],
    [33, 62, 85],
  ];
  const [a, b, c] = assertTriangleAngles(...rng.pick(triples));
  const angles = [a, b, c];
  const hiddenIdx = rng.pick([0, 1, 2] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `core-scal:${a}-${b}-${c}:${hiddenIdx}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `Form an algebraic equation to find the unknown interior angle ${v} (marked ?) in the scalene triangle below, and explain each step.`,
      visual: {
        type: 'shape-geometry',
        shape: 'scalene-triangle',
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Scalene triangle with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `Angle sum of a triangle is 180°: ${known[0]}° + ${known[1]}° + ${v} = 180°.`,
        `${known[0] + known[1]}° + ${v} = 180°.`,
        `${v} = 180° − ${known[0] + known[1]}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreIsoscelesFindBaseAngles(qNum: number, rng: Rng): BuiltQuestion {
  // Even apex so base = (180 - apex) / 2 is a strict positive integer!
  const apex = rng.pick([36, 44, 48, 52, 56, 64, 68, 76, 84, 92, 104] as const);
  const base = (180 - apex) / 2;
  assertTriangleAngles(base, base, apex);
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `core-iso-base:${apex}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The isosceles triangle below has an apex angle of ${apex}°. Its two equal base angles are both marked ? (let each equal ${v}). Form the equation ${apex}° + 2${v} = 180° and solve for ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'isosceles-triangle',
        showEqualTicks: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${apex}°`, hiddenInQuestion: false },
        ],
        alt: `Isosceles triangle with apex angle ${apex}° and two equal unknown base angles (${base}° each).`,
      },
      answerLines: 3,
      answer: `${v} = ${base}° (each base angle is ${base}°)`,
      workingSteps: [
        `Base angles opposite equal sides are equal: ${apex}° + ${v} + ${v} = 180° → ${apex}° + 2${v} = 180°.`,
        `2${v} = 180° − ${apex}° = ${180 - apex}°.`,
        `${v} = ${180 - apex}° ÷ 2 = ${base}°.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreIsoscelesOneBaseGiven(qNum: number, rng: Rng): BuiltQuestion {
  const base = rng.pick([52, 54, 58, 62, 64, 67, 71, 73, 76] as const);
  const apex = 180 - 2 * base;
  assertTriangleAngles(base, base, apex);
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `core-iso-1base:${base}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `In the isosceles triangle below, the tick marks show two equal sides and one base angle is ${base}°. Use the equal-base-angle property to form an equation and calculate the top apex angle ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'isosceles-triangle',
        showEqualTicks: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: false },
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${apex}°`, hiddenInQuestion: true },
        ],
        alt: `Isosceles triangle with one shown base angle ${base}° and unknown apex angle ${apex}°.`,
      },
      answerLines: 3,
      answer: `${v} = ${apex}° (other base angle = ${base}°)`,
      workingSteps: [
        `Because the two slanted sides are equal, both base angles equal ${base}°.`,
        `Form the equation: ${base}° + ${base}° + ${v} = 180° → ${2 * base}° + ${v} = 180°.`,
        `${v} = 180° − ${2 * base}° = ${apex}°.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreRightTriangleNonRound(qNum: number, rng: Rng): BuiltQuestion {
  const acute = rng.pick([23, 27, 32, 37, 41, 48, 53, 58, 64, 67] as const);
  const other = 90 - acute;
  assertTriangleAngles(90, acute, other);
  const hideTop = rng.bool();
  const hiddenIdx = hideTop ? 2 : 1;
  const knownAcute = hideTop ? acute : other;
  const unknown = hideTop ? other : acute;
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `core-rt:${acute}:${hiddenIdx}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `Write an equation for the right-angled triangle below and solve for the unknown acute angle ${v} (marked ?).`,
      visual: {
        type: 'shape-geometry',
        shape: 'right-triangle',
        showRightAngles: true,
        angleLabels: [
          { label: '90°', hiddenInQuestion: false },
          { label: `${acute}°`, hiddenInQuestion: hiddenIdx === 1 },
          { label: `${other}°`, hiddenInQuestion: hiddenIdx === 2 },
        ],
        alt: `Right-angled triangle with interior angles 90°, ${acute}°, and ${other}°.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `Equation: 90° + ${knownAcute}° + ${v} = 180° (or ${knownAcute}° + ${v} = 90°).`,
        `${v} = 90° − ${knownAcute}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMultipleXTriangle(qNum: number, rng: Rng): BuiltQuestion {
  // Exact integer equations of the form k1*x + k2*x + c = 180°
  const presets = [
    { x: 30, c: 90, k1: 1, k2: 2, shape: 'right-triangle' as const, angles: [90, 30, 60] as [number, number, number] },
    { x: 25, c: 105, k1: 1, k2: 2, shape: 'scalene-triangle' as const, angles: [25, 50, 105] as [number, number, number] },
    { x: 35, c: 75, k1: 1, k2: 2, shape: 'scalene-triangle' as const, angles: [35, 70, 75] as [number, number, number] },
    { x: 28, c: 96, k1: 1, k2: 2, shape: 'scalene-triangle' as const, angles: [28, 56, 96] as [number, number, number] },
    { x: 40, c: 60, k1: 1, k2: 2, shape: 'scalene-triangle' as const, angles: [40, 80, 60] as [number, number, number] },
    { x: 24, c: 84, k1: 1, k2: 3, shape: 'scalene-triangle' as const, angles: [24, 72, 84] as [number, number, number] },
  ] as const;

  const chosen = rng.pick(presets);
  assertTriangleAngles(...chosen.angles);

  return {
    signature: `core-mulx:${chosen.x}:${chosen.k2}:${chosen.c}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `A triangle has interior angles measuring x, ${chosen.k2}x, and ${chosen.c}°. Form an algebraic equation, solve for x, and write the size of all three angles.`,
      visual: {
        type: 'shape-geometry',
        shape: chosen.shape,
        showRightAngles: chosen.shape === 'right-triangle',
        angleLabels: chosen.angles.map((deg) => ({
          label: `${deg}°`,
          hiddenInQuestion: deg !== chosen.c,
        })),
        alt: `Triangle with one known angle ${chosen.c}° and two unknown angles x and ${chosen.k2}x (${chosen.angles.map((d) => `${d}°`).join(', ')}).`,
      },
      answerLines: 3,
      answer: `x = ${chosen.x}°; angles are ${chosen.x}°, ${chosen.k2 * chosen.x}°, and ${chosen.c}°`,
      workingSteps: [
        `Form equation: x + ${chosen.k2}x + ${chosen.c}° = 180° → ${chosen.k1 + chosen.k2}x + ${chosen.c}° = 180°.`,
        `${chosen.k1 + chosen.k2}x = 180° − ${chosen.c}° = ${180 - chosen.c}°.`,
        `x = ${180 - chosen.c}° ÷ ${chosen.k1 + chosen.k2} = ${chosen.x}°, so ${chosen.k2}x = ${chosen.k2 * chosen.x}° (check: ${chosen.x}° + ${chosen.k2 * chosen.x}° + ${chosen.c}° = 180°).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreRoofTrussWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const apex = rng.pick([96, 100, 104, 108, 112, 116, 120] as const);
  const base = (180 - apex) / 2;
  assertTriangleAngles(base, base, apex);

  return {
    signature: `core-truss:${apex}:${island.name}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `A timber school roof truss in ${island.display} is built as an isosceles triangle with a top ridge angle of ${apex}°. Write an algebraic equation to find the two equal eave angles (x) at the base.`,
      visual: {
        type: 'shape-geometry',
        shape: 'isosceles-triangle',
        showEqualTicks: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${apex}°`, hiddenInQuestion: false },
        ],
        alt: `Isosceles roof truss with top angle ${apex}° and equal base angles ${base}°.`,
      },
      answerLines: 3,
      answer: `x = ${base}° (each eave angle is ${base}°)`,
      workingSteps: [
        `Since the roof truss is isosceles, the two eave angles are equal: ${apex}° + 2x = 180°.`,
        `2x = 180° − ${apex}° = ${180 - apex}° → x = ${base}°.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeExteriorStraightLine(qNum: number, rng: Rng): BuiltQuestion {
  // Exterior angle e on straight line with interior angle a = 180 - e; given b, find x = 180 - a - b = e - b
  const cases: readonly { e: number; b: number }[] = [
    { e: 125, b: 48 },
    { e: 132, b: 57 },
    { e: 118, b: 43 },
    { e: 140, b: 64 },
    { e: 128, b: 52 },
    { e: 135, b: 47 },
    { e: 115, b: 39 },
    { e: 142, b: 68 },
  ];
  const { e, b } = rng.pick(cases);
  const a = 180 - e;
  const x = 180 - a - b;
  assertTriangleAngles(a, b, x);

  return {
    signature: `chal-ext:${e}:${b}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The bottom-left corner of the triangle below lies on a straight line with an exterior angle of ${e}°. Given the bottom-right interior angle is ${b}°, find (a) the bottom-left interior angle and (b) the top interior angle x.`,
      visual: {
        type: 'shape-geometry',
        shape: 'scalene-triangle',
        angleLabels: [
          { label: `${a}°`, hiddenInQuestion: true },
          { label: `${b}°`, hiddenInQuestion: false },
          { label: `${x}°`, hiddenInQuestion: true },
        ],
        alt: `Scalene triangle with interior angles ${a}°, ${b}°, and ${x}° where the bottom-left angle is supplementary to exterior angle ${e}°.`,
      },
      answerLines: 3,
      answer: `(a) ${a}°; (b) x = ${x}°`,
      workingSteps: [
        `Angles on a straight line sum to 180°: bottom-left interior angle = 180° − ${e}° = ${a}°.`,
        `Form triangle equation: ${a}° + ${b}° + x = 180° → ${a + b}° + x = 180°.`,
        `x = 180° − ${a + b}° = ${x}° (notice also exterior angle ${e}° = ${b}° + ${x}°).`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeIsoscelesExterior(qNum: number, rng: Rng): BuiltQuestion {
  // Exterior angle at base of isosceles triangle is e (obtuse 105..140), so interior base = 180 - e (40..75), apex = 180 - 2*base
  const e = rng.pick([108, 112, 116, 118, 122, 126, 130, 134] as const);
  const base = 180 - e;
  const apex = 180 - 2 * base;
  assertTriangleAngles(base, base, apex);

  return {
    signature: `chal-iso-ext:${e}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The base of the isosceles triangle below is extended to form a straight line with an exterior angle of ${e}° next to one base angle. Find all three interior angles of the isosceles triangle.`,
      visual: {
        type: 'shape-geometry',
        shape: 'isosceles-triangle',
        showEqualTicks: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${apex}°`, hiddenInQuestion: true },
        ],
        alt: `Isosceles triangle with interior angles ${base}°, ${base}°, and ${apex}°.`,
      },
      answerLines: 3,
      answer: `Base angles = ${base}° and ${base}°; apex angle = ${apex}°`,
      workingSteps: [
        `Adjacent angles on a straight line sum to 180°: base angle = 180° − ${e}° = ${base}°.`,
        `Both base angles of an isosceles triangle are equal (${base}° each).`,
        `Apex angle = 180° − (${base}° + ${base}°) = 180° − ${2 * base}° = ${apex}°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeLinearExpressionTriangle(qNum: number, rng: Rng): BuiltQuestion {
  // Angles: x, x + d, and c => 2x + d + c = 180 (choose x, d, c so all distinct & sum = 180)
  const cases: readonly { x: number; d: number; c: number }[] = [
    { x: 42, d: 16, c: 80 },
    { x: 38, d: 24, c: 80 },
    { x: 45, d: 18, c: 72 },
    { x: 36, d: 20, c: 88 },
    { x: 48, d: 14, c: 70 },
    { x: 34, d: 28, c: 84 },
    { x: 44, d: 22, c: 70 },
  ];
  const { x, d, c } = rng.pick(cases);
  const second = x + d;
  assertTriangleAngles(x, second, c);

  return {
    signature: `chal-lin:${x}:${d}:${c}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The three interior angles of a triangle are x, (x + ${d}°), and ${c}°. Form an algebraic equation, solve for x, and state all three angles.`,
      visual: {
        type: 'shape-geometry',
        shape: 'scalene-triangle',
        angleLabels: [
          { label: `${x}°`, hiddenInQuestion: true },
          { label: `${second}°`, hiddenInQuestion: true },
          { label: `${c}°`, hiddenInQuestion: false },
        ],
        alt: `Scalene triangle with interior angles ${x}°, ${second}°, and ${c}°.`,
      },
      answerLines: 3,
      answer: `x = ${x}°; angles are ${x}°, ${second}°, and ${c}°`,
      workingSteps: [
        `Form equation: x + (x + ${d}°) + ${c}° = 180° → 2x + ${d + c}° = 180°.`,
        `2x = 180° − ${d + c}° = ${180 - d - c}° → x = ${x}°.`,
        `Second angle = ${x}° + ${d}° = ${second}°; check ${x}° + ${second}° + ${c}° = 180°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeRatioTriangle(qNum: number, rng: Rng): BuiltQuestion {
  // Ratios dividing 180 cleanly into positive integers
  const ratios = [
    { parts: [1, 2, 3] as const, shape: 'right-triangle' as const, kind: 'right-angled scalene triangle' },
    { parts: [2, 3, 4] as const, shape: 'scalene-triangle' as const, kind: 'acute scalene triangle' },
    { parts: [1, 3, 5] as const, shape: 'scalene-triangle' as const, kind: 'obtuse scalene triangle' },
    { parts: [1, 2, 2] as const, shape: 'isosceles-triangle' as const, kind: 'acute isosceles triangle' },
    { parts: [1, 1, 4] as const, shape: 'isosceles-triangle' as const, kind: 'obtuse isosceles triangle' },
    { parts: [2, 2, 5] as const, shape: 'isosceles-triangle' as const, kind: 'obtuse isosceles triangle' },
  ] as const;

  const chosen = rng.pick(ratios);
  const totalParts = chosen.parts[0] + chosen.parts[1] + chosen.parts[2];
  const unit = 180 / totalParts;
  const a = chosen.parts[0] * unit;
  const b = chosen.parts[1] * unit;
  const c = chosen.parts[2] * unit;
  assertTriangleAngles(a, b, c);

  // Vertex alignment for right-triangle [90, acute1, acute2] and isosceles [base, base, apex]
  const orderedAngles: [number, number, number] =
    chosen.shape === 'right-triangle'
      ? [90, a, b]
      : chosen.shape === 'isosceles-triangle'
        ? a === b
          ? [a, b, c]
          : [b, c, a]
        : [a, b, c];
  assertTriangleAngles(...orderedAngles);

  return {
    signature: `chal-ratio:${chosen.parts.join(':')}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `The three interior angles of a triangle are in the ratio ${chosen.parts.join(' : ')} (i.e. ${chosen.parts[0]}x, ${chosen.parts[1]}x, and ${chosen.parts[2]}x). Form an equation to find all three angles and classify the triangle.`,
      visual: {
        type: 'shape-geometry',
        shape: chosen.shape,
        showRightAngles: chosen.shape === 'right-triangle',
        showEqualTicks: chosen.shape === 'isosceles-triangle',
        angleLabels: orderedAngles.map((deg) => ({
          label: `${deg}°`,
          hiddenInQuestion: true,
        })),
        alt: `Triangle whose interior angles are ${orderedAngles.map((d) => `${d}°`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `${a}°, ${b}°, ${c}° (${chosen.kind})`,
      workingSteps: [
        `Form equation: ${chosen.parts[0]}x + ${chosen.parts[1]}x + ${chosen.parts[2]}x = 180° → ${totalParts}x = 180°.`,
        `x = 180° ÷ ${totalParts} = ${unit}°.`,
        `Angles = ${a}°, ${b}°, and ${c}° (sum = 180°) → ${chosen.kind}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeRightTriangleAlgebra(qNum: number, rng: Rng): BuiltQuestion {
  // Right triangle: 90 + x + (x + k) = 180 => 2x + k = 90 (k even, positive)
  const k = rng.pick([10, 14, 18, 22, 26, 30, 34] as const);
  const x = (90 - k) / 2;
  const bigger = x + k;
  assertTriangleAngles(90, x, bigger);

  return {
    signature: `chal-rt-alg:${k}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `In a right-angled triangle, one acute angle is ${k}° larger than the other acute angle x. Form the equation 90° + x + (x + ${k}°) = 180° and find both acute angles.`,
      visual: {
        type: 'shape-geometry',
        shape: 'right-triangle',
        showRightAngles: true,
        angleLabels: [
          { label: '90°', hiddenInQuestion: false },
          { label: `${x}°`, hiddenInQuestion: true },
          { label: `${bigger}°`, hiddenInQuestion: true },
        ],
        alt: `Right-angled triangle with interior angles 90°, ${x}°, and ${bigger}°.`,
      },
      answerLines: 3,
      answer: `x = ${x}° and ${bigger}° (all angles: 90°, ${x}°, ${bigger}°)`,
      workingSteps: [
        `90° + x + (x + ${k}°) = 180° → 2x + ${90 + k}° = 180°.`,
        `2x = ${90 - k}° → x = ${x}°.`,
        `Larger acute angle = ${x}° + ${k}° = ${bigger}° (check: 90° + ${x}° + ${bigger}° = 180°).`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSplitIsoscelesTruss(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const base = rng.pick([54, 58, 62, 66, 68, 72] as const);
  const halfApex = 90 - base;
  const fullApex = 2 * halfApex;
  assertTriangleAngles(base, base, fullApex);
  assertTriangleAngles(90, base, halfApex);

  return {
    signature: `chal-split-truss:${base}:${island.name}`,
    question: {
      id: `mgp624-q${qNum}`,
      number: qNum,
      prompt: `A vertical support beam splits an isosceles roof truss in ${island.display} down its line of symmetry into two congruent right-angled triangles. If each bottom base angle is ${base}°, find (a) the top angle of each half right-angled triangle and (b) the full apex angle of the whole isosceles truss.`,
      visual: {
        type: 'shape-geometry',
        shape: 'isosceles-triangle',
        showEqualTicks: true,
        showSymmetryLinesInAnswer: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: false },
          { label: `${base}°`, hiddenInQuestion: false },
          { label: `${fullApex}°`, hiddenInQuestion: true },
        ],
        alt: `Isosceles roof truss with base angles ${base}° and apex angle ${fullApex}°.`,
      },
      answerLines: 3,
      answer: `(a) ${halfApex}°; (b) ${fullApex}°`,
      workingSteps: [
        `In each half right-angled triangle: 90° + ${base}° + y = 180° → y = ${halfApex}°.`,
        `Full apex angle = 2 × ${halfApex}° = ${fullApex}° (check whole triangle: ${base}° + ${base}° + ${fullApex}° = 180°).`,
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
    buildSupportScaleneEquation,
    buildSupportRightTriangleEquation,
    buildSupportIsoscelesApex,
    buildSupportEquilateralProperty,
    buildSupportDhoniSailContext,
    buildSupportPossibleTriangleCheck,
  ],
  core: [
    buildCoreScaleneAlgebraic,
    buildCoreIsoscelesFindBaseAngles,
    buildCoreIsoscelesOneBaseGiven,
    buildCoreRightTriangleNonRound,
    buildCoreMultipleXTriangle,
    buildCoreRoofTrussWord,
  ],
  challenge: [
    buildChallengeExteriorStraightLine,
    buildChallengeIsoscelesExterior,
    buildChallengeLinearExpressionTriangle,
    buildChallengeRatioTriangle,
    buildChallengeRightTriangleAlgebra,
    buildChallengeSplitIsoscelesTruss,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the 180° angle sum of a triangle to write an equation and find each unknown angle.',
  core:
    'Form algebraic equations using right-angled and isosceles triangle properties to calculate unknown interior angles.',
  challenge:
    'Solve multi-step algebraic, ratio, and straight-line exterior angle problems in triangles, showing clear equations.',
};

export const mgp624Generator: GeneratorModule = {
  outcomeCode: 'MGP624',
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
        'How does tearing off and placing the three corners of a paper triangle along a straight ruler prove the 180° angle sum?',
        'Why can a triangle never contain two obtuse angles or two right angles?',
        'In an isosceles triangle, how does knowing just ONE angle allow you to write an equation to find the other two?',
      ],
    };
  },
};
