import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  compareFractions,
  lcm,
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
import { fractionModelStyleFor } from '../visualVariety';

/**
 * NAF518 (Grade 5 — Fractions and decimals (F), NIE p. 48–49):
 * "Compare and order fractions (denominators of given fractions not exceeding 12)."
 *
 * Covers:
 * - Comparing fractions using <, >, =
 * - Stacked fraction-bar models for related denominators (multiples of same denominator, e.g., 2/3 < 5/6)
 * - Common denominators (LCM) for ordering proper fractions, improper fractions, and mixed numbers
 * - Strictly enforces denominator <= 12 on all given fractions
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function cmpSymbol(a: Fraction, b: Fraction): '<' | '>' | '=' {
  const c = compareFractions(a, b);
  return c < 0 ? '<' : c > 0 ? '>' : '=';
}

interface LabeledFraction {
  num: number;
  den: number;
  label: string;
}

function sortLabeledAscending(items: readonly LabeledFraction[]): LabeledFraction[] {
  return [...items].sort((a, b) => compareFractions(a, b));
}

function lcmMany(dens: readonly number[]): number {
  return dens.reduce((acc, d) => lcm(acc, d), 1);
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (related denominators <= 12, bar models & number lines)
// ---------------------------------------------------------------------------

function buildSupportStackedBarCompare(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { a: { num: 2, den: 3 }, b: { num: 5, den: 6 } },
    { a: { num: 3, den: 4 }, b: { num: 5, den: 8 } },
    { a: { num: 1, den: 2 }, b: { num: 3, den: 8 } },
    { a: { num: 2, den: 5 }, b: { num: 5, den: 10 } },
    { a: { num: 3, den: 4 }, b: { num: 7, den: 12 } },
    { a: { num: 2, den: 3 }, b: { num: 7, den: 9 } },
    { a: { num: 4, den: 5 }, b: { num: 7, den: 10 } },
    { a: { num: 5, den: 6 }, b: { num: 9, den: 12 } },
    { a: { num: 2, den: 3 }, b: { num: 4, den: 6 } },
    { a: { num: 3, den: 4 }, b: { num: 6, den: 8 } },
  ] as const;
  const { a, b } = rng.pick(pool);
  const sym = cmpSymbol(a, b);
  const cd = lcm(a.den, b.den);
  const aScaled = a.num * (cd / a.den);
  const bScaled = b.num * (cd / b.den);

  return {
    signature: `sup-bar-cmp:${a.num}/${a.den}:${b.num}/${b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Use the stacked fraction bars below to compare ${a.num}/${a.den} and ${b.num}/${b.den}. Fill in the blank with <, >, or =: ${a.num}/${a.den} ___ ${b.num}/${b.den}`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: a.den, shaded: a.num, label: `${a.num}/${a.den}` },
          { denominator: b.den, shaded: b.num, label: `${b.num}/${b.den}` },
        ],
        alt: `Two stacked fraction bars comparing ${a.num}/${a.den} and ${b.num}/${b.den}.`,
      },
      answerLines: 1,
      answer: `${a.num}/${a.den} ${sym} ${b.num}/${b.den}`,
      workingSteps: [
        `Convert both fractions to the common denominator ${cd}: ${a.num}/${a.den} = ${aScaled}/${cd} and ${b.num}/${b.den} = ${bScaled}/${cd}.`,
        `Compare numerators (${aScaled} ${sym} ${bScaled}): ${a.num}/${a.den} ${sym} ${b.num}/${b.den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRelatedCompare(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { a: { num: 1, den: 2 }, b: { num: 3, den: 6 } },
    { a: { num: 1, den: 3 }, b: { num: 3, den: 9 } },
    { a: { num: 2, den: 3 }, b: { num: 5, den: 9 } },
    { a: { num: 3, den: 4 }, b: { num: 7, den: 8 } },
    { a: { num: 1, den: 4 }, b: { num: 5, den: 12 } },
    { a: { num: 3, den: 5 }, b: { num: 7, den: 10 } },
    { a: { num: 5, den: 6 }, b: { num: 11, den: 12 } },
    { a: { num: 1, den: 2 }, b: { num: 7, den: 12 } },
    { a: { num: 3, den: 4 }, b: { num: 10, den: 12 } },
    { a: { num: 4, den: 5 }, b: { num: 9, den: 10 } },
  ] as const;
  const { a, b } = rng.pick(pool);
  const sym = cmpSymbol(a, b);
  const cd = lcm(a.den, b.den);
  const aScaled = a.num * (cd / a.den);
  const bScaled = b.num * (cd / b.den);

  return {
    signature: `sup-rel-cmp:${a.num}/${a.den}:${b.num}/${b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Rewrite using a common denominator and compare with <, >, or =: ${a.num}/${a.den} ___ ${b.num}/${b.den}`,
      answerLines: 1,
      answer: `${a.num}/${a.den} ${sym} ${b.num}/${b.den}`,
      workingSteps: [
        `Since ${cd} is a multiple of ${a.den}, rewrite ${a.num}/${a.den} as ${aScaled}/${cd}.`,
        `Compare ${aScaled}/${cd} and ${bScaled}/${cd}: ${a.num}/${a.den} ${sym} ${b.num}/${b.den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportStackedBarOrder(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly LabeledFraction[])[] = [
    [
      { num: 1, den: 2, label: '1/2' },
      { num: 3, den: 4, label: '3/4' },
      { num: 5, den: 8, label: '5/8' },
    ],
    [
      { num: 2, den: 3, label: '2/3' },
      { num: 1, den: 2, label: '1/2' },
      { num: 5, den: 6, label: '5/6' },
    ],
    [
      { num: 3, den: 4, label: '3/4' },
      { num: 1, den: 2, label: '1/2' },
      { num: 5, den: 12, label: '5/12' },
    ],
    [
      { num: 1, den: 3, label: '1/3' },
      { num: 5, den: 9, label: '5/9' },
      { num: 2, den: 3, label: '2/3' },
    ],
    [
      { num: 3, den: 5, label: '3/5' },
      { num: 7, den: 10, label: '7/10' },
      { num: 1, den: 2, label: '1/2' },
    ],
    [
      { num: 5, den: 6, label: '5/6' },
      { num: 7, den: 12, label: '7/12' },
      { num: 3, den: 4, label: '3/4' },
    ],
  ];
  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const sorted = sortLabeledAscending(chosen);
  const cd = lcmMany(chosen.map((f) => f.den));

  return {
    signature: `sup-bar-ord:${sorted.map((f) => f.label).join(',')}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Look at the stacked fraction bars for ${shuffled.map((f) => f.label).join(', ')}. Write these fractions in order from smallest to largest.`,
      visual: {
        type: 'fraction-bar',
        bars: shuffled.map((f) => ({
          denominator: f.den,
          shaded: f.num,
          label: f.label,
        })),
        alt: `Three stacked fraction bars showing ${shuffled.map((f) => f.label).join(', ')}.`,
      },
      answerLines: 1,
      answer: sorted.map((f) => f.label).join(', '),
      workingSteps: [
        `Convert all three to denominator ${cd}: ${sorted.map((f) => `${f.label} = ${f.num * (cd / f.den)}/${cd}`).join(', ')}.`,
        `Order from smallest to largest: ${sorted.map((f) => f.label).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportContextCompare(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const cases = [
    { a: { num: 3, den: 4 }, b: { num: 5, den: 8 }, unit: 'litres', item: 'kurumba juice' },
    { a: { num: 2, den: 3 }, b: { num: 5, den: 6 }, unit: 'km', item: 'along the island road' },
    { a: { num: 3, den: 5 }, b: { num: 7, den: 10 }, unit: 'metres', item: 'of craft ribbon' },
    { a: { num: 1, den: 2 }, b: { num: 7, den: 12 }, unit: 'kg', item: 'of fresh tuna' },
    { a: { num: 2, den: 3 }, b: { num: 7, den: 12 }, unit: 'litres', item: 'of mango juice' },
    { a: { num: 5, den: 6 }, b: { num: 9, den: 12 }, unit: 'metres', item: 'of bunting cloth' },
  ] as const;
  const c = rng.pick(cases);
  const cmp = compareFractions(c.a, c.b);
  const winner = cmp > 0 ? studentA : studentB;
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);
  const sym = cmp > 0 ? '>' : '<';

  return {
    signature: `sup-ctx:${c.a.num}/${c.a.den}:${c.b.num}/${c.b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `${studentA} has ${c.a.num}/${c.a.den} ${c.unit} ${c.item} and ${studentB} has ${c.b.num}/${c.b.den} ${c.unit}. Who has the greater amount?`,
      visual: {
        type: 'fraction-model',
        style: fractionModelStyleFor(c.b.den, qNum),
        denominator: c.a.den,
        shaded: c.a.num,
        label: `${c.a.num}/${c.a.den}`,
        compareWith: {
          denominator: c.b.den,
          shaded: c.b.num,
          label: `${c.b.num}/${c.b.den}`,
        },
        alt: `Two equal-sized fraction models comparing ${c.a.num}/${c.a.den} and ${c.b.num}/${c.b.den}.`,
      },
      answerLines: 2,
      answer: `${winner} (${c.a.num}/${c.a.den} ${sym} ${c.b.num}/${c.b.den})`,
      workingSteps: [
        `Use common denominator ${cd}: ${c.a.num}/${c.a.den} = ${aS}/${cd} and ${c.b.num}/${c.b.den} = ${bS}/${cd}.`,
        `Since ${aS}/${cd} ${sym} ${bS}/${cd}, ${winner} has more.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportNumberLineCompare(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 8, a: { num: 1, den: 2, pos: 4 }, b: { num: 5, den: 8, pos: 5 } },
    { den: 8, a: { num: 3, den: 4, pos: 6 }, b: { num: 5, den: 8, pos: 5 } },
    { den: 6, a: { num: 2, den: 3, pos: 4 }, b: { num: 5, den: 6, pos: 5 } },
    { den: 6, a: { num: 1, den: 2, pos: 3 }, b: { num: 1, den: 3, pos: 2 } },
    { den: 10, a: { num: 3, den: 5, pos: 6 }, b: { num: 7, den: 10, pos: 7 } },
    { den: 10, a: { num: 2, den: 5, pos: 4 }, b: { num: 3, den: 10, pos: 3 } },
  ] as const;
  const item = rng.pick(pool);
  const sym = cmpSymbol(item.a, item.b);
  const tickLabels: Record<string, string> = {};
  for (let i = 0; i <= item.den; i++) {
    tickLabels[String(i)] = i === 0 ? '0' : i === item.den ? '1' : `${i}/${item.den}`;
  }

  return {
    signature: `sup-nl:${item.a.num}/${item.a.den}:${item.b.num}/${item.b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Use the number line (0 to 1 in ${item.den}ths) to compare ${item.a.num}/${item.a.den} and ${item.b.num}/${item.b.den} using < or >.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: item.den,
        step: 1,
        tickLabels,
        markers: [
          { value: item.a.pos, label: `${item.a.num}/${item.a.den}` },
          { value: item.b.pos, label: `${item.b.num}/${item.b.den}` },
        ],
        alt: `Number line from 0 to 1 showing ${item.a.num}/${item.a.den} and ${item.b.num}/${item.b.den}.`,
      },
      answerLines: 1,
      answer: `${item.a.num}/${item.a.den} ${sym} ${item.b.num}/${item.b.den}`,
      workingSteps: [
        `${item.a.num}/${item.a.den} is at ${item.a.pos}/${item.den} and ${item.b.num}/${item.b.den} is at ${item.b.pos}/${item.den}.`,
        `The number further to the right is greater: ${item.a.num}/${item.a.den} ${sym} ${item.b.num}/${item.b.den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportTrueOrEquivalent(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { a: { num: 2, den: 3 }, b: { num: 8, den: 12 } },
    { a: { num: 3, den: 4 }, b: { num: 9, den: 12 } },
    { a: { num: 1, den: 2 }, b: { num: 5, den: 10 } },
    { a: { num: 2, den: 5 }, b: { num: 4, den: 10 } },
    { a: { num: 3, den: 4 }, b: { num: 5, den: 8 } },
    { a: { num: 2, den: 3 }, b: { num: 5, den: 9 } },
  ] as const;
  const { a, b } = rng.pick(pool);
  const sym = cmpSymbol(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `sup-eq:${a.num}/${a.den}:${b.num}/${b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Are ${a.num}/${a.den} and ${b.num}/${b.den} equal, or is one larger? Write a mathematical statement using <, >, or =.`,
      answerLines: 1,
      answer: `${a.num}/${a.den} ${sym} ${b.num}/${b.den}`,
      workingSteps: [
        `Convert to denominator ${cd}: ${a.num}/${a.den} = ${aS}/${cd} and ${b.num}/${b.den} = ${bS}/${cd}.`,
        `Therefore ${a.num}/${a.den} ${sym} ${b.num}/${b.den}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (unlike denominators <= 12, common denominators, mixed)
// ---------------------------------------------------------------------------

function buildCoreUnlikeCompare(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { a: { num: 2, den: 3 }, b: { num: 3, den: 5 } },
    { a: { num: 3, den: 4 }, b: { num: 5, den: 7 } },
    { a: { num: 4, den: 5 }, b: { num: 5, den: 6 } },
    { a: { num: 3, den: 5 }, b: { num: 5, den: 8 } },
    { a: { num: 5, den: 8 }, b: { num: 7, den: 12 } },
    { a: { num: 4, den: 9 }, b: { num: 5, den: 12 } },
    { a: { num: 5, den: 6 }, b: { num: 7, den: 9 } },
    { a: { num: 2, den: 5 }, b: { num: 3, den: 7 } },
    { a: { num: 7, den: 10 }, b: { num: 5, den: 8 } },
    { a: { num: 3, den: 7 }, b: { num: 5, den: 11 } },
    { a: { num: 5, den: 9 }, b: { num: 7, den: 12 } },
    { a: { num: 4, den: 7 }, b: { num: 5, den: 9 } },
  ] as const;
  const { a, b } = rng.pick(pool);
  const sym = cmpSymbol(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `core-unlike:${a.num}/${a.den}:${b.num}/${b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Find a common denominator to compare ${a.num}/${a.den} and ${b.num}/${b.den} using <, >, or =.`,
      answerLines: 2,
      answer: `${a.num}/${a.den} ${sym} ${b.num}/${b.den}`,
      workingSteps: [
        `LCM(${a.den}, ${b.den}) = ${cd}.`,
        `${a.num}/${a.den} = ${aS}/${cd} and ${b.num}/${b.den} = ${bS}/${cd}, so ${a.num}/${a.den} ${sym} ${b.num}/${b.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderThree(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly LabeledFraction[])[] = [
    [
      { num: 2, den: 3, label: '2/3' },
      { num: 3, den: 4, label: '3/4' },
      { num: 7, den: 12, label: '7/12' },
    ],
    [
      { num: 3, den: 5, label: '3/5' },
      { num: 2, den: 3, label: '2/3' },
      { num: 11, den: 12, label: '11/12' },
    ],
    [
      { num: 5, den: 8, label: '5/8' },
      { num: 2, den: 3, label: '2/3' },
      { num: 7, den: 12, label: '7/12' },
    ],
    [
      { num: 1, den: 2, label: '1/2' },
      { num: 3, den: 5, label: '3/5' },
      { num: 5, den: 8, label: '5/8' },
    ],
    [
      { num: 4, den: 9, label: '4/9' },
      { num: 1, den: 2, label: '1/2' },
      { num: 5, den: 12, label: '5/12' },
    ],
    [
      { num: 5, den: 6, label: '5/6' },
      { num: 7, den: 9, label: '7/9' },
      { num: 3, den: 4, label: '3/4' },
    ],
    [
      { num: 3, den: 4, label: '3/4' },
      { num: 7, den: 10, label: '7/10' },
      { num: 4, den: 5, label: '4/5' },
    ],
  ];
  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const asc = rng.bool(0.5);
  const sorted = sortLabeledAscending(chosen);
  const ordered = asc ? sorted : [...sorted].reverse();
  const cd = lcmMany(chosen.map((f) => f.den));

  return {
    signature: `core-ord3:${sorted.map((f) => f.label).join(',')}:${asc ? 'asc' : 'desc'}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Order these fractions from ${asc ? 'smallest to largest' : 'largest to smallest'}: ${shuffled.map((f) => f.label).join(', ')}`,
      answerLines: 2,
      answer: ordered.map((f) => f.label).join(', '),
      workingSteps: [
        `Common denominator = ${cd}: ${ordered.map((f) => `${f.label} = ${f.num * (cd / f.den)}/${cd}`).join(', ')}.`,
        `Ordered (${asc ? 'ascending' : 'descending'}): ${ordered.map((f) => f.label).join(asc ? ' < ' : ' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreStackedBarJustify(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { a: { num: 3, den: 4 }, b: { num: 10, den: 12 } },
    { a: { num: 2, den: 3 }, b: { num: 7, den: 12 } },
    { a: { num: 4, den: 6 }, b: { num: 7, den: 12 } },
    { a: { num: 5, den: 6 }, b: { num: 11, den: 12 } },
    { a: { num: 3, den: 5 }, b: { num: 5, den: 10 } },
    { a: { num: 5, den: 8 }, b: { num: 3, den: 4 } },
  ] as const;
  const { a, b } = rng.pick(pool);
  const sym = cmpSymbol(a, b);
  const cd = lcm(a.den, b.den);
  const aS = a.num * (cd / a.den);
  const bS = b.num * (cd / b.den);

  return {
    signature: `core-bar:${a.num}/${a.den}:${b.num}/${b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Compare ${a.num}/${a.den} and ${b.num}/${b.den} using the bar model below, and prove your answer with a common denominator.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: a.den, shaded: a.num, label: `${a.num}/${a.den}` },
          { denominator: b.den, shaded: b.num, label: `${b.num}/${b.den}` },
        ],
        alt: `Stacked fraction bars comparing ${a.num}/${a.den} and ${b.num}/${b.den}.`,
      },
      answerLines: 2,
      answer: `${a.num}/${a.den} ${sym} ${b.num}/${b.den}`,
      workingSteps: [
        `Common denominator ${cd}: ${a.num}/${a.den} = ${aS}/${cd} and ${b.num}/${b.den} = ${bS}/${cd}.`,
        `Since ${aS} ${sym} ${bS}, ${a.num}/${a.den} ${sym} ${b.num}/${b.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMixedCompare(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { w: 2, a: { num: 3, den: 4 }, b: { num: 5, den: 6 } },
    { w: 1, a: { num: 2, den: 3 }, b: { num: 5, den: 8 } },
    { w: 3, a: { num: 2, den: 5 }, b: { num: 3, den: 8 } },
    { w: 2, a: { num: 5, den: 8 }, b: { num: 7, den: 12 } },
    { w: 4, a: { num: 3, den: 5 }, b: { num: 4, den: 7 } },
    { w: 1, a: { num: 5, den: 6 }, b: { num: 7, den: 9 } },
    { w: 3, a: { num: 4, den: 9 }, b: { num: 5, den: 12 } },
  ] as const;
  const p = rng.pick(pool);
  const sym = cmpSymbol(p.a, p.b);
  const cd = lcm(p.a.den, p.b.den);
  const aS = p.a.num * (cd / p.a.den);
  const bS = p.b.num * (cd / p.b.den);

  return {
    signature: `core-mix:${p.w}:${p.a.num}/${p.a.den}:${p.b.num}/${p.b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Compare the mixed numbers using <, >, or =: ${p.w} ${p.a.num}/${p.a.den} ___ ${p.w} ${p.b.num}/${p.b.den}`,
      answerLines: 2,
      answer: `${p.w} ${p.a.num}/${p.a.den} ${sym} ${p.w} ${p.b.num}/${p.b.den}`,
      workingSteps: [
        `Both have the same whole part (${p.w}), so compare ${p.a.num}/${p.a.den} and ${p.b.num}/${p.b.den}.`,
        `Common denominator ${cd}: ${aS}/${cd} ${sym} ${bS}/${cd}, so ${p.w} ${p.a.num}/${p.a.den} ${sym} ${p.w} ${p.b.num}/${p.b.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreContextWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const cases = [
    { a: { num: 5, den: 6 }, b: { num: 7, den: 8 }, unit: 'km', desc: 'walks to school in' },
    { a: { num: 3, den: 4 }, b: { num: 7, den: 10 }, unit: 'litres', desc: 'uses coconut milk for a recipe in' },
    { a: { num: 4, den: 5 }, b: { num: 7, den: 9 }, unit: 'metres', desc: 'cuts cloth for a school project in' },
    { a: { num: 5, den: 8 }, b: { num: 7, den: 12 }, unit: 'kg', desc: 'buys dried tuna in' },
    { a: { num: 2, den: 3 }, b: { num: 5, den: 7 }, unit: 'litres', desc: 'pours mango juice in' },
  ] as const;
  const c = rng.pick(cases);
  const sym = cmpSymbol(c.a, c.b);
  const winner = sym === '>' ? studentA : studentB;
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);

  return {
    signature: `core-ctx:${c.a.num}/${c.a.den}:${c.b.num}/${c.b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${studentA} records ${c.a.num}/${c.a.den} ${c.unit} and ${studentB} records ${c.b.num}/${c.b.den} ${c.unit} (${c.desc} ${island.display}). Whose measurement is larger? Show your common denominator.`,
      answerLines: 2,
      answer: `${winner} (${c.a.num}/${c.a.den} ${sym} ${c.b.num}/${c.b.den})`,
      workingSteps: [
        `LCM(${c.a.den}, ${c.b.den}) = ${cd}: ${c.a.num}/${c.a.den} = ${aS}/${cd} and ${c.b.num}/${c.b.den} = ${bS}/${cd}.`,
        `${winner} has the larger measurement.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOrderFour(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly LabeledFraction[])[] = [
    [
      { num: 1, den: 2, label: '1/2' },
      { num: 2, den: 3, label: '2/3' },
      { num: 3, den: 4, label: '3/4' },
      { num: 7, den: 12, label: '7/12' },
    ],
    [
      { num: 1, den: 3, label: '1/3' },
      { num: 5, den: 6, label: '5/6' },
      { num: 7, den: 12, label: '7/12' },
      { num: 3, den: 4, label: '3/4' },
    ],
    [
      { num: 2, den: 5, label: '2/5' },
      { num: 1, den: 2, label: '1/2' },
      { num: 7, den: 10, label: '7/10' },
      { num: 3, den: 5, label: '3/5' },
    ],
    [
      { num: 1, den: 4, label: '1/4' },
      { num: 3, den: 8, label: '3/8' },
      { num: 1, den: 2, label: '1/2' },
      { num: 5, den: 12, label: '5/12' },
    ],
    [
      { num: 1, den: 2, label: '1/2' },
      { num: 5, den: 8, label: '5/8' },
      { num: 2, den: 3, label: '2/3' },
      { num: 11, den: 12, label: '11/12' },
    ],
  ];
  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const sorted = sortLabeledAscending(chosen);
  const cd = lcmMany(chosen.map((f) => f.den));

  return {
    signature: `core-ord4:${sorted.map((f) => f.label).join(',')}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Find a common denominator and order all four fractions from smallest to largest: ${shuffled.map((f) => f.label).join(', ')}`,
      answerLines: 2,
      answer: sorted.map((f) => f.label).join(', '),
      workingSteps: [
        `Common denominator = ${cd}: ${sorted.map((f) => `${f.label} = ${f.num * (cd / f.den)}/${cd}`).join(', ')}.`,
        `Order: ${sorted.map((f) => f.label).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (mixed & improper sets, unlike denominators <= 12)
// ---------------------------------------------------------------------------

function buildChallengeOrderMixedImproper(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly LabeledFraction[])[] = [
    [
      { num: 13, den: 6, label: '13/6' },
      { num: 9, den: 4, label: '2 1/4' },
      { num: 19, den: 9, label: '19/9' },
    ],
    [
      { num: 7, den: 3, label: '7/3' },
      { num: 5, den: 2, label: '2 1/2' },
      { num: 11, den: 5, label: '11/5' },
    ],
    [
      { num: 11, den: 6, label: '11/6' },
      { num: 7, den: 4, label: '1 3/4' },
      { num: 19, den: 10, label: '19/10' },
    ],
    [
      { num: 17, den: 8, label: '17/8' },
      { num: 13, den: 6, label: '2 1/6' },
      { num: 27, den: 12, label: '27/12' },
    ],
    [
      { num: 16, den: 5, label: '16/5' },
      { num: 10, den: 3, label: '3 1/3' },
      { num: 25, den: 8, label: '25/8' },
    ],
    [
      { num: 19, den: 12, label: '19/12' },
      { num: 5, den: 3, label: '1 2/3' },
      { num: 13, den: 8, label: '13/8' },
    ],
  ];
  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const sorted = sortLabeledAscending(chosen);
  const cd = lcmMany(chosen.map((f) => f.den));

  return {
    signature: `chal-ord-mix:${sorted.map((f) => f.label).join(',')}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Order these improper fractions and mixed numbers from smallest to largest: ${shuffled.map((f) => f.label).join(', ')}`,
      answerLines: 2,
      answer: sorted.map((f) => f.label).join(', '),
      workingSteps: [
        `Convert all to improper fractions with denominator ${cd}: ${sorted.map((f) => `${f.label} = ${f.num * (cd / f.den)}/${cd}`).join(', ')}.`,
        `Order: ${sorted.map((f) => f.label).join(' < ')}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeCompareImproperMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { imp: { num: 19, den: 8 }, mixW: 2, mixN: 5, mixD: 12 },
    { imp: { num: 17, den: 6 }, mixW: 2, mixN: 7, mixD: 9 },
    { imp: { num: 23, den: 10 }, mixW: 2, mixN: 1, mixD: 3 },
    { imp: { num: 15, den: 4 }, mixW: 3, mixN: 7, mixD: 10 },
    { imp: { num: 22, den: 9 }, mixW: 2, mixN: 5, mixD: 12 },
    { imp: { num: 29, den: 12 }, mixW: 2, mixN: 3, mixD: 8 },
  ] as const;
  const p = rng.pick(pool);
  const mixFrac: Fraction = { num: p.mixW * p.mixD + p.mixN, den: p.mixD };
  const sym = cmpSymbol(p.imp, mixFrac);
  const cd = lcm(p.imp.den, p.mixD);
  const impS = p.imp.num * (cd / p.imp.den);
  const mixS = mixFrac.num * (cd / p.mixD);

  return {
    signature: `chal-imp-mix:${p.imp.num}/${p.imp.den}:${p.mixW}_${p.mixN}/${p.mixD}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Compare ${p.imp.num}/${p.imp.den} and ${p.mixW} ${p.mixN}/${p.mixD} using <, >, or =. Show your common denominator working.`,
      answerLines: 2,
      answer: `${p.imp.num}/${p.imp.den} ${sym} ${p.mixW} ${p.mixN}/${p.mixD}`,
      workingSteps: [
        `Rewrite ${p.mixW} ${p.mixN}/${p.mixD} as ${mixFrac.num}/${p.mixD}.`,
        `Common denominator ${cd}: ${p.imp.num}/${p.imp.den} = ${impS}/${cd} and ${mixFrac.num}/${p.mixD} = ${mixS}/${cd}, so ${p.imp.num}/${p.imp.den} ${sym} ${p.mixW} ${p.mixN}/${p.mixD}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeFractionBetween(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { lo: { num: 1, den: 3 }, hi: { num: 1, den: 2 }, targetDen: 12, ansNum: 5 },
    { lo: { num: 1, den: 2 }, hi: { num: 2, den: 3 }, targetDen: 12, ansNum: 7 },
    { lo: { num: 2, den: 3 }, hi: { num: 5, den: 6 }, targetDen: 12, ansNum: 9 },
    { lo: { num: 1, den: 4 }, hi: { num: 1, den: 2 }, targetDen: 8, ansNum: 3 },
    { lo: { num: 1, den: 2 }, hi: { num: 3, den: 4 }, targetDen: 8, ansNum: 5 },
    { lo: { num: 3, den: 5 }, hi: { num: 4, den: 5 }, targetDen: 10, ansNum: 7 },
    { lo: { num: 2, den: 3 }, hi: { num: 3, den: 4 }, targetDen: 12, ansNum: 8 },
  ] as const;
  // Filter to strictly between (lo < ans < hi)
  const valid = pool.filter(
    (c) =>
      compareFractions(c.lo, { num: c.ansNum, den: c.targetDen }) < 0 &&
      compareFractions({ num: c.ansNum, den: c.targetDen }, c.hi) < 0,
  );
  const c = rng.pick(valid);
  const loS = c.lo.num * (c.targetDen / c.lo.den);
  const hiS = c.hi.num * (c.targetDen / c.hi.den);
  const simp = simplifyFraction(c.ansNum, c.targetDen);

  return {
    signature: `chal-between:${c.lo.num}/${c.lo.den}-${c.hi.num}/${c.hi.den}:${c.targetDen}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Find a fraction with denominator ${c.targetDen} that lies strictly between ${c.lo.num}/${c.lo.den} and ${c.hi.num}/${c.hi.den}.`,
      answerLines: 2,
      answer: `${c.ansNum}/${c.targetDen}${simp.text !== `${c.ansNum}/${c.targetDen}` ? ` (simplifies to ${simp.text})` : ''}`,
      workingSteps: [
        `Convert both bounds to denominator ${c.targetDen}: ${c.lo.num}/${c.lo.den} = ${loS}/${c.targetDen} and ${c.hi.num}/${c.hi.den} = ${hiS}/${c.targetDen}.`,
        `Choose a numerator strictly between ${loS} and ${hiS}: ${c.ansNum}/${c.targetDen}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreeWayContext(qNum: number, rng: Rng): BuiltQuestion {
  const students = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 3);
  const sets = [
    {
      unit: 'km',
      activity: 'walked on a charity walk',
      vals: [
        { num: 7, den: 4, label: '1 3/4' },
        { num: 11, den: 6, label: '11/6' },
        { num: 19, den: 10, label: '1 9/10' },
      ],
    },
    {
      unit: 'litres',
      activity: 'collected rainwater',
      vals: [
        { num: 13, den: 5, label: '13/5' },
        { num: 8, den: 3, label: '2 2/3' },
        { num: 21, den: 8, label: '2 5/8' },
      ],
    },
    {
      unit: 'kg',
      activity: 'caught skipjack tuna',
      vals: [
        { num: 15, den: 4, label: '15/4' },
        { num: 23, den: 6, label: '3 5/6' },
        { num: 37, den: 10, label: '3 7/10' },
      ],
    },
    {
      unit: 'metres',
      activity: 'painted school banners',
      vals: [
        { num: 19, den: 8, label: '19/8' },
        { num: 7, den: 3, label: '2 1/3' },
        { num: 29, den: 12, label: '2 5/12' },
      ],
    },
  ] as const;
  const sc = rng.pick(sets);
  const tagged = sc.vals.map((v, idx) => ({
    ...v,
    student: students[idx],
  }));
  const sortedDesc = [...tagged].sort((a, b) => compareFractions(b, a));
  const cd = lcmMany(sc.vals.map((v) => v.den));

  return {
    signature: `chal-3way:${sc.unit}:${sc.vals.map((v) => v.label).join(',')}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Three students ${sc.activity}: ${tagged[0].student} (${tagged[0].label} ${sc.unit}), ${tagged[1].student} (${tagged[1].label} ${sc.unit}), and ${tagged[2].student} (${tagged[2].label} ${sc.unit}). Rank the students from greatest to least.`,
      answerLines: 2,
      answer: sortedDesc.map((t) => `${t.student} (${t.label})`).join(', '),
      workingSteps: [
        `Convert all to common denominator ${cd}: ${sortedDesc.map((t) => `${t.student}: ${t.num * (cd / t.den)}/${cd}`).join(', ')}.`,
        `Rank greatest to least: ${sortedDesc.map((t) => t.student).join(' > ')}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSpotError(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { a: { num: 5, den: 9 }, b: { num: 7, den: 12 }, wrongClaim: '>' },
    { a: { num: 3, den: 7 }, b: { num: 5, den: 11 }, wrongClaim: '>' },
    { a: { num: 4, den: 9 }, b: { num: 3, den: 7 }, wrongClaim: '<' },
    { a: { num: 7, den: 10 }, b: { num: 5, den: 8 }, wrongClaim: '<' },
    { a: { num: 5, den: 8 }, b: { num: 2, den: 3 }, wrongClaim: '>' },
    { a: { num: 7, den: 12 }, b: { num: 3, den: 5 }, wrongClaim: '>' },
  ] as const;
  const c = rng.pick(cases);
  const actualSym = cmpSymbol(c.a, c.b);
  const cd = lcm(c.a.den, c.b.den);
  const aS = c.a.num * (cd / c.a.den);
  const bS = c.b.num * (cd / c.b.den);

  return {
    signature: `chal-err:${c.a.num}/${c.a.den}:${c.b.num}/${c.b.den}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `${student} claims that ${c.a.num}/${c.a.den} ${c.wrongClaim} ${c.b.num}/${c.b.den}. Is ${student} correct? Prove your answer using a common denominator.`,
      answerLines: 2,
      answer: `No; ${c.a.num}/${c.a.den} ${actualSym} ${c.b.num}/${c.b.den}`,
      workingSteps: [
        `Common denominator = LCM(${c.a.den}, ${c.b.den}) = ${cd}.`,
        `${c.a.num}/${c.a.den} = ${aS}/${cd} and ${c.b.num}/${c.b.den} = ${bS}/${cd}, so ${c.a.num}/${c.a.den} ${actualSym} ${c.b.num}/${c.b.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOrderFourMixed(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly LabeledFraction[])[] = [
    [
      { num: 5, den: 4, label: '1 1/4' },
      { num: 7, den: 6, label: '7/6' },
      { num: 4, den: 3, label: '4/3' },
      { num: 13, den: 12, label: '13/12' },
    ],
    [
      { num: 7, den: 4, label: '1 3/4' },
      { num: 5, den: 3, label: '5/3' },
      { num: 11, den: 6, label: '11/6' },
      { num: 19, den: 12, label: '19/12' },
    ],
    [
      { num: 11, den: 5, label: '2 1/5' },
      { num: 9, den: 4, label: '9/4' },
      { num: 23, den: 10, label: '23/10' },
      { num: 5, den: 2, label: '2 1/2' },
    ],
    [
      { num: 13, den: 8, label: '13/8' },
      { num: 7, den: 4, label: '1 3/4' },
      { num: 5, den: 3, label: '5/3' },
      { num: 19, den: 12, label: '19/12' },
    ],
  ];
  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const sortedDesc = [...sortLabeledAscending(chosen)].reverse();
  const cd = lcmMany(chosen.map((f) => f.den));
  const mixedNote = sortedDesc
    .map((f) => `${f.label} (${toMixedNumber(f.num, f.den).text})`)
    .join(' > ');

  return {
    signature: `chal-ord4:${sortedDesc.map((f) => f.label).join(',')}`,
    question: {
      id: `naf518-q${qNum}`,
      number: qNum,
      prompt: `Order these four fractions from largest to smallest: ${shuffled.map((f) => f.label).join(', ')}`,
      answerLines: 2,
      answer: sortedDesc.map((f) => f.label).join(', '),
      workingSteps: [
        `Convert all to common denominator ${cd}: ${sortedDesc.map((f) => `${f.label} = ${f.num * (cd / f.den)}/${cd}`).join(', ')}.`,
        `Descending order: ${mixedNote}.`,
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
    buildSupportStackedBarCompare,
    buildSupportRelatedCompare,
    buildSupportStackedBarOrder,
    buildSupportContextCompare,
    buildSupportNumberLineCompare,
    buildSupportTrueOrEquivalent,
  ],
  core: [
    buildCoreUnlikeCompare,
    buildCoreOrderThree,
    buildCoreStackedBarJustify,
    buildCoreMixedCompare,
    buildCoreContextWordProblem,
    buildCoreOrderFour,
  ],
  challenge: [
    buildChallengeOrderMixedImproper,
    buildChallengeCompareImproperMixed,
    buildChallengeFractionBetween,
    buildChallengeThreeWayContext,
    buildChallengeSpotError,
    buildChallengeOrderFourMixed,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the bar models, number lines, and equivalent fractions to compare and order fractions using <, >, or =.',
  core:
    'Find common denominators to compare and order unlike fractions and mixed numbers accurately.',
  challenge:
    'Convert between mixed numbers and improper fractions, use common denominators, and justify comparisons in multi-step problems.',
};

export const naf518Generator: GeneratorModule = {
  outcomeCode: 'NAF518',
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
        'Why can we not compare 2/3 and 5/8 by only looking at the numerators 2 and 5?',
        'How does finding the lowest common denominator make ordering a list of fractions faster?',
        'Explain how benchmarking against 1/2 or 1 whole can help you check whether your fraction comparison makes sense.',
      ],
    };
  },
};
