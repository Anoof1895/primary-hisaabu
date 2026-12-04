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
import { formatScaledDecimal } from './MGM525';

/**
 * MGM526 (Grade 5 — Measurement and Geometry — Measurement (M)):
 * "Selects and uses the appropriate unit to estimate, measure and solve problems
 * involving volumes and capacities of cubes and cuboids."
 *
 * Covers NIE indicators MGM526.a–d:
 * - Finding volume by counting unit cubes (isometric-cubes SVG)
 * - Repeated addition of layers (e.g. 3 layers of 6 = 6 + 6 + 6 = 18)
 * - Establishing and applying V = l × w × h for cubes and cuboids
 * - Volume-capacity equivalence: 1 cm³ = 1 ml and 1,000 cm³ = 1 L
 */

export function calculateCuboidVolume(
  length: number,
  width: number,
  height: number,
): number {
  return length * width * height;
}

export function cm3ToMl(cm3: number): number {
  return cm3;
}

export function cm3ToLitresExact(cm3: number): string {
  return formatScaledDecimal(cm3, 1000, true);
}

type CubeDims = readonly [number, number, number];

// Clean countable dimensions (2..4 per axis, max 5) so unit cubes are clearly legible
const SUPPORT_COUNT_DIMS: readonly CubeDims[] = [
  [3, 2, 2],
  [4, 2, 2],
  [3, 2, 3],
  [4, 2, 3],
  [3, 3, 2],
  [2, 2, 3],
  [2, 2, 4],
  [4, 3, 2],
  [3, 3, 3],
  [2, 3, 2],
] as const;

const CORE_ISOMETRIC_DIMS: readonly CubeDims[] = [
  [4, 2, 3],
  [4, 3, 2],
  [5, 2, 3],
  [4, 3, 3],
  [5, 2, 2],
  [3, 3, 4],
  [5, 3, 2],
  [4, 2, 4],
  [3, 2, 5],
  [4, 4, 2],
] as const;

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  supportDims: CubeDims[];
  supportDimIdx: number;
  coreDims: CubeDims[];
  coreDimIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    supportDims: rng.shuffle(SUPPORT_COUNT_DIMS),
    supportDimIdx: 0,
    coreDims: rng.shuffle(CORE_ISOMETRIC_DIMS),
    coreDimIdx: 0,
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

function nextSupportDims(state: GenerationState): CubeDims {
  const d = state.supportDims[state.supportDimIdx % state.supportDims.length];
  state.supportDimIdx += 1;
  return d;
}

function nextCoreDims(state: GenerationState): CubeDims {
  const d = state.coreDims[state.coreDimIdx % state.coreDims.length];
  state.coreDimIdx += 1;
  return d;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportCountUnitCubes(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const [l, w, h] = nextSupportDims(state);
  const perLayer = l * w;
  const vol = calculateCuboidVolume(l, w, h);
  const label = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `Solid ${label} is built from 1 cm³ unit cubes. Count the unit cubes to find the volume of Solid ${label}.`,
    visual: {
      type: 'isometric-cubes',
      length: l,
      width: w,
      height: h,
      showDimensions: false,
      unitLabel: 'cm',
      alt: `Isometric cuboid ${label} made of ${l} by ${w} by ${h} unit cubes (total ${vol} cubic centimetres).`,
    },
    answerLines: 2,
    answer: `${vol} cm³`,
    workingSteps: [
      `Top layer has ${l} × ${w} = ${perLayer} cubes.`,
      `There are ${h} identical layers, so ${perLayer} × ${h} = ${vol} cm³.`,
    ],
    marks: 1,
  };
}

function buildSupportLayerRepeatedAddition(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const [l, w, h] = nextSupportDims(state);
  const perLayer = l * w;
  const vol = calculateCuboidVolume(l, w, h);
  const additionChain = Array.from({ length: h }, () => perLayer).join(' + ');

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `The rectangular prism below has ${h} layers with ${perLayer} unit cubes in each layer. Use repeated addition to find its total volume in cm³.`,
    visual: {
      type: 'isometric-cubes',
      length: l,
      width: w,
      height: h,
      showDimensions: false,
      unitLabel: 'cm',
      alt: `Isometric rectangular prism with ${h} layers of ${perLayer} cubes (${l} by ${w} by ${h}).`,
    },
    answerLines: 2,
    answer: `${vol} cm³`,
    workingSteps: [
      `Each horizontal layer contains ${l} × ${w} = ${perLayer} cubes.`,
      `Repeated addition for ${h} layers: ${additionChain} = ${vol} cm³.`,
    ],
    marks: 2,
  };
}

