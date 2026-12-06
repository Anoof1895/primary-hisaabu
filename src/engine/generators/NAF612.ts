import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  addFractions,
  gcd,
  lcm,
  simplifyFraction,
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
 * NAF612 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 56):
 * "Solve problems involving addition and subtraction of more than 2 fractions
 * with different denominators and mixed numbers."
 *
 * Covers:
 * - Adding and subtracting 3 (and 4 in Challenge) fractions with different denominators
 * - Mixed numbers with and without regrouping, always guaranteeing non-negative results
 * - Final answers strictly in simplest form (gcd(num, den) === 1) via src/engine/fractions.ts
 * - Visual fraction-bar and fraction-model scaffolding on selected Support items
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function lcm3(a: number, b: number, c: number): number {
  return lcm(lcm(a, b), c);
}

function lcm4(a: number, b: number, c: number, d: number): number {
  return lcm(lcm3(a, b, c), d);
}

function formatFrac(f: Fraction): string {
  const s = simplifyFraction(f.num, f.den);
  return s.text;
}

function formatRawFrac(num: number, den: number): string {
  return `${num}/${den}`;
}

function formatMixed(whole: number, num: number, den: number): string {
  return whole > 0 ? `${whole} ${num}/${den}` : `${num}/${den}`;
}

function toImproper(whole: number, num: number, den: number): Fraction {
  return { num: whole * den + num, den };
}

