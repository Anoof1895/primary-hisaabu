import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX,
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

/**
 * CDH433 (Grade 4 — Chance and Handling Data — Handling Data (H)):
 * "Gathers and organizes data, displays data in line graphs and interprets the results
 *  and solves the related problems."
 *
 * Covers NIE indicators CDH433.a–d:
 * - Recognising line graphs represent continuous change over time
 * - NIE trend vocabulary: increase, decrease, remain stable, steep, gradual
 * - Official L. Gan monthly maximum temperature dataset (yMin: 30.4, yMax: 31.8, yStep: 0.2)
 * - Monsoon rainfall, island daytime temperature, rainwater tank, and seedling tracking
 * - Plotting time-series tables onto blank line graphs (blankPointsInQuestion: true)
 * - Environmental & community responsibility prompts (CDH433.d)
 */

interface LinePoint {
  label: string;
  value: number;
}

const LAAMU_GAN_POINTS: readonly LinePoint[] =
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months.map((m) => ({
    label: m.month,
    value: m.tempC,
  }));

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmt1(n: number): string {
  return round1(n).toFixed(1);
}

function lineStats(points: readonly LinePoint[]) {
  let maxPt = points[0];
  let minPt = points[0];
  let steepestRise = { from: points[0].label, to: points[1].label, delta: -Infinity };
  let steepestDrop = { from: points[0].label, to: points[1].label, delta: Infinity };
  const stableIntervals: string[] = [];

  for (const p of points) {
    if (p.value > maxPt.value) maxPt = p;
    if (p.value < minPt.value) minPt = p;
  }

  for (let i = 0; i < points.length - 1; i++) {
    const d = round1(points[i + 1].value - points[i].value);
    if (d > steepestRise.delta) {
      steepestRise = { from: points[i].label, to: points[i + 1].label, delta: d };
    }
    if (d < steepestDrop.delta) {
      steepestDrop = { from: points[i].label, to: points[i + 1].label, delta: d };
    }
    if (d === 0) {
      stableIntervals.push(`${points[i].label} to ${points[i + 1].label}`);
    }
  }

  const range = round1(maxPt.value - minPt.value);
  const netChange = round1(points[points.length - 1].value - points[0].value);
  return { maxPt, minPt, range, netChange, steepestRise, steepestDrop, stableIntervals };
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextStudent(s: GenerationState): string {
  const v = s.students[s.studentIdx % s.students.length];
  s.studentIdx += 1;
  return v;
}

function nextIsland(s: GenerationState): MaldivianIsland {
  const v = s.islands[s.islandIdx % s.islands.length];
  s.islandIdx += 1;
  return v;
}

/**
 * Generates a daytime temperature curve (08:00 to 18:00) with a guaranteed rise,
 * a stable peak, and a decrease so NIE trend words apply unambiguously.
 */
function makeDaytimeTempPoints(rng: Rng): LinePoint[] {
  const start = rng.int(27, 29);
  const rise1 = rng.int(2, 3);
  const rise2 = rng.int(1, 2);
  const peak = start + rise1 + rise2;
  const drop1 = rng.int(1, 2);
  const drop2 = rng.int(2, 3);
  return [
    { label: '08:00', value: start },
    { label: '10:00', value: start + rise1 },
    { label: '12:00', value: peak },
    { label: '14:00', value: peak },
    { label: '16:00', value: peak - drop1 },
    { label: '18:00', value: peak - drop1 - drop2 },
  ];
}

/**
 * Generates a 6-month Hulhangu monsoon rainfall dataset (mm, multiples of 20).
 */
function makeMonsoonRainfallPoints(rng: Rng): LinePoint[] {
  const may = rng.int(7, 10) * 20; // 140-200
  const jun = may + rng.int(2, 4) * 20;
  const jul = jun + rng.int(1, 3) * 20;
  const aug = jul; // remain stable
  const sep = aug - rng.int(1, 2) * 20;
  const oct = sep + rng.int(2, 3) * 20;
  return [
    { label: 'May', value: may },
    { label: 'Jun', value: jun },
    { label: 'Jul', value: jul },
    { label: 'Aug', value: aug },
    { label: 'Sep', value: sep },
    { label: 'Oct', value: oct },
  ];
}

/**
 * Generates a 6-week coconut seedling growth dataset (cm, strictly non-decreasing with a clear steepest jump).
 */
function makeSeedlingPoints(rng: Rng): LinePoint[] {
  const w1 = rng.int(4, 7) * 2; // 8-14
  const d1 = rng.int(2, 3) * 2; // 4-6
  const d2 = rng.int(4, 5) * 2; // 8-10 (steepest)
  const d3 = rng.int(1, 2) * 2; // 2-4 (gradual)
  const d4 = 0; // remain stable
  const d5 = rng.int(2, 3) * 2; // 4-6
  return [
    { label: 'Wk 1', value: w1 },
    { label: 'Wk 2', value: w1 + d1 },
    { label: 'Wk 3', value: w1 + d1 + d2 },
    { label: 'Wk 4', value: w1 + d1 + d2 + d3 },
    { label: 'Wk 5', value: w1 + d1 + d2 + d3 + d4 },
    { label: 'Wk 6', value: w1 + d1 + d2 + d3 + d4 + d5 },
  ];
}

/**
 * Generates a 6-day rainwater tank volume dataset (litres, multiples of 50).
 */
function makeWaterTankPoints(rng: Rng): LinePoint[] {
  const sun = rng.int(5, 7) * 50; // 250-350
  const mon = sun + rng.int(2, 4) * 50; // rain refill (steep increase)
  const tue = mon; // stable
  const wed = tue - rng.int(1, 2) * 50;
  const thu = wed - rng.int(1, 2) * 50;
  const fri = thu + rng.int(1, 2) * 50;
  return [
    { label: 'Sun', value: sun },
    { label: 'Mon', value: mon },
    { label: 'Tue', value: tue },
    { label: 'Wed', value: wed },
    { label: 'Thu', value: thu },
    { label: 'Fri', value: fri },
  ];
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportDaytimeTrends(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeDaytimeTempPoints(rng);
  const { maxPt, minPt, range } = lineStats(points);
  const yMin = Math.floor((minPt.value - 2) / 2) * 2;
  const yMax = Math.ceil((maxPt.value + 2) / 2) * 2;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} recorded the daytime air temperature in ${island.display} every two hours. Study the line graph below. (a) Between 08:00 and 12:00, does the temperature increase, decrease, or remain stable? (b) Between 12:00 and 14:00, what happens to the temperature? (c) What is the temperature range (highest − lowest)?`,
    visual: {
      type: 'line-graph',
      title: `Daytime Temp in ${island.name}`,
      yLabel: 'Temperature (°C)',
      yMin,
      yMax,
      yStep: 2,
      points,
      alt: `Line graph of daytime temperature in ${island.display}: ${points.map((p) => `${p.label} ${p.value}°C`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Increase; (b) Remains stable at ${points[2].value}°C; (c) ${range}°C (${maxPt.value}°C − ${minPt.value}°C)`,
    workingSteps: [
      `From 08:00 (${points[0].value}°C) to 12:00 (${points[2].value}°C), the line slopes upward → increase.`,
      `From 12:00 to 14:00, the line is flat at ${points[2].value}°C → remains stable.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range}°C.`,
    ],
    marks: 3,
  };
}

function buildSupportLaamuGanRead(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const points = LAAMU_GAN_POINTS.map((p) => ({ ...p }));
  const sampleMonth = rng.pick([points[0], points[3], points[9]]);

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} studies the official Maldives Meteorological Service line graph of maximum monthly temperatures in L. Gan. (a) Which month is the hottest, and what is its temperature? (b) Between which two consecutive months does the temperature remain stable? (c) What is the temperature in ${sampleMonth.label}?`,
    visual: {
      type: 'line-graph',
      title: 'Max Monthly Temp: L. Gan',
      yLabel: 'Temperature (°C)',
      yMin: 30.4,
      yMax: 31.8,
      yStep: 0.2,
      points,
      alt: `Line graph of L. Gan maximum monthly temperatures (30.4°C to 31.8°C, Jan to Dec).`,
    },
    answerLines: 3,
    answer: `(a) Mar (31.6°C); (b) Jun to Jul (30.8°C); (c) ${fmt1(sampleMonth.value)}°C`,
    workingSteps: [
      `Highest peak is Mar at 31.6°C.`,
      `The line stays flat between Jun and Jul at 30.8°C (remains stable).`,
      `Reading directly above ${sampleMonth.label} gives ${fmt1(sampleMonth.value)}°C.`,
    ],
    marks: 3,
  };
}

function buildSupportSeedlingGrowth(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeSeedlingPoints(rng);
  const { maxPt, minPt, range } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 4) / 4) * 4;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} measured the height of a young coconut seedling in ${island.display} each week for 6 weeks. (a) What was the seedling's height in Wk 1 and in Wk 6? (b) By how many cm did the seedling increase from Wk 1 to Wk 6? (c) In which week did the height remain stable?`,
    visual: {
      type: 'line-graph',
      title: 'Coconut Seedling Height',
      yLabel: 'Height (cm)',
      yMin: 0,
      yMax,
      yStep: 4,
      points,
      alt: `Line graph of seedling height over 6 weeks: ${points.map((p) => `${p.label} ${p.value} cm`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Wk 1: ${minPt.value} cm, Wk 6: ${maxPt.value} cm; (b) Increased by ${range} cm; (c) Wk 4 to Wk 5 (${points[3].value} cm)`,
    workingSteps: [
      `Read Wk 1 = ${minPt.value} cm and Wk 6 = ${maxPt.value} cm.`,
      `Total increase = ${maxPt.value} − ${minPt.value} = ${range} cm.`,
      `Between Wk 4 and Wk 5 the height stayed at ${points[3].value} cm (remained stable).`,
    ],
    marks: 3,
  };
}

