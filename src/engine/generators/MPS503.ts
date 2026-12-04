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
 * MPS503 (Grade 5, NIE p. 44 — Mathematical Thinking Skills):
 * "Use mathematical thinking to solve non-routine problems systematically and
 * efficiently in Mathematics class and real-life contexts."
 *
 * Non-routine Grade 5 problem families:
 * 1. Systematic listing / combinatorics (valid codes, island ferry routes,
 *    menu/uniform combinations, round-robin matches).
 * 2. Working-backwards multi-operation puzzles (verifiably invertible).
 * 3. Multi-clue prime / square / triangular number riddles (programmatically
 *    verified to have a UNIQUE integer solution in the stated range).
 * 4. Pattern & generalization challenges (`dot-array` and `number-line`).
 */

export function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

export function isPerfectSquare(n: number): boolean {
  if (n < 1 || !Number.isInteger(n)) return false;
  const r = Math.round(Math.sqrt(n));
  return r * r === n;
}

export function isTriangular(n: number): boolean {
  if (n < 1 || !Number.isInteger(n)) return false;
  // n = k(k+1)/2 <=> 8n + 1 is a perfect square
  return isPerfectSquare(8 * n + 1);
}

export function triangularNumber(n: number): number {
  return (n * (n + 1)) / 2;
}

export function squareNumber(n: number): number {
  return n * n;
}

export function digitSum(n: number): number {
  return Math.abs(n)
    .toString()
    .split('')
    .reduce((acc, ch) => acc + Number(ch), 0);
}

export function countValidCodes(
  digits: readonly number[],
  length: number,
  allowRepeat: boolean,
  filter?: (code: number) => boolean,
): number[] {
  const results: number[] = [];

  function backtrack(current: number[], used: boolean[]) {
    if (current.length === length) {
      const value = Number(current.join(''));
      if (!filter || filter(value)) {
        results.push(value);
      }
      return;
    }
    for (let i = 0; i < digits.length; i++) {
      if (!allowRepeat && used[i]) continue;
      if (current.length === 0 && digits[i] === 0) continue; // no leading zero
      used[i] = true;
      current.push(digits[i]);
      backtrack(current, used);
      current.pop();
      used[i] = false;
    }
  }

  backtrack([], new Array(digits.length).fill(false));
  return results;
}

export interface InvertibleOp {
  op: '+' | '-' | '*' | '/';
  operand: number;
}

export function applyForwardOps(start: number, ops: readonly InvertibleOp[]): number {
  let val = start;
  for (const step of ops) {
    if (step.op === '+') val += step.operand;
    else if (step.op === '-') val -= step.operand;
    else if (step.op === '*') val *= step.operand;
    else if (step.op === '/') val /= step.operand;
  }
  return val;
}

export function invertOps(end: number, ops: readonly InvertibleOp[]): number {
  let val = end;
  for (let i = ops.length - 1; i >= 0; i--) {
    const step = ops[i];
    if (step.op === '+') val -= step.operand;
    else if (step.op === '-') val += step.operand;
    else if (step.op === '*') val /= step.operand;
    else if (step.op === '/') val *= step.operand;
  }
  return val;
}

export interface RiddleClue {
  text: string;
  test: (n: number) => boolean;
}

export interface NumberRiddleSpec {
  id: string;
  tier: DifficultyTier;
  category: 'prime' | 'square' | 'triangular';
  min: number;
  max: number;
  clues: readonly RiddleClue[];
  answer: number;
}

export function solveNumberRiddle(
  min: number,
  max: number,
  clues: readonly RiddleClue[],
): number[] {
  const solutions: number[] = [];
  for (let n = min; n <= max; n++) {
    if (clues.every((c) => c.test(n))) {
      solutions.push(n);
    }
  }
  return solutions;
}

