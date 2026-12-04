import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_HOTTEST_DAY_2024,
  MVR_SHOP_ITEMS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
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
 * NAF523 (Grade 5 — Fractions and decimals (F), NIE p. 51–52):
 * "Solve problems involving addition and subtraction of decimals up to 2 decimal
 * places and use estimation and rounding to check the reasonableness of answers."
 *
 * Covers:
 * - Decimal bonds to 1 using `decimal-grid-100` and `part-whole-bond`
 * - Adding & subtracting decimals with the same number of d.p. (e.g. 3.45 + 4.14)
 * - Adding & subtracting decimals with different d.p. (e.g. 1.3 + 3.52) with
 *   `decimal-place-value` (`counters` variant)
 * - Rounding to nearest whole number & 1 d.p. to check reasonableness
 * - Maldivian MVR shopping receipts (`formatMvr`) and Met Service / metric word problems
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng, pass: number) => BuiltQuestion;

/** Exact half-up rounding of integer hundredths to the nearest whole number. */
function roundHToWhole(hundredths: number): number {
  return Math.floor((hundredths + 50) / 100);
}

/** Exact half-up rounding of integer hundredths to 1 d.p. (returns integer tenths). */
function roundHToTenths(hundredths: number): number {
  return Math.floor((hundredths + 5) / 10);
}

