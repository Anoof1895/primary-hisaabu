import { MALDIVIAN_STUDENTS } from '../../data/maldivesContext';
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
 * NAA608 (Grade 6 — Algebra (A), NIE p. 54):
 * "Simplify simple linear expressions using substitution and by adding or
 * subtracting like terms." (Also solves simple 1- and 2-step linear equations
 * with whole-number coefficients.)
 *
 * INVARIANT: Every linear equation is constructed starting from an exact integer
 * solution `x`, computing the RHS from `x`, so every solution is guaranteed to be
 * an exact positive integer.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function formatTerm(coeff: number, variable: string): string {
  if (coeff === 1) return variable;
  return `${coeff}${variable}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (1-variable substitution, 2–3 like terms, 1-step equations)
// ---------------------------------------------------------------------------

function buildSupportSubstitute1Step(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'm', 'x', 'y'] as const);
  const val = rng.int(3, 12);
  const op = rng.pick(['add', 'sub', 'mul'] as const);

  if (op === 'add') {
    const k = rng.int(2, 15);
    const ans = val + k;
    return {
      signature: `sup-sub-add:${v}:${k}:${val}`,
      question: {
        id: `naa608-q${qNum}`,
        number: qNum,
        prompt: `Evaluate ${v} + ${k} when ${v} = ${val}.`,
        answerLines: 1,
        answer: String(ans),
        workingSteps: [
          `Substitute ${v} = ${val}: ${val} + ${k} = ${ans}.`,
        ],
        marks: 1,
      },
    };
  }
  if (op === 'sub') {
    const k = rng.int(1, val - 1);
    const ans = val - k;
    return {
      signature: `sup-sub-sub:${v}:${k}:${val}`,
      question: {
        id: `naa608-q${qNum}`,
        number: qNum,
        prompt: `Evaluate ${v} - ${k} when ${v} = ${val}.`,
        answerLines: 1,
        answer: String(ans),
        workingSteps: [
          `Substitute ${v} = ${val}: ${val} - ${k} = ${ans}.`,
        ],
        marks: 1,
      },
    };
  }

  const k = rng.int(2, 9);
  const ans = k * val;
  return {
    signature: `sup-sub-mul:${k}:${v}:${val}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Evaluate ${k}${v} when ${v} = ${val}.`,
      answerLines: 1,
      answer: String(ans),
      workingSteps: [
        `Substitute ${v} = ${val}: ${k} × ${val} = ${ans}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSubstitute2Step(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'n', 'a'] as const);
  const a = rng.int(2, 6);
  const xVal = rng.int(2, 8);
  const b = rng.int(2, 10);
  const isAdd = rng.bool();
  const ans = isAdd ? a * xVal + b : a * xVal - b;
  const safeAdd = isAdd || ans >= 1;
  const finalAns = safeAdd ? a * xVal + b : a * xVal - b;
  const expr = safeAdd ? `${a}${v} + ${b}` : `${a}${v} - ${b}`;

  return {
    signature: `sup-sub2:${expr}:${xVal}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Find the value of ${expr} when ${v} = ${xVal}.`,
      answerLines: 2,
      answer: String(finalAns),
      workingSteps: [
        `Substitute ${v} = ${xVal}: ${a} × ${xVal} ${safeAdd ? '+' : '-'} ${b}.`,
        `Multiply first: ${a * xVal} ${safeAdd ? '+' : '-'} ${b} = ${finalAns}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportCombineTwoLikeTerms(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'b', 'm', 'x', 'y'] as const);
  const isAdd = rng.bool();
  if (isAdd) {
    const c1 = rng.int(2, 9);
    const c2 = rng.int(1, 8);
    const total = c1 + c2;
    const expr = `${formatTerm(c1, v)} + ${formatTerm(c2, v)}`;
    return {
      signature: `sup-like2-add:${c1}:${c2}:${v}`,
      question: {
        id: `naa608-q${qNum}`,
        number: qNum,
        prompt: `Simplify by combining like terms: ${expr}`,
        answerLines: 1,
        answer: formatTerm(total, v),
        workingSteps: [
          `Add the coefficients of ${v}: (${c1} + ${c2})${v} = ${formatTerm(total, v)}.`,
        ],
        marks: 1,
      },
    };
  }

  const c2 = rng.int(1, 6);
  const diff = rng.int(1, 7);
  const c1 = c2 + diff;
  const expr = `${formatTerm(c1, v)} - ${formatTerm(c2, v)}`;
  return {
    signature: `sup-like2-sub:${c1}:${c2}:${v}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Simplify by combining like terms: ${expr}`,
      answerLines: 1,
      answer: formatTerm(diff, v),
      workingSteps: [
        `Subtract the coefficients of ${v}: (${c1} - ${c2})${v} = ${formatTerm(diff, v)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSolveAddSubBond(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'a', 'n'] as const);
  const xSol = rng.int(3, 18); // exact integer solution
  const b = rng.int(3, 15);
  const isAdd = rng.bool();

  if (isAdd) {
    const rhs = xSol + b;
    return {
      signature: `sup-eq-add:${v}:${b}:${rhs}`,
      question: {
        id: `naa608-q${qNum}`,
        number: qNum,
        prompt: `Solve the equation ${v} + ${b} = ${rhs}. Use the part-whole diagram to help.`,
        visual: {
          type: 'part-whole-bond',
          whole: String(rhs),
          leftPart: v,
          rightPart: String(b),
          missingSlot: 'none',
          alt: `Part-whole bond showing whole ${rhs} split into parts ${v} and ${b}.`,
        },
        answerLines: 1,
        answer: `${v} = ${xSol}`,
        workingSteps: [
          `Subtract ${b} from both sides: ${v} = ${rhs} - ${b} = ${xSol}.`,
          `Check: ${xSol} + ${b} = ${rhs}.`,
        ],
        marks: 1,
      },
    };
  }

  const sub = rng.int(2, xSol - 1);
  const rhs = xSol - sub;
  return {
    signature: `sup-eq-sub:${v}:${sub}:${rhs}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Solve the equation ${v} - ${sub} = ${rhs}.`,
      answerLines: 1,
      answer: `${v} = ${xSol}`,
      workingSteps: [
        `Add ${sub} to both sides: ${v} = ${rhs} + ${sub} = ${xSol}.`,
        `Check: ${xSol} - ${sub} = ${rhs}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportSolveMul(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'm', 'p'] as const);
  const a = rng.int(2, 9);
  const xSol = rng.int(2, 12); // exact integer solution
  const rhs = a * xSol;

  return {
    signature: `sup-eq-mul:${a}:${v}:${rhs}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Solve the equation ${a}${v} = ${rhs}.`,
      answerLines: 1,
      answer: `${v} = ${xSol}`,
      workingSteps: [
        `Divide both sides by ${a}: ${v} = ${rhs} ÷ ${a} = ${xSol}.`,
        `Check: ${a} × ${xSol} = ${rhs}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportCombineThreeLikeTerms(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'm', 'p', 'x'] as const);
  const c1 = rng.int(3, 8);
  const c2 = rng.int(2, 6);
  const c3 = rng.int(1, c1 + c2 - 1);
  const result = c1 + c2 - c3;
  const expr = `${formatTerm(c1, v)} + ${formatTerm(c2, v)} - ${formatTerm(c3, v)}`;

  return {
    signature: `sup-like3:${c1}:${c2}:${c3}:${v}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Simplify the expression: ${expr}`,
      answerLines: 1,
      answer: formatTerm(result, v),
      workingSteps: [
        `Combine coefficients: ${c1} + ${c2} - ${c3} = ${result}.`,
        `Simplified expression: ${formatTerm(result, v)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (multi-term simplification, 2-step linear equations)
// ---------------------------------------------------------------------------

function buildCoreSubstituteLinear(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(2, 7);
  const b = rng.int(2, 6);
  const xVal = rng.int(2, 7);
  const yVal = rng.int(2, 7);
  const ans = a * xVal + b * yVal;

  return {
    signature: `core-sub2v:${a}:${b}:${xVal}:${yVal}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Evaluate ${a}x + ${b}y when x = ${xVal} and y = ${yVal}.`,
      answerLines: 2,
      answer: String(ans),
      workingSteps: [
        `Substitute x = ${xVal} and y = ${yVal}: (${a} × ${xVal}) + (${b} × ${yVal}).`,
        `${a * xVal} + ${b * yVal} = ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSimplifyTwoVars(qNum: number, rng: Rng): BuiltQuestion {
  const a2 = rng.int(1, 4);
  const aRes = rng.int(2, 6);
  const a1 = a2 + aRes;
  const b1 = rng.int(2, 6);
  const b2 = rng.int(1, 5);
  const bRes = b1 + b2;

  const expr = `${formatTerm(a1, 'a')} + ${formatTerm(b1, 'b')} - ${formatTerm(a2, 'a')} + ${formatTerm(b2, 'b')}`;
  const ans = `${formatTerm(aRes, 'a')} + ${formatTerm(bRes, 'b')}`;

  return {
    signature: `core-simp2v:${a1}:${b1}:${a2}:${b2}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Simplify by collecting like terms: ${expr}`,
      answerLines: 2,
      answer: ans,
      workingSteps: [
        `Group the a-terms: ${formatTerm(a1, 'a')} - ${formatTerm(a2, 'a')} = ${formatTerm(aRes, 'a')}.`,
        `Group the b-terms: ${formatTerm(b1, 'b')} + ${formatTerm(b2, 'b')} = ${formatTerm(bRes, 'b')}.`,
        `Combined result: ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSimplifyVarAndConst(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'm', 'n', 'p'] as const);
  const c2 = rng.int(1, 4);
  const cRes = rng.int(2, 6);
  const c1 = c2 + cRes;
  const k1 = rng.int(3, 12);
  const k2 = rng.int(2, 10);
  const kRes = k1 + k2;

  const expr = `${formatTerm(c1, v)} + ${k1} - ${formatTerm(c2, v)} + ${k2}`;
  const ans = `${formatTerm(cRes, v)} + ${kRes}`;

  return {
    signature: `core-simpvc:${c1}:${k1}:${c2}:${k2}:${v}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Simplify by combining like terms: ${expr}`,
      answerLines: 2,
      answer: ans,
      workingSteps: [
        `Combine ${v}-terms: ${c1}${v} - ${formatTerm(c2, v)} = ${formatTerm(cRes, v)}.`,
        `Combine constants: ${k1} + ${k2} = ${kRes}. Result: ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSolveTwoStepAdd(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'a', 'n'] as const);
  const a = rng.int(2, 6);
  const xSol = rng.int(2, 11); // exact integer solution
  const b = rng.int(3, 14);
  const rhs = a * xSol + b;

  return {
    signature: `core-eq2-add:${a}:${v}:${b}:${rhs}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Solve the linear equation ${a}${v} + ${b} = ${rhs}.`,
      visual: {
        type: 'part-whole-bond',
        whole: String(rhs),
        leftPart: `${a}${v}`,
        rightPart: String(b),
        missingSlot: 'none',
        alt: `Part-whole bond showing whole ${rhs} split into ${a}${v} and ${b}.`,
      },
      answerLines: 2,
      answer: `${v} = ${xSol}`,
      workingSteps: [
        `Subtract ${b} from both sides: ${a}${v} = ${rhs} - ${b} = ${a * xSol}.`,
        `Divide both sides by ${a}: ${v} = ${a * xSol} ÷ ${a} = ${xSol}.`,
        `Check: ${a}(${xSol}) + ${b} = ${rhs}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSolveTwoStepSub(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'm', 'y'] as const);
  const a = rng.int(2, 6);
  const xSol = rng.int(3, 12); // exact integer solution
  const b = rng.int(2, a * xSol - 2);
  const rhs = a * xSol - b;

  return {
    signature: `core-eq2-sub:${a}:${v}:${b}:${rhs}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Solve the linear equation ${a}${v} - ${b} = ${rhs}.`,
      answerLines: 2,
      answer: `${v} = ${xSol}`,
      workingSteps: [
        `Add ${b} to both sides: ${a}${v} = ${rhs} + ${b} = ${a * xSol}.`,
        `Divide both sides by ${a}: ${v} = ${a * xSol} ÷ ${a} = ${xSol}.`,
        `Check: ${a}(${xSol}) - ${b} = ${rhs}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMarketEquation(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const a = rng.int(2, 5);
  const xSol = rng.int(8, 25); // price in whole MVR
  const b = rng.int(5, 20);
  const total = a * xSol + b;

  return {
    signature: `core-mkt:${a}:${xSol}:${b}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${a} exercise books costing MVR x each and a ruler costing MVR ${b}. The total bill is MVR ${total}. Write a linear equation and solve it to find x.`,
      answerLines: 2,
      answer: `${a}x + ${b} = ${total}; x = ${xSol}`,
      workingSteps: [
        `Form the equation: ${a}x + ${b} = ${total}.`,
        `Subtract ${b}: ${a}x = ${a * xSol}. Divide by ${a}: x = ${xSol} (MVR ${xSol} per book).`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (multi-term simplification, combine+solve, perimeter)
// ---------------------------------------------------------------------------

function buildChallengeSubstituteTwoVars(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(3, 7);
  const b = rng.int(2, 5);
  const xVal = rng.int(4, 9);
  const yVal = rng.int(2, 6);
  const c = rng.int(3, Math.max(4, a * xVal - 2));
  const ans = a * xVal + b * yVal - c;

  return {
    signature: `chal-sub3:${a}:${b}:${c}:${xVal}:${yVal}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Evaluate ${a}x + ${b}y - ${c} when x = ${xVal} and y = ${yVal}.`,
      answerLines: 2,
      answer: String(ans),
      workingSteps: [
        `Substitute x = ${xVal} and y = ${yVal}: (${a} × ${xVal}) + (${b} × ${yVal}) - ${c}.`,
        `${a * xVal} + ${b * yVal} - ${c} = ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSimplifyMultiTerm(qNum: number, rng: Rng): BuiltQuestion {
  const a1 = rng.int(5, 9);
  const a2 = rng.int(1, 3);
  const a3 = rng.int(1, a1 - a2 - 1);
  const aRes = a1 - a2 - a3;

  const b1 = rng.int(3, 7);
  const b2 = rng.int(1, 5);
  const bRes = b1 + b2;

  const k1 = rng.int(4, 12);
  const k2 = rng.int(1, k1 - 1);
  const kRes = k1 - k2;

  const expr = `${a1}a + ${b1}b - ${formatTerm(a2, 'a')} + ${k1} + ${formatTerm(b2, 'b')} - ${formatTerm(a3, 'a')} - ${k2}`;
  const ans = `${formatTerm(aRes, 'a')} + ${formatTerm(bRes, 'b')} + ${kRes}`;

  return {
    signature: `chal-simp6:${a1}:${a2}:${a3}:${b1}:${b2}:${k1}:${k2}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Simplify this multi-term expression by combining like terms: ${expr}`,
      answerLines: 2,
      answer: ans,
      workingSteps: [
        `a-terms: ${a1}a - ${formatTerm(a2, 'a')} - ${formatTerm(a3, 'a')} = ${formatTerm(aRes, 'a')}.`,
        `b-terms: ${b1}b + ${formatTerm(b2, 'b')} = ${formatTerm(bRes, 'b')}; constants: ${k1} - ${k2} = ${kRes}.`,
        `Result: ${ans}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSolveWithCombine(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['x', 'n', 'a'] as const);
  const c1 = rng.int(2, 5);
  const c2 = rng.int(2, 4);
  const totalCoeff = c1 + c2;
  const xSol = rng.int(2, 10); // exact integer solution
  const b = rng.int(3, 15);
  const rhs = totalCoeff * xSol + b;

  return {
    signature: `chal-eq-comb:${c1}:${c2}:${v}:${b}:${rhs}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `First simplify the left-hand side, then solve for ${v}: ${c1}${v} + ${c2}${v} + ${b} = ${rhs}.`,
      answerLines: 2,
      answer: `${v} = ${xSol}`,
      workingSteps: [
        `Combine like terms: ${totalCoeff}${v} + ${b} = ${rhs}.`,
        `Subtract ${b}: ${totalCoeff}${v} = ${totalCoeff * xSol}. Divide by ${totalCoeff}: ${v} = ${xSol}.`,
        `Check: ${c1}(${xSol}) + ${c2}(${xSol}) + ${b} = ${rhs}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePerimeterEquation(qNum: number, rng: Rng): BuiltQuestion {
  const xSol = rng.int(3, 10); // exact integer width
  const extra = rng.int(2, 7);
  // Rectangle width = x, length = x + extra -> perimeter = 4x + 2*extra
  const perimeter = 4 * xSol + 2 * extra;

  return {
    signature: `chal-perim-eq:${xSol}:${extra}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `A rectangle has width x cm and length (x + ${extra}) cm. Its perimeter is ${perimeter} cm. Form a linear equation and solve it to find x.`,
      answerLines: 2,
      answer: `4x + ${2 * extra} = ${perimeter}; x = ${xSol}`,
      workingSteps: [
        `Perimeter = x + (x + ${extra}) + x + (x + ${extra}) = 4x + ${2 * extra}.`,
        `Solve 4x + ${2 * extra} = ${perimeter}: 4x = ${4 * xSol}, so x = ${xSol}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeWordProblemTwoStep(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const weeks = rng.int(3, 7);
  const xSol = rng.int(10, 35); // weekly savings in MVR
  const start = rng.int(15, 50);
  const total = weeks * xSol + start;

  return {
    signature: `chal-wp:${weeks}:${xSol}:${start}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `${student} already has MVR ${start} saved and saves MVR x every week for ${weeks} weeks. At the end, ${student} has MVR ${total}. Write and solve a linear equation to find x.`,
      answerLines: 2,
      answer: `${weeks}x + ${start} = ${total}; x = ${xSol}`,
      workingSteps: [
        `Equation: ${weeks}x + ${start} = ${total}.`,
        `Subtract ${start}: ${weeks}x = ${weeks * xSol}. Divide by ${weeks}: x = ${xSol} (MVR ${xSol} per week).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCreateStoryAndSolve(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(2, 5);
  const xSol = rng.int(4, 15);
  const b = rng.int(4, 16);
  const rhs = a * xSol + b;

  return {
    signature: `chal-story-eq:${a}:${b}:${rhs}`,
    question: {
      id: `naa608-q${qNum}`,
      number: qNum,
      prompt: `Solve the equation ${a}x + ${b} = ${rhs}, and write a short real-life story (such as a market or MVR purchase) that matches this equation.`,
      answerLines: 2,
      answer: `x = ${xSol} (Sample story: ${a} items costing MVR x each plus a MVR ${b} bag cost MVR ${rhs} in total.)`,
      workingSteps: [
        `Subtract ${b}: ${a}x = ${a * xSol}. Divide by ${a}: x = ${xSol}.`,
        `Check: ${a}(${xSol}) + ${b} = ${rhs}.`,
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
    buildSupportSubstitute1Step,
    buildSupportSubstitute2Step,
    buildSupportCombineTwoLikeTerms,
    buildSupportSolveAddSubBond,
    buildSupportSolveMul,
    buildSupportCombineThreeLikeTerms,
  ],
  core: [
    buildCoreSubstituteLinear,
    buildCoreSimplifyTwoVars,
    buildCoreSimplifyVarAndConst,
    buildCoreSolveTwoStepAdd,
    buildCoreSolveTwoStepSub,
    buildCoreMarketEquation,
  ],
  challenge: [
    buildChallengeSubstituteTwoVars,
    buildChallengeSimplifyMultiTerm,
    buildChallengeSolveWithCombine,
    buildChallengePerimeterEquation,
    buildChallengeWordProblemTwoStep,
    buildChallengeCreateStoryAndSolve,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Evaluate expressions by substitution, combine like terms, and solve one-step linear equations.',
  core:
    'Simplify multi-term linear expressions, evaluate two-variable expressions, and solve two-step linear equations.',
  challenge:
    'Simplify complex linear expressions, form equations from word and perimeter problems, and check every solution.',
};

export const naa608Generator: GeneratorModule = {
  outcomeCode: 'NAA608',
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

      for (let attempt = 0; attempt < 35; attempt++) {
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
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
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
        'Why can we combine 5a and 2a into 7a, but we cannot combine 5a and 2b?',
        'How does substituting your solved value of x back into the original equation prove your answer is correct?',
        'When solving 3x + 4 = 19, why do we undo the + 4 before dividing by 3?',
      ],
    };
  },
};