export const RIDDLE_BANK: readonly NumberRiddleSpec[] = [
  // Support tier
  {
    id: 'rid-s1',
    tier: 'support',
    category: 'prime',
    min: 10,
    max: 30,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'The sum of my digits is 10.', test: (n) => digitSum(n) === 10 },
    ],
    answer: 19,
  },
  {
    id: 'rid-s2',
    tier: 'support',
    category: 'square',
    min: 10,
    max: 50,
    clues: [
      { text: 'I am a square number.', test: isPerfectSquare },
      { text: 'I am an even number.', test: (n) => n % 2 === 0 },
      { text: 'I am greater than 20.', test: (n) => n > 20 },
    ],
    answer: 36,
  },
  {
    id: 'rid-s3',
    tier: 'support',
    category: 'triangular',
    min: 10,
    max: 30,
    clues: [
      { text: 'I am a triangular number.', test: isTriangular },
      { text: 'I am a multiple of 7.', test: (n) => n % 7 === 0 },
      { text: 'I am an odd number.', test: (n) => n % 2 === 1 },
    ],
    answer: 21,
  },
  {
    id: 'rid-s4',
    tier: 'support',
    category: 'square',
    min: 10,
    max: 40,
    clues: [
      { text: 'I am a square number.', test: isPerfectSquare },
      { text: 'I am a multiple of 5.', test: (n) => n % 5 === 0 },
    ],
    answer: 25,
  },

  // Core tier
  {
    id: 'rid-c1',
    tier: 'core',
    category: 'prime',
    min: 20,
    max: 60,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'The sum of my digits is 10.', test: (n) => digitSum(n) === 10 },
      { text: 'My ones digit is greater than my tens digit.', test: (n) => n % 10 > Math.floor(n / 10) },
    ],
    answer: 37,
  },
  {
    id: 'rid-c2',
    tier: 'core',
    category: 'square',
    min: 30,
    max: 100,
    clues: [
      { text: 'I am a square number.', test: isPerfectSquare },
      { text: 'I am an odd number.', test: (n) => n % 2 === 1 },
      { text: 'The sum of my digits is 9.', test: (n) => digitSum(n) === 9 },
    ],
    answer: 81,
  },
  {
    id: 'rid-c3',
    tier: 'core',
    category: 'triangular',
    min: 15,
    max: 60,
    clues: [
      { text: 'I am a triangular number.', test: isTriangular },
      { text: 'I am also a square number.', test: isPerfectSquare },
    ],
    answer: 36,
  },
  {
    id: 'rid-c4',
    tier: 'core',
    category: 'prime',
    min: 40,
    max: 80,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'When divided by 5, I leave a remainder of 3.', test: (n) => n % 5 === 3 },
      { text: 'My tens digit is 7.', test: (n) => Math.floor(n / 10) === 7 },
    ],
    answer: 73,
  },

  // Challenge tier
  {
    id: 'rid-h1',
    tier: 'challenge',
    category: 'prime',
    min: 50,
    max: 100,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'When divided by 4, I leave a remainder of 1.', test: (n) => n % 4 === 1 },
      { text: 'The sum of my digits is 17.', test: (n) => digitSum(n) === 17 },
    ],
    answer: 89,
  },
  {
    id: 'rid-h2',
    tier: 'challenge',
    category: 'triangular',
    min: 30,
    max: 90,
    clues: [
      { text: 'I am a triangular number.', test: isTriangular },
      { text: 'I am a multiple of 5.', test: (n) => n % 5 === 0 },
      { text: 'The sum of my digits is 10.', test: (n) => digitSum(n) === 10 },
    ],
    answer: 55,
  },
  {
    id: 'rid-h3',
    tier: 'challenge',
    category: 'square',
    min: 40,
    max: 150,
    clues: [
      { text: 'I am a square number.', test: isPerfectSquare },
      { text: 'I am an odd number.', test: (n) => n % 2 === 1 },
      { text: 'I am a 3-digit number.', test: (n) => n >= 100 && n <= 999 },
      { text: 'The sum of my digits is 4.', test: (n) => digitSum(n) === 4 },
    ],
    answer: 121,
  },
  {
    id: 'rid-h4',
    tier: 'challenge',
    category: 'prime',
    min: 60,
    max: 100,
    clues: [
      { text: 'I am a prime number.', test: isPrime },
      { text: 'Reversing my digits gives another prime number.', test: (n) => isPrime(Number(String(n).split('').reverse().join(''))) },
      { text: 'My tens digit is 7.', test: (n) => Math.floor(n / 10) === 7 },
      { text: 'When divided by 5, I leave a remainder of 4.', test: (n) => n % 5 === 4 },
    ],
    answer: 79,
  },
];

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  riddles: NumberRiddleSpec[];
  riddleIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(tier: DifficultyTier, rng: Rng): GenerationState {
  const tierRiddles = RIDDLE_BANK.filter((r) => r.tier === tier);
  const otherRiddles = RIDDLE_BANK.filter((r) => r.tier !== tier);
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    riddles: [...rng.shuffle(tierRiddles), ...rng.shuffle(otherRiddles)],
    riddleIdx: 0,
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

function nextRiddle(state: GenerationState): NumberRiddleSpec {
  const r = state.riddles[state.riddleIdx % state.riddles.length];
  state.riddleIdx += 1;
  return r;
}

/* -------------------------------------------------------------------------- */
/*                  FAMILY 1: Systematic Listing & Combinatorics              */
/* -------------------------------------------------------------------------- */

function buildCombinatoricsCodes(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);

  if (tier === 'support') {
    const digits = rng.uniqueInts(3, 1, 9).sort((a, b) => a - b);
    const codes = countValidCodes(digits, 2, false);
    return {
      id: `mps503-q${qNum}`,
      number: qNum,
      prompt: `${student} has three digit cards: ${digits.join(', ')}. Using each card at most once, systematically list all possible 2-digit numbers that can be formed. How many different 2-digit numbers are there?`,
      answerLines: 3,
      answer: `${codes.length} numbers (${codes.join(', ')})`,
      workingSteps: [
        `3 choices for the tens digit × 2 remaining choices for the ones digit = 3 × 2 = ${codes.length} numbers.`,
        `Systematic list: ${codes.join(', ')}.`,
      ],
      marks: 3,
    };
  }

  if (tier === 'core') {
    // 3-digit distinct numbers from 3 or 4 digits, or with even constraint
    const evenDigit = rng.pick([2, 4, 6, 8]);
    const oddDigits = rng.shuffle([1, 3, 5, 7, 9]).slice(0, 2);
    const digits = [evenDigit, ...oddDigits].sort((a, b) => a - b);
    const allCodes = countValidCodes(digits, 3, false);
    const evenCodes = countValidCodes(digits, 3, false, (c) => c % 2 === 0);

    return {
      id: `mps503-q${qNum}`,
      number: qNum,
      prompt: `A bicycle lock uses a 3-digit code formed from the digits ${digits.join(', ')} with no repeated digits. (a) Systematically list all possible 3-digit codes. (b) How many of these codes are even numbers?`,
      answerLines: 3,
      answer: `(a) ${allCodes.length} codes (${allCodes.join(', ')}); (b) ${evenCodes.length} even codes (${evenCodes.join(', ')})`,
      workingSteps: [
        `Total 3-digit codes without repetition: 3 × 2 × 1 = ${allCodes.length} (${allCodes.join(', ')}).`,
        `An even code must end in ${evenDigit}, leaving 2 × 1 = ${evenCodes.length} ways for the first two digits: ${evenCodes.join(', ')}.`,
      ],
      marks: 3,
    };
  }

  // Challenge: 4 digits including 2 even digits, 3-digit distinct codes that are even
  const evens = rng.shuffle([2, 4, 6, 8]).slice(0, 2);
  const odds = rng.shuffle([1, 3, 5, 7, 9]).slice(0, 2);
  const digits = [...evens, ...odds].sort((a, b) => a - b);
  const evenCodes = countValidCodes(digits, 3, false, (c) => c % 2 === 0);

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt: `${student} designs a 3-digit harbour gate PIN using the digits ${digits.join(', ')} with no repeated digits. The PIN must be an EVEN number. Use a systematic counting strategy to find how many valid PINs are possible.`,
    answerLines: 3,
    answer: `${evenCodes.length} valid even PINs`,
    workingSteps: [
      `Fix the last digit first so the PIN is even: there are 2 choices (${evens.sort((a, b) => a - b).join(' or ')}).`,
      `For each even ending, there are 3 remaining choices for the first digit and 2 for the middle digit: 3 × 2 = 6 codes per ending.`,
      `Total valid even PINs = 2 × 6 = ${evenCodes.length}.`,
    ],
    marks: 4,
  };
}

