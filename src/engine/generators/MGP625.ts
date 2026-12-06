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
 * MGP625 (Grade 6 — Measurement and Geometry — Positions & directions (P), NIE p. 61–62):
 * "Use angle properties of quadrilaterals to find unknown angles and explain the process."
 *
 * Covers NIE indicators MGP625.a–c:
 * - Discovering & applying the 360° interior angle sum of any quadrilateral
 *   (2 triangles × 180° = 360°)
 * - Forming algebraic equations (a + b + c + x = 360°, 2a + 2x = 360°, etc.)
 * - Using opposite-equal, supplementary co-interior, and symmetry angle properties of
 *   parallelograms, rhombuses, trapeziums, kites, rectangles, and squares via `shape-geometry`
 * - Mathematically guarantees EVERY quadrilateral's 4 interior angles are positive integers
 *   summing strictly to 360°.
 */

export function isValidQuadAngles(
  a: number,
  b: number,
  c: number,
  d: number,
): boolean {
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    Number.isInteger(c) &&
    Number.isInteger(d) &&
    a > 0 &&
    b > 0 &&
    c > 0 &&
    d > 0 &&
    a + b + c + d === 360
  );
}

function assertQuadAngles(
  a: number,
  b: number,
  c: number,
  d: number,
): [number, number, number, number] {
  if (!isValidQuadAngles(a, b, c, d)) {
    throw new Error(
      `Invalid quadrilateral interior angles: (${a}, ${b}, ${c}, ${d}) — sum = ${a + b + c + d}`,
    );
  }
  return [a, b, c, d];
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

function buildSupportTrapeziumFourthAngle(qNum: number, rng: Rng): BuiltQuestion {
  // Trapezium vertex order in ShapeGeometrySVG: [bottomLeft(acute), bottomRight(acute), topRight(obtuse), topLeft(obtuse)]
  const sets: readonly [number, number, number, number][] = [
    [65, 75, 105, 115],
    [60, 70, 110, 120],
    [55, 75, 105, 125],
    [70, 80, 100, 110],
    [65, 65, 115, 115],
    [70, 70, 110, 110],
    [50, 80, 100, 130],
    [60, 80, 100, 120],
  ];
  const angles = assertQuadAngles(...rng.pick(sets));
  const hiddenIdx = rng.pick([0, 1, 2, 3] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const knownSum = known[0] + known[1] + known[2];
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `sup-trap:${angles.join('-')}:${hiddenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `The four interior angles of any quadrilateral add up to 360°. Let the unknown angle marked ? be ${v}. Form the equation ${known[0]}° + ${known[1]}° + ${known[2]}° + ${v} = 360° and solve for ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'trapezium',
        showParallelArrows: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Trapezium with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `Form the equation: ${known[0]}° + ${known[1]}° + ${known[2]}° + ${v} = 360°.`,
        `Sum of known angles = ${knownSum}°.`,
        `${v} = 360° − ${knownSum}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportParallelogramFourth(qNum: number, rng: Rng): BuiltQuestion {
  // Parallelogram vertex order: [bottomLeft(acute), bottomRight(obtuse), topRight(acute), topLeft(obtuse)]
  const acute = rng.pick([50, 55, 60, 65, 70, 75, 80] as const);
  const obtuse = 180 - acute;
  const angles = assertQuadAngles(acute, obtuse, acute, obtuse);
  const hiddenIdx = rng.pick([0, 1, 2, 3] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const knownSum = known[0] + known[1] + known[2];
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `sup-para:${acute}:${hiddenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `Find the missing angle ${v} (marked ?) in the parallelogram below using the 360° quadrilateral angle sum, and check that opposite angles are equal.`,
      visual: {
        type: 'shape-geometry',
        shape: 'parallelogram',
        showParallelArrows: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Parallelogram with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one hidden angle.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `Equation: ${known[0]}° + ${known[1]}° + ${known[2]}° + ${v} = 360° → ${knownSum}° + ${v} = 360°.`,
        `${v} = 360° − ${knownSum}° = ${unknown}° (matches its opposite angle!).`,
      ],
      marks: 2,
    },
  };
}

function buildSupportKiteFourth(qNum: number, rng: Rng): BuiltQuestion {
  // Kite vertex order: [bottom, right(side), top, left(side)]
  const sets: readonly [number, number, number, number][] = [
    [50, 110, 90, 110],
    [60, 105, 90, 105],
    [40, 115, 90, 115],
    [50, 105, 100, 105],
    [60, 110, 80, 110],
    [55, 110, 85, 110],
  ];
  const angles = assertQuadAngles(...rng.pick(sets));
  const hiddenIdx = rng.pick([0, 1, 2, 3] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const knownSum = known[0] + known[1] + known[2];
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `sup-kite:${angles.join('-')}:${hiddenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `Write an equation summing to 360° to find the unknown interior angle ${v} (marked ?) in the kite shown below.`,
      visual: {
        type: 'shape-geometry',
        shape: 'kite',
        showEqualTicks: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Kite with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one hidden angle.`,
      },
      answerLines: 2,
      answer: `${v} = ${unknown}°`,
      workingSteps: [
        `Equation: ${known[0]}° + ${known[1]}° + ${known[2]}° + ${v} = 360° → ${knownSum}° + ${v} = 360°.`,
        `${v} = 360° − ${knownSum}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportRhombusFourth(qNum: number, rng: Rng): BuiltQuestion {
  const acute = rng.pick([50, 55, 60, 65, 70, 75] as const);
  const obtuse = 180 - acute;
  const angles = assertQuadAngles(acute, obtuse, acute, obtuse);
  const hiddenIdx = rng.pick([0, 1, 2, 3] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const knownSum = known[0] + known[1] + known[2];

  return {
    signature: `sup-rhom:${acute}:${hiddenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `The diagram shows a rhombus with three angles given. Form an equation with x to find the fourth interior angle marked ?.`,
      visual: {
        type: 'shape-geometry',
        shape: 'rhombus',
        showEqualTicks: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Rhombus with interior angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
      },
      answerLines: 2,
      answer: `x = ${unknown}°`,
      workingSteps: [
        `Equation: ${known[0]}° + ${known[1]}° + ${known[2]}° + x = 360°.`,
        `x = 360° − ${knownSum}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportRectangleSquareSum(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(['square', 'rectangle'] as const);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  assertQuadAngles(90, 90, 90, 90);

  return {
    signature: `sup-rectsq:${shape}:${island.name}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `A ${shape} stone paving tile in ${island.display} has four equal right angles (each marked ?). Write an equation (4x = 360°) to confirm the size of each angle, and explain why splitting any quadrilateral into 2 triangles proves its angles sum to 360°.`,
      visual: {
        type: 'shape-geometry',
        shape,
        showRightAngles: true,
        angleLabels: [
          { label: '90°', hiddenInQuestion: false },
          { label: '90°', hiddenInQuestion: false },
          { label: '90°', hiddenInQuestion: false },
          { label: '90°', hiddenInQuestion: true },
        ],
        alt: `${shape} with four 90-degree right angles summing to 360 degrees.`,
      },
      answerLines: 3,
      answer: `x = 90°; one diagonal divides any quadrilateral into 2 triangles, so 2 × 180° = 360°`,
      workingSteps: [
        `4x = 360° → x = 360° ÷ 4 = 90° (or 90° + 90° + 90° + x = 360° → x = 90°).`,
        `Drawing one diagonal splits any quadrilateral into 2 triangles; each triangle sums to 180°, giving 180° + 180° = 360°.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPossibleQuadCheck(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const isPossible = rng.bool();
  const sets: readonly (readonly [number, number, number, number])[] = isPossible
    ? ([
        [80, 90, 95, 95],
        [65, 115, 70, 110],
        [75, 85, 100, 100],
        [60, 120, 85, 95],
      ] as const)
    : ([
        [80, 90, 100, 100],
        [70, 80, 90, 110],
        [95, 95, 95, 95],
        [65, 115, 70, 100],
      ] as const);
  const [a, b, c, d] = rng.pick(sets);
  const total = a + b + c + d;

  return {
    signature: `sup-poss:${a}-${b}-${c}-${d}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `${student} asks whether a quadrilateral can have interior angles ${a}°, ${b}°, ${c}°, and ${d}°. Decide Yes or No and justify your answer using the 360° angle sum.`,
      answerLines: 2,
      answer: isPossible
        ? `Yes — ${a}° + ${b}° + ${c}° + ${d}° = 360°`
        : `No — ${a}° + ${b}° + ${c}° + ${d}° = ${total}°, not 360°`,
      workingSteps: [
        `Add all four angles: ${a}° + ${b}° + ${c}° + ${d}° = ${total}°.`,
        isPossible
          ? `The sum equals exactly 360°, so a quadrilateral with these angles is possible.`
          : `The four interior angles of a quadrilateral must sum to exactly 360°, so ${total}° is impossible.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreParallelogramOneAngle(qNum: number, rng: Rng): BuiltQuestion {
  const acute = rng.pick([52, 56, 62, 64, 68, 72, 74, 78] as const);
  const obtuse = 180 - acute;
  const angles = assertQuadAngles(acute, obtuse, acute, obtuse);
  const giveAcute = rng.bool();
  const givenIdx = giveAcute ? 0 : 1;
  const givenVal = angles[givenIdx];
  const otherVal = giveAcute ? obtuse : acute;

  return {
    signature: `core-para-1:${acute}:${givenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `Only one interior angle (${givenVal}°) is shown in the parallelogram below. Using opposite-angle and supplementary-angle properties, write an equation and find all three unknown angles marked ?.`,
      visual: {
        type: 'shape-geometry',
        shape: 'parallelogram',
        showParallelArrows: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx !== givenIdx,
        })),
        alt: `Parallelogram with one shown angle ${givenVal}° and remaining angles ${otherVal}°, ${givenVal}°, ${otherVal}°.`,
      },
      answerLines: 3,
      answer: `Opposite angle = ${givenVal}°; the two adjacent angles = ${otherVal}° each`,
      workingSteps: [
        `Opposite angles in a parallelogram are equal, so the angle opposite ${givenVal}° is also ${givenVal}°.`,
        `Form equation for the remaining two equal angles (x each): 2(${givenVal}°) + 2x = 360° → ${2 * givenVal}° + 2x = 360°.`,
        `2x = ${360 - 2 * givenVal}° → x = ${otherVal}° (also check co-interior sum: ${givenVal}° + ${otherVal}° = 180°).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreRhombusOneAngle(qNum: number, rng: Rng): BuiltQuestion {
  const acute = rng.pick([48, 54, 58, 62, 66, 72, 76] as const);
  const obtuse = 180 - acute;
  const angles = assertQuadAngles(acute, obtuse, acute, obtuse);
  const giveAcute = rng.bool();
  const givenIdx = giveAcute ? 0 : 1;
  const givenVal = angles[givenIdx];
  const adjVal = giveAcute ? obtuse : acute;
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `core-rhom-1:${acute}:${givenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `The courtyard tile below is a rhombus with one interior angle measuring ${givenVal}°. Form an equation to find the adjacent interior angle ${v} (and state all four angles of the rhombus).`,
      visual: {
        type: 'shape-geometry',
        shape: 'rhombus',
        showEqualTicks: true,
        showParallelArrows: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx !== givenIdx,
        })),
        alt: `Rhombus with shown angle ${givenVal}° and interior angles ${acute}°, ${obtuse}°, ${acute}°, ${obtuse}°.`,
      },
      answerLines: 3,
      answer: `${v} = ${adjVal}° (all four angles: ${acute}°, ${obtuse}°, ${acute}°, ${obtuse}°)`,
      workingSteps: [
        `Opposite angles in a rhombus are equal and adjacent angles add to 180°: ${givenVal}° + ${v} = 180°.`,
        `${v} = 180° − ${givenVal}° = ${adjVal}°.`,
        `Check 360° sum: ${acute}° + ${obtuse}° + ${acute}° + ${obtuse}° = 360°.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreIsoscelesTrapezium(qNum: number, rng: Rng): BuiltQuestion {
  const base = rng.pick([56, 62, 64, 68, 72, 74, 76] as const);
  const top = 180 - base;
  assertQuadAngles(base, base, top, top);
  const giveBase = rng.bool();
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-isotrap:${base}:${giveBase ? 'b' : 't'}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `An island parcel in ${island.display} is shaped like an isosceles trapezium with one ${giveBase ? `base angle of ${base}°` : `top angle of ${top}°`} shown. Use symmetry and the 360° angle sum to find the other three interior angles.`,
      visual: {
        type: 'shape-geometry',
        shape: 'trapezium',
        showParallelArrows: true,
        showEqualTicks: true,
        angleLabels: [
          { label: `${base}°`, hiddenInQuestion: !giveBase },
          { label: `${base}°`, hiddenInQuestion: true },
          { label: `${top}°`, hiddenInQuestion: true },
          { label: `${top}°`, hiddenInQuestion: giveBase },
        ],
        alt: `Isosceles trapezium with angles ${base}°, ${base}°, ${top}°, ${top}°.`,
      },
      answerLines: 3,
      answer: `Base angles = ${base}° and ${base}°; top angles = ${top}° and ${top}°`,
      workingSteps: giveBase
        ? [
            `By symmetry, both base angles equal ${base}°: ${base}° + ${base}° + 2x = 360°.`,
            `2x = 360° − ${2 * base}° = ${2 * top}° → each top angle x = ${top}°.`,
          ]
        : [
            `By symmetry, both top angles equal ${top}°: ${top}° + ${top}° + 2x = 360°.`,
            `2x = 360° − ${2 * top}° = ${2 * base}° → each base angle x = ${base}°.`,
          ],
      marks: 3,
    },
  };
}

function buildCoreKiteEqualSideAngles(qNum: number, rng: Rng): BuiltQuestion {
  // Kite: [bottom, side, top, side]; bottom + top even so side = (360 - bottom - top) / 2 is exact integer
  const cases: readonly { bottom: number; top: number }[] = [
    { bottom: 48, top: 96 },
    { bottom: 52, top: 88 },
    { bottom: 56, top: 92 },
    { bottom: 44, top: 100 },
    { bottom: 62, top: 86 },
    { bottom: 54, top: 98 },
    { bottom: 46, top: 94 },
  ];
  const { bottom, top } = rng.pick(cases);
  const side = (360 - bottom - top) / 2;
  const angles = assertQuadAngles(bottom, side, top, side);
  const v = rng.pick(VAR_LETTERS);

  return {
    signature: `core-kite-2x:${bottom}:${top}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `In the kite below, the bottom angle is ${bottom}° and the top angle is ${top}°. The two opposite side angles are equal (each marked ? as ${v}). Form the equation ${bottom}° + ${top}° + 2${v} = 360° and solve for ${v}.`,
      visual: {
        type: 'shape-geometry',
        shape: 'kite',
        showEqualTicks: true,
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === 1 || idx === 3,
        })),
        alt: `Kite with bottom angle ${bottom}°, top angle ${top}°, and two equal unknown side angles (${side}° each).`,
      },
      answerLines: 3,
      answer: `${v} = ${side}° (each equal side angle is ${side}°)`,
      workingSteps: [
        `A kite has one pair of equal opposite angles: ${bottom}° + ${top}° + 2${v} = 360°.`,
        `${bottom + top}° + 2${v} = 360° → 2${v} = ${360 - bottom - top}°.`,
        `${v} = ${360 - bottom - top}° ÷ 2 = ${side}°.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreGeneralQuadNonRound(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly [number, number, number, number][] = [
    [63, 74, 106, 117],
    [58, 79, 101, 122],
    [67, 71, 109, 113],
    [54, 83, 97, 126],
    [69, 73, 107, 111],
    [61, 77, 103, 119],
  ];
  const angles = assertQuadAngles(...rng.pick(sets));
  const hiddenIdx = rng.pick([0, 1, 2, 3] as const);
  const unknown = angles[hiddenIdx];
  const known = angles.filter((_, idx) => idx !== hiddenIdx);
  const knownSum = known[0] + known[1] + known[2];
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-genquad:${angles.join('-')}:${hiddenIdx}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `A four-sided garden plot in ${island.display} has three measured corners of ${known[0]}°, ${known[1]}°, and ${known[2]}°. Write an equation for the fourth angle x (marked ?) and solve it.`,
      visual: {
        type: 'shape-geometry',
        shape: 'trapezium',
        angleLabels: angles.map((deg, idx) => ({
          label: `${deg}°`,
          hiddenInQuestion: idx === hiddenIdx,
        })),
        alt: `Quadrilateral garden plot with angles ${angles.map((d) => `${d}°`).join(', ')} and one unknown angle.`,
      },
      answerLines: 2,
      answer: `x = ${unknown}°`,
      workingSteps: [
        `Equation: ${known[0]}° + ${known[1]}° + ${known[2]}° + x = 360°.`,
        `${knownSum}° + x = 360° → x = 360° − ${knownSum}° = ${unknown}°.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreKiteFindTip(qNum: number, rng: Rng): BuiltQuestion {
  const cases: readonly { bottom: number; side: number; top: number }[] = [
    { bottom: 48, side: 108, top: 96 },
    { bottom: 54, side: 106, top: 94 },
    { bottom: 50, side: 112, top: 86 },
    { bottom: 58, side: 104, top: 94 },
    { bottom: 46, side: 114, top: 86 },
  ];
  const { bottom, side, top } = rng.pick(cases);
  const angles = assertQuadAngles(bottom, side, top, side);
  const hideBottom = rng.bool();

  return {
    signature: `core-kite-tip:${bottom}:${side}:${hideBottom ? 'bot' : 'top'}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `In the kite below, one of the equal opposite side angles is ${side}° and the ${hideBottom ? `top angle is ${top}°` : `bottom angle is ${bottom}°`}. Use kite symmetry to form an equation and find the unknown angle x.`,
      visual: {
        type: 'shape-geometry',
        shape: 'kite',
        showEqualTicks: true,
        angleLabels: [
          { label: `${bottom}°`, hiddenInQuestion: hideBottom },
          { label: `${side}°`, hiddenInQuestion: false },
          { label: `${top}°`, hiddenInQuestion: !hideBottom },
          { label: `${side}°`, hiddenInQuestion: true },
        ],
        alt: `Kite with angles ${angles.map((d) => `${d}°`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `x = ${hideBottom ? bottom : top}° (both side angles = ${side}°)`,
      workingSteps: [
        `By kite symmetry, both left and right side angles equal ${side}°.`,
        `Equation: ${side}° + ${side}° + ${hideBottom ? top : bottom}° + x = 360° → ${2 * side + (hideBottom ? top : bottom)}° + x = 360°.`,
        `x = 360° − ${2 * side + (hideBottom ? top : bottom)}° = ${hideBottom ? bottom : top}°.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeAlgebraicParallelogram(qNum: number, rng: Rng): BuiltQuestion {
  // Adjacent angles in parallelogram sum to 180° (total 360°)
  const presets = [
    { exprA: 'x', exprB: '2x', x: 60, acute: 60, obtuse: 120, eq: '2(x) + 2(2x) = 360° → 6x = 360°' },
    { exprA: 'x', exprB: '3x', x: 45, acute: 45, obtuse: 135, eq: '2(x) + 2(3x) = 360° → 8x = 360°' },
    { exprA: '2x', exprB: '3x', x: 36, acute: 72, obtuse: 108, eq: '2(2x) + 2(3x) = 360° → 10x = 360°' },
    { exprA: 'x', exprB: 'x + 24°', x: 78, acute: 78, obtuse: 102, eq: '2x + 2(x + 24°) = 360° → 4x + 48° = 360°' },
    { exprA: 'x', exprB: 'x + 36°', x: 72, acute: 72, obtuse: 108, eq: '2x + 2(x + 36°) = 360° → 4x + 72° = 360°' },
    { exprA: 'x', exprB: 'x + 44°', x: 68, acute: 68, obtuse: 112, eq: '2x + 2(x + 44°) = 360° → 4x + 88° = 360°' },
  ] as const;

  const p = rng.pick(presets);
  const angles = assertQuadAngles(p.acute, p.obtuse, p.acute, p.obtuse);

  return {
    signature: `chal-alg-para:${p.exprA}:${p.exprB}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `Two adjacent interior angles of a parallelogram measure ${p.exprA} and ${p.exprB}. Form an algebraic equation, solve for x, and write all four interior angles of the parallelogram.`,
      visual: {
        type: 'shape-geometry',
        shape: 'parallelogram',
        showParallelArrows: true,
        angleLabels: angles.map((deg) => ({
          label: `${deg}°`,
          hiddenInQuestion: true,
        })),
        alt: `Parallelogram with interior angles ${angles.map((d) => `${d}°`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `x = ${p.x}°; interior angles are ${p.acute}°, ${p.obtuse}°, ${p.acute}°, ${p.obtuse}°`,
      workingSteps: [
        `Use the 360° sum (or adjacent sum = 180°): ${p.eq}.`,
        `Solve to get x = ${p.x}°, giving acute angles = ${p.acute}° and obtuse angles = ${p.obtuse}°.`,
        `Check: ${p.acute}° + ${p.obtuse}° + ${p.acute}° + ${p.obtuse}° = 360°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeAlgebraicRhombus(qNum: number, rng: Rng): BuiltQuestion {
  // Obtuse angle = acute + k (k even) => 2x + 2(x + k) = 360 => 4x + 2k = 360
  const k = rng.pick([20, 28, 32, 40, 48, 56, 64] as const);
  const acute = (180 - k) / 2;
  const obtuse = acute + k;
  const angles = assertQuadAngles(acute, obtuse, acute, obtuse);

  return {
    signature: `chal-alg-rhom:${k}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `In a rhombus, each obtuse interior angle is ${k}° greater than each acute interior angle x. Form an algebraic equation summing to 360° and find all four angles of the rhombus.`,
      visual: {
        type: 'shape-geometry',
        shape: 'rhombus',
        showEqualTicks: true,
        showParallelArrows: true,
        angleLabels: angles.map((deg) => ({
          label: `${deg}°`,
          hiddenInQuestion: true,
        })),
        alt: `Rhombus with interior angles ${acute}°, ${obtuse}°, ${acute}°, ${obtuse}°.`,
      },
      answerLines: 3,
      answer: `x = ${acute}°; angles are ${acute}°, ${obtuse}°, ${acute}°, ${obtuse}°`,
      workingSteps: [
        `Equation: 2x + 2(x + ${k}°) = 360° → 4x + ${2 * k}° = 360°.`,
        `4x = ${360 - 2 * k}° → x = ${acute}°.`,
        `Obtuse angle = ${acute}° + ${k}° = ${obtuse}° (check: ${acute}° + ${obtuse}° + ${acute}° + ${obtuse}° = 360°).`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeAlgebraicTrapezium(qNum: number, rng: Rng): BuiltQuestion {
  const presets = [
    { desc: 'twice each base angle (2x)', base: 60, top: 120, eq: '2x + 2(2x) = 360° → 6x = 360°' },
    { desc: 'three times each base angle (3x)', base: 45, top: 135, eq: '2x + 2(3x) = 360° → 8x = 360°' },
    { desc: '40° larger than each base angle (x + 40°)', base: 70, top: 110, eq: '2x + 2(x + 40°) = 360° → 4x + 80° = 360°' },
    { desc: '52° larger than each base angle (x + 52°)', base: 64, top: 116, eq: '2x + 2(x + 52°) = 360° → 4x + 104° = 360°' },
    { desc: '68° larger than each base angle (x + 68°)', base: 56, top: 124, eq: '2x + 2(x + 68°) = 360° → 4x + 136° = 360°' },
  ] as const;

  const chosen = rng.pick(presets);
  const angles = assertQuadAngles(chosen.base, chosen.base, chosen.top, chosen.top);

  return {
    signature: `chal-alg-trap:${chosen.base}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `In an isosceles trapezium, each top obtuse angle is ${chosen.desc}, where x is each bottom base angle. Write an equation and calculate all four interior angles.`,
      visual: {
        type: 'shape-geometry',
        shape: 'trapezium',
        showParallelArrows: true,
        showEqualTicks: true,
        angleLabels: angles.map((deg) => ({
          label: `${deg}°`,
          hiddenInQuestion: true,
        })),
        alt: `Isosceles trapezium with interior angles ${angles.map((d) => `${d}°`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `x = ${chosen.base}°; angles are ${chosen.base}°, ${chosen.base}°, ${chosen.top}°, ${chosen.top}°`,
      workingSteps: [
        `Form equation: ${chosen.eq}.`,
        `Solve for x: x = ${chosen.base}°, and each top angle = 180° − ${chosen.base}° = ${chosen.top}°.`,
        `Check: ${chosen.base}° + ${chosen.base}° + ${chosen.top}° + ${chosen.top}° = 360°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeAlgebraicKite(qNum: number, rng: Rng): BuiltQuestion {
  // Bottom = x, top = 2x (or x + d), two equal side angles = s => bottom + top + 2s = 360
  const presets = [
    { bottom: 48, top: 96, side: 108, exprTop: '2x', eq: 'x + 2x + 108° + 108° = 360° → 3x + 216° = 360°' },
    { bottom: 46, top: 92, side: 111, exprTop: '2x', eq: 'x + 2x + 111° + 111° = 360° → 3x + 222° = 360°' },
    { bottom: 52, top: 104, side: 102, exprTop: '2x', eq: 'x + 2x + 102° + 102° = 360° → 3x + 204° = 360°' },
    { bottom: 50, top: 90, side: 110, exprTop: 'x + 40°', eq: 'x + (x + 40°) + 110° + 110° = 360° → 2x + 260° = 360°' },
    { bottom: 54, top: 86, side: 110, exprTop: 'x + 32°', eq: 'x + (x + 32°) + 110° + 110° = 360° → 2x + 252° = 360°' },
  ] as const;

  const p = rng.pick(presets);
  assertQuadAngles(p.bottom, p.side, p.top, p.side);

  return {
    signature: `chal-alg-kite:${p.bottom}:${p.side}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `In the kite below, each of the two equal side angles measures ${p.side}°, the bottom angle is x, and the top angle is ${p.exprTop}. Form an algebraic equation and find all four interior angles.`,
      visual: {
        type: 'shape-geometry',
        shape: 'kite',
        showEqualTicks: true,
        angleLabels: [
          { label: `${p.bottom}°`, hiddenInQuestion: true },
          { label: `${p.side}°`, hiddenInQuestion: false },
          { label: `${p.top}°`, hiddenInQuestion: true },
          { label: `${p.side}°`, hiddenInQuestion: false },
        ],
        alt: `Kite with side angles ${p.side}° and unknown bottom (${p.bottom}°) and top (${p.top}°) angles.`,
      },
      answerLines: 3,
      answer: `x = ${p.bottom}°; angles are ${p.bottom}°, ${p.side}°, ${p.top}°, ${p.side}°`,
      workingSteps: [
        `Form equation: ${p.eq}.`,
        `Solve for x: x = ${p.bottom}°, so top angle = ${p.top}°.`,
        `Check: ${p.bottom}° + ${p.side}° + ${p.top}° + ${p.side}° = 360°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeNonIsoscelesTrapeziumCoInterior(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Trapezium with parallel top & bottom: bottomLeft=a, topLeft=180-a; bottomRight=b, topRight=180-b
  const pairs: readonly [number, number][] = [
    [58, 74],
    [62, 81],
    [55, 72],
    [64, 78],
    [52, 69],
    [66, 82],
  ];
  const [a, b] = rng.pick(pairs);
  const d = 180 - a; // topLeft
  const c = 180 - b; // topRight
  const angles = assertQuadAngles(a, b, c, d);

  return {
    signature: `chal-trap-co:${a}:${b}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `In the trapezium below, the top and bottom edges are parallel. Given bottom-left angle = ${a}° and top-right angle = ${c}°, use co-interior angles between parallel lines to find the remaining two unknown angles (bottom-right x and top-left y), then verify the 360° sum.`,
      visual: {
        type: 'shape-geometry',
        shape: 'trapezium',
        showParallelArrows: true,
        angleLabels: [
          { label: `${a}°`, hiddenInQuestion: false },
          { label: `${b}°`, hiddenInQuestion: true },
          { label: `${c}°`, hiddenInQuestion: false },
          { label: `${d}°`, hiddenInQuestion: true },
        ],
        alt: `Trapezium with parallel sides and angles ${angles.map((deg) => `${deg}°`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `x = ${b}° (bottom-right), y = ${d}° (top-left); check ${a}° + ${b}° + ${c}° + ${d}° = 360°`,
      workingSteps: [
        `Co-interior angles on the left side sum to 180°: ${a}° + y = 180° → y = ${d}°.`,
        `Co-interior angles on the right side sum to 180°: x + ${c}° = 180° → x = ${b}°.`,
        `Check 360° sum: ${a}° + ${b}° + ${c}° + ${d}° = 360°.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeExteriorParallelogram(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  // Exterior angle e at bottom-left acute corner of parallelogram (e obtuse 102..132), so acute = 180 - e, obtuse = e
  const e = rng.pick([106, 112, 116, 122, 126, 132] as const);
  const acute = 180 - e;
  const obtuse = 180 - acute;
  const angles = assertQuadAngles(acute, obtuse, acute, obtuse);

  return {
    signature: `chal-ext-para:${e}:${island.name}`,
    question: {
      id: `mgp625-q${qNum}`,
      number: qNum,
      prompt: `A parallelogram paving stone in ${island.display} sits along a straight courtyard wall, creating an exterior angle of ${e}° next to its bottom-left corner. Calculate all four interior angles of the parallelogram and verify they sum to 360°.`,
      visual: {
        type: 'shape-geometry',
        shape: 'parallelogram',
        showParallelArrows: true,
        angleLabels: angles.map((deg) => ({
          label: `${deg}°`,
          hiddenInQuestion: true,
        })),
        alt: `Parallelogram paving stone with interior angles ${acute}°, ${obtuse}°, ${acute}°, ${obtuse}°.`,
      },
      answerLines: 3,
      answer: `${acute}°, ${obtuse}°, ${acute}°, ${obtuse}° (sum = 360°)`,
      workingSteps: [
        `Angles on a straight line sum to 180°: bottom-left interior angle = 180° − ${e}° = ${acute}°.`,
        `Opposite angles are equal (${acute}°), and adjacent angles are supplementary: 180° − ${acute}° = ${obtuse}°.`,
        `Check: ${acute}° + ${obtuse}° + ${acute}° + ${obtuse}° = 360°.`,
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
    buildSupportTrapeziumFourthAngle,
    buildSupportParallelogramFourth,
    buildSupportKiteFourth,
    buildSupportRhombusFourth,
    buildSupportRectangleSquareSum,
    buildSupportPossibleQuadCheck,
  ],
  core: [
    buildCoreParallelogramOneAngle,
    buildCoreRhombusOneAngle,
    buildCoreIsoscelesTrapezium,
    buildCoreKiteEqualSideAngles,
    buildCoreGeneralQuadNonRound,
    buildCoreKiteFindTip,
  ],
  challenge: [
    buildChallengeAlgebraicParallelogram,
    buildChallengeAlgebraicRhombus,
    buildChallengeAlgebraicTrapezium,
    buildChallengeAlgebraicKite,
    buildChallengeNonIsoscelesTrapeziumCoInterior,
    buildChallengeExteriorParallelogram,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the 360° angle sum of a quadrilateral to write an equation and find each unknown interior angle.',
  core:
    'Apply opposite, supplementary, and symmetry angle properties of parallelograms, rhombuses, trapeziums, and kites to calculate unknown angles.',
  challenge:
    'Form and solve algebraic equations for unknown angles in special quadrilaterals and verify every 360° interior angle sum.',
};

export const mgp625Generator: GeneratorModule = {
  outcomeCode: 'MGP625',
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
        'How does drawing one diagonal inside any quadrilateral prove that its four interior angles always add up to 360°?',
        'Why is knowing just ONE interior angle enough to find all four angles of a parallelogram or rhombus, but NOT enough for a general kite?',
        'Explain how co-interior angles between parallel lines help you find missing angles in a trapezium.',
      ],
    };
  },
};
