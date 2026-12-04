import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_HOTTEST_DAY_2024,
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX,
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
 * MGM525 (Grade 5 — Measurement and Geometry — Measurement (M)):
 * "Selects and uses the appropriate unit to estimate, measure and solve problems
 * involving length, mass, temperature and convert between metric units
 * (mm, cm, m, km, g, kg)."
 *
 * Covers NIE indicators MGM525.a–c:
 * - Metric unit conversions (mm, cm, m, km, g, kg, ml, L) smaller <-> larger
 * - Length and mass problems including decimal addition/subtraction
 * - Temperature problems using official Maldives Meteorological Service datasets
 *
 * All decimal arithmetic uses integer-scaled values (tenths/hundredths/thousandths)
 * to guarantee zero IEEE-754 floating-point drift.
 */

export type DecimalScale = 1 | 10 | 100 | 1000;

/**
 * Formats an integer-scaled value (value = intVal / scale) into an exact decimal
 * string without floating-point arithmetic.
 */
export function formatScaledDecimal(
  intVal: number,
  scale: DecimalScale,
  trimTrailingZeros = true,
): string {
  const sign = intVal < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(intVal));
  if (scale === 1) {
    return `${sign}${abs.toLocaleString('en-US')}`;
  }
  const decimals = scale === 10 ? 1 : scale === 100 ? 2 : 3;
  const whole = Math.floor(abs / scale);
  const fracNum = abs % scale;
  let fracStr = fracNum.toString().padStart(decimals, '0');
  if (trimTrailingZeros) {
    fracStr = fracStr.replace(/0+$/, '');
  }
  const wholeFormatted = whole.toLocaleString('en-US');
  return fracStr.length > 0 ? `${sign}${wholeFormatted}.${fracStr}` : `${sign}${wholeFormatted}`;
}

export type MetricUnit = 'mm' | 'cm' | 'm' | 'km' | 'g' | 'kg' | 'ml' | 'L';

export interface ConversionPairSpec {
  smaller: MetricUnit;
  larger: MetricUnit;
  factor: 10 | 100 | 1000;
}

export const METRIC_CONVERSION_PAIRS: readonly ConversionPairSpec[] = [
  { smaller: 'mm', larger: 'cm', factor: 10 },
  { smaller: 'cm', larger: 'm', factor: 100 },
  { smaller: 'm', larger: 'km', factor: 1000 },
  { smaller: 'g', larger: 'kg', factor: 1000 },
  { smaller: 'ml', larger: 'L', factor: 1000 },
] as const;

/**
 * Converts an integer-scaled value between adjacent metric units with zero float drift.
 * Input represents `scaledInput / inputScale` in `fromUnit`.
 * Returns exact formatted string in `toUnit`.
 */
export function convertMetricExact(
  scaledInput: number,
  inputScale: DecimalScale,
  factor: 10 | 100 | 1000,
  direction: 'larger-to-smaller' | 'smaller-to-larger',
): string {
  if (direction === 'larger-to-smaller') {
    // (scaledInput / inputScale) * factor
    if (factor >= inputScale) {
      const mult = factor / inputScale;
      return formatScaledDecimal(scaledInput * mult, 1, true);
    }
    const newScale = (inputScale / factor) as DecimalScale;
    return formatScaledDecimal(scaledInput, newScale, true);
  }
  // smaller-to-larger: (scaledInput / inputScale) / factor
  const combinedScale = inputScale * factor;
  if (combinedScale === 10 || combinedScale === 100 || combinedScale === 1000) {
    return formatScaledDecimal(scaledInput, combinedScale, true);
  }
  // Normalize if scaledInput is divisible by 10/100/1000 to keep scale <= 1000
  let num = scaledInput;
  let den = combinedScale;
  while (den > 1000 && num % 10 === 0) {
    num = Math.trunc(num / 10);
    den = Math.trunc(den / 10);
  }
  return formatScaledDecimal(num, den as DecimalScale, true);
}

/**
 * Converts a Celsius float from maldivesContext.ts into exact integer tenths.
 */
