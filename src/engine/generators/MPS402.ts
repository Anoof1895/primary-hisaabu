import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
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
 * MPS402 (Grade 4 — Mathematical Process Skills — Problem solving and application (MPS 2)):
 * "Analyse, plan, carry out the plan and reflect on the process in problem solving situations."
 *
 * Covers NIE indicators MPS402.a–c (NIE p. 27):
 * - Multi-step real-life Maldivian problem solving:
 *   - School trip MVR budgets using MVR_SHOP_ITEMS
 *   - Island ferry timing using timeline visual
 *   - Rectangular garden/classroom perimeter & area planning using composite-grid visual
 * - Explicitly prompts students to choose/state a strategy, compute, and check whether an estimate or result is reasonable.
 */

export function toLaari(mvr: number): number {
  return Math.round(mvr * 100);
}

export function formatMvrFromLaari(laari: number): string {
  const sign = laari < 0 ? '-' : '';
  const abs = Math.abs(laari);
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${sign}MVR ${whole}.${String(cents).padStart(2, '0')}`;
}

export function formatMvr(mvr: number): string {
  return formatMvrFromLaari(toLaari(mvr));
}

export function formatTime24(hour24: number, minute: number): string {
  const total = ((hour24 * 60 + minute) % 1440 + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutes(
  hour24: number,
  minute: number,
  deltaMinutes: number,
): { hour24: number; minute: number; label: string } {
  const total = ((hour24 * 60 + minute + deltaMinutes) % 1440 + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return { hour24: h, minute: m, label: formatTime24(h, m) };
}

export function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

const SUPPORT_WHOLE_ITEMS: readonly MvrShopItem[] = MVR_SHOP_ITEMS.filter(
  (item) => toLaari(item.priceMvr) % 50 === 0 && item.priceMvr <= 70,
);

const DECIMAL_ITEMS: readonly MvrShopItem[] = MVR_SHOP_ITEMS.filter(
  (item) => item.priceMvr <= 70,
);

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    usedPrompts: new Set<string>(),
    variantCounter: 0,
  };
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIdx % state.students.length];
  state.studentIdx += 1;
  return s;
}

function nextTwoIslands(state: GenerationState): [MaldivianIsland, MaldivianIsland] {
  const a = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  let b = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  if (b.name === a.name) {
    b = state.islands[state.islandIdx % state.islands.length];
    state.islandIdx += 1;
  }
  return [a, b];
}

function nextThreeIslands(
  state: GenerationState,
): [MaldivianIsland, MaldivianIsland, MaldivianIsland] {
  const [a, b] = nextTwoIslands(state);
  let c = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  while (c.name === a.name || c.name === b.name) {
    c = state.islands[state.islandIdx % state.islands.length];
    state.islandIdx += 1;
  }
  return [a, b, c];
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportMvrBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const shuffled = rng.shuffle(SUPPORT_WHOLE_ITEMS);
  const item1 = shuffled[0];
  const item2 = shuffled[1];
  const qty1 = rng.int(2, 3);
  const qty2 = rng.int(1, 2);
  const cost1Laari = toLaari(item1.priceMvr) * qty1;
  const cost2Laari = toLaari(item2.priceMvr) * qty2;
  const totalLaari = cost1Laari + cost2Laari;
  const budgetMvr = Math.ceil(totalLaari / 5000) * 50 + 50; // clean MVR 50 multiple above total
  const budgetLaari = budgetMvr * 100;
  const changeLaari = budgetLaari - totalLaari;
  const estimateMvr = Math.round(totalLaari / 1000) * 10;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `${student} is preparing for a school trip with a budget of ${formatMvrFromLaari(budgetLaari)}. ${student} buys ${qty1} × ${item1.name} (${formatMvr(item1.priceMvr)} ${item1.unit}) and ${qty2} × ${item2.name} (${formatMvr(item2.priceMvr)} ${item2.unit}).\n(a) State a problem-solving strategy you will use.\n(b) Calculate the total cost and the change left.\n(c) ${student} estimated the total would be about MVR ${estimateMvr}. Is this estimate reasonable? Explain.`,
    answerLines: 4,
    answer: `Total = ${formatMvrFromLaari(totalLaari)}, Change = ${formatMvrFromLaari(changeLaari)}; Estimate MVR ${estimateMvr} is reasonable (within MVR 10 of ${formatMvrFromLaari(totalLaari)}).`,
    workingSteps: [
      `Strategy: multiply each item price by its quantity, add the subtotals, then subtract from ${formatMvrFromLaari(budgetLaari)}.`,
      `${qty1} × ${formatMvr(item1.priceMvr)} = ${formatMvrFromLaari(cost1Laari)}; ${qty2} × ${formatMvr(item2.priceMvr)} = ${formatMvrFromLaari(cost2Laari)}.`,
      `Total = ${formatMvrFromLaari(cost1Laari)} + ${formatMvrFromLaari(cost2Laari)} = ${formatMvrFromLaari(totalLaari)}.`,
      `Change = ${formatMvrFromLaari(budgetLaari)} − ${formatMvrFromLaari(totalLaari)} = ${formatMvrFromLaari(changeLaari)}.`,
      `Reasonableness check: ${formatMvrFromLaari(totalLaari)} is close to MVR ${estimateMvr}, so the estimate is reasonable.`,
    ],
    marks: 3,
  };
}

function buildSupportFerryTimeline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA, islB, islC] = nextThreeIslands(state);
  const startH = rng.int(7, 10);
  const startM = rng.pick([0, 15, 30, 45]);
  const leg1 = rng.pick([25, 30, 35, 40]);
  const leg2 = rng.pick([20, 25, 30, 35]);
  const totalMin = leg1 + leg2;
  const mid = addMinutes(startH, startM, leg1);
  const end = addMinutes(startH, startM, totalMin);
  const startLabel = formatTime24(startH, startM);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `An island ferry leaves ${islA.display} at ${startLabel}. It takes ${leg1} min to reach ${islB.display}, and then ${leg2} min more to reach ${islC.display}.\n(a) State how using the timeline strategy helps you solve this problem.\n(b) Find the total travel time and the arrival time at ${islC.display}.\n(c) Check: Is it reasonable to say the journey takes about 1 hour? Explain.`,
    visual: {
      type: 'timeline',
      points: [
        { label: startLabel },
        { label: mid.label },
        { label: end.label, hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${leg1} min` },
        { fromIndex: 1, toIndex: 2, label: `+${leg2} min` },
      ],
      alt: `Ferry timeline starting at ${startLabel}, jumping +${leg1} min to ${mid.label}, then +${leg2} min to arrival.`,
    },
    answerLines: 3,
    answer: `Total travel time = ${formatDuration(totalMin)}; Arrival = ${end.label}. Saying "about 1 hour" is reasonable because ${totalMin} min is close to 60 min.`,
    workingSteps: [
      `Add the two leg durations: ${leg1} min + ${leg2} min = ${totalMin} min (${formatDuration(totalMin)}).`,
      `Use the timeline: ${startLabel} + ${leg1} min = ${mid.label}, then ${mid.label} + ${leg2} min = ${end.label}.`,
      `Reasonableness check: ${totalMin} min is within ${Math.abs(totalMin - 60)} min of 60 min (1 hour).`,
    ],
    marks: 3,
  };
}

