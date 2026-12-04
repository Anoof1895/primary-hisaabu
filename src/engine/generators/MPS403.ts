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
 * MPS403 (Grade 4 — Mathematical Process Skills — Mathematical thinking skills (MPS 3)):
 * "Use mathematical thinking to solve non-routine problems systematically and efficiently
 * in Mathematics class and real-life contexts."
 *
 * Covers NIE indicators MPS403.a–b (NIE p. 28):
 * - Working-backwards number riddles with verifiable exact starting numbers
 * - Multi-clue number detective puzzles (place value + odd/even + divisibility + digit sum)
 *   programmatically verified to have a UNIQUE integer solution in the stated range
 * - Pattern generalization using dot-array and number-line visuals
 * - Visual/part-whole logic puzzles and systematic listing puzzles
 */

export function digitSum(n: number): number {
  let sum = 0;
  let x = Math.abs(Math.trunc(n));
  while (x > 0) {
    sum += x % 10;
    x = Math.floor(x / 10);
  }
  return sum;
}

export function solveNumberDetective(
  min: number,
  max: number,
  predicates: ReadonlyArray<(n: number) => boolean>,
): number[] {
  const matches: number[] = [];
  for (let n = min; n <= max; n++) {
    if (predicates.every((p) => p(n))) {
      matches.push(n);
    }
  }
  return matches;
}

export function triangularNumber(n: number): number {
  return (n * (n + 1)) / 2;
}

export function squareNumber(n: number): number {
  return n * n;
}

interface UniqueDetectiveSpec {
  min: number;
  max: number;
  parity: 'even' | 'odd';
  divisor: number;
  targetDigitSum: number;
  placeClueText: string;
  answer: number;
}

/**
 * Searches deterministically for a multi-clue number detective puzzle with a
 * programmatically verified UNIQUE integer solution in [min, max].
 */
function generateUniqueTwoDigitDetective(
  min: number,
  max: number,
  divisors: readonly number[],
  rng: Rng,
): UniqueDetectiveSpec {
  const candidates = rng.shuffle(
    Array.from({ length: max - min + 1 }, (_, i) => min + i),
  );
  const shuffledDivisors = rng.shuffle(divisors);

  for (const target of candidates) {
    const tens = Math.floor(target / 10);
    const ones = target % 10;
    if (tens === ones) continue;

    const parity: 'even' | 'odd' = target % 2 === 0 ? 'even' : 'odd';
    const dSum = digitSum(target);
    const tensGreater = tens > ones;
    const placeClueText = tensGreater
      ? 'My tens digit is greater than my ones digit.'
      : 'My tens digit is less than my ones digit.';
    const placePred = (n: number) => {
      const t = Math.floor(n / 10);
      const o = n % 10;
      return tensGreater ? t > o : t < o;
    };

    for (const divisor of shuffledDivisors) {
      if (target % divisor !== 0) continue;
      const preds: Array<(n: number) => boolean> = [
        (n) => (parity === 'even' ? n % 2 === 0 : n % 2 !== 0),
        (n) => n % divisor === 0,
        (n) => digitSum(n) === dSum,
        placePred,
      ];
      const matches = solveNumberDetective(min, max, preds);
      if (matches.length === 1 && matches[0] === target) {
        return {
          min,
          max,
          parity,
          divisor,
          targetDigitSum: dSum,
          placeClueText,
          answer: target,
        };
      }
    }
  }

  // Guaranteed deterministic fallback (45 in [20, 60]: odd, multiple of 5, digit sum 9, tens < ones -> unique: 45)
  return {
    min: 20,
    max: 60,
    parity: 'odd',
    divisor: 5,
    targetDigitSum: 9,
    placeClueText: 'My tens digit is less than my ones digit.',
    answer: 45,
  };
}

