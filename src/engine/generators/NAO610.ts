import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MVR_SHOP_ITEMS,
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
import { mvrBreakdown } from '../visualVariety';

/**
 * NAO610 (Grade 6 — Four operations (O), NIE p. 55):
 * "Solve problems involving money (combination of Rufiyaa and laari) in
 * practical situations and explain the problem-solving process."
 *
 * Covers:
 * - Exact integer-laari arithmetic for decimal +, −, ×, ÷ with MVR & Laari
 * - Exact 2 d.p. formatting (`MVR X.XX`) via `formatScaledDecimal(laari, 2, false)`
 * - Shopping receipts, change, equal bill sharing, unit-price economizing, and savings goals
 * - `mvr-money` visuals via `mvrBreakdown(laari)` on selected questions
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

/** Formats an integer laari amount into exact `MVR X.XX` (zero float drift). */
export function formatMvr(laari: number): string {
  return `MVR ${formatScaledDecimal(Math.round(laari), 2, false)}`;
}

/** Converts a catalog MvrShopItem price into exact integer laari. */
function itemLaari(priceMvr: number): number {
  return Math.round(priceMvr * 100);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportMoneyVisualTotal(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const purseLaari = rng.pick([
    3550, 4275, 5750, 6325, 7650, 8475, 9225, 11550, 12875, 13625,
  ] as const);
  const extraLaari = rng.pick([1250, 1475, 1825, 2250, 2575, 3150] as const);
  const totalLaari = purseLaari + extraLaari;

  return {
    signature: `sup-vis-tot:${purseLaari}+${extraLaari}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} has the Rufiyaa notes and Laari coins shown below, and earns another ${formatMvr(extraLaari)} by helping at the family shop. How much money does ${student} have altogether?`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(purseLaari),
        alt: `Maldivian Rufiyaa notes and Laari coins totalling ${formatMvr(purseLaari)}.`,
      },
      answerLines: 2,
      answer: formatMvr(totalLaari),
      workingSteps: [
        `Count the notes and coins shown: ${formatMvr(purseLaari)}.`,
        `Add the extra earnings: ${formatMvr(purseLaari)} + ${formatMvr(extraLaari)} = ${formatMvr(totalLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTwoItemTotal(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const [idxA, idxB] = rng.uniqueInts(2, 0, MVR_SHOP_ITEMS.length - 1);
  const itemA = MVR_SHOP_ITEMS[idxA];
  const itemB = MVR_SHOP_ITEMS[idxB];
  const aLaari = itemLaari(itemA.priceMvr);
  const bLaari = itemLaari(itemB.priceMvr);
  const totalLaari = aLaari + bLaari;

  return {
    signature: `sup-add2:${idxA}:${idxB}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `At a shop in ${island.display}, ${student} buys 1 ${itemA.name.toLowerCase()} for ${formatMvr(aLaari)} and 1 ${itemB.name.toLowerCase()} for ${formatMvr(bLaari)}. What is the total cost?`,
      answerLines: 1,
      answer: formatMvr(totalLaari),
      workingSteps: [
        `Align the decimal points and add: ${formatMvr(aLaari)} + ${formatMvr(bLaari)}.`,
        `Total cost = ${formatMvr(totalLaari)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSimpleChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const paidLaari = rng.pick([5000, 10000, 20000] as const);
  const costLaari =
    paidLaari === 5000
      ? rng.pick([1825, 2450, 3175, 3650, 4225] as const)
      : paidLaari === 10000
        ? rng.pick([3575, 4850, 6225, 7450, 8375] as const)
        : rng.pick([11250, 13475, 14825, 16550, 17875] as const);
  const changeLaari = paidLaari - costLaari;

  return {
    signature: `sup-chg:${paidLaari}-${costLaari}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} buys school supplies costing ${formatMvr(costLaari)} and pays with the note(s) shown below (${formatMvr(paidLaari)}). How much change should ${student} receive?`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(paidLaari),
        alt: `Maldivian Rufiyaa note(s) totalling ${formatMvr(paidLaari)}.`,
      },
      answerLines: 1,
      answer: formatMvr(changeLaari),
      workingSteps: [
        `Subtract the cost from the amount paid: ${formatMvr(paidLaari)} − ${formatMvr(costLaari)}.`,
        `Change = ${formatMvr(changeLaari)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportUnitMultiply(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const affordable = MVR_SHOP_ITEMS.filter((it) => it.priceMvr <= 70);
  const item = rng.pick(affordable);
  const qty = rng.int(3, 6);
  const unitL = itemLaari(item.priceMvr);
  const totalL = unitL * qty;

  return {
    signature: `sup-mul:${item.name}:${qty}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${qty} × ${item.name.toLowerCase()} at ${formatMvr(unitL)} each. Find the total amount to pay.`,
      answerLines: 2,
      answer: formatMvr(totalL),
      workingSteps: [
        `Multiply the unit price by the quantity: ${qty} × ${formatMvr(unitL)}.`,
        `Total = ${formatMvr(totalL)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportEqualShare(qNum: number, rng: Rng): BuiltQuestion {
  const friends = rng.int(2, 5);
  const perFriendLaari = rng.pick([
    1250, 1425, 1650, 1875, 2150, 2425, 2750, 3250, 3575,
  ] as const);
  const totalLaari = perFriendLaari * friends;
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `sup-div:${totalLaari}/${friends}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${friends} Grade 6 friends in ${island.display} share a snack bill of ${formatMvr(totalLaari)} equally. How much does each friend pay?`,
      answerLines: 2,
      answer: formatMvr(perFriendLaari),
      workingSteps: [
        `Divide the total bill equally by ${friends}: ${formatMvr(totalLaari)} ÷ ${friends}.`,
        `Each friend pays ${formatMvr(perFriendLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWeeklySaving(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const dailyLaari = rng.pick([450, 525, 650, 775, 850, 925, 1150, 1275] as const);
  const days = rng.int(5, 7);
  const savedLaari = dailyLaari * days;

  return {
    signature: `sup-save:${dailyLaari}x${days}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `To practise saving and economizing, ${student} saves ${formatMvr(dailyLaari)} every day for ${days} days. How much money does ${student} save in total?`,
      answerLines: 1,
      answer: formatMvr(savedLaari),
      workingSteps: [
        `Multiply the daily saving by ${days} days: ${formatMvr(dailyLaari)} × ${days}.`,
        `Total saved = ${formatMvr(savedLaari)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreMultiItemChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const items = MVR_SHOP_ITEMS.filter((it) => it.priceMvr <= 69);
  const [i1, i2] = rng.uniqueInts(2, 0, items.length - 1);
  const item1 = items[i1];
  const item2 = items[i2];
  const q1 = rng.int(2, 4);
  const q2 = rng.int(2, 4);
  const p1 = itemLaari(item1.priceMvr);
  const p2 = itemLaari(item2.priceMvr);
  const totalL = q1 * p1 + q2 * p2;
  const paidL = totalL < 20000 ? 20000 : totalL < 50000 ? 50000 : 100000;
  const changeL = paidL - totalL;

  return {
    signature: `core-chg2:${i1}x${q1}:${i2}x${q2}:${paidL}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${q1} × ${item1.name.toLowerCase()} (${formatMvr(p1)} each) and ${q2} × ${item2.name.toLowerCase()} (${formatMvr(p2)} each), and pays with ${formatMvr(paidL)}. Calculate the exact change.`,
      answerLines: 2,
      answer: formatMvr(changeL),
      workingSteps: [
        `Item totals: ${q1} × ${formatMvr(p1)} = ${formatMvr(q1 * p1)} and ${q2} × ${formatMvr(p2)} = ${formatMvr(q2 * p2)}.`,
        `Grand total: ${formatMvr(q1 * p1)} + ${formatMvr(q2 * p2)} = ${formatMvr(totalL)}.`,
        `Change: ${formatMvr(paidL)} − ${formatMvr(totalL)} = ${formatMvr(changeL)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSplitBill(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const students = rng.pick([4, 5, 6, 8] as const);
  const share1Laari = rng.pick([1250, 1500, 1750, 2000, 2250, 2500] as const);
  const share2Laari = rng.pick([625, 750, 875, 1125, 1250, 1375] as const);
  const cost1Laari = share1Laari * students;
  const cost2Laari = share2Laari * students;
  const totalLaari = cost1Laari + cost2Laari;
  const perStudentLaari = share1Laari + share2Laari;

  return {
    signature: `core-split:${students}:${cost1Laari}+${cost2Laari}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `A group of ${students} students in ${island.display} spends ${formatMvr(cost1Laari)} on ferry tickets and ${formatMvr(cost2Laari)} on refreshments. If they split the total bill equally, how much does each student pay?`,
      answerLines: 2,
      answer: formatMvr(perStudentLaari),
      workingSteps: [
        `Find the combined bill: ${formatMvr(cost1Laari)} + ${formatMvr(cost2Laari)} = ${formatMvr(totalLaari)}.`,
        `Divide equally among ${students} students: ${formatMvr(totalLaari)} ÷ ${students} = ${formatMvr(perStudentLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreUnitPriceCompare(qNum: number, rng: Rng): BuiltQuestion {
  const item = rng.pick([
    'exercise books',
    'mango juice packs',
    'tins of tuna',
    'packets of biscuits',
    'pens',
  ] as const);
  const nA = rng.pick([4, 5, 6] as const);
  const nB = rng.pick([6, 8, 10].filter((n) => n !== nA));
  const baseUnitLaari = rng.pick([1150, 1275, 1450, 1625, 1850, 2125] as const);
  const diffLaari = rng.pick([75, 125, 150, 175, 225] as const);
  const bCheaper = rng.bool(0.55);
  const uA = bCheaper ? baseUnitLaari + diffLaari : baseUnitLaari;
  const uB = bCheaper ? baseUnitLaari : baseUnitLaari + diffLaari;
  const pA = uA * nA;
  const pB = uB * nB;
  const winner = uA < uB ? 'Pack A' : 'Pack B';

  return {
    signature: `core-bb:${item}:${nA}x${uA}:${nB}x${uB}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `Pack A has ${nA} ${item} for ${formatMvr(pA)}. Pack B has ${nB} ${item} for ${formatMvr(pB)}. Which pack is more economical, and how much cheaper is it per item?`,
      answerLines: 2,
      answer: `${winner} (saves ${formatMvr(diffLaari)} per item)`,
      workingSteps: [
        `Pack A unit price: ${formatMvr(pA)} ÷ ${nA} = ${formatMvr(uA)}.`,
        `Pack B unit price: ${formatMvr(pB)} ÷ ${nB} = ${formatMvr(uB)}.`,
        `${winner} is cheaper by ${formatMvr(Math.max(uA, uB))} − ${formatMvr(Math.min(uA, uB))} = ${formatMvr(diffLaari)} per item.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreVisualChange(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const purseLaari = rng.pick([
    8550, 9625, 11450, 12775, 13850, 14525, 16275, 17550,
  ] as const);
  const qty = rng.int(3, 5);
  const unitLaari = rng.pick([1250, 1475, 1525, 1650] as const);
  const costLaari = qty * unitLaari;
  const leftLaari = purseLaari - costLaari;

  return {
    signature: `core-vis-chg:${purseLaari}-${qty}x${unitLaari}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} has the money shown below in a purse and buys ${qty} notebooks at ${formatMvr(unitLaari)} each. How much money is left?`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(purseLaari),
        alt: `Maldivian Rufiyaa notes and Laari coins totalling ${formatMvr(purseLaari)}.`,
      },
      answerLines: 2,
      answer: formatMvr(leftLaari),
      workingSteps: [
        `Money in purse: ${formatMvr(purseLaari)}.`,
        `Cost of ${qty} notebooks: ${qty} × ${formatMvr(unitLaari)} = ${formatMvr(costLaari)}.`,
        `Money left: ${formatMvr(purseLaari)} − ${formatMvr(costLaari)} = ${formatMvr(leftLaari)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSavingsGoal(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const goalItem = rng.pick([
    'a school backpack',
    'a cricket bat',
    'a scientific dictionary',
    'an art supplies kit',
    'a football',
  ] as const);
  const weeks = rng.int(4, 9);
  const weeklyLaari = rng.pick([1850, 2250, 2475, 2750, 3250, 3550] as const);
  const savedLaari = rng.pick([4550, 5225, 6450, 7575, 8825] as const);
  const goalLaari = savedLaari + weeks * weeklyLaari;

  return {
    signature: `core-goal:${goalLaari}:${savedLaari}:${weeklyLaari}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} wants to buy ${goalItem} costing ${formatMvr(goalLaari)} and has already saved ${formatMvr(savedLaari)}. If ${student} economizes and saves ${formatMvr(weeklyLaari)} every week, how many weeks will it take to reach the goal?`,
      answerLines: 2,
      answer: `${weeks} weeks`,
      workingSteps: [
        `Amount still needed: ${formatMvr(goalLaari)} − ${formatMvr(savedLaari)} = ${formatMvr(goalLaari - savedLaari)}.`,
        `Number of weeks: ${formatMvr(goalLaari - savedLaari)} ÷ ${formatMvr(weeklyLaari)} = ${weeks} weeks.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDecimalMoneyDirect(qNum: number, rng: Rng): BuiltQuestion {
  const op = rng.pick(['+', '−', '×', '÷'] as const);
  if (op === '+') {
    const a = rng.int(24, 185) * 100 + rng.pick([25, 50, 75] as const);
    const b = rng.int(15, 145) * 100 + rng.pick([25, 50, 75] as const);
    return {
      signature: `core-dir+:${a}+${b}`,
      question: {
        id: `nao610-q${qNum}`,
        number: qNum,
        prompt: `Calculate the exact money amount: ${formatMvr(a)} + ${formatMvr(b)}`,
        answerLines: 1,
        answer: formatMvr(a + b),
        workingSteps: [
          `Add Rufiyaa and Laari carefully: ${formatMvr(a)} + ${formatMvr(b)} = ${formatMvr(a + b)}.`,
        ],
        marks: 1,
      },
    };
  }
  if (op === '−') {
    const b = rng.int(18, 95) * 100 + rng.pick([25, 50, 75] as const);
    const diff = rng.int(15, 120) * 100 + rng.pick([25, 50, 75] as const);
    const a = b + diff;
    return {
      signature: `core-dir-:${a}-${b}`,
      question: {
        id: `nao610-q${qNum}`,
        number: qNum,
        prompt: `Calculate the exact money amount: ${formatMvr(a)} − ${formatMvr(b)}`,
        answerLines: 1,
        answer: formatMvr(diff),
        workingSteps: [
          `Subtract Laari then Rufiyaa (regrouping 100 laari = MVR 1 if needed): ${formatMvr(a)} − ${formatMvr(b)} = ${formatMvr(diff)}.`,
        ],
        marks: 1,
      },
    };
  }
  if (op === '×') {
    const unit = rng.int(12, 48) * 100 + rng.pick([25, 50, 75] as const);
    const k = rng.int(4, 9);
    return {
      signature: `core-dirx:${unit}x${k}`,
      question: {
        id: `nao610-q${qNum}`,
        number: qNum,
        prompt: `Calculate the exact money amount: ${formatMvr(unit)} × ${k}`,
        answerLines: 1,
        answer: formatMvr(unit * k),
        workingSteps: [
          `Multiply in laari or decimals: ${formatMvr(unit)} × ${k} = ${formatMvr(unit * k)}.`,
        ],
        marks: 1,
      },
    };
  }

  const k = rng.int(3, 8);
  const quot = rng.int(11, 42) * 100 + rng.pick([25, 50, 75] as const);
  const total = quot * k;
  return {
    signature: `core-dir/:${total}/${k}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `Calculate the exact money amount: ${formatMvr(total)} ÷ ${k}`,
      answerLines: 1,
      answer: formatMvr(quot),
      workingSteps: [
        `Divide ${formatMvr(total)} equally by ${k} to get ${formatMvr(quot)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeReceiptDiscount(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const q1 = rng.int(2, 4);
  const p1 = rng.pick([1825, 2250, 2475, 2850] as const);
  const q2 = rng.int(2, 4);
  const p2 = rng.pick([1475, 1650, 1925, 2150] as const);
  const q3 = rng.int(2, 3);
  const p3 = rng.pick([3250, 3575, 4200, 4550] as const);
  const subtotal = q1 * p1 + q2 * p2 + q3 * p3;
  const discount = rng.pick([1500, 2000, 2550, 3000, 3550] as const);
  const finalBill = subtotal - discount;
  const paid = finalBill < 50000 ? 50000 : 100000;
  const change = paid - finalBill;

  return {
    signature: `chal-rec:${q1}x${p1}:${q2}x${p2}:${q3}x${p3}-${discount}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${q1} tins of tuna (${formatMvr(p1)} each), ${q2} juice packs (${formatMvr(p2)} each), and ${q3} pencil boxes (${formatMvr(p3)} each). The shop gives a ${formatMvr(discount)} loyalty discount. If ${student} pays with ${formatMvr(paid)}, how much change is returned?`,
      answerLines: 2,
      answer: formatMvr(change),
      workingSteps: [
        `Subtotal: ${formatMvr(q1 * p1)} + ${formatMvr(q2 * p2)} + ${formatMvr(q3 * p3)} = ${formatMvr(subtotal)}.`,
        `After discount: ${formatMvr(subtotal)} − ${formatMvr(discount)} = ${formatMvr(finalBill)}.`,
        `Change from ${formatMvr(paid)}: ${formatMvr(paid)} − ${formatMvr(finalBill)} = ${formatMvr(change)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeBulkVsSingle(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const packSize = rng.pick([6, 8, 10] as const);
  const packsNeeded = rng.int(2, 3);
  const extraSingles = rng.int(2, packSize - 1);
  const totalNeeded = packsNeeded * packSize + extraSingles;
  const singlePrice = rng.pick([1250, 1450, 1575, 1825, 2150] as const);
  const savingPerPack = rng.pick([850, 1100, 1250, 1450, 1600] as const);
  const packPrice = packSize * singlePrice - savingPerPack;

  const allSingleCost = totalNeeded * singlePrice;
  const smartCost = packsNeeded * packPrice + extraSingles * singlePrice;
  const totalSaved = allSingleCost - smartCost;

  return {
    signature: `chal-bulk:${totalNeeded}:${packSize}:${singlePrice}:${packPrice}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `A school club in ${island.display} needs ${totalNeeded} exercise books. One book costs ${formatMvr(singlePrice)}, while a value pack of ${packSize} books costs ${formatMvr(packPrice)}. How much money does the club save by buying ${packsNeeded} value packs and ${extraSingles} single books instead of buying all ${totalNeeded} singly?`,
      answerLines: 2,
      answer: formatMvr(totalSaved),
      workingSteps: [
        `Buying all singly: ${totalNeeded} × ${formatMvr(singlePrice)} = ${formatMvr(allSingleCost)}.`,
        `Smart purchase: ${packsNeeded} × ${formatMvr(packPrice)} + ${extraSingles} × ${formatMvr(singlePrice)} = ${formatMvr(smartCost)}.`,
        `Total saved: ${formatMvr(allSingleCost)} − ${formatMvr(smartCost)} = ${formatMvr(totalSaved)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSplitWithContribution(qNum: number, rng: Rng): BuiltQuestion {
  const students = rng.pick([5, 6, 8, 10] as const);
  const perStudent = rng.pick([2850, 3225, 3650, 4175, 4550, 5225] as const);
  const sponsor = rng.pick([12500, 15000, 17500, 20000, 25000] as const);
  const totalCost = sponsor + students * perStudent;

  return {
    signature: `chal-spon:${totalCost}:${sponsor}:${students}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `A Grade 6 island field trip costs ${formatMvr(totalCost)} in total. The school PTA sponsors ${formatMvr(sponsor)}, and the remaining cost is shared equally among ${students} students. How much must each student contribute?`,
      answerLines: 2,
      answer: formatMvr(perStudent),
      workingSteps: [
        `Remaining cost after PTA sponsorship: ${formatMvr(totalCost)} − ${formatMvr(sponsor)} = ${formatMvr(totalCost - sponsor)}.`,
        `Divide equally among ${students} students: ${formatMvr(totalCost - sponsor)} ÷ ${students} = ${formatMvr(perStudent)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingUnitPrice(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const qA = rng.int(2, 5);
  const pA = rng.pick([1450, 1825, 2250, 2575, 3250] as const);
  const qB = rng.int(3, 6);
  const pB = rng.pick([1275, 1650, 1925, 2450, 2775, 3425] as const);
  const totalBill = qA * pA + qB * pB;

  return {
    signature: `chal-miss:${qA}x${pA}:${qB}x${pB}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `${student} pays a total of ${formatMvr(totalBill)} for ${qA} geometry sets at ${formatMvr(pA)} each and ${qB} identical storybooks. Find the price of 1 storybook.`,
      answerLines: 2,
      answer: formatMvr(pB),
      workingSteps: [
        `Cost of ${qA} geometry sets: ${qA} × ${formatMvr(pA)} = ${formatMvr(qA * pA)}.`,
        `Cost of ${qB} storybooks: ${formatMvr(totalBill)} − ${formatMvr(qA * pA)} = ${formatMvr(qB * pB)}.`,
        `Price of 1 storybook: ${formatMvr(qB * pB)} ÷ ${qB} = ${formatMvr(pB)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSavingsPlanAdjust(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const oldDaily = rng.pick([1850, 2000, 2250, 2500] as const);
  const newDaily = rng.pick([1050, 1200, 1350, 1450] as const);
  const days = rng.pick([10, 12, 15, 20] as const);
  const savedPerDay = oldDaily - newDaily;
  const extraSaved = savedPerDay * days;
  const bonus = rng.pick([3500, 4550, 5000, 6250] as const);
  const totalFund = extraSaved + bonus;
  const goal = totalFund + rng.pick([1850, 2450, 3275, 4125] as const);
  const stillNeeded = goal - totalFund;

  return {
    signature: `chal-econ:${oldDaily}-${newDaily}x${days}+${bonus}:${goal}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `To economize, ${student} reduces daily canteen spending from ${formatMvr(oldDaily)} to ${formatMvr(newDaily)} for ${days} school days and adds ${formatMvr(bonus)} of Eid gift money. How much more money does ${student} still need to buy a bicycle helmet costing ${formatMvr(goal)}?`,
      answerLines: 2,
      answer: formatMvr(stillNeeded),
      workingSteps: [
        `Daily saving: ${formatMvr(oldDaily)} − ${formatMvr(newDaily)} = ${formatMvr(savedPerDay)}; over ${days} days = ${formatMvr(extraSaved)}.`,
        `Total fund: ${formatMvr(extraSaved)} + ${formatMvr(bonus)} = ${formatMvr(totalFund)}.`,
        `Still needed: ${formatMvr(goal)} − ${formatMvr(totalFund)} = ${formatMvr(stillNeeded)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMoneyStorySolve(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const students = rng.pick([4, 5, 6, 8] as const);
  const ticketEach = rng.pick([2250, 2500, 2750, 3250] as const);
  const boatShare = rng.pick([1250, 1500, 1750, 2250] as const);
  const sharedBoatCost = boatShare * students;
  const totalAll = students * ticketEach + sharedBoatCost;
  const totalPerStudent = ticketEach + boatShare;

  return {
    signature: `chal-story:${students}:${ticketEach}:${sharedBoatCost}`,
    question: {
      id: `nao610-q${qNum}`,
      number: qNum,
      prompt: `For a science visit in ${island.display}, ${students} students each buy a museum ticket costing ${formatMvr(ticketEach)}, and they share a group dhoni charter costing ${formatMvr(sharedBoatCost)} equally. What is the total cost per student?`,
      answerLines: 2,
      answer: formatMvr(totalPerStudent),
      workingSteps: [
        `Total tickets: ${students} × ${formatMvr(ticketEach)} = ${formatMvr(students * ticketEach)}; combined total = ${formatMvr(totalAll)}.`,
        `Cost per student: ${formatMvr(totalAll)} ÷ ${students} = ${formatMvr(totalPerStudent)} (or ${formatMvr(ticketEach)} + ${formatMvr(boatShare)}).`,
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
    buildSupportMoneyVisualTotal,
    buildSupportTwoItemTotal,
    buildSupportSimpleChange,
    buildSupportUnitMultiply,
    buildSupportEqualShare,
    buildSupportWeeklySaving,
  ],
  core: [
    buildCoreMultiItemChange,
    buildCoreSplitBill,
    buildCoreUnitPriceCompare,
    buildCoreVisualChange,
    buildCoreSavingsGoal,
    buildCoreDecimalMoneyDirect,
  ],
  challenge: [
    buildChallengeReceiptDiscount,
    buildChallengeBulkVsSingle,
    buildChallengeSplitWithContribution,
    buildChallengeMissingUnitPrice,
    buildChallengeSavingsPlanAdjust,
    buildChallengeMoneyStorySolve,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Add, subtract, multiply, and divide Maldivian Rufiyaa (MVR) and Laari amounts accurately. Write all money answers to 2 decimal places (MVR X.XX).',
  core:
    'Solve practical shopping, bill-splitting, savings, and unit-price problems in Maldivian Rufiyaa and Laari. Show your working steps clearly.',
  challenge:
    'Solve multi-step Maldivian money problems involving discounts, bulk economizing, sponsorships, and savings plans. Give every money answer as MVR X.XX.',
};

export const nao610Generator: GeneratorModule = {
  outcomeCode: 'NAO610',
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

      for (let attempt = 0; attempt < 35; attempt++) {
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
          for (let attempt = 0; attempt < 15; attempt++) {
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
        'Why is it important to line up the decimal points when adding or subtracting Rufiyaa and Laari?',
        'How does finding the unit price help a family economize when shopping at a Maldivian store?',
        'Create a short money story using MVR and Laari that requires both multiplication and subtraction.',
      ],
    };
  },
};
