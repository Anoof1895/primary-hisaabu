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
 * MPS501 (Grade 5, NIE p. 43 — Reasoning, Communication & Connection):
 * "Recognise and use connections among mathematical procedures and mathematical
 * concepts, between mathematical concepts and other disciplines and provide
 * valid reasons by communicating mathematical thoughts using relevant vocabulary
 * and tools."
 *
 * Question families:
 * 1. "Always, Sometimes, or Never true?" statements with counterexamples/justifications
 *    (primes, quadrilaterals, fractions, decimals, multiples/factors).
 * 2. Comparing two Grade 5 solution methods (area model vs standard algorithm,
 *    fraction vs decimal conversion, compensation vs column method) and justifying.
 * 3. Spotting subtle errors in order-of-operations (BODMAS) or HCF/LCM reasoning
 *    (reusing `venn-diagram` where helpful).
 */

export type TruthVerdict = 'Always' | 'Sometimes' | 'Never';

export interface AlwaysSometimesNeverItem {
  id: string;
  topic: 'primes' | 'quadrilaterals' | 'fractions' | 'decimals' | 'multiples';
  tier: DifficultyTier;
  statement: string;
  verdict: TruthVerdict;
  justification: string;
  counterexample?: string;
}

export function isPrimeNumber(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
}

export function primeFactorization(n: number): number[] {
  const factors: number[] = [];
  let rem = n;
  let d = 2;
  while (d * d <= rem) {
    while (rem % d === 0) {
      factors.push(d);
      rem /= d;
    }
    d += 1;
  }
  if (rem > 1) factors.push(rem);
  return factors;
}

export function buildPrimeVennSplit(a: number, b: number): {
  leftOnly: number[];
  intersection: number[];
  rightOnly: number[];
} {
  const fa = primeFactorization(a);
  const fb = [...primeFactorization(b)];
  const leftOnly: number[] = [];
  const intersection: number[] = [];

  for (const p of fa) {
    const idx = fb.indexOf(p);
    if (idx !== -1) {
      intersection.push(p);
      fb.splice(idx, 1);
    } else {
      leftOnly.push(p);
    }
  }
  return { leftOnly, intersection, rightOnly: fb };
}

/**
 * Evaluates a Grade 5 arithmetic expression containing +, -, ×, ÷ and parentheses
 * strictly following BODMAS/BIDMAS order of operations.
 */
export function evaluateBodmas(expression: string): number {
  const normalized = expression
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  const tokens: string[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i += 1;
    } else if (/\d/.test(ch)) {
      let num = ch;
      i += 1;
      while (i < normalized.length && /[\d.]/.test(normalized[i])) {
        num += normalized[i];
        i += 1;
      }
      tokens.push(num);
    } else {
      throw new Error(`Unexpected token "${ch}" in expression "${expression}"`);
    }
  }

  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      val = op === '*' ? val * right : val / right;
    }
    return val;
  }

  function parseFactor(): number {
    const tok = tokens[pos];
    if (tok === '(') {
      pos += 1;
      const val = parseExpression();
      if (tokens[pos] !== ')') {
        throw new Error(`Missing closing parenthesis in "${expression}"`);
      }
      pos += 1;
      return val;
    }
    pos += 1;
    const parsed = Number(tok);
    if (Number.isNaN(parsed)) {
      throw new Error(`Invalid number "${tok}" in "${expression}"`);
    }
    return parsed;
  }

  const result = parseExpression();
  if (pos !== tokens.length) {
    throw new Error(`Unconsumed token "${tokens[pos]}" in "${expression}"`);
  }
  return result;
}

