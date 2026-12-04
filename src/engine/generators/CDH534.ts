import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_HOTTEST_DAY_2024,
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
 * CDH534 (Grade 5 — Chance and Handling Data — Handling Data (H), NIE p. 56 & Lesson Plan p. 58–64):
 * "Gathers and organizes data, displays data in appropriate graphs; bar graphs, line graphs
 *  and Venn diagrams, interprets the results and solves the related problems."
 *
 * Covers NIE indicators CDH534.a–d:
 * - Uses bar-chart, line-graph, AND venn-diagram visuals in every tier
 * - Official MET_SERVICE_HOTTEST_DAY_2024 & MET_SERVICE_LAAMU_GAN_MONTHLY_MAX datasets
 * - Justifying graph choice: bar chart vs line graph vs Venn diagram (CDH534.c)
 * - Environmental & tree-planting island heat-mitigation reasoning (CDH534.d)
 */

interface BarDatum {
  label: string;
  value: number;
}

interface LinePoint {
  label: string;
  value: number;
}

const MET_2024_BARS: readonly BarDatum[] = [
  { label: "Hulhule'", value: MET_SERVICE_HOTTEST_DAY_2024.readings[0].tempC },
  { label: 'L. Kadhdhoo', value: MET_SERVICE_HOTTEST_DAY_2024.readings[1].tempC },
  { label: 'GDh. Kaadedhoo', value: MET_SERVICE_HOTTEST_DAY_2024.readings[2].tempC },
  { label: 'S. Gan', value: MET_SERVICE_HOTTEST_DAY_2024.readings[3].tempC },
];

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

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportMet2024Bar(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bars = MET_2024_BARS.map((b) => ({ ...b }));
  const compareIdx = rng.pick([1, 2, 3]);
  const other = bars[compareIdx];
  const diff = round1(bars[0].value - other.value);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} examines this Maldives Meteorological Service bar chart of feels-like temperatures on 3 April 2024 (11:00 hrs): Hulhule' (46.3°C), L. Kadhdhoo (41.9°C), GDh. Kaadedhoo (43.6°C), and S. Gan (40.8°C). (a) Which island had the highest feels-like temperature and which had the lowest? (b) How many °C hotter was Hulhule' than ${other.label}?`,
    visual: {
      type: 'bar-chart',
      title: 'Feels-Like Temp: 3 Apr 2024',
      yLabel: 'Temperature (°C)',
      xLabel: 'Island',
      yMax: 50,
      yStep: 5,
      bars,
      alt: `Bar chart of 3 April 2024 feels-like temperatures across four Maldivian islands.`,
    },
    answerLines: 3,
    answer: `(a) Highest: Hulhule' (46.3°C), Lowest: S. Gan (40.8°C); (b) ${fmt1(diff)}°C`,
    workingSteps: [
      `Highest bar is Hulhule' (46.3°C); lowest bar is S. Gan (40.8°C).`,
      `Difference = 46.3 − ${fmt1(other.value)} = ${fmt1(diff)}°C.`,
    ],
    marks: 3,
  };
}

