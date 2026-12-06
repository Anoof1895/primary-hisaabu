import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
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

/**
 * CDH631 (Grade 6 — Chance and Handling Data — Handling Data (H), NIE p. 63–64):
 * "Construct and interpret data using simple pie charts and understand the appropriate
 *  use of these charts in visual data presentation."
 *
 * STRICT PIE-CHART INVARIANT:
 * - Every pie-chart total divides 360 cleanly (from {12, 18, 20, 24, 30, 36, 40, 60, 72, 90, 120}).
 * - Every sector frequency produces an EXACT whole-number central angle:
 *     (value * 360) % total === 0
 * - All sector central angles sum strictly to 360°.
 * - Whenever percentages are asked or displayed (`showPercentInAnswer`), every sector
 *   frequency ALSO produces an exact whole-number percentage:
 *     (value * 100) % total === 0  and  sum(percents) === 100%.
 */

export interface PieSectorCalc {
  label: string;
  value: number;
  degrees: number;
  percent: number | null;
  fractionText: string;
}

export interface PieDataset {
  total: number;
  sectors: PieSectorCalc[];
  hasExactWholePercents: boolean;
}

export const CLEAN_PIE_TOTALS = [12, 18, 20, 24, 30, 36, 40, 60, 72, 90, 120] as const;

export function buildValidatedPieDataset(
  rawSectors: ReadonlyArray<{ label: string; value: number }>,
  requireWholePercents = false,
): PieDataset {
  const total = rawSectors.reduce((acc, s) => acc + s.value, 0);
  if (total <= 0 || 360 % total !== 0) {
    throw new Error(`Pie chart total ${total} must be a positive divisor of 360.`);
  }

  let degreeSum = 0;
  let percentSum = 0;
  let allWholePercents = true;

  const sectors: PieSectorCalc[] = rawSectors.map((s) => {
    if (s.value <= 0 || !Number.isInteger(s.value)) {
      throw new Error(`Sector value ${s.value} must be a positive integer.`);
    }
    if ((s.value * 360) % total !== 0) {
      throw new Error(
        `Sector "${s.label}" (${s.value}/${total}) does not give an exact whole-number degree.`,
      );
    }
    const degrees = (s.value * 360) / total;
    degreeSum += degrees;

    const isWholePct = (s.value * 100) % total === 0;
    const percent = isWholePct ? (s.value * 100) / total : null;
    if (percent === null) {
      allWholePercents = false;
    } else {
      percentSum += percent;
    }

    return {
      label: s.label,
      value: s.value,
      degrees,
      percent,
      fractionText: simplifyFraction(s.value, total).text,
    };
  });

  if (degreeSum !== 360) {
    throw new Error(`Pie chart sector degrees sum to ${degreeSum}, expected 360.`);
  }
  if (requireWholePercents && (!allWholePercents || percentSum !== 100)) {
    throw new Error(
      `Pie chart percentages must be exact whole numbers summing to 100% (got ${percentSum}%).`,
    );
  }

  return {
    total,
    sectors,
    hasExactWholePercents: allWholePercents && percentSum === 100,
  };
}

interface PieTheme {
  id: string;
  title: string;
  unit: string;
  labels: readonly [string, string, string, string];
}

const PIE_THEMES: readonly PieTheme[] = [
  {
    id: 'transport',
    title: 'Travel to School',
    unit: 'students',
    labels: ['Walk', 'Bicycle', 'Ferry', 'Motorbike'],
  },
  {
    id: 'sports',
    title: 'Favourite Island Sports',
    unit: 'students',
    labels: ['Football', 'Volleyball', 'Swimming', 'Bashi'],
  },
  {
    id: 'recycling',
    title: 'School Recycling Drive',
    unit: 'items',
    labels: ['Plastic', 'Paper', 'Cans', 'Glass'],
  },
  {
    id: 'books',
    title: 'Library Book Loans',
    unit: 'books',
    labels: ['Stories', 'Science', 'History', 'Dhivehi'],
  },
  {
    id: 'drinks',
    title: 'Canteen Healthy Drinks',
    unit: 'cups',
    labels: ['Kurumba', 'Water', 'Mango', 'Lime'],
  },
  {
    id: 'clubs',
    title: 'After-School Clubs',
    unit: 'students',
    labels: ['Eco Club', 'Coding', 'Art', 'Scouts'],
  },
];

// Clean 4-sector splits whose totals divide 360 AND whose every sector yields exact whole degrees >= 36°
// Sets marked pctOk=true ALSO give exact whole percentages summing to 100%.
interface CleanSplit {
  total: number;
  counts: readonly [number, number, number, number];
  pctOk: boolean;
}

const SUPPORT_SPLITS: readonly CleanSplit[] = [
  { total: 12, counts: [6, 3, 2, 1], pctOk: false }, // 180°, 90°, 60°, 30°
  { total: 20, counts: [10, 5, 3, 2], pctOk: true }, // 180°, 90°, 54°, 36° (50%, 25%, 15%, 10%)
  { total: 20, counts: [8, 5, 4, 3], pctOk: true },  // 144°, 90°, 72°, 54° (40%, 25%, 20%, 15%)
  { total: 24, counts: [12, 6, 4, 2], pctOk: false }, // 180°, 90°, 60°, 30°
  { total: 40, counts: [20, 10, 6, 4], pctOk: true }, // 180°, 90°, 54°, 36° (50%, 25%, 15%, 10%)
  { total: 60, counts: [30, 15, 9, 6], pctOk: true }, // 180°, 90°, 54°, 36° (50%, 25%, 15%, 10%)
];