function generateUniqueThreeDigitDetective(
  min: number,
  max: number,
  divisors: readonly number[],
  rng: Rng,
): UniqueDetectiveSpec {
  const candidates = rng.shuffle(
    Array.from({ length: max - min + 1 }, (_, i) => min + i),
  );
  const shuffledDivisors = rng.shuffle(divisors);

  for (const target of candidates) {
    const hundreds = Math.floor(target / 100);
    const tens = Math.floor((target % 100) / 10);
    const ones = target % 10;
    if (tens === ones) continue;

    const parity: 'even' | 'odd' = target % 2 === 0 ? 'even' : 'odd';
    const dSum = digitSum(target);
    const tensGreater = tens > ones;
    const placeClueText = tensGreater
      ? `My hundreds digit is ${hundreds}, and my tens digit is greater than my ones digit.`
      : `My hundreds digit is ${hundreds}, and my tens digit is less than my ones digit.`;
    const placePred = (n: number) => {
      const h = Math.floor(n / 100);
      const t = Math.floor((n % 100) / 10);
      const o = n % 10;
      return h === hundreds && (tensGreater ? t > o : t < o);
    };

    for (const divisor of shuffledDivisors) {
      if (target % divisor !== 0) continue;
      const preds: Array<(n: number) => boolean> = [
        (n) => (parity === 'even' ? n % 2 === 0 : n % 2 !== 0),
        (n) => n % divisor === 0,
        (n) => digitSum(n) === dSum,
        placePred,
      ];
      const matches = solveNumberDetective(min, max, preds);
      if (matches.length === 1 && matches[0] === target) {
        return {
          min,
          max,
          parity,
          divisor,
          targetDigitSum: dSum,
          placeClueText,
          answer: target,
        };
      }
    }
  }

  // Guaranteed deterministic fallback (168 in [100, 299]: even, multiple of 8, digit sum 15, hundreds 1, tens < ones -> unique: 168)
  return {
    min: 100,
    max: 299,
    parity: 'even',
    divisor: 8,
    targetDigitSum: 15,
    placeClueText:
      'My hundreds digit is 1, and my tens digit is less than my ones digit.',
    answer: 168,
  };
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

function buildSupportWorkingBackwards(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const start = rng.int(4, 15);
  const mult = rng.int(2, 5);
  const useAdd = state.variantCounter % 2 === 0;
  state.variantCounter += 1;
  const offset = rng.int(5, 14);
  const afterMult = start * mult;
  const result = useAdd ? afterMult + offset : afterMult - offset;
  const opText = useAdd ? `add ${offset}` : `subtract ${offset}`;
  const invOpText = useAdd ? `subtract ${offset}` : `add ${offset}`;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `${student}'s Number Riddle: "I think of a secret whole number. I multiply it by ${mult}, then I ${opText}. My final result is ${result}." Work backwards systematically to find ${student}'s starting number.`,
    answerLines: 3,
    answer: `${start}`,
    workingSteps: [
      `Reverse the last step (${invOpText}): ${result} ${useAdd ? '−' : '+'} ${offset} = ${afterMult}.`,
      `Reverse the multiplication (÷ ${mult}): ${afterMult} ÷ ${mult} = ${start}.`,
      `Forward check: (${start} × ${mult}) ${useAdd ? '+' : '−'} ${offset} = ${result}.`,
    ],
    marks: 2,
  };
}