function buildSupportBlankPlotWater(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeWaterTankPoints(rng).slice(0, 5);
  const { maxPt, minPt, range } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 50) / 100) * 100;
  const tableText = points.map((p) => `${p.label}: ${p.value} L`).join(' | ');

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} checked the school rainwater tank in ${island.display} from Sun to Thu: [${tableText}]. Plot these 5 points on the blank line graph below and connect them with straight line segments. Then find the range between the highest and lowest water levels.`,
    visual: {
      type: 'line-graph',
      title: 'School Rainwater Tank',
      yLabel: 'Water (litres)',
      yMin: 0,
      yMax,
      yStep: 100,
      points,
      blankPointsInQuestion: true,
      alt: `Blank line graph grid for school rainwater tank: ${points.map((p) => `${p.label} ${p.value} L`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `Points plotted and joined; Range = ${range} L (${maxPt.value} L − ${minPt.value} L)`,
    workingSteps: [
      `Plot each day's volume carefully and join consecutive points with a ruler.`,
      `Highest = ${maxPt.value} L (${maxPt.label}), Lowest = ${minPt.value} L (${minPt.label}).`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range} L.`,
    ],
    marks: 3,
  };
}

function buildSupportContinuousChangeWhy(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeMonsoonRainfallPoints(rng);
  const { maxPt, minPt, range } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 40) / 40) * 40;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} displayed Hulhangu monsoon rainfall in ${island.display} on the line graph below. (a) Why is a line graph suitable for showing monthly rainfall over time? (b) Find the highest rainfall, lowest rainfall, and the range.`,
    visual: {
      type: 'line-graph',
      title: `Monsoon Rainfall: ${island.name}`,
      yLabel: 'Rainfall (mm)',
      yMin: 0,
      yMax,
      yStep: 40,
      points,
      alt: `Line graph of monsoon rainfall in ${island.display}: ${points.map((p) => `${p.label} ${p.value} mm`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) A line graph shows continuous change over time clearly; (b) Highest ${maxPt.value} mm (${maxPt.label}), Lowest ${minPt.value} mm (${minPt.label}), Range = ${range} mm`,
    workingSteps: [
      `Line graphs connect measurements across time so we can see increases, decreases, and stable periods (CDH433.a).`,
      `Highest = ${maxPt.value} mm, Lowest = ${minPt.value} mm, Range = ${maxPt.value} − ${minPt.value} = ${range} mm.`,
    ],
    marks: 3,
  };
}

function buildSupportRainfallCompare(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeMonsoonRainfallPoints(rng);
  const { maxPt } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 40) / 40) * 40;
  const diffMayJul = points[2].value - points[0].value;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} tracked rainfall in ${island.display} from May to Oct. (a) How much did rainfall increase from May (${points[0].value} mm) to Jul (${points[2].value} mm)? (b) Between which two months did rainfall remain stable?`,
    visual: {
      type: 'line-graph',
      title: `Rainfall in ${island.name}`,
      yLabel: 'Rainfall (mm)',
      yMin: 0,
      yMax,
      yStep: 40,
      points,
      alt: `Line graph of rainfall May to Oct: ${points.map((p) => `${p.label} ${p.value} mm`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `(a) Increased by ${diffMayJul} mm; (b) Jul to Aug (${points[2].value} mm)`,
    workingSteps: [
      `Increase from May to Jul = ${points[2].value} − ${points[0].value} = ${diffMayJul} mm.`,
      `Jul and Aug both measure ${points[2].value} mm, so the line remains stable.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreSteepVsGradual(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeSeedlingPoints(rng);
  const { steepestRise, maxPt, range } = lineStats(points);
  const gradualDelta = points[3].value - points[2].value;
  const yMax = Math.ceil((maxPt.value + 4) / 4) * 4;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} tracked a mangrove seedling's height in ${island.display} over 6 weeks. (a) During which one-week interval was the increase steepest, and by how many cm did it grow? (b) Compare that with the gradual increase from Wk 3 to Wk 4. (c) What is the overall increase from Wk 1 to Wk 6?`,
    visual: {
      type: 'line-graph',
      title: 'Mangrove Seedling Growth',
      yLabel: 'Height (cm)',
      yMin: 0,
      yMax,
      yStep: 4,
      points,
      alt: `Line graph of mangrove seedling height: ${points.map((p) => `${p.label} ${p.value} cm`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${steepestRise.from} to ${steepestRise.to} (+${steepestRise.delta} cm); (b) Wk 3 to Wk 4 grew only +${gradualDelta} cm (${steepestRise.delta - gradualDelta} cm less); (c) +${range} cm`,
    workingSteps: [
      `Weekly changes: ${points.slice(0, -1).map((p, i) => `${p.label}–${points[i + 1].label}: +${points[i + 1].value - p.value}`).join(', ')}.`,
      `Steepest rise is ${steepestRise.from} to ${steepestRise.to} (+${steepestRise.delta} cm); gradual rise Wk 3 to Wk 4 is +${gradualDelta} cm.`,
      `Overall increase = ${points[5].value} − ${points[0].value} = ${range} cm.`,
    ],
    marks: 4,
  };
}

function buildCoreLaamuGanRangeTrend(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const points = LAAMU_GAN_POINTS.map((p) => ({ ...p }));
  const { maxPt, minPt, range, steepestRise } = lineStats(points);
  const askInterval = rng.pick([
    { from: 'Jan', to: 'Mar', v1: 30.7, v2: 31.6, dir: 'increase' },
    { from: 'Mar', to: 'Sep', v1: 31.6, v2: 30.5, dir: 'decrease' },
  ]);
  const change = round1(Math.abs(askInterval.v2 - askInterval.v1));

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} analyses the official Maldives Meteorological Service line graph of maximum monthly temperatures in L. Gan. (a) Find the maximum, minimum, and temperature range across the year. (b) Describe the overall trend from ${askInterval.from} to ${askInterval.to} and state the total change in °C. (c) Which consecutive month pair had the steepest increase?`,
    visual: {
      type: 'line-graph',
      title: 'Max Monthly Temp: L. Gan',
      yLabel: 'Temperature (°C)',
      yMin: 30.4,
      yMax: 31.8,
      yStep: 0.2,
      points,
      alt: `Official L. Gan maximum monthly temperature line graph (Jan–Dec, 30.4°C to 31.8°C).`,
    },
    answerLines: 3,
    answer: `(a) Max ${fmt1(maxPt.value)}°C (Mar), Min ${fmt1(minPt.value)}°C (Sep & Nov), Range = ${fmt1(range)}°C; (b) Overall ${askInterval.dir} of ${fmt1(change)}°C; (c) ${steepestRise.from} to ${steepestRise.to} (+${fmt1(steepestRise.delta)}°C)`,
    workingSteps: [
      `Max = 31.6°C (Mar), Min = 30.5°C (Sep & Nov) → Range = 31.6 − 30.5 = 1.1°C.`,
      `From ${askInterval.from} (${fmt1(askInterval.v1)}°C) to ${askInterval.to} (${fmt1(askInterval.v2)}°C): ${askInterval.dir} of ${fmt1(change)}°C.`,
      `Steepest increase is ${steepestRise.from} (31.1°C) to ${steepestRise.to} (31.6°C) = +0.5°C.`,
    ],
    marks: 4,
  };
}

function buildCoreBlankPlotTemp(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeDaytimeTempPoints(rng);
  const { maxPt, minPt, range, netChange } = lineStats(points);
  const yMin = Math.floor((minPt.value - 2) / 2) * 2;
  const yMax = Math.ceil((maxPt.value + 2) / 2) * 2;
  const tableText = points.map((p) => `${p.label}: ${p.value}°C`).join(' | ');

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} recorded air temperatures in ${island.display}: [${tableText}]. Plot all 6 points on the blank line graph below and join them in order. Then state (a) the temperature range and (b) when the temperature remained stable.`,
    visual: {
      type: 'line-graph',
      title: `Daytime Temp: ${island.name}`,
      yLabel: 'Temperature (°C)',
      yMin,
      yMax,
      yStep: 2,
      points,
      blankPointsInQuestion: true,
      alt: `Blank line graph grid for ${island.display} daytime temperature: ${tableText}.`,
    },
    answerLines: 3,
    answer: `All 6 points plotted and joined; (a) Range = ${range}°C (net change ${netChange >= 0 ? `+${netChange}` : netChange}°C); (b) Remained stable from 12:00 to 14:00 at ${points[2].value}°C`,
    workingSteps: [
      `Plot each time-temperature pair accurately and join with straight segments.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range}°C.`,
      `12:00 and 14:00 are both ${points[2].value}°C (horizontal segment = remains stable).`,
    ],
    marks: 4,
  };
}