export function toTenths(val: number): number {
  return Math.round(val * 10);
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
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

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportLargerToSmallerLength(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const specs: readonly ConversionPairSpec[] = [
    { smaller: 'mm', larger: 'cm', factor: 10 },
    { smaller: 'cm', larger: 'm', factor: 100 },
    { smaller: 'm', larger: 'km', factor: 1000 },
  ];
  const spec = specs[(qNum + state.variantCounter) % specs.length];
  state.variantCounter += 1;
  const whole = rng.int(2, 18);
  const result = whole * spec.factor;
  const resultStr = formatScaledDecimal(result, 1);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Convert ${whole} ${spec.larger} into ${spec.smaller}.`,
    answerLines: 2,
    answer: `${resultStr} ${spec.smaller}`,
    workingSteps: [
      `1 ${spec.larger} = ${spec.factor.toLocaleString('en-US')} ${spec.smaller}.`,
      `${whole} × ${spec.factor.toLocaleString('en-US')} = ${resultStr} ${spec.smaller}.`,
    ],
    marks: 1,
  };
}

function buildSupportLargerToSmallerMassCap(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isMass = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const spec: ConversionPairSpec = isMass
    ? { smaller: 'g', larger: 'kg', factor: 1000 }
    : { smaller: 'ml', larger: 'L', factor: 1000 };
  const whole = rng.int(2, 15);
  const result = whole * spec.factor;
  const resultStr = formatScaledDecimal(result, 1);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Convert ${whole} ${spec.larger} into ${spec.smaller}.`,
    answerLines: 2,
    answer: `${resultStr} ${spec.smaller}`,
    workingSteps: [
      `1 ${spec.larger} = 1,000 ${spec.smaller}.`,
      `${whole} × 1,000 = ${resultStr} ${spec.smaller}.`,
    ],
    marks: 1,
  };
}

