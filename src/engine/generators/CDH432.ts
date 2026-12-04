import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_HOTTEST_DAY_2024,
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
 * CDH432 (Grade 4 — Chance and Handling Data — Handling Data (H)):
 * "Gathers and organizes data, displays data in bar charts and interprets the results
 *  and solves the related problems."
 *
 * Covers NIE indicators CDH432.a–c:
 * - School and island community surveys (health, environment, transport, school waste)
 * - Official Maldives Meteorological Service 3 April 2024 temperature dataset
 * - Reading, comparing, totalling, halfway grid interpolation, and blank bar-chart construction
 * - Proposing individual/community actions to address school & island issues (CDH432.c)
 */

interface BarDatum {
  label: string;
  value: number;
}

interface SurveyTemplate {
  title: string;
  yLabel: string;
  xLabel: string;
  unit: string;
  contextSentence: (island: string, student: string) => string;
  categories: readonly string[];
  actionHint?: string;
}

const HEALTH_TRANSPORT_SURVEYS: readonly SurveyTemplate[] = [
  {
    title: 'How Students Travel to School',
    yLabel: 'Number of students',
    xLabel: 'Transport',
    unit: 'students',
    contextSentence: (island, student) =>
      `${student}'s Grade 4 class in ${island} surveyed how students travel to school each morning.`,
    categories: ['Walk', 'Bicycle', 'Scooter', 'Ferry'],
  },
  {
    title: 'Favourite Healthy Canteen Snacks',
    yLabel: 'Number of students',
    xLabel: 'Snack',
    unit: 'students',
    contextSentence: (island, student) =>
      `${student} surveyed Grade 4 students in ${island} about their favourite healthy canteen snack.`,
    categories: ['Papaya', 'Banana', 'Kurumba', 'Mango'],
  },
  {
    title: 'After-School Sports Participation',
    yLabel: 'Number of students',
    xLabel: 'Sport',
    unit: 'students',
    contextSentence: (island) =>
      `The sports club in ${island} recorded how many students joined four after-school activities.`,
    categories: ['Swimming', 'Football', 'Netball', 'Volleyball'],
  },
  {
    title: 'Daily Water Bottles Brought to Class',
    yLabel: 'Number of bottles',
    xLabel: 'Class',
    unit: 'bottles',
    contextSentence: (island, student) =>
      `${student} counted reusable water bottles brought by four Grade 4 classes in ${island}.`,
    categories: ['4A', '4B', '4C', '4D'],
  },
];

const ECO_COMMUNITY_SURVEYS: readonly SurveyTemplate[] = [
  {
    title: 'School Yard Litter Collected',
    yLabel: 'Items collected',
    xLabel: 'Waste type',
    unit: 'items',
    contextSentence: (island, student) =>
      `During an eco-club clean-up in ${island}, ${student}'s team counted litter items around the school.`,
    categories: ['Plastic', 'Paper', 'Tins', 'Wrappers'],
    actionHint:
      'Use reusable bottles/lunchboxes, place labelled recycling bins, and run a weekly student eco-patrol.',
  },
  {
    title: 'Beach Clean-Up Bags Collected',
    yLabel: 'Number of bags',
    xLabel: 'Island zone',
    unit: 'bags',
    contextSentence: (island) =>
      `Volunteers in ${island} recorded bags of plastic waste collected from four beach zones.`,
    categories: ['Harbour', 'East Beach', 'West Beach', 'Lagoon'],
    actionHint:
      'Organise monthly community clean-ups, add covered bins near the harbour, and cut single-use plastics.',
  },
  {
    title: 'Seedlings Planted by School Houses',
    yLabel: 'Seedlings planted',
    xLabel: 'House',
    unit: 'seedlings',
    contextSentence: (island) =>
      `Four school houses in ${island} planted coastal shade seedlings for Environment Day.`,
    categories: ['Finifenmaa', 'Kaani', 'Dhooni', 'Maavah'],
    actionHint:
      'Assign watering rosters for each class and protect young seedlings with mulch and shade guards.',
  },
  {
    title: 'Classroom Paper Recycled (kg)',
    yLabel: 'Mass (kg)',
    xLabel: 'Grade',
    unit: 'kg',
    contextSentence: (island, student) =>
      `${student} tracked kilograms of paper recycled by four grades in ${island} this term.`,
    categories: ['Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'],
    actionHint:
      'Print on both sides of paper, reuse scrap sheets for rough working, and keep a recycling box in every room.',
  },
];

