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
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * MGM528 (Grade 5 — Measurement and Geometry — Measurement (M)):
 * "Selects and uses appropriate units to estimate, measure, and solve problems
 * involving time; mentally and using written methods."
 *
 * Covers NIE indicators MGM528.a–d:
 * - Calculating time intervals via bridge-to-hour timeline jumps
 * - Exact base-60 time-unit conversions (hours <-> minutes <-> seconds)
 * - Real-life Maldivian speedboat/flight schedules and study timetables
 */

export function minsSecToSeconds(mins: number, secs: number): number {
  return mins * 60 + secs;
}

export function secondsToMinsSec(totalSeconds: number): {
  mins: number;
  secs: number;
} {
  return {
    mins: Math.floor(totalSeconds / 60),
    secs: totalSeconds % 60,
  };
}

export function hoursMinToMinutes(hours: number, mins: number): number {
  return hours * 60 + mins;
}

export function minutesToHoursMin(totalMinutes: number): {
  hours: number;
  mins: number;
} {
  return {
    hours: Math.floor(totalMinutes / 60),
    mins: totalMinutes % 60,
  };
}

export function formatClock12(totalMinutesFromMidnight: number): string {
  const normalized = ((totalMinutesFromMidnight % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period = h24 < 12 ? 'am' : 'pm';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${period}`;
}

export function formatDurationHM(totalMinutes: number): string {
  const { hours, mins } = minutesToHoursMin(totalMinutes);
  if (hours > 0 && mins > 0) return `${hours} h ${mins} min`;
  if (hours > 0) return `${hours} h`;
  return `${mins} min`;
}

export function formatDurationMS(totalSeconds: number): string {
  const { mins, secs } = secondsToMinsSec(totalSeconds);
  if (mins > 0 && secs > 0) return `${mins} min ${secs} s`;
  if (mins > 0) return `${mins} min`;
  return `${secs} s`;
}

type TimelineVisual = Extract<QuestionVisual, { type: 'timeline' }>;

/**
 * Builds a bridge-to-hour timeline between `startMin` and `endMin` (strictly startMin < endMin).
 * Guarantees that the sum of jump durations equals `endMin - startMin`.
 */
export function buildBridgeTimeline(
  startMin: number,
  endMin: number,
  options?: {
    hideJumps?: boolean;
    hideStart?: boolean;
    hideEnd?: boolean;
    alt?: string;
  },
): {
  visual: TimelineVisual;
  stepDescriptions: string[];
  totalMinutes: number;
} {
  const totalMinutes = endMin - startMin;
  const points: TimelineVisual['points'] = [];
  const jumps: TimelineVisual['jumps'] = [];
  const stepDescriptions: string[] = [];

  points.push({
    label: formatClock12(startMin),
    hiddenInQuestion: options?.hideStart,
  });

  let cursor = startMin;
  const nextWholeHour = Math.ceil(startMin / 60) * 60;

  // Step 1: bridge from startMin to next whole hour if not already on the hour and nextWholeHour < endMin
  if (startMin % 60 !== 0 && nextWholeHour < endMin) {
    const bridgeMin = nextWholeHour - cursor;
    points.push({ label: formatClock12(nextWholeHour) });
    jumps.push({
      fromIndex: points.length - 2,
      toIndex: points.length - 1,
      label: `+${bridgeMin} min`,
      hiddenInQuestion: options?.hideJumps,
    });
    stepDescriptions.push(
      `From ${formatClock12(cursor)} to ${formatClock12(nextWholeHour)} is ${bridgeMin} min.`,
    );
    cursor = nextWholeHour;
  }

  // Step 2: whole hours jump if >= 60 min remain
  const remainingHours = Math.floor((endMin - cursor) / 60);
  if (remainingHours > 0) {
    const nextPt = cursor + remainingHours * 60;
    const isFinal = nextPt === endMin;
    points.push({
      label: formatClock12(nextPt),
      hiddenInQuestion: isFinal ? options?.hideEnd : undefined,
    });
    jumps.push({
      fromIndex: points.length - 2,
      toIndex: points.length - 1,
      label: `+${remainingHours} h`,
      hiddenInQuestion: options?.hideJumps,
    });
    stepDescriptions.push(
      `From ${formatClock12(cursor)} to ${formatClock12(nextPt)} is ${remainingHours} h.`,
    );
    cursor = nextPt;
  }

  // Step 3: remaining minutes to endMin
  if (cursor < endMin) {
    const tailMin = endMin - cursor;
    points.push({
      label: formatClock12(endMin),
      hiddenInQuestion: options?.hideEnd,
    });
    jumps.push({
      fromIndex: points.length - 2,
      toIndex: points.length - 1,
      label: `+${tailMin} min`,
      hiddenInQuestion: options?.hideJumps,
    });
    stepDescriptions.push(
      `From ${formatClock12(cursor)} to ${formatClock12(endMin)} is ${tailMin} min.`,
    );
  }

  const visual: TimelineVisual = {
    type: 'timeline',
    points,
    jumps,
    alt:
      options?.alt ??
      `Timeline from ${formatClock12(startMin)} to ${formatClock12(endMin)} (${formatDurationHM(totalMinutes)}).`,
  };

  return { visual, stepDescriptions, totalMinutes };
}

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

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  return isl;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportTimelineElapsed(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startH = rng.int(7, 9);
  const startM = rng.pick([15, 30, 45]);
  const startTotal = startH * 60 + startM;
  const wholeHoursAfter = rng.int(1, 2);
  const endTotal = (startH + 1 + wholeHoursAfter) * 60; // exact hour end, e.g. 8:45 am -> 11:00 am
  const { visual, stepDescriptions, totalMinutes } = buildBridgeTimeline(
    startTotal,
    endTotal,
    { hideJumps: true },
  );

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `${student} started a school art project at ${formatClock12(startTotal)} and finished at ${formatClock12(endTotal)}. Use the timeline below to calculate how long the project took.`,
    visual,
    answerLines: 2,
    answer: formatDurationHM(totalMinutes),
    workingSteps: [
      ...stepDescriptions,
      `Total elapsed time = ${formatDurationHM(totalMinutes)}.`,
    ],
    marks: 2,
  };
}

function buildSupportHoursMinutesWhole(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const toMin = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (toMin) {
    const h = rng.int(2, 9);
    const mins = hoursMinToMinutes(h, 0);
    return {
      id: `mgm528-q${qNum}`,
      number: qNum,
      prompt: `Convert ${h} hours into minutes.`,
      answerLines: 1,
      answer: `${mins} min`,
      workingSteps: [`1 hour = 60 minutes.`, `${h} × 60 = ${mins} min.`],
      marks: 1,
    };
  }

  const h = rng.int(2, 8);
  const mins = h * 60;
  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mins} minutes into hours.`,
    answerLines: 1,
    answer: `${h} h`,
    workingSteps: [`60 minutes = 1 hour.`, `${mins} ÷ 60 = ${h} h.`],
    marks: 1,
  };
}

function buildSupportMinutesSecondsWhole(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const toSec = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (toSec) {
    const m = rng.int(2, 10);
    const secs = minsSecToSeconds(m, 0);
    return {
      id: `mgm528-q${qNum}`,
      number: qNum,
      prompt: `Convert ${m} minutes into seconds.`,
      answerLines: 1,
      answer: `${secs} s`,
      workingSteps: [`1 minute = 60 seconds.`, `${m} × 60 = ${secs} s.`],
      marks: 1,
    };
  }

  const m = rng.int(2, 9);
  const secs = m * 60;
  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `Convert ${secs} seconds into minutes.`,
    answerLines: 1,
    answer: `${m} min`,
    workingSteps: [`60 seconds = 1 minute.`, `${secs} ÷ 60 = ${m} min.`],
    marks: 1,
  };
}

