import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  type MaldivianIsland,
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
import { buildValidatedPieDataset } from './CDH631';

/**
 * MPS602 (Grade 6, NIE p. 52 — Problem Solving & Application):
 * "Analyse, plan, carry out the plan and reflect on the process in problem
 * solving situations."
 *
 * Multi-step real-life Maldivian scenarios combining Grade 6 strands:
 * 1. MVR Discounts + 8% GST / School Trip Budgets (`double-number-line` percent-bar)
 * 2. Prism Volume + Water Displacement / Capacity (`prism-3d` & `displacement-cylinder`)
 * 3. Ferry / Domestic Flight Timetable Durations + Group Ticket Cost (`timeline`)
 * 4. Ratio Sharing & Scaling in Island Conservation / Recipes (`double-number-line` ratio)
 * 5. Pie-Chart School Budget Allocation (`pie-chart` with exact 360° whole-number angles)
 *
 * Every question explicitly checks reasonableness and asks for a justified conclusion.
 */

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatMvr(n: number): string {
  const val = round2(n);
  return Number.isInteger(val)
    ? `MVR ${val.toLocaleString('en-US')}`
    : `MVR ${val.toFixed(2)}`;
}

export function format24h(totalMinutes: number): string {
  const mins = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
}

function createState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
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

/* -------------------------------------------------------------------------- */
/*              SCENARIO 1: MVR Discount + GST & Budget Check                 */
/* -------------------------------------------------------------------------- */

