import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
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
 * NAO513 (Grade 5 — Four operations (O)):
 * "Divide up to 3 digits by 2 digits using personal strategies."
 *
 * - Support: friendly divisors (10, 12, 15, 20, 25), exact division (no remainder).
 * - Core: chunking / long division with remainders formatted `q R r` (never `R 0`).
 * - Challenge: interpreting remainders (round up / round down), inverse checks,
 *   and error spotting in Maldivian ferry-seat & school-carton contexts.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const FRIENDLY_DIVISORS = [10, 12, 15, 20, 25] as const;

export function formatQuotientRemainder(quotient: number, remainder: number): string {
  return remainder === 0 ? String(quotient) : `${quotient} R ${remainder}`;
}

function pickExact3By2(rng: Rng, divisors: readonly number[]): {
  dividend: number;
  divisor: number;
  quotient: number;
} {
  const divisor = rng.pick(divisors);
  const minQ = Math.max(10, Math.ceil(100 / divisor));
  const maxQ = Math.floor(999 / divisor);
  const quotient = rng.int(minQ, maxQ);
  return { dividend: divisor * quotient, divisor, quotient };
}

function pickRemainder3By2(
  rng: Rng,
  minDivisor: number,
  maxDivisor: number,
  minQ = 6,
  maxQCap = 45,
): {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
} {
  const divisor = rng.int(minDivisor, maxDivisor);
  const lowQ = Math.max(minQ, Math.ceil(100 / divisor));
  const highQ = Math.min(maxQCap, Math.floor((999 - (divisor - 1)) / divisor));
  const quotient = rng.int(lowQ, Math.max(lowQ, highQ));
  const maxRem = Math.min(divisor - 1, 999 - divisor * quotient);
  const remainder = rng.int(1, Math.max(1, maxRem));
  const dividend = divisor * quotient + remainder;
  return { dividend, divisor, quotient, remainder };
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (Friendly divisors 10, 12, 15, 20, 25 — exact)
// ---------------------------------------------------------------------------

function buildSupportDirectFriendly(qNum: number, rng: Rng): BuiltQuestion {
  const { dividend, divisor, quotient } = pickExact3By2(rng, FRIENDLY_DIVISORS);

  return {
    signature: `sup-dir:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Calculate: ${dividend} ÷ ${divisor}`,
      answerLines: 1,
      answer: formatQuotientRemainder(quotient, 0),
      workingSteps: [
        `Think: what number multiplied by ${divisor} equals ${dividend}?`,
        `${divisor} × ${quotient} = ${dividend}, so ${dividend} ÷ ${divisor} = ${quotient}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportChunkingFriendly(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([12, 15, 20, 25] as const);
  const minQ = Math.max(12, Math.ceil(140 / divisor));
  const maxQ = Math.min(39, Math.floor(999 / divisor));
  const quotient = rng.int(minQ, maxQ);
  const dividend = divisor * quotient;
  const tensQ = Math.floor(quotient / 10) * 10;
  const onesQ = quotient - tensQ;
  const firstChunk = tensQ * divisor;
  const secondChunk = onesQ * divisor;

  return {
    signature: `sup-chunk:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Use chunking to calculate ${dividend} ÷ ${divisor}.`,
      visual:
        onesQ > 0
          ? {
              type: 'part-whole-bond',
              whole: String(dividend),
              leftPart: String(firstChunk),
              rightPart: String(secondChunk),
              missingSlot: 'none',
              alt: `Part-whole split of ${dividend} into ${firstChunk} and ${secondChunk} for dividing by ${divisor}.`,
            }
          : undefined,
      answerLines: 2,
      answer: String(quotient),
      workingSteps: [
        `Split ${dividend} into ${firstChunk} + ${secondChunk}.`,
        `(${firstChunk} ÷ ${divisor}) + (${secondChunk} ÷ ${divisor}) = ${tensQ} + ${onesQ} = ${quotient}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMentalPattern(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([10, 20, 25] as const);
  const minQ = Math.max(10, Math.ceil(100 / divisor));
  const maxQ = Math.floor(999 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const dividend = divisor * quotient;

  return {
    signature: `sup-pat:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Use mental division patterns to find ${dividend} ÷ ${divisor}.`,
      answerLines: 1,
      answer: String(quotient),
      workingSteps: [
        divisor === 10
          ? `Dividing by 10 shifts digits 1 place right: ${dividend} ÷ 10 = ${quotient}.`
          : `Use multiples of ${divisor}: ${divisor} × ${quotient} = ${dividend}.`,
        `Check: ${quotient} × ${divisor} = ${dividend}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportFerrySeatsExact(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const { dividend, divisor, quotient } = pickExact3By2(rng, [12, 15, 20, 25]);

  return {
    signature: `sup-ferry:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${dividend} passengers wait at the ${island.display} jetty. Each speedboat holds ${divisor} passengers. How many full speedboats are needed?`,
      answerLines: 2,
      answer: `${quotient} speedboats`,
      workingSteps: [
        `Divide total passengers by seats per boat: ${dividend} ÷ ${divisor}.`,
        `${divisor} × ${quotient} = ${dividend}, so ${quotient} speedboats are needed.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBookCartonsExact(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const { dividend, divisor, quotient } = pickExact3By2(rng, FRIENDLY_DIVISORS);

  return {
    signature: `sup-books:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${student} helps pack ${dividend} school textbooks into cartons of ${divisor} books each. How many cartons are filled?`,
      answerLines: 2,
      answer: `${quotient} cartons`,
      workingSteps: [
        `Calculate ${dividend} ÷ ${divisor}.`,
        `${quotient} × ${divisor} = ${dividend}, so ${quotient} cartons are filled.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportInverseExact(qNum: number, rng: Rng): BuiltQuestion {
  const { dividend, divisor, quotient } = pickExact3By2(rng, [12, 15, 20, 25]);

  return {
    signature: `sup-inv:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Divide ${dividend} by ${divisor} and check your answer using multiplication.`,
      answerLines: 2,
      answer: String(quotient),
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${quotient}.`,
        `Inverse check: ${quotient} × ${divisor} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (3-digit ÷ 2-digit with remainders `q R r`, never `R 0`)
// ---------------------------------------------------------------------------

function buildCoreLongDivRemainder(qNum: number, rng: Rng): BuiltQuestion {
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    11,
    38,
    8,
    45,
  );

  return {
    signature: `core-long:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${dividend} ÷ ${divisor}. Give your answer with a remainder.`,
      answerLines: 2,
      answer: formatQuotientRemainder(quotient, remainder),
      workingSteps: [
        `${divisor} × ${quotient} = ${divisor * quotient}.`,
        `Remainder: ${dividend} − ${divisor * quotient} = ${remainder}. Answer: ${quotient} R ${remainder}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreChunkingRemainder(qNum: number, rng: Rng): BuiltQuestion {
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    12,
    32,
    11,
    29,
  );
  const tensQ = Math.floor(quotient / 10) * 10;
  const onesQ = quotient - tensQ;
  const afterTens = dividend - tensQ * divisor;

  return {
    signature: `core-chunk:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Use chunking to divide ${dividend} ÷ ${divisor}. Write any remainder clearly.`,
      answerLines: 2,
      answer: formatQuotientRemainder(quotient, remainder),
      workingSteps: [
        `Subtract ${tensQ} × ${divisor} = ${tensQ * divisor}, leaving ${afterTens}.`,
        `Subtract ${onesQ} × ${divisor} = ${onesQ * divisor}, leaving remainder ${remainder}.`,
        `Quotient: ${tensQ} + ${onesQ} = ${quotient}, so ${quotient} R ${remainder}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreExactGeneral(qNum: number, rng: Rng): BuiltQuestion {
  const generalDivisors = [13, 14, 16, 17, 18, 19, 21, 22, 23, 24, 26, 28, 32, 35];
  const { dividend, divisor, quotient } = pickExact3By2(rng, generalDivisors);

  return {
    signature: `core-exact:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${dividend} ÷ ${divisor} using long division or chunking.`,
      answerLines: 2,
      answer: formatQuotientRemainder(quotient, 0),
      workingSteps: [
        `${divisor} × ${quotient} = ${dividend} with no remainder.`,
        `Answer: ${quotient}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreInverseCheckRemainder(qNum: number, rng: Rng): BuiltQuestion {
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    13,
    42,
    7,
    35,
  );

  return {
    signature: `core-inv:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `Divide ${dividend} ÷ ${divisor} and verify using (quotient × divisor) + remainder = dividend.`,
      answerLines: 2,
      answer: formatQuotientRemainder(quotient, remainder),
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${quotient} R ${remainder}.`,
        `Check: (${quotient} × ${divisor}) + ${remainder} = ${quotient * divisor} + ${remainder} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCartonsRemainder(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    14,
    36,
    8,
    28,
  );

  return {
    signature: `core-carton:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${student}'s school in ${island.display} packs ${dividend} library books into cartons of ${divisor}. How many full cartons are packed and how many books are left over?`,
      answerLines: 2,
      answer: `${quotient} R ${remainder} (${quotient} full cartons, ${remainder} books left)`,
      workingSteps: [
        `Divide ${dividend} ÷ ${divisor} = ${quotient} R ${remainder}.`,
        `Check: ${quotient} × ${divisor} + ${remainder} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreFerryGroupsRemainder(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    12,
    34,
    9,
    29,
  );

  return {
    signature: `core-packs:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `A market in ${island.display} packs ${dividend} kurumba into crates of ${divisor}. How many full crates are made and how many kurumba remain?`,
      answerLines: 2,
      answer: `${quotient} R ${remainder} (${quotient} full crates, ${remainder} left)`,
      workingSteps: [
        `Calculate ${dividend} ÷ ${divisor} = ${quotient} R ${remainder}.`,
        `${quotient} full crates use ${quotient * divisor} kurumba, leaving ${remainder}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (Interpreting remainders, inverse checks, error spotting)
// ---------------------------------------------------------------------------

function buildChallengeRoundUpFerry(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    16,
    42,
    7,
    26,
  );
  const boatsNeeded = quotient + 1;

  return {
    signature: `chal-up-ferry:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${dividend} students from ${island.display} are travelling by ferry. Each ferry holds ${divisor} seats. What is the minimum number of ferries needed so every student gets a seat?`,
      answerLines: 2,
      answer: `${boatsNeeded} ferries`,
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${quotient} R ${remainder}.`,
        `The remaining ${remainder} student${remainder === 1 ? '' : 's'} need 1 extra ferry, so ${quotient} + 1 = ${boatsNeeded} ferries.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeRoundDownBudget(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    15,
    48,
    7,
    28,
  );

  return {
    signature: `chal-down-mvr:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${formatMvr(dividend)} to buy storybooks costing ${formatMvr(divisor)} each. What is the maximum number of books ${student} can buy, and how much money is left?`,
      answerLines: 2,
      answer: `${quotient} books (${formatMvr(remainder)} left)`,
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${quotient} R ${remainder}.`,
        `You cannot buy a partial book, so ${student} buys ${quotient} books with ${formatMvr(remainder)} left.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMissingDividend(qNum: number, rng: Rng): BuiltQuestion {
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    14,
    39,
    8,
    25,
  );

  return {
    signature: `chal-miss-div:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `When a 3-digit number is divided by ${divisor}, the quotient is ${quotient} and the remainder is ${remainder}. Use the inverse operation to find the number.`,
      answerLines: 2,
      answer: String(dividend),
      workingSteps: [
        `Use dividend = (quotient × divisor) + remainder.`,
        `(${quotient} × ${divisor}) + ${remainder} = ${quotient * divisor} + ${remainder} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeErrorSpotting(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    13,
    35,
    9,
    28,
  );
  const wrongQ = quotient - 1;
  const wrongR = remainder + divisor;

  return {
    signature: `chal-err:${dividend}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote ${dividend} ÷ ${divisor} = ${wrongQ} R ${wrongR}. Explain why this is incorrect and give the true answer.`,
      answerLines: 2,
      answer: `${quotient} R ${remainder}`,
      workingSteps: [
        `The remainder (${wrongR}) cannot be greater than or equal to the divisor (${divisor}).`,
        `One more group of ${divisor} fits into ${wrongR}: ${quotient} R ${remainder}.`,
        `Check: ${quotient} × ${divisor} + ${remainder} = ${dividend}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepCartons(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    15,
    36,
    8,
    24,
  );
  const damaged = rng.int(12, 48);
  const delivered = dividend + damaged;

  return {
    signature: `chal-ms-carton:${delivered}-${damaged}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} receives ${delivered} notebooks, but ${damaged} are damaged by rain. The good notebooks are packed into cartons of ${divisor}. How many full cartons are packed and how many notebooks are left?`,
      answerLines: 2,
      answer: `${quotient} R ${remainder} (${quotient} full cartons, ${remainder} left)`,
      workingSteps: [
        `Good notebooks: ${delivered} − ${damaged} = ${dividend}.`,
        `${dividend} ÷ ${divisor} = ${quotient} R ${remainder}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMultiStepFerryUp(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const { dividend, divisor, quotient, remainder } = pickRemainder3By2(
    rng,
    18,
    40,
    8,
    22,
  );
  const g4 = rng.int(Math.floor(dividend * 0.35), Math.floor(dividend * 0.6));
  const g5 = dividend - g4;
  const trips = quotient + 1;

  return {
    signature: `chal-ms-ferry:${g4}+${g5}/${divisor}`,
    question: {
      id: `nao513-q${qNum}`,
      number: qNum,
      prompt: `${g4} Grade 4 students and ${g5} Grade 5 students from ${island.display} go on an excursion. Each dhoni carries ${divisor} students. How many dhonis are needed altogether?`,
      answerLines: 2,
      answer: `${trips} dhonis`,
      workingSteps: [
        `Total students: ${g4} + ${g5} = ${dividend}.`,
        `${dividend} ÷ ${divisor} = ${quotient} R ${remainder}; round up to ${trips} dhonis.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportDirectFriendly,
    buildSupportChunkingFriendly,
    buildSupportMentalPattern,
    buildSupportFerrySeatsExact,
    buildSupportBookCartonsExact,
    buildSupportInverseExact,
  ],
  core: [
    buildCoreLongDivRemainder,
    buildCoreChunkingRemainder,
    buildCoreExactGeneral,
    buildCoreInverseCheckRemainder,
    buildCoreCartonsRemainder,
    buildCoreFerryGroupsRemainder,
  ],
  challenge: [
    buildChallengeRoundUpFerry,
    buildChallengeRoundDownBudget,
    buildChallengeMissingDividend,
    buildChallengeErrorSpotting,
    buildChallengeMultiStepCartons,
    buildChallengeMultiStepFerryUp,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Divide each 3-digit number by the friendly 2-digit divisor (10, 12, 15, 20, or 25). Check your answers with multiplication.',
  core:
    'Use chunking or long division to divide each 3-digit number by a 2-digit divisor. Write any remainder using R (e.g. 24 R 7).',
  challenge:
    'Solve each 3-digit by 2-digit division problem carefully. Decide whether to round remainders up or down in real-life contexts, and verify with inverse checks.',
};

export const nao513Generator: GeneratorModule = {
  outcomeCode: 'NAO513',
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

      for (let attempt = 0; attempt < 40; attempt++) {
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
        for (const fallback of builders) {
          const candidate = fallback(i + 1, rng);
          if (
            !seenSignatures.has(candidate.signature) &&
            !seenPrompts.has(candidate.question.prompt)
          ) {
            chosen = candidate;
            break;
          }
        }
      }

      if (!chosen) {
        chosen = builder(i + 1, rng);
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
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does subtracting friendly chunks like 10 × divisor make 3-digit by 2-digit division easier?',
        'Why must the remainder always be smaller than the divisor? Give an example.',
        'Describe a real-life situation where you must round a remainder up, and another where you leave it out.',
      ],
    };
  },
};
