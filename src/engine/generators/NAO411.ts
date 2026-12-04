import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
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
 * NAO411 (Grade 4 — Four operations (O)):
 * "Divide up to 3 digits by 1 digit and 4 digits by 1 digit (with remainders)
 * using personal strategies and explain the process."
 *
 * Covers exact & remainder division (formatted `q R r`, never `R 0`),
 * mental ÷10 / ÷100 / ÷1,000, inverse multiplication justification
 * (`quotient × divisor + remainder = dividend`), and Maldivian sharing problems.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const SHARING_ITEMS = [
  { plural: 'kurumba (young coconuts)', container: 'crates', group: 'stalls' },
  { plural: 'exercise books', container: 'packs', group: 'classrooms' },
  { plural: 'pencils', container: 'boxes', group: 'tables' },
  { plural: 'mangoes', container: 'baskets', group: 'families' },
  { plural: 'storybooks', container: 'shelves', group: 'reading corners' },
  { plural: 'tuna tins', container: 'cartons', group: 'shops' },
] as const;

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export function formatDivisionAnswer(quotient: number, remainder: number): string {
  if (remainder === 0) {
    return fmt(quotient);
  }
  return `${fmt(quotient)} R ${remainder}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (3-digit ÷ 1-digit exact, mental ÷10/÷100, inverse)
// ---------------------------------------------------------------------------

function buildSupportExact3By1Low(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(2, 5);
  const minQ = Math.ceil(120 / divisor);
  const maxQ = Math.floor(890 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const dividend = quotient * divisor;

  return {
    signature: `sup-exact-low:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${dividend} ÷ ${divisor}. Show your division steps.`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, 0),
      workingSteps: [
        `Divide ${dividend} by ${divisor} place by place (hundreds, tens, ones).`,
        `Check with multiplication: ${quotient} × ${divisor} = ${dividend}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMentalDiv10_100(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([10, 100] as const);
  const quotient = divisor === 10 ? rng.int(14, 96) : rng.int(12, 85);
  const dividend = quotient * divisor;
  const shift = divisor === 10 ? '1 place' : '2 places';

  return {
    signature: `sup-mental:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Calculate mentally: ${fmt(dividend)} ÷ ${divisor}`,
      answerLines: 1,
      answer: fmt(quotient),
      workingSteps: [
        `Dividing by ${divisor} shifts each digit ${shift} to the right.`,
        `${fmt(dividend)} ÷ ${divisor} = ${quotient}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportInverseCheck(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(3, 9);
  const minQ = Math.ceil(105 / divisor);
  const maxQ = Math.floor(495 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const dividend = quotient * divisor;

  return {
    signature: `sup-inv:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Use the multiplication fact ${quotient} × ${divisor} = ${dividend} to write the answer to ${dividend} ÷ ${divisor}.`,
      answerLines: 1,
      answer: fmt(quotient),
      workingSteps: [
        `Division is the inverse of multiplication.`,
        `Since ${quotient} × ${divisor} = ${dividend}, ${dividend} ÷ ${divisor} = ${quotient}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPartWholeSplit(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([2, 3, 4] as const);
  const leftQ = rng.int(3, 8) * 10; // e.g. 40 * 3 = 120
  const rightQ = rng.int(4, 18);
  const leftPart = leftQ * divisor;
  const rightPart = rightQ * divisor;
  const dividend = leftPart + rightPart;
  const quotient = leftQ + rightQ;

  return {
    signature: `sup-pw-div:${dividend}/${divisor}:${leftPart}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `The part-whole model splits ${dividend} into ${leftPart} and ${rightPart}. Divide each part by ${divisor} to find ${dividend} ÷ ${divisor}.`,
      visual: {
        type: 'part-whole-bond',
        whole: fmt(dividend),
        leftPart: fmt(leftPart),
        rightPart: fmt(rightPart),
        missingSlot: 'none',
        alt: `Part-whole bond splitting ${dividend} into ${leftPart} and ${rightPart} to divide by ${divisor}.`,
      },
      answerLines: 1,
      answer: fmt(quotient),
      workingSteps: [
        `Divide each part by ${divisor}: ${leftPart} ÷ ${divisor} = ${leftQ} and ${rightPart} ÷ ${divisor} = ${rightQ}.`,
        `Add the partial quotients: ${leftQ} + ${rightQ} = ${quotient}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSharingWord(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const ctx = rng.pick(SHARING_ITEMS);
  const divisor = rng.int(3, 8);
  const minQ = Math.ceil(108 / divisor);
  const maxQ = Math.floor(420 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const dividend = quotient * divisor;

  return {
    signature: `sup-share:${ctx.plural}:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `${student} shares ${dividend} ${ctx.plural} equally among ${divisor} ${ctx.group} in ${island.display}. How many does each get?`,
      answerLines: 2,
      answer: `${fmt(quotient)} ${ctx.plural}`,
      workingSteps: [
        `Divide ${dividend} equally by ${divisor}: ${dividend} ÷ ${divisor} = ${quotient}.`,
        `Check: ${quotient} × ${divisor} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportExact3By1High(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(6, 9);
  const minQ = Math.ceil(120 / divisor);
  const maxQ = Math.floor(890 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const dividend = quotient * divisor;

  return {
    signature: `sup-exact-high:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Find the exact quotient: ${dividend} ÷ ${divisor}`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, 0),
      workingSteps: [
        `Divide ${dividend} by ${divisor} using short or long division.`,
        `Verify: ${quotient} × ${divisor} = ${dividend}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (3- & 4-digit ÷ 1-digit with remainders, ÷10/100/1000)
// ---------------------------------------------------------------------------

function buildCore3By1Remainder(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(3, 9);
  const minQ = Math.ceil(110 / divisor);
  const maxQ = Math.floor(960 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const remainder = rng.int(1, divisor - 1);
  const dividend = quotient * divisor + remainder;

  return {
    signature: `core-3by1-rem:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${dividend} ÷ ${divisor}. Write any remainder clearly.`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, remainder),
      workingSteps: [
        `Divide ${dividend} by ${divisor} to get quotient ${quotient} and remainder ${remainder}.`,
        `Check: ${quotient} × ${divisor} + ${remainder} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

function buildCore4By1Remainder(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(3, 9);
  const minQ = Math.ceil(1100 / divisor);
  const maxQ = Math.floor(8900 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const remainder = rng.int(1, divisor - 1);
  const dividend = quotient * divisor + remainder;

  return {
    signature: `core-4by1-rem:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${fmt(dividend)} ÷ ${divisor}. Show your division steps and remainder.`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, remainder),
      workingSteps: [
        `Divide ${fmt(dividend)} by ${divisor}: quotient ${fmt(quotient)}, remainder ${remainder}.`,
        `Check: ${fmt(quotient)} × ${divisor} + ${remainder} = ${fmt(dividend)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMentalPowersOf10(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([10, 100, 1000, 1000] as const);
  const quotient =
    divisor === 1000
      ? rng.int(12, 95)
      : divisor === 100
        ? rng.int(15, 480)
        : rng.int(125, 960);
  const dividend = quotient * divisor;
  const places = divisor === 10 ? '1 place' : divisor === 100 ? '2 places' : '3 places';

  return {
    signature: `core-mental:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Divide mentally using place value: ${fmt(dividend)} ÷ ${fmt(divisor)}`,
      answerLines: 1,
      answer: fmt(quotient),
      workingSteps: [
        `Dividing by ${fmt(divisor)} shifts every digit ${places} to the right.`,
        `${fmt(dividend)} ÷ ${fmt(divisor)} = ${fmt(quotient)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreInverseJustification(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(4, 9);
  const minQ = Math.ceil(180 / divisor);
  const maxQ = Math.floor(880 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const remainder = rng.int(1, divisor - 1);
  const dividend = quotient * divisor + remainder;

  return {
    signature: `core-inv:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${dividend} ÷ ${divisor} and justify your answer using inverse multiplication.`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, remainder),
      workingSteps: [
        `${dividend} ÷ ${divisor} = ${formatDivisionAnswer(quotient, remainder)}.`,
        `Justification: ${quotient} × ${divisor} + ${remainder} = ${quotient * divisor} + ${remainder} = ${dividend}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSharingWordRemainder(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const ctx = rng.pick(SHARING_ITEMS);
  const divisor = rng.int(4, 9);
  const minQ = Math.ceil(150 / divisor);
  const maxQ = Math.floor(850 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const remainder = rng.int(1, divisor - 1);
  const dividend = quotient * divisor + remainder;

  return {
    signature: `core-share:${ctx.plural}:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `${student} packs ${dividend} ${ctx.plural} equally into ${divisor} ${ctx.container} in ${island.display}. How many go in each, and how many are left over?`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, remainder),
      workingSteps: [
        `Calculate ${dividend} ÷ ${divisor} = ${formatDivisionAnswer(quotient, remainder)}.`,
        `Each gets ${quotient}, with ${remainder} left over (${quotient} × ${divisor} + ${remainder} = ${dividend}).`,
      ],
      marks: 2,
    },
  };
}

function buildCore4By1Exact(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(3, 8);
  const minQ = Math.ceil(1200 / divisor);
  const maxQ = Math.floor(8400 / divisor);
  const quotient = rng.int(minQ, maxQ);
  const dividend = quotient * divisor;

  return {
    signature: `core-4by1-exact:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Divide ${fmt(dividend)} by ${divisor}. Show your working clearly.`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, 0),
      workingSteps: [
        `Divide ${fmt(dividend)} by ${divisor} to get ${fmt(quotient)} with no remainder.`,
        `Check: ${fmt(quotient)} × ${divisor} = ${fmt(dividend)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (interpreting remainders, missing dividend, 0-in-Q)
// ---------------------------------------------------------------------------

function buildChallengeInterpretRemainderUp(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const capacity = rng.int(6, 9);
  const fullBoats = rng.int(18, 45);
  const extra = rng.int(1, capacity - 1);
  const totalPeople = fullBoats * capacity + extra;
  const tripsNeeded = fullBoats + 1;

  return {
    signature: `chal-rem-up:${totalPeople}/${capacity}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `${totalPeople} students from ${island.display} are going on a field trip by speedboat. Each boat holds ${capacity} students. What is the smallest number of boat trips needed for everyone?`,
      answerLines: 2,
      answer: `${tripsNeeded} trips`,
      workingSteps: [
        `Divide: ${totalPeople} ÷ ${capacity} = ${formatDivisionAnswer(fullBoats, extra)}.`,
        `The remaining ${extra} student${extra === 1 ? '' : 's'} still need a boat, so round up to ${tripsNeeded} trips.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeInterpretRemainderDown(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const ctx = rng.pick(SHARING_ITEMS);
  const perPack = rng.int(5, 9);
  const fullPacks = rng.int(24, 65);
  const leftover = rng.int(1, perPack - 1);
  const totalItems = fullPacks * perPack + leftover;

  return {
    signature: `chal-rem-down:${ctx.plural}:${totalItems}/${perPack}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${totalItems} ${ctx.plural} in ${island.display} and puts exactly ${perPack} into each gift pack. How many complete gift packs can ${student} make?`,
      answerLines: 2,
      answer: `${fullPacks} packs`,
      workingSteps: [
        `Divide: ${totalItems} ÷ ${perPack} = ${formatDivisionAnswer(fullPacks, leftover)}.`,
        `Only ${fullPacks} complete packs can be made; ${leftover} left over is not enough for another pack.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingDividend(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(4, 9);
  const quotient = rng.int(145, 785);
  const remainder = rng.int(1, divisor - 1);
  const dividend = quotient * divisor + remainder;

  return {
    signature: `chal-miss-div:${quotient}x${divisor}+${remainder}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `A mystery number divided by ${divisor} gives ${formatDivisionAnswer(quotient, remainder)}. Use inverse multiplication to find the mystery number.`,
      answerLines: 2,
      answer: fmt(dividend),
      workingSteps: [
        `Use dividend = quotient × divisor + remainder.`,
        `${quotient} × ${divisor} + ${remainder} = ${fmt(quotient * divisor)} + ${remainder} = ${fmt(dividend)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallenge4By1InternalZero(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.int(4, 9);
  const hundreds = rng.int(2, 9);
  const ones = rng.int(2, 9);
  const quotient = hundreds * 100 + ones; // e.g., 407, 608
  const remainder = rng.int(1, divisor - 1);
  const dividend = quotient * divisor + remainder;

  return {
    signature: `chal-4by1-zero:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${fmt(dividend)} ÷ ${divisor} carefully (watch for a zero in the quotient) and check with multiplication.`,
      answerLines: 2,
      answer: formatDivisionAnswer(quotient, remainder),
      workingSteps: [
        `Divide ${fmt(dividend)} by ${divisor}: ${formatDivisionAnswer(quotient, remainder)}.`,
        `Check: ${quotient} × ${divisor} + ${remainder} = ${fmt(dividend)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSpotError(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const divisor = rng.int(4, 8);
  const trueQ = rng.int(125, 395);
  const trueR = rng.int(1, divisor - 1);
  const dividend = trueQ * divisor + trueR;
  // Student stopped one group short, leaving remainder >= divisor
  const wrongQ = trueQ - 1;
  const wrongR = trueR + divisor;

  return {
    signature: `chal-spot:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote ${dividend} ÷ ${divisor} = ${wrongQ} R ${wrongR}. Explain the mistake and write the correct answer.`,
      answerLines: 2,
      answer: formatDivisionAnswer(trueQ, trueR),
      workingSteps: [
        `A remainder must always be less than the divisor (${wrongR} ≥ ${divisor}).`,
        `One more group of ${divisor} fits in, giving ${formatDivisionAnswer(trueQ, trueR)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMentalMissingDivisor(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const divisor = rng.pick([10, 100, 1000] as const);
  const quotient =
    divisor === 1000 ? rng.int(14, 89) : rng.int(23, 465);
  const dividend = quotient * divisor;

  return {
    signature: `chal-mental-miss:${dividend}/${divisor}`,
    question: {
      id: `nao411-q${qNum}`,
      number: qNum,
      prompt: `Find the missing power of 10: ${fmt(dividend)} ÷ ___ = ${fmt(quotient)}`,
      answerLines: 1,
      answer: fmt(divisor),
      workingSteps: [
        `Compare place values of ${fmt(dividend)} and ${fmt(quotient)}.`,
        `${fmt(dividend)} ÷ ${fmt(divisor)} = ${fmt(quotient)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportExact3By1Low,
    buildSupportMentalDiv10_100,
    buildSupportInverseCheck,
    buildSupportPartWholeSplit,
    buildSupportSharingWord,
    buildSupportExact3By1High,
  ],
  core: [
    buildCore3By1Remainder,
    buildCore4By1Remainder,
    buildCoreMentalPowersOf10,
    buildCoreInverseJustification,
    buildCoreSharingWordRemainder,
    buildCore4By1Exact,
  ],
  challenge: [
    buildChallengeInterpretRemainderUp,
    buildChallengeInterpretRemainderDown,
    buildChallengeMissingDividend,
    buildChallenge4By1InternalZero,
    buildChallengeSpotError,
    buildChallengeMentalMissingDivisor,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Divide each 3-digit number carefully and use mental place-value shifts for ÷10 and ÷100. Check answers with multiplication.',
  core:
    'Calculate each 3- and 4-digit division with remainders, divide mentally by 10, 100, or 1,000, and justify using inverse multiplication.',
  challenge:
    'Interpret remainders carefully in real-life contexts, solve missing-dividend puzzles, and spot division errors using quotient × divisor + remainder.',
};

export const nao411Generator: GeneratorModule = {
  outcomeCode: 'NAO411',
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

      for (let attempt = 0; attempt < 30; attempt++) {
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
          const candidate = fallbackBuilder(i + 1, rng);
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
        'How does checking quotient × divisor + remainder = dividend help you catch division mistakes?',
        'Why must a remainder always be smaller than the divisor? Give an example.',
        'Describe a real-life situation where you must round UP because of a remainder, and one where you ignore the remainder.',
      ],
    };
  },
};