const FIVE_CAT_SURVEYS: readonly SurveyTemplate[] = [
  {
    title: 'Island Harbour Boats Counted',
    yLabel: 'Number of boats',
    xLabel: 'Boat type',
    unit: 'boats',
    contextSentence: (island, student) =>
      `${student} counted different types of boats docked at ${island} harbour on Saturday morning.`,
    categories: ['Dhoni', 'Launch', 'Dinghy', 'Ferry', 'Barge'],
  },
  {
    title: 'Library Books Borrowed This Week',
    yLabel: 'Books borrowed',
    xLabel: 'Day',
    unit: 'books',
    contextSentence: (island) =>
      `The school librarian in ${island} recorded how many books were borrowed from Sunday to Thursday.`,
    categories: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
  },
  {
    title: 'School Waste Audit (Pieces)',
    yLabel: 'Pieces of waste',
    xLabel: 'Material',
    unit: 'pieces',
    contextSentence: (island, student) =>
      `${student}'s eco-team in ${island} sorted one day's school waste into five material types.`,
    categories: ['Plastic', 'Paper', 'Food', 'Cans', 'Glass'],
    actionHint:
      'Switch to reusable containers, compost food scraps for the school garden, and sort recyclables daily.',
  },
];

const MET_2024_BARS: readonly BarDatum[] = [
  { label: "Hulhule'", value: MET_SERVICE_HOTTEST_DAY_2024.readings[0].tempC },
  { label: 'L. Kadhdhoo', value: MET_SERVICE_HOTTEST_DAY_2024.readings[1].tempC },
  { label: 'GDh. Kaadedhoo', value: MET_SERVICE_HOTTEST_DAY_2024.readings[2].tempC },
  { label: 'S. Gan', value: MET_SERVICE_HOTTEST_DAY_2024.readings[3].tempC },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmt1(n: number): string {
  return round1(n).toFixed(1);
}

function makeUniqueScaledValues(
  count: number,
  minStepCount: number,
  maxStepCount: number,
  step: number,
  rng: Rng,
): number[] {
  const mults = rng.uniqueInts(count, minStepCount, maxStepCount);
  return mults.map((m) => m * step);
}

function makeUniqueHalfwayValues(
  count: number,
  step: number,
  minHalfCount: number,
  maxHalfCount: number,
  rng: Rng,
): number[] {
  const half = step / 2;
  // Guarantee at least two odd half-multiples (strictly halfway between gridlines)
  const oddPool: number[] = [];
  const evenPool: number[] = [];
  for (let k = minHalfCount; k <= maxHalfCount; k++) {
    if (k % 2 === 1) oddPool.push(k);
    else evenPool.push(k);
  }
  const chosenOdds = rng.shuffle(oddPool).slice(0, Math.min(2, oddPool.length));
  const restPool = rng.shuffle([...oddPool.filter((x) => !chosenOdds.includes(x)), ...evenPool]);
  const chosen = rng.shuffle([...chosenOdds, ...restPool.slice(0, count - chosenOdds.length)]);
  return chosen.map((k) => k * half);
}

function statsOf(bars: readonly BarDatum[]) {
  let maxBar = bars[0];
  let minBar = bars[0];
  let total = 0;
  for (const b of bars) {
    total = round1(total + b.value);
    if (b.value > maxBar.value) maxBar = b;
    if (b.value < minBar.value) minBar = b;
  }
  return { maxBar, minBar, total, diff: round1(maxBar.value - minBar.value) };
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  healthSurveys: SurveyTemplate[];
  healthIdx: number;
  ecoSurveys: SurveyTemplate[];
  ecoIdx: number;
  fiveSurveys: SurveyTemplate[];
  fiveIdx: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    healthSurveys: rng.shuffle(HEALTH_TRANSPORT_SURVEYS),
    healthIdx: 0,
    ecoSurveys: rng.shuffle(ECO_COMMUNITY_SURVEYS),
    ecoIdx: 0,
    fiveSurveys: rng.shuffle(FIVE_CAT_SURVEYS),
    fiveIdx: 0,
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

function nextHealth(s: GenerationState): SurveyTemplate {
  const v = s.healthSurveys[s.healthIdx % s.healthSurveys.length];
  s.healthIdx += 1;
  return v;
}

function nextEco(s: GenerationState): SurveyTemplate {
  const v = s.ecoSurveys[s.ecoIdx % s.ecoSurveys.length];
  s.ecoIdx += 1;
  return v;
}

function nextFive(s: GenerationState): SurveyTemplate {
  const v = s.fiveSurveys[s.fiveIdx % s.fiveSurveys.length];
  s.fiveIdx += 1;
  return v;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportReadMaxMin(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextHealth(state);
  const yStep = 2;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 9, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, minBar } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Study the bar chart below. (a) Which category has the most ${survey.unit} and how many? (b) Which category has the fewest ${survey.unit} and how many?`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 20,
      yStep,
      bars,
      alt: `Bar chart titled ${survey.title} with bars ${bars.map((b) => `${b.label}: ${b.value}`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `(a) ${maxBar.label} (${maxBar.value} ${survey.unit}); (b) ${minBar.label} (${minBar.value} ${survey.unit})`,
    workingSteps: [
      `Read each bar height along the vertical axis: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
      `Highest bar: ${maxBar.label} with ${maxBar.value} ${survey.unit}.`,
      `Lowest bar: ${minBar.label} with ${minBar.value} ${survey.unit}.`,
    ],
    marks: 2,
  };
}

function buildSupportTotalAndDiff(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextEco(state);
  const yStep = 5;
  const vals = makeUniqueScaledValues(survey.categories.length, 1, 7, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, minBar, total, diff } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Use the bar chart below to find: (a) the total number of ${survey.unit} altogether, and (b) how many more ${survey.unit} ${maxBar.label} has than ${minBar.label}.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 40,
      yStep,
      bars,
      alt: `Bar chart titled ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} ${survey.unit}; (b) ${diff} ${survey.unit}`,
    workingSteps: [
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
      `Difference = ${maxBar.value} − ${minBar.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 3,
  };
}

function buildSupportBlankConstruct(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextHealth(state);
  const yStep = 2;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 8, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { total } = statsOf(bars);
  const tableText = bars.map((b) => `${b.label}: ${b.value}`).join(' | ');

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Use the frequency table [${tableText}] to draw the four bars accurately on the blank bar chart below. Then write the total number of ${survey.unit}.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 18,
      yStep,
      bars,
      blankBarsInQuestion: true,
      alt: `Blank bar chart grid for ${survey.title} to plot ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `Bars drawn at ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}; Total = ${total} ${survey.unit}`,
    workingSteps: [
      `Draw each bar up to its matching gridline: ${bars.map((b) => `${b.label} → ${b.value}`).join(', ')}.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
    ],
    marks: 3,
  };
}

function buildSupportMet2024Read(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bars = MET_2024_BARS.map((b) => ({ ...b }));
  const { maxBar, minBar } = statsOf(bars);
  const askPair = rng.pick([
    { a: bars[0], b: bars[3] },
    { a: bars[2], b: bars[3] },
    { a: bars[0], b: bars[1] },
  ]);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${student} reads this Maldives Meteorological Service bar chart of feels-like temperatures on 3 April 2024 (11:00 hrs). (a) Which island felt the hottest? (b) Which island felt the coolest? (c) Between ${askPair.a.label} (${fmt1(askPair.a.value)}°C) and ${askPair.b.label} (${fmt1(askPair.b.value)}°C), which was hotter?`,
    visual: {
      type: 'bar-chart',
      title: 'Feels-Like Temp: 3 Apr 2024',
      yLabel: 'Temperature (°C)',
      xLabel: 'Island',
      yMax: 50,
      yStep: 5,
      bars,
      alt: `Bar chart of 3 April 2024 feels-like temperatures: Hulhule' 46.3°C, L. Kadhdhoo 41.9°C, GDh. Kaadedhoo 43.6°C, S. Gan 40.8°C.`,
    },
    answerLines: 2,
    answer: `(a) ${maxBar.label} (${fmt1(maxBar.value)}°C); (b) ${minBar.label} (${fmt1(minBar.value)}°C); (c) ${askPair.a.value > askPair.b.value ? askPair.a.label : askPair.b.label}`,
    workingSteps: [
      `Compare the four bar heights: Hulhule' (46.3°C), GDh. Kaadedhoo (43.6°C), L. Kadhdhoo (41.9°C), S. Gan (40.8°C).`,
      `Tallest bar is ${maxBar.label} (${fmt1(maxBar.value)}°C) and shortest bar is ${minBar.label} (${fmt1(minBar.value)}°C).`,
    ],
    marks: 3,
  };
}

