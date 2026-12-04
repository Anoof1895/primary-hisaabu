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
 * MGT426 (Grade 4 — Measurement and Geometry — Measurement (M)):
 * "Explore the relationship between units of time. Carry out conversions of hours
 * to minutes to seconds and vice versa (multiples of 60), solve problems related
 * to time and explain the process."
 *
 * Covers NIE indicators MGT426.a–b:
 * - Identifying and using the correct operation (× 60 or ÷ 60) for time conversions
 * - Converting hours <-> minutes <-> seconds (multiples of 60 and compound forms)
 * - Solving real-life Maldivian time problems (speedboat trips, school assembly, sports timings)
 */

export function hoursToMinutes(hours: number): number {
  return hours * 60;
}

export function minutesToSeconds(minutes: number): number {
  return minutes * 60;
}

export function hoursToSeconds(hours: number): number {
  return hours * 3600;
}

export function minutesToHoursAndMinutes(totalMinutes: number): {
  hours: number;
  minutes: number;
} {
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

export function secondsToMinutesAndSeconds(totalSeconds: number): {
  minutes: number;
  seconds: number;
} {
  return {
    minutes: Math.floor(totalSeconds / 60),
    seconds: totalSeconds % 60,
  };
}

function formatWhole(n: number): string {
  return n.toLocaleString('en-US');
}

interface GenerationState {
  students: string[];
  studentIndex: number;
  islands: MaldivianIsland[];
  islandIndex: number;
  usedHours: Set<number>;
  usedMinutes: Set<number>;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIndex: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIndex: 0,
    usedHours: new Set<number>(),
    usedMinutes: new Set<number>(),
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

function pickUnused(pool: readonly number[], used: Set<number>, rng: Rng): number {
  const fresh = pool.filter((v) => !used.has(v));
  const choice = fresh.length > 0 ? rng.pick(fresh) : rng.pick(pool);
  used.add(choice);
  return choice;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportHoursToMinutes(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = pickUnused([2, 3, 4, 5, 6, 7, 8, 9], state.usedHours, rng);
  const mins = hoursToMinutes(hours);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${hours} hours into minutes. State whether you multiply by 60 (× 60) or divide by 60 (÷ 60).`,
    answerLines: 2,
    answer: `${mins} min (multiply by 60)`,
    workingSteps: [
      `1 hour = 60 minutes, so converting hours to minutes requires × 60.`,
      `${hours} × 60 = ${mins} min.`,
    ],
    marks: 1,
  };
}

function buildSupportMinutesToSeconds(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = pickUnused([2, 3, 4, 5, 6, 7, 8, 9], state.usedMinutes, rng);
  const secs = minutesToSeconds(mins);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mins} minutes into seconds. State the operation you used (× 60 or ÷ 60).`,
    answerLines: 2,
    answer: `${secs} s (multiply by 60)`,
    workingSteps: [
      `1 minute = 60 seconds, so converting minutes to seconds requires × 60.`,
      `${mins} × 60 = ${secs} s.`,
    ],
    marks: 1,
  };
}

function buildSupportMinutesToHoursExact(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = rng.pick([2, 3, 4, 5, 6, 7, 8, 9]);
  const mins = hoursToMinutes(hours);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mins} minutes into hours. State whether you use × 60 or ÷ 60.`,
    answerLines: 2,
    answer: `${hours} h (divide by 60)`,
    workingSteps: [
      `There are 60 minutes in 1 hour, so converting minutes to hours requires ÷ 60.`,
      `${mins} ÷ 60 = ${hours} h.`,
    ],
    marks: 1,
  };
}

function buildSupportSecondsToMinutesExact(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = rng.pick([2, 3, 4, 5, 6, 7, 8, 9]);
  const secs = minutesToSeconds(mins);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${secs} seconds into minutes. State whether you use × 60 or ÷ 60.`,
    answerLines: 2,
    answer: `${mins} min (divide by 60)`,
    workingSteps: [
      `There are 60 seconds in 1 minute, so converting seconds to minutes requires ÷ 60.`,
      `${secs} ÷ 60 = ${mins} min.`,
    ],
    marks: 1,
  };
}