function buildSupportSmallerToLargerWhole(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const spec = METRIC_CONVERSION_PAIRS[state.variantCounter % METRIC_CONVERSION_PAIRS.length];
  state.variantCounter += 1;
  const wholeTarget = rng.int(2, 12);
  const smallerVal = wholeTarget * spec.factor;
  const smallerStr = formatScaledDecimal(smallerVal, 1);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Convert ${smallerStr} ${spec.smaller} into ${spec.larger}.`,
    answerLines: 2,
    answer: `${wholeTarget} ${spec.larger}`,
    workingSteps: [
      `${spec.factor.toLocaleString('en-US')} ${spec.smaller} = 1 ${spec.larger}.`,
      `${smallerStr} ÷ ${spec.factor.toLocaleString('en-US')} = ${wholeTarget} ${spec.larger}.`,
    ],
    marks: 1,
  };
}

function buildSupportTemperatureWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const useHottest = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (useHottest) {
    const shuffled = rng.shuffle(MET_SERVICE_HOTTEST_DAY_2024.readings);
    const a = shuffled[0];
    const b = shuffled[1];
    const high = a.tempC >= b.tempC ? a : b;
    const low = a.tempC >= b.tempC ? b : a;
    const highT = toTenths(high.tempC);
    const lowT = toTenths(low.tempC);
    const diffT = highT - lowT;
    const highStr = formatScaledDecimal(highT, 10, false);
    const lowStr = formatScaledDecimal(lowT, 10, false);
    const diffStr = formatScaledDecimal(diffT, 10, false);

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `On 3 April 2024 (Maldives Meteorological Service), the feels-like temperature was ${highStr} °C in ${high.island} and ${lowStr} °C in ${low.island}. How many degrees warmer was ${high.island} than ${low.island}?`,
      answerLines: 2,
      answer: `${diffStr} °C`,
      workingSteps: [
        `Subtract the lower temperature from the higher temperature.`,
        `${highStr} °C − ${lowStr} °C = ${diffStr} °C.`,
      ],
      marks: 2,
    };
  }

  const months = rng.shuffle(MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months);
  let m1 = months[0];
  let m2 = months[1];
  if (m1.tempC === m2.tempC) {
    m2 = months.find((m) => m.tempC !== m1.tempC) ?? months[2];
  }
  const high = m1.tempC >= m2.tempC ? m1 : m2;
  const low = m1.tempC >= m2.tempC ? m2 : m1;
  const highT = toTenths(high.tempC);
  const lowT = toTenths(low.tempC);
  const diffT = highT - lowT;
  const highStr = formatScaledDecimal(highT, 10, false);
  const lowStr = formatScaledDecimal(lowT, 10, false);
  const diffStr = formatScaledDecimal(diffT, 10, false);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `In L. Gan (Maldives Meteorological Service), the maximum temperature was ${highStr} °C in ${high.month} and ${lowStr} °C in ${low.month}. Find the difference between these two temperatures.`,
    answerLines: 2,
    answer: `${diffStr} °C`,
    workingSteps: [
      `Line up the decimal points: ${highStr} − ${lowStr}.`,
      `${highStr} °C − ${lowStr} °C = ${diffStr} °C.`,
    ],
    marks: 2,
  };
}

function buildSupportLengthMassDecimalWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const isAdd = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (isAdd) {
    const aT = rng.int(12, 48); // 1.2 to 4.8 kg
    const bT = rng.int(11, 39); // 1.1 to 3.9 kg
    const sumT = aT + bT;
    const aStr = formatScaledDecimal(aT, 10, false);
    const bStr = formatScaledDecimal(bT, 10, false);
    const sumStr = formatScaledDecimal(sumT, 10, false);

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `At the ${island.display} fish market, ${student} bought a skipjack tuna weighing ${aStr} kg and a reef fish weighing ${bStr} kg. What is the total mass of the two fish?`,
      answerLines: 2,
      answer: `${sumStr} kg`,
      workingSteps: [
        `Add the two masses aligning decimal points: ${aStr} + ${bStr}.`,
        `Total mass = ${sumStr} kg.`,
      ],
      marks: 2,
    };
  }

  const totalT = rng.int(45, 95); // 4.5 to 9.5 m
  const cutT = rng.int(12, totalT - 10);
  const remT = totalT - cutT;
  const totalStr = formatScaledDecimal(totalT, 10, false);
  const cutStr = formatScaledDecimal(cutT, 10, false);
  const remStr = formatScaledDecimal(remT, 10, false);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `${student} had ${totalStr} m of nylon rope on a dhoni in ${island.display}. After cutting off ${cutStr} m, how much rope is left?`,
    answerLines: 2,
    answer: `${remStr} m`,
    workingSteps: [
      `Subtract the cut length from the original length: ${totalStr} − ${cutStr}.`,
      `Remaining rope = ${remStr} m.`,
    ],
    marks: 2,
  };
}

function buildSupportAppropriateUnit(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const sets = [
    {
      items: [
        { desc: 'thickness of a 2 Rufiyaa coin', unit: 'mm' },
        { desc: `distance by ferry from ${island.display} to a neighbouring island`, unit: 'km' },
        { desc: 'mass of a sack of rice', unit: 'kg' },
      ],
    },
    {
      items: [
        { desc: 'length of a Grade 5 exercise book', unit: 'cm' },
        { desc: 'capacity of a small mango juice pack', unit: 'ml' },
        { desc: 'height of a classroom door', unit: 'm' },
      ],
    },
    {
      items: [
        { desc: 'mass of a single ripe banana', unit: 'g' },
        { desc: 'capacity of a family drinking-water jerrycan', unit: 'L' },
        { desc: 'length of a school football pitch', unit: 'm' },
      ],
    },
  ];
  const chosen = sets[state.variantCounter % sets.length];
  state.variantCounter += 1;
  const ordered = rng.shuffle(chosen.items);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Choose the most suitable metric unit (mm, cm, m, km, g, kg, ml, or L) for each measurement: (a) ${ordered[0].desc}, (b) ${ordered[1].desc}, (c) ${ordered[2].desc}.`,
    answerLines: 2,
    answer: `(a) ${ordered[0].unit}; (b) ${ordered[1].unit}; (c) ${ordered[2].unit}`,
    workingSteps: ordered.map(
      (item, idx) =>
        `(${String.fromCharCode(97 + idx)}) ${item.desc} is best measured in ${item.unit}.`,
    ),
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreDecimalLengthConversion(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mode = state.variantCounter % 4;
  state.variantCounter += 1;

  if (mode === 0) {
    // m -> cm (2 d.p.)
    const scaled = rng.int(115, 895); // 1.15 m to 8.95 m
    const inStr = formatScaledDecimal(scaled, 100);
    const outStr = convertMetricExact(scaled, 100, 100, 'larger-to-smaller');
    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `Convert ${inStr} m into cm.`,
      answerLines: 2,
      answer: `${outStr} cm`,
      workingSteps: [
        `1 m = 100 cm, so multiply by 100.`,
        `${inStr} × 100 = ${outStr} cm.`,
      ],
      marks: 1,
    };
  }
  if (mode === 1) {
    // cm -> m (decimal)
    const cm = rng.int(125, 985);
    const outStr = convertMetricExact(cm, 1, 100, 'smaller-to-larger');
    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `Convert ${cm} cm into m.`,
      answerLines: 2,
      answer: `${outStr} m`,
      workingSteps: [
        `100 cm = 1 m, so divide by 100.`,
        `${cm} ÷ 100 = ${outStr} m.`,
      ],
      marks: 1,
    };
  }
  if (mode === 2) {
    // km -> m (1 or 2 d.p.)
    const scaled = rng.int(12, 95) * 5; // 0.60 to 4.75 km in hundredths -> wait, let's use tenths/hundredths
    const kmHundredths = rng.int(115, 785);
    const inStr = formatScaledDecimal(kmHundredths, 100);
    const outStr = convertMetricExact(kmHundredths, 100, 1000, 'larger-to-smaller');
    void scaled;
    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `Convert ${inStr} km into m.`,
      answerLines: 2,
      answer: `${outStr} m`,
      workingSteps: [
        `1 km = 1,000 m, so multiply by 1,000.`,
        `${inStr} × 1,000 = ${outStr} m.`,
      ],
      marks: 1,
    };
  }
  // mm -> cm
  const mm = rng.int(24, 198);
  const outStr = convertMetricExact(mm, 1, 10, 'smaller-to-larger');
  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mm} mm into cm.`,
    answerLines: 2,
    answer: `${outStr} cm`,
    workingSteps: [
      `10 mm = 1 cm, so divide by 10.`,
      `${mm} ÷ 10 = ${outStr} cm.`,
    ],
    marks: 1,
  };
}

function buildCoreDecimalMassConversion(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const toGrams = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (toGrams) {
    const kgThousandths = rng.int(12, 89) * 50 + rng.pick([0, 25, 75]); // e.g., 1.25 kg, 3.475 kg
    const inStr = formatScaledDecimal(kgThousandths, 1000);
    const outStr = convertMetricExact(kgThousandths, 1000, 1000, 'larger-to-smaller');
    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `Convert ${inStr} kg into g.`,
      answerLines: 2,
      answer: `${outStr} g`,
      workingSteps: [
        `1 kg = 1,000 g, so multiply by 1,000.`,
        `${inStr} × 1,000 = ${outStr} g.`,
      ],
      marks: 1,
    };
  }

  const grams = rng.int(11, 96) * 50 + rng.pick([0, 25, 75]);
  const inStr = formatScaledDecimal(grams, 1);
  const outStr = convertMetricExact(grams, 1, 1000, 'smaller-to-larger');
  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Convert ${inStr} g into kg.`,
    answerLines: 2,
    answer: `${outStr} kg`,
    workingSteps: [
      `1,000 g = 1 kg, so divide by 1,000.`,
      `${inStr} ÷ 1,000 = ${outStr} kg.`,
    ],
    marks: 1,
  };
}