function buildSupportCubeVolume(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const edges = [2, 3, 4] as const;
  const s = edges[state.variantCounter % edges.length];
  state.variantCounter += 1;
  const vol = calculateCuboidVolume(s, s, s);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `Find the volume of the cube shown below with side length ${s} cm.`,
    visual: {
      type: 'isometric-cubes',
      length: s,
      width: s,
      height: s,
      showDimensions: true,
      unitLabel: 'cm',
      alt: `Isometric cube with edge length ${s} cm (${s} by ${s} by ${s} unit cubes).`,
    },
    answerLines: 2,
    answer: `${vol} cm³`,
    workingSteps: [
      `Volume of a cube = side × side × side.`,
      `V = ${s} × ${s} × ${s} = ${vol} cm³.`,
    ],
    marks: 1,
  };
}

function buildSupportVolumeCapacityLink(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const toMl = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const student = nextStudent(state);

  if (toMl) {
    const cm3 = rng.int(2, 9) * 50 + rng.pick([0, 25]);
    const ml = cm3ToMl(cm3);
    return {
      id: `mgm526-q${qNum}`,
      number: qNum,
      prompt: `Remember that 1 cm³ = 1 ml. ${student} has a juice box with an inside volume of ${cm3} cm³. What is its capacity in millilitres (ml)?`,
      answerLines: 1,
      answer: `${ml} ml`,
      workingSteps: [
        `Since 1 cm³ = 1 ml, ${cm3} cm³ = ${ml} ml.`,
      ],
      marks: 1,
    };
  }

  const litres = rng.int(2, 8);
  const cm3 = litres * 1000;
  const cm3Str = cm3.toLocaleString('en-US');
  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `Remember that 1,000 cm³ = 1 L. A water bottle holds ${litres} L. What is its volume in cm³?`,
    answerLines: 1,
    answer: `${cm3Str} cm³`,
    workingSteps: [
      `1 L = 1,000 cm³.`,
      `${litres} × 1,000 = ${cm3Str} cm³.`,
    ],
    marks: 1,
  };
}

function buildSupportFormulaCuboid(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const [l, w, h] = nextSupportDims(state);
  const vol = calculateCuboidVolume(l, w, h);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `Use the formula V = l × w × h to find the volume of the ${l} cm × ${w} cm × ${h} cm cuboid shown below.`,
    visual: {
      type: 'isometric-cubes',
      length: l,
      width: w,
      height: h,
      showDimensions: true,
      unitLabel: 'cm',
      alt: `Dimensioned isometric cuboid measuring ${l} cm by ${w} cm by ${h} cm.`,
    },
    answerLines: 2,
    answer: `${vol} cm³`,
    workingSteps: [
      `V = length × width × height = ${l} × ${w} × ${h}.`,
      `V = ${l * w} × ${h} = ${vol} cm³.`,
    ],
    marks: 2,
  };
}

