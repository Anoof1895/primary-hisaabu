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
import { mvrBreakdown } from '../visualVariety';

/**
 * NAO516 (Grade 5 — Four operations (O)):
 * "Apply mental and written strategies of arithmetic in daily life situations."
 *
 * Covers:
 * - Maldivian MVR shopping bills & change (whole Rufiyaa and Laari)
 * - Best-buy unit-price comparisons
 * - Classroom resource-saving & waste-reduction math
 * - Multi-step measurement word problems (g/kg, mL/L, cm/m)
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function laariToMvr(laari: number): string {
  return formatMvr(laari / 100);
}

const WHOLE_MVR_ITEMS = [
  { singular: 'kurumba', plural: 'kurumbas', price: 15 },
  { singular: 'ferry ticket', plural: 'ferry tickets', price: 25 },
  { singular: 'geometry set', plural: 'geometry sets', price: 42 },
  { singular: 'water bottle', plural: 'water bottles', price: 65 },
  { singular: 'notebook pack', plural: 'notebook packs', price: 36 },
  { singular: 'box of coloured pencils', plural: 'boxes of coloured pencils', price: 28 },
] as const;

const BEST_BUY_PRODUCTS = [
  { name: 'exercise books', singular: 'exercise book' },
  { name: 'mango juice packs', singular: 'juice pack' },
  { name: 'canned tuna tins', singular: 'tin' },
  { name: 'packets of biscuits', singular: 'packet' },
  { name: 'pencils', singular: 'pencil' },
] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (Whole MVR bills/change, simple best buys, saving, metric)
// ---------------------------------------------------------------------------

function buildSupportMvrChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const item = rng.pick(WHOLE_MVR_ITEMS);
  const qty = rng.int(2, 5);
  const cost = item.price * qty;
  const paid = cost <= 100 ? 100 : cost <= 200 ? 200 : 500;
  const change = paid - cost;

  return {
    signature: `sup-chg:${item.singular}:${qty}:${paid}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${qty} ${item.plural} at ${formatMvr(item.price)} each in ${island.display} and pays with ${formatMvr(paid)}. How much change does ${student} receive?`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(paid * 100),
        alt: `Maldivian Rufiyaa notes totalling ${formatMvr(paid)} used to pay.`,
      },
      answerLines: 2,
      answer: formatMvr(change),
      workingSteps: [
        `Total cost: ${qty} × ${formatMvr(item.price)} = ${formatMvr(cost)}.`,
        `Change: ${formatMvr(paid)} − ${formatMvr(cost)} = ${formatMvr(change)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTwoItemBill(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const [item1, item2] = rng.shuffle(WHOLE_MVR_ITEMS).slice(0, 2);
  const q1 = rng.int(2, 4);
  const q2 = rng.int(1, 3);
  const sub1 = item1.price * q1;
  const sub2 = item2.price * q2;
  const total = sub1 + sub2;

  return {
    signature: `sup-bill:${item1.singular}x${q1}+${item2.singular}x${q2}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${q1} ${item1.plural} (${formatMvr(item1.price)} each) and ${q2} ${q2 === 1 ? item2.singular : item2.plural} (${formatMvr(item2.price)} each). What is the total bill?`,
      answerLines: 2,
      answer: formatMvr(total),
      workingSteps: [
        `${q1} × ${item1.price} = ${formatMvr(sub1)}; ${q2} × ${item2.price} = ${formatMvr(sub2)}.`,
        `Total bill: ${formatMvr(sub1)} + ${formatMvr(sub2)} = ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBestBuy(qNum: number, rng: Rng): BuiltQuestion {
  const product = rng.pick(BEST_BUY_PRODUCTS);
  const unitLow = rng.int(8, 18);
  const diff = rng.int(2, 5);
  const unitHigh = unitLow + diff;
  const nA = rng.pick([4, 5, 6] as const);
  const nB = rng.pick([8, 10] as const);
  const aIsBetter = rng.bool(0.5);
  const unitA = aIsBetter ? unitLow : unitHigh;
  const unitB = aIsBetter ? unitHigh : unitLow;
  const priceA = nA * unitA;
  const priceB = nB * unitB;
  const winner = aIsBetter ? 'Pack A' : 'Pack B';

  return {
    signature: `sup-bb:${product.name}:${nA}x${unitA}:${nB}x${unitB}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `Pack A has ${nA} ${product.name} for ${formatMvr(priceA)}. Pack B has ${nB} ${product.name} for ${formatMvr(priceB)}. Which pack is the better buy, and how much cheaper is it per ${product.singular}?`,
      answerLines: 2,
      answer: `${winner} (${formatMvr(diff)} cheaper per ${product.singular})`,
      workingSteps: [
        `Pack A unit price: ${priceA} ÷ ${nA} = ${formatMvr(unitA)}. Pack B unit price: ${priceB} ÷ ${nB} = ${formatMvr(unitB)}.`,
        `${winner} is better by ${formatMvr(unitHigh)} − ${formatMvr(unitLow)} = ${formatMvr(diff)} per ${product.singular}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportResourceSaving(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const perDay = rng.int(12, 35);
  const days = rng.pick([5, 10, 20] as const);
  const total = perDay * days;

  return {
    signature: `sup-save:${perDay}x${days}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `By reusing scrap paper in ${island.display}, a Grade 5 class saves ${perDay} sheets of paper each school day. How many sheets are saved in ${days} school days?`,
      answerLines: 1,
      answer: `${formatNumber(total)} sheets`,
      workingSteps: [
        `Multiply sheets saved per day by days: ${perDay} × ${days} = ${formatNumber(total)} sheets.`,
        `Reusing paper reduces classroom waste.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMeasurementMass(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const kg = rng.int(2, 5);
  const usedG = rng.int(4, 15) * 100;
  const totalG = kg * 1000;
  const leftG = totalG - usedG;

  return {
    signature: `sup-mass:${kg}kg-${usedG}g`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `${student}'s family buys a ${kg} kg bag of flour and uses ${formatNumber(usedG)} g to bake roshi. How many grams of flour are left?`,
      answerLines: 2,
      answer: `${formatNumber(leftG)} g`,
      workingSteps: [
        `Convert to grams: ${kg} kg = ${formatNumber(totalG)} g.`,
        `Subtract: ${formatNumber(totalG)} g − ${formatNumber(usedG)} g = ${formatNumber(leftG)} g.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMeasurementCapacity(qNum: number, rng: Rng): BuiltQuestion {
  const litres = rng.int(2, 5);
  const cups = rng.int(4, 8);
  const cupMl = rng.pick([200, 250] as const);
  const usedMl = cups * cupMl;
  const totalMl = litres * 1000;
  const leftMl = totalMl - usedMl;

  return {
    signature: `sup-cap:${litres}L-${cups}x${cupMl}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A jug holds ${litres} L of kurumba water. After pouring ${cups} cups of ${cupMl} mL each, how many millilitres remain in the jug?`,
      answerLines: 2,
      answer: `${formatNumber(leftMl)} mL`,
      workingSteps: [
        `Convert: ${litres} L = ${formatNumber(totalMl)} mL. Poured: ${cups} × ${cupMl} mL = ${formatNumber(usedMl)} mL.`,
        `Remaining: ${formatNumber(totalMl)} − ${formatNumber(usedMl)} = ${formatNumber(leftMl)} mL.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (MVR + Laari bills/change, best buys, conservation, g/kg, mL/L, cm/m)
// ---------------------------------------------------------------------------

function buildCoreMvrLaariChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const laariItems = MVR_SHOP_ITEMS.filter((it) => it.priceMvr < 70);
  const [item1, item2] = rng.shuffle(laariItems).slice(0, 2);
  const q1 = rng.int(2, 4);
  const q2 = rng.int(1, 3);
  const p1Laari = Math.round(item1.priceMvr * 100);
  const p2Laari = Math.round(item2.priceMvr * 100);
  const totalLaari = p1Laari * q1 + p2Laari * q2;
  const paidMvr = Math.ceil((totalLaari / 100 + 25) / 100) * 100;
  const paidLaari = paidMvr * 100;
  const changeLaari = paidLaari - totalLaari;

  return {
    signature: `core-mvr:${item1.name}x${q1}+${item2.name}x${q2}:${paidMvr}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `At a shop in ${island.display}, ${student} buys ${q1} × ${item1.name} (${formatMvr(item1.priceMvr)} each) and ${q2} × ${item2.name} (${formatMvr(item2.priceMvr)} each). How much change is left from ${formatMvr(paidMvr)}?`,
      answerLines: 2,
      answer: laariToMvr(changeLaari),
      workingSteps: [
        `Subtotals: ${laariToMvr(p1Laari * q1)} + ${laariToMvr(p2Laari * q2)} = ${laariToMvr(totalLaari)}.`,
        `Change: ${formatMvr(paidMvr)} − ${laariToMvr(totalLaari)} = ${laariToMvr(changeLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreBestBuyLaari(qNum: number, rng: Rng): BuiltQuestion {
  const product = rng.pick(BEST_BUY_PRODUCTS);
  // Half-Rufiyaa (50 Laari) unit prices for clean Grade 5 division
  const lowHalf = rng.int(20, 44); // MVR 10.00 to 22.00 in 0.50 steps
  const diffHalf = rng.int(3, 9); // MVR 1.50 to 4.50
  const highHalf = lowHalf + diffHalf;
  const nA = rng.pick([4, 6] as const);
  const nB = rng.pick([8, 10, 12] as const);
  const aIsBetter = rng.bool(0.5);
  const uALaari = (aIsBetter ? lowHalf : highHalf) * 50;
  const uBLaari = (aIsBetter ? highHalf : lowHalf) * 50;
  const pALaari = nA * uALaari;
  const pBLaari = nB * uBLaari;
  const diffLaari = diffHalf * 50;
  const winner = aIsBetter ? 'Shop A' : 'Shop B';

  return {
    signature: `core-bb:${product.name}:${nA}x${uALaari}:${nB}x${uBLaari}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `Shop A sells ${nA} ${product.name} for ${laariToMvr(pALaari)}. Shop B sells ${nB} ${product.name} for ${laariToMvr(pBLaari)}. Which shop offers the better buy, and by how much per ${product.singular}?`,
      answerLines: 2,
      answer: `${winner} (${laariToMvr(diffLaari)} less per ${product.singular})`,
      workingSteps: [
        `Shop A: ${laariToMvr(pALaari)} ÷ ${nA} = ${laariToMvr(uALaari)}. Shop B: ${laariToMvr(pBLaari)} ÷ ${nB} = ${laariToMvr(uBLaari)}.`,
        `${winner} saves ${laariToMvr(diffLaari)} per ${product.singular}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreClassroomConservation(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const classes = rng.int(6, 12);
  const before = rng.int(80, 140);
  const savedPerClass = rng.int(18, 45);
  const after = before - savedPerClass;
  const weeks = rng.int(4, 8);
  const totalSaved = classes * savedPerClass * weeks;

  return {
    signature: `core-cons:${classes}x${before}-${after}x${weeks}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} has ${classes} classrooms. Each class cuts weekly paper use from ${before} sheets to ${after} sheets. How many sheets of paper does the whole school save in ${weeks} weeks?`,
      answerLines: 2,
      answer: `${formatNumber(totalSaved)} sheets`,
      workingSteps: [
        `Weekly saving per class: ${before} − ${after} = ${savedPerClass} sheets.`,
        `All ${classes} classes for ${weeks} weeks: ${classes} × ${savedPerClass} × ${weeks} = ${formatNumber(totalSaved)} sheets.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMeasurementLength(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const metres = rng.int(4, 9);
  const pieces = rng.int(5, 9);
  const pieceCm = rng.int(35, Math.floor((metres * 100 - 40) / pieces));
  const usedCm = pieces * pieceCm;
  const totalCm = metres * 100;
  const leftCm = totalCm - usedCm;

  return {
    signature: `core-len:${metres}m-${pieces}x${pieceCm}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `${student} has a ${metres} m roll of banner ribbon for Sports Day and cuts ${pieces} strips of ${pieceCm} cm each. How many centimetres of ribbon are left?`,
      answerLines: 2,
      answer: `${formatNumber(leftCm)} cm`,
      workingSteps: [
        `Convert: ${metres} m = ${formatNumber(totalCm)} cm. Cut: ${pieces} × ${pieceCm} cm = ${formatNumber(usedCm)} cm.`,
        `Left over: ${formatNumber(totalCm)} − ${formatNumber(usedCm)} = ${formatNumber(leftCm)} cm.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMeasurementMass(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const bags = rng.int(6, 12);
  const bagG = rng.pick([250, 350, 450, 750] as const);
  const usedG = bags * bagG;
  const startKg = Math.ceil((usedG + 500) / 1000);
  const leftG = startKg * 1000 - usedG;

  return {
    signature: `core-mass:${startKg}kg-${bags}x${bagG}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A kitchen in ${island.display} starts with ${startKg} kg of rice and packs ${bags} portions of ${bagG} g each. How many grams of rice remain?`,
      answerLines: 2,
      answer: `${formatNumber(leftG)} g`,
      workingSteps: [
        `Total rice: ${startKg} kg = ${formatNumber(startKg * 1000)} g; packed: ${bags} × ${bagG} g = ${formatNumber(usedG)} g.`,
        `Remaining: ${formatNumber(startKg * 1000)} − ${formatNumber(usedG)} = ${formatNumber(leftG)} g.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMeasurementCapacity(qNum: number, rng: Rng): BuiltQuestion {
  const bottles = rng.int(6, 14);
  const bottleMl = rng.pick([350, 450, 500, 750] as const);
  const totalMl = bottles * bottleMl;
  const targetL = Math.ceil((totalMl + 500) / 1000);
  const neededMl = targetL * 1000 - totalMl;

  return {
    signature: `core-cap:${targetL}L-${bottles}x${bottleMl}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `${bottles} bottles holding ${bottleMl} mL of water each are emptied into a ${targetL} L cooler. How many more millilitres are needed to fill the cooler completely?`,
      answerLines: 2,
      answer: `${formatNumber(neededMl)} mL`,
      workingSteps: [
        `Water poured: ${bottles} × ${bottleMl} mL = ${formatNumber(totalMl)} mL.`,
        `Cooler holds ${formatNumber(targetL * 1000)} mL, so ${formatNumber(targetL * 1000)} − ${formatNumber(totalMl)} = ${formatNumber(neededMl)} mL more is needed.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (Budget optimization, bulk savings, waste cost, multi-step metric)
// ---------------------------------------------------------------------------

function buildChallengeBudgetOptimization(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const budget = rng.pick([300, 400, 500] as const);
  const fixedCost = rng.int(95, 185);
  const remaining = budget - fixedCost;
  const itemPrice = rng.int(18, 35);
  const maxQty = Math.floor(remaining / itemPrice);
  const leftover = remaining - maxQty * itemPrice;

  return {
    signature: `chal-bud:${budget}-${fixedCost}/${itemPrice}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `${student} has a class budget of ${formatMvr(budget)}. After spending ${formatMvr(fixedCost)} on art supplies, how many storybooks costing ${formatMvr(itemPrice)} each can ${student} buy at most, and how much money is left?`,
      answerLines: 2,
      answer: `${maxQty} storybooks (${formatMvr(leftover)} left)`,
      workingSteps: [
        `Money left for books: ${formatMvr(budget)} − ${formatMvr(fixedCost)} = ${formatMvr(remaining)}.`,
        `${remaining} ÷ ${itemPrice} = ${maxQty} R ${leftover}, so ${maxQty} books with ${formatMvr(leftover)} left.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeBulkSavings(qNum: number, rng: Rng): BuiltQuestion {
  const product = rng.pick(BEST_BUY_PRODUCTS);
  const packSize = rng.pick([6, 8, 10] as const);
  const packs = rng.int(3, 6);
  const totalQty = packSize * packs;
  const singlePrice = rng.int(12, 24);
  const savingPerItem = rng.int(2, 5);
  const packUnit = singlePrice - savingPerItem;
  const packPrice = packSize * packUnit;
  const singleTotal = totalQty * singlePrice;
  const packTotal = packs * packPrice;
  const totalSavings = singleTotal - packTotal;

  return {
    signature: `chal-bulk:${product.name}:${packs}x${packSize}:${singlePrice}-${packUnit}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A shop sells ${product.name} singly at ${formatMvr(singlePrice)} each, or in packs of ${packSize} for ${formatMvr(packPrice)}. How much money is saved by buying ${totalQty} ${product.name} in packs instead of singly?`,
      answerLines: 2,
      answer: formatMvr(totalSavings),
      workingSteps: [
        `Singly: ${totalQty} × ${formatMvr(singlePrice)} = ${formatMvr(singleTotal)}.`,
        `In packs (${packs} packs): ${packs} × ${formatMvr(packPrice)} = ${formatMvr(packTotal)}.`,
        `Savings: ${formatMvr(singleTotal)} − ${formatMvr(packTotal)} = ${formatMvr(totalSavings)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeWasteCostSavings(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  // Guarantee total sheets = classes * sheetsPerWeek * weeks is an exact multiple of 500
  const classes = rng.pick([10, 15, 20] as const);
  const sheetsPerWeek = rng.pick([25, 50] as const);
  const weeks = rng.pick([4, 6, 8, 10] as const);
  const totalSheets = classes * sheetsPerWeek * weeks;
  const reams = totalSheets / 500;
  const reamCost = rng.pick([85, 95, 110, 120] as const);
  const mvrSaved = reams * reamCost;

  return {
    signature: `chal-waste:${classes}x${sheetsPerWeek}x${weeks}@${reamCost}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} has ${classes} classes. Printing double-sided saves ${sheetsPerWeek} sheets per class every week. If 1 ream (500 sheets) costs ${formatMvr(reamCost)}, how much money does the school save in ${weeks} weeks?`,
      answerLines: 2,
      answer: formatMvr(mvrSaved),
      workingSteps: [
        `Total sheets saved: ${classes} × ${sheetsPerWeek} × ${weeks} = ${formatNumber(totalSheets)} sheets.`,
        `Reams saved: ${formatNumber(totalSheets)} ÷ 500 = ${reams} reams; cost saved = ${reams} × ${formatMvr(reamCost)} = ${formatMvr(mvrSaved)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepMassCost(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const packG = rng.pick([250, 500] as const);
  const packsPerKg = 1000 / packG;
  const totalKg = rng.int(4, 12);
  const packs = totalKg * packsPerKg;
  const pricePerKg = rng.int(22, 48);
  const delivery = rng.pick([25, 35, 40, 50] as const);
  const totalCost = totalKg * pricePerKg + delivery;

  return {
    signature: `chal-mcost:${packs}x${packG}@${pricePerKg}+${delivery}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A canteen in ${island.display} orders ${packs} packs of ${packG} g sugar at ${formatMvr(pricePerKg)} per kg, plus a ${formatMvr(delivery)} delivery fee. What is the total bill?`,
      answerLines: 2,
      answer: formatMvr(totalCost),
      workingSteps: [
        `Total mass: ${packs} × ${packG} g = ${formatNumber(packs * packG)} g = ${totalKg} kg.`,
        `Cost: (${totalKg} × ${formatMvr(pricePerKg)}) + ${formatMvr(delivery)} = ${formatMvr(totalCost)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepCapacity(qNum: number, rng: Rng): BuiltQuestion {
  const tankL = rng.int(8, 15);
  const students = rng.int(12, 20);
  const bottleMl = rng.pick([250, 300, 350] as const);
  const usedMl = students * bottleMl;
  const refillL = rng.int(2, 5);
  const finalMl = tankL * 1000 - usedMl + refillL * 1000;

  return {
    signature: `chal-cap:${tankL}L-${students}x${bottleMl}+${refillL}L`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `A classroom water dispenser starts with ${tankL} L. After ${students} students each fill a ${bottleMl} mL bottle, ${refillL} L is added. How many millilitres are in the dispenser now?`,
      answerLines: 2,
      answer: `${formatNumber(finalMl)} mL`,
      workingSteps: [
        `Used: ${students} × ${bottleMl} mL = ${formatNumber(usedMl)} mL.`,
        `Final volume: ${formatNumber(tankL * 1000)} − ${formatNumber(usedMl)} + ${formatNumber(refillL * 1000)} = ${formatNumber(finalMl)} mL.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepLength(qNum: number, rng: Rng): BuiltQuestion {
  const banners = rng.int(4, 7);
  const bannerCm = rng.int(65, 115);
  const gapCm = rng.pick([15, 20, 25] as const);
  const totalUsedCm = banners * bannerCm + (banners - 1) * gapCm;
  const wallM = Math.ceil((totalUsedCm + 60) / 100);
  const wallCm = wallM * 100;
  const remainingCm = wallCm - totalUsedCm;

  return {
    signature: `chal-len:${wallM}m-${banners}x${bannerCm}-g${gapCm}`,
    question: {
      id: `nao516-q${qNum}`,
      number: qNum,
      prompt: `Students hang ${banners} posters, each ${bannerCm} cm wide, in a row with a ${gapCm} cm gap between neighbouring posters along a ${wallM} m wall. How many centimetres of wall length remain?`,
      answerLines: 2,
      answer: `${formatNumber(remainingCm)} cm`,
      workingSteps: [
        `Posters + ${banners - 1} gaps: (${banners} × ${bannerCm}) + (${banners - 1} × ${gapCm}) = ${formatNumber(totalUsedCm)} cm.`,
        `Wall remaining: ${formatNumber(wallCm)} cm − ${formatNumber(totalUsedCm)} cm = ${formatNumber(remainingCm)} cm.`,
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
    buildSupportMvrChange,
    buildSupportTwoItemBill,
    buildSupportBestBuy,
    buildSupportResourceSaving,
    buildSupportMeasurementMass,
    buildSupportMeasurementCapacity,
  ],
  core: [
    buildCoreMvrLaariChange,
    buildCoreBestBuyLaari,
    buildCoreClassroomConservation,
    buildCoreMeasurementLength,
    buildCoreMeasurementMass,
    buildCoreMeasurementCapacity,
  ],
  challenge: [
    buildChallengeBudgetOptimization,
    buildChallengeBulkSavings,
    buildChallengeWasteCostSavings,
    buildChallengeMultiStepMassCost,
    buildChallengeMultiStepCapacity,
    buildChallengeMultiStepLength,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Solve each daily-life shopping, saving, and measurement problem. Show your working and include MVR or metric units in every answer.',
  core:
    'Use mental and written arithmetic to compare unit prices, calculate MVR bills with Laari, and convert between g/kg, mL/L, and cm/m.',
  challenge:
    'Plan each multi-step budget, bulk-saving, conservation, and measurement problem carefully. Check that your final units and values are reasonable.',
};

export const nao516Generator: GeneratorModule = {
  outcomeCode: 'NAO516',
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
        'Why is comparing the unit price (cost of 1 item) better than only looking at the total pack price?',
        'Name one way your classroom can reduce waste, and explain how arithmetic helps measure the savings over a term.',
        'Why must you convert measurements to the same unit (e.g. kg to g or m to cm) before adding or subtracting?',
      ],
    };
  },
};