function buildCoreWaterTankTrends(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeWaterTankPoints(rng);
  const { maxPt, minPt, range, steepestRise } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 50) / 100) * 100;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student}'s school in ${island.display} monitors its rainwater harvesting tank from Sun to Fri. (a) Identify the interval with the steepest increase (rain refill) and the interval where the water level remained stable. (b) Find the range between the highest and lowest water levels. (c) Suggest two ways students can help conserve rainwater during dry days.`,
    visual: {
      type: 'line-graph',
      title: 'School Rainwater Tank',
      yLabel: 'Water (litres)',
      yMin: 0,
      yMax,
      yStep: 100,
      points,
      alt: `Line graph of school rainwater tank Sun to Fri: ${points.map((p) => `${p.label} ${p.value} L`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Steepest increase: ${steepestRise.from} to ${steepestRise.to} (+${steepestRise.delta} L); Stable: Mon to Tue (${points[1].value} L); (b) Range = ${range} L; (c) Turn off taps tightly, report leaking pipes, and reuse rinse water for plants.`,
    workingSteps: [
      `Sun to Mon rises by +${steepestRise.delta} L (steepest increase); Mon to Tue stays flat at ${points[1].value} L.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range} L.`,
      `Water conservation responsibility (CDH433.d): fix leaks, close taps promptly, and use water wisely.`,
    ],
    marks: 4,
  };
}