function buildCoreDecimalCapacityConversion(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const toMl = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (toMl) {
    const litresThousandths = rng.int(12, 75) * 50; // multiples of 0.05 L
    const inStr = formatScaledDecimal(litresThousandths, 1000);
    const outStr = convertMetricExact(litresThousandths, 1000, 1000, 'larger-to-smaller');
    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `Convert ${inStr} L into ml.`,
      answerLines: 2,
      answer: `${outStr} ml`,
      workingSteps: [
        `1 L = 1,000 ml, so multiply by 1,000.`,
        `${inStr} × 1,000 = ${outStr} ml.`,
      ],
      marks: 1,
    };
  }

  const ml = rng.int(12, 85) * 50;
  const inStr = formatScaledDecimal(ml, 1);
  const outStr = convertMetricExact(ml, 1, 1000, 'smaller-to-larger');
  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Convert ${inStr} ml into L.`,
    answerLines: 2,
    answer: `${outStr} L`,
    workingSteps: [
      `1,000 ml = 1 L, so divide by 1,000.`,
      `${inStr} ÷ 1,000 = ${outStr} L.`,
    ],
    marks: 1,
  };
}

function buildCoreMetServiceTemperature(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const useHottest = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (useHottest) {
    const readings = rng.shuffle(MET_SERVICE_HOTTEST_DAY_2024.readings);
    const a = readings[0];
    const b = readings[1];
    const high = a.tempC >= b.tempC ? a : b;
    const low = a.tempC >= b.tempC ? b : a;
    const highT = toTenths(high.tempC);
    const lowT = toTenths(low.tempC);
    const diffT = highT - lowT;
    const highStr = formatScaledDecimal(highT, 10, false);
    const lowStr = formatScaledDecimal(lowT, 10, false);
    const diffStr = formatScaledDecimal(diffT, 10, false);

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `According to the Maldives Meteorological Service (3 April 2024, 11:00 hrs), ${high.island} recorded a feels-like temperature of ${highStr} °C while ${low.island} recorded ${lowStr} °C. Calculate the temperature difference between the two islands.`,
      answerLines: 2,
      answer: `${diffStr} °C`,
      workingSteps: [
        `Align decimal points: ${highStr} − ${lowStr}.`,
        `Difference = ${diffStr} °C.`,
      ],
      marks: 2,
    };
  }

  // Monthly max + evening drop
  const monthEntry = rng.pick(MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months);
  const maxT = toTenths(monthEntry.tempC);
  const dropT = rng.int(14, 48); // 1.4 to 4.8 °C
  const nightT = maxT - dropT;
  const maxStr = formatScaledDecimal(maxT, 10, false);
  const dropStr = formatScaledDecimal(dropT, 10, false);
  const nightStr = formatScaledDecimal(nightT, 10, false);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `The maximum temperature in L. Gan during ${monthEntry.month} is ${maxStr} °C (Maldives Meteorological Service). If the temperature drops by ${dropStr} °C after a monsoon rain shower, what is the new temperature?`,
    answerLines: 2,
    answer: `${nightStr} °C`,
    workingSteps: [
      `Subtract the temperature drop from the maximum temperature.`,
      `${maxStr} °C − ${dropStr} °C = ${nightStr} °C.`,
    ],
    marks: 2,
  };
}

function buildCoreDecimalLengthWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const isAdd = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (isAdd) {
    const aH = rng.int(125, 485); // 1.25 to 4.85 m
    const bH = rng.int(115, 395); // 1.15 to 3.95 m
    const sumH = aH + bH;
    const aStr = formatScaledDecimal(aH, 100, false);
    const bStr = formatScaledDecimal(bH, 100, false);
    const sumStr = formatScaledDecimal(sumH, 100, false);

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `${student} joins two timber planks of lengths ${aStr} m and ${bStr} m to repair a jetty bench in ${island.display}. What is the combined length of the two planks?`,
      answerLines: 2,
      answer: `${sumStr} m`,
      workingSteps: [
        `Line up the decimal points and add: ${aStr} + ${bStr}.`,
        `Combined length = ${sumStr} m.`,
      ],
      marks: 2,
    };
  }

  const startH = rng.int(520, 985);
  const usedH = rng.int(145, startH - 120);
  const remH = startH - usedH;
  const startStr = formatScaledDecimal(startH, 100, false);
  const usedStr = formatScaledDecimal(usedH, 100, false);
  const remStr = formatScaledDecimal(remH, 100, false);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `A roll of shade cloth at a school in ${island.display} is ${startStr} m long. ${student} cuts off ${usedStr} m for the garden. What length of shade cloth remains?`,
    answerLines: 2,
    answer: `${remStr} m`,
    workingSteps: [
      `Subtract the cut piece from the full roll: ${startStr} − ${usedStr}.`,
      `Remaining length = ${remStr} m.`,
    ],
    marks: 2,
  };
}

function buildCoreDecimalMassWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const aH = rng.int(215, 675); // 2.15 to 6.75 kg
  const bH = rng.int(125, 445); // 1.25 to 4.45 kg
  const sumH = aH + bH;
  const aStr = formatScaledDecimal(aH, 100, false);
  const bStr = formatScaledDecimal(bH, 100, false);
  const sumStr = formatScaledDecimal(sumH, 100, false);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `In ${island.display}, ${student} weighed two baskets of freshly caught tuna: ${aStr} kg and ${bStr} kg. Find the total mass in kilograms.`,
    answerLines: 2,
    answer: `${sumStr} kg`,
    workingSteps: [
      `Add the two masses: ${aStr} kg + ${bStr} kg.`,
      `Total mass = ${sumStr} kg.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeMixedLengthOp(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const isAdd = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (isAdd) {
    const aCm = rng.int(135, 485); // 1.35 m to 4.85 m
    const bCm = rng.int(45, 195); // 45 cm to 195 cm
    const totalCm = aCm + bCm;
    const aM = formatScaledDecimal(aCm, 100, false);
    const totalM = formatScaledDecimal(totalCm, 100);

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `${student} tied a ${aM} m anchor line to a ${bCm} cm extension rope on a dhoni in ${island.display}. What is the total length of the rope in metres?`,
      answerLines: 3,
      answer: `${totalM} m`,
      workingSteps: [
        `Convert ${bCm} cm to metres: ${bCm} ÷ 100 = ${formatScaledDecimal(bCm, 100)} m.`,
        `Add in metres: ${aM} m + ${formatScaledDecimal(bCm, 100)} m = ${totalM} m.`,
      ],
      marks: 3,
    };
  }

  const startCm = rng.int(320, 680);
  const cutCm = rng.int(65, 195);
  const remCm = startCm - cutCm;
  const startM = formatScaledDecimal(startCm, 100, false);
  const remM = formatScaledDecimal(remCm, 100);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `A carpenter in ${island.display} has a ${startM} m wooden beam and saws off ${cutCm} cm. How many metres of beam are left?`,
    answerLines: 3,
    answer: `${remM} m`,
    workingSteps: [
      `Convert ${cutCm} cm to metres: ${cutCm} ÷ 100 = ${formatScaledDecimal(cutCm, 100)} m.`,
      `Subtract: ${startM} m − ${formatScaledDecimal(cutCm, 100)} m = ${remM} m.`,
    ],
    marks: 3,
  };
}