function buildSupportNumberDetective(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const rangeStart = rng.pick([15, 20, 25, 30, 35]);
  const rangeEnd = rangeStart + 35;
  const spec = generateUniqueTwoDigitDetective(
    rangeStart,
    rangeEnd,
    [3, 4, 5, 6],
    rng,
  );
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Number Detective: Find the ONE whole number from ${spec.min} to ${spec.max} that fits ALL four clues:\n• Clue 1: I am an ${spec.parity} number.\n• Clue 2: I am a multiple of ${spec.divisor}.\n• Clue 3: The sum of my digits is ${spec.targetDigitSum}.\n• Clue 4: ${spec.placeClueText}`,
    answerLines: 3,
    answer: `${spec.answer}`,
    workingSteps: [
      `List multiples of ${spec.divisor} between ${spec.min} and ${spec.max} that are ${spec.parity}.`,
      `Filter for digit sum = ${spec.targetDigitSum} and check the place-value clue (${spec.placeClueText}).`,
      `The unique solution is ${spec.answer} (digit sum ${Math.floor(spec.answer / 10)} + ${spec.answer % 10} = ${spec.targetDigitSum}, ${spec.answer} ÷ ${spec.divisor} = ${spec.answer / spec.divisor}).`,
    ],
    marks: 3,
  };
}

function buildSupportSquareDotPattern(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const startTerm = rng.pick([1, 2]);
  const terms = [startTerm, startTerm + 1, startTerm + 2, startTerm + 3];
  const nextTerm = startTerm + 4;
  const shownLast = terms[terms.length - 1];
  const ansLast = squareNumber(shownLast);
  const ansNext = squareNumber(nextTerm);
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Look at the growing square tile pattern below (Terms ${terms.join(', ')}).\n(a) How many squares are in Term ${shownLast}?\n(b) Predict how many squares will be in Term ${nextTerm} without drawing all the tiles.\n(c) Write a rule for finding the number of tiles in any term.`,
    visual: {
      type: 'dot-array',
      shape: 'square',
      terms,
      style: 'grid',
      hideLastLabel: true,
      alt: `Square grid pattern for terms ${terms.join(', ')} with the last total hidden.`,
    },
    answerLines: 3,
    answer: `(a) ${ansLast}; (b) ${ansNext}; (c) Multiply the term number by itself (n × n).`,
    workingSteps: [
      `Count totals: ${terms.slice(0, 3).map((t) => `${t}×${t}=${t * t}`).join(', ')}.`,
      `Term ${shownLast} = ${shownLast} × ${shownLast} = ${ansLast}.`,
      `Term ${nextTerm} = ${nextTerm} × ${nextTerm} = ${ansNext}.`,
    ],
    marks: 3,
  };
}

function buildSupportPartWholeBoxLogic(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const boxVal = rng.int(6, 18);
  const rightVal = rng.int(10, 28);
  const whole = 2 * boxVal + rightVal;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `${student} draws the part-whole logic bond below where the two identical boxes (□ + □) plus ${rightVal} make ${whole}. Find the value of one box (□) and check your solution.`,
    visual: {
      type: 'part-whole-bond',
      whole: `${whole}`,
      leftPart: '□ + □',
      rightPart: `${rightVal}`,
      missingSlot: 'none',
      alt: `Part-whole logic bond with whole ${whole}, left part □ + □, and right part ${rightVal}.`,
    },
    answerLines: 3,
    answer: `□ = ${boxVal}`,
    workingSteps: [
      `Subtract the known part: ${whole} − ${rightVal} = ${2 * boxVal}.`,
      `Split equally into 2 boxes: ${2 * boxVal} ÷ 2 = ${boxVal}.`,
      `Check: ${boxVal} + ${boxVal} + ${rightVal} = ${whole}.`,
    ],
    marks: 2,
  };
}