function buildFerryRoutesOrMenu(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const mode = state.variantCounter % 2;
  state.variantCounter += 1;

  if (mode === 0) {
    const isl1 = nextIsland(state);
    const isl2 = nextIsland(state);
    const leg1 = tier === 'support' ? rng.int(2, 3) : rng.int(3, 5);
    const leg2 = tier === 'support' ? rng.int(2, 4) : rng.int(3, 5);
    const total = leg1 * leg2;
    const roundTrip = tier === 'challenge';
    const finalAns = roundTrip ? total * total : total;

    return {
      id: `mps503-q${qNum}`,
      number: qNum,
      prompt: roundTrip
        ? `To travel from ${isl1.display} to ${isl2.display} via the central atoll hub, there are ${leg1} morning speedboats on the first leg and ${leg2} connecting ferries on the second leg. For the return journey, there are also ${leg2} ferries back to the hub and ${leg1} speedboats home. How many different round-trip travel combinations are possible?`
        : `To travel from ${isl1.display} to ${isl2.display} via the central atoll hub, there are ${leg1} morning speedboats from ${isl1.display} to the hub, and ${leg2} afternoon ferries from the hub to ${isl2.display}. Use a tree diagram or table to find how many different one-way route combinations exist.`,
      answerLines: 3,
      answer: `${finalAns} combinations`,
      workingSteps: roundTrip
        ? [
            `One-way outbound combinations = ${leg1} × ${leg2} = ${total}.`,
            `Return combinations = ${leg2} × ${leg1} = ${total}.`,
            `Total round-trip combinations = ${total} × ${total} = ${finalAns}.`,
          ]
        : [
            `Each of the ${leg1} speedboats can pair with any of the ${leg2} ferries.`,
            `Total combinations = ${leg1} × ${leg2} = ${total}.`,
          ],
      marks: 3,
    };
  }

  // School canteen menu / uniform combinations
  const island = nextIsland(state);
  const mains = tier === 'support' ? rng.int(2, 3) : rng.int(3, 4);
  const drinks = rng.int(2, 4);
  const fruits = tier === 'support' ? 1 : rng.int(2, 3);
  const total = mains * drinks * fruits;

  const prompt =
    fruits === 1
      ? `A school canteen in ${island.display} offers ${mains} healthy rice dishes and ${drinks} fresh fruit drinks. How many different meal combos (1 dish + 1 drink) can a student choose?`
      : `A school canteen in ${island.display} offers ${mains} main dishes, ${drinks} drinks, and ${fruits} fruit cups. A lunch set includes 1 main dish, 1 drink, and 1 fruit cup. How many different lunch sets can be ordered?`;

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt,
    answerLines: 3,
    answer: `${total} lunch sets`,
    workingSteps:
      fruits === 1
        ? [`Multiply the number of choices at each step: ${mains} × ${drinks} = ${total}.`]
        : [
            `Multiply choices systematically: ${mains} mains × ${drinks} drinks × ${fruits} fruits = ${total} lunch sets.`,
          ],
    marks: 3,
  };
}