function buildSupportCommunityAction(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextEco(state);
  const yStep = 5;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 8, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} (a) Which category has the highest bar and what is its value? (b) Suggest one practical action you and your classmates in ${island.display} can take to help improve this issue.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 45,
      yStep,
      bars,
      alt: `Community survey bar chart ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${maxBar.label} (${maxBar.value} ${survey.unit}); (b) Sample action: ${survey.actionHint}`,
    workingSteps: [
      `Locate the tallest bar: ${maxBar.label} = ${maxBar.value} ${survey.unit}.`,
      `Connect data to personal/community responsibility (CDH432.c): ${survey.actionHint}`,
    ],
    marks: 3,
  };
}

function buildSupportCompareTwoBars(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextHealth(state);
  const yStep = 5;
  const vals = makeUniqueScaledValues(survey.categories.length, 1, 8, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const idxs = rng.uniqueInts(2, 0, bars.length - 1);
  const b1 = bars[idxs[0]];
  const b2 = bars[idxs[1]];
  const higher = b1.value >= b2.value ? b1 : b2;
  const lower = b1.value >= b2.value ? b2 : b1;
  const diff = higher.value - lower.value;
  const sum = b1.value + b2.value;

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Look at ${b1.label} and ${b2.label} on the bar chart. (a) How many ${survey.unit} are in ${b1.label} and ${b2.label} combined? (b) How many more ${survey.unit} are in ${higher.label} than in ${lower.label}?`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 45,
      yStep,
      bars,
      alt: `Bar chart ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `(a) ${sum} ${survey.unit}; (b) ${diff} ${survey.unit}`,
    workingSteps: [
      `Read ${b1.label} = ${b1.value} and ${b2.label} = ${b2.value}.`,
      `Combined total: ${b1.value} + ${b2.value} = ${sum} ${survey.unit}.`,
      `Difference: ${higher.value} − ${lower.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreCombinedGroups(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextHealth(state);
  const yStep = 5;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 10, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const groupA = bars[0].value + bars[1].value;
  const groupB = bars[2].value + bars[3].value;
  const diff = Math.abs(groupA - groupB);
  const largerName =
    groupA >= groupB
      ? `${bars[0].label} + ${bars[1].label}`
      : `${bars[2].label} + ${bars[3].label}`;
  const { total } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} (a) Find the total number of ${survey.unit} surveyed. (b) Compare the combined total of ${bars[0].label} and ${bars[1].label} with ${bars[2].label} and ${bars[3].label}: which pair is larger, and by how many?`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 55,
      yStep,
      bars,
      alt: `Bar chart ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} ${survey.unit}; (b) ${diff === 0 ? 'Both pairs are equal' : `${largerName} is larger by ${diff} ${survey.unit}`}`,
    workingSteps: [
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total}.`,
      `${bars[0].label} + ${bars[1].label} = ${bars[0].value} + ${bars[1].value} = ${groupA}.`,
      `${bars[2].label} + ${bars[3].label} = ${bars[2].value} + ${bars[3].value} = ${groupB}; difference = |${groupA} − ${groupB}| = ${diff}.`,
    ],
    marks: 3,
  };
}

function buildCoreMet2024Diff(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bars = MET_2024_BARS.map((b) => ({ ...b }));
  const pairs: Array<[number, number]> = [
    [0, 3],
    [0, 1],
    [0, 2],
    [2, 3],
  ];
  const [i1, i2] = rng.pick(pairs);
  const hi = bars[i1].value >= bars[i2].value ? bars[i1] : bars[i2];
  const lo = bars[i1].value >= bars[i2].value ? bars[i2] : bars[i1];
  const diff = round1(hi.value - lo.value);
  const { maxBar, minBar, diff: overallRange } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${student} analyses the official Maldives Meteorological Service feels-like temperatures on 3 April 2024 (11:00 hrs): Hulhule' (${fmt1(bars[0].value)}°C), L. Kadhdhoo (${fmt1(bars[1].value)}°C), GDh. Kaadedhoo (${fmt1(bars[2].value)}°C), and S. Gan (${fmt1(bars[3].value)}°C). (a) How many °C hotter was ${hi.label} than ${lo.label}? (b) Find the overall range between the hottest and coolest islands.`,
    visual: {
      type: 'bar-chart',
      title: 'Feels-Like Temp: 3 Apr 2024',
      yLabel: 'Temperature (°C)',
      xLabel: 'Island',
      yMax: 50,
      yStep: 5,
      bars,
      alt: `Met Service 3 April 2024 bar chart: ${bars.map((b) => `${b.label} ${fmt1(b.value)}°C`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${fmt1(diff)}°C; (b) ${fmt1(overallRange)}°C (${maxBar.label} − ${minBar.label})`,
    workingSteps: [
      `${hi.label} − ${lo.label} = ${fmt1(hi.value)} − ${fmt1(lo.value)} = ${fmt1(diff)}°C.`,
      `Range = ${fmt1(maxBar.value)} − ${fmt1(minBar.value)} = ${fmt1(overallRange)}°C.`,
    ],
    marks: 3,
  };
}

function buildCoreBlankFiveConstruct(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextFive(state);
  const yStep = 5;
  const vals = makeUniqueScaledValues(survey.categories.length, 1, 9, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, minBar, total, diff } = statsOf(bars);
  const tableText = bars.map((b) => `${b.label}: ${b.value}`).join(' | ');

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Complete the bar chart below using this frequency table: [${tableText}]. Then calculate (a) the total ${survey.unit} and (b) the difference between the highest and lowest categories.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 50,
      yStep,
      bars,
      blankBarsInQuestion: true,
      alt: `Blank 5-bar chart for ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `Bars plotted accurately; (a) Total = ${total} ${survey.unit}; (b) Difference = ${diff} ${survey.unit} (${maxBar.label} − ${minBar.label})`,
    workingSteps: [
      `Plot bars at ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
      `Difference = ${maxBar.value} − ${minBar.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 4,
  };
}

function buildCoreCommunityResponsibility(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextEco(state);
  const yStep = 10;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 8, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const sorted = [...bars].sort((a, b) => b.value - a.value);
  const topTwoSum = sorted[0].value + sorted[1].value;
  const { total } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} (a) Find the combined total of the two highest categories (${sorted[0].label} and ${sorted[1].label}). (b) What is the grand total of all four categories? (c) Explain two ways students in ${island.display} can take responsibility to improve this community result.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 90,
      yStep,
      bars,
      alt: `Bar chart ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${topTwoSum} ${survey.unit}; (b) ${total} ${survey.unit}; (c) ${survey.actionHint}`,
    workingSteps: [
      `Top two categories: ${sorted[0].label} (${sorted[0].value}) + ${sorted[1].label} (${sorted[1].value}) = ${topTwoSum} ${survey.unit}.`,
      `Grand total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
      `Community action (CDH432.c): ${survey.actionHint}`,
    ],
    marks: 4,
  };
}

