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
 * CDC630 (Grade 6 — Chance and Handling Data — Chance (C), NIE p. 63):
 * "Conduct simple chance experiments, identify and describe possible outcomes."
 *
 * Covers NIE indicators CDC630.a–c:
 * - CDC630.a: Variation in results of repeated trials of simple chance experiments
 *   (coin flips, dice rolls, spinners) compared with theoretical chance.
 * - CDC630.b: Independent events where the chance of one occurring is NOT affected
 *   by the occurrence of another (e.g. spinning a spinner twice, coin toss after a streak),
 *   and distinguishing independent vs dependent (without replacement) events.
 * - CDC630.c: Games involving chance experiments (sample spaces, fairness, probability fractions).
 */

function clamp01(p: number): number {
  return Math.max(0, Math.min(1, Math.round(p * 1000) / 1000));
}

function classifyChance(p: number): string {
  if (p <= 0) return 'impossible';
  if (p >= 1) return 'certain';
  if (Math.abs(p - 0.5) < 1e-9) return 'even chance';
  return p < 0.5 ? 'unlikely' : 'likely';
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

function nextTwoStudents(state: GenerationState): [string, string] {
  const a = nextStudent(state);
  let b = nextStudent(state);
  if (a === b) b = nextStudent(state);
  return [a, b];
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  return isl;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportSampleSpaceSingle(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const scenarios = [
    {
      key: 'die-even',
      device: 'a fair 6-sided die numbered 1 to 6',
      outcomes: '1, 2, 3, 4, 5, 6',
      total: 6,
      eventName: 'rolling an even number',
      favList: '2, 4, 6',
      favCount: 3,
      label: 'E',
    },
    {
      key: 'die-gt4',
      device: 'a fair 6-sided die numbered 1 to 6',
      outcomes: '1, 2, 3, 4, 5, 6',
      total: 6,
      eventName: 'rolling a number greater than 4',
      favList: '5, 6',
      favCount: 2,
      label: 'G',
    },
    {
      key: 'die-1',
      device: 'a fair 6-sided die numbered 1 to 6',
      outcomes: '1, 2, 3, 4, 5, 6',
      total: 6,
      eventName: 'rolling a 6',
      favList: '6',
      favCount: 1,
      label: 'S',
    },
    {
      key: 'spinner-4',
      device: 'a fair 4-section spinner labelled Red, Blue, Green, Yellow',
      outcomes: 'Red, Blue, Green, Yellow',
      total: 4,
      eventName: 'landing on Blue',
      favList: 'Blue',
      favCount: 1,
      label: 'B',
    },
    {
      key: 'spinner-8-odd',
      device: 'a fair 8-section spinner numbered 1 to 8',
      outcomes: '1, 2, 3, 4, 5, 6, 7, 8',
      total: 8,
      eventName: 'landing on a number less than 7',
      favList: '1, 2, 3, 4, 5, 6',
      favCount: 6,
      label: 'L',
    },
    {
      key: 'cards-5',
      device: '5 cards numbered 1, 2, 3, 4, 5',
      outcomes: '1, 2, 3, 4, 5',
      total: 5,
      eventName: 'drawing a number greater than 3',
      favList: '4, 5',
      favCount: 2,
      label: 'C',
    },
  ] as const;

  const sc = rng.pick(scenarios);
  const simp = simplifyFraction(sc.favCount, sc.total);
  const pos = clamp01(sc.favCount / sc.total);

  return {
    signature: `sup-ss:${sc.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} conducts a single trial using ${sc.device}. (a) List the complete sample space (all possible outcomes). (b) Write the probability of ${sc.eventName} as a fraction in simplest form, and mark it (${sc.label}) on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: pos, label: sc.label, hiddenInQuestion: true }],
        alt: `Likelihood scale from 0 to 1 for placing event ${sc.label} (${simp.text}).`,
      },
      answerLines: 3,
      answer: `(a) Sample space: {${sc.outcomes}} (${sc.total} outcomes); (b) ${simp.text} (${classifyChance(pos)}), marked at ${pos}`,
      workingSteps: [
        `List all equally likely outcomes: {${sc.outcomes}} → ${sc.total} total outcomes.`,
        `Favourable outcomes for ${sc.eventName}: {${sc.favList}} → ${sc.favCount} outcome${sc.favCount === 1 ? '' : 's'}.`,
        `Probability = ${sc.favCount}/${sc.total} = ${simp.text} (${pos}), which is ${classifyChance(pos)}.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportCoinVariation(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const trials = rng.pick([10, 20, 30, 40] as const);
  const expected = trials / 2;
  const offset = rng.pick([-3, -2, 2, 3] as const);
  const heads = expected + offset;
  const tails = trials - heads;

  return {
    signature: `sup-coin-var:${trials}:${heads}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} flips a fair MVR coin ${trials} times and records ${heads} Heads and ${tails} Tails. (a) How many Heads would you theoretically expect in ${trials} flips? (b) Does getting ${heads} Heads instead of ${expected} prove the coin is unfair? Explain why trial results vary.`,
      answerLines: 3,
      answer: `(a) ${expected} Heads (1/2 of ${trials}); (b) No — repeated chance trials naturally show random variation around the expected count (${expected}), so ${heads} Heads is normal for a fair coin.`,
      workingSteps: [
        `Theoretical probability of Heads = 1/2, so expected Heads = 1/2 × ${trials} = ${expected}.`,
        `Actual result (${heads}) differs from ${expected} by ${Math.abs(offset)}, which is normal random variation in a small set of trials.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportIndependentCoinStreak(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const streak = rng.pick([3, 4, 5] as const);
  const side = rng.pick(['Heads', 'Tails'] as const);
  const other = side === 'Heads' ? 'Tails' : 'Heads';

  return {
    signature: `sup-ind-coin:${streak}:${side}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} tosses a fair coin ${streak} times and gets ${side} every time! ${student} says, "${other} is now much more likely on the next toss." (a) Is ${student} correct? Explain using the idea of independent events. (b) Mark the true chance of ${other} on the next toss (N) on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: 0.5, label: 'N', hiddenInQuestion: true }],
        alt: `Likelihood scale for marking the probability N = 0.5 of getting ${other} on the next independent coin toss.`,
      },
      answerLines: 3,
      answer: `(a) No — coin flips are independent events; the coin has no memory of the first ${streak} tosses, so ${other} still has probability 1/2 (even chance). (b) N marked at 0.5`,
      workingSteps: [
        `Each coin flip is an independent event: previous outcomes do not change the coin or future probabilities.`,
        `The chance of ${other} on flip ${streak + 1} remains 1/2 = 0.5 (even chance).`,
      ],
      marks: 3,
    },
  };
}