function buildChallengeMixedMassOp(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const totalG = rng.int(32, 75) * 100 + rng.pick([0, 50]); // 3.20 to 7.55 kg
  const usedG = rng.int(8, 24) * 100 + rng.pick([25, 50, 75]);
  const remG = totalG - usedG;
  const totalKgStr = formatScaledDecimal(totalG, 1000);
  const usedGStr = formatScaledDecimal(usedG, 1);
  const remKgStr = formatScaledDecimal(remG, 1000);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `${student} bought ${totalKgStr} kg of flour in ${island.display} and used ${usedGStr} g to bake hedhikaa. How many kilograms of flour remain?`,
    answerLines: 3,
    answer: `${remKgStr} kg`,
    workingSteps: [
      `Convert ${usedGStr} g to kg: ${usedGStr} ÷ 1,000 = ${formatScaledDecimal(usedG, 1000)} kg.`,
      `Subtract: ${totalKgStr} kg − ${formatScaledDecimal(usedG, 1000)} kg = ${remKgStr} kg.`,
    ],
    marks: 3,
  };
}

function buildChallengeMixedCapacityOp(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const jugMl = rng.int(25, 60) * 100; // 2.5 L to 6.0 L
  const pouredMl = rng.int(7, 19) * 100 + rng.pick([25, 50, 75]);
  const remMl = jugMl - pouredMl;
  const jugLStr = formatScaledDecimal(jugMl, 1000);
  const pouredStr = formatScaledDecimal(pouredMl, 1);
  const remLStr = formatScaledDecimal(remMl, 1000);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `A rainwater dispenser at a school in ${island.display} held ${jugLStr} L of water. ${student} poured out ${pouredStr} ml to water potted plants. How many litres of water remain in the dispenser?`,
    answerLines: 3,
    answer: `${remLStr} L`,
    workingSteps: [
      `Convert ${pouredStr} ml to litres: ${pouredStr} ÷ 1,000 = ${formatScaledDecimal(pouredMl, 1000)} L.`,
      `Subtract: ${jugLStr} L − ${formatScaledDecimal(pouredMl, 1000)} L = ${remLStr} L.`,
    ],
    marks: 3,
  };
}