function buildCoreTargetShortfall(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextEco(state);
  const yStep = 5;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 8, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { total, minBar } = statsOf(bars);
  const goal = Math.ceil((total + rng.int(15, 35)) / 10) * 10;
  const shortfall = goal - total;

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} The school set a community goal of ${goal} ${survey.unit} in total. (a) How many ${survey.unit} have been recorded so far? (b) How many more ${survey.unit} are needed to reach the goal of ${goal}? (c) Which category currently has the lowest count?`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 45,
      yStep,
      bars,
      alt: `Bar chart ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} ${survey.unit}; (b) ${shortfall} ${survey.unit}; (c) ${minBar.label} (${minBar.value} ${survey.unit})`,
    workingSteps: [
      `Current total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
      `Shortfall = ${goal} − ${total} = ${shortfall} ${survey.unit}.`,
      `Lowest bar is ${minBar.label} at ${minBar.value} ${survey.unit}.`,
    ],
    marks: 3,
  };
}

function buildCoreDifferenceAndOrder(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextFive(state);
  const yStep = 4;
  const vals = makeUniqueScaledValues(survey.categories.length, 2, 9, yStep, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const sorted = [...bars].sort((a, b) => b.value - a.value);
  const { maxBar, minBar, diff } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} (a) Order the five categories from greatest to least. (b) Calculate the difference between the highest (${maxBar.label}) and lowest (${minBar.label}) bars.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 40,
      yStep,
      bars,
      alt: `Bar chart ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${sorted.map((b) => `${b.label} (${b.value})`).join(', ')}; (b) ${diff} ${survey.unit}`,
    workingSteps: [
      `Read all five bars and sort descending: ${sorted.map((b) => `${b.label} = ${b.value}`).join(' > ')}.`,
      `Difference = ${maxBar.value} − ${minBar.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeHalfwayStep10(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextEco(state);
  const yStep = 10;
  const vals = makeUniqueHalfwayValues(survey.categories.length, yStep, 3, 13, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, minBar, total, diff } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Notice that some bars end halfway between gridlines (each gridline step is ${yStep}). (a) Read all four values and find their total. (b) Find the range (difference between highest and lowest).`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 70,
      yStep,
      bars,
      alt: `Bar chart with halfway grid values for ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) Total = ${total} ${survey.unit} (${bars.map((b) => `${b.label} ${b.value}`).join(', ')}); (b) Range = ${diff} ${survey.unit}`,
    workingSteps: [
      `Halfway between two gridlines of step ${yStep} adds ${yStep / 2}. Values: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
      `Range = ${maxBar.value} − ${minBar.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 4,
  };
}

function buildChallengeHalfwayStep4(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextFive(state);
  const yStep = 4;
  const vals = makeUniqueHalfwayValues(survey.categories.length, yStep, 3, 13, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const sorted = [...bars].sort((a, b) => b.value - a.value);
  const top2 = sorted[0].value + sorted[1].value;
  const bot2 = sorted[sorted.length - 1].value + sorted[sorted.length - 2].value;
  const diffTopBot = top2 - bot2;
  const { total } = statsOf(bars);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Several bars sit halfway between gridlines of step ${yStep}. (a) Find the total across all five categories. (b) How many more ${survey.unit} are in the two highest categories combined than in the two lowest categories combined?`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 28,
      yStep,
      bars,
      alt: `5-bar chart with halfway values for ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} ${survey.unit}; (b) ${diffTopBot} ${survey.unit} (${top2} − ${bot2})`,
    workingSteps: [
      `Read each bar (halfway = +2): ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total}.`,
      `Top two (${sorted[0].label} + ${sorted[1].label}) = ${top2}; bottom two (${sorted[sorted.length - 2].label} + ${sorted[sorted.length - 1].label}) = ${bot2}; difference = ${top2} − ${bot2} = ${diffTopBot}.`,
    ],
    marks: 4,
  };
}

function buildChallengeMet2024Action(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bars = MET_2024_BARS.map((b) => ({ ...b }));
  const { maxBar, minBar, diff } = statsOf(bars);
  const secondCompare = rng.pick([bars[1], bars[2]]);
  const diff2 = round1(maxBar.value - secondCompare.value);

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${student} examines the Maldives Meteorological Service feels-like temperatures on 3 April 2024 (11:00 hrs): Hulhule' (46.3°C), L. Kadhdhoo (41.9°C), GDh. Kaadedhoo (43.6°C), and S. Gan (40.8°C). (a) Calculate the difference between ${maxBar.label} and ${minBar.label}, and between ${maxBar.label} and ${secondCompare.label}. (b) Propose two actions schools and island residents can take to stay safe and cool down hot islands.`,
    visual: {
      type: 'bar-chart',
      title: 'Feels-Like Temp: 3 Apr 2024',
      yLabel: 'Temperature (°C)',
      xLabel: 'Island',
      yMax: 50,
      yStep: 5,
      bars,
      alt: `Met Service 3 April 2024 bar chart: ${bars.map((b) => `${b.label} ${fmt1(b.value)}°C`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${fmt1(diff)}°C (${maxBar.label} − ${minBar.label}) and ${fmt1(diff2)}°C (${maxBar.label} − ${secondCompare.label}); (b) Plant shade trees, drink plenty of water, schedule outdoor PE earlier/later, and avoid midday sun.`,
    workingSteps: [
      `${maxBar.label} − ${minBar.label} = ${fmt1(maxBar.value)} − ${fmt1(minBar.value)} = ${fmt1(diff)}°C.`,
      `${maxBar.label} − ${secondCompare.label} = ${fmt1(maxBar.value)} − ${fmt1(secondCompare.value)} = ${fmt1(diff2)}°C.`,
      `Connect extreme heat data to student & community action (CDH432.c): shade-tree planting, hydration, and sun-safe timing.`,
    ],
    marks: 4,
  };
}

function buildChallengeBlankHalfway(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextHealth(state);
  const yStep = 10;
  const vals = makeUniqueHalfwayValues(survey.categories.length, yStep, 3, 13, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, minBar, total, diff } = statsOf(bars);
  const tableText = bars.map((b) => `${b.label}: ${b.value}`).join(' | ');

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} Plot this frequency table on the blank bar chart below (values ending in 5 sit halfway between gridlines): [${tableText}]. Then find the total and the range (highest − lowest).`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 70,
      yStep,
      bars,
      blankBarsInQuestion: true,
      alt: `Blank bar chart (step 10) for ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `Bars drawn accurately; Total = ${total} ${survey.unit}; Range = ${diff} ${survey.unit} (${maxBar.label} − ${minBar.label})`,
    workingSteps: [
      `Draw each bar carefully, placing multiples of 5 halfway between multiples of 10.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} ${survey.unit}.`,
      `Range = ${maxBar.value} − ${minBar.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 4,
  };
}

function buildChallengeEcoReduction(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextEco(state);
  const yStep = 20;
  // Values are multiples of 10 (halfway between step-20 gridlines), and all even so halving is exact!
  const vals = makeUniqueHalfwayValues(survey.categories.length, yStep, 2, 9, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, total } = statsOf(bars);
  const saved = maxBar.value / 2;
  const newTotal = total - saved;

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} (a) Find the current total across all four categories (step = ${yStep}). (b) If the school cuts the highest category (${maxBar.label}) in half next month, what would the new total be? (c) State two responsibilities students can share to achieve that reduction.`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 100,
      yStep,
      bars,
      alt: `Bar chart (step 20) for ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} ${survey.unit}; (b) ${newTotal} ${survey.unit} (saving ${saved}); (c) ${survey.actionHint}`,
    workingSteps: [
      `Read values: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}. Current total = ${total}.`,
      `Half of ${maxBar.label} (${maxBar.value}) = ${saved}. New total = ${total} − ${saved} = ${newTotal} ${survey.unit}.`,
      `Student responsibility (CDH432.c): ${survey.actionHint}`,
    ],
    marks: 4,
  };
}

