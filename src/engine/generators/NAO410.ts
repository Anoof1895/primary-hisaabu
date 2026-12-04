import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MVR_SHOP_ITEMS,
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
 * NAO410 (Grade 4 — Four operations (O)):
 * "Multiply up to 4 digits by 1 digit, 2 digits by 2 digits and 3 digits by 2 digits
 * using personal strategies and explain the process."
 *
 * Covers Area Model, Splitting Strategy, mental ×10/×100/×1,000, doubling/halving,
 * missing-cell Area Model reasoning, and Maldivian daily-life word problems
 * (recipes, MVR shopping, party/event planning).
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface WholeMvrCatalogItem {
  singular: string;
  plural: string;
  priceMvr: number;
}

const WHOLE_MVR_SHOP_ITEMS: readonly WholeMvrCatalogItem[] = [
  ...MVR_SHOP_ITEMS.filter((item) => Number.isInteger(item.priceMvr)).map(
    (item) => ({
      singular: item.name.toLowerCase(),
      plural:
        item.name.toLowerCase().endsWith('s')
          ? item.name.toLowerCase()
          : `${item.name.toLowerCase()}s`,
      priceMvr: item.priceMvr,
    }),
  ),
  { singular: 'box of dates', plural: 'boxes of dates', priceMvr: 85 },
  { singular: 'tray of hedikaa', plural: 'trays of hedikaa', priceMvr: 120 },
  { singular: 'mango juice crate', plural: 'mango juice crates', priceMvr: 145 },
  { singular: 'roshi family pack', plural: 'roshi family packs', priceMvr: 36 },
  { singular: 'story book set', plural: 'story book sets', priceMvr: 115 },
  { singular: 'school art kit', plural: 'school art kits', priceMvr: 78 },
] as const;

interface RecipeContext {
  dish: string;
  ingredient: string;
  unit: string;
  batchLabel: string;
  batchPlural: string;
}

const MALDIVIAN_RECIPES: readonly RecipeContext[] = [
  {
    dish: 'hedikaa',
    ingredient: 'flour',
    unit: 'g',
    batchLabel: 'tray',
    batchPlural: 'trays',
  },
  {
    dish: 'mas huni',
    ingredient: 'grated coconut',
    unit: 'g',
    batchLabel: 'bowl',
    batchPlural: 'bowls',
  },
  {
    dish: 'kanamadhu cake',
    ingredient: 'sugar',
    unit: 'g',
    batchLabel: 'tin',
    batchPlural: 'tins',
  },
  {
    dish: 'roshi',
    ingredient: 'flour',
    unit: 'g',
    batchLabel: 'batch',
    batchPlural: 'batches',
  },
  {
    dish: 'kurumba drink',
    ingredient: 'fresh coconut water',
    unit: 'mL',
    batchLabel: 'jug',
    batchPlural: 'jugs',
  },
] as const;

const PARTY_EVENTS = [
  'Eid-ul-Fitr celebration',
  'school Sports Day',
  'Atoll Reading Fair',
  'Grade 4 parent evening',
  'island community picnic',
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

function buildAreaModelWorkingSteps(
  a: number,
  b: number,
  topParts: readonly number[],
  leftParts: readonly number[],
): string[] {
  const product = a * b;
  const steps: string[] = [];

  if (leftParts.length === 1) {
    steps.push(
      `Partition ${formatNumber(a)} into ${topParts.map(formatNumber).join(' + ')}.`,
    );
    const multNotes = topParts.map(
      (top) => `${formatNumber(top)} × ${leftParts[0]} = ${formatNumber(top * leftParts[0])}`,
    );
    steps.push(`Partial products: ${multNotes.join('; ')}.`);
  } else {
    steps.push(
      `Partition ${formatNumber(a)} = ${topParts.map(formatNumber).join(' + ')} and ${formatNumber(b)} = ${leftParts.map(formatNumber).join(' + ')}.`,
    );
    for (const left of leftParts) {
      const rowNotes = topParts.map(
        (top) => `${formatNumber(top)} × ${left} = ${formatNumber(top * left)}`,
      );
      steps.push(`Row ×${left}: ${rowNotes.join('; ')}.`);
    }
  }

  const partials = computePartialProducts(topParts, leftParts);
  steps.push(
    `Add all partial products: ${partials.map(formatNumber).join(' + ')} = ${formatNumber(product)}.`,
  );

  return steps;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (2×1, 3×1, guided Area Model, mental ×10/×100)
// ---------------------------------------------------------------------------

function buildSupportGuidedAreaModel(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 2, 2, 8);
  const b = rng.int(2, 7);
  const topParts = partitionNumber(a);
  const leftParts = [b];
  const product = a * b;

  return {
    signature: `sup-guided-area:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `The area model below shows the partial products for ${a} × ${b}. Add the partial products to find the total.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: true,
        alt: `Guided area model for ${a} × ${b} partitioned into ${topParts.join(' + ')} by ${b}, showing partial products.`,
      },
      answerLines: 1,
      answer: formatNumber(product),
      workingSteps: buildAreaModelWorkingSteps(a, b, topParts, leftParts),
      marks: 1,
    },
  };
}