function buildSupportExplainOperation(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const variant = state.variantCounter % 2;
  state.variantCounter += 1;

  if (variant === 0) {
    return {
      id: `mgt426-q${qNum}`,
      number: qNum,
      prompt: `Explain which operation (× 60 or ÷ 60) you should use to convert: (a) hours to minutes, and (b) seconds to minutes.`,
      answerLines: 2,
      answer: `(a) × 60 (larger unit to smaller unit); (b) ÷ 60 (smaller unit to larger unit)`,
      workingSteps: [
        `(a) 1 hour = 60 minutes, so multiply by 60 (× 60).`,
        `(b) 60 seconds = 1 minute, so divide by 60 (÷ 60).`,
      ],
      marks: 2,
    };
  }

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Explain which operation (× 60 or ÷ 60) you should use to convert: (a) minutes to seconds, and (b) minutes to hours.`,
    answerLines: 2,
    answer: `(a) × 60 (larger unit to smaller unit); (b) ÷ 60 (smaller unit to larger unit)`,
    workingSteps: [
      `(a) 1 minute = 60 seconds, so multiply by 60 (× 60).`,
      `(b) 60 minutes = 1 hour, so divide by 60 (÷ 60).`,
    ],
    marks: 2,
  };
}

function buildSupportWordProblem(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const hours = rng.pick([2, 3, 4, 5]);
  const mins = hoursToMinutes(hours);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `A ferry journey from Malé to ${island.display} takes ${hours} hours. How many minutes is that?`,
    answerLines: 2,
    answer: `${mins} min`,
    workingSteps: [
      `Multiply hours by 60: ${hours} × 60 = ${mins} min.`,
    ],
    marks: 1,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreCompoundHoursToMinutes(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = rng.pick([1, 2, 3, 4, 5]);
  const extraMin = rng.pick([10, 15, 20, 25, 30, 35, 40, 45, 50]);
  const totalMin = hoursToMinutes(hours) + extraMin;

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${hours} h ${extraMin} min into minutes. Show your working.`,
    answerLines: 2,
    answer: `${totalMin} min`,
    workingSteps: [
      `Convert ${hours} h to minutes: ${hours} × 60 = ${hours * 60} min.`,
      `Add the remaining minutes: ${hours * 60} + ${extraMin} = ${totalMin} min.`,
    ],
    marks: 2,
  };
}

function buildCoreCompoundMinutesToSeconds(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = rng.pick([2, 3, 4, 5, 6]);
  const extraSec = rng.pick([10, 15, 20, 25, 30, 35, 40, 45, 50]);
  const totalSec = minutesToSeconds(mins) + extraSec;

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${mins} min ${extraSec} s into seconds. Show your working.`,
    answerLines: 2,
    answer: `${totalSec} s`,
    workingSteps: [
      `Convert ${mins} min to seconds: ${mins} × 60 = ${mins * 60} s.`,
      `Add the remaining seconds: ${mins * 60} + ${extraSec} = ${totalSec} s.`,
    ],
    marks: 2,
  };
}

function buildCoreMinutesToHoursAndMin(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = rng.pick([1, 2, 3, 4, 5]);
  const rem = rng.pick([10, 15, 20, 25, 35, 40, 45, 50]);
  const totalMin = hours * 60 + rem;
  const converted = minutesToHoursAndMinutes(totalMin);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${totalMin} minutes into hours and minutes.`,
    answerLines: 2,
    answer: `${converted.hours} h ${converted.minutes} min`,
    workingSteps: [
      `Divide ${totalMin} by 60: ${converted.hours} × 60 = ${converted.hours * 60} min.`,
      `Remainder: ${totalMin} − ${converted.hours * 60} = ${converted.minutes} min → ${converted.hours} h ${converted.minutes} min.`,
    ],
    marks: 2,
  };
}

function buildCoreSecondsToMinAndSec(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mins = rng.pick([2, 3, 4, 5, 6]);
  const rem = rng.pick([5, 12, 15, 20, 25, 35, 40, 45, 50]);
  const totalSec = mins * 60 + rem;
  const converted = secondsToMinutesAndSeconds(totalSec);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `A school swimming race took ${totalSec} seconds. Write this time in minutes and seconds.`,
    answerLines: 2,
    answer: `${converted.minutes} min ${converted.seconds} s`,
    workingSteps: [
      `Divide ${totalSec} by 60: ${converted.minutes} × 60 = ${converted.minutes * 60} s.`,
      `Remainder: ${totalSec} − ${converted.minutes * 60} = ${converted.seconds} s → ${converted.minutes} min ${converted.seconds} s.`,
    ],
    marks: 2,
  };
}