function buildSupportSpinnerProbability(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const configs = [
    { total: 8, green: 4, blue: 2, red: 2 },
    { total: 8, green: 5, blue: 2, red: 1 },
    { total: 10, green: 5, blue: 3, red: 2 },
    { total: 10, green: 6, blue: 2, red: 2 },
    { total: 12, green: 6, blue: 4, red: 2 },
    { total: 12, green: 8, blue: 3, red: 1 },
  ] as const;
  const c = rng.pick(configs);
  const pG = simplifyFraction(c.green, c.total);
  const pB = simplifyFraction(c.blue, c.total);
  const pR = simplifyFraction(c.red, c.total);

  return {
    signature: `sup-spin:${c.total}:${c.green}:${c.blue}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `A fair ${c.total}-equal-section spinner has ${c.green} Green, ${c.blue} Blue, and ${c.red} Red sections. ${student} spins it once. (a) Write the probability of landing on Green (G), Blue (B), and Red (R) as simplified fractions. (b) Place G, B, and R on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [
          { position: clamp01(c.green / c.total), label: 'G', hiddenInQuestion: true },
          { position: clamp01(c.blue / c.total), label: 'B', hiddenInQuestion: true },
          { position: clamp01(c.red / c.total), label: 'R', hiddenInQuestion: true },
        ],
        alt: `Likelihood scale for placing spinner probabilities G (${pG.text}), B (${pB.text}), and R (${pR.text}).`,
      },
      answerLines: 3,
      answer: `(a) Green = ${pG.text}, Blue = ${pB.text}, Red = ${pR.text}; (b) G at ${clamp01(c.green / c.total)}, B at ${clamp01(c.blue / c.total)}, R at ${clamp01(c.red / c.total)}`,
      workingSteps: [
        `Green: ${c.green}/${c.total} = ${pG.text} (${clamp01(c.green / c.total)}).`,
        `Blue: ${c.blue}/${c.total} = ${pB.text} (${clamp01(c.blue / c.total)}).`,
        `Red: ${c.red}/${c.total} = ${pR.text} (${clamp01(c.red / c.total)}).`,
      ],
      marks: 3,
    },
  };
}

function buildSupportFairUnfairGame(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const games = [
    {
      key: 'die-odd-even',
      rule: `${s1} wins if a fair 6-sided die shows an odd number (1, 3, 5); ${s2} wins if it shows an even number (2, 4, 6).`,
      fair: true,
      p1: '3/6 = 1/2',
      p2: '3/6 = 1/2',
      reason: 'Both players have 3 winning outcomes out of 6 (equal chance 1/2 each).',
    },
    {
      key: 'die-12-vs-3456',
      rule: `${s1} wins if a fair 6-sided die shows 1 or 2; ${s2} wins if it shows 3, 4, 5, or 6.`,
      fair: false,
      p1: '2/6 = 1/3',
      p2: '4/6 = 2/3',
      reason: `${s2} has 4 winning outcomes (2/3) while ${s1} has only 2 (1/3), so the game favours ${s2}.`,
    },
    {
      key: 'die-prime-vs-other',
      rule: `${s1} wins if a fair 6-sided die shows a prime number (2, 3, 5); ${s2} wins if it shows 1, 4, or 6.`,
      fair: true,
      p1: '3/6 = 1/2',
      p2: '3/6 = 1/2',
      reason: 'Both players have 3 winning faces out of 6 (1/2 each), so the game is fair.',
    },
    {
      key: 'cards-mult3',
      rule: `From cards numbered 1 to 10, ${s1} wins by drawing a multiple of 3 (3, 6, 9) and ${s2} wins on any other card.`,
      fair: false,
      p1: '3/10',
      p2: '7/10',
      reason: `${s1} has only 3 winning cards (3/10) while ${s2} has 7 winning cards (7/10), so the game is unfair.`,
    },
  ] as const;

  const g = rng.pick(games);

  return {
    signature: `sup-game:${g.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `In a classroom chance game: ${g.rule} (a) Write each player's probability of winning as a simplified fraction. (b) Is this game fair or unfair? Explain why.`,
      answerLines: 3,
      answer: `(a) ${s1}: ${g.p1}, ${s2}: ${g.p2}; (b) ${g.fair ? 'Fair' : 'Unfair'} — ${g.reason}`,
      workingSteps: [
        `Find each player's chance: ${s1} = ${g.p1}; ${s2} = ${g.p2}.`,
        `A chance game is fair only when every player has the exact same probability of winning. ${g.reason}`,
      ],
      marks: 3,
    },
  };
}