function buildChallengeMetServiceMultiStep(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const variant = state.variantCounter % 2;
  state.variantCounter += 1;

  if (variant === 0) {
    // Compare 3 readings from MET_SERVICE_HOTTEST_DAY_2024
    const subset = rng.shuffle(MET_SERVICE_HOTTEST_DAY_2024.readings).slice(0, 3);
    const sorted = [...subset].sort((a, b) => b.tempC - a.tempC);
    const hottest = sorted[0];
    const coolest = sorted[sorted.length - 1];
    const diffT = toTenths(hottest.tempC) - toTenths(coolest.tempC);
    const diffStr = formatScaledDecimal(diffT, 10, false);
    const listStr = subset
      .map((r) => `${r.island} (${formatScaledDecimal(toTenths(r.tempC), 10, false)} °C)`)
      .join(', ');

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `On 3 April 2024 (Maldives Meteorological Service), feels-like temperatures were recorded at three stations: ${listStr}. Identify the hottest and coolest stations, and calculate the difference between them.`,
      answerLines: 3,
      answer: `Hottest: ${hottest.island}; Coolest: ${coolest.island}; Difference: ${diffStr} °C`,
      workingSteps: [
        `Highest reading: ${hottest.island} at ${formatScaledDecimal(toTenths(hottest.tempC), 10, false)} °C; lowest: ${coolest.island} at ${formatScaledDecimal(toTenths(coolest.tempC), 10, false)} °C.`,
        `Difference = ${formatScaledDecimal(toTenths(hottest.tempC), 10, false)} − ${formatScaledDecimal(toTenths(coolest.tempC), 10, false)} = ${diffStr} °C.`,
      ],
      marks: 3,
    };
  }

  // Monthly max in L. Gan: rise then drop
  const m = rng.pick(MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months);
  const baseT = toTenths(m.tempC);
  const riseT = rng.int(12, 29);
  const dropT = rng.int(15, 38);
  const afterRiseT = baseT + riseT;
  const finalT = afterRiseT - dropT;
  const baseStr = formatScaledDecimal(baseT, 10, false);
  const riseStr = formatScaledDecimal(riseT, 10, false);
  const dropStr = formatScaledDecimal(dropT, 10, false);
  const afterRiseStr = formatScaledDecimal(afterRiseT, 10, false);
  const finalStr = formatScaledDecimal(finalT, 10, false);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `In L. Gan, the typical ${m.month} maximum temperature is ${baseStr} °C (Maldives Meteorological Service). On one sunny afternoon it rose by ${riseStr} °C, and then a squall cooled it by ${dropStr} °C. What was the final temperature?`,
    answerLines: 3,
    answer: `${finalStr} °C`,
    workingSteps: [
      `After rising: ${baseStr} °C + ${riseStr} °C = ${afterRiseStr} °C.`,
      `After cooling: ${afterRiseStr} °C − ${dropStr} °C = ${finalStr} °C.`,
    ],
    marks: 3,
  };
}