function buildSupportGardenPerimeter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const student = nextStudent(state);
  const length = rng.int(8, 15);
  const width = rng.int(4, 7);
  const perimeter = 2 * (length + width);
  const ropeHave = perimeter + rng.pick([-4, 4, 6]);
  const isEnough = ropeHave >= perimeter;
  const diff = Math.abs(ropeHave - perimeter);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `${student} is planning a wooden border around a rectangular school garden in ${islA.display} (${length} m by ${width} m, shown below).\n(a) Choose a strategy to find the perimeter.\n(b) Calculate the perimeter in metres.\n(c) The school has ${ropeHave} m of wooden edging. Is ${ropeHave} m enough? Check if your answer is reasonable.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} m`,
        right: `${width} m`,
        bottom: `${length} m`,
        left: `${width} m`,
      },
      alt: `Rectangular school garden measuring ${length} m by ${width} m.`,
    },
    answerLines: 3,
    answer: `Perimeter = ${perimeter} m. ${isEnough ? `Yes, ${ropeHave} m is enough with ${diff} m left over.` : `No, ${ropeHave} m is ${diff} m short.`}`,
    workingSteps: [
      `Strategy: add all four sides or compute 2 × (length + width).`,
      `Perimeter = 2 × (${length} + ${width}) = 2 × ${length + width} = ${perimeter} m.`,
      `Compare ${ropeHave} m with ${perimeter} m: ${isEnough ? `${ropeHave} − ${perimeter} = ${diff} m spare` : `${perimeter} − ${ropeHave} = ${diff} m more needed`}.`,
    ],
    marks: 3,
  };
}

function buildSupportClassroomArea(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const length = rng.int(6, 11);
  const width = rng.int(4, 7);
  const area = length * width;
  const wrongClaim = 2 * (length + width);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A Grade 4 classroom in ${islA.display} plans to cover a rectangular floor mat measuring ${length} m by ${width} m (shown below) using 1 m² foam tiles.\n(a) State the strategy to find how many 1 m² tiles are needed.\n(b) Calculate the exact area.\n(c) A classmate guesses ${wrongClaim} tiles are needed. Is that guess reasonable? Explain.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} m`,
        right: `${width} m`,
        bottom: `${length} m`,
        left: `${width} m`,
      },
      alt: `Rectangular classroom floor mat measuring ${length} m by ${width} m.`,
    },
    answerLines: 3,
    answer: `Area = ${area} m² (${area} tiles). The guess of ${wrongClaim} tiles is ${wrongClaim === area ? 'exact by coincidence here, though perimeter and area are different concepts' : `not reasonable because ${wrongClaim} is the perimeter, not the area (${area})`}.`,
    workingSteps: [
      `Strategy: multiply length × width to find the number of 1 m² tiles.`,
      `Area = ${length} × ${width} = ${area} m² → ${area} tiles.`,
      `Check: ${wrongClaim} = 2 × (${length} + ${width}), which is the perimeter rather than the area.`,
    ],
    marks: 3,
  };
}

function buildSupportTripSnacksBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const item = rng.pick(SUPPORT_WHOLE_ITEMS);
  const qty = rng.int(3, 5);
  const spentLaari = toLaari(item.priceMvr) * qty;
  const budgetMvr = Math.ceil(spentLaari / 5000) * 50 + 50;
  const budgetLaari = budgetMvr * 100;
  const leftLaari = budgetLaari - spentLaari;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `${student}'s group has ${formatMvrFromLaari(budgetLaari)} for a class trip. They buy ${qty} × ${item.name} at ${formatMvr(item.priceMvr)} ${item.unit}.\n(a) Use the part-whole bond below to plan your steps.\n(b) Find the total spent and the amount left over.\n(c) Check your answer using addition to verify it is reasonable.`,
    visual: {
      type: 'part-whole-bond',
      whole: formatMvrFromLaari(budgetLaari),
      leftPart: `${qty} × ${formatMvr(item.priceMvr)}`,
      rightPart: formatMvrFromLaari(leftLaari),
      missingSlot: 'right',
      alt: `Part-whole bond with budget ${formatMvrFromLaari(budgetLaari)}, spent ${qty} × ${formatMvr(item.priceMvr)}, and missing balance.`,
    },
    answerLines: 3,
    answer: `Spent = ${formatMvrFromLaari(spentLaari)}; Left over = ${formatMvrFromLaari(leftLaari)}.`,
    workingSteps: [
      `Multiply to find cost: ${qty} × ${formatMvr(item.priceMvr)} = ${formatMvrFromLaari(spentLaari)}.`,
      `Subtract from budget: ${formatMvrFromLaari(budgetLaari)} − ${formatMvrFromLaari(spentLaari)} = ${formatMvrFromLaari(leftLaari)}.`,
      `Addition check: ${formatMvrFromLaari(spentLaari)} + ${formatMvrFromLaari(leftLaari)} = ${formatMvrFromLaari(budgetLaari)}.`,
    ],
    marks: 3,
  };
}