function buildSupportLayerWordProblem(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const perLayer = rng.pick([6, 8, 9, 10, 12]);
  const layers = rng.int(2, 5);
  const vol = perLayer * layers;
  const chain = Array.from({ length: layers }, () => perLayer).join(' + ');

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `${student} builds a rectangular prism using 1 cm³ blocks. It has ${layers} layers with ${perLayer} cubes in each layer. Write a repeated addition sentence and find the volume of the prism.`,
    answerLines: 2,
    answer: `${vol} cm³`,
    workingSteps: [
      `Repeated addition: ${chain} = ${vol}.`,
      `Volume = ${vol} cm³.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreFormulaIsometric(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const [l, w, h] = nextCoreDims(state);
  const vol = calculateCuboidVolume(l, w, h);
  const ml = cm3ToMl(vol);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `Calculate the volume of the ${l} cm × ${w} cm × ${h} cm cuboid below using V = l × w × h. Then state how many millilitres (ml) of water a hollow container of the same internal size can hold.`,
    visual: {
      type: 'isometric-cubes',
      length: l,
      width: w,
      height: h,
      showDimensions: true,
      unitLabel: 'cm',
      alt: `Isometric cuboid measuring ${l} cm long, ${w} cm wide, and ${h} cm high.`,
    },
    answerLines: 2,
    answer: `${vol} cm³ (${ml} ml)`,
    workingSteps: [
      `V = l × w × h = ${l} × ${w} × ${h} = ${vol} cm³.`,
      `Since 1 cm³ = 1 ml, capacity = ${ml} ml.`,
    ],
    marks: 2,
  };
}

function buildCoreCountLayersNoDims(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const [l, w, h] = nextSupportDims(state);
  const perLayer = l * w;
  const vol = calculateCuboidVolume(l, w, h);
  const label = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `Each cube in Prism ${label} below measures 1 cm × 1 cm × 1 cm. Find (a) the number of cubes in one horizontal layer, and (b) the total volume of Prism ${label} in cm³.`,
    visual: {
      type: 'isometric-cubes',
      length: l,
      width: w,
      height: h,
      showDimensions: false,
      unitLabel: 'cm',
      alt: `Isometric solid ${label} of ${l} by ${w} by ${h} unit cubes without external dimension labels.`,
    },
    answerLines: 2,
    answer: `(a) ${perLayer} cubes; (b) ${vol} cm³`,
    workingSteps: [
      `One layer has ${l} × ${w} = ${perLayer} cubes.`,
      `Total volume across ${h} layers = ${perLayer} × ${h} = ${vol} cm³.`,
    ],
    marks: 2,
  };
}

function buildCoreTankCapacityLitres(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const l = rng.pick([20, 25, 30, 40]);
  const w = rng.pick([10, 15, 20]);
  const h = rng.pick([10, 12, 15, 20]);
  const vol = calculateCuboidVolume(l, w, h);
  const volStr = vol.toLocaleString('en-US');
  const litresStr = cm3ToLitresExact(vol);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A rectangular rainwater storage container in ${island.display} has internal dimensions ${l} cm long, ${w} cm wide, and ${h} cm high. Find its volume in cm³ and its capacity in litres (L).`,
    answerLines: 3,
    answer: `${volStr} cm³ (${litresStr} L)`,
    workingSteps: [
      `V = ${l} × ${w} × ${h} = ${volStr} cm³.`,
      `Since 1,000 cm³ = 1 L, capacity = ${volStr} ÷ 1,000 = ${litresStr} L.`,
    ],
    marks: 3,
  };
}

function buildCoreCubeWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const s = rng.pick([4, 5, 6, 7, 8, 9, 10]);
  const vol = calculateCuboidVolume(s, s, s);
  const volStr = vol.toLocaleString('en-US');
  const mlStr = cm3ToMl(vol).toLocaleString('en-US');

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `${student} has a hollow cube-shaped aquarium box with every inside edge measuring ${s} cm. Calculate its volume in cm³ and its capacity in millilitres (ml).`,
    answerLines: 2,
    answer: `${volStr} cm³ (${mlStr} ml)`,
    workingSteps: [
      `Volume of a cube = ${s} × ${s} × ${s} = ${volStr} cm³.`,
      `1 cm³ = 1 ml, so capacity = ${mlStr} ml.`,
    ],
    marks: 2,
  };
}

function buildCoreUnitConversionVolCap(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mode = state.variantCounter % 2;
  state.variantCounter += 1;

  if (mode === 0) {
    const cm3 = rng.int(12, 75) * 50; // 600..3750 cm³
    const cm3Str = cm3.toLocaleString('en-US');
    const lStr = cm3ToLitresExact(cm3);
    return {
      id: `mgm526-q${qNum}`,
      number: qNum,
      prompt: `A container has an internal volume of ${cm3Str} cm³. Express its capacity in (a) millilitres (ml) and (b) litres (L).`,
      answerLines: 2,
      answer: `(a) ${cm3Str} ml; (b) ${lStr} L`,
      workingSteps: [
        `1 cm³ = 1 ml, so ${cm3Str} cm³ = ${cm3Str} ml.`,
        `1,000 cm³ = 1 L, so ${cm3Str} ÷ 1,000 = ${lStr} L.`,
      ],
      marks: 2,
    };
  }

  const lThousandths = rng.int(12, 65) * 50; // 0.60..3.25 L in ml
  const lStr = cm3ToLitresExact(lThousandths);
  const cm3Str = lThousandths.toLocaleString('en-US');
  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A drinking-water jug has a capacity of ${lStr} L. What is its internal volume in cm³?`,
    answerLines: 2,
    answer: `${cm3Str} cm³`,
    workingSteps: [
      `1 L = 1,000 cm³.`,
      `${lStr} × 1,000 = ${cm3Str} cm³.`,
    ],
    marks: 2,
  };
}

function buildCoreCompareTwoCrates(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const l1 = rng.int(5, 9);
  const w1 = rng.int(3, 6);
  const h1 = rng.int(3, 5);
  let l2 = rng.int(4, 8);
  let w2 = rng.int(4, 6);
  let h2 = rng.int(3, 6);
  const v1 = calculateCuboidVolume(l1, w1, h1);
  let v2 = calculateCuboidVolume(l2, w2, h2);
  if (v1 === v2) {
    h2 += 1;
    v2 = calculateCuboidVolume(l2, w2, h2);
  }
  const bigger = v1 > v2 ? 'Crate A' : 'Crate B';
  const diff = Math.abs(v1 - v2);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `At the ${island.display} harbour, Crate A measures ${l1} cm × ${w1} cm × ${h1} cm and Crate B measures ${l2} cm × ${w2} cm × ${h2} cm. Which crate has the greater volume, and by how many cm³?`,
    answerLines: 3,
    answer: `${bigger} by ${diff} cm³`,
    workingSteps: [
      `Volume of Crate A = ${l1} × ${w1} × ${h1} = ${v1} cm³.`,
      `Volume of Crate B = ${l2} × ${w2} × ${h2} = ${v2} cm³.`,
      `Difference = ${Math.max(v1, v2)} − ${Math.min(v1, v2)} = ${diff} cm³ (${bigger} is larger).`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeMissingDimension(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const l = rng.int(5, 12);
  const w = rng.int(3, 8);
  const h = rng.int(3, 9);
  const vol = calculateCuboidVolume(l, w, h);
  const baseArea = l * w;

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A rectangular cargo box shipped to ${island.display} has a volume of ${vol} cm³. Its length is ${l} cm and its width is ${w} cm. Calculate its height.`,
    answerLines: 3,
    answer: `${h} cm`,
    workingSteps: [
      `Base area = l × w = ${l} × ${w} = ${baseArea} cm².`,
      `Height = Volume ÷ Base area = ${vol} ÷ ${baseArea} = ${h} cm.`,
    ],
    marks: 3,
  };
}

