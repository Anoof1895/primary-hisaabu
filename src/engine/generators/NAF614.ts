import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  gcd,
  multiplyFractions,
  simplifyFraction,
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

/**
 * NAF614 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 56–57):
 * "Solve problems involving division of fractions by whole numbers and division of
 * 2 fractions (include all the combinations; proper, improper, mixed) and explain the process."
 *
 * Covers:
 * - Visual fraction-model pizza/pie division by whole numbers (matching NIE p. 56: 1/2 ÷ 3 = 1/6)
 * - Finding reciprocals and explaining why multiplying by the reciprocal works
 * - Dividing 2 fractions across all combinations (proper, improper, mixed) in simplest form (gcd === 1)
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface ValueSpec {
  display: string;
  frac: Fraction;
}

function makeProper(num: number, den: number): ValueSpec {
  return { display: `${num}/${den}`, frac: { num, den } };
}

function makeImproper(num: number, den: number): ValueSpec {
  return { display: `${num}/${den}`, frac: { num, den } };
}

function makeMixed(whole: number, num: number, den: number): ValueSpec {
  return { display: `${whole} ${num}/${den}`, frac: { num: whole * den + num, den } };
}

function divideFractions(a: Fraction, b: Fraction) {
  return multiplyFractions(a, { num: b.den, den: b.num });
}

function buildDivSteps(a: ValueSpec, b: ValueSpec): string[] {
  const steps: string[] = [];
  const hasMixed = a.display.includes(' ') || b.display.includes(' ');
  if (hasMixed) {
    steps.push(
      `Convert mixed numbers to improper fractions: ${a.frac.num}/${a.frac.den} ÷ ${b.frac.num}/${b.frac.den}.`,
    );
  }
  const rec = `${b.frac.den}/${b.frac.num}`;
  const res = divideFractions(a.frac, b.frac);
  const rawNum = a.frac.num * b.frac.den;
  const rawDen = a.frac.den * b.frac.num;
  steps.push(
    `Multiply by the reciprocal of ${b.frac.num}/${b.frac.den} (which is ${rec}): ${a.frac.num}/${a.frac.den} × ${rec}.`,
  );
  const g = gcd(rawNum, rawDen);
  steps.push(
    `Multiply and simplify: ${rawNum}/${rawDen}${g > 1 ? ` (divide by ${g})` : ''} = ${res.mixedText}.`,
  );
  return steps;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (pizza/pie & bar models for ÷ whole, reciprocals, intro ÷)
// ---------------------------------------------------------------------------

function buildSupportPizzaDivideByWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 1, den: 2, div: 3, style: 'pizza' as const, food: 'pizza' },
    { num: 1, den: 2, div: 4, style: 'pizza' as const, food: 'pizza' },
    { num: 1, den: 3, div: 2, style: 'pie' as const, food: 'pie' },
    { num: 1, den: 3, div: 4, style: 'pizza' as const, food: 'pizza' },
    { num: 1, den: 4, div: 2, style: 'pie' as const, food: 'roshi flatbread' },
    { num: 1, den: 4, div: 3, style: 'pizza' as const, food: 'pizza' },
    { num: 2, den: 3, div: 4, style: 'pie' as const, food: 'pie' },
    { num: 3, den: 4, div: 3, style: 'pizza' as const, food: 'pizza' },
    { num: 3, den: 5, div: 3, style: 'pie' as const, food: 'cake' },
    { num: 2, den: 5, div: 4, style: 'pizza' as const, food: 'pizza' },
  ] as const;
  const c = rng.pick(pool);
  const res = divideFractions({ num: c.num, den: c.den }, { num: c.div, den: 1 });

  return {
    signature: `sup-pizza:${c.num}/${c.den}/${c.div}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `The ${c.style} model shows ${c.num}/${c.den} of a ${c.food} left over. It is shared equally among ${c.div} friends. Work out ${c.num}/${c.den} ÷ ${c.div} in simplest form.`,
      visual: {
        type: 'fraction-model',
        style: c.style,
        denominator: c.den,
        shaded: c.num,
        label: `${c.num}/${c.den}`,
        alt: `Fraction ${c.style} model showing ${c.num}/${c.den} shaded to be divided equally by ${c.div}.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Dividing by ${c.div} is the same as multiplying by its reciprocal 1/${c.div}.`,
        `${c.num}/${c.den} ÷ ${c.div} = ${c.num}/${c.den} × 1/${c.div} = ${c.num}/${c.den * c.div}${gcd(c.num, c.den * c.div) > 1 ? ` = ${res.mixedText}` : ''}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBarDivideByWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 3, den: 4, div: 2 },
    { num: 2, den: 3, div: 3 },
    { num: 4, den: 5, div: 2 },
    { num: 5, den: 6, div: 5 },
    { num: 3, den: 5, div: 2 },
    { num: 4, den: 7, div: 4 },
    { num: 3, den: 8, div: 3 },
    { num: 2, den: 5, div: 3 },
  ] as const;
  const c = rng.pick(pool);
  const res = divideFractions({ num: c.num, den: c.den }, { num: c.div, den: 1 });

  return {
    signature: `sup-bar:${c.num}/${c.den}/${c.div}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `The fraction bar shows ${c.num}/${c.den}. If the shaded part is split equally into ${c.div} smaller parts, what fraction of the whole is each part? Work out ${c.num}/${c.den} ÷ ${c.div}.`,
      visual: {
        type: 'fraction-bar',
        bars: [{ denominator: c.den, shaded: c.num, label: `${c.num}/${c.den}` }],
        alt: `Fraction bar showing ${c.num}/${c.den} shaded.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Use the reciprocal of ${c.div}, which is 1/${c.div}.`,
        `${c.num}/${c.den} × 1/${c.div} = ${c.num}/${c.den * c.div} = ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDirectFracDivWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 2, den: 3, div: 5 },
    { num: 3, den: 4, div: 6 },
    { num: 4, den: 5, div: 6 },
    { num: 5, den: 6, div: 2 },
    { num: 6, den: 7, div: 3 },
    { num: 5, den: 8, div: 5 },
    { num: 4, den: 9, div: 2 },
    { num: 7, den: 10, div: 7 },
    { num: 3, den: 5, div: 6 },
  ] as const;
  const c = rng.pick(pool);
  const res = divideFractions({ num: c.num, den: c.den }, { num: c.div, den: 1 });

  return {
    signature: `sup-divw:${c.num}/${c.den}/${c.div}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Work out ${c.num}/${c.den} ÷ ${c.div}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Rewrite as multiplication by the reciprocal of ${c.div}: ${c.num}/${c.den} × 1/${c.div}.`,
        `Multiply and simplify: ${c.num}/${c.den * c.div} = ${res.mixedText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportFindReciprocal(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { display: '2/3', frac: { num: 2, den: 3 } },
    { display: '3/5', frac: { num: 3, den: 5 } },
    { display: '4/7', frac: { num: 4, den: 7 } },
    { display: '5/8', frac: { num: 5, den: 8 } },
    { display: '1/6', frac: { num: 1, den: 6 } },
    { display: '7/4', frac: { num: 7, den: 4 } },
    { display: '9/5', frac: { num: 9, den: 5 } },
    { display: '5', frac: { num: 5, den: 1 } },
    { display: '8', frac: { num: 8, den: 1 } },
  ] as const;
  const c = rng.pick(pool);
  const recSimp = simplifyFraction(c.frac.den, c.frac.num);

  return {
    signature: `sup-rec:${c.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Write the reciprocal of ${c.display}. Check your answer by showing that the product of ${c.display} and its reciprocal equals 1.`,
      answerLines: 2,
      answer: recSimp.text,
      workingSteps: [
        `Swap the numerator and denominator of ${c.frac.num}/${c.frac.den} to get ${recSimp.text}.`,
        `Check: (${c.frac.num}/${c.frac.den}) × (${c.frac.den}/${c.frac.num}) = ${c.frac.num * c.frac.den}/${c.frac.num * c.frac.den} = 1.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportUnitDivUnit(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [ValueSpec, ValueSpec][] = [
    [makeProper(1, 2), makeProper(1, 4)],
    [makeProper(1, 2), makeProper(1, 6)],
    [makeProper(2, 3), makeProper(1, 3)],
    [makeProper(3, 4), makeProper(1, 4)],
    [makeProper(2, 5), makeProper(1, 5)],
    [makeProper(1, 3), makeProper(1, 6)],
    [makeProper(3, 4), makeProper(1, 2)],
    [makeProper(4, 5), makeProper(2, 5)],
  ];
  const [a, b] = rng.pick(pool);
  const res = divideFractions(a.frac, b.frac);

  return {
    signature: `sup-u2u:${a.display}/${b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Use the reciprocal to work out ${a.display} ÷ ${b.display}. Write your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildDivSteps(a, b),
      marks: 2,
    },
  };
}

function buildSupportSharingStory(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { num: 3, den: 4, div: 3, unit: 'litres', item: 'kurumba juice', target: 'glasses' },
    { num: 4, den: 5, div: 2, unit: 'kg', item: 'dried fish', target: 'packs' },
    { num: 2, den: 3, div: 4, unit: 'm', item: 'coir rope', target: 'equal pieces' },
    { num: 5, den: 6, div: 5, unit: 'litres', item: 'mango juice', target: 'cups' },
    { num: 3, den: 5, div: 3, unit: 'kg', item: 'flour', target: 'bowls' },
  ] as const;
  const c = rng.pick(cases);
  const res = divideFractions({ num: c.num, den: c.den }, { num: c.div, den: 1 });

  return {
    signature: `sup-story:${c.num}/${c.den}/${c.div}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `${student} divides ${c.num}/${c.den} ${c.unit} of ${c.item} equally into ${c.div} ${c.target}. How many ${c.unit} are in each? Give your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `Calculate ${c.num}/${c.den} ÷ ${c.div} = ${c.num}/${c.den} × 1/${c.div}.`,
        `Simplify: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (reciprocals & why, all 2-fraction division combinations)
// ---------------------------------------------------------------------------

function buildCoreProperDivProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [ValueSpec, ValueSpec][] = [
    [makeProper(3, 4), makeProper(2, 5)],
    [makeProper(5, 6), makeProper(2, 3)],
    [makeProper(4, 5), makeProper(3, 10)],
    [makeProper(2, 3), makeProper(4, 9)],
    [makeProper(5, 8), makeProper(3, 4)],
    [makeProper(7, 8), makeProper(7, 12)],
    [makeProper(3, 5), makeProper(9, 10)],
    [makeProper(4, 9), makeProper(2, 3)],
    [makeProper(5, 9), makeProper(5, 6)],
  ];
  const [a, b] = rng.pick(pool);
  const res = divideFractions(a.frac, b.frac);

  return {
    signature: `core-pp:${a.display}/${b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Work out ${a.display} ÷ ${b.display}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildDivSteps(a, b),
      marks: 2,
    },
  };
}

function buildCoreImproperDivProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [ValueSpec, ValueSpec][] = [
    [makeImproper(7, 4), makeProper(3, 8)],
    [makeImproper(9, 5), makeProper(3, 10)],
    [makeProper(5, 6), makeImproper(5, 4)],
    [makeImproper(8, 3), makeProper(4, 9)],
    [makeProper(3, 4), makeImproper(9, 8)],
    [makeImproper(11, 6), makeProper(11, 12)],
    [makeImproper(5, 3), makeImproper(10, 9)],
    [makeImproper(7, 3), makeImproper(14, 9)],
  ];
  const [a, b] = rng.pick(pool);
  const res = divideFractions(a.frac, b.frac);

  return {
    signature: `core-ip:${a.display}/${b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${a.display} ÷ ${b.display}. Write your answer in its simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildDivSteps(a, b),
      marks: 2,
    },
  };
}

function buildCoreMixedDivProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [ValueSpec, ValueSpec][] = [
    [makeMixed(1, 1, 2), makeProper(3, 4)],
    [makeMixed(2, 1, 4), makeProper(3, 8)],
    [makeMixed(1, 2, 3), makeProper(5, 6)],
    [makeMixed(2, 2, 5), makeProper(4, 5)],
    [makeMixed(3, 1, 3), makeProper(5, 9)],
    [makeProper(3, 4), makeMixed(1, 1, 2)],
    [makeProper(5, 6), makeMixed(1, 2, 3)],
    [makeMixed(1, 3, 4), makeProper(7, 8)],
  ];
  const [a, b] = rng.pick(pool);
  const res = divideFractions(a.frac, b.frac);

  return {
    signature: `core-mp:${a.display}/${b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Work out ${a.display} ÷ ${b.display}. Convert the mixed number first and write your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildDivSteps(a, b),
      marks: 2,
    },
  };
}

function buildCoreMixedDivMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [ValueSpec, ValueSpec][] = [
    [makeMixed(2, 1, 2), makeMixed(1, 1, 4)],
    [makeMixed(3, 1, 3), makeMixed(1, 2, 3)],
    [makeMixed(2, 1, 4), makeMixed(1, 1, 2)],
    [makeMixed(3, 3, 4), makeMixed(1, 1, 4)],
    [makeMixed(2, 2, 5), makeMixed(1, 1, 5)],
    [makeMixed(4, 1, 2), makeMixed(1, 1, 2)],
    [makeMixed(2, 5, 8), makeMixed(1, 3, 4)],
    [makeMixed(3, 1, 2), makeMixed(1, 3, 4)],
  ];
  const [a, b] = rng.pick(pool);
  const res = divideFractions(a.frac, b.frac);

  return {
    signature: `core-mm:${a.display}/${b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Divide the mixed numbers: ${a.display} ÷ ${b.display}. Give your answer in its simplest form.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: buildDivSteps(a, b),
      marks: 3,
    },
  };
}

function buildCoreReciprocalAndWhy(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { val: makeMixed(1, 2, 3), dividend: makeProper(5, 6) },
    { val: makeMixed(2, 1, 4), dividend: makeProper(3, 4) },
    { val: makeMixed(1, 3, 5), dividend: makeProper(4, 5) },
    { val: makeMixed(2, 1, 2), dividend: makeProper(5, 8) },
    { val: makeMixed(1, 1, 3), dividend: makeProper(2, 3) },
    { val: makeMixed(1, 3, 4), dividend: makeProper(7, 8) },
  ] as const;
  const c = rng.pick(pool);
  const rec = simplifyFraction(c.val.frac.den, c.val.frac.num);
  const quot = divideFractions(c.dividend.frac, c.val.frac);

  return {
    signature: `core-recwhy:${c.val.display}:${c.dividend.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Find the reciprocal of ${c.val.display}, then use it to calculate ${c.dividend.display} ÷ ${c.val.display}. Explain briefly why multiplying by the reciprocal works.`,
      answerLines: 3,
      answer: `Reciprocal: ${rec.text}; Quotient: ${quot.mixedText}`,
      workingSteps: [
        `Convert ${c.val.display} to ${c.val.frac.num}/${c.val.frac.den}, so its reciprocal is ${rec.text}.`,
        `Division is the inverse of multiplication: since (${c.val.frac.num}/${c.val.frac.den}) × (${rec.text}) = 1, dividing by ${c.val.display} is equivalent to multiplying by ${rec.text}.`,
        `${c.dividend.display} × ${rec.text} = ${quot.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreRopeCuttingStory(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { total: makeMixed(3, 3, 4), piece: makeProper(3, 4), unit: 'm', noun: 'coir rope' },
    { total: makeMixed(4, 1, 2), piece: makeProper(3, 4), unit: 'm', noun: 'ribbon' },
    { total: makeMixed(5, 1, 4), piece: makeProper(3, 4), unit: 'litres', noun: 'mango juice' },
    { total: makeMixed(3, 1, 3), piece: makeProper(2, 3), unit: 'kg', noun: 'rice' },
    { total: makeMixed(6, 2, 5), piece: makeProper(4, 5), unit: 'm', noun: 'fishing line' },
    { total: makeMixed(2, 5, 8), piece: makeProper(3, 8), unit: 'litres', noun: 'kurumba water' },
  ] as const;
  const c = rng.pick(cases);
  const res = divideFractions(c.total.frac, c.piece.frac);

  return {
    signature: `core-rope:${c.total.display}/${c.piece.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} has ${c.total.display} ${c.unit} of ${c.noun} and divides it into equal portions of ${c.piece.display} ${c.unit} each. How many equal portions can be made?`,
      answerLines: 2,
      answer: `${res.mixedText} portions`,
      workingSteps: [
        `Calculate ${c.total.display} ÷ ${c.piece.display}.`,
        ...buildDivSteps(c.total, c.piece),
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (complex mixed ÷ mixed, missing terms, justification, multi-step)
// ---------------------------------------------------------------------------

function buildChallengeMixedDivMixedComplex(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [ValueSpec, ValueSpec][] = [
    [makeMixed(4, 2, 3), makeMixed(1, 3, 4)],
    [makeMixed(5, 1, 4), makeMixed(2, 5, 8)],
    [makeMixed(3, 3, 5), makeMixed(1, 4, 5)],
    [makeMixed(4, 1, 6), makeMixed(1, 2, 3)],
    [makeMixed(5, 5, 6), makeMixed(2, 1, 3)],
    [makeMixed(6, 1, 4), makeMixed(1, 7, 8)],
    [makeMixed(4, 4, 5), makeMixed(1, 3, 5)],
  ];
  const [a, b] = rng.pick(pool);
  const res = divideFractions(a.frac, b.frac);

  return {
    signature: `chal-mm:${a.display}/${b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Work out ${a.display} ÷ ${b.display}. Show your reciprocal step and cross-cancellation, and write the answer in simplest form.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: buildDivSteps(a, b),
      marks: 3,
    },
  };
}

function buildChallengeMissingDivisor(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: makeMixed(2, 1, 2), ans: makeMixed(1, 1, 4) },
    { a: makeMixed(3, 3, 4), ans: makeMixed(1, 1, 2) },
    { a: makeProper(5, 6), ans: makeImproper(5, 3) },
    { a: makeMixed(2, 2, 3), ans: makeMixed(1, 1, 3) },
    { a: makeMixed(3, 1, 5), ans: makeMixed(1, 3, 5) },
    { a: makeProper(7, 8), ans: makeImproper(7, 4) },
  ] as const;
  const c = rng.pick(cases);
  const divisor = divideFractions(c.a.frac, c.ans.frac);

  return {
    signature: `chal-mdiv:${c.a.display}/${c.ans.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Find the missing fraction in simplest form: ${c.a.display} ÷ ___ = ${c.ans.display}.`,
      answerLines: 2,
      answer: divisor.mixedText,
      workingSteps: [
        `Since dividend ÷ divisor = quotient, divisor = ${c.a.display} ÷ ${c.ans.display}.`,
        ...buildDivSteps(c.a, c.ans),
      ],
      marks: 3,
    },
  };
}

function buildChallengeMissingDividend(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { b: makeProper(3, 4), q: makeMixed(2, 2, 3) },
    { b: makeMixed(1, 1, 2), q: makeMixed(1, 1, 3) },
    { b: makeProper(4, 5), q: makeMixed(1, 7, 8) },
    { b: makeMixed(1, 2, 3), q: makeProper(3, 5) },
    { b: makeProper(5, 6), q: makeMixed(1, 4, 5) },
    { b: makeMixed(1, 3, 4), q: makeProper(4, 7) },
  ] as const;
  const c = rng.pick(cases);
  const dividend = multiplyFractions(c.b.frac, c.q.frac);

  return {
    signature: `chal-mdd:${c.b.display}x${c.q.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Find the missing number in simplest form: ___ ÷ ${c.b.display} = ${c.q.display}.`,
      answerLines: 2,
      answer: dividend.mixedText,
      workingSteps: [
        `Multiply the quotient by the divisor: ${c.q.display} × ${c.b.display}.`,
        `(${c.q.frac.num}/${c.q.frac.den}) × (${c.b.frac.num}/${c.b.frac.den}) = ${dividend.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeJustifyReciprocal(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: makeProper(3, 4), b: makeProper(3, 8) },
    { a: makeProper(2, 3), b: makeProper(1, 6) },
    { a: makeMixed(1, 1, 2), b: makeProper(3, 8) },
    { a: makeProper(4, 5), b: makeProper(2, 5) },
    { a: makeMixed(2, 1, 4), b: makeProper(3, 4) },
  ] as const;
  const c = rng.pick(cases);
  const res = divideFractions(c.a.frac, c.b.frac);
  const rec = toMixedNumber(c.b.frac.den, c.b.frac.num);

  return {
    signature: `chal-just:${c.a.display}/${c.b.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Justify why ${c.a.display} ÷ ${c.b.display} equals ${c.a.display} × ${c.b.frac.den}/${c.b.frac.num}, and calculate the exact simplified quotient.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: [
        `There are ${c.b.frac.den}/${c.b.frac.num} (${rec.text}) groups of ${c.b.display} in 1 whole, because (${c.b.display}) × (${c.b.frac.den}/${c.b.frac.num}) = 1.`,
        `Therefore, in ${c.a.display} there are ${c.a.display} × ${c.b.frac.den}/${c.b.frac.num} groups of ${c.b.display}.`,
        `Compute: (${c.a.frac.num}/${c.a.frac.den}) × (${c.b.frac.den}/${c.b.frac.num}) = ${res.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeTwoStepDivMul(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { a: makeMixed(2, 1, 2), b: makeProper(5, 6), c: makeProper(2, 3) },
    { a: makeMixed(3, 1, 3), b: makeMixed(1, 2, 3), c: makeProper(3, 4) },
    { a: makeProper(7, 8), b: makeProper(7, 12), c: makeMixed(1, 1, 3) },
    { a: makeMixed(1, 3, 4), b: makeProper(7, 8), c: makeProper(3, 5) },
    { a: makeMixed(2, 1, 4), b: makeMixed(1, 1, 2), c: makeProper(4, 9) },
  ] as const;
  const item = rng.pick(cases);
  const step1 = divideFractions(item.a.frac, item.b.frac);
  const finalRes = multiplyFractions(step1, item.c.frac);

  return {
    signature: `chal-2step:${item.a.display}/${item.b.display}x${item.c.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `Work out (${item.a.display} ÷ ${item.b.display}) × ${item.c.display}. Write your final answer in its simplest form.`,
      answerLines: 3,
      answer: finalRes.mixedText,
      workingSteps: [
        `Inside brackets: ${item.a.display} ÷ ${item.b.display} = (${item.a.frac.num}/${item.a.frac.den}) × (${item.b.frac.den}/${item.b.frac.num}) = ${step1.mixedText} (${step1.text}).`,
        `Multiply by ${item.c.display}: (${step1.text}) × (${item.c.frac.num}/${item.c.frac.den}) = ${finalRes.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePackagingStory(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { total: makeMixed(5, 1, 4), jar: makeProper(3, 8), unit: 'litres', noun: 'kurumba juice', container: 'bottles' },
    { total: makeMixed(6, 3, 4), jar: makeMixed(1, 1, 8), unit: 'kg', noun: 'dried tuna', container: 'bags' },
    { total: makeMixed(7, 1, 2), jar: makeMixed(1, 1, 4), unit: 'm', noun: 'bunting ribbon', container: 'banners' },
    { total: makeMixed(4, 4, 5), jar: makeProper(3, 5), unit: 'litres', noun: 'mango drink', container: 'jugs' },
    { total: makeMixed(8, 1, 3), jar: makeMixed(1, 2, 3), unit: 'kg', noun: 'flour', container: 'sacks' },
  ] as const;
  const c = rng.pick(cases);
  const res = divideFractions(c.total.frac, c.jar.frac);

  return {
    signature: `chal-pack:${c.total.display}/${c.jar.display}`,
    question: {
      id: `naf614-q${qNum}`,
      number: qNum,
      prompt: `At a community kitchen in ${island.display}, ${student} packs ${c.total.display} ${c.unit} of ${c.noun} into ${c.container} holding ${c.jar.display} ${c.unit} each. How many full ${c.container} are filled?`,
      answerLines: 3,
      answer: `${res.mixedText} ${c.container}`,
      workingSteps: [
        `Divide total quantity by each container's capacity: ${c.total.display} ÷ ${c.jar.display}.`,
        ...buildDivSteps(c.total, c.jar),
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
    buildSupportPizzaDivideByWhole,
    buildSupportFindReciprocal,
    buildSupportBarDivideByWhole,
    buildSupportDirectFracDivWhole,
    buildSupportUnitDivUnit,
    buildSupportSharingStory,
  ],
  core: [
    buildCoreProperDivProper,
    buildCoreImproperDivProper,
    buildCoreMixedDivProper,
    buildCoreMixedDivMixed,
    buildCoreReciprocalAndWhy,
    buildCoreRopeCuttingStory,
  ],
  challenge: [
    buildChallengeMixedDivMixedComplex,
    buildChallengeMissingDivisor,
    buildChallengeMissingDividend,
    buildChallengeJustifyReciprocal,
    buildChallengeTwoStepDivMul,
    buildChallengePackagingStory,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the fraction models and reciprocals to divide fractions by whole numbers and unit fractions. Simplify every answer.',
  core:
    'Find reciprocals and divide proper, improper, and mixed fractions accurately. Write every final answer in its simplest form.',
  challenge:
    'Solve multi-step fraction division problems, find missing divisors or dividends, and justify why the reciprocal rule works.',
};

export const naf614Generator: GeneratorModule = {
  outcomeCode: 'NAF614',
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
        'Explain in your own words why dividing by 3/4 gives the same result as multiplying by 4/3.',
        'When you divide a fraction by a proper fraction smaller than 1, is the quotient larger or smaller than the starting fraction? Give an example.',
        'How does a pizza or bar diagram help you check that 1/2 ÷ 3 = 1/6?',
      ],
    };
  },
};