function buildSupportFerryDeadline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA, islB] = nextTwoIslands(state);
  const startH = rng.int(8, 10);
  const startM = rng.pick([10, 20, 30, 40]);
  const ride = rng.pick([35, 45, 50]);
  const walk = rng.pick([10, 15, 20]);
  const totalMin = ride + walk;
  const arriveJetty = addMinutes(startH, startM, ride);
  const arriveSchool = addMinutes(startH, startM, totalMin);
  const startLabel = formatTime24(startH, startM);
  const deadline = addMinutes(startH, startM, totalMin + rng.pick([-10, 10, 15]));
  const onTime =
    arriveSchool.hour24 * 60 + arriveSchool.minute <=
    deadline.hour24 * 60 + deadline.minute;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A class boards a ferry in ${islA.display} at ${startLabel}. The ferry takes ${ride} min to ${islB.display}, followed by a ${walk} min walk to the host school.\n(a) State your strategy using the timeline.\n(b) What time do they reach the host school?\n(c) The welcome assembly starts at ${deadline.label}. Will they arrive on time? Explain.`,
    visual: {
      type: 'timeline',
      points: [
        { label: startLabel },
        { label: arriveJetty.label },
        { label: arriveSchool.label, hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${ride} min` },
        { fromIndex: 1, toIndex: 2, label: `+${walk} min` },
      ],
      alt: `Timeline starting at ${startLabel}, +${ride} min ferry, +${walk} min walk.`,
    },
    answerLines: 3,
    answer: `Arrival = ${arriveSchool.label} (${formatDuration(totalMin)} total). ${onTime ? `Yes, they arrive on time before ${deadline.label}.` : `No, they arrive after ${deadline.label}.`}`,
    workingSteps: [
      `Ferry arrival: ${startLabel} + ${ride} min = ${arriveJetty.label}.`,
      `School arrival: ${arriveJetty.label} + ${walk} min = ${arriveSchool.label} (total ${formatDuration(totalMin)}).`,
      `Compare ${arriveSchool.label} with ${deadline.label}: ${onTime ? 'on time' : 'late'}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreSchoolTripBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const [islA] = nextTwoIslands(state);
  const picked = rng.shuffle(DECIMAL_ITEMS);
  const item1 = picked[0];
  const item2 = picked[1];
  const qty1 = rng.int(2, 4);
  const qty2 = rng.int(2, 4);
  const sub1 = toLaari(item1.priceMvr) * qty1;
  const sub2 = toLaari(item2.priceMvr) * qty2;
  const totalLaari = sub1 + sub2;
  const budgetMvr = Math.ceil(totalLaari / 10000) * 100 + 50;
  const budgetLaari = budgetMvr * 100;
  const remainingLaari = budgetLaari - totalLaari;
  const roundEst =
    Math.round(item1.priceMvr) * qty1 + Math.round(item2.priceMvr) * qty2;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `For a Grade 4 excursion in ${islA.display}, ${student} has ${formatMvrFromLaari(budgetLaari)} to buy ${qty1} × ${item1.name} (${formatMvr(item1.priceMvr)} ${item1.unit}) and ${qty2} × ${item2.name} (${formatMvr(item2.priceMvr)} ${item2.unit}).\n(a) State a strategy and estimate the total by rounding each price to the nearest MVR 1.\n(b) Calculate the exact total cost and the remaining money.\n(c) Compare your exact total with your estimate to explain why your answer is reasonable.`,
    answerLines: 4,
    answer: `Estimate ≈ MVR ${roundEst}.00; Exact total = ${formatMvrFromLaari(totalLaari)}; Remaining = ${formatMvrFromLaari(remainingLaari)}.`,
    workingSteps: [
      `Rounded estimate: (${qty1} × ${Math.round(item1.priceMvr)}) + (${qty2} × ${Math.round(item2.priceMvr)}) = MVR ${roundEst}.00.`,
      `Exact subtotals: ${qty1} × ${formatMvr(item1.priceMvr)} = ${formatMvrFromLaari(sub1)}, ${qty2} × ${formatMvr(item2.priceMvr)} = ${formatMvrFromLaari(sub2)}.`,
      `Exact total = ${formatMvrFromLaari(totalLaari)}; Remaining = ${formatMvrFromLaari(budgetLaari)} − ${formatMvrFromLaari(totalLaari)} = ${formatMvrFromLaari(remainingLaari)}.`,
      `Reasonableness: ${formatMvrFromLaari(totalLaari)} is very close to MVR ${roundEst}.00.`,
    ],
    marks: 3,
  };
}

function buildCoreFerryStopoverTimeline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA, islB, islC] = nextThreeIslands(state);
  const startH = rng.int(7, 11);
  const startM = rng.pick([10, 20, 35, 45]);
  const leg1 = rng.pick([35, 40, 45, 50]);
  const stopover = rng.pick([15, 20, 25]);
  const leg2 = rng.pick([30, 35, 45, 50]);
  const totalMin = leg1 + stopover + leg2;
  const p1 = addMinutes(startH, startM, leg1);
  const p2 = addMinutes(startH, startM, leg1 + stopover);
  const p3 = addMinutes(startH, startM, totalMin);
  const startLabel = formatTime24(startH, startM);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `An atoll ferry departs ${islA.display} at ${startLabel}, sails ${leg1} min to ${islB.display}, waits ${stopover} min for passengers to board, and then sails ${leg2} min to ${islC.display}.\n(a) Choose a strategy (such as jumping to the next hour on the timeline).\n(b) Calculate the total journey time and the arrival time at ${islC.display}.\n(c) Check whether your arrival time is reasonable by estimating the total duration in hours.`,
    visual: {
      type: 'timeline',
      points: [
        { label: startLabel },
        { label: p1.label },
        { label: p2.label, hiddenInQuestion: true },
        { label: p3.label, hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${leg1} min` },
        { fromIndex: 1, toIndex: 2, label: `+${stopover} min` },
        { fromIndex: 2, toIndex: 3, label: `+${leg2} min` },
      ],
      alt: `Multi-stop ferry timeline departing ${startLabel} with jumps +${leg1} min, +${stopover} min, and +${leg2} min.`,
    },
    answerLines: 4,
    answer: `Total journey time = ${formatDuration(totalMin)}; Departs ${islB.display} at ${p2.label}; Arrives ${islC.display} at ${p3.label}.`,
    workingSteps: [
      `Total minutes = ${leg1} + ${stopover} + ${leg2} = ${totalMin} min = ${formatDuration(totalMin)}.`,
      `Timeline jumps: ${startLabel} + ${leg1} min = ${p1.label}; + ${stopover} min = ${p2.label}; + ${leg2} min = ${p3.label}.`,
      `Reasonableness check: ${totalMin} min is about ${Math.round(totalMin / 30) * 0.5} hours after ${startLabel}, matching ${p3.label}.`,
    ],
    marks: 3,
  };
}