function buildCoreElectricityAction(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const base = rng.int(12, 16) * 2; // 24-32 kWh
  const points: LinePoint[] = [
    { label: 'Sun', value: base },
    { label: 'Mon', value: base + 6 },
    { label: 'Tue', value: base + 14 },
    { label: 'Wed', value: base + 14 },
    { label: 'Thu', value: base + 8 },
    { label: 'Fri', value: base - 4 },
  ];
  const { maxPt, minPt, range } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 6) / 10) * 10;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `The eco-committee in ${island.display} tracked school electricity use (kWh) from Sun to Fri. (a) On which two days was electricity use highest and stable? (b) Calculate the decrease from Thu (${points[4].value} kWh) to Fri (${points[5].value} kWh), and the overall range. (c) Propose two actions ${student}'s class can take to reduce electricity use on school days.`,
    visual: {
      type: 'line-graph',
      title: `School Energy Use: ${island.name}`,
      yLabel: 'Energy (kWh)',
      yMin: 0,
      yMax,
      yStep: 10,
      points,
      alt: `Line graph of school electricity use Sun to Fri: ${points.map((p) => `${p.label} ${p.value} kWh`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Tue and Wed (${points[2].value} kWh); (b) Decrease = ${points[4].value - points[5].value} kWh, Range = ${range} kWh; (c) Switch off fans, AC, and lights during break times and open windows for natural breeze.`,
    workingSteps: [
      `Peak is flat from Tue to Wed at ${points[2].value} kWh.`,
      `Thu to Fri drop = ${points[4].value} − ${points[5].value} = ${points[4].value - points[5].value} kWh.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range} kWh.`,
    ],
    marks: 4,
  };
}