function buildChallengeGoalAndCompare(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const survey = nextHealth(state);
  const yStep = 10;
  const vals = makeUniqueHalfwayValues(survey.categories.length, yStep, 2, 11, rng);
  const bars: BarDatum[] = survey.categories.map((label, i) => ({ label, value: vals[i] }));
  const { maxBar, minBar, total, diff } = statsOf(bars);
  const target = Math.ceil((total + rng.int(25, 55)) / 10) * 10;
  const needed = target - total;

  return {
    id: `cdh432-q${qNum}`,
    number: qNum,
    prompt: `${survey.contextSentence(island.display, student)} (a) Read all four bars (including halfway values) and find how many more ${survey.unit} are needed to reach a target of ${target}. (b) By how many does ${maxBar.label} exceed ${minBar.label}?`,
    visual: {
      type: 'bar-chart',
      title: survey.title,
      yLabel: survey.yLabel,
      xLabel: survey.xLabel,
      yMax: 60,
      yStep,
      bars,
      alt: `Bar chart (step 10) for ${survey.title}: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${needed} more ${survey.unit} (current total ${total}); (b) ${diff} ${survey.unit}`,
    workingSteps: [
      `Current total = ${bars.map((b) => b.value).join(' + ')} = ${total}.`,
      `More needed = ${target} − ${total} = ${needed} ${survey.unit}.`,
      `${maxBar.label} − ${minBar.label} = ${maxBar.value} − ${minBar.value} = ${diff} ${survey.unit}.`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (qNum: number, state: GenerationState, rng: Rng) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportReadMaxMin,
    buildSupportTotalAndDiff,
    buildSupportBlankConstruct,
    buildSupportMet2024Read,
    buildSupportCommunityAction,
    buildSupportCompareTwoBars,
  ],
  core: [
    buildCoreCombinedGroups,
    buildCoreMet2024Diff,
    buildCoreBlankFiveConstruct,
    buildCoreCommunityResponsibility,
    buildCoreTargetShortfall,
    buildCoreDifferenceAndOrder,
  ],
  challenge: [
    buildChallengeHalfwayStep10,
    buildChallengeMet2024Action,
    buildChallengeBlankHalfway,
    buildChallengeHalfwayStep4,
    buildChallengeEcoReduction,
    buildChallengeGoalAndCompare,
  ],
};

export const cdh432Generator: GeneratorModule = {
  outcomeCode: 'CDH432',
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
        item = { ...item, prompt: `Survey ${i + 1}: ${item.prompt}` };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Read the vertical scale carefully before reading or drawing each bar. Show your addition and subtraction working clearly.',
      core:
        'Interpret each scaled bar chart, compute totals and differences accurately, and use a ruler to draw bars cleanly from frequency tables.',
      challenge:
        'Interpolate halfway gridline values carefully, verify all totals and ranges, and back up your community recommendations with data from the chart.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How does checking the vertical scale first prevent mistakes when reading a bar chart?',
        'What actions can our school take after discovering the largest source of litter or heat in our data?',
        'When is a bar chart a clear way to share survey findings with an island community?',
      ],
    };
  },
};
