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
 * MGM422 (Grade 4 — Measurement and Geometry — Measurement (M)):
 * "Connect decimal representations to the metric system."
 *
 * Covers NIE indicators MGM422.a–d:
 * - Expressing measurements using decimal notation (150 cm = 1.50 m, 165 cm = 1.65 m)
 * - Recording measurements using compound metric units (1 km 200 m = 1.2 km)
 * - Capacity & mass equivalences (375 ml = 0.375 L, g <-> kg)
 * - Strict integer-scaled arithmetic for zero floating-point drift.
 */

/**
 * Formats an integer value scaled by 10^(-scaleDigits) as an exact decimal string
 * using pure integer division/modulo (zero floating-point drift).
 */
export function formatScaledDecimal(
  intValue: number,
  scaleDigits: 2 | 3,
  trimTrailingZeros = true,
): string {
  const factor = scaleDigits === 2 ? 100 : 1000;
  const whole = Math.floor(intValue / factor);
  const rem = intValue % factor;
  let frac = String(rem).padStart(scaleDigits, '0');
  if (trimTrailingZeros) {
    frac = frac.replace(/0+$/, '');
  }
  return frac.length > 0 ? `${whole}.${frac}` : `${whole}`;
}

export function cmToMetresDecimal(cm: number, keepTwoDp = false): string {
  return formatScaledDecimal(cm, 2, !keepTwoDp);
}

export function mToKmDecimal(metres: number): string {
  return formatScaledDecimal(metres, 3, true);
}

export function mlToLitresDecimal(ml: number): string {
  return formatScaledDecimal(ml, 3, true);
}

export function gToKgDecimal(grams: number): string {
  return formatScaledDecimal(grams, 3, true);
}

function formatWhole(n: number): string {
  return n.toLocaleString('en-US');
}

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  usedCm: Set<number>;
  usedMetres: Set<number>;
  usedMl: Set<number>;
  usedGrams: Set<number>;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    usedCm: new Set<number>(),
    usedMetres: new Set<number>(),
    usedMl: new Set<number>(),
    usedGrams: new Set<number>(),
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

function pickUnused(pool: readonly number[], used: Set<number>, rng: Rng): number {
  const fresh = pool.filter((v) => !used.has(v));
  const choice = fresh.length > 0 ? rng.pick(fresh) : rng.pick(pool);
  used.add(choice);
  return choice;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

const SUPPORT_CM_POOL = [
  110, 120, 130, 140, 150, 160, 170, 180, 190, 210, 230, 250, 270, 320, 350,
  410, 460,
] as const;

const SUPPORT_KM_M_POOL = [
  1100, 1200, 1300, 1400, 1500, 1600, 1800, 2100, 2200, 2500, 2700, 3200, 3400,
  3600, 4500,
] as const;

const SUPPORT_ML_POOL = [
  200, 300, 400, 500, 600, 700, 800, 900, 1200, 1500, 1800, 2400, 2500,
] as const;

const SUPPORT_G_POOL = [
  500, 1200, 1500, 1800, 2100, 2500, 2800, 3200, 3500, 4100, 4600,
] as const;

function buildSupportCmToM(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const cm = pickUnused(SUPPORT_CM_POOL, state.usedCm, rng);
  const mTrim = cmToMetresDecimal(cm, false);
  const mTwoDp = cmToMetresDecimal(cm, true);
  const wholeM = Math.floor(cm / 100);
  const remCm = cm % 100;

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `Write ${cm} cm in metres using decimal notation. (Hint: 100 cm = 1 m)`,
    answerLines: 2,
    answer: `${mTrim} m (or ${mTwoDp} m)`,
    workingSteps: [
      `100 cm = 1 m, so divide centimetres by 100.`,
      `${cm} cm = ${wholeM} m ${remCm} cm = ${mTwoDp} m = ${mTrim} m.`,
    ],
    marks: 1,
  };
}