function buildCoreCompareTwoIntervals(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeMonsoonRainfallPoints(rng);
  const { maxPt, minPt, range } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 40) / 40) * 40;
  const change1 = Math.abs(points[1].value - points[0].value); // May-Jun
  const change2 = Math.abs(points[5].value - points[4].value); // Sep-Oct
  const bigger =
    change1 === change2
      ? 'Both intervals changed by the same amount'
      : change1 > change2
        ? `May to Jun (${change1} mm vs ${change2} mm, by ${change1 - change2} mm more)`
        : `Sep to Oct (${change2} mm vs ${change1} mm, by ${change2 - change1} mm more)`;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} compares monthly rainfall changes in ${island.display}. (a) Which interval had a steeper increase: May to Jun or Sep to Oct? Show both changes in mm. (b) Calculate the rainfall range across all 6 months.`,
    visual: {
      type: 'line-graph',
      title: `Monsoon Rainfall: ${island.name}`,
      yLabel: 'Rainfall (mm)',
      yMin: 0,
      yMax,
      yStep: 40,
      points,
      alt: `Monsoon rainfall line graph: ${points.map((p) => `${p.label} ${p.value} mm`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${bigger}; (b) Range = ${range} mm (${maxPt.value} − ${minPt.value})`,
    workingSteps: [
      `May to Jun change = ${points[1].value} − ${points[0].value} = +${change1} mm.`,
      `Sep to Oct change = ${points[5].value} − ${points[4].value} = +${change2} mm.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range} mm.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeMidpointEstimate(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const start = rng.int(27, 29);
  const points: LinePoint[] = [
    { label: '08:00', value: start },
    { label: '10:00', value: start + 2 },
    { label: '12:00', value: start + 5 },
    { label: '14:00', value: start + 5 },
    { label: '16:00', value: start + 3 },
    { label: '18:00', value: start + 1 },
  ];
  const { maxPt, minPt, range } = lineStats(points);
  const midEstimate = round1((points[1].value + points[2].value) / 2); // 11:00 halfway between 10:00 and 12:00
  const yMin = Math.floor((minPt.value - 2) / 2) * 2;
  const yMax = Math.ceil((maxPt.value + 2) / 2) * 2;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} recorded continuous daytime temperatures in ${island.display}. (a) Estimate the temperature at 11:00 (halfway between 10:00 and 12:00). (b) Explain why estimating 11:00 makes sense on a line graph. (c) Find the overall range and the steepest increase interval.`,
    visual: {
      type: 'line-graph',
      title: `Daytime Temp: ${island.name}`,
      yLabel: 'Temperature (°C)',
      yMin,
      yMax,
      yStep: 2,
      points,
      alt: `Line graph of daytime temperature in ${island.display}: ${points.map((p) => `${p.label} ${p.value}°C`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) About ${fmt1(midEstimate)}°C; (b) Temperature changes continuously between readings; (c) Range = ${range}°C; steepest increase 10:00 to 12:00 (+3°C)`,
    workingSteps: [
      `10:00 is ${points[1].value}°C and 12:00 is ${points[2].value}°C; halfway at 11:00 is (${points[1].value} + ${points[2].value}) ÷ 2 = ${fmt1(midEstimate)}°C.`,
      `Because temperature is continuous over time, intermediate points along the line give sensible estimates.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range}°C; steepest increase is 10:00–12:00 (+3°C).`,
    ],
    marks: 4,
  };
}

function buildChallengeLaamuGanDeep(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const points = LAAMU_GAN_POINTS.map((p) => ({ ...p }));
  const { steepestRise, range } = lineStats(points);
  const marToSepDrop = round1(points[2].value - points[8].value); // 31.6 - 30.5 = 1.1
  const hotMonths = points.filter((p) => p.value >= 31.0);
  const questionFocus = rng.pick([
    'tree planting and shaded school walkways',
    'water-bottle hydration stations and shaded play areas',
  ]);

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} investigates the official Maldives Meteorological Service line graph of maximum monthly temperatures in L. Gan. (a) How many months have a maximum temperature of 31.0°C or higher? Name them. (b) Compare the steepest monthly increase (${steepestRise.from}–${steepestRise.to}) with the total decrease from Mar to Sep. (c) Using this data, explain how ${questionFocus} helps an island community cope with the hottest months.`,
    visual: {
      type: 'line-graph',
      title: 'Max Monthly Temp: L. Gan',
      yLabel: 'Temperature (°C)',
      yMin: 30.4,
      yMax: 31.8,
      yStep: 0.2,
      points,
      alt: `Official L. Gan maximum monthly temperature line graph (30.4°C to 31.8°C, Jan–Dec).`,
    },
    answerLines: 4,
    answer: `(a) ${hotMonths.length} months (${hotMonths.map((m) => m.label).join(', ')}); (b) Steepest monthly rise = +${fmt1(steepestRise.delta)}°C (Feb–Mar), Mar–Sep decrease = ${fmt1(marToSepDrop)}°C (full range ${fmt1(range)}°C); (c) Peak heat occurs Feb–May, so ${questionFocus} lowers heat stress during the hottest dry-season months.`,
    workingSteps: [
      `Months ≥ 31.0°C: Feb (31.1), Mar (31.6), Apr (31.3), May (31.1) → 4 months.`,
      `Steepest monthly rise: Feb (31.1) to Mar (31.6) = +0.5°C. Mar (31.6) to Sep (30.5) drops 1.1°C.`,
      `Environmental action (CDH433.d): prepare shade and hydration before the Feb–May temperature peak.`,
    ],
    marks: 4,
  };
}