function buildChallengeOrderMixedUnits(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isLength = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (isLength) {
    const baseMm = rng.int(12, 35) * 100; // 1200..3500 mm
    const deltas = rng.shuffle([20, 60, 110]);
    const items = [
      {
        mm: baseMm + deltas[0],
        label: `${formatScaledDecimal(baseMm + deltas[0], 1000)} m`,
      },
      {
        mm: baseMm + deltas[1],
        label: `${formatScaledDecimal(baseMm + deltas[1], 10)} cm`,
      },
      {
        mm: baseMm + deltas[2],
        label: `${formatScaledDecimal(baseMm + deltas[2], 1)} mm`,
      },
    ];
    const shown = rng.shuffle(items);
    const ordered = [...items].sort((a, b) => a.mm - b.mm);

    return {
      id: `mgm525-q${qNum}`,
      number: qNum,
      prompt: `Arrange these three lengths from shortest to longest: ${shown.map((x) => x.label).join(', ')}.`,
      answerLines: 3,
      answer: ordered.map((x) => x.label).join(' < '),
      workingSteps: [
        `Convert all measurements to mm: ${shown.map((x) => `${x.label} = ${formatScaledDecimal(x.mm, 1)} mm`).join('; ')}.`,
        `Order from smallest to largest: ${ordered.map((x) => x.label).join(' < ')}.`,
      ],
      marks: 3,
    };
  }

  const baseG = rng.int(15, 45) * 100; // 1500..4500 g
  const deltas = rng.shuffle([50, 150, 275]);
  const items = [
    { g: baseG + deltas[0], label: `${formatScaledDecimal(baseG + deltas[0], 1000)} kg` },
    { g: baseG + deltas[1], label: `${formatScaledDecimal(baseG + deltas[1], 1)} g` },
    { g: baseG + deltas[2], label: `${formatScaledDecimal(baseG + deltas[2], 1000)} kg` },
  ];
  const shown = rng.shuffle(items);
  const ordered = [...items].sort((a, b) => a.g - b.g);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `Arrange these three masses from lightest to heaviest: ${shown.map((x) => x.label).join(', ')}.`,
    answerLines: 3,
    answer: ordered.map((x) => x.label).join(' < '),
    workingSteps: [
      `Convert all masses to grams: ${shown.map((x) => `${x.label} = ${formatScaledDecimal(x.g, 1)} g`).join('; ')}.`,
      `Order from lightest to heaviest: ${ordered.map((x) => x.label).join(' < ')}.`,
    ],
    marks: 3,
  };
}