function buildChallengeIsometricCapacity(
  qNum: number,
  state: GenerationState,
  _rng: Rng,
): QuestionItem {
  const [l, w, h] = nextCoreDims(state);
  const vol = calculateCuboidVolume(l, w, h);
  const targetMl = vol < 50 ? 100 : 200;
  const remMl = targetMl - vol;

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A small measuring container has internal dimensions ${l} cm × ${w} cm × ${h} cm as shown below. Find its capacity in ml, and calculate how many more ml are needed to reach ${targetMl} ml.`,
    visual: {
      type: 'isometric-cubes',
      length: l,
      width: w,
      height: h,
      showDimensions: true,
      unitLabel: 'cm',
      alt: `Isometric cuboid container measuring ${l} cm by ${w} cm by ${h} cm.`,
    },
    answerLines: 3,
    answer: `Capacity = ${vol} ml; ${remMl} ml more needed`,
    workingSteps: [
      `V = ${l} × ${w} × ${h} = ${vol} cm³ = ${vol} ml.`,
      `Additional water needed: ${targetMl} − ${vol} = ${remMl} ml.`,
    ],
    marks: 3,
  };
}

function buildChallengeWaterDepth(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const l = rng.pick([20, 25, 40, 50]);
  const w = rng.pick([10, 20, 25]);
  const baseArea = l * w;
  const waterDepth = rng.int(4, 14);
  const tankHeight = waterDepth + rng.int(4, 8);
  const waterCm3 = baseArea * waterDepth;
  const waterLStr = cm3ToLitresExact(waterCm3);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A rectangular fish tank in ${island.display} is ${l} cm long, ${w} cm wide, and ${tankHeight} cm tall. If ${waterLStr} L of water is poured into the empty tank, what will be the depth of the water in cm?`,
    answerLines: 3,
    answer: `${waterDepth} cm`,
    workingSteps: [
      `Convert ${waterLStr} L to cm³: ${waterLStr} × 1,000 = ${waterCm3.toLocaleString('en-US')} cm³.`,
      `Base area = ${l} × ${w} = ${baseArea.toLocaleString('en-US')} cm².`,
      `Water depth = ${waterCm3.toLocaleString('en-US')} ÷ ${baseArea.toLocaleString('en-US')} = ${waterDepth} cm.`,
    ],
    marks: 3,
  };
}

function buildChallengeCompositeCuboids(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const l1 = rng.int(6, 10);
  const w1 = rng.int(4, 6);
  const h1 = rng.int(2, 4);
  const l2 = rng.int(3, l1 - 2);
  const w2 = w1;
  const h2 = rng.int(2, 5);
  const v1 = calculateCuboidVolume(l1, w1, h1);
  const v2 = calculateCuboidVolume(l2, w2, h2);
  const total = v1 + v2;

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `${student} stacks a smaller cuboid (${l2} cm × ${w2} cm × ${h2} cm) on top of a larger base cuboid (${l1} cm × ${w1} cm × ${h1} cm) to build a model jetty pier. Calculate the total volume of the composite solid.`,
    answerLines: 3,
    answer: `${total} cm³`,
    workingSteps: [
      `Base cuboid volume = ${l1} × ${w1} × ${h1} = ${v1} cm³.`,
      `Top cuboid volume = ${l2} × ${w2} × ${h2} = ${v2} cm³.`,
      `Total volume = ${v1} + ${v2} = ${total} cm³.`,
    ],
    marks: 3,
  };
}