function buildChallengeBlankDecimalTemp(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const base = rng.pick([29.0, 29.5, 30.0]);
  const points: LinePoint[] = [
    { label: '09:00', value: round1(base) },
    { label: '11:00', value: round1(base + 1.0) },
    { label: '13:00', value: round1(base + 1.5) },
    { label: '15:00', value: round1(base + 1.5) },
    { label: '17:00', value: round1(base + 0.5) },
  ];
  const { maxPt, minPt, range, steepestRise } = lineStats(points);
  const tableText = points.map((p) => `${p.label}: ${fmt1(p.value)}°C`).join(' | ');

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} measured sea-breeze temperatures at ${island.display} jetty: [${tableText}]. Plot all 5 decimal readings on the blank line graph below and connect them. Then find (a) the temperature range and (b) the steepest increase interval.`,
    visual: {
      type: 'line-graph',
      title: `Jetty Temp: ${island.name}`,
      yLabel: 'Temperature (°C)',
      yMin: round1(base - 0.5),
      yMax: round1(base + 2.0),
      yStep: 0.5,
      points,
      blankPointsInQuestion: true,
      alt: `Blank decimal line graph grid for ${island.display} jetty temperatures: ${tableText}.`,
    },
    answerLines: 3,
    answer: `All 5 points plotted and joined; (a) Range = ${fmt1(range)}°C (${fmt1(maxPt.value)} − ${fmt1(minPt.value)}); (b) ${steepestRise.from} to ${steepestRise.to} (+${fmt1(steepestRise.delta)}°C)`,
    workingSteps: [
      `Plot each 0.5°C step accurately and join consecutive points.`,
      `Range = ${fmt1(maxPt.value)} − ${fmt1(minPt.value)} = ${fmt1(range)}°C.`,
      `Steepest increase is ${steepestRise.from} to ${steepestRise.to} (+${fmt1(steepestRise.delta)}°C); 13:00 to 15:00 remains stable.`,
    ],
    marks: 4,
  };
}

function buildChallengeMonsoonDrainage(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeMonsoonRainfallPoints(rng);
  const { maxPt, minPt, range, steepestRise, stableIntervals } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 40) / 40) * 40;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `Island council records in ${island.display} show 6 months of Hulhangu monsoon rainfall. (a) Find the rainfall range, the steepest monthly increase, and the stable period. (b) Based on these trends, suggest two ways ${student}'s island community can prepare for heavy monsoon months.`,
    visual: {
      type: 'line-graph',
      title: `Hulhangu Rainfall: ${island.name}`,
      yLabel: 'Rainfall (mm)',
      yMin: 0,
      yMax,
      yStep: 40,
      points,
      alt: `Hulhangu monsoon rainfall line graph for ${island.display}: ${points.map((p) => `${p.label} ${p.value} mm`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Range = ${range} mm (${maxPt.value} − ${minPt.value}), steepest rise ${steepestRise.from}–${steepestRise.to} (+${steepestRise.delta} mm), stable ${stableIntervals[0]}; (b) Clean rainwater gutters/tanks to harvest water and keep storm drains clear of litter.`,
    workingSteps: [
      `Highest = ${maxPt.value} mm, lowest = ${minPt.value} mm → Range = ${range} mm.`,
      `Steepest increase: ${steepestRise.from} to ${steepestRise.to} (+${steepestRise.delta} mm); stable: ${stableIntervals[0]}.`,
      `Community action (CDH433.d): harvest rainwater in clean tanks and prevent drain blockages.`,
    ],
    marks: 4,
  };
}