function buildRoundRobinMatches(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const teams = tier === 'support' ? rng.int(4, 5) : tier === 'core' ? rng.int(5, 7) : rng.int(7, 10);
  const matches = (teams * (teams - 1)) / 2;

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt: `${teams} primary school football teams gather in ${island.display} for an inter-atoll tournament. Every team plays every other team exactly once. Use an organized list or pattern to find the total number of matches played.`,
    answerLines: 3,
    answer: `${matches} matches`,
    workingSteps: [
      `Team 1 plays ${teams - 1} matches, Team 2 plays ${teams - 2} new matches, ..., down to 1 match.`,
      `Sum = ${Array.from({ length: teams - 1 }, (_, i) => teams - 1 - i).join(' + ')} = ${matches} matches.`,
      `Formula check: (${teams} × ${teams - 1}) ÷ 2 = ${matches}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                FAMILY 2: Working-Backwards Multi-Op Puzzles                */
/* -------------------------------------------------------------------------- */

function buildWorkingBackwards(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);

  let start: number;
  let ops: InvertibleOp[];
  let story: string;

  if (tier === 'support') {
    start = rng.int(5, 18);
    const mult = rng.int(2, 5);
    const add = rng.int(6, 20);
    ops = [
      { op: '*', operand: mult },
      { op: '+', operand: add },
    ];
    const end = applyForwardOps(start, ops);
    story = `${student} thinks of a secret whole number, multiplies it by ${mult}, and then adds ${add}. The final result is ${end}. Work backwards to find ${student}'s starting number.`;
  } else if (tier === 'core') {
    const div = rng.int(2, 4);
    const mult = rng.int(2, 4);
    // Ensure (start * mult + add) is divisible by div
    start = rng.int(6, 16);
    const prod = start * mult;
    const rem = prod % div;
    const add = (rem === 0 ? div : div - rem) + div * rng.int(1, 3);
    ops = [
      { op: '*', operand: mult },
      { op: '+', operand: add },
      { op: '/', operand: div },
    ];
    const end = applyForwardOps(start, ops);
    story = `${student} thinks of a number, multiplies it by ${mult}, adds ${add}, and divides the result by ${div} to get ${end}. Work backwards step by step to find the starting number, and check your answer forwards.`;
  } else {
    const div = rng.int(2, 4);
    const mult = rng.int(3, 5);
    start = rng.int(7, 18);
    const prod = start * mult;
    const rem = prod % div;
    const add = (rem === 0 ? div : div - rem) + div * rng.int(2, 4);
    const sub = rng.int(4, 12);
    ops = [
      { op: '*', operand: mult },
      { op: '+', operand: add },
      { op: '/', operand: div },
      { op: '-', operand: sub },
    ];
    const end = applyForwardOps(start, ops);
    story = `${student} starts with a secret number, multiplies it by ${mult}, adds ${add}, divides the total by ${div}, and finally subtracts ${sub} to end up with ${end}. Use inverse operations to find the original number.`;
  }

  const endVal = applyForwardOps(start, ops);
  const inverted = invertOps(endVal, ops);
  if (inverted !== start) {
    throw new Error(`Working-backwards puzzle failed invertibility check: ${inverted} !== ${start}`);
  }

  const inverseSteps: string[] = [];
  let curr = endVal;
  for (let i = ops.length - 1; i >= 0; i--) {
    const s = ops[i];
    if (s.op === '+') {
      inverseSteps.push(`Undo + ${s.operand}: ${curr} − ${s.operand} = ${curr - s.operand}.`);
      curr -= s.operand;
    } else if (s.op === '-') {
      inverseSteps.push(`Undo − ${s.operand}: ${curr} + ${s.operand} = ${curr + s.operand}.`);
      curr += s.operand;
    } else if (s.op === '*') {
      inverseSteps.push(`Undo × ${s.operand}: ${curr} ÷ ${s.operand} = ${curr / s.operand}.`);
      curr /= s.operand;
    } else {
      inverseSteps.push(`Undo ÷ ${s.operand}: ${curr} × ${s.operand} = ${curr * s.operand}.`);
      curr *= s.operand;
    }
  }

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt: story,
    answerLines: 3,
    answer: `${start}`,
    workingSteps: [...inverseSteps, `Forward check confirms starting with ${start} ends at ${endVal}.`],
    marks: tier === 'support' ? 2 : 3,
  };
}