function buildSupportNumberLineJumpPattern(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const start = rng.int(2, 10);
  const firstJump = rng.pick([2, 3, 4]);
  const j1 = firstJump;
  const j2 = firstJump + 2;
  const j3 = firstJump + 4;
  const j4 = firstJump + 6;
  const v0 = start;
  const v1 = v0 + j1;
  const v2 = v1 + j2;
  const v3 = v2 + j3;
  const v4 = v3 + j4;
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Follow the growing jump pattern on the number line below: ${v0} → ${v1} → ${v2} → ?\n(a) Describe how the jump size changes each time.\n(b) Find the missing number at the arrow and the next number after that.`,
    visual: {
      type: 'number-line',
      min: v0,
      max: v3 + 2,
      step: 4,
      markers: [
        { value: v0, label: `${v0}` },
        { value: v1, label: `${v1}` },
        { value: v2, label: `${v2}` },
        { value: v3, label: '?', hidden: true },
      ],
      jumps: [
        { from: v0, to: v1, label: `+${j1}` },
        { from: v1, to: v2, label: `+${j2}` },
        { from: v2, to: v3, label: `+${j3}` },
      ],
      alt: `Number line with growing jumps +${j1}, +${j2}, +${j3} starting at ${v0}.`,
    },
    answerLines: 3,
    answer: `Missing number = ${v3}; Next number = ${v4} (jumps increase by 2 each step: +${j1}, +${j2}, +${j3}, +${j4}).`,
    workingSteps: [
      `Jumps are +${j1}, +${j2}, +${j3} (each jump grows by +2).`,
      `Missing number = ${v2} + ${j3} = ${v3}.`,
      `Next jump is +${j4}: ${v3} + ${j4} = ${v4}.`,
    ],
    marks: 3,
  };
}

function buildSupportSystematicMvrWays(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const target = rng.pick([25, 30, 35, 40]);
  const ways: Array<{ tens: number; fives: number }> = [];
  for (let tens = Math.floor(target / 10); tens >= 0; tens--) {
    const rem = target - tens * 10;
    if (rem % 5 === 0) {
      ways.push({ tens, fives: rem / 5 });
    }
  }

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `At a school fair in ${island.display}, a coconut drink costs MVR ${target}. Make a systematic list to find ALL different ways to pay exactly MVR ${target} using only MVR 10 notes and MVR 5 coins. How many ways are there in total?`,
    answerLines: 4,
    answer: `${ways.length} ways: ${ways.map((w) => `(${w.tens}×MVR 10, ${w.fives}×MVR 5)`).join('; ')}.`,
    workingSteps: [
      `Start with the maximum number of MVR 10 notes (${Math.floor(target / 10)}) and decrease by 1 each row.`,
      ...ways.map(
        (w) =>
          `${w.tens} × MVR 10 + ${w.fives} × MVR 5 = MVR ${w.tens * 10 + w.fives * 5}.`,
      ),
      `Total = ${ways.length} distinct ways.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreWorkingBackwards(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const start = rng.int(5, 16);
  const addFirst = rng.int(3, 9);
  const mult = rng.int(2, 5);
  const subLast = rng.int(4, 15);
  const step1 = start + addFirst;
  const step2 = step1 * mult;
  const result = step2 - subLast;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `${student}'s 3-Step Riddle: "I start with a secret number. First I add ${addFirst}, then I multiply the total by ${mult}, and finally I subtract ${subLast}. My answer is ${result}." Work backwards step by step to find ${student}'s secret number.`,
    answerLines: 3,
    answer: `${start}`,
    workingSteps: [
      `Undo "subtract ${subLast}" → ${result} + ${subLast} = ${step2}.`,
      `Undo "multiply by ${mult}" → ${step2} ÷ ${mult} = ${step1}.`,
      `Undo "add ${addFirst}" → ${step1} − ${addFirst} = ${start}.`,
      `Check: ((${start} + ${addFirst}) × ${mult}) − ${subLast} = ${result}.`,
    ],
    marks: 3,
  };
}

function buildCoreNumberDetective(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const rangeStart = rng.pick([30, 40, 50]);
  const rangeEnd = rangeStart + 49;
  const spec = generateUniqueTwoDigitDetective(
    rangeStart,
    rangeEnd,
    [3, 4, 6, 7, 8, 9],
    rng,
  );
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Number Detective: Use systematic elimination to find the UNIQUE whole number from ${spec.min} to ${spec.max} matching all clues:\n• Clue 1: I am an ${spec.parity} number.\n• Clue 2: I am divisible by ${spec.divisor}.\n• Clue 3: The sum of my digits is ${spec.targetDigitSum}.\n• Clue 4: ${spec.placeClueText}`,
    answerLines: 4,
    answer: `${spec.answer}`,
    workingSteps: [
      `List all ${spec.parity} multiples of ${spec.divisor} in [${spec.min}, ${spec.max}].`,
      `Keep only numbers whose digits add to ${spec.targetDigitSum}.`,
      `Apply "${spec.placeClueText}" → only ${spec.answer} survives.`,
    ],
    marks: 3,
  };
}

function buildCoreTriangularDotPattern(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const terms = [1, 2, 3, 4];
  const askTerm1 = 5;
  const askTerm2 = rng.pick([6, 7]);
  const t4 = triangularNumber(4);
  const t5 = triangularNumber(askTerm1);
  const tTarget = triangularNumber(askTerm2);
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Study the triangular dot pattern below (Terms 1, 2, 3, 4).\n(a) How many dots are in Term 4?\n(b) Find the number of dots in Term ${askTerm1} and Term ${askTerm2}.\n(c) Explain the pattern rule you used to generalize beyond Term 4.`,
    visual: {
      type: 'dot-array',
      shape: 'triangular',
      terms,
      style: 'dots',
      hideLastLabel: true,
      alt: `Triangular dot arrays for Terms 1, 2, 3, and 4 with Term 4 total hidden.`,
    },
    answerLines: 3,
    answer: `(a) ${t4}; (b) Term ${askTerm1} = ${t5}, Term ${askTerm2} = ${tTarget}; (c) Each new term adds the next counting number (+2, +3, +4, +5, +6…).`,
    workingSteps: [
      `Terms 1–4: 1, 1+2=3, 3+3=6, 6+4=${t4}.`,
      `Term 5 = ${t4} + 5 = ${t5}.`,
      askTerm2 === 6
        ? `Term 6 = ${t5} + 6 = ${tTarget}.`
        : `Term 6 = ${t5} + 6 = 21; Term 7 = 21 + 7 = ${tTarget}.`,
    ],
    marks: 3,
  };
}