function buildSupportTimelineFindEnd(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const startH = rng.int(13, 15);
  const startM = rng.pick([15, 30, 45]);
  const startTotal = startH * 60 + startM;
  const durH = rng.int(1, 2);
  const durM = 60 - startM; // lands cleanly on the hour
  const durTotal = durH * 60 + durM;
  const endTotal = startTotal + durTotal;

  const { visual, stepDescriptions } = buildBridgeTimeline(startTotal, endTotal, {
    hideEnd: true,
  });

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `A ferry leaves ${island.display} at ${formatClock12(startTotal)} for a ${formatDurationHM(durTotal)} crossing. Use the timeline to find its arrival time.`,
    visual,
    answerLines: 2,
    answer: formatClock12(endTotal),
    workingSteps: [
      ...stepDescriptions,
      `Arrival time = ${formatClock12(endTotal)}.`,
    ],
    marks: 2,
  };
}

function buildSupportStudyScheduleWord(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startH = rng.int(16, 17);
  const startM = rng.pick([0, 15, 20, 30]);
  const durM = rng.pick([25, 30, 35, 40, 45]);
  const startTotal = startH * 60 + startM;
  const endTotal = startTotal + durM;

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `${student} begins reading Quran at ${formatClock12(startTotal)} and reads for ${durM} minutes. At what time does ${student} finish?`,
    answerLines: 2,
    answer: formatClock12(endTotal),
    workingSteps: [
      `Add ${durM} minutes to ${formatClock12(startTotal)}.`,
      `Finish time = ${formatClock12(endTotal)}.`,
    ],
    marks: 2,
  };
}

