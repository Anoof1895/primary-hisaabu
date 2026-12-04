import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX,
  MVR_SHOP_ITEMS,
  type MaldivianIsland,
  type MvrShopItem,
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
 * MPS502 (Grade 5, NIE p. 43 — Problem Solving & Application):
 * "Analyse, plan, carry out the plan and reflect on the process in problem
 * solving situations."
 *
 * Multi-step Grade 5 applied scenarios combining strands:
 * 1. MVR best-buy budgeting with decimals (using MVR_SHOP_ITEMS).
 * 2. Composite L-shape / rectangular area + tiling/fencing cost (`composite-grid`).
 * 3. Cuboid volume + litre capacity (`isometric-cubes`).
 * 4. Environmental / island temperature or waste data analysis (`bar-chart` / `line-graph`).
 *
 * Every question explicitly tests reasonableness and asks students to draw a
 * justified conclusion.
 */

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatMvr(n: number): string {
  return `MVR ${round2(n).toFixed(2)}`;
}

export function calcBestBuyComparison(
  qtyA: number,
  totalA: number,
  qtyB: number,
  totalB: number,
): {
  unitA: number;
  unitB: number;
  betterPack: 'A' | 'B';
  unitSavings: number;
} {
  const unitA = round2(totalA / qtyA);
  const unitB = round2(totalB / qtyB);
  const betterPack = unitA <= unitB ? 'A' : 'B';
  const unitSavings = round2(Math.abs(unitA - unitB));
  return { unitA, unitB, betterPack, unitSavings };
}

export function calcLShapeMetrics(
  topLeft: number,
  innerHoriz: number,
  innerVert: number,
  right: number,
): {
  left: number;
  bottom: number;
  area: number;
  perimeter: number;
} {
  const bottom = topLeft + innerHoriz;
  const left = innerVert + right;
  const area = topLeft * left + innerHoriz * right;
  const perimeter = 2 * (left + bottom);
  return { left, bottom, area, perimeter };
}

export function calcCuboidCapacityLitres(
  lengthDm: number,
  widthDm: number,
  heightDm: number,
): {
  blocks: number;
  volumeCm3: number;
  litres: number;
} {
  const blocks = lengthDm * widthDm * heightDm;
  const volumeCm3 = blocks * 1000;
  const litres = blocks; // 1 dm³ = 1,000 cm³ = 1 L
  return { blocks, volumeCm3, litres };
}