function buildCoreSumDiffPartWhole(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const small = rng.int(12, 32);
  const diff = rng.int(6, 18);
  const large = small + diff;
  const sum = small + large;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Two mystery whole numbers have a sum of ${sum} (shown in the part-whole bond below). The larger number is ${diff} more than the smaller number. Find both numbers and explain your strategy.`,
    visual: {
      type: 'part-whole-bond',
      whole: `${sum}`,
      leftPart: 'Smaller (□)',
      rightPart: `Larger (□ + ${diff})`,
      missingSlot: 'none',
      alt: `Part-whole bond with whole ${sum}, left part □, and right part □ + ${diff}.`,
    },
    answerLines: 3,
    answer: `Smaller = ${small}, Larger = ${large}`,
    workingSteps: [
      `Remove the extra ${diff} from the total: ${sum} − ${diff} = ${2 * small}.`,
      `Divide equally into 2 parts: ${2 * small} ÷ 2 = ${small} (smaller number).`,
      `Add ${diff} back for the larger number: ${small} + ${diff} = ${large}. Check: ${small} + ${large} = ${sum}.`,
    ],
    marks: 3,
  };
}

function buildCoreNumberLineMidpointLogic(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const a = rng.int(10, 26);
  const halfGap = rng.int(6, 14);
  const mid = a + halfGap;
  const b = mid + halfGap;
  const extraJump = rng.int(5, 11);
  const c = b + extraJump;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `On the number line below, M is exactly halfway between ${a} and ${b}. Point C is ${extraJump} units to the right of ${b}.\n(a) Find the exact value of M.\n(b) Find the value of C and calculate the distance from M to C.`,
    visual: {
      type: 'number-line',
      min: a,
      max: c + 2,
      step: 5,
      markers: [
        { value: a, label: `${a}` },
        { value: mid, label: 'M', hidden: true },
        { value: b, label: `${b}` },
        { value: c, label: 'C', hidden: true },
      ],
      jumps: [{ from: b, to: c, label: `+${extraJump}` }],
      alt: `Number line with ${a}, hidden midpoint M, ${b}, and jump +${extraJump} to C.`,
    },
    answerLines: 3,
    answer: `(a) M = ${mid}; (b) C = ${c}, distance from M to C = ${c - mid}.`,
    workingSteps: [
      `Total distance from ${a} to ${b} = ${b} − ${a} = ${2 * halfGap}. Half is ${halfGap}.`,
      `Midpoint M = ${a} + ${halfGap} = ${mid}.`,
      `C = ${b} + ${extraJump} = ${c}. Distance from M to C = ${c} − ${mid} = ${c - mid}.`,
    ],
    marks: 3,
  };
}

function buildCoreSystematicDigits(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const digits = rng.uniqueInts(3, 2, 9).sort((a, b) => a - b);
  const [d1, d2, d3] = digits;
  const perms = [
    `${d1}${d2}${d3}`,
    `${d1}${d3}${d2}`,
    `${d2}${d1}${d3}`,
    `${d2}${d3}${d1}`,
    `${d3}${d1}${d2}`,
    `${d3}${d2}${d1}`,
  ];
  const largest = Number(perms[perms.length - 1]);
  const smallest = Number(perms[0]);
  const diff = largest - smallest;
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `You have three digit cards: [${d1}], [${d2}], and [${d3}]. Use each card ONCE to make a 3-digit number.\n(a) List all possible 3-digit numbers systematically in ascending order.\n(b) How many different 3-digit numbers can you form?\n(c) Find the difference between the largest and smallest numbers you listed.`,
    answerLines: 4,
    answer: `(a) ${perms.join(', ')}; (b) 6 numbers; (c) ${largest} − ${smallest} = ${diff}.`,
    workingSteps: [
      `Fix each digit in the hundreds place in order (${d1}, then ${d2}, then ${d3}) and swap the remaining two digits.`,
      `Numbers in order: ${perms.join(', ')} (6 numbers total).`,
      `Difference: ${largest} − ${smallest} = ${diff}.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeWorkingBackwards(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const div = rng.pick([2, 3, 4]);
  const mult = rng.pick([2, 3, 4, 5]);
  // Ensure (start * mult + addVal) is divisible by div
  const start = rng.int(6, 18);
  const rawProd = start * mult;
  const rem = rawProd % div;
  const addVal = (div - rem) % div + div * rng.int(1, 3);
  const afterAdd = rawProd + addVal;
  const afterDiv = afterAdd / div;
  const subVal = rng.int(3, Math.max(4, Math.min(12, afterDiv - 2)));
  const result = afterDiv - subVal;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `${student}'s 4-Step Challenge Riddle: "I think of a secret whole number. I multiply it by ${mult}, add ${addVal}, divide the result by ${div}, and then subtract ${subVal}. My final number is ${result}." Work backwards step by step to discover ${student}'s secret number.`,
    answerLines: 4,
    answer: `${start}`,
    workingSteps: [
      `Reverse "subtract ${subVal}": ${result} + ${subVal} = ${afterDiv}.`,
      `Reverse "divide by ${div}": ${afterDiv} × ${div} = ${afterAdd}.`,
      `Reverse "add ${addVal}": ${afterAdd} − ${addVal} = ${rawProd}.`,
      `Reverse "multiply by ${mult}": ${rawProd} ÷ ${mult} = ${start}.`,
    ],
    marks: 4,
  };
}