/** Formats an integer-hundredths value (divisible by 10) to fixed 1 d.p. */
function fmtH1dp(hundredths: number): string {
  return formatScaledDecimal(Math.round(hundredths / 10), 1, false);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportBondToOneGrid(qNum: number, rng: Rng): BuiltQuestion {
  const shaded = rng.pick([
    15, 22, 27, 34, 38, 43, 46, 52, 58, 63, 67, 74, 79, 82, 86,
  ]);
  const rem = 100 - shaded;
  const shadedStr = formatScaledDecimal(shaded, 2, false);
  const remStr = formatScaledDecimal(rem, 2, false);

  return {
    signature: `sup-grid-bond:${shaded}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `The 100-square grid shows ${shadedStr} shaded. Complete the decimal bond to 1: ${shadedStr} + ___ = 1.`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: shaded,
        gridType: 'hundredths',
        alt: `10 by 10 hundredths grid with ${shaded} squares shaded (${shadedStr}) and ${rem} squares unshaded.`,
      },
      answerLines: 1,
      answer: remStr,
      workingSteps: [
        `There are 100 hundredths in 1 whole, and ${shaded} hundredths are shaded.`,
        `Unshaded hundredths: 100 − ${shaded} = ${rem}, so ${shadedStr} + ${remStr} = 1.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportAddSameDp(qNum: number, rng: Rng): BuiltQuestion {
  // No regrouping in tenths/hundredths so Support stays accessible
  const w1 = rng.int(1, 7);
  const w2 = rng.int(1, 6);
  const t1 = rng.int(1, 5);
  const t2 = rng.int(1, 9 - t1);
  const h1 = rng.int(1, 5);
  const h2 = rng.int(1, 9 - h1);
  const aH = w1 * 100 + t1 * 10 + h1;
  const bH = w2 * 100 + t2 * 10 + h2;
  const sumH = aH + bH;
  const aStr = formatScaledDecimal(aH, 2, false);
  const bStr = formatScaledDecimal(bH, 2, false);
  const sumStr = formatScaledDecimal(sumH, 2, false);

  return {
    signature: `sup-add-same:${aH}+${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Add the two decimals by lining up the decimal points: ${aStr} + ${bStr}`,
      answerLines: 1,
      answer: sumStr,
      workingSteps: [
        `Hundredths: ${h1} + ${h2} = ${h1 + h2}; Tenths: ${t1} + ${t2} = ${t1 + t2}; Ones: ${w1} + ${w2} = ${w1 + w2}.`,
        `${aStr} + ${bStr} = ${sumStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSubSameDp(qNum: number, rng: Rng): BuiltQuestion {
  const w2 = rng.int(1, 5);
  const w1 = w2 + rng.int(1, 5);
  const t2 = rng.int(1, 5);
  const t1 = rng.int(t2, 9);
  const h2 = rng.int(1, 5);
  const h1 = rng.int(h2, 9);
  const aH = w1 * 100 + t1 * 10 + h1;
  const bH = w2 * 100 + t2 * 10 + h2;
  const diffH = aH - bH;
  const aStr = formatScaledDecimal(aH, 2, false);
  const bStr = formatScaledDecimal(bH, 2, false);
  const diffStr = formatScaledDecimal(diffH, 2, false);

  return {
    signature: `sup-sub-same:${aH}-${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Subtract the two decimals: ${aStr} − ${bStr}`,
      answerLines: 1,
      answer: diffStr,
      workingSteps: [
        `Line up the decimal points and subtract column by column.`,
        `${aStr} − ${bStr} = ${diffStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRoundNearestWhole(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(2, 24);
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const valH = whole * 100 + t * 10 + h;
  const valStr = formatScaledDecimal(valH, 2, false);
  const rounded = roundHToWhole(valH);

  return {
    signature: `sup-rnd-w:${valH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Round ${valStr} to the nearest whole number.`,
      answerLines: 1,
      answer: String(rounded),
      workingSteps: [
        `Look at the tenths digit in ${valStr}: it is ${t}.`,
        t >= 5
          ? `Since ${t} is 5 or more, round up to ${rounded}.`
          : `Since ${t} is less than 5, round down to ${rounded}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportBondPartWhole(qNum: number, rng: Rng): BuiltQuestion {
  const leftH = rng.pick([15, 25, 35, 45, 55, 65, 75, 85, 20, 30, 40, 60, 70, 80]);
  const rightH = 100 - leftH;
  const leftStr = formatScaledDecimal(leftH, 2, true);
  const rightStr = formatScaledDecimal(rightH, 2, true);

  return {
    signature: `sup-pwb:${leftH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Complete the part-whole bond to 1 (known part = ${leftStr}). What decimal completes the bond?`,
      visual: {
        type: 'part-whole-bond',
        whole: '1',
        leftPart: leftStr,
        rightPart: rightStr,
        missingSlot: 'right',
        alt: `Part-whole number bond with whole 1, left part ${leftStr}, and missing right part.`,
      },
      answerLines: 1,
      answer: rightStr,
      workingSteps: [
        `Subtract ${leftStr} from 1.00: 100 hundredths − ${leftH} hundredths = ${rightH} hundredths.`,
        `Missing part: ${rightStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMvrAddWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const picks = rng.shuffle(MVR_SHOP_ITEMS).slice(0, 2);
  const itemA = picks[0];
  const itemB = picks[1];
  const aH = Math.round(itemA.priceMvr * 100);
  const bH = Math.round(itemB.priceMvr * 100);
  const totalH = aH + bH;

  return {
    signature: `sup-mvr:${itemA.name}:${itemB.name}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `${student} buys a ${itemA.name.toLowerCase()} for ${formatMvr(aH / 100)} and a ${itemB.name.toLowerCase()} for ${formatMvr(bH / 100)}. What is the total cost?`,
      answerLines: 2,
      answer: formatMvr(totalH / 100),
      workingSteps: [
        `Add the two MVR amounts: ${formatScaledDecimal(aH, 2, false)} + ${formatScaledDecimal(bH, 2, false)}.`,
        `Total cost = ${formatMvr(totalH / 100)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreAddDifferentDpCounters(qNum: number, rng: Rng): BuiltQuestion {
  // Directly matches NIE p. 51-52: e.g. 1.3 + 3.52 using counters place-value chart
  // Keep digits <= 5 so circular counters stay crisp and compact
  const w1 = rng.int(1, 4);
  const t1 = rng.int(1, 5);
  const w2 = rng.int(1, 4);
  const t2 = rng.int(1, 9 - t1);
  const h2 = rng.int(2, 6);

  const aH = w1 * 100 + t1 * 10;
  const bH = w2 * 100 + t2 * 10 + h2;
  const sumH = aH + bH;
  const aStr = fmtH1dp(aH);
  const bStr = formatScaledDecimal(bH, 2, false);
  const sumStr = formatScaledDecimal(sumH, 2, false);

  return {
    signature: `core-cnt-add:${aH}+${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Use the place-value counters chart below to add ${aStr} + ${bStr}.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'counters',
        columns: ['1', '0.1', '0.01'],
        rows: [
          { label: aStr, values: [w1, t1, 0] },
          { label: bStr, values: [w2, t2, h2] },
        ],
        decimalPointAfterIndex: 0,
        alt: `Decimal place-value counters chart showing ${aStr} in the first row and ${bStr} in the second row.`,
      },
      answerLines: 2,
      answer: sumStr,
      workingSteps: [
        `Write ${aStr} as ${formatScaledDecimal(aH, 2, false)} so both numbers have 2 decimal places.`,
        `Combine counters in each column: ${w1 + w2} ones, ${t1 + t2} tenths, ${h2} hundredths = ${sumStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSubDifferentDp(qNum: number, rng: Rng): BuiltQuestion {
  // e.g. 12.4 - 3.75 = 8.65
  const w1 = rng.int(7, 18);
  const t1 = rng.int(1, 8);
  const w2 = rng.int(2, w1 - 2);
  const t2 = rng.int(1, 9);
  const h2 = rng.int(1, 9);
  const aH = w1 * 100 + t1 * 10;
  const bH = w2 * 100 + t2 * 10 + h2;
  const diffH = aH - bH;

  const aStr = fmtH1dp(aH);
  const bStr = formatScaledDecimal(bH, 2, false);
  const diffStr = formatScaledDecimal(diffH, 2, false);

  return {
    signature: `core-sub-diff:${aH}-${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${aStr} − ${bStr}. Remember to write a zero placeholder in the hundredths place before subtracting.`,
      answerLines: 2,
      answer: diffStr,
      workingSteps: [
        `Rewrite ${aStr} as ${formatScaledDecimal(aH, 2, false)} to align decimal places.`,
        `Subtract: ${formatScaledDecimal(aH, 2, false)} − ${bStr} = ${diffStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreAddRegrouping(qNum: number, rng: Rng): BuiltQuestion {
  const w1 = rng.int(2, 12);
  const w2 = rng.int(2, 12);
  const t1 = rng.int(5, 9);
  const t2 = rng.int(4, 9);
  const h1 = rng.int(5, 9);
  const h2 = rng.int(4, 9);
  const aH = w1 * 100 + t1 * 10 + h1;
  const bH = w2 * 100 + t2 * 10 + h2;
  const sumH = aH + bH;
  const aStr = formatScaledDecimal(aH, 2, false);
  const bStr = formatScaledDecimal(bH, 2, false);
  const sumStr = formatScaledDecimal(sumH, 2, false);

  return {
    signature: `core-add-reg:${aH}+${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Find the exact sum: ${aStr} + ${bStr}`,
      answerLines: 2,
      answer: sumStr,
      workingSteps: [
        `Add hundredths (${h1} + ${h2} = ${h1 + h2}, regroup 1 tenth), then tenths and ones.`,
        `${aStr} + ${bStr} = ${sumStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRound1dpAndEstimate(qNum: number, rng: Rng): BuiltQuestion {
  const isRoundOnly = rng.bool(0.5);
  if (isRoundOnly) {
    const whole = rng.int(3, 19);
    const t = rng.int(1, 8);
    const h = rng.int(1, 9);
    const valH = whole * 100 + t * 10 + h;
    const valStr = formatScaledDecimal(valH, 2, false);
    const roundedT = roundHToTenths(valH);
    const roundedStr = formatScaledDecimal(roundedT, 1, false);

    return {
      signature: `core-rnd1dp:${valH}`,
      question: {
        id: `naf523-q${qNum}`,
        number: qNum,
        prompt: `Round ${valStr} to 1 decimal place (the nearest tenth).`,
        answerLines: 1,
        answer: roundedStr,
        workingSteps: [
          `Look at the hundredths digit in ${valStr}: it is ${h}.`,
          h >= 5
            ? `Since ${h} ≥ 5, round the tenths digit up: ${roundedStr}.`
            : `Since ${h} < 5, keep the tenths digit: ${roundedStr}.`,
        ],
        marks: 1,
      },
    };
  }

  // Estimate by rounding to nearest whole, then compute exact sum
  const aH = rng.int(3, 9) * 100 + rng.int(15, 88);
  const bH = rng.int(2, 8) * 100 + rng.int(15, 88);
  const estA = roundHToWhole(aH);
  const estB = roundHToWhole(bH);
  const estSum = estA + estB;
  const exactSum = aH + bH;
  const aStr = formatScaledDecimal(aH, 2, false);
  const bStr = formatScaledDecimal(bH, 2, false);
  const exactStr = formatScaledDecimal(exactSum, 2, false);

  return {
    signature: `core-est-add:${aH}+${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Estimate ${aStr} + ${bStr} by rounding each number to the nearest whole number, then find the exact sum.`,
      answerLines: 2,
      answer: `Estimate: ${estSum}; Exact: ${exactStr}`,
      workingSteps: [
        `Round to nearest whole: ${aStr} ≈ ${estA} and ${bStr} ≈ ${estB}, so estimate = ${estA} + ${estB} = ${estSum}.`,
        `Exact sum: ${aStr} + ${bStr} = ${exactStr} (close to ${estSum}, so reasonable).`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrChangeWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const affordable = MVR_SHOP_ITEMS.filter((item) => item.priceMvr < 70);
  const item = rng.pick(affordable);
  const priceH = Math.round(item.priceMvr * 100);
  const noteMvr = priceH < 5000 ? 50 : 100;
  const paidH = noteMvr * 100;
  const changeH = paidH - priceH;

  return {
    signature: `core-mvr-chg:${item.name}:${noteMvr}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `At a shop in ${island.display}, ${student} buys a ${item.name.toLowerCase()} costing ${formatMvr(priceH / 100)} and pays with a MVR ${noteMvr} note. How much change should ${student} receive?`,
      answerLines: 2,
      answer: formatMvr(changeH / 100),
      workingSteps: [
        `Write MVR ${noteMvr} as ${formatScaledDecimal(paidH, 2, false)}.`,
        `Subtract: ${formatScaledDecimal(paidH, 2, false)} − ${formatScaledDecimal(priceH, 2, false)} = ${formatScaledDecimal(changeH, 2, false)}, so change = ${formatMvr(changeH / 100)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMetTempDifference(qNum: number, rng: Rng): BuiltQuestion {
  const pair = rng.shuffle(MET_SERVICE_HOTTEST_DAY_2024.readings).slice(0, 2);
  const [r1, r2] = pair;
  const high = r1.tempC >= r2.tempC ? r1 : r2;
  const low = r1.tempC >= r2.tempC ? r2 : r1;
  const highT = Math.round(high.tempC * 10);
  const lowT = Math.round(low.tempC * 10);
  const diffT = highT - lowT;

  return {
    signature: `core-met:${high.island}:${low.island}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `On 3 April 2024, the Maldives Meteorological Service recorded feels-like temperatures of ${formatScaledDecimal(highT, 1, false)}°C in ${high.island} and ${formatScaledDecimal(lowT, 1, false)}°C in ${low.island}. How much warmer was ${high.island} than ${low.island}?`,
      answerLines: 2,
      answer: `${formatScaledDecimal(diffT, 1, false)}°C`,
      workingSteps: [
        `Subtract the lower temperature from the higher temperature.`,
        `${formatScaledDecimal(highT, 1, false)} − ${formatScaledDecimal(lowT, 1, false)} = ${formatScaledDecimal(diffT, 1, false)}°C.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeMultiStepMvrBill(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const items = rng
    .shuffle(MVR_SHOP_ITEMS.filter((it) => it.priceMvr < 70))
    .slice(0, 2);
  const aH = Math.round(items[0].priceMvr * 100);
  const bH = Math.round(items[1].priceMvr * 100);
  const totalH = aH + bH;
  const paidMvr = totalH < 10000 ? 100 : 200;
  const changeH = paidMvr * 100 - totalH;
  const estTotal = roundHToWhole(aH) + roundHToWhole(bH);

  return {
    signature: `chal-bill:${items[0].name}:${items[1].name}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} buys a ${items[0].name.toLowerCase()} (${formatMvr(aH / 100)}) and a ${items[1].name.toLowerCase()} (${formatMvr(bH / 100)}), paying with MVR ${paidMvr}. Find the exact total cost and the change received.`,
      answerLines: 3,
      answer: `Total: ${formatMvr(totalH / 100)}; Change: ${formatMvr(changeH / 100)}`,
      workingSteps: [
        `Estimate total: MVR ${roundHToWhole(aH)} + MVR ${roundHToWhole(bH)} = MVR ${estTotal}.`,
        `Exact total: ${formatMvr(aH / 100)} + ${formatMvr(bH / 100)} = ${formatMvr(totalH / 100)}.`,
        `Change from MVR ${paidMvr}: ${formatScaledDecimal(paidMvr * 100, 2, false)} − ${formatScaledDecimal(totalH, 2, false)} = ${formatMvr(changeH / 100)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSubFromWhole(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(10, 25);
  const subW = rng.int(3, whole - 3);
  const subT = rng.int(1, 9);
  const subH = rng.int(1, 9);
  const aH = whole * 100;
  const bH = subW * 100 + subT * 10 + subH;
  const diffH = aH - bH;
  const bStr = formatScaledDecimal(bH, 2, false);
  const diffStr = formatScaledDecimal(diffH, 2, false);

  return {
    signature: `chal-sub-whole:${whole}-${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Subtract ${bStr} from the whole number ${whole} (${whole} − ${bStr}). Check your answer by rounding to the nearest whole number.`,
      answerLines: 2,
      answer: diffStr,
      workingSteps: [
        `Rewrite ${whole} as ${whole}.00 and regroup across the zeros.`,
        `${whole}.00 − ${bStr} = ${diffStr} (check: ${whole} − ${roundHToWhole(bH)} = ${whole - roundHToWhole(bH)}).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingNumberEquation(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const isAdd = rng.bool(0.5);
  if (isAdd) {
    const aH = rng.int(2, 7) * 100 + rng.int(12, 89);
    const missingH = rng.int(2, 6) * 100 + rng.int(11, 88);
    const totalH = aH + missingH;
    const aStr = formatScaledDecimal(aH, 2, false);
    const totalStr = formatScaledDecimal(totalH, 2, true);
    const missingStr = formatScaledDecimal(missingH, 2, false);

    return {
      signature: `chal-miss-add:${aH}:${totalH}`,
      question: {
        id: `naf523-q${qNum}`,
        number: qNum,
        prompt: `Find the missing decimal: ${aStr} + ___ = ${totalStr}`,
        answerLines: 2,
        answer: missingStr,
        workingSteps: [
          `Use the inverse operation (subtraction): ${formatScaledDecimal(totalH, 2, false)} − ${aStr}.`,
          `Missing decimal = ${missingStr}.`,
        ],
        marks: 2,
      },
    };
  }

  const subH = rng.int(2, 6) * 100 + rng.int(15, 85);
  const resH = rng.int(3, 8) * 100 + rng.int(15, 85);
  const startH = subH + resH;
  const subStr = formatScaledDecimal(subH, 2, false);
  const resStr = formatScaledDecimal(resH, 2, false);
  const startStr = formatScaledDecimal(startH, 2, false);

  return {
    signature: `chal-miss-sub:${subH}:${resH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Find the missing starting decimal: ___ − ${subStr} = ${resStr}`,
      answerLines: 2,
      answer: startStr,
      workingSteps: [
        `Use the inverse operation (addition): ${resStr} + ${subStr}.`,
        `Missing starting decimal = ${startStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeEstimateSubReasonableness(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const aH = rng.int(12, 24) * 100 + rng.int(1, 8) * 10; // 1 d.p.
  const bH = rng.int(4, 10) * 100 + rng.int(12, 89); // 2 d.p.
  const diffH = aH - bH;
  const estA = roundHToWhole(aH);
  const estB = roundHToWhole(bH);
  const estDiff = estA - estB;
  const aStr = fmtH1dp(aH);
  const bStr = formatScaledDecimal(bH, 2, false);
  const diffStr = formatScaledDecimal(diffH, 2, false);

  return {
    signature: `chal-est-sub:${aH}-${bH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `First estimate ${aStr} − ${bStr} by rounding both numbers to the nearest whole number, then calculate the exact difference.`,
      answerLines: 2,
      answer: `Estimate: ${estDiff}; Exact: ${diffStr}`,
      workingSteps: [
        `Round: ${aStr} ≈ ${estA}, ${bStr} ≈ ${estB} → estimate = ${estA} − ${estB} = ${estDiff}.`,
        `Exact: ${formatScaledDecimal(aH, 2, false)} − ${bStr} = ${diffStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBondToFiveOrTen(qNum: number, rng: Rng): BuiltQuestion {
  const targetWhole = rng.pick([5, 10] as const);
  const targetH = targetWhole * 100;
  const leftH = rng.int(1, targetWhole - 2) * 100 + rng.int(12, 88);
  const rightH = targetH - leftH;
  const leftStr = formatScaledDecimal(leftH, 2, false);
  const rightStr = formatScaledDecimal(rightH, 2, false);

  return {
    signature: `chal-bond:${targetWhole}:${leftH}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `Complete the decimal part-whole bond to ${targetWhole} (known part = ${leftStr}).`,
      visual: {
        type: 'part-whole-bond',
        whole: String(targetWhole),
        leftPart: leftStr,
        rightPart: rightStr,
        missingSlot: 'right',
        alt: `Part-whole number bond with whole ${targetWhole}, left part ${leftStr}, and missing right part.`,
      },
      answerLines: 2,
      answer: rightStr,
      workingSteps: [
        `Subtract ${leftStr} from ${targetWhole}.00.`,
        `${targetWhole}.00 − ${leftStr} = ${rightStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMeasurementMultiStep(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const totalM = rng.int(8, 12);
  const cut1H = rng.int(2, 3) * 100 + rng.int(15, 85);
  const cut2H = rng.int(1, 3) * 100 + rng.int(1, 9) * 10; // 1 d.p.
  const usedH = cut1H + cut2H;
  const remH = totalM * 100 - usedH;

  const cut1Str = formatScaledDecimal(cut1H, 2, false);
  const cut2Str = fmtH1dp(cut2H);
  const usedStr = formatScaledDecimal(usedH, 2, false);
  const remStr = formatScaledDecimal(remH, 2, false);

  return {
    signature: `chal-rope:${totalM}:${cut1H}:${cut2H}`,
    question: {
      id: `naf523-q${qNum}`,
      number: qNum,
      prompt: `For a boat-building project in ${island.display}, ${student} cuts pieces of ${cut1Str} m and ${cut2Str} m from a ${totalM} m rope. How much rope is left?`,
      answerLines: 3,
      answer: `${remStr} m`,
      workingSteps: [
        `Total rope cut: ${cut1Str} + ${formatScaledDecimal(cut2H, 2, false)} = ${usedStr} m.`,
        `Remaining rope: ${totalM}.00 − ${usedStr} = ${remStr} m.`,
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
    buildSupportBondToOneGrid,
    buildSupportAddSameDp,
    buildSupportSubSameDp,
    buildSupportRoundNearestWhole,
    buildSupportBondPartWhole,
    buildSupportMvrAddWordProblem,
  ],
  core: [
    buildCoreAddDifferentDpCounters,
    buildCoreSubDifferentDp,
    buildCoreAddRegrouping,
    buildCoreRound1dpAndEstimate,
    buildCoreMvrChangeWordProblem,
    buildCoreMetTempDifference,
  ],
  challenge: [
    buildChallengeMultiStepMvrBill,
    buildChallengeSubFromWhole,
    buildChallengeMissingNumberEquation,
    buildChallengeEstimateSubReasonableness,
    buildChallengeBondToFiveOrTen,
    buildChallengeMeasurementMultiStep,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Complete the decimal bonds to 1, align decimal points to add or subtract 2-decimal-place numbers, and round to the nearest whole number.',
  core:
    'Add and subtract decimals with the same or different decimal places, round to estimate answers, and solve Maldivian money and temperature problems.',
  challenge:
    'Solve multi-step decimal money and measurement problems, subtract from whole numbers with regrouping, and check reasonableness by rounding.',
};

export const naf523Generator: GeneratorModule = {
  outcomeCode: 'NAF523',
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
        'Why must we align the decimal points before adding 1.3 + 3.52? What goes wrong if we align the last digits instead?',
        'How does rounding to the nearest whole number help you catch a misplaced decimal point in your answer?',
        'Explain how decimal bonds to 1 help you calculate change in MVR and Laari quickly.',
      ],
    };
  },
};