function buildSupportMixedMinSec(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = rng.int(1, 4);
  const secs = rng.pick([10, 15, 20, 25, 30, 35, 40, 45]);
  const totalSec = minsSecToSeconds(mins, secs);

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mins} min ${secs} s into seconds.`,
    answerLines: 2,
    answer: `${totalSec} s`,
    workingSteps: [
      `${mins} min = ${mins} × 60 = ${mins * 60} s.`,
      `${mins * 60} s + ${secs} s = ${totalSec} s.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreBridgeTimelineInterval(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startH = rng.int(8, 15);
  const startM = rng.pick([20, 25, 35, 40, 45, 50]);
  const startTotal = startH * 60 + startM;
  const hoursSpan = rng.int(1, 3);
  const endM = rng.pick([0, 10, 15, 20, 25, 30]);
  const endTotal = (startH + 1 + hoursSpan) * 60 + endM;

  const { visual, stepDescriptions, totalMinutes } = buildBridgeTimeline(
    startTotal,
    endTotal,
    { hideJumps: true },
  );

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `${student} attended a science camp from ${formatClock12(startTotal)} until ${formatClock12(endTotal)}. Use the bridge-to-hour timeline below to find the total time interval.`,
    visual,
    answerLines: 2,
    answer: formatDurationHM(totalMinutes),
    workingSteps: [
      ...stepDescriptions,
      `Add the jumps: total duration = ${formatDurationHM(totalMinutes)}.`,
    ],
    marks: 2,
  };
}

function buildCoreMinsSecToSeconds(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = rng.int(2, 9);
  const secs = rng.int(6, 54);
  const totalSec = minsSecToSeconds(mins, secs);

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mins} minutes ${secs} seconds into seconds.`,
    answerLines: 2,
    answer: `${totalSec} s`,
    workingSteps: [
      `${mins} minutes = ${mins} × 60 = ${mins * 60} seconds.`,
      `${mins * 60} + ${secs} = ${totalSec} seconds.`,
    ],
    marks: 2,
  };
}

function buildCoreMinutesToHoursMin(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = rng.int(3, 9);
  const remMins = rng.int(3, 55);
  const totalMins = hoursMinToMinutes(hours, remMins);

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `How many hours and minutes are there in ${totalMins} minutes?`,
    answerLines: 2,
    answer: `${hours} h ${remMins} min`,
    workingSteps: [
      `60 × ${hours} = ${hours * 60} minutes.`,
      `${totalMins} = ${hours * 60} + ${remMins}, which is ${hours} h ${remMins} min.`,
    ],
    marks: 2,
  };
}

function buildCoreSecondsToMinsSec(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = rng.int(3, 8);
  const secs = rng.int(5, 55);
  const totalSec = minsSecToSeconds(mins, secs);

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `Convert ${totalSec} seconds into minutes and seconds.`,
    answerLines: 2,
    answer: `${mins} min ${secs} s`,
    workingSteps: [
      `60 × ${mins} = ${mins * 60} seconds.`,
      `${totalSec} − ${mins * 60} = ${secs} seconds, so ${totalSec} s = ${mins} min ${secs} s.`,
    ],
    marks: 2,
  };
}

function buildCoreSpeedboatCrossingNoon(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const islandA = nextIsland(state);
  const islandB = nextIsland(state);
  const startH = rng.int(10, 11);
  const startM = rng.pick([15, 25, 35, 45]);
  const startTotal = startH * 60 + startM;
  const durTotal = rng.pick([95, 110, 125, 135, 145, 155]);
  const endTotal = startTotal + durTotal;

  const { visual, stepDescriptions } = buildBridgeTimeline(startTotal, endTotal, {
    hideEnd: true,
  });

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `A speedboat departs ${islandA.display} for ${islandB.display} at ${formatClock12(startTotal)}. The trip takes ${formatDurationHM(durTotal)}. Use the timeline to find its arrival time.`,
    visual,
    answerLines: 2,
    answer: formatClock12(endTotal),
    workingSteps: [
      ...stepDescriptions,
      `Arrival time = ${formatClock12(endTotal)}.`,
    ],
    marks: 2,
  };
}

function buildCoreStudyTimetable(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startH = rng.int(15, 16);
  const startM = rng.pick([15, 20, 30, 40]);
  const startTotal = startH * 60 + startM;
  const mathMin = rng.pick([35, 40, 45, 50]);
  const sciMin = rng.pick([25, 30, 35, 40]);
  const totalDur = mathMin + sciMin;
  const endTotal = startTotal + totalDur;

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `${student} starts homework at ${formatClock12(startTotal)}. ${student} spends ${mathMin} minutes on Mathematics and ${sciMin} minutes on Science with no break. At what time does ${student} finish?`,
    answerLines: 3,
    answer: formatClock12(endTotal),
    workingSteps: [
      `Total study time = ${mathMin} + ${sciMin} = ${totalDur} min (${formatDurationHM(totalDur)}).`,
      `${formatClock12(startTotal)} + ${formatDurationHM(totalDur)} = ${formatClock12(endTotal)}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeWorkBackwardsTimeline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const islandA = nextIsland(state);
  const islandB = nextIsland(state);
  const startH = rng.int(9, 13);
  const startM = rng.pick([15, 20, 25, 35, 40, 45]);
  const startTotal = startH * 60 + startM;
  const durTotal = rng.pick([95, 105, 125, 140, 155, 165]);
  const endTotal = startTotal + durTotal;

  const { visual, stepDescriptions } = buildBridgeTimeline(startTotal, endTotal, {
    hideStart: true,
  });

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `A domestic flight from ${islandA.display} arrived at ${islandB.display} at ${formatClock12(endTotal)} after a ${formatDurationHM(durTotal)} journey. Work backwards on the timeline to find its departure time.`,
    visual,
    answerLines: 3,
    answer: formatClock12(startTotal),
    workingSteps: [
      `Work backwards ${formatDurationHM(durTotal)} from ${formatClock12(endTotal)}.`,
      ...stepDescriptions,
      `Departure time = ${formatClock12(startTotal)}.`,
    ],
    marks: 3,
  };
}