const CORE_DEGREE_SPLITS: readonly CleanSplit[] = [
  { total: 18, counts: [7, 5, 4, 2], pctOk: false },  // 140°, 100°, 80°, 40°
  { total: 24, counts: [9, 6, 5, 4], pctOk: false },  // 135°, 90°, 75°, 60°
  { total: 30, counts: [12, 9, 6, 3], pctOk: true },  // 144°, 108°, 72°, 36° (40%, 30%, 20%, 10%)
  { total: 36, counts: [14, 10, 7, 5], pctOk: false }, // 140°, 100°, 70°, 50°
  { total: 40, counts: [16, 10, 8, 6], pctOk: true }, // 144°, 90°, 72°, 54° (40%, 25%, 20%, 15%)
  { total: 60, counts: [24, 15, 12, 9], pctOk: true }, // 144°, 90°, 72°, 54° (40%, 25%, 20%, 15%)
  { total: 72, counts: [27, 18, 15, 12], pctOk: false }, // 135°, 90°, 75°, 60°
  { total: 90, counts: [36, 27, 18, 9], pctOk: true }, // 144°, 108°, 72°, 36° (40%, 30%, 20%, 10%)
  { total: 120, counts: [48, 30, 24, 18], pctOk: true }, // 144°, 90°, 72°, 54° (40%, 25%, 20%, 15%)
];

const PERCENT_SPLITS: readonly CleanSplit[] = [
  { total: 20, counts: [9, 5, 4, 2], pctOk: true },   // 45%, 25%, 20%, 10% -> 162°, 90°, 72°, 36°
  { total: 20, counts: [7, 6, 4, 3], pctOk: true },   // 35%, 30%, 20%, 15% -> 126°, 108°, 72°, 54°
  { total: 30, counts: [12, 9, 6, 3], pctOk: true },  // 40%, 30%, 20%, 10% -> 144°, 108°, 72°, 36°
  { total: 40, counts: [14, 12, 8, 6], pctOk: true }, // 35%, 30%, 20%, 15% -> 126°, 108°, 72°, 54°
  { total: 60, counts: [21, 18, 12, 9], pctOk: true }, // 35%, 30%, 20%, 15% -> 126°, 108°, 72°, 54°
  { total: 60, counts: [27, 15, 12, 6], pctOk: true }, // 45%, 25%, 20%, 10% -> 162°, 90°, 72°, 36°
  { total: 90, counts: [36, 27, 18, 9], pctOk: true }, // 40%, 30%, 20%, 10% -> 144°, 108°, 72°, 36°
  { total: 120, counts: [42, 36, 24, 18], pctOk: true }, // 35%, 30%, 20%, 15% -> 126°, 108°, 72°, 54°
];

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  themes: PieTheme[];
  themeIdx: number;
}

function createState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    themes: rng.shuffle(PIE_THEMES),
    themeIdx: 0,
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

