import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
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
 * NAO512 (Grade 5 — Four operations (O)):
 * "Multiply up to 4 digits by 2 digits using personal strategies."
 *
 * Covers Area Model (3×2 and 4×2), splitting strategy, multiplication patterns,
 * compensation/doubling-halving, missing partial-product reasoning, and
 * Maldivian MVR wholesale & fishery export crate word problems.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface WholesaleItem {
  singular: string;
  plural: string;
  minPrice: number;
  maxPrice: number;
}

const WHOLESALE_ITEMS: readonly WholesaleItem[] = [
  { singular: 'box of school textbooks', plural: 'boxes of school textbooks', minPrice: 1250, maxPrice: 3850 },
  { singular: 'solar street lamp', plural: 'solar street lamps', minPrice: 1450, maxPrice: 4650 },
  { singular: 'classroom desk set', plural: 'classroom desk sets', minPrice: 1125, maxPrice: 3250 },
  { singular: 'carton of exercise books', plural: 'cartons of exercise books', minPrice: 1050, maxPrice: 2850 },
  { singular: 'water filtration unit', plural: 'water filtration units', minPrice: 1650, maxPrice: 4950 },
  { singular: 'sports equipment kit', plural: 'sports equipment kits', minPrice: 1320, maxPrice: 3680 },
] as const;

const SUPPORT_WHOLESALE_ITEMS: readonly WholesaleItem[] = [
  { singular: 'carton of notebooks', plural: 'cartons of notebooks', minPrice: 145, maxPrice: 485 },
  { singular: 'box of canned tuna', plural: 'boxes of canned tuna', minPrice: 215, maxPrice: 540 },
  { singular: 'pack of storybooks', plural: 'packs of storybooks', minPrice: 165, maxPrice: 425 },
  { singular: 'crate of mango juice', plural: 'crates of mango juice', minPrice: 135, maxPrice: 395 },
  { singular: 'school science kit', plural: 'school science kits', minPrice: 225, maxPrice: 645 },
] as const;

const FISHERY_EXPORTS = [
  { product: 'skipjack tuna tins', container: 'export crate', plural: 'export crates', unit: 'tins' },
  { product: 'dried tuna packs', container: 'shipping carton', plural: 'shipping cartons', unit: 'packs' },
  { product: 'chilled reef fish', container: 'insulated ice box', plural: 'insulated ice boxes', unit: 'kg' },
  { product: 'yellowfin tuna fillets', container: 'cold-storage crate', plural: 'cold-storage crates', unit: 'kg' },
] as const;

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

export function partitionNumber(n: number): number[] {
  const str = String(n);
  const parts: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const digit = Number(str[i]);
    if (digit !== 0) {
      parts.push(digit * Math.pow(10, str.length - 1 - i));
    }
  }
  return parts;
}

function randomNonZeroDigitNumber(
  rng: Rng,
  digitCount: 2 | 3 | 4,
  firstMin = 1,
  firstMax = 9,
): number {
  let value = rng.int(firstMin, firstMax);
  for (let i = 1; i < digitCount; i++) {
    value = value * 10 + rng.int(1, 9);
  }
  return value;
}

function computePartialProducts(
  topParts: readonly number[],
  leftParts: readonly number[],
): number[] {
  const results: number[] = [];
  for (const left of leftParts) {
    for (const top of topParts) {
      results.push(top * left);
    }
  }
  return results;
}

