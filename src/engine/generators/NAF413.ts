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
 * NAF413 (Grade 4 — Four operations (O)):
 * "Explore number patterns resulting from performing multiplication and division
 * and create and describe patterns."
 *
 * Covers continuing multiplication & exact division sequences, finding missing
 * interior/initial terms, stating rules, number-line multiplicative jumps,
 * Maldivian ferry/trade contexts, and Challenge multi-step / distant-term rules.
 * Guarantees exact integer division in ALL division sequences.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function buildMultSeq(start: number, factor: number, length: number): number[] {
  const terms = [start];
  for (let i = 1; i < length; i++) {
    terms.push(terms[i - 1] * factor);
  }
  return terms;
}

/**
 * Builds an exact integer division sequence of `length` terms by constructing
 * backwards from `endTerm` so every step divides evenly with zero remainder.
 */
function buildExactDivSeq(
  endTerm: number,
  divisor: number,
  length: number,
): number[] {
  const rev = [endTerm];
  for (let i = 1; i < length; i++) {
    rev.push(rev[i - 1] * divisor);
  }
  return rev.reverse();
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportContinueMult(qNum: number, rng: Rng): BuiltQuestion {
  const factor = rng.pick([2, 3, 5, 10] as const);
  const start =
    factor === 10
      ? rng.int(2, 9)
      : factor === 5
        ? rng.int(1, 4)
        : factor === 3
          ? rng.int(1, 5)
          : rng.int(2, 9);
  const seq = buildMultSeq(start, factor, 6);
  const shown = seq.slice(0, 4).map(fmt).join(', ');
  const nextTwo = `${fmt(seq[4])}, ${fmt(seq[5])}`;

  return {
    signature: `sup-cont-mul:${start}x${factor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Continue the multiplication pattern by writing the next two terms: ${shown}, ___, ___`,
      answerLines: 1,
      answer: nextTwo,
      workingSteps: [
        `Rule: multiply each term by ${factor} (×${factor}).`,
        `${fmt(seq[3])} × ${factor} = ${fmt(seq[4])}, then ${fmt(seq[4])} × ${factor} = ${fmt(seq[5])}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportStateRuleMult(qNum: number, rng: Rng): BuiltQuestion {
  const factor = rng.pick([2, 3, 4, 5, 10] as const);
  const start =
    factor >= 5 ? rng.int(1, 4) : rng.int(2, 7);
  const seq = buildMultSeq(start, factor, 4);

  return {
    signature: `sup-rule-mul:${start}x${factor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Describe the rule for this number pattern: ${seq.map(fmt).join(', ')}`,
      answerLines: 1,
      answer: `Multiply by ${factor} (×${factor})`,
      workingSteps: [
        `Compare consecutive terms: ${seq[1]} ÷ ${seq[0]} = ${factor}.`,
        `Each term is multiplied by ${factor} to get the next term.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportContinueDiv(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([2, 10] as const);
  const endTerm = divisor === 10 ? rng.int(2, 9) : rng.int(2, 7);
  const seq = buildExactDivSeq(endTerm, divisor, 5);
  const shown = seq.slice(0, 3).map(fmt).join(', ');
  const nextTwo = `${fmt(seq[3])}, ${fmt(seq[4])}`;

  return {
    signature: `sup-cont-div:${seq[0]}/${divisor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Continue the division pattern by writing the next two terms: ${shown}, ___, ___`,
      answerLines: 1,
      answer: nextTwo,
      workingSteps: [
        `Rule: divide each term by ${divisor} (÷${divisor}).`,
        `${fmt(seq[2])} ÷ ${divisor} = ${fmt(seq[3])}, then ${fmt(seq[3])} ÷ ${divisor} = ${fmt(seq[4])}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLinePattern(qNum: number, rng: Rng): BuiltQuestion {
  const start = rng.pick([2, 3, 4, 5, 6] as const);
  const seq = buildMultSeq(start, 2, 4); // e.g., 3, 6, 12, 24
  const jumps = [
    { from: seq[0], to: seq[1], label: '×2' },
    { from: seq[1], to: seq[2], label: '×2' },
    { from: seq[2], to: seq[3], label: '×2' },
  ];
  const step = start <= 3 ? 2 : 4;
  const max = Math.ceil(seq[3] / step) * step;

  return {
    signature: `sup-nl-pat:${start}x2`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Follow the ×2 jumps on the number line starting at ${seq[0]}. What is the missing landing number?`,
      visual: {
        type: 'number-line',
        min: 0,
        max,
        step,
        jumps,
        markers: [{ value: seq[3], label: '?', hidden: true }],
        alt: `Number line showing doubling jumps from ${seq[0]} to ${seq[1]} to ${seq[2]} to a hidden value.`,
      },
      answerLines: 1,
      answer: fmt(seq[3]),
      workingSteps: [
        `Each jump doubles the number: ${seq[0]} → ${seq[1]} → ${seq[2]}.`,
        `Final jump: ${seq[2]} × 2 = ${seq[3]}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportContextPattern(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const start = rng.int(3, 8);
  const seq = buildMultSeq(start, 2, 5);

  return {
    signature: `sup-ctx:${start}x2`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `For a reading challenge in ${island.display}, ${student} reads ${seq[0]} pages on Day 1 and doubles the pages each day (${seq.slice(0, 3).join(', ')}, ...). How many pages will ${student} read on Day 5?`,
      answerLines: 2,
      answer: `${seq[4]} pages`,
      workingSteps: [
        `Rule: ×2 each day → Day 1: ${seq[0]}, Day 2: ${seq[1]}, Day 3: ${seq[2]}.`,
        `Day 4: ${seq[3]}, Day 5: ${seq[4]} pages.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportCreateSequence(qNum: number, rng: Rng): BuiltQuestion {
  const factor = rng.pick([2, 3, 5] as const);
  const start = factor === 5 ? rng.int(2, 6) : rng.int(3, 9);
  const seq = buildMultSeq(start, factor, 4);

  return {
    signature: `sup-create:${start}x${factor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Start at ${start} and use the rule "multiply by ${factor}" to write the first 4 terms of the pattern.`,
      answerLines: 1,
      answer: seq.map(fmt).join(', '),
      workingSteps: [
        `Start with ${start}, then multiply by ${factor} three times.`,
        `Pattern: ${seq.map(fmt).join(', ')}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreMissingTermMult(qNum: number, rng: Rng): BuiltQuestion {
  const factor = rng.pick([2, 3, 4, 5, 10] as const);
  const start =
    factor === 10
      ? rng.int(3, 15)
      : factor >= 4
        ? rng.int(2, 5)
        : rng.int(2, 8);
  const seq = buildMultSeq(start, factor, 5);
  const hideIdx = rng.pick([2, 3] as const);
  const display = seq
    .map((val, idx) => (idx === hideIdx ? '___' : fmt(val)))
    .join(', ');

  return {
    signature: `core-miss-mul:${start}x${factor}:h${hideIdx}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Find the missing term in this multiplication pattern: ${display}`,
      answerLines: 1,
      answer: fmt(seq[hideIdx]),
      workingSteps: [
        `Find the rule from adjacent terms: ${fmt(seq[1])} ÷ ${fmt(seq[0])} = ${factor} (rule: ×${factor}).`,
        `Missing term: ${fmt(seq[hideIdx - 1])} × ${factor} = ${fmt(seq[hideIdx])}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreMissingTermDiv(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([2, 3, 4, 5, 10] as const);
  const endTerm =
    divisor === 10 ? rng.int(2, 9) : divisor >= 4 ? rng.int(2, 5) : rng.int(2, 8);
  const seq = buildExactDivSeq(endTerm, divisor, 5);
  const hideIdx = rng.pick([1, 2, 3] as const);
  const display = seq
    .map((val, idx) => (idx === hideIdx ? '___' : fmt(val)))
    .join(', ');

  return {
    signature: `core-miss-div:${seq[0]}/${divisor}:h${hideIdx}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Find the missing term in this division pattern: ${display}`,
      answerLines: 1,
      answer: fmt(seq[hideIdx]),
      workingSteps: [
        `Identify the exact division rule: divide by ${divisor} (÷${divisor}).`,
        `Missing term: ${fmt(seq[hideIdx - 1])} ÷ ${divisor} = ${fmt(seq[hideIdx])}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRuleAndNextDiv(qNum: number, rng: Rng): BuiltQuestion {
  const divisor = rng.pick([2, 3, 4, 5] as const);
  const endTerm = divisor >= 4 ? rng.int(2, 6) : rng.int(3, 9);
  const seq = buildExactDivSeq(endTerm, divisor, 5);
  const shown = seq.slice(0, 4).map(fmt).join(', ');

  return {
    signature: `core-rule-div:${seq[0]}/${divisor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `State the rule and find the next term: ${shown}, ___`,
      answerLines: 1,
      answer: `Rule: ÷${divisor}; Next: ${fmt(seq[4])}`,
      workingSteps: [
        `Check ratio: ${fmt(seq[0])} ÷ ${fmt(seq[1])} = ${divisor}, so the rule is ÷${divisor}.`,
        `Next term: ${fmt(seq[3])} ÷ ${divisor} = ${fmt(seq[4])}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRuleAndNextMult(qNum: number, rng: Rng): BuiltQuestion {
  const factor = rng.pick([3, 4, 5, 6] as const);
  const start = rng.int(2, 6);
  const seq = buildMultSeq(start, factor, 5);
  const shown = seq.slice(0, 4).map(fmt).join(', ');

  return {
    signature: `core-rule-mul:${start}x${factor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `State the rule and find the next term: ${shown}, ___`,
      answerLines: 1,
      answer: `Rule: ×${factor}; Next: ${fmt(seq[4])}`,
      workingSteps: [
        `Check ratio: ${fmt(seq[1])} ÷ ${fmt(seq[0])} = ${factor}, so the rule is ×${factor}.`,
        `Next term: ${fmt(seq[3])} × ${factor} = ${fmt(seq[4])}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreContextTradeFerry(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const isDiv = rng.bool(0.5);

  if (isDiv) {
    const endTerm = rng.int(5, 15);
    const seq = buildExactDivSeq(endTerm, 2, 5);
    return {
      signature: `core-ctx-div:${seq[0]}/2`,
      question: {
        id: `naf413-q${qNum}`,
        number: qNum,
        prompt: `A tuna-packing depot in ${island.display} starts with ${fmt(seq[0])} tins and ships half of the remaining stock each day (${seq.slice(0, 3).map(fmt).join(', ')}, ...). How many tins remain on Day 5?`,
        answerLines: 2,
        answer: `${fmt(seq[4])} tins`,
        workingSteps: [
          `Rule: divide by 2 each day (÷2).`,
          `Day 4: ${fmt(seq[3])}, Day 5: ${fmt(seq[4])} tins.`,
        ],
        marks: 2,
      },
    };
  }

  const start = rng.int(4, 12);
  const factor = rng.pick([2, 3] as const);
  const seq = buildMultSeq(start, factor, 5);
  return {
    signature: `core-ctx-mul:${start}x${factor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `During a holiday week in ${island.display}, ferry bookings follow a ×${factor} pattern starting at ${seq[0]} passengers on Day 1 (${seq.slice(0, 3).map(fmt).join(', ')}, ...). How many passengers are booked on Day 5?`,
      answerLines: 2,
      answer: `${fmt(seq[4])} passengers`,
      workingSteps: [
        `Multiply by ${factor} each day: ${seq.slice(0, 4).map(fmt).join(', ')}.`,
        `Day 5: ${fmt(seq[3])} × ${factor} = ${fmt(seq[4])} passengers.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMissingFirstTerm(qNum: number, rng: Rng): BuiltQuestion {
  const isMult = rng.bool(0.5);
  if (isMult) {
    const factor = rng.pick([2, 3, 4, 5] as const);
    const start = rng.int(2, 9);
    const seq = buildMultSeq(start, factor, 4);
    return {
      signature: `core-first-mul:${start}x${factor}`,
      question: {
        id: `naf413-q${qNum}`,
        number: qNum,
        prompt: `Work backwards to find the missing first term: ___, ${seq.slice(1).map(fmt).join(', ')}`,
        answerLines: 1,
        answer: fmt(seq[0]),
        workingSteps: [
          `Forward rule is ×${factor}, so work backwards using ÷${factor}.`,
          `First term: ${fmt(seq[1])} ÷ ${factor} = ${fmt(seq[0])}.`,
        ],
        marks: 2,
      },
    };
  }

  const divisor = rng.pick([2, 3, 5] as const);
  const endTerm = rng.int(2, 8);
  const seq = buildExactDivSeq(endTerm, divisor, 4);
  return {
    signature: `core-first-div:${seq[0]}/${divisor}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Work backwards to find the missing first term: ___, ${seq.slice(1).map(fmt).join(', ')}`,
      answerLines: 1,
      answer: fmt(seq[0]),
      workingSteps: [
        `Forward rule is ÷${divisor}, so work backwards using ×${divisor}.`,
        `First term: ${fmt(seq[1])} × ${divisor} = ${fmt(seq[0])}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeMultiStepRule(qNum: number, rng: Rng): BuiltQuestion {
  const mult = rng.pick([2, 3] as const);
  const offset = rng.pick([1, 2, -1, -2] as const);
  const start = rng.int(3, 8);
  const seq = [start];
  for (let i = 1; i < 5; i++) {
    seq.push(seq[i - 1] * mult + offset);
  }
  const offsetText = offset > 0 ? `+ ${offset}` : `− ${Math.abs(offset)}`;
  const shown = seq.slice(0, 4).map(fmt).join(', ');

  return {
    signature: `chal-multistep:${start}:${mult}:${offset}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `This pattern uses the two-step rule "×${mult}, then ${offsetText}". Find the 5th term: ${shown}, ___`,
      answerLines: 2,
      answer: fmt(seq[4]),
      workingSteps: [
        `Apply the rule to the 4th term (${fmt(seq[3])}): ${fmt(seq[3])} × ${mult} = ${fmt(seq[3] * mult)}.`,
        `Then ${offsetText}: ${fmt(seq[3] * mult)} ${offsetText} = ${fmt(seq[4])}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDistantTerm(qNum: number, rng: Rng): BuiltQuestion {
  const factor = rng.pick([2, 3, 10] as const);
  const targetPos = factor === 2 ? 7 : 6;
  const start = factor === 10 ? rng.int(2, 7) : rng.int(2, 6);
  const seq = buildMultSeq(start, factor, targetPos);
  const shown = seq.slice(0, 4).map(fmt).join(', ');

  return {
    signature: `chal-distant:${start}x${factor}:t${targetPos}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Find the ${targetPos}th term of the pattern: ${shown}, ...`,
      answerLines: 2,
      answer: fmt(seq[targetPos - 1]),
      workingSteps: [
        `Rule is ×${factor}: 5th term = ${fmt(seq[4])}, 6th term = ${fmt(seq[5])}.`,
        targetPos === 7
          ? `7th term = ${fmt(seq[5])} × ${factor} = ${fmt(seq[6])}.`
          : `So the 6th term is ${fmt(seq[5])}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeAlternatingMultDiv(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Alternating ×m, ÷d where d divides m so every term stays an exact integer!
  const pair = rng.pick([
    { mult: 4, div: 2 },
    { mult: 6, div: 2 },
    { mult: 6, div: 3 },
    { mult: 10, div: 2 },
    { mult: 8, div: 4 },
  ] as const);
  const start = rng.int(3, 9);
  const seq = [start];
  for (let i = 1; i < 6; i++) {
    const prev = seq[i - 1];
    seq.push(i % 2 === 1 ? prev * pair.mult : prev / pair.div);
  }
  const shown = seq.slice(0, 4).map(fmt).join(', ');
  const nextTwo = `${fmt(seq[4])}, ${fmt(seq[5])}`;

  return {
    signature: `chal-alt:${start}x${pair.mult}/${pair.div}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Find the next two terms in this alternating rule (×${pair.mult}, then ÷${pair.div}): ${shown}, ___, ___`,
      answerLines: 2,
      answer: nextTwo,
      workingSteps: [
        `5th term (×${pair.mult}): ${fmt(seq[3])} × ${pair.mult} = ${fmt(seq[4])}.`,
        `6th term (÷${pair.div}): ${fmt(seq[4])} ÷ ${pair.div} = ${fmt(seq[5])}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeExactDivMultiStep(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // Construct backwards for rule "÷2, then +add" so every division is exact!
  const add = rng.pick([2, 4, 6] as const);
  const last = rng.int(6, 14) * 2; // even
  // If next = prev / 2 + add, then prev = (next - add) * 2 (always even!)
  const rev = [last];
  for (let i = 1; i < 5; i++) {
    rev.push((rev[i - 1] - add) * 2);
  }
  const seq = rev.reverse();
  const shown = seq.slice(0, 4).map(fmt).join(', ');

  return {
    signature: `chal-divstep:${seq[0]}:+${add}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `Use the two-step rule "÷2, then +${add}" to find the 5th term: ${shown}, ___`,
      answerLines: 2,
      answer: fmt(seq[4]),
      workingSteps: [
        `Divide the 4th term by 2: ${fmt(seq[3])} ÷ 2 = ${fmt(seq[3] / 2)}.`,
        `Add ${add}: ${fmt(seq[3] / 2)} + ${add} = ${fmt(seq[4])}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSpotWrongTerm(qNum: number, rng: Rng): BuiltQuestion {
  const isDiv = rng.bool(0.5);
  let seq: number[];
  let ruleText: string;

  if (isDiv) {
    const divisor = rng.pick([2, 3] as const);
    const endTerm = rng.int(3, 8);
    seq = buildExactDivSeq(endTerm, divisor, 5);
    ruleText = `÷${divisor}`;
  } else {
    const factor = rng.pick([2, 3, 4] as const);
    const start = rng.int(2, 6);
    seq = buildMultSeq(start, factor, 5);
    ruleText = `×${factor}`;
  }

  const wrongIdx = 3; // 4th term
  const wrongVal = seq[wrongIdx] + (isDiv ? 2 : 4);
  const displayed = seq
    .map((v, idx) => (idx === wrongIdx ? fmt(wrongVal) : fmt(v)))
    .join(', ');

  return {
    signature: `chal-wrong:${seq[0]}:${ruleText}`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `One term in this pattern is wrong: ${displayed}. Identify the wrong term and write the correct number.`,
      answerLines: 2,
      answer: `${fmt(wrongVal)} should be ${fmt(seq[wrongIdx])}`,
      workingSteps: [
        `From the first three terms, the rule is ${ruleText}.`,
        `Applying ${ruleText} to ${fmt(seq[2])} gives ${fmt(seq[wrongIdx])}, not ${fmt(wrongVal)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeContextDistant(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const endTerm = rng.int(3, 7);
  const seq = buildExactDivSeq(endTerm, 2, 6);

  return {
    signature: `chal-ctx-dist:${seq[0]}/2`,
    question: {
      id: `naf413-q${qNum}`,
      number: qNum,
      prompt: `A school garden project in ${island.display} starts with ${fmt(seq[0])} coconut seedlings and plants half of the remaining seedlings each week (${seq.slice(0, 3).map(fmt).join(', ')}, ...). How many seedlings are left at the start of Week 6?`,
      answerLines: 2,
      answer: `${fmt(seq[5])} seedlings`,
      workingSteps: [
        `Rule is ÷2 each week: Week 4 = ${fmt(seq[3])}, Week 5 = ${fmt(seq[4])}.`,
        `Week 6 = ${fmt(seq[4])} ÷ 2 = ${fmt(seq[5])} seedlings.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportContinueMult,
    buildSupportStateRuleMult,
    buildSupportContinueDiv,
    buildSupportNumberLinePattern,
    buildSupportContextPattern,
    buildSupportCreateSequence,
  ],
  core: [
    buildCoreMissingTermMult,
    buildCoreMissingTermDiv,
    buildCoreRuleAndNextDiv,
    buildCoreRuleAndNextMult,
    buildCoreContextTradeFerry,
    buildCoreMissingFirstTerm,
  ],
  challenge: [
    buildChallengeMultiStepRule,
    buildChallengeDistantTerm,
    buildChallengeAlternatingMultDiv,
    buildChallengeExactDivMultiStep,
    buildChallengeSpotWrongTerm,
    buildChallengeContextDistant,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Identify the multiplication or division rule in each pattern and write the next terms accurately.',
  core:
    'Find missing terms, describe multiplication and division rules, and work backwards when the first term is missing.',
  challenge:
    'Apply multi-step and alternating rules, predict distant terms, and spot errors in multiplication and division sequences.',
};

export const naf413Generator: GeneratorModule = {
  outcomeCode: 'NAF413',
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
        'How can you quickly tell the difference between an addition pattern and a multiplication pattern?',
        'Why do we use multiplication when working backwards to find a missing earlier term in a division pattern?',
        'Create your own 4-term exact division pattern and explain how you made sure every step had no remainder.',
      ],
    };
  },
};