function buildMvrDiscountGstBudget(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const island = nextIsland(state);

  // Prices chosen as multiples of 50/100 so discount & 8% GST are exact decimals with zero float drift
  const presets =
    tier === 'support'
      ? [
          { item: 'science microscope', base: 400, discPct: 20, gstPct: 0, budget: 350 },
          { item: 'classroom globe set', base: 300, discPct: 10, gstPct: 0, budget: 300 },
          { item: 'sports equipment pack', base: 500, discPct: 25, gstPct: 0, budget: 400 },
          { item: 'reef snorkel kit', base: 600, discPct: 20, gstPct: 0, budget: 500 },
        ]
      : tier === 'core'
        ? [
            { item: 'solar study lamp bundle', base: 500, discPct: 20, gstPct: 8, budget: 450 },
            { item: 'school robotics kit', base: 1000, discPct: 15, gstPct: 8, budget: 900 },
            { item: 'water-testing lab set', base: 800, discPct: 25, gstPct: 8, budget: 700 },
            { item: 'maths geometry cabinet', base: 750, discPct: 20, gstPct: 8, budget: 640 },
          ]
        : [
            { item: 'weather station sensor', base: 1250, discPct: 20, gstPct: 8, budget: 1050 },
            { item: 'coral nursery starter kit', base: 1500, discPct: 10, gstPct: 8, budget: 1500 },
            { item: 'digital projector screen', base: 2000, discPct: 15, gstPct: 8, budget: 1800 },
            { item: 'library e-reader pack', base: 2500, discPct: 20, gstPct: 8, budget: 2200 },
          ];

  const p = rng.pick(presets);
  const discount = round2((p.base * p.discPct) / 100);
  const afterDisc = round2(p.base - discount);
  const gst = round2((afterDisc * p.gstPct) / 100);
  const finalTotal = round2(afterDisc + gst);
  const diff = round2(Math.abs(p.budget - finalTotal));
  const enough = p.budget >= finalTotal;
  const keepPct = 100 - p.discPct;

  const prompt =
    p.gstPct === 0
      ? `A school club in ${island.display} wants to buy a ${p.item} priced at ${formatMvr(p.base)} with a ${p.discPct}% school discount, using a budget of ${formatMvr(p.budget)}. (a) Calculate the discount amount and the final sale price. (b) ${student} estimates the sale price will be MORE than ${formatMvr(p.base)} — explain why that is unreasonable, and conclude whether the ${formatMvr(p.budget)} budget is enough (state the exact remaining amount).`
      : `A school club in ${island.display} plans to buy a ${p.item} originally priced at ${formatMvr(p.base)}. The shop gives a ${p.discPct}% educational discount first, and then adds ${p.gstPct}% Maldives GST to the discounted price. The club has ${formatMvr(p.budget)}. (a) Calculate the discounted price before GST. (b) Add ${p.gstPct}% GST to find the exact final bill. (c) Check reasonableness (should the final bill be less than ${formatMvr(p.base)}?) and conclude whether ${formatMvr(p.budget)} is enough, stating the exact change or shortfall.`;

  const answer =
    p.gstPct === 0
      ? `(a) Discount = ${formatMvr(discount)}, Sale price = ${formatMvr(finalTotal)}; (b) A discount must reduce the price below ${formatMvr(p.base)}. Budget is enough with ${formatMvr(diff)} left over.`
      : `(a) Discounted price = ${formatMvr(afterDisc)} (discount ${formatMvr(discount)}); (b) GST = ${formatMvr(gst)}, Final bill = ${formatMvr(finalTotal)}; (c) Reasonable (${p.discPct}% off > ${p.gstPct}% added, so final bill < ${formatMvr(p.base)}); budget is ${enough ? `enough with ${formatMvr(diff)} left` : `short by ${formatMvr(diff)}`}.`;

  return {
    signature: `mvr-gst:${p.base}:${p.discPct}:${p.gstPct}`,
    question: {
      id: `mps602-q${qNum}`,
      number: qNum,
      prompt,
      visual: {
        type: 'double-number-line',
        variant: 'percent-bar',
        topLabel: 'After discount',
        bottomLabel: `Original = ${formatMvr(p.base)}`,
        shadedPercent: keepPct,
        bracketLabel: formatMvr(afterDisc),
        bracketHiddenInQuestion: true,
        ticks: [
          { topValue: '0%', bottomValue: '0' },
          { topValue: '25%', bottomValue: String(p.base * 0.25) },
          { topValue: '50%', bottomValue: String(p.base * 0.5) },
          { topValue: '75%', bottomValue: String(p.base * 0.75) },
          { topValue: '100%', bottomValue: String(p.base) },
        ],
        alt: `Percent bar for ${keepPct}% of ${formatMvr(p.base)} after a ${p.discPct}% discount.`,
      },
      answerLines: 4,
      answer,
      workingSteps: [
        `Discount = ${p.discPct}% of ${formatMvr(p.base)} = ${formatMvr(discount)}; Discounted price = ${formatMvr(p.base)} − ${formatMvr(discount)} = ${formatMvr(afterDisc)}.`,
        ...(p.gstPct > 0
          ? [`GST (${p.gstPct}% of ${formatMvr(afterDisc)}) = ${formatMvr(gst)}; Final bill = ${formatMvr(afterDisc)} + ${formatMvr(gst)} = ${formatMvr(finalTotal)}.`]
          : []),
        `Reasonableness & conclusion: Final bill (${formatMvr(finalTotal)}) < original price (${formatMvr(p.base)}); ${enough ? `within budget by ${formatMvr(diff)}` : `over budget by ${formatMvr(diff)}`}.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*          SCENARIO 2: Prism Volume + Water Displacement / Capacity          */
/* -------------------------------------------------------------------------- */

function buildPrismAndDisplacement(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);

  if (tier === 'support') {
    const configs = [
      { maxMl: 500, stepMl: 100, beforeMl: 250, afterMl: 370, kind: 'coral' as const, count: 3 },
      { maxMl: 500, stepMl: 100, beforeMl: 200, afterMl: 340, kind: 'stone' as const, count: 4 },
      { maxMl: 400, stepMl: 50, beforeMl: 150, afterMl: 240, kind: 'shell' as const, count: 5 },
      { maxMl: 500, stepMl: 100, beforeMl: 300, afterMl: 425, kind: 'coral' as const, count: 2 },
    ] as const;
    const c = rng.pick(configs);
    const volOne = c.afterMl - c.beforeMl;
    const totalVol = volOne * c.count;
    const containerMl = 1000;
    const waterFill = 600;
    const fits = waterFill + totalVol <= containerMl;

    return {
      signature: `disp-sup:${c.beforeMl}:${c.afterMl}:${c.count}`,
      question: {
        id: `mps602-q${qNum}`,
        number: qNum,
        prompt: `In a marine science lab in ${island.display}, ${student} measures the volume of one reef ${c.kind} sample using the displacement cylinder below (1 mL = 1 cm³). (a) Find the volume of one ${c.kind} sample in cm³. (b) If ${student} places ${c.count} identical samples into a 1,000 mL tank that already holds ${waterFill} mL of seawater, calculate the new water level and conclude whether the tank will overflow.`,
        visual: {
          type: 'displacement-cylinder',
          maxMl: c.maxMl,
          stepMl: c.stepMl,
          beforeMl: c.beforeMl,
          afterMl: c.afterMl,
          objectKind: c.kind,
          alt: `Displacement cylinder showing water rising from ${c.beforeMl} mL to ${c.afterMl} mL when a ${c.kind} is submerged.`,
        },
        answerLines: 4,
        answer: `(a) ${volOne} cm³ (${c.afterMl} − ${c.beforeMl}); (b) ${c.count} samples = ${totalVol} cm³ → new level = ${waterFill + totalVol} mL; the tank will ${fits ? `NOT overflow (${1000 - (waterFill + totalVol)} mL spare)` : `OVERFLOW by ${waterFill + totalVol - 1000} mL`}.`,
        workingSteps: [
          `Volume of 1 sample = ${c.afterMl} mL − ${c.beforeMl} mL = ${volOne} mL = ${volOne} cm³.`,
          `Volume of ${c.count} samples = ${c.count} × ${volOne} = ${totalVol} cm³ (= ${totalVol} mL).`,
          `New water level = ${waterFill} + ${totalVol} = ${waterFill + totalVol} mL vs 1,000 mL capacity → ${fits ? 'does not overflow' : 'overflows'}.`,
        ],
        marks: 4,
      },
    };
  }

  // Core & Challenge: Triangular prism aquarium / rainwater trough + displacement or litres
  const specs =
    tier === 'core'
      ? [
          { b: 20, h: 15, l: 40, rockCm3: 800, rockLabel: 'coral rocks' }, // V = 6000 cm3 = 6 L
          { b: 30, h: 20, l: 40, rockCm3: 1500, rockLabel: 'reef stones' }, // V = 12000 cm3 = 12 L
          { b: 25, h: 16, l: 50, rockCm3: 1200, rockLabel: 'shells and rocks' }, // V = 10000 cm3 = 10 L
        ]
      : [
          { b: 40, h: 25, l: 60, rockCm3: 4500, rockLabel: 'coral nursery blocks' }, // V = 30000 cm3 = 30 L
          { b: 30, h: 24, l: 50, rockCm3: 3600, rockLabel: 'reef habitat tiles' }, // V = 18000 cm3 = 18 L
          { b: 50, h: 20, l: 48, rockCm3: 4000, rockLabel: 'limestone anchors' }, // V = 24000 cm3 = 24 L
        ];

  const s = rng.pick(specs);
  const baseArea = (s.b * s.h) / 2;
  const volCm3 = baseArea * s.l;
  const volLitres = volCm3 / 1000;
  const remainingCm3 = volCm3 - s.rockCm3;
  const remainingLitres = round2(remainingCm3 / 1000);
  const wrongCuboid = s.b * s.h * s.l;

  return {
    signature: `prism-vol:${s.b}:${s.h}:${s.l}`,
    question: {
      id: `mps602-q${qNum}`,
      number: qNum,
      prompt: `A marine biology class in ${island.display} builds a triangular-prism seawater tank (base = ${s.b} cm, triangle height = ${s.h} cm, length = ${s.l} cm, shown below). (a) Calculate the total volume of the tank in cm³ and its capacity in litres (1,000 cm³ = 1 L). (b) When ${s.rockCm3.toLocaleString('en-US')} cm³ of ${s.rockLabel} are placed inside, how many litres of seawater can still fit? (c) ${student} claimed the empty tank holds ${wrongCuboid / 1000} litres — spot why ${student}'s estimate is unreasonable.`,
      visual: {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: `${s.b} cm`,
        heightLabel: `${s.h} cm`,
        lengthLabel: `${s.l} cm`,
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: `${volCm3.toLocaleString('en-US')} cm³`,
        alt: `Triangular prism tank with base ${s.b} cm, height ${s.h} cm, and length ${s.l} cm.`,
      },
      answerLines: 4,
      answer: `(a) Volume = ${volCm3.toLocaleString('en-US')} cm³ = ${volLitres} L; (b) Remaining seawater capacity = ${remainingLitres} L (${remainingCm3.toLocaleString('en-US')} cm³); (c) ${student} forgot to divide the triangular base area by 2, calculating a cuboid (${wrongCuboid / 1000} L) instead of a triangular prism (${volLitres} L).`,
      workingSteps: [
        `Triangular base area = 1/2 × ${s.b} × ${s.h} = ${baseArea} cm².`,
        `Total volume = ${baseArea} × ${s.l} = ${volCm3.toLocaleString('en-US')} cm³ = ${volLitres} L.`,
        `After placing ${s.rockCm3.toLocaleString('en-US')} cm³ (${s.rockCm3 / 1000} L) of ${s.rockLabel}: ${volLitres} − ${s.rockCm3 / 1000} = ${remainingLitres} L.`,
        `Reasonableness: A triangular prism holds half the volume of a ${s.b}×${s.h}×${s.l} cuboid (${wrongCuboid / 1000} L).`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*          SCENARIO 3: Ferry / Flight Timetable Durations + Cost             */
/* -------------------------------------------------------------------------- */

function buildFerryTimetableProblem(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const isl1 = nextIsland(state);
  const isl2 = nextIsland(state);

  const journeys =
    tier === 'support'
      ? [
          { startMin: 8 * 60 + 15, leg1: 45, wait: 20, leg2: 50, adultPrice: 120, childPrice: 60, adults: 2, children: 2 },
          { startMin: 7 * 60 + 30, leg1: 55, wait: 15, leg2: 40, adultPrice: 150, childPrice: 75, adults: 1, children: 3 },
          { startMin: 9 * 60 + 10, leg1: 50, wait: 25, leg2: 35, adultPrice: 100, childPrice: 50, adults: 2, children: 3 },
        ]
      : tier === 'core'
        ? [
            { startMin: 6 * 60 + 45, leg1: 75, wait: 35, leg2: 65, adultPrice: 185, childPrice: 95, adults: 2, children: 4 },
            { startMin: 7 * 60 + 50, leg1: 85, wait: 25, leg2: 55, adultPrice: 220, childPrice: 110, adults: 3, children: 2 },
            { startMin: 13 * 60 + 40, leg1: 65, wait: 40, leg2: 75, adultPrice: 160, childPrice: 80, adults: 2, children: 5 },
          ]
        : [
            { startMin: 14 * 60 + 35, leg1: 95, wait: 45, leg2: 80, adultPrice: 340, childPrice: 175, adults: 2, children: 6 },
            { startMin: 15 * 60 + 45, leg1: 105, wait: 35, leg2: 75, adultPrice: 290, childPrice: 145, adults: 3, children: 4 },
            { startMin: 8 * 60 + 50, leg1: 85, wait: 50, leg2: 95, adultPrice: 320, childPrice: 160, adults: 2, children: 5 },
          ];

  const j = rng.pick(journeys);
  const t1 = j.startMin + j.leg1;
  const t2 = t1 + j.wait;
  const t3 = t2 + j.leg2;
  const totalDur = j.leg1 + j.wait + j.leg2;
  const totalCost = j.adults * j.adultPrice + j.children * j.childPrice;
  const deadlineMin = t3 + (tier === 'challenge' ? -15 : 20);
  const onTime = t3 <= deadlineMin;

  return {
    signature: `ferry:${j.startMin}:${j.leg1}:${j.wait}:${j.leg2}`,
    question: {
      id: `mps602-q${qNum}`,
      number: qNum,
      prompt: `A school group (${j.adults} teachers and ${j.children} students) departs ${isl1.display} at ${format24h(j.startMin)} for ${isl2.display}. Leg 1 speedboat takes ${formatDuration(j.leg1)}, followed by a ${j.wait}-minute harbour transfer wait, and Leg 2 ferry takes ${formatDuration(j.leg2)}. Tickets cost ${formatMvr(j.adultPrice)} per teacher and ${formatMvr(j.childPrice)} per student. (a) Find the exact arrival time in 24-hour format and total journey duration. (b) Calculate the total ticket cost for the group. (c) Their workshop starts at ${format24h(deadlineMin)}. Conclude whether they arrive on time, and explain why ${student}'s claim of "200 minutes = 2 hours" is unreasonable.`,
      visual: {
        type: 'timeline',
        points: [
          { label: format24h(j.startMin) },
          { label: format24h(t1), hiddenInQuestion: tier === 'challenge' },
          { label: format24h(t2), hiddenInQuestion: tier !== 'support' },
          { label: format24h(t3), hiddenInQuestion: true },
        ],
        jumps: [
          { fromIndex: 0, toIndex: 1, label: `+${formatDuration(j.leg1)}` },
          { fromIndex: 1, toIndex: 2, label: `+${j.wait} min` },
          { fromIndex: 2, toIndex: 3, label: `+${formatDuration(j.leg2)}` },
        ],
        alt: `Timeline starting at ${format24h(j.startMin)} with jumps of ${formatDuration(j.leg1)}, ${j.wait} min, and ${formatDuration(j.leg2)}.`,
      },
      answerLines: 4,
      answer: `(a) Arrival = ${format24h(t3)}, Total duration = ${formatDuration(totalDur)} (${totalDur} min); (b) Total cost = ${formatMvr(totalCost)}; (c) They arrive ${onTime ? `on time (${deadlineMin - t3} min early)` : `${t3 - deadlineMin} min LATE`}. 200 minutes is 3 h 20 min, not 2 hours, because 1 hour = 60 minutes (not 100 minutes).`,
      workingSteps: [
        `Leg 1 arrives: ${format24h(j.startMin)} + ${formatDuration(j.leg1)} = ${format24h(t1)}; after ${j.wait} min wait → ${format24h(t2)}; Leg 2 arrives → ${format24h(t3)}.`,
        `Total duration = ${j.leg1} + ${j.wait} + ${j.leg2} = ${totalDur} min = ${formatDuration(totalDur)}.`,
        `Ticket cost = (${j.adults} × ${j.adultPrice}) + (${j.children} × ${j.childPrice}) = ${j.adults * j.adultPrice} + ${j.children * j.childPrice} = ${formatMvr(totalCost)}.`,
        `Compare ${format24h(t3)} vs ${format24h(deadlineMin)} → ${onTime ? 'on time' : 'late'}. Remember 60 min = 1 hour.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                  SCENARIO 4: Ratio Sharing in Island Grants                */
/* -------------------------------------------------------------------------- */

function buildRatioSharingApplication(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);

  const cases =
    tier === 'support'
      ? [
          { a: 2, b: 3, unitMvr: 200, labelA: 'Coral Nursery', labelB: 'Beach Bins' },
          { a: 3, b: 5, unitMvr: 150, labelA: 'Solar Lights', labelB: 'Rain Tank' },
          { a: 4, b: 1, unitMvr: 250, labelA: 'Library Books', labelB: 'Art Supplies' },
        ]
      : tier === 'core'
        ? [
            { a: 3, b: 4, unitMvr: 350, labelA: 'Reef Coral Frames', labelB: 'Mangrove Saplings' },
            { a: 5, b: 3, unitMvr: 400, labelA: 'Solar Panels', labelB: 'Water Filters' },
            { a: 2, b: 7, unitMvr: 300, labelA: 'Compost Bins', labelB: 'Recycling Station' },
          ]
        : [
            { a: 4, b: 5, unitMvr: 650, labelA: 'Marine Lab', labelB: 'Solar Micro-Grid' },
            { a: 5, b: 7, unitMvr: 450, labelA: 'Desalination Filter', labelB: 'School Garden' },
            { a: 3, b: 8, unitMvr: 500, labelA: 'Bike Racks', labelB: 'Shaded Walkway' },
          ];

  const c = rng.pick(cases);
  const parts = c.a + c.b;
  const totalGrant = parts * c.unitMvr;
  const shareA = c.a * c.unitMvr;
  const shareB = c.b * c.unitMvr;
  const diff = Math.abs(shareA - shareB);
  const targetA = shareA + (tier === 'challenge' ? 300 : -150);
  const enoughA = shareA >= targetA;

  return {
    signature: `ratio-grant:${c.a}:${c.b}:${c.unitMvr}`,
    question: {
      id: `mps602-q${qNum}`,
      number: qNum,
      prompt: `An island council in ${island.display} awards a ${formatMvr(totalGrant)} green grant to be shared between "${c.labelA}" and "${c.labelB}" in the ratio ${c.a}:${c.b}. (a) Calculate the exact MVR share for each project and the difference between them. (b) Check reasonableness by verifying your shares add up to ${formatMvr(totalGrant)} and match ${c.a}:${c.b}. (c) If "${c.labelA}" quotes a cost of ${formatMvr(targetA)}, conclude whether its share covers the quote (and explain why ${student}'s guess of splitting ${formatMvr(totalGrant)} equally is wrong).`,
      visual: {
        type: 'double-number-line',
        variant: 'ratio',
        topLabel: c.labelA,
        bottomLabel: c.labelB,
        ticks: [0, 1, 2, 3].map((step) => ({
          topValue: String(step * c.a),
          bottomValue: String(step * c.b),
          highlight: step === 1,
        })),
        alt: `Ratio double number line showing ${c.a}:${c.b} for ${c.labelA} to ${c.labelB}.`,
      },
      answerLines: 4,
      answer: `(a) ${c.labelA} = ${formatMvr(shareA)}, ${c.labelB} = ${formatMvr(shareB)}, Difference = ${formatMvr(diff)}; (b) Check: ${formatMvr(shareA)} + ${formatMvr(shareB)} = ${formatMvr(totalGrant)} ✓; (c) ${enoughA ? `Covers the quote with ${formatMvr(shareA - targetA)} remaining` : `Short by ${formatMvr(targetA - shareA)}`}; an equal 50/50 split would be 1:1, not ${c.a}:${c.b}.`,
      workingSteps: [
        `Total parts = ${c.a} + ${c.b} = ${parts} parts; 1 part = ${totalGrant} ÷ ${parts} = ${formatMvr(c.unitMvr)}.`,
        `${c.labelA} = ${c.a} × ${c.unitMvr} = ${formatMvr(shareA)}; ${c.labelB} = ${c.b} × ${c.unitMvr} = ${formatMvr(shareB)}.`,
        `Difference = |${shareA} − ${shareB}| = ${formatMvr(diff)}. Sum check: ${shareA} + ${shareB} = ${totalGrant} ✓.`,
        `Compare ${formatMvr(shareA)} vs ${formatMvr(targetA)} → ${enoughA ? 'sufficient' : 'insufficient'}.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*              SCENARIO 5: Pie Chart School Budget Allocation                */
/* -------------------------------------------------------------------------- */

function buildPieChartBudgetApplication(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);

  // Clean totals dividing 360 AND giving exact whole percentages & exact MVR sums
  const configs: readonly {
    totalParts: number;
    counts: readonly [number, number, number, number];
    mvrPerUnit: number;
  }[] =
    tier === 'support'
      ? [
          { totalParts: 20, counts: [10, 5, 3, 2] as const, mvrPerUnit: 50 }, // total MVR 1,000
          { totalParts: 40, counts: [20, 10, 6, 4] as const, mvrPerUnit: 50 }, // total MVR 2,000
        ]
      : tier === 'core'
        ? [
            { totalParts: 40, counts: [16, 10, 8, 6] as const, mvrPerUnit: 100 }, // total MVR 4,000
            { totalParts: 60, counts: [24, 15, 12, 9] as const, mvrPerUnit: 50 }, // total MVR 3,000
          ]
        : [
            { totalParts: 60, counts: [21, 18, 12, 9] as const, mvrPerUnit: 100 }, // total MVR 6,000
            { totalParts: 120, counts: [48, 30, 24, 18] as const, mvrPerUnit: 50 }, // total MVR 6,000
          ];

  const cfg = rng.pick(configs);
  const ds = buildValidatedPieDataset(
    [
      { label: 'Books', value: cfg.counts[0] },
      { label: 'Science', value: cfg.counts[1] },
      { label: 'Sports', value: cfg.counts[2] },
      { label: 'Eco Club', value: cfg.counts[3] },
    ],
    true,
  );
  const totalMvr = ds.total * cfg.mvrPerUnit;
  const mvrBySector = ds.sectors.map((s) => ({
    label: s.label,
    mvr: s.value * cfg.mvrPerUnit,
    pct: s.percent!,
    deg: s.degrees,
  }));
  const scienceCost = mvrBySector[1].mvr - (tier === 'challenge' ? -200 : 150);
  const fitsScience = mvrBySector[1].mvr >= scienceCost;

  return {
    signature: `pie-budget:${cfg.totalParts}:${cfg.mvrPerUnit}`,
    question: {
      id: `mps602-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} allocates its ${formatMvr(totalMvr)} annual student fund across 4 departments (each 1 unit in the pie chart below = ${formatMvr(cfg.mvrPerUnit)}). (a) Calculate the exact MVR budget AND percentage for Books and Science. (b) Science wants to order lab kits costing ${formatMvr(scienceCost)} — conclude whether Science has enough funds (state the surplus or shortfall). (c) ${student} checks the four sector angles and gets 390° — explain why 390° proves a calculation error.`,
      visual: {
        type: 'pie-chart',
        title: `School Fund (${formatMvr(totalMvr)})`,
        totalLabel: `Total = ${ds.total} units`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${formatMvr(totalMvr)} school fund split across Books, Science, Sports, and Eco Club.`,
      },
      answerLines: 4,
      answer: `(a) Books = ${formatMvr(mvrBySector[0].mvr)} (${mvrBySector[0].pct}%), Science = ${formatMvr(mvrBySector[1].mvr)} (${mvrBySector[1].pct}%); (b) Science ${fitsScience ? `has enough (${formatMvr(mvrBySector[1].mvr - scienceCost)} left)` : `is short by ${formatMvr(scienceCost - mvrBySector[1].mvr)}`}; (c) Pie chart central angles must sum to exactly 360°, so 390° is impossible (30° too high).`,
      workingSteps: [
        `Books: ${ds.sectors[0].value} × ${cfg.mvrPerUnit} = ${formatMvr(mvrBySector[0].mvr)} (${mvrBySector[0].pct}%, ${mvrBySector[0].deg}°).`,
        `Science: ${ds.sectors[1].value} × ${cfg.mvrPerUnit} = ${formatMvr(mvrBySector[1].mvr)} (${mvrBySector[1].pct}%, ${mvrBySector[1].deg}°).`,
        `Compare ${formatMvr(mvrBySector[1].mvr)} vs ${formatMvr(scienceCost)} → ${fitsScience ? 'enough' : 'shortfall'}.`,
        `Reasonableness check: a complete circle is always 360° (here ${mvrBySector.map((x) => `${x.deg}°`).join(' + ')} = 360°).`,
      ],
      marks: 4,
    },
  };
}

type QuestionBuilder = (
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
) => BuiltQuestion;

const BUILDERS: readonly QuestionBuilder[] = [
  buildMvrDiscountGstBudget,
  buildPrismAndDisplacement,
  buildFerryTimetableProblem,
  buildRatioSharingApplication,
  buildPieChartBudgetApplication,
  buildMvrDiscountGstBudget,
  buildFerryTimetableProblem,
  buildPrismAndDisplacement,
  buildRatioSharingApplication,
  buildPieChartBudgetApplication,
];

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Follow the 4-step plan: Understand → Plan → Solve with units (MVR, cm³, L, h/min) → Check reasonableness and write a clear conclusion.',
  core:
    'Solve each multi-step Maldivian problem clearly, combining percentages, ratios, volume, time, and data, and always justify whether results are reasonable.',
  challenge:
    'Analyse complex real-life island scenarios across multiple strands, verify every intermediate step, critique unreasonable estimates, and defend your conclusion.',
};

export const mps602Generator: GeneratorModule = {
  outcomeCode: 'MPS602',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const state = createState(rng);
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = BUILDERS[i % BUILDERS.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 25; attempt++) {
        const candidate = builder(i + 1, config.tier, state, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.question.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallback of BUILDERS) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallback(i + 1, config.tier, state, rng);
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
        const candidate = builder(i + 1, config.tier, state, rng);
        chosen = {
          signature: `${candidate.signature}#${i + 1}`,
          question: {
            ...candidate.question,
            prompt: `Problem ${i + 1}: ${candidate.question.prompt}`,
          },
        };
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
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'Before calculating an exact discount, GST bill, or volume, how does a quick mental estimate protect you from big mistakes?',
        'Why is checking units (cm³ vs litres, minutes vs hours, MVR vs %) essential in multi-step problems?',
        'Which problem-solving tool (bar model, timeline, table, or equation) helped you most today and why?',
      ],
    };
  },
};