function buildCoreGardenFenceAndSoil(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const length = rng.pick([8, 10, 12, 14, 16]);
  const width = rng.pick([4, 5, 6, 8]);
  const coverPerBag = 4;
  const safeWidth = width === 5 && length % 4 !== 0 ? 6 : width;
  const safePerimeter = 2 * (length + safeWidth);
  const safeArea = length * safeWidth;
  const bagsNeeded = safeArea / coverPerBag;
  const fencePricePerM = rng.pick([15, 20, 25]);
  const fenceCost = safePerimeter * fencePricePerM;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `Students in ${islA.display} plan a rectangular school garden measuring ${length} m by ${safeWidth} m (shown below). Fencing costs MVR ${fencePricePerM} per metre, and 1 bag of compost covers ${coverPerBag} m².\n(a) State your strategy to separate perimeter and area calculations.\n(b) Find the fencing cost and the number of compost bags needed.\n(c) Estimate the fencing cost by rounding the perimeter to the nearest 10 m and verify your answer is reasonable.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} m`,
        right: `${safeWidth} m`,
        bottom: `${length} m`,
        left: `${safeWidth} m`,
      },
      alt: `Rectangular school garden ${length} m by ${safeWidth} m.`,
    },
    answerLines: 4,
    answer: `Perimeter = ${safePerimeter} m, Fencing cost = MVR ${fenceCost}.00; Area = ${safeArea} m², Compost bags = ${bagsNeeded}.`,
    workingSteps: [
      `Perimeter = 2 × (${length} + ${safeWidth}) = ${safePerimeter} m → Fencing cost = ${safePerimeter} × MVR ${fencePricePerM} = MVR ${fenceCost}.00.`,
      `Area = ${length} × ${safeWidth} = ${safeArea} m² → Compost bags = ${safeArea} ÷ ${coverPerBag} = ${bagsNeeded} bags.`,
      `Reasonableness check: rounding ${safePerimeter} m to ${Math.round(safePerimeter / 10) * 10} m gives ~MVR ${Math.round(safePerimeter / 10) * 10 * fencePricePerM}, close to MVR ${fenceCost}.00.`,
    ],
    marks: 3,
  };
}

