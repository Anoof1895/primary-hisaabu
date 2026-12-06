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
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * NAF618 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 59):
 * "Solve problems involving calculation of percentages and explain the process."
 *
 * Covers:
 * - Percentages of quantities using `double-number-line` (`variant: 'percent-bar'`)
 *   matching NIE p. 59 (e.g. 30% of 220 kg = 66 kg, `bracketHiddenInQuestion: true`)
 * - MVR percentage discounts & sale prices (exact integer laari math, zero float drift)
 * - Special offers ("buy-two-get-one-free", "buy-one-get-second-half-price") & best buys
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function formatMvrFromLaari(laari: number): string {
  const rounded = Math.round(laari);
  const whole = Math.floor(rounded / 100);
  const rem = rounded % 100;
  return rem === 0
    ? `MVR ${whole}`
    : `MVR ${whole}.${String(rem).padStart(2, '0')}`;
}

function makePercentBarVisual(
  pct: number,
  totalLabel: string,
  bracketLabel: string,
  stepPct: 10 | 25,
  alt: string,
): Extract<QuestionVisual, { type: 'double-number-line' }> {
  const ticks: Array<{ topValue: string; bottomValue: string }> = [];
  for (let p = 0; p <= 100; p += stepPct) {
    ticks.push({ topValue: `${p}%`, bottomValue: '' });
  }
  return {
    type: 'double-number-line',
    variant: 'percent-bar',
    topLabel: 'Percent',
    bottomLabel: totalLabel,
    ticks,
    shadedPercent: pct,
    bracketLabel,
    bracketHiddenInQuestion: true,
    alt,
  };
}