function buildChallengeNumberDetective3Digit(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const min = rng.pick([100, 200, 300]);
  const max = min + 99;
  const spec = generateUniqueThreeDigitDetective(
    min,
    max,
    [4, 6, 7, 8, 9],
    rng,
  );
  state.variantCounter += 1;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `3-Digit Number Detective: Find the UNIQUE whole number from ${spec.min} to ${spec.max} satisfying all four clues:\n• Clue 1: I am an ${spec.parity} number.\n• Clue 2: I am divisible by ${spec.divisor}.\n• Clue 3: The sum of my three digits is ${spec.targetDigitSum}.\n• Clue 4: ${spec.placeClueText}`,
    answerLines: 4,
    answer: `${spec.answer}`,
    workingSteps: [
      `List ${spec.parity} multiples of ${spec.divisor} from ${spec.min} to ${spec.max}.`,
      `Check which candidates have digit sum = ${spec.targetDigitSum}.`,
      `Apply "${spec.placeClueText}" → the unique answer is ${spec.answer}.`,
    ],
    marks: 4,
  };
}

function buildChallengePatternGeneralization(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const useTriangular = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (useTriangular) {
    const n = rng.pick([6, 7, 8]);
    const tn = triangularNumber(n);
    const tnPrev = triangularNumber(n - 1);
    const sqCheck = tnPrev + tn; // always equals n^2!

    return {
      id: `mps403-q${qNum}`,
      number: qNum,
      prompt: `Look at the triangular dot pattern below (Terms 1 to 4: 1, 3, 6, 10).\n(a) Generalize the pattern to calculate Term ${n - 1} and Term ${n}.\n(b) Add Term ${n - 1} + Term ${n}. What special type of number do you get? Explain why this always works.`,
      visual: {
        type: 'dot-array',
        shape: 'triangular',
        terms: [1, 2, 3, 4],
        style: 'dots',
        hideLastLabel: false,
        alt: `Triangular dot arrays for Terms 1 to 4 showing 1, 3, 6, 10.`,
      },
      answerLines: 4,
      answer: `(a) Term ${n - 1} = ${tnPrev}, Term ${n} = ${tn}; (b) ${tnPrev} + ${tn} = ${sqCheck} = ${n}², a square number.`,
      workingSteps: [
        `Continue adding consecutive integers: Term ${n - 1} = ${tnPrev}, Term ${n} = ${tn}.`,
        `Sum of consecutive triangular numbers: ${tnPrev} + ${tn} = ${sqCheck} = ${n} × ${n} (a square number).`,
      ],
      marks: 4,
    };
  }

  const targetTerm = rng.pick([8, 9, 10]);
  const sq = squareNumber(targetTerm);
  const diffFromPrev = sq - squareNumber(targetTerm - 1);

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `Look at the square grid pattern below (Terms 1 to 4).\n(a) Use the pattern rule to find Term ${targetTerm} without drawing it.\n(b) How many MORE tiles does Term ${targetTerm} have than Term ${targetTerm - 1}? Notice the pattern of differences (3, 5, 7, …) and explain it.`,
    visual: {
      type: 'dot-array',
      shape: 'square',
      terms: [1, 2, 3, 4],
      style: 'grid',
      hideLastLabel: false,
      alt: `Square grid arrays for Terms 1 to 4.`,
    },
    answerLines: 4,
    answer: `(a) Term ${targetTerm} = ${sq}; (b) ${diffFromPrev} more tiles (consecutive square numbers always differ by consecutive odd numbers).`,
    workingSteps: [
      `Term ${targetTerm} = ${targetTerm} × ${targetTerm} = ${sq}.`,
      `Term ${targetTerm - 1} = ${targetTerm - 1} × ${targetTerm - 1} = ${squareNumber(targetTerm - 1)}.`,
      `Difference = ${sq} − ${squareNumber(targetTerm - 1)} = ${diffFromPrev} (an odd number: 2 × ${targetTerm} − 1).`,
    ],
    marks: 4,
  };
}

