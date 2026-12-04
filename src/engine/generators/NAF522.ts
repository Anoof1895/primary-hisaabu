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
 * NAF522 (Grade 5 — Fractions and decimals (F), NIE p. 51):
 * "Compare and order decimals, up to 3 decimal places using visual models
 * (Eg; number lines, part whole models)."
 *
 * Covers:
 * - Place-value comparison tables (`decimal-place-value` comparison-table)
 *   including NIE syllabus forms like 635.223 < 635.232 and 0.8 > 0.706
 * - Ordering mixed 1-, 2-, and 3-decimal-place numbers
 * - Comparing and locating decimals on `number-line` models
 * - Finding exact midpoints / decimals between close 3 d.p. bounds
 * - Maldivian sports race timings and metric mass comparisons
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng, pass: number) => BuiltQuestion;

function compareSymbol(aTh: number, bTh: number): '<' | '>' | '=' {
  if (aTh < bTh) return '<';
  if (aTh > bTh) return '>';
  return '=';
}

function digitsFor3dp(
  thousandths: number,
  includeHundreds: boolean,
  trimTrailing = false,
): (string | number)[] {
  const whole = Math.floor(thousandths / 1000);
  const rem = thousandths % 1000;
  const t = Math.floor(rem / 100);
  const h = Math.floor((rem % 100) / 10);
  const th = rem % 10;

  const wholeCols: (string | number)[] = includeHundreds
    ? [Math.floor(whole / 100), Math.floor((whole % 100) / 10), whole % 10]
    : [whole];

  if (!trimTrailing) {
    return [...wholeCols, t, h, th];
  }

  if (h === 0 && th === 0) {
    return [...wholeCols, t, '', ''];
  }
  if (th === 0) {
    return [...wholeCols, t, h, ''];
  }
  return [...wholeCols, t, h, th];
}

function fmtTh(th: number, dp: 1 | 2 | 3): string {
  if (dp === 1) return formatScaledDecimal(Math.round(th / 100), 1, false);
  if (dp === 2) return formatScaledDecimal(Math.round(th / 10), 2, false);
  return formatScaledDecimal(th, 3, false);
}