function buildSupportLaamuGanLine(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const points = LAAMU_GAN_POINTS.map((p) => ({ ...p }));
  const checkMonth = rng.pick([points[0], points[3], points[9]]);
  const range = round1(31.6 - 30.5);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} reads the Maldives Meteorological Service line graph of maximum monthly temperatures in L. Gan. (a) What is the temperature in ${checkMonth.label}, and what is the yearly range (highest − lowest)? (b) Why is a line graph a better choice than a Venn diagram for this monthly temperature data?`,
    visual: {
      type: 'line-graph',
      title: 'Max Monthly Temp: L. Gan',
      yLabel: 'Temperature (°C)',
      yMin: 30.4,
      yMax: 31.8,
      yStep: 0.2,
      points,
      alt: `Line graph of L. Gan maximum monthly temperatures from Jan to Dec (30.4°C to 31.8°C).`,
    },
    answerLines: 3,
    answer: `(a) ${checkMonth.label}: ${fmt1(checkMonth.value)}°C, Range = ${fmt1(range)}°C (31.6 − 30.5); (b) A line graph shows continuous change over time (month by month), whereas a Venn diagram shows overlapping groups.`,
    workingSteps: [
      `Read ${checkMonth.label} = ${fmt1(checkMonth.value)}°C.`,
      `Range = Mar (31.6°C) − Sep/Nov (30.5°C) = ${fmt1(range)}°C.`,
      `Graph justification (CDH534.c): continuous time-series data is best shown with a line graph.`,
    ],
    marks: 3,
  };
}

function buildSupportVennClubs(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const island = nextIsland(state);
  const pool = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 8);
  const leftOnly = pool.slice(0, 3);
  const intersection = pool.slice(3, 5);
  const rightOnly = pool.slice(5, 8);
  const total = leftOnly.length + intersection.length + rightOnly.length;

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `This Venn diagram shows Grade 5 students in ${island.display} who joined the Eco Club and/or Swimming Club. (a) Who belongs to BOTH clubs? (b) How many students are in the Eco Club only? (c) How many students are shown in the Venn diagram altogether?`,
    visual: {
      type: 'venn-diagram',
      leftLabel: 'Eco Club',
      rightLabel: 'Swimming',
      leftOnly,
      intersection,
      rightOnly,
      alt: `Venn diagram of Eco Club and Swimming Club members in ${island.display}.`,
    },
    answerLines: 3,
    answer: `(a) ${intersection.join(' and ')} (${intersection.length} students); (b) ${leftOnly.length} students (${leftOnly.join(', ')}); (c) ${total} students`,
    workingSteps: [
      `Overlap (both clubs): ${intersection.join(', ')} → ${intersection.length} students.`,
      `Eco Club only (left crescent): ${leftOnly.join(', ')} → ${leftOnly.length} students.`,
      `Total = ${leftOnly.length} + ${intersection.length} + ${rightOnly.length} = ${total} students.`,
    ],
    marks: 3,
  };
}

function buildSupportTreePlantingBar(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const vals = rng.uniqueInts(4, 2, 8).map((v) => v * 5);
  const bars: BarDatum[] = [
    { label: 'Coconut', value: vals[0] },
    { label: 'Breadfruit', value: vals[1] },
    { label: 'Mango', value: vals[2] },
    { label: 'Hibiscus', value: vals[3] },
  ];
  const total = bars.reduce((a, b) => a + b.value, 0);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student}'s school in ${island.display} planted four types of shade trees to cool the island. (a) How many trees were planted altogether? (b) Why is a bar chart more suitable than a line graph for comparing these four tree types?`,
    visual: {
      type: 'bar-chart',
      title: `Shade Trees Planted: ${island.name}`,
      yLabel: 'Number of trees',
      xLabel: 'Tree type',
      yMax: 45,
      yStep: 5,
      bars,
      alt: `Bar chart of shade trees planted: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} trees; (b) Tree types are separate (discrete) categories, not continuous measurements over time, so a bar chart is best.`,
    workingSteps: [
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} trees.`,
      `Graph choice (CDH534.c): bar charts compare discrete categories clearly.`,
    ],
    marks: 3,
  };
}

function buildSupportVennNumbers(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const nums = rng.uniqueInts(8, 2, 24);
  const leftOnly = nums.filter((n) => n % 2 === 0 && n % 3 !== 0);
  const intersection = nums.filter((n) => n % 2 === 0 && n % 3 === 0);
  const rightOnly = nums.filter((n) => n % 2 !== 0 && n % 3 === 0);
  // Guarantee non-empty sets
  const safeLeft = leftOnly.length > 0 ? leftOnly : [4, 8];
  const safeInter = intersection.length > 0 ? intersection : [6, 12];
  const safeRight = rightOnly.length > 0 ? rightOnly : [9, 15];
  const total = safeLeft.length + safeInter.length + safeRight.length;

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} sorted numbers into the Venn diagram below (Even numbers and Multiples of 3). (a) List the numbers that are BOTH even and multiples of 3. (b) How many numbers are in the Venn diagram in total?`,
    visual: {
      type: 'venn-diagram',
      leftLabel: 'Even',
      rightLabel: 'Mult. of 3',
      leftOnly: safeLeft,
      intersection: safeInter,
      rightOnly: safeRight,
      alt: `Venn diagram sorting numbers into Even and Multiples of 3.`,
    },
    answerLines: 2,
    answer: `(a) ${safeInter.join(', ')}; (b) ${total} numbers`,
    workingSteps: [
      `The overlapping middle region holds numbers that are both even and multiples of 3: ${safeInter.join(', ')}.`,
      `Total = ${safeLeft.length} + ${safeInter.length} + ${safeRight.length} = ${total} numbers.`,
    ],
    marks: 2,
  };
}