function buildSupportMToCm(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const cm = pickUnused(SUPPORT_CM_POOL, state.usedCm, rng);
  const mTrim = cmToMetresDecimal(cm, false);
  const student = nextStudent(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student} measured a classroom ribbon as ${mTrim} m long. Convert ${mTrim} m into centimetres (cm).`,
    answerLines: 2,
    answer: `${cm} cm`,
    workingSteps: [
      `1 m = 100 cm, so multiply metres by 100.`,
      `${mTrim} m × 100 = ${cm} cm.`,
    ],
    marks: 1,
  };
}

function buildSupportCompoundKmToDecimal(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const totalM = pickUnused(SUPPORT_KM_M_POOL, state.usedMetres, rng);
  const kmPart = Math.floor(totalM / 1000);
  const mPart = totalM % 1000;
  const kmDec = mToKmDecimal(totalM);
  const island = nextIsland(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `The main road across ${island.display} is ${kmPart} km ${mPart} m long. Write this distance as a decimal in kilometres (km).`,
    answerLines: 2,
    answer: `${kmDec} km`,
    workingSteps: [
      `1,000 m = 1 km, so ${mPart} m = ${formatScaledDecimal(mPart, 3, true)} km.`,
      `${kmPart} km + ${formatScaledDecimal(mPart, 3, true)} km = ${kmDec} km.`,
    ],
    marks: 1,
  };
}

function buildSupportMlToL(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const ml = pickUnused(SUPPORT_ML_POOL, state.usedMl, rng);
  const litres = mlToLitresDecimal(ml);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `A water bottle holds ${formatWhole(ml)} ml of water. Express this capacity in litres (L) using a decimal. (1,000 ml = 1 L)`,
    answerLines: 2,
    answer: `${litres} L`,
    workingSteps: [
      `1,000 ml = 1 L, so divide millilitres by 1,000.`,
      `${formatWhole(ml)} ml = ${litres} L.`,
    ],
    marks: 1,
  };
}

function buildSupportGToKg(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = pickUnused(SUPPORT_G_POOL, state.usedGrams, rng);
  const kg = gToKgDecimal(g);
  const student = nextStudent(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student}'s school bag has a mass of ${formatWhole(g)} g. Write this mass in kilograms (kg) as a decimal. (1,000 g = 1 kg)`,
    answerLines: 2,
    answer: `${kg} kg`,
    workingSteps: [
      `1,000 g = 1 kg, so divide grams by 1,000.`,
      `${formatWhole(g)} g = ${kg} kg.`,
    ],
    marks: 1,
  };
}

function buildSupportDecimalToCompound(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const totalM = pickUnused(SUPPORT_KM_M_POOL, state.usedMetres, rng);
  const kmPart = Math.floor(totalM / 1000);
  const mPart = totalM % 1000;
  const kmDec = mToKmDecimal(totalM);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `Write ${kmDec} km using a combination of kilometres and metres (km and m).`,
    answerLines: 2,
    answer: `${kmPart} km ${mPart} m`,
    workingSteps: [
      `The whole number ${kmPart} represents ${kmPart} km.`,
      `The decimal part 0.${String(mPart).padStart(3, '0').replace(/0+$/, '')} km = ${mPart} m, giving ${kmPart} km ${mPart} m.`,
    ],
    marks: 1,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

const CORE_CM_POOL = [
  125, 138, 145, 152, 165, 174, 185, 205, 208, 236, 249, 275, 304, 318, 362,
  409, 455,
] as const;

const CORE_ML_POOL = [
  125, 250, 375, 450, 625, 750, 825, 1125, 1250, 1375, 1650, 1875, 2050, 2350,
  2750,
] as const;

const CORE_KM_M_POOL = [
  1150, 1200, 1350, 1420, 1650, 1750, 2050, 2250, 2480, 2850, 3125, 3450, 3750,
  4250,
] as const;

const CORE_G_POOL = [
  450, 625, 750, 1150, 1250, 1375, 1650, 1850, 2050, 2350, 2750, 3125, 3450,
  4250,
] as const;

function buildCoreCmToMExact(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const cm = pickUnused(CORE_CM_POOL, state.usedCm, rng);
  const mDec = cmToMetresDecimal(cm, true);
  const wholeM = Math.floor(cm / 100);
  const remCm = cm % 100;
  const student = nextStudent(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student} is ${cm} cm tall. Express ${student}'s height in metres (m) using decimal notation, and also write it in metres and centimetres.`,
    answerLines: 2,
    answer: `${mDec} m (${wholeM} m ${remCm} cm)`,
    workingSteps: [
      `Split ${cm} cm into hundreds and ones: ${wholeM * 100} cm + ${remCm} cm = ${wholeM} m ${remCm} cm.`,
      `Since 100 cm = 1 m, ${cm} cm = ${mDec} m.`,
    ],
    marks: 2,
  };
}

