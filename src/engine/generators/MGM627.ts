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
 * MGM627 (Grade 6 — Measurement and Geometry — Measurement (M), NIE p. 62):
 * "Solve problems related to the volumes of irregular solids using a displacement strategy
 * and explain the process."
 *
 * Covers NIE indicators MGM627.a–d:
 * - Explaining why and where water displacement is used vs prism formulas
 * - Reading graduated cylinders (`displacement-cylinder` SVG) to compute V = V_after − V_before in ml & cm³
 * - Using displacement vocabulary (irregular solid, submerge, meniscus, displaced water, overflow)
 * - Multi-object displacement, comparing irregular solids, finding final levels, and volume stories
 *
 * Invariants for every `displacement-cylinder` visual:
 * - 0 < beforeMl < afterMl <= maxMl
 * - stepMl is even and maxMl % stepMl === 0 (5..10 major ticks)
 * - beforeMl and afterMl align strictly to major ticks (stepMl) on Support,
 *   or exact half-steps (stepMl / 2) matching DisplacementCylinderSVG minor ticks on Core/Challenge
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

type CylinderObjectKind = 'stone' | 'coral' | 'shell';

interface ObjectMeta {
  kind: CylinderObjectKind;
  singular: string;
  plural: string;
}

const OBJECT_METAS: readonly ObjectMeta[] = [
  { kind: 'stone', singular: 'beach pebble', plural: 'identical beach pebbles' },
  { kind: 'coral', singular: 'piece of dead coral', plural: 'identical coral pieces' },
  { kind: 'shell', singular: 'cowrie shell', plural: 'identical cowrie shells' },
] as const;

interface CylinderScale {
  maxMl: number;
  stepMl: number;
}

const SUPPORT_SCALES: readonly CylinderScale[] = [
  { maxMl: 100, stepMl: 10 },
  { maxMl: 100, stepMl: 20 },
  { maxMl: 200, stepMl: 20 },
  { maxMl: 50, stepMl: 10 },
] as const;

const CORE_SCALES: readonly CylinderScale[] = [
  { maxMl: 100, stepMl: 10 },
  { maxMl: 200, stepMl: 20 },
  { maxMl: 250, stepMl: 50 },
  { maxMl: 500, stepMl: 50 },
] as const;

export function calculateDisplacedVolume(
  beforeMl: number,
  afterMl: number,
): number {
  if (beforeMl <= 0 || afterMl <= beforeMl) {
    throw new Error(
      `Invalid displacement levels: before=${beforeMl}, after=${afterMl}.`,
    );
  }
  return afterMl - beforeMl;
}

/**
 * Samples clean integer cylinder readings aligned to `stepMl` (major ticks)
 * or `stepMl / 2` (exact half-step ticks), strictly satisfying 0 < beforeMl < afterMl <= maxMl.
 */