function buildCompactAreaSteps(
  a: number,
  b: number,
  topParts: readonly number[],
  leftParts: readonly number[],
): string[] {
  const product = a * b;
  const rowTotals = leftParts.map((left) => {
    const rowSum = topParts.reduce((acc, top) => acc + top * left, 0);
    return `${formatNumber(a)} × ${left} = ${formatNumber(rowSum)}`;
  });
  return [
    `Partition ${formatNumber(a)} = ${topParts.map(formatNumber).join(' + ')} and ${b} = ${leftParts.join(' + ')}.`,
    `Row totals: ${rowTotals.join('; ')}.`,
    `Add all partial products: ${formatNumber(product)}.`,
  ];
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (3-digit × 2-digit, guided & blank area models, patterns)
// ---------------------------------------------------------------------------

function buildSupportGuidedAreaModel(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 3, 1, 5);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 3);
  const topParts = partitionNumber(a);
  const leftParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `sup-guided:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Add the partial products in the area model to find ${formatNumber(a)} × ${b}.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: true,
        alt: `Guided area model for ${a} × ${b} with top parts ${topParts.join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 1,
      answer: formatNumber(product),
      workingSteps: buildCompactAreaSteps(a, b, topParts, leftParts),
      marks: 1,
    },
  };
}

function buildSupportBlankAreaModel(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 3, 1, 6);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 4);
  const topParts = partitionNumber(a);
  const leftParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `sup-blank:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Complete the area model to calculate ${formatNumber(a)} × ${b}.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `Blank area model for ${a} × ${b} with top parts ${topParts.join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: buildCompactAreaSteps(a, b, topParts, leftParts),
      marks: 2,
    },
  };
}