function nextTheme(state: GenerationState): PieTheme {
  const th = state.themes[state.themeIdx % state.themes.length];
  state.themeIdx += 1;
  return th;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportReadLargestSmallestFraction(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const theme = nextTheme(state);
  const split = rng.pick(SUPPORT_SPLITS);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const largest = ds.sectors[0];
  const second = ds.sectors[1];
  const smallest = ds.sectors[3];
  const diff = largest.value - smallest.value;

  return {
    signature: `sup-read:${theme.id}:${split.total}:${split.counts.join('-')}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `This pie chart shows a Grade 6 survey of ${ds.total} ${theme.unit} in ${island.display} (${theme.title}). (a) Which category is the largest and which is the smallest? How many more ${theme.unit} are in the largest than the smallest? (b) Write the fraction of the whole pie represented by "${largest.label}" and by "${second.label}" in simplest form.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}): ${ds.sectors.map((s) => `${s.label} ${s.value}`).join(', ')}.`,
      },
      answerLines: 3,
      answer: `(a) Largest: ${largest.label} (${largest.value}), Smallest: ${smallest.label} (${smallest.value}), Difference = ${diff}; (b) ${largest.label} = ${largest.fractionText}, ${second.label} = ${second.fractionText}`,
      workingSteps: [
        `Largest sector: ${largest.label} (${largest.value}); Smallest: ${smallest.label} (${smallest.value}); Difference = ${largest.value} − ${smallest.value} = ${diff}.`,
        `${largest.label} fraction = ${largest.value}/${ds.total} = ${largest.fractionText}.`,
        `${second.label} fraction = ${second.value}/${ds.total} = ${second.fractionText}.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportMissingSectorCount(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick(SUPPORT_SPLITS.filter((s) => s.pctOk));
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );
  const hideIdx = rng.pick([1, 2, 3] as const);
  const hidden = ds.sectors[hideIdx];
  const knownSum = ds.total - hidden.value;

  return {
    signature: `sup-miss:${theme.id}:${split.total}:${hideIdx}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} surveyed ${ds.total} ${theme.unit} for "${theme.title}". One sector value (${hidden.label}) is missing (?) on the pie chart below. (a) Find the missing count for ${hidden.label}. (b) Write ${hidden.label} as a simplified fraction and a percentage of the whole.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s, idx) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: idx === hideIdx,
        })),
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) with ${hidden.label} value hidden in question mode.`,
      },
      answerLines: 3,
      answer: `(a) ${hidden.label} = ${hidden.value} ${theme.unit}; (b) ${hidden.fractionText} = ${hidden.percent}%`,
      workingSteps: [
        `Add the three shown sectors: sum = ${knownSum}.`,
        `Subtract from total: ${ds.total} − ${knownSum} = ${hidden.value} ${theme.unit}.`,
        `Fraction = ${hidden.value}/${ds.total} = ${hidden.fractionText}; Percentage = (${hidden.value} ÷ ${ds.total}) × 100% = ${hidden.percent}%.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportSimpleAngles(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick([
    { total: 12, counts: [6, 3, 2, 1] as const },
    { total: 24, counts: [12, 6, 4, 2] as const },
    { total: 36, counts: [18, 9, 6, 3] as const },
    { total: 60, counts: [30, 15, 10, 5] as const },
  ]);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const degPerUnit = 360 / ds.total;

  return {
    signature: `sup-ang:${theme.id}:${split.total}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} is drawing a pie chart for ${ds.total} ${theme.unit} (${theme.title}). Remember a full circle is 360°, so each 1 ${theme.unit.replace(/s$/, '')} represents 360° ÷ ${ds.total} = ${degPerUnit}°. Calculate the central angle (in degrees) for all 4 sectors and verify that they add up to 360°.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart for ${theme.title} with ${ds.total} total ${theme.unit}.`,
      },
      answerLines: 3,
      answer: `${ds.sectors.map((s) => `${s.label}: ${s.degrees}°`).join(', ')} (Total = 360°)`,
      workingSteps: [
        `Angle per 1 item = 360° ÷ ${ds.total} = ${degPerUnit}°.`,
        ...ds.sectors.map(
          (s) => `${s.label}: ${s.value} × ${degPerUnit}° = ${s.degrees}° (${s.fractionText} of 360°).`,
        ),
        `Check sum: ${ds.sectors.map((s) => `${s.degrees}°`).join(' + ')} = 360°.`,
      ],
      marks: 4,
    },
  };
}

function buildSupportBenchmarkPercentages(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const theme = nextTheme(state);
  const split = rng.pick(PERCENT_SPLITS.filter((s) => s.total <= 40));
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );

  return {
    signature: `sup-pct:${theme.id}:${split.total}:${split.counts.join('-')}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `A class in ${island.display} surveyed ${ds.total} ${theme.unit} (${theme.title}), shown in the pie chart below. Calculate the percentage for each of the four sectors and check that your four percentages total 100%.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} with total ${ds.total} ${theme.unit}.`,
      },
      answerLines: 3,
      answer: `${ds.sectors.map((s) => `${s.label}: ${s.percent}%`).join(', ')} (Total = 100%)`,
      workingSteps: [
        ...ds.sectors.map(
          (s) => `${s.label}: (${s.value} / ${ds.total}) × 100% = ${s.percent}%.`,
        ),
        `Check sum: ${ds.sectors.map((s) => `${s.percent}%`).join(' + ')} = 100%.`,
      ],
      marks: 4,
    },
  };
}

