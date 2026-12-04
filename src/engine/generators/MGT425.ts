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

/**
 * MGT425 (Grade 4 — Measurement and Geometry — Measurement (M)):
 * "Apply 24-hour time and am and pm notation in real-life situations, convert them and construct timelines."
 *
 * Covers NIE indicators MGT425.a–c:
 * - Converting between 12-hour (am/pm) and 24-hour time systems
 * - Determining and comparing event durations using timelines (TimelineSVG)
 * - Authentic Maldivian contexts: school timetables, Malé–airport/atoll ferry schedules, daily prayer times
 */

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function format24Hour(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  return `${pad2(h)}:${pad2(minute)}`;
}

export function to24Hour(
  hour12: number,
  minute: number,
  period: 'am' | 'pm',
): string {
  let hour24 = hour12 % 12;
  if (period === 'pm') {
    hour24 += 12;
  }
  return format24Hour(hour24, minute);
}

export function to12Hour(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const period = h < 12 ? 'am' : 'pm';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad2(minute)} ${period}`;
}

export function addMinutesToTime(
  hour24: number,
  minute: number,
  deltaMinutes: number,
): { hour24: number; minute: number; crossedMidnight: boolean } {
  const startTotal = hour24 * 60 + minute;
  const rawEnd = startTotal + deltaMinutes;
  const crossedMidnight = rawEnd >= 1440 || rawEnd < 0;
  const wrapped = ((rawEnd % 1440) + 1440) % 1440;
  return {
    hour24: Math.floor(wrapped / 60),
    minute: wrapped % 60,
    crossedMidnight,
  };
}

export function minutesBetween(
  startHour24: number,
  startMin: number,
  endHour24: number,
  endMin: number,
): number {
  const startTotal = startHour24 * 60 + startMin;
  const endTotal = endHour24 * 60 + endMin;
  return endTotal >= startTotal
    ? endTotal - startTotal
    : 1440 - startTotal + endTotal;
}

export function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return h === 1 ? '1 h' : `${h} h`;
  return `${h} h ${m} min`;
}

interface PrayerTime {
  name: string;
  hour24: number;
  minute: number;
}

const MALDIVES_PRAYER_TIMES: readonly PrayerTime[] = [
  { name: 'Fajr', hour24: 5, minute: 0 },
  { name: 'Dhuhr', hour24: 12, minute: 15 },
  { name: 'Asr', hour24: 15, minute: 35 },
  { name: 'Maghrib', hour24: 18, minute: 10 },
  { name: 'Isha', hour24: 19, minute: 25 },
];

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  usedTimes: Set<string>;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    usedTimes: new Set<string>(),
    usedPrompts: new Set<string>(),
    variantCounter: 0,
  };
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIndex % state.students.length];
  state.studentIndex += 1;
  return s;
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIndex % state.islands.length];
  state.islandIndex += 1;
  return isl;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupport12To24(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hour24 = rng.pick([6, 7, 8, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  const minute = rng.pick([0, 30]);
  const t12 = to12Hour(hour24, minute);
  const t24 = format24Hour(hour24, minute);
  const isPm = hour24 >= 12;

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `Convert ${t12} to 24-hour clock notation.`,
    answerLines: 2,
    answer: t24,
    workingSteps: isPm
      ? [
          `For pm times from 1:00 pm onwards, add 12 to the hour: ${hour24 - 12} + 12 = ${hour24}.`,
          `Keep the minutes (${pad2(minute)}): ${t24}.`,
        ]
      : [
          `For morning (am) times before 12:00 pm, keep the hour and write 4 digits with a leading zero if needed: ${t24}.`,
        ],
    marks: 1,
  };
}

function buildSupport24To12(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hour24 = rng.pick([7, 8, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  const minute = rng.pick([0, 30]);
  const t24 = format24Hour(hour24, minute);
  const t12 = to12Hour(hour24, minute);
  const isPm = hour24 >= 12;

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `Write the 24-hour time ${t24} in 12-hour time using am or pm.`,
    answerLines: 2,
    answer: t12,
    workingSteps: isPm
      ? [
          `${hour24} is 12 or more, so it is pm. Subtract 12 from the hour: ${hour24} − 12 = ${hour24 - 12}.`,
          `Answer: ${t12}.`,
        ]
      : [
          `${pad2(hour24)} is less than 12, so it is morning (am): ${t12}.`,
        ],
    marks: 1,
  };
}

function buildSupportTimelineFindEnd(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([7, 8, 9, 10, 14, 15, 16]);
  const startM = rng.pick([0, 30]);
  const durMin = rng.pick([30, 60, 90, 120]);
  const end = addMinutesToTime(startH, startM, durMin);
  const startStr = format24Hour(startH, startM);
  const endStr = format24Hour(end.hour24, end.minute);
  const durStr = formatDuration(durMin);
  const student = nextStudent(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student}'s school art club starts at ${startStr} and lasts ${durStr}. Use the timeline below to find the finishing time (in 24-hour time).`,
    visual: {
      type: 'timeline',
      points: [
        { label: startStr },
        { label: endStr, hiddenInQuestion: true },
      ],
      jumps: [{ fromIndex: 0, toIndex: 1, label: `+${durStr}` }],
      alt: `Timeline starting at ${startStr} with a jump of ${durStr} to an unknown finish time.`,
    },
    answerLines: 2,
    answer: endStr,
    workingSteps: [
      `Start at ${startStr} and add ${durStr}.`,
      `Finish time = ${endStr} (${to12Hour(end.hour24, end.minute)}).`,
    ],
    marks: 2,
  };
}