function buildSupportRainfallLine(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const base = rng.int(6, 9) * 20;
  const points: LinePoint[] = [
    { label: 'May', value: base },
    { label: 'Jun', value: base + 40 },
    { label: 'Jul', value: base + 80 },
    { label: 'Aug', value: base + 80 },
    { label: 'Sep', value: base + 40 },
  ];
  const range = 80;

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} tracked monsoon rainfall in ${island.display} from May to Sep. (a) Between which two months did rainfall remain stable? (b) Find the rainfall range (highest − lowest).`,
    visual: {
      type: 'line-graph',
      title: `Rainfall in ${island.name}`,
      yLabel: 'Rainfall (mm)',
      yMin: 0,
      yMax: base + 120,
      yStep: 40,
      points,
      alt: `Line graph of rainfall May to Sep in ${island.display}.`,
    },
    answerLines: 2,
    answer: `(a) Jul to Aug (${base + 80} mm); (b) ${range} mm (${base + 80} − ${base})`,
    workingSteps: [
      `Jul and Aug both measure ${base + 80} mm (flat segment = remains stable).`,
      `Range = ${base + 80} − ${base} = ${range} mm.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreMet2024BarJustify(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bars = MET_2024_BARS.map((b) => ({ ...b }));
  const [i1, i2] = rng.pick([
    [0, 3],
    [0, 1],
    [2, 3],
  ]);
  const diff = round1(Math.abs(bars[i1].value - bars[i2].value));

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} presents the Maldives Meteorological Service feels-like temperatures for 3 April 2024 (11:00 hrs): Hulhule' (46.3°C), L. Kadhdhoo (41.9°C), GDh. Kaadedhoo (43.6°C), and S. Gan (40.8°C). (a) Calculate the exact difference between ${bars[i1].label} and ${bars[i2].label}. (b) Justify why a bar chart is the most appropriate display for comparing these four separate islands at one moment in time.`,
    visual: {
      type: 'bar-chart',
      title: 'Feels-Like Temp: 3 Apr 2024',
      yLabel: 'Temperature (°C)',
      xLabel: 'Island',
      yMax: 50,
      yStep: 5,
      bars,
      alt: `Bar chart of 3 April 2024 feels-like temperatures for 4 Maldivian islands.`,
    },
    answerLines: 3,
    answer: `(a) ${fmt1(diff)}°C; (b) A bar chart compares separate (discrete) locations cleanly at a single time; connecting different islands with a line would wrongly imply continuous change between places.`,
    workingSteps: [
      `Difference = |${fmt1(bars[i1].value)} − ${fmt1(bars[i2].value)}| = ${fmt1(diff)}°C.`,
      `Graph justification (CDH534.c): discrete categories (islands) at one time belong on a bar chart.`,
    ],
    marks: 3,
  };
}

