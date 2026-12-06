import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX,
  type MaldivianIsland,
} from '../../data/maldivesContext';
import { simplifyFraction } from '../fractions';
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
 * CDH632 (Grade 6 — Chance and Handling Data — Handling Data (H), NIE p. 64):
 * "Conduct simple surveys on school or community issues (e.g., environmental issues),
 *  display the data using appropriate graphs; bar charts, line graphs and Venn diagrams,
 *  and solve problems based on the data."
 *
 * Covers NIE indicators CDH632.a–e across ALL FOUR visuals in every tier:
 * - `bar-chart`: Coral reef cleanup, plastic reduction, solar energy, island biodiversity
 * - `line-graph`: Rainwater harvesting storage, Maldives Meteorological Service temperature/rainfall trends
 * - `venn-diagram`: Community eco-pledges & conservation club overlaps (including double-counting traps)
 * - `pie-chart`: Environmental survey breakdowns with STRICT exact whole-number central angles summing to 360°
 * - Explicit chart-choice justification (CDH632.c) & community environmental conclusions.
 */

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmt1(n: number): string {
  return round1(n).toFixed(1);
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
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportReefCleanupBar(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const vals = rng.uniqueInts(4, 3, 9).map((v) => v * 5);
  const bars = [
    { label: 'Bottles', value: vals[0] },
    { label: 'Nets', value: vals[1] },
    { label: 'Cans', value: vals[2] },
    { label: 'Wrappers', value: vals[3] },
  ];
  const total = vals.reduce((a, b) => a + b, 0);
  const sorted = [...bars].sort((a, b) => b.value - a.value);
  const diff = sorted[0].value - sorted[3].value;

  return {
    signature: `sup-bar:${vals.join('-')}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student}'s eco-club in ${island.display} conducted a coral reef beach cleanup and plotted the items collected on this bar chart. (a) How many waste items were removed altogether? (b) Which item was collected most and which least, and what is the difference between them?`,
      visual: {
        type: 'bar-chart',
        title: `Reef Cleanup: ${island.name}`,
        yLabel: 'Items collected',
        xLabel: 'Waste type',
        yMax: 50,
        yStep: 5,
        bars,
        alt: `Bar chart of reef cleanup items in ${island.display}: ${bars.map((b) => `${b.label} ${b.value}`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `(a) ${total} items; (b) Most: ${sorted[0].label} (${sorted[0].value}), Least: ${sorted[3].label} (${sorted[3].value}), Difference = ${diff}`,
      workingSteps: [
        `Total items = ${vals.join(' + ')} = ${total}.`,
        `Most = ${sorted[0].label} (${sorted[0].value}); Least = ${sorted[3].label} (${sorted[3].value}).`,
        `Difference = ${sorted[0].value} − ${sorted[3].value} = ${diff} items.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportRainwaterLine(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const base = rng.pick([400, 500, 600] as const);
  const points = [
    { label: 'May', value: base },
    { label: 'Jun', value: base + 150 },
    { label: 'Jul', value: base + 250 },
    { label: 'Aug', value: base + 250 },
    { label: 'Sep', value: base + 100 },
  ];
  const range = 250;

  return {
    signature: `sup-line:${base}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} monitored a school rainwater harvesting tank in ${island.display} from May to Sep. (a) In which months did the tank hold the most rainwater, and what is the range (highest − lowest)? (b) Why is a line graph a better choice than a pie chart for tracking tank water over months?`,
      visual: {
        type: 'line-graph',
        title: `Rainwater Tank: ${island.name}`,
        yLabel: 'Water (litres)',
        yMin: base - 100,
        yMax: base + 350,
        yStep: 50,
        points,
        alt: `Line graph of rainwater tank levels in ${island.display} from May (${base} L) to Sep (${base + 100} L).`,
      },
      answerLines: 3,
      answer: `(a) Jul and Aug (${base + 250} L); Range = ${range} L (${base + 250} − ${base}); (b) A line graph shows continuous change over time, while a pie chart shows parts of one whole.`,
      workingSteps: [
        `Peak water level = ${base + 250} L in Jul and Aug; lowest = ${base} L in May.`,
        `Range = ${base + 250} − ${base} = ${range} L.`,
        `Time-series measurements belong on a line graph (CDH632.c).`,
      ],
      marks: 3,
    },
  };
}

function buildSupportEcoVenn(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const leftOnly = rng.int(5, 9);
  const both = rng.int(4, 7);
  const rightOnly = rng.int(5, 8);
  const total = leftOnly + both + rightOnly;

  return {
    signature: `sup-venn:${leftOnly}:${both}:${rightOnly}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `Grade 6 students in ${island.display} were surveyed about two plastic-reduction habits: bringing a Reusable Bottle and using a Cloth Bag. (a) How many students do BOTH habits? (b) How many students use a Cloth Bag ONLY? (c) How many students are shown in this Venn diagram in total?`,
      visual: {
        type: 'venn-diagram',
        leftLabel: 'Reuse Bottle',
        rightLabel: 'Cloth Bag',
        leftOnly: [leftOnly],
        intersection: [both],
        rightOnly: [rightOnly],
        alt: `Venn diagram of plastic-reduction habits: Reuse Bottle only ${leftOnly}, both ${both}, Cloth Bag only ${rightOnly}.`,
      },
      answerLines: 3,
      answer: `(a) ${both} students; (b) ${rightOnly} students; (c) ${total} students`,
      workingSteps: [
        `Middle overlap (both habits) = ${both} students.`,
        `Right-only crescent (Cloth Bag only) = ${rightOnly} students.`,
        `Total distinct students = ${leftOnly} + ${both} + ${rightOnly} = ${total}.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportEcoPie(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const splits = [
    { total: 20, counts: [10, 5, 3, 2] as const },
    { total: 40, counts: [20, 10, 6, 4] as const },
    { total: 60, counts: [30, 15, 9, 6] as const },
  ];
  const sp = rng.pick(splits);
  const ds = buildValidatedPieDataset(
    [
      { label: 'Plastic', value: sp.counts[0] },
      { label: 'Organic', value: sp.counts[1] },
      { label: 'Paper', value: sp.counts[2] },
      { label: 'Metal', value: sp.counts[3] },
    ],
    true,
  );

  return {
    signature: `sup-pie:${sp.total}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `A school waste audit in ${island.display} weighed ${ds.total} kg of island waste, displayed in the pie chart below. (a) What fraction and percentage of the waste is Plastic? (b) Find the central angle of Plastic and Organic in degrees.`,
      visual: {
        type: 'pie-chart',
        title: `School Waste Audit (${ds.total} kg)`,
        totalLabel: `Total = ${ds.total} kg`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${ds.total} kg school waste audit: ${ds.sectors.map((s) => `${s.label} ${s.value} kg`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `(a) Plastic = ${ds.sectors[0].fractionText} = ${ds.sectors[0].percent}%; (b) Plastic = ${ds.sectors[0].degrees}°, Organic = ${ds.sectors[1].degrees}°`,
      workingSteps: [
        `Plastic = ${ds.sectors[0].value}/${ds.total} = ${ds.sectors[0].fractionText} = ${ds.sectors[0].percent}%.`,
        `Plastic angle = (${ds.sectors[0].value}/${ds.total}) × 360° = ${ds.sectors[0].degrees}°; Organic angle = (${ds.sectors[1].value}/${ds.total}) × 360° = ${ds.sectors[1].degrees}°.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportSolarBar(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const vals = rng.uniqueInts(4, 2, 8).map((v) => v * 10);
  const bars = [
    { label: 'School', value: vals[0] },
    { label: 'Clinic', value: vals[1] },
    { label: 'Council', value: vals[2] },
    { label: 'Mosque', value: vals[3] },
  ];
  const total = vals.reduce((a, b) => a + b, 0);

  return {
    signature: `sup-solar:${vals.join('-')}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} surveyed solar panels installed on 4 community buildings (shown below). (a) Find the total number of solar panels across all four buildings. (b) Explain why a bar chart is suitable for comparing these 4 separate buildings.`,
      visual: {
        type: 'bar-chart',
        title: 'Community Solar Panels',
        yLabel: 'Panels installed',
        xLabel: 'Building',
        yMax: 90,
        yStep: 10,
        bars,
        alt: `Bar chart of community solar panels: ${bars.map((b) => `${b.label} ${b.value}`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `(a) ${total} solar panels; (b) The 4 buildings are separate (discrete) categories, so a bar chart compares their counts clearly.`,
      workingSteps: [
        `Total panels = ${vals.join(' + ')} = ${total}.`,
        `Discrete category totals are compared cleanly on a bar chart (CDH632.c).`,
      ],
      marks: 3,
    },
  };
}

function buildSupportBiodiversityPie(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const splits = [
    { total: 24, counts: [12, 6, 4, 2] as const },
    { total: 36, counts: [18, 9, 6, 3] as const },
  ];
  const sp = rng.pick(splits);
  const ds = buildValidatedPieDataset([
    { label: 'Reef Fish', value: sp.counts[0] },
    { label: 'Crabs', value: sp.counts[1] },
    { label: 'Seabirds', value: sp.counts[2] },
    { label: 'Turtles', value: sp.counts[3] },
  ]);

  return {
    signature: `sup-bio-pie:${sp.total}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `During an island biodiversity walk in ${island.display}, students recorded ${ds.total} wildlife sightings in this pie chart. (a) What fraction of all sightings were Reef Fish, and what fraction were Turtles? (b) Find the central angle for Seabirds.`,
      visual: {
        type: 'pie-chart',
        title: `Island Biodiversity (${ds.total})`,
        totalLabel: `Total = ${ds.total} sightings`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${ds.total} biodiversity sightings: ${ds.sectors.map((s) => `${s.label} ${s.value}`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `(a) Reef Fish = ${ds.sectors[0].fractionText}, Turtles = ${ds.sectors[3].fractionText}; (b) Seabirds = ${ds.sectors[2].degrees}°`,
      workingSteps: [
        `Reef Fish = ${ds.sectors[0].value}/${ds.total} = ${ds.sectors[0].fractionText}; Turtles = ${ds.sectors[3].value}/${ds.total} = ${ds.sectors[3].fractionText}.`,
        `Seabirds angle = (${ds.sectors[2].value} ÷ ${ds.total}) × 360° = ${ds.sectors[2].degrees}°.`,
      ],
      marks: 3,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCorePlasticReductionPie(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const splits = [
    { total: 40, counts: [16, 10, 8, 6] as const },
    { total: 60, counts: [24, 15, 12, 9] as const },
    { total: 90, counts: [36, 27, 18, 9] as const },
    { total: 120, counts: [48, 30, 24, 18] as const },
  ];
  const sp = rng.pick(splits);
  const ds = buildValidatedPieDataset(
    [
      { label: 'Bottles', value: sp.counts[0] },
      { label: 'Bags', value: sp.counts[1] },
      { label: 'Straws', value: sp.counts[2] },
      { label: 'Cups', value: sp.counts[3] },
    ],
    true,
  );

  return {
    signature: `core-pie-plastic:${sp.total}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} led a community plastic-reduction survey in ${island.display} (${ds.total} single-use items avoided in one week). (a) Calculate the exact percentage AND central angle (in degrees) for all 4 categories. (b) Based on the pie chart, which two items should the island council target first, and what combined percentage do they represent?`,
      visual: {
        type: 'pie-chart',
        title: `Plastic Avoided: ${island.name}`,
        totalLabel: `Total = ${ds.total} items`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${ds.total} plastic items avoided in ${island.display}.`,
      },
      answerLines: 4,
      answer: `(a) ${ds.sectors.map((s) => `${s.label}: ${s.percent}% (${s.degrees}°)`).join(', ')}; (b) Target Bottles and Bags first — together they account for ${ds.sectors[0].percent! + ds.sectors[1].percent!}% (${ds.sectors[0].value + ds.sectors[1].value} of ${ds.total} items).`,
      workingSteps: [
        ...ds.sectors.map(
          (s) => `${s.label}: (${s.value}/${ds.total}) × 100% = ${s.percent}%; (${s.value}/${ds.total}) × 360° = ${s.degrees}°.`,
        ),
        `Top two items (Bottles + Bags) = ${ds.sectors[0].percent}% + ${ds.sectors[1].percent}% = ${ds.sectors[0].percent! + ds.sectors[1].percent!}%.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreMetTempLine(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const startIdx = rng.pick([0, 2, 4, 6] as const);
  const slice = MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months.slice(startIdx, startIdx + 6);
  const vals = slice.map((m) => m.tempC);
  const maxVal = Math.max(...vals);
  const minVal = Math.min(...vals);
  const range = round1(maxVal - minVal);
  const hottest = slice.find((m) => m.tempC === maxVal)!;
  const coolest = slice.find((m) => m.tempC === minVal)!;

  return {
    signature: `core-met-line:${startIdx}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} analyses official Maldives Meteorological Service maximum monthly temperatures for L. Gan (${slice[0].month}–${slice[slice.length - 1].month}). (a) Identify the hottest and coolest months shown and find the temperature range. (b) Justify why a line graph is better than a bar chart or pie chart for displaying this climate dataset (CDH632.c–d).`,
      visual: {
        type: 'line-graph',
        title: `L. Gan Max Temp (${slice[0].month}–${slice[slice.length - 1].month})`,
        yLabel: 'Temp (°C)',
        yMin: 30.4,
        yMax: 31.8,
        yStep: 0.2,
        points: slice.map((m) => ({ label: m.month, value: m.tempC })),
        alt: `Line graph of L. Gan maximum monthly temperatures from ${slice[0].month} to ${slice[slice.length - 1].month}.`,
      },
      answerLines: 4,
      answer: `(a) Hottest: ${hottest.month} (${fmt1(hottest.tempC)}°C), Coolest: ${coolest.month} (${fmt1(coolest.tempC)}°C), Range = ${fmt1(range)}°C; (b) A line graph tracks continuous temperature change over time; a pie chart is invalid because temperatures are not parts of a whole.`,
      workingSteps: [
        `Highest = ${fmt1(maxVal)}°C (${hottest.month}); Lowest = ${fmt1(minVal)}°C (${coolest.month}).`,
        `Range = ${fmt1(maxVal)} − ${fmt1(minVal)} = ${fmt1(range)}°C.`,
        `Chart justification: continuous time-series data requires a line graph.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreVennConservation(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const leftOnly = rng.int(8, 13);
  const both = rng.int(5, 9);
  const rightOnly = rng.int(6, 11);
  const total = leftOnly + both + rightOnly;
  const reefTotal = leftOnly + both;
  const mangroveTotal = rightOnly + both;
  const fracBoth = simplifyFraction(both, total);

  return {
    signature: `core-venn:${leftOnly}:${both}:${rightOnly}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `A community survey in ${island.display} asked volunteers whether they joined Reef Clean-Up and/or Mangrove Planting (shown in the Venn diagram below). (a) Find the total volunteers in Reef Clean-Up, the total in Mangrove Planting, and the grand total of distinct volunteers. (b) Write the fraction of all volunteers who joined BOTH projects, and justify why a Venn diagram fits this data better than a pie chart.`,
      visual: {
        type: 'venn-diagram',
        leftLabel: 'Reef Clean',
        rightLabel: 'Mangroves',
        leftOnly: [leftOnly],
        intersection: [both],
        rightOnly: [rightOnly],
        alt: `Venn diagram: Reef Clean-Up only ${leftOnly}, both ${both}, Mangrove Planting only ${rightOnly}.`,
      },
      answerLines: 4,
      answer: `(a) Reef Clean-Up = ${reefTotal}, Mangrove Planting = ${mangroveTotal}, Distinct total = ${total}; (b) Both = ${fracBoth.text} (${both}/${total}). A Venn diagram shows overlapping groups without double-counting, whereas pie charts require non-overlapping parts.`,
      workingSteps: [
        `Reef Clean-Up total = ${leftOnly} + ${both} = ${reefTotal}; Mangrove total = ${rightOnly} + ${both} = ${mangroveTotal}.`,
        `Distinct volunteers = ${leftOnly} + ${both} + ${rightOnly} = ${total}.`,
        `Fraction in both = ${both}/${total} = ${fracBoth.text}.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreBlankSolarBar(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const vals = rng.uniqueInts(4, 3, 9).map((v) => v * 5);
  const bars = [
    { label: 'Class 6A', value: vals[0] },
    { label: 'Class 6B', value: vals[1] },
    { label: 'Class 6C', value: vals[2] },
    { label: 'Class 6D', value: vals[3] },
  ];
  const total = vals.reduce((a, b) => a + b, 0);
  const tableText = bars.map((b) => `${b.label}: ${b.value} kg`).join(' | ');
  const maxVal = Math.max(...vals);
  const minVal = Math.min(...vals);

  return {
    signature: `core-blank-bar:${vals.join('-')}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student}'s school in ${island.display} recorded compost collected by four Grade 6 classes: [${tableText}]. (a) Complete the blank bar chart below accurately. (b) Find the total mass of compost and the range between the highest and lowest class.`,
      visual: {
        type: 'bar-chart',
        title: `School Compost: ${island.name}`,
        yLabel: 'Compost (kg)',
        xLabel: 'Class',
        yMax: 50,
        yStep: 5,
        bars,
        blankBarsInQuestion: true,
        alt: `Blank bar chart for school compost in ${island.display}: ${tableText}.`,
      },
      answerLines: 3,
      answer: `(a) All 4 bars plotted accurately; (b) Total = ${total} kg, Range = ${maxVal - minVal} kg (${maxVal} − ${minVal})`,
      workingSteps: [
        `Plot each class bar to its exact height: ${tableText}.`,
        `Total = ${vals.join(' + ')} = ${total} kg; Range = ${maxVal} − ${minVal} = ${maxVal - minVal} kg.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreBlankRainwaterLine(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const start = rng.pick([120, 140, 160] as const);
  const points = [
    { label: 'Wk 1', value: start },
    { label: 'Wk 2', value: start + 40 },
    { label: 'Wk 3', value: start + 100 },
    { label: 'Wk 4', value: start + 80 },
    { label: 'Wk 5', value: start + 120 },
  ];
  const tableText = points.map((p) => `${p.label}: ${p.value} L`).join(' | ');

  return {
    signature: `core-blank-line:${start}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} recorded rainwater harvested each week at a school garden in ${island.display}: [${tableText}]. (a) Plot and join all 5 points on the blank line graph below. (b) Between which two consecutive weeks did the largest increase occur, and by how many litres?`,
      visual: {
        type: 'line-graph',
        title: `Weekly Rainwater: ${island.name}`,
        yLabel: 'Water (L)',
        yMin: start - 20,
        yMax: start + 140,
        yStep: 20,
        points,
        blankPointsInQuestion: true,
        alt: `Blank line graph of weekly rainwater harvested in ${island.display}: ${tableText}.`,
      },
      answerLines: 3,
      answer: `(a) All 5 points plotted and connected; (b) Largest increase is Wk 2 to Wk 3 (+60 L, from ${start + 40} L to ${start + 100} L)`,
      workingSteps: [
        `Plot each point on the grid and join consecutive points with straight line segments.`,
        `Weekly changes: Wk 1–2 (+40 L), Wk 2–3 (+60 L, largest), Wk 3–4 (−20 L), Wk 4–5 (+40 L).`,
      ],
      marks: 4,
    },
  };
}

function buildCoreSelectFourDisplays(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const vals = rng.uniqueInts(4, 2, 7).map((v) => v * 10);
  const bars = [
    { label: 'Coral', value: vals[0] },
    { label: 'Seagrass', value: vals[1] },
    { label: 'Mangrove', value: vals[2] },
    { label: 'Lagoon', value: vals[3] },
  ];
  const total = vals.reduce((a, b) => a + b, 0);

  return {
    signature: `core-4disp:${vals.join('-')}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} is preparing an environmental report for ${island.display} with four datasets:\n(1) Species counted in 4 habitats (bar chart below)\n(2) Monthly lagoon sea temperature from Jan to Dec\n(3) Share (%) of a school's waste by material summing to 100%\n(4) Students who joined Solar Club, Reef Club, or both.\n(a) Match each dataset (1–4) to the best display (bar chart, line graph, pie chart, or Venn diagram) and justify each choice. (b) From the bar chart below, find the total species sightings.`,
      visual: {
        type: 'bar-chart',
        title: `Habitat Sightings: ${island.name}`,
        yLabel: 'Sightings',
        xLabel: 'Habitat',
        yMax: 80,
        yStep: 10,
        bars,
        alt: `Bar chart of habitat sightings in ${island.display}: ${bars.map((b) => `${b.label} ${b.value}`).join(', ')}.`,
      },
      answerLines: 4,
      answer: `(a) (1) Bar chart (discrete habitats), (2) Line graph (continuous trend over months), (3) Pie chart (parts of one 100% whole), (4) Venn diagram (overlapping club memberships); (b) Total = ${total} sightings`,
      workingSteps: [
        `Match data type to display: discrete counts → bar chart; continuous time trend → line graph; parts of a whole → pie chart; overlapping sets → Venn diagram.`,
        `Total sightings = ${vals.join(' + ')} = ${total}.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeEcoPieDeduction(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const splits = [
    { total: 72, counts: [30, 18, 15, 9] as const }, // 150°, 90°, 75°, 45°
    { total: 90, counts: [36, 27, 18, 9] as const }, // 144°, 108°, 72°, 36°
    { total: 120, counts: [48, 30, 24, 18] as const }, // 144°, 90°, 72°, 54°
  ];
  const sp = rng.pick(splits);
  const ds = buildValidatedPieDataset([
    { label: 'Solar', value: sp.counts[0] },
    { label: 'Rainwater', value: sp.counts[1] },
    { label: 'Compost', value: sp.counts[2] },
    { label: 'Recycling', value: sp.counts[3] },
  ]);
  const clue = ds.sectors[1];
  const top = ds.sectors[0];

  return {
    signature: `chal-eco-pie:${sp.total}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `An island council in ${island.display} surveyed households on their main green initiative. In the pie chart below, "Rainwater" has a central angle of ${clue.degrees}° and represents ${clue.value} households. "Solar" has a central angle of ${top.degrees}°, and "Compost" has ${ds.sectors[2].degrees}°. (a) Deduce the total number of households surveyed and the count for every category. (b) Recommend one community priority based on this data.`,
      visual: {
        type: 'pie-chart',
        title: `Green Initiatives: ${island.name}`,
        sectors: ds.sectors.map((s, idx) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: idx !== 1,
        })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of island green initiatives showing Rainwater = ${clue.value} (${clue.degrees}°).`,
      },
      answerLines: 4,
      answer: `(a) Total = ${ds.total} households; ${ds.sectors.map((s) => `${s.label}: ${s.value} (${s.degrees}°)`).join(', ')}; (b) Recycling has the fewest households (${ds.sectors[3].value}, ${ds.sectors[3].degrees}°), so expanding recycling bins and awareness would give the biggest gain.`,
      workingSteps: [
        `Rainwater is ${clue.degrees}°/360° = ${clue.fractionText} of total = ${clue.value} → Total = ${clue.value} × (360 ÷ ${clue.degrees}) = ${ds.total}.`,
        `Remaining angle for Recycling = 360° − (${top.degrees}° + ${clue.degrees}° + ${ds.sectors[2].degrees}°) = ${ds.sectors[3].degrees}°.`,
        `Counts: ${ds.sectors.map((s) => `${s.label} = (${s.degrees}/360) × ${ds.total} = ${s.value}`).join('; ')}.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeVennDoubleCountAndPercent(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);
  // Ensure total is a clean 40 or 50 for exact whole percentages
  const configs = [
    { leftOnly: 14, both: 10, rightOnly: 16, total: 40 },
    { leftOnly: 18, both: 12, rightOnly: 10, total: 40 },
    { leftOnly: 17, both: 15, rightOnly: 18, total: 50 },
    { leftOnly: 19, both: 10, rightOnly: 21, total: 50 },
  ] as const;
  const c = rng.pick(configs);
  const setA = c.leftOnly + c.both;
  const setB = c.rightOnly + c.both;
  const bothPct = (c.both * 100) / c.total;
  const onlyOnePct = ((c.leftOnly + c.rightOnly) * 100) / c.total;

  return {
    signature: `chal-venn-pct:${c.total}:${c.both}:${c.leftOnly}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${c.total} residents joined an eco-drive (Solar Use and/or Zero Plastic). ${student} looks at the Venn diagram and adds ${setA} + ${setB} = ${setA + setB}, claiming ${setA + setB} residents participated. (a) Explain ${student}'s error using the overlapping region. (b) Calculate the exact percentage of the ${c.total} residents who do BOTH habits and the percentage who do ONLY ONE habit.`,
      visual: {
        type: 'venn-diagram',
        leftLabel: 'Solar Use',
        rightLabel: 'Zero Plastic',
        leftOnly: [c.leftOnly],
        intersection: [c.both],
        rightOnly: [c.rightOnly],
        alt: `Venn diagram of ${c.total} eco-drive residents: Solar only ${c.leftOnly}, both ${c.both}, Zero Plastic only ${c.rightOnly}.`,
      },
      answerLines: 4,
      answer: `(a) Adding ${setA} + ${setB} = ${setA + setB} double-counts the ${c.both} residents in the overlap; subtracting ${c.both} gives ${c.total}; (b) Both = ${bothPct}% (${c.both}/${c.total}), Only one = ${onlyOnePct}% (${c.leftOnly + c.rightOnly}/${c.total}).`,
      workingSteps: [
        `Distinct total = ${c.leftOnly} + ${c.both} + ${c.rightOnly} = ${c.total} (= ${setA} + ${setB} − ${c.both}).`,
        `Both percentage = (${c.both} ÷ ${c.total}) × 100% = ${bothPct}%.`,
        `Only one habit = ${c.leftOnly} + ${c.rightOnly} = ${c.leftOnly + c.rightOnly} → (${c.leftOnly + c.rightOnly} ÷ ${c.total}) × 100% = ${onlyOnePct}%.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeSolarLineRateOfChange(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const start = rng.pick([20, 25, 30] as const);
  const points = [
    { label: '2021', value: start },
    { label: '2022', value: start + 10 },
    { label: '2023', value: start + 25 },
    { label: '2024', value: start + 50 },
    { label: '2025', value: start + 65 },
  ];
  const totalGrowth = 65;

  return {
    signature: `chal-solar-line:${start}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `This line graph from a community energy bulletin tracks rooftop solar power (kW) on ${island.display} from 2021 to 2025. (a) Calculate the total increase from 2021 to 2025, and identify the one-year interval with the steepest growth rate. (b) If growth continues at the 2024–2025 rate (+15 kW/year), predict the solar capacity in 2027, and explain why a line graph is ideal for making trend predictions.`,
      visual: {
        type: 'line-graph',
        title: `Solar Capacity: ${island.name}`,
        yLabel: 'Power (kW)',
        yMin: start - 5,
        yMax: start + 75,
        yStep: 15,
        points,
        alt: `Line graph of solar capacity on ${island.display} growing from ${start} kW in 2021 to ${start + 65} kW in 2025.`,
      },
      answerLines: 4,
      answer: `(a) Total increase = ${totalGrowth} kW (${start} to ${start + 65} kW); steepest jump is 2023–2024 (+25 kW); (b) Predicted 2027 capacity = ${start + 95} kW (${start + 65} + 2 × 15). Line graphs reveal slopes and rates of change over time clearly.`,
      workingSteps: [
        `Total increase = ${start + 65} − ${start} = ${totalGrowth} kW.`,
        `Annual jumps: 21–22 (+10), 22–23 (+15), 23–24 (+25, steepest), 24–25 (+15).`,
        `2027 prediction (2 more years at +15 kW/yr) = ${start + 65} + 30 = ${start + 95} kW.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeBarToPieConversion(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const splits = [
    { total: 60, counts: [24, 15, 12, 9] as const },
    { total: 40, counts: [16, 12, 8, 4] as const },
    { total: 90, counts: [36, 27, 18, 9] as const },
  ];
  const sp = rng.pick(splits);
  const bars = [
    { label: 'Bottles', value: sp.counts[0] },
    { label: 'Ropes', value: sp.counts[1] },
    { label: 'Cans', value: sp.counts[2] },
    { label: 'Shoes', value: sp.counts[3] },
  ];
  const ds = buildValidatedPieDataset(bars, true);

  return {
    signature: `chal-bar2pie:${sp.total}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `${student} displayed reef debris collected in ${island.display} as the bar chart below (Total = ${ds.total} items) and now wants to redraw the EXACT same data as a pie chart. (a) Calculate the exact percentage AND central angle (in degrees) for each bar so ${student} can construct the pie chart. (b) Compare one strength of the bar chart and one strength of the pie chart for presenting this reef cleanup to the island council.`,
      visual: {
        type: 'bar-chart',
        title: `Reef Debris: ${island.name}`,
        yLabel: 'Items',
        xLabel: 'Type',
        yMax: Math.ceil((sp.counts[0] + 6) / 10) * 10,
        yStep: sp.total === 90 ? 10 : 5,
        bars,
        alt: `Bar chart of ${ds.total} reef debris items in ${island.display}.`,
      },
      answerLines: 4,
      answer: `(a) ${ds.sectors.map((s) => `${s.label}: ${s.percent}% (${s.degrees}°)`).join(', ')} (sum = 100%, 360°); (b) The bar chart shows exact item counts easily, while the pie chart shows each waste type's proportion of the total cleanup at a glance.`,
      workingSteps: [
        `Total = ${sp.counts.join(' + ')} = ${ds.total} items.`,
        ...ds.sectors.map(
          (s) => `${s.label}: ${s.value}/${ds.total} = ${s.percent}%, angle = (${s.value}/${ds.total}) × 360° = ${s.degrees}°.`,
        ),
        `Bar chart highlights exact frequencies; pie chart highlights share of the whole.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeMisleadingGraphCritique(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const sp = rng.pick([
    { total: 60, counts: [21, 18, 12, 9] as const },
    { total: 120, counts: [42, 36, 24, 18] as const },
  ]);
  const ds = buildValidatedPieDataset(
    [
      { label: 'Walk', value: sp.counts[0] },
      { label: 'Cycle', value: sp.counts[1] },
      { label: 'Bus/Ferry', value: sp.counts[2] },
      { label: 'Car/Bike', value: sp.counts[3] },
    ],
    true,
  );
  const greenCount = ds.sectors[0].value + ds.sectors[1].value;
  const greenPct = ds.sectors[0].percent! + ds.sectors[1].percent!;
  const greenDeg = ds.sectors[0].degrees + ds.sectors[1].degrees;

  return {
    signature: `chal-crit:${sp.total}:${island.name}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `A newspaper article about green commuting in ${island.display} prints this pie chart of ${ds.total} commuters. The headline claims: "Fewer than half of commuters use zero-emission travel (Walk or Cycle)!" (a) Calculate the exact combined count, percentage, and central angle for Walk + Cycle to test the newspaper headline. (b) Explain why reading numbers and angles carefully protects citizens from misleading headlines (CDH632.d–e).`,
      visual: {
        type: 'pie-chart',
        title: `Island Commuters (${ds.total})`,
        totalLabel: `Total = ${ds.total}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${ds.total} commuters in ${island.display}.`,
      },
      answerLines: 4,
      answer: `(a) The headline is FALSE — Walk + Cycle = ${greenCount}/${ds.total} = ${greenPct}% (${greenDeg}°), which is MORE than half (> 50% / > 180°); (b) Checking exact counts, percentages, and angles against the total prevents being misled by inaccurate headlines.`,
      workingSteps: [
        `Walk + Cycle = ${ds.sectors[0].value} + ${ds.sectors[1].value} = ${greenCount} out of ${ds.total}.`,
        `Percentage = (${greenCount} ÷ ${ds.total}) × 100% = ${greenPct}% (> 50%); Angle = ${ds.sectors[0].degrees}° + ${ds.sectors[1].degrees}° = ${greenDeg}° (> 180°).`,
        `Therefore ${student} can prove the headline is wrong using exact data evidence.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeMetSeasonPolicy(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const points = MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months.map((m) => ({
    label: m.month,
    value: m.tempC,
  }));
  const dryPeak = 31.6; // Mar
  const wetLow = 30.5; // Sep, Nov
  const focusPair = rng.pick([
    { m1: 'Jan', v1: 30.7, m2: 'Mar', v2: 31.6, dir: 'rise' },
    { m1: 'Mar', v1: 31.6, m2: 'Sep', v2: 30.5, dir: 'drop' },
  ] as const);
  const diff = round1(Math.abs(focusPair.v2 - focusPair.v1));

  return {
    signature: `chal-met-full:${focusPair.m1}:${focusPair.m2}`,
    question: {
      id: `cdh632-q${qNum}`,
      number: qNum,
      prompt: `Study this full-year Maldives Meteorological Service line graph of maximum monthly temperatures in L. Gan (Jan–Dec). (a) Calculate the full-year range (Mar ${fmt1(dryPeak)}°C to Sep/Nov ${fmt1(wetLow)}°C) AND the temperature ${focusPair.dir} from ${focusPair.m1} (${fmt1(focusPair.v1)}°C) to ${focusPair.m2} (${fmt1(focusPair.v2)}°C). (b) Why does the y-axis start at 30.4°C with a scale break instead of 0°C, and how should a reader interpret the steep-looking line carefully?`,
      visual: {
        type: 'line-graph',
        title: 'L. Gan Max Monthly Temp (Jan–Dec)',
        yLabel: 'Temp (°C)',
        yMin: 30.4,
        yMax: 31.8,
        yStep: 0.2,
        points,
        alt: `Official 12-month line graph of L. Gan maximum monthly temperatures (30.5°C to 31.6°C).`,
      },
      answerLines: 4,
      answer: `(a) Yearly range = 1.1°C; ${focusPair.m1} to ${focusPair.m2} ${focusPair.dir} = ${fmt1(diff)}°C; (b) The scale break zooms into 30.4–31.8°C so small seasonal shifts are visible, so readers must check the y-axis scale and not think the temperature changed dramatically.`,
      workingSteps: [
        `Yearly range = 31.6 − 30.5 = 1.1°C.`,
        `${focusPair.m1} (${fmt1(focusPair.v1)}°C) to ${focusPair.m2} (${fmt1(focusPair.v2)}°C): change = ${fmt1(diff)}°C.`,
        `Scale-break literacy (CDH632.d): zooming the y-axis highlights subtle seasonal trends (~1°C total) while requiring careful axis reading.`,
      ],
      marks: 4,
    },
  };
}

type TierBuilder = (qNum: number, state: GenerationState, rng: Rng) => BuiltQuestion;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportReefCleanupBar,
    buildSupportRainwaterLine,
    buildSupportEcoVenn,
    buildSupportEcoPie,
    buildSupportSolarBar,
    buildSupportBiodiversityPie,
  ],
  core: [
    buildCorePlasticReductionPie,
    buildCoreMetTempLine,
    buildCoreVennConservation,
    buildCoreBlankSolarBar,
    buildCoreBlankRainwaterLine,
    buildCoreSelectFourDisplays,
  ],
  challenge: [
    buildChallengeEcoPieDeduction,
    buildChallengeVennDoubleCountAndPercent,
    buildChallengeSolarLineRateOfChange,
    buildChallengeBarToPieConversion,
    buildChallengeMisleadingGraphCritique,
    buildChallengeMetSeasonPolicy,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Interpret each environmental bar chart, line graph, Venn diagram, and pie chart carefully. Check totals, scales, and overlapping regions.',
  core:
    'Solve multi-step community survey problems across bar charts, line graphs, Venn diagrams, and pie charts, and justify why each graph type fits the data.',
  challenge:
    'Synthesize environmental survey datasets across multiple graph types, test media claims with exact angles and percentages, and recommend community actions.',
};

export const cdh632Generator: GeneratorModule = {
  outcomeCode: 'CDH632',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createState(rng);
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 30; attempt++) {
        const candidate = builder(i + 1, state, rng);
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
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallback(i + 1, state, rng);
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
        const candidate = builder(i + 1, state, rng);
        chosen = {
          signature: `${candidate.signature}#${i + 1}`,
          question: {
            ...candidate.question,
            prompt: `Environmental Survey ${i + 1}: ${candidate.question.prompt}`,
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
        'How do you decide whether an environmental survey should be displayed as a bar chart, line graph, Venn diagram, or pie chart?',
        'Why is it important to inspect the y-axis scale and total survey size before trusting a newspaper graph headline?',
        'Which environmental action on your island would you survey next, and which graph would best persuade the island council?',
      ],
    };
  },
};
