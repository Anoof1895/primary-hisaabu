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
import { mvrBreakdown } from '../visualVariety';

/**
 * NAO611 (Grade 6 — Four operations (O), NIE p. 56):
 * "Create simple financial plans using the knowledge of addition, subtraction,
 * multiplication and division."
 *
 * Covers:
 * - Creating and evaluating Grade 6 budgets (class Eid/Independence Day celebration,
 *   school sports day, island excursion, Ramadan charity drive)
 * - Line subtotals (qty × unit MVR price), grand total, remaining balance / within-budget checks
 * - Islamic principle of spending wisely and avoiding waste (israf)
 * - Spreadsheet cell-formula reasoning (`=B2*C2`, `=SUM(D2:D5)`, series fill)
 * - Exact integer-laari arithmetic and exact `MVR X.XX` formatting
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface BudgetEvent {
  name: string;
  items: readonly { name: string; unitLaari: number }[];
}

const BUDGET_EVENTS: readonly BudgetEvent[] = [
  {
    name: 'Grade 6 Eid celebration',
    items: [
      { name: 'mango juice packs', unitLaari: 2250 },
      { name: 'boxes of dates', unitLaari: 3500 },
      { name: 'paper bunting packs', unitLaari: 1450 },
      { name: 'packs of plates', unitLaari: 1875 },
      { name: 'cake boxes', unitLaari: 4550 },
    ],
  },
  {
    name: 'school sports day',
    items: [
      { name: 'drinking water cases', unitLaari: 3250 },
      { name: 'ribbons for medals', unitLaari: 1275 },
      { name: 'fruit baskets', unitLaari: 4850 },
      { name: 'first-aid packs', unitLaari: 2650 },
      { name: 'whistles', unitLaari: 1550 },
    ],
  },
  {
    name: 'island excursion',
    items: [
      { name: 'ferry tickets', unitLaari: 2500 },
      { name: 'kurumba drinks', unitLaari: 1500 },
      { name: 'snack packs', unitLaari: 1850 },
      { name: 'entry passes', unitLaari: 2050 },
      { name: 'rubbish bags', unitLaari: 950 },
    ],
  },
  {
    name: 'Ramadan charity drive',
    items: [
      { name: 'rice bags', unitLaari: 4250 },
      { name: 'tins of tuna', unitLaari: 1825 },
      { name: 'flour packs', unitLaari: 1650 },
      { name: 'boxes of dates', unitLaari: 3475 },
      { name: 'cooking oil bottles', unitLaari: 2950 },
    ],
  },
];

function formatMvr(laari: number): string {
  return `MVR ${formatScaledDecimal(Math.round(laari), 2, false)}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportThreeItemBudget(qNum: number, rng: Rng): BuiltQuestion {
  const event = rng.pick(BUDGET_EVENTS);
  const [i1, i2, i3] = rng.uniqueInts(3, 0, event.items.length - 1);
  const it1 = event.items[i1];
  const it2 = event.items[i2];
  const it3 = event.items[i3];
  const q1 = rng.int(2, 5);
  const q2 = rng.int(2, 5);
  const q3 = rng.int(2, 5);
  const s1 = q1 * it1.unitLaari;
  const s2 = q2 * it2.unitLaari;
  const s3 = q3 * it3.unitLaari;
  const grandTotal = s1 + s2 + s3;

  return {
    signature: `sup-3it:${event.name}:${i1}x${q1}:${i2}x${q2}:${i3}x${q3}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A class plans a ${event.name} with 3 items: ${q1} ${it1.name} at ${formatMvr(it1.unitLaari)} each, ${q2} ${it2.name} at ${formatMvr(it2.unitLaari)} each, and ${q3} ${it3.name} at ${formatMvr(it3.unitLaari)} each. Calculate each line subtotal and the grand total budget.`,
      answerLines: 2,
      answer: formatMvr(grandTotal),
      workingSteps: [
        `Line subtotals: ${formatMvr(s1)}, ${formatMvr(s2)}, and ${formatMvr(s3)}.`,
        `Grand total: ${formatMvr(s1)} + ${formatMvr(s2)} + ${formatMvr(s3)} = ${formatMvr(grandTotal)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBudgetRemaining(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const capLaari = rng.pick([15000, 18000, 20000, 25000] as const);
  const c1 = rng.pick([3250, 3850, 4275, 4650] as const);
  const c2 = rng.pick([2850, 3425, 3950, 4475] as const);
  const c3 = rng.pick([2450, 2975, 3350, 3725] as const);
  const total = c1 + c2 + c3;
  const remaining = capLaari - total;

  return {
    signature: `sup-rem:${capLaari}:${c1}:${c2}:${c3}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `${student}'s class has the budget cash shown below (${formatMvr(capLaari)}) for an Independence Day corner. Planned expenses are decorations (${formatMvr(c1)}), snacks (${formatMvr(c2)}), and drinks (${formatMvr(c3)}). Find the total cost and the remaining budget.`,
      visual: {
        type: 'mvr-money',
        items: mvrBreakdown(capLaari),
        alt: `Maldivian Rufiyaa notes totalling ${formatMvr(capLaari)} for the class budget.`,
      },
      answerLines: 2,
      answer: `Total ${formatMvr(total)}; Remaining ${formatMvr(remaining)}`,
      workingSteps: [
        `Total expenses: ${formatMvr(c1)} + ${formatMvr(c2)} + ${formatMvr(c3)} = ${formatMvr(total)}.`,
        `Remaining budget: ${formatMvr(capLaari)} − ${formatMvr(total)} = ${formatMvr(remaining)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSpreadsheetSum(qNum: number, rng: Rng): BuiltQuestion {
  const event = rng.pick(BUDGET_EVENTS);
  const d2 = rng.pick([4500, 5250, 6400, 7250] as const);
  const d3 = rng.pick([3850, 4450, 5125, 6275] as const);
  const d4 = rng.pick([2950, 3625, 4175, 5350] as const);
  const d5 = rng.pick([2400, 3150, 3925, 4650] as const);
  const total = d2 + d3 + d4 + d5;

  return {
    signature: `sup-sum:${d2}:${d3}:${d4}:${d5}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `In a budget spreadsheet for a ${event.name}, Column D lists four line totals: D2 = ${formatMvr(d2)}, D3 = ${formatMvr(d3)}, D4 = ${formatMvr(d4)}, and D5 = ${formatMvr(d5)}. Write the spreadsheet SUM formula for cell D6 and calculate the total it returns.`,
      answerLines: 2,
      answer: `=SUM(D2:D5); ${formatMvr(total)}`,
      workingSteps: [
        `Use the SUM function across cells D2 through D5: =SUM(D2:D5).`,
        `Add the four cells: ${formatMvr(d2)} + ${formatMvr(d3)} + ${formatMvr(d4)} + ${formatMvr(d5)} = ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWithinBudgetCheck(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const event = rng.pick(BUDGET_EVENTS);
  const cap = rng.pick([20000, 25000, 30000] as const);
  const within = rng.bool(0.5);
  const a = rng.pick([6500, 7250, 8450, 9125] as const);
  const b = rng.pick([5850, 6425, 7650, 8275] as const);
  const diff = rng.pick([1250, 1875, 2450, 3125] as const);
  const c = within ? cap - a - b - diff : cap - a - b + diff;
  const total = a + b + c;

  return {
    signature: `sup-chk:${cap}:${a}:${b}:${c}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A Grade 6 class in ${island.display} has a ${formatMvr(cap)} budget for a ${event.name}. Their three planned expenses are ${formatMvr(a)}, ${formatMvr(b)}, and ${formatMvr(c)}. Is the plan within budget, and by how much (under or over)?`,
      answerLines: 2,
      answer: within
        ? `Yes, ${formatMvr(diff)} under budget`
        : `No, ${formatMvr(diff)} over budget`,
      workingSteps: [
        `Grand total: ${formatMvr(a)} + ${formatMvr(b)} + ${formatMvr(c)} = ${formatMvr(total)}.`,
        within
          ? `Since ${formatMvr(total)} ≤ ${formatMvr(cap)}, it is within budget with ${formatMvr(cap)} − ${formatMvr(total)} = ${formatMvr(diff)} left.`
          : `Since ${formatMvr(total)} > ${formatMvr(cap)}, it is over budget by ${formatMvr(total)} − ${formatMvr(cap)} = ${formatMvr(diff)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWiseSpendingChoice(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const planA = rng.pick([24500, 26850, 29250, 31500, 34250] as const);
  const saving = rng.pick([4250, 5650, 6875, 7450, 8250] as const);
  const planB = planA - saving;

  return {
    signature: `sup-wise:${planA}-${planB}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `Islam teaches us to spend wisely and avoid waste (israf). For a class Eid gathering, Plan A costs ${formatMvr(planA)} with extra disposable items, while reusable Plan B costs ${formatMvr(planB)}. How much does ${student}'s class save by choosing Plan B to donate to the Ramadan charity box?`,
      answerLines: 1,
      answer: formatMvr(saving),
      workingSteps: [
        `Compare the two plans: ${formatMvr(planA)} − ${formatMvr(planB)} = ${formatMvr(saving)}.`,
        `Choosing the wise, non-wasteful plan saves ${formatMvr(saving)} for charity.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportFillSeriesCost(qNum: number, rng: Rng): BuiltQuestion {
  const weeks = rng.int(4, 7);
  const weekly = rng.pick([1500, 1850, 2250, 2500, 2750, 3250] as const);
  const total = weeks * weekly;
  const lastRow = weeks + 1;

  return {
    signature: `sup-series:${weeks}x${weekly}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A student fills Column A of a savings spreadsheet with the series Week 1 to Week ${weeks} (rows 2 to ${lastRow}), saving ${formatMvr(weekly)} each week in Column B. What formula in B${lastRow + 1} totals the savings, and what is the total saved?`,
      answerLines: 2,
      answer: `=SUM(B2:B${lastRow}); ${formatMvr(total)}`,
      workingSteps: [
        `Sum cells B2 through B${lastRow}: =SUM(B2:B${lastRow}).`,
        `${weeks} weeks × ${formatMvr(weekly)} = ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreFourItemBudgetBalance(qNum: number, rng: Rng): BuiltQuestion {
  const event = rng.pick(BUDGET_EVENTS);
  const [i1, i2, i3, i4] = rng.uniqueInts(4, 0, event.items.length - 1);
  const items = [event.items[i1], event.items[i2], event.items[i3], event.items[i4]];
  const qtys = [rng.int(2, 4), rng.int(2, 4), rng.int(2, 4), rng.int(2, 4)];
  const subs = items.map((it, idx) => qtys[idx] * it.unitLaari);
  const grandTotal = subs.reduce((s, v) => s + v, 0);
  const cap = Math.ceil((grandTotal + 2500) / 5000) * 5000;
  const remaining = cap - grandTotal;

  const listText = items
    .map((it, idx) => `${qtys[idx]} ${it.name} (${formatMvr(it.unitLaari)} each)`)
    .join(', ');

  return {
    signature: `core-4it:${event.name}:${qtys.join('-')}:${i1}-${i2}-${i3}-${i4}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `Grade 6 has a ${formatMvr(cap)} budget for a ${event.name}. Planned items: ${listText}. Calculate the grand total and the remaining balance.`,
      answerLines: 2,
      answer: `Total ${formatMvr(grandTotal)}; Remaining ${formatMvr(remaining)}`,
      workingSteps: [
        `Line subtotals: ${subs.map((s) => formatMvr(s)).join(' + ')} = ${formatMvr(grandTotal)}.`,
        `Remaining balance: ${formatMvr(cap)} − ${formatMvr(grandTotal)} = ${formatMvr(remaining)}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreSpreadsheetLineAndSum(qNum: number, rng: Rng): BuiltQuestion {
  const event = rng.pick(BUDGET_EVENTS);
  const [i1, i2, i3, i4] = rng.uniqueInts(4, 0, event.items.length - 1);
  const items = [event.items[i1], event.items[i2], event.items[i3], event.items[i4]];
  const qtys = [rng.int(2, 5), rng.int(2, 5), rng.int(2, 4), rng.int(2, 4)];
  const subs = items.map((it, idx) => qtys[idx] * it.unitLaari);
  const grandTotal = subs.reduce((s, v) => s + v, 0);

  const rowDesc = items
    .map((it, idx) => `Row ${idx + 2}: ${qtys[idx]} × ${formatMvr(it.unitLaari)}`)
    .join('; ');

  return {
    signature: `core-ss:${event.name}:${i1}-${i2}-${i3}-${i4}:${qtys.join(',')}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A ${event.name} spreadsheet has Qty in Column B, Unit Price in Column C, and Line Total in Column D (${rowDesc}). Write the formula for cell D2, the SUM formula for D6, and the grand total value.`,
      answerLines: 2,
      answer: `=B2*C2; =SUM(D2:D5); ${formatMvr(grandTotal)}`,
      workingSteps: [
        `Line total formula in D2 multiplies Qty by Unit Price: =B2*C2 (filled down to D5).`,
        `Line totals D2..D5: ${subs.map((s) => formatMvr(s)).join(', ')}.`,
        `Grand total in D6 using =SUM(D2:D5) equals ${formatMvr(grandTotal)}.`,
      ],
      marks: 3,
    },
  };
}

function buildCorePerStudentContribution(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const students = rng.pick([10, 12, 15, 20] as const);
  const transportPer = rng.pick([1500, 2000, 2500] as const);
  const foodPer = rng.pick([1250, 1750, 2250] as const);
  const activityPer = rng.pick([750, 1000, 1250] as const);
  const transportTot = transportPer * students;
  const foodTot = foodPer * students;
  const activityTot = activityPer * students;
  const grandTotal = transportTot + foodTot + activityTot;
  const perStudent = transportPer + foodPer + activityPer;

  return {
    signature: `core-share:${students}:${transportPer}:${foodPer}:${activityPer}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A class of ${students} students in ${island.display} plans an island excursion with three budgeted costs: dhoni transport (${formatMvr(transportTot)}), lunch (${formatMvr(foodTot)}), and entry fees (${formatMvr(activityTot)}). Find the grand total and the equal contribution per student.`,
      answerLines: 2,
      answer: `Total ${formatMvr(grandTotal)}; ${formatMvr(perStudent)} per student`,
      workingSteps: [
        `Grand total: ${formatMvr(transportTot)} + ${formatMvr(foodTot)} + ${formatMvr(activityTot)} = ${formatMvr(grandTotal)}.`,
        `Contribution per student: ${formatMvr(grandTotal)} ÷ ${students} = ${formatMvr(perStudent)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreWiseSpendingTrim(qNum: number, rng: Rng): BuiltQuestion {
  const ess1 = rng.pick([10500, 11500, 12250, 13250] as const);
  const ess2 = rng.pick([8500, 9500, 10250, 11250] as const);
  const ess3 = rng.pick([5750, 6250, 7250, 7750] as const);
  const trimmedTotal = ess1 + ess2 + ess3;
  const newRemaining = rng.pick([1500, 2250, 2750, 3500] as const);
  const safeCap = trimmedTotal + newRemaining;
  const overBy = rng.pick([2250, 3250, 4500, 5250] as const);
  const wasteItem = newRemaining + overBy;
  const initialTotal = trimmedTotal + wasteItem;

  return {
    signature: `core-trim:${safeCap}:${ess1}:${ess2}:${ess3}:${wasteItem}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A sports day plan has a ${formatMvr(safeCap)} cap. Expenses are water (${formatMvr(ess1)}), healthy snacks (${formatMvr(ess2)}), medals (${formatMvr(ess3)}), and extra plastic balloons (${formatMvr(wasteItem)}). By how much is the plan over budget, and what is the remaining balance if the wasteful balloons are removed?`,
      answerLines: 2,
      answer: `Over by ${formatMvr(overBy)}; Remaining ${formatMvr(newRemaining)}`,
      workingSteps: [
        `Initial total: ${formatMvr(ess1)} + ${formatMvr(ess2)} + ${formatMvr(ess3)} + ${formatMvr(wasteItem)} = ${formatMvr(initialTotal)} (over by ${formatMvr(overBy)}).`,
        `Removing wasteful balloons: ${formatMvr(initialTotal)} − ${formatMvr(wasteItem)} = ${formatMvr(trimmedTotal)}.`,
        `New remaining balance: ${formatMvr(safeCap)} − ${formatMvr(trimmedTotal)} = ${formatMvr(newRemaining)}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreCharityReserve(qNum: number, rng: Rng): BuiltQuestion {
  const raised = rng.pick([40000, 50000, 60000] as const);
  const charity = rng.pick([10000, 12500, 15000] as const);
  const available = raised - charity;
  const q1 = rng.int(2, 4);
  const p1 = rng.pick([2250, 2500, 2750] as const);
  const q2 = rng.int(2, 4);
  const p2 = rng.pick([1850, 2150, 2450] as const);
  const spent = q1 * p1 + q2 * p2;
  const left = available - spent;

  return {
    signature: `core-char:${raised}-${charity}:${q1}x${p1}:${q2}x${p2}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A Grade 6 class raises ${formatMvr(raised)}. Practising Islamic generosity and wise budgeting, they first set aside ${formatMvr(charity)} for a Ramadan charity drive, then spend ${q1} × ${formatMvr(p1)} on snacks and ${q2} × ${formatMvr(p2)} on drinks for their class celebration. How much money remains?`,
      answerLines: 2,
      answer: formatMvr(left),
      workingSteps: [
        `Available after charity reserve: ${formatMvr(raised)} − ${formatMvr(charity)} = ${formatMvr(available)}.`,
        `Celebration expenses: ${formatMvr(q1 * p1)} + ${formatMvr(q2 * p2)} = ${formatMvr(spent)}.`,
        `Remaining balance: ${formatMvr(available)} − ${formatMvr(spent)} = ${formatMvr(left)}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreMissingBudgetLine(qNum: number, rng: Rng): BuiltQuestion {
  const d2 = rng.pick([4500, 5250, 6250, 7500] as const);
  const d3 = rng.pick([3650, 4250, 5450, 6150] as const);
  const d5 = rng.pick([2850, 3350, 4150, 4950] as const);
  const qty4 = rng.int(3, 5);
  const unit4 = rng.pick([1450, 1650, 1850, 2250] as const);
  const d4 = qty4 * unit4;
  const total = d2 + d3 + d4 + d5;

  return {
    signature: `core-miss:${d2}:${d3}:${qty4}x${unit4}:${d5}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `In a budget spreadsheet, =SUM(D2:D5) displays ${formatMvr(total)}. Cells D2, D3, and D5 are ${formatMvr(d2)}, ${formatMvr(d3)}, and ${formatMvr(d5)}. Find the missing line total in D4, and if Row 4 has Qty = ${qty4}, find its unit price.`,
      answerLines: 2,
      answer: `D4 = ${formatMvr(d4)}; Unit price = ${formatMvr(unit4)}`,
      workingSteps: [
        `Sum of known lines: ${formatMvr(d2)} + ${formatMvr(d3)} + ${formatMvr(d5)} = ${formatMvr(d2 + d3 + d5)}.`,
        `Missing line D4: ${formatMvr(total)} − ${formatMvr(d2 + d3 + d5)} = ${formatMvr(d4)}.`,
        `Unit price: ${formatMvr(d4)} ÷ ${qty4} = ${formatMvr(unit4)}.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeBudgetCapMaxQty(qNum: number, rng: Rng): BuiltQuestion {
  const event = rng.pick(BUDGET_EVENTS);
  const cap = rng.pick([40000, 45000, 50000] as const);
  const q1 = rng.int(3, 5);
  const p1 = rng.pick([2500, 2750, 3250] as const);
  const q2 = rng.int(2, 4);
  const p2 = rng.pick([3500, 4250, 4500] as const);
  const fixedCost = q1 * p1 + q2 * p2;
  const remForThird = cap - fixedCost;
  const unit3 = rng.pick([1850, 2250, 2450, 2650] as const);
  const maxQty = Math.floor(remForThird / unit3);
  const leftover = remForThird - maxQty * unit3;

  return {
    signature: `chal-maxq:${cap}:${q1}x${p1}:${q2}x${p2}:${unit3}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `Grade 6 has a strict ${formatMvr(cap)} budget cap for a ${event.name}. Essential items take ${q1} × ${formatMvr(p1)} and ${q2} × ${formatMvr(p2)}. With the remaining budget, what is the maximum whole number of ${formatMvr(unit3)} snack packs they can buy, and how much money will be left over?`,
      answerLines: 2,
      answer: `${maxQty} packs (${formatMvr(leftover)} left)`,
      workingSteps: [
        `Fixed essential cost: ${formatMvr(q1 * p1)} + ${formatMvr(q2 * p2)} = ${formatMvr(fixedCost)}.`,
        `Remaining for snack packs: ${formatMvr(cap)} − ${formatMvr(fixedCost)} = ${formatMvr(remForThird)}.`,
        `Maximum whole packs: ${maxQty} × ${formatMvr(unit3)} = ${formatMvr(maxQty * unit3)}, leaving ${formatMvr(leftover)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSpreadsheetFullAudit(qNum: number, rng: Rng): BuiltQuestion {
  const q2 = rng.int(3, 5);
  const p2 = rng.pick([1850, 2250, 2450] as const);
  const q3 = rng.int(3, 6);
  const p3 = rng.pick([1450, 1650, 1950] as const);
  const q4 = rng.int(2, 4);
  const p4 = rng.pick([3250, 3650, 4150] as const);
  const q5 = rng.int(2, 4);
  const p5 = rng.pick([2150, 2550, 2850] as const);

  const d2 = q2 * p2;
  const d3Correct = q3 * p3;
  const errorDelta = rng.pick([1000, 1500, 2000] as const);
  const d3Wrong = d3Correct + errorDelta;
  const d4 = q4 * p4;
  const d5 = q5 * p5;
  const correctSum = d2 + d3Correct + d4 + d5;
  const cap = correctSum + rng.pick([1250, 2500, 3750] as const);
  const rem = cap - correctSum;

  return {
    signature: `chal-audit:${q2}x${p2}:${q3}x${p3}+${errorDelta}:${q4}x${p4}:${q5}x${p5}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `Audit this spreadsheet budget (cap ${formatMvr(cap)}): Row 2: ${q2} × ${formatMvr(p2)} = ${formatMvr(d2)}; Row 3: ${q3} × ${formatMvr(p3)} = ${formatMvr(d3Wrong)}; Row 4: ${q4} × ${formatMvr(p4)} = ${formatMvr(d4)}; Row 5: ${q5} × ${formatMvr(p5)} = ${formatMvr(d5)}. Identify the wrong row, find the corrected =SUM(D2:D5) total, and state the remaining budget.`,
      answerLines: 2,
      answer: `Row 3 (${formatMvr(d3Correct)}); Total ${formatMvr(correctSum)}; Remaining ${formatMvr(rem)}`,
      workingSteps: [
        `Check Row 3: ${q3} × ${formatMvr(p3)} = ${formatMvr(d3Correct)}, not ${formatMvr(d3Wrong)}.`,
        `Corrected =SUM(D2:D5): ${formatMvr(d2)} + ${formatMvr(d3Correct)} + ${formatMvr(d4)} + ${formatMvr(d5)} = ${formatMvr(correctSum)}.`,
        `Remaining budget: ${formatMvr(cap)} − ${formatMvr(correctSum)} = ${formatMvr(rem)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePrioritizeEssentials(qNum: number, rng: Rng): BuiltQuestion {
  const cap = rng.pick([45000, 50000, 55000] as const);
  const essentials = rng.pick([32500, 35250, 38500] as const);
  const optA = rng.pick([14500, 16250, 18500] as const);
  const optB = rng.pick([7250, 8450, 9650] as const);
  const safeCap = Math.max(cap, essentials + optB + 1500);
  const overA = essentials + optA - safeCap;
  const underB = safeCap - (essentials + optB);
  const saved = optA - optB;

  return {
    signature: `chal-prio:${safeCap}:${essentials}:${optA}:${optB}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `For a Grade 6 Ramadan charity & iftar plan (cap ${formatMvr(safeCap)}), essential food and water cost ${formatMvr(essentials)}. Extra Option A (printed banners) costs ${formatMvr(optA)}, while Option B (student-made posters) costs ${formatMvr(optB)}. Which option keeps the plan within budget while avoiding waste, how much does it save over Option A, and what balance remains?`,
      answerLines: 2,
      answer: `Option B; saves ${formatMvr(saved)}; Remaining ${formatMvr(underB)}`,
      workingSteps: [
        `Option A total: ${formatMvr(essentials + optA)} (${overA > 0 ? `over by ${formatMvr(overA)}` : `within cap`}). Option B total: ${formatMvr(essentials + optB)} (within cap).`,
        `Savings by choosing Option B: ${formatMvr(optA)} − ${formatMvr(optB)} = ${formatMvr(saved)}; remaining balance = ${formatMvr(underB)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeFundraiserBreakEven(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const c1 = rng.pick([6500, 7250, 8450] as const);
  const c2 = rng.pick([5250, 6150, 7450] as const);
  const c3 = rng.pick([3250, 4100, 4850] as const);
  const totalCost = c1 + c2 + c3;
  const packsSold = rng.pick([20, 24, 25, 30] as const);
  const sellPrice = rng.pick([1250, 1500, 1750, 2000] as const);
  const revenue = packsSold * sellPrice;
  const profit = revenue - totalCost;

  return {
    signature: `chal-fund:${c1}:${c2}:${c3}:${packsSold}x${sellPrice}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `For a Ramadan charity drive in ${island.display}, Grade 6 records three supply costs in D2:D4: ${formatMvr(c1)}, ${formatMvr(c2)}, and ${formatMvr(c3)}. They sell ${packsSold} homemade snack packs at ${formatMvr(sellPrice)} each. Find the total cost (=SUM(D2:D4)), total revenue, and net charity surplus.`,
      answerLines: 2,
      answer: `Cost ${formatMvr(totalCost)}; Revenue ${formatMvr(revenue)}; Surplus ${formatMvr(profit)}`,
      workingSteps: [
        `Total supply cost =SUM(D2:D4): ${formatMvr(c1)} + ${formatMvr(c2)} + ${formatMvr(c3)} = ${formatMvr(totalCost)}.`,
        `Total revenue: ${packsSold} × ${formatMvr(sellPrice)} = ${formatMvr(revenue)}.`,
        `Net charity surplus: ${formatMvr(revenue)} − ${formatMvr(totalCost)} = ${formatMvr(profit)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSpreadsheetSeriesAndSum(qNum: number, rng: Rng): BuiltQuestion {
  const weeks = rng.pick([5, 6, 8] as const);
  const income = rng.pick([6500, 7500, 8250, 9500] as const);
  const expense = rng.pick([3250, 3850, 4450, 4750] as const);
  const netWeekly = income - expense;
  const totalNet = netWeekly * weeks;
  const target = totalNet - rng.pick([-2500, 1500, 2250] as const);
  const meets = totalNet >= target;
  const lastRow = weeks + 1;

  return {
    signature: `chal-ss-ser:${weeks}:${income}-${expense}:${target}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `A class tracks Weeks 1 to ${weeks} in rows 2 to ${lastRow}: weekly income in Column B is ${formatMvr(income)}, weekly expense in Column C is ${formatMvr(expense)}, and Column D uses =B2-C2. Find the total net savings in D${lastRow + 1} (=SUM(D2:D${lastRow})) and state whether it meets a ${formatMvr(target)} target.`,
      answerLines: 2,
      answer: `${formatMvr(totalNet)}; ${meets ? 'Yes, meets target' : 'No, short of target'}`,
      workingSteps: [
        `Weekly net saving (=B2-C2): ${formatMvr(income)} − ${formatMvr(expense)} = ${formatMvr(netWeekly)}.`,
        `Total =SUM(D2:D${lastRow}): ${weeks} × ${formatMvr(netWeekly)} = ${formatMvr(totalNet)}.`,
        meets
          ? `${formatMvr(totalNet)} ≥ ${formatMvr(target)}, so it meets the target.`
          : `${formatMvr(totalNet)} < ${formatMvr(target)}, so it is short by ${formatMvr(target - totalNet)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiConstraintPlan(qNum: number, rng: Rng): BuiltQuestion {
  const event = rng.pick(BUDGET_EVENTS);
  const students = rng.pick([12, 15, 16, 20] as const);
  const fee = rng.pick([2000, 2500, 3000] as const);
  let grant: number = rng.pick([10000, 15000, 20000] as const);

  const [i1, i2, i3] = rng.uniqueInts(3, 0, event.items.length - 1);
  const it1 = event.items[i1];
  const it2 = event.items[i2];
  const it3 = event.items[i3];
  const q1 = rng.int(3, 5);
  const q2 = rng.int(3, 5);
  const q3 = rng.int(2, 4);
  const totalExp = q1 * it1.unitLaari + q2 * it2.unitLaari + q3 * it3.unitLaari;
  if (students * fee + grant <= totalExp) {
    grant += Math.ceil((totalExp - (students * fee + grant) + 2500) / 5000) * 5000;
  }
  const totalFunds = students * fee + grant;
  const surplus = totalFunds - totalExp;

  return {
    signature: `chal-multi:${students}x${fee}+${grant}:${q1}x${i1}:${q2}x${i2}:${q3}x${i3}`,
    question: {
      id: `nao611-q${qNum}`,
      number: qNum,
      prompt: `For a ${event.name}, ${students} students each contribute ${formatMvr(fee)} and the school adds a ${formatMvr(grant)} grant. Planned expenses: ${q1} ${it1.name} (${formatMvr(it1.unitLaari)} each), ${q2} ${it2.name} (${formatMvr(it2.unitLaari)} each), and ${q3} ${it3.name} (${formatMvr(it3.unitLaari)} each). Find total funds, total expenses, and the exact surplus.`,
      answerLines: 2,
      answer: `Funds ${formatMvr(totalFunds)}; Expenses ${formatMvr(totalExp)}; Surplus ${formatMvr(surplus)}`,
      workingSteps: [
        `Total funds: ${students} × ${formatMvr(fee)} + ${formatMvr(grant)} = ${formatMvr(totalFunds)}.`,
        `Total expenses: ${formatMvr(q1 * it1.unitLaari)} + ${formatMvr(q2 * it2.unitLaari)} + ${formatMvr(q3 * it3.unitLaari)} = ${formatMvr(totalExp)}.`,
        `Surplus: ${formatMvr(totalFunds)} − ${formatMvr(totalExp)} = ${formatMvr(surplus)}.`,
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
    buildSupportThreeItemBudget,
    buildSupportBudgetRemaining,
    buildSupportSpreadsheetSum,
    buildSupportWithinBudgetCheck,
    buildSupportWiseSpendingChoice,
    buildSupportFillSeriesCost,
  ],
  core: [
    buildCoreFourItemBudgetBalance,
    buildCoreSpreadsheetLineAndSum,
    buildCorePerStudentContribution,
    buildCoreWiseSpendingTrim,
    buildCoreCharityReserve,
    buildCoreMissingBudgetLine,
  ],
  challenge: [
    buildChallengeBudgetCapMaxQty,
    buildChallengeSpreadsheetFullAudit,
    buildChallengePrioritizeEssentials,
    buildChallengeFundraiserBreakEven,
    buildChallengeSpreadsheetSeriesAndSum,
    buildChallengeMultiConstraintPlan,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Calculate budget line subtotals, grand totals, and remaining balances in Maldivian Rufiyaa (MVR X.XX), and write simple spreadsheet SUM formulas.',
  core:
    'Evaluate Grade 6 event budgets using spreadsheet formulas (=B2*C2 and =SUM), share costs equally, and apply wise spending principles.',
  challenge:
    'Audit spreadsheet budgets, optimize quantities within a fixed MVR cap, avoid waste, and calculate exact surpluses or charity balances.',
};

export const nao611Generator: GeneratorModule = {
  outcomeCode: 'NAO611',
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
        'How does a spreadsheet formula like =SUM(D2:D5) help you check a class budget more reliably than adding by hand?',
        'In what ways does Islam encourage us to plan budgets carefully, avoid waste (israf), and set aside a share for charity?',
        'If your class celebration plan goes over budget, how do you decide which items are essential and which can be trimmed?',
      ],
    };
  },
};