function buildCoreLaamuGanLineJustify(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const points = LAAMU_GAN_POINTS.map((p) => ({ ...p }));
  const range = round1(31.6 - 30.5);
  const febMarRise = round1(31.6 - 31.1);
  const focus = rng.pick(['bar chart', 'Venn diagram']);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} examines the official Maldives Meteorological Service line graph for L. Gan maximum monthly temperatures. (a) Calculate the yearly temperature range and the steepest monthly rise (Feb to Mar). (b) Justify why a line graph is preferred over a ${focus} for showing L. Gan's monthly temperatures across a full year.`,
    visual: {
      type: 'line-graph',
      title: 'Max Monthly Temp: L. Gan',
      yLabel: 'Temperature (°C)',
      yMin: 30.4,
      yMax: 31.8,
      yStep: 0.2,
      points,
      alt: `Official L. Gan maximum monthly temperature line graph (Jan–Dec).`,
    },
    answerLines: 3,
    answer: `(a) Range = ${fmt1(range)}°C (31.6 − 30.5), Feb–Mar rise = +${fmt1(febMarRise)}°C; (b) A line graph shows continuous change and seasonal trends over time clearly, which a ${focus} cannot show as effectively.`,
    workingSteps: [
      `Max = 31.6°C (Mar), Min = 30.5°C (Sep & Nov) → Range = 1.1°C.`,
      `Feb (31.1°C) to Mar (31.6°C) = +0.5°C (steepest monthly rise).`,
      `Graph justification (CDH534.c): continuous monthly temperature trends require a line graph.`,
    ],
    marks: 4,
  };
}

function buildCoreVennEcoHabits(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const island = nextIsland(state);
  const leftCount = rng.int(5, 9);
  const bothCount = rng.int(4, 7);
  const rightCount = rng.int(4, 8);
  const total = leftCount + bothCount + rightCount;
  const onlyOne = leftCount + rightCount;

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `A Grade 5 eco-survey in ${island.display} recorded students who bring a Reusable Bottle and/or Walk/Cycle to school. (a) How many students were surveyed in this Venn diagram altogether? (b) How many students do ONLY ONE of these eco-habits? (c) Explain why a Venn diagram is better than a bar chart for showing this survey.`,
    visual: {
      type: 'venn-diagram',
      leftLabel: 'Reuse Bottle',
      rightLabel: 'Walk / Cycle',
      leftOnly: [leftCount],
      intersection: [bothCount],
      rightOnly: [rightCount],
      alt: `Venn diagram with counts: Reusable Bottle only ${leftCount}, both ${bothCount}, Walk/Cycle only ${rightCount}.`,
    },
    answerLines: 3,
    answer: `(a) ${total} students; (b) ${onlyOne} students (${leftCount} + ${rightCount}); (c) A Venn diagram clearly shows the overlap of students who belong to both groups without double-counting them.`,
    workingSteps: [
      `Total = ${leftCount} + ${bothCount} + ${rightCount} = ${total} students.`,
      `Only one habit = ${leftCount} + ${rightCount} = ${onlyOne} students.`,
      `Graph choice (CDH534.c): Venn diagrams display overlapping memberships clearly.`,
    ],
    marks: 4,
  };
}

function buildCoreBlankTreeMitigation(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const vals = rng.uniqueInts(4, 3, 9).map((v) => v * 5);
  const bars: BarDatum[] = [
    { label: 'Coconut', value: vals[0] },
    { label: 'Breadfruit', value: vals[1] },
    { label: 'Banyan', value: vals[2] },
    { label: 'Sea Almond', value: vals[3] },
  ];
  const total = bars.reduce((a, b) => a + b.value, 0);
  const tableText = bars.map((b) => `${b.label}: ${b.value}`).join(' | ');

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `To cool hot streets in ${island.display}, ${student}'s school planted shade trees: [${tableText}]. (a) Plot these four bars on the blank bar chart below and find the total planted. (b) Explain two ways planting shade trees helps reduce island heat (CDH534.d).`,
    visual: {
      type: 'bar-chart',
      title: `Tree-Planting Drive: ${island.name}`,
      yLabel: 'Trees planted',
      xLabel: 'Species',
      yMax: 50,
      yStep: 5,
      bars,
      blankBarsInQuestion: true,
      alt: `Blank bar chart for ${island.display} tree-planting drive: ${tableText}.`,
    },
    answerLines: 3,
    answer: `(a) Bars plotted accurately; Total = ${total} trees; (b) Tree canopies block direct sunlight, cool pavements/soil, and release cooling moisture (transpiration), making outdoor spaces safer on hot days.`,
    workingSteps: [
      `Plot each species bar accurately: ${tableText}.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total} trees.`,
      `Environmental heat mitigation (CDH534.d): shade canopies lower ground/air temperatures and protect students from heat stress.`,
    ],
    marks: 4,
  };
}