function buildCoreMlToL(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const ml = pickUnused(CORE_ML_POOL, state.usedMl, rng);
  const litres = mlToLitresDecimal(ml);
  const student = nextStudent(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student} poured ${formatWhole(ml)} ml of mango juice into a jug. Write this capacity in litres (L) as a decimal.`,
    answerLines: 2,
    answer: `${litres} L`,
    workingSteps: [
      `1,000 ml = 1 L, so divide ${formatWhole(ml)} by 1,000.`,
      `${formatWhole(ml)} ml = ${litres} L.`,
    ],
    marks: 2,
  };
}

function buildCoreCompoundToDecimal(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;

  if (variant === 0) {
    const totalM = pickUnused(CORE_KM_M_POOL, state.usedMetres, rng);
    const km = Math.floor(totalM / 1000);
    const m = totalM % 1000;
    const dec = mToKmDecimal(totalM);
    const island = nextIsland(state);

    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `The harbour-to-school walking path on ${island.display} measures ${km} km ${m} m. Write this distance as a decimal in km and as a total in metres.`,
      answerLines: 2,
      answer: `${dec} km (${formatWhole(totalM)} m)`,
      workingSteps: [
        `${km} km = ${formatWhole(km * 1000)} m, so total metres = ${formatWhole(km * 1000)} + ${m} = ${formatWhole(totalM)} m.`,
        `Divide by 1,000 to express in kilometres: ${dec} km.`,
      ],
      marks: 2,
    };
  }

  if (variant === 1) {
    const totalG = pickUnused(CORE_G_POOL, state.usedGrams, rng);
    const kg = Math.floor(totalG / 1000);
    const g = totalG % 1000;
    const dec = gToKgDecimal(totalG);
    const island = nextIsland(state);

    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `At the ${island.display} fish market, a skipjack tuna weighs ${kg} kg ${g} g. Express its mass as a decimal in kilograms (kg).`,
      answerLines: 2,
      answer: `${dec} kg`,
      workingSteps: [
        `${kg} kg ${g} g = ${formatWhole(totalG)} g.`,
        `Since 1,000 g = 1 kg, ${formatWhole(totalG)} g = ${dec} kg.`,
      ],
      marks: 2,
    };
  }

  const totalMl = pickUnused(
    CORE_ML_POOL.filter((v) => v > 1000),
    state.usedMl,
    rng,
  );
  const lPart = Math.floor(totalMl / 1000);
  const mlPart = totalMl % 1000;
  const dec = mlToLitresDecimal(totalMl);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `A kurumba drink dispenser holds ${lPart} L ${mlPart} ml. Write this capacity as a decimal in litres (L) and in millilitres (ml).`,
    answerLines: 2,
    answer: `${dec} L (${formatWhole(totalMl)} ml)`,
    workingSteps: [
      `${lPart} L = ${formatWhole(lPart * 1000)} ml, so total = ${formatWhole(totalMl)} ml.`,
      `Divide by 1,000: ${dec} L.`,
    ],
    marks: 2,
  };
}

function buildCoreDecimalToWhole(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;

  if (variant === 0) {
    const cm = pickUnused(CORE_CM_POOL, state.usedCm, rng);
    const mDec = cmToMetresDecimal(cm, true);
    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `Convert ${mDec} m into centimetres (cm).`,
      answerLines: 2,
      answer: `${cm} cm`,
      workingSteps: [
        `1 m = 100 cm, so multiply by 100.`,
        `${mDec} m × 100 = ${cm} cm.`,
      ],
      marks: 1,
    };
  }

  if (variant === 1) {
    const ml = pickUnused(CORE_ML_POOL, state.usedMl, rng);
    const lDec = mlToLitresDecimal(ml);
    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `Convert ${lDec} L into millilitres (ml).`,
      answerLines: 2,
      answer: `${formatWhole(ml)} ml`,
      workingSteps: [
        `1 L = 1,000 ml, so multiply by 1,000.`,
        `${lDec} L × 1,000 = ${formatWhole(ml)} ml.`,
      ],
      marks: 1,
    };
  }

  const g = pickUnused(CORE_G_POOL, state.usedGrams, rng);
  const kgDec = gToKgDecimal(g);
  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `Convert ${kgDec} kg into grams (g).`,
    answerLines: 2,
    answer: `${formatWhole(g)} g`,
    workingSteps: [
      `1 kg = 1,000 g, so multiply by 1,000.`,
      `${kgDec} kg × 1,000 = ${formatWhole(g)} g.`,
    ],
    marks: 1,
  };
}

function buildCoreDecimalToCompound(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const totalM = pickUnused(CORE_KM_M_POOL, state.usedMetres, rng);
  const km = Math.floor(totalM / 1000);
  const m = totalM % 1000;
  const dec = mToKmDecimal(totalM);
  const island = nextIsland(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `A cycling path on ${island.display} is ${dec} km long. Write this distance using kilometres and metres (km and m).`,
    answerLines: 2,
    answer: `${km} km ${m} m`,
    workingSteps: [
      `${dec} km = ${formatWhole(totalM)} m (multiply by 1,000).`,
      `${formatWhole(totalM)} m = ${km} km ${m} m.`,
    ],
    marks: 2,
  };
}

function buildCoreEquivalencePair(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const g = pickUnused(CORE_G_POOL, state.usedGrams, rng);
  const kgDec = gToKgDecimal(g);
  const kgPart = Math.floor(g / 1000);
  const gPart = g % 1000;
  const student = nextStudent(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student} weighed a parcel of school books as ${formatWhole(g)} g. Write the same mass in (a) kilograms as a decimal, and (b) kilograms and grams.`,
    answerLines: 2,
    answer: `(a) ${kgDec} kg; (b) ${kgPart} kg ${gPart} g`,
    workingSteps: [
      `Divide ${formatWhole(g)} g by 1,000 to get ${kgDec} kg.`,
      `Separate the thousands and remainder: ${kgPart} kg ${gPart} g.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

const CHALLENGE_ZERO_PLACEHOLDER_POOL = [
  { kind: 'km', total: 2045, big: 'km', small: 'm' },
  { kind: 'km', total: 3008, big: 'km', small: 'm' },
  { kind: 'km', total: 1075, big: 'km', small: 'm' },
  { kind: 'km', total: 4050, big: 'km', small: 'm' },
  { kind: 'L', total: 2060, big: 'L', small: 'ml' },
  { kind: 'L', total: 1025, big: 'L', small: 'ml' },
  { kind: 'L', total: 3005, big: 'L', small: 'ml' },
  { kind: 'kg', total: 2080, big: 'kg', small: 'g' },
  { kind: 'kg', total: 4009, big: 'kg', small: 'g' },
  { kind: 'kg', total: 1035, big: 'kg', small: 'g' },
] as const;

function buildChallengeZeroPlaceholder(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const item =
    CHALLENGE_ZERO_PLACEHOLDER_POOL[
      (state.variantCounter + rng.int(0, CHALLENGE_ZERO_PLACEHOLDER_POOL.length - 1)) %
        CHALLENGE_ZERO_PLACEHOLDER_POOL.length
    ];
  state.variantCounter += 1;

  const bigPart = Math.floor(item.total / 1000);
  const smallPart = item.total % 1000;
  const dec = formatScaledDecimal(item.total, 3, true);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `Write ${bigPart} ${item.big} ${smallPart} ${item.small} as a decimal in ${item.big}. Watch your zero placeholders carefully!`,
    answerLines: 2,
    answer: `${dec} ${item.big}`,
    workingSteps: [
      `Convert to ${item.small}: ${bigPart} × 1,000 + ${smallPart} = ${formatWhole(item.total)} ${item.small}.`,
      `Write ${smallPart} as 3 decimal places (${String(smallPart).padStart(3, '0')}) after the decimal point: ${dec} ${item.big}.`,
    ],
    marks: 2,
  };
}

function buildChallengeOrderMixedUnits(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;
  const ascending = qNum % 2 === 1;
  const dirLabel = ascending ? 'smallest to largest' : 'largest to smallest';

  if (variant === 0) {
    const base = rng.pick([100, 200, 300]);
    const offsets = rng.uniqueInts(4, 5, 92);
    const values = offsets.map((o) => base + o);
    const labels = [
      `${cmToMetresDecimal(values[0], true)} m`,
      `${values[1]} cm`,
      `${Math.floor(values[2] / 100)} m ${values[2] % 100} cm`,
      `${cmToMetresDecimal(values[3], false)} m`,
    ];
    const items = values.map((cm, idx) => ({ cm, label: labels[idx] }));
    const presented = rng.shuffle(items);
    const sorted = [...items].sort((a, b) =>
      ascending ? a.cm - b.cm : b.cm - a.cm,
    );

    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `Order these lengths from ${dirLabel}: ${presented.map((x) => x.label).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map((x) => x.label).join(', '),
      workingSteps: [
        `Convert all lengths to centimetres: ${presented.map((x) => `${x.label} = ${x.cm} cm`).join('; ')}.`,
        `Order ${dirLabel}: ${sorted.map((x) => x.label).join(' ' + (ascending ? '<' : '>') + ' ')}.`,
      ],
      marks: 2,
    };
  }

  if (variant === 1) {
    const base = rng.pick([1000, 2000]);
    const offsets = rng.uniqueInts(4, 2, 19).map((k) => k * 50);
    const values = offsets.map((o) => base + o);
    const labels = [
      `${mlToLitresDecimal(values[0])} L`,
      `${formatWhole(values[1])} ml`,
      `${Math.floor(values[2] / 1000)} L ${values[2] % 1000} ml`,
      `${mlToLitresDecimal(values[3])} L`,
    ];
    const items = values.map((ml, idx) => ({ ml, label: labels[idx] }));
    const presented = rng.shuffle(items);
    const sorted = [...items].sort((a, b) =>
      ascending ? a.ml - b.ml : b.ml - a.ml,
    );

    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `Arrange these capacities from ${dirLabel}: ${presented.map((x) => x.label).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map((x) => x.label).join(', '),
      workingSteps: [
        `Convert all capacities to ml: ${presented.map((x) => `${x.label} = ${formatWhole(x.ml)} ml`).join('; ')}.`,
        `Order ${dirLabel}: ${sorted.map((x) => x.label).join(' ' + (ascending ? '<' : '>') + ' ')}.`,
      ],
      marks: 2,
    };
  }

  const base = rng.pick([1000, 2000, 3000]);
  const offsets = rng.uniqueInts(4, 2, 18).map((k) => k * 50);
  const values = offsets.map((o) => base + o);
  const labels = [
    `${gToKgDecimal(values[0])} kg`,
    `${formatWhole(values[1])} g`,
    `${Math.floor(values[2] / 1000)} kg ${values[2] % 1000} g`,
    `${gToKgDecimal(values[3])} kg`,
  ];
  const items = values.map((g, idx) => ({ g, label: labels[idx] }));
  const presented = rng.shuffle(items);
  const sorted = [...items].sort((a, b) =>
    ascending ? a.g - b.g : b.g - a.g,
  );

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `Order these masses from ${dirLabel}: ${presented.map((x) => x.label).join(', ')}.`,
    answerLines: 2,
    answer: sorted.map((x) => x.label).join(', '),
    workingSteps: [
      `Convert all masses to grams: ${presented.map((x) => `${x.label} = ${formatWhole(x.g)} g`).join('; ')}.`,
      `Order ${dirLabel}: ${sorted.map((x) => x.label).join(' ' + (ascending ? '<' : '>') + ' ')}.`,
    ],
    marks: 2,
  };
}

function buildChallengeMixedUnitAddSub(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 3;
  state.variantCounter += 1;
  const student = nextStudent(state);
  const island = nextIsland(state);

  if (variant === 0) {
    const aM = rng.pick([1250, 1450, 1750, 2150, 2350, 2650]);
    const bM = rng.pick([450, 650, 750, 850, 950]);
    const totalM = aM + bM;
    const aKm = mToKmDecimal(aM);
    const totalKm = mToKmDecimal(totalM);

    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `On ${island.display}, ${student} cycled ${aKm} km in the morning and ${bM} m in the afternoon. What total distance did ${student} cycle in kilometres (as a decimal)?`,
      answerLines: 3,
      answer: `${totalKm} km`,
      workingSteps: [
        `Convert ${aKm} km to metres: ${formatWhole(aM)} m.`,
        `Add the distances: ${formatWhole(aM)} m + ${bM} m = ${formatWhole(totalM)} m.`,
        `Convert back to kilometres: ${formatWhole(totalM)} m = ${totalKm} km.`,
      ],
      marks: 3,
    };
  }

  if (variant === 1) {
    const startMl = rng.pick([2000, 2500, 3000, 3500]);
    const usedMl = rng.pick([375, 625, 750, 850, 1125, 1350]);
    const remMl = startMl - usedMl;
    const startL = mlToLitresDecimal(startMl);
    const remL = mlToLitresDecimal(remMl);

    return {
      id: `mgm422-q${qNum}`,
      number: qNum,
      prompt: `A classroom water cooler starts with ${startL} L of water. During break time, students drink ${formatWhole(usedMl)} ml. How many litres (as a decimal) remain?`,
      answerLines: 3,
      answer: `${remL} L`,
      workingSteps: [
        `Convert ${startL} L to millilitres: ${formatWhole(startMl)} ml.`,
        `Subtract: ${formatWhole(startMl)} ml − ${formatWhole(usedMl)} ml = ${formatWhole(remMl)} ml.`,
        `Convert back to litres: ${formatWhole(remMl)} ml = ${remL} L.`,
      ],
      marks: 3,
    };
  }

  const aCm = rng.pick([185, 225, 245, 275, 315]);
  const bCm = rng.pick([65, 85, 95, 125, 145]);
  const totalCm = aCm + bCm;
  const aM = cmToMetresDecimal(aCm, true);
  const totalM = cmToMetresDecimal(totalCm, true);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student} joins a ${aM} m length of rope to a ${bCm} cm length of rope for a school sports day on ${island.display}. Find the total length in metres as a decimal.`,
    answerLines: 3,
    answer: `${totalM} m`,
    workingSteps: [
      `Convert ${aM} m to centimetres: ${aCm} cm.`,
      `Add: ${aCm} cm + ${bCm} cm = ${totalCm} cm.`,
      `Convert to metres: ${totalCm} cm = ${totalM} m.`,
    ],
    marks: 3,
  };
}