function buildSupportBlankAreaModel(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 3, 1, 5);
  const b = rng.int(2, 6);
  const topParts = partitionNumber(a);
  const leftParts = [b];
  const product = a * b;

  return {
    signature: `sup-blank-area:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Complete the area model to calculate ${a} × ${b}. Write each partial product inside the boxes, then add them to find the answer.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `Blank area model for ${a} × ${b} partitioned into ${topParts.join(' + ')} along the top and ${b} on the left.`,
      },
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: buildAreaModelWorkingSteps(a, b, topParts, leftParts),
      marks: 2,
    },
  };
}

function buildSupportMentalTenHundred(qNum: number, rng: Rng): BuiltQuestion {
  const multiplier = rng.pick([10, 100] as const);
  const factor =
    multiplier === 10 ? rng.int(14, 385) : rng.int(12, 96);
  const product = factor * multiplier;
  const shiftPlaces = multiplier === 10 ? '1 place' : '2 places';

  return {
    signature: `sup-mental:${factor}x${multiplier}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Calculate mentally: ${formatNumber(factor)} × ${formatNumber(multiplier)}`,
      answerLines: 1,
      answer: formatNumber(product),
      workingSteps: [
        `Multiplying by ${formatNumber(multiplier)} shifts every digit ${shiftPlaces} to the left.`,
        `${formatNumber(factor)} × ${formatNumber(multiplier)} = ${formatNumber(product)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSplitting(qNum: number, rng: Rng): BuiltQuestion {
  const isThreeDigit = rng.bool(0.5);
  const a = isThreeDigit
    ? randomNonZeroDigitNumber(rng, 3, 1, 4)
    : randomNonZeroDigitNumber(rng, 2, 2, 9);
  const b = rng.int(3, 8);
  const parts = partitionNumber(a);
  const product = a * b;
  const splitTerms = parts.map((p) => `(${p} × ${b})`).join(' + ');
  const partialSums = parts.map((p) => formatNumber(p * b)).join(' + ');

  return {
    signature: `sup-split:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use the splitting strategy to find ${a} × ${b}. Show how you break ${a} into place-value parts.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `Split ${a} into ${parts.join(' + ')}.`,
        `${a} × ${b} = ${splitTerms} = ${partialSums} = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDoublingHalving(qNum: number, rng: Rng): BuiltQuestion {
  const useFive = rng.bool(0.6);
  if (useFive) {
    const half = rng.int(7, 34);
    const a = half * 2;
    const b = 5;
    const product = a * b;
    return {
      signature: `sup-dh:${a}x${b}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `Use doubling and halving to calculate ${a} × ${b} mentally. Show your new equivalent multiplication.`,
        answerLines: 2,
        answer: formatNumber(product),
        workingSteps: [
          `Halve ${a} to get ${half}, and double ${b} to get 10.`,
          `${a} × ${b} = ${half} × 10 = ${formatNumber(product)}.`,
        ],
        marks: 1,
      },
    };
  }

  const a = rng.int(13, 49);
  const b = 4;
  const doubled = a * 2;
  const product = a * b;
  return {
    signature: `sup-dh:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use doubling twice (×2, then ×2 again) to calculate ${a} × ${b} mentally.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `First double: ${a} × 2 = ${formatNumber(doubled)}.`,
        `Second double: ${formatNumber(doubled)} × 2 = ${formatNumber(product)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const scenario = rng.int(0, 2);

  if (scenario === 0) {
    // MVR Shopping (whole MVR × 1-digit)
    const item = rng.pick(WHOLE_MVR_SHOP_ITEMS);
    const qty = rng.int(3, 8);
    const total = item.priceMvr * qty;
    const parts = partitionNumber(item.priceMvr);

    return {
      signature: `sup-word-mvr:${item.singular}:${qty}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `${student} buys ${qty} ${item.plural} at a shop in ${island.display}. Each ${item.singular} costs ${formatMvr(item.priceMvr)}. How much does ${student} pay in total?`,
        answerLines: 2,
        answer: formatMvr(total),
        workingSteps: [
          `Multiply the price by the quantity: ${formatNumber(item.priceMvr)} × ${qty}.`,
          `Split ${item.priceMvr} into ${parts.join(' + ')}: ${parts.map((p) => formatNumber(p * qty)).join(' + ')} = ${formatNumber(total)}.`,
          `Total cost: ${formatMvr(total)}.`,
        ],
        marks: 2,
      },
    };
  }

  if (scenario === 1) {
    // Maldivian recipe (3-digit × 1-digit)
    const recipe = rng.pick(MALDIVIAN_RECIPES);
    const perBatch = rng.int(12, 35) * 10 + rng.int(1, 9);
    const batches = rng.int(3, 7);
    const total = perBatch * batches;

    return {
      signature: `sup-word-recipe:${recipe.dish}:${perBatch}x${batches}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `To prepare ${recipe.dish} in ${island.display}, ${student}'s family uses ${perBatch} ${recipe.unit} of ${recipe.ingredient} for each ${recipe.batchLabel}. How much ${recipe.ingredient} is needed for ${batches} ${recipe.batchPlural}?`,
        answerLines: 2,
        answer: `${formatNumber(total)} ${recipe.unit}`,
        workingSteps: [
          `Multiply amount per ${recipe.batchLabel} by number of ${recipe.batchPlural}: ${perBatch} × ${batches}.`,
          ...buildAreaModelWorkingSteps(
            perBatch,
            batches,
            partitionNumber(perBatch),
            [batches],
          ),
          `Total needed: ${formatNumber(total)} ${recipe.unit}.`,
        ],
        marks: 2,
      },
    };
  }

  // Party planning (2-digit or 3-digit × 1-digit)
  const event = rng.pick(PARTY_EVENTS);
  const perRow = rng.int(14, 48);
  const rows = rng.int(4, 9);
  const total = perRow * rows;

  return {
    signature: `sup-word-party:${event}:${perRow}x${rows}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `${student} is setting up chairs for the ${event} in ${island.display}. There are ${rows} rows with ${perRow} chairs in each row. How many chairs are there altogether?`,
      answerLines: 2,
      answer: `${formatNumber(total)} chairs`,
      workingSteps: [
        `Calculate ${perRow} × ${rows}.`,
        ...buildAreaModelWorkingSteps(perRow, rows, partitionNumber(perRow), [
          rows,
        ]),
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (2×2, 4×1, Area Model, Splitting, ×10/×100/×1,000, MVR)
// ---------------------------------------------------------------------------

function buildCoreAreaModel2x2(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 2, 2, 8);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 5);
  const topParts = partitionNumber(a);
  const leftParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `core-area-2x2:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use the area model to calculate ${a} × ${b}. Fill in all four partial products and add them to find the answer.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `2 by 2 area model for ${a} × ${b} with top parts ${topParts.join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: buildAreaModelWorkingSteps(a, b, topParts, leftParts),
      marks: 2,
    },
  };
}

function buildCoreAreaModel4x1(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 4, 1, 6);
  const b = rng.int(3, 9);
  const topParts = partitionNumber(a);
  const leftParts = [b];
  const product = a * b;

  return {
    signature: `core-area-4x1:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Complete the area model to multiply ${formatNumber(a)} × ${b}. Write each partial product and find the sum.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `4 by 1 area model for ${formatNumber(a)} × ${b} with top parts ${topParts.map(formatNumber).join(' + ')} and left part ${b}.`,
      },
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: buildAreaModelWorkingSteps(a, b, topParts, leftParts),
      marks: 2,
    },
  };
}