function buildCoreSpeedboatWordProblem(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const hours = rng.pick([1, 2, 3]);
  const extraMin = rng.pick([15, 25, 35, 45]);
  const totalMin = hours * 60 + extraMin;
  const compareMin = totalMin + rng.pick([-20, -15, 15, 20]);
  const diff = Math.abs(totalMin - compareMin);
  const faster = totalMin < compareMin ? 'Speedboat A' : 'Speedboat B';

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Speedboat A reaches ${island.display} in ${hours} h ${extraMin} min. Speedboat B takes ${compareMin} minutes. Which speedboat is faster, and by how many minutes?`,
    answerLines: 3,
    answer: `${faster} is faster by ${diff} min (${totalMin} min vs ${compareMin} min)`,
    workingSteps: [
      `Convert Speedboat A's time to minutes: ${hours} × 60 + ${extraMin} = ${totalMin} min.`,
      `Compare ${totalMin} min and ${compareMin} min: difference = ${diff} min, so ${faster} is faster.`,
    ],
    marks: 3,
  };
}

function buildCoreSpotTheMistake(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const hours = rng.pick([3, 4, 5, 6]);
  const correctMins = hoursToMinutes(hours);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `${student} tried to convert ${hours} hours to minutes and wrote "${hours} + 60 = ${hours + 60} min". Explain ${student}'s mistake and find the correct number of minutes.`,
    answerLines: 2,
    answer: `${correctMins} min (multiply by 60 instead of adding 60)`,
    workingSteps: [
      `Each hour has 60 minutes, so you must multiply by 60 (× 60), not add 60.`,
      `Correct calculation: ${hours} × 60 = ${correctMins} min.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeHoursToSeconds(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = rng.pick([1, 2, 3, 4, 5]);
  const mins = hoursToMinutes(hours);
  const secs = hoursToSeconds(hours);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Convert ${hours} ${hours === 1 ? 'hour' : 'hours'} into seconds. Explain each multiplication step (hours → minutes → seconds).`,
    answerLines: 3,
    answer: `${formatWhole(secs)} s`,
    workingSteps: [
      `Step 1 (hours → minutes): ${hours} × 60 = ${mins} min.`,
      `Step 2 (minutes → seconds): ${mins} × 60 = ${formatWhole(secs)} s.`,
    ],
    marks: 2,
  };
}

function buildChallengeCompareMixedUnits(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const s1 = nextStudent(state);
  const s2 = nextStudent(state);
  const mins = rng.pick([3, 4, 5]);
  const remSec = rng.pick([15, 25, 35, 45]);
  const aSec = mins * 60 + remSec;
  const diff = rng.pick([15, 20, 25, 30]);
  const bSec = aSec + (state.variantCounter % 2 === 0 ? diff : -diff);
  state.variantCounter += 1;
  const faster = aSec < bSec ? s1 : s2;

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `In an island running event, ${s1} finished in ${mins} min ${remSec} s, while ${s2} finished in ${bSec} seconds. Who ran faster, and by how many seconds?`,
    answerLines: 3,
    answer: `${faster} was faster by ${diff} s (${aSec} s vs ${bSec} s)`,
    workingSteps: [
      `Convert ${s1}'s time to seconds: ${mins} × 60 + ${remSec} = ${aSec} s.`,
      `Compare ${aSec} s and ${bSec} s: difference = ${diff} s, so ${faster} was faster.`,
    ],
    marks: 3,
  };
}

function buildChallengeAddMixedDurations(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const h1 = rng.pick([1, 2]);
  const m1 = rng.pick([25, 35, 45, 50]);
  const m2 = rng.pick([65, 75, 85, 95, 105]);
  const totalMin = h1 * 60 + m1 + m2;
  const conv = minutesToHoursAndMinutes(totalMin);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `A ferry trip to ${island.display} takes ${h1} h ${m1} min, and the return trip takes ${m2} minutes. Find the total travel time in (a) minutes, and (b) hours and minutes.`,
    answerLines: 3,
    answer: `(a) ${totalMin} min; (b) ${conv.hours} h ${conv.minutes} min`,
    workingSteps: [
      `Convert first trip to minutes: ${h1} × 60 + ${m1} = ${h1 * 60 + m1} min.`,
      `Add both trips: ${h1 * 60 + m1} + ${m2} = ${totalMin} min.`,
      `Convert ${totalMin} min to hours and minutes: ${totalMin} ÷ 60 = ${conv.hours} h ${conv.minutes} min.`,
    ],
    marks: 3,
  };
}