function buildCoreBlankTempLine(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const start = rng.int(29, 31);
  const points: LinePoint[] = [
    { label: '08:00', value: start },
    { label: '10:00', value: start + 2 },
    { label: '12:00', value: start + 5 },
    { label: '14:00', value: start + 5 },
    { label: '16:00', value: start + 3 },
  ];
  const range = 5;
  const tableText = points.map((p) => `${p.label}: ${p.value}°C`).join(' | ');

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} measured outdoor playground temperature in ${island.display}: [${tableText}]. (a) Plot and connect the 5 points on the blank line graph below. (b) Find the temperature range and recommend the safest time for outdoor PE.`,
    visual: {
      type: 'line-graph',
      title: `Playground Temp: ${island.name}`,
      yLabel: 'Temperature (°C)',
      yMin: start - 1,
      yMax: start + 7,
      yStep: 2,
      points,
      blankPointsInQuestion: true,
      alt: `Blank line graph for playground temperature in ${island.display}: ${tableText}.`,
    },
    answerLines: 3,
    answer: `(a) All 5 points plotted and joined; (b) Range = ${range}°C (${start + 5}°C − ${start}°C); safest PE time is 08:00 (${start}°C) before midday peak heat (${start + 5}°C at 12:00–14:00).`,
    workingSteps: [
      `Plot all 5 points and connect with straight segments.`,
      `Range = ${start + 5} − ${start} = ${range}°C.`,
      `08:00 is coolest (${start}°C), avoiding peak midday heat (12:00–14:00).`,
    ],
    marks: 4,
  };
}

function buildCoreVennSortNumbers(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const list = rng.shuffle([3, 4, 6, 8, 9, 12, 14, 15, 18, 20]).slice(0, 8).sort((a, b) => a - b);
  const leftOnly = list.filter((n) => n % 2 === 0 && n % 3 !== 0);
  const intersection = list.filter((n) => n % 2 === 0 && n % 3 === 0);
  const rightOnly = list.filter((n) => n % 2 !== 0 && n % 3 === 0);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} wants to sort these numbers into the blank Venn diagram below (Even numbers and Multiples of 3): ${list.join(', ')}. Place every number in the correct region and state how many belong to the overlap (both sets).`,
    visual: {
      type: 'venn-diagram',
      leftLabel: 'Even',
      rightLabel: 'Mult. of 3',
      leftOnly,
      intersection,
      rightOnly,
      hideEntries: true,
      alt: `Blank Venn diagram for sorting ${list.join(', ')} into Even and Multiples of 3.`,
    },
    answerLines: 2,
    answer: `Even only: ${leftOnly.join(', ') || 'none'}; Both (multiples of 6): ${intersection.join(', ') || 'none'} (${intersection.length}); Mult. of 3 only: ${rightOnly.join(', ') || 'none'}`,
    workingSteps: [
      `Test each number for divisibility by 2 (Even) and by 3 (Multiple of 3).`,
      `Numbers divisible by both 2 and 3 (multiples of 6) go in the intersection: ${intersection.join(', ') || 'none'}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeMet2024HeatAction(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bars = MET_2024_BARS.map((b) => ({ ...b }));
  const diffGan = round1(bars[0].value - bars[3].value); // 5.5
  const diffKad = round1(bars[0].value - bars[1].value); // 4.4
  const diffKaa = round1(bars[0].value - bars[2].value); // 2.7
  const focusIsland = rng.pick([
    { label: 'L. Kadhdhoo', diff: diffKad },
    { label: 'GDh. Kaadedhoo', diff: diffKaa },
  ]);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} analyses the official Maldives Meteorological Service feels-like temperatures on 3 April 2024 (11:00 hrs): Hulhule' (46.3°C), L. Kadhdhoo (41.9°C), GDh. Kaadedhoo (43.6°C), and S. Gan (40.8°C). (a) Calculate how much hotter Hulhule' felt than S. Gan AND than ${focusIsland.label}. (b) Explain why heavily paved urban islands feel hotter than greener islands, and propose two community tree-planting / heat-mitigation responsibilities (CDH534.d).`,
    visual: {
      type: 'bar-chart',
      title: 'Feels-Like Temp: 3 Apr 2024',
      yLabel: 'Temperature (°C)',
      xLabel: 'Island',
      yMax: 50,
      yStep: 5,
      bars,
      alt: `Official 3 April 2024 feels-like temperature bar chart for 4 Maldivian islands.`,
    },
    answerLines: 4,
    answer: `(a) ${fmt1(diffGan)}°C hotter than S. Gan and ${fmt1(focusIsland.diff)}°C hotter than ${focusIsland.label}; (b) Concrete/asphalt traps heat with less shade; plant native shade trees, protect green spaces, and organise student watering/care rosters.`,
    workingSteps: [
      `Hulhule' − S. Gan = 46.3 − 40.8 = ${fmt1(diffGan)}°C.`,
      `Hulhule' − ${focusIsland.label} = ${fmt1(focusIsland.diff)}°C.`,
      `Heat mitigation (CDH534.d): dense tree cover shades roads/schoolyards and cools the surrounding air.`,
    ],
    marks: 4,
  };
}