function buildCoreSplitting(qNum: number, rng: Rng): BuiltQuestion {
  const useFourByOne = rng.bool(0.45);
  if (useFourByOne) {
    const a = randomNonZeroDigitNumber(rng, 4, 1, 7);
    const b = rng.int(3, 9);
    const parts = partitionNumber(a);
    const product = a * b;
    return {
      signature: `core-split-4x1:${a}x${b}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `Use the splitting strategy to calculate ${formatNumber(a)} × ${b}. Show each place-value product clearly.`,
        answerLines: 2,
        answer: formatNumber(product),
        workingSteps: [
          `Split ${formatNumber(a)} = ${parts.map(formatNumber).join(' + ')}.`,
          `Multiply each part by ${b}: ${parts.map((p) => formatNumber(p * b)).join(' + ')}.`,
          `Sum: ${formatNumber(product)}.`,
        ],
        marks: 2,
      },
    };
  }

  const a = randomNonZeroDigitNumber(rng, 2, 2, 8);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 6);
  const bParts = partitionNumber(b);
  const product = a * b;
  const tensProd = a * bParts[0];
  const onesProd = a * bParts[1];

  return {
    signature: `core-split-2x2:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use the splitting strategy to solve ${a} × ${b} by splitting ${b} into tens and ones.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `Split ${b} into ${bParts[0]} + ${bParts[1]}.`,
        `Multiply: (${a} × ${bParts[0]}) + (${a} × ${bParts[1]}) = ${formatNumber(tensProd)} + ${formatNumber(onesProd)}.`,
        `Total: ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMentalPowersOfTen(qNum: number, rng: Rng): BuiltQuestion {
  const multiplier = rng.pick([10, 100, 1000, 1000] as const);
  const factor =
    multiplier === 1000
      ? rng.int(12, 98)
      : multiplier === 100
        ? rng.int(24, 485)
        : rng.int(125, 984);
  const product = factor * multiplier;
  const places = multiplier === 10 ? 1 : multiplier === 100 ? 2 : 3;

  return {
    signature: `core-mental:${factor}x${multiplier}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use mental place-value patterns to calculate: ${formatNumber(factor)} × ${formatNumber(multiplier)}`,
      answerLines: 1,
      answer: formatNumber(product),
      workingSteps: [
        `Multiplying by ${formatNumber(multiplier)} moves every digit ${places} place${places === 1 ? '' : 's'} to the left.`,
        `${formatNumber(factor)} × ${formatNumber(multiplier)} = ${formatNumber(product)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreDoublingHalving(qNum: number, rng: Rng): BuiltQuestion {
  const fiveMultiple = rng.pick([5, 15, 25, 35, 45] as const);
  const half = rng.int(6, 24);
  const a = half * 2;
  const doubledB = fiveMultiple * 2;
  const product = a * fiveMultiple;

  return {
    signature: `core-dh:${a}x${fiveMultiple}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use doubling and halving to turn ${a} × ${fiveMultiple} into an easier multiplication, then find the product.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `Halve ${a} to get ${half}, and double ${fiveMultiple} to get ${doubledB}.`,
        `Now multiply ${half} × ${doubledB} = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const useTwoByTwo = rng.bool(0.55);

  if (useTwoByTwo) {
    const twoDigitItems = WHOLE_MVR_SHOP_ITEMS.filter(
      (item) => item.priceMvr >= 15 && item.priceMvr <= 95,
    );
    const item = rng.pick(twoDigitItems);
    const qty = randomNonZeroDigitNumber(rng, 2, 1, 3);
    const total = item.priceMvr * qty;

    return {
      signature: `core-mvr-2x2:${item.singular}:${qty}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `${student} orders ${qty} ${item.plural} for a school event in ${island.display}. Each ${item.singular} costs ${formatMvr(item.priceMvr)}. What is the total cost?`,
        answerLines: 2,
        answer: formatMvr(total),
        workingSteps: [
          `Find ${item.priceMvr} × ${qty}.`,
          ...buildAreaModelWorkingSteps(
            item.priceMvr,
            qty,
            partitionNumber(item.priceMvr),
            partitionNumber(qty),
          ),
          `Total cost: ${formatMvr(total)}.`,
        ],
        marks: 2,
      },
    };
  }

  // 4×1 MVR school/community budget problem
  const unitCost = rng.int(11, 45) * 100 + rng.int(1, 9) * 10 + rng.int(1, 9);
  const count = rng.int(3, 8);
  const total = unitCost * count;
  const event = rng.pick(PARTY_EVENTS);

  return {
    signature: `core-mvr-4x1:${unitCost}x${count}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `For the ${event} in ${island.display}, ${student}'s committee hires ${count} sound-and-lighting packages costing ${formatMvr(unitCost)} each. Calculate the total cost.`,
      answerLines: 2,
      answer: formatMvr(total),
      workingSteps: [
        `Calculate ${formatNumber(unitCost)} × ${count}.`,
        ...buildAreaModelWorkingSteps(
          unitCost,
          count,
          partitionNumber(unitCost),
          [count],
        ),
        `Total cost: ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (3×2, missing-cell Area Model, multi-step context)
// ---------------------------------------------------------------------------

function buildChallengeAreaModel3x2(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 3, 1, 7);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 5);
  const topParts = partitionNumber(a);
  const leftParts = partitionNumber(b);
  const product = a * b;

  return {
    signature: `chal-area-3x2:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use the area model to calculate ${a} × ${b}. Fill in all six partial products and add them to find the final product.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `3 by 2 area model for ${a} × ${b} with top parts ${topParts.join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 3,
      answer: formatNumber(product),
      workingSteps: buildAreaModelWorkingSteps(a, b, topParts, leftParts),
      marks: 3,
    },
  };
}

function buildChallengeMissingCellAreaModel(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  let a = 245;
  let b = 16;
  let topParts = partitionNumber(a);
  let leftParts = partitionNumber(b);
  let partials = computePartialProducts(topParts, leftParts);

  // Pick a 3×2 pair where all 6 partial products are pairwise distinct for full clarity
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidateA = randomNonZeroDigitNumber(rng, 3, 1, 6);
    const candidateB = randomNonZeroDigitNumber(rng, 2, 1, 4);
    const candTop = partitionNumber(candidateA);
    const candLeft = partitionNumber(candidateB);
    const candPartials = computePartialProducts(candTop, candLeft);
    if (new Set(candPartials).size === 6) {
      a = candidateA;
      b = candidateB;
      topParts = candTop;
      leftParts = candLeft;
      partials = candPartials;
      break;
    }
  }

  const missingRow = rng.int(0, leftParts.length - 1);
  const missingCol = rng.int(0, topParts.length - 1);
  const missingIndex = missingRow * topParts.length + missingCol;
  const missingTop = topParts[missingCol];
  const missingLeft = leftParts[missingRow];
  const missingValue = missingTop * missingLeft;
  const givenPartials = partials.filter((_, idx) => idx !== missingIndex);
  const product = a * b;
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `chal-missing-area:${a}x${b}:r${missingRow}c${missingCol}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `${student} used the area model below to calculate ${a} × ${b}, but left one cell blank. The five partial products already found are ${givenPartials.map(formatNumber).join(', ')}. Find the missing partial product and the total product.`,
      visual: {
        type: 'area-model',
        topParts,
        leftParts,
        showPartialProducts: false,
        alt: `Missing-cell area model puzzle for ${a} × ${b} with top parts ${topParts.join(' + ')} and left parts ${leftParts.join(' + ')}.`,
      },
      answerLines: 3,
      answer: `Missing partial product: ${formatNumber(missingValue)}; Total: ${formatNumber(product)}`,
      workingSteps: [
        `Check each cell (${topParts.join(', ')}) × (${leftParts.join(', ')}).`,
        `The missing cell is ${formatNumber(missingTop)} × ${missingLeft} = ${formatNumber(missingValue)}.`,
        `Add all six partial products: ${partials.map(formatNumber).join(' + ')} = ${formatNumber(product)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSplitting3x2(qNum: number, rng: Rng): BuiltQuestion {
  const a = randomNonZeroDigitNumber(rng, 3, 1, 8);
  const b = randomNonZeroDigitNumber(rng, 2, 1, 6);
  const bParts = partitionNumber(b);
  const tensProd = a * bParts[0];
  const onesProd = a * bParts[1];
  const product = a * b;

  return {
    signature: `chal-split-3x2:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use the splitting strategy to calculate ${a} × ${b}. Show every step clearly.`,
      answerLines: 3,
      answer: formatNumber(product),
      workingSteps: [
        `Split ${b} into ${bParts[0]} + ${bParts[1]}.`,
        `${a} × ${bParts[0]} = ${formatNumber(tensProd)} and ${a} × ${bParts[1]} = ${formatNumber(onesProd)}.`,
        `Add the two results: ${formatNumber(tensProd)} + ${formatNumber(onesProd)} = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDoublingHalving(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.int(0, 2);

  if (mode === 0) {
    // Multiple of 8 × 125 -> halve 3 times, double 3 times -> × 1,000
    const base = rng.int(2, 12);
    const a = base * 8;
    const b = 125;
    const product = a * b;
    return {
      signature: `chal-dh:${a}x${b}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `Use repeated doubling and halving to calculate ${a} × ${b} mentally without column multiplication. Show your steps.`,
        answerLines: 2,
        answer: formatNumber(product),
        workingSteps: [
          `Step 1: ${a} × 125 = ${a / 2} × 250.`,
          `Step 2: ${a / 2} × 250 = ${a / 4} × 500 = ${base} × 1,000.`,
          `Result: ${formatNumber(product)}.`,
        ],
        marks: 2,
      },
    };
  }

  if (mode === 1) {
    // Multiple of 4 × 25 -> halve twice, double twice -> × 100
    const base = rng.int(4, 24);
    const a = base * 4;
    const b = 25;
    const product = a * b;
    return {
      signature: `chal-dh:${a}x${b}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `Use repeated doubling and halving to calculate ${a} × ${b} mentally. Show the friendly ×100 fact you create.`,
        answerLines: 2,
        answer: formatNumber(product),
        workingSteps: [
          `First halve and double: ${a} × 25 = ${a / 2} × 50.`,
          `Second halve and double: ${a / 2} × 50 = ${base} × 100 = ${formatNumber(product)}.`,
        ],
        marks: 2,
      },
    };
  }

  // Even 2-digit × 50 -> halve once, double once -> × 100
  const half = rng.int(11, 49);
  const a = half * 2;
  const b = 50;
  const product = a * b;
  return {
    signature: `chal-dh:${a}x${b}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `Use doubling and halving to calculate ${a} × ${b} mentally. Show your equivalent multiplication.`,
      answerLines: 2,
      answer: formatNumber(product),
      workingSteps: [
        `Halve ${a} to get ${half}, and double 50 to get 100.`,
        `${half} × 100 = ${formatNumber(product)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepMvrProblem(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const event = rng.pick(PARTY_EVENTS);
  const [item1, item2] = rng.shuffle(WHOLE_MVR_SHOP_ITEMS).slice(0, 2);
  const qty1 = rng.int(12, 28);
  const qty2 = rng.int(11, 24);
  const sub1 = item1.priceMvr * qty1;
  const sub2 = item2.priceMvr * qty2;
  const total = sub1 + sub2;

  return {
    signature: `chal-mvr:${item1.singular}:${qty1}:${item2.singular}:${qty2}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `${student} is budgeting for the ${event} in ${island.display}. The committee buys ${qty1} ${item1.plural} at ${formatMvr(item1.priceMvr)} each and ${qty2} ${item2.plural} at ${formatMvr(item2.priceMvr)} each. What is the combined total cost?`,
      answerLines: 3,
      answer: formatMvr(total),
      workingSteps: [
        `Cost of ${item1.plural}: ${formatNumber(item1.priceMvr)} × ${qty1} = ${formatMvr(sub1)}.`,
        `Cost of ${item2.plural}: ${formatNumber(item2.priceMvr)} × ${qty2} = ${formatMvr(sub2)}.`,
        `Combined total: ${formatMvr(sub1)} + ${formatMvr(sub2)} = ${formatMvr(total)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepContextProblem(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const recipe = rng.pick(MALDIVIAN_RECIPES);
  const perBatch = randomNonZeroDigitNumber(rng, 3, 1, 3);
  const batches = randomNonZeroDigitNumber(rng, 2, 1, 3);
  const needed = perBatch * batches;
  const useRemainder = rng.bool(0.5);

  if (useRemainder) {
    const stock = Math.ceil((needed + rng.int(250, 950)) / 500) * 500;
    const remaining = stock - needed;

    return {
      signature: `chal-ctx-rem:${recipe.dish}:${perBatch}x${batches}:${stock}`,
      question: {
        id: `nao410-q${qNum}`,
        number: qNum,
        prompt: `A kitchen in ${island.display} prepares ${batches} ${recipe.batchPlural} of ${recipe.dish}, using ${perBatch} ${recipe.unit} of ${recipe.ingredient} per ${recipe.batchLabel}. If ${student} starts with ${formatNumber(stock)} ${recipe.unit} of ${recipe.ingredient}, how much is left over?`,
        answerLines: 3,
        answer: `${formatNumber(remaining)} ${recipe.unit}`,
        workingSteps: [
          `Total ${recipe.ingredient} used: ${perBatch} × ${batches} = ${formatNumber(needed)} ${recipe.unit}.`,
          `Subtract from starting amount: ${formatNumber(stock)} − ${formatNumber(needed)} = ${formatNumber(remaining)} ${recipe.unit}.`,
        ],
        marks: 3,
      },
    };
  }

  const extra = rng.int(120, 480);
  const total = needed + extra;
  return {
    signature: `chal-ctx-add:${recipe.dish}:${perBatch}x${batches}:${extra}`,
    question: {
      id: `nao410-q${qNum}`,
      number: qNum,
      prompt: `For a community feast in ${island.display}, ${student} prepares ${batches} ${recipe.batchPlural} of ${recipe.dish} using ${perBatch} ${recipe.unit} of ${recipe.ingredient} per ${recipe.batchLabel}, plus an extra ${extra} ${recipe.unit} for tasting samples. How much ${recipe.ingredient} is used in total?`,
      answerLines: 3,
      answer: `${formatNumber(total)} ${recipe.unit}`,
      workingSteps: [
        `Multiply for the main ${recipe.batchPlural}: ${perBatch} × ${batches} = ${formatNumber(needed)} ${recipe.unit}.`,
        `Add the extra tasting amount: ${formatNumber(needed)} + ${extra} = ${formatNumber(total)} ${recipe.unit}.`,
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
    buildSupportGuidedAreaModel,
    buildSupportBlankAreaModel,
    buildSupportMentalTenHundred,
    buildSupportSplitting,
    buildSupportDoublingHalving,
    buildSupportWordProblem,
  ],
  core: [
    buildCoreAreaModel2x2,
    buildCoreAreaModel4x1,
    buildCoreSplitting,
    buildCoreMentalPowersOfTen,
    buildCoreDoublingHalving,
    buildCoreMvrWordProblem,
  ],
  challenge: [
    buildChallengeAreaModel3x2,
    buildChallengeMissingCellAreaModel,
    buildChallengeSplitting3x2,
    buildChallengeDoublingHalving,
    buildChallengeMultiStepMvrProblem,
    buildChallengeMultiStepContextProblem,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the area models, place-value splitting, and mental ×10/×100 patterns to multiply carefully. Show your partial products and addition clearly.',
  core:
    'Solve each 2×2 and 4×1 multiplication using area models, the splitting strategy, or doubling and halving. Check every partial product before adding.',
  challenge:
    'Apply 3×2 area models, missing-cell reasoning, doubling and halving, and multi-step problem solving. Show all working steps and units clearly.',
};

export const nao410Generator: GeneratorModule = {
  outcomeCode: 'NAO410',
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

      // Guaranteed fallback across remaining builders if a narrow pool ever collides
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
        'Compare the Area Model and the Splitting Strategy: how are they connected, and which one helped you avoid mistakes today?',
        'How did multiplying by 10, 100, or 1,000—or using doubling and halving—make a calculation easier?',
        'Choose one multiplication answer from your worksheet and explain how you can estimate to check that it is reasonable.',
      ],
    };
  },
};