function buildCoreGroupTripCost(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const studentsCount = rng.int(4, 8);
  const ferryTicket = MVR_SHOP_ITEMS.find((i) => i.name === 'Ferry ticket')!;
  const snackCandidates = MVR_SHOP_ITEMS.filter(
    (i) =>
      i.name === 'Kurumba (young coconut)' ||
      i.name === 'Mango juice pack' ||
      i.name === 'Packet of biscuits',
  );
  const snack = rng.pick(snackCandidates);
  const perStudentLaari = toLaari(ferryTicket.priceMvr) + toLaari(snack.priceMvr);
  const totalLaari = perStudentLaari * studentsCount;
  const fundMvr = Math.ceil(totalLaari / 10000) * 100 + 50;
  const fundLaari = fundMvr * 100;
  const leftLaari = fundLaari - totalLaari;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A group of ${studentsCount} students from ${islA.display} takes a field trip. Each student needs 1 ${ferryTicket.name} (${formatMvr(ferryTicket.priceMvr)}) and 1 ${snack.name} (${formatMvr(snack.priceMvr)}). The class fund has ${formatMvrFromLaari(fundLaari)}.\n(a) State which strategy is faster: finding the cost per student first or finding each item total first.\n(b) Compute the total trip cost and how much remains in the class fund.\n(c) Check whether your answer is reasonable using estimation.`,
    answerLines: 4,
    answer: `Per student = ${formatMvrFromLaari(perStudentLaari)}; Total = ${formatMvrFromLaari(totalLaari)}; Remaining = ${formatMvrFromLaari(leftLaari)}.`,
    workingSteps: [
      `Cost per student = ${formatMvr(ferryTicket.priceMvr)} + ${formatMvr(snack.priceMvr)} = ${formatMvrFromLaari(perStudentLaari)}.`,
      `Total for ${studentsCount} students = ${studentsCount} × ${formatMvrFromLaari(perStudentLaari)} = ${formatMvrFromLaari(totalLaari)}.`,
      `Remaining fund = ${formatMvrFromLaari(fundLaari)} − ${formatMvrFromLaari(totalLaari)} = ${formatMvrFromLaari(leftLaari)}.`,
    ],
    marks: 3,
  };
}

function buildCoreClassroomCarpetBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const length = rng.int(6, 10);
  const width = rng.int(4, 6);
  const area = length * width;
  const tilePrice = rng.pick([15, 20, 25, 30]);
  const totalCost = area * tilePrice;
  const budget = Math.ceil(totalCost / 100) * 100 + rng.pick([-100, 100, 200]);
  const canAfford = budget >= totalCost;
  const diff = Math.abs(budget - totalCost);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A school in ${islA.display} plans to tile a rectangular reading corner measuring ${length} m by ${width} m (shown below). Carpet tiles cost MVR ${tilePrice} per m², and the PTA budget is MVR ${budget}.\n(a) State your problem-solving plan.\n(b) Calculate the area and total tile cost.\n(c) Is the PTA budget enough? State how much is left over or short, and check if your result is reasonable.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} m`,
        right: `${width} m`,
        bottom: `${length} m`,
        left: `${width} m`,
      },
      alt: `Rectangular classroom reading corner ${length} m by ${width} m.`,
    },
    answerLines: 4,
    answer: `Area = ${area} m², Cost = MVR ${totalCost}.00. ${canAfford ? `Yes, budget is enough with MVR ${diff}.00 left over.` : `No, budget is short by MVR ${diff}.00.`}`,
    workingSteps: [
      `Find area: ${length} × ${width} = ${area} m².`,
      `Multiply by price per m²: ${area} × MVR ${tilePrice} = MVR ${totalCost}.00.`,
      `Compare with MVR ${budget}: ${canAfford ? `MVR ${budget} − MVR ${totalCost} = MVR ${diff} left` : `MVR ${totalCost} − MVR ${budget} = MVR ${diff} short`}.`,
    ],
    marks: 3,
  };
}