function buildChallengeCompareDifference(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const s1 = nextStudent(state);
  const s2 = nextStudent(state);
  const aG = rng.pick([1450, 1650, 1850, 2150, 2350, 2750]);
  const diff = rng.pick([125, 175, 225, 275, 350]);
  const bG = aG - diff;
  const aKg = gToKgDecimal(aG);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${s1} caught a fish with a mass of ${aKg} kg. ${s2} caught a fish with a mass of ${formatWhole(bG)} g. Whose fish is heavier, and by how many grams?`,
    answerLines: 3,
    answer: `${s1}'s fish is heavier by ${diff} g (${gToKgDecimal(diff)} kg)`,
    workingSteps: [
      `Convert ${aKg} kg to grams: ${formatWhole(aG)} g.`,
      `Compare: ${formatWhole(aG)} g > ${formatWhole(bG)} g, so ${s1}'s fish is heavier.`,
      `Difference: ${formatWhole(aG)} g − ${formatWhole(bG)} g = ${diff} g (${gToKgDecimal(diff)} kg).`,
    ],
    marks: 3,
  };
}

function buildChallengeThreeWayTable(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const cm = pickUnused(CORE_CM_POOL, state.usedCm, rng);
  const ml = pickUnused(CORE_ML_POOL, state.usedMl, rng);
  const mWhole = Math.floor(cm / 100);
  const cmRem = cm % 100;
  const lWhole = Math.floor(ml / 1000);
  const mlRem = ml % 1000;

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `Write each measurement in BOTH decimal form and compound-unit form: (a) ${cm} cm in m, and (b) ${formatWhole(ml)} ml in L.`,
    answerLines: 3,
    answer: `(a) ${cmToMetresDecimal(cm, true)} m = ${mWhole} m ${cmRem} cm; (b) ${mlToLitresDecimal(ml)} L = ${lWhole} L ${mlRem} ml`,
    workingSteps: [
      `(a) ${cm} cm ÷ 100 = ${cmToMetresDecimal(cm, true)} m = ${mWhole} m ${cmRem} cm.`,
      `(b) ${formatWhole(ml)} ml ÷ 1,000 = ${mlToLitresDecimal(ml)} L = ${lWhole} L ${mlRem} ml.`,
    ],
    marks: 2,
  };
}

