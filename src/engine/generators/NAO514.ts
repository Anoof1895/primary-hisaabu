import { MALDIVIAN_STUDENTS } from '../../data/maldivesContext';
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
 * NAO514 (Grade 5 — Four operations (O)):
 * "Explore the use of brackets and the order of operations to write number sentences."
 *
 * - Support: single pair of round brackets `()`.
 * - Core: mixed operations using BODMAS/PEMDAS with `()` and `[]`.
 * - Challenge: nested `[]` and `()` expressions AND "insert brackets `( )` to make
 *   the equation true" tasks (guaranteed unbracketed value !== target).
 *
 * Strictly guarantees exact integer division and non-negative Grade 5 intermediate
 * and final values everywhere.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (Single pair of `()` brackets)
// ---------------------------------------------------------------------------

function buildSupportParenAddMul(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(4, 18);
  const b = rng.int(3, 15);
  const c = rng.int(2, 9);
  const inner = a + b;
  const result = inner * c;
  const leftFirst = rng.bool(0.5);
  const expr = leftFirst ? `(${a} + ${b}) × ${c}` : `${c} × (${a} + ${b})`;

  return {
    signature: `sup-am:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 1,
      answer: formatNumber(result),
      workingSteps: [
        `Calculate inside brackets first: ${a} + ${b} = ${inner}.`,
        `Multiply: ${leftFirst ? `${inner} × ${c}` : `${c} × ${inner}`} = ${formatNumber(result)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportParenSubMul(qNum: number, rng: Rng): BuiltQuestion {
  const b = rng.int(3, 14);
  const diff = rng.int(3, 16);
  const a = b + diff;
  const c = rng.int(2, 9);
  const result = diff * c;
  const expr = `(${a} − ${b}) × ${c}`;

  return {
    signature: `sup-sm:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 1,
      answer: formatNumber(result),
      workingSteps: [
        `Solve inside brackets first: ${a} − ${b} = ${diff}.`,
        `Multiply: ${diff} × ${c} = ${formatNumber(result)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportParenAddDiv(qNum: number, rng: Rng): BuiltQuestion {
  const c = rng.int(3, 9);
  const quotient = rng.int(4, 14);
  const sum = c * quotient;
  const a = rng.int(Math.max(4, Math.floor(sum * 0.25)), Math.floor(sum * 0.75));
  const b = sum - a;
  const expr = `(${a} + ${b}) ÷ ${c}`;

  return {
    signature: `sup-ad:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 1,
      answer: formatNumber(quotient),
      workingSteps: [
        `Add inside brackets first: ${a} + ${b} = ${sum}.`,
        `Divide: ${sum} ÷ ${c} = ${quotient}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportParenSubDiv(qNum: number, rng: Rng): BuiltQuestion {
  const c = rng.int(3, 9);
  const quotient = rng.int(3, 12);
  const diff = c * quotient;
  const b = rng.int(5, 25);
  const a = diff + b;
  const expr = `(${a} − ${b}) ÷ ${c}`;

  return {
    signature: `sup-sd:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 1,
      answer: formatNumber(quotient),
      workingSteps: [
        `Subtract inside brackets first: ${a} − ${b} = ${diff}.`,
        `Divide: ${diff} ÷ ${c} = ${quotient}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportOuterAddSubParen(qNum: number, rng: Rng): BuiltQuestion {
  const b = rng.int(3, 9);
  const c = rng.int(2, 8);
  const prod = b * c;
  const useSub = rng.bool(0.5);

  if (useSub) {
    const a = prod + rng.int(8, 45);
    const result = a - prod;
    const expr = `${a} − (${b} × ${c})`;
    return {
      signature: `sup-osub:${expr}`,
      question: {
        id: `nao514-q${qNum}`,
        number: qNum,
        prompt: `Evaluate: ${expr}`,
        answerLines: 1,
        answer: formatNumber(result),
        workingSteps: [
          `Solve inside brackets first: ${b} × ${c} = ${prod}.`,
          `Subtract: ${a} − ${prod} = ${result}.`,
        ],
        marks: 1,
      },
    };
  }

  const a = rng.int(10, 45);
  const result = a + prod;
  const expr = `${a} + (${b} × ${c})`;
  return {
    signature: `sup-oadd:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 1,
      answer: formatNumber(result),
      workingSteps: [
        `Solve inside brackets first: ${b} × ${c} = ${prod}.`,
        `Add: ${a} + ${prod} = ${result}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMvrReceipt(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const item1 = rng.int(12, 35);
  const item2 = rng.int(8, 25);
  const qty = rng.int(2, 5);
  const pairCost = item1 + item2;
  const total = pairCost * qty;
  const expr = `(${item1} + ${item2}) × ${qty}`;

  return {
    signature: `sup-mvr:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `${student}'s shop receipt is written as ${expr} MVR. Evaluate the expression to find the total bill.`,
      answerLines: 2,
      answer: formatMvr(total),
      workingSteps: [
        `Add inside brackets: ${item1} + ${item2} = ${pairCost}.`,
        `Multiply by ${qty}: ${pairCost} × ${qty} = ${formatMvr(total)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (Mixed BODMAS with `()` and `[]`)
// ---------------------------------------------------------------------------

function buildCoreBodmasNoBrackets(qNum: number, rng: Rng): BuiltQuestion {
  const useDiv = rng.bool(0.5);

  if (useDiv) {
    const c = rng.int(2, 9);
    const q = rng.int(3, 12);
    const b = c * q;
    const d = rng.int(2, 6);
    const prod = q * d;
    const a = rng.int(10, 40);
    const result = a + prod;
    const expr = `${a} + ${b} ÷ ${c} × ${d}`;
    return {
      signature: `core-nb-div:${expr}`,
      question: {
        id: `nao514-q${qNum}`,
        number: qNum,
        prompt: `Apply the order of operations to evaluate: ${expr}`,
        answerLines: 2,
        answer: formatNumber(result),
        workingSteps: [
          `Divide and multiply left to right: ${b} ÷ ${c} = ${q}, then ${q} × ${d} = ${prod}.`,
          `Add: ${a} + ${prod} = ${formatNumber(result)}.`,
        ],
        marks: 2,
      },
    };
  }

  const b = rng.int(4, 12);
  const c = rng.int(3, 9);
  const prod = b * c;
  const a = rng.int(15, 50);
  const d = rng.int(5, a + prod - 2);
  const result = a + prod - d;
  const expr = `${a} + ${b} × ${c} − ${d}`;

  return {
    signature: `core-nb-mul:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Apply the order of operations to evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Multiply first: ${b} × ${c} = ${prod}.`,
        `Add then subtract left to right: ${a} + ${prod} = ${a + prod}; ${a + prod} − ${d} = ${formatNumber(result)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSquareAndRoundAdd(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(6, 20);
  const b = rng.int(3, 9);
  const c = rng.int(2, 7);
  const inner = b * c;
  const bracket = a + inner;
  const d = rng.int(4, bracket - 2);
  const result = bracket - d;
  const expr = `[${a} + (${b} × ${c})] − ${d}`;

  return {
    signature: `core-sr-add:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Round brackets first: ${b} × ${c} = ${inner}.`,
        `Square brackets next: ${a} + ${inner} = ${bracket}.`,
        `Subtract: ${bracket} − ${d} = ${formatNumber(result)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSquareAndRoundDiv(qNum: number, rng: Rng): BuiltQuestion {
  const d = rng.int(2, 8);
  const c = rng.int(2, 6);
  const sumStep = rng.int(3, 12);
  // Ensure (a + b) * c is a multiple of d by making (a + b) a multiple of d
  const sum = d * sumStep;
  const a = rng.int(Math.max(2, Math.floor(sum * 0.3)), Math.floor(sum * 0.7));
  const b = sum - a;
  const bracket = sum * c;
  const result = bracket / d;
  const expr = `[(${a} + ${b}) × ${c}] ÷ ${d}`;

  return {
    signature: `core-sr-div:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Round brackets: ${a} + ${b} = ${sum}.`,
        `Square brackets: ${sum} × ${c} = ${bracket}.`,
        `Divide: ${bracket} ÷ ${d} = ${formatNumber(result)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreTwoParenGroups(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(4, 15);
  const b = rng.int(3, 12);
  const d = rng.int(2, 10);
  const diff = rng.int(3, 11);
  const c = d + diff;
  const sum = a + b;
  const result = sum * diff;
  const expr = `(${a} + ${b}) × (${c} − ${d})`;

  return {
    signature: `core-two-p:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Evaluate both brackets: ${a} + ${b} = ${sum} and ${c} − ${d} = ${diff}.`,
        `Multiply: ${sum} × ${diff} = ${formatNumber(result)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreBracketWithDivSub(qNum: number, rng: Rng): BuiltQuestion {
  const d = rng.int(3, 8);
  const q = rng.int(4, 14);
  const sum = d * q;
  const b = rng.int(Math.max(3, Math.floor(sum * 0.3)), Math.floor(sum * 0.7));
  const c = sum - b;
  const a = q + rng.int(12, 48);
  const result = a - q;
  const expr = `${a} − [(${b} + ${c}) ÷ ${d}]`;

  return {
    signature: `core-bds:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Round brackets: ${b} + ${c} = ${sum}.`,
        `Square brackets: ${sum} ÷ ${d} = ${q}.`,
        `Subtract: ${a} − ${q} = ${formatNumber(result)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrReceiptMixed(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const price1 = rng.int(14, 32);
  const price2 = rng.int(8, 22);
  const qty = rng.int(2, 4);
  const spend = qty * (price1 + price2);
  const paid = Math.ceil((spend + rng.int(20, 90)) / 50) * 50;
  const change = paid - spend;
  const expr = `${paid} − [${qty} × (${price1} + ${price2})]`;

  return {
    signature: `core-mvr:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `${student} pays with MVR ${paid} for a shop order shown by ${expr}. Evaluate to find the change in MVR.`,
      answerLines: 2,
      answer: formatMvr(change),
      workingSteps: [
        `Round brackets: ${price1} + ${price2} = ${price1 + price2}.`,
        `Square brackets: ${qty} × ${price1 + price2} = ${spend}.`,
        `Change: ${paid} − ${spend} = ${formatMvr(change)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (Nested brackets + Insert brackets to match target)
// ---------------------------------------------------------------------------

function buildChallengeInsertBracketsMul(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(4, 15);
  const b = rng.int(3, 12);
  const c = rng.int(3, 9);
  const target = (a + b) * c;
  // Unbracketed is a + b*c; since a >= 4 and c >= 3, (a+b)*c - (a+b*c) = a*(c-1) >= 8 !== 0
  const unbracketed = a + b * c;
  const rawExpr = `${a} + ${b} × ${c}`;
  const bracketedExpr = `(${a} + ${b}) × ${c}`;

  return {
    signature: `chal-ins-mul:${rawExpr}=${target}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Insert one pair of brackets ( ) to make the equation true: ${rawExpr} = ${target}`,
      answerLines: 1,
      answer: `${bracketedExpr} = ${target}`,
      workingSteps: [
        `Without brackets: ${rawExpr} = ${unbracketed} (not ${target}).`,
        `With brackets: (${a} + ${b}) × ${c} = ${a + b} × ${c} = ${target}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNestedComplex(qNum: number, rng: Rng): BuiltQuestion {
  const d = rng.int(2, 6);
  const q = rng.int(3, 10);
  const sum = d * q;
  const b = rng.int(Math.max(2, Math.floor(sum * 0.3)), Math.floor(sum * 0.7));
  const c = sum - b;
  const a = q + rng.int(5, 18);
  const k = rng.int(2, 6);
  const e = rng.int(6, 25);
  const bracketVal = a - q;
  const result = k * bracketVal + e;
  const expr = `${k} × [${a} − (${b} + ${c}) ÷ ${d}] + ${e}`;

  return {
    signature: `chal-nest-1:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Inner brackets & division: (${b} + ${c}) ÷ ${d} = ${sum} ÷ ${d} = ${q}.`,
        `Square brackets: ${a} − ${q} = ${bracketVal}.`,
        `Multiply then add: ${k} × ${bracketVal} + ${e} = ${k * bracketVal} + ${e} = ${formatNumber(result)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeInsertBracketsSub(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(3, 9);
  const c = rng.int(3, 10);
  const diff = rng.int(3, 11);
  const b = c + diff;
  const target = a * diff;
  // Unbracketed is a*b - c; diff from target is c*(a - 1) >= 6 !== 0
  const unbracketed = a * b - c;
  const rawExpr = `${a} × ${b} − ${c}`;
  const bracketedExpr = `${a} × (${b} − ${c})`;

  return {
    signature: `chal-ins-sub:${rawExpr}=${target}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Insert one pair of brackets ( ) to make the equation true: ${rawExpr} = ${target}`,
      answerLines: 1,
      answer: `${bracketedExpr} = ${target}`,
      workingSteps: [
        `Without brackets: ${rawExpr} = ${unbracketed} (not ${target}).`,
        `With brackets: ${a} × (${b} − ${c}) = ${a} × ${diff} = ${target}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNestedDivOutside(qNum: number, rng: Rng): BuiltQuestion {
  const e = rng.int(2, 6);
  const b = rng.int(2, 7);
  const d = rng.int(2, 9);
  const diff = rng.int(3, 10);
  const c = d + diff;
  const prod = b * diff;
  // Choose a so that (a + prod) is an exact multiple of e
  const mult = Math.ceil((prod + 4) / e) + rng.int(1, 5);
  const bracketVal = mult * e;
  const a = bracketVal - prod;
  const result = mult;
  const expr = `[${a} + ${b} × (${c} − ${d})] ÷ ${e}`;

  return {
    signature: `chal-nest-2:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Round brackets: ${c} − ${d} = ${diff}; multiply: ${b} × ${diff} = ${prod}.`,
        `Square brackets: ${a} + ${prod} = ${bracketVal}.`,
        `Divide: ${bracketVal} ÷ ${e} = ${result}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeInsertBracketsDiv(qNum: number, rng: Rng): BuiltQuestion {
  // Both a and b are multiples of c (c >= 2, a >= c) so both unbracketed & bracketed are exact integers
  // and unbracketed (a + b/c) !== bracketed ((a + b)/c)
  const c = rng.int(2, 7);
  const qa = rng.int(2, 9);
  const qb = rng.int(2, 9);
  const a = qa * c;
  const b = qb * c;
  const target = qa + qb;
  const unbracketed = a + qb;
  const rawExpr = `${a} + ${b} ÷ ${c}`;
  const bracketedExpr = `(${a} + ${b}) ÷ ${c}`;

  return {
    signature: `chal-ins-div:${rawExpr}=${target}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Insert one pair of brackets ( ) to make the equation true: ${rawExpr} = ${target}`,
      answerLines: 1,
      answer: `${bracketedExpr} = ${target}`,
      workingSteps: [
        `Without brackets: ${rawExpr} = ${a} + ${qb} = ${unbracketed}.`,
        `With brackets: (${a} + ${b}) ÷ ${c} = ${a + b} ÷ ${c} = ${target}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNestedSubOuter(qNum: number, rng: Rng): BuiltQuestion {
  const b = rng.int(3, 8);
  const c = rng.int(4, 12);
  const d = rng.int(2, 9);
  const sum = c + d;
  const innerProd = b * sum;
  const e = rng.int(4, 20);
  const bracketVal = innerProd + e;
  const outer = bracketVal + rng.int(10, 45);
  const result = outer - bracketVal;
  const expr = `${outer} − [${b} × (${c} + ${d}) + ${e}]`;

  return {
    signature: `chal-nest-3:${expr}`,
    question: {
      id: `nao514-q${qNum}`,
      number: qNum,
      prompt: `Evaluate: ${expr}`,
      answerLines: 2,
      answer: formatNumber(result),
      workingSteps: [
        `Round brackets: ${c} + ${d} = ${sum}; multiply: ${b} × ${sum} = ${innerProd}.`,
        `Square brackets: ${innerProd} + ${e} = ${bracketVal}.`,
        `Subtract: ${outer} − ${bracketVal} = ${formatNumber(result)}.`,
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
    buildSupportParenAddMul,
    buildSupportParenSubMul,
    buildSupportParenAddDiv,
    buildSupportParenSubDiv,
    buildSupportOuterAddSubParen,
    buildSupportMvrReceipt,
  ],
  core: [
    buildCoreBodmasNoBrackets,
    buildCoreSquareAndRoundAdd,
    buildCoreSquareAndRoundDiv,
    buildCoreTwoParenGroups,
    buildCoreBracketWithDivSub,
    buildCoreMvrReceiptMixed,
  ],
  challenge: [
    buildChallengeInsertBracketsMul,
    buildChallengeNestedComplex,
    buildChallengeInsertBracketsSub,
    buildChallengeNestedDivOutside,
    buildChallengeInsertBracketsDiv,
    buildChallengeNestedSubOuter,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Always calculate the operation inside the round brackets ( ) first, then complete the remaining operation.',
  core:
    'Follow the order of operations (BODMAS): work from inner ( ) brackets to outer [ ] brackets, then × and ÷ left to right, then + and − left to right.',
  challenge:
    'Evaluate nested [ ] and ( ) expressions step by step, and place brackets carefully to make each target equation true.',
};

export const nao514Generator: GeneratorModule = {
  outcomeCode: 'NAO514',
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
        'Why do mathematicians agree on an order of operations instead of always calculating from left to right?',
        'How does adding brackets around an addition or subtraction change the value of an expression? Give an example.',
        'When you see both ( ) and [ ] in one number sentence, which brackets do you solve first and why?',
      ],
    };
  },
};