function buildSupportTwoCoinsSampleSpace(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const targets = [
    { key: 'both-H', desc: 'getting two Heads (HH)', fav: 1, list: 'HH' },
    { key: 'one-H', desc: 'getting exactly one Head and one Tail', fav: 2, list: 'HT, TH' },
    { key: 'same', desc: 'getting two matching faces (both Heads or both Tails)', fav: 2, list: 'HH, TT' },
    { key: 'at-least-1H', desc: 'getting at least one Head', fav: 3, list: 'HH, HT, TH' },
  ] as const;
  const t = rng.pick(targets);
  const simp = simplifyFraction(t.fav, 4);
  const pos = clamp01(t.fav / 4);

  return {
    signature: `sup-2coins:${t.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} flips a fair coin twice (two independent flips). (a) List all 4 equally likely outcomes in the sample space. (b) Find the probability of ${t.desc} and mark it (P) on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: pos, label: 'P', hiddenInQuestion: true }],
        alt: `Likelihood scale for two coin flips showing P at ${pos} (${simp.text}).`,
      },
      answerLines: 3,
      answer: `(a) {HH, HT, TH, TT}; (b) ${simp.text} (${pos})`,
      workingSteps: [
        `All 4 equally likely outcomes: HH, HT, TH, TT.`,
        `Favourable outcomes for ${t.desc}: {${t.list}} → ${t.fav} out of 4.`,
        `Probability = ${t.fav}/4 = ${simp.text} (${pos}).`,
      ],
      marks: 3,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreRepeatedTrialsVariation(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const island = nextIsland(state);
  const sets = [
    { trials: 20, r1H: 13, r2H: 8, exp: 10 },
    { trials: 30, r1H: 18, r2H: 13, exp: 15 },
    { trials: 40, r1H: 23, r2H: 17, exp: 20 },
    { trials: 50, r1H: 29, r2H: 22, exp: 25 },
  ] as const;
  const s = rng.pick(sets);
  const combinedH = s.r1H + s.r2H;
  const combinedTotal = s.trials * 2;
  const combinedExp = s.exp * 2;
  const expFrac = simplifyFraction(combinedH, combinedTotal);

  return {
    signature: `core-trials-var:${s.trials}:${s.r1H}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `In a Grade 6 maths lab in ${island.display}, ${s1} and ${s2} each flip a fair coin ${s.trials} times. ${s1} gets ${s.r1H} Heads, and ${s2} gets ${s.r2H} Heads. (a) Compare each student's result with the theoretical expected count of ${s.exp} Heads. (b) Combine their results (${combinedTotal} total flips): write the experimental fraction of Heads and explain why combining more trials brings the experimental chance closer to 1/2.`,
      answerLines: 4,
      answer: `(a) ${s1} is ${Math.abs(s.r1H - s.exp)} above expected (${s.r1H}/${s.trials}), ${s2} is ${Math.abs(s.r2H - s.exp)} below (${s.r2H}/${s.trials}) due to random variation; (b) ${combinedH}/${combinedTotal} (${expFrac.text}), close to ${combinedExp}/${combinedTotal} = 1/2 because random ups and downs balance out over more trials.`,
      workingSteps: [
        `Expected Heads per student = 1/2 × ${s.trials} = ${s.exp}.`,
        `Individual deviations: ${s1} got ${s.r1H} (+${s.r1H - s.exp}), ${s2} got ${s.r2H} (${s.r2H - s.exp}).`,
        `Combined: ${s.r1H} + ${s.r2H} = ${combinedH} Heads out of ${combinedTotal} flips (${expFrac.text}), only ${Math.abs(combinedH - combinedExp)} away from ${combinedExp}.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreIndependentVsDependent(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const pairs = [
    {
      key: 'spin-vs-marbles',
      evA: 'Spinning a fair 4-colour spinner once, then spinning the same spinner a second time',
      evB: 'Drawing a red marble from a bag of 4 red and 4 blue marbles and NOT putting it back before drawing a second marble',
      indLetter: 'A',
      depLetter: 'B',
      whyInd: 'Spinning the spinner does not remove or change any sections, so the second spin has the exact same probabilities.',
      whyDep: 'Keeping the first marble out reduces the total marbles from 8 to 7 and changes the chance on the second draw.',
    },
    {
      key: 'cards-vs-coin',
      evA: 'Drawing a card from a deck of 10 cards and keeping it on the desk before drawing a second card',
      evB: 'Flipping a fair coin and then rolling a fair 6-sided die',
      indLetter: 'B',
      depLetter: 'A',
      whyInd: 'The coin outcome has zero physical effect on which face the die lands on.',
      whyDep: 'Keeping the first card out leaves only 9 cards, changing the probabilities for the second draw.',
    },
    {
      key: 'die-vs-shells',
      evA: 'Rolling a fair 6-sided die twice in a row',
      evB: 'Picking a cowrie shell from a jar of 6 white and 4 spotted shells without replacing it, then picking a second shell',
      indLetter: 'A',
      depLetter: 'B',
      whyInd: 'All 6 faces remain unchanged for the second roll, so the first roll does not affect the second.',
      whyDep: 'Without replacement, fewer shells remain in the jar, changing the odds for the second pick.',
    },
    {
      key: 'bag-replace-vs-noreplace',
      evA: 'Picking a coloured token from a bag, keeping it out, and picking a second token',
      evB: 'Picking a coloured token from a bag, putting it back and shaking the bag, then picking a second token',
      indLetter: 'B',
      depLetter: 'A',
      whyInd: 'Replacing the token restores the exact same bag contents, so the second pick is unaffected.',
      whyDep: 'Not replacing the token changes both the remaining count and total tokens for the second pick.',
    },
  ] as const;

  const p = rng.pick(pairs);

  return {
    signature: `core-ind-dep:${p.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} compares two two-step chance experiments:\n• Experiment A: ${p.evA}.\n• Experiment B: ${p.evB}.\n(a) Which experiment involves INDEPENDENT events, and which involves DEPENDENT events? (b) Explain clearly why the first trial affects or does not affect the second trial in each experiment.`,
      answerLines: 4,
      answer: `(a) Independent: Experiment ${p.indLetter}; Dependent: Experiment ${p.depLetter}. (b) Independent: ${p.whyInd} Dependent: ${p.whyDep}`,
      workingSteps: [
        `Check whether the first outcome changes the possible outcomes or probabilities of the second trial.`,
        `Experiment ${p.indLetter} is independent: ${p.whyInd}`,
        `Experiment ${p.depLetter} is dependent: ${p.whyDep}`,
      ],
      marks: 4,
    },
  };
}

function buildCoreSpinnerTwiceIndependent(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const colours = [
    { total: 4, target: 'Blue', count: 1, other: 'Red' },
    { total: 5, target: 'Green', count: 2, other: 'Yellow' },
    { total: 6, target: 'Yellow', count: 2, other: 'Blue' },
    { total: 8, target: 'Red', count: 3, other: 'Green' },
  ] as const;
  const c = rng.pick(colours);
  const simp = simplifyFraction(c.count, c.total);
  const pos = clamp01(c.count / c.total);

  return {
    signature: `core-spin2:${c.total}:${c.count}:${c.target}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `A fair ${c.total}-equal-section spinner has ${c.count} ${c.target} section${c.count === 1 ? '' : 's'} and ${c.total - c.count} ${c.other} sections. ${student} spins it twice. On Spin 1, it lands on ${c.target}. (a) What is the probability of landing on ${c.target} on Spin 2? Explain why Spin 1 does not change this probability. (b) Plot Spin 2's probability of ${c.target} (S) on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: pos, label: 'S', hiddenInQuestion: true }],
        alt: `Likelihood scale showing probability S = ${simp.text} (${pos}) for Spin 2.`,
      },
      answerLines: 3,
      answer: `(a) ${simp.text} — the two spins are independent events, so the spinner still has ${c.count} ${c.target} out of ${c.total} equal sections; (b) S marked at ${pos}`,
      workingSteps: [
        `Spin 1 and Spin 2 are independent events: the result of Spin 1 does not alter the spinner.`,
        `Probability on Spin 2 = ${c.count}/${c.total} = ${simp.text} (${pos}).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreDieTrialTable(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const rolls = rng.pick([30, 60] as const);
  const expectedEach = rolls / 6;
  const deltas = rolls === 30 ? [2, -1, 1, -2, 1, -1] : [3, -2, 2, -3, 1, -1];
  const shifted = rng.shuffle(deltas);
  const counts = shifted.map((d) => expectedEach + d);
  const faceToCheck = rng.int(1, 6);
  const observed = counts[faceToCheck - 1];
  const expFrac = simplifyFraction(observed, rolls);
  const tableStr = counts.map((v, idx) => `${idx + 1}: ${v}`).join(' | ');

  return {
    signature: `core-die-tbl:${rolls}:${faceToCheck}:${observed}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} rolls a fair 6-sided die ${rolls} times and records these frequencies: [${tableStr}]. (a) How many times is each face theoretically expected to appear in ${rolls} rolls? (b) Write the experimental probability of rolling a ${faceToCheck} as a simplified fraction, and compare it to the theoretical probability (1/6).`,
      answerLines: 3,
      answer: `(a) ${expectedEach} times each (${rolls} ÷ 6); (b) Experimental = ${observed}/${rolls} (${expFrac.text}) vs theoretical 1/6 (${expectedEach}/${rolls}), differing by ${Math.abs(observed - expectedEach)} roll${Math.abs(observed - expectedEach) === 1 ? '' : 's'} due to natural trial variation.`,
      workingSteps: [
        `Theoretical expected count for each face = 1/6 × ${rolls} = ${expectedEach}.`,
        `Observed count for face ${faceToCheck} = ${observed}, giving experimental probability ${observed}/${rolls} = ${expFrac.text}.`,
        `Compare ${observed} to ${expectedEach}: small differences are expected in repeated chance trials.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreCoinAndSpinnerSpace(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const spinSides = rng.pick([3, 4] as const);
  const letters = spinSides === 3 ? ['A', 'B', 'C'] : ['1', '2', '3', '4'];
  const totalOutcomes = 2 * spinSides;
  const allPairs = ['H', 'T'].flatMap((c) => letters.map((l) => `${c}-${l}`));
  const targetCoin = rng.pick(['H', 'T'] as const);
  const targetSpin = rng.pick(letters);
  const simpSingle = simplifyFraction(1, totalOutcomes);
  const simpHalf = simplifyFraction(spinSides, totalOutcomes);

  return {
    signature: `core-coin-spin:${spinSides}:${targetCoin}:${targetSpin}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `In a class game, ${student} flips a fair coin (H or T) and spins a fair ${spinSides}-section spinner labelled ${letters.join(', ')}. These two actions are independent. (a) List all ${totalOutcomes} equally likely outcomes in the sample space. (b) Find the probability of getting ${targetCoin} and ${targetSpin}, and the probability of getting ${targetCoin} with ANY spinner result.`,
      answerLines: 3,
      answer: `(a) {${allPairs.join(', ')}} (${totalOutcomes} outcomes); (b) P(${targetCoin}-${targetSpin}) = ${simpSingle.text}; P(${targetCoin} with any) = ${simpHalf.text}`,
      workingSteps: [
        `Total outcomes = 2 coin outcomes × ${spinSides} spinner outcomes = ${totalOutcomes}: {${allPairs.join(', ')}}.`,
        `Exactly 1 outcome is ${targetCoin}-${targetSpin} → probability = ${simpSingle.text}.`,
        `${spinSides} outcomes start with ${targetCoin} → probability = ${spinSides}/${totalOutcomes} = ${simpHalf.text}.`,
      ],
      marks: 4,
    },
  };
}

function buildCoreSpinnerExpected40(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const trials = rng.pick([40, 60, 80] as const);
  const specs = [
    { sections: 4, blue: 1, green: 3 },
    { sections: 5, blue: 2, green: 3 },
    { sections: 10, blue: 3, green: 7 },
    { sections: 4, blue: 3, green: 1 },
  ] as const;
  const sp = rng.pick(specs);
  const expBlue = (trials * sp.blue) / sp.sections;
  const expGreen = (trials * sp.green) / sp.sections;
  const simpBlue = simplifyFraction(sp.blue, sp.sections);
  const simpGreen = simplifyFraction(sp.green, sp.sections);

  return {
    signature: `core-exp:${trials}:${sp.sections}:${sp.blue}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `A fair ${sp.sections}-equal-section spinner has ${sp.blue} Blue and ${sp.green} Green sections. ${student} plans to spin it ${trials} independent times. (a) Predict how many times it should land on Blue and on Green. (b) Explain why the actual counts might be slightly different (for example, ${expBlue + 2} Blue instead of ${expBlue}).`,
      visual: {
        type: 'likelihood-scale',
        markers: [
          { position: clamp01(sp.blue / sp.sections), label: 'B', hiddenInQuestion: true },
          { position: clamp01(sp.green / sp.sections), label: 'G', hiddenInQuestion: true },
        ],
        alt: `Likelihood scale for spinner probabilities B (${simpBlue.text}) and G (${simpGreen.text}).`,
      },
      answerLines: 3,
      answer: `(a) Expected Blue = ${expBlue} (${simpBlue.text} of ${trials}), Expected Green = ${expGreen} (${simpGreen.text} of ${trials}); (b) Each spin is independent and random, so experimental results vary around the theoretical prediction.`,
      workingSteps: [
        `P(Blue) = ${simpBlue.text} → expected in ${trials} spins = ${sp.blue}/${sp.sections} × ${trials} = ${expBlue}.`,
        `P(Green) = ${simpGreen.text} → expected in ${trials} spins = ${sp.green}/${sp.sections} × ${trials} = ${expGreen}.`,
        `Random variation means actual counts cluster near (${expBlue}, ${expGreen}) rather than hitting them identically every time.`,
      ],
      marks: 4,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeTwoSpinnersSpace(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const specs = [
    {
      key: 'sum-5',
      desc: 'the sum of the two spins is 5',
      favPairs: ['(1,4)', '(2,3)', '(3,2)', '(4,1)'],
      fav: 4,
    },
    {
      key: 'sum-gt-5',
      desc: 'the sum of the two spins is greater than 5',
      favPairs: ['(2,4)', '(3,3)', '(3,4)', '(4,2)', '(4,3)', '(4,4)'],
      fav: 6,
    },
    {
      key: 'double',
      desc: 'both spins land on the same number (a double)',
      favPairs: ['(1,1)', '(2,2)', '(3,3)', '(4,4)'],
      fav: 4,
    },
    {
      key: 'both-even',
      desc: 'both spins land on an even number',
      favPairs: ['(2,2)', '(2,4)', '(4,2)', '(4,4)'],
      fav: 4,
    },
    {
      key: 'sum-even',
      desc: 'the sum of the two spins is even',
      favPairs: ['(1,1)', '(1,3)', '(2,2)', '(2,4)', '(3,1)', '(3,3)', '(4,2)', '(4,4)'],
      fav: 8,
    },
  ] as const;

  const sp = rng.pick(specs);
  const simp = simplifyFraction(sp.fav, 16);
  const pos = clamp01(sp.fav / 16);

  return {
    signature: `chal-2spin:${sp.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} spins a fair 4-section spinner numbered 1, 2, 3, 4 twice (two independent spins). (a) How many equally likely ordered pairs (Spin 1, Spin 2) are in the full sample space? (b) List all favourable pairs where ${sp.desc}, write the simplified probability fraction, and plot it (E) on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: pos, label: 'E', hiddenInQuestion: true }],
        alt: `Likelihood scale showing probability E = ${simp.text} (${pos}) for two 1–4 spinner trials.`,
      },
      answerLines: 4,
      answer: `(a) 4 × 4 = 16 ordered pairs; (b) Favourable: ${sp.favPairs.join(', ')} (${sp.fav}/16 = ${simp.text}), E marked at ${pos}`,
      workingSteps: [
        `Since the two spins are independent, total ordered pairs = 4 × 4 = 16.`,
        `Favourable pairs: ${sp.favPairs.join(', ')} → ${sp.fav} pairs.`,
        `Probability = ${sp.fav}/16 = ${simp.text} (${pos}).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeGamblersFallacyCritique(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const cases = [
    {
      key: 'coin-5H',
      setup: `A fair coin lands Heads 5 times in a row. ${s1} bets on Tails saying "Tails is overdue so its chance is now higher than 1/2." ${s2} says "Heads is on a hot streak so Heads is now more likely."`,
      truth: 'Neither student is correct. Because coin tosses are independent events, the coin has no memory — both Heads and Tails still have probability 1/2 (0.5) on toss 6.',
      pos: 0.5,
      label: 'T',
    },
    {
      key: 'die-3sixes',
      setup: `A fair 6-sided die lands on 6 three times in a row. ${s1} claims "You cannot roll four 6s in a row, so 6 is now impossible." ${s2} claims "A 6 is still 1/6."`,
      truth: `${s2} is correct. Rolling a 6 three times in a row is rare before you start, but each roll is independent — the chance of a 6 on roll 4 is still 1/6 (≈ 0.167).`,
      pos: clamp01(1 / 6),
      label: 'S',
    },
    {
      key: 'spin-4blue',
      setup: `A fair 4-colour spinner (Red, Blue, Green, Yellow) lands on Blue 4 spins in a row. ${s1} says "Red is almost certain next." ${s2} says "Every colour still has a 1/4 chance."`,
      truth: `${s2} is correct. Spinner trials are independent; prior Blue spins do not change the equal 1/4 (0.25) probability of Red on the next spin.`,
      pos: 0.25,
      label: 'R',
    },
    {
      key: 'coin-4T',
      setup: `After 4 Tails in a row on a fair MVR coin, ${s1} claims "Heads now has a 4/5 chance to balance the score." ${s2} disagrees.`,
      truth: `${s2} is right to disagree. Coin flips are independent; past results never alter future odds, so Heads remains exactly 1/2 (0.5).`,
      pos: 0.5,
      label: 'H',
    },
  ] as const;

  const c = rng.pick(cases);

  return {
    signature: `chal-fallacy:${c.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${c.setup} (a) Evaluate both claims using the mathematical principle of independent events. (b) Mark the true probability (${c.label}) for the next single trial on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: c.pos, label: c.label, hiddenInQuestion: true }],
        alt: `Likelihood scale showing true independent probability ${c.label} at ${c.pos}.`,
      },
      answerLines: 4,
      answer: `(a) ${c.truth} (b) ${c.label} marked at ${c.pos}`,
      workingSteps: [
        `Identify whether the trials affect each other: they are independent events.`,
        c.truth,
        `Plot ${c.label} at ${c.pos} on the 0–1 scale.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeSampleSizeComparison(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const island = nextIsland(state);
  const cases = [
    { smallN: 10, smallBlue: 4, largeN: 100, largeBlue: 26, trueNum: 1, trueDen: 4 },
    { smallN: 10, smallBlue: 7, largeN: 100, largeBlue: 52, trueNum: 1, trueDen: 2 },
    { smallN: 12, smallBlue: 6, largeN: 120, largeBlue: 41, trueNum: 1, trueDen: 3 },
    { smallN: 10, smallBlue: 2, largeN: 80, largeBlue: 39, trueNum: 1, trueDen: 2 },
  ] as const;
  const c = rng.pick(cases);
  const smallPct = Math.round((c.smallBlue / c.smallN) * 100);
  const largePct = Math.round((c.largeBlue / c.largeN) * 100);
  const truePct = Math.round((c.trueNum / c.trueDen) * 100);

  return {
    signature: `chal-sample-size:${c.smallN}:${c.smallBlue}:${c.largeN}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `At a school fair in ${island.display}, a mystery spinner has theoretical probability ${c.trueNum}/${c.trueDen} (≈ ${truePct}%) of landing on Blue. ${s1} spins it ${c.smallN} times and gets Blue ${c.smallBlue} times (${smallPct}%). ${s2} spins it ${c.largeN} times and gets Blue ${c.largeBlue} times (${largePct}%). (a) Whose experimental result is closer to the true probability ${c.trueNum}/${c.trueDen}? (b) Explain why a larger number of repeated independent trials gives a more reliable estimate of chance.`,
      answerLines: 4,
      answer: `(a) ${s2}'s result (${largePct}% vs ≈ ${truePct}%) is much closer than ${s1}'s (${smallPct}%); (b) In small samples (${c.smallN} spins), a few lucky or unlucky spins shift the percentage greatly, whereas over ${c.largeN} independent trials random fluctuations average out closer to theoretical probability.`,
      workingSteps: [
        `True probability = ${c.trueNum}/${c.trueDen} ≈ ${truePct}%.`,
        `${s1}: ${c.smallBlue}/${c.smallN} = ${smallPct}% (off by ${Math.abs(smallPct - truePct)} percentage points).`,
        `${s2}: ${c.largeBlue}/${c.largeN} ≈ ${largePct}% (off by ${Math.abs(largePct - truePct)} percentage points). Larger trial counts reduce relative variation.`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeDesignFairGameTwoDice(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = nextTwoStudents(state);
  const variants = [
    {
      key: '2coins-rule',
      desc: `two fair coins are tossed: ${s1} wins if both match (HH or TT), and ${s2} wins if they are different (HT or TH)`,
      p1: '2/4 = 1/2',
      p2: '2/4 = 1/2',
      fair: true,
      fix: 'Already fair — each player wins on 2 of the 4 equally likely outcomes (1/2 each).',
    },
    {
      key: '2coins-unfair',
      desc: `two fair coins are tossed: ${s1} wins if at least one Head appears, and ${s2} wins only if two Tails appear`,
      p1: '3/4',
      p2: '1/4',
      fair: false,
      fix: `Unfair (${s1} wins 3/4 vs ${s2} 1/4). To make it fair, give ${s1} {HH, TT} and ${s2} {HT, TH}, OR award ${s2} 3 points per win vs 1 point for ${s1}.`,
    },
    {
      key: 'coin-die-sum',
      desc: `a fair coin (H=1, T=2) and a fair 4-spinner (1, 2, 3, 4) are spun independently: ${s1} wins if the sum is even, ${s2} wins if the sum is odd`,
      p1: '4/8 = 1/2',
      p2: '4/8 = 1/2',
      fair: true,
      fix: 'Fair — out of 8 pairs {(1,1),(1,2),(1,3),(1,4),(2,1),(2,2),(2,3),(2,4)}, 4 give an even sum and 4 give an odd sum (1/2 each).',
    },
    {
      key: 'spin3-unfair',
      desc: `a fair 3-section spinner (1, 2, 3) is spun twice (9 pairs): ${s1} wins if the two numbers are equal, ${s2} wins if they are different`,
      p1: '3/9 = 1/3',
      p2: '6/9 = 2/3',
      fair: false,
      fix: `Unfair (${s1}: 3/9 = 1/3 vs ${s2}: 6/9 = 2/3). To make it fair, award ${s1} 2 points per win and ${s2} 1 point per win, or change the winning condition to equal sets.`,
    },
  ] as const;

  const v = rng.pick(variants);

  return {
    signature: `chal-fair:${v.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `Consider this chance game: ${v.desc}. (a) Find the exact probability of winning for ${s1} and ${s2} using the full sample space. (b) Decide if the game is fair; if it is unfair, redesign the rule or scoring to make it fair.`,
      answerLines: 4,
      answer: `(a) ${s1}: ${v.p1}, ${s2}: ${v.p2}; (b) ${v.fix}`,
      workingSteps: [
        `List the complete sample space of independent outcomes.`,
        `Count favourable outcomes: ${s1} = ${v.p1}; ${s2} = ${v.p2}.`,
        v.fix,
      ],
      marks: 4,
    },
  };
}

function buildChallengeDependentVsIndependentCalc(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const red = rng.pick([3, 4, 5] as const);
  const blue = rng.pick([4, 5, 6] as const);
  const total = red + blue;
  const pWith = simplifyFraction(red, total);
  const pWithout = simplifyFraction(red - 1, total - 1);

  return {
    signature: `chal-rep:${red}:${blue}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `A bag contains ${red} red shells and ${blue} blue shells (${total} in total). ${student} draws a red shell on the first pick. (a) If ${student} puts the red shell BACK (with replacement), what is the probability of drawing red on the second pick? (b) If ${student} keeps the red shell OUT (without replacement), what is the probability of drawing red on the second pick? (c) State which case is independent and which is dependent.`,
      answerLines: 4,
      answer: `(a) With replacement: ${pWith.text} (${red}/${total}); (b) Without replacement: ${pWithout.text} (${red - 1}/${total - 1}); (c) With replacement is independent; without replacement is dependent.`,
      workingSteps: [
        `With replacement: bag still has ${red} red out of ${total} → P(2nd red) = ${red}/${total} = ${pWith.text} (independent).`,
        `Without replacement: bag now has ${red - 1} red out of ${total - 1} → P(2nd red) = ${red - 1}/${total - 1} = ${pWithout.text} (dependent).`,
      ],
      marks: 4,
    },
  };
}

function buildChallengeThreeCoinsSpace(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): BuiltQuestion {
  const student = nextStudent(state);
  const queries = [
    { key: 'exact-2H', desc: 'getting exactly 2 Heads', fav: 3, list: 'HHT, HTH, THH' },
    { key: 'all-same', desc: 'getting all 3 faces the same (HHH or TTT)', fav: 2, list: 'HHH, TTT' },
    { key: 'at-least-2T', desc: 'getting at least 2 Tails', fav: 4, list: 'HTT, THT, TTH, TTT' },
    { key: 'exact-3H', desc: 'getting all 3 Heads (HHH)', fav: 1, list: 'HHH' },
  ] as const;
  const q = rng.pick(queries);
  const simp = simplifyFraction(q.fav, 8);
  const pos = clamp01(q.fav / 8);

  return {
    signature: `chal-3coins:${q.key}`,
    question: {
      id: `cdc630-q${qNum}`,
      number: qNum,
      prompt: `${student} flips a fair coin 3 independent times. (a) Systematically list all 8 equally likely outcomes in the sample space. (b) Find the probability of ${q.desc} as a simplified fraction, and mark it (Q) on the likelihood scale below.`,
      visual: {
        type: 'likelihood-scale',
        markers: [{ position: pos, label: 'Q', hiddenInQuestion: true }],
        alt: `Likelihood scale for 3 independent coin flips showing Q at ${pos} (${simp.text}).`,
      },
      answerLines: 4,
      answer: `(a) {HHH, HHT, HTH, HTT, THH, THT, TTH, TTT} (8 outcomes); (b) ${simp.text} (${q.list}), Q marked at ${pos}`,
      workingSteps: [
        `3 independent coin flips give 2 × 2 × 2 = 8 equally likely outcomes: HHH, HHT, HTH, HTT, THH, THT, TTH, TTT.`,
        `Favourable outcomes for ${q.desc}: {${q.list}} → ${q.fav} out of 8.`,
        `Probability = ${q.fav}/8 = ${simp.text} (${pos}).`,
      ],
      marks: 4,
    },
  };
}

type TierBuilder = (qNum: number, state: GenerationState, rng: Rng) => BuiltQuestion;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportSampleSpaceSingle,
    buildSupportCoinVariation,
    buildSupportIndependentCoinStreak,
    buildSupportSpinnerProbability,
    buildSupportFairUnfairGame,
    buildSupportTwoCoinsSampleSpace,
  ],
  core: [
    buildCoreRepeatedTrialsVariation,
    buildCoreIndependentVsDependent,
    buildCoreSpinnerTwiceIndependent,
    buildCoreDieTrialTable,
    buildCoreCoinAndSpinnerSpace,
    buildCoreSpinnerExpected40,
  ],
  challenge: [
    buildChallengeTwoSpinnersSpace,
    buildChallengeGamblersFallacyCritique,
    buildChallengeSampleSizeComparison,
    buildChallengeDesignFairGameTwoDice,
    buildChallengeDependentVsIndependentCalc,
    buildChallengeThreeCoinsSpace,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'List all equally likely outcomes carefully, write probabilities as simplified fractions, and remember that independent trials do not affect each other.',
  core:
    'Compare experimental trial results with theoretical chance, distinguish independent from dependent events, and show clear sample spaces.',
  challenge:
    'Construct complete sample spaces for multi-trial independent experiments, critique probability misconceptions, and justify fairness mathematically.',
};

export const cdc630Generator: GeneratorModule = {
  outcomeCode: 'CDC630',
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
            prompt: `Experiment ${i + 1}: ${candidate.question.prompt}`,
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
        'Why can 20 flips of a fair coin give 12 Heads and 8 Tails instead of exactly 10 and 10?',
        'Explain in your own words what makes two events "independent" and give a Maldivian classroom example.',
        'How does increasing the number of trials (for example, from 10 spins to 100 spins) change experimental variation?',
      ],
    };
  },
};