function buildChallengeOrderDurations(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const baseH = rng.pick([1, 2]);
  const offsets = rng.uniqueInts(4, 1, 11).map((k) => k * 10);
  const minsList = offsets.map((o) => baseH * 60 + o);

  const items = minsList.map((m, idx) => {
    const conv = minutesToHoursAndMinutes(m);
    const label =
      idx % 2 === 0
        ? `${conv.hours} h ${conv.minutes} min`
        : `${m} min`;
    return { m, label };
  });
  const presented = rng.shuffle(items);
  const sorted = [...items].sort((a, b) => a.m - b.m);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Order these durations from shortest to longest: ${presented.map((x) => x.label).join(', ')}.`,
    answerLines: 2,
    answer: sorted.map((x) => x.label).join(', '),
    workingSteps: [
      `Convert all durations to minutes: ${presented.map((x) => `${x.label} = ${x.m} min`).join('; ')}.`,
      `Order from shortest to longest: ${sorted.map((x) => x.label).join(' < ')}.`,
    ],
    marks: 2,
  };
}

function buildChallengeRelaySeconds(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const legs = [
    rng.pick([45, 50, 55]),
    rng.pick([48, 52, 58]),
    rng.pick([42, 46, 54]),
    rng.pick([50, 55, 60]),
  ];
  const totalSec = legs.reduce((s, x) => s + x, 0);
  const conv = secondsToMinutesAndSeconds(totalSec);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `Four students from ${island.display} School ran a relay race in ${legs.map((s) => `${s} s`).join(', ')}. Find the team's total time in seconds, and convert it to minutes and seconds.`,
    answerLines: 3,
    answer: `${totalSec} s (${conv.minutes} min ${conv.seconds} s)`,
    workingSteps: [
      `Total seconds = ${legs.join(' + ')} = ${totalSec} s.`,
      `Divide by 60: ${totalSec} ÷ 60 = ${conv.minutes} min remainder ${conv.seconds} s → ${conv.minutes} min ${conv.seconds} s.`,
    ],
    marks: 3,
  };
}

function buildChallengeFerryLoops(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const hours = rng.pick([2, 3, 4]);
  const loopMin = rng.pick([15, 20, 30]);
  const totalMin = hoursToMinutes(hours);
  const loops = totalMin / loopMin;
  const island = nextIsland(state);

  return {
    id: `mgt426-q${qNum}`,
    number: qNum,
    prompt: `A harbour shuttle ferry near ${island.display} completes one round trip every ${loopMin} minutes. How many complete round trips can it make in ${hours} hours?`,
    answerLines: 2,
    answer: `${loops} round trips`,
    workingSteps: [
      `Convert ${hours} hours to minutes: ${hours} × 60 = ${totalMin} min.`,
      `Divide by ${loopMin} minutes per trip: ${totalMin} ÷ ${loopMin} = ${loops} round trips.`,
    ],
    marks: 2,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportHoursToMinutes,
    buildSupportMinutesToSeconds,
    buildSupportMinutesToHoursExact,
    buildSupportSecondsToMinutesExact,
    buildSupportExplainOperation,
    buildSupportWordProblem,
  ],
  core: [
    buildCoreCompoundHoursToMinutes,
    buildCoreCompoundMinutesToSeconds,
    buildCoreMinutesToHoursAndMin,
    buildCoreSecondsToMinAndSec,
    buildCoreSpeedboatWordProblem,
    buildCoreSpotTheMistake,
  ],
  challenge: [
    buildChallengeHoursToSeconds,
    buildChallengeCompareMixedUnits,
    buildChallengeAddMixedDurations,
    buildChallengeOrderDurations,
    buildChallengeRelaySeconds,
    buildChallengeFerryLoops,
  ],
};

export const mgt426Generator: GeneratorModule = {
  outcomeCode: 'MGT426',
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
        'Use 1 hour = 60 minutes and 1 minute = 60 seconds. Multiply by 60 (× 60) for larger-to-smaller units and divide by 60 (÷ 60) for smaller-to-larger units.',
      core:
        'Convert between compound time units and single units using × 60 and ÷ 60. Show every step clearly.',
      challenge:
        'Convert all times to a common unit before comparing, ordering, or adding. Explain every × 60 or ÷ 60 conversion step.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why do we multiply by 60 when converting hours to minutes, but divide by 60 when converting minutes to hours?',
        'How is converting time units (base 60) different from converting metric units like cm and m (base 100)?',
        'Explain how to convert 200 seconds into minutes and seconds without a calculator.',
      ],
    };
  },
};