function buildCoreReturnFerryTimeline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA, islB] = nextTwoIslands(state);
  const startH = rng.int(8, 10);
  const startM = rng.pick([0, 15, 30]);
  const ferryOut = rng.pick([30, 35, 40]);
  const visit = rng.pick([60, 75, 90]);
  const ferryBack = ferryOut;
  const totalMin = ferryOut + visit + ferryBack;
  const t1 = addMinutes(startH, startM, ferryOut);
  const t2 = addMinutes(startH, startM, ferryOut + visit);
  const t3 = addMinutes(startH, startM, totalMin);
  const startLabel = formatTime24(startH, startM);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A Grade 4 class leaves ${islA.display} at ${startLabel} on a ${ferryOut} min ferry to ${islB.display}, spends ${formatDuration(visit)} visiting the island library, and takes a ${ferryBack} min return ferry back to ${islA.display}.\n(a) State a strategy to track the whole trip.\n(b) Find the total trip duration and the return time to ${islA.display}.\n(c) Check if your return time is reasonable using hours and half-hours.`,
    visual: {
      type: 'timeline',
      points: [
        { label: startLabel },
        { label: t1.label },
        { label: t2.label, hiddenInQuestion: true },
        { label: t3.label, hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${ferryOut} min` },
        { fromIndex: 1, toIndex: 2, label: `+${formatDuration(visit)}` },
        { fromIndex: 2, toIndex: 3, label: `+${ferryBack} min` },
      ],
      alt: `Return trip timeline starting at ${startLabel} with outward ferry, library visit, and return ferry.`,
    },
    answerLines: 4,
    answer: `Total duration = ${formatDuration(totalMin)}; Return time = ${t3.label}.`,
    workingSteps: [
      `Total minutes = ${ferryOut} + ${visit} + ${ferryBack} = ${totalMin} min = ${formatDuration(totalMin)}.`,
      `Timeline: ${startLabel} → ${t1.label} (arrive) → ${t2.label} (board return) → ${t3.label} (back at ${islA.display}).`,
      `Reasonableness check: ${startLabel} + ${formatDuration(totalMin)} = ${t3.label}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeThreeItemTripBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const [islA] = nextTwoIslands(state);
  const picked = rng.shuffle(DECIMAL_ITEMS);
  const i1 = picked[0];
  const i2 = picked[1];
  const i3 = picked[2];
  const q1 = rng.int(2, 4);
  const q2 = rng.int(2, 3);
  const q3 = rng.int(1, 2);
  const s1 = toLaari(i1.priceMvr) * q1;
  const s2 = toLaari(i2.priceMvr) * q2;
  const s3 = toLaari(i3.priceMvr) * q3;
  const totalLaari = s1 + s2 + s3;
  const budgetMvr = Math.ceil(totalLaari / 10000) * 100 + 50;
  const budgetLaari = budgetMvr * 100;
  const remLaari = budgetLaari - totalLaari;
  const extraItem = picked[3];
  const canBuyExtra = remLaari >= toLaari(extraItem.priceMvr);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `${student} manages a ${formatMvrFromLaari(budgetLaari)} school-trip budget in ${islA.display} and buys: ${q1} × ${i1.name} (${formatMvr(i1.priceMvr)}), ${q2} × ${i2.name} (${formatMvr(i2.priceMvr)}), and ${q3} × ${i3.name} (${formatMvr(i3.priceMvr)}).\n(a) Choose a strategy and compute the exact total and remaining balance.\n(b) Verify your total using an alternative strategy (e.g., rounding estimate or adding in a different order).\n(c) Is the remaining balance enough to buy 1 ${extraItem.name} (${formatMvr(extraItem.priceMvr)})?`,
    answerLines: 4,
    answer: `Total = ${formatMvrFromLaari(totalLaari)}; Remaining = ${formatMvrFromLaari(remLaari)}; ${canBuyExtra ? `Yes, enough for 1 ${extraItem.name}.` : `No, short of ${formatMvr(extraItem.priceMvr)}.`}`,
    workingSteps: [
      `Subtotals: ${formatMvrFromLaari(s1)} + ${formatMvrFromLaari(s2)} + ${formatMvrFromLaari(s3)} = ${formatMvrFromLaari(totalLaari)}.`,
      `Remaining balance: ${formatMvrFromLaari(budgetLaari)} − ${formatMvrFromLaari(totalLaari)} = ${formatMvrFromLaari(remLaari)}.`,
      `Compare ${formatMvrFromLaari(remLaari)} with ${formatMvr(extraItem.priceMvr)}: ${canBuyExtra ? 'sufficient' : 'not sufficient'}.`,
    ],
    marks: 4,
  };
}

function buildChallengeFerryDelayTimeline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA, islB, islC] = nextThreeIslands(state);
  const schedH = rng.int(7, 10);
  const schedM = rng.pick([15, 30, 45]);
  const delay = rng.pick([15, 20, 25]);
  const leg1 = rng.pick([40, 45, 50]);
  const stop = rng.pick([10, 15, 20]);
  const leg2 = rng.pick([35, 40, 45]);
  const totalFromSched = delay + leg1 + stop + leg2;
  const actualDep = addMinutes(schedH, schedM, delay);
  const arriveB = addMinutes(schedH, schedM, delay + leg1);
  const departB = addMinutes(schedH, schedM, delay + leg1 + stop);
  const arriveC = addMinutes(schedH, schedM, totalFromSched);
  const schedLabel = formatTime24(schedH, schedM);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A ferry scheduled to leave ${islA.display} at ${schedLabel} is delayed by ${delay} min. It then sails ${leg1} min to ${islB.display}, stops ${stop} min, and sails ${leg2} min to ${islC.display}.\n(a) State your strategy for handling the delay and stopover.\n(b) Find the actual departure time, total time elapsed since ${schedLabel}, and final arrival time at ${islC.display}.\n(c) Check reasonableness by adding all minutes first and verifying against the timeline.`,
    visual: {
      type: 'timeline',
      points: [
        { label: schedLabel },
        { label: actualDep.label, hiddenInQuestion: true },
        { label: arriveB.label, hiddenInQuestion: true },
        { label: arriveC.label, hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${delay} min delay` },
        { fromIndex: 1, toIndex: 2, label: `+${leg1} min` },
        { fromIndex: 2, toIndex: 3, label: `+${stop + leg2} min` },
      ],
      alt: `Delayed ferry timeline starting at scheduled ${schedLabel}.`,
    },
    answerLines: 4,
    answer: `Actual departure = ${actualDep.label}; Total elapsed = ${formatDuration(totalFromSched)}; Arrival at ${islC.display} = ${arriveC.label}.`,
    workingSteps: [
      `Actual departure = ${schedLabel} + ${delay} min = ${actualDep.label}.`,
      `Total elapsed minutes = ${delay} + ${leg1} + ${stop} + ${leg2} = ${totalFromSched} min (${formatDuration(totalFromSched)}).`,
      `Timeline: ${actualDep.label} + ${leg1} min = ${arriveB.label} → + ${stop} min = ${departB.label} → + ${leg2} min = ${arriveC.label}.`,
    ],
    marks: 4,
  };
}

function buildChallengeGardenFenceAndTurf(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const length = rng.int(10, 16);
  const width = rng.int(5, 9);
  const perimeter = 2 * (length + width);
  const area = length * width;
  const fenceRate = rng.pick([20, 25, 30]);
  const turfRate = rng.pick([35, 40, 50]);
  const fenceCost = perimeter * fenceRate;
  const turfCost = area * turfRate;
  const totalCost = fenceCost + turfCost;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A school in ${islA.display} upgrades a rectangular courtyard (${length} m by ${width} m, shown below). Perimeter fencing costs MVR ${fenceRate} per m, and grass turf costs MVR ${turfRate} per m².\n(a) State a clear multi-step strategy.\n(b) Calculate the fencing cost, the turf cost, and the combined total cost.\n(c) Check your total using rounding estimation to show it is reasonable.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} m`,
        right: `${width} m`,
        bottom: `${length} m`,
        left: `${width} m`,
      },
      alt: `Rectangular courtyard ${length} m by ${width} m.`,
    },
    answerLines: 4,
    answer: `Fence = MVR ${fenceCost}.00 (${perimeter} m), Turf = MVR ${turfCost}.00 (${area} m²), Combined total = MVR ${totalCost}.00.`,
    workingSteps: [
      `Perimeter = 2 × (${length} + ${width}) = ${perimeter} m → Fence cost = ${perimeter} × ${fenceRate} = MVR ${fenceCost}.00.`,
      `Area = ${length} × ${width} = ${area} m² → Turf cost = ${area} × ${turfRate} = MVR ${turfCost}.00.`,
      `Combined total = MVR ${fenceCost} + MVR ${turfCost} = MVR ${totalCost}.00.`,
    ],
    marks: 4,
  };
}

