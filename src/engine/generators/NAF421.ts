import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MVR_SHOP_ITEMS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
import { formatScaledDecimal, toMixedNumber } from '../fractions';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { mvrBreakdown } from '../visualVariety';

/**
 * NAF421 (Grade 4 — Fractions and decimals (F), NIE p. 37):
 * "Express the amount of money using decimal notations and record remainders
 * (division) as fractions and decimals."
 *
 * Covers:
 * - NAF421.a: Maldivian Rufiyaa & Laari in fraction & MVR decimal notation
 *   (e.g. 4 Rufiyaa 25 Laari = 4 25/100 = MVR 4.25), and division remainders
 *   using friendly divisors {2, 4, 5, 10} recorded as simplified mixed fractions
 *   AND exact terminating decimals (e.g. 35 ÷ 4 = 8 3/4 = 8.75).
 * - NAF421.b: Value-for-money and best-buy unit-price comparisons.
 * - NAF421.c: Wise, responsible spending and avoiding waste (budgeting & saving).
 * - NAF421.d: Real-life MVR shopping bills, change, and rounding estimation.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

type FriendlyDivisor = 2 | 4 | 5 | 10;

function divideExactTerminating(dividend: number, divisor: FriendlyDivisor): {
  quotient: number;
  remainder: number;
  mixedText: string;
  decimalText: string;
  mvrText: string;
} {
  const quotient = Math.floor(dividend / divisor);
  const remainder = dividend % divisor;
  const mixed = toMixedNumber(dividend, divisor);
  // 100 is divisible by 2, 4, 5, and 10, so (dividend * 100) / divisor is always an exact integer.
  const hundredths = (dividend * 100) / divisor;
  const decimalText = formatScaledDecimal(hundredths, 2, true);
  const mvrText = formatMvr(hundredths / 100);
  return {
    quotient,
    remainder,
    mixedText: mixed.text,
    decimalText,
    mvrText,
  };
}

function pickDividendWithRemainder(
  rng: Rng,
  divisor: FriendlyDivisor,
  minQ: number,
  maxQ: number,
): number {
  const q = rng.int(minQ, maxQ);
  const r = rng.int(1, divisor - 1);
  return q * divisor + r;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportRufiyaaLaariToDecimal(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const rufiyaa = rng.int(2, 25);
  const laari = rng.pick([10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95] as const);
  const mvrStr = formatMvr((rufiyaa * 100 + laari) / 100);
  const fracStr = `${rufiyaa} ${laari}/100`;

  return {
    signature: `sup-rl-to-dec:${rufiyaa}:${laari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Write ${rufiyaa} Rufiyaa and ${laari} Laari (shown below) as a fraction (out of 100) and in MVR decimal notation.`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(rufiyaa * 100 + laari),
        alt: `Maldivian Rufiyaa notes and Laari coins totalling ${mvrStr}.`,
      },
      answerLines: 1,
      answer: `${fracStr} = ${mvrStr}`,
      workingSteps: [
        `100 Laari = 1 Rufiyaa, so ${laari} Laari = ${laari}/100 Rufiyaa.`,
        `Together: ${fracStr} = ${mvrStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDecimalToRufiyaaLaari(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const rufiyaa = rng.int(3, 30);
  const laari = rng.pick([10, 20, 25, 30, 40, 50, 60, 75, 80, 90] as const);
  const mvrStr = formatMvr((rufiyaa * 100 + laari) / 100);

  return {
    signature: `sup-dec-to-rl:${rufiyaa}:${laari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Express ${mvrStr} in Rufiyaa and Laari, and as a mixed fraction in hundredths.`,
      answerLines: 1,
      answer: `${rufiyaa} Rufiyaa ${laari} Laari (${rufiyaa} ${laari}/100)`,
      workingSteps: [
        `The whole number before the decimal point is ${rufiyaa} Rufiyaa.`,
        `The two digits after the decimal point represent ${laari} Laari (${laari}/100 Rufiyaa).`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDivRemFriendly(qNum: number, rng: Rng): BuiltQuestion {
  const divisor: FriendlyDivisor = rng.pick([2, 4] as const);
  const dividend = pickDividendWithRemainder(rng, divisor, 3, 9);
  const res = divideExactTerminating(dividend, divisor);

  return {
    signature: `sup-div:${dividend}/${divisor}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Divide ${dividend} ÷ ${divisor}. Record the answer as a simplified mixed fraction and as a decimal.`,
      answerLines: 2,
      answer: `${res.mixedText} = ${res.decimalText}`,
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${res.quotient} remainder ${res.remainder}, which is ${res.quotient} ${res.remainder}/${divisor}${res.mixedText !== `${res.quotient} ${res.remainder}/${divisor}` ? ` = ${res.mixedText}` : ''}.`,
        `Convert the fraction remainder to a decimal: ${res.mixedText} = ${res.decimalText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPartWholeMvr(qNum: number, rng: Rng): BuiltQuestion {
  const rufiyaa = rng.int(4, 18);
  const laari = rng.pick([25, 50, 75, 20, 40, 60, 80] as const);
  const totalStr = formatMvr((rufiyaa * 100 + laari) / 100);
  const wholeStr = formatMvr(rufiyaa);
  const laariStr = formatMvr(laari / 100);

  return {
    signature: `sup-pw-mvr:${rufiyaa}:${laari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Complete the MVR money bond for ${totalStr} by writing the missing Laari part in MVR decimal notation.`,
      visual: {
        type: 'part-whole-bond',
        whole: totalStr,
        leftPart: wholeStr,
        rightPart: laariStr,
        missingSlot: 'right',
        alt: `Part-whole money bond with whole ${totalStr}, left part ${wholeStr}, and missing right part.`,
      },
      answerLines: 1,
      answer: laariStr,
      workingSteps: [
        `${totalStr} is made of ${rufiyaa} Rufiyaa (${wholeStr}) and ${laari} Laari.`,
        `Write ${laari} Laari in decimal MVR notation: ${laariStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSimpleTransaction(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const affordable = MVR_SHOP_ITEMS.filter((it) => it.priceMvr <= 45);
  const [item1, item2] = rng.shuffle(affordable).slice(0, 2);
  const p1Laari = Math.round(item1.priceMvr * 100);
  const p2Laari = Math.round(item2.priceMvr * 100);
  const totalLaari = p1Laari + p2Laari;

  return {
    signature: `sup-tx:${item1.name}:${item2.name}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `${student} buys a ${item1.name.toLowerCase()} (${formatMvr(p1Laari / 100)}) and a ${item2.name.toLowerCase()} (${formatMvr(p2Laari / 100)}). What is the total cost in MVR?`,
      answerLines: 2,
      answer: formatMvr(totalLaari / 100),
      workingSteps: [
        `Add Rufiyaa and Laari carefully: ${formatMvr(p1Laari / 100)} + ${formatMvr(p2Laari / 100)}.`,
        `Total cost = ${formatMvr(totalLaari / 100)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWiseSpendingChoice(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const item = rng.pick([
    'geometry set',
    'water bottle',
    'storybook',
    'pencil box',
    'exercise book pack',
  ] as const);
  const lowLaari = rng.pick([2450, 3250, 3800, 4225, 4850, 5475] as const);
  const diffLaari = rng.pick([250, 350, 425, 550, 625] as const);
  const highLaari = lowLaari + diffLaari;

  return {
    signature: `sup-wise:${item}:${lowLaari}:${diffLaari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `To spend money wisely in ${island.display}, ${student} compares prices for the same ${item}: Shop A charges ${formatMvr(highLaari / 100)} and Shop B charges ${formatMvr(lowLaari / 100)}. How much does ${student} save by choosing Shop B?`,
      answerLines: 2,
      answer: formatMvr(diffLaari / 100),
      workingSteps: [
        `Subtract the lower price from the higher price: ${formatMvr(highLaari / 100)} − ${formatMvr(lowLaari / 100)}.`,
        `Choosing Shop B saves ${formatMvr(diffLaari / 100)}, which can be saved for future needs.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreDivRemFriendly(qNum: number, rng: Rng): BuiltQuestion {
  const divisor: FriendlyDivisor = rng.pick([2, 4, 5, 10] as const);
  const dividend = pickDividendWithRemainder(rng, divisor, 4, 15);
  const res = divideExactTerminating(dividend, divisor);

  return {
    signature: `core-div:${dividend}/${divisor}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${dividend} ÷ ${divisor}. Record the answer as a simplified mixed fraction and as a decimal.`,
      answerLines: 2,
      answer: `${res.mixedText} = ${res.decimalText}`,
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${res.quotient} R ${res.remainder}, giving ${res.quotient} ${res.remainder}/${divisor}${res.mixedText !== `${res.quotient} ${res.remainder}/${divisor}` ? ` = ${res.mixedText}` : ''}.`,
        `Write the fractional remainder as a decimal: ${res.mixedText} = ${res.decimalText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDivRemWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const divisor: FriendlyDivisor = rng.pick([4, 5, 10] as const);
  const dividend = pickDividendWithRemainder(rng, divisor, 5, 14);
  const res = divideExactTerminating(dividend, divisor);

  return {
    signature: `core-div-word:${dividend}/${divisor}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `${student} shares ${dividend} m of rope equally into ${divisor} pieces for a school project. Write the length of each piece as a mixed fraction and as a decimal.`,
      answerLines: 2,
      answer: `${res.mixedText} m = ${res.decimalText} m`,
      workingSteps: [
        `Divide ${dividend} ÷ ${divisor} = ${res.quotient} with remainder ${res.remainder} → ${res.mixedText} m.`,
        `Convert the remainder fraction to a decimal: ${res.decimalText} m.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRufiyaaLaariZeroPlaceholder(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const rufiyaa = rng.int(3, 45);
  const laari = rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9] as const);
  const mvrStr = formatMvr((rufiyaa * 100 + laari) / 100);
  const fracStr = `${rufiyaa} ${laari}/100`;

  return {
    signature: `core-rl-zero:${rufiyaa}:${laari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Write ${rufiyaa} Rufiyaa and ${laari} Laari (shown below) as a fraction (out of 100) and in MVR decimal notation. Watch the tenths placeholder!`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(rufiyaa * 100 + laari),
        alt: `Maldivian Rufiyaa notes and Laari coins totalling ${mvrStr}.`,
      },
      answerLines: 1,
      answer: `${fracStr} = ${mvrStr}`,
      workingSteps: [
        `${laari} Laari is ${laari}/100 of a Rufiyaa (0 tenths and ${laari} hundredths).`,
        `Insert 0 in the tenths place: ${fracStr} = ${mvrStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrBillAndChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const pool = MVR_SHOP_ITEMS.filter((it) => it.priceMvr <= 45);
  const [item1, item2] = rng.shuffle(pool).slice(0, 2);
  const p1 = Math.round(item1.priceMvr * 100);
  const p2 = Math.round(item2.priceMvr * 100);
  const total = p1 + p2;
  const paid = total < 5000 ? 5000 : 10000;
  const change = paid - total;

  return {
    signature: `core-bill:${item1.name}:${item2.name}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `${student} buys a ${item1.name.toLowerCase()} (${formatMvr(p1 / 100)}) and a ${item2.name.toLowerCase()} (${formatMvr(p2 / 100)}), and pays with ${formatMvr(paid / 100)}. How much change should ${student} receive?`,
      answerLines: 2,
      answer: formatMvr(change / 100),
      workingSteps: [
        `Total bill: ${formatMvr(p1 / 100)} + ${formatMvr(p2 / 100)} = ${formatMvr(total / 100)}.`,
        `Change: ${formatMvr(paid / 100)} − ${formatMvr(total / 100)} = ${formatMvr(change / 100)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePartWholeMvrChange(qNum: number, rng: Rng): BuiltQuestion {
  const paidRufiyaa = rng.pick([20, 50, 100] as const);
  const paidLaari = paidRufiyaa * 100;
  const costLaari =
    paidRufiyaa === 20
      ? rng.pick([1225, 1375, 1450, 1625, 1780] as const)
      : paidRufiyaa === 50
        ? rng.pick([2850, 3125, 3475, 3760, 4125, 4350] as const)
        : rng.pick([5825, 6450, 7275, 7840, 8325, 8650] as const);
  const changeLaari = paidLaari - costLaari;

  return {
    signature: `core-pw-chg:${paidLaari}:${costLaari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Complete the shopping part-whole bond below to find the exact change in MVR from ${formatMvr(paidLaari / 100)}.`,
      visual: {
        type: 'part-whole-bond',
        whole: formatMvr(paidLaari / 100),
        leftPart: formatMvr(costLaari / 100),
        rightPart: formatMvr(changeLaari / 100),
        missingSlot: 'right',
        alt: `Part-whole money bond with total ${formatMvr(paidLaari / 100)}, cost ${formatMvr(costLaari / 100)}, and missing change.`,
      },
      answerLines: 2,
      answer: formatMvr(changeLaari / 100),
      workingSteps: [
        `Subtract the cost from the amount paid: ${formatMvr(paidLaari / 100)} − ${formatMvr(costLaari / 100)}.`,
        `Change = ${formatMvr(changeLaari / 100)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreBestBuyTwoPack(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const item = rng.pick([
    'mango juice packs',
    'exercise books',
    'packets of biscuits',
    'canned tuna tins',
    'bottles of drinking water',
  ] as const);
  const packSize: FriendlyDivisor = rng.pick([4, 5] as const);
  // Pick a pack total in whole Rufiyaa so packTotal ÷ packSize is a clean terminating MVR decimal
  const packTotalRuf = pickDividendWithRemainder(rng, packSize, 6, 12);
  const unitLaari = (packTotalRuf * 100) / packSize;
  const singleLaari = unitLaari + rng.pick([50, 75, 100, 125, 150] as const);

  return {
    signature: `core-best:${item}:${packSize}:${packTotalRuf}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `A shop in ${island.display} sells ${item} individually for ${formatMvr(singleLaari / 100)} each, or a pack of ${packSize} for ${formatMvr(packTotalRuf)}. Find the unit price of the pack and state which is better value for money.`,
      answerLines: 2,
      answer: `Pack of ${packSize} (${formatMvr(unitLaari / 100)} each)`,
      workingSteps: [
        `Unit price in the pack: ${packTotalRuf} ÷ ${packSize} = ${formatMvr(unitLaari / 100)} each.`,
        `Since ${formatMvr(unitLaari / 100)} < ${formatMvr(singleLaari / 100)}, buying the pack of ${packSize} is better value for money.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeDivRemLarger(qNum: number, rng: Rng): BuiltQuestion {
  const divisor: FriendlyDivisor = rng.pick([4, 5, 10] as const);
  const dividend = pickDividendWithRemainder(rng, divisor, 16, 42);
  const res = divideExactTerminating(dividend, divisor);

  return {
    signature: `chal-div:${dividend}/${divisor}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Compute ${dividend} ÷ ${divisor} and record the answer as both a simplified mixed fraction and an exact decimal.`,
      answerLines: 2,
      answer: `${res.mixedText} = ${res.decimalText}`,
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${res.quotient} R ${res.remainder} → ${res.mixedText}.`,
        `Convert the remainder fraction to hundredths/tenths: ${res.mixedText} = ${res.decimalText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBestBuyComparePacks(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const item = rng.pick([
    'notebooks',
    'juice cartons',
    'tuna tins',
    'water bottles',
    'snack packs',
  ] as const);
  // Pack A: 4 items for totalA Rufiyaa; Pack B: 5 items for totalB Rufiyaa
  // Ensure distinct unit prices in exact Laari
  const baseUnitRuf = rng.int(7, 14);
  const totalA = baseUnitRuf * 4 + rng.pick([1, 2, 3] as const); // exact .25, .50, .75
  const unitALaari = (totalA * 100) / 4;
  const totalB = baseUnitRuf * 5 + rng.pick([1, 2, 3, 4] as const); // exact .20, .40, .60, .80
  const unitBLaari = (totalB * 100) / 5;
  // Since .25/.50/.75 never equals .20/.40/.60/.80, unitALaari !== unitBLaari is guaranteed!
  const betterPack = unitALaari < unitBLaari ? 'Pack A' : 'Pack B';
  const diffLaari = Math.abs(unitALaari - unitBLaari);

  return {
    signature: `chal-best2:${item}:${totalA}:${totalB}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Compare two offers for ${item}: Pack A has 4 for ${formatMvr(totalA)}, and Pack B has 5 for ${formatMvr(totalB)}. Which pack is the better buy, and how much does it save per item?`,
      answerLines: 2,
      answer: `${betterPack} (saves ${formatMvr(diffLaari / 100)} per item)`,
      workingSteps: [
        `Pack A unit price: ${totalA} ÷ 4 = ${formatMvr(unitALaari / 100)} each. Pack B unit price: ${totalB} ÷ 5 = ${formatMvr(unitBLaari / 100)} each.`,
        `${betterPack} is cheaper by ${formatMvr(diffLaari / 100)} per item.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiItemChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const qty = rng.pick([2, 3] as const);
  const cheapItems = MVR_SHOP_ITEMS.filter((it) => it.priceMvr <= 25);
  const otherItems = MVR_SHOP_ITEMS.filter(
    (it) => it.priceMvr > 25 && it.priceMvr <= 70,
  );
  const item1 = rng.pick(cheapItems);
  const item2 = rng.pick(otherItems);
  const p1 = Math.round(item1.priceMvr * 100);
  const p2 = Math.round(item2.priceMvr * 100);
  const total = qty * p1 + p2;
  const paid = total < 10000 ? 10000 : 20000;
  const change = paid - total;

  return {
    signature: `chal-multi:${qty}:${item1.name}:${item2.name}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${qty} ${item1.name.toLowerCase()}s at ${formatMvr(p1 / 100)} each and 1 ${item2.name.toLowerCase()} at ${formatMvr(p2 / 100)}, paying with ${formatMvr(paid / 100)}. Find the total bill and the change.`,
      answerLines: 2,
      answer: `Total ${formatMvr(total / 100)}; Change ${formatMvr(change / 100)}`,
      workingSteps: [
        `Cost of ${qty} ${item1.name.toLowerCase()}s: ${qty} × ${formatMvr(p1 / 100)} = ${formatMvr((qty * p1) / 100)}.`,
        `Total bill: ${formatMvr((qty * p1) / 100)} + ${formatMvr(p2 / 100)} = ${formatMvr(total / 100)}.`,
        `Change from ${formatMvr(paid / 100)}: ${formatMvr(change / 100)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeWiseSpendingBudget(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const budgetLaari = rng.pick([10000, 12000, 15000] as const);
  const saveGoalLaari = rng.pick([2500, 3000, 3500] as const);
  const p1Laari = rng.pick([3250, 3875, 4225, 4650] as const);
  const p2Laari = rng.pick([2850, 3425, 3975, 4450] as const);
  const spentLaari = p1Laari + p2Laari;
  const leftLaari = budgetLaari - spentLaari;
  const metGoal = leftLaari >= saveGoalLaari;

  return {
    signature: `chal-budget:${budgetLaari}:${saveGoalLaari}:${p1Laari}:${p2Laari}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Practising responsible spending (avoiding waste), ${student} budgets ${formatMvr(budgetLaari / 100)} and plans to save at least ${formatMvr(saveGoalLaari / 100)}. After buying school books (${formatMvr(p1Laari / 100)}) and a bag (${formatMvr(p2Laari / 100)}), how much remains and is the savings goal met?`,
      answerLines: 2,
      answer: `${formatMvr(leftLaari / 100)} remaining (${metGoal ? 'Yes, goal met' : 'No, goal not met'})`,
      workingSteps: [
        `Total spent: ${formatMvr(p1Laari / 100)} + ${formatMvr(p2Laari / 100)} = ${formatMvr(spentLaari / 100)}.`,
        `Remaining: ${formatMvr(budgetLaari / 100)} − ${formatMvr(spentLaari / 100)} = ${formatMvr(leftLaari / 100)}.`,
        `Compare with ${formatMvr(saveGoalLaari / 100)} goal: ${metGoal ? 'goal is met.' : 'short of the goal.'}`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSplitBillMvr(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const friends: FriendlyDivisor = rng.pick([4, 5] as const);
  const billRuf = pickDividendWithRemainder(rng, friends, 14, 32);
  const res = divideExactTerminating(billRuf, friends);

  return {
    signature: `chal-split:${billRuf}/${friends}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `${friends} students in ${island.display} share a canteen bill of ${formatMvr(billRuf)} equally. Express each student's share as a simplified mixed fraction and in MVR decimal notation.`,
      answerLines: 2,
      answer: `${res.mixedText} Rufiyaa = ${res.mvrText}`,
      workingSteps: [
        `Divide ${billRuf} ÷ ${friends} = ${res.quotient} R ${res.remainder} → ${res.mixedText} Rufiyaa.`,
        `Convert to MVR decimal notation: ${res.mvrText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeEstimateThenExactMvr(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const pool = MVR_SHOP_ITEMS.filter(
    (it) => it.priceMvr <= 70 && Math.round(it.priceMvr * 100) % 100 !== 0,
  );
  const [it1, it2, it3] = rng.shuffle(pool).slice(0, 3);
  const p1 = Math.round(it1.priceMvr * 100);
  const p2 = Math.round(it2.priceMvr * 100);
  const p3 = Math.round(it3.priceMvr * 100);
  const est =
    Math.round(p1 / 100) + Math.round(p2 / 100) + Math.round(p3 / 100);
  const exact = p1 + p2 + p3;

  return {
    signature: `chal-est:${[it1.name, it2.name, it3.name].sort().join('|')}`,
    question: {
      id: `naf421-q${qNum}`,
      number: qNum,
      prompt: `Estimate the total cost of ${formatMvr(p1 / 100)}, ${formatMvr(p2 / 100)}, and ${formatMvr(p3 / 100)} by rounding each to the nearest Rufiyaa, then find the exact total in MVR.`,
      answerLines: 2,
      answer: `Estimate ${formatMvr(est)}; Exact ${formatMvr(exact / 100)}`,
      workingSteps: [
        `Round each to the nearest Rufiyaa: ${Math.round(p1 / 100)} + ${Math.round(p2 / 100)} + ${Math.round(p3 / 100)} = ${formatMvr(est)}.`,
        `Add exact Laari and Rufiyaa: ${formatMvr(exact / 100)}.`,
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
    buildSupportRufiyaaLaariToDecimal,
    buildSupportDecimalToRufiyaaLaari,
    buildSupportDivRemFriendly,
    buildSupportPartWholeMvr,
    buildSupportSimpleTransaction,
    buildSupportWiseSpendingChoice,
  ],
  core: [
    buildCoreDivRemFriendly,
    buildCoreDivRemWordProblem,
    buildCoreRufiyaaLaariZeroPlaceholder,
    buildCoreMvrBillAndChange,
    buildCorePartWholeMvrChange,
    buildCoreBestBuyTwoPack,
  ],
  challenge: [
    buildChallengeDivRemLarger,
    buildChallengeBestBuyComparePacks,
    buildChallengeMultiItemChange,
    buildChallengeWiseSpendingBudget,
    buildChallengeSplitBillMvr,
    buildChallengeEstimateThenExactMvr,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Write Rufiyaa and Laari amounts as fractions and MVR decimals, record simple division remainders as decimals, and solve everyday MVR shopping problems.',
  core:
    'Record division remainders (÷2, ÷4, ÷5, ÷10) as simplified mixed fractions and terminating decimals, calculate MVR bills and change, and compare value for money.',
  challenge:
    'Solve larger division-remainder problems, compare unit prices for best buys, estimate and calculate multi-item MVR bills, and evaluate wise-spending budgets.',
};

export const naf421Generator: GeneratorModule = {
  outcomeCode: 'NAF421',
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

      for (let attempt = 0; attempt < 30; attempt++) {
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
          const candidate = fallbackBuilder(i + 1, rng);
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
        'Why is 4 Rufiyaa and 5 Laari written as MVR 4.05 instead of MVR 4.5?',
        'How does converting a division remainder like 3/4 into 75/100 help you write the exact decimal 0.75?',
        'Why is checking unit price (value for money) and avoiding wasteful spending important in daily life and in Islamic teachings?',
      ],
    };
  },
};