export const ASN_BANK: readonly AlwaysSometimesNeverItem[] = [
  // Support tier
  {
    id: 'asn-s1',
    topic: 'primes',
    tier: 'support',
    statement: 'All prime numbers are odd.',
    verdict: 'Sometimes',
    justification:
      'Almost all prime numbers are odd, except 2, which is an even prime number.',
    counterexample: '2 is prime and even.',
  },
  {
    id: 'asn-s2',
    topic: 'quadrilaterals',
    tier: 'support',
    statement: 'A square is a rectangle.',
    verdict: 'Always',
    justification:
      'Every square has 4 right angles and opposite sides equal and parallel, which satisfies every property of a rectangle.',
  },
  {
    id: 'asn-s3',
    topic: 'quadrilaterals',
    tier: 'support',
    statement: 'A rectangle is a square.',
    verdict: 'Sometimes',
    justification:
      'A rectangle is only a square when all four of its sides have the exact same length.',
    counterexample: 'A 6 cm by 4 cm rectangle is not a square.',
  },
  {
    id: 'asn-s4',
    topic: 'multiples',
    tier: 'support',
    statement: 'A multiple of 10 is also a multiple of 5.',
    verdict: 'Always',
    justification:
      'Since 10 = 2 × 5, every multiple of 10 ends in 0 and is divisible by 5.',
  },
  {
    id: 'asn-s5',
    topic: 'decimals',
    tier: 'support',
    statement: 'Adding a zero to the right end of a decimal number changes its value.',
    verdict: 'Never',
    justification:
      'Trailing zeros after the decimal point do not change the place value of any digit (for example, 3.5 = 3.50).',
    counterexample: '3.5 and 3.50 represent the exact same value.',
  },
  {
    id: 'asn-s6',
    topic: 'multiples',
    tier: 'support',
    statement: 'A multiple of 5 ends in the digit 0.',
    verdict: 'Sometimes',
    justification:
      'Multiples of 5 end in either 0 or 5, so half of them end in 5 rather than 0.',
    counterexample: '15 is a multiple of 5, but it ends in 5.',
  },

  // Core tier
  {
    id: 'asn-c1',
    topic: 'primes',
    tier: 'core',
    statement: 'An even number greater than 2 is a prime number.',
    verdict: 'Never',
    justification:
      'Every even number greater than 2 is divisible by 1, 2, and itself, so it has at least 3 factors and is composite.',
    counterexample: '4, 6, 8, 10 are all divisible by 2.',
  },
  {
    id: 'asn-c2',
    topic: 'quadrilaterals',
    tier: 'core',
    statement: 'A rhombus has four equal sides.',
    verdict: 'Always',
    justification:
      'By definition, a rhombus is a quadrilateral with all four sides equal in length.',
  },
  {
    id: 'asn-c3',
    topic: 'decimals',
    tier: 'core',
    statement: 'A decimal with more digits after the decimal point is larger than one with fewer digits.',
    verdict: 'Sometimes',
    justification:
      'Value depends on place value from left to right, not the count of digits.',
    counterexample: '0.19 < 0.2 (false), whereas 0.45 > 0.4 (true).',
  },
  {
    id: 'asn-c4',
    topic: 'fractions',
    tier: 'core',
    statement: 'A fraction with a larger denominator is smaller than a fraction with a smaller denominator.',
    verdict: 'Sometimes',
    justification:
      'This is true when both fractions have the same numerator, but false when the numerators differ.',
    counterexample: '1/8 < 1/4 (true), but 7/8 > 1/2 (false).',
  },
  {
    id: 'asn-c5',
    topic: 'multiples',
    tier: 'core',
    statement: 'A multiple of 6 is also a multiple of 3.',
    verdict: 'Always',
    justification:
      'Because 6 = 2 × 3, every multiple of 6 can be written as 6k = 3 × (2k), so it is always divisible by 3.',
  },
  {
    id: 'asn-c6',
    topic: 'multiples',
    tier: 'core',
    statement: 'A multiple of 3 is also a multiple of 6.',
    verdict: 'Sometimes',
    justification:
      'Only even multiples of 3 (such as 6, 12, 18) are multiples of 6; odd multiples of 3 are not.',
    counterexample: '9 is a multiple of 3, but 9 is not a multiple of 6.',
  },

  // Challenge tier
  {
    id: 'asn-h1',
    topic: 'primes',
    tier: 'challenge',
    statement: 'The sum of two prime numbers that are both greater than 2 is odd.',
    verdict: 'Never',
    justification:
      'Every prime number greater than 2 is odd, and the sum of two odd numbers is always even.',
    counterexample: '3 + 5 = 8 (even); 7 + 11 = 18 (even).',
  },
  {
    id: 'asn-h2',
    topic: 'primes',
    tier: 'challenge',
    statement: 'The product of two prime numbers is a prime number.',
    verdict: 'Never',
    justification:
      'If p and q are prime, their product p × q is divisible by 1, p, q, and p × q, so it always has more than 2 factors.',
    counterexample: '2 × 3 = 6, which has factors 1, 2, 3, and 6.',
  },
  {
    id: 'asn-h3',
    topic: 'quadrilaterals',
    tier: 'challenge',
    statement: 'A quadrilateral has three acute angles and one right angle.',
    verdict: 'Never',
    justification:
      'Each acute angle is less than 90°, so three acute angles plus one 90° angle sum to less than 360°, which is impossible for a quadrilateral.',
  },
  {
    id: 'asn-h4',
    topic: 'multiples',
    tier: 'challenge',
    statement: 'The HCF of two positive whole numbers is greater than the smaller number.',
    verdict: 'Never',
    justification:
      'A factor of a positive whole number can never exceed that number, so any common factor (including the HCF) is less than or equal to the smaller number.',
    counterexample: 'HCF(12, 18) = 6 ≤ 12.',
  },
  {
    id: 'asn-h5',
    topic: 'multiples',
    tier: 'challenge',
    statement: 'A common multiple of 4 and 6 is also a multiple of 12.',
    verdict: 'Always',
    justification:
      'Since LCM(4, 6) = 12, every common multiple of 4 and 6 is a multiple of their lowest common multiple 12.',
  },
  {
    id: 'asn-h6',
    topic: 'fractions',
    tier: 'challenge',
    statement: 'Multiplying a positive whole number by a proper fraction gives a result smaller than the original whole number.',
    verdict: 'Always',
    justification:
      'A proper fraction is strictly less than 1, so taking that fraction of a positive whole number always yields a smaller value.',
  },
];

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  asnPool: AlwaysSometimesNeverItem[];
  asnIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(tier: DifficultyTier, rng: Rng): GenerationState {
  const tierItems = ASN_BANK.filter((item) => item.tier === tier);
  const otherItems = ASN_BANK.filter((item) => item.tier !== tier);
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    asnPool: [...rng.shuffle(tierItems), ...rng.shuffle(otherItems)],
    asnIdx: 0,
    usedPrompts: new Set<string>(),
    variantCounter: 0,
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

function nextAsn(state: GenerationState): AlwaysSometimesNeverItem {
  const item = state.asnPool[state.asnIdx % state.asnPool.length];
  state.asnIdx += 1;
  return item;
}

/* -------------------------------------------------------------------------- */
/*                               BUILDER FAMILY 1                             */
/*                      Always, Sometimes, or Never True                      */
/* -------------------------------------------------------------------------- */

function buildAlwaysSometimesNever(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
): QuestionItem {
  const student = nextStudent(state);
  const item = nextAsn(state);
  const frame =
    tier === 'support'
      ? `Decide whether ${student}'s statement is Always, Sometimes, or Never true. Write one sentence or example to justify your choice:\n"${item.statement}"`
      : tier === 'core'
        ? `${student} claims: "${item.statement}"\nState whether this is Always, Sometimes, or Never true, and give a clear mathematical justification (include a counterexample if it is Sometimes or Never true).`
        : `Evaluate this mathematical claim made by ${student}: "${item.statement}"\nClassify it as Always, Sometimes, or Never true, and write a rigorous Grade 5 justification with an example or counterexample.`;

  const answerText = item.counterexample
    ? `${item.verdict} true. ${item.justification} Counterexample: ${item.counterexample}`
    : `${item.verdict} true. ${item.justification}`;

  return {
    id: `mps501-q${qNum}`,
    number: qNum,
    prompt: frame,
    answerLines: 3,
    answer: answerText,
    workingSteps: [
      `Verdict: ${item.verdict} true.`,
      `Reasoning: ${item.justification}`,
      ...(item.counterexample ? [`Example / Counterexample: ${item.counterexample}`] : []),
    ],
    marks: tier === 'support' ? 2 : 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               BUILDER FAMILY 2                             */
/*                   Comparing Two Grade 5 Solution Methods                   */
/* -------------------------------------------------------------------------- */

function buildCompareAreaModelVsStandard(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const aTens = tier === 'support' ? rng.int(1, 3) * 10 : rng.int(2, 5) * 10;
  const aOnes = rng.int(2, 8);
  const bTens = tier === 'support' ? 10 : rng.int(1, 3) * 10;
  const bOnes = rng.int(2, 7);

  const a = aTens + aOnes;
  const b = bTens + bOnes;
  const p1 = aTens * bTens;
  const p2 = aOnes * bTens;
  const p3 = aTens * bOnes;
  const p4 = aOnes * bOnes;
  const exact = a * b;

  // On challenge, s2 forgets the zero placeholder in the standard algorithm; on support/core both are valid
  const introduceError = tier === 'challenge';
  const row1 = a * bOnes;
  const row2Correct = a * bTens;
  const row2Wrong = a * (bTens / 10);
  const wrongTotal = row1 + row2Wrong;

  const prompt = introduceError
    ? `To calculate ${a} × ${b}, ${s1} uses the area model below and adds ${p1} + ${p2} + ${p3} + ${p4} = ${exact}. ${s2} uses the standard column method and writes ${row1} + ${row2Wrong} = ${wrongTotal}. Compare both methods: who is correct, what place-value mistake did ${s2} make, and why does ${s1}'s area model work?`
    : `To calculate ${a} × ${b}, ${s1} uses the area model below (${p1} + ${p2} + ${p3} + ${p4} = ${exact}), while ${s2} uses the standard algorithm (${a} × ${bOnes} = ${row1}, then ${a} × ${bTens} = ${row2Correct}, total = ${exact}). Explain how both methods connect using place value, and state which method you find easier to check.`;

  return {
    id: `mps501-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'area-model',
      topParts: [aTens, aOnes],
      leftParts: [bTens, bOnes],
      showPartialProducts: tier === 'support',
      alt: `Area model splitting ${a} × ${b} into (${aTens} + ${aOnes}) × (${bTens} + ${bOnes}).`,
    },
    answerLines: 3,
    answer: introduceError
      ? `${s1} is correct (${exact}). ${s2} forgot the zero placeholder when multiplying by ${bTens} (used ${row2Wrong} instead of ${row2Correct}).`
      : `Both methods are valid and give ${exact} because both partition ${b} into ${bTens} + ${bOnes} and sum the same partial products (${row1} + ${row2Correct} = ${exact}).`,
    workingSteps: [
      `Area model partial products: ${aTens}×${bTens} = ${p1}, ${aOnes}×${bTens} = ${p2}, ${aTens}×${bOnes} = ${p3}, ${aOnes}×${bOnes} = ${p4}.`,
      `Sum of partial products: ${p1} + ${p2} + ${p3} + ${p4} = ${exact}.`,
      `Standard algorithm rows: ${a} × ${bOnes} = ${row1} and ${a} × ${bTens} = ${row2Correct}; ${row1} + ${row2Correct} = ${exact}.`,
    ],
    marks: 3,
  };
}

function buildCompareFractionVsDecimal(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const cases = [
    { frac: '3/4', decFromFrac: 0.75, otherDec: 0.7, otherFrac: '7/10', lcd: 20, f1Num: 15, f2Num: 14, larger: '3/4' },
    { frac: '2/5', decFromFrac: 0.4, otherDec: 0.45, otherFrac: '9/20', lcd: 20, f1Num: 8, f2Num: 9, larger: '0.45' },
    { frac: '3/5', decFromFrac: 0.6, otherDec: 0.58, otherFrac: '58/100', lcd: 100, f1Num: 60, f2Num: 58, larger: '3/5' },
    { frac: '1/4', decFromFrac: 0.25, otherDec: 0.3, otherFrac: '3/10', lcd: 20, f1Num: 5, f2Num: 6, larger: '0.3' },
    { frac: '7/10', decFromFrac: 0.7, otherDec: 0.68, otherFrac: '68/100', lcd: 100, f1Num: 70, f2Num: 68, larger: '7/10' },
    { frac: '4/5', decFromFrac: 0.8, otherDec: 0.75, otherFrac: '3/4', lcd: 20, f1Num: 16, f2Num: 15, larger: '4/5' },
  ];
  const chosen = cases[(state.variantCounter + rng.int(0, cases.length - 1)) % cases.length];
  state.variantCounter += 1;
  const shadedCount = Math.round(chosen.decFromFrac * 100);

  const prompt =
    tier === 'support'
      ? `${s1} and ${s2} want to compare ${chosen.frac} and ${chosen.otherDec}. ${s1} converts ${chosen.frac} into the decimal ${chosen.decFromFrac}. ${s2} writes both as fractions with denominator ${chosen.lcd}: ${chosen.f1Num}/${chosen.lcd} and ${chosen.f2Num}/${chosen.lcd}. Which number is larger, and why do both methods work?`
      : `To decide whether ${chosen.frac} or ${chosen.otherDec} is greater, ${s1} uses decimal conversion (${chosen.frac} = ${chosen.decFromFrac}) while ${s2} converts both to equivalent fractions (${chosen.f1Num}/${chosen.lcd} vs ${chosen.f2Num}/${chosen.lcd}). Show which value is greater, explain why both strategies are valid, and state which method is faster here.`;

  return {
    id: `mps501-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'decimal-grid-100',
      shadedCount,
      gridType: 'hundredths',
      alt: `100-square decimal grid showing ${shadedCount} hundredths (${chosen.decFromFrac} = ${chosen.frac}).`,
    },
    answerLines: 3,
    answer: `${chosen.larger} is larger. Both methods work because ${chosen.frac} = ${chosen.decFromFrac} = ${chosen.f1Num}/${chosen.lcd}, while ${chosen.otherDec} = ${chosen.f2Num}/${chosen.lcd}.`,
    workingSteps: [
      `Decimal method: ${chosen.frac} = ${chosen.decFromFrac}; compare ${chosen.decFromFrac} and ${chosen.otherDec} → ${chosen.larger} is larger.`,
      `Fraction method: ${chosen.frac} = ${chosen.f1Num}/${chosen.lcd} and ${chosen.otherDec} = ${chosen.f2Num}/${chosen.lcd} → ${chosen.larger} is larger.`,
      `Both methods convert the two numbers into a common representation so they can be compared directly.`,
    ],
    marks: 3,
  };
}

function buildCompareMentalCompensation(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const island = nextIsland(state);
  const baseTens = tier === 'support' ? rng.int(2, 4) * 10 : rng.int(4, 8) * 10;
  const nearNum = baseTens - 1; // e.g., 39, 49, 59
  const mult = tier === 'support' ? rng.int(3, 6) : rng.int(4, 9);
  const exact = nearNum * mult;
  const roundedProd = baseTens * mult;

  return {
    id: `mps501-q${qNum}`,
    number: qNum,
    prompt: `A school shop in ${island.display} sells ${mult} notebooks at MVR ${nearNum} each. ${s1} calculates ${baseTens} × ${mult} = ${roundedProd}, then subtracts ${mult} to get MVR ${exact}. ${s2} calculates (${baseTens - 10} × ${mult}) + (9 × ${mult}) = ${(baseTens - 10) * mult} + ${9 * mult} = MVR ${exact}. Explain why both strategies give the exact same answer and connect ${s1}'s method to the distributive property.`,
    answerLines: 3,
    answer: `Both methods give MVR ${exact}. ${s1} uses ${nearNum} = ${baseTens} − 1 so (${baseTens} − 1) × ${mult} = ${roundedProd} − ${mult} = ${exact}; ${s2} splits ${nearNum} into ${baseTens - 10} + 9.`,
    workingSteps: [
      `${s1}'s compensation method: ${nearNum} × ${mult} = (${baseTens} − 1) × ${mult} = ${roundedProd} − ${mult} = ${exact}.`,
      `${s2}'s partitioning method: (${baseTens - 10} + 9) × ${mult} = ${(baseTens - 10) * mult} + ${9 * mult} = ${exact}.`,
      `Both use the distributive property of multiplication over addition/subtraction.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               BUILDER FAMILY 3                             */
/*                 BODMAS & HCF/LCM Error Spotting (Venn)                     */
/* -------------------------------------------------------------------------- */

function buildBodmasErrorSpot(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);

  let expr: string;
  let wrongAns: number;
  let mistakeDesc: string;
  let steps: string[];

  if (tier === 'support') {
    const a = rng.int(6, 18);
    const b = rng.int(3, 8);
    const c = rng.int(2, 6);
    expr = `${a} + ${b} × ${c}`;
    wrongAns = (a + b) * c;
    const correct = evaluateBodmas(expr);
    mistakeDesc = `${student} added ${a} + ${b} = ${a + b} first instead of multiplying ${b} × ${c} = ${b * c} first.`;
    steps = [
      `Following BODMAS, multiply before adding: ${b} × ${c} = ${b * c}.`,
      `Then add: ${a} + ${b * c} = ${correct}.`,
      `Error spotted: ${mistakeDesc}`,
    ];
  } else if (tier === 'core') {
    const useDivision = state.variantCounter % 2 === 0;
    state.variantCounter += 1;
    if (useDivision) {
      const c = rng.int(2, 5);
      const b = c * rng.int(2, 5);
      const a = b + c * rng.int(2, 5);
      expr = `${a} − ${b} ÷ ${c}`;
      wrongAns = (a - b) / c;
      const correct = evaluateBodmas(expr);
      mistakeDesc = `${student} worked strictly left to right (${a} − ${b} = ${a - b}, then ÷ ${c} = ${wrongAns}) instead of dividing first.`;
      steps = [
        `By BODMAS, divide before subtracting: ${b} ÷ ${c} = ${b / c}.`,
        `Then subtract: ${a} − ${b / c} = ${correct}.`,
        `Error spotted: ${mistakeDesc}`,
      ];
    } else {
      const a = rng.int(12, 24);
      const b = rng.int(2, 5);
      const c = rng.int(3, 7);
      expr = `${a} + ${b} × (${c} + 2)`;
      wrongAns = (a + b) * (c + 2);
      const correct = evaluateBodmas(expr);
      mistakeDesc = `${student} added ${a} + ${b} before multiplying by the bracket value (${c + 2}).`;
      steps = [
        `Brackets first: ${c} + 2 = ${c + 2}.`,
        `Multiply before adding: ${b} × ${c + 2} = ${b * (c + 2)}.`,
        `Add last: ${a} + ${b * (c + 2)} = ${correct}.`,
      ];
    }
  } else {
    const d = rng.int(2, 5);
    const c = d * rng.int(2, 5);
    const x = rng.int(4, 10);
    const y = rng.int(2, 6);
    const m = rng.int(2, 4);
    expr = `(${x} + ${y}) × ${m} − ${c} ÷ ${d}`;
    // Wrong: ignores division priority at the end: ((x+y)*m - c) / d if divisible, or forgets brackets: x + y*m - c/d
    const noBracketsVal = x + y * m - c / d;
    wrongAns = noBracketsVal;
    const correct = evaluateBodmas(expr);
    mistakeDesc = `${student} ignored the brackets around (${x} + ${y}) and calculated ${x} + (${y} × ${m}) − (${c} ÷ ${d}) = ${wrongAns}.`;
    steps = [
      `Brackets first: (${x} + ${y}) = ${x + y}.`,
      `Multiplication and division left to right: ${x + y} × ${m} = ${(x + y) * m} and ${c} ÷ ${d} = ${c / d}.`,
      `Subtract last: ${(x + y) * m} − ${c / d} = ${correct}.`,
    ];
  }

  const correct = evaluateBodmas(expr);

  return {
    id: `mps501-q${qNum}`,
    number: qNum,
    prompt: `${student} evaluated ${expr} and wrote the answer ${wrongAns}. Spot the order-of-operations (BODMAS) mistake, explain why ${wrongAns} is incorrect, and find the correct answer.`,
    answerLines: 3,
    answer: `Correct answer = ${correct}. ${mistakeDesc}`,
    workingSteps: steps,
    marks: 3,
  };
}

function buildHcfLcmVennErrorSpot(
  qNum: number,
  tier: DifficultyTier,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const pairsByTier: Record<DifficultyTier, readonly [number, number][]> = {
    support: [
      [12, 18],
      [8, 12],
      [10, 15],
      [12, 20],
      [14, 21],
    ],
    core: [
      [18, 24],
      [20, 30],
      [24, 36],
      [16, 24],
      [15, 25],
    ],
    challenge: [
      [24, 40],
      [36, 48],
      [28, 42],
      [30, 45],
      [32, 48],
    ],
  };

  const pairs = pairsByTier[tier];
  const [a, b] = pairs[(state.variantCounter + rng.int(0, pairs.length - 1)) % pairs.length];
  state.variantCounter += 1;

  const hcfVal = gcd(a, b);
  const lcmVal = lcm(a, b);
  const split = buildPrimeVennSplit(a, b);

  // Two error modes: swapping HCF/LCM, or multiplying a*b instead of dividing by HCF for LCM
  const swapMode = tier === 'support' || state.variantCounter % 2 === 0;
  const prompt = swapMode
    ? `${student} uses the prime-factor Venn diagram for ${a} and ${b} below and writes: "HCF = ${lcmVal} and LCM = ${hcfVal}." Explain why ${student}'s answers cannot be right, and state the correct HCF and LCM using the diagram.`
    : `${student} uses the prime-factor Venn diagram for ${a} and ${b} below and claims: "LCM(${a}, ${b}) = ${a} × ${b} = ${a * b}." Explain what ${student} double-counted in the overlapping region, and calculate the true HCF and LCM.`;

  const answer = swapMode
    ? `HCF = ${hcfVal}, LCM = ${lcmVal}. ${student} swapped them: HCF is the product of the shared intersection (${split.intersection.join(' × ')} = ${hcfVal}), while LCM is the product of all regions (${lcmVal}).`
    : `HCF = ${hcfVal}, LCM = ${lcmVal}. Multiplying ${a} × ${b} = ${a * b} double-counts the shared intersection (${hcfVal}); dividing ${a * b} ÷ ${hcfVal} gives LCM = ${lcmVal}.`;

  return {
    id: `mps501-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'venn-diagram',
      leftLabel: `Prime factors of ${a}`,
      rightLabel: `Prime factors of ${b}`,
      leftOnly: split.leftOnly,
      intersection: split.intersection,
      rightOnly: split.rightOnly,
      alt: `Prime-factor Venn diagram for ${a} (left-only: ${split.leftOnly.join(', ')}) and ${b} (right-only: ${split.rightOnly.join(', ')}), intersection: ${split.intersection.join(', ')}.`,
    },
    answerLines: 3,
    answer,
    workingSteps: [
      `Intersection (shared prime factors): ${split.intersection.join(' × ')} = ${hcfVal} → HCF(${a}, ${b}) = ${hcfVal}.`,
      `All regions multiplied once: ${[...split.leftOnly, ...split.intersection, ...split.rightOnly].join(' × ')} = ${lcmVal} → LCM(${a}, ${b}) = ${lcmVal}.`,
      `Check: HCF × LCM = ${hcfVal} × ${lcmVal} = ${hcfVal * lcmVal} = ${a} × ${b}.`,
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
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
  (q, t, s, r) => buildBodmasErrorSpot(q, t, s, r),
  (q, t, s, r) => buildCompareAreaModelVsStandard(q, t, s, r),
  (q, t, s, r) => buildHcfLcmVennErrorSpot(q, t, s, r),
  (q, t, s, r) => buildCompareFractionVsDecimal(q, t, s, r),
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
  (q, t, s, r) => buildCompareMentalCompensation(q, t, s, r),
  (q, t, s, r) => buildBodmasErrorSpot(q, t, s, r),
  (q, t, s, r) => buildHcfLcmVennErrorSpot(q, t, s, r),
  (q, t, s) => buildAlwaysSometimesNever(q, t, s),
];

export const mps501Generator: GeneratorModule = {
  outcomeCode: 'MPS501',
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
          prompt: `Task ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Explain your reasoning clearly using mathematical vocabulary (factor, multiple, prime, place value, BODMAS) and give an example whenever possible.',
      core:
        'Justify each verdict, compare solution strategies carefully, and explain why errors happen using clear Grade 5 mathematical reasoning.',
      challenge:
        'Provide complete justifications and counterexamples, connect strategies across number and geometry, and verify every correction mathematically.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'How does giving one counterexample disprove a statement that claims to be "Always true"?',
        'Why do the area model and the standard multiplication algorithm always produce the same product?',
        'How does a prime-factor Venn diagram help you avoid confusing HCF and LCM?',
      ],
    };
  },
};