function buildSupportTimelineFindDuration(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([7, 8, 9, 13, 14, 15]);
  const startM = rng.pick([0, 30]);
  const durMin = rng.pick([30, 60, 90, 120]);
  const end = addMinutesToTime(startH, startM, durMin);
  const startStr = format24Hour(startH, startM);
  const endStr = format24Hour(end.hour24, end.minute);
  const durStr = formatDuration(durMin);
  const island = nextIsland(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `A ferry leaves ${island.display} at ${startStr} and arrives at ${endStr}. Use the timeline to find how long the ferry trip takes.`,
    visual: {
      type: 'timeline',
      points: [{ label: startStr }, { label: endStr }],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: durStr, hiddenInQuestion: true },
      ],
      alt: `Timeline from ${startStr} to ${endStr} with unknown duration jump.`,
    },
    answerLines: 2,
    answer: durStr,
    workingSteps: [
      `Count forward from ${startStr} to ${endStr}: ${durStr}.`,
    ],
    marks: 2,
  };
}

function buildSupportPrayerConversion(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const prayer = rng.pick([
    { name: 'Fajr', hour24: 5, minute: 0 },
    { name: 'Dhuhr', hour24: 12, minute: 30 },
    { name: 'Asr', hour24: 15, minute: 30 },
    { name: 'Maghrib', hour24: 18, minute: 0 },
    { name: 'Isha', hour24: 19, minute: 30 },
  ]);
  const to24 = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const t12 = to12Hour(prayer.hour24, prayer.minute);
  const t24 = format24Hour(prayer.hour24, prayer.minute);
  const island = nextIsland(state);

  if (to24) {
    return {
      id: `mgt425-q${qNum}`,
      number: qNum,
      prompt: `On ${island.display}, ${prayer.name} prayer time is listed as ${t12}. Write this prayer time in 24-hour notation.`,
      answerLines: 2,
      answer: t24,
      workingSteps: [
        `Convert ${t12} to 24-hour time: ${t24}.`,
      ],
      marks: 1,
    };
  }

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `On ${island.display}, ${prayer.name} prayer time is listed as ${t24} on the mosque board. Write this time in 12-hour am/pm notation.`,
    answerLines: 2,
    answer: t12,
    workingSteps: [`Convert ${t24} to 12-hour time: ${t12}.`],
    marks: 1,
  };
}