export function calcDataSummary(values: readonly number[]): {
  total: number;
  mean: number;
  min: number;
  max: number;
  range: number;
} {
  const total = round2(values.reduce((acc, v) => acc + v, 0));
  const mean = round2(total / values.length);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = round2(max - min);
  return { total, mean, min, max, range };
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  shopItems: MvrShopItem[];
  shopIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    shopItems: rng.shuffle(MVR_SHOP_ITEMS),
    shopIdx: 0,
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

function nextShopItem(state: GenerationState): MvrShopItem {
  const item = state.shopItems[state.shopIdx % state.shopItems.length];
  state.shopIdx += 1;
  return item;
}

/* -------------------------------------------------------------------------- */
/*                    SCENARIO 1: MVR Best-Buy Budgeting                      */
/* -------------------------------------------------------------------------- */

function buildMvrBestBuy(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  // Choose an item whose price works cleanly for bundle pricing
  let item = nextShopItem(state);
  if (item.priceMvr > 100) {
    item = nextShopItem(state);
  }

  const baseUnit = item.priceMvr;
  const qtyA = tier === 'support' ? 4 : rng.pick([4, 5]);
  const qtyB = tier === 'support' ? 5 : rng.pick([6, 8]);

  // Construct exact decimal unit prices (multiples of 0.25) so divisions terminate cleanly
  const discountB = tier === 'support' ? 1.0 : rng.pick([0.5, 0.75, 1.25]);
  const discountA = tier === 'challenge' ? rng.pick([0.25, 1.5]) : 0;
  const unitA = round2(Math.max(2.5, baseUnit - discountA));
  const unitB = round2(Math.max(2.0, baseUnit - discountB));
  // Ensure unitA !== unitB
  const finalUnitB = unitB === unitA ? round2(unitA - 0.5) : unitB;

  const totalA = round2(qtyA * unitA);
  const totalB = round2(qtyB * finalUnitB);
  const comparison = calcBestBuyComparison(qtyA, totalA, qtyB, totalB);

  const budget = Math.ceil((Math.max(totalA, totalB) + 40) / 50) * 50;
  const chosenTotal = comparison.betterPack === 'A' ? totalA : totalB;
  const change = round2(budget - chosenTotal);
  const estClaim = round2(chosenTotal + (tier === 'support' ? 100 : 150));

  return {
    id: `mps502-q${qNum}`,
    number: qNum,
    prompt: `${student} is buying "${item.name}" supplies in ${island.display} with a budget of ${formatMvr(budget)}. Shop A sells a pack of ${qtyA} for ${formatMvr(totalA)}, while Shop B sells a pack of ${qtyB} for ${formatMvr(totalB)}. (a) Calculate the unit price (cost per item) for each shop. (b) Which shop offers the better buy, and how much is saved per item? (c) ${student} estimates the better pack will leave less than MVR 5 change — check if this estimate is reasonable by finding the exact change, and write a conclusion.`,
    answerLines: 4,
    answer: `(a) Shop A: ${formatMvr(comparison.unitA)} each; Shop B: ${formatMvr(comparison.unitB)} each. (b) Shop ${comparison.betterPack} is the better buy (saves ${formatMvr(comparison.unitSavings)} per item). (c) Unreasonable — exact change is ${formatMvr(change)} from ${formatMvr(budget)} (not under MVR 5; total is ${formatMvr(chosenTotal)}, far below ${formatMvr(estClaim)}).`,
    workingSteps: [
      `Shop A unit price: ${formatMvr(totalA)} ÷ ${qtyA} = ${formatMvr(comparison.unitA)} per item.`,
      `Shop B unit price: ${formatMvr(totalB)} ÷ ${qtyB} = ${formatMvr(comparison.unitB)} per item.`,
      `Better buy: Shop ${comparison.betterPack}, saving ${formatMvr(comparison.unitSavings)} per item.`,
      `Exact change: ${formatMvr(budget)} − ${formatMvr(chosenTotal)} = ${formatMvr(change)}. Therefore claiming change is under MVR 5 is unreasonable; ${student} should buy from Shop ${comparison.betterPack}.`,
    ],
    marks: 4,
  };
}

function buildMvrShoppingBudget(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const item1 = nextShopItem(state);
  const item2 = nextShopItem(state);

  const q1 = tier === 'support' ? rng.int(2, 3) : rng.int(3, 5);
  const q2 = tier === 'support' ? rng.int(2, 3) : rng.int(2, 4);

  const sub1 = round2(q1 * item1.priceMvr);
  const sub2 = round2(q2 * item2.priceMvr);
  const total = round2(sub1 + sub2);

  const overBudget = tier === 'challenge' && state.variantCounter % 2 === 1;
  state.variantCounter += 1;
  const budget = overBudget
    ? Math.max(50, Math.floor((total - 15) / 10) * 10)
    : Math.ceil((total + 25) / 50) * 50;
  const diff = round2(Math.abs(budget - total));
  const roundedEst = Math.round(item1.priceMvr) * q1 + Math.round(item2.priceMvr) * q2;

  return {
    id: `mps502-q${qNum}`,
    number: qNum,
    prompt: `For a class project in ${island.display}, ${student} plans to buy ${q1} × ${item1.name} (${formatMvr(item1.priceMvr)} each) and ${q2} × ${item2.name} (${formatMvr(item2.priceMvr)} each) using ${formatMvr(budget)}. (a) Estimate the total cost first by rounding each price to the nearest MVR. (b) Calculate the exact total cost. (c) Check whether your exact answer is reasonable compared to your estimate, and conclude whether ${formatMvr(budget)} is enough (state the exact change or shortfall).`,
    answerLines: 4,
    answer: `(a) Estimate ≈ MVR ${roundedEst}. (b) Exact total = ${formatMvr(total)}. (c) Reasonable (within a few MVR of the estimate); ${formatMvr(budget)} is ${overBudget ? `not enough — short by ${formatMvr(diff)}` : `enough — change is ${formatMvr(diff)}`}.`,
    workingSteps: [
      `Estimate: (${q1} × MVR ${Math.round(item1.priceMvr)}) + (${q2} × MVR ${Math.round(item2.priceMvr)}) = MVR ${roundedEst}.`,
      `Exact cost: (${q1} × ${formatMvr(item1.priceMvr)} = ${formatMvr(sub1)}) + (${q2} × ${formatMvr(item2.priceMvr)} = ${formatMvr(sub2)}) = ${formatMvr(total)}.`,
      `Reasonableness: ${formatMvr(total)} is very close to the estimate MVR ${roundedEst}.`,
      overBudget
        ? `Conclusion: ${formatMvr(total)} > ${formatMvr(budget)}, so the budget is short by ${formatMvr(diff)}.`
        : `Conclusion: ${formatMvr(total)} ≤ ${formatMvr(budget)}, so the budget is enough with ${formatMvr(diff)} left over.`,
    ],
    marks: 4,
  };
}

/* -------------------------------------------------------------------------- */
/*          SCENARIO 2: Composite Area/Perimeter + Tiling/Fencing Cost        */
/* -------------------------------------------------------------------------- */

function buildCompositeAreaTiling(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);

  if (tier === 'support') {
    const length = rng.int(7, 12);
    const width = rng.int(4, 7);
    const area = length * width;
    const perimeter = 2 * (length + width);
    const costPerSqM = rng.pick([40, 50, 60]);
    const totalCost = area * costPerSqM;
    const budget = totalCost + rng.pick([200, 400, 500]);
    const leftover = budget - totalCost;
    const wrongClaim = perimeter * costPerSqM;

    return {
      id: `mps502-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} is tiling a rectangular reading courtyard (${length} m by ${width} m) shown below at MVR ${costPerSqM} per m², with a budget of MVR ${budget.toLocaleString('en-US')}. (a) Calculate the area and total tiling cost. (b) ${student} mistakenly multiplied the perimeter (${perimeter} m) by MVR ${costPerSqM} to get MVR ${wrongClaim.toLocaleString('en-US')}. Explain why ${student}'s answer is not reasonable for tiling, and write a conclusion stating whether the school's budget is enough.`,
      visual: {
        type: 'composite-grid',
        variant: 'dimensioned',
        shape: 'rectangle',
        dimensions: {
          top: `${length} m`,
          right: `${width} m`,
        },
        alt: `Rectangular courtyard measuring ${length} m by ${width} m.`,
      },
      answerLines: 4,
      answer: `(a) Area = ${area} m²; Cost = MVR ${totalCost.toLocaleString('en-US')}. (b) Perimeter measures the outside edge (m), not the surface (m²). The budget is enough with MVR ${leftover.toLocaleString('en-US')} remaining.`,
      workingSteps: [
        `Area = ${length} m × ${width} m = ${area} m².`,
        `Total tiling cost = ${area} × MVR ${costPerSqM} = MVR ${totalCost.toLocaleString('en-US')}.`,
        `Reasonableness: Tiling covers area (m²), whereas ${student} used perimeter (${perimeter} m).`,
        `Conclusion: MVR ${totalCost.toLocaleString('en-US')} ≤ MVR ${budget.toLocaleString('en-US')}, leaving MVR ${leftover.toLocaleString('en-US')}.`,
      ],
      marks: 4,
    };
  }

  // Core & Challenge: L-shape courtyard/veranda
  const topLeft = rng.int(3, 5);
  const innerHoriz = rng.int(3, 6);
  const innerVert = rng.int(2, 4);
  const right = rng.int(3, 5);
  const m = calcLShapeMetrics(topLeft, innerHoriz, innerVert, right);
  const costPerSqM = tier === 'core' ? rng.pick([50, 60, 80]) : rng.pick([75, 85, 95]);
  const fencingPerM = rng.pick([45, 55, 65]);
  const tilingCost = m.area * costPerSqM;
  const fencingCost = m.perimeter * fencingPerM;
  const includeFencing = tier === 'challenge';
  const totalCost = includeFencing ? tilingCost + fencingCost : tilingCost;
  const overBudget = state.variantCounter % 2 === 1;
  state.variantCounter += 1;
  const budget = overBudget
    ? Math.floor((totalCost - 250) / 100) * 100
    : Math.ceil((totalCost + 350) / 100) * 100;
  const diff = Math.abs(budget - totalCost);
  const boundingArea = m.bottom * m.left;

  const dims: Record<string, string> = {
    left: `${m.left} m`,
    bottom: `${m.bottom} m`,
    topLeft: `${topLeft} m`,
    innerVert: tier === 'challenge' ? '?' : `${innerVert} m`,
    innerHoriz: tier === 'core' ? '?' : `${innerHoriz} m`,
    right: `${right} m`,
  };

  return {
    id: `mps502-q${qNum}`,
    number: qNum,
    prompt: `The council on ${island.display} plans to upgrade the L-shaped community veranda shown below. Tiling costs MVR ${costPerSqM} per m²${includeFencing ? ` and safety railing around the entire perimeter costs MVR ${fencingPerM} per m` : ''}. The council's budget is MVR ${budget.toLocaleString('en-US')}. (a) Find the missing edge and calculate the total area${includeFencing ? ' and perimeter' : ''}. (b) Calculate the total project cost. (c) Check reasonableness using the bounding rectangle (${m.bottom} m × ${m.left} m = ${boundingArea} m²) and conclude whether the budget is sufficient.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: dims,
      splitLine: true,
      alt: `L-shaped veranda with outer dimensions ${m.left} m by ${m.bottom} m and one missing inner dimension.`,
    },
    answerLines: 4,
    answer: `(a) Missing edge = ${tier === 'challenge' ? innerVert : innerHoriz} m; Area = ${m.area} m²${includeFencing ? `; Perimeter = ${m.perimeter} m` : ''}. (b) Total cost = MVR ${totalCost.toLocaleString('en-US')}. (c) Reasonable since ${m.area} m² < ${boundingArea} m²; budget is ${overBudget ? `insufficient by MVR ${diff.toLocaleString('en-US')}` : `sufficient with MVR ${diff.toLocaleString('en-US')} left`}.`,
    workingSteps: [
      tier === 'challenge'
        ? `Missing vertical edge = ${m.left} − ${right} = ${innerVert} m.`
        : `Missing horizontal edge = ${m.bottom} − ${topLeft} = ${innerHoriz} m.`,
      `Area = (${topLeft} × ${m.left}) + (${innerHoriz} × ${right}) = ${topLeft * m.left} + ${innerHoriz * right} = ${m.area} m² (reasonable since it is less than the ${m.bottom} × ${m.left} = ${boundingArea} m² bounding rectangle).`,
      ...(includeFencing
        ? [
            `Perimeter = 2 × (${m.left} + ${m.bottom}) = ${m.perimeter} m.`,
            `Cost = (${m.area} × MVR ${costPerSqM}) + (${m.perimeter} × MVR ${fencingPerM}) = MVR ${tilingCost.toLocaleString('en-US')} + MVR ${fencingCost.toLocaleString('en-US')} = MVR ${totalCost.toLocaleString('en-US')}.`,
          ]
        : [
            `Tiling cost = ${m.area} × MVR ${costPerSqM} = MVR ${totalCost.toLocaleString('en-US')}.`,
          ]),
      overBudget
        ? `Conclusion: MVR ${totalCost.toLocaleString('en-US')} exceeds the MVR ${budget.toLocaleString('en-US')} budget by MVR ${diff.toLocaleString('en-US')}.`
        : `Conclusion: MVR ${totalCost.toLocaleString('en-US')} fits within the MVR ${budget.toLocaleString('en-US')} budget with MVR ${diff.toLocaleString('en-US')} left.`,
    ],
    marks: 4,
  };
}

/* -------------------------------------------------------------------------- */
/*                 SCENARIO 3: Cuboid Volume + Litre Capacity                 */
/* -------------------------------------------------------------------------- */

function buildCuboidVolumeCapacity(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);

  const length = tier === 'support' ? rng.int(2, 4) : rng.int(3, 5);
  const width = tier === 'support' ? rng.int(2, 3) : rng.int(2, 4);
  const height = tier === 'support' ? 2 : rng.int(2, 3);
  const cap = calcCuboidCapacityLitres(length, width, height);

  const lengthCm = length * 10;
  const widthCm = width * 10;
  const heightCm = height * 10;

  const bottleLitres = tier === 'support' ? 2 : rng.pick([1.5, 2, 3]);
  const fullBottles = Math.floor(cap.litres / bottleLitres);
  const targetLitres = cap.litres + rng.pick([-4, 6]);
  const fitsTarget = targetLitres <= cap.litres;
  const wrongAddition = length + width + height;

  return {
    id: `mps502-q${qNum}`,
    number: qNum,
    prompt: `A rainwater storage box in ${island.display} is modelled below where each unit cube represents a 10 cm × 10 cm × 10 cm block (1,000 cm³ = 1 litre). Its dimensions are ${lengthCm} cm × ${widthCm} cm × ${heightCm} cm. (a) Find the volume in cm³ and capacity in litres. (b) How many full ${bottleLitres}-litre jugs can be filled from a full box? (c) ${student} claims the box holds only ${wrongAddition} litres because ${length} + ${width} + ${height} = ${wrongAddition}. Explain why ${student}'s claim is unreasonable, and conclude whether the box can hold ${targetLitres} litres.`,
    visual: {
      type: 'isometric-cubes',
      length,
      width,
      height,
      showDimensions: true,
      unitLabel: 'dm',
      alt: `Isometric cuboid made of ${length} by ${width} by ${height} unit cubes (${cap.blocks} cubes = ${cap.litres} litres).`,
    },
    answerLines: 4,
    answer: `(a) Volume = ${cap.volumeCm3.toLocaleString('en-US')} cm³ = ${cap.litres} L. (b) ${fullBottles} full ${bottleLitres}-litre jugs. (c) ${student} added dimensions instead of multiplying (${length} × ${width} × ${height} = ${cap.litres} L). Conclusion: The box ${fitsTarget ? `can hold ${targetLitres} L (${cap.litres} L ≥ ${targetLitres} L)` : `cannot hold ${targetLitres} L (short by ${targetLitres - cap.litres} L)`}.`,
    workingSteps: [
      `Number of 1-litre blocks = ${length} × ${width} × ${height} = ${cap.blocks} blocks.`,
      `Volume = ${lengthCm} × ${widthCm} × ${heightCm} = ${cap.volumeCm3.toLocaleString('en-US')} cm³ = ${cap.litres} litres (since 1,000 cm³ = 1 L).`,
      `Full ${bottleLitres}-L jugs: ${cap.litres} ÷ ${bottleLitres} → ${fullBottles} full jugs.`,
      `Reasonableness & conclusion: Adding (${wrongAddition}) ignores 3D layers; multiplying gives ${cap.litres} L, which ${fitsTarget ? 'is enough' : 'is not enough'} for ${targetLitres} L.`,
    ],
    marks: 4,
  };
}

