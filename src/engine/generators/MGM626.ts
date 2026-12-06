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
 * MGM626 (Grade 6 — Measurement and Geometry — Measurement (M), NIE p. 62):
 * "Solve problems involving volumes and capacities of triangular and rectangular prisms
 * and explain the process."
 *
 * Covers NIE indicators MGM626.a–c:
 * - Relating unit-cube rectangular prisms to triangular prisms (half-prism volume)
 * - Finding volume of prisms from given Base Area × Length/Height (`prism-3d` SVG)
 * - Computing triangular base area (1/2 × b × h) and rectangular base area first, then V = Base Area × Length
 * - Finding missing prism dimensions and converting cm³ ↔ ml ↔ L (1 cm³ = 1 ml, 1,000 cm³ = 1 L)
 *
 * Invariant: All triangular base areas (1/2 × b × h) and prism volumes are strictly exact whole numbers.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

export function formatScaledDecimal(
  scaledInt: number,
  scale: number,
  trimTrailingZeros = true,
): string {
  const neg = scaledInt < 0 ? '-' : '';
  const abs = Math.abs(scaledInt);
  const whole = Math.floor(abs / scale);
  const fracNum = abs % scale;
  const digits = Math.round(Math.log10(scale));
  if (fracNum === 0 && trimTrailingZeros) {
    return `${neg}${whole.toLocaleString('en-US')}`;
  }
  let frac = fracNum.toString().padStart(digits, '0');
  if (trimTrailingZeros) {
    frac = frac.replace(/0+$/, '');
  }
  return frac.length > 0
    ? `${neg}${whole.toLocaleString('en-US')}.${frac}`
    : `${neg}${whole.toLocaleString('en-US')}`;
}

export function triangularBaseArea(base: number, height: number): number {
  const prod = base * height;
  if (prod % 2 !== 0) {
    throw new Error(
      `Triangular base × height must be even for whole-number area (got ${base} × ${height}).`,
    );
  }
  return prod / 2;
}

export function prismVolumeFromBaseArea(
  baseArea: number,
  lengthOrHeight: number,
): number {
  return baseArea * lengthOrHeight;
}

export function triangularPrismVolume(
  base: number,
  height: number,
  length: number,
): number {
  return triangularBaseArea(base, height) * length;
}

export function rectangularPrismVolume(
  length: number,
  width: number,
  height: number,
): number {
  return length * width * height;
}

export function cm3ToLitresExact(cm3: number): string {
  return formatScaledDecimal(cm3, 1000, true);
}

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Picks clean (base, height) pairs where base × height is strictly even,
 * guaranteeing an exact whole-number triangular base area.
 */