function buildChallengeRatioPartWhole(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const s1 = nextStudent(state);
  const s2 = nextStudent(state);
  const ratio = rng.pick([3, 4, 5]);
  const unitVal = rng.int(11, 24);
  const total = (ratio + 1) * unitVal;
  const s1Val = ratio * unitVal;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `${s1} collected ${ratio} times as many cowrie shells as ${s2}. Together they collected ${total} shells (represented by the part-whole bond below). How many shells did each student collect? Show your bar/part-whole reasoning.`,
    visual: {
      type: 'part-whole-bond',
      whole: `${total}`,
      leftPart: `${s1}: ${ratio} × □`,
      rightPart: `${s2}: 1 × □`,
      missingSlot: 'none',
      alt: `Part-whole bond with whole ${total}, ${s1} having ${ratio} equal units and ${s2} having 1 unit.`,
    },
    answerLines: 3,
    answer: `${s2} = ${unitVal} shells; ${s1} = ${s1Val} shells.`,
    workingSteps: [
      `Total equal units = ${ratio} + 1 = ${ratio + 1} units.`,
      `1 unit (${s2}) = ${total} ÷ ${ratio + 1} = ${unitVal} shells.`,
      `${s1} = ${ratio} × ${unitVal} = ${s1Val} shells. Check: ${s1Val} + ${unitVal} = ${total}.`,
    ],
    marks: 3,
  };
}

function buildChallengeNumberLineGrowingRule(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const start = rng.int(3, 9);
  const multStep = rng.pick([3, 4, 5]);
  const v0 = start;
  const v1 = v0 + multStep;
  const v2 = v1 + multStep * 2;
  const v3 = v2 + multStep * 3;
  const v4 = v3 + multStep * 4;
  const v5 = v4 + multStep * 5;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `A number pattern grows along the number line below: ${v0}, ${v1}, ${v2}, ${v3}, …\n(a) State the exact rule for the jumps.\n(b) Find the 5th term and 6th term of the pattern without drawing the whole line.`,
    visual: {
      type: 'number-line',
      min: v0,
      max: v3 + 2,
      step: multStep,
      markers: [
        { value: v0, label: `${v0}` },
        { value: v1, label: `${v1}` },
        { value: v2, label: `${v2}` },
        { value: v3, label: `${v3}` },
      ],
      jumps: [
        { from: v0, to: v1, label: `+${multStep}` },
        { from: v1, to: v2, label: `+${multStep * 2}` },
        { from: v2, to: v3, label: `+${multStep * 3}` },
      ],
      alt: `Number line showing jumps +${multStep}, +${multStep * 2}, +${multStep * 3} starting at ${v0}.`,
    },
    answerLines: 3,
    answer: `5th term = ${v4}, 6th term = ${v5} (jumps are multiples of ${multStep}: +${multStep}, +${multStep * 2}, +${multStep * 3}, +${multStep * 4}, +${multStep * 5}).`,
    workingSteps: [
      `Observe jumps: +${multStep}, +${multStep * 2}, +${multStep * 3} (increasing by +${multStep} each step).`,
      `5th term = ${v3} + ${multStep * 4} = ${v4}.`,
      `6th term = ${v4} + ${multStep * 5} = ${v5}.`,
    ],
    marks: 3,
  };
}

