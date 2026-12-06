import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatScaledDecimal } from '../fractions';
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
 * NAF616 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 57–58):
 * "Solve problems involving multiplication (up to 2 decimal places) and division of decimals
 * (decimal number by whole number) using efficient strategies and explain the process."
 *
 * Covers:
 * - Decimal multiplication (up to 2 d.p., and 3 d.p. in Challenge matching NIE `1.212 × 3`)
 * - Exact terminating decimal division by whole numbers (ALWAYS dividend = quotientScaled × divisor)
 * - Place-value counter & table visuals (`decimal-place-value` variant: 'counters' / 'comparison-table')
 * - Practical measurement, perimeter, and area decimal contexts (e.g. `1.51 kg × 4 = 6.04 kg`)
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function splitDigits3(scaled2dp: number): [number, number, number] {
  const ones = Math.floor(scaled2dp / 100);
  const tenths = Math.floor((scaled2dp % 100) / 10);
  const hundredths = scaled2dp % 10;
  return [ones, tenths, hundredths];
}

function splitDigits4(scaled3dp: number): [number, number, number, number] {
  const ones = Math.floor(scaled3dp / 1000);
  const tenths = Math.floor((scaled3dp % 1000) / 100);
  const hundredths = Math.floor((scaled3dp % 100) / 10);
  const thousandths = scaled3dp % 10;
  return [ones, tenths, hundredths, thousandths];
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (place-value counters, 1-digit whole × and ÷)
// ---------------------------------------------------------------------------

function buildSupportCountersMul(qNum: number, rng: Rng): BuiltQuestion {
  // Digits kept small (1..3) so counters match NIE p. 57 neatly with zero or light regrouping
  const pool = [
    { scaled: 123, w: 3 },
    { scaled: 214, w: 2 },
    { scaled: 132, w: 3 },
    { scaled: 231, w: 3 },
    { scaled: 112, w: 4 },
    { scaled: 121, w: 4 },
    { scaled: 213, w: 2 },
    { scaled: 142, w: 2 },
    { scaled: 312, w: 3 },
  ] as const;
  const c = rng.pick(pool);
  const [o, t, h] = splitDigits3(c.scaled);
  const decText = formatScaledDecimal(c.scaled, 2);
  const prodScaled = c.scaled * c.w;
  const ansText = formatScaledDecimal(prodScaled, 2);

  return {
    signature: `sup-cnt-mul:${decText}x${c.w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Use the place-value counters below to find ${decText} × ${c.w}.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'counters',
        columns: ['1', '0.1', '0.01'],
        decimalPointAfterIndex: 0,
        rows: Array.from({ length: c.w }, (_, idx) => ({
          label: `Row ${idx + 1}`,
          values: [o, t, h],
        })),
        alt: `Place-value counters showing ${c.w} equal rows of ${decText} (${o} ones, ${t} tenths, ${h} hundredths).`,
      },
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Multiply each place value by ${c.w}: ${o} × ${c.w} ones, ${t} × ${c.w} tenths, ${h} × ${c.w} hundredths.`,
        `Combine the values: ${decText} × ${c.w} = ${ansText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportCountersDiv(qNum: number, rng: Rng): BuiltQuestion {
  // Match NIE p. 57 `3.69 ÷ 3 = 1.23`: each digit is cleanly divisible by divisor
  const pool = [
    { qScaled: 123, d: 3 }, // 3.69 ÷ 3
    { qScaled: 121, d: 4 }, // 4.84 ÷ 4
    { qScaled: 134, d: 2 }, // 2.68 ÷ 2
    { qScaled: 213, d: 3 }, // 6.39 ÷ 3
    { qScaled: 241, d: 2 }, // 4.82 ÷ 2
    { qScaled: 112, d: 4 }, // 4.48 ÷ 4
    { qScaled: 312, d: 3 }, // 9.36 ÷ 3
    { qScaled: 212, d: 4 }, // 8.48 ÷ 4
    { qScaled: 324, d: 2 }, // 6.48 ÷ 2
  ] as const;
  const c = rng.pick(pool);
  const divScaled = c.qScaled * c.d;
  const [o, t, h] = splitDigits3(divScaled);
  const divText = formatScaledDecimal(divScaled, 2);
  const ansText = formatScaledDecimal(c.qScaled, 2);

  return {
    signature: `sup-cnt-div:${divText}/${c.d}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `The place-value chart shows ${divText}. Share the counters equally into ${c.d} groups to find ${divText} ÷ ${c.d}.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'counters',
        columns: ['1', '0.1', '0.01'],
        decimalPointAfterIndex: 0,
        rows: [{ label: 'Total', values: [o, t, h] }],
        alt: `Place-value counters showing ${divText} (${o} ones, ${t} tenths, ${h} hundredths) to be divided by ${c.d}.`,
      },
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Divide each place value by ${c.d}: ${o} ÷ ${c.d} ones, ${t} ÷ ${c.d} tenths, ${h} ÷ ${c.d} hundredths.`,
        `Therefore ${divText} ÷ ${c.d} = ${ansText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDirectMul1dp(qNum: number, rng: Rng): BuiltQuestion {
  const scaled = rng.int(12, 89); // 1.2 .. 8.9
  const w = rng.int(2, 6);
  const decText = formatScaledDecimal(scaled, 1);
  const prodScaled = scaled * w;
  const ansText = formatScaledDecimal(prodScaled, 1);

  return {
    signature: `sup-mul1:${decText}x${w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Work out ${decText} × ${w}.`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Multiply as whole numbers: ${scaled} × ${w} = ${prodScaled}.`,
        `Place the decimal point 1 place from the right: ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDirectDiv2dp(qNum: number, rng: Rng): BuiltQuestion {
  const d = rng.pick([2, 3, 4, 5] as const);
  const qScaled = rng.int(105, 425); // 1.05 .. 4.25
  const divScaled = qScaled * d;
  const divText = formatScaledDecimal(divScaled, 2);
  const ansText = formatScaledDecimal(qScaled, 2);

  return {
    signature: `sup-div2:${divText}/${d}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Work out ${divText} ÷ ${d}.`,
      answerLines: 2,
      answer: ansText,
      workingSteps: [
        `Use short division keeping the decimal point aligned: ${divText} ÷ ${d}.`,
        `Check by multiplying: ${ansText} × ${d} = ${divText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPacketWeightWord(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { scaled: 151, w: 4, unit: 'kg', item: 'rice packets' },
    { scaled: 125, w: 3, unit: 'kg', item: 'dried tuna packs' },
    { scaled: 145, w: 2, unit: 'litres', item: 'mango juice cartons' },
    { scaled: 215, w: 4, unit: 'm', item: 'ribbon strips' },
    { scaled: 135, w: 5, unit: 'kg', item: 'flour bags' },
    { scaled: 162, w: 3, unit: 'litres', item: 'kurumba bottles' },
  ] as const;
  const c = rng.pick(cases);
  const decText = formatScaledDecimal(c.scaled, 2);
  const prodScaled = c.scaled * c.w;
  const ansText = formatScaledDecimal(prodScaled, 2);

  return {
    signature: `sup-pack:${decText}x${c.w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${c.w} identical ${c.item}, each measuring ${decText} ${c.unit}. What is the total measurement?`,
      answerLines: 2,
      answer: `${ansText} ${c.unit}`,
      workingSteps: [
        `Multiply ${decText} by ${c.w}: ${c.scaled} × ${c.w} = ${prodScaled} hundredths.`,
        `Total = ${ansText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTableMul(qNum: number, rng: Rng): BuiltQuestion {
  const scaled = rng.int(115, 485);
  const w = rng.int(2, 5);
  const [o, t, h] = splitDigits3(scaled);
  const decText = formatScaledDecimal(scaled, 2);
  const prodScaled = scaled * w;
  const ansText = formatScaledDecimal(prodScaled, 2);

  return {
    signature: `sup-tbl:${decText}x${w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `The place-value table shows the number ${decText}. Multiply ${decText} by ${w}.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['T', 'O', 't', 'h'],
        decimalPointAfterIndex: 1,
        rows: [
          { label: 'Value', values: ['', o, t, h] },
          { label: `× ${w}`, values: ['', '', '', ''] },
        ],
        alt: `Decimal place-value table showing ${decText} to be multiplied by ${w}.`,
      },
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Multiply ${scaled} × ${w} = ${prodScaled}.`,
        `Place the decimal point 2 places from the right: ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (2-d.p. × and ÷ by whole numbers, measurement/perimeter/area)
// ---------------------------------------------------------------------------

function buildCoreMul2dp(qNum: number, rng: Rng): BuiltQuestion {
  const scaled = rng.int(125, 985); // 1.25 .. 9.85
  const w = rng.int(3, 9);
  const decText = formatScaledDecimal(scaled, 2);
  const prodScaled = scaled * w;
  const ansText = formatScaledDecimal(prodScaled, 2);

  return {
    signature: `core-mul2:${decText}x${w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Use a written method to calculate ${decText} × ${w}.`,
      answerLines: 2,
      answer: ansText,
      workingSteps: [
        `Multiply as integers: ${scaled} × ${w} = ${prodScaled}.`,
        `Since ${decText} has 2 decimal places, place the decimal point 2 places from the right: ${ansText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDiv2dp(qNum: number, rng: Rng): BuiltQuestion {
  const d = rng.int(3, 9);
  const qScaled = rng.int(115, 785); // 1.15 .. 7.85
  const divScaled = qScaled * d;
  const divText = formatScaledDecimal(divScaled, 2);
  const ansText = formatScaledDecimal(qScaled, 2);

  return {
    signature: `core-div2:${divText}/${d}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Use short division to calculate ${divText} ÷ ${d}.`,
      answerLines: 2,
      answer: ansText,
      workingSteps: [
        `Divide ${divText} by ${d}, keeping the decimal point directly above its position in the dividend.`,
        `${divText} ÷ ${d} = ${ansText} (check: ${ansText} × ${d} = ${divText}).`,
      ],
      marks: 2,
    },
  };
}

function buildCoreFabricOrWeightWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const scenarios = [
    { scaled: 175, w: 6, unit: 'kg', item: 'packets of dried tuna' },
    { scaled: 235, w: 7, unit: 'm', item: 'lengths of uniform fabric' },
    { scaled: 348, w: 5, unit: 'litres', item: 'containers of coconut oil' },
    { scaled: 184, w: 8, unit: 'm', item: 'strips of school bunting' },
    { scaled: 265, w: 6, unit: 'kg', item: 'bags of rice' },
    { scaled: 192, w: 9, unit: 'm', item: 'coils of coir rope' },
  ] as const;
  const sc = rng.pick(scenarios);
  const decText = formatScaledDecimal(sc.scaled, 2);
  const prodScaled = sc.scaled * sc.w;
  const ansText = formatScaledDecimal(prodScaled, 2);

  return {
    signature: `core-wordmul:${decText}x${sc.w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} prepares ${sc.w} ${sc.item}, each measuring ${decText} ${sc.unit}. Find the total measurement.`,
      answerLines: 2,
      answer: `${ansText} ${sc.unit}`,
      workingSteps: [
        `Calculate ${decText} × ${sc.w}.`,
        `${sc.scaled} × ${sc.w} = ${prodScaled} hundredths = ${ansText} ${sc.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSharingMeasurementDiv(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const d = rng.pick([4, 5, 6, 7, 8] as const);
  const qScaled = rng.int(125, 485);
  const divScaled = qScaled * d;
  const divText = formatScaledDecimal(divScaled, 2);
  const ansText = formatScaledDecimal(qScaled, 2);
  const contexts = [
    { unit: 'm', noun: 'coir rope', action: 'cuts into equal pieces' },
    { unit: 'kg', noun: 'fresh tuna', action: 'packs into equal bags' },
    { unit: 'litres', noun: 'kurumba juice', action: 'pours into equal jugs' },
  ] as const;
  const ctx = rng.pick(contexts);

  return {
    signature: `core-worddiv:${divText}/${d}:${ctx.unit}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${divText} ${ctx.unit} of ${ctx.noun} and ${ctx.action} for ${d} groups. How many ${ctx.unit} are in each group?`,
      answerLines: 2,
      answer: `${ansText} ${ctx.unit}`,
      workingSteps: [
        `Divide the total by ${d}: ${divText} ÷ ${d}.`,
        `Each group gets ${ansText} ${ctx.unit} (check: ${ansText} × ${d} = ${divText}).`,
      ],
      marks: 2,
    },
  };
}

function buildCorePerimeterDecimal(qNum: number, rng: Rng): BuiltQuestion {
  const shapes = [
    { name: 'square classroom rug', sides: 4 },
    { name: 'equilateral triangular garden bed', sides: 3 },
    { name: 'regular pentagonal signboard', sides: 5 },
    { name: 'regular hexagonal gazebo floor', sides: 6 },
  ] as const;
  const sh = rng.pick(shapes);
  const sideScaled = rng.int(135, 685); // 1.35 m .. 6.85 m
  const sideText = formatScaledDecimal(sideScaled, 2);
  const perimScaled = sideScaled * sh.sides;
  const perimText = formatScaledDecimal(perimScaled, 2);

  return {
    signature: `core-perim:${sh.sides}x${sideText}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Each side of a ${sh.name} measures ${sideText} m. Calculate its perimeter.`,
      answerLines: 2,
      answer: `${perimText} m`,
      workingSteps: [
        `A ${sh.name} has ${sh.sides} equal sides, so Perimeter = ${sideText} × ${sh.sides}.`,
        `${sideScaled} × ${sh.sides} = ${perimScaled} hundredths = ${perimText} m.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreAreaDecimalByWhole(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const lenScaled = rng.int(225, 875); // 2.25 m .. 8.75 m
  const width = rng.int(3, 8);
  const lenText = formatScaledDecimal(lenScaled, 2);
  const areaScaled = lenScaled * width;
  const areaText = formatScaledDecimal(areaScaled, 2);

  return {
    signature: `core-area:${lenText}x${width}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `A rectangular classroom floor in ${island.display} is ${lenText} m long and ${width} m wide. Calculate its area in m².`,
      answerLines: 2,
      answer: `${areaText} m²`,
      workingSteps: [
        `Area of rectangle = length × width = ${lenText} × ${width}.`,
        `${lenScaled} × ${width} = ${areaScaled} hundredths = ${areaText} m².`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (3-d.p. NIE `1.212 × 3`, 2-digit divisors, multi-step)
// ---------------------------------------------------------------------------

function buildChallengeMul3dp(qNum: number, rng: Rng): BuiltQuestion {
  // Includes NIE p. 57 benchmark `1.212 × 3` and similar 3-d.p. products
  const pool = [
    { scaled: 1212, w: 3, useCounters: true },
    { scaled: 2131, w: 3, useCounters: true },
    { scaled: 1123, w: 2, useCounters: true },
    { scaled: 2345, w: 4, useCounters: false },
    { scaled: 1625, w: 6, useCounters: false },
    { scaled: 1428, w: 7, useCounters: false },
    { scaled: 3175, w: 8, useCounters: false },
    { scaled: 2465, w: 5, useCounters: false },
  ] as const;
  const c = rng.pick(pool);
  const decText = formatScaledDecimal(c.scaled, 3);
  const prodScaled = c.scaled * c.w;
  const ansText = formatScaledDecimal(prodScaled, 3);
  const [o, t, h, th] = splitDigits4(c.scaled);

  return {
    signature: `chal-mul3dp:${decText}x${c.w}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: c.useCounters
        ? `Use the place-value counters below to find the product of ${decText} and ${c.w}.`
        : `Calculate ${decText} × ${c.w} using an efficient written strategy.`,
      visual: c.useCounters
        ? {
            type: 'decimal-place-value',
            variant: 'counters',
            columns: ['1', '0.1', '0.01', '0.001'],
            decimalPointAfterIndex: 0,
            rows: Array.from({ length: c.w }, (_, idx) => ({
              label: `Row ${idx + 1}`,
              values: [o, t, h, th],
            })),
            alt: `Place-value counters showing ${c.w} rows of ${decText} (${o} ones, ${t} tenths, ${h} hundredths, ${th} thousandths).`,
          }
        : undefined,
      answerLines: 2,
      answer: ansText,
      workingSteps: [
        `Multiply as whole numbers: ${c.scaled} × ${c.w} = ${prodScaled}.`,
        `Since ${decText} has 3 decimal places, place the decimal point 3 places from the right: ${ansText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDivBy2Digit(qNum: number, rng: Rng): BuiltQuestion {
  const d = rng.pick([12, 14, 15, 16, 18, 25] as const);
  const qScaled = rng.int(112, 485); // 1.12 .. 4.85
  const divScaled = qScaled * d;
  const divText = formatScaledDecimal(divScaled, 2);
  const ansText = formatScaledDecimal(qScaled, 2);

  return {
    signature: `chal-div2d:${divText}/${d}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `Work out ${divText} ÷ ${d}. Show your written division and check with multiplication.`,
      answerLines: 3,
      answer: ansText,
      workingSteps: [
        `Divide ${divText} by ${d} keeping the decimal point aligned.`,
        `Exact quotient = ${ansText} (check: ${ansText} × ${d} = ${divText}).`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeUnitRate(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const n1 = rng.pick([4, 5, 6, 8] as const);
  const n2 = rng.pick([3, 7, 9] as const);
  const unitScaled = rng.int(125, 385); // 1.25 .. 3.85
  const total1Scaled = unitScaled * n1;
  const total2Scaled = unitScaled * n2;
  const total1Text = formatScaledDecimal(total1Scaled, 2);
  const unitText = formatScaledDecimal(unitScaled, 2);
  const total2Text = formatScaledDecimal(total2Scaled, 2);

  return {
    signature: `chal-rate:${total1Text}/${n1}x${n2}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `${student} weighs ${n1} identical sacks of rice and finds their total mass is ${total1Text} kg. What is the mass of ${n2} such sacks?`,
      answerLines: 3,
      answer: `${total2Text} kg`,
      workingSteps: [
        `Find the mass of 1 sack: ${total1Text} ÷ ${n1} = ${unitText} kg.`,
        `Multiply by ${n2} sacks: ${unitText} × ${n2} = ${total2Text} kg.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePerimeterFindSide(qNum: number, rng: Rng): BuiltQuestion {
  const shapes = [
    { name: 'square courtyard', sides: 4 },
    { name: 'regular pentagonal garden', sides: 5 },
    { name: 'regular hexagonal stage', sides: 6 },
    { name: 'regular octagonal pavilion', sides: 8 },
  ] as const;
  const sh = rng.pick(shapes);
  const sideScaled = rng.int(145, 575);
  const perimScaled = sideScaled * sh.sides;
  const perimText = formatScaledDecimal(perimScaled, 2);
  const sideText = formatScaledDecimal(sideScaled, 2);

  return {
    signature: `chal-perimside:${perimText}/${sh.sides}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `The perimeter of a ${sh.name} is ${perimText} m. Find the length of one side.`,
      answerLines: 2,
      answer: `${sideText} m`,
      workingSteps: [
        `Divide the perimeter by the ${sh.sides} equal sides: ${perimText} ÷ ${sh.sides}.`,
        `One side = ${sideText} m (check: ${sideText} × ${sh.sides} = ${perimText} m).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeAreaFindLength(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const width = rng.pick([4, 5, 6, 7, 8, 9] as const);
  const lenScaled = rng.int(215, 795);
  const areaScaled = lenScaled * width;
  const areaText = formatScaledDecimal(areaScaled, 2);
  const lenText = formatScaledDecimal(lenScaled, 2);

  return {
    signature: `chal-arealen:${areaText}/${width}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `A rectangular library hall in ${island.display} has an area of ${areaText} m² and a width of ${width} m. Find its length.`,
      answerLines: 2,
      answer: `${lenText} m`,
      workingSteps: [
        `Length = Area ÷ Width = ${areaText} ÷ ${width}.`,
        `Length = ${lenText} m (check: ${lenText} × ${width} = ${areaText} m²).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepSplitCost(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  // Construct so (itemPrice * qty) is cleanly divisible by friends
  const friends = rng.pick([3, 4, 5] as const);
  const qty = rng.pick([2, 3, 4] as const);
  const baseScaled = rng.int(115, 325);
  const itemPriceScaled = baseScaled * friends; // ensures exact division by friends after multiplying by qty
  const totalScaled = itemPriceScaled * qty;
  const eachScaled = baseScaled * qty;
  const itemPriceText = formatScaledDecimal(itemPriceScaled, 2);
  const totalText = formatScaledDecimal(totalScaled, 2);
  const eachText = formatScaledDecimal(eachScaled, 2);

  return {
    signature: `chal-split:${itemPriceText}x${qty}/${friends}`,
    question: {
      id: `naf616-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${qty} science kits costing MVR ${itemPriceText} each, and ${friends} students share the total cost equally. How much does each student pay?`,
      answerLines: 3,
      answer: `MVR ${eachText}`,
      workingSteps: [
        `Total cost = MVR ${itemPriceText} × ${qty} = MVR ${totalText}.`,
        `Share equally among ${friends} students: MVR ${totalText} ÷ ${friends} = MVR ${eachText}.`,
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
    buildSupportCountersMul,
    buildSupportCountersDiv,
    buildSupportDirectMul1dp,
    buildSupportDirectDiv2dp,
    buildSupportPacketWeightWord,
    buildSupportTableMul,
  ],
  core: [
    buildCoreMul2dp,
    buildCoreDiv2dp,
    buildCoreFabricOrWeightWord,
    buildCoreSharingMeasurementDiv,
    buildCorePerimeterDecimal,
    buildCoreAreaDecimalByWhole,
  ],
  challenge: [
    buildChallengeMul3dp,
    buildChallengeDivBy2Digit,
    buildChallengeUnitRate,
    buildChallengePerimeterFindSide,
    buildChallengeAreaFindLength,
    buildChallengeMultiStepSplitCost,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use place-value counters and tables to multiply and divide decimals by 1-digit whole numbers.',
  core:
    'Use efficient written strategies to multiply and divide decimals by whole numbers in measurement, perimeter, and area problems.',
  challenge:
    'Solve multi-step decimal multiplication and division problems including 3-decimal-place products, 2-digit divisors, and unit-rate reasoning.',
};

export const naf616Generator: GeneratorModule = {
  outcomeCode: 'NAF616',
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

      for (let attempt = 0; attempt < 40; attempt++) {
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
          for (let attempt = 0; attempt < 20; attempt++) {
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
        'How does multiplying whole numbers first help you place the decimal point accurately in a decimal product?',
        'How can you use multiplication to check that your decimal division answer is exact?',
        'Use estimation to explain why 1.51 × 4 must be slightly more than 6.',
      ],
    };
  },
};