function buildSupportWhenPieChartBest(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick(SUPPORT_SPLITS);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const otherTask = rng.pick([
    'tracking daily midday temperatures over 7 days',
    'measuring the height of a mangrove seedling every week for 2 months',
    'recording hourly rainfall during a monsoon storm',
  ]);

  return {
    signature: `sup-when:${theme.id}:${split.total}:${otherTask.slice(0, 12)}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} made this pie chart of "${theme.title}" (${ds.total} ${theme.unit}). (a) What fraction of the whole is "${ds.sectors[0].label}" plus "${ds.sectors[1].label}" combined? (b) Explain why a pie chart is a great choice for "${theme.title}", whereas a line graph would be better for ${otherTask} (CDH631.e).`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} with ${ds.total} total ${theme.unit}.`,
      },
      answerLines: 3,
      answer: `(a) ${simplifyFraction(ds.sectors[0].value + ds.sectors[1].value, ds.total).text} (${ds.sectors[0].value + ds.sectors[1].value}/${ds.total}); (b) A pie chart shows how parts make up one whole (100% / 360°), while ${otherTask} shows continuous change over time, which needs a line graph.`,
      workingSteps: [
        `Combined count = ${ds.sectors[0].value} + ${ds.sectors[1].value} = ${ds.sectors[0].value + ds.sectors[1].value} out of ${ds.total} = ${simplifyFraction(ds.sectors[0].value + ds.sectors[1].value, ds.total).text}.`,
        `Pie charts compare parts of a whole; line graphs track continuous trends over time.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportAngleFromFraction(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const theme = nextTheme(state);
  const split = rng.pick([
    { total: 20, counts: [10, 5, 3, 2] as const },
    { total: 40, counts: [20, 10, 6, 4] as const },
    { total: 60, counts: [30, 15, 9, 6] as const },
  ]);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );

  return {
    signature: `sup-angfrac:${theme.id}:${split.total}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `Study this pie chart of ${ds.total} ${theme.unit} (${theme.title}). (a) What is the central angle of "${ds.sectors[0].label}" (${ds.sectors[0].fractionText} of the circle) and "${ds.sectors[1].label}" (${ds.sectors[1].fractionText} of the circle)? (b) How many degrees remain for "${ds.sectors[2].label}" and "${ds.sectors[3].label}" together?`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}).`,
      },
      answerLines: 3,
      answer: `(a) ${ds.sectors[0].label} = ${ds.sectors[0].degrees}°, ${ds.sectors[1].label} = ${ds.sectors[1].degrees}°; (b) ${ds.sectors[2].degrees + ds.sectors[3].degrees}° remaining`,
      workingSteps: [
        `${ds.sectors[0].label} = ${ds.sectors[0].fractionText} of 360° = ${ds.sectors[0].degrees}°.`,
        `${ds.sectors[1].label} = ${ds.sectors[1].fractionText} of 360° = ${ds.sectors[1].degrees}°.`,
        `Remaining angle = 360° − (${ds.sectors[0].degrees}° + ${ds.sectors[1].degrees}°) = ${ds.sectors[2].degrees + ds.sectors[3].degrees}°.`,
      ],
      marks: 3,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreFreqToDegreesAll(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const theme = nextTheme(state);
  const split = rng.pick(CORE_DEGREE_SPLITS);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const rawList = ds.sectors.map((s) => `${s.label}: ${s.value}`).join(' | ');

  return {
    signature: `core-deg-all:${theme.id}:${split.total}:${split.counts.join('-')}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} collected survey data in ${island.display} for "${theme.title}" (Total = ${ds.total} ${theme.unit}): [${rawList}]. (a) Using the formula (frequency ÷ ${ds.total}) × 360°, calculate the exact central angle in degrees for each of the 4 sectors. (b) Verify that your four angles sum to 360° so ${student} can construct the pie chart with a protractor.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart for ${theme.title} (Total ${ds.total}): ${rawList}.`,
      },
      answerLines: 4,
      answer: `${ds.sectors.map((s) => `${s.label}: ${s.degrees}°`).join(', ')} (Sum = 360°)`,
      workingSteps: [
        `Multiplier per item = 360° ÷ ${ds.total} = ${360 / ds.total}° per ${theme.unit.replace(/s$/, '')}.`,
        ...ds.sectors.map(
          (s) => `${s.label}: (${s.value} ÷ ${ds.total}) × 360° = ${s.degrees}°.`,
        ),
        `Check: ${ds.sectors.map((s) => `${s.degrees}°`).join(' + ')} = 360°.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreFreqToPercentAndAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick(PERCENT_SPLITS);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );
  const targetIdx = rng.pick([0, 1, 2] as const);
  const target = ds.sectors[targetIdx];

  return {
    signature: `core-pct-ang:${theme.id}:${split.total}:${targetIdx}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} presents this pie chart of ${ds.total} ${theme.unit} (${theme.title}). (a) For "${target.label}", find its simplified fraction, exact percentage, and exact central angle in degrees. (b) Find the percentage and central angle of all remaining sectors combined.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) highlighting ${target.label} (${target.value}).`,
      },
      answerLines: 4,
      answer: `(a) ${target.label}: ${target.fractionText}, ${target.percent}%, ${target.degrees}°; (b) Remaining combined: ${100 - target.percent!}%, ${360 - target.degrees}°`,
      workingSteps: [
        `Fraction for ${target.label} = ${target.value}/${ds.total} = ${target.fractionText}.`,
        `Percentage = (${target.value} ÷ ${ds.total}) × 100% = ${target.percent}%.`,
        `Central angle = (${target.value} ÷ ${ds.total}) × 360° = ${target.degrees}°.`,
        `Remaining sectors = 100% − ${target.percent}% = ${100 - target.percent!}% and 360° − ${target.degrees}° = ${360 - target.degrees}°.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreCountFromAngles(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const theme = nextTheme(state);
  const split = rng.pick(CORE_DEGREE_SPLITS.filter((s) => s.total >= 36));
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const angleList = ds.sectors.map((s) => `${s.label} = ${s.degrees}°`).join(', ');

  return {
    signature: `core-cnt-ang:${theme.id}:${split.total}:${split.counts.join('-')}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `A pie chart for ${ds.total} ${theme.unit} in ${island.display} (${theme.title}) has sector angles: ${angleList}. The individual counts are hidden (?) in the legend below. Calculate the exact number of ${theme.unit} in each sector.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: true,
        })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) with counts hidden in question mode.`,
      },
      answerLines: 4,
      answer: `${ds.sectors.map((s) => `${s.label}: ${s.value}`).join(', ')} (Total = ${ds.total})`,
      workingSteps: [
        `Use count = (angle ÷ 360°) × ${ds.total}.`,
        ...ds.sectors.map(
          (s) => `${s.label}: (${s.degrees} ÷ 360) × ${ds.total} = ${s.value}.`,
        ),
        `Check total: ${ds.sectors.map((s) => s.value).join(' + ')} = ${ds.total}.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreCountFromPercentages(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick(PERCENT_SPLITS.filter((s) => s.total >= 40));
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );
  const pctList = ds.sectors.map((s) => `${s.label}: ${s.percent}%`).join(', ');

  return {
    signature: `core-cnt-pct:${theme.id}:${split.total}:${split.counts.join('-')}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student}'s school surveyed ${ds.total} ${theme.unit} (${theme.title}). The percentages are: ${pctList}. (a) Calculate the exact frequency (count) for each sector. (b) How many more ${theme.unit} are in "${ds.sectors[0].label}" than in "${ds.sectors[3].label}"?`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: true,
        })),
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) with counts hidden until answer key.`,
      },
      answerLines: 4,
      answer: `(a) ${ds.sectors.map((s) => `${s.label}: ${s.value}`).join(', ')}; (b) Difference = ${ds.sectors[0].value - ds.sectors[3].value} ${theme.unit}`,
      workingSteps: [
        ...ds.sectors.map(
          (s) => `${s.label}: ${s.percent}% of ${ds.total} = (${s.percent}/100) × ${ds.total} = ${s.value}.`,
        ),
        `Difference (${ds.sectors[0].label} − ${ds.sectors[3].label}) = ${ds.sectors[0].value} − ${ds.sectors[3].value} = ${ds.sectors[0].value - ds.sectors[3].value}.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreChartChoiceJustify(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick(PERCENT_SPLITS);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );
  const scenarios = [
    {
      key: 'budget-vs-temp',
      pieCase: `showing how 100% of a school's monthly electricity use is divided among lights, fans, AC, and computers`,
      nonPieCase: `tracking a student's height each year from Grade 1 to Grade 6`,
      betterOther: 'line graph',
      reasonOther: 'it shows continuous change over time rather than parts of a single whole',
    },
    {
      key: 'waste-vs-overlap',
      pieCase: `showing the share of plastic, paper, cans, and glass in one island beach clean-up`,
      nonPieCase: `showing students who play football, swim, or do BOTH sports`,
      betterOther: 'Venn diagram',
      reasonOther: 'the categories overlap (students can belong to both groups), whereas pie chart sectors must be mutually exclusive parts of a whole',
    },
    {
      key: 'votes-vs-many',
      pieCase: `comparing the share of 4 transport modes used by all ${ds.total} students in a school`,
      nonPieCase: `comparing exact rainfall totals across 12 different atolls where small differences matter`,
      betterOther: 'bar chart',
      reasonOther: 'a bar chart lets readers compare many exact heights cleanly without crowded thin pie slices',
    },
  ] as const;
  const sc = rng.pick(scenarios);

  return {
    signature: `core-choice:${theme.id}:${sc.key}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} is deciding when a pie chart is the best data display (CDH631.e). (a) From the pie chart below (${theme.title}, total ${ds.total}), find the central angle of "${ds.sectors[0].label}" and "${ds.sectors[1].label}". (b) Explain why a pie chart IS appropriate for ${sc.pieCase}, but NOT appropriate for ${sc.nonPieCase} (name the better chart instead).`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}).`,
      },
      answerLines: 4,
      answer: `(a) ${ds.sectors[0].label} = ${ds.sectors[0].degrees}°, ${ds.sectors[1].label} = ${ds.sectors[1].degrees}°; (b) Pie chart fits parts of a single whole (summing to 100% / 360°). Use a ${sc.betterOther} for the second task because ${sc.reasonOther}.`,
      workingSteps: [
        `${ds.sectors[0].label} angle = (${ds.sectors[0].value}/${ds.total}) × 360° = ${ds.sectors[0].degrees}°; ${ds.sectors[1].label} angle = (${ds.sectors[1].value}/${ds.total}) × 360° = ${ds.sectors[1].degrees}°.`,
        `Pie chart rule: use when categories are mutually exclusive parts of one whole. For the second dataset, a ${sc.betterOther} is better because ${sc.reasonOther}.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreConstructCompassSteps(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick([
    { total: 30, counts: [12, 9, 6, 3] as const },
    { total: 36, counts: [15, 9, 7, 5] as const },
    { total: 60, counts: [25, 15, 12, 8] as const },
  ]);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const hideIdx = 3;
  const knownAngles = ds.sectors.slice(0, 3).map((s) => `${s.label}: ${s.degrees}°`).join(', ');

  return {
    signature: `core-const:${theme.id}:${split.total}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} is constructing a pie chart with a compass and protractor for ${ds.total} ${theme.unit} (${theme.title}). ${student} has already measured the first three sectors: ${knownAngles}. (a) Calculate the exact angle and count for the fourth sector (${ds.sectors[hideIdx].label}). (b) Describe the key steps to draw and label a pie chart accurately with a compass and protractor.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s, idx) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: idx === hideIdx,
        })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) with ${ds.sectors[hideIdx].label} hidden in question mode.`,
      },
      answerLines: 4,
      answer: `(a) ${ds.sectors[hideIdx].label} = ${ds.sectors[hideIdx].degrees}° (${ds.sectors[hideIdx].value} ${theme.unit}); (b) Draw a circle with a compass, draw a starting radius, measure each angle around the centre with a protractor, check the final sector equals ${ds.sectors[hideIdx].degrees}°, and add a title + labels/legend.`,
      workingSteps: [
        `Sum of first 3 angles = ${ds.sectors[0].degrees}° + ${ds.sectors[1].degrees}° + ${ds.sectors[2].degrees}° = ${360 - ds.sectors[hideIdx].degrees}°.`,
        `Fourth angle = 360° − ${360 - ds.sectors[hideIdx].degrees}° = ${ds.sectors[hideIdx].degrees}°.`,
        `Fourth count = (${ds.sectors[hideIdx].degrees} ÷ 360) × ${ds.total} = ${ds.sectors[hideIdx].value}.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeDeduceTotalFromOneSector(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const theme = nextTheme(state);
  const split = rng.pick([
    { total: 60, counts: [24, 15, 12, 9] as const },
    { total: 72, counts: [27, 18, 15, 12] as const },
    { total: 90, counts: [36, 27, 18, 9] as const },
    { total: 120, counts: [48, 30, 24, 18] as const },
  ]);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const clueSector = ds.sectors[2];
  const askSector = ds.sectors[0];

  return {
    signature: `chal-tot:${theme.id}:${split.total}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `In a survey in ${island.display} (${theme.title}), the total number of ${theme.unit} is NOT given. You are told that the "${clueSector.label}" sector has a central angle of ${clueSector.degrees}° and represents ${clueSector.value} ${theme.unit}. The "${askSector.label}" sector has a central angle of ${askSector.degrees}°. (a) Deduce the total number of ${theme.unit} surveyed. (b) Find the exact count for "${askSector.label}" and the angle for every remaining sector.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        sectors: ds.sectors.map((s, idx) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: idx !== 2,
        })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} showing only ${clueSector.label} = ${clueSector.value} (${clueSector.degrees}°).`,
      },
      answerLines: 4,
      answer: `(a) Total = ${ds.total} ${theme.unit}; (b) ${askSector.label} = ${askSector.value} ${theme.unit}; Angles: ${ds.sectors.map((s) => `${s.label} ${s.degrees}°`).join(', ')}`,
      workingSteps: [
        `${clueSector.degrees}° out of 360° = ${clueSector.fractionText} of the whole pie represents ${clueSector.value} ${theme.unit}.`,
        `Total = ${clueSector.value} × (360 ÷ ${clueSector.degrees}) = ${ds.total} ${theme.unit}.`,
        `${askSector.label} = (${askSector.degrees} ÷ 360) × ${ds.total} = ${askSector.value} ${theme.unit}.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeMissingAngleAndPercent(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick(PERCENT_SPLITS.filter((s) => s.total >= 60));
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );
  const hideIdx = rng.pick([1, 2] as const);
  const hidden = ds.sectors[hideIdx];
  const shownAngles = ds.sectors
    .filter((_, idx) => idx !== hideIdx)
    .map((s) => `${s.label} = ${s.degrees}°`)
    .join(', ');

  return {
    signature: `chal-miss-ang:${theme.id}:${split.total}:${hideIdx}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `${student} records three sector angles from a pie chart of ${ds.total} ${theme.unit} (${theme.title}): ${shownAngles}. The fourth sector (${hidden.label}) is unlabelled. (a) Find the exact central angle of "${hidden.label}". (b) Convert "${hidden.label}" into a simplified fraction, an exact percentage, and its frequency out of ${ds.total}.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s, idx) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: idx === hideIdx,
        })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) with ${hidden.label} hidden in question mode.`,
      },
      answerLines: 4,
      answer: `(a) ${hidden.degrees}°; (b) Fraction = ${hidden.fractionText}, Percentage = ${hidden.percent}%, Count = ${hidden.value} ${theme.unit}`,
      workingSteps: [
        `Sum of known angles = ${360 - hidden.degrees}° → ${hidden.label} angle = 360° − ${360 - hidden.degrees}° = ${hidden.degrees}°.`,
        `Fraction = ${hidden.degrees}/360 = ${hidden.fractionText}; Percentage = (${hidden.degrees}/360) × 100% = ${hidden.percent}%.`,
        `Count = ${hidden.percent}% of ${ds.total} = ${hidden.value} ${theme.unit}.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeCompareTwoDifferentTotals(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [islA, islB] = [nextIsland(state), nextIsland(state)];
  const theme = nextTheme(state);
  const pairs = [
    { totalA: 60, degA: 144, countA: 24, totalB: 120, degB: 108, countB: 36 },
    { totalA: 40, degA: 180, countA: 20, totalB: 90, degB: 120, countB: 30 },
    { totalA: 36, degA: 150, countA: 15, totalB: 72, degB: 120, countB: 24 },
    { totalA: 30, degA: 144, countA: 12, totalB: 60, degB: 108, countB: 18 },
  ] as const;
  const p = rng.pick(pairs);
  const restA = p.totalA - p.countA;
  const dsA = buildValidatedPieDataset([
    { label: theme.labels[0], value: p.countA },
    { label: theme.labels[1], value: Math.floor(restA / 2) },
    { label: 'Other', value: restA - Math.floor(restA / 2) },
  ]);

  return {
    signature: `chal-cmp2:${theme.id}:${p.totalA}:${p.totalB}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `School A in ${islA.display} surveyed ${p.totalA} ${theme.unit} (shown below), where "${theme.labels[0]}" has a ${p.degA}° sector. School B in ${islB.display} surveyed ${p.totalB} ${theme.unit}, where "${theme.labels[0]}" has a smaller ${p.degB}° sector. A student claims: "School A MUST have more ${theme.unit} in '${theme.labels[0]}' because ${p.degA}° > ${p.degB}°." Prove mathematically whether this claim is right or wrong.`,
      visual: {
        type: 'pie-chart',
        title: `School A: ${theme.title}`,
        totalLabel: `Total = ${p.totalA} ${theme.unit}`,
        sectors: dsA.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart for School A (${p.totalA} total) where ${theme.labels[0]} is ${p.countA} (${p.degA}°).`,
      },
      answerLines: 4,
      answer: `Wrong — School A has (${p.degA}/360) × ${p.totalA} = ${p.countA}, whereas School B has (${p.degB}/360) × ${p.totalB} = ${p.countB} (${p.countB - p.countA} more!). A larger pie angle means a larger PROPORTION, not necessarily a larger actual count when totals differ.`,
      workingSteps: [
        `School A count = (${p.degA} ÷ 360) × ${p.totalA} = ${p.countA} ${theme.unit}.`,
        `School B count = (${p.degB} ÷ 360) × ${p.totalB} = ${p.countB} ${theme.unit}.`,
        `Since ${p.countB} > ${p.countA}, School B actually has ${p.countB - p.countA} more ${theme.unit} despite the smaller sector angle.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeRatioToPieAngles(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const ratioSets = [
    { ratio: [4, 3, 2, 1] as const, totalParts: 10, scale: 6 }, // total 60: 24, 18, 12, 6 -> 144, 108, 72, 36
    { ratio: [5, 4, 2, 1] as const, totalParts: 12, scale: 3 }, // total 36: 15, 12, 6, 3 -> 150, 120, 60, 30
    { ratio: [6, 5, 4, 3] as const, totalParts: 18, scale: 2 }, // total 36: 12, 10, 8, 6 -> 120, 100, 80, 60
    { ratio: [7, 5, 5, 3] as const, totalParts: 20, scale: 2 }, // total 40: 14, 10, 10, 6 -> 126, 90, 90, 54
  ] as const;
  const rs = rng.pick(ratioSets);
  const total = rs.totalParts * rs.scale;
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: rs.ratio[idx] * rs.scale })),
  );
  const degPerPart = 360 / rs.totalParts;

  return {
    signature: `chal-ratio:${theme.id}:${rs.ratio.join(':')}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `For "${theme.title}", ${student} finds the 4 categories (${theme.labels.join(' : ')}) are in the ratio ${rs.ratio.join(' : ')} across ${total} ${theme.unit}. (a) Find the central angle of every sector directly from the ratio (without needing the counts first). (b) Then calculate the exact count for each category.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: true,
        })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} with counts hidden, ratio ${rs.ratio.join(':')}.`,
      },
      answerLines: 4,
      answer: `(a) Angles: ${ds.sectors.map((s) => `${s.label} ${s.degrees}°`).join(', ')} (sum = 360°); (b) Counts: ${ds.sectors.map((s) => `${s.label} ${s.value}`).join(', ')}`,
      workingSteps: [
        `Total ratio parts = ${rs.ratio.join(' + ')} = ${rs.totalParts} parts → 1 part = 360° ÷ ${rs.totalParts} = ${degPerPart}°.`,
        `Angles: ${ds.sectors.map((s, i) => `${s.label} = ${rs.ratio[i]} × ${degPerPart}° = ${s.degrees}°`).join('; ')}.`,
        `1 part in counts = ${total} ÷ ${rs.totalParts} = ${rs.scale} → ${ds.sectors.map((s) => `${s.label}: ${s.value}`).join(', ')}.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeErrorSpotPieAngle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const theme = nextTheme(state);
  const split = rng.pick([
    { total: 40, counts: [16, 10, 8, 6] as const },
    { total: 60, counts: [24, 15, 12, 9] as const },
    { total: 90, counts: [36, 27, 18, 9] as const },
  ]);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
    true,
  );
  const focus = ds.sectors[0];
  const wrongAngle = focus.percent!; // common Grade 6 mistake: writing percentage directly as degrees!

  return {
    signature: `chal-err:${theme.id}:${split.total}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `For "${theme.title}" (Total = ${ds.total} ${theme.unit}), "${focus.label}" has ${focus.value} ${theme.unit}. ${student} calculates (${focus.value} ÷ ${ds.total}) × 100 = ${wrongAngle} and draws a ${wrongAngle}° sector on the pie chart! (a) Explain ${student}'s mathematical error clearly. (b) Calculate the true central angle for "${focus.label}" and all other sectors.`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        totalLabel: `Total = ${ds.total} ${theme.unit}`,
        sectors: ds.sectors.map((s) => ({ label: s.label, value: s.value })),
        showDegreesInAnswer: true,
        showPercentInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} (Total ${ds.total}) with ${focus.label} = ${focus.value}.`,
      },
      answerLines: 4,
      answer: `(a) ${student} found the PERCENTAGE (${wrongAngle}% out of 100) and treated it as degrees, forgetting a full circle is 360° (not 100°); (b) True angles: ${ds.sectors.map((s) => `${s.label} ${s.degrees}°`).join(', ')} (sum = 360°).`,
      workingSteps: [
        `${focus.value}/${ds.total} = ${focus.percent}%, NOT ${wrongAngle}°. A full circle has 360°, so multiply the fraction by 360° (or multiply ${focus.percent}% × 3.6°).`,
        `True angle for ${focus.label} = (${focus.value} ÷ ${ds.total}) × 360° = ${focus.degrees}°.`,
        `All true angles: ${ds.sectors.map((s) => `${s.label}: ${s.degrees}°`).join(', ')} → sum = 360°.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeReverseDifference(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const island = nextIsland(state);
  const theme = nextTheme(state);
  const split = rng.pick([
    { total: 72, counts: [27, 18, 15, 12] as const }, // diff 0-1 = 9 (45°), total 72
    { total: 90, counts: [36, 27, 18, 9] as const },  // diff 0-2 = 18 (72°), total 90
    { total: 120, counts: [48, 30, 24, 18] as const }, // diff 0-1 = 18 (54°), total 120
  ]);
  const ds = buildValidatedPieDataset(
    theme.labels.map((label, idx) => ({ label, value: split.counts[idx] })),
  );
  const sA = ds.sectors[0];
  const sB = ds.sectors[1];
  const diffAngle = sA.degrees - sB.degrees;
  const diffCount = sA.value - sB.value;

  return {
    signature: `chal-revdiff:${theme.id}:${split.total}`,
    question: {
      id: `cdh631-q${qNum}`,
      number: qNum,
      prompt: `In a pie chart for "${theme.title}" in ${island.display}, "${sA.label}" has central angle ${sA.degrees}° and "${sB.label}" has central angle ${sB.degrees}°. There are ${diffCount} more ${theme.unit} in "${sA.label}" than in "${sB.label}". (a) How many degrees correspond to those ${diffCount} ${theme.unit}? (b) Use that difference to deduce the total survey size and the count for "${ds.sectors[3].label}" (${ds.sectors[3].degrees}°).`,
      visual: {
        type: 'pie-chart',
        title: theme.title,
        sectors: ds.sectors.map((s) => ({
          label: s.label,
          value: s.value,
          hideValueInQuestion: true,
        })),
        showDegreesInAnswer: true,
        showLegend: true,
        alt: `Pie chart of ${theme.title} with counts hidden in question mode.`,
      },
      answerLines: 4,
      answer: `(a) ${diffAngle}° corresponds to ${diffCount} ${theme.unit}; (b) Total = ${ds.total} ${theme.unit}; ${ds.sectors[3].label} = ${ds.sectors[3].value} ${theme.unit}`,
      workingSteps: [
        `Angle difference = ${sA.degrees}° − ${sB.degrees}° = ${diffAngle}° represents ${diffCount} ${theme.unit}.`,
        `Total = ${diffCount} × (360° ÷ ${diffAngle}°) = ${ds.total} ${theme.unit}.`,
        `${ds.sectors[3].label} count = (${ds.sectors[3].degrees} ÷ 360) × ${ds.total} = ${ds.sectors[3].value} ${theme.unit}.`,
      ],
      marks: 4,
    },
  };
}