function buildChallengeLaamuGanCompareTrends(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const points = LAAMU_GAN_POINTS.map((p) => ({ ...p }));
  const janToMar = round1(points[2].value - points[0].value); // 0.9
  const marToSep = round1(points[2].value - points[8].value); // 1.1
  const diffTrend = round1(marToSep - janToMar); // 0.2
  const schoolAction = rng.pick([
    'planting shade trees before the hot Feb–May season',
    'scheduling outdoor sports early in the morning during Feb–May',
  ]);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} investigates the official L. Gan maximum monthly temperature line graph. (a) Compare the temperature rise from Jan (30.7°C) to Mar (31.6°C) with the temperature fall from Mar (31.6°C) to Sep (30.5°C): which change is larger, and by how many °C? (b) Justify why a line graph (rather than a bar chart or Venn diagram) is best here, and explain how this trend supports ${schoolAction}.`,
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
    answer: `(a) Jan–Mar rise = +${fmt1(janToMar)}°C, Mar–Sep fall = −${fmt1(marToSep)}°C; the Mar–Sep fall is larger by ${fmt1(diffTrend)}°C; (b) A line graph shows continuous seasonal change clearly, helping schools plan ${schoolAction}.`,
    workingSteps: [
      `Jan to Mar rise = 31.6 − 30.7 = 0.9°C.`,
      `Mar to Sep fall = 31.6 − 30.5 = 1.1°C; difference = 1.1 − 0.9 = 0.2°C.`,
      `Justify line graph (CDH534.c) and connect seasonal peak to heat-mitigation planning (CDH534.d).`,
    ],
    marks: 4,
  };
}

function buildChallengeVennMultiStep(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const island = nextIsland(state);
  const leftOnly = rng.int(7, 12);
  const both = rng.int(5, 9);
  const rightOnly = rng.int(6, 11);
  const total = leftOnly + both + rightOnly;
  const ecoTotal = leftOnly + both;
  const mediaTotal = rightOnly + both;
  const diffOnly = Math.abs(leftOnly - rightOnly);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `This Venn diagram shows Grade 5 students in ${island.display} participating in Tree Planting and/or Beach Clean-Up. (a) Find the total students in Tree Planting (including both), the total in Beach Clean-Up (including both), and the grand total of distinct students. (b) Why would adding ${ecoTotal} + ${mediaTotal} give the wrong grand total, and how does the Venn diagram prevent this error?`,
    visual: {
      type: 'venn-diagram',
      leftLabel: 'Tree Plant',
      rightLabel: 'Beach Clean',
      leftOnly: [leftOnly],
      intersection: [both],
      rightOnly: [rightOnly],
      alt: `Venn diagram of Tree Planting (${leftOnly} only, ${both} both) and Beach Clean-Up (${rightOnly} only).`,
    },
    answerLines: 4,
    answer: `(a) Tree Planting = ${ecoTotal}, Beach Clean-Up = ${mediaTotal}, Grand total = ${total} (difference between only-groups = ${diffOnly}); (b) Adding ${ecoTotal} + ${mediaTotal} = ${ecoTotal + mediaTotal} double-counts the ${both} students in the overlap; subtracting ${both} gives ${total}.`,
    workingSteps: [
      `Tree Planting total = ${leftOnly} + ${both} = ${ecoTotal}.`,
      `Beach Clean-Up total = ${rightOnly} + ${both} = ${mediaTotal}.`,
      `Distinct students = ${leftOnly} + ${both} + ${rightOnly} = ${total} (= ${ecoTotal} + ${mediaTotal} − ${both}).`,
    ],
    marks: 4,
  };
}

function buildChallengeGraphSelectionCritique(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const vals = rng.uniqueInts(4, 3, 9).map((v) => v * 10);
  const bars: BarDatum[] = [
    { label: 'Grade 2', value: vals[0] },
    { label: 'Grade 3', value: vals[1] },
    { label: 'Grade 4', value: vals[2] },
    { label: 'Grade 5', value: vals[3] },
  ];
  const total = bars.reduce((a, b) => a + b.value, 0);
  const maxVal = Math.max(...vals);
  const minVal = Math.min(...vals);
  const range = maxVal - minVal;

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} has three school data projects in ${island.display}: (1) Bottles recycled by each grade (shown below), (2) Classroom temperature measured every hour from 08:00 to 16:00, and (3) Students who like Swimming, Football, or both. (a) Choose the best display (bar chart, line graph, or Venn diagram) for each project and justify each choice. (b) From the bar chart below, find the total bottles and the range.`,
    visual: {
      type: 'bar-chart',
      title: 'Bottles Recycled by Grade',
      yLabel: 'Bottles',
      xLabel: 'Grade',
      yMax: 100,
      yStep: 20,
      bars,
      alt: `Bar chart of bottles recycled by grade: ${bars.map((b) => `${b.label} = ${b.value}`).join(', ')}.`,
    },
    answerLines: 4,
    answer: `(a) (1) Bar chart (discrete categories), (2) Line graph (continuous change over time), (3) Venn diagram (overlapping groups); (b) Total = ${total} bottles, Range = ${range} bottles`,
    workingSteps: [
      `Match display to data type (CDH534.c): discrete categories → bar chart; continuous time series → line graph; overlapping sets → Venn diagram.`,
      `Total = ${bars.map((b) => b.value).join(' + ')} = ${total}; Range = ${maxVal} − ${minVal} = ${range}.`,
    ],
    marks: 4,
  };
}