function buildChallengeMultiLegFerry(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const islandA = nextIsland(state);
  const islandB = nextIsland(state);
  const islandC = nextIsland(state);
  const startH = rng.int(7, 9);
  const startM = rng.pick([15, 25, 30, 40]);
  const startTotal = startH * 60 + startM;
  const leg1 = rng.pick([45, 50, 55, 65]);
  const wait = rng.pick([20, 25, 30, 35]);
  const leg2 = rng.pick([40, 50, 55, 70]);
  const arrB = startTotal + leg1;
  const depB = arrB + wait;
  const arrC = depB + leg2;
  const totalJourney = arrC - startTotal;

  const visual: TimelineVisual = {
    type: 'timeline',
    points: [
      { label: formatClock12(startTotal) },
      { label: formatClock12(arrB), hiddenInQuestion: true },
      { label: formatClock12(depB), hiddenInQuestion: true },
      { label: formatClock12(arrC), hiddenInQuestion: true },
    ],
    jumps: [
      { fromIndex: 0, toIndex: 1, label: `+${leg1} min` },
      { fromIndex: 1, toIndex: 2, label: `+${wait} min` },
      { fromIndex: 2, toIndex: 3, label: `+${leg2} min` },
    ],
    alt: `Multi-leg ferry timeline from ${formatClock12(startTotal)} with legs ${leg1} min, ${wait} min stopover, and ${leg2} min.`,
  };

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `A ferry leaves ${islandA.display} at ${formatClock12(startTotal)}, takes ${leg1} min to reach ${islandB.display}, waits ${wait} min at the harbour, and then sails ${leg2} min to ${islandC.display}. Find (a) the total journey time, and (b) the arrival time at ${islandC.display}.`,
    visual,
    answerLines: 3,
    answer: `(a) ${formatDurationHM(totalJourney)}; (b) ${formatClock12(arrC)}`,
    workingSteps: [
      `Total journey time = ${leg1} + ${wait} + ${leg2} = ${totalJourney} min = ${formatDurationHM(totalJourney)}.`,
      `Arrive ${islandB.display}: ${formatClock12(arrB)}; depart ${islandB.display}: ${formatClock12(depB)}; arrive ${islandC.display}: ${formatClock12(arrC)}.`,
    ],
    marks: 3,
  };
}