function buildSupportSimpleDuration(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([8, 9, 10, 14, 15, 16]);
  const durH = rng.pick([1, 2, 3]);
  const endH = startH + durH;
  const student = nextStudent(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student} starts reading at ${to12Hour(startH, 0)} and finishes at ${to12Hour(endH, 0)}. How long did ${student} read?`,
    answerLines: 2,
    answer: formatDuration(durH * 60),
    workingSteps: [
      `Count the hours from ${to12Hour(startH, 0)} to ${to12Hour(endH, 0)}: ${endH} − ${startH} = ${durH} h.`,
    ],
    marks: 1,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCore12To24AnyMin(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hour24 = rng.pick([0, 5, 6, 7, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22, 23]);
  const minute = rng.pick([5, 10, 15, 20, 25, 35, 40, 45, 50, 55]);
  const t12 = to12Hour(hour24, minute);
  const t24 = format24Hour(hour24, minute);

  const ruleStep =
    hour24 === 0
      ? `12:${pad2(minute)} am is after midnight, so the hour becomes 00 → ${t24}.`
      : hour24 === 12
        ? `12:${pad2(minute)} pm is just after midday, so the hour stays 12 → ${t24}.`
        : hour24 > 12
          ? `Add 12 to the pm hour: ${hour24 - 12} + 12 = ${hour24} → ${t24}.`
          : `Morning time before noon keeps the hour with a leading zero → ${t24}.`;

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `Convert ${t12} into 24-hour clock notation.`,
    answerLines: 2,
    answer: t24,
    workingSteps: [ruleStep],
    marks: 1,
  };
}

function buildCore24To12AnyMin(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hour24 = rng.pick([0, 6, 8, 11, 12, 13, 15, 16, 17, 18, 20, 22, 23]);
  const minute = rng.pick([5, 15, 20, 25, 35, 40, 45, 50, 55]);
  const t24 = format24Hour(hour24, minute);
  const t12 = to12Hour(hour24, minute);

  const ruleStep =
    hour24 === 0
      ? `00:${pad2(minute)} is after midnight, so it is 12:${pad2(minute)} am.`
      : hour24 === 12
        ? `12:${pad2(minute)} is midday/afternoon, so it is 12:${pad2(minute)} pm.`
        : hour24 > 12
          ? `Subtract 12 from ${hour24} to get ${hour24 - 12} pm → ${t12}.`
          : `${pad2(hour24)} is before 12:00, so it is am → ${t12}.`;

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `Convert the 24-hour time ${t24} into 12-hour time with am or pm.`,
    answerLines: 2,
    answer: t12,
    workingSteps: [ruleStep],
    marks: 1,
  };
}

function buildCoreTimelineStepping(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([7, 8, 9, 13, 14, 15, 16]);
  const startM = rng.pick([15, 20, 25, 35, 40, 45]);
  const toNextHour = 60 - startM;
  const extraMin = rng.pick([15, 20, 25, 30, 35, 40, 45]);
  const midH = startH + 1;
  const totalMin = toNextHour + extraMin;
  const end = addMinutesToTime(startH, startM, totalMin);
  const startStr = format24Hour(startH, startM);
  const midStr = format24Hour(midH, 0);
  const endStr = format24Hour(end.hour24, end.minute);
  const island = nextIsland(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `A speedboat departs Malé for ${island.display} at ${startStr} and arrives at ${endStr}. Use the stepped timeline below to calculate the total journey duration.`,
    visual: {
      type: 'timeline',
      points: [{ label: startStr }, { label: midStr }, { label: endStr }],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${toNextHour} min` },
        { fromIndex: 1, toIndex: 2, label: `+${extraMin} min` },
        {
          fromIndex: 0,
          toIndex: 2,
          label: formatDuration(totalMin),
          hiddenInQuestion: true,
        },
      ],
      alt: `Stepped timeline from ${startStr} to ${midStr} (+${toNextHour} min) and to ${endStr} (+${extraMin} min).`,
    },
    answerLines: 2,
    answer: formatDuration(totalMin),
    workingSteps: [
      `From ${startStr} to ${midStr} is ${toNextHour} min; from ${midStr} to ${endStr} is ${extraMin} min.`,
      `Total duration = ${toNextHour} + ${extraMin} = ${totalMin} min = ${formatDuration(totalMin)}.`,
    ],
    marks: 2,
  };
}

function buildCoreFerryComparison(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const f1StartH = rng.pick([7, 8, 9]);
  const f1StartM = rng.pick([10, 15, 20]);
  const f1Dur = rng.pick([35, 40, 45, 50]);
  const f1End = addMinutesToTime(f1StartH, f1StartM, f1Dur);

  const f2StartH = f1StartH + 1;
  const f2StartM = rng.pick([5, 10, 25]);
  const diff = rng.pick([10, 15, 20]);
  const f2Dur = f1Dur + diff;
  const f2End = addMinutesToTime(f2StartH, f2StartM, f2Dur);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `Two ferries travel to ${island.display}. Ferry A departs at ${format24Hour(f1StartH, f1StartM)} and arrives at ${format24Hour(f1End.hour24, f1End.minute)}. Ferry B departs at ${format24Hour(f2StartH, f2StartM)} and arrives at ${format24Hour(f2End.hour24, f2End.minute)}. Which ferry is faster, and by how many minutes?`,
    answerLines: 3,
    answer: `Ferry A is faster by ${diff} min (${formatDuration(f1Dur)} vs ${formatDuration(f2Dur)})`,
    workingSteps: [
      `Ferry A duration = ${formatDuration(f1Dur)} (${f1Dur} min).`,
      `Ferry B duration = ${formatDuration(f2Dur)} (${f2Dur} min).`,
      `Difference = ${f2Dur} − ${f1Dur} = ${diff} min, so Ferry A is faster by ${diff} min.`,
    ],
    marks: 3,
  };
}