function buildChallengeTwoStepParcel(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const limitG = rng.pick([5000, 6000, 8000, 10000]);
  const item1G = rng.int(12, 26) * 100 + rng.pick([25, 50, 75]);
  const item2G = rng.int(9, 18) * 100 + rng.pick([0, 50]);
  const sumG = item1G + item2G;
  const remG = limitG - sumG;

  const limitKg = formatScaledDecimal(limitG, 1000);
  const item1Kg = formatScaledDecimal(item1G, 1000);
  const item2GStr = formatScaledDecimal(item2G, 1);
  const item2Kg = formatScaledDecimal(item2G, 1000);
  const sumKg = formatScaledDecimal(sumG, 1000);
  const remKg = formatScaledDecimal(remG, 1000);

  return {
    id: `mgm525-q${qNum}`,
    number: qNum,
    prompt: `${student} is packing a cargo box for a ferry to ${island.display} with a weight limit of ${limitKg} kg. The box already contains ${item1Kg} kg of books and ${item2GStr} g of stationery. How many more kilograms can be added without exceeding the limit?`,
    answerLines: 3,
    answer: `${remKg} kg`,
    workingSteps: [
      `Convert ${item2GStr} g to kg: ${item2GStr} ÷ 1,000 = ${item2Kg} kg.`,
      `Total packed mass: ${item1Kg} kg + ${item2Kg} kg = ${sumKg} kg.`,
      `Remaining allowance: ${limitKg} kg − ${sumKg} kg = ${remKg} kg.`,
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
    buildSupportLargerToSmallerLength,
    buildSupportLargerToSmallerMassCap,
    buildSupportSmallerToLargerWhole,
    buildSupportTemperatureWord,
    buildSupportLengthMassDecimalWord,
    buildSupportAppropriateUnit,
  ],
  core: [
    buildCoreDecimalLengthConversion,
    buildCoreDecimalMassConversion,
    buildCoreDecimalCapacityConversion,
    buildCoreMetServiceTemperature,
    buildCoreDecimalLengthWord,
    buildCoreDecimalMassWord,
  ],
  challenge: [
    buildChallengeMixedLengthOp,
    buildChallengeMixedMassOp,
    buildChallengeMixedCapacityOp,
    buildChallengeMetServiceMultiStep,
    buildChallengeOrderMixedUnits,
    buildChallengeTwoStepParcel,
  ],
};

export const mgm525Generator: GeneratorModule = {
  outcomeCode: 'MGM525',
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
        'Convert between metric units using ×10, ×100, ×1,000 (or ÷10, ÷100, ÷1,000), and line up decimal points carefully when adding or subtracting measurements.',
      core:
        'Convert metric units of length, mass, and capacity accurately including decimals. Show your working for every Maldives temperature, length, and mass problem.',
      challenge:
        'Convert measurements into the same unit before adding, subtracting, or ordering. Show clear step-by-step working with exact decimal answers and units.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do we multiply when converting from a larger metric unit (like m) to a smaller unit (like cm), and divide when converting the other way?',
        'When adding 2.45 m and 85 cm, what mistake happens if you forget to convert to the same unit first?',
        'Looking at the Maldives Meteorological Service temperatures, why are decimal tenths important when comparing island weather?',
      ],
    };
  },
};