function pickEvenProductBH(
  rng: Rng,
  bases: readonly number[],
  heights: readonly number[],
): { b: number; h: number; baseArea: number } {
  const valid: Array<{ b: number; h: number; baseArea: number }> = [];
  for (const b of bases) {
    for (const h of heights) {
      if ((b * h) % 2 === 0 && b !== h) {
        valid.push({ b, h, baseArea: (b * h) / 2 });
      }
    }
  }
  return rng.pick(valid);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportTriPrismGivenBaseArea(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const baseArea = rng.pick([12, 15, 16, 18, 20, 24, 25, 28, 30, 32] as const);
  const length = rng.int(5, 12);
  const vol = prismVolumeFromBaseArea(baseArea, length);
  const label = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    signature: `sup-tri-ba:${baseArea}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `Triangular Prism ${label} has a shaded triangular base area of ${baseArea} cm² and a length of ${length} cm. Use V = Base Area × Length to calculate its volume.`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseAreaLabel: `Base Area = ${baseArea} cm²`,
        lengthLabel: `${length} cm`,
        shadeBase: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³`,
        alt: `Triangular prism ${label} with shaded base area ${baseArea} cm² and length ${length} cm.`,
      },
      answerLines: 2,
      answer: `${fmtNum(vol)} cm³`,
      workingSteps: [
        `Volume of a prism = Base Area × Length.`,
        `V = ${baseArea} × ${length} = ${fmtNum(vol)} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportRectPrismGivenBaseArea(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const baseArea = rng.pick([14, 18, 20, 24, 28, 30, 35, 36, 40, 45] as const);
  const height = rng.int(4, 11);
  const vol = prismVolumeFromBaseArea(baseArea, height);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `sup-rect-ba:${baseArea}:${height}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A rectangular ice-box cooler in ${island.display} has a shaded base area of ${baseArea} cm² and a height of ${height} cm. Calculate its volume using V = Base Area × Height.`,
      visual: {
        type: 'prism-3d',
        shape: 'rectangular-prism',
        baseAreaLabel: `Base Area = ${baseArea} cm²`,
        heightLabel: `${height} cm`,
        shadeBase: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³`,
        alt: `Rectangular prism with shaded base area ${baseArea} cm² and height ${height} cm.`,
      },
      answerLines: 2,
      answer: `${fmtNum(vol)} cm³`,
      workingSteps: [
        `Volume = Base Area × Height.`,
        `V = ${baseArea} × ${height} = ${fmtNum(vol)} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportUnitCubesHalfTriangular(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const dims = rng.pick([
    [4, 2, 2],
    [4, 2, 3],
    [4, 3, 2],
    [4, 3, 3],
    [5, 2, 2],
    [5, 2, 3],
    [3, 2, 4],
    [4, 4, 2],
    [5, 2, 4],
    [3, 4, 2],
  ] as const);
  const [l, w, h] = dims;
  const rectVol = rectangularPrismVolume(l, w, h);
  const triVol = rectVol / 2;
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `sup-cubes-half:${l}:${w}:${h}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `${student} builds this ${l} cm × ${w} cm × ${h} cm rectangular prism from 1 cm³ unit cubes, then cuts it diagonally in half to make two identical triangular prisms. Find (a) the volume of the whole rectangular prism, and (b) the volume of one triangular prism.`,
      visual: {
        type: 'isometric-cubes',
        length: l,
        width: w,
        height: h,
        showDimensions: true,
        unitLabel: 'cm',
        alt: `Isometric rectangular prism made of ${l} by ${w} by ${h} unit cubes.`,
      },
      answerLines: 2,
      answer: `(a) ${rectVol} cm³; (b) ${triVol} cm³`,
      workingSteps: [
        `Rectangular prism volume = ${l} × ${w} × ${h} = ${rectVol} cm³.`,
        `Each triangular prism is half of the rectangular prism: ${rectVol} ÷ 2 = ${triVol} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSimpleTriPrismFromBH(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const { b, h, baseArea } = pickEvenProductBH(rng, [4, 6, 8, 10], [3, 4, 5, 6]);
  const length = rng.int(5, 11);
  const vol = triangularPrismVolume(b, h, length);
  const label = String.fromCharCode(64 + ((qNum - 1) % 26) + 1);

  return {
    signature: `sup-tri-bh:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `For Triangular Prism ${label} below, (a) calculate the shaded triangular base area using ½ × b × h, and (b) multiply by the length to find its volume.`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} cm`,
        heightLabel: `${h} cm`,
        lengthLabel: `${length} cm`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³`,
        alt: `Triangular prism ${label} with triangle base ${b} cm, altitude ${h} cm, and prism length ${length} cm.`,
      },
      answerLines: 3,
      answer: `(a) ${baseArea} cm²; (b) ${fmtNum(vol)} cm³`,
      workingSteps: [
        `Triangular base area = ½ × ${b} × ${h} = ${baseArea} cm².`,
        `Volume = Base Area × Length = ${baseArea} × ${length} = ${fmtNum(vol)} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportRectPrismThreeDims(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const base = rng.int(5, 11);
  const depth = rng.int(3, 7);
  const height = rng.int(3, 8);
  const baseArea = base * depth;
  const vol = rectangularPrismVolume(base, depth, height);

  return {
    signature: `sup-rect-3d:${base}:${depth}:${height}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `Find (a) the shaded rectangular base area, and (b) the total volume of the rectangular prism shown below.`,
      visual: {
        type: 'prism-3d',
        shape: 'rectangular-prism',
        baseLabel: `${base} cm`,
        lengthLabel: `${depth} cm`,
        heightLabel: `${height} cm`,
        shadeBase: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³`,
        alt: `Rectangular prism measuring ${base} cm by ${depth} cm on the base and ${height} cm high.`,
      },
      answerLines: 2,
      answer: `(a) ${baseArea} cm²; (b) ${fmtNum(vol)} cm³`,
      workingSteps: [
        `Base area = ${base} × ${depth} = ${baseArea} cm².`,
        `Volume = ${baseArea} × ${height} = ${fmtNum(vol)} cm³.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportCapacityCm3MlL(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.int(0, 2);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  if (mode === 0) {
    const cm3 = rng.int(4, 19) * 25;
    return {
      signature: `sup-cap-ml:${cm3}`,
      question: {
        id: `mgm626-q${qNum}`,
        number: qNum,
        prompt: `Remember that 1 cm³ = 1 ml. ${student} has a small rectangular aquarium filter box with an internal volume of ${fmtNum(cm3)} cm³. What is its capacity in millilitres (ml)?`,
        answerLines: 1,
        answer: `${fmtNum(cm3)} ml`,
        workingSteps: [
          `1 cm³ holds exactly 1 ml of liquid.`,
          `Therefore, ${fmtNum(cm3)} cm³ = ${fmtNum(cm3)} ml.`,
        ],
        marks: 1,
      },
    };
  }

  if (mode === 1) {
    const litres = rng.int(2, 9);
    const cm3 = litres * 1000;
    return {
      signature: `sup-cap-l2cm3:${litres}`,
      question: {
        id: `mgm626-q${qNum}`,
        number: qNum,
        prompt: `Remember that 1,000 cm³ = 1 L. A rainwater container holds ${litres} L of water. What is its internal volume in cm³?`,
        answerLines: 1,
        answer: `${fmtNum(cm3)} cm³`,
        workingSteps: [
          `1 L = 1,000 cm³.`,
          `${litres} × 1,000 = ${fmtNum(cm3)} cm³.`,
        ],
        marks: 1,
      },
    };
  }

  const halfLitres = rng.pick([3, 5, 7, 9, 11] as const);
  const cm3 = halfLitres * 500;
  const litresStr = cm3ToLitresExact(cm3);
  return {
    signature: `sup-cap-cm32l:${cm3}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A school science tank has a volume of ${fmtNum(cm3)} cm³. Convert its capacity to litres (L) using 1,000 cm³ = 1 L.`,
      answerLines: 2,
      answer: `${litresStr} L`,
      workingSteps: [
        `Divide cm³ by 1,000 to convert to litres.`,
        `${fmtNum(cm3)} ÷ 1,000 = ${litresStr} L.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreTriPrismFullCalc(qNum: number, rng: Rng): BuiltQuestion {
  const { b, h, baseArea } = pickEvenProductBH(
    rng,
    [6, 7, 8, 9, 10, 12],
    [4, 5, 6, 7, 8, 9],
  );
  const length = rng.int(7, 16);
  const vol = triangularPrismVolume(b, h, length);
  const contexts = [
    'triangular camping tent model',
    'wooden roof-truss prism',
    'triangular chocolate box',
    'acrylic reef-display prism',
  ] as const;
  const ctx = rng.pick(contexts);
  const article = /^[aeiou]/i.test(ctx) ? 'an' : 'a';

  return {
    signature: `core-tri-full:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `The diagram shows ${article} ${ctx} with triangular base ${b} cm, perpendicular height ${h} cm, and length ${length} cm. Calculate its volume in cm³ and explain your two steps.`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} cm`,
        heightLabel: `${h} cm`,
        lengthLabel: `${length} cm`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³`,
        alt: `Triangular prism (${ctx}) with base ${b} cm, perpendicular height ${h} cm, and length ${length} cm.`,
      },
      answerLines: 3,
      answer: `${fmtNum(vol)} cm³`,
      workingSteps: [
        `Step 1 — Triangular base area = ½ × ${b} × ${h} = ${baseArea} cm².`,
        `Step 2 — Volume = Base Area × Length = ${baseArea} × ${length} = ${fmtNum(vol)} cm³.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreRectPrismCapacityLitres(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const base = rng.pick([20, 25, 30, 40, 50] as const);
  const depth = rng.pick([10, 15, 20, 25] as const);
  const height = rng.pick([10, 12, 16, 20, 24] as const);
  const baseArea = base * depth;
  const vol = rectangularPrismVolume(base, depth, height);
  const litresStr = cm3ToLitresExact(vol);

  return {
    signature: `core-rect-l:${base}:${depth}:${height}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A rectangular reef aquarium tank in ${island.display} has internal measurements ${base} cm × ${depth} cm × ${height} cm. Find its volume in cm³ and its capacity in litres (L).`,
      visual: {
        type: 'prism-3d',
        shape: 'rectangular-prism',
        baseLabel: `${base} cm`,
        lengthLabel: `${depth} cm`,
        heightLabel: `${height} cm`,
        shadeBase: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³ (${litresStr} L)`,
        alt: `Rectangular aquarium prism measuring ${base} cm by ${depth} cm by ${height} cm.`,
      },
      answerLines: 3,
      answer: `${fmtNum(vol)} cm³ (${litresStr} L)`,
      workingSteps: [
        `Base area = ${base} × ${depth} = ${fmtNum(baseArea)} cm².`,
        `Volume = ${fmtNum(baseArea)} × ${height} = ${fmtNum(vol)} cm³.`,
        `Since 1,000 cm³ = 1 L, capacity = ${fmtNum(vol)} ÷ 1,000 = ${litresStr} L.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreTriPrismCapacityMl(qNum: number, rng: Rng): BuiltQuestion {
  const { b, h, baseArea } = pickEvenProductBH(
    rng,
    [8, 10, 12, 14, 16],
    [5, 6, 8, 10],
  );
  const length = rng.pick([10, 15, 20, 25] as const);
  const vol = triangularPrismVolume(b, h, length);
  const hasCleanLitres = vol >= 1000 && vol % 100 === 0;
  const litresPart = hasCleanLitres ? ` (${cm3ToLitresExact(vol)} L)` : '';

  return {
    signature: `core-tri-cap:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A hollow triangular-prism rainwater trough has internal base ${b} cm, height ${h} cm, and length ${length} cm. Find its volume in cm³ and its liquid capacity in millilitres (ml)${hasCleanLitres ? ' and litres (L)' : ''}.`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} cm`,
        heightLabel: `${h} cm`,
        lengthLabel: `${length} cm`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³`,
        alt: `Hollow triangular prism trough with base ${b} cm, height ${h} cm, and length ${length} cm.`,
      },
      answerLines: 3,
      answer: `${fmtNum(vol)} cm³ = ${fmtNum(vol)} ml${litresPart}`,
      workingSteps: [
        `Base area = ½ × ${b} × ${h} = ${baseArea} cm².`,
        `Volume = ${baseArea} × ${length} = ${fmtNum(vol)} cm³.`,
        hasCleanLitres
          ? `1 cm³ = 1 ml → ${fmtNum(vol)} ml; 1,000 ml = 1 L → ${cm3ToLitresExact(vol)} L.`
          : `Since 1 cm³ = 1 ml, capacity = ${fmtNum(vol)} ml.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreCompareTriAndRectPrisms(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const { b, h, baseArea: triBA } = pickEvenProductBH(
    rng,
    [8, 10, 12],
    [5, 6, 7, 8],
  );
  const triLen = rng.int(9, 15);
  const triVol = triBA * triLen;

  const rl = rng.int(6, 10);
  const rw = rng.int(4, 7);
  let rh = rng.int(5, 9);
  let rectVol = rectangularPrismVolume(rl, rw, rh);
  if (rectVol === triVol) {
    rh += 1;
    rectVol = rectangularPrismVolume(rl, rw, rh);
  }
  const bigger =
    triVol > rectVol ? 'Triangular prism' : 'Rectangular prism';
  const diff = Math.abs(triVol - rectVol);

  return {
    signature: `core-cmp:${b}:${h}:${triLen}:${rl}:${rw}:${rh}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `${student} compares two storage boxes: a triangular prism (base ${b} cm, altitude ${h} cm, length ${triLen} cm) and a rectangular prism (${rl} cm × ${rw} cm × ${rh} cm). Which prism has the greater volume, and by how many cm³?`,
      answerLines: 3,
      answer: `${bigger} by ${fmtNum(diff)} cm³`,
      workingSteps: [
        `Triangular prism: Base Area = ½ × ${b} × ${h} = ${triBA} cm²; V = ${triBA} × ${triLen} = ${fmtNum(triVol)} cm³.`,
        `Rectangular prism: V = ${rl} × ${rw} × ${rh} = ${fmtNum(rectVol)} cm³.`,
        `Difference = ${fmtNum(Math.max(triVol, rectVol))} − ${fmtNum(Math.min(triVol, rectVol))} = ${fmtNum(diff)} cm³ (${bigger} is larger).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreTriPrismGivenBaseAreaLitres(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const baseArea = rng.pick([50, 60, 75, 80, 100, 120, 125, 150] as const);
  const length = rng.pick([20, 25, 30, 40, 50] as const);
  const vol = prismVolumeFromBaseArea(baseArea, length);
  const litresStr = cm3ToLitresExact(vol);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-tri-bal:${baseArea}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A triangular-prism planter trough at a school in ${island.display} has a cross-sectional base area of ${baseArea} cm² and a length of ${length} cm. Find its volume in cm³ and capacity in litres (L).`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseAreaLabel: `Base Area = ${baseArea} cm²`,
        lengthLabel: `${length} cm`,
        shadeBase: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} cm³ (${litresStr} L)`,
        alt: `Triangular prism planter trough with base area ${baseArea} cm² and length ${length} cm.`,
      },
      answerLines: 2,
      answer: `${fmtNum(vol)} cm³ (${litresStr} L)`,
      workingSteps: [
        `Volume = Base Area × Length = ${baseArea} × ${length} = ${fmtNum(vol)} cm³.`,
        `Convert to litres: ${fmtNum(vol)} ÷ 1,000 = ${litresStr} L.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRoofPrismMetres(qNum: number, rng: Rng): BuiltQuestion {
  const { b, h, baseArea } = pickEvenProductBH(rng, [4, 6, 8, 10], [2, 3, 4, 5]);
  const length = rng.int(8, 15);
  const vol = triangularPrismVolume(b, h, length);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-roof-m:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `The triangular-prism roof space of a boat shed in ${island.display} has a triangular gable with base ${b} m and height ${h} m, extending ${length} m in length. Calculate the volume of the roof space in m³.`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} m`,
        heightLabel: `${h} m`,
        lengthLabel: `${length} m`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `V = ${fmtNum(vol)} m³`,
        alt: `Triangular roof prism with base ${b} m, height ${h} m, and length ${length} m.`,
      },
      answerLines: 3,
      answer: `${fmtNum(vol)} m³`,
      workingSteps: [
        `Triangular base area = ½ × ${b} × ${h} = ${baseArea} m².`,
        `Volume = ${baseArea} × ${length} = ${fmtNum(vol)} m³.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeTriPrismMissingLength(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const { b, h, baseArea } = pickEvenProductBH(
    rng,
    [6, 8, 10, 12],
    [4, 5, 6, 7, 8],
  );
  const length = rng.int(7, 18);
  const vol = triangularPrismVolume(b, h, length);

  return {
    signature: `chal-tri-miss-l:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `The triangular prism below has a total volume of ${fmtNum(vol)} cm³. Its triangular base has base ${b} cm and height ${h} cm. Calculate the missing length (?).`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} cm`,
        heightLabel: `${h} cm`,
        lengthLabel: '? cm',
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `Length = ${length} cm`,
        alt: `Triangular prism with base ${b} cm, triangle height ${h} cm, unknown length, and volume ${fmtNum(vol)} cm³.`,
      },
      answerLines: 3,
      answer: `${length} cm`,
      workingSteps: [
        `Triangular base area = ½ × ${b} × ${h} = ${baseArea} cm².`,
        `Length = Volume ÷ Base Area = ${fmtNum(vol)} ÷ ${baseArea} = ${length} cm.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeTriPrismMissingTriHeight(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Keep b even so h can be any clean integer while (b * h) is always even
  const b = rng.pick([6, 8, 10, 12, 14] as const);
  const h = rng.int(4, 11);
  const length = rng.int(6, 15);
  const baseArea = triangularBaseArea(b, h);
  const vol = triangularPrismVolume(b, h, length);

  return {
    signature: `chal-tri-miss-h:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A triangular prism has volume ${fmtNum(vol)} cm³, base ${b} cm, and length ${length} cm. Find (a) its triangular base area, and (b) the missing triangle altitude (?).`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} cm`,
        heightLabel: '? cm',
        lengthLabel: `${length} cm`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `h = ${h} cm`,
        alt: `Triangular prism with base ${b} cm, unknown triangle altitude, length ${length} cm, and volume ${fmtNum(vol)} cm³.`,
      },
      answerLines: 3,
      answer: `(a) ${baseArea} cm²; (b) ${h} cm`,
      workingSteps: [
        `Base Area = Volume ÷ Length = ${fmtNum(vol)} ÷ ${length} = ${baseArea} cm².`,
        `Since ½ × ${b} × h = ${baseArea}, ${b / 2} × h = ${baseArea} → h = ${baseArea} ÷ ${b / 2} = ${h} cm.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeRectPrismWaterDepth(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const base = rng.pick([25, 30, 40, 50] as const);
  const depth = rng.pick([10, 20, 25] as const);
  const baseArea = base * depth;
  const waterHeight = rng.int(6, 16);
  const tankHeight = waterHeight + rng.int(4, 10);
  const waterCm3 = baseArea * waterHeight;
  const fullCm3 = baseArea * tankHeight;
  const remainingCm3 = fullCm3 - waterCm3;
  const waterL = cm3ToLitresExact(waterCm3);
  const remainingL = cm3ToLitresExact(remainingCm3);

  return {
    signature: `chal-water-depth:${base}:${depth}:${waterHeight}:${tankHeight}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A rectangular fish tank in ${island.display} measures ${base} cm × ${depth} cm × ${tankHeight} cm. When ${waterL} L of seawater is poured into the empty tank, find (a) the water depth in cm, and (b) how many more litres are needed to fill it to the brim.`,
      visual: {
        type: 'prism-3d',
        shape: 'rectangular-prism',
        baseLabel: `${base} cm`,
        lengthLabel: `${depth} cm`,
        heightLabel: `${tankHeight} cm`,
        shadeBase: true,
        answerVolumeLabel: `Depth = ${waterHeight} cm`,
        alt: `Rectangular fish tank measuring ${base} cm by ${depth} cm by ${tankHeight} cm.`,
      },
      answerLines: 3,
      answer: `(a) ${waterHeight} cm; (b) ${remainingL} L`,
      workingSteps: [
        `Base area = ${base} × ${depth} = ${fmtNum(baseArea)} cm²; ${waterL} L = ${fmtNum(waterCm3)} cm³.`,
        `Water depth = ${fmtNum(waterCm3)} ÷ ${fmtNum(baseArea)} = ${waterHeight} cm.`,
        `Empty height = ${tankHeight} − ${waterHeight} = ${tankHeight - waterHeight} cm → ${fmtNum(remainingCm3)} cm³ = ${remainingL} L needed.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeCapacityFillBottles(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const bottleMl = rng.pick([250, 500] as const);
  // Ensure triangular prism volume is an exact multiple of bottleMl
  const b = rng.pick([10, 20] as const);
  const h = rng.pick([10, 15, 20] as const);
  const baseArea = triangularBaseArea(b, h); // 50, 75, 100, 150, 200
  const length = rng.pick([20, 30, 40, 50] as const);
  const vol = baseArea * length;
  // Make sure vol % bottleMl === 0; if not, adjust length cleanly
  const adjustedLength = vol % bottleMl === 0 ? length : 40;
  const finalVol = baseArea * adjustedLength;
  const bottles = finalVol / bottleMl;
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `chal-bottles:${b}:${h}:${adjustedLength}:${bottleMl}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `${student} fills a triangular-prism juice dispenser (base ${b} cm, altitude ${h} cm, length ${adjustedLength} cm) completely with mango juice. How many ${bottleMl} ml bottles can be completely filled from this dispenser?`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${b} cm`,
        heightLabel: `${h} cm`,
        lengthLabel: `${adjustedLength} cm`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `${bottles} bottles`,
        alt: `Triangular prism dispenser with base ${b} cm, altitude ${h} cm, and length ${adjustedLength} cm.`,
      },
      answerLines: 3,
      answer: `${bottles} bottles (${fmtNum(finalVol)} ml total)`,
      workingSteps: [
        `Base area = ½ × ${b} × ${h} = ${baseArea} cm².`,
        `Volume = ${baseArea} × ${adjustedLength} = ${fmtNum(finalVol)} cm³ = ${fmtNum(finalVol)} ml.`,
        `Number of ${bottleMl} ml bottles = ${fmtNum(finalVol)} ÷ ${bottleMl} = ${bottles} bottles.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMissingBaseAreaFromLitres(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const baseArea = rng.pick([150, 200, 250, 300, 350, 400, 450] as const);
  const height = rng.pick([12, 16, 20, 24, 30] as const);
  const vol = prismVolumeFromBaseArea(baseArea, height);
  const litresStr = cm3ToLitresExact(vol);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `chal-miss-ba-l:${baseArea}:${height}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `A rectangular ice-box cooler on a dhoni in ${island.display} holds exactly ${litresStr} L of water and has an internal height of ${height} cm. Find the area of its shaded rectangular base in cm².`,
      visual: {
        type: 'prism-3d',
        shape: 'rectangular-prism',
        baseAreaLabel: 'Base Area = ? cm²',
        heightLabel: `${height} cm`,
        shadeBase: true,
        answerVolumeLabel: `Base Area = ${baseArea} cm²`,
        alt: `Rectangular prism cooler of capacity ${litresStr} L, height ${height} cm, and unknown base area.`,
      },
      answerLines: 3,
      answer: `${baseArea} cm²`,
      workingSteps: [
        `Convert litres to cm³: ${litresStr} L × 1,000 = ${fmtNum(vol)} cm³.`,
        `Base Area = Volume ÷ Height = ${fmtNum(vol)} ÷ ${height} = ${baseArea} cm².`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeExplainHalfRelationship(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const { b, h, baseArea: triBA } = pickEvenProductBH(
    rng,
    [6, 8, 10, 12],
    [4, 5, 6, 8],
  );
  const length = rng.int(8, 16);
  const rectVol = rectangularPrismVolume(b, h, length);
  const triVol = triangularPrismVolume(b, h, length);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `chal-half-rel:${b}:${h}:${length}`,
    question: {
      id: `mgm626-q${qNum}`,
      number: qNum,
      prompt: `${student} compares a rectangular prism and a triangular prism that both have base ${b} cm, height ${h} cm, and length ${length} cm. Calculate both volumes and explain why the triangular prism always has exactly half the volume of the rectangular prism.`,
      answerLines: 3,
      answer: `Rectangular prism = ${fmtNum(rectVol)} cm³; Triangular prism = ${fmtNum(triVol)} cm³ (half, because a triangle's base area ½ × b × h is half of the rectangle's base area b × h)`,
      workingSteps: [
        `Rectangular prism: Base Area = ${b} × ${h} = ${b * h} cm²; V = ${b * h} × ${length} = ${fmtNum(rectVol)} cm³.`,
        `Triangular prism: Base Area = ½ × ${b} × ${h} = ${triBA} cm²; V = ${triBA} × ${length} = ${fmtNum(triVol)} cm³.`,
        `Since both prisms share the same length (${length} cm) and the triangular base is half the rectangular base, its volume is exactly half (${fmtNum(triVol)} = ½ × ${fmtNum(rectVol)}).`,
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
    buildSupportTriPrismGivenBaseArea,
    buildSupportRectPrismGivenBaseArea,
    buildSupportUnitCubesHalfTriangular,
    buildSupportSimpleTriPrismFromBH,
    buildSupportRectPrismThreeDims,
    buildSupportCapacityCm3MlL,
  ],
  core: [
    buildCoreTriPrismFullCalc,
    buildCoreRectPrismCapacityLitres,
    buildCoreTriPrismCapacityMl,
    buildCoreCompareTriAndRectPrisms,
    buildCoreTriPrismGivenBaseAreaLitres,
    buildCoreRoofPrismMetres,
  ],
  challenge: [
    buildChallengeTriPrismMissingLength,
    buildChallengeTriPrismMissingTriHeight,
    buildChallengeRectPrismWaterDepth,
    buildChallengeCapacityFillBottles,
    buildChallengeMissingBaseAreaFromLitres,
    buildChallengeExplainHalfRelationship,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Find the volume of each triangular or rectangular prism using V = Base Area × Length/Height. Remember: 1 cm³ = 1 ml and 1,000 cm³ = 1 L.',
  core:
    'Calculate the base area first (triangle = ½ × b × h, rectangle = l × w), then multiply by the prism length or height. Show all cm³ ↔ ml ↔ L conversion steps clearly.',
  challenge:
    'Solve each prism volume and capacity problem, including missing dimensions, water depths, and capacity comparisons. Show your formula and division steps clearly.',
};

export const mgm626Generator: GeneratorModule = {
  outcomeCode: 'MGM626',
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
        'Explain why the formula V = Base Area × Length works for BOTH triangular prisms and rectangular prisms.',
        'Why must you use the perpendicular altitude (marked with a right angle) rather than a slanted edge when finding a triangular prism’s base area?',
        'How does knowing 1 cm³ = 1 ml help you find the capacity of a rectangular aquarium in litres?',
      ],
    };
  },
};