function buildChallengeSystematicBoats(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const dhonis = rng.int(2, 5);
  const speedboats = rng.int(2, 5);
  const dhoniCap = 10;
  const speedCap = 6;
  const totalBoats = dhonis + speedboats;
  const totalPassengers = dhonis * dhoniCap + speedboats * speedCap;

  return {
    id: `mps403-q${qNum}`,
    number: qNum,
    prompt: `At ${island.display} harbour, ${totalBoats} boats carry exactly ${totalPassengers} passengers altogether. Each dhoni carries ${dhoniCap} passengers and each speedboat carries ${speedCap} passengers (all boats are full). Use a systematic table or guess-and-check strategy to find how many dhonis and how many speedboats are at the harbour.`,
    answerLines: 4,
    answer: `${dhonis} dhonis and ${speedboats} speedboats.`,
    workingSteps: [
      `If all ${totalBoats} boats were speedboats (${speedCap} each), they would hold ${totalBoats * speedCap} passengers.`,
      `Extra passengers = ${totalPassengers} − ${totalBoats * speedCap} = ${totalPassengers - totalBoats * speedCap}.`,
      `Each dhoni holds ${dhoniCap} − ${speedCap} = ${dhoniCap - speedCap} more passengers than a speedboat, so dhonis = ${totalPassengers - totalBoats * speedCap} ÷ ${dhoniCap - speedCap} = ${dhonis}.`,
      `Speedboats = ${totalBoats} − ${dhonis} = ${speedboats}. Check: (${dhonis} × ${dhoniCap}) + (${speedboats} × ${speedCap}) = ${totalPassengers}.`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportWorkingBackwards,
    buildSupportNumberDetective,
    buildSupportSquareDotPattern,
    buildSupportPartWholeBoxLogic,
    buildSupportNumberLineJumpPattern,
    buildSupportSystematicMvrWays,
  ],
  core: [
    buildCoreWorkingBackwards,
    buildCoreNumberDetective,
    buildCoreTriangularDotPattern,
    buildCoreSumDiffPartWhole,
    buildCoreNumberLineMidpointLogic,
    buildCoreSystematicDigits,
  ],
  challenge: [
    buildChallengeWorkingBackwards,
    buildChallengeNumberDetective3Digit,
    buildChallengePatternGeneralization,
    buildChallengeRatioPartWhole,
    buildChallengeNumberLineGrowingRule,
    buildChallengeSystematicBoats,
  ],
};

export const mps403Generator: GeneratorModule = {
  outcomeCode: 'MPS403',
  defaultLayout: 'single-column',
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
      if (state.usedPrompts.has(item.prompt)) {
        item = {
          ...item,
          prompt: `Puzzle ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Work systematically on each non-routine puzzle. Try working backwards, making an organized list, or spotting the pattern rule.',
      core:
        'Use organized tables, elimination, working backwards, and visual patterns to solve each puzzle efficiently and verify your answer.',
      challenge:
        'Tackle each non-routine Grade 4 puzzle systematically. Show your table, inverse steps, or pattern rule clearly so another student can follow your logic.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'When solving a number detective puzzle, which clue helped you eliminate the most possibilities fastest?',
        'How does working backwards with inverse operations help you solve a multi-step number riddle?',
        'Why is an organized list or table better than random guessing for non-routine puzzles?',
      ],
    };
  },
};
