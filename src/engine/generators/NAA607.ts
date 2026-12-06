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
 * NAA607 (Grade 6 — Algebra (A), NIE p. 54):
 * "Use words and simple algebraic expressions to describe quantities and situations."
 * (e.g. a + 3, 4 - b, 3a, a/5)
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

const VARS = ['a', 'b', 'c', 'm', 'n', 'p', 'x', 'y'] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (one-step phrases & part-whole bonds)
// ---------------------------------------------------------------------------

function buildSupportPhraseAdd(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(VARS);
  const k = rng.int(2, 15);
  const phrasing = rng.pick([
    `${k} more than ${v}`,
    `the sum of ${v} and ${k}`,
    `${v} increased by ${k}`,
  ] as const);

  return {
    signature: `sup-add:${v}:${k}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write an algebraic expression for the phrase: "${phrasing}". Use the part-whole diagram to help.`,
      visual: {
        type: 'part-whole-bond',
        whole: `${v} + ${k}`,
        leftPart: v,
        rightPart: String(k),
        missingSlot: 'whole',
        alt: `Part-whole bond with parts ${v} and ${k} and missing whole.`,
      },
      answerLines: 1,
      answer: `${v} + ${k}`,
      workingSteps: [
        `Adding ${k} to ${v} combines the two parts into a whole.`,
        `Expression: ${v} + ${k}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPhraseSub(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(VARS);
  const k = rng.int(3, 20);
  const varFirst = rng.bool();
  const expr = varFirst ? `${v} - ${k}` : `${k} - ${v}`;
  const phrase = varFirst
    ? rng.pick([`${k} less than ${v}`, `${v} decreased by ${k}`] as const)
    : rng.pick([`${v} subtracted from ${k}`, `${k} minus ${v}`] as const);

  return {
    signature: `sup-sub:${v}:${k}:${varFirst ? 'vf' : 'kf'}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write an algebraic expression for: "${phrase}".`,
      visual: varFirst
        ? undefined
        : {
            type: 'part-whole-bond',
            whole: String(k),
            leftPart: v,
            rightPart: expr,
            missingSlot: 'right',
            alt: `Part-whole bond with whole ${k}, left part ${v}, and missing right part.`,
          },
      answerLines: 1,
      answer: expr,
      workingSteps: [
        varFirst
          ? `Start with ${v} and take away ${k} → ${expr}.`
          : `Start with ${k} and take away ${v} → ${expr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPhraseMul(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(VARS);
  const k = rng.int(2, 9);
  const phrase = rng.pick([
    `${k} times ${v}`,
    `the product of ${k} and ${v}`,
    `${k} groups of ${v}`,
  ] as const);

  return {
    signature: `sup-mul:${k}:${v}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write a simplified algebraic expression (without the × sign) for: "${phrase}".`,
      answerLines: 1,
      answer: `${k}${v}`,
      workingSteps: [
        `In algebra, ${k} × ${v} is written concisely as ${k}${v}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPhraseDiv(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(VARS);
  const k = rng.int(2, 8);
  const phrase = rng.pick([
    `${v} divided by ${k}`,
    `${v} shared equally among ${k} groups`,
    `one-${k === 2 ? 'half' : k === 3 ? 'third' : k === 4 ? 'quarter' : `${k}th`} of ${v}`,
  ] as const);

  return {
    signature: `sup-div:${v}:${k}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write an algebraic expression (using fraction notation) for: "${phrase}".`,
      answerLines: 1,
      answer: `${v}/${k}`,
      workingSteps: [
        `Division by ${k} is written as a fraction with denominator ${k}: ${v}/${k}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportExprToWords(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(VARS);
  const k = rng.int(2, 12);
  const kind = rng.int(0, 3);

  let expr: string;
  let words: string;
  if (kind === 0) {
    expr = `${v} + ${k}`;
    words = `${k} more than ${v} (or the sum of ${v} and ${k})`;
  } else if (kind === 1) {
    expr = `${k} - ${v}`;
    words = `${v} subtracted from ${k} (or ${k} minus ${v})`;
  } else if (kind === 2) {
    expr = `${k}${v}`;
    words = `${k} times ${v} (or the product of ${k} and ${v})`;
  } else {
    expr = `${v}/${k}`;
    words = `${v} divided by ${k}`;
  }

  return {
    signature: `sup-e2w:${expr}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Describe the algebraic expression "${expr}" in clear English words.`,
      answerLines: 1,
      answer: words,
      workingSteps: [
        `Identify the operation in ${expr} and express it in words: "${words}".`,
      ],
      marks: 1,
    },
  };
}

function buildSupportBondToExpr(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(VARS);
  const k = rng.int(4, 25);
  const missingWhole = rng.bool();

  if (missingWhole) {
    return {
      signature: `sup-bond-w:${v}:${k}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `Write an algebraic expression for the missing whole (?) in the part-whole bond below.`,
        visual: {
          type: 'part-whole-bond',
          whole: `${v} + ${k}`,
          leftPart: v,
          rightPart: String(k),
          missingSlot: 'whole',
          alt: `Part-whole bond with parts ${v} and ${k} and missing whole.`,
        },
        answerLines: 1,
        answer: `${v} + ${k}`,
        workingSteps: [
          `Whole = left part + right part = ${v} + ${k}.`,
        ],
        marks: 1,
      },
    };
  }

  return {
    signature: `sup-bond-p:${k}:${v}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write an algebraic expression for the missing part (?) in the part-whole bond below.`,
      visual: {
        type: 'part-whole-bond',
        whole: String(k),
        leftPart: v,
        rightPart: `${k} - ${v}`,
        missingSlot: 'right',
        alt: `Part-whole bond with whole ${k}, left part ${v}, and missing right part.`,
      },
      answerLines: 1,
      answer: `${k} - ${v}`,
      workingSteps: [
        `Missing part = whole − known part = ${k} - ${v}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (Maldivian real-life scenarios <-> algebraic expressions)
// ---------------------------------------------------------------------------

function buildCoreMaldivesAddSub(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const v = rng.pick(['m', 'p', 'b', 'c'] as const);
  const k = rng.int(5, 35);
  const variant = rng.int(0, 2);

  if (variant === 0) {
    return {
      signature: `core-mv-add:${student}:${v}:${k}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `${student} has MVR ${v} in pocket money and receives MVR ${k} more from grandparents. Write an algebraic expression for ${student}'s total money in MVR.`,
        answerLines: 1,
        answer: `${v} + ${k}`,
        workingSteps: [
          `Start with MVR ${v} and add MVR ${k}: ${v} + ${k}.`,
        ],
        marks: 1,
      },
    };
  }
  if (variant === 1) {
    return {
      signature: `core-mv-sub1:${island.name}:${v}:${k}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `A ferry leaving ${island.display} carries ${v} passengers. At the next island, ${k} passengers get off. Write an expression for the number of passengers remaining.`,
        answerLines: 1,
        answer: `${v} - ${k}`,
        workingSteps: [
          `Subtract ${k} passengers who leave from the initial ${v} passengers: ${v} - ${k}.`,
        ],
        marks: 1,
      },
    };
  }

  const total = rng.pick([50, 100] as const);
  return {
    signature: `core-mv-sub2:${student}:${v}:${total}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `${student} pays with a MVR ${total} note for a book costing MVR ${v}. Write an algebraic expression for the change ${student} receives.`,
      answerLines: 1,
      answer: `${total} - ${v}`,
      workingSteps: [
        `Change = amount paid − cost = ${total} - ${v}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreMaldivesMul(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const v = rng.pick(['a', 'c', 'n', 'p', 'x'] as const);
  const k = rng.int(3, 12);
  const scenario = rng.pick([
    `${student} buys ${k} exercise books costing MVR ${v} each. Write an expression for the total cost in MVR.`,
    `A dhoni carries ${k} crates, and each crate holds ${v} coconuts. Write an expression for the total number of coconuts.`,
    `There are ${k} Grade 6 classes with ${v} students in each class. Write an expression for the total number of students.`,
  ] as const);

  return {
    signature: `core-mv-mul:${k}:${v}:${scenario.slice(0, 14)}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: scenario,
      answerLines: 1,
      answer: `${k}${v}`,
      workingSteps: [
        `Multiply the number of groups (${k}) by the amount in each group (${v}): ${k} × ${v} = ${k}${v}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreMaldivesDiv(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const v = rng.pick(['a', 'm', 't', 'n'] as const);
  const k = rng.int(3, 8);
  const scenario = rng.pick([
    `${student} shares MVR ${v} equally among ${k} siblings. Write an algebraic expression for how much each sibling gets.`,
    `A fisherman packs ${v} tuna equally into ${k} ice boxes. Write an algebraic expression for the number of tuna in each box.`,
    `A teacher divides ${v} colouring pencils equally among ${k} tables. Write an expression for the number of pencils per table.`,
  ] as const);

  return {
    signature: `core-mv-div:${v}:${k}:${scenario.slice(0, 14)}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: scenario,
      answerLines: 1,
      answer: `${v}/${k}`,
      workingSteps: [
        `Sharing ${v} equally into ${k} parts gives ${v} ÷ ${k} = ${v}/${k}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreBondModelScenario(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const v = rng.pick(['a', 'b', 'n', 'x'] as const);
  const total = rng.int(24, 60);

  return {
    signature: `core-bond:${student}:${v}:${total}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${total} seashells in total. Of these, ${v} are cowrie shells and the rest are spiral shells. Use the part-whole diagram to write an expression for the number of spiral shells.`,
      visual: {
        type: 'part-whole-bond',
        whole: String(total),
        leftPart: v,
        rightPart: `${total} - ${v}`,
        missingSlot: 'right',
        alt: `Part-whole bond with total ${total}, cowrie shells ${v}, and missing spiral shells.`,
      },
      answerLines: 1,
      answer: `${total} - ${v}`,
      workingSteps: [
        `Total shells = ${total}; subtracting the ${v} cowrie shells leaves ${total} - ${v} spiral shells.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreExprToMaldivesStory(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'b', 'n', 'p'] as const);
  const k = rng.int(3, 12);
  const kind = rng.int(0, 3);

  let expr: string;
  let sampleStory: string;
  if (kind === 0) {
    expr = `${v} + ${k}`;
    sampleStory = `A basket has ${v} mangoes and ${k} more mangoes are added (total ${v} + ${k}).`;
  } else if (kind === 1) {
    const big = k + 20;
    expr = `${big} - ${v}`;
    sampleStory = `Paying with MVR ${big} for an item that costs MVR ${v} leaves MVR ${big} - ${v} in change.`;
  } else if (kind === 2) {
    expr = `${k}${v}`;
    sampleStory = `Buying ${k} ferry tickets at MVR ${v} each costs MVR ${k}${v} in total.`;
  } else {
    expr = `${v}/${k}`;
    sampleStory = `Sharing ${v} pencils equally among ${k} students gives ${v}/${k} pencils each.`;
  }

  return {
    signature: `core-story:${expr}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write a short real-life Maldivian word situation that can be represented by the algebraic expression "${expr}".`,
      answerLines: 2,
      answer: `Sample story: ${sampleStory}`,
      workingSteps: [
        `Match the variable ${v} to an unknown quantity and use the operation in ${expr}.`,
        `Example: ${sampleStory}`,
      ],
      marks: 2,
    },
  };
}

function buildCoreAgeOrComparison(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const v = rng.pick(['y', 'a', 'n'] as const);
  const diff = rng.int(2, 9);
  const older = rng.bool();
  const expr = older ? `${v} + ${diff}` : `${v} - ${diff}`;

  return {
    signature: `core-age:${student}:${v}:${diff}:${older ? 'o' : 'y'}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `${student} is ${v} years old. ${student}'s cousin is ${diff} years ${older ? 'older' : 'younger'} than ${student}. Write an algebraic expression for the cousin's age.`,
      answerLines: 1,
      answer: expr,
      workingSteps: [
        `${older ? 'Older means add' : 'Younger means subtract'} ${diff}: ${expr}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (two-step expressions, perimeter, comparisons)
// ---------------------------------------------------------------------------

function buildChallengeTwoStepShopping(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const v = rng.pick(['x', 'p', 'a', 'c'] as const);
  const qty = rng.int(2, 6);
  const extra = rng.int(5, 25);
  const isChange = rng.bool();

  if (isChange) {
    const note = rng.pick([100, 200, 500] as const);
    return {
      signature: `chal-shop-chg:${qty}:${v}:${note}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `${student} buys ${qty} notebooks costing MVR ${v} each and pays with a MVR ${note} note. Write an algebraic expression for the change ${student} receives.`,
        answerLines: 2,
        answer: `${note} - ${qty}${v}`,
        workingSteps: [
          `Total cost of ${qty} notebooks = ${qty}${v}.`,
          `Subtract total cost from MVR ${note}: ${note} - ${qty}${v}.`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `chal-shop-add:${qty}:${v}:${extra}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${qty} juice packs at MVR ${v} each and one snack costing MVR ${extra}. Write an algebraic expression for the total cost in MVR.`,
      answerLines: 2,
      answer: `${qty}${v} + ${extra}`,
      workingSteps: [
        `${qty} juice packs cost ${qty}${v}.`,
        `Add MVR ${extra} for the snack: ${qty}${v} + ${extra}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePerimeterExpr(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.int(0, 2);
  if (mode === 0) {
    const v = rng.pick(['a', 's', 'x'] as const);
    const k = rng.int(2, 9);
    return {
      signature: `chal-perim-rect1:${v}:${k}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `A rectangular garden has width ${v} m and length ${k} m longer than its width (${v} + ${k} m). Write a simplified algebraic expression for its perimeter.`,
        answerLines: 2,
        answer: `4${v} + ${2 * k}`,
        workingSteps: [
          `Perimeter = ${v} + (${v} + ${k}) + ${v} + (${v} + ${k}).`,
          `Combine like terms: 4${v} + ${2 * k}.`,
        ],
        marks: 2,
      },
    };
  }
  if (mode === 1) {
    const a = rng.pick(['a', 'l', 'x'] as const);
    const b = rng.pick(['b', 'w', 'y'] as const);
    return {
      signature: `chal-perim-rect2:${a}:${b}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `A rectangle has length ${a} cm and width ${b} cm. Write a simplified algebraic expression for its perimeter.`,
        answerLines: 1,
        answer: `2${a} + 2${b}`,
        workingSteps: [
          `Add all four sides: ${a} + ${b} + ${a} + ${b} = 2${a} + 2${b}.`,
        ],
        marks: 2,
      },
    };
  }

  const v = rng.pick(['n', 's', 'x'] as const);
  const k = rng.int(3, 12);
  return {
    signature: `chal-perim-tri:${v}:${k}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `An isosceles triangle has two equal sides of length ${v} cm and a base of ${k} cm. Write an algebraic expression for its perimeter.`,
      answerLines: 1,
      answer: `2${v} + ${k}`,
      workingSteps: [
        `Perimeter = ${v} + ${v} + ${k} = 2${v} + ${k}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTwoStepSharing(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'm', 'n', 'p'] as const);
  const k = rng.int(3, 6);
  const c = rng.int(2, 8);
  const divFirst = rng.bool();

  if (divFirst) {
    return {
      signature: `chal-share-div:${v}:${k}:${c}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `A box of ${v} dates is shared equally among ${k} friends, and then each friend is given ${c} extra dates. Write an algebraic expression for how many dates each friend receives.`,
        answerLines: 2,
        answer: `${v}/${k} + ${c}`,
        workingSteps: [
          `Sharing ${v} equally among ${k} friends gives ${v}/${k} each.`,
          `Adding ${c} extra dates gives ${v}/${k} + ${c}.`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `chal-share-mul:${k}:${v}:${c}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `A school orders ${k} packets of ${v} markers each, but ${c} markers are dried out and thrown away. Write an algebraic expression for the number of working markers.`,
      answerLines: 2,
      answer: `${k}${v} - ${c}`,
      workingSteps: [
        `Total markers ordered = ${k}${v}.`,
        `Subtract the ${c} dried-out markers: ${k}${v} - ${c}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBondTwoStep(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'x', 'n'] as const);
  const k = rng.int(2, 5);
  const c = rng.int(3, 12);

  return {
    signature: `chal-bond2:${k}:${v}:${c}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Write an algebraic expression for the missing whole (?) in the part-whole diagram below.`,
      visual: {
        type: 'part-whole-bond',
        whole: `${k}${v} + ${c}`,
        leftPart: `${k}${v}`,
        rightPart: String(c),
        missingSlot: 'whole',
        alt: `Part-whole bond with parts ${k}${v} and ${c} and missing whole.`,
      },
      answerLines: 1,
      answer: `${k}${v} + ${c}`,
      workingSteps: [
        `Combine both parts: ${k}${v} + ${c}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCompareExpressions(qNum: number, rng: Rng): BuiltQuestion {
  const v = rng.pick(['a', 'b', 'n', 'x'] as const);
  const k = rng.int(3, 6);
  const testVal = rng.int(4, 7);
  const pairKind = rng.int(0, 1);

  if (pairKind === 0) {
    const valAdd = testVal + k;
    const valMul = k * testVal;
    return {
      signature: `chal-cmp-am:${v}:${k}:${testVal}`,
      question: {
        id: `naa607-q${qNum}`,
        number: qNum,
        prompt: `Explain the difference between the expressions "${v} + ${k}" and "${k}${v}". Test both using ${v} = ${testVal}.`,
        answerLines: 2,
        answer: `${v} + ${k} adds ${k} (= ${valAdd}); ${k}${v} multiplies by ${k} (= ${valMul})`,
        workingSteps: [
          `${v} + ${k} means add ${k} to ${v}: ${testVal} + ${k} = ${valAdd}.`,
          `${k}${v} means ${k} × ${v}: ${k} × ${testVal} = ${valMul}.`,
        ],
        marks: 2,
      },
    };
  }

  const hi = testVal + k;
  const val1 = hi - k;
  const val2 = k - hi;
  return {
    signature: `chal-cmp-sub:${v}:${k}:${hi}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `Are "${v} - ${k}" and "${k} - ${v}" the same expression? Explain using ${v} = ${hi}.`,
      answerLines: 2,
      answer: `No: ${v} - ${k} = ${val1}, whereas ${k} - ${v} = ${val2}`,
      workingSteps: [
        `Substitute ${v} = ${hi}: ${hi} - ${k} = ${val1}, while ${k} - ${hi} = ${val2}.`,
        `Subtraction is not commutative, so order matters.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiPersonAge(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const v = rng.pick(['n', 'y', 'a'] as const);
  const older = rng.int(2, 6);
  const mult = rng.int(3, 4);

  return {
    signature: `chal-multi-age:${student}:${v}:${older}:${mult}`,
    question: {
      id: `naa607-q${qNum}`,
      number: qNum,
      prompt: `${student} is ${v} years old. ${student}'s sister is ${older} years older, and ${student}'s father is ${mult} times as old as ${student}. Write an expression for (a) the father's age, and (b) the combined age of ${student} and the sister.`,
      answerLines: 2,
      answer: `(a) ${mult}${v}; (b) 2${v} + ${older}`,
      workingSteps: [
        `Father's age = ${mult} × ${v} = ${mult}${v}.`,
        `Sister's age = ${v} + ${older}; combined with ${student}'s age (${v}) gives ${v} + ${v} + ${older} = 2${v} + ${older}.`,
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
    buildSupportPhraseAdd,
    buildSupportPhraseSub,
    buildSupportPhraseMul,
    buildSupportPhraseDiv,
    buildSupportExprToWords,
    buildSupportBondToExpr,
  ],
  core: [
    buildCoreMaldivesAddSub,
    buildCoreMaldivesMul,
    buildCoreMaldivesDiv,
    buildCoreBondModelScenario,
    buildCoreExprToMaldivesStory,
    buildCoreAgeOrComparison,
  ],
  challenge: [
    buildChallengeTwoStepShopping,
    buildChallengePerimeterExpr,
    buildChallengeTwoStepSharing,
    buildChallengeBondTwoStep,
    buildChallengeCompareExpressions,
    buildChallengeMultiPersonAge,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Translate between word phrases, part-whole diagrams, and simple one-step algebraic expressions.',
  core:
    'Write algebraic expressions for Maldivian real-life situations and describe expressions in words.',
  challenge:
    'Form two-step algebraic expressions from shopping, perimeter, and age problems, and compare expressions carefully.',
};

export const naa607Generator: GeneratorModule = {
  outcomeCode: 'NAA607',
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
        'Why do mathematicians write 3a instead of 3 × a?',
        'How does a part-whole diagram help you decide whether to write a + 5 or 5 - a?',
        'Why do "b - 4" and "4 - b" represent two different situations?',
      ],
    };
  },
};