/* -------------------------------------------------------------------------- */
/*          FAMILY 3: Multi-Clue Prime / Square / Triangular Riddles          */
/* -------------------------------------------------------------------------- */

function buildNumberRiddle(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const riddle = nextRiddle(state);
  const solutions = solveNumberRiddle(riddle.min, riddle.max, riddle.clues);
  if (solutions.length !== 1 || solutions[0] !== riddle.answer) {
    throw new Error(
      `Riddle ${riddle.id} does not have unique solution ${riddle.answer} (found: [${solutions.join(', ')}])`,
    );
  }

  const clueLines = riddle.clues.map((c, idx) => `• Clue ${idx + 1}: ${c.text}`).join('\n');

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt: `Solve this number riddle. I am a whole number between ${riddle.min} and ${riddle.max} (inclusive):\n${clueLines}\nFind the unique number that satisfies every clue and show how you eliminated other candidates.`,
    answerLines: 3,
    answer: `${riddle.answer}`,
    workingSteps: [
      `List all ${riddle.category} numbers between ${riddle.min} and ${riddle.max}.`,
      `Apply each remaining clue one by one to eliminate non-matching candidates.`,
      `Only ${riddle.answer} satisfies all ${riddle.clues.length} clues.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*            FAMILY 4: Pattern & Generalization Challenges (Visuals)         */
/* -------------------------------------------------------------------------- */

function buildDotArrayPattern(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const isTri = state.variantCounter % 2 === 1;
  state.variantCounter += 1;

  if (!isTri) {
    const terms = [1, 2, 3, 4];
    const targetN = tier === 'support' ? rng.int(6, 7) : tier === 'core' ? rng.int(8, 10) : rng.int(11, 15);
    const targetVal = squareNumber(targetN);

    return {
      id: `mps503-q${qNum}`,
      number: qNum,
      prompt: `Look at the sequence of square dot patterns below (Term 1 = 1, Term 2 = 4, Term 3 = 9, Term 4 = 16). (a) Describe the general rule to find the number of dots in Term n. (b) Use your rule to calculate the exact number of dots in Term ${targetN} without drawing it.`,
      visual: {
        type: 'dot-array',
        shape: 'square',
        terms,
        style: 'dots',
        hideLastLabel: tier !== 'support',
        alt: `Square dot patterns for terms 1, 2, 3, and 4 (totals 1, 4, 9, 16).`,
      },
      answerLines: 3,
      answer: `(a) Rule: n × n (n²); (b) Term ${targetN} = ${targetVal} dots`,
      workingSteps: [
        `Notice each Term n is an n × n square grid: 1×1=1, 2×2=4, 3×3=9, 4×4=16.`,
        `General rule: Term n = n × n.`,
        `Term ${targetN} = ${targetN} × ${targetN} = ${targetVal} dots.`,
      ],
      marks: 3,
    };
  }

  const terms = [1, 2, 3, 4];
  const targetN = tier === 'support' ? 6 : tier === 'core' ? rng.int(7, 9) : rng.int(10, 12);
  const targetVal = triangularNumber(targetN);

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt: `Study the triangular dot patterns below (Term 1 = 1, Term 2 = 3, Term 3 = 6, Term 4 = 10). (a) Describe how the pattern grows from one term to the next. (b) Find the number of dots in Term ${targetN} and show your systematic working.`,
    visual: {
      type: 'dot-array',
      shape: 'triangular',
      terms,
      style: 'dots',
      hideLastLabel: tier === 'challenge',
      alt: `Triangular dot patterns for terms 1, 2, 3, and 4 (totals 1, 3, 6, 10).`,
    },
    answerLines: 3,
    answer: `(a) Each step adds the next counting number (+2, +3, +4, ...), or rule n × (n + 1) ÷ 2; (b) Term ${targetN} = ${targetVal} dots`,
    workingSteps: [
      `Differences grow by 1 each time: 1 (+2)→ 3 (+3)→ 6 (+4)→ 10 (+5)→ 15 (+6)→ 21...`,
      `General rule: Term n = n × (n + 1) ÷ 2.`,
      `Term ${targetN} = ${targetN} × ${targetN + 1} ÷ 2 = ${targetVal} dots.`,
    ],
    marks: 3,
  };
}

function buildNumberLinePattern(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const start = rng.int(2, 6);
  const step = tier === 'support' ? rng.pick([3, 4, 5]) : rng.pick([4, 6, 7]);
  const termsShown = [0, 1, 2, 3].map((i) => start + i * step);
  const targetN = tier === 'support' ? 6 : tier === 'core' ? rng.int(8, 10) : rng.int(12, 15);
  const targetVal = start + (targetN - 1) * step;
  const maxLine = termsShown[3] + step;
  state.variantCounter += 1;

  return {
    id: `mps503-q${qNum}`,
    number: qNum,
    prompt: `The number line below shows the first four terms of a growing number pattern: ${termsShown.join(', ')}, ... (a) Write the constant jump rule between consecutive terms. (b) Predict the ${targetN}th term without listing every single jump, and explain your rule.`,
    visual: {
      type: 'number-line',
      min: 0,
      max: maxLine,
      step,
      markers: termsShown.map((val, idx) => ({
        value: val,
        label: `T${idx + 1}=${val}`,
      })),
      jumps: [0, 1, 2].map((i) => ({
        from: termsShown[i],
        to: termsShown[i + 1],
        label: `+${step}`,
      })),
      alt: `Number line showing pattern ${termsShown.join(', ')} with constant jumps of +${step}.`,
    },
    answerLines: 3,
    answer: `(a) Start at ${start} and add ${step} each time; (b) Term ${targetN} = ${targetVal}`,
    workingSteps: [
      `Each jump adds ${step}: ${termsShown[0]} → ${termsShown[1]} → ${termsShown[2]} → ${termsShown[3]}.`,
      `To reach Term ${targetN} from Term 1, make ${targetN - 1} jumps of +${step}.`,
      `Term ${targetN} = ${start} + (${targetN - 1} × ${step}) = ${start} + ${(targetN - 1) * step} = ${targetVal}.`,
    ],
    marks: 3,
  };
}

type QuestionBuilder = (
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS: readonly QuestionBuilder[] = [
  buildCombinatoricsCodes,
  buildWorkingBackwards,
  (q, _t, s) => buildNumberRiddle(q, s),
  buildDotArrayPattern,
  buildFerryRoutesOrMenu,
  buildNumberLinePattern,
  (q, _t, s) => buildNumberRiddle(q, s),
  buildWorkingBackwards,
  buildRoundRobinMatches,
  buildDotArrayPattern,
];

export const mps503Generator: GeneratorModule = {
  outcomeCode: 'MPS503',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const state = createGenerationState(config.tier, rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = BUILDERS[i % BUILDERS.length];
      let item = builder(i + 1, config.tier, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 10) {
        item = builder(i + 1, config.tier, state, rng);
        attempts += 1;
      }
      if (state.usedPrompts.has(item.prompt)) {
        item = {
          ...item,
          prompt: `Challenge ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use systematic lists, tables, diagrams, or working backwards to solve each non-routine puzzle. Check every clue carefully.',
      core:
        'Choose an efficient strategy (systematic listing, inverse operations, clue elimination, or pattern rules) and record clear working.',
      challenge:
        'Tackle each non-routine problem systematically, justify why your answer is unique or complete, and generalize patterns using a rule.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How does making an organized list or tree diagram prevent you from missing or double-counting possibilities?',
        'Why do you reverse both the order and the operations when working backwards?',
        'How can you be 100% certain that your answer to a multi-clue number riddle is the ONLY possible number?',
      ],
    };
  },
};