function buildChallengeTankHalfFull(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const l = rng.pick([20, 30, 40, 50]);
  const w = rng.pick([20, 25, 30]);
  const h = rng.pick([16, 20, 24, 30]);
  const fullVol = calculateCuboidVolume(l, w, h);
  const halfVol = fullVol / 2;
  const fullL = cm3ToLitresExact(fullVol);
  const halfL = cm3ToLitresExact(halfVol);

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A school rainwater tank in ${island.display} measures ${l} cm × ${w} cm × ${h} cm. It is currently half full. How many litres of water are needed to fill it completely to the top?`,
    answerLines: 3,
    answer: `${halfL} L`,
    workingSteps: [
      `Full volume = ${l} × ${w} × ${h} = ${fullVol.toLocaleString('en-US')} cm³ = ${fullL} L.`,
      `Half of the tank is empty: ${fullL} L ÷ 2 = ${halfL} L needed.`,
    ],
    marks: 3,
  };
}

function buildChallengeCubeVsCuboidLitres(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const s = rng.pick([10, 20]);
  const cubeVol = calculateCuboidVolume(s, s, s);
  const l = s === 10 ? rng.pick([25, 20]) : rng.pick([40, 50]);
  const w = s === 10 ? 10 : 20;
  const h = s === 10 ? rng.pick([6, 8, 12]) : rng.pick([12, 15, 18]);
  const cuboidVol = calculateCuboidVolume(l, w, h);
  const diff = Math.abs(cuboidVol - cubeVol);
  const bigger = cuboidVol > cubeVol ? 'cuboid container' : 'cube container';

  return {
    id: `mgm526-q${qNum}`,
    number: qNum,
    prompt: `A cube container has edge length ${s} cm, while a cuboid container measures ${l} cm × ${w} cm × ${h} cm. Which container holds more water, and by how many litres?`,
    answerLines: 3,
    answer: `The ${bigger} holds ${cm3ToLitresExact(diff)} L more`,
    workingSteps: [
      `Cube capacity = ${s} × ${s} × ${s} = ${cubeVol.toLocaleString('en-US')} cm³ = ${cm3ToLitresExact(cubeVol)} L.`,
      `Cuboid capacity = ${l} × ${w} × ${h} = ${cuboidVol.toLocaleString('en-US')} cm³ = ${cm3ToLitresExact(cuboidVol)} L.`,
      `Difference = ${cm3ToLitresExact(diff)} L (${bigger} holds more).`,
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
    buildSupportCountUnitCubes,
    buildSupportLayerRepeatedAddition,
    buildSupportCubeVolume,
    buildSupportVolumeCapacityLink,
    buildSupportFormulaCuboid,
    buildSupportLayerWordProblem,
  ],
  core: [
    buildCoreFormulaIsometric,
    buildCoreCountLayersNoDims,
    buildCoreTankCapacityLitres,
    buildCoreCubeWord,
    buildCoreUnitConversionVolCap,
    buildCoreCompareTwoCrates,
  ],
  challenge: [
    buildChallengeMissingDimension,
    buildChallengeIsometricCapacity,
    buildChallengeWaterDepth,
    buildChallengeCompositeCuboids,
    buildChallengeTankHalfFull,
    buildChallengeCubeVsCuboidLitres,
  ],
};

export const mgm526Generator: GeneratorModule = {
  outcomeCode: 'MGM526',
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
        'Count the 1 cm³ unit cubes layer by layer or use V = l × w × h. Remember: 1 cm³ = 1 ml and 1,000 cm³ = 1 L.',
      core:
        'Calculate the volume of each cube or cuboid in cm³ and connect volume to liquid capacity in ml and L. Show your multiplication steps clearly.',
      challenge:
        'Solve each volume and capacity problem carefully, including missing dimensions, water depths, and composite solids. Show all conversion and division steps.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does counting one layer of unit cubes and multiplying by the number of layers explain the formula V = l × w × h?',
        'Why can a 10 cm × 10 cm × 10 cm cube hold exactly 1 litre of water?',
        'If two different cuboids both have a volume of 24 cm³, give two possible sets of dimensions (l, w, h) they could have.',
      ],
    };
  },
};