type TierBuilder = (qNum: number, state: GenerationState, rng: Rng) => BuiltQuestion;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportReadLargestSmallestFraction,
    buildSupportMissingSectorCount,
    buildSupportSimpleAngles,
    buildSupportBenchmarkPercentages,
    buildSupportWhenPieChartBest,
    buildSupportAngleFromFraction,
  ],
  core: [
    buildCoreFreqToDegreesAll,
    buildCoreFreqToPercentAndAngle,
    buildCoreCountFromAngles,
    buildCoreCountFromPercentages,
    buildCoreChartChoiceJustify,
    buildCoreConstructCompassSteps,
  ],
  challenge: [
    buildChallengeDeduceTotalFromOneSector,
    buildChallengeMissingAngleAndPercent,
    buildChallengeCompareTwoDifferentTotals,
    buildChallengeRatioToPieAngles,
    buildChallengeErrorSpotPieAngle,
    buildChallengeReverseDifference,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Read each pie chart carefully. Use the total frequency to find sector fractions, percentages, and central angles out of 360°.',
  core:
    'Convert frequencies into exact central angles using (frequency ÷ total) × 360° and percentages out of 100%. Always check that angles sum to 360°.',
  challenge:
    'Work backwards from sector angles and differences to deduce survey totals, compare pie charts with different totals, and critique chart choices.',
};

export const cdh631Generator: GeneratorModule = {
  outcomeCode: 'CDH631',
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
            prompt: `Pie Chart Task ${i + 1}: ${candidate.question.prompt}`,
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
        'Why must the central angles of all sectors in a pie chart always add up to exactly 360°?',
        'When comparing two pie charts from different schools, why can a smaller angle sometimes represent MORE students?',
        'Give one school survey where a pie chart is the best display and one where a line graph or bar chart is better.',
      ],
    };
  },
};