function buildChallengeShadeCoolingLine(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const start = rng.int(34, 37);
  const points: LinePoint[] = [
    { label: 'Yr 1', value: start },
    { label: 'Yr 2', value: start - 1 },
    { label: 'Yr 3', value: start - 2 },
    { label: 'Yr 4', value: start - 4 },
    { label: 'Yr 5', value: start - 5 },
  ];
  const drop = 5;

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `After planting shade trees along a school walkway in ${island.display}, ${student}'s science club recorded average midday surface temperature over 5 years. (a) Calculate the total decrease from Yr 1 (${start}°C) to Yr 5 (${start - 5}°C) and identify the steepest one-year drop. (b) Explain how this line graph proves that long-term tree care helps cool an island (CDH534.d).`,
    visual: {
      type: 'line-graph',
      title: 'Shaded Walkway Temp (5 Yrs)',
      yLabel: 'Temperature (°C)',
      yMin: start - 6,
      yMax: start + 2,
      yStep: 2,
      points,
      alt: `Line graph showing 5-year cooling of a shaded walkway from ${start}°C to ${start - 5}°C.`,
    },
    answerLines: 3,
    answer: `(a) Total decrease = ${drop}°C; steepest drop is Yr 3 to Yr 4 (−2°C); (b) As tree canopies grew wider each year, they blocked more sunlight and steadily lowered walkway temperatures by ${drop}°C.`,
    workingSteps: [
      `Total decrease = ${start} − ${start - 5} = ${drop}°C.`,
      `Yearly drops: Yr 1–2 (−1°C), Yr 2–3 (−1°C), Yr 3–4 (−2°C, steepest), Yr 4–5 (−1°C).`,
      `Environmental conclusion (CDH534.d): caring for trees over several years produces measurable island cooling.`,
    ],
    marks: 4,
  };
}