function buildChallengeCompareMixedUnits(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isMins = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (isMins) {
    const h = rng.int(5, 8);
    const m = rng.int(12, 48);
    const aTotal = hoursMinToMinutes(h, m);
    const delta = rng.pick([-28, -19, -14, 15, 22, 31]);
    const bTotal = aTotal + delta;
    const diff = Math.abs(delta);
    const longer = aTotal > bTotal ? `${h} h ${m} min` : `${bTotal} min`;

    return {
      id: `mgm528-q${qNum}`,
      number: qNum,
      prompt: `Which duration is longer: ${h} h ${m} min or ${bTotal} minutes? Find the difference in minutes.`,
      answerLines: 3,
      answer: `${longer} is longer by ${diff} min`,
      workingSteps: [
        `Convert ${h} h ${m} min to minutes: (${h} × 60) + ${m} = ${aTotal} min.`,
        `Compare ${aTotal} min and ${bTotal} min: difference = ${diff} min (${longer} is longer).`,
      ],
      marks: 3,
    };
  }

  const m = rng.int(3, 6);
  const s = rng.int(10, 48);
  const aSec = minsSecToSeconds(m, s);
  const delta = rng.pick([-24, -17, -12, 13, 19, 27]);
  const bSec = aSec + delta;
  const diff = Math.abs(delta);
  const longer = aSec > bSec ? `${m} min ${s} s` : `${bSec} s`;

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `Which time is longer: ${m} min ${s} s or ${bSec} seconds? Find the difference in seconds.`,
    answerLines: 3,
    answer: `${longer} is longer by ${diff} s`,
    workingSteps: [
      `Convert ${m} min ${s} s to seconds: (${m} × 60) + ${s} = ${aSec} s.`,
      `Compare ${aSec} s and ${bSec} s: difference = ${diff} s (${longer} is longer).`,
    ],
    marks: 3,
  };
}

function buildChallengeBase60Addition(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isHM = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const student = nextStudent(state);

  if (isHM) {
    const h1 = rng.int(1, 3);
    const m1 = rng.int(32, 55);
    const h2 = rng.int(1, 3);
    const m2 = rng.int(28, 52); // guarantees m1 + m2 >= 60 (regrouping!)
    const totalMin = hoursMinToMinutes(h1, m1) + hoursMinToMinutes(h2, m2);
    const res = minutesToHoursMin(totalMin);

    return {
      id: `mgm528-q${qNum}`,
      number: qNum,
      prompt: `${student} practised swimming for ${h1} h ${m1} min on Friday and ${h2} h ${m2} min on Saturday. Calculate the total practice time in hours and minutes.`,
      answerLines: 3,
      answer: `${res.hours} h ${res.mins} min`,
      workingSteps: [
        `Add minutes: ${m1} + ${m2} = ${m1 + m2} min = 1 h ${m1 + m2 - 60} min.`,
        `Add hours including the regrouped hour: ${h1} + ${h2} + 1 = ${res.hours} h.`,
        `Total time = ${res.hours} h ${res.mins} min.`,
      ],
      marks: 3,
    };
  }

  const m1 = rng.int(2, 5);
  const s1 = rng.int(35, 55);
  const m2 = rng.int(1, 4);
  const s2 = rng.int(30, 54);
  const totalSec = minsSecToSeconds(m1, s1) + minsSecToSeconds(m2, s2);
  const res = secondsToMinsSec(totalSec);

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `During a relay race, ${student} ran Lap 1 in ${m1} min ${s1} s and Lap 2 in ${m2} min ${s2} s. Find the total time in minutes and seconds.`,
    answerLines: 3,
    answer: `${res.mins} min ${res.secs} s`,
    workingSteps: [
      `Add seconds: ${s1} + ${s2} = ${s1 + s2} s = 1 min ${s1 + s2 - 60} s.`,
      `Add minutes: ${m1} + ${m2} + 1 = ${res.mins} min.`,
      `Total time = ${res.mins} min ${res.secs} s.`,
    ],
    marks: 3,
  };
}