/* -------------------------------------------------------------------------- */
/*        SCENARIO 4: Environmental / Island Data Analysis (Charts)           */
/* -------------------------------------------------------------------------- */

function buildIslandWasteBarChart(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
  const count = tier === 'support' ? 4 : 5;
  const activeDays = days.slice(0, count);

  // Pick values whose sum is divisible by `count` so the mean is an exact integer or .5
  const raw = activeDays.map(() => rng.int(3, 11) * 2);
  const sumRaw = raw.reduce((a, b) => a + b, 0);
  const rem = sumRaw % count;
  if (rem !== 0) {
    raw[0] += count - rem;
  }
  const stats = calcDataSummary(raw);
  const targetTotal = stats.total + rng.pick([-10, 12]);
  const metTarget = stats.total >= targetTotal;
  const maxVal = Math.max(...raw);
  const yMax = Math.ceil((maxVal + 4) / 5) * 5;
  const unreasonableClaim = stats.max + 6;

  return {
    id: `mps502-q${qNum}`,
    number: qNum,
    prompt: `Eco-club students in ${island.display} recorded the mass of plastic waste collected for recycling (in kg) shown in the bar chart below. (a) Find the total mass collected, the mean (average) mass per day, and the range. (b) ${student} guesses the mean is ${unreasonableClaim} kg — explain why that guess is unreasonable without even dividing. (c) Conclude whether the club met its weekly target of ${targetTotal} kg.`,
    visual: {
      type: 'bar-chart',
      title: `${island.display} Eco-Club Plastic Collected`,
      yLabel: 'Mass (kg)',
      xLabel: 'Day',
      yMax,
      yStep: 5,
      bars: activeDays.map((label, idx) => ({ label, value: raw[idx] })),
      alt: `Bar chart of plastic collected in ${island.display}: ${activeDays.map((d, i) => `${d} ${raw[i]} kg`).join(', ')}.`,
    },
    answerLines: 4,
    answer: `(a) Total = ${stats.total} kg; Mean = ${stats.mean} kg; Range = ${stats.range} kg. (b) Unreasonable because the mean must lie between the lowest (${stats.min} kg) and highest (${stats.max} kg) values, so ${unreasonableClaim} kg is impossible. (c) The club ${metTarget ? `met its target by ${round2(stats.total - targetTotal)} kg` : `fell short of its target by ${round2(targetTotal - stats.total)} kg`}.`,
    workingSteps: [
      `Total = ${raw.join(' + ')} = ${stats.total} kg.`,
      `Mean = ${stats.total} ÷ ${count} = ${stats.mean} kg.`,
      `Range = ${stats.max} − ${stats.min} = ${stats.range} kg.`,
      `Reasonableness & conclusion: Any mean must lie between ${stats.min} kg and ${stats.max} kg; ${stats.total} kg is ${metTarget ? 'at or above' : 'below'} the ${targetTotal} kg target.`,
    ],
    marks: 4,
  };
}