function pickCoprimeNum(den: number, rng: Rng, maxNum?: number): number {
  const limit = maxNum ?? den - 1;
  const candidates: number[] = [];
  for (let n = 1; n <= limit; n++) {
    if (gcd(n, den) === 1) candidates.push(n);
  }
  return rng.pick(candidates);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (related denominators, 3 fractions, visual models)
// ---------------------------------------------------------------------------

function buildSupportVisualBarThreeAdd(qNum: number, rng: Rng): BuiltQuestion {
  const triples: readonly [Fraction, Fraction, Fraction][] = [
    [{ num: 1, den: 2 }, { num: 1, den: 4 }, { num: 1, den: 8 }],
    [{ num: 1, den: 2 }, { num: 1, den: 4 }, { num: 3, den: 8 }],
    [{ num: 1, den: 2 }, { num: 3, den: 4 }, { num: 1, den: 8 }],
    [{ num: 1, den: 3 }, { num: 1, den: 6 }, { num: 1, den: 12 }],
    [{ num: 2, den: 3 }, { num: 1, den: 6 }, { num: 5, den: 12 }],
    [{ num: 1, den: 2 }, { num: 1, den: 3 }, { num: 1, den: 6 }],
    [{ num: 1, den: 2 }, { num: 1, den: 5 }, { num: 1, den: 10 }],
    [{ num: 1, den: 2 }, { num: 2, den: 5 }, { num: 3, den: 10 }],
    [{ num: 1, den: 4 }, { num: 1, den: 6 }, { num: 5, den: 12 }],
    [{ num: 1, den: 3 }, { num: 1, den: 4 }, { num: 1, den: 12 }],
  ];
  const [f1, f2, f3] = rng.pick(triples);
  const sum12 = addFractions(f1, f2);
  const total = addFractions(sum12, f3);
  const cd = lcm3(f1.den, f2.den, f3.den);
  const n1 = f1.num * (cd / f1.den);
  const n2 = f2.num * (cd / f2.den);
  const n3 = f3.num * (cd / f3.den);
  const rawNum = n1 + n2 + n3;

  return {
    signature: `sup-bar3:${f1.num}/${f1.den}+${f2.num}/${f2.den}+${f3.num}/${f3.den}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction bars to find ${formatRawFrac(f1.num, f1.den)} + ${formatRawFrac(f2.num, f2.den)} + ${formatRawFrac(f3.num, f3.den)}. Write your answer in its simplest form.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: f1.den, shaded: f1.num, label: `${f1.num}/${f1.den}` },
          { denominator: f2.den, shaded: f2.num, label: `${f2.num}/${f2.den}` },
          { denominator: f3.den, shaded: f3.num, label: `${f3.num}/${f3.den}` },
        ],
        alt: `Three stacked fraction bars showing ${f1.num}/${f1.den}, ${f2.num}/${f2.den}, and ${f3.num}/${f3.den}.`,
      },
      answerLines: 2,
      answer: total.mixedText,
      workingSteps: [
        `Find the least common denominator of ${f1.den}, ${f2.den}, and ${f3.den}: LCM = ${cd}.`,
        `Rewrite each fraction over ${cd}: ${n1}/${cd} + ${n2}/${cd} + ${n3}/${cd} = ${rawNum}/${cd}.`,
        `Simplify to lowest terms: ${rawNum}/${cd} = ${total.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportVisualModelThreeAdd(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { f1: { num: 1, den: 2 }, f2: { num: 1, den: 4 }, f3: { num: 3, den: 8 }, item: 'tuna pizza' },
    { f1: { num: 1, den: 3 }, f2: { num: 1, den: 6 }, f3: { num: 5, den: 12 }, item: 'chocolate bar' },
    { f1: { num: 1, den: 4 }, f2: { num: 1, den: 2 }, f3: { num: 1, den: 8 }, item: 'roshi flatbread' },
    { f1: { num: 1, den: 6 }, f2: { num: 1, den: 3 }, f3: { num: 1, den: 4 }, item: 'hedhikaa pie' },
    { f1: { num: 1, den: 5 }, f2: { num: 1, den: 2 }, f3: { num: 1, den: 10 }, item: 'sponge cake' },
    { f1: { num: 1, den: 4 }, f2: { num: 3, den: 8 }, f3: { num: 1, den: 2 }, item: 'island pizza' },
  ] as const;
  const c = rng.pick(cases);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cd = lcm3(c.f1.den, c.f2.den, c.f3.den);
  const n1 = c.f1.num * (cd / c.f1.den);
  const n2 = c.f2.num * (cd / c.f2.den);
  const n3 = c.f3.num * (cd / c.f3.den);
  const total = addFractions(addFractions(c.f1, c.f2), c.f3);
  const style = fractionModelStyleFor(c.f1.den, qNum);

  return {
    signature: `sup-model3:${c.f1.num}/${c.f1.den}+${c.f2.num}/${c.f2.den}+${c.f3.num}/${c.f3.den}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `The model shows ${c.f1.num}/${c.f1.den} of a ${c.item}. ${student} combines ${c.f1.num}/${c.f1.den} + ${c.f2.num}/${c.f2.den} + ${c.f3.num}/${c.f3.den}. Find the total in simplest form.`,
      visual: {
        type: 'fraction-model',
        style,
        denominator: c.f1.den,
        shaded: c.f1.num,
        label: `${c.f1.num}/${c.f1.den}`,
        alt: `Fraction model showing ${c.f1.num}/${c.f1.den} of a ${c.item}.`,
      },
      answerLines: 2,
      answer: total.mixedText,
      workingSteps: [
        `Common denominator for ${c.f1.den}, ${c.f2.den}, and ${c.f3.den} is ${cd}.`,
        `Convert and add: ${n1}/${cd} + ${n2}/${cd} + ${n3}/${cd} = ${n1 + n2 + n3}/${cd}.`,
        `Simplify: ${total.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportThreeProperAdd(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 4, 8],
    [2, 3, 6],
    [2, 5, 10],
    [3, 6, 12],
    [2, 4, 12],
    [4, 6, 12],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const n3 = pickCoprimeNum(d3, rng);
  const f1: Fraction = { num: n1, den: d1 };
  const f2: Fraction = { num: n2, den: d2 };
  const f3: Fraction = { num: n3, den: d3 };
  const cd = lcm3(d1, d2, d3);
  const a = n1 * (cd / d1);
  const b = n2 * (cd / d2);
  const c = n3 * (cd / d3);
  const total = addFractions(addFractions(f1, f2), f3);

  return {
    signature: `sup-add3:${n1}/${d1}+${n2}/${d2}+${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${n1}/${d1} + ${n2}/${d2} + ${n3}/${d3}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: total.mixedText,
      workingSteps: [
        `The least common denominator of ${d1}, ${d2}, and ${d3} is ${cd}.`,
        `Convert to equivalent fractions: ${a}/${cd} + ${b}/${cd} + ${c}/${cd} = ${a + b + c}/${cd}.`,
        `Write in simplest form: ${total.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportThreeAddSub(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 4, 8],
    [2, 3, 6],
    [2, 5, 10],
    [3, 6, 12],
    [2, 4, 12],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const f1: Fraction = { num: pickCoprimeNum(d1, rng), den: d1 };
  const f2: Fraction = { num: pickCoprimeNum(d2, rng), den: d2 };
  const sum12 = addFractions(f1, f2);

  // Pick f3 strictly less than sum12 to guarantee positive result
  const cd = lcm3(d1, d2, d3);
  const sumInCd = sum12.num * (cd / sum12.den);
  const validN3: number[] = [];
  for (let n = 1; n < d3; n++) {
    if (gcd(n, d3) === 1 && n * (cd / d3) < sumInCd) {
      validN3.push(n);
    }
  }
  const n3 = validN3.length > 0 ? rng.pick(validN3) : 1;
  const f3: Fraction = { num: n3, den: d3 };
  const result = subtractFractions(sum12, f3);
  const a = f1.num * (cd / d1);
  const b = f2.num * (cd / d2);
  const c = f3.num * (cd / d3);

  return {
    signature: `sup-addsub:${f1.num}/${d1}+${f2.num}/${d2}-${f3.num}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${f1.num}/${d1} + ${f2.num}/${d2} − ${f3.num}/${d3}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: result.mixedText,
      workingSteps: [
        `The least common denominator of ${d1}, ${d2}, and ${d3} is ${cd}.`,
        `Convert: ${a}/${cd} + ${b}/${cd} − ${c}/${cd} = ${a + b - c}/${cd}.`,
        `Simplify to lowest terms: ${result.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMixedPlusTwoProper(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 4, 8],
    [2, 3, 6],
    [2, 5, 10],
    [3, 6, 12],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const w1 = rng.int(1, 3);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const n3 = pickCoprimeNum(d3, rng);
  const f1 = toImproper(w1, n1, d1);
  const f2: Fraction = { num: n2, den: d2 };
  const f3: Fraction = { num: n3, den: d3 };
  const cd = lcm3(d1, d2, d3);
  const total = addFractions(addFractions(f1, f2), f3);
  const fracSumNum = n1 * (cd / d1) + n2 * (cd / d2) + n3 * (cd / d3);

  return {
    signature: `sup-mixadd:${w1}_${n1}/${d1}+${n2}/${d2}+${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${w1} ${n1}/${d1} + ${n2}/${d2} + ${n3}/${d3}. Write your answer in its simplest form.`,
      answerLines: 2,
      answer: total.mixedText,
      workingSteps: [
        `Keep the whole number ${w1} and convert the fractions to denominator ${cd}: ${n1 * (cd / d1)}/${cd} + ${n2 * (cd / d2)}/${cd} + ${n3 * (cd / d3)}/${cd} = ${fracSumNum}/${cd}.`,
        `Combine with ${w1} and simplify: ${total.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const scenarios = [
    { item: 'ribbon for a school banner', unit: 'm', f1: { num: 1, den: 2 }, f2: { num: 1, den: 4 }, f3: { num: 3, den: 8 } },
    { item: 'hedhikaa trays shared with neighbours', unit: 'trays', f1: { num: 1, den: 3 }, f2: { num: 1, den: 6 }, f3: { num: 5, den: 12 } },
    { item: 'kurumba juice poured into a jug', unit: 'litres', f1: { num: 1, den: 2 }, f2: { num: 2, den: 5 }, f3: { num: 3, den: 10 } },
    { item: 'fabric cut for Independence Day flags', unit: 'm', f1: { num: 3, den: 4 }, f2: { num: 1, den: 2 }, f3: { num: 1, den: 8 } },
    { item: 'rice measured for a family meal', unit: 'kg', f1: { num: 2, den: 3 }, f2: { num: 1, den: 6 }, f3: { num: 1, den: 2 } },
    { item: 'fuel poured into a small dinghy tank', unit: 'litres', f1: { num: 1, den: 2 }, f2: { num: 1, den: 4 }, f3: { num: 5, den: 12 } },
  ] as const;
  const sc = rng.pick(scenarios);
  const cd = lcm3(sc.f1.den, sc.f2.den, sc.f3.den);
  const n1 = sc.f1.num * (cd / sc.f1.den);
  const n2 = sc.f2.num * (cd / sc.f2.den);
  const n3 = sc.f3.num * (cd / sc.f3.den);
  const total = addFractions(addFractions(sc.f1, sc.f2), sc.f3);

  return {
    signature: `sup-word:${sc.f1.num}/${sc.f1.den}+${sc.f2.num}/${sc.f2.den}+${sc.f3.num}/${sc.f3.den}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} uses ${sc.f1.num}/${sc.f1.den} ${sc.unit}, ${sc.f2.num}/${sc.f2.den} ${sc.unit}, and ${sc.f3.num}/${sc.f3.den} ${sc.unit} of ${sc.item}. Find the total amount in simplest form.`,
      answerLines: 2,
      answer: `${total.mixedText} ${sc.unit}`,
      workingSteps: [
        `Common denominator of ${sc.f1.den}, ${sc.f2.den}, and ${sc.f3.den} is ${cd}.`,
        `Add: ${n1}/${cd} + ${n2}/${cd} + ${n3}/${cd} = ${n1 + n2 + n3}/${cd}.`,
        `Simplify: ${total.mixedText} ${sc.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (3+ unlike denominators, mixed numbers, add & subtract)
// ---------------------------------------------------------------------------

function buildCoreThreeUnlikeAdd(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 3, 4],
    [3, 4, 6],
    [2, 4, 5],
    [3, 4, 8],
    [2, 3, 5],
    [4, 5, 10],
    [3, 5, 6],
    [2, 5, 6],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const n3 = pickCoprimeNum(d3, rng);
  const cd = lcm3(d1, d2, d3);
  const a = n1 * (cd / d1);
  const b = n2 * (cd / d2);
  const c = n3 * (cd / d3);
  const total = addFractions(addFractions({ num: n1, den: d1 }, { num: n2, den: d2 }), { num: n3, den: d3 });

  return {
    signature: `core-add3:${n1}/${d1}+${n2}/${d2}+${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${n1}/${d1} + ${n2}/${d2} + ${n3}/${d3}. Write your answer in its simplest form.`,
      answerLines: 2,
      answer: total.mixedText,
      workingSteps: [
        `Find LCM(${d1}, ${d2}, ${d3}) = ${cd}.`,
        `Convert to common denominator ${cd}: ${a}/${cd} + ${b}/${cd} + ${c}/${cd} = ${a + b + c}/${cd}.`,
        `Simplify to lowest terms: ${total.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreThreeUnlikeAddSub(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 3, 4],
    [3, 4, 6],
    [2, 5, 4],
    [3, 4, 8],
    [2, 3, 5],
    [3, 5, 10],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const sum12 = addFractions({ num: n1, den: d1 }, { num: n2, den: d2 });
  const cd = lcm3(d1, d2, d3);
  const sumInCd = sum12.num * (cd / sum12.den);
  const validN3: number[] = [];
  for (let n = 1; n < d3; n++) {
    if (gcd(n, d3) === 1 && n * (cd / d3) < sumInCd) {
      validN3.push(n);
    }
  }
  const n3 = validN3.length > 0 ? rng.pick(validN3) : 1;
  const result = subtractFractions(sum12, { num: n3, den: d3 });
  const a = n1 * (cd / d1);
  const b = n2 * (cd / d2);
  const c = n3 * (cd / d3);

  return {
    signature: `core-addsub:${n1}/${d1}+${n2}/${d2}-${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${n1}/${d1} + ${n2}/${d2} − ${n3}/${d3}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: result.mixedText,
      workingSteps: [
        `LCM(${d1}, ${d2}, ${d3}) = ${cd}.`,
        `Rewrite over ${cd}: ${a}/${cd} + ${b}/${cd} − ${c}/${cd} = ${a + b - c}/${cd}.`,
        `Simplify: ${result.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreThreeMixedAdd(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 3, 4],
    [3, 4, 6],
    [2, 4, 5],
    [3, 4, 8],
    [2, 5, 10],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const w1 = rng.int(1, 3);
  const w2 = rng.int(1, 3);
  const w3 = rng.int(0, 2);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const n3 = pickCoprimeNum(d3, rng);

  const f1 = toImproper(w1, n1, d1);
  const f2 = toImproper(w2, n2, d2);
  const f3 = toImproper(w3, n3, d3);
  const total = addFractions(addFractions(f1, f2), f3);
  const cd = lcm3(d1, d2, d3);
  const wholeSum = w1 + w2 + w3;
  const fracSum = n1 * (cd / d1) + n2 * (cd / d2) + n3 * (cd / d3);

  return {
    signature: `core-mix3:${w1}_${n1}/${d1}+${w2}_${n2}/${d2}+${w3}_${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${formatMixed(w1, n1, d1)} + ${formatMixed(w2, n2, d2)} + ${formatMixed(w3, n3, d3)}. Write your answer in its simplest form.`,
      answerLines: 2,
      answer: total.mixedText,
      workingSteps: [
        `Add the whole numbers: ${w1} + ${w2}${w3 > 0 ? ` + ${w3}` : ''} = ${wholeSum}.`,
        `Add the fractions using common denominator ${cd}: ${n1 * (cd / d1)}/${cd} + ${n2 * (cd / d2)}/${cd} + ${n3 * (cd / d3)}/${cd} = ${fracSum}/${cd}.`,
        `Combine and simplify: ${total.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreThreeMixedAddSub(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 3, 4],
    [3, 4, 6],
    [2, 4, 8],
    [2, 5, 10],
    [3, 4, 12],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const w1 = rng.int(2, 4);
  const w2 = rng.int(1, 3);
  const w3 = rng.int(1, w1 + w2 - 1);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const n3 = pickCoprimeNum(d3, rng);

  const f1 = toImproper(w1, n1, d1);
  const f2 = toImproper(w2, n2, d2);
  const f3 = toImproper(w3, n3, d3);
  const result = subtractFractions(addFractions(f1, f2), f3);
  const cd = lcm3(d1, d2, d3);
  const numExpr = f1.num * (cd / d1) + f2.num * (cd / d2) - f3.num * (cd / d3);

  return {
    signature: `core-mixas:${w1}_${n1}/${d1}+${w2}_${n2}/${d2}-${w3}_${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${w1} ${n1}/${d1} + ${w2} ${n2}/${d2} − ${w3} ${n3}/${d3}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: result.mixedText,
      workingSteps: [
        `Convert to improper fractions: ${f1.num}/${d1} + ${f2.num}/${d2} − ${f3.num}/${d3}.`,
        `Use common denominator ${cd}: ${f1.num * (cd / d1)}/${cd} + ${f2.num * (cd / d2)}/${cd} − ${f3.num * (cd / d3)}/${cd} = ${numExpr}/${cd}.`,
        `Simplify to lowest terms: ${result.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreThreeMixedSubSub(qNum: number, rng: Rng): BuiltQuestion {
  const denTriples: readonly [number, number, number][] = [
    [2, 3, 6],
    [2, 4, 8],
    [3, 4, 12],
    [2, 5, 10],
    [3, 4, 6],
  ];
  const [d1, d2, d3] = rng.pick(denTriples);
  const w1 = rng.int(3, 5);
  const n1 = pickCoprimeNum(d1, rng);
  const n2 = pickCoprimeNum(d2, rng);
  const n3 = pickCoprimeNum(d3, rng);
  const f1 = toImproper(w1, n1, d1);
  const f2: Fraction = { num: n2, den: d2 };
  const f3: Fraction = { num: n3, den: d3 };
  const result = subtractFractions(subtractFractions(f1, f2), f3);
  const cd = lcm3(d1, d2, d3);
  const numExpr = f1.num * (cd / d1) - f2.num * (cd / d2) - f3.num * (cd / d3);

  return {
    signature: `core-subsub:${w1}_${n1}/${d1}-${n2}/${d2}-${n3}/${d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${w1} ${n1}/${d1} − ${n2}/${d2} − ${n3}/${d3}. Write your answer in its simplest form.`,
      answerLines: 2,
      answer: result.mixedText,
      workingSteps: [
        `Convert ${w1} ${n1}/${d1} to ${f1.num}/${d1} and use common denominator ${cd}.`,
        `Subtract: ${f1.num * (cd / d1)}/${cd} − ${f2.num * (cd / d2)}/${cd} − ${f3.num * (cd / d3)}/${cd} = ${numExpr}/${cd}.`,
        `Simplify: ${result.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMaldivesWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    {
      w1: 3, n1: 1, d1: 2, n2: 3, d2: 4, n3: 5, d3: 6,
      op2: '+' as const, op3: '-' as const,
      unit: 'm',
      text: (s: string, isl: string) =>
        `In ${isl}, ${s} has 3 1/2 m of ribbon, buys another 3/4 m, and then uses 5/6 m for gift wrapping. How much ribbon is left?`,
    },
    {
      w1: 4, n1: 1, d1: 4, n2: 2, d2: 3, n3: 5, d3: 6,
      op2: '-' as const, op3: '-' as const,
      unit: 'litres',
      text: (s: string, isl: string) =>
        `A boat in ${isl} starts with 4 1/4 litres of extra engine oil. ${s} uses 2/3 litre on Monday and 5/6 litre on Tuesday. How much oil remains?`,
    },
    {
      w1: 2, n1: 2, d1: 3, n2: 1, d2: 4, n3: 1, d3: 2,
      op2: '+' as const, op3: '-' as const,
      unit: 'kg',
      text: (s: string, isl: string) =>
        `${s} in ${isl} has 2 2/3 kg of flour, adds 1/4 kg from another packet, and uses 1/2 kg to make roshi. How much flour is left?`,
    },
    {
      w1: 5, n1: 1, d1: 3, n2: 3, d2: 4, n3: 7, d3: 12,
      op2: '-' as const, op3: '-' as const,
      unit: 'm',
      text: (s: string, isl: string) =>
        `${s} cuts two lengths of coir rope measuring 3/4 m and 7/12 m from a 5 1/3 m coil in ${isl}. What length of rope remains?`,
    },
    {
      w1: 2, n1: 3, d1: 5, n2: 1, d2: 2, n3: 3, d3: 4,
      op2: '+' as const, op3: '-' as const,
      unit: 'litres',
      text: (s: string, isl: string) =>
        `${s} prepares 2 3/5 litres of mango juice in ${isl}, pours in 1/2 litre more, and serves 3/4 litre to guests. How much juice is left?`,
    },
  ] as const;
  const c = rng.pick(cases);
  const f1 = toImproper(c.w1, c.n1, c.d1);
  const f2: Fraction = { num: c.n2, den: c.d2 };
  const f3: Fraction = { num: c.n3, den: c.d3 };
  const step1 = c.op2 === '+' ? addFractions(f1, f2) : subtractFractions(f1, f2);
  const result = subtractFractions(step1, f3);
  const cd = lcm3(c.d1, c.d2, c.d3);

  return {
    signature: `core-word:${c.w1}_${c.n1}/${c.d1}:${c.op2}${c.n2}/${c.d2}:${c.op3}${c.n3}/${c.d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `${c.text(student, island.display)} Give your answer in its simplest form.`,
      answerLines: 2,
      answer: `${result.mixedText} ${c.unit}`,
      workingSteps: [
        `Expression: ${c.w1} ${c.n1}/${c.d1} ${c.op2 === '+' ? '+' : '−'} ${c.n2}/${c.d2} − ${c.n3}/${c.d3}.`,
        `Use common denominator ${cd} and compute: ${result.num}/${result.den} = ${result.mixedText} ${c.unit}.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (regrouping, 4 fractions, missing-fraction puzzles)
// ---------------------------------------------------------------------------

function buildChallengeRegroupingSub(qNum: number, rng: Rng): BuiltQuestion {
  // Choose cases where fractional part of first < sum of subtracted fractions, forcing regrouping
  const cases = [
    { w1: 5, n1: 1, d1: 4, w2: 1, n2: 2, d2: 3, n3: 5, d3: 6 },
    { w1: 6, n1: 1, d1: 3, w2: 2, n2: 3, d2: 4, n3: 5, d3: 8 },
    { w1: 4, n1: 1, d1: 5, w2: 1, n2: 1, d2: 2, n3: 3, d3: 4 },
    { w1: 5, n1: 1, d1: 6, w2: 1, n2: 3, d2: 4, n3: 2, d3: 3 },
    { w1: 7, n1: 1, d1: 4, w2: 2, n2: 5, d2: 6, n3: 3, d3: 8 },
    { w1: 6, n1: 1, d1: 5, w2: 2, n2: 3, d2: 4, n3: 7, d3: 10 },
    { w1: 5, n1: 1, d1: 3, w2: 1, n2: 5, d2: 6, n3: 3, d3: 4 },
    { w1: 4, n1: 1, d1: 6, w2: 1, n2: 2, d2: 3, n3: 3, d3: 8 },
  ] as const;
  const c = rng.pick(cases);
  const f1 = toImproper(c.w1, c.n1, c.d1);
  const f2 = toImproper(c.w2, c.n2, c.d2);
  const f3: Fraction = { num: c.n3, den: c.d3 };
  const result = subtractFractions(subtractFractions(f1, f2), f3);
  const cd = lcm3(c.d1, c.d2, c.d3);
  const numExpr = f1.num * (cd / c.d1) - f2.num * (cd / c.d2) - f3.num * (cd / c.d3);

  return {
    signature: `chal-regroup:${c.w1}_${c.n1}/${c.d1}-${c.w2}_${c.n2}/${c.d2}-${c.n3}/${c.d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${c.w1} ${c.n1}/${c.d1} − ${c.w2} ${c.n2}/${c.d2} − ${c.n3}/${c.d3}. Show regrouping and write your answer in its simplest form.`,
      answerLines: 3,
      answer: result.mixedText,
      workingSteps: [
        `Convert to improper fractions: ${f1.num}/${c.d1} − ${f2.num}/${c.d2} − ${c.n3}/${c.d3}.`,
        `Use common denominator ${cd}: ${f1.num * (cd / c.d1)}/${cd} − ${f2.num * (cd / c.d2)}/${cd} − ${f3.num * (cd / c.d3)}/${cd} = ${numExpr}/${cd}.`,
        `Simplify to lowest terms: ${result.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMixedSubThenAdd(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { w1: 4, n1: 1, d1: 6, w2: 2, n2: 3, d2: 4, w3: 1, n3: 2, d3: 3 },
    { w1: 5, n1: 1, d1: 4, w2: 2, n2: 5, d2: 6, w3: 1, n3: 3, d3: 8 },
    { w1: 3, n1: 1, d1: 3, w2: 1, n2: 3, d2: 5, w3: 2, n3: 1, d3: 2 },
    { w1: 6, n1: 1, d1: 8, w2: 3, n2: 2, d2: 3, w3: 1, n3: 5, d3: 6 },
    { w1: 4, n1: 1, d1: 5, w2: 1, n2: 3, d2: 4, w3: 2, n3: 3, d3: 10 },
    { w1: 5, n1: 1, d1: 6, w2: 2, n2: 5, d2: 8, w3: 1, n3: 1, d3: 4 },
  ] as const;
  const c = rng.pick(cases);
  const f1 = toImproper(c.w1, c.n1, c.d1);
  const f2 = toImproper(c.w2, c.n2, c.d2);
  const f3 = toImproper(c.w3, c.n3, c.d3);
  const result = addFractions(subtractFractions(f1, f2), f3);
  const cd = lcm3(c.d1, c.d2, c.d3);
  const numExpr = f1.num * (cd / c.d1) - f2.num * (cd / c.d2) + f3.num * (cd / c.d3);

  return {
    signature: `chal-subadd:${c.w1}_${c.n1}/${c.d1}-${c.w2}_${c.n2}/${c.d2}+${c.w3}_${c.n3}/${c.d3}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${c.w1} ${c.n1}/${c.d1} − ${c.w2} ${c.n2}/${c.d2} + ${c.w3} ${c.n3}/${c.d3}. Give your answer in its simplest form.`,
      answerLines: 3,
      answer: result.mixedText,
      workingSteps: [
        `Convert to improper fractions over LCM ${cd}: ${f1.num * (cd / c.d1)}/${cd} − ${f2.num * (cd / c.d2)}/${cd} + ${f3.num * (cd / c.d3)}/${cd}.`,
        `Evaluate numerator: ${numExpr}/${cd}.`,
        `Simplify: ${result.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeFourFractions(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { f1: { num: 1, den: 2 }, f2: { num: 2, den: 3 }, f3: { num: 3, den: 4 }, f4: { num: 5, den: 6 } },
    { f1: { num: 3, den: 4 }, f2: { num: 1, den: 3 }, f3: { num: 5, den: 6 }, f4: { num: 7, den: 12 } },
    { f1: { num: 2, den: 3 }, f2: { num: 3, den: 5 }, f3: { num: 1, den: 2 }, f4: { num: 7, den: 10 } },
    { f1: { num: 5, den: 6 }, f2: { num: 1, den: 4 }, f3: { num: 3, den: 8 }, f4: { num: 1, den: 2 } },
    { f1: { num: 3, den: 5 }, f2: { num: 3, den: 4 }, f3: { num: 1, den: 2 }, f4: { num: 7, den: 20 } },
    { f1: { num: 7, den: 8 }, f2: { num: 1, den: 3 }, f3: { num: 1, den: 4 }, f4: { num: 5, den: 12 } },
  ] as const;
  const c = rng.pick(cases);
  const sum3 = addFractions(addFractions(c.f1, c.f2), c.f3);
  const result = subtractFractions(sum3, c.f4);
  const cd = lcm4(c.f1.den, c.f2.den, c.f3.den, c.f4.den);
  const a = c.f1.num * (cd / c.f1.den);
  const b = c.f2.num * (cd / c.f2.den);
  const d = c.f3.num * (cd / c.f3.den);
  const e = c.f4.num * (cd / c.f4.den);

  return {
    signature: `chal-4frac:${c.f1.num}/${c.f1.den}+${c.f2.num}/${c.f2.den}+${c.f3.num}/${c.f3.den}-${c.f4.num}/${c.f4.den}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Work out ${c.f1.num}/${c.f1.den} + ${c.f2.num}/${c.f2.den} + ${c.f3.num}/${c.f3.den} − ${c.f4.num}/${c.f4.den}. Give your answer in its simplest form.`,
      answerLines: 3,
      answer: result.mixedText,
      workingSteps: [
        `LCM(${c.f1.den}, ${c.f2.den}, ${c.f3.den}, ${c.f4.den}) = ${cd}.`,
        `Convert all four fractions: ${a}/${cd} + ${b}/${cd} + ${d}/${cd} − ${e}/${cd} = ${a + b + d - e}/${cd}.`,
        `Simplify: ${result.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeMissingFraction(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { f1: { num: 1, den: 3 }, f2: { num: 1, den: 4 }, target: { num: 7, den: 6 } },
    { f1: { num: 2, den: 5 }, f2: { num: 1, den: 2 }, target: { num: 17, den: 10 } },
    { f1: { num: 3, den: 4 }, f2: { num: 2, den: 3 }, target: { num: 13, den: 6 } },
    { f1: { num: 5, den: 6 }, f2: { num: 1, den: 4 }, target: { num: 23, den: 12 } },
    { f1: { num: 3, den: 8 }, f2: { num: 1, den: 2 }, target: { num: 13, den: 8 } },
    { f1: { num: 2, den: 3 }, f2: { num: 1, den: 6 }, target: { num: 3, den: 2 } },
  ] as const;
  const c = rng.pick(cases);
  const sum12 = addFractions(c.f1, c.f2);
  const missing = subtractFractions(c.target, sum12);
  const targetText = toMixedNumber(c.target.num, c.target.den).text;

  return {
    signature: `chal-miss:${c.f1.num}/${c.f1.den}+${c.f2.num}/${c.f2.den}=${c.target.num}/${c.target.den}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `Find the missing fraction in simplest form: ${c.f1.num}/${c.f1.den} + ${c.f2.num}/${c.f2.den} + ___ = ${targetText}.`,
      answerLines: 2,
      answer: missing.mixedText,
      workingSteps: [
        `First add the two known fractions: ${c.f1.num}/${c.f1.den} + ${c.f2.num}/${c.f2.den} = ${sum12.mixedText} (${formatFrac(sum12)}).`,
        `Subtract from ${targetText}: ${targetText} − ${sum12.mixedText} = ${missing.mixedText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeBoatFuelStory(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { startW: 8, startN: 1, startD: 4, u1W: 2, u1N: 2, u1D: 3, u2W: 1, u2N: 5, u2D: 6, unit: 'litres', noun: 'diesel fuel' },
    { startW: 7, startN: 1, startD: 5, u1W: 1, u1N: 3, u1D: 4, u2W: 2, u2N: 1, u2D: 2, unit: 'm', noun: 'bunting cloth' },
    { startW: 9, startN: 1, startD: 6, u1W: 3, u1N: 1, u1D: 4, u2W: 2, u2N: 2, u2D: 3, unit: 'kg', noun: 'skipjack tuna' },
    { startW: 6, startN: 1, startD: 3, u1W: 1, u1N: 5, u1D: 6, u2W: 2, u2N: 1, u2D: 4, unit: 'litres', noun: 'fresh water' },
    { startW: 10, startN: 1, startD: 4, u1W: 3, u1N: 5, u1D: 8, u2W: 2, u2N: 1, u2D: 2, unit: 'm', noun: 'coir rope' },
  ] as const;
  const c = rng.pick(cases);
  const fStart = toImproper(c.startW, c.startN, c.startD);
  const fU1 = toImproper(c.u1W, c.u1N, c.u1D);
  const fU2 = toImproper(c.u2W, c.u2N, c.u2D);
  const used = addFractions(fU1, fU2);
  const left = subtractFractions(fStart, used);

  return {
    signature: `chal-story:${c.startW}_${c.startN}/${c.startD}-${c.u1W}_${c.u1N}/${c.u1D}-${c.u2W}_${c.u2N}/${c.u2D}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} starts with ${c.startW} ${c.startN}/${c.startD} ${c.unit} of ${c.noun}. After using ${c.u1W} ${c.u1N}/${c.u1D} ${c.unit} in the morning and ${c.u2W} ${c.u2N}/${c.u2D} ${c.unit} in the afternoon, how much is left? Give your answer in simplest form.`,
      answerLines: 3,
      answer: `${left.mixedText} ${c.unit}`,
      workingSteps: [
        `Total used: ${c.u1W} ${c.u1N}/${c.u1D} + ${c.u2W} ${c.u2N}/${c.u2D} = ${used.mixedText} ${c.unit}.`,
        `Subtract from starting amount: ${c.startW} ${c.startN}/${c.startD} − ${used.mixedText} = ${left.mixedText} ${c.unit}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeHowMuchMoreThanWhole(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { w: 2, f1: toImproper(1, 1, 3), f2: { num: 5, den: 6 }, f3: { num: 3, den: 4 }, s1: '1 1/3', s2: '5/6', s3: '3/4' },
    { w: 3, f1: toImproper(1, 3, 4), f2: toImproper(1, 1, 6), f3: { num: 5, den: 12 }, s1: '1 3/4', s2: '1 1/6', s3: '5/12' },
    { w: 2, f1: { num: 4, den: 5 }, f2: { num: 3, den: 4 }, f3: { num: 9, den: 10 }, s1: '4/5', s2: '3/4', s3: '9/10' },
    { w: 3, f1: toImproper(1, 2, 3), f2: { num: 7, den: 8 }, f3: { num: 5, den: 6 }, s1: '1 2/3', s2: '7/8', s3: '5/6' },
    { w: 2, f1: { num: 5, den: 6 }, f2: { num: 7, den: 8 }, f3: { num: 3, den: 4 }, s1: '5/6', s2: '7/8', s3: '3/4' },
  ] as const;
  const c = rng.pick(cases);
  const sum = addFractions(addFractions(c.f1, c.f2), c.f3);
  const diff = subtractFractions(sum, { num: c.w, den: 1 });

  return {
    signature: `chal-more:${c.s1}+${c.s2}+${c.s3}-${c.w}`,
    question: {
      id: `naf612-q${qNum}`,
      number: qNum,
      prompt: `How much greater than ${c.w} is the sum ${c.s1} + ${c.s2} + ${c.s3}? Write your answer in its simplest form.`,
      answerLines: 3,
      answer: diff.mixedText,
      workingSteps: [
        `Find the sum: ${c.s1} + ${c.s2} + ${c.s3} = ${sum.mixedText}.`,
        `Subtract ${c.w}: ${sum.mixedText} − ${c.w} = ${diff.mixedText}.`,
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
    buildSupportVisualBarThreeAdd,
    buildSupportThreeProperAdd,
    buildSupportVisualModelThreeAdd,
    buildSupportThreeAddSub,
    buildSupportMixedPlusTwoProper,
    buildSupportWordProblem,
  ],
  core: [
    buildCoreThreeUnlikeAdd,
    buildCoreThreeUnlikeAddSub,
    buildCoreThreeMixedAdd,
    buildCoreThreeMixedAddSub,
    buildCoreThreeMixedSubSub,
    buildCoreMaldivesWordProblem,
  ],
  challenge: [
    buildChallengeRegroupingSub,
    buildChallengeMixedSubThenAdd,
    buildChallengeFourFractions,
    buildChallengeMissingFraction,
    buildChallengeBoatFuelStory,
    buildChallengeHowMuchMoreThanWhole,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Find a common denominator to add or subtract three fractions. Always write your final answer in its simplest form.',
  core:
    'Add and subtract three unlike fractions and mixed numbers accurately. Express every final answer in its simplest form.',
  challenge:
    'Solve multi-step fraction and mixed-number problems with regrouping and missing values. Give every answer in simplest form.',
};

export const naf612Generator: GeneratorModule = {
  outcomeCode: 'NAF612',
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
        'How do you find the least common denominator for three fractions with different denominators?',
        'Why is it helpful to regroup 1 whole into a fraction before subtracting mixed numbers?',
        'How can you check that your final fraction answer is truly in its simplest form?',
      ],
    };
  },
};