function sampleCylinderReadings(
  rng: Rng,
  scale: CylinderScale,
  allowHalfStep: boolean,
): { beforeMl: number; afterMl: number; deltaMl: number } {
  const unit = allowHalfStep ? scale.stepMl / 2 : scale.stepMl;
  const maxUnits = Math.floor(scale.maxMl / unit);
  // Keep beforeMl comfortably above bottom and below top
  const minBeforeU = allowHalfStep ? 3 : 2;
  const maxBeforeU = Math.max(minBeforeU, Math.floor(maxUnits * 0.55));
  const beforeU = rng.int(minBeforeU, maxBeforeU);
  const minAfterU = beforeU + (allowHalfStep ? 2 : 1);
  const maxAfterU = Math.min(maxUnits, beforeU + Math.max(3, Math.floor(maxUnits * 0.4)));
  const afterU = rng.int(minAfterU, Math.max(minAfterU, maxAfterU));
  const beforeMl = beforeU * unit;
  const afterMl = afterU * unit;
  return {
    beforeMl,
    afterMl,
    deltaMl: calculateDisplacedVolume(beforeMl, afterMl),
  };
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportReadGivenReadings(qNum: number, rng: Rng): BuiltQuestion {
  const scale = rng.pick(SUPPORT_SCALES);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, false);
  const obj = rng.pick(OBJECT_METAS);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `sup-given:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `${student} drops a ${obj.singular} into a measuring cylinder. Before adding the object, the water level is ${beforeMl} ml. After submerging it, the water level rises to ${afterMl} ml. Find the volume of the ${obj.singular} in ml and cm³.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: false,
        alt: `Graduated cylinder (0 to ${scale.maxMl} ml) showing water rising from ${beforeMl} ml before to ${afterMl} ml after submerging a ${obj.singular}.`,
      },
      answerLines: 2,
      answer: `${deltaMl} ml (${deltaMl} cm³)`,
      workingSteps: [
        `Volume displaced = V_after − V_before = ${afterMl} ml − ${beforeMl} ml = ${deltaMl} ml.`,
        `Since 1 ml = 1 cm³, the volume of the ${obj.singular} is ${deltaMl} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportReadScaleMajorTicks(qNum: number, rng: Rng): BuiltQuestion {
  const scale = rng.pick(SUPPORT_SCALES);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, false);
  const obj = rng.pick(OBJECT_METAS);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `sup-scale:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `During a science lesson in ${island.display}, a ${obj.singular} is lowered into a graduated cylinder. Read the water level Before and After from the scale below, then calculate the volume of the ${obj.singular} in cm³.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: true,
        alt: `Graduated cylinder (0 to ${scale.maxMl} ml, major ticks every ${scale.stepMl} ml) showing a ${obj.singular} displacing water from ${beforeMl} ml to ${afterMl} ml.`,
      },
      answerLines: 2,
      answer: `${deltaMl} cm³ (Before = ${beforeMl} ml, After = ${afterMl} ml)`,
      workingSteps: [
        `Read the scale: Before = ${beforeMl} ml, After = ${afterMl} ml.`,
        `Volume = ${afterMl} − ${beforeMl} = ${deltaMl} ml = ${deltaMl} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWhyDisplacement(qNum: number, rng: Rng): BuiltQuestion {
  const scenarios = [
    {
      id: 'coral-vs-box',
      irregular: 'a jagged piece of reef coral',
      regular: 'a rectangular wooden block',
      reason:
        'A rectangular block has straight, measurable edges (l, w, h), whereas coral is an irregular solid with uneven surfaces so we submerge it in water and measure the displaced water volume.',
    },
    {
      id: 'shell-vs-cube',
      irregular: 'a cowrie shell (boli)',
      regular: 'a cube-shaped wooden die',
      reason:
        'A cube has equal straight edges so V = s × s × s works, whereas a cowrie shell is an irregular solid without straight length/width/height, so water displacement measures the exact space it takes up.',
    },
    {
      id: 'pebble-vs-brick',
      irregular: 'a smooth island beach pebble',
      regular: 'a rectangular cement brick',
      reason:
        'A brick is a rectangular prism whose dimensions can be measured with a ruler, whereas a pebble is an irregular solid whose volume equals the volume of water it displaces when fully submerged.',
    },
    {
      id: 'key-vs-eraser',
      irregular: 'a metal boat key',
      regular: 'a cuboid rubber eraser',
      reason:
        'An eraser has flat rectangular faces that fit V = l × w × h, whereas a key is an irregular solid, so submerging it in a graduated cylinder and finding V_after − V_before gives its exact volume.',
    },
  ] as const;
  const sc = rng.pick(scenarios);

  return {
    signature: `sup-why:${sc.id}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `Explain why we can use a ruler and a formula to find the volume of ${sc.regular}, but we use the water displacement strategy for ${sc.irregular}. Use the words "irregular solid" and "displaced" in your explanation.`,
      answerLines: 3,
      answer: sc.reason,
      workingSteps: [
        `Regular solids (like prisms) have straight edges that can be measured with a ruler.`,
        `Irregular solids have curved or uneven shapes; when fully submerged, the volume of water displaced (V_after − V_before) equals the solid's volume.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportFindAfterLevelWord(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const obj = rng.pick(OBJECT_METAS);
  const beforeMl = rng.pick([30, 40, 50, 60, 70, 80, 100, 120] as const);
  const volCm3 = rng.pick([15, 20, 25, 30, 35, 40, 45] as const);
  const afterMl = beforeMl + volCm3;

  return {
    signature: `sup-after-word:${beforeMl}:${volCm3}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `${student} pours ${beforeMl} ml of water into a 250 ml measuring cylinder. ${student} then gently submerges a ${obj.singular} with a volume of ${volCm3} cm³. What will the new water level read in ml?`,
      answerLines: 2,
      answer: `${afterMl} ml`,
      workingSteps: [
        `Since 1 cm³ = 1 ml, a ${volCm3} cm³ object displaces ${volCm3} ml of water.`,
        `New water level = ${beforeMl} ml + ${volCm3} ml = ${afterMl} ml.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMlToCm3ShellCoral(qNum: number, rng: Rng): BuiltQuestion {
  const scale = rng.pick([
    { maxMl: 100, stepMl: 10 },
    { maxMl: 200, stepMl: 20 },
  ] as const);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, false);
  const obj = rng.pick([OBJECT_METAS[1], OBJECT_METAS[2]] as const);

  return {
    signature: `sup-ml2cm3:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `Look at the graduated cylinders below for a ${obj.singular}. (a) How many millilitres (ml) of water were displaced? (b) Write the volume of the ${obj.singular} in cubic centimetres (cm³).`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Water only',
        afterLabel: 'With object',
        hideReadingsInQuestion: true,
        alt: `Water displacement cylinder (max ${scale.maxMl} ml) rising from ${beforeMl} ml to ${afterMl} ml with a ${obj.singular}.`,
      },
      answerLines: 2,
      answer: `(a) ${deltaMl} ml; (b) ${deltaMl} cm³`,
      workingSteps: [
        `Water displaced = ${afterMl} ml − ${beforeMl} ml = ${deltaMl} ml.`,
        `Convert ml to cm³: 1 ml = 1 cm³, so ${deltaMl} ml = ${deltaMl} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportExplainMeniscusAndProcess(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const scale = rng.pick(SUPPORT_SCALES);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, false);
  const obj = rng.pick(OBJECT_METAS);

  return {
    signature: `sup-explain:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `Find the volume of the submerged ${obj.singular} shown below, and briefly explain why we read the water level at the bottom of the curved meniscus at eye level.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: false,
        alt: `Displacement cylinder showing ${beforeMl} ml before and ${afterMl} ml after submerging a ${obj.singular}.`,
      },
      answerLines: 3,
      answer: `${deltaMl} cm³ (reading the bottom of the meniscus at eye level prevents measurement errors)`,
      workingSteps: [
        `V = ${afterMl} ml − ${beforeMl} ml = ${deltaMl} ml = ${deltaMl} cm³.`,
        `Reading the bottom of the curved meniscus straight on at eye level ensures both readings are accurate.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreHalfStepReading(qNum: number, rng: Rng): BuiltQuestion {
  const scale = rng.pick(CORE_SCALES);
  const halfStep = scale.stepMl / 2;
  // Guarantee at least one reading lands on an odd multiple of halfStep (a minor tick)
  const maxHalfUnits = Math.floor(scale.maxMl / halfStep);
  const beforeHalf = rng.int(3, Math.floor(maxHalfUnits * 0.5));
  let afterHalf = rng.int(beforeHalf + 3, Math.min(maxHalfUnits, beforeHalf + 7));
  if (beforeHalf % 2 === 0 && afterHalf % 2 === 0) {
    afterHalf = afterHalf < maxHalfUnits ? afterHalf + 1 : afterHalf - 1;
  }
  const beforeMl = beforeHalf * halfStep;
  const afterMl = afterHalf * halfStep;
  const deltaMl = calculateDisplacedVolume(beforeMl, afterMl);
  const obj = rng.pick(OBJECT_METAS);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-half:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `A Grade 6 class in ${island.display} measures a ${obj.singular} in a ${scale.maxMl} ml graduated cylinder. Note that each small tick mark represents ${halfStep} ml. Read both levels and find the volume of the ${obj.singular} in cm³.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: true,
        alt: `Graduated cylinder (0 to ${scale.maxMl} ml, major ticks every ${scale.stepMl} ml, minor ticks every ${halfStep} ml) rising from ${beforeMl} ml to ${afterMl} ml.`,
      },
      answerLines: 3,
      answer: `${deltaMl} cm³ (Before = ${beforeMl} ml, After = ${afterMl} ml)`,
      workingSteps: [
        `Each minor tick mark is half of ${scale.stepMl} ml = ${halfStep} ml.`,
        `Before = ${beforeMl} ml; After = ${afterMl} ml.`,
        `Volume = ${afterMl} − ${beforeMl} = ${deltaMl} ml = ${deltaMl} cm³.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreMultiIdenticalObjects(qNum: number, rng: Rng): BuiltQuestion {
  const configs = [
    { maxMl: 100, stepMl: 10, beforeMl: 30, count: 3, oneVol: 15 },
    { maxMl: 100, stepMl: 10, beforeMl: 40, count: 4, oneVol: 10 },
    { maxMl: 100, stepMl: 10, beforeMl: 25, count: 5, oneVol: 12 }, // wait: 25+60=85, clean half-step!
    { maxMl: 200, stepMl: 20, beforeMl: 60, count: 4, oneVol: 25 },
    { maxMl: 200, stepMl: 20, beforeMl: 80, count: 3, oneVol: 30 },
    { maxMl: 200, stepMl: 20, beforeMl: 50, count: 5, oneVol: 20 },
    { maxMl: 250, stepMl: 50, beforeMl: 100, count: 5, oneVol: 25 },
    { maxMl: 500, stepMl: 50, beforeMl: 150, count: 4, oneVol: 50 },
  ] as const;
  const c = rng.pick(configs);
  const deltaMl = c.count * c.oneVol;
  const afterMl = c.beforeMl + deltaMl;
  const obj = rng.pick(OBJECT_METAS);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `core-multi:${c.maxMl}:${c.beforeMl}:${c.count}:${c.oneVol}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `${student} drops ${c.count} ${obj.plural} together into the measuring cylinder shown below. Find (a) the total volume of all ${c.count} objects, and (b) the volume of ONE ${obj.singular} in cm³.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: c.maxMl,
        stepMl: c.stepMl,
        beforeMl: c.beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: `After (${c.count})`,
        hideReadingsInQuestion: true,
        alt: `Graduated cylinder (0 to ${c.maxMl} ml) showing water rising from ${c.beforeMl} ml to ${afterMl} ml after dropping ${c.count} ${obj.plural}.`,
      },
      answerLines: 3,
      answer: `(a) ${deltaMl} cm³; (b) ${c.oneVol} cm³`,
      workingSteps: [
        `Total displaced water = ${afterMl} ml − ${c.beforeMl} ml = ${deltaMl} ml = ${deltaMl} cm³.`,
        `Volume of 1 object = ${deltaMl} ÷ ${c.count} = ${c.oneVol} cm³.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreCompareTwoIrregularSolids(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const beforeA = rng.pick([40, 50, 60, 75, 80] as const);
  const volA = rng.int(18, 52);
  const afterA = beforeA + volA;

  const beforeB = rng.pick([50, 60, 70, 90, 100] as const);
  let volB = rng.int(18, 52);
  if (volB === volA) volB += 7;
  const afterB = beforeB + volB;

  const larger = volA > volB ? 'Coral piece' : 'Reef stone';
  const diff = Math.abs(volA - volB);

  return {
    signature: `core-cmp2:${beforeA}:${volA}:${beforeB}:${volB}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `In a science lab in ${island.display}, a coral piece raises water in Cylinder A from ${beforeA} ml to ${afterA} ml, while a reef stone raises water in Cylinder B from ${beforeB} ml to ${afterB} ml. Which irregular solid has the greater volume, and by how many cm³?`,
      answerLines: 3,
      answer: `${larger} by ${diff} cm³ (Coral = ${volA} cm³, Stone = ${volB} cm³)`,
      workingSteps: [
        `Volume of coral piece = ${afterA} − ${beforeA} = ${volA} ml = ${volA} cm³.`,
        `Volume of reef stone = ${afterB} − ${beforeB} = ${volB} ml = ${volB} cm³.`,
        `Difference = ${Math.max(volA, volB)} − ${Math.min(volA, volB)} = ${diff} cm³ (${larger} is larger).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreFindFinalLevelTwoObjects(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const beforeMl = rng.pick([60, 80, 100, 120, 140] as const);
  const v1 = rng.int(15, 45);
  const v2 = rng.int(12, 38);
  const totalAdded = v1 + v2;
  const finalMl = beforeMl + totalAdded;

  return {
    signature: `core-final2:${beforeMl}:${v1}:${v2}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `${student} fills a 250 ml graduated cylinder to ${beforeMl} ml. First ${student} submerges a shell of volume ${v1} cm³, and then adds a pebble of volume ${v2} cm³ without removing the shell. What is the final water level in ml?`,
      answerLines: 2,
      answer: `${finalMl} ml`,
      workingSteps: [
        `Combined volume of both objects = ${v1} + ${v2} = ${totalAdded} cm³ = ${totalAdded} ml.`,
        `Final water level = ${beforeMl} + ${totalAdded} = ${finalMl} ml.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSubmergeConditionExplain(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const scale = rng.pick(CORE_SCALES);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, true);
  const obj = rng.pick(OBJECT_METAS);

  return {
    signature: `core-cond:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `Calculate the volume of the ${obj.singular} in the displacement diagram below. Then explain why the ${obj.singular} must be completely submerged (not partly sticking out of the water) for the displacement method to give the true volume.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: false,
        alt: `Graduated cylinder rising from ${beforeMl} ml to ${afterMl} ml when a ${obj.singular} is completely submerged.`,
      },
      answerLines: 3,
      answer: `${deltaMl} cm³ (only the submerged part displaces water, so a partly submerged object would underestimate the true volume)`,
      workingSteps: [
        `Volume = ${afterMl} ml − ${beforeMl} ml = ${deltaMl} ml = ${deltaMl} cm³.`,
        `Water is pushed aside only by the part of the solid under water; if part sticks out, less water is displaced and the measured volume is too small.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreVolumeStoryWriteAndSolve(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const scale = rng.pick([
    { maxMl: 100, stepMl: 10 },
    { maxMl: 200, stepMl: 20 },
  ] as const);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, true);
  const obj = rng.pick(OBJECT_METAS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-story:${scale.maxMl}:${beforeMl}:${afterMl}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `On a beach walk in ${island.display}, ${student} collected a ${obj.singular} for a class display and tested it using the graduated cylinder below. Calculate its volume in cm³, and write a 1-sentence volume story describing what happened to the water level.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: true,
        alt: `Displacement cylinder showing ${beforeMl} ml before and ${afterMl} ml after submerging a ${obj.singular}.`,
      },
      answerLines: 3,
      answer: `${deltaMl} cm³ (Sample story: Submerging the ${obj.singular} raised the water from ${beforeMl} ml to ${afterMl} ml, proving its volume is ${deltaMl} cm³.)`,
      workingSteps: [
        `Before = ${beforeMl} ml; After = ${afterMl} ml.`,
        `Displaced water = ${afterMl} − ${beforeMl} = ${deltaMl} ml, so the ${obj.singular}'s volume is ${deltaMl} cm³.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeSingleFromMultiAndPredict(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const setups = [
    { maxMl: 200, stepMl: 20, beforeMl: 50, k: 4, vOne: 15, extra: 3 }, // after=110, extra->155
    { maxMl: 200, stepMl: 20, beforeMl: 60, k: 3, vOne: 20, extra: 2 }, // after=120, extra->160
    { maxMl: 200, stepMl: 20, beforeMl: 40, k: 5, vOne: 14, extra: 4 }, // after=110, extra->166
    { maxMl: 250, stepMl: 50, beforeMl: 75, k: 5, vOne: 15, extra: 4 }, // after=150, extra->210
    { maxMl: 500, stepMl: 50, beforeMl: 125, k: 5, vOne: 35, extra: 3 }, // after=300, extra->405
    { maxMl: 500, stepMl: 50, beforeMl: 150, k: 4, vOne: 45, extra: 2 }, // after=330 (wait: 330 not half-step of 50! Keep clean half-steps!)
  ];
  // Strictly ensure afterMl aligns to stepMl / 2!
  const cleanSetups = [
    { maxMl: 200, stepMl: 20, beforeMl: 50, k: 4, vOne: 15, extra: 3 }, // 50 -> 110 (both mult of 10)
    { maxMl: 200, stepMl: 20, beforeMl: 60, k: 3, vOne: 20, extra: 2 }, // 60 -> 120
    { maxMl: 200, stepMl: 20, beforeMl: 40, k: 5, vOne: 14, extra: 4 }, // 40 -> 110 (both mult of 10)
    { maxMl: 250, stepMl: 50, beforeMl: 75, k: 5, vOne: 15, extra: 4 }, // 75 -> 150 (both mult of 25)
    { maxMl: 500, stepMl: 50, beforeMl: 125, k: 5, vOne: 35, extra: 3 }, // 125 -> 300 (both mult of 25)
    { maxMl: 500, stepMl: 50, beforeMl: 150, k: 6, vOne: 25, extra: 4 }, // 150 -> 300 (both mult of 25)
    { maxMl: 100, stepMl: 10, beforeMl: 25, k: 3, vOne: 15, extra: 2 }, // 25 -> 70 (both mult of 5)
  ] as const;
  void setups;
  const s = rng.pick(cleanSetups);
  const deltaMl = s.k * s.vOne;
  const afterMl = s.beforeMl + deltaMl;
  const predictedMl = afterMl + s.extra * s.vOne;
  const obj = rng.pick(OBJECT_METAS);

  return {
    signature: `chal-multi-pred:${s.maxMl}:${s.beforeMl}:${s.k}:${s.vOne}:${s.extra}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `When ${s.k} ${obj.plural} are submerged in the graduated cylinder below, the water rises as shown. Find (a) the volume of ONE ${obj.singular} in cm³, and (b) the new water level if ${s.extra} more ${obj.plural} are added.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: s.maxMl,
        stepMl: s.stepMl,
        beforeMl: s.beforeMl,
        afterMl,
        objectKind: obj.kind,
        beforeLabel: 'Before',
        afterLabel: `After (${s.k})`,
        hideReadingsInQuestion: true,
        alt: `Graduated cylinder (max ${s.maxMl} ml) rising from ${s.beforeMl} ml to ${afterMl} ml with ${s.k} ${obj.plural}.`,
      },
      answerLines: 3,
      answer: `(a) ${s.vOne} cm³; (b) ${predictedMl} ml`,
      workingSteps: [
        `Total displaced water = ${afterMl} − ${s.beforeMl} = ${deltaMl} ml = ${deltaMl} cm³.`,
        `Volume of 1 object = ${deltaMl} ÷ ${s.k} = ${s.vOne} cm³.`,
        `Adding ${s.extra} more adds ${s.extra} × ${s.vOne} = ${s.extra * s.vOne} ml → ${afterMl} + ${s.extra * s.vOne} = ${predictedMl} ml.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeOverflowPrediction(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const maxMl = rng.pick([100, 200, 250] as const);
  const beforeMl =
    maxMl === 100
      ? rng.pick([65, 70, 75] as const)
      : maxMl === 200
        ? rng.pick([140, 150, 160] as const)
        : rng.pick([180, 190, 200] as const);
  const count = rng.int(3, 6);
  const vOne =
    maxMl === 100 ? rng.int(8, 15) : rng.int(12, 24);
  const totalSolid = count * vOne;
  const wouldReach = beforeMl + totalSolid;
  const overflows = wouldReach > maxMl;
  const diff = Math.abs(wouldReach - maxMl);
  const obj = rng.pick(OBJECT_METAS);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `chal-overflow:${maxMl}:${beforeMl}:${count}:${vOne}:${obj.kind}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `${student} fills a ${maxMl} ml graduated cylinder to ${beforeMl} ml and plans to drop in ${count} ${obj.plural}, each with a volume of ${vOne} cm³. Will the water overflow? Calculate either the volume of water that spills out OR the space remaining to the ${maxMl} ml mark.`,
      answerLines: 3,
      answer: overflows
        ? `Yes, it overflows by ${diff} ml`
        : diff === 0
          ? `No, it reaches exactly ${maxMl} ml (0 ml remaining)`
          : `No, ${diff} ml of space remains (water reaches ${wouldReach} ml)`,
      workingSteps: [
        `Total volume of ${count} objects = ${count} × ${vOne} = ${totalSolid} cm³ = ${totalSolid} ml.`,
        `Water would rise to ${beforeMl} + ${totalSolid} = ${wouldReach} ml compared to cylinder capacity ${maxMl} ml.`,
        overflows
          ? `Overflow = ${wouldReach} − ${maxMl} = ${diff} ml.`
          : `Remaining space = ${maxMl} − ${wouldReach} = ${diff} ml.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeReverseBeforeLevel(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const beforeMl = rng.pick([45, 55, 65, 75, 85, 95, 110] as const);
  const v1 = rng.int(22, 48);
  const after1 = beforeMl + v1;
  const v2 = rng.int(16, 36);
  const after2 = after1 + v2;

  return {
    signature: `chal-rev-before:${beforeMl}:${v1}:${v2}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `In a ${island.display} science lab, a coral rock of volume ${v1} cm³ is submerged in a 250 ml cylinder, bringing the water level to ${after1} ml. (a) What was the starting water level before the rock was added? (b) If a second rock of ${v2} cm³ is also added, what will the final reading be?`,
      answerLines: 3,
      answer: `(a) ${beforeMl} ml; (b) ${after2} ml`,
      workingSteps: [
        `Starting level = V_after − V_rock = ${after1} − ${v1} = ${beforeMl} ml.`,
        `After adding the second rock: ${after1} + ${v2} = ${after2} ml.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeTwoStageDisplacement(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const scale = rng.pick([
    { maxMl: 200, stepMl: 20 },
    { maxMl: 250, stepMl: 50 },
    { maxMl: 100, stepMl: 10 },
  ] as const);
  const halfStep = scale.stepMl / 2;
  const maxU = Math.floor(scale.maxMl / halfStep);
  const beforeU = rng.int(3, Math.floor(maxU * 0.4));
  const after1U = rng.int(beforeU + 2, Math.floor(maxU * 0.7));
  const beforeMl = beforeU * halfStep;
  const after1Ml = after1U * halfStep;
  const volA = calculateDisplacedVolume(beforeMl, after1Ml);
  const volB = rng.int(12, Math.max(15, Math.min(45, scale.maxMl - after1Ml)));
  const finalMl = after1Ml + volB;
  const totalAB = volA + volB;

  return {
    signature: `chal-2stage:${scale.maxMl}:${beforeMl}:${after1Ml}:${volB}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `Step 1: Read the displacement cylinder below to find the volume of Stone A in cm³. Step 2: Without removing Stone A, Shell B is dropped into the same cylinder and the water rises to ${finalMl} ml. Find the volume of Shell B and the combined volume of both objects.`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl: after1Ml,
        objectKind: 'stone',
        beforeLabel: 'Water only',
        afterLabel: '+ Stone A',
        hideReadingsInQuestion: true,
        alt: `Displacement cylinder showing ${beforeMl} ml before and ${after1Ml} ml after adding Stone A.`,
      },
      answerLines: 3,
      answer: `Stone A = ${volA} cm³; Shell B = ${volB} cm³; Combined = ${totalAB} cm³`,
      workingSteps: [
        `Stone A volume = ${after1Ml} − ${beforeMl} = ${volA} ml = ${volA} cm³.`,
        `Shell B volume = ${finalMl} − ${after1Ml} = ${volB} ml = ${volB} cm³.`,
        `Combined volume = ${volA} + ${volB} = ${totalAB} cm³ (also ${finalMl} − ${beforeMl} = ${totalAB} cm³).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeIrregularVsPrism(qNum: number, rng: Rng): BuiltQuestion {
  const scale = rng.pick([
    { maxMl: 100, stepMl: 10 },
    { maxMl: 200, stepMl: 20 },
  ] as const);
  const { beforeMl, afterMl, deltaMl } = sampleCylinderReadings(rng, scale, true);
  const l = rng.int(3, 6);
  const w = rng.int(2, 5);
  let h = rng.int(2, 5);
  let prismVol = l * w * h;
  if (prismVol === deltaMl) {
    h += 1;
    prismVol = l * w * h;
  }
  const bigger = deltaMl > prismVol ? 'the coral piece' : 'the rectangular prism';
  const diff = Math.abs(deltaMl - prismVol);

  return {
    signature: `chal-irreg-prism:${scale.maxMl}:${beforeMl}:${afterMl}:${l}:${w}:${h}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `Find the volume of the irregular coral piece from the cylinder below, and compare it with a rectangular wooden prism measuring ${l} cm × ${w} cm × ${h} cm. Which object has the greater volume, and by how many cm³?`,
      visual: {
        type: 'displacement-cylinder',
        maxMl: scale.maxMl,
        stepMl: scale.stepMl,
        beforeMl,
        afterMl,
        objectKind: 'coral',
        beforeLabel: 'Before',
        afterLabel: 'After',
        hideReadingsInQuestion: true,
        alt: `Displacement cylinder showing ${beforeMl} ml before and ${afterMl} ml after submerging a piece of coral.`,
      },
      answerLines: 3,
      answer: `${bigger} by ${diff} cm³ (Coral = ${deltaMl} cm³, Prism = ${prismVol} cm³)`,
      workingSteps: [
        `Coral volume (displacement) = ${afterMl} − ${beforeMl} = ${deltaMl} cm³.`,
        `Rectangular prism volume = ${l} × ${w} × ${h} = ${prismVol} cm³.`,
        `Difference = ${Math.max(deltaMl, prismVol)} − ${Math.min(deltaMl, prismVol)} = ${diff} cm³ (${bigger} is larger).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeLimitationAndSafeStart(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const maxMl = rng.pick([100, 200, 250] as const);
  const rockVol =
    maxMl === 100 ? rng.int(25, 45) : rng.int(40, 85);
  const maxSafeStart = maxMl - rockVol;
  const badItems = [
    {
      name: 'a dry kitchen sponge',
      reason: 'a sponge absorbs water, so the water level rises by less than its true volume',
    },
    {
      name: 'a lump of sugar or rock salt',
      reason: 'it dissolves in water, changing the liquid volume instead of cleanly displacing water',
    },
    {
      name: 'a light coconut-husk cork',
      reason: 'it floats rather than sinking, so only the submerged portion displaces water unless gently pushed fully under with a thin pin',
    },
  ] as const;
  const item = rng.pick(badItems);

  return {
    signature: `chal-limit:${maxMl}:${rockVol}:${item.name}`,
    question: {
      id: `mgm627-q${qNum}`,
      number: qNum,
      prompt: `(a) You want to measure a ${rockVol} cm³ coral stone in a ${maxMl} ml cylinder without any overflow. What is the maximum starting water level you can safely use? (b) Explain why standard water displacement would NOT work accurately for ${item.name}.`,
      answerLines: 3,
      answer: `(a) ${maxSafeStart} ml; (b) Because ${item.reason}`,
      workingSteps: [
        `Maximum safe starting level = ${maxMl} ml − ${rockVol} ml = ${maxSafeStart} ml.`,
        `Water displacement requires a solid that sinks completely and neither absorbs water nor dissolves: ${item.reason}.`,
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
    buildSupportReadGivenReadings,
    buildSupportReadScaleMajorTicks,
    buildSupportWhyDisplacement,
    buildSupportFindAfterLevelWord,
    buildSupportMlToCm3ShellCoral,
    buildSupportExplainMeniscusAndProcess,
  ],
  core: [
    buildCoreHalfStepReading,
    buildCoreMultiIdenticalObjects,
    buildCoreCompareTwoIrregularSolids,
    buildCoreFindFinalLevelTwoObjects,
    buildCoreSubmergeConditionExplain,
    buildCoreVolumeStoryWriteAndSolve,
  ],
  challenge: [
    buildChallengeSingleFromMultiAndPredict,
    buildChallengeOverflowPrediction,
    buildChallengeReverseBeforeLevel,
    buildChallengeTwoStageDisplacement,
    buildChallengeIrregularVsPrism,
    buildChallengeLimitationAndSafeStart,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Read the Before and After water levels on each graduated cylinder and use V = V_after − V_before. Remember: 1 ml of displaced water equals 1 cm³.',
  core:
    'Read major and minor tick marks carefully at the bottom of the meniscus. Calculate irregular solid volumes in ml and cm³, including multi-object displacement.',
  challenge:
    'Solve multi-step displacement problems involving identical objects, overflow predictions, reverse starting levels, and comparisons with regular prisms.',
};

export const mgm627Generator: GeneratorModule = {
  outcomeCode: 'MGM627',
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
        'Why does the volume of water displaced in millilitres always equal the volume of the submerged irregular solid in cm³?',
        'What precautions must you take when submerging a stone in a graduated cylinder so your volume measurement is accurate?',
        'How can you use water displacement to find the volume of a single tiny cowrie shell that only raises the water by 1–2 ml?',
      ],
    };
  },
};