function buildChallengeVennFactorsEven(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const target = rng.pick([24, 36]);
  const pool =
    target === 24
      ? [2, 3, 4, 6, 8, 10, 12, 14]
      : [2, 3, 4, 6, 9, 10, 12, 18];
  const leftOnly = pool.filter((n) => target % n === 0 && n % 2 !== 0);
  const intersection = pool.filter((n) => target % n === 0 && n % 2 === 0);
  const rightOnly = pool.filter((n) => target % n !== 0 && n % 2 === 0);

  return {
    id: `cdh534-q${qNum}`,
    number: qNum,
    prompt: `${student} sorts these 8 numbers into the blank Venn diagram below (Factors of ${target} and Even numbers): ${pool.join(', ')}. (a) Place every number in its exact region. (b) State how many numbers are even factors of ${target}.`,
    visual: {
      type: 'venn-diagram',
      leftLabel: `Factor of ${target}`,
      rightLabel: 'Even',
      leftOnly,
      intersection,
      rightOnly,
      hideEntries: true,
      alt: `Blank Venn diagram for sorting ${pool.join(', ')} into Factors of ${target} and Even numbers.`,
    },
    answerLines: 3,
    answer: `(a) Factor of ${target} only: ${leftOnly.join(', ')}; Both (even factors): ${intersection.join(', ')}; Even only: ${rightOnly.join(', ')}; (b) ${intersection.length} even factors`,
    workingSteps: [
      `Check which numbers divide ${target} evenly: ${[...leftOnly, ...intersection].sort((a, b) => a - b).join(', ')}.`,
      `Even factors go in the intersection: ${intersection.join(', ')} (${intersection.length} numbers).`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (qNum: number, state: GenerationState, rng: Rng) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportMet2024Bar,
    buildSupportLaamuGanLine,
    buildSupportVennClubs,
    buildSupportTreePlantingBar,
    buildSupportVennNumbers,
    buildSupportRainfallLine,
  ],
  core: [
    buildCoreMet2024BarJustify,
    buildCoreLaamuGanLineJustify,
    buildCoreVennEcoHabits,
    buildCoreBlankTreeMitigation,
    buildCoreBlankTempLine,
    buildCoreVennSortNumbers,
  ],
  challenge: [
    buildChallengeMet2024HeatAction,
    buildChallengeLaamuGanCompareTrends,
    buildChallengeVennMultiStep,
    buildChallengeGraphSelectionCritique,
    buildChallengeShadeCoolingLine,
    buildChallengeVennFactorsEven,
  ],
};

export const cdh534Generator: GeneratorModule = {
  outcomeCode: 'CDH534',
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
        item = { ...item, prompt: `Data Investigation ${i + 1}: ${item.prompt}` };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Read each bar chart, line graph, and Venn diagram carefully. Check axis scales and overlapping regions before answering.',
      core:
        'Interpret and construct bar charts, line graphs, and Venn diagrams, and always explain why each display fits the data.',
      challenge:
        'Analyse official Maldives Meteorological Service datasets, justify graph choices, and propose evidence-based tree-planting and heat-mitigation actions.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How do you decide whether a dataset is best displayed as a bar chart, a line graph, or a Venn diagram?',
        'What does the official 2024 Maldives Meteorological Service temperature data tell us about why shade trees matter on islands?',
        'Why can adding the totals of two circles in a Venn diagram give the wrong grand total if you forget the intersection?',
      ],
    };
  },
};
