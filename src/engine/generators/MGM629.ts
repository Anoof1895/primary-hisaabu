import { MALDIVIAN_STUDENTS } from '../../data/maldivesContext';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * MGM629 (Grade 6 — Measurement and Geometry — Measurement (M), NIE p. 62–63):
 * "Solve problems involving converting between units of time, organize personal time,
 * interpret timetables, manage scheduled activities and explain the process."
 *
 * Covers NIE indicators MGM629.a–d:
 * - Converting units of time including fractional & decimal hours (e.g. 1.5 h = 90 min,
 *   2.25 h = 135 min, 3/4 h = 45 min, 2/3 h = 40 min) and minutes/seconds/days
 * - Interpreting Maldivian MTCC/RTL ferry, domestic flight/seaplane, and KS2 school timetables
 * - Calculating elapsed durations across hours on 12-hour and 24-hour clocks (`timeline` SVG)
 * - Planning, completing, and checking conflict-free personal timetables with buffer times
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;
type TimelineVisual = Extract<QuestionVisual, { type: 'timeline' }>;

export function formatTime24(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function formatTime12(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 < 12 ? 'am' : 'pm';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${period}`;
}

export function formatDurationHM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h > 0 && m > 0) return `${h} h ${m} min`;
  if (h > 0) return `${h} h`;
  return `${m} min`;
}

/**
 * Converts exact quarter-hours (e.g. 6 quarters = 1.5 h) to exact integer minutes.
 */
export function quarterHoursToMinutes(quarters: number): number {
  return quarters * 15;
}

/**
 * Converts minutes (that are an exact multiple of 15) to an exact decimal-hours string
 * using integer hundredths (zero IEEE-754 drift).
 */
export function minutesToDecimalHoursExact(minutes: number): string {
  if (minutes % 15 !== 0) {
    throw new Error(
      `minutesToDecimalHoursExact requires a multiple of 15 min (got ${minutes}).`,
    );
  }
  const quarters = minutes / 15;
  const hundredths = quarters * 25;
  const whole = Math.floor(hundredths / 100);
  const frac = hundredths % 100;
  if (frac === 0) return String(whole);
  const fracStr = frac.toString().padStart(2, '0').replace(/0+$/, '');
  return `${whole}.${fracStr}`;
}

/**
 * Builds a clean bridge-to-hour timeline on either 24-hour or 12-hour clock.
 * Guarantees jump durations sum strictly to `endMin - startMin`.
 */
export function buildBridgeTimeline24(
  startMin: number,
  endMin: number,
  options?: {
    use12Hour?: boolean;
    hideJumps?: boolean;
    hideStart?: boolean;
    hideEnd?: boolean;
    alt?: string;
  },
): {
  visual: TimelineVisual;
  steps: string[];
  totalMinutes: number;
} {
  if (endMin <= startMin) {
    throw new Error(`Timeline requires startMin < endMin (${startMin}, ${endMin}).`);
  }
  const fmt = options?.use12Hour ? formatTime12 : formatTime24;
  const totalMinutes = endMin - startMin;
  const points: TimelineVisual['points'] = [];
  const jumps: TimelineVisual['jumps'] = [];
  const steps: string[] = [];

  points.push({ label: fmt(startMin), hiddenInQuestion: options?.hideStart });

  let cursor = startMin;
  const nextHour = Math.ceil(startMin / 60) * 60;

  if (startMin % 60 !== 0 && nextHour < endMin) {
    const bridge = nextHour - cursor;
    points.push({ label: fmt(nextHour) });
    jumps.push({
      fromIndex: points.length - 2,
      toIndex: points.length - 1,
      label: `+${bridge} min`,
      hiddenInQuestion: options?.hideJumps,
    });
    steps.push(`Bridge from ${fmt(cursor)} to ${fmt(nextHour)} = ${bridge} min.`);
    cursor = nextHour;
  }

  const wholeH = Math.floor((endMin - cursor) / 60);
  if (wholeH > 0) {
    const nextPt = cursor + wholeH * 60;
    const isFinal = nextPt === endMin;
    points.push({
      label: fmt(nextPt),
      hiddenInQuestion: isFinal ? options?.hideEnd : undefined,
    });
    jumps.push({
      fromIndex: points.length - 2,
      toIndex: points.length - 1,
      label: `+${wholeH} h`,
      hiddenInQuestion: options?.hideJumps,
    });
    steps.push(`Jump from ${fmt(cursor)} to ${fmt(nextPt)} = ${wholeH} h.`);
    cursor = nextPt;
  }

  if (cursor < endMin) {
    const tail = endMin - cursor;
    points.push({ label: fmt(endMin), hiddenInQuestion: options?.hideEnd });
    jumps.push({
      fromIndex: points.length - 2,
      toIndex: points.length - 1,
      label: `+${tail} min`,
      hiddenInQuestion: options?.hideJumps,
    });
    steps.push(`Jump from ${fmt(cursor)} to ${fmt(endMin)} = ${tail} min.`);
  }

  const visual: TimelineVisual = {
    type: 'timeline',
    points,
    jumps,
    alt:
      options?.alt ??
      `Timeline from ${fmt(startMin)} to ${fmt(endMin)} (${formatDurationHM(totalMinutes)}).`,
  };
  return { visual, steps, totalMinutes };
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportFractionalDecimalHours(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const cases = [
    { label: '0.5 hours', minutes: 30, work: '0.5 × 60 = 30 min' },
    { label: '1.5 hours', minutes: 90, work: '1 h (60 min) + 0.5 h (30 min) = 90 min' },
    { label: '2.5 hours', minutes: 150, work: '2 h (120 min) + 0.5 h (30 min) = 150 min' },
    { label: '3.5 hours', minutes: 210, work: '3 h (180 min) + 0.5 h (30 min) = 210 min' },
    { label: '1/4 hour', minutes: 15, work: '60 ÷ 4 = 15 min' },
    { label: '3/4 hour', minutes: 45, work: '3 × (60 ÷ 4) = 3 × 15 = 45 min' },
    { label: '1/2 hour', minutes: 30, work: '60 ÷ 2 = 30 min' },
    { label: '1 1/2 hours', minutes: 90, work: '60 + 30 = 90 min' },
    { label: '1.25 hours', minutes: 75, work: '60 + 15 = 75 min' },
    { label: '2 1/2 hours', minutes: 150, work: '120 + 30 = 150 min' },
  ] as const;

  const c = rng.pick(cases);
  const reverse = rng.bool() && c.label.includes('.');

  if (reverse) {
    const decStr = minutesToDecimalHoursExact(c.minutes);
    return {
      signature: `sup-rev-hr:${c.minutes}`,
      question: {
        id: `mgm629-q${qNum}`,
        number: qNum,
        prompt: `Convert ${c.minutes} minutes into hours (write your answer as a decimal number of hours).`,
        answerLines: 2,
        answer: `${decStr} h`,
        workingSteps: [
          `60 minutes = 1 hour and 30 minutes = 0.5 hours (15 minutes = 0.25 hours).`,
          `${c.minutes} ÷ 60 = ${decStr} h.`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `sup-frac-hr:${c.label}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `Convert ${c.label} into minutes.`,
      answerLines: 2,
      answer: `${c.minutes} min`,
      workingSteps: [
        `Remember: 1 hour = 60 minutes.`,
        `${c.work}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMtccFerryDirect(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const route = rng.pick([
    { name: 'Malé → Villingili', crossingMin: 10, interval: 15 },
    { name: 'Malé → Hulhumalé', crossingMin: 20, interval: 30 },
  ] as const);

  const firstDep = rng.pick([420, 450, 480, 510] as const); // 07:00, 07:30, 08:00, 08:30
  const deps = [0, 1, 2, 3].map((k) => firstDep + k * route.interval);
  const targetIdx = rng.pick([1, 2] as const);
  const chosenDep = deps[targetIdx];
  const waitMin = rng.pick([5, 8, 10, 12] as const);
  const reachJetty = chosenDep - waitMin;
  const arrival = chosenDep + route.crossingMin;

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatTime24(reachJetty) },
      { label: formatTime24(chosenDep) },
      { label: formatTime24(arrival), hiddenInQuestion: true },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${waitMin} min`, hiddenInQuestion: true },
      { fromIndex: 1, toIndex: 2, label: `+${route.crossingMin} min` },
    ],
    alt: `MTCC ferry timeline: arrive jetty ${formatTime24(reachJetty)}, depart ${formatTime24(chosenDep)}, crossing ${route.crossingMin} min.`,
  };

  return {
    signature: `sup-ferry:${route.name}:${firstDep}:${targetIdx}:${waitMin}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `MTCC Ferry (${route.name}) departures: ${deps.map(formatTime24).join(', ')} (crossing time: ${route.crossingMin} min). ${student} reaches the terminal at ${formatTime24(reachJetty)}. (a) Which ferry can ${student} catch and how long is the wait? (b) At what time does the ferry arrive?`,
      visual,
      answerLines: 2,
      answer: `(a) ${formatTime24(chosenDep)} ferry (wait ${waitMin} min); (b) ${formatTime24(arrival)}`,
      workingSteps: [
        `The earliest departure after ${formatTime24(reachJetty)} is ${formatTime24(chosenDep)}.`,
        `Wait time = ${formatTime24(chosenDep)} − ${formatTime24(reachJetty)} = ${waitMin} min.`,
        `Arrival time = ${formatTime24(chosenDep)} + ${route.crossingMin} min = ${formatTime24(arrival)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSchoolPeriodDuration(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const startMin = rng.pick([450, 465, 480] as const); // 07:30, 07:45, 08:00
  const p1Dur = rng.pick([40, 45] as const);
  const p2Dur = rng.pick([40, 45] as const);
  const breakDur = rng.pick([20, 25] as const);
  const p1End = startMin + p1Dur;
  const p2End = p1End + p2Dur;
  const breakEnd = p2End + breakDur;
  const totalLessonMin = p1Dur + p2Dur;

  const { visual, steps } = buildBridgeTimeline24(startMin, p2End, {
    hideJumps: true,
    alt: `School timetable timeline from ${formatTime24(startMin)} to ${formatTime24(p2End)}.`,
  });

  return {
    signature: `sup-school:${startMin}:${p1Dur}:${p2Dur}:${breakDur}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `Grade 6 Morning Timetable: Mathematics ${formatTime24(startMin)}–${formatTime24(p1End)} | Dhivehi ${formatTime24(p1End)}–${formatTime24(p2End)} | Interval ${formatTime24(p2End)}–${formatTime24(breakEnd)}. Use the timeline to find the total duration of Mathematics and Dhivehi combined.`,
      visual,
      answerLines: 2,
      answer: `${formatDurationHM(totalLessonMin)} (${totalLessonMin} min)`,
      workingSteps: [
        ...steps,
        `Total time from ${formatTime24(startMin)} to ${formatTime24(p2End)} = ${totalLessonMin} min = ${formatDurationHM(totalLessonMin)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBasicConversions(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.int(0, 2);
  if (mode === 0) {
    const mins = rng.pick([1.5, 2.5, 3, 4, 5, 6] as const);
    const secs = Math.round(mins * 60);
    return {
      signature: `sup-m2s:${mins}`,
      question: {
        id: `mgm629-q${qNum}`,
        number: qNum,
        prompt: `Convert ${mins} minutes into seconds.`,
        answerLines: 1,
        answer: `${secs} s`,
        workingSteps: [`1 minute = 60 seconds.`, `${mins} × 60 = ${secs} s.`],
        marks: 1,
      },
    };
  }
  if (mode === 1) {
    const days = rng.int(2, 6);
    const hours = days * 24;
    return {
      signature: `sup-d2h:${days}`,
      question: {
        id: `mgm629-q${qNum}`,
        number: qNum,
        prompt: `A supply boat journey across two atolls lasts ${days} full days. How many hours is this?`,
        answerLines: 1,
        answer: `${hours} h`,
        workingSteps: [`1 day = 24 hours.`, `${days} × 24 = ${hours} h.`],
        marks: 1,
      },
    };
  }
  const h = rng.int(2, 5);
  const m = rng.pick([15, 20, 25, 30, 40, 45] as const);
  const totalMin = h * 60 + m;
  return {
    signature: `sup-hm2m:${h}:${m}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `Convert ${h} h ${m} min into minutes.`,
      answerLines: 2,
      answer: `${totalMin} min`,
      workingSteps: [`${h} h = ${h} × 60 = ${h * 60} min.`, `${h * 60} + ${m} = ${totalMin} min.`],
      marks: 1,
    },
  };
}

function buildSupportPersonalScheduleFinish(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const startMin = rng.pick([960, 975, 990, 1005] as const); // 16:00, 16:15, 16:30, 16:45
  const act1 = rng.pick([25, 30, 35, 40] as const);
  const act2 = rng.pick([20, 25, 30, 45] as const);
  const mid = startMin + act1;
  const end = mid + act2;

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatTime24(startMin) },
      { label: formatTime24(mid), hiddenInQuestion: true },
      { label: formatTime24(end), hiddenInQuestion: true },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${act1} min` },
      { fromIndex: 1, toIndex: 2, label: `+${act2} min` },
    ],
    alt: `Personal study timeline starting at ${formatTime24(startMin)} with ${act1} min and ${act2} min activities.`,
  };

  return {
    signature: `sup-pers:${startMin}:${act1}:${act2}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `${student} begins their afternoon personal timetable at ${formatTime24(startMin)}: first ${act1} minutes of Quran reading, followed immediately by ${act2} minutes of Mathematics homework. Complete the timeline to find when ${student} finishes.`,
      visual,
      answerLines: 2,
      answer: `${formatTime24(end)} (Quran finishes at ${formatTime24(mid)})`,
      workingSteps: [
        `Quran reading ends at ${formatTime24(startMin)} + ${act1} min = ${formatTime24(mid)}.`,
        `Maths homework ends at ${formatTime24(mid)} + ${act2} min = ${formatTime24(end)}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDomesticFlightDuration(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const routes = [
    { dest: 'Kulhudhuffushi', dur: 55 },
    { dest: 'Laamu Kadhdhoo', dur: 50 },
    { dest: 'Fuvahmulah', dur: 75 },
    { dest: 'Addu (Gan)', dur: 90 },
    { dest: 'Hanimaadhoo', dur: 50 },
  ] as const;
  const r = rng.pick(routes);
  const startMin = rng.pick([500, 520, 565, 625, 680] as const); // 08:20, 08:40, 09:25, 10:25, 11:20
  const endMin = startMin + r.dur;
  const { visual, steps } = buildBridgeTimeline24(startMin, endMin, {
    hideJumps: true,
    alt: `Domestic flight timeline from Malé (${formatTime24(startMin)}) to ${r.dest} (${formatTime24(endMin)}).`,
  });

  return {
    signature: `sup-flight:${r.dest}:${startMin}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `A Maldivian domestic flight departs Malé at ${formatTime24(startMin)} and lands in ${r.dest} at ${formatTime24(endMin)}. Use the timeline below to calculate the flight duration.`,
      visual,
      answerLines: 2,
      answer: `${formatDurationHM(r.dur)} (${r.dur} min)`,
      workingSteps: [
        ...steps,
        `Total flight duration = ${r.dur} min = ${formatDurationHM(r.dur)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreDecimalFractionConvert(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const items = [
    { expr: '1.25 hours', minutes: 75, kind: 'dec' },
    { expr: '2.25 hours', minutes: 135, kind: 'dec' },
    { expr: '2.75 hours', minutes: 165, kind: 'dec' },
    { expr: '3.25 hours', minutes: 195, kind: 'dec' },
    { expr: '3.75 hours', minutes: 225, kind: 'dec' },
    { expr: '1 3/4 hours', minutes: 105, kind: 'frac' },
    { expr: '2 1/4 hours', minutes: 135, kind: 'frac' },
    { expr: '2 3/4 hours', minutes: 165, kind: 'frac' },
    { expr: '2/3 hour', minutes: 40, kind: 'frac' },
    { expr: '1 1/3 hours', minutes: 80, kind: 'frac' },
    { expr: '4.5 hours', minutes: 270, kind: 'dec' },
  ] as const;

  const item = rng.pick(items);
  const reverse = rng.bool() && item.minutes % 15 === 0;

  if (reverse) {
    const decH = minutesToDecimalHoursExact(item.minutes);
    return {
      signature: `core-conv-rev:${item.minutes}`,
      question: {
        id: `mgm629-q${qNum}`,
        number: qNum,
        prompt: `Express ${item.minutes} minutes as (a) hours and minutes, and (b) a decimal number of hours.`,
        answerLines: 2,
        answer: `(a) ${formatDurationHM(item.minutes)}; (b) ${decH} h`,
        workingSteps: [
          `Divide by 60: ${item.minutes} min = ${formatDurationHM(item.minutes)}.`,
          `Convert remainder minutes to a decimal of 60 min: ${item.minutes} ÷ 60 = ${decH} h.`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `core-conv-fwd:${item.expr}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `Convert ${item.expr} into (a) total minutes, and (b) hours and minutes.`,
      answerLines: 2,
      answer: `(a) ${item.minutes} min; (b) ${formatDurationHM(item.minutes)}`,
      workingSteps: [
        `Multiply by 60 minutes per hour: ${item.expr} = ${item.minutes} min.`,
        `Write in hours and minutes: ${item.minutes} min = ${formatDurationHM(item.minutes)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMtccFerryConnection(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const firstDep = rng.pick([435, 450, 495, 525] as const); // 07:15, 07:30, 08:15, 08:45
  const step = 30;
  const deps = [0, 1, 2, 3].map((k) => firstDep + k * step);
  const crossing = rng.pick([20, 25] as const);
  const walkMin = rng.pick([10, 12, 15, 18] as const);
  const chosenIdx = rng.pick([1, 2] as const);
  const dep = deps[chosenIdx];
  const arriveTerm = dep - rng.pick([7, 11, 14, 18] as const);
  const wait = dep - arriveTerm;
  const arrivePier = dep + crossing;
  const arriveDest = arrivePier + walkMin;
  const totalTime = arriveDest - arriveTerm;

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatTime24(arriveTerm) },
      { label: formatTime24(dep) },
      { label: formatTime24(arrivePier), hiddenInQuestion: true },
      { label: formatTime24(arriveDest), hiddenInQuestion: true },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${wait} min`, hiddenInQuestion: true },
      { fromIndex: 1, toIndex: 2, label: `+${crossing} min` },
      { fromIndex: 2, toIndex: 3, label: `+${walkMin} min` },
    ],
    alt: `Multi-step MTCC ferry timeline from ${formatTime24(arriveTerm)} to destination arrival ${formatTime24(arriveDest)}.`,
  };

  return {
    signature: `core-ferry-conn:${firstDep}:${chosenIdx}:${arriveTerm}:${crossing}:${walkMin}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `MTCC Ferry (Malé → Hulhumalé): Departs ${deps.map(formatTime24).join(', ')} (crossing: ${crossing} min). ${student} arrives at Malé Ferry Terminal at ${formatTime24(arriveTerm)}, catches the next ferry, and walks ${walkMin} min from Hulhumalé jetty to the library. Find (a) the arrival time at the library, and (b) the total door-to-door time.`,
      visual,
      answerLines: 3,
      answer: `(a) ${formatTime24(arriveDest)}; (b) ${formatDurationHM(totalTime)} (${totalTime} min)`,
      workingSteps: [
        `Earliest ferry after ${formatTime24(arriveTerm)} is ${formatTime24(dep)} (wait ${wait} min).`,
        `Ferry reaches Hulhumalé at ${formatTime24(dep)} + ${crossing} min = ${formatTime24(arrivePier)}.`,
        `After walking ${walkMin} min, arrival = ${formatTime24(arriveDest)}; total elapsed time = ${wait} + ${crossing} + ${walkMin} = ${totalTime} min (${formatDurationHM(totalTime)}).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreDomesticFlightTimetable(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const shift = rng.pick([0, 15, 30, 45] as const);
  const f1Dep = 500 + shift; // ~08:20+
  const f1Dur = rng.pick([85, 90, 95] as const);
  const f1Arr = f1Dep + f1Dur;

  const f2Dep = 615 + shift; // ~10:15+
  const f2Dur = rng.pick([50, 55, 60] as const);
  const f2Arr = f2Dep + f2Dur;

  const f3Dep = 820 + shift; // ~13:40+
  const f3Dur = rng.pick([70, 75, 80] as const);
  const f3Arr = f3Dep + f3Dur;

  const diff12 = f1Dur - f2Dur;

  const { visual, steps } = buildBridgeTimeline24(f1Dep, f1Arr, {
    hideJumps: true,
    alt: `Flight timeline from Malé (${formatTime24(f1Dep)}) to Addu Gan (${formatTime24(f1Arr)}).`,
  });

  return {
    signature: `core-flight-tt:${shift}:${f1Dur}:${f2Dur}:${f3Dur}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `Maldivian Domestic Flight Timetable from Malé: Q2-102 to Addu (Gan) ${formatTime24(f1Dep)}–${formatTime24(f1Arr)} | Q2-204 to Kulhudhuffushi ${formatTime24(f2Dep)}–${formatTime24(f2Arr)} | Q2-308 to Fuvahmulah ${formatTime24(f3Dep)}–${formatTime24(f3Arr)}. Find (a) the duration of flight Q2-102 to Addu, and (b) how many minutes longer Q2-102 is than Q2-204.`,
      visual,
      answerLines: 3,
      answer: `(a) ${formatDurationHM(f1Dur)} (${f1Dur} min); (b) ${diff12} min longer`,
      workingSteps: [
        ...steps,
        `Q2-102 duration = ${f1Dur} min (${formatDurationHM(f1Dur)}).`,
        `Q2-204 duration = ${formatTime24(f2Arr)} − ${formatTime24(f2Dep)} = ${f2Dur} min; difference = ${f1Dur} − ${f2Dur} = ${diff12} min.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreSchoolTimetableComplete(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const start = rng.pick([450, 460, 470, 480] as const); // 07:30..08:00
  const d1 = rng.pick([40, 45] as const);
  const dBreak = rng.pick([20, 25] as const);
  const d2 = rng.pick([40, 45] as const);
  const d3 = rng.pick([35, 40] as const);

  const t1 = start + d1;
  const t2 = t1 + dBreak;
  const t3 = t2 + d2;
  const t4 = t3 + d3;
  const totalClass = d1 + d2 + d3;

  return {
    signature: `core-school-comp:${start}:${d1}:${dBreak}:${d2}:${d3}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `Complete this Grade 6 school timetable starting at ${formatTime24(start)}: Mathematics (${d1} min), Interval (${dBreak} min), Science (${d2} min), and Islam (${d3} min). Write (a) the exact start and end time of Science, (b) the finish time of Islam, and (c) the total lesson time excluding Interval.`,
      answerLines: 3,
      answer: `(a) Science: ${formatTime24(t2)}–${formatTime24(t3)}; (b) Islam ends at ${formatTime24(t4)}; (c) ${formatDurationHM(totalClass)} (${totalClass} min)`,
      workingSteps: [
        `Maths: ${formatTime24(start)}–${formatTime24(t1)}; Interval: ${formatTime24(t1)}–${formatTime24(t2)}.`,
        `Science: ${formatTime24(t2)}–${formatTime24(t3)}; Islam: ${formatTime24(t3)}–${formatTime24(t4)}.`,
        `Total lesson time = ${d1} + ${d2} + ${d3} = ${totalClass} min = ${formatDurationHM(totalClass)}.`,
      ],
      marks: 3,
    },
  };
}

function buildCorePersonalScheduleWithPrayer(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const start = rng.pick([930, 945, 960] as const); // 15:30, 15:45, 16:00 (after Asr)
  const hwMin = rng.pick([45, 50, 60] as const);
  const snackMin = rng.pick([15, 20] as const);
  const sportMin = rng.pick([40, 45, 50] as const);
  const t1 = start + hwMin;
  const t2 = t1 + snackMin;
  const t3 = t2 + sportMin;
  const totalMin = t3 - start;

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatTime24(start) },
      { label: formatTime24(t1), hiddenInQuestion: true },
      { label: formatTime24(t2), hiddenInQuestion: true },
      { label: formatTime24(t3), hiddenInQuestion: true },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${hwMin} min` },
      { fromIndex: 1, toIndex: 2, label: `+${snackMin} min` },
      { fromIndex: 2, toIndex: 3, label: `+${sportMin} min` },
    ],
    alt: `Afternoon personal schedule starting at ${formatTime24(start)} with ${hwMin} min homework, ${snackMin} min snack, and ${sportMin} min swimming.`,
  };

  return {
    signature: `core-pers-asr:${start}:${hwMin}:${snackMin}:${sportMin}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `After Asr prayer, ${student} follows a personal timetable starting at ${formatTime24(start)}: ${hwMin} min Homework, ${snackMin} min Short Break, and ${sportMin} min Swimming Practice. Use the timeline to find when ${student} finishes and whether ${student} is ready before Maghrib at 18:10.`,
      visual,
      answerLines: 3,
      answer: `Finishes at ${formatTime24(t3)} (${formatDurationHM(totalMin)} total) — ${t3 <= 1090 ? `Yes, ${1090 - t3} min before Maghrib` : `No, ${t3 - 1090} min past Maghrib`}`,
      workingSteps: [
        `Homework: ${formatTime24(start)}–${formatTime24(t1)}; Break: ${formatTime24(t1)}–${formatTime24(t2)}; Swimming: ${formatTime24(t2)}–${formatTime24(t3)}.`,
        `Total time = ${hwMin} + ${snackMin} + ${sportMin} = ${totalMin} min (${formatDurationHM(totalMin)}).`,
        t3 <= 1090
          ? `Compare ${formatTime24(t3)} with 18:10: ${1090 - t3} min to spare before Maghrib.`
          : `Compare ${formatTime24(t3)} with 18:10: exceeds by ${t3 - 1090} min.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreCompareFractionalTimes(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const quarters = rng.pick([5, 6, 7, 9, 10, 11] as const); // 1.25h, 1.5h, 1.75h, 2.25h, 2.5h, 2.75h
  const minA = quarterHoursToMinutes(quarters);
  const decStr = minutesToDecimalHoursExact(minA);
  const delta = rng.pick([-20, -15, -10, 10, 15, 25] as const);
  const minB = minA + delta;
  const diff = Math.abs(delta);
  const longer = minA > minB ? `${decStr} hours` : `${minB} minutes`;

  return {
    signature: `core-cmp-frac:${quarters}:${delta}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `A speedboat crossing takes ${decStr} hours, while a ferry journey takes ${minB} minutes. Convert to the same unit to find which journey is longer, and by how many minutes.`,
      answerLines: 2,
      answer: `${longer} is longer by ${diff} min`,
      workingSteps: [
        `Convert ${decStr} hours to minutes: ${decStr} × 60 = ${minA} min.`,
        `Compare ${minA} min and ${minB} min: difference = ${diff} min (${longer} is longer).`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeLatestFerryForFlight(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const flightDep = rng.pick([615, 645, 690, 735, 780] as const); // 10:15, 10:45, 11:30, 12:15, 13:00
  const checkInBuffer = rng.pick([45, 50, 60] as const);
  const ferryCross = 15;
  const latestAirportArr = flightDep - checkInBuffer;
  const latestFerryDep = latestAirportArr - ferryCross;

  // Build 4 ferries spaced every 20 min where index 1 is the latest valid ferry and index 2 is strictly too late
  const validOffset = rng.pick([5, 10] as const);
  const bestFerry = latestFerryDep - validOffset;
  const ferries = [bestFerry - 20, bestFerry, bestFerry + 20, bestFerry + 40];
  const dest = rng.pick(['Addu (Gan)', 'Fuvahmulah', 'Kulhudhuffushi'] as const);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatTime24(latestFerryDep), hiddenInQuestion: true },
      { label: formatTime24(latestAirportArr), hiddenInQuestion: true },
      { label: formatTime24(flightDep) },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${ferryCross} min` },
      { fromIndex: 1, toIndex: 2, label: `+${checkInBuffer} min` },
    ],
    alt: `Backwards planning timeline to catch ${formatTime24(flightDep)} flight with ${checkInBuffer} min check-in and ${ferryCross} min airport ferry.`,
  };

  return {
    signature: `chal-back-ferry:${flightDep}:${checkInBuffer}:${validOffset}:${dest}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `${student}’s family has a ${formatTime24(flightDep)} Maldivian flight to ${dest} and must reach Velana Airport (Hulhulé) at least ${checkInBuffer} minutes before departure. The Malé → Hulhulé airport ferry takes ${ferryCross} minutes and departs at: ${ferries.map(formatTime24).join(', ')}. Work backwards on the timeline to find the LATEST ferry they can catch, and explain why the next ferry is too late.`,
      visual,
      answerLines: 3,
      answer: `${formatTime24(bestFerry)} ferry (must board by ${formatTime24(latestFerryDep)} to reach airport by ${formatTime24(latestAirportArr)}; ${formatTime24(ferries[2])} arrives too late at ${formatTime24(ferries[2] + ferryCross)})`,
      workingSteps: [
        `Latest arrival at Velana Airport = ${formatTime24(flightDep)} − ${checkInBuffer} min = ${formatTime24(latestAirportArr)}.`,
        `Latest possible ferry departure = ${formatTime24(latestAirportArr)} − ${ferryCross} min = ${formatTime24(latestFerryDep)}.`,
        `From the timetable, ${formatTime24(bestFerry)} is the latest ferry on or before ${formatTime24(latestFerryDep)} (${formatTime24(ferries[2])} would arrive at ${formatTime24(ferries[2] + ferryCross)}, missing check-in).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeConflictFreeSchedule(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const start = rng.pick([930, 945, 960] as const); // 15:30, 15:45, 16:00
  const deadline = start + rng.pick([150, 165, 180] as const);
  const available = deadline - start;

  const mathQ = rng.pick([2, 3] as const); // 0.5h (30m) or 0.75h (45m)
  const mathMin = quarterHoursToMinutes(mathQ);
  const mathDec = minutesToDecimalHoursExact(mathMin);
  const dhivMin = rng.pick([30, 35, 40] as const);
  const quranMin = rng.pick([25, 30] as const);
  const breaksTotal = rng.pick([15, 20] as const); // e.g., two short transition breaks
  const totalNeeded = mathMin + dhivMin + quranMin + breaksTotal;
  const finish = start + totalNeeded;
  const fits = totalNeeded <= available;
  const margin = Math.abs(available - totalNeeded);

  return {
    signature: `chal-sched:${start}:${deadline}:${mathQ}:${dhivMin}:${quranMin}:${breaksTotal}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `${student} needs to organise a conflict-free personal timetable between ${formatTime24(start)} and ${formatTime24(deadline)}: Mathematics (${mathDec} h), Dhivehi (${dhivMin} min), Quran revision (${quranMin} min), plus ${breaksTotal} min total for short breaks. (a) Convert all durations to minutes and find the total time needed. (b) Can ${student} finish on time, and by how many minutes early or late?`,
      answerLines: 3,
      answer: `(a) ${totalNeeded} min (${formatDurationHM(totalNeeded)}); (b) ${fits ? `Yes, finishes at ${formatTime24(finish)} with ${margin} min to spare` : `No, finishes at ${formatTime24(finish)} (${margin} min past ${formatTime24(deadline)})`}`,
      workingSteps: [
        `Convert ${mathDec} h to minutes: ${mathDec} × 60 = ${mathMin} min.`,
        `Total time needed = ${mathMin} + ${dhivMin} + ${quranMin} + ${breaksTotal} = ${totalNeeded} min (${formatDurationHM(totalNeeded)}).`,
        `Available window (${formatTime24(start)} to ${formatTime24(deadline)}) = ${available} min; finishes at ${formatTime24(finish)} (${fits ? `${margin} min spare` : `${margin} min short`}).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeFractionalMultiStepTrip(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const q1 = rng.pick([3, 5, 6, 7] as const); // 0.75, 1.25, 1.5, 1.75 h
  const q2 = rng.pick([5, 6, 7, 9] as const); // 1.25, 1.5, 1.75, 2.25 h
  const q3 = rng.pick([2, 3, 4, 5] as const); // 0.5, 0.75, 1, 1.25 h
  const m1 = quarterHoursToMinutes(q1);
  const m2 = quarterHoursToMinutes(q2);
  const m3 = quarterHoursToMinutes(q3);
  const totalMin = m1 + m2 + m3;
  const totalDecH = minutesToDecimalHoursExact(totalMin);

  return {
    signature: `chal-frac-trip:${q1}:${q2}:${q3}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `A Maldivian pole-and-line fishing dhoni sails out for ${minutesToDecimalHoursExact(m1)} hours, spends ${minutesToDecimalHoursExact(m2)} hours fishing near a FAD buoy, and takes ${minutesToDecimalHoursExact(m3)} hours to return to harbour. Find the total trip duration in (a) total minutes, (b) hours and minutes, and (c) decimal hours.`,
      answerLines: 3,
      answer: `(a) ${totalMin} min; (b) ${formatDurationHM(totalMin)}; (c) ${totalDecH} h`,
      workingSteps: [
        `Convert each part to minutes: ${m1} min + ${m2} min + ${m3} min = ${totalMin} min.`,
        `In hours and minutes: ${totalMin} min = ${formatDurationHM(totalMin)}.`,
        `In decimal hours: ${totalMin} ÷ 60 = ${totalDecH} h.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSeaplaneDelayTimeline(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const schedDep = rng.pick([520, 550, 585, 620, 675] as const); // 08:40..11:15
  const schedDur = rng.pick([35, 40, 45, 50] as const);
  const delayMin = rng.pick([25, 35, 40, 50] as const);
  const extraWind = rng.pick([10, 15, 20] as const);

  const actualDep = schedDep + delayMin;
  const actualDur = schedDur + extraWind;
  const actualArr = actualDep + actualDur;
  const totalFromSched = actualArr - schedDep;

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatTime24(schedDep) },
      { label: formatTime24(actualDep), hiddenInQuestion: true },
      { label: formatTime24(actualArr), hiddenInQuestion: true },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${delayMin} min` },
      { fromIndex: 1, toIndex: 2, label: `+${actualDur} min` },
    ],
    alt: `Seaplane delay timeline from scheduled ${formatTime24(schedDep)}, delayed ${delayMin} min, flight ${actualDur} min.`,
  };

  return {
    signature: `chal-seaplane:${schedDep}:${schedDur}:${delayMin}:${extraWind}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `A seaplane from Velana Seaplane Terminal is scheduled to depart at ${formatTime24(schedDep)} for a ${schedDur}-minute flight to Baa Atoll. Monsoon rain delays departure by ${delayMin} minutes, and strong headwinds add ${extraWind} minutes to the flight time. Use the timeline to find (a) the actual arrival time, and (b) total elapsed time from the original scheduled departure.`,
      visual,
      answerLines: 3,
      answer: `(a) ${formatTime24(actualArr)}; (b) ${formatDurationHM(totalFromSched)} (${totalFromSched} min)`,
      workingSteps: [
        `Actual departure = ${formatTime24(schedDep)} + ${delayMin} min = ${formatTime24(actualDep)}.`,
        `Actual flight time = ${schedDur} + ${extraWind} = ${actualDur} min → arrival at ${formatTime24(actualArr)}.`,
        `Total time from ${formatTime24(schedDep)} to ${formatTime24(actualArr)} = ${delayMin} + ${actualDur} = ${totalFromSched} min (${formatDurationHM(totalFromSched)}).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeSchoolDayPeriodLength(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Construct exact integer period lengths
  const configs = [
    { start: 450, assembly: 15, interval: 25, periods: 6, periodLen: 40 }, // 07:30 -> 12:10 (280m)
    { start: 450, assembly: 15, interval: 30, periods: 6, periodLen: 45 }, // 07:30 -> 12:45 (315m)
    { start: 450, assembly: 20, interval: 25, periods: 5, periodLen: 45 }, // 07:30 -> 12:00 (270m)
    { start: 480, assembly: 15, interval: 20, periods: 6, periodLen: 35 }, // 08:00 -> 12:05 (245m)
    { start: 450, assembly: 10, interval: 20, periods: 6, periodLen: 45 }, // 07:30 -> 12:30 (300m)
  ] as const;

  const c = rng.pick(configs);
  const totalDay = c.assembly + c.interval + c.periods * c.periodLen;
  const endDay = c.start + totalDay;
  // Interval sits right after Period 3
  const p3End = c.start + c.assembly + 3 * c.periodLen;
  const p4Start = p3End + c.interval;
  const p4End = p4Start + c.periodLen;

  return {
    signature: `chal-school-rev:${c.start}:${c.assembly}:${c.interval}:${c.periods}:${c.periodLen}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `A Grade 6 morning school session runs from ${formatTime24(c.start)} to ${formatTime24(endDay)}. It begins with a ${c.assembly}-minute assembly, has ${c.periods} equal lesson periods, and includes a ${c.interval}-minute Interval right after Period 3. Calculate (a) the exact length of each lesson period, and (b) the start and end time of Period 4.`,
      answerLines: 3,
      answer: `(a) ${c.periodLen} min; (b) ${formatTime24(p4Start)}–${formatTime24(p4End)}`,
      workingSteps: [
        `Total school session = ${formatTime24(endDay)} − ${formatTime24(c.start)} = ${totalDay} min.`,
        `Subtract assembly and interval: ${totalDay} − (${c.assembly} + ${c.interval}) = ${c.periods * c.periodLen} min for ${c.periods} periods → ${c.periodLen} min each.`,
        `After assembly and 3 periods: ${formatTime24(p3End)}; after ${c.interval} min Interval, Period 4 runs ${formatTime24(p4Start)}–${formatTime24(p4End)}.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeFractionalHoursToSeconds(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const cases = [
    { label: '0.25 hours', mins: 15, secs: 900 },
    { label: '0.5 hours', mins: 30, secs: 1800 },
    { label: '0.75 hours', mins: 45, secs: 2700 },
    { label: '1/3 hour', mins: 20, secs: 1200 },
    { label: '2/3 hour', mins: 40, secs: 2400 },
    { label: '1.25 hours', mins: 75, secs: 4500 },
    { label: '1.5 hours', mins: 90, secs: 5400 },
  ] as const;

  const c = rng.pick(cases);
  return {
    signature: `chal-h2s:${c.label}`,
    question: {
      id: `mgm629-q${qNum}`,
      number: qNum,
      prompt: `A reef timelapse camera records continuously for ${c.label}. Convert this duration first into minutes and then into total seconds.`,
      answerLines: 2,
      answer: `${c.mins} min = ${c.secs.toLocaleString('en-US')} s`,
      workingSteps: [
        `Convert ${c.label} to minutes: ${c.mins} min.`,
        `Convert minutes to seconds (× 60): ${c.mins} × 60 = ${c.secs.toLocaleString('en-US')} s.`,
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
    buildSupportFractionalDecimalHours,
    buildSupportMtccFerryDirect,
    buildSupportSchoolPeriodDuration,
    buildSupportBasicConversions,
    buildSupportPersonalScheduleFinish,
    buildSupportDomesticFlightDuration,
  ],
  core: [
    buildCoreDecimalFractionConvert,
    buildCoreMtccFerryConnection,
    buildCoreDomesticFlightTimetable,
    buildCoreSchoolTimetableComplete,
    buildCorePersonalScheduleWithPrayer,
    buildCoreCompareFractionalTimes,
  ],
  challenge: [
    buildChallengeLatestFerryForFlight,
    buildChallengeConflictFreeSchedule,
    buildChallengeFractionalMultiStepTrip,
    buildChallengeSeaplaneDelayTimeline,
    buildChallengeSchoolDayPeriodLength,
    buildChallengeFractionalHoursToSeconds,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Convert between hours, minutes, and seconds (including half and quarter hours), read Maldivian ferry and school timetables, and use timelines to find elapsed times.',
  core:
    'Convert fractional and decimal hours accurately, interpret 24-hour ferry, flight, and school timetables, and calculate multi-step durations across hours.',
  challenge:
    'Work backwards on travel timetables with check-in buffers, organise conflict-free personal schedules, and solve multi-step fractional-hour conversion problems.',
};

export const mgm629Generator: GeneratorModule = {
  outcomeCode: 'MGM629',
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

      const finalItem = chosen ?? builder(i + 1, rng);
      seenSignatures.add(finalItem.signature);
      seenPrompts.add(finalItem.question.prompt);
      questions.push(finalItem.question);
    }

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: INSTRUCTIONS_BY_TIER[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why is 1.5 hours equal to 1 h 30 min (90 min) and NOT 1 h 50 min? Explain using base-60 time.',
        'When planning a ferry-to-flight connection, why is working backwards from the flight departure time safer than guessing?',
        'How does keeping a personal afternoon timetable with buffer times help you complete homework and prayer routines on time?',
      ],
    };
  },
};
