import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  addFractions,
  gcd,
  subtractFractions,
  toMixedNumber,
} from '../fractions';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { fractionModelStyleFor } from '../visualVariety';

/**
 * NAF416 (Grade 4 — Fractions and decimals (F), NIE p. 34):
 * "Perform addition and subtraction of fractions (include mixed fractions) with
 * same denominators and simplify the fractions."
 *
 * Covers:
 * - Adding and subtracting proper fractions and mixed numbers with the same denominator
 * - Simplifying EVERY final answer to lowest terms (gcd(num, den) === 1)
 * - Two-shade `fraction-bar` addition diagrams (`shaded` + `secondShaded`)
 * - Identifying mixed numbers > 1 from multi-whole `fraction-bar` visuals
 * - Regrouping mixed numbers during subtraction (Challenge)
 * - Maldivian cooking & fabric real-life word problems and fraction sequences
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmtMixed(whole: number, num: number, den: number): string {
  if (whole === 0) return `${num}/${den}`;
  if (num === 0) return `${whole}`;
  return `${whole} ${num}/${den}`;
}

const COOKING_CONTEXTS = [
  { item: 'coconut oil', unit: 'cup', verb: 'uses' },
  { item: 'wheat flour', unit: 'kg', verb: 'uses' },
  { item: 'mango puree', unit: 'litre', verb: 'pours' },
  { item: 'sugar', unit: 'cup', verb: 'measures' },
  { item: 'ribbon', unit: 'm', verb: 'cuts' },
  { item: 'cotton fabric', unit: 'm', verb: 'cuts' },
] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportTwoShadeAdd(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 10, 12] as const);
  const n1 = rng.int(1, Math.floor(den / 2));
  const n2 = rng.int(1, den - n1);
  const rawSum = n1 + n2;
  const res = addFractions({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-2shade:${n1}/${den}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Use the two-shaded fraction bar below to calculate ${n1}/${den} + ${n2}/${den}. Write your answer in simplest form.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: den,
            shaded: n1,
            secondShaded: n2,
            label: 'Total',
          },
        ],
        alt: `Fraction bar divided into ${den} equal parts with ${n1} parts shaded grey and ${n2} parts hatched.`,
      },
      answerLines: 1,
      answer: res.mixedText,
      workingSteps: [
        `Add the numerators while keeping denominator ${den}: (${n1} + ${n2})/${den} = ${rawSum}/${den}.`,
        rawSum === den
          ? `${den}/${den} equals 1 whole.`
          : gcd(rawSum, den) > 1
            ? `Simplify ${rawSum}/${den} by dividing top and bottom by ${gcd(rawSum, den)}: ${res.mixedText}.`
            : `${res.mixedText} is already in simplest form.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportProperAdd(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 9, 10, 12] as const);
  const n1 = rng.int(1, den - 2);
  const n2 = rng.int(1, den - n1);
  const rawSum = n1 + n2;
  const res = addFractions({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-add:${n1}/${den}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Add the like fractions and simplify your answer:   ${n1}/${den} + ${n2}/${den}`,
      visual: {
        type: 'fraction-model',
        style: fractionModelStyleFor(den, qNum),
        denominator: den,
        shaded: n1,
        secondShaded: n2,
        alt: `Fraction model divided into ${den} equal parts with ${n1} parts shaded and ${n2} additional parts shaded.`,
      },
      answerLines: 1,
      answer: res.mixedText,
      workingSteps: [
        `Keep the denominator ${den} and add the numerators: ${n1} + ${n2} = ${rawSum}, giving ${rawSum}/${den}.`,
        `Simplest form: ${res.mixedText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportProperSub(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 9, 10, 12] as const);
  const n1 = rng.int(2, den);
  const n2 = rng.int(1, n1 - 1);
  const rawDiff = n1 - n2;
  const res = subtractFractions({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-sub:${n1}/${den}-${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Subtract the like fractions and simplify your answer:   ${n1}/${den} − ${n2}/${den}`,
      answerLines: 1,
      answer: res.mixedText,
      workingSteps: [
        `Keep the denominator ${den} and subtract the numerators: ${n1} − ${n2} = ${rawDiff}, giving ${rawDiff}/${den}.`,
        gcd(rawDiff, den) > 1
          ? `Divide numerator and denominator by ${gcd(rawDiff, den)}: ${res.mixedText}.`
          : `${res.mixedText} is already in simplest form.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportIdentifyMixed(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([3, 4, 5, 6, 8] as const);
  const extra = rng.int(1, den - 1);
  const totalShaded = den + extra;
  const mixed = toMixedNumber(totalShaded, den);

  return {
    signature: `sup-mixed-id:${totalShaded}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Write the shaded pizza amount below as a simplified mixed number, and explain why it is greater than 1.`,
      visual: {
        type: 'fraction-model',
        style: 'pizza',
        denominator: den,
        shaded: totalShaded,
        label: mixed.text,
        hideLabel: true,
        alt: `Two whole pizzas each cut into ${den} equal slices, with 1 whole pizza and ${extra} slices of the second pizza shaded.`,
      },
      answerLines: 2,
      answer: mixed.text,
      workingSteps: [
        `There is 1 completely shaded whole (${den}/${den}) plus ${extra}/${den} more.`,
        `Because there is 1 whole and an extra fractional part, it is greater than 1: ${mixed.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportContextCooking(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const ctx = rng.pick(COOKING_CONTEXTS);
  const den = rng.pick([4, 6, 8, 10] as const);
  const isAdd = rng.bool(0.5);

  if (isAdd) {
    const n1 = rng.int(1, Math.floor(den / 2));
    const n2 = rng.int(1, den - n1);
    const res = addFractions({ num: n1, den }, { num: n2, den });

    return {
      signature: `sup-ctx-add:${n1}/${den}+${n2}/${den}:${ctx.item}`,
      question: {
        id: `naf416-q${qNum}`,
        number: qNum,
        prompt: `${student} ${ctx.verb} ${n1}/${den} ${ctx.unit} of ${ctx.item} in the morning and ${n2}/${den} ${ctx.unit} in the afternoon. How much ${ctx.item} did ${student} use in total? Write your answer in simplest form.`,
        answerLines: 2,
        answer: `${res.mixedText} ${ctx.unit}`,
        workingSteps: [
          `Add: ${n1}/${den} + ${n2}/${den} = ${n1 + n2}/${den}.`,
          `Simplify: ${res.mixedText} ${ctx.unit}.`,
        ],
        marks: 2,
      },
    };
  }

  const n1 = rng.int(3, den);
  const n2 = rng.int(1, n1 - 1);
  const res = subtractFractions({ num: n1, den }, { num: n2, den });

  return {
    signature: `sup-ctx-sub:${n1}/${den}-${n2}/${den}:${ctx.item}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${n1}/${den} ${ctx.unit} of ${ctx.item} and ${ctx.verb} ${n2}/${den} ${ctx.unit}. How much ${ctx.item} is left? Write your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${ctx.unit}`,
      workingSteps: [
        `Subtract: ${n1}/${den} − ${n2}/${den} = ${n1 - n2}/${den}.`,
        `Simplify: ${res.mixedText} ${ctx.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportFractionSequence(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([5, 6, 8, 10, 12] as const);
  const step = rng.pick([1, 2] as const);
  const start = rng.int(1, Math.max(1, den - 3 * step));
  const t1 = start;
  const t2 = start + step;
  const t3 = start + 2 * step;
  const t4 = start + 3 * step;
  const nextAns = toMixedNumber(t4, den).text;

  return {
    signature: `sup-seq:${start}/${den}:+${step}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Continue this fraction sequence and write the next term in simplest form:   ${t1}/${den},  ${t2}/${den},  ${t3}/${den},  ___`,
      answerLines: 1,
      answer: nextAns,
      workingSteps: [
        `The rule is add ${step}/${den} each time.`,
        `${t3}/${den} + ${step}/${den} = ${t4}/${den}, which simplifies to ${nextAns}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreTwoShadeOverOne(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 10] as const);
  const n1 = rng.int(Math.ceil(den / 2), den - 1);
  const n2 = rng.int(den - n1 + 1, den - 1);
  const rawSum = n1 + n2;
  const res = addFractions({ num: n1, den }, { num: n2, den });

  return {
    signature: `core-2shade:${n1}/${den}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Use the two-shaded fraction bars below to find ${n1}/${den} + ${n2}/${den}. Express your answer as a simplified mixed number.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: den,
            shaded: n1,
            secondShaded: n2,
            label: 'Sum',
          },
        ],
        alt: `Two whole fraction bars divided into ${den} equal parts showing ${n1} parts shaded grey plus ${n2} parts hatched.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Add numerators: ${n1}/${den} + ${n2}/${den} = ${rawSum}/${den}.`,
        `Convert to a mixed number and simplify: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMixedAdd(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 9, 10, 12] as const);
  const w1 = rng.int(1, 3);
  const w2 = rng.int(1, 3);
  const n1 = rng.int(1, den - 1);
  const n2 = rng.int(1, den - 1);
  const res = addFractions(
    { num: w1 * den + n1, den },
    { num: w2 * den + n2, den },
  );

  return {
    signature: `core-madd:${w1}+${n1}/${den}+${w2}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Add the mixed numbers and simplify your final answer:   ${fmtMixed(w1, n1, den)} + ${fmtMixed(w2, n2, den)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Add whole numbers: ${w1} + ${w2} = ${w1 + w2}.`,
        `Add fractions: ${n1}/${den} + ${n2}/${den} = ${n1 + n2}/${den}.`,
        `Combine, convert any improper fraction, and simplify: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMixedSubNoRegroup(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 10, 12] as const);
  const w2 = rng.int(1, 3);
  const w1 = w2 + rng.int(1, 3);
  const n1 = rng.int(2, den - 1);
  const n2 = rng.int(1, n1 - 1);
  const res = subtractFractions(
    { num: w1 * den + n1, den },
    { num: w2 * den + n2, den },
  );

  return {
    signature: `core-msub:${w1}+${n1}/${den}-${w2}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Subtract the mixed numbers and write your answer in simplest form:   ${fmtMixed(w1, n1, den)} − ${fmtMixed(w2, n2, den)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Subtract whole numbers: ${w1} − ${w2} = ${w1 - w2}.`,
        `Subtract fractions: ${n1}/${den} − ${n2}/${den} = ${n1 - n2}/${den}.`,
        `Simplify final result: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreWholeMinusFraction(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(2, 5);
  const den = rng.pick([4, 6, 8, 10, 12] as const);
  const n = rng.int(1, den - 1);
  const res = subtractFractions({ num: whole, den: 1 }, { num: n, den });

  return {
    signature: `core-wsub:${whole}-${n}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Calculate and simplify your answer:   ${whole} − ${n}/${den}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Regroup 1 whole as ${den}/${den}: ${whole} = ${whole - 1} ${den}/${den}.`,
        `Subtract: ${whole - 1} ${den}/${den} − ${n}/${den} = ${whole - 1} ${den - n}/${den}, which simplifies to ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreContextFabric(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const ctx = rng.pick(COOKING_CONTEXTS);
  const den = rng.pick([4, 6, 8, 10] as const);
  const w1 = rng.int(1, 3);
  const w2 = rng.int(1, 2);
  const n1 = rng.int(1, den - 1);
  const n2 = rng.int(1, den - 1);
  const res = addFractions(
    { num: w1 * den + n1, den },
    { num: w2 * den + n2, den },
  );

  return {
    signature: `core-ctx:${w1}+${n1}/${den}+${w2}+${n2}/${den}:${ctx.item}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} uses ${fmtMixed(w1, n1, den)} ${ctx.unit} of ${ctx.item} for one batch and ${fmtMixed(w2, n2, den)} ${ctx.unit} for a second batch. How much ${ctx.item} is used altogether? Give your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${ctx.unit}`,
      workingSteps: [
        `Add wholes (${w1} + ${w2} = ${w1 + w2}) and fractions (${n1}/${den} + ${n2}/${den} = ${n1 + n2}/${den}).`,
        `Convert and simplify: ${res.mixedText} ${ctx.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSequenceRule(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 8, 10, 12] as const);
  const step = rng.pick([2, 3] as const);
  const start = rng.int(1, 3);
  const terms = [start, start + step, start + 2 * step, start + 3 * step];
  const shown = terms
    .slice(0, 3)
    .map((n) => `${n}/${den}`)
    .join(',  ');
  const nextAns = toMixedNumber(terms[3], den).text;

  return {
    signature: `core-seq:${start}/${den}:+${step}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `State the rule and write the next term in simplest form:   ${shown},  ___`,
      answerLines: 2,
      answer: nextAns,
      workingSteps: [
        `Rule: add ${step}/${den} to each term.`,
        `4th term: ${terms[2]}/${den} + ${step}/${den} = ${terms[3]}/${den}, which simplifies to ${nextAns}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeMixedSubRegroup(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 8, 9, 10, 12] as const);
  const w2 = rng.int(1, 3);
  const w1 = w2 + rng.int(1, 3);
  // Guarantee n1 < n2 so regrouping from the whole number is required!
  const n1 = rng.int(1, Math.floor(den / 2) - 1);
  const n2 = rng.int(n1 + 1, den - 1);
  const res = subtractFractions(
    { num: w1 * den + n1, den },
    { num: w2 * den + n2, den },
  );

  return {
    signature: `chal-regroup:${w1}+${n1}/${den}-${w2}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Subtract by regrouping a whole into fraction parts, and write your answer in simplest form:   ${fmtMixed(w1, n1, den)} − ${fmtMixed(w2, n2, den)}`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: [
        `Since ${n1}/${den} < ${n2}/${den}, regroup 1 whole from ${w1}: ${w1} ${n1}/${den} = ${w1 - 1} ${n1 + den}/${den}.`,
        `Subtract wholes (${w1 - 1} − ${w2} = ${w1 - 1 - w2}) and fractions (${n1 + den}/${den} − ${n2}/${den} = ${n1 + den - n2}/${den}).`,
        `Simplify: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreeTermAdd(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 8, 10, 12] as const);
  const w1 = rng.int(1, 2);
  const n1 = rng.int(1, den - 1);
  const n2 = rng.int(1, den - 1);
  const n3 = rng.int(1, den - 1);
  const totalNum = w1 * den + n1 + n2 + n3;
  const ans = toMixedNumber(totalNum, den).text;

  return {
    signature: `chal-3add:${w1}+${n1}+${n2}+${n3}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Calculate the total and express your answer as a simplified mixed number:   ${fmtMixed(w1, n1, den)} + ${n2}/${den} + ${n3}/${den}`,
      answerLines: 2,
      answer: ans,
      workingSteps: [
        `Add the fraction parts: (${n1} + ${n2} + ${n3})/${den} = ${n1 + n2 + n3}/${den}.`,
        `Combine with ${w1} whole(s) and simplify: ${ans}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingAddend(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 8, 10, 12] as const);
  const startNum = rng.int(2, den - 1);
  const missingNum = rng.int(2, den - 1);
  const targetNum = startNum + missingNum;
  const targetStr = toMixedNumber(targetNum, den).text;
  const missingAns = toMixedNumber(missingNum, den).text;

  return {
    signature: `chal-miss:${startNum}/${den}+?=${targetNum}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Find the missing fraction in simplest form:   ${startNum}/${den} + ___ = ${targetStr}`,
      answerLines: 2,
      answer: missingAns,
      workingSteps: [
        `Rewrite ${targetStr} with denominator ${den}: ${targetNum}/${den}.`,
        `Subtract: ${targetNum}/${den} − ${startNum}/${den} = ${missingNum}/${den}, which simplifies to ${missingAns}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeContextTwoStep(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const den = rng.pick([6, 8, 10, 12] as const);
  const startW = rng.int(4, 6);
  const startN = rng.int(1, Math.floor(den / 2));
  const use1W = 1;
  const use1N = rng.int(2, den - 2);
  const use2W = 1;
  const use2N = rng.int(1, den - 1);

  const totalUsed = addFractions(
    { num: use1W * den + use1N, den },
    { num: use2W * den + use2N, den },
  );
  const remaining = subtractFractions(
    { num: startW * den + startN, den },
    { num: totalUsed.num, den: totalUsed.den },
  );

  return {
    signature: `chal-ctx2:${startW}+${startN}/${den}-(${use1N}+${use2N})`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `A tailor in ${island.display} starts with ${fmtMixed(startW, startN, den)} m of fabric. ${student} cuts ${fmtMixed(use1W, use1N, den)} m for a dress and ${fmtMixed(use2W, use2N, den)} m for a shirt. How much fabric remains, in simplest form?`,
      answerLines: 3,
      answer: `${remaining.mixedText} m`,
      workingSteps: [
        `Total fabric used: ${fmtMixed(use1W, use1N, den)} + ${fmtMixed(use2W, use2N, den)} = ${totalUsed.mixedText} m.`,
        `Subtract from ${fmtMixed(startW, startN, den)} m and simplify: ${remaining.mixedText} m.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSequenceDecreasing(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const den = rng.pick([4, 6, 8, 10] as const);
  const step = rng.pick([2, 3] as const);
  const startNum = rng.int(den * 2 + 4 * step, den * 3 + 4 * step);
  const t1 = toMixedNumber(startNum, den).text;
  const t2 = toMixedNumber(startNum - step, den).text;
  const t3 = toMixedNumber(startNum - 2 * step, den).text;
  const t4 = toMixedNumber(startNum - 3 * step, den).text;
  const t5 = toMixedNumber(startNum - 4 * step, den).text;

  return {
    signature: `chal-seq-dec:${startNum}/${den}:-${step}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Find the next two terms (in simplest form) of this decreasing mixed-number sequence:   ${t1},  ${t2},  ${t3},  ___,  ___`,
      answerLines: 2,
      answer: `${t4}, ${t5}`,
      workingSteps: [
        `Each step subtracts ${toMixedNumber(step, den).text} (${step}/${den}).`,
        `4th term: ${t4}; 5th term: ${t5}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeWholeMinusMixed(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([6, 8, 10, 12] as const);
  const w2 = rng.int(1, 3);
  const whole = w2 + rng.int(2, 4);
  const n2 = rng.int(1, den - 1);
  const res = subtractFractions(
    { num: whole, den: 1 },
    { num: w2 * den + n2, den },
  );

  return {
    signature: `chal-wm:${whole}-${w2}+${n2}/${den}`,
    question: {
      id: `naf416-q${qNum}`,
      number: qNum,
      prompt: `Subtract the mixed number from the whole number and simplify:   ${whole} − ${fmtMixed(w2, n2, den)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Rewrite ${whole} as ${whole - 1} ${den}/${den}.`,
        `Subtract: (${whole - 1} − ${w2}) and (${den}/${den} − ${n2}/${den}) = ${whole - 1 - w2} ${den - n2}/${den}, which simplifies to ${res.mixedText}.`,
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
    buildSupportTwoShadeAdd,
    buildSupportProperAdd,
    buildSupportProperSub,
    buildSupportIdentifyMixed,
    buildSupportContextCooking,
    buildSupportFractionSequence,
  ],
  core: [
    buildCoreTwoShadeOverOne,
    buildCoreMixedAdd,
    buildCoreMixedSubNoRegroup,
    buildCoreWholeMinusFraction,
    buildCoreContextFabric,
    buildCoreSequenceRule,
  ],
  challenge: [
    buildChallengeMixedSubRegroup,
    buildChallengeThreeTermAdd,
    buildChallengeMissingAddend,
    buildChallengeContextTwoStep,
    buildChallengeSequenceDecreasing,
    buildChallengeWholeMinusMixed,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Add and subtract fractions with the same denominator, and simplify every final answer.',
  core:
    'Add and subtract like fractions and mixed numbers, converting improper fractions and simplifying all answers.',
  challenge:
    'Regroup mixed numbers when subtracting, continue fraction sequences, and solve multi-step word problems in simplest form.',
};

export const naf416Generator: GeneratorModule = {
  outcomeCode: 'NAF416',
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
        'Why do we keep the denominator the same when adding or subtracting like fractions?',
        'When subtracting 4 1/6 − 1 5/6, why do we regroup 1 whole as 6/6?',
        'How can you check that your final fraction answer is fully simplified?',
      ],
    };
  },
};