function buildSupportPattern(qNum: number, rng: Rng): BuiltQuestion {
  const baseA = rng.int(12, 48);
  const baseB = rng.int(12, 29);
  const baseProduct = baseA * baseB;
  const scaledA = baseA * 10;
  const scaledProduct = scaledA * baseB;

  return {
    signature: `sup-pat:${baseA}x${baseB}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Given ${baseA} × ${baseB} = ${formatNumber(baseProduct)}, use the multiplication pattern to find ${formatNumber(scaledA)} × ${baseB}.`,
      answerLines: 1,
      answer: formatNumber(scaledProduct),
      workingSteps: [
        `${formatNumber(scaledA)} is 10 times larger than ${baseA}.`,
        `Multiply ${formatNumber(baseProduct)} by 10 to get ${formatNumber(scaledProduct)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSplitting(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 3, 1, 7);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 4);
  const bParts = partitionNumber(b);
  const tensProd = a * bParts[0];
  const onesProd = a * bParts[1];
  const product = a * b;

  return {
    signature: `sup-split:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Use the splitting strategy to calculate ${formatNumber(a)} × ${b}.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `Split ${b} into ${bParts[0]} + ${bParts[1]}.`,
        `(${a} × ${bParts[0]}) + (${a} × ${bParts[1]}) = ${formatNumber(tensProd)} + ${formatNumber(onesProd)} = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportFisheryWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const exp = rng.pick(FISHERY_EXPORTS);
  const perCrate = rng.int(115, 385);
  const crates = rng.int(12, 28);
  const total = perCrate * crates;

  return {
    signature: `sup-fish:${exp.product}:${perCrate}x${crates}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `A fishery plant in ${island.display} packs ${perCrate} ${exp.unit} of ${exp.product} into each ${exp.container}. How many ${exp.unit} are in ${crates} ${exp.plural}?`,
      answerLines: 2,
      answer: `${formatNumber(total)} ${exp.unit}`,
      workingSteps: [
        `Multiply ${perCrate} × ${crates}.`,
        `Split ${crates} = ${Math.floor(crates / 10) * 10} + ${crates % 10}: ${formatNumber(perCrate * Math.floor(crates / 10) * 10)} + ${formatNumber(perCrate * (crates % 10))} = ${formatNumber(total)} ${exp.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWholesaleMvr(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const item = rng.pick(SUPPORT_WHOLESALE_ITEMS);
  const unitPrice = rng.int(item.minPrice, item.maxPrice);
  const qty = rng.int(12, 26);
  const total = unitPrice * qty;

  return {
    signature: `sup-mvr:${item.singular}:${unitPrice}x${qty}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `${student}'s school in ${island.display} orders ${qty} ${item.plural} at ${formatMvr(unitPrice)} each. What is the total wholesale cost?`,
      answerLines: 2,
      answer: formatMvr(total),
      workingSteps: [
        `Multiply ${formatNumber(unitPrice)} × ${qty}.`,
        `Total wholesale cost = ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (4-digit × 2-digit, area model, splitting, patterns, MVR)
// ---------------------------------------------------------------------------

function buildCoreAreaModel4x2(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 4, 1, 5);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 4);
  const topParts = partitionNumber(a);
  const leftParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `core-area:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Complete the area model to calculate ${formatNumber(a)} × ${b}.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `4 by 2 area model for ${formatNumber(a)} × ${b} with top parts ${topParts.map(formatNumber).join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: buildCompactAreaSteps(a, b, topParts, leftParts),
      marks: 2,
    },
  };
}

function buildCoreSplitting4x2(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(1124, 5896);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 6);
  const bParts = partitionNumber(b);
  const tensProd = a * bParts[0];
  const onesProd = a * bParts[1];
  const product = a * b;

  return {
    signature: `core-split:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${formatNumber(a)} × ${b} by splitting ${b} into tens and ones.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `${formatNumber(a)} × ${bParts[0]} = ${formatNumber(tensProd)}.`,
        `${formatNumber(a)} × ${bParts[1]} = ${formatNumber(onesProd)}.`,
        `Sum: ${formatNumber(tensProd)} + ${formatNumber(onesProd)} = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreInternalZero4x2(qNum: number, rng: Rng): BuiltQuestion {
  const thousands = rng.int(1, 7);
  const tens = rng.int(1, 9);
  const ones = rng.int(1, 9);
  const a = thousands * 1000 + tens * 10 + ones;
  const b = randomNonZeroDigitNumber(rng, 2, 2, 7);
  const bParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `core-zero:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${formatNumber(a)} × ${b} using your preferred written strategy.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `${formatNumber(a)} × ${bParts[0]} = ${formatNumber(a * bParts[0])}.`,
        `${formatNumber(a)} × ${bParts[1]} = ${formatNumber(a * bParts[1])}.`,
        `Total: ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePattern4x2(qNum: number, rng: Rng): BuiltQuestion {
  const baseA = rng.int(12, 48);
  const baseB = rng.int(11, 35);
  const baseProduct = baseA * baseB;
  const scaledA = baseA * 100;
  const scaledProduct = scaledA * baseB;

  return {
    signature: `core-pat:${baseA}x${baseB}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Use the fact ${baseA} × ${baseB} = ${formatNumber(baseProduct)} to calculate ${formatNumber(scaledA)} × ${baseB} mentally.`,
      answerLines: 1,
      answer: formatNumber(scaledProduct),
      workingSteps: [
        `${formatNumber(scaledA)} is 100 times ${baseA}.`,
        `${formatNumber(baseProduct)} × 100 = ${formatNumber(scaledProduct)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreWholesaleMvr(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const item = rng.pick(WHOLESALE_ITEMS);
  const unitPrice = rng.int(item.minPrice, item.maxPrice);
  const qty = rng.int(12, 38);
  const total = unitPrice * qty;

  return {
    signature: `core-mvr:${item.singular}:${unitPrice}x${qty}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `A council in ${island.display} buys ${qty} ${item.plural} at ${formatMvr(unitPrice)} each. Calculate the total cost.`,
      answerLines: 2,
      answer: formatMvr(total),
      workingSteps: [
        `Calculate ${formatNumber(unitPrice)} × ${qty}.`,
        `(${formatNumber(unitPrice)} × ${Math.floor(qty / 10) * 10}) + (${formatNumber(unitPrice)} × ${qty % 10}) = ${formatNumber(total)}.`,
        `Total cost: ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreFisheryExport(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const exp = rng.pick(FISHERY_EXPORTS);
  const perShipment = rng.int(1125, 3850);
  const shipments = rng.int(14, 42);
  const total = perShipment * shipments;

  return {
    signature: `core-fish:${exp.product}:${perShipment}x${shipments}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `An export vessel from ${island.display} carries ${formatNumber(perShipment)} ${exp.unit} of ${exp.product} per trip. How many ${exp.unit} are exported in ${shipments} trips?`,
      answerLines: 2,
      answer: `${formatNumber(total)} ${exp.unit}`,
      workingSteps: [
        `Multiply ${formatNumber(perShipment)} × ${shipments}.`,
        `Total exported = ${formatNumber(total)} ${exp.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (4×2 missing-cell, compensation, multi-step MVR/fishery)
// ---------------------------------------------------------------------------

function buildChallengeAreaModel4x2(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 4, 3, 8);
  const b = randomNonZeroDigitNumber(rng, 2, 2, 7);
  const topParts = partitionNumber(a);
  const leftParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `chal-area:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Use the area model to calculate ${formatNumber(a)} × ${b}.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `4 by 2 area model for ${formatNumber(a)} × ${b} with top parts ${topParts.map(formatNumber).join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: buildCompactAreaSteps(a, b, topParts, leftParts),
      marks: 3,
    },
  };
}

function buildChallengeMissingCell4x2(qNum: number, rng: Rng): BuiltQuestion {
  let a = 2345;
  let b = 24;
  let topParts = partitionNumber(a);
  let leftParts = partitionNumber(b);
  let partials = computePartialProducts(topParts, leftParts);

  for (let attempt = 0; attempt < 25; attempt++) {
    const candA = randomNonZeroDigitNumber(rng, 4, 1, 7);
    const candB = randomNonZeroDigitNumber(rng, 2, 1, 5);
    const candTop = partitionNumber(candA);
    const candLeft = partitionNumber(candB);
    const candPartials = computePartialProducts(candTop, candLeft);
    if (new Set(candPartials).size === 8) {
      a = candA;
      b = candB;
      topParts = candTop;
      leftParts = candLeft;
      partials = candPartials;
      break;
    }
  }

  const missingRow = rng.int(0, leftParts.length - 1);
  const missingCol = rng.int(0, topParts.length - 1);
  const missingIdx = missingRow * topParts.length + missingCol;
  const missingTop = topParts[missingCol];
  const missingLeft = leftParts[missingRow];
  const missingVal = missingTop * missingLeft;
  const givenPartials = partials.filter((_, i) => i !== missingIdx);
  const product = a * b;
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `chal-miss:${a}x${b}:r${missingRow}c${missingCol}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `${student} found 7 of the 8 partial products for ${formatNumber(a)} × ${b}: ${givenPartials.map(formatNumber).join(', ')}. Find the missing partial product and the total.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `Missing-cell area model for ${formatNumber(a)} × ${b} with top parts ${topParts.map(formatNumber).join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 2,
      answer: `Missing: ${formatNumber(missingVal)}; Total: ${formatNumber(product)}`,
      workingSteps: [
        `Missing cell is ${formatNumber(missingTop)} × ${missingLeft} = ${formatNumber(missingVal)}.`,
        `Sum of all 8 partial products = ${formatNumber(product)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeCompensation(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(1235, 4875);
  const rounded = rng.pick([20, 30, 40, 50] as const);
  const b = rounded - 1; // 19, 29, 39, 49
  const baseProd = a * rounded;
  const product = a * b;

  return {
    signature: `chal-comp:${a}x${b}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Use compensation (${rounded} − 1) to calculate ${formatNumber(a)} × ${b} efficiently.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `Multiply by ${rounded}: ${formatNumber(a)} × ${rounded} = ${formatNumber(baseProd)}.`,
        `Subtract 1 group of ${formatNumber(a)}: ${formatNumber(baseProd)} − ${formatNumber(a)} = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepMvr(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const item = rng.pick(WHOLESALE_ITEMS);
  const unitPrice = rng.int(item.minPrice, item.maxPrice);
  const qty = rng.int(14, 34);
  const subTotal = unitPrice * qty;
  const discount = rng.int(5, 25) * 100;
  const finalTotal = subTotal - discount;

  return {
    signature: `chal-mvr:${item.singular}:${unitPrice}x${qty}-${discount}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `A wholesaler in ${island.display} sells ${qty} ${item.plural} at ${formatMvr(unitPrice)} each and gives a bulk discount of ${formatMvr(discount)}. What is the final bill?`,
      answerLines: 2,
      answer: formatMvr(finalTotal),
      workingSteps: [
        `Gross cost: ${formatNumber(unitPrice)} × ${qty} = ${formatMvr(subTotal)}.`,
        `Subtract discount: ${formatMvr(subTotal)} − ${formatMvr(discount)} = ${formatMvr(finalTotal)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepFishery(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const exp = rng.pick(FISHERY_EXPORTS);
  const perCrate = rng.int(1240, 3480);
  const crates = rng.int(16, 45);
  const gross = perCrate * crates;
  const localShare = rng.int(8, 25) * 100;
  const exported = gross - localShare;

  return {
    signature: `chal-fish:${exp.product}:${perCrate}x${crates}-${localShare}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `A processing centre in ${island.display} fills ${crates} ${exp.plural}, each holding ${formatNumber(perCrate)} ${exp.unit} of ${exp.product}. If ${formatNumber(localShare)} ${exp.unit} are sold locally, how many ${exp.unit} remain for export?`,
      answerLines: 2,
      answer: `${formatNumber(exported)} ${exp.unit}`,
      workingSteps: [
        `Total packed: ${formatNumber(perCrate)} × ${crates} = ${formatNumber(gross)} ${exp.unit}.`,
        `Export quantity: ${formatNumber(gross)} − ${formatNumber(localShare)} = ${formatNumber(exported)} ${exp.unit}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePatternDoubling(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(1125, 3875);
  const b = rng.int(12, 24);
  const factor = rng.pick([2, 3] as const);
  const givenProd = a * b;
  const targetB = b * factor;
  const targetProd = a * targetB;

  return {
    signature: `chal-pat:${a}x${b}f${factor}`,
    question: {
      id: `nao512-q${qNum}`,
      number: qNum,
      prompt: `Given ${formatNumber(a)} × ${b} = ${formatNumber(givenProd)}, use this pattern to find ${formatNumber(a)} × ${targetB} without redoing the full multiplication.`,
      answerLines: 1,
      answer: formatNumber(targetProd),
      workingSteps: [
        `${targetB} is ${factor} times ${b}.`,
        `Multiply ${formatNumber(givenProd)} × ${factor} = ${formatNumber(targetProd)}.`,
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
    buildSupportGuidedAreaModel,
    buildSupportBlankAreaModel,
    buildSupportPattern,
    buildSupportSplitting,
    buildSupportFisheryWord,
    buildSupportWholesaleMvr,
  ],
  core: [
    buildCoreAreaModel4x2,
    buildCoreSplitting4x2,
    buildCorePattern4x2,
    buildCoreWholesaleMvr,
    buildCoreInternalZero4x2,
    buildCoreFisheryExport,
  ],
  challenge: [
    buildChallengeAreaModel4x2,
    buildChallengeMissingCell4x2,
    buildChallengeCompensation,
    buildChallengeMultiStepMvr,
    buildChallengeMultiStepFishery,
    buildChallengePatternDoubling,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use area models, place-value splitting, and ×10 patterns to solve each 3-digit by 2-digit multiplication clearly.',
  core:
    'Calculate each 4-digit by 2-digit product using area models, splitting, or your preferred written strategy. Show partial products clearly.',
  challenge:
    'Apply 4-digit by 2-digit area models, compensation, and multi-step reasoning to solve each problem. Check every answer with an estimate.',
};

export const nao512Generator: GeneratorModule = {
  outcomeCode: 'NAO512',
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
        for (const fallback of builders) {
          const candidate = fallback(i + 1, rng);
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
        'How does partitioning a 4-digit number into an area model help you keep track of place value?',
        'Which strategy (area model, splitting, or compensation) was fastest for you today, and why?',
        'Pick one 4-digit × 2-digit product and round both factors to check that your answer is reasonable.',
      ],
    };
  },
};