function buildTickLabels(
  minTh: number,
  maxTh: number,
  stepTh: number,
  dp: 1 | 2 | 3,
): Record<string, string> {
  const labels: Record<string, string> = {};
  for (let v = minTh; v <= maxTh; v += stepTh) {
    const key = formatScaledDecimal(v, 3, true);
    labels[key] = fmtTh(v, dp);
  }
  return labels;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportCompareTable3dp(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const whole = rng.int(2, 9);
  const t = rng.int(1, 8);
  const h1 = rng.int(1, 8);
  const h2 = h1 === 8 ? 7 : h1 + 1;
  const th1 = rng.int(1, 9);
  const th2 = rng.int(1, 9);
  const swap = rng.bool(0.5);
  const aTh = whole * 1000 + t * 100 + (swap ? h2 : h1) * 10 + th1;
  const bTh = whole * 1000 + t * 100 + (swap ? h1 : h2) * 10 + th2;
  const aStr = formatScaledDecimal(aTh, 3, false);
  const bStr = formatScaledDecimal(bTh, 3, false);
  const sym = compareSymbol(aTh, bTh);

  return {
    signature: `sup-tbl:${aTh}:${bTh}:${pass}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Use the place-value comparison table below to compare ${aStr} and ${bStr} using <, >, or =.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        rows: [
          { label: 'A', values: digitsFor3dp(aTh, false) },
          { label: 'B', values: digitsFor3dp(bTh, false) },
        ],
        decimalPointAfterIndex: 0,
        alt: `Place-value comparison table showing ${aStr} in row A and ${bStr} in row B.`,
      },
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `Compare column by column from left to right: ones (${whole}) and tenths (${t}) are equal.`,
        `In the hundredths column, ${Math.floor((aTh % 100) / 10)} ${sym} ${Math.floor((bTh % 100) / 10)}, so ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCompareHundredsTable(qNum: number, rng: Rng): BuiltQuestion {
  // Inspired by NIE p. 51 example: 635.223 < 635.232
  const h = rng.int(2, 8);
  const te = rng.int(1, 8);
  const o = rng.int(1, 9);
  const baseWhole = h * 100 + te * 10 + o;
  const d1 = rng.int(1, 7);
  const d2 = d1 + rng.int(1, 2);
  const swap = rng.bool(0.5);
  const aTh = baseWhole * 1000 + d1 * 100 + (swap ? d2 * 10 + d1 : d1 * 10 + d2);
  const bTh = baseWhole * 1000 + d1 * 100 + (swap ? d1 * 10 + d2 : d2 * 10 + d1);
  const aStr = formatScaledDecimal(aTh, 3, false);
  const bStr = formatScaledDecimal(bTh, 3, false);
  const sym = compareSymbol(aTh, bTh);

  return {
    signature: `sup-htbl:${aTh}:${bTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Compare ${aStr} and ${bStr} using the place-value chart below. Write <, >, or =.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['H', 'T', 'O', 't', 'h', 'th'],
        rows: [
          { values: digitsFor3dp(aTh, true) },
          { values: digitsFor3dp(bTh, true) },
        ],
        decimalPointAfterIndex: 2,
        alt: `Place-value comparison table comparing ${aStr} and ${bStr}.`,
      },
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `The whole parts (${baseWhole}) and tenths (${d1}) match.`,
        `Compare hundredths: ${Math.floor((aTh % 100) / 10)} ${sym} ${Math.floor((bTh % 100) / 10)}, so ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLineCompare(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 4);
  const minTh = whole * 1000;
  const maxTh = (whole + 1) * 1000;
  const stepTh = 100; // 0.1
  const picks = rng.shuffle([150, 250, 350, 450, 550, 650, 750, 850]).slice(0, 2);
  const aTh = minTh + picks[0];
  const bTh = minTh + picks[1];
  const aStr = formatScaledDecimal(aTh, 3, true);
  const bStr = formatScaledDecimal(bTh, 3, true);
  const sym = compareSymbol(aTh, bTh);

  return {
    signature: `sup-nl:${aTh}:${bTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Look at the two decimals marked on the number line (${aStr} and ${bStr}). Use < or > to compare them.`,
      visual: {
        type: 'number-line',
        min: minTh / 1000,
        max: maxTh / 1000,
        step: stepTh / 1000,
        tickLabels: buildTickLabels(minTh, maxTh, stepTh, 1),
        markers: [
          { value: aTh / 1000, label: aStr },
          { value: bTh / 1000, label: bStr },
        ],
        alt: `Number line from ${fmtTh(minTh, 1)} to ${fmtTh(maxTh, 1)} with markers at ${aStr} and ${bStr}.`,
      },
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `On a number line, numbers further to the right are greater.`,
        `${aTh > bTh ? aStr : bStr} is to the right of ${aTh > bTh ? bStr : aStr}, so ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportOrderThreeSameDp(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 8);
  const t = rng.int(2, 7);
  const offsets = rng.shuffle([12, 28, 35, 47, 56, 63, 79, 84]).slice(0, 3);
  const vals = offsets.map((o) => whole * 1000 + t * 100 + o);
  const ascending = rng.bool(0.5);
  const sorted = [...vals].sort((a, b) => (ascending ? a - b : b - a));

  return {
    signature: `sup-ord3:${vals.join('-')}:${ascending ? 'asc' : 'desc'}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Order these three decimals from ${ascending ? 'smallest to largest' : 'largest to smallest'}: ${vals.map((v) => formatScaledDecimal(v, 3, false)).join(', ')}.`,
      answerLines: 1,
      answer: sorted.map((v) => formatScaledDecimal(v, 3, false)).join(', '),
      workingSteps: [
        `All three have ${whole} ones and ${t} tenths, so compare the hundredths and thousandths digits.`,
        `${ascending ? 'Smallest to largest' : 'Largest to smallest'}: ${sorted.map((v) => formatScaledDecimal(v, 3, false)).join(', ')}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSimpleComparePair(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 9);
  const t1 = rng.int(1, 8);
  const t2 = rng.pick([t1, t1 + 1]);
  const h1 = rng.int(1, 8);
  const h2 = rng.int(1, 8);
  const th1 = rng.int(1, 9);
  const th2 = t1 === t2 && h1 === h2 ? (th1 === 9 ? 8 : th1 + 1) : rng.int(1, 9);
  const aTh = whole * 1000 + t1 * 100 + h1 * 10 + th1;
  const bTh = whole * 1000 + t2 * 100 + h2 * 10 + th2;
  const aStr = formatScaledDecimal(aTh, 3, false);
  const bStr = formatScaledDecimal(bTh, 3, false);
  const sym = compareSymbol(aTh, bTh);

  return {
    signature: `sup-pair:${aTh}:${bTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Write <, >, or = between the two decimals: ${aStr} ___ ${bStr}`,
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `Compare place by place starting from the ones column.`,
        `${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMassComparison(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  let studentB = rng.pick(MALDIVIAN_STUDENTS);
  if (studentB === studentA) studentB = 'Zahil';
  const whole = rng.int(1, 4);
  const fracA = rng.int(120, 890);
  let fracB = rng.int(120, 890);
  if (fracB === fracA) fracB = fracA + 15;
  const aTh = whole * 1000 + fracA;
  const bTh = whole * 1000 + fracB;
  const aStr = formatScaledDecimal(aTh, 3, false);
  const bStr = formatScaledDecimal(bTh, 3, false);
  const heavier = aTh > bTh ? studentA : studentB;
  const heavierStr = aTh > bTh ? aStr : bStr;

  return {
    signature: `sup-mass:${aTh}:${bTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `${studentA}'s school bag weighs ${aStr} kg and ${studentB}'s bag weighs ${bStr} kg. Whose bag is heavier?`,
      answerLines: 1,
      answer: `${heavier} (${heavierStr} kg)`,
      workingSteps: [
        `Compare ${aStr} kg and ${bStr} kg from left to right.`,
        `${heavierStr} kg is greater, so ${heavier}'s bag is heavier.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreMixedDpTable(qNum: number, rng: Rng): BuiltQuestion {
  // Directly reflects NIE p. 51: e.g. 0.8 > 0.706
  const whole = rng.int(0, 5);
  const tHigh = rng.int(3, 9);
  const tLow = tHigh - 1;
  const hLow = rng.int(0, 9);
  const thLow = rng.int(1, 9);
  const swap = rng.bool(0.5);
  const shortTh = whole * 1000 + tHigh * 100;
  const longTh = whole * 1000 + tLow * 100 + hLow * 10 + thLow;
  const aTh = swap ? longTh : shortTh;
  const bTh = swap ? shortTh : longTh;
  const aStr = formatScaledDecimal(aTh, 3, true);
  const bStr = formatScaledDecimal(bTh, 3, true);
  const sym = compareSymbol(aTh, bTh);

  return {
    signature: `core-mix-tbl:${aTh}:${bTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Use the place-value table to compare ${aStr} and ${bStr} using <, >, or =. Remember to align the decimal points!`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        rows: [
          { label: 'A', values: digitsFor3dp(aTh, false, true) },
          { label: 'B', values: digitsFor3dp(bTh, false, true) },
        ],
        decimalPointAfterIndex: 0,
        alt: `Place-value comparison table aligning ${aStr} and ${bStr} at the decimal point.`,
      },
      answerLines: 2,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `Rewrite with 3 decimal places to compare easily: ${formatScaledDecimal(aTh, 3, false)} and ${formatScaledDecimal(bTh, 3, false)}.`,
        `Compare tenths: ${Math.floor((aTh % 1000) / 100)} ${sym} ${Math.floor((bTh % 1000) / 100)}, so ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderMixedFour(qNum: number, rng: Rng): BuiltQuestion {
  // e.g. 0.45, 0.405, 0.5, 0.045
  const whole = rng.int(0, 4);
  const d = rng.int(2, 7);
  const e = d + 1;
  const rawList = [
    whole * 1000 + d * 100 + e * 10, // e.g. 0.45
    whole * 1000 + d * 100 + e, // e.g. 0.405
    whole * 1000 + e * 100, // e.g. 0.5
    whole * 1000 + d * 10 + e, // e.g. 0.045
  ];
  const shuffled = rng.shuffle(rawList);
  const ascending = rng.bool(0.5);
  const sorted = [...rawList].sort((a, b) => (ascending ? a - b : b - a));

  return {
    signature: `core-ord4:${whole}:${d}:${e}:${ascending ? 'asc' : 'desc'}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Order these decimals from ${ascending ? 'smallest to largest' : 'largest to smallest'}: ${shuffled.map((v) => formatScaledDecimal(v, 3, true)).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map((v) => formatScaledDecimal(v, 3, true)).join(', '),
      workingSteps: [
        `Write all numbers to 3 decimal places: ${shuffled.map((v) => formatScaledDecimal(v, 3, false)).join(', ')}.`,
        `Order ${ascending ? 'smallest to largest' : 'largest to smallest'}: ${sorted.map((v) => formatScaledDecimal(v, 3, true)).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreNumberLineZoomed(qNum: number, rng: Rng): BuiltQuestion {
  // Zoomed number line from e.g. 1.20 to 1.30 (step 0.01) with a hidden marker at 2 d.p. or 3 d.p. midpoint
  const whole = rng.int(0, 5);
  const tenths = rng.int(1, 8);
  const minTh = whole * 1000 + tenths * 100;
  const maxTh = minTh + 100;
  const stepTh = 10; // 0.01
  const targetOffset = rng.pick([15, 25, 35, 45, 55, 65, 75, 85]);
  const targetTh = minTh + targetOffset;
  const targetStr = formatScaledDecimal(targetTh, 3, false);
  const minStr = fmtTh(minTh, 2);
  const maxStr = fmtTh(maxTh, 2);

  return {
    signature: `core-nl-zoom:${targetTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `The number line from ${minStr} to ${maxStr} is marked in hundredths (0.01). What 3-decimal-place number is shown halfway between two ticks at the ? marker?`,
      visual: {
        type: 'number-line',
        min: minTh / 1000,
        max: maxTh / 1000,
        step: stepTh / 1000,
        tickLabels: buildTickLabels(minTh, maxTh, stepTh, 2),
        markers: [{ value: targetTh / 1000, label: '?', hidden: true }],
        alt: `Zoomed number line from ${minStr} to ${maxStr} in steps of 0.01 with a hidden marker at ${targetStr}.`,
      },
      answerLines: 1,
      answer: targetStr,
      workingSteps: [
        `The marker sits halfway between ${fmtTh(targetTh - 5, 2)} and ${fmtTh(targetTh + 5, 2)}.`,
        `Half of 0.01 is 0.005, so the value is ${targetStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSportsRaceTimings(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const runners = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 4);
  const baseSec = rng.int(13, 16);
  const fracPool = rng.shuffle([125, 108, 185, 204, 152, 95, 240, 168]).slice(0, 4);
  const entries = runners.map((name, idx) => ({
    name,
    timeTh: baseSec * 1000 + fracPool[idx],
  }));
  const ranked = [...entries].sort((a, b) => a.timeTh - b.timeTh);

  const listText = entries
    .map((e) => `${e.name}: ${formatScaledDecimal(e.timeTh, 3, false)} s`)
    .join('; ');

  return {
    signature: `core-race:${baseSec}:${fracPool.join('-')}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `At the ${island.display} inter-school 100 m sprint, four students recorded these times: ${listText}. List the students from 1st place (fastest) to 4th place.`,
      answerLines: 2,
      answer: ranked
        .map((e) => `${e.name} (${formatScaledDecimal(e.timeTh, 3, false)} s)`)
        .join(', '),
      workingSteps: [
        `In a race, the smallest time is the fastest (1st place).`,
        `Order from least to greatest: ${ranked.map((e) => `${formatScaledDecimal(e.timeTh, 3, false)} s`).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCompareMixedPair(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 9);
  const variant = rng.pick(['equal-trailing', 'shorter-greater', 'longer-greater'] as const);
  let aStr: string;
  let bStr: string;
  let aTh: number;
  let bTh: number;

  if (variant === 'equal-trailing') {
    const t = rng.int(1, 9);
    const h = rng.int(1, 9);
    aTh = whole * 1000 + t * 100 + h * 10;
    bTh = aTh;
    aStr = fmtTh(aTh, 2);
    bStr = formatScaledDecimal(bTh, 3, false);
  } else if (variant === 'shorter-greater') {
    const t = rng.int(2, 9);
    aTh = whole * 1000 + t * 100;
    bTh = whole * 1000 + (t - 1) * 100 + rng.int(5, 9) * 10 + rng.int(1, 9);
    aStr = fmtTh(aTh, 1);
    bStr = formatScaledDecimal(bTh, 3, false);
  } else {
    const t = rng.int(1, 8);
    aTh = whole * 1000 + t * 100 + rng.int(1, 9) * 10;
    bTh = aTh + rng.int(1, 9);
    aStr = fmtTh(aTh, 2);
    bStr = formatScaledDecimal(bTh, 3, false);
  }

  const sym = compareSymbol(aTh, bTh);
  return {
    signature: `core-mix-pair:${aStr}:${bStr}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Compare ${aStr} and ${bStr} using <, >, or =. Justify by writing both to 3 decimal places.`,
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `Write both to 3 d.p.: ${formatScaledDecimal(aTh, 3, false)} and ${formatScaledDecimal(bTh, 3, false)}.`,
        `Therefore ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreMetricMassOrder(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const whole = rng.int(2, 6);
  const vals = rng
    .shuffle([50, 500, 55, 505, 150, 105])
    .slice(0, 4)
    .map((f) => whole * 1000 + f);
  const sorted = [...vals].sort((a, b) => a - b);

  return {
    signature: `core-mass-ord:${vals.join('-')}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Four parcels at ${island.display} post office weigh ${vals.map((v) => `${formatScaledDecimal(v, 3, true)} kg`).join(', ')}. Order the masses from lightest to heaviest.`,
      answerLines: 2,
      answer: sorted.map((v) => `${formatScaledDecimal(v, 3, true)} kg`).join(', '),
      workingSteps: [
        `Rewrite each mass to 3 decimal places: ${vals.map((v) => `${formatScaledDecimal(v, 3, false)} kg`).join(', ')}.`,
        `Lightest to heaviest: ${sorted.map((v) => `${formatScaledDecimal(v, 3, true)} kg`).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeMidpointNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  // Exact midpoint between two close 3 d.p. bounds on a zoomed thousandths number line
  const whole = rng.int(1, 7);
  const tenths = rng.int(1, 8);
  const hundredths = rng.int(1, 8);
  const minTh = whole * 1000 + tenths * 100 + hundredths * 10;
  const maxTh = minTh + 10; // e.g. 3.420 to 3.430, step 0.001
  const lowOffset = rng.pick([1, 2, 3]);
  const span = rng.pick([4, 6]);
  const lowTh = minTh + lowOffset;
  const highTh = lowTh + span;
  const midTh = (lowTh + highTh) / 2;

  const lowStr = formatScaledDecimal(lowTh, 3, false);
  const highStr = formatScaledDecimal(highTh, 3, false);
  const midStr = formatScaledDecimal(midTh, 3, false);

  return {
    signature: `chal-mid:${lowTh}:${highTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Use the thousandths number line below to find the decimal that lies exactly halfway between ${lowStr} and ${highStr}.`,
      visual: {
        type: 'number-line',
        min: minTh / 1000,
        max: maxTh / 1000,
        step: 0.001,
        tickLabels: {
          [formatScaledDecimal(minTh, 3, true)]: formatScaledDecimal(minTh, 3, false),
          [formatScaledDecimal(minTh + 5, 3, true)]: formatScaledDecimal(minTh + 5, 3, false),
          [formatScaledDecimal(maxTh, 3, true)]: formatScaledDecimal(maxTh, 3, false),
        },
        markers: [
          { value: lowTh / 1000, label: lowStr },
          { value: midTh / 1000, label: '?', hidden: true },
          { value: highTh / 1000, label: highStr },
        ],
        alt: `Thousandths number line showing ${lowStr}, a hidden midpoint ?, and ${highStr}.`,
      },
      answerLines: 2,
      answer: midStr,
      workingSteps: [
        `The distance between ${lowStr} and ${highStr} is ${span} thousandths (0.00${span}).`,
        `Half of 0.00${span} is 0.00${span / 2}, so ${lowStr} + 0.00${span / 2} = ${midStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreeRowComparisonTable(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const whole = rng.int(1, 9);
  const d = rng.int(2, 7);
  const e = d + 1;
  const aTh = whole * 1000 + d * 100 + e * 10 + d; // e.g. 4.343
  const bTh = whole * 1000 + d * 100 + d * 10 + e; // e.g. 4.334
  const cTh = whole * 1000 + d * 100 + e; // e.g. 4.304
  const rowsData = rng.shuffle([aTh, bTh, cTh]);
  const sorted = [...rowsData].sort((a, b) => b - a);

  return {
    signature: `chal-3tbl:${whole}:${d}:${e}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Use the 3-row place-value table below to order ${rowsData.map((v) => formatScaledDecimal(v, 3, false)).join(', ')} from largest to smallest.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        rows: [
          { label: 'P', values: digitsFor3dp(rowsData[0], false) },
          { label: 'Q', values: digitsFor3dp(rowsData[1], false) },
          { label: 'R', values: digitsFor3dp(rowsData[2], false) },
        ],
        decimalPointAfterIndex: 0,
        alt: `Three-row decimal place-value table comparing ${rowsData.map((v) => formatScaledDecimal(v, 3, false)).join(', ')}.`,
      },
      answerLines: 2,
      answer: sorted.map((v) => formatScaledDecimal(v, 3, false)).join(' > '),
      workingSteps: [
        `Ones (${whole}) and tenths (${d}) are identical in all three rows.`,
        `Compare hundredths (${e}, ${d}, 0): ${sorted.map((v) => formatScaledDecimal(v, 3, false)).join(' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOrderFiveTricky(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 6);
  const d = rng.int(2, 8);
  const set = [
    whole * 1000 + d, // x.00d
    whole * 1000 + d * 10, // x.0d
    whole * 1000 + d * 10 + d, // x.0dd
    whole * 1000 + d * 100, // x.d
    whole * 1000 + d * 100 + d, // x.d0d
  ];
  const shuffled = rng.shuffle(set);
  const sorted = [...set].sort((a, b) => a - b);

  return {
    signature: `chal-ord5:${whole}:${d}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Order all five decimals from smallest to largest: ${shuffled.map((v) => formatScaledDecimal(v, 3, true)).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map((v) => formatScaledDecimal(v, 3, true)).join(', '),
      workingSteps: [
        `Pad to 3 d.p.: ${shuffled.map((v) => formatScaledDecimal(v, 3, false)).join(', ')}.`,
        `Ascending order: ${sorted.map((v) => formatScaledDecimal(v, 3, true)).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingDigitComparison(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const whole = rng.int(2, 9);
  const t = rng.int(1, 8);
  const h = rng.int(2, 7);
  const thLeft = rng.int(1, 4);
  const thRight = rng.int(6, 9);
  // Find smallest digit d such that whole.t[d][thLeft] > whole.t[h][thRight]
  // Since thLeft < thRight, d must be strictly greater than h => smallest d = h + 1
  const smallestDigit = h + 1;
  const rightStr = `${whole}.${t}${h}${thRight}`;
  const leftPattern = `${whole}.${t}□${thLeft}`;
  const resultStr = `${whole}.${t}${smallestDigit}${thLeft}`;

  return {
    signature: `chal-digit:${whole}:${t}:${h}:${thLeft}:${thRight}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `What is the smallest digit that can replace □ to make this statement true? ${leftPattern} > ${rightStr}`,
      answerLines: 2,
      answer: `${smallestDigit} (giving ${resultStr} > ${rightStr})`,
      workingSteps: [
        `If □ = ${h}, then ${whole}.${t}${h}${thLeft} < ${rightStr} because ${thLeft} < ${thRight} in the thousandths place.`,
        `So □ must be at least ${smallestDigit}, giving ${resultStr} > ${rightStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBetweenBoundsPick(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 5);
  const t = rng.int(2, 7);
  const h = rng.int(2, 7);
  const lowTh = whole * 1000 + t * 100 + h * 10; // e.g. 2.45
  const highTh = lowTh + 10; // e.g. 2.46
  const validTh = lowTh + rng.int(2, 8); // strictly between
  const distractor1 = lowTh - rng.int(2, 9);
  const distractor2 = highTh + rng.int(2, 9);
  const distractor3 = whole * 1000 + t * 100 + h; // e.g. 2.405

  const options = rng.shuffle([validTh, distractor1, distractor2, distractor3]);
  const lowStr = fmtTh(lowTh, 2);
  const highStr = fmtTh(highTh, 2);
  const validStr = formatScaledDecimal(validTh, 3, false);

  return {
    signature: `chal-between:${lowTh}:${validTh}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `Which of these decimals lies strictly between ${lowStr} and ${highStr}? Options: ${options.map((v) => formatScaledDecimal(v, 3, true)).join(', ')}.`,
      answerLines: 1,
      answer: validStr,
      workingSteps: [
        `Write the bounds to 3 d.p.: ${formatScaledDecimal(lowTh, 3, false)} and ${formatScaledDecimal(highTh, 3, false)}.`,
        `Only ${validStr} satisfies ${formatScaledDecimal(lowTh, 3, false)} < ${validStr} < ${formatScaledDecimal(highTh, 3, false)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSwimRaceMargin(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const swimmers = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 4);
  const baseSec = rng.int(28, 34);
  const fracs = rng.shuffle([45, 405, 450, 504]).slice(0, 4);
  const entries = swimmers.map((name, i) => ({
    name,
    timeTh: baseSec * 1000 + fracs[i],
  }));
  const ranked = [...entries].sort((a, b) => a.timeTh - b.timeTh);
  const fastest = ranked[0];
  const slowest = ranked[ranked.length - 1];

  return {
    signature: `chal-swim:${baseSec}:${fracs.join('-')}`,
    question: {
      id: `naf522-q${qNum}`,
      number: qNum,
      prompt: `In a 50 m lagoon swim in ${island.display}, four swimmers finished in ${entries.map((e) => `${e.name}: ${formatScaledDecimal(e.timeTh, 3, true)} s`).join(', ')}. Who finished 1st (fastest) and who finished 4th (slowest)?`,
      answerLines: 2,
      answer: `1st: ${fastest.name} (${formatScaledDecimal(fastest.timeTh, 3, true)} s); 4th: ${slowest.name} (${formatScaledDecimal(slowest.timeTh, 3, true)} s)`,
      workingSteps: [
        `Pad all times to 3 d.p.: ${entries.map((e) => `${e.name} = ${formatScaledDecimal(e.timeTh, 3, false)} s`).join(', ')}.`,
        `Fastest (smallest): ${fastest.name}; slowest (largest): ${slowest.name}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportCompareTable3dp,
    buildSupportNumberLineCompare,
    buildSupportOrderThreeSameDp,
    buildSupportCompareHundredsTable,
    buildSupportSimpleComparePair,
    buildSupportMassComparison,
  ],
  core: [
    buildCoreMixedDpTable,
    buildCoreOrderMixedFour,
    buildCoreNumberLineZoomed,
    buildCoreSportsRaceTimings,
    buildCoreCompareMixedPair,
    buildCoreMetricMassOrder,
  ],
  challenge: [
    buildChallengeMidpointNumberLine,
    buildChallengeThreeRowComparisonTable,
    buildChallengeOrderFiveTricky,
    buildChallengeMissingDigitComparison,
    buildChallengeBetweenBoundsPick,
    buildChallengeSwimRaceMargin,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the place-value charts and number lines to compare and order decimals up to 3 decimal places.',
  core:
    'Align decimal points and pad with trailing zeros when needed to compare and order mixed 1-, 2-, and 3-decimal-place numbers.',
  challenge:
    'Find exact midpoints between close thousandths bounds, solve missing-digit inequalities, and order tricky zero-placeholder decimals.',
};

export const naf522Generator: GeneratorModule = {
  outcomeCode: 'NAF522',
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
      const builderIdx = i % builders.length;
      const pass = Math.floor(i / builders.length);
      const builder = builders[builderIdx];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 30; attempt++) {
        const candidate = builder(i + 1, rng, pass);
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
          const candidate = fallbackBuilder(i + 1, rng, pass + 1);
          if (
            !seenSignatures.has(candidate.signature) &&
            !seenPrompts.has(candidate.question.prompt)
          ) {
            chosen = candidate;
            break;
          }
        }
      }

      if (!chosen) {
        chosen = builder(i + 1, rng, pass + 2);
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
        'A student says 0.706 is greater than 0.8 because 706 is greater than 8. How would you explain their mistake?',
        'Why does adding trailing zeros (like writing 0.5 as 0.500) help when ordering mixed decimals?',
        'How many 3-decimal-place numbers lie strictly between 1.42 and 1.43? Explain how you know.',
      ],
    };
  },
};
