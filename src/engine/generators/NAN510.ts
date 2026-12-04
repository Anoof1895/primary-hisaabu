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
 * NAN510 (Grade 5 — Number concept (N)):
 * Divisibility tests (2, 3, 4, 5, 6, 10), identifying prime vs composite
 * numbers, prime factorizations up to 100, and Challenge missing-digit
 * divisibility puzzles & justifying why 1 is neither prime nor composite.
 */

export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) return false;
  }
  return true;
}

export function primeFactorization(n: number): number[] {
  if (!Number.isInteger(n) || n < 2) return [];
  const factors: number[] = [];
  let rem = n;
  for (let d = 2; d * d <= rem; d++) {
    while (rem % d === 0) {
      factors.push(d);
      rem = Math.floor(rem / d);
    }
  }
  if (rem > 1) {
    factors.push(rem);
  }
  return factors;
}

export function testDivisibility(n: number, divisor: 2 | 3 | 4 | 5 | 6 | 10): boolean {
  return n % divisor === 0;
}

function digitSum(n: number): number {
  return String(Math.abs(n))
    .split('')
    .reduce((acc, ch) => acc + Number(ch), 0);
}

function divisibilityExplanation(
  n: number,
  divisor: 2 | 3 | 4 | 5 | 6 | 10,
): string {
  const divisible = n % divisor === 0;
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  const sum = digitSum(n);

  switch (divisor) {
    case 2:
      return `Last digit is ${lastDigit} (${divisible ? 'even' : 'odd'}), so ${n} is ${divisible ? '' : 'not '}divisible by 2.`;
    case 3:
      return `Sum of digits = ${sum}, which is ${divisible ? '' : 'not '}a multiple of 3.`;
    case 4:
      return `Last two digits form ${String(lastTwo).padStart(2, '0')}, which is ${divisible ? '' : 'not '}divisible by 4.`;
    case 5:
      return `Last digit is ${lastDigit} (must be 0 or 5), so ${n} is ${divisible ? '' : 'not '}divisible by 5.`;
    case 6:
      return `Divisible by 2? ${n % 2 === 0 ? 'Yes' : 'No'}. Sum of digits = ${sum} (divisible by 3? ${n % 3 === 0 ? 'Yes' : 'No'}). Both must hold.`;
    case 10:
      return `Last digit is ${lastDigit} (must be 0), so ${n} is ${divisible ? '' : 'not '}divisible by 10.`;
  }
}

const PRIMES_UP_TO_100 = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
  73, 79, 83, 89, 97,
] as const;

const COMPOSITES_FACTOR_SUPPORT = [12, 16, 18, 20, 24, 28, 30, 32, 36] as const;
const COMPOSITES_FACTOR_CORE = [24, 30, 36, 40, 42, 45, 48, 50, 54, 56, 60, 64, 72] as const;
const COMPOSITES_FACTOR_CHALLENGE = [48, 54, 60, 63, 66, 70, 72, 75, 78, 80, 84, 90, 96, 98, 100] as const;

interface BuiltItem {
  signature: string;
  item: QuestionItem;
}

function buildDivisibilityTestQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const divisors: readonly (2 | 3 | 4 | 5 | 6 | 10)[] =
    tier === 'support'
      ? [2, 3, 5, 10]
      : tier === 'core'
        ? [2, 3, 4, 5, 6, 10]
        : [3, 4, 6];
  const divisor = rng.pick(divisors);
  const num =
    tier === 'support'
      ? rng.int(120, 980)
      : tier === 'core'
        ? rng.int(1_120, 8_940)
        : rng.int(2_140, 9_876);
  const divisible = testDivisibility(num, divisor);

  return {
    signature: `div-${num}-${divisor}`,
    item: {
      id: `nan510-q${qNum}`,
      number: qNum,
      prompt: `Without dividing, test whether ${num.toLocaleString('en-US')} is divisible by ${divisor}. Explain your rule.`,
      answerLines: 2,
      answer: `${divisible ? 'Yes' : 'No'} — ${divisibilityExplanation(num, divisor)}`,
      workingSteps: [
        divisibilityExplanation(num, divisor),
        `Conclusion: ${divisible ? 'Yes, divisible' : 'No, not divisible'} by ${divisor}.`,
      ],
      marks: 2,
    },
  };
}

function buildMultiDivisibilityQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const pool: readonly (2 | 3 | 4 | 5 | 6 | 10)[] =
    tier === 'support' ? [2, 3, 5, 10] : [2, 3, 4, 5, 6, 10];
  const num =
    tier === 'support'
      ? rng.int(3, 45) * rng.pick([2, 3, 5, 10])
      : rng.int(24, 320) * rng.pick([3, 4, 6, 10]);
  const passing = pool.filter((d) => testDivisibility(num, d));

  return {
    signature: `multidiv-${num}`,
    item: {
      id: `nan510-q${qNum}`,
      number: qNum,
      prompt: `Which of these divisors {${pool.join(', ')}} divide ${num.toLocaleString('en-US')} with no remainder?`,
      answerLines: 1,
      answer: passing.length > 0 ? passing.join(', ') : 'None',
      workingSteps: [
        `Check last digit (${num % 10}), last two digits (${String(num % 100).padStart(2, '0')}), and digit sum (${digitSum(num)}).`,
        `Divisible by: ${passing.length > 0 ? passing.join(', ') : 'none of the listed divisors'}.`,
      ],
      marks: 2,
    },
  };
}

function buildPrimeOrCompositeQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const maxVal = tier === 'support' ? 30 : tier === 'core' ? 60 : 100;
  const eligiblePrimes = PRIMES_UP_TO_100.filter((p) => p <= maxVal);
  const p1 = rng.pick(eligiblePrimes);
  const p2 = rng.pick(eligiblePrimes.filter((p) => p !== p1));

  // Pick two tricky composites (e.g. odd composites like 21, 27, 33, 39, 49, 51, 57, 63, 77, 87, 91)
  const compositesPool = [
    9, 15, 21, 25, 27, 33, 35, 39, 45, 49, 51, 55, 57, 63, 65, 69, 75, 77, 81,
    85, 87, 91, 93, 95, 99,
  ].filter((c) => c <= maxVal);
  const comps = rng.shuffle(compositesPool).slice(0, 2);
  const set = rng.shuffle([p1, p2, ...comps]);
  const primesSorted = [p1, p2].sort((a, b) => a - b);
  const compsSorted = [...comps].sort((a, b) => a - b);

  return {
    signature: `pc-${primesSorted.join(',')}-${compsSorted.join(',')}`,
    item: {
      id: `nan510-q${qNum}`,
      number: qNum,
      prompt: `Classify each number as prime or composite: ${set.join(', ')}.`,
      answerLines: 2,
      answer: `Prime: ${primesSorted.join(', ')}; Composite: ${compsSorted.join(', ')}`,
      workingSteps: [
        `Primes have exactly two factors (1 and itself): ${primesSorted.join(', ')}.`,
        `Composites have more than two factors: ${compsSorted.map((c) => `${c} = ${primeFactorization(c).join(' × ')}`).join('; ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildPrimeFactorizationQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  const pool =
    tier === 'support'
      ? COMPOSITES_FACTOR_SUPPORT
      : tier === 'core'
        ? COMPOSITES_FACTOR_CORE
        : COMPOSITES_FACTOR_CHALLENGE;
  const num = rng.pick(pool);
  const factors = primeFactorization(num);

  return {
    signature: `pf-${num}`,
    item: {
      id: `nan510-q${qNum}`,
      number: qNum,
      prompt: `Use a factor tree or repeated division to write ${num} as a product of its prime factors.`,
      answerLines: 2,
      answer: `${num} = ${factors.join(' × ')}`,
      workingSteps: [
        `Divide ${num} step-by-step by its smallest prime divisors.`,
        `Prime factorization: ${factors.join(' × ')} = ${num}.`,
      ],
      marks: 2,
    },
  };
}

function buildMissingDigitOrOneReasonQuestion(
  qNum: number,
  tier: DifficultyTier,
  rng: Rng,
): BuiltItem {
  if (tier === 'challenge' && qNum >= 5 && rng.bool(0.45)) {
    // Dedicated conceptual item: justifying why 1 is neither prime nor composite
    return {
      signature: 'reason-why-1-neither',
      item: {
        id: `nan510-q${qNum}`,
        number: qNum,
        prompt:
          'A classmate says "1 is the smallest prime number." Explain clearly why 1 is NEITHER prime NOR composite.',
        answerLines: 2,
        answer:
          '1 has only one factor (itself). A prime number must have exactly 2 distinct factors, and a composite number must have more than 2 factors.',
        workingSteps: [
          'List the factors of 1: only {1} (1 factor).',
          'Prime = exactly 2 factors; Composite = 3 or more factors. Therefore 1 is neither.',
        ],
        marks: 2,
      },
    };
  }

  if (tier === 'challenge') {
    // Missing-digit divisibility puzzle for 3, 4, or 6
    const rule = rng.pick([3, 4, 6] as const);
    if (rule === 3) {
      const d1 = rng.int(2, 8);
      const d2 = rng.int(1, 9);
      const d4 = rng.int(1, 9);
      const baseSum = d1 + d2 + d4;
      const validDigits: number[] = [];
      for (let d = 0; d <= 9; d++) {
        if ((baseSum + d) % 3 === 0) validDigits.push(d);
      }
      return {
        signature: `puzzle-3-${d1}${d2}_${d4}`,
        item: {
          id: `nan510-q${qNum}`,
          number: qNum,
          prompt: `Find all digits □ (0–9) that make the 4-digit number ${d1},${d2}□${d4} divisible by 3.`,
          answerLines: 2,
          answer: `□ = ${validDigits.join(', ')}`,
          workingSteps: [
            `Sum of known digits: ${d1} + ${d2} + ${d4} = ${baseSum}.`,
            `Choose □ so that ${baseSum} + □ is a multiple of 3 → ${validDigits.join(', ')}.`,
          ],
          marks: 2,
        },
      };
    }

    if (rule === 4) {
      const d1 = rng.int(2, 8);
      const d2 = rng.int(1, 9);
      const d3 = rng.int(1, 9);
      const validDigits: number[] = [];
      for (let d = 0; d <= 9; d++) {
        if ((d3 * 10 + d) % 4 === 0) validDigits.push(d);
      }
      return {
        signature: `puzzle-4-${d1}${d2}${d3}_`,
        item: {
          id: `nan510-q${qNum}`,
          number: qNum,
          prompt: `Find all digits □ (0–9) that make the 4-digit number ${d1},${d2}${d3}□ divisible by 4.`,
          answerLines: 2,
          answer: `□ = ${validDigits.join(', ')}`,
          workingSteps: [
            `A number is divisible by 4 when its last two digits (${d3}□) form a multiple of 4.`,
            `Valid endings: ${validDigits.map((d) => `${d3}${d}`).join(', ')} → □ = ${validDigits.join(', ')}.`,
          ],
          marks: 2,
        },
      };
    }

    // Rule 6: must be even AND digit sum divisible by 3
    const d1 = rng.int(2, 8);
    const d2 = rng.int(1, 9);
    const d3 = rng.int(1, 9);
    const baseSum = d1 + d2 + d3;
    const validDigits: number[] = [];
    for (let d = 0; d <= 9; d += 2) {
      if ((baseSum + d) % 3 === 0) validDigits.push(d);
    }
    return {
      signature: `puzzle-6-${d1}${d2}${d3}_`,
      item: {
        id: `nan510-q${qNum}`,
        number: qNum,
        prompt: `Find all digits □ (0–9) that make the 4-digit number ${d1},${d2}${d3}□ divisible by 6.`,
        answerLines: 2,
        answer: `□ = ${validDigits.join(', ')}`,
        workingSteps: [
          `To be divisible by 6, □ must be even (0, 2, 4, 6, 8) and ${baseSum} + □ must be a multiple of 3.`,
          `Testing even digits gives □ = ${validDigits.join(', ')}.`,
        ],
        marks: 2,
      },
    };
  }

  // Support / Core: list all prime numbers in a small interval
  const start = tier === 'support' ? rng.int(2, 16) : rng.int(18, 42);
  const end = start + 14;
  const primesInRange = PRIMES_UP_TO_100.filter((p) => p >= start && p <= end);

  return {
    signature: `range-primes-${start}-${end}`,
    item: {
      id: `nan510-q${qNum}`,
      number: qNum,
      prompt: `List all the prime numbers between ${start} and ${end} (inclusive).`,
      answerLines: 1,
      answer: primesInRange.join(', '),
      workingSteps: [
        `Check each number from ${start} to ${end} for factors other than 1 and itself.`,
        `Primes in this range: ${primesInRange.join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

export const nan510Generator: GeneratorModule = {
  outcomeCode: 'NAN510',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = [
      buildDivisibilityTestQuestion,
      buildPrimeOrCompositeQuestion,
      buildPrimeFactorizationQuestion,
      buildMultiDivisibilityQuestion,
      buildMissingDigitOrOneReasonQuestion,
    ];

    const seenSignatures = new Set<string>();
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let built: BuiltItem | null = null;
      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = builder(i + 1, config.tier, rng);
        if (!seenSignatures.has(candidate.signature)) {
          built = candidate;
          seenSignatures.add(candidate.signature);
          break;
        }
      }
      if (!built) {
        built = builder(i + 1, config.tier, rng);
      }
      questions.push(built.item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use divisibility rules (2, 3, 5, 10) and factor trees to identify primes and prime factors.',
      core:
        'Apply divisibility tests (2, 3, 4, 5, 6, 10), classify primes vs composites, and write prime factorizations.',
      challenge:
        'Solve missing-digit divisibility puzzles, prime factorizations up to 100, and prime-number reasoning tasks.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'Why is a number divisible by 6 if and only if it passes BOTH the 2-rule and the 3-rule?',
        'Why is 2 the only even prime number, and why is 1 neither prime nor composite?',
        'How can you verify that your prime factorization of a number up to 100 is completely finished?',
      ],
    };
  },
};