function buildIslandTempLineGraph(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startIdx = rng.int(0, 6);
  const sliceLen = tier === 'support' ? 5 : 6;
  const slice = MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months.slice(startIdx, startIdx + sliceLen);
  const temps = slice.map((m) => m.tempC);
  const stats = calcDataSummary(temps);
  const hottest = slice.find((m) => m.tempC === stats.max)!;
  const coolest = slice.find((m) => m.tempC === stats.min)!;

  return {
    id: `mps502-q${qNum}`,
    number: qNum,
    prompt: `The line graph below shows official Maldives Meteorological Service maximum monthly temperatures (°C) in L. Gan from ${slice[0].month} to ${slice[slice.length - 1].month}. (a) Identify the hottest and coolest months shown and calculate the temperature range. (b) ${student} claims the temperature dropped by more than 5 °C during this period. Use the graph to check whether this claim is reasonable, and write a justified conclusion about the temperature pattern.`,
    visual: {
      type: 'line-graph',
      title: `L. Gan Max Monthly Temp (${slice[0].month}–${slice[slice.length - 1].month})`,
      yLabel: 'Temp (°C)',
      yMin: 30,
      yMax: 32,
      yStep: 0.5,
      points: slice.map((m) => ({ label: m.month, value: m.tempC })),
      alt: `Line graph of L. Gan maximum monthly temperatures: ${slice.map((m) => `${m.month} ${m.tempC}°C`).join(', ')}.`,
    },
    answerLines: 4,
    answer: `(a) Hottest: ${hottest.month} (${hottest.tempC} °C); Coolest: ${coolest.month} (${coolest.tempC} °C); Range = ${stats.range.toFixed(1)} °C. (b) Unreasonable — the entire range is only ${stats.range.toFixed(1)} °C (far less than 5 °C). Conclusion: Maximum temperatures in L. Gan stay very steady around 30.5–31.6 °C across these months.`,
    workingSteps: [
      `Highest reading = ${stats.max.toFixed(1)} °C (${hottest.month}); lowest reading = ${stats.min.toFixed(1)} °C (${coolest.month}).`,
      `Range = ${stats.max.toFixed(1)} − ${stats.min.toFixed(1)} = ${stats.range.toFixed(1)} °C.`,
      `Reasonableness & conclusion: Because ${stats.range.toFixed(1)} °C < 5 °C, ${student}'s claim is unreasonable; the tropical island temperature remains consistently warm.`,
    ],
    marks: 3,
  };
}