function buildCorePrayerInterval(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pairIdx = rng.pick([1, 2, 3]); // Dhuhr->Asr, Asr->Maghrib, Maghrib->Isha
  const p1 = MALDIVES_PRAYER_TIMES[pairIdx];
  const p2 = MALDIVES_PRAYER_TIMES[pairIdx + 1];
  const dur = minutesBetween(p1.hour24, p1.minute, p2.hour24, p2.minute);
  const island = nextIsland(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `On ${island.display}, ${p1.name} prayer is at ${format24Hour(p1.hour24, p1.minute)} and ${p2.name} prayer is at ${format24Hour(p2.hour24, p2.minute)}. How much time is there between ${p1.name} and ${p2.name}?`,
    answerLines: 2,
    answer: formatDuration(dur),
    workingSteps: [
      `Start at ${format24Hour(p1.hour24, p1.minute)} and count to ${format24Hour(p2.hour24, p2.minute)}.`,
      `Total elapsed time = ${dur} min = ${formatDuration(dur)}.`,
    ],
    marks: 2,
  };
}

function buildCoreSchoolEndTime(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startH = rng.pick([13, 14, 15]);
  const startM = rng.pick([15, 20, 30, 45]);
  const durMin = rng.pick([45, 50, 75, 85, 95]);
  const end = addMinutesToTime(startH, startM, durMin);
  const startStr = format24Hour(startH, startM);
  const end24 = format24Hour(end.hour24, end.minute);
  const end12 = to12Hour(end.hour24, end.minute);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student}'s afternoon Mathematics project workshop starts at ${startStr} and runs for ${formatDuration(durMin)}. Write the finish time in BOTH 24-hour and 12-hour (am/pm) notation.`,
    answerLines: 2,
    answer: `${end24} (${end12})`,
    workingSteps: [
      `Add ${formatDuration(durMin)} to ${startStr}: finish time = ${end24}.`,
      `Convert ${end24} to 12-hour time: ${end12}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeMiddayTimeline(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([10, 11]);
  const startM = rng.pick([15, 20, 30, 45]);
  const leg1 = rng.pick([45, 50, 65]);
  const leg2 = rng.pick([35, 40, 55]);
  const mid = addMinutesToTime(startH, startM, leg1);
  const end = addMinutesToTime(mid.hour24, mid.minute, leg2);
  const totalDur = leg1 + leg2;
  const student = nextStudent(state);

  const p0 = format24Hour(startH, startM);
  const p1 = format24Hour(mid.hour24, mid.minute);
  const p2 = format24Hour(end.hour24, end.minute);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student}'s school field trip starts at ${to12Hour(startH, startM)}. The first activity lasts ${formatDuration(leg1)}, followed immediately by a ${formatDuration(leg2)} boat tour. Complete the timeline to find the final finish time in 24-hour and 12-hour format, plus the total duration.`,
    visual: {
      type: 'timeline',
      points: [
        { label: p0 },
        { label: p1, hiddenInQuestion: true },
        { label: p2, hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${formatDuration(leg1)}` },
        { fromIndex: 1, toIndex: 2, label: `+${formatDuration(leg2)}` },
      ],
      alt: `Multi-step timeline starting at ${p0} with jumps of ${formatDuration(leg1)} and ${formatDuration(leg2)}.`,
    },
    answerLines: 3,
    answer: `Middle time = ${p1}; Finish = ${p2} (${to12Hour(end.hour24, end.minute)}); Total = ${formatDuration(totalDur)}`,
    workingSteps: [
      `After activity 1: ${p0} + ${formatDuration(leg1)} = ${p1}.`,
      `After boat tour: ${p1} + ${formatDuration(leg2)} = ${p2} (${to12Hour(end.hour24, end.minute)}).`,
      `Total duration = ${leg1} + ${leg2} = ${totalDur} min = ${formatDuration(totalDur)}.`,
    ],
    marks: 3,
  };
}

function buildChallengeCrossingMidnight(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([22, 23]);
  const startM = rng.pick([15, 25, 35, 40, 45]);
  const durMin = rng.pick([110, 125, 135, 150, 165]);
  const end = addMinutesToTime(startH, startM, durMin);
  const island = nextIsland(state);

  const start24 = format24Hour(startH, startM);
  const end24 = format24Hour(end.hour24, end.minute);
  const toMidnight = minutesBetween(startH, startM, 24, 0);
  const afterMidnight = end.hour24 * 60 + end.minute;

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `A night cargo dhoni leaves Malé at ${start24} and reaches ${island.display} at ${end24} the next morning. Find (a) the total journey duration across midnight, and (b) both times in 12-hour am/pm notation.`,
    visual: {
      type: 'timeline',
      points: [{ label: start24 }, { label: '00:00' }, { label: end24 }],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: `+${formatDuration(toMidnight)}`, hiddenInQuestion: true },
        { fromIndex: 1, toIndex: 2, label: `+${formatDuration(afterMidnight)}`, hiddenInQuestion: true },
      ],
      alt: `Overnight timeline from ${start24} through midnight 00:00 to ${end24}.`,
    },
    answerLines: 3,
    answer: `(a) ${formatDuration(durMin)}; (b) ${to12Hour(startH, startM)} to ${to12Hour(end.hour24, end.minute)}`,
    workingSteps: [
      `From ${start24} to 00:00 (midnight) = ${formatDuration(toMidnight)}.`,
      `From 00:00 to ${end24} = ${formatDuration(afterMidnight)}.`,
      `Total = ${toMidnight} + ${afterMidnight} = ${durMin} min = ${formatDuration(durMin)}.`,
    ],
    marks: 3,
  };
}

function buildChallengeWorkBackwards(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const endH = rng.pick([12, 14, 16, 18, 19]);
  const endM = rng.pick([10, 15, 20, 25]);
  const durMin = rng.pick([55, 70, 85, 95, 110]);
  const start = addMinutesToTime(endH, endM, -durMin);
  const start24 = format24Hour(start.hour24, start.minute);
  const end24 = format24Hour(endH, endM);
  const student = nextStudent(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student} needs to arrive at the island jetty by ${end24} (${to12Hour(endH, endM)}). Getting ready and walking to the jetty takes ${formatDuration(durMin)}. What is the latest time (in 24-hour notation) ${student} must start getting ready?`,
    visual: {
      type: 'timeline',
      points: [
        { label: start24, hiddenInQuestion: true },
        { label: end24 },
      ],
      jumps: [{ fromIndex: 0, toIndex: 1, label: `+${formatDuration(durMin)}` }],
      alt: `Timeline with unknown start time, jump of ${formatDuration(durMin)}, ending at ${end24}.`,
    },
    answerLines: 2,
    answer: `${start24} (${to12Hour(start.hour24, start.minute)})`,
    workingSteps: [
      `Work backwards ${formatDuration(durMin)} from ${end24}.`,
      `Start time = ${start24} (${to12Hour(start.hour24, start.minute)}).`,
    ],
    marks: 3,
  };
}

function buildChallengeMidnightMiddayEdges(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const m1 = rng.pick([5, 15, 25, 35, 45]);
  const m2 = rng.pick([10, 20, 30, 40, 50]);
  const t12Am = to12Hour(0, m1);
  const t12Pm = to12Hour(12, m2);
  const t24Am = format24Hour(0, m1);
  const t24Pm = format24Hour(12, m2);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `Convert both tricky 12-hour times into 24-hour notation: (a) ${t12Am}, and (b) ${t12Pm}. Explain why the hour digits are different.`,
    answerLines: 3,
    answer: `(a) ${t24Am}; (b) ${t24Pm}`,
    workingSteps: [
      `(a) ${t12Am} is in the first hour after midnight, written with hour 00 → ${t24Am}.`,
      `(b) ${t12Pm} is in the first hour after midday (noon), written with hour 12 → ${t24Pm}.`,
    ],
    marks: 2,
  };
}

function buildChallengeMultiLegTravel(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startH = rng.pick([7, 8, 9]);
  const startM = rng.pick([15, 20, 30]);
  const ferryMin = rng.pick([25, 35, 40]);
  const waitMin = rng.pick([15, 20]);
  const busMin = rng.pick([20, 25, 30]);
  const totalMin = ferryMin + waitMin + busMin;
  const end = addMinutesToTime(startH, startM, totalMin);
  const student = nextStudent(state);

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student} leaves Malé at ${format24Hour(startH, startM)}. The ferry takes ${ferryMin} min, waiting at the terminal takes ${waitMin} min, and the bus ride takes ${busMin} min. Find (a) the total travel time, and (b) the arrival time in 24-hour notation.`,
    answerLines: 3,
    answer: `(a) ${formatDuration(totalMin)}; (b) ${format24Hour(end.hour24, end.minute)}`,
    workingSteps: [
      `Total time = ${ferryMin} + ${waitMin} + ${busMin} = ${totalMin} min = ${formatDuration(totalMin)}.`,
      `Arrival time = ${format24Hour(startH, startM)} + ${formatDuration(totalMin)} = ${format24Hour(end.hour24, end.minute)}.`,
    ],
    marks: 3,
  };
}

function buildChallengeScheduleSequence(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const startH = 16;
  const startM = rng.pick([15, 20, 30]);
  const hwMin = rng.pick([40, 45, 50]);
  const playMin = rng.pick([30, 35, 45]);
  const afterHw = addMinutesToTime(startH, startM, hwMin);
  const afterPlay = addMinutesToTime(afterHw.hour24, afterHw.minute, playMin);
  const maghribM = 18 * 60 + 15;
  const finishM = afterPlay.hour24 * 60 + afterPlay.minute;
  const spareMin = maghribM - finishM;

  return {
    id: `mgt425-q${qNum}`,
    number: qNum,
    prompt: `${student} begins homework at ${format24Hour(startH, startM)} for ${hwMin} min, then plays football for ${playMin} min. If Maghrib prayer is at 18:15, at what 24-hour time does ${student} finish, and how many minutes remain before Maghrib?`,
    answerLines: 3,
    answer: `Finishes at ${format24Hour(afterPlay.hour24, afterPlay.minute)}; ${spareMin} min before Maghrib`,
    workingSteps: [
      `Homework finishes at ${format24Hour(startH, startM)} + ${hwMin} min = ${format24Hour(afterHw.hour24, afterHw.minute)}.`,
      `Football finishes at ${format24Hour(afterHw.hour24, afterHw.minute)} + ${playMin} min = ${format24Hour(afterPlay.hour24, afterPlay.minute)}.`,
      `Time before 18:15 = ${spareMin} min.`,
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
    buildSupport12To24,
    buildSupport24To12,
    buildSupportTimelineFindEnd,
    buildSupportTimelineFindDuration,
    buildSupportPrayerConversion,
    buildSupportSimpleDuration,
  ],
  core: [
    buildCore12To24AnyMin,
    buildCore24To12AnyMin,
    buildCoreTimelineStepping,
    buildCoreFerryComparison,
    buildCorePrayerInterval,
    buildCoreSchoolEndTime,
  ],
  challenge: [
    buildChallengeMiddayTimeline,
    buildChallengeCrossingMidnight,
    buildChallengeWorkBackwards,
    buildChallengeMidnightMiddayEdges,
    buildChallengeMultiLegTravel,
    buildChallengeScheduleSequence,
  ],
};

export const mgt425Generator: GeneratorModule = {
  outcomeCode: 'MGT425',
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
      while (state.usedPrompts.has(item.prompt) && attempts < 8) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Convert between 12-hour (am/pm) and 24-hour times. Use the timelines to count forward carefully to find finish times or durations.',
      core:
        'Use four digits for 24-hour times (e.g. 07:15, 15:35) and include am/pm for 12-hour times. Show your stepped timeline working for durations.',
      challenge:
        'Pay close attention to midday (12:00) and midnight (00:00) transitions. Show clear timeline steps for multi-event and overnight schedules.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do ferry timetables, airports, and hospitals prefer 24-hour time instead of 12-hour am/pm time?',
        'How does stepping to the next whole hour on a timeline help you calculate durations without mistakes?',
        'Explain the difference between 00:15 and 12:15 in 12-hour notation.',
      ],
    };
  },
};