function questionKey(q: QuestionItem): string {
  return `${q.prompt}||${q.dhivehiText ?? ''}||${q.visual ? JSON.stringify(q.visual) : ''}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (10%, 20%, 25%, 50%, 75% + simple MVR discounts)
// ---------------------------------------------------------------------------

function buildSupportPercentBar10s(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([10, 20, 30, 40, 50] as const);
  const total = rng.pick([40, 60, 80, 100, 120, 140, 160, 180, 200, 240, 300] as const);
  const unit = rng.pick(['kg', 'L', 'm', 'g'] as const);
  const tenPct = total / 10;
  const ans = (total * pct) / 100;

  return {
    signature: `sup-bar10:${pct}:${total}:${unit}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Use the percentage bar model below to calculate ${pct}% of ${total} ${unit}.`,
      visual: makePercentBarVisual(
        pct,
        `${total} ${unit}`,
        `${ans} ${unit}`,
        10,
        `Percentage bar model divided into 10% segments showing ${pct}% of ${total} ${unit}.`,
      ),
      answerLines: 2,
      answer: `${ans} ${unit}`,
      workingSteps: [
        `Find 10% of ${total} ${unit}: ${total} ÷ 10 = ${tenPct} ${unit}.`,
        `Multiply by ${pct / 10}: ${pct / 10} × ${tenPct} ${unit} = ${ans} ${unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPercentBarQuarters(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([25, 50, 75] as const);
  const total = rng.pick([40, 60, 80, 120, 160, 200, 240, 280, 320, 400] as const);
  const unit = rng.pick(['kg', 'm', 'L', 'mL'] as const);
  const quarter = total / 4;
  const ans = (total * pct) / 100;

  return {
    signature: `sup-bar25:${pct}:${total}:${unit}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Use the percentage bar model below to find ${pct}% of ${total} ${unit}.`,
      visual: makePercentBarVisual(
        pct,
        `${total} ${unit}`,
        `${ans} ${unit}`,
        25,
        `Percentage bar model divided into 25% quarters showing ${pct}% of ${total} ${unit}.`,
      ),
      answerLines: 2,
      answer: `${ans} ${unit}`,
      workingSteps: [
        `Find 25% (1/4) of ${total} ${unit}: ${total} ÷ 4 = ${quarter} ${unit}.`,
        `${pct}% is ${pct / 25} quarter(s): ${pct / 25} × ${quarter} ${unit} = ${ans} ${unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDirectPercent(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { pct: 10, total: 90 },
    { pct: 10, total: 150 },
    { pct: 10, total: 270 },
    { pct: 20, total: 50 },
    { pct: 20, total: 150 },
    { pct: 20, total: 250 },
    { pct: 25, total: 48 },
    { pct: 25, total: 84 },
    { pct: 25, total: 120 },
    { pct: 50, total: 64 },
    { pct: 50, total: 130 },
    { pct: 50, total: 240 },
  ] as const;
  const c = rng.pick(cases);
  const ans = (c.total * c.pct) / 100;

  return {
    signature: `sup-dir:${c.pct}:${c.total}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${c.pct}% of ${c.total}.`,
      answerLines: 1,
      answer: String(ans),
      workingSteps: [
        c.pct === 50
          ? `50% = 1/2, so ${c.total} ÷ 2 = ${ans}.`
          : c.pct === 25
            ? `25% = 1/4, so ${c.total} ÷ 4 = ${ans}.`
            : `10% of ${c.total} = ${c.total / 10}, so ${c.pct}% = ${c.pct / 10} × ${c.total / 10} = ${ans}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSimpleDiscount(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    { name: 'school backpack', priceMvr: 240 },
    { name: 'water bottle', priceMvr: 80 },
    { name: 'geometry set', priceMvr: 60 },
    { name: 'storybook', priceMvr: 100 },
    { name: 'football', priceMvr: 160 },
    { name: 'pencil box', priceMvr: 40 },
    { name: 'lunch box', priceMvr: 120 },
    { name: 'umbrella', priceMvr: 200 },
  ] as const;
  const item = rng.pick(items);
  const pct = rng.pick([10, 20, 25, 50] as const);
  const discountLaari = item.priceMvr * pct; // (priceMvr * 100) * pct / 100

  return {
    signature: `sup-disc:${item.name}:${pct}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `A shop in Malé sells a ${item.name} for MVR ${item.priceMvr}. During a sale, it has a ${pct}% discount. How much money is saved?`,
      answerLines: 2,
      answer: formatMvrFromLaari(discountLaari),
      workingSteps: [
        `Calculate ${pct}% of MVR ${item.priceMvr}: (${pct} ÷ 100) × ${item.priceMvr} = ${formatMvrFromLaari(discountLaari)}.`,
        `The shopper saves ${formatMvrFromLaari(discountLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSalePrice(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const items = [
    { name: 'pair of sandals', priceMvr: 120 },
    { name: 'science textbook', priceMvr: 80 },
    { name: 'swimming goggles', priceMvr: 160 },
    { name: 'school bag', priceMvr: 200 },
    { name: 'cricket bat', priceMvr: 240 },
    { name: 'sun hat', priceMvr: 60 },
  ] as const;
  const item = rng.pick(items);
  const pct = rng.pick([10, 25, 50] as const);
  const discountLaari = item.priceMvr * pct;
  const saleLaari = item.priceMvr * 100 - discountLaari;

  return {
    signature: `sup-sale:${item.name}:${pct}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `${student} wants to buy a ${item.name} priced at MVR ${item.priceMvr} with ${pct}% off. What is the sale price?`,
      answerLines: 2,
      answer: formatMvrFromLaari(saleLaari),
      workingSteps: [
        `Find the ${pct}% discount: ${pct}% of MVR ${item.priceMvr} = ${formatMvrFromLaari(discountLaari)}.`,
        `Subtract from the original price: MVR ${item.priceMvr} − ${formatMvrFromLaari(discountLaari)} = ${formatMvrFromLaari(saleLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBuyTwoGetOne(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    { name: 'kurumba', priceMvr: 15 },
    { name: 'exercise book', priceMvr: 12 },
    { name: 'mango juice pack', priceMvr: 20 },
    { name: 'tin of tuna', priceMvr: 18 },
    { name: 'packet of biscuits', priceMvr: 14 },
    { name: 'notebook', priceMvr: 25 },
  ] as const;
  const item = rng.pick(items);
  const normalLaari = 3 * item.priceMvr * 100;
  const payLaari = 2 * item.priceMvr * 100;
  const saveLaari = item.priceMvr * 100;

  return {
    signature: `sup-b2g1:${item.name}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `A shop offers "Buy 2, get 1 free" on a ${item.name} costing MVR ${item.priceMvr} each. How much do you pay for 3 items, and how much do you save?`,
      answerLines: 2,
      answer: `Pay ${formatMvrFromLaari(payLaari)}, save ${formatMvrFromLaari(saveLaari)}`,
      workingSteps: [
        `Normal price for 3 items: 3 × MVR ${item.priceMvr} = ${formatMvrFromLaari(normalLaari)}.`,
        `With "Buy 2, get 1 free", you pay for 2 items: 2 × MVR ${item.priceMvr} = ${formatMvrFromLaari(payLaari)}.`,
        `Saving = ${formatMvrFromLaari(normalLaari)} − ${formatMvrFromLaari(payLaari)} = ${formatMvrFromLaari(saveLaari)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (NIE p. 59 bar models, multi-step %, MVR offers)
// ---------------------------------------------------------------------------

function buildCorePercentBarMultiStep(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { pct: 30, total: 220, unit: 'kg', ctx: 'fresh skipjack tuna' },
    { pct: 30, total: 180, unit: 'kg', ctx: 'island bananas' },
    { pct: 40, total: 150, unit: 'kg', ctx: 'rice sacks' },
    { pct: 60, total: 250, unit: 'L', ctx: 'rainwater stored' },
    { pct: 70, total: 140, unit: 'kg', ctx: 'coconuts harvested' },
    { pct: 80, total: 120, unit: 'm', ctx: 'fishing line' },
    { pct: 30, total: 260, unit: 'kg', ctx: 'dried fish' },
    { pct: 40, total: 320, unit: 'L', ctx: 'drinking water' },
    { pct: 60, total: 180, unit: 'kg', ctx: 'flour delivered' },
    { pct: 70, total: 210, unit: 'm', ctx: 'bunting ribbon' },
  ] as const;
  const c = rng.pick(cases);
  const tenPct = c.total / 10;
  const ans = (c.total * c.pct) / 100;

  return {
    signature: `core-bar:${c.pct}:${c.total}:${c.unit}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Use the percentage bar model below to calculate ${c.pct}% of ${c.total} ${c.unit} of ${c.ctx}.`,
      visual: makePercentBarVisual(
        c.pct,
        `${c.total} ${c.unit}`,
        `${ans} ${c.unit}`,
        10,
        `Percentage bar model divided into 10% segments showing ${c.pct}% of ${c.total} ${c.unit}.`,
      ),
      answerLines: 2,
      answer: `${ans} ${c.unit}`,
      workingSteps: [
        `Find 10% of ${c.total} ${c.unit}: ${c.total} ÷ 10 = ${tenPct} ${c.unit}.`,
        `Multiply by ${c.pct / 10} to find ${c.pct}%: ${c.pct / 10} × ${tenPct} ${c.unit} = ${ans} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePercentWith5s(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([15, 35, 45, 55, 65, 85] as const);
  const total = rng.pick([40, 60, 80, 120, 140, 160, 180, 200, 240, 300] as const);
  const tenPct = total / 10;
  const fivePct = total / 20;
  const tensCount = Math.floor(pct / 10);
  const ans = (total * pct) / 100;

  return {
    signature: `core-p5:${pct}:${total}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${pct}% of ${total}. Show how you combine 10% and 5% parts.`,
      answerLines: 2,
      answer: String(ans),
      workingSteps: [
        `10% of ${total} = ${tenPct}, and 5% of ${total} = ${fivePct}.`,
        `${pct}% = (${tensCount} × ${tenPct}) + ${fivePct} = ${tensCount * tenPct} + ${fivePct} = ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDiscountSalePrice(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const items = [
    { name: 'school backpack', priceMvr: 260 },
    { name: 'badminton racket', priceMvr: 180 },
    { name: 'scientific calculator', priceMvr: 240 },
    { name: 'snorkelling mask', priceMvr: 320 },
    { name: 'sports jersey', priceMvr: 160 },
    { name: 'reading lamp', priceMvr: 220 },
    { name: 'bicycle helmet', priceMvr: 300 },
  ] as const;
  const item = rng.pick(items);
  const pct = rng.pick([15, 20, 25, 30, 40] as const);
  const discountLaari = item.priceMvr * pct;
  const saleLaari = item.priceMvr * 100 - discountLaari;

  return {
    signature: `core-sale:${item.name}:${pct}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `During a Ramadan promotion in ${island.display}, a ${item.name} costing MVR ${item.priceMvr} is reduced by ${pct}%. Find the discount and the sale price.`,
      answerLines: 2,
      answer: `Discount ${formatMvrFromLaari(discountLaari)}, Sale price ${formatMvrFromLaari(saleLaari)}`,
      workingSteps: [
        `Discount = ${pct}% of MVR ${item.priceMvr} = ${formatMvrFromLaari(discountLaari)}.`,
        `Sale price = MVR ${item.priceMvr} − ${formatMvrFromLaari(discountLaari)} = ${formatMvrFromLaari(saleLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreBuyOneHalfPrice(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    { name: 'box of dates', priceMvr: 60 },
    { name: 'storybook', priceMvr: 48 },
    { name: 'water bottle', priceMvr: 64 },
    { name: 'polo shirt', priceMvr: 120 },
    { name: 'pair of trainers', priceMvr: 240 },
    { name: 'art sketchbook', priceMvr: 36 },
    { name: 'umbrella', priceMvr: 90 },
    { name: 'beach towel', priceMvr: 140 },
  ] as const;
  const item = rng.pick(items);
  const normalLaari = 2 * item.priceMvr * 100;
  const saveLaari = (item.priceMvr * 100) / 2;
  const payLaari = normalLaari - saveLaari;

  return {
    signature: `core-b1half:${item.name}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `A store offers "Buy 1, get the 2nd at half price" on a ${item.name} priced at MVR ${item.priceMvr} each. Find the total cost for 2 items and the amount saved.`,
      answerLines: 2,
      answer: `Cost ${formatMvrFromLaari(payLaari)}, save ${formatMvrFromLaari(saveLaari)}`,
      workingSteps: [
        `Normal price for 2 items: 2 × MVR ${item.priceMvr} = ${formatMvrFromLaari(normalLaari)}.`,
        `Half price for the 2nd item: MVR ${item.priceMvr} ÷ 2 = ${formatMvrFromLaari(saveLaari)} saved.`,
        `Total cost: MVR ${item.priceMvr} + ${formatMvrFromLaari(saveLaari)} = ${formatMvrFromLaari(payLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreBuyTwoGetOneFree(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    { name: 'carton of juice', priceMvr: 24 },
    { name: 'packet of oats', priceMvr: 36 },
    { name: 'bottle of coconut oil', priceMvr: 45 },
    { name: 'notebook', priceMvr: 30 },
    { name: 'tin of tuna', priceMvr: 21 },
    { name: 'box of crayons', priceMvr: 27 },
    { name: 'pack of pens', priceMvr: 18 },
  ] as const;
  const item = rng.pick(items);
  const payLaari = 2 * item.priceMvr * 100;
  const saveLaari = item.priceMvr * 100;
  const unitLaari = payLaari / 3;

  return {
    signature: `core-b2g1:${item.name}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `A supermarket runs a "Buy 2, get 1 free" offer on a ${item.name} costing MVR ${item.priceMvr} each. If you take 3 items, how much do you save, and what is the effective price per item?`,
      answerLines: 2,
      answer: `Save ${formatMvrFromLaari(saveLaari)}, ${formatMvrFromLaari(unitLaari)} per item`,
      workingSteps: [
        `You pay for 2 items and get 1 free, so you save ${formatMvrFromLaari(saveLaari)}.`,
        `Total paid for 3 items: 2 × MVR ${item.priceMvr} = ${formatMvrFromLaari(payLaari)}.`,
        `Effective price per item: ${formatMvrFromLaari(payLaari)} ÷ 3 = ${formatMvrFromLaari(unitLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePercentBarRemaining(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { pct: 30, total: 150, unit: 'kg', action: 'sold at the market' },
    { pct: 40, total: 250, unit: 'L', action: 'used for watering crops' },
    { pct: 60, total: 200, unit: 'kg', action: 'packed for export' },
    { pct: 70, total: 120, unit: 'm', action: 'used for fencing' },
    { pct: 20, total: 350, unit: 'L', action: 'pumped into bottles' },
    { pct: 30, total: 240, unit: 'kg', action: 'shared with neighbours' },
  ] as const;
  const c = rng.pick(cases);
  const used = (c.total * c.pct) / 100;
  const left = c.total - used;

  return {
    signature: `core-rem:${c.pct}:${c.total}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Use the percentage bar model to find ${c.pct}% of ${c.total} ${c.unit} that was ${c.action}, then calculate how many ${c.unit} remain.`,
      visual: makePercentBarVisual(
        c.pct,
        `${c.total} ${c.unit}`,
        `${used} ${c.unit}`,
        10,
        `Percentage bar model showing ${c.pct}% of ${c.total} ${c.unit}.`,
      ),
      answerLines: 2,
      answer: `${left} ${c.unit}`,
      workingSteps: [
        `Find ${c.pct}% of ${c.total} ${c.unit}: ${c.pct / 10} × ${c.total / 10} = ${used} ${c.unit}.`,
        `Subtract from total: ${c.total} − ${used} = ${left} ${c.unit} remaining.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (best-buy offer comparisons & multi-step MVR)
// ---------------------------------------------------------------------------

function buildChallengeBestBuyB2G1vsPct(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    { name: 'boxes of dates', priceMvr: 60 },
    { name: 'bottles of honey', priceMvr: 120 },
    { name: 'storybooks', priceMvr: 80 },
    { name: 'school shirts', priceMvr: 100 },
    { name: 'packs of tuna tins', priceMvr: 140 },
    { name: 'water bottles', priceMvr: 90 },
  ] as const;
  const item = rng.pick(items);
  const pctB = rng.pick([25, 30, 40] as const);

  // Buying 3 items
  const normalLaari = 3 * item.priceMvr * 100;
  const costALaari = 2 * item.priceMvr * 100; // Buy 2 get 1 free (~33.3% off)
  const discountBLaari = (normalLaari * pctB) / 100;
  const costBLaari = normalLaari - discountBLaari;
  const diffLaari = Math.abs(costALaari - costBLaari);
  const winner = costALaari < costBLaari ? 'Shop A' : 'Shop B';

  return {
    signature: `chal-b2g1-vs-pct:${item.priceMvr}:${pctB}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `You need 3 ${item.name} normally priced at MVR ${item.priceMvr} each. Shop A offers "Buy 2, get 1 free". Shop B offers "${pctB}% off all 3 items". Which shop is the best buy, and how much more do you save there?`,
      answerLines: 3,
      answer: `${winner} by ${formatMvrFromLaari(diffLaari)}`,
      workingSteps: [
        `Normal price for 3 items: 3 × MVR ${item.priceMvr} = ${formatMvrFromLaari(normalLaari)}.`,
        `Shop A ("Buy 2, get 1 free"): pay 2 × MVR ${item.priceMvr} = ${formatMvrFromLaari(costALaari)}.`,
        `Shop B (${pctB}% off): discount = ${formatMvrFromLaari(discountBLaari)}, pay ${formatMvrFromLaari(costBLaari)}.`,
        `${winner} is cheaper by ${formatMvrFromLaari(diffLaari)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeBestBuyB1HalfvsPct(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    { name: 'pairs of sandals', priceMvr: 80 },
    { name: 'school backpacks', priceMvr: 200 },
    { name: 'badminton rackets', priceMvr: 160 },
    { name: 'lunch boxes', priceMvr: 120 },
    { name: 'reading lamps', priceMvr: 140 },
    { name: 'raincoats', priceMvr: 100 },
  ] as const;
  const item = rng.pick(items);
  const pctB = rng.pick([20, 30] as const);

  // Buying 2 items
  const normalLaari = 2 * item.priceMvr * 100;
  const costALaari = item.priceMvr * 100 + (item.priceMvr * 100) / 2; // 25% off total
  const discountBLaari = (normalLaari * pctB) / 100;
  const costBLaari = normalLaari - discountBLaari;
  const diffLaari = Math.abs(costALaari - costBLaari);
  const winner = costALaari < costBLaari ? 'Shop A' : 'Shop B';

  return {
    signature: `chal-b1half-vs-pct:${item.priceMvr}:${pctB}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `You want to buy 2 ${item.name} priced at MVR ${item.priceMvr} each. Shop A offers "Buy 1, get the 2nd at half price". Shop B offers "${pctB}% off both items". Which shop is the best buy, and by how much?`,
      answerLines: 3,
      answer: `${winner} by ${formatMvrFromLaari(diffLaari)}`,
      workingSteps: [
        `Normal price for 2 items: 2 × MVR ${item.priceMvr} = ${formatMvrFromLaari(normalLaari)}.`,
        `Shop A: MVR ${item.priceMvr} + ${formatMvrFromLaari((item.priceMvr * 100) / 2)} = ${formatMvrFromLaari(costALaari)}.`,
        `Shop B (${pctB}% off): ${formatMvrFromLaari(normalLaari)} − ${formatMvrFromLaari(discountBLaari)} = ${formatMvrFromLaari(costBLaari)}.`,
        `${winner} is cheaper by ${formatMvrFromLaari(diffLaari)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeBestBuyPacks(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { item: 'canned tuna', qtyA: 4, priceA: 72, qtyB: 6, priceB: 102, unit: 'tin' },
    { item: 'mango juice', qtyA: 5, priceA: 110, qtyB: 8, priceB: 168, unit: 'pack' },
    { item: 'exercise books', qtyA: 4, priceA: 52, qtyB: 6, priceB: 72, unit: 'book' },
    { item: 'coconut water bottles', qtyA: 3, priceA: 48, qtyB: 5, priceB: 75, unit: 'bottle' },
    { item: 'biscuit packets', qtyA: 4, priceA: 64, qtyB: 5, priceB: 75, unit: 'packet' },
    { item: 'granola bars', qtyA: 6, priceA: 96, qtyB: 8, priceB: 120, unit: 'bar' },
  ] as const;
  const c = rng.pick(cases);
  const unitALaari = (c.priceA * 100) / c.qtyA;
  const unitBLaari = (c.priceB * 100) / c.qtyB;
  const diffLaari = Math.abs(unitALaari - unitBLaari);
  const winner = unitALaari < unitBLaari ? 'Pack A' : 'Pack B';

  return {
    signature: `chal-pack:${c.item}:${c.qtyA}:${c.qtyB}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `Compare two packs of ${c.item}: Pack A has ${c.qtyA} for MVR ${c.priceA}, and Pack B has ${c.qtyB} for MVR ${c.priceB}. Which pack is the best buy, and how much cheaper is it per ${c.unit}?`,
      answerLines: 2,
      answer: `${winner} by ${formatMvrFromLaari(diffLaari)} per ${c.unit}`,
      workingSteps: [
        `Pack A unit price: MVR ${c.priceA} ÷ ${c.qtyA} = ${formatMvrFromLaari(unitALaari)} per ${c.unit}.`,
        `Pack B unit price: MVR ${c.priceB} ÷ ${c.qtyB} = ${formatMvrFromLaari(unitBLaari)} per ${c.unit}.`,
        `${winner} is the best buy by ${formatMvrFromLaari(diffLaari)} per ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePercentBarMultiStepPack(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const cases = [
    { pct: 30, total: 200, boxes: 7, unit: 'kg', item: 'skipjack tuna' }, // rem 140 / 7 = 20
    { pct: 40, total: 150, boxes: 6, unit: 'kg', item: 'reef fish' }, // rem 90 / 6 = 15
    { pct: 20, total: 250, boxes: 8, unit: 'kg', item: 'coconuts' }, // rem 200 / 8 = 25
    { pct: 60, total: 180, boxes: 6, unit: 'kg', item: 'bananas' }, // rem 72 / 6 = 12
    { pct: 30, total: 300, boxes: 7, unit: 'kg', item: 'dried fish' }, // rem 210 / 7 = 30
    { pct: 40, total: 250, boxes: 5, unit: 'L', item: 'mango juice' }, // rem 150 / 5 = 30
  ] as const;
  const c = rng.pick(cases);
  const sold = (c.total * c.pct) / 100;
  const rem = c.total - sold;
  const perBox = rem / c.boxes;

  return {
    signature: `chal-bar-pack:${c.pct}:${c.total}:${c.boxes}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `A cooperative collects ${c.total} ${c.unit} of ${c.item}. They sell ${c.pct}% at the Malé market (shown on the bar model) and pack the remainder equally into ${c.boxes} crates. How many ${c.unit} are in each crate?`,
      visual: makePercentBarVisual(
        c.pct,
        `${c.total} ${c.unit}`,
        `${sold} ${c.unit}`,
        10,
        `Percentage bar model showing ${c.pct}% of ${c.total} ${c.unit}.`,
      ),
      answerLines: 3,
      answer: `${perBox} ${c.unit}`,
      workingSteps: [
        `Amount sold: ${c.pct}% of ${c.total} ${c.unit} = ${sold} ${c.unit}.`,
        `Remainder: ${c.total} − ${sold} = ${rem} ${c.unit}.`,
        `Each crate: ${rem} ÷ ${c.boxes} = ${perBox} ${c.unit}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeBudgetChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { budget: 300, item: 'school bag', price: 240, pct: 25 }, // sale 180, change 120
    { budget: 250, item: 'football boots', price: 220, pct: 30 }, // sale 154, change 96
    { budget: 200, item: 'geometry kit', price: 160, pct: 15 }, // sale 136, change 64
    { budget: 400, item: 'snorkelling set', price: 360, pct: 20 }, // sale 288, change 112
    { budget: 150, item: 'reading set', price: 140, pct: 35 }, // sale 91, change 59
    { budget: 500, item: 'bicycle pump & lock', price: 420, pct: 25 }, // sale 315, change 185
  ] as const;
  const c = rng.pick(cases);
  const discountLaari = c.price * c.pct;
  const saleLaari = c.price * 100 - discountLaari;
  const changeLaari = c.budget * 100 - saleLaari;

  return {
    signature: `chal-budget:${c.price}:${c.pct}:${c.budget}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `${student} has MVR ${c.budget} and buys a ${c.item} originally priced at MVR ${c.price} with a ${c.pct}% discount. How much money does ${student} have left?`,
      answerLines: 3,
      answer: formatMvrFromLaari(changeLaari),
      workingSteps: [
        `Discount: ${c.pct}% of MVR ${c.price} = ${formatMvrFromLaari(discountLaari)}.`,
        `Sale price: MVR ${c.price} − ${formatMvrFromLaari(discountLaari)} = ${formatMvrFromLaari(saleLaari)}.`,
        `Change: MVR ${c.budget} − ${formatMvrFromLaari(saleLaari)} = ${formatMvrFromLaari(changeLaari)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeReversePercent(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { pct: 20, part: 36, unit: 'L', ctx: 'a dhoni fuel tank' },
    { pct: 25, part: 18, unit: 'students', ctx: 'a Grade 6 year group' },
    { pct: 10, part: 24, unit: 'kg', ctx: 'a fish market crate' },
    { pct: 30, part: 45, unit: 'books', ctx: 'a classroom library' },
    { pct: 40, part: 64, unit: 'km', ctx: 'an atoll ferry route' },
    { pct: 25, part: 35, unit: 'MVR', ctx: 'a savings jar' },
  ] as const;
  const c = rng.pick(cases);
  const whole = (c.part * 100) / c.pct;
  const answerText =
    c.unit === 'MVR' ? `MVR ${whole}` : `${whole} ${c.unit}`;

  return {
    signature: `chal-rev:${c.pct}:${c.part}`,
    question: {
      id: `naf618-q${qNum}`,
      number: qNum,
      prompt: `${c.pct}% of ${c.ctx} is ${c.unit === 'MVR' ? `MVR ${c.part}` : `${c.part} ${c.unit}`}. What is the full (100%) amount?`,
      answerLines: 2,
      answer: answerText,
      workingSteps: [
        `Divide by ${c.pct / 5} to find 5%, or scale ${c.pct}% up to 100%.`,
        `100% = (${c.part} ÷ ${c.pct}) × 100 = ${answerText}.`,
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
    buildSupportPercentBar10s,
    buildSupportPercentBarQuarters,
    buildSupportSimpleDiscount,
    buildSupportDirectPercent,
    buildSupportSalePrice,
    buildSupportBuyTwoGetOne,
  ],
  core: [
    buildCorePercentBarMultiStep,
    buildCoreDiscountSalePrice,
    buildCoreBuyOneHalfPrice,
    buildCorePercentWith5s,
    buildCoreBuyTwoGetOneFree,
    buildCorePercentBarRemaining,
  ],
  challenge: [
    buildChallengeBestBuyB2G1vsPct,
    buildChallengeBestBuyB1HalfvsPct,
    buildChallengePercentBarMultiStepPack,
    buildChallengeBestBuyPacks,
    buildChallengeBudgetChange,
    buildChallengeReversePercent,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the percentage bar models to find benchmark percentages (10%, 20%, 25%, 50%, 75%) and calculate simple MVR discounts.',
  core:
    'Calculate multi-step percentages of quantities, find sale prices after MVR discounts, and evaluate special shop offers.',
  challenge:
    'Compare "best buy" promotions and solve multi-step percentage and MVR discount problems. Show all steps clearly.',
};

export const naf618Generator: GeneratorModule = {
  outcomeCode: 'NAF618',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenKeys = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = builder(i + 1, rng);
        const key = questionKey(candidate.question);
        if (!seenSignatures.has(candidate.signature) && !seenKeys.has(key)) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 20; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
            const key = questionKey(candidate.question);
            if (!seenSignatures.has(candidate.signature) && !seenKeys.has(key)) {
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
      seenKeys.add(questionKey(chosen.question));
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
        'Explain how finding 10% first on a percentage bar model helps you calculate 30% of 220 kg mentally.',
        'Why is "Buy 1, get the 2nd at half price" the same as 25% off two identical items, not 50% off?',
        'When comparing "Buy 2, get 1 free" against "30% off", what steps do you take to be sure which is the best buy?',
      ],
    };
  },
};