function buildChallengeSamePerimeterCompare(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA] = nextTwoIslands(state);
  const halfP = rng.pick([14, 16, 18, 20]);
  const perimeter = halfP * 2;
  const w1 = rng.int(2, 4);
  const l1 = halfP - w1;
  const w2 = Math.floor(halfP / 2) - 1;
  const l2 = halfP - w2;
  const area1 = l1 * w1;
  const area2 = l2 * w2;
  const diff = area2 - area1;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `Students in ${islA.display} have ${perimeter} m of fencing to enclose a rectangular herb garden. Plan A is ${l1} m × ${w1} m, and Plan B is ${l2} m × ${w2} m (Plan B shown below).\n(a) State your strategy to compare both plans.\n(b) Verify that both plans use exactly ${perimeter} m of fencing, then find which plan gives the larger planting area and by how many m².\n(c) Explain why it is reasonable that the more "square-like" rectangle has the larger area.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${l2} m`,
        right: `${w2} m`,
        bottom: `${l2} m`,
        left: `${w2} m`,
      },
      alt: `Plan B rectangular garden measuring ${l2} m by ${w2} m.`,
    },
    answerLines: 4,
    answer: `Both have perimeter ${perimeter} m. Plan B (${area2} m²) is larger than Plan A (${area1} m²) by ${diff} m².`,
    workingSteps: [
      `Check perimeters: Plan A = 2 × (${l1} + ${w1}) = ${perimeter} m; Plan B = 2 × (${l2} + ${w2}) = ${perimeter} m.`,
      `Compare areas: Plan A = ${l1} × ${w1} = ${area1} m²; Plan B = ${l2} × ${w2} = ${area2} m².`,
      `Difference = ${area2} − ${area1} = ${diff} m² in favour of Plan B.`,
    ],
    marks: 4,
  };
}

function buildChallengeBundleDiscountBudget(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const picked = rng.shuffle(DECIMAL_ITEMS);
  const item1 = picked[0];
  const item2 = picked[1];
  const qty = rng.int(3, 5);
  const setLaari = toLaari(item1.priceMvr) + toLaari(item2.priceMvr);
  const regularTotal = setLaari * qty;
  const discountMvr = rng.pick([10, 15, 20, 25]);
  const discountLaari = discountMvr * 100;
  const finalLaari = regularTotal - discountLaari;
  const paidMvr = Math.ceil(finalLaari / 10000) * 100;
  const paidLaari = paidMvr * 100;
  const changeLaari = paidLaari - finalLaari;

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `${student}'s class buys ${qty} study packs, each containing 1 ${item1.name} (${formatMvr(item1.priceMvr)}) and 1 ${item2.name} (${formatMvr(item2.priceMvr)}). The island bookshop gives a school discount of MVR ${discountMvr}.00 off the total bill.\n(a) Choose a strategy and compute the discounted total.\n(b) If the teacher pays ${formatMvrFromLaari(paidLaari)}, how much change should be returned?\n(c) Check your calculation using reverse addition to verify it is reasonable.`,
    answerLines: 4,
    answer: `Regular total = ${formatMvrFromLaari(regularTotal)}; Discounted total = ${formatMvrFromLaari(finalLaari)}; Change = ${formatMvrFromLaari(changeLaari)}.`,
    workingSteps: [
      `One pack = ${formatMvr(item1.priceMvr)} + ${formatMvr(item2.priceMvr)} = ${formatMvrFromLaari(setLaari)}.`,
      `${qty} packs = ${qty} × ${formatMvrFromLaari(setLaari)} = ${formatMvrFromLaari(regularTotal)}.`,
      `After MVR ${discountMvr}.00 discount: ${formatMvrFromLaari(regularTotal)} − MVR ${discountMvr}.00 = ${formatMvrFromLaari(finalLaari)}.`,
      `Change from ${formatMvrFromLaari(paidLaari)} = ${formatMvrFromLaari(changeLaari)} (check: ${formatMvrFromLaari(finalLaari)} + ${formatMvrFromLaari(changeLaari)} = ${formatMvrFromLaari(paidLaari)}).`,
    ],
    marks: 4,
  };
}