function buildChallengeThresholdAndNet(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeWaterTankPoints(rng);
  const { maxPt, minPt, range, netChange } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 50) / 100) * 100;
  const threshold = minPt.value + 50;
  const aboveCount = points.filter((p) => p.value > threshold).length;

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} checks the school rainwater tank graph for ${island.display} (Sun to Fri). (a) On how many days was the tank strictly above ${threshold} L? (b) Find both the overall range (max − min) and the net change from Sun (${points[0].value} L) to Fri (${points[5].value} L).`,
    visual: {
      type: 'line-graph',
      title: 'Rainwater Tank Level',
      yLabel: 'Water (litres)',
      yMin: 0,
      yMax,
      yStep: 100,
      points,
      alt: `Line graph of rainwater tank Sun to Fri: ${points.map((p) => `${p.label} ${p.value} L`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${aboveCount} days; (b) Range = ${range} L; Net change = ${netChange >= 0 ? `+${netChange}` : netChange} L`,
    workingSteps: [
      `Days strictly > ${threshold} L: ${points.filter((p) => p.value > threshold).map((p) => `${p.label} (${p.value})`).join(', ')} → ${aboveCount} days.`,
      `Range = ${maxPt.value} − ${minPt.value} = ${range} L.`,
      `Net change = Fri − Sun = ${points[5].value} − ${points[0].value} = ${netChange >= 0 ? `+${netChange}` : netChange} L.`,
    ],
    marks: 4,
  };
}

function buildChallengeRateComparison(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const points = makeSeedlingPoints(rng);
  const { maxPt, minPt, range, steepestRise } = lineStats(points);
  const yMax = Math.ceil((maxPt.value + 4) / 4) * 4;
  const firstHalfGain = points[2].value - points[0].value; // Wk 1 to Wk 3
  const secondHalfGain = points[5].value - points[2].value; // Wk 3 to Wk 6

  return {
    id: `cdh433-q${qNum}`,
    number: qNum,
    prompt: `${student} compares early and later growth of a coastal tree seedling in ${island.display}. (a) Find the growth from Wk 1 to Wk 3 and from Wk 3 to Wk 6. Which period grew faster overall? (b) State the steepest single-week increase and the total 6-week increase.`,
    visual: {
      type: 'line-graph',
      title: 'Coastal Seedling Height',
      yLabel: 'Height (cm)',
      yMin: 0,
      yMax,
      yStep: 4,
      points,
      alt: `Line graph of coastal seedling growth Wk 1 to Wk 6: ${points.map((p) => `${p.label} ${p.value} cm`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Wk 1–3: +${firstHalfGain} cm, Wk 3–6: +${secondHalfGain} cm (${firstHalfGain > secondHalfGain ? 'Wk 1–3 grew faster' : firstHalfGain < secondHalfGain ? 'Wk 3–6 grew faster' : 'Both grew equally'}); (b) Steepest week: ${steepestRise.from}–${steepestRise.to} (+${steepestRise.delta} cm); Total = +${range} cm`,
    workingSteps: [
      `Wk 1 to Wk 3: ${points[2].value} − ${points[0].value} = +${firstHalfGain} cm.`,
      `Wk 3 to Wk 6: ${points[5].value} − ${points[2].value} = +${secondHalfGain} cm.`,
      `Steepest week = ${steepestRise.from} to ${steepestRise.to} (+${steepestRise.delta} cm); Total = ${maxPt.value} − ${minPt.value} = +${range} cm.`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (qNum: number, state: GenerationState, rng: Rng) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportDaytimeTrends,
    buildSupportLaamuGanRead,
    buildSupportSeedlingGrowth,
    buildSupportBlankPlotWater,
    buildSupportContinuousChangeWhy,
    buildSupportRainfallCompare,
  ],
  core: [
    buildCoreSteepVsGradual,
    buildCoreLaamuGanRangeTrend,
    buildCoreBlankPlotTemp,
    buildCoreWaterTankTrends,
    buildCoreElectricityAction,
    buildCoreCompareTwoIntervals,
  ],
  challenge: [
    buildChallengeMidpointEstimate,
    buildChallengeLaamuGanDeep,
    buildChallengeBlankDecimalTemp,
    buildChallengeMonsoonDrainage,
    buildChallengeThresholdAndNet,
    buildChallengeRateComparison,
  ],
};

export const cdh433Generator: GeneratorModule = {
  outcomeCode: 'CDH433',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createState(rng);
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
        item = { ...item, prompt: `Graph ${i + 1}: ${item.prompt}` };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Look closely at both axes and how the line rises (increases), falls (decreases), or stays flat (remains stable).',
      core:
        'Describe continuous trends using precise words (increase, decrease, remain stable, steep, gradual) and plot points cleanly with a ruler.',
      challenge:
        'Interpret decimal scales, estimate intermediate readings on continuous line graphs, and connect trends to island environmental actions.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'Why do we join the points with a line on a temperature or rainfall graph, but not on a favourite-fruit graph?',
        'How can you tell at a glance whether a change on a line graph is steep, gradual, or stable?',
        'How does tracking monthly temperature or rainwater levels help an island school plan ahead?',
      ],
    };
  },
};