function buildChallengeHoursToSeconds(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mode = state.variantCounter % 2;
  state.variantCounter += 1;

  if (mode === 0) {
    const h = rng.int(1, 2);
    const m = rng.pick([10, 15, 20, 25, 30, 45]);
    const totalMin = hoursMinToMinutes(h, m);
    const totalSec = minsSecToSeconds(totalMin, 0);

    return {
      id: `mgm528-q${qNum}`,
      number: qNum,
      prompt: `Convert ${h} h ${m} min completely into seconds.`,
      answerLines: 3,
      answer: `${totalSec.toLocaleString('en-US')} s`,
      workingSteps: [
        `Convert to minutes: (${h} × 60) + ${m} = ${totalMin} min.`,
        `Convert to seconds: ${totalMin} × 60 = ${totalSec.toLocaleString('en-US')} s.`,
      ],
      marks: 3,
    };
  }

  const hours = rng.int(7, 11);
  const rem = rng.int(4, 56);
  const totalMin = hoursMinToMinutes(hours, rem);
  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `A fishing boat was at sea for ${totalMin} minutes. Express this duration in hours and minutes.`,
    answerLines: 2,
    answer: `${hours} h ${rem} min`,
    workingSteps: [
      `60 × ${hours} = ${hours * 60} minutes.`,
      `${totalMin} − ${hours * 60} = ${rem} minutes, so ${totalMin} min = ${hours} h ${rem} min.`,
    ],
    marks: 2,
  };
}

function buildChallengeDeadlineManagement(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const startTotal = 15 * 60 + rng.pick([15, 20, 30]); // 3:15–3:30 pm
  const task1 = rng.pick([35, 40, 45]);
  const task2 = rng.pick([25, 30, 35]);
  const task3 = rng.pick([20, 25, 30]);
  const totalTaskMin = task1 + task2 + task3;
  const finishTotal = startTotal + totalTaskMin;
  const deadlineTotal = 17 * 60 + 30; // 5:30 pm
  const spareMin = deadlineTotal - finishTotal;

  return {
    id: `mgm528-q${qNum}`,
    number: qNum,
    prompt: `${student} in ${island.display} must catch a ${formatClock12(deadlineTotal)} ferry. Starting at ${formatClock12(startTotal)}, ${student} plans to spend ${task1} min on homework, ${task2} min packing, and ${task3} min walking to the jetty. At what time will ${student} reach the jetty, and how many minutes early is that?`,
    answerLines: 3,
    answer: `Reaches jetty at ${formatClock12(finishTotal)} (${spareMin} min early)`,
    workingSteps: [
      `Total time needed = ${task1} + ${task2} + ${task3} = ${totalTaskMin} min (${formatDurationHM(totalTaskMin)}).`,
      `Arrival at jetty = ${formatClock12(startTotal)} + ${formatDurationHM(totalTaskMin)} = ${formatClock12(finishTotal)}.`,
      `Minutes early = ${formatClock12(deadlineTotal)} − ${formatClock12(finishTotal)} = ${spareMin} min.`,
    ],
    marks: 3,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportTimelineElapsed,
    buildSupportHoursMinutesWhole,
    buildSupportMinutesSecondsWhole,
    buildSupportTimelineFindEnd,
    buildSupportStudyScheduleWord,
    buildSupportMixedMinSec,
  ],
  core: [
    buildCoreBridgeTimelineInterval,
    buildCoreMinsSecToSeconds,
    buildCoreMinutesToHoursMin,
    buildCoreSecondsToMinsSec,
    buildCoreSpeedboatCrossingNoon,
    buildCoreStudyTimetable,
  ],
  challenge: [
    buildChallengeWorkBackwardsTimeline,
    buildChallengeMultiLegFerry,
    buildChallengeCompareMixedUnits,
    buildChallengeBase60Addition,
    buildChallengeHoursToSeconds,
    buildChallengeDeadlineManagement,
  ],
};

export const mgm528Generator: GeneratorModule = {
  outcomeCode: 'MGM528',
  defaultLayout: 'two-column',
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
      while (state.usedPrompts.has(item.prompt) && attempts < 10) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use the timelines to bridge to the nearest whole hour, and remember: 1 hour = 60 minutes and 1 minute = 60 seconds.',
      core:
        'Calculate elapsed times using bridge-to-hour jumps and convert accurately between hours, minutes, and seconds (base 60). Show all working.',
      challenge:
        'Work backwards on timelines where needed, regroup using base-60 (60 s = 1 min, 60 min = 1 h), and show step-by-step timetable calculations.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do we use 60 instead of 100 when regrouping minutes into hours or seconds into minutes?',
        'How does bridging to the next whole hour make calculating the time from 3:45 pm to 6:00 pm easier to do mentally?',
        'Why is leaving spare minutes before a Maldivian ferry departure an important time-management habit?',
      ],
    };
  },
};
