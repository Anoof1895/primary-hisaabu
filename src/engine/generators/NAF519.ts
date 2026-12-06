import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  addFractions,
  lcm,
  subtractFractions,
  toMixedNumber,
} from '../fractions';
import type { Fraction } from '../fractions';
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
 * NAF519 (Grade 5 — Fractions and decimals (F), NIE p. 49):
 * "Solve problems involving addition and subtraction of fractions (denominators
 * of given fractions not exceeding 12 and two fractions; not more than 2
 * different denominators)."
 *
 * Covers:
 * - LCM common denominator for adding and subtracting 2 fractions (denominators <= 12)
 * - Answers simplified to lowest terms (gcd === 1)
 * - Stacked fraction-bar visuals
 * - Maldivian real-life word problems (harvest, fuel, cooking, ribbon)
 * - Simple fraction sequences with rule explanations
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmtFrac(f: Fraction): string {
  return `${f.num}/${f.den}`;
}

function fmtMixed(whole: number, num: number, den: number): string {
  return `${whole} ${num}/${den}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (related denominators <= 12)
// ---------------------------------------------------------------------------

function buildSupportAddBar(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 1, den: 2 }, b: { num: 1, den: 4 } },
    { a: { num: 1, den: 3 }, b: { num: 1, den: 6 } },
    { a: { num: 1, den: 4 }, b: { num: 3, den: 8 } },
    { a: { num: 2, den: 5 }, b: { num: 3, den: 10 } },
    { a: { num: 1, den: 2 }, b: { num: 3, den: 8 } },
    { a: { num: 1, den: 3 }, b: { num: 5, den: 12 } },
    { a: { num: 1, den: 4 }, b: { num: 5, den: 12 } },
    { a: { num: 1, den: 6 }, b: { num: 5, den: 12 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = addFractions(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `sup-add-bar:${fmtFrac(a)}+${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction bars and a common denominator to calculate ${fmtFrac(a)} + ${fmtFrac(b)}. Give your answer in simplest form.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: a.den, shaded: a.num, label: fmtFrac(a) },
          { denominator: b.den, shaded: b.num, label: fmtFrac(b) },
        ],
        alt: `Stacked fraction bars showing ${fmtFrac(a)} and ${fmtFrac(b)}.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}: ${fmtFrac(a)} = ${aS}/${cd}.`,
        `Add: ${aS}/${cd} + ${bS}/${cd} = ${aS + bS}/${cd}${res.mixedText !== `${aS + bS}/${cd}` ? ` = ${res.mixedText}` : ''}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSubRelated(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 3, den: 4 }, b: { num: 1, den: 2 } },
    { a: { num: 5, den: 6 }, b: { num: 1, den: 3 } },
    { a: { num: 7, den: 8 }, b: { num: 1, den: 4 } },
    { a: { num: 7, den: 10 }, b: { num: 1, den: 5 } },
    { a: { num: 5, den: 6 }, b: { num: 1, den: 2 } },
    { a: { num: 7, den: 9 }, b: { num: 1, den: 3 } },
    { a: { num: 11, den: 12 }, b: { num: 1, den: 4 } },
    { a: { num: 7, den: 12 }, b: { num: 1, den: 6 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = subtractFractions(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `sup-sub:${fmtFrac(a)}-${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Subtract and simplify your answer to lowest terms: ${fmtFrac(a)} − ${fmtFrac(b)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}: rewrite ${fmtFrac(b)} as ${bS}/${cd}.`,
        `Subtract: ${aS}/${cd} − ${bS}/${cd} = ${aS - bS}/${cd}${res.mixedText !== `${aS - bS}/${cd}` ? ` = ${res.mixedText}` : ''}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportAddRelated(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 1, den: 2 }, b: { num: 3, den: 4 } },
    { a: { num: 2, den: 3 }, b: { num: 5, den: 6 } },
    { a: { num: 3, den: 4 }, b: { num: 5, den: 8 } },
    { a: { num: 3, den: 5 }, b: { num: 7, den: 10 } },
    { a: { num: 2, den: 3 }, b: { num: 4, den: 9 } },
    { a: { num: 5, den: 6 }, b: { num: 7, den: 12 } },
    { a: { num: 1, den: 2 }, b: { num: 5, den: 6 } },
    { a: { num: 3, den: 4 }, b: { num: 7, den: 12 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = addFractions(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `sup-add:${fmtFrac(a)}+${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Add the fractions and write your answer in simplest form: ${fmtFrac(a)} + ${fmtFrac(b)}`,
      visual: {
        type: 'fraction-model',
        style: fractionModelStyleFor(cd, qNum),
        denominator: a.den,
        shaded: a.num,
        label: fmtFrac(a),
        compareWith: {
          denominator: b.den,
          shaded: b.num,
          label: fmtFrac(b),
        },
        alt: `Two fraction models showing ${fmtFrac(a)} and ${fmtFrac(b)} to add together.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}: ${fmtFrac(a)} = ${aS}/${cd}.`,
        `Add: ${aS}/${cd} + ${bS}/${cd} = ${aS + bS}/${cd} = ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWordAdd(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { a: { num: 1, den: 2 }, b: { num: 1, den: 4 }, unit: 'litres', item: 'kurumba juice' },
    { a: { num: 2, den: 3 }, b: { num: 1, den: 6 }, unit: 'kg', item: 'fresh papaya' },
    { a: { num: 1, den: 4 }, b: { num: 5, den: 8 }, unit: 'metres', item: 'craft ribbon' },
    { a: { num: 2, den: 5 }, b: { num: 3, den: 10 }, unit: 'litres', item: 'drinking water' },
    { a: { num: 1, den: 3 }, b: { num: 5, den: 9 }, unit: 'kg', item: 'island bananas' },
    { a: { num: 1, den: 2 }, b: { num: 5, den: 12 }, unit: 'litres', item: 'coconut oil' },
  ] as const;
  const c = rng.pick(cases);
  const res = addFractions(c.a, c.b);
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);

  return {
    signature: `sup-wadd:${fmtFrac(c.a)}+${fmtFrac(c.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `At the market in ${island.display}, ${student} buys ${fmtFrac(c.a)} ${c.unit} of ${c.item} in the morning and ${fmtFrac(c.b)} ${c.unit} in the afternoon. How much ${c.item} does ${student} buy altogether? Simplify your answer.`,
      visual: {
        type: 'fraction-model',
        style: 'pie',
        denominator: cd,
        shaded: aS,
        secondShaded: bS,
        alt: `Pie fraction model divided into ${cd} equal parts with ${aS} parts shaded and ${bS} additional parts shaded.`,
      },
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `LCM(${c.a.den}, ${c.b.den}) = ${cd}: ${aS}/${cd} + ${bS}/${cd} = ${aS + bS}/${cd}.`,
        `Simplify: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSequence(qNum: number, rng: Rng): BuiltQuestion {
  const sequences = [
    { start: { num: 1, den: 8 }, step: { num: 1, den: 4 } },
    { start: { num: 1, den: 6 }, step: { num: 1, den: 3 } },
    { start: { num: 1, den: 10 }, step: { num: 1, den: 5 } },
    { start: { num: 1, den: 12 }, step: { num: 1, den: 6 } },
    { start: { num: 1, den: 4 }, step: { num: 1, den: 4 } },
    { start: { num: 1, den: 12 }, step: { num: 1, den: 4 } },
  ] as const;
  const seq = rng.pick(sequences);
  const terms: string[] = [];
  let cur: Fraction = seq.start;
  for (let i = 0; i < 5; i++) {
    terms.push(toMixedNumber(cur.num, cur.den).text);
    const next = addFractions(cur, seq.step);
    cur = { num: next.num, den: next.den };
  }

  return {
    signature: `sup-seq:${fmtFrac(seq.start)}+${fmtFrac(seq.step)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Continue this fraction sequence by adding ${fmtFrac(seq.step)} each time. Write the next two terms in simplest form: ${terms.slice(0, 3).join(', ')}, ___, ___`,
      answerLines: 1,
      answer: `${terms[3]}, ${terms[4]}`,
      workingSteps: [
        `Rule: add ${fmtFrac(seq.step)} to each term.`,
        `4th term: ${terms[2]} + ${fmtFrac(seq.step)} = ${terms[3]}; 5th term: ${terms[3]} + ${fmtFrac(seq.step)} = ${terms[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWordSub(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { a: { num: 7, den: 8 }, b: { num: 1, den: 2 }, unit: 'litres', item: 'dhoni engine oil' },
    { a: { num: 5, den: 6 }, b: { num: 1, den: 3 }, unit: 'kg', item: 'flour' },
    { a: { num: 9, den: 10 }, b: { num: 2, den: 5 }, unit: 'litres', item: 'drinking water' },
    { a: { num: 11, den: 12 }, b: { num: 1, den: 3 }, unit: 'metres', item: 'fishing line' },
    { a: { num: 3, den: 4 }, b: { num: 3, den: 8 }, unit: 'kg', item: 'dried tuna' },
    { a: { num: 8, den: 9 }, b: { num: 1, den: 3 }, unit: 'litres', item: 'coconut milk' },
  ] as const;
  const c = rng.pick(cases);
  const res = subtractFractions(c.a, c.b);
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);

  return {
    signature: `sup-wsub:${fmtFrac(c.a)}-${fmtFrac(c.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `${student} starts with ${fmtFrac(c.a)} ${c.unit} of ${c.item} and uses ${fmtFrac(c.b)} ${c.unit}. How much ${c.item} is left? Give your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `LCM(${c.a.den}, ${c.b.den}) = ${cd}: ${aS}/${cd} − ${bS}/${cd} = ${aS - bS}/${cd}.`,
        `Simplify: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (unlike denominators <= 12 using LCM)
// ---------------------------------------------------------------------------

function buildCoreAddLcm(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 1, den: 2 }, b: { num: 1, den: 3 } },
    { a: { num: 1, den: 3 }, b: { num: 1, den: 4 } },
    { a: { num: 2, den: 3 }, b: { num: 1, den: 4 } },
    { a: { num: 2, den: 5 }, b: { num: 1, den: 3 } },
    { a: { num: 3, den: 4 }, b: { num: 1, den: 6 } },
    { a: { num: 3, den: 5 }, b: { num: 1, den: 4 } },
    { a: { num: 5, den: 6 }, b: { num: 1, den: 4 } },
    { a: { num: 3, den: 8 }, b: { num: 5, den: 12 } },
    { a: { num: 4, den: 9 }, b: { num: 1, den: 6 } },
    { a: { num: 2, den: 5 }, b: { num: 3, den: 8 } },
    { a: { num: 5, den: 8 }, b: { num: 1, den: 6 } },
    { a: { num: 5, den: 9 }, b: { num: 5, den: 12 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = addFractions(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `core-add:${fmtFrac(a)}+${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Use the LCM to find a common denominator and calculate: ${fmtFrac(a)} + ${fmtFrac(b)}. Write your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}: ${fmtFrac(a)} = ${aS}/${cd} and ${fmtFrac(b)} = ${bS}/${cd}.`,
        `Add and simplify: ${aS}/${cd} + ${bS}/${cd} = ${aS + bS}/${cd}${res.mixedText !== `${aS + bS}/${cd}` ? ` = ${res.mixedText}` : ''}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSubLcm(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 2, den: 3 }, b: { num: 1, den: 2 } },
    { a: { num: 3, den: 4 }, b: { num: 1, den: 3 } },
    { a: { num: 4, den: 5 }, b: { num: 1, den: 2 } },
    { a: { num: 5, den: 6 }, b: { num: 1, den: 4 } },
    { a: { num: 7, den: 8 }, b: { num: 5, den: 12 } },
    { a: { num: 5, den: 6 }, b: { num: 3, den: 8 } },
    { a: { num: 7, den: 9 }, b: { num: 1, den: 6 } },
    { a: { num: 3, den: 4 }, b: { num: 2, den: 5 } },
    { a: { num: 7, den: 10 }, b: { num: 1, den: 4 } },
    { a: { num: 5, den: 8 }, b: { num: 1, den: 3 } },
    { a: { num: 11, den: 12 }, b: { num: 3, den: 8 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = subtractFractions(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `core-sub:${fmtFrac(a)}-${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Find the LCM of the denominators and subtract: ${fmtFrac(a)} − ${fmtFrac(b)}. Give your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}: ${fmtFrac(a)} = ${aS}/${cd} and ${fmtFrac(b)} = ${bS}/${cd}.`,
        `Subtract and simplify: ${aS}/${cd} − ${bS}/${cd} = ${aS - bS}/${cd}${res.mixedText !== `${aS - bS}/${cd}` ? ` = ${res.mixedText}` : ''}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreAddVisualBar(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 1, den: 2 }, b: { num: 1, den: 3 } },
    { a: { num: 1, den: 3 }, b: { num: 1, den: 4 } },
    { a: { num: 2, den: 3 }, b: { num: 1, den: 4 } },
    { a: { num: 3, den: 4 }, b: { num: 1, den: 6 } },
    { a: { num: 1, den: 2 }, b: { num: 2, den: 5 } },
    { a: { num: 2, den: 5 }, b: { num: 1, den: 4 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = addFractions(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `core-bar:${fmtFrac(a)}+${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `The bars below represent ${fmtFrac(a)} and ${fmtFrac(b)}. Find their sum in simplest form using LCM(${a.den}, ${b.den}).`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: a.den, shaded: a.num, label: fmtFrac(a) },
          { denominator: b.den, shaded: b.num, label: fmtFrac(b) },
        ],
        alt: `Two stacked fraction bars showing ${fmtFrac(a)} and ${fmtFrac(b)}.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}: ${aS}/${cd} + ${bS}/${cd} = ${aS + bS}/${cd}.`,
        `Simplest form: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreWordAdd(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { a: { num: 2, den: 3 }, b: { num: 1, den: 4 }, unit: 'kg', item: 'watermelons from an island farm' },
    { a: { num: 3, den: 4 }, b: { num: 2, den: 5 }, unit: 'litres', item: 'boat fuel' },
    { a: { num: 5, den: 6 }, b: { num: 3, den: 8 }, unit: 'litres', item: 'mango juice' },
    { a: { num: 3, den: 5 }, b: { num: 1, den: 3 }, unit: 'kg', item: 'fresh skipjack tuna' },
    { a: { num: 5, den: 8 }, b: { num: 5, den: 12 }, unit: 'metres', item: 'cloth for a dhoni sail patch' },
    { a: { num: 4, den: 9 }, b: { num: 1, den: 6 }, unit: 'kg', item: 'breadfruit' },
  ] as const;
  const c = rng.pick(cases);
  const res = addFractions(c.a, c.b);
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);

  return {
    signature: `core-wadd:${fmtFrac(c.a)}+${fmtFrac(c.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} collects ${fmtFrac(c.a)} ${c.unit} of ${c.item} on Saturday and ${fmtFrac(c.b)} ${c.unit} on Sunday. Find the total amount in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `LCM(${c.a.den}, ${c.b.den}) = ${cd}: ${aS}/${cd} + ${bS}/${cd} = ${aS + bS}/${cd}.`,
        `Total in simplest form: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreWordSub(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { a: { num: 5, den: 6 }, b: { num: 3, den: 8 }, unit: 'litres', item: 'coconut oil' },
    { a: { num: 3, den: 4 }, b: { num: 2, den: 5 }, unit: 'km', item: 'to the harbour' },
    { a: { num: 7, den: 8 }, b: { num: 5, den: 12 }, unit: 'metres', item: 'of rope' },
    { a: { num: 4, den: 5 }, b: { num: 1, den: 3 }, unit: 'kg', item: 'of rice' },
    { a: { num: 7, den: 9 }, b: { num: 1, den: 6 }, unit: 'litres', item: 'of rainwater' },
    { a: { num: 5, den: 6 }, b: { num: 1, den: 4 }, unit: 'kg', item: 'of sweet potatoes' },
  ] as const;
  const c = rng.pick(cases);
  const res = subtractFractions(c.a, c.b);
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);

  return {
    signature: `core-wsub:${fmtFrac(c.a)}-${fmtFrac(c.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `${student} in ${island.display} needs ${fmtFrac(c.a)} ${c.unit} ${c.item} and has already completed ${fmtFrac(c.b)} ${c.unit}. How much more is needed? Write your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `LCM(${c.a.den}, ${c.b.den}) = ${cd}: ${aS}/${cd} − ${bS}/${cd} = ${aS - bS}/${cd}.`,
        `Remaining amount: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSequence(qNum: number, rng: Rng): BuiltQuestion {
  // All shown terms have denominators <= 12
  const sequences = [
    { start: { num: 1, den: 6 }, step: { num: 1, den: 4 }, op: '+' as const },
    { start: { num: 1, den: 12 }, step: { num: 1, den: 4 }, op: '+' as const },
    { start: { num: 5, den: 6 }, step: { num: 1, den: 4 }, op: '-' as const },
    { start: { num: 11, den: 12 }, step: { num: 1, den: 6 }, op: '-' as const },
    { start: { num: 1, den: 4 }, step: { num: 1, den: 6 }, op: '+' as const },
    { start: { num: 11, den: 12 }, step: { num: 1, den: 4 }, op: '-' as const },
  ];
  const seq = rng.pick(sequences);
  const terms: string[] = [];
  let cur: Fraction = seq.start;
  for (let i = 0; i < 4; i++) {
    terms.push(toMixedNumber(cur.num, cur.den).text);
    const next =
      seq.op === '+'
        ? addFractions(cur, seq.step)
        : subtractFractions(cur, seq.step);
    cur = { num: next.num, den: next.den };
  }
  const verb = seq.op === '+' ? 'add' : 'subtract';

  return {
    signature: `core-seq:${fmtFrac(seq.start)}${seq.op}${fmtFrac(seq.step)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Find the rule for this fraction sequence and write the next term in simplest form: ${terms.slice(0, 3).join(', ')}, ___`,
      answerLines: 2,
      answer: `Rule: ${verb} ${fmtFrac(seq.step)}; Next: ${terms[3]}`,
      workingSteps: [
        `Compare consecutive terms using a common denominator: each step changes by ${seq.op === '+' ? '+' : '−'}${fmtFrac(seq.step)}.`,
        `Next term: ${terms[2]} ${seq.op === '+' ? '+' : '−'} ${fmtFrac(seq.step)} = ${terms[3]}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (mixed numbers, regrouping, missing fraction, multi-step)
// ---------------------------------------------------------------------------

function buildChallengeAddMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { w1: 1, a: { num: 3, den: 4 }, w2: 2, b: { num: 5, den: 6 } },
    { w1: 2, a: { num: 2, den: 3 }, w2: 1, b: { num: 3, den: 5 } },
    { w1: 1, a: { num: 5, den: 8 }, w2: 2, b: { num: 7, den: 12 } },
    { w1: 2, a: { num: 4, den: 9 }, w2: 1, b: { num: 5, den: 6 } },
    { w1: 3, a: { num: 3, den: 5 }, w2: 1, b: { num: 3, den: 4 } },
    { w1: 2, a: { num: 7, den: 10 }, w2: 1, b: { num: 3, den: 4 } },
  ] as const;
  const p = rng.pick(pool);
  const f1: Fraction = { num: p.w1 * p.a.den + p.a.num, den: p.a.den };
  const f2: Fraction = { num: p.w2 * p.b.den + p.b.num, den: p.b.den };
  const res = addFractions(f1, f2);
  const cd = lcm(p.a.den, p.b.den);
  const fracSum = addFractions(p.a, p.b);

  return {
    signature: `chal-add-mix:${p.w1}_${fmtFrac(p.a)}+${p.w2}_${fmtFrac(p.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Add the mixed numbers and give your answer in simplest form: ${fmtMixed(p.w1, p.a.num, p.a.den)} + ${fmtMixed(p.w2, p.b.num, p.b.den)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Add wholes: ${p.w1} + ${p.w2} = ${p.w1 + p.w2}.`,
        `Add fractional parts using LCM(${p.a.den}, ${p.b.den}) = ${cd}: ${fmtFrac(p.a)} + ${fmtFrac(p.b)} = ${fracSum.mixedText}.`,
        `Combine: ${p.w1 + p.w2} + ${fracSum.mixedText} = ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSubMixedRegroup(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { w1: 3, a: { num: 1, den: 4 }, w2: 1, b: { num: 5, den: 6 } },
    { w1: 4, a: { num: 1, den: 3 }, w2: 1, b: { num: 3, den: 4 } },
    { w1: 3, a: { num: 3, den: 8 }, w2: 1, b: { num: 7, den: 12 } },
    { w1: 4, a: { num: 1, den: 5 }, w2: 2, b: { num: 2, den: 3 } },
    { w1: 3, a: { num: 1, den: 6 }, w2: 1, b: { num: 4, den: 9 } },
    { w1: 5, a: { num: 1, den: 4 }, w2: 2, b: { num: 7, den: 10 } },
  ] as const;
  const p = rng.pick(pool);
  const f1: Fraction = { num: p.w1 * p.a.den + p.a.num, den: p.a.den };
  const f2: Fraction = { num: p.w2 * p.b.den + p.b.num, den: p.b.den };
  const res = subtractFractions(f1, f2);
  const cd = lcm(p.a.den, p.b.den);
  const f1S = f1.num * (cd / f1.den);
  const f2S = f2.num * (cd / f2.den);

  return {
    signature: `chal-sub-mix:${p.w1}_${fmtFrac(p.a)}-${p.w2}_${fmtFrac(p.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Subtract the mixed numbers (regroup carefully) and simplify: ${fmtMixed(p.w1, p.a.num, p.a.den)} − ${fmtMixed(p.w2, p.b.num, p.b.den)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Convert to improper fractions with LCM(${p.a.den}, ${p.b.den}) = ${cd}: ${f1S}/${cd} − ${f2S}/${cd} = ${f1S - f2S}/${cd}.`,
        `Convert back to a simplified mixed number: ${res.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMissingFraction(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { given: { num: 1, den: 4 }, total: { num: 11, den: 12 }, op: '+' as const },
    { given: { num: 2, den: 5 }, total: { num: 9, den: 10 }, op: '+' as const },
    { given: { num: 1, den: 3 }, total: { num: 7, den: 8 }, op: '+' as const },
    { given: { num: 5, den: 6 }, total: { num: 1, den: 4 }, op: '-' as const },
    { given: { num: 7, den: 8 }, total: { num: 1, den: 6 }, op: '-' as const },
    { given: { num: 11, den: 12 }, total: { num: 2, den: 9 }, op: '-' as const },
  ];
  const p = rng.pick(pool);
  const ans =
    p.op === '+'
      ? subtractFractions(p.total, p.given)
      : subtractFractions(p.given, p.total);
  const cd = lcm(p.given.den, p.total.den);

  const equation =
    p.op === '+'
      ? `___ + ${fmtFrac(p.given)} = ${fmtFrac(p.total)}`
      : `${fmtFrac(p.given)} − ___ = ${fmtFrac(p.total)}`;

  return {
    signature: `chal-miss:${equation}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `Find the missing fraction in simplest form: ${equation}`,
      answerLines: 2,
      answer: ans.mixedText,
      workingSteps: [
        p.op === '+'
          ? `Use inverse subtraction: ${fmtFrac(p.total)} − ${fmtFrac(p.given)} (LCM = ${cd}).`
          : `Subtract the result from the starting fraction: ${fmtFrac(p.given)} − ${fmtFrac(p.total)} (LCM = ${cd}).`,
        `Missing fraction in simplest form: ${ans.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { target: 2, a: { num: 3, den: 4 }, b: { num: 5, den: 6 }, unit: 'litres', item: 'drinking water' },
    { target: 2, a: { num: 2, den: 3 }, b: { num: 4, den: 5 }, unit: 'kg', item: 'flour for island baking' },
    { target: 2, a: { num: 5, den: 8 }, b: { num: 7, den: 12 }, unit: 'metres', item: 'fishing net cord' },
    { target: 2, a: { num: 4, den: 5 }, b: { num: 3, den: 4 }, unit: 'litres', item: 'dhoni fuel' },
    { target: 2, a: { num: 5, den: 6 }, b: { num: 4, den: 9 }, unit: 'kg', item: 'dried fish' },
  ] as const;
  const c = rng.pick(cases);
  const sum = addFractions(c.a, c.b);
  const rem = subtractFractions({ num: c.target, den: 1 }, { num: sum.num, den: sum.den });
  const cd = lcm(c.a.den, c.b.den);

  return {
    signature: `chal-multi:${c.target}:${fmtFrac(c.a)}+${fmtFrac(c.b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `A container in ${island.display} holds ${c.target} ${c.unit} of ${c.item}. ${student} uses ${fmtFrac(c.a)} ${c.unit} in the morning and ${fmtFrac(c.b)} ${c.unit} in the evening. How much ${c.item} remains in the container?`,
      answerLines: 3,
      answer: `${rem.mixedText} ${c.unit}`,
      workingSteps: [
        `Total used (LCM = ${cd}): ${fmtFrac(c.a)} + ${fmtFrac(c.b)} = ${sum.mixedText} ${c.unit}.`,
        `Remaining: ${c.target} − ${sum.mixedText} = ${rem.mixedText} ${c.unit}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeHowMuchOverOne(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 3, den: 4 }, b: { num: 5, den: 6 } },
    { a: { num: 2, den: 3 }, b: { num: 3, den: 4 } },
    { a: { num: 4, den: 5 }, b: { num: 1, den: 2 } },
    { a: { num: 5, den: 8 }, b: { num: 7, den: 12 } },
    { a: { num: 7, den: 9 }, b: { num: 5, den: 6 } },
    { a: { num: 7, den: 10 }, b: { num: 3, den: 4 } },
  ];
  const { a, b } = rng.pick(pool);
  const sum = addFractions(a, b);
  const over = subtractFractions({ num: sum.num, den: sum.den }, { num: 1, den: 1 });
  const cd = lcm(a.den, b.den);

  return {
    signature: `chal-over1:${fmtFrac(a)}+${fmtFrac(b)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `By how much is the sum ${fmtFrac(a)} + ${fmtFrac(b)} greater than 1 whole? Give your answer in simplest form.`,
      answerLines: 2,
      answer: over.mixedText,
      workingSteps: [
        `Find the sum using LCM(${a.den}, ${b.den}) = ${cd}: ${fmtFrac(a)} + ${fmtFrac(b)} = ${sum.mixedText}.`,
        `Subtract 1 whole: ${sum.mixedText} − 1 = ${over.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeSequenceMixed(qNum: number, rng: Rng): BuiltQuestion {
  const sequences = [
    { start: { num: 4, den: 3 }, step: { num: 1, den: 4 }, op: '-' as const },
    { start: { num: 3, den: 4 }, step: { num: 1, den: 3 }, op: '+' as const },
    { start: { num: 5, den: 6 }, step: { num: 1, den: 4 }, op: '+' as const },
    { start: { num: 19, den: 12 }, step: { num: 1, den: 4 }, op: '-' as const },
    { start: { num: 11, den: 10 }, step: { num: 1, den: 5 }, op: '-' as const },
  ];
  const seq = rng.pick(sequences);
  const terms: string[] = [];
  let cur: Fraction = seq.start;
  for (let i = 0; i < 4; i++) {
    terms.push(toMixedNumber(cur.num, cur.den).text);
    const next =
      seq.op === '+'
        ? addFractions(cur, seq.step)
        : subtractFractions(cur, seq.step);
    cur = { num: next.num, den: next.den };
  }
  const verb = seq.op === '+' ? 'add' : 'subtract';

  return {
    signature: `chal-seq:${fmtFrac(seq.start)}${seq.op}${fmtFrac(seq.step)}`,
    question: {
      id: `naf519-q${qNum}`,
      number: qNum,
      prompt: `State the constant fraction rule and find the 4th term in simplest form: ${terms.slice(0, 3).join(', ')}, ___`,
      answerLines: 2,
      answer: `Rule: ${verb} ${fmtFrac(seq.step)}; 4th term: ${terms[3]}`,
      workingSteps: [
        `Find the constant step between terms: ${verb} ${fmtFrac(seq.step)}.`,
        `4th term: ${terms[2]} ${seq.op === '+' ? '+' : '−'} ${fmtFrac(seq.step)} = ${terms[3]}.`,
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
    buildSupportAddBar,
    buildSupportSubRelated,
    buildSupportAddRelated,
    buildSupportWordAdd,
    buildSupportSequence,
    buildSupportWordSub,
  ],
  core: [
    buildCoreAddLcm,
    buildCoreSubLcm,
    buildCoreAddVisualBar,
    buildCoreWordAdd,
    buildCoreWordSub,
    buildCoreSequence,
  ],
  challenge: [
    buildChallengeAddMixed,
    buildChallengeSubMixedRegroup,
    buildChallengeMissingFraction,
    buildChallengeMultiStepWord,
    buildChallengeHowMuchOverOne,
    buildChallengeSequenceMixed,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Find a common denominator to add and subtract related fractions, and write every answer in simplest form.',
  core:
    'Use the lowest common multiple (LCM) to add and subtract unlike fractions, solve word problems, and continue fraction sequences.',
  challenge:
    'Add and subtract mixed numbers with unlike denominators, solve missing-fraction equations, and tackle multi-step problems in simplest form.',
};

export const naf519Generator: GeneratorModule = {
  outcomeCode: 'NAF519',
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
        'Why do we use the lowest common multiple (LCM) of the denominators instead of always multiplying the two denominators together?',
        'When adding 1/2 + 1/3, explain why 2/5 is not a reasonable answer.',
        'Create your own 4-term fraction sequence with a constant rule and explain how you simplified each term.',
      ],
    };
  },
};