function buildChallengeBottleFill(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const cupMl = rng.pick([250, 350, 375, 450]);
  const count = rng.pick([3, 4, 5]);
  const totalMl = cupMl * count;
  const totalL = mlToLitresDecimal(totalMl);
  const student = nextStudent(state);

  return {
    id: `mgm422-q${qNum}`,
    number: qNum,
    prompt: `${student} fills ${count} reusable bottles, each holding ${cupMl} ml of water, for an island clean-up day. What is the total volume of water in litres (as a decimal)?`,
    answerLines: 3,
    answer: `${totalL} L`,
    workingSteps: [
      `Multiply to find total millilitres: ${count} × ${cupMl} ml = ${formatWhole(totalMl)} ml.`,
      `Divide by 1,000 to convert to litres: ${formatWhole(totalMl)} ml = ${totalL} L.`,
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
    buildSupportCmToM,
    buildSupportCompoundKmToDecimal,
    buildSupportMlToL,
    buildSupportMToCm,
    buildSupportGToKg,
    buildSupportDecimalToCompound,
  ],
  core: [
    buildCoreCmToMExact,
    buildCoreMlToL,
    buildCoreCompoundToDecimal,
    buildCoreDecimalToWhole,
    buildCoreDecimalToCompound,
    buildCoreEquivalencePair,
  ],
  challenge: [
    buildChallengeZeroPlaceholder,
    buildChallengeOrderMixedUnits,
    buildChallengeMixedUnitAddSub,
    buildChallengeCompareDifference,
    buildChallengeThreeWayTable,
    buildChallengeBottleFill,
  ],
};

export const mgm422Generator: GeneratorModule = {
  outcomeCode: 'MGM422',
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
        'Convert between metric units using 100 cm = 1 m, 1,000 m = 1 km, 1,000 ml = 1 L, and 1,000 g = 1 kg. Always include the correct unit in your answer.',
      core:
        'Express metric measurements accurately in decimal form and compound-unit form. Check how many decimal places each unit conversion requires.',
      challenge:
        'Convert all measurements to a common unit before ordering, comparing, or calculating. Watch zero placeholders carefully (e.g. 2 km 45 m = 2.045 km).',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why does 150 cm equal 1.50 m, whereas 150 ml equals 0.15 L?',
        'Explain why zero placeholders matter when writing 2 km 45 m as a decimal in kilometres.',
        'How does converting to a single unit help when comparing or adding metric measurements?',
      ],
    };
  },
};
