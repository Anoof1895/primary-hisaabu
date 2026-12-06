import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { gcd } from '../fractions';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { objectIconFor } from '../visualVariety';

/**
 * NAF417 (Grade 4 — Fractions and decimals (F), NIE p. 34):
 * "Calculate fractions of a quantity and apply the concept of calculating
 * fractions of a quantity in solving problems related to real life and explain
 * the process."
 *
 * Covers:
 * - Unit and non-unit fractions of whole quantities with `fraction-bar`
 *   models using `totalBracketLabel`
 * - Exact whole-number quotients GUARANTEED in every single question
 * - Maldivian daily-life contexts (class groups, MVR savings, tuna baskets,
 *   island produce, library books)
 * - Challenge: two-step remainder problems and finding the whole from a
 *   given fractional part
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function pickCoprimeNumerator(den: number, rng: Rng): number {
  const valid: number[] = [];
  for (let n = 2; n < den; n++) {
    if (gcd(n, den) === 1) valid.push(n);
  }
  return valid.length > 0 ? rng.pick(valid) : 1;
}

const PRODUCE_ITEMS = [
  { item: 'skipjack tuna', unit: 'fish' },
  { item: 'kurumba coconuts', unit: 'coconuts' },
  { item: 'island mangoes', unit: 'mangoes' },
  { item: 'library books', unit: 'books' },
  { item: 'coconut seedlings', unit: 'seedlings' },
  { item: 'coral-reef posters', unit: 'posters' },
] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportUnitBarModel(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([2, 3, 4, 5, 6] as const);
  const unitVal = rng.int(3, 12);
  const total = unitVal * den;

  return {
    signature: `sup-bar:1/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction bar model below to calculate 1/${den} of ${total}.`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: `${total}`,
        bars: [
          {
            denominator: den,
            shaded: 1,
            label: `1/${den}`,
          },
        ],
        alt: `Fraction bar with total bracket ${total}, divided into ${den} equal parts with 1 part shaded (1/${den}).`,
      },
      answerLines: 1,
      answer: `${unitVal}`,
      workingSteps: [
        `The whole (${total}) is split into ${den} equal parts.`,
        `Divide by the denominator: ${total} ÷ ${den} = ${unitVal}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportUnitDirect(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([2, 3, 4, 5, 6, 10] as const);
  const unitVal = rng.int(4, 15);
  const total = unitVal * den;

  return {
    signature: `sup-dir:1/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Calculate:   1/${den} of ${total}`,
      answerLines: 1,
      answer: `${unitVal}`,
      workingSteps: [
        `To find 1/${den} of ${total}, divide ${total} by ${den}.`,
        `${total} ÷ ${den} = ${unitVal}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportUnitMvr(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([2, 4, 5, 10] as const);
  const unitVal = rng.pick([5, 6, 8, 10, 12, 15, 20, 25] as const);
  const total = unitVal * den;

  return {
    signature: `sup-mvr:1/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Use the bar model to find 1/${den} of MVR ${total}.`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: `MVR ${total}`,
        bars: [
          {
            denominator: den,
            shaded: 1,
            label: `1/${den}`,
          },
        ],
        alt: `Fraction bar with total bracket MVR ${total}, divided into ${den} equal parts with 1 part shaded.`,
      },
      answerLines: 1,
      answer: `MVR ${unitVal}`,
      workingSteps: [
        `Divide MVR ${total} into ${den} equal parts: ${total} ÷ ${den} = ${unitVal}.`,
        `1/${den} of MVR ${total} = MVR ${unitVal}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportContextClass(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const den = rng.pick([2, 3, 4, 5] as const);
  const unitVal = rng.int(4, 9);
  const total = unitVal * den;

  return {
    signature: `sup-cls:1/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `A Grade 4 class in ${island.display} has ${total} students. 1/${den} of the students belong to the swimming club. How many students are in the swimming club?`,
      ...(total <= 24
        ? {
            visual: {
              type: 'fraction-model' as const,
              style: 'set-objects' as const,
              denominator: den,
              shaded: 1,
              totalObjects: total,
              objectIcon: 'star' as const,
              label: `1/${den} of ${total}`,
              alt: `Set of ${total} star icons with 1/${den} (${unitVal}) shaded and circled.`,
            },
          }
        : {}),
      answerLines: 2,
      answer: `${unitVal} students`,
      workingSteps: [
        `Find 1/${den} of ${total} by dividing by ${den}.`,
        `${total} ÷ ${den} = ${unitVal} students.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportContextProduce(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const prod = rng.pick(PRODUCE_ITEMS);
  const den = rng.pick([2, 3, 4, 5, 6] as const);
  const unitVal = rng.int(2, Math.max(2, Math.floor(24 / den)));
  const total = unitVal * den;

  return {
    signature: `sup-prod:1/${den}of${total}:${prod.item}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `${student} counts ${total} ${prod.item} in a basket and shares 1/${den} of them with neighbours. How many ${prod.unit} did ${student} share?`,
      ...(total <= 24
        ? {
            visual: {
              type: 'fraction-model' as const,
              style: 'set-objects' as const,
              denominator: den,
              shaded: 1,
              totalObjects: total,
              objectIcon: objectIconFor(prod.item, qNum),
              label: `1/${den} of ${total}`,
              alt: `Set of ${total} ${prod.item} icons with 1/${den} (${unitVal}) shaded and circled.`,
            },
          }
        : {}),
      answerLines: 2,
      answer: `${unitVal} ${prod.unit}`,
      workingSteps: [
        `Calculate 1/${den} of ${total}: ${total} ÷ ${den} = ${unitVal}.`,
        `${student} shared ${unitVal} ${prod.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportUnitExplain(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([3, 4, 5, 6, 8] as const);
  const unitVal = rng.int(4, 11);
  const total = unitVal * den;

  return {
    signature: `sup-exp:1/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Find 1/${den} of ${total} and explain which division fact you used.`,
      answerLines: 2,
      answer: `${unitVal} (${total} ÷ ${den} = ${unitVal})`,
      workingSteps: [
        `Finding 1/${den} of a quantity means dividing the whole into ${den} equal groups.`,
        `${total} ÷ ${den} = ${unitVal}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreNonUnitBarModel(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([3, 4, 5, 6, 8, 10] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.int(3, 12);
  const total = unitVal * den;
  const ans = unitVal * num;

  return {
    signature: `core-bar:${num}/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Use the bar model below to calculate ${num}/${den} of ${total}.`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: `${total}`,
        bars: [
          {
            denominator: den,
            shaded: num,
            label: `${num}/${den}`,
          },
        ],
        alt: `Fraction bar with total bracket ${total}, divided into ${den} equal parts with ${num} parts shaded (${num}/${den}).`,
      },
      answerLines: 2,
      answer: `${ans}`,
      workingSteps: [
        `Find 1 equal part (1/${den}): ${total} ÷ ${den} = ${unitVal}.`,
        `Multiply by ${num} shaded parts: ${unitVal} × ${num} = ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreNonUnitMvrBar(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 5, 6, 8, 10] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.pick([5, 8, 10, 12, 15, 20, 25] as const);
  const total = unitVal * den;
  const ans = unitVal * num;

  return {
    signature: `core-mvr:${num}/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction bar below to find ${num}/${den} of MVR ${total}.`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: `MVR ${total}`,
        bars: [
          {
            denominator: den,
            shaded: num,
            label: `${num}/${den}`,
          },
        ],
        alt: `Fraction bar with total bracket MVR ${total}, divided into ${den} equal parts with ${num} parts shaded.`,
      },
      answerLines: 2,
      answer: `MVR ${ans}`,
      workingSteps: [
        `1/${den} of MVR ${total} = ${total} ÷ ${den} = MVR ${unitVal}.`,
        `${num}/${den} of MVR ${total} = ${unitVal} × ${num} = MVR ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreNonUnitDirect(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([3, 4, 5, 6, 7, 8, 9, 10, 12] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.int(4, 15);
  const total = unitVal * den;
  const ans = unitVal * num;

  return {
    signature: `core-dir:${num}/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${num}/${den} of ${total}. Show your division and multiplication steps.`,
      answerLines: 2,
      answer: `${ans}`,
      workingSteps: [
        `Divide by the denominator: ${total} ÷ ${den} = ${unitVal} (this is 1/${den}).`,
        `Multiply by the numerator: ${unitVal} × ${num} = ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreContextMvrSavings(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const den = rng.pick([4, 5, 6, 8, 10] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.pick([10, 12, 15, 20, 25, 30] as const);
  const total = unitVal * den;
  const spent = unitVal * num;

  return {
    signature: `core-ctx-mvr:${num}/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `${student} saves MVR ${total} and spends ${num}/${den} of it on school books. How much money did ${student} spend?`,
      answerLines: 2,
      answer: `MVR ${spent}`,
      workingSteps: [
        `Find 1/${den} of MVR ${total}: ${total} ÷ ${den} = MVR ${unitVal}.`,
        `Find ${num}/${den}: ${unitVal} × ${num} = MVR ${spent}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreContextTunaBasket(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const prod = rng.pick(PRODUCE_ITEMS);
  const den = rng.pick([3, 4, 5, 6, 8] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.int(5, 14);
  const total = unitVal * den;
  const part = unitVal * num;

  return {
    signature: `core-ctx-prod:${num}/${den}of${total}:${prod.item}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `A school fair in ${island.display} prepares ${total} ${prod.item}. By midday, ${num}/${den} of them have been distributed. How many ${prod.unit} were distributed?`,
      ...(total <= 24
        ? {
            visual: {
              type: 'fraction-model' as const,
              style: 'set-objects' as const,
              denominator: den,
              shaded: num,
              totalObjects: total,
              objectIcon: objectIconFor(prod.item, qNum),
              label: `${num}/${den} of ${total}`,
              alt: `Set of ${total} ${prod.item} icons with ${num}/${den} (${part}) shaded and circled.`,
            },
          }
        : {}),
      answerLines: 2,
      answer: `${part} ${prod.unit}`,
      workingSteps: [
        `1/${den} of ${total} = ${total} ÷ ${den} = ${unitVal}.`,
        `${num}/${den} of ${total} = ${unitVal} × ${num} = ${part} ${prod.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCompareQuantities(qNum: number, rng: Rng): BuiltQuestion {
  const d1 = rng.pick([3, 4, 5] as const);
  const d2 = rng.pick([4, 5, 6, 8].filter((d) => d !== d1));
  const n1 = pickCoprimeNumerator(d1, rng);
  const n2 = pickCoprimeNumerator(d2, rng);
  const u1 = rng.int(5, 12);
  const u2 = rng.int(5, 12);
  const t1 = u1 * d1;
  const t2 = u2 * d2;
  const v1 = u1 * n1;
  const v2 = u2 * n2;

  const outcomeStr =
    v1 === v2
      ? `Both are equal (${v1})`
      : v1 > v2
        ? `${n1}/${d1} of ${t1} (${v1} > ${v2})`
        : `${n2}/${d2} of ${t2} (${v2} > ${v1})`;

  return {
    signature: `core-cmp:${n1}/${d1}of${t1}-vs-${n2}/${d2}of${t2}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `Which is greater: ${n1}/${d1} of ${t1}, or ${n2}/${d2} of ${t2}? Calculate both values to justify your answer.`,
      answerLines: 2,
      answer: outcomeStr,
      workingSteps: [
        `${n1}/${d1} of ${t1} = (${t1} ÷ ${d1}) × ${n1} = ${u1} × ${n1} = ${v1}.`,
        `${n2}/${d2} of ${t2} = (${t2} ÷ ${d2}) × ${n2} = ${u2} × ${n2} = ${v2}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeRemainderBarModel(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const den = rng.pick([4, 5, 6, 8, 10] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.pick([10, 12, 15, 20, 25, 30] as const);
  const total = unitVal * den;
  const spent = unitVal * num;
  const left = total - spent;

  return {
    signature: `chal-rem-bar:${num}/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `${student} has MVR ${total} and spends ${num}/${den} of it (shaded below). How much money does ${student} have LEFT?`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: `MVR ${total}`,
        bars: [
          {
            denominator: den,
            shaded: num,
            label: 'Spent',
          },
        ],
        alt: `Fraction bar with total bracket MVR ${total}, divided into ${den} equal parts with ${num} parts shaded as Spent and ${den - num} parts unshaded.`,
      },
      answerLines: 2,
      answer: `MVR ${left}`,
      workingSteps: [
        `Each equal part is ${total} ÷ ${den} = MVR ${unitVal}.`,
        `Spent: ${num} × ${unitVal} = MVR ${spent}. Remaining (${den - num}/${den}): ${total} − ${spent} = MVR ${left}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeFindWholeFromUnit(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const prod = rng.pick(PRODUCE_ITEMS);
  const den = rng.pick([3, 4, 5, 6, 7, 8] as const);
  const unitVal = rng.int(5, 16);
  const whole = unitVal * den;

  return {
    signature: `chal-whole-unit:1/${den}=${unitVal}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `If 1/${den} of a box of ${prod.item} is ${unitVal} ${prod.unit}, how many ${prod.unit} are in the whole box?`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: '?',
        bars: [
          {
            denominator: den,
            shaded: 1,
            label: `${unitVal}`,
          },
        ],
        alt: `Fraction bar with unknown total bracket (?), divided into ${den} equal parts with 1 part labeled ${unitVal}.`,
      },
      answerLines: 2,
      answer: `${whole} ${prod.unit}`,
      workingSteps: [
        `1 equal part (1/${den}) = ${unitVal}.`,
        `The whole has ${den} equal parts: ${unitVal} × ${den} = ${whole} ${prod.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeFindWholeFromNonUnit(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const den = rng.pick([4, 5, 6, 8] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.int(4, 15);
  const partVal = unitVal * num;
  const whole = unitVal * den;

  return {
    signature: `chal-whole-nonunit:${num}/${den}=${partVal}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `At a school in ${island.display}, ${num}/${den} of the students in the science club are Grade 4 students. If there are ${partVal} Grade 4 students, how many students are in the whole club?`,
      visual: {
        type: 'fraction-bar',
        totalBracketLabel: '?',
        bars: [
          {
            denominator: den,
            shaded: num,
            label: `${partVal}`,
          },
        ],
        alt: `Fraction bar with unknown total bracket (?), divided into ${den} equal parts with ${num} shaded parts representing ${partVal}.`,
      },
      answerLines: 3,
      answer: `${whole} students`,
      workingSteps: [
        `Since ${num} equal parts = ${partVal}, find 1 part (1/${den}): ${partVal} ÷ ${num} = ${unitVal}.`,
        `Multiply by ${den} total parts to find the whole: ${unitVal} × ${den} = ${whole} students.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeContextTwoStepRemainder(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const prod = rng.pick(PRODUCE_ITEMS);
  const den = rng.pick([5, 6, 7, 8, 9] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.int(5, 14);
  const total = unitVal * den;
  const used = unitVal * num;
  const rem = total - used;

  return {
    signature: `chal-ctx-rem:${num}/${den}of${total}:${prod.item}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `A community group in ${island.display} collects ${total} ${prod.item}. They deliver ${num}/${den} of them to the harbour. How many ${prod.unit} remain at the centre?`,
      answerLines: 3,
      answer: `${rem} ${prod.unit}`,
      workingSteps: [
        `Find ${num}/${den} of ${total}: (${total} ÷ ${den}) × ${num} = ${unitVal} × ${num} = ${used}.`,
        `Subtract to find the remainder: ${total} − ${used} = ${rem} ${prod.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTwoFractionSpend(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const den = rng.pick([5, 6, 8, 10] as const);
  const n1 = rng.int(1, Math.floor(den / 2) - 1);
  const n2 = rng.int(1, den - n1 - 1);
  const unitVal = rng.pick([10, 15, 20, 25, 30] as const);
  const total = unitVal * den;
  const remParts = den - n1 - n2;
  const remAmount = remParts * unitVal;

  return {
    signature: `chal-2spend:${n1}+${n2}/${den}of${total}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `${student} has MVR ${total}. ${student} spends ${n1}/${den} on a storybook and ${n2}/${den} on a water bottle. How much money does ${student} have left?`,
      answerLines: 3,
      answer: `MVR ${remAmount}`,
      workingSteps: [
        `Total fraction spent: ${n1}/${den} + ${n2}/${den} = ${n1 + n2}/${den}, leaving ${remParts}/${den}.`,
        `1/${den} of MVR ${total} = MVR ${unitVal}, so ${remParts}/${den} = ${remParts} × ${unitVal} = MVR ${remAmount}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeFindWholeMvr(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const den = rng.pick([3, 4, 5, 6, 8] as const);
  const num = pickCoprimeNumerator(den, rng);
  const unitVal = rng.pick([12, 15, 20, 25, 30, 40] as const);
  const partMvr = unitVal * num;
  const wholeMvr = unitVal * den;

  return {
    signature: `chal-whole-mvr:${num}/${den}=${partMvr}`,
    question: {
      id: `naf417-q${qNum}`,
      number: qNum,
      prompt: `${student} spent ${num}/${den} of their savings on a geometry set, which cost MVR ${partMvr}. How much savings did ${student} have altogether before buying it?`,
      answerLines: 3,
      answer: `MVR ${wholeMvr}`,
      workingSteps: [
        `${num} equal parts = MVR ${partMvr}, so 1 part (1/${den}) = ${partMvr} ÷ ${num} = MVR ${unitVal}.`,
        `Total savings (${den} parts) = ${unitVal} × ${den} = MVR ${wholeMvr}.`,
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
    buildSupportUnitBarModel,
    buildSupportUnitDirect,
    buildSupportUnitMvr,
    buildSupportContextClass,
    buildSupportContextProduce,
    buildSupportUnitExplain,
  ],
  core: [
    buildCoreNonUnitBarModel,
    buildCoreNonUnitMvrBar,
    buildCoreNonUnitDirect,
    buildCoreContextMvrSavings,
    buildCoreContextTunaBasket,
    buildCoreCompareQuantities,
  ],
  challenge: [
    buildChallengeRemainderBarModel,
    buildChallengeFindWholeFromUnit,
    buildChallengeFindWholeFromNonUnit,
    buildChallengeContextTwoStepRemainder,
    buildChallengeTwoFractionSpend,
    buildChallengeFindWholeMvr,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use division and the fraction bar models to find unit fractions of whole quantities.',
  core:
    'Find non-unit fractions of quantities by dividing by the denominator first, then multiplying by the numerator.',
  challenge:
    'Solve two-step remainder problems and work backwards from a fractional part to find the whole quantity.',
};

export const naf417Generator: GeneratorModule = {
  outcomeCode: 'NAF417',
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
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 20; attempt++) {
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
        'Why do we divide by the denominator before multiplying by the numerator when finding 3/4 of MVR 80?',
        'How does a fraction bar model help you solve a two-step remainder problem?',
        'Explain how to find the whole quantity when you know that 3/5 of it equals 24.',
      ],
    };
  },
};