type QuestionBuilder = (
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS: readonly QuestionBuilder[] = [
  buildMvrBestBuy,
  buildCompositeAreaTiling,
  buildCuboidVolumeCapacity,
  buildIslandWasteBarChart,
  buildMvrShoppingBudget,
  buildIslandTempLineGraph,
  buildMvrBestBuy,
  buildCompositeAreaTiling,
  buildCuboidVolumeCapacity,
  buildIslandWasteBarChart,
];

export const mps502Generator: GeneratorModule = {
  outcomeCode: 'MPS502',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const state = createGenerationState(rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = BUILDERS[i % BUILDERS.length];
      let item = builder(i + 1, config.tier, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 10) {
        item = builder(i + 1, config.tier, state, rng);
        attempts += 1;
      }
      if (state.usedPrompts.has(item.prompt)) {
        item = {
          ...item,
          prompt: `Investigation ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Follow the four problem-solving steps: (1) Understand, (2) Plan, (3) Solve, and (4) Check reasonableness and write a clear conclusion.',
      core:
        'Show all working clearly with units (MVR, m², L, kg, °C). Always check whether your result is reasonable and state a justified conclusion.',
      challenge:
        'Combine concepts across number, measurement, and data to solve each multi-step scenario, test reasonableness critically, and justify your final decision.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How does estimating before calculating help you spot unreasonable answers quickly?',
        'Why is comparing unit prices (cost per 1 item) fairer than only comparing pack prices?',
        'How did you decide whether a budget, tank capacity, or recycling target was met?',
      ],
    };
  },
};