function buildChallengeFerryBackwardPlan(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [islA, islB] = nextTwoIslands(state);
  const targetH = rng.int(10, 14);
  const targetM = rng.pick([0, 15, 30, 45]);
  const checkin = rng.pick([10, 15, 20]);
  const ferry = rng.pick([35, 45, 50]);
  const walk = rng.pick([10, 15, 20]);
  const totalMin = checkin + ferry + walk;
  const targetLabel = formatTime24(targetH, targetM);
  const start = addMinutes(targetH, targetM, -totalMin);
  const board = addMinutes(start.hour24, start.minute, checkin);
  const jettyB = addMinutes(board.hour24, board.minute, ferry);

  return {
    id: `mps402-q${qNum}`,
    number: qNum,
    prompt: `A school quiz team from ${islA.display} must arrive at ${islB.display} school by ${targetLabel}. Boarding check-in takes ${checkin} min, the ferry takes ${ferry} min, and walking from ${islB.display} jetty takes ${walk} min.\n(a) State a strategy (such as working backwards on the timeline).\n(b) What is the latest time the team must arrive at ${islA.display} jetty?\n(c) Check your answer by working forwards from your start time to confirm it lands on ${targetLabel}.`,
    visual: {
      type: 'timeline',
      points: [
        { label: start.label, hiddenInQuestion: true },
        { label: board.label, hiddenInQuestion: true },
        { label: jettyB.label },
        { label: targetLabel },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${checkin} min` },
        { fromIndex: 1, toIndex: 2, label: `+${ferry} min` },
        { fromIndex: 2, toIndex: 3, label: `+${walk} min` },
      ],
      alt: `Backward-planning ferry timeline ending at ${targetLabel} with durations ${checkin} min, ${ferry} min, and ${walk} min.`,
    },
    answerLines: 4,
    answer: `Latest arrival at ${islA.display} jetty = ${start.label} (total lead time ${formatDuration(totalMin)}).`,
    workingSteps: [
      `Total lead time = ${checkin} + ${ferry} + ${walk} = ${totalMin} min (${formatDuration(totalMin)}).`,
      `Work backwards from ${targetLabel}: −${walk} min → ${jettyB.label}; −${ferry} min → ${board.label}; −${checkin} min → ${start.label}.`,
      `Forward check: ${start.label} + ${formatDuration(totalMin)} = ${targetLabel}.`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportMvrBudget,
    buildSupportFerryTimeline,
    buildSupportGardenPerimeter,
    buildSupportClassroomArea,
    buildSupportTripSnacksBudget,
    buildSupportFerryDeadline,
  ],
  core: [
    buildCoreSchoolTripBudget,
    buildCoreFerryStopoverTimeline,
    buildCoreGardenFenceAndSoil,
    buildCoreGroupTripCost,
    buildCoreClassroomCarpetBudget,
    buildCoreReturnFerryTimeline,
  ],
  challenge: [
    buildChallengeThreeItemTripBudget,
    buildChallengeFerryDelayTimeline,
    buildChallengeGardenFenceAndTurf,
    buildChallengeSamePerimeterCompare,
    buildChallengeBundleDiscountBudget,
    buildChallengeFerryBackwardPlan,
  ],
};

export const mps402Generator: GeneratorModule = {
  outcomeCode: 'MPS402',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createGenerationState(rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let item = builder(i + 1, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 8) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      if (state.usedPrompts.has(item.prompt)) {
        item = {
          ...item,
          prompt: `Scenario ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Follow the 4 problem-solving steps for each question: (1) Understand, (2) Choose a strategy, (3) Solve step by step, and (4) Check if your answer is reasonable.',
      core:
        'Select a suitable strategy or visual tool (timeline, area/perimeter model, or rounding estimate), compute accurately, and justify why your result is reasonable.',
      challenge:
        'Solve each multi-step Maldivian planning task, verify your solution using an alternative strategy or estimate, and state a clear conclusion.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How did choosing a visual tool (timeline, rectangle diagram, or part-whole bond) help you plan your steps?',
        'Why is it important to check whether an MVR budget total or ferry arrival time is reasonable before finishing?',
        'Which problem today could you solve in two different ways? Which way was more efficient?',
      ],
    };
  },
};
