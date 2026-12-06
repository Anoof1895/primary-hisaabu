import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  gcd,
  multiplyFractions,
  simplifyFraction,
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
 * NAF613 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 56):
 * "Solve problems involving multiplication of more than 2 fractions
 * (include all the combinations; proper, improper, mixed), writing the answer in its simplest form."
 *
 * Covers:
 * - Multiplying 3 fractions (proper, improper, mixed combinations) and 4 fractions in Challenge
 * - Explicit cross-cancellation shown in workingSteps
 * - Final answers strictly in simplest form (gcd(num, den) === 1) via src/engine/fractions.ts
 * - Visual fraction-bar / fraction-model scaffolding on selected Support items
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface FactorSpec {
  display: string;
  frac: Fraction;
}

function makeProper(num: number, den: number): FactorSpec {
  return { display: `${num}/${den}`, frac: { num, den } };
}

function makeImproper(num: number, den: number): FactorSpec {
  return { display: `${num}/${den}`, frac: { num, den } };
}

function makeMixed(whole: number, num: number, den: number): FactorSpec {
  return {
    display: `${whole} ${num}/${den}`,
    frac: { num: whole * den + num, den },
  };
}

function multiplyMany(factors: readonly Fraction[]) {
  let acc = multiplyFractions(factors[0], factors[1]);
  for (let i = 2; i < factors.length; i++) {
    acc = multiplyFractions(acc, factors[i]);
  }
  return acc;
}

/**
 * Produces explicit cross-cancellation working steps for multiplying 3 or 4 fractions.
 */
function buildCrossCancelSteps(factors: readonly FactorSpec[]): string[] {
  const steps: string[] = [];
  const hasMixed = factors.some((f) => f.display.includes(' '));
  if (hasMixed) {
    const impExpr = factors.map((f) => `${f.frac.num}/${f.frac.den}`).join(' × ');
    steps.push(`Convert any mixed numbers to improper fractions: ${impExpr}.`);
  }

  const nums = factors.map((f) => f.frac.num);
  const dens = factors.map((f) => f.frac.den);
  const cancellations: string[] = [];

  // Cross-cancel across different fractions first, then same fraction
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < nums.length; i++) {
      for (let j = 0; j < dens.length; j++) {
        if (pass === 0 && i === j) continue;
        const g = gcd(nums[i], dens[j]);
        if (g > 1) {
          const oldN = nums[i];
          const oldD = dens[j];
          nums[i] = oldN / g;
          dens[j] = oldD / g;
          cancellations.push(
            `${oldN} and ${oldD} by ${g} (giving ${nums[i]} and ${dens[j]})`,
          );
        }
      }
    }
  }

  if (cancellations.length > 0) {
    steps.push(`Cross-cancel common factors: divide ${cancellations.join('; ')}.`);
  } else {
    steps.push('Check for common factors between numerators and denominators (no cross-cancellation needed).');
  }

  const prodNum = nums.reduce((a, b) => a * b, 1);
  const prodDen = dens.reduce((a, b) => a * b, 1);
  const finalRes = multiplyMany(factors.map((f) => f.frac));
  const reducedExpr = nums.map((n, idx) => `${n}/${dens[idx]}`).join(' × ');

  steps.push(
    `Multiply the reduced numerators and denominators: ${reducedExpr} = ${prodNum}/${prodDen}${finalRes.mixedText !== `${prodNum}/${prodDen}` ? ` = ${finalRes.mixedText}` : ''}.`,
  );

  return steps;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (3 proper fractions, visual support, clean cancellation)
// ---------------------------------------------------------------------------

function buildSupportVisualBarProduct(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeProper(1, 2), makeProper(2, 3), makeProper(3, 4)],
    [makeProper(2, 3), makeProper(3, 4), makeProper(4, 5)],
    [makeProper(1, 2), makeProper(2, 5), makeProper(5, 6)],
    [makeProper(3, 4), makeProper(2, 3), makeProper(4, 5)],
    [makeProper(1, 3), makeProper(3, 4), makeProper(2, 5)],
    [makeProper(2, 5), makeProper(5, 8), makeProper(4, 7)],
    [makeProper(3, 5), makeProper(5, 6), makeProper(2, 3)],
    [makeProper(1, 4), makeProper(4, 5), makeProper(5, 6)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `sup-bar:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `The fraction bars below represent the three fractions ${f1.display}, ${f2.display}, and ${f3.display}. Multiply ${f1.display} × ${f2.display} × ${f3.display} using cross-cancellation and write the answer in simplest form.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          { denominator: f1.frac.den, shaded: f1.frac.num, label: f1.display },
          { denominator: f2.frac.den, shaded: f2.frac.num, label: f2.display },
          { denominator: f3.frac.den, shaded: f3.frac.num, label: f3.display },
        ],
        alt: `Three fraction bars showing ${f1.display}, ${f2.display}, and ${f3.display}.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 2,
    },
  };
}

function buildSupportThreeProperChain(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeProper(2, 3), makeProper(3, 5), makeProper(5, 8)],
    [makeProper(3, 4), makeProper(2, 9), makeProper(3, 5)],
    [makeProper(4, 5), makeProper(3, 8), makeProper(5, 6)],
    [makeProper(5, 6), makeProper(3, 10), makeProper(4, 7)],
    [makeProper(2, 7), makeProper(7, 8), makeProper(4, 9)],
    [makeProper(3, 8), makeProper(4, 9), makeProper(6, 7)],
    [makeProper(5, 9), makeProper(3, 10), makeProper(6, 7)],
    [makeProper(2, 5), makeProper(5, 6), makeProper(3, 7)],
    [makeProper(3, 7), makeProper(7, 9), makeProper(3, 4)],
    [makeProper(4, 9), makeProper(3, 8), makeProper(6, 11)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `sup-prop3:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Work out ${f1.display} × ${f2.display} × ${f3.display}. Use cross-cancellation and write your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 2,
    },
  };
}

function buildSupportVisualModelProduct(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { f1: FactorSpec; f2: FactorSpec; f3: FactorSpec; noun: string }[] = [
    { f1: makeProper(3, 4), f2: makeProper(2, 3), f3: makeProper(1, 2), noun: 'chocolate bar' },
    { f1: makeProper(4, 5), f2: makeProper(1, 2), f3: makeProper(5, 6), noun: 'pizza' },
    { f1: makeProper(2, 3), f2: makeProper(3, 5), f3: makeProper(5, 6), noun: 'cake' },
    { f1: makeProper(5, 6), f2: makeProper(3, 5), f3: makeProper(2, 5), noun: 'hedhikaa tray' },
    { f1: makeProper(3, 5), f2: makeProper(5, 6), f3: makeProper(1, 2), noun: 'pie' },
  ];
  const item = rng.pick(pool);
  const res = multiplyMany([item.f1.frac, item.f2.frac, item.f3.frac]);
  const style = fractionModelStyleFor(item.f1.frac.den, qNum);

  return {
    signature: `sup-model:${item.f1.display}x${item.f2.display}x${item.f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `The diagram shows ${item.f1.display} of a ${item.noun}. Find ${item.f1.display} × ${item.f2.display} × ${item.f3.display} in its simplest form.`,
      visual: {
        type: 'fraction-model',
        style,
        denominator: item.f1.frac.den,
        shaded: item.f1.frac.num,
        label: item.f1.display,
        alt: `Fraction model showing ${item.f1.display} of a ${item.noun}.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([item.f1, item.f2, item.f3]),
      marks: 2,
    },
  };
}

function buildSupportProperAndImproper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeProper(2, 3), makeProper(3, 5), makeImproper(5, 4)],
    [makeProper(3, 4), makeImproper(8, 5), makeProper(5, 6)],
    [makeImproper(7, 4), makeProper(2, 7), makeProper(4, 5)],
    [makeProper(1, 2), makeImproper(6, 5), makeProper(5, 9)],
    [makeProper(3, 8), makeImproper(4, 3), makeProper(2, 5)],
    [makeImproper(9, 4), makeProper(2, 3), makeProper(4, 9)],
    [makeProper(4, 7), makeImproper(7, 6), makeProper(3, 4)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `sup-imp:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${f1.display} × ${f2.display} × ${f3.display}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 2,
    },
  };
}

function buildSupportProperMixedProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeProper(1, 2), makeMixed(1, 1, 3), makeProper(3, 4)],
    [makeProper(2, 3), makeMixed(1, 1, 2), makeProper(4, 5)],
    [makeMixed(1, 1, 4), makeProper(2, 5), makeProper(4, 7)],
    [makeProper(3, 5), makeMixed(1, 2, 3), makeProper(1, 2)],
    [makeProper(2, 7), makeMixed(1, 3, 4), makeProper(4, 5)],
    [makeMixed(1, 1, 5), makeProper(5, 6), makeProper(3, 4)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `sup-mix:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Multiply ${f1.display} × ${f2.display} × ${f3.display}. Convert the mixed number first and simplify your final answer.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 2,
    },
  };
}

function buildSupportRecipeWord(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { f1: makeProper(3, 4), f2: makeProper(2, 3), f3: makeProper(4, 5), unit: 'kg', item: 'coconut scrapings' },
    { f1: makeProper(2, 3), f2: makeProper(3, 4), f3: makeProper(1, 2), unit: 'litres', item: 'mango syrup' },
    { f1: makeProper(4, 5), f2: makeProper(5, 8), f3: makeProper(2, 3), unit: 'kg', item: 'sugar for boakibaa' },
    { f1: makeProper(5, 6), f2: makeProper(3, 5), f3: makeProper(2, 3), unit: 'litres', item: 'kurumba water' },
    { f1: makeProper(3, 8), f2: makeProper(4, 5), f3: makeProper(2, 3), unit: 'kg', item: 'flour for roshi' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyMany([c.f1.frac, c.f2.frac, c.f3.frac]);

  return {
    signature: `sup-word:${c.f1.display}x${c.f2.display}x${c.f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `${student} needs ${c.f1.display} × ${c.f2.display} × ${c.f3.display} ${c.unit} of ${c.item} for a scaled-down island recipe. Calculate the exact amount in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: buildCrossCancelSteps([c.f1, c.f2, c.f3]),
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (all combinations: proper, improper, mixed; 3 fractions)
// ---------------------------------------------------------------------------

function buildCoreProperImproperMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeProper(3, 4), makeImproper(8, 5), makeMixed(1, 1, 4)],
    [makeProper(2, 5), makeImproper(15, 4), makeMixed(1, 1, 3)],
    [makeProper(5, 6), makeImproper(9, 5), makeMixed(1, 1, 3)],
    [makeProper(4, 7), makeImproper(14, 3), makeMixed(1, 1, 8)],
    [makeProper(3, 8), makeImproper(10, 3), makeMixed(1, 1, 5)],
    [makeProper(2, 9), makeImproper(15, 4), makeMixed(1, 4, 5)],
    [makeProper(5, 8), makeImproper(12, 5), makeMixed(1, 1, 6)],
    [makeProper(3, 5), makeImproper(10, 9), makeMixed(2, 1, 4)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `core-pim:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Work out ${f1.display} × ${f2.display} × ${f3.display}. Show cross-cancellation and write your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 2,
    },
  };
}

function buildCoreTwoMixedOneProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeMixed(1, 1, 2), makeMixed(2, 2, 3), makeProper(3, 8)],
    [makeMixed(1, 2, 3), makeMixed(1, 4, 5), makeProper(2, 3)],
    [makeMixed(2, 1, 4), makeMixed(1, 1, 3), makeProper(2, 9)],
    [makeMixed(1, 3, 4), makeMixed(2, 2, 7), makeProper(3, 8)],
    [makeMixed(2, 1, 2), makeMixed(1, 3, 5), makeProper(3, 4)],
    [makeMixed(1, 1, 6), makeMixed(2, 4, 7), makeProper(2, 3)],
    [makeMixed(2, 2, 5), makeMixed(1, 1, 4), makeProper(5, 6)],
    [makeMixed(1, 3, 5), makeMixed(1, 7, 8), makeProper(2, 3)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `core-mmp:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Work out ${f1.display} × ${f2.display} × ${f3.display}. Give your answer in its simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 3,
    },
  };
}

function buildCoreTwoImproperOneProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeImproper(5, 3), makeImproper(9, 4), makeProper(2, 5)],
    [makeImproper(7, 4), makeImproper(8, 3), makeProper(3, 7)],
    [makeImproper(9, 5), makeImproper(10, 3), makeProper(1, 6)],
    [makeImproper(11, 6), makeImproper(9, 4), makeProper(4, 11)],
    [makeImproper(8, 5), makeImproper(15, 7), makeProper(7, 12)],
    [makeImproper(7, 2), makeImproper(6, 5), makeProper(5, 14)],
    [makeImproper(10, 3), makeImproper(9, 8), makeProper(4, 5)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `core-iip:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${f1.display} × ${f2.display} × ${f3.display}. Simplify your answer to lowest terms.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 2,
    },
  };
}

function buildCoreThreeMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeMixed(1, 1, 2), makeMixed(1, 1, 3), makeMixed(1, 1, 4)],
    [makeMixed(1, 1, 3), makeMixed(1, 1, 4), makeMixed(1, 1, 5)],
    [makeMixed(1, 2, 3), makeMixed(1, 1, 5), makeMixed(1, 1, 2)],
    [makeMixed(1, 1, 4), makeMixed(1, 3, 5), makeMixed(1, 1, 2)],
    [makeMixed(2, 1, 2), makeMixed(1, 1, 5), makeMixed(1, 1, 3)],
    [makeMixed(1, 3, 4), makeMixed(1, 1, 7), makeMixed(1, 1, 2)],
    [makeMixed(1, 1, 2), makeMixed(2, 2, 3), makeMixed(1, 1, 4)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `core-mmm:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Multiply the three mixed numbers: ${f1.display} × ${f2.display} × ${f3.display}. Write your answer in simplest form.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 3,
    },
  };
}

function buildCoreGardenAreaScaling(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { l: makeMixed(2, 1, 4), w: makeMixed(1, 1, 3), part: makeProper(2, 3), crop: 'chillies' },
    { l: makeMixed(2, 2, 5), w: makeMixed(1, 1, 4), part: makeProper(5, 6), crop: 'papaya seedlings' },
    { l: makeMixed(3, 1, 3), w: makeMixed(1, 1, 5), part: makeProper(3, 4), crop: 'taro plants' },
    { l: makeMixed(2, 1, 2), w: makeMixed(1, 3, 5), part: makeProper(3, 4), crop: 'watermelon vines' },
    { l: makeMixed(3, 3, 4), w: makeMixed(1, 1, 5), part: makeProper(2, 3), crop: 'curry leaf bushes' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyMany([c.l.frac, c.w.frac, c.part.frac]);

  return {
    signature: `core-garden:${c.l.display}x${c.w.display}x${c.part.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `A rectangular garden plot in ${island.display} measures ${c.l.display} m by ${c.w.display} m. If ${c.part.display} of the plot is planted with ${c.crop}, find the planted area in m² (in simplest form).`,
      answerLines: 3,
      answer: `${res.mixedText} m²`,
      workingSteps: [
        `Planted area = ${c.l.display} × ${c.w.display} × ${c.part.display} m².`,
        ...buildCrossCancelSteps([c.l, c.w, c.part]),
      ],
      marks: 3,
    },
  };
}

function buildCoreRecipeScaling(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { f1: makeMixed(1, 1, 2), f2: makeProper(2, 3), f3: makeMixed(2, 1, 2), unit: 'kg', item: 'flour' },
    { f1: makeMixed(2, 1, 4), f2: makeProper(4, 9), f3: makeMixed(1, 1, 2), unit: 'litres', item: 'coconut milk' },
    { f1: makeMixed(1, 3, 5), f2: makeProper(5, 8), f3: makeMixed(2, 1, 3), unit: 'kg', item: 'rice' },
    { f1: makeMixed(2, 2, 3), f2: makeProper(3, 4), f3: makeMixed(1, 3, 4), unit: 'litres', item: 'mango juice' },
    { f1: makeMixed(1, 3, 4), f2: makeProper(4, 7), f3: makeMixed(3, 1, 2), unit: 'kg', item: 'dried tuna' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyMany([c.f1.frac, c.f2.frac, c.f3.frac]);

  return {
    signature: `core-recipe:${c.f1.display}x${c.f2.display}x${c.f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `For a community feast, ${student} scales a recipe using ${c.f1.display} × ${c.f2.display} × ${c.f3.display} ${c.unit} of ${c.item}. Find the exact quantity needed in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: buildCrossCancelSteps([c.f1, c.f2, c.f3]),
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (larger mixed numbers, 4 fractions, volume, missing factor)
// ---------------------------------------------------------------------------

function buildChallengeThreeMixedLarge(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeMixed(2, 1, 4), makeMixed(2, 2, 3), makeMixed(1, 1, 6)],
    [makeMixed(3, 1, 3), makeMixed(1, 4, 5), makeMixed(1, 1, 4)],
    [makeMixed(2, 2, 5), makeMixed(1, 7, 8), makeMixed(1, 1, 3)],
    [makeMixed(3, 3, 4), makeMixed(1, 1, 5), makeMixed(1, 2, 3)],
    [makeMixed(2, 5, 6), makeMixed(1, 5, 17), makeMixed(1, 1, 2)],
    [makeMixed(4, 1, 2), makeMixed(1, 1, 9), makeMixed(1, 3, 5)],
    [makeMixed(3, 1, 2), makeMixed(2, 2, 7), makeMixed(1, 3, 8)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `chal-mix3:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Work out ${f1.display} × ${f2.display} × ${f3.display}. Use cross-cancellation and write your answer in simplest form.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 3,
    },
  };
}

function buildChallengeFourFractions(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec, FactorSpec][] = [
    [makeProper(2, 3), makeProper(3, 4), makeImproper(8, 5), makeMixed(1, 1, 4)],
    [makeMixed(1, 1, 2), makeProper(4, 5), makeImproper(10, 9), makeProper(3, 4)],
    [makeProper(3, 5), makeMixed(1, 2, 3), makeProper(5, 6), makeImproper(9, 5)],
    [makeMixed(1, 1, 3), makeMixed(1, 1, 4), makeProper(3, 5), makeProper(4, 7)],
    [makeImproper(7, 4), makeProper(4, 9), makeMixed(2, 1, 4), makeProper(2, 7)],
    [makeProper(5, 6), makeMixed(1, 1, 5), makeMixed(1, 3, 4), makeProper(4, 7)],
  ];
  const [f1, f2, f3, f4] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac, f4.frac]);

  return {
    signature: `chal-4frac:${f1.display}x${f2.display}x${f3.display}x${f4.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Evaluate the 4-fraction product ${f1.display} × ${f2.display} × ${f3.display} × ${f4.display} using cross-cancellation. Write the answer in simplest form.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3, f4]),
      marks: 3,
    },
  };
}

function buildChallengeVolumeCuboid(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const boxes = [
    { l: makeMixed(1, 1, 2), w: makeMixed(1, 1, 3), h: makeProper(3, 4), item: 'fish transport crate' },
    { l: makeMixed(2, 1, 4), w: makeMixed(1, 1, 3), h: makeProper(2, 3), item: 'wooden storage box' },
    { l: makeMixed(1, 3, 5), w: makeMixed(1, 1, 4), h: makeProper(5, 8), item: 'school supply carton' },
    { l: makeMixed(2, 2, 3), w: makeProper(3, 4), h: makeMixed(1, 1, 2), item: 'water tank' },
    { l: makeMixed(1, 3, 4), w: makeMixed(1, 1, 7), h: makeProper(3, 4), item: 'ice chest' },
  ] as const;
  const b = rng.pick(boxes);
  const res = multiplyMany([b.l.frac, b.w.frac, b.h.frac]);

  return {
    signature: `chal-vol:${b.l.display}x${b.w.display}x${b.h.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `A rectangular ${b.item} in ${island.display} has length ${b.l.display} m, width ${b.w.display} m, and height ${b.h.display} m. Find its volume (V = l × w × h) in m³ in simplest form.`,
      answerLines: 3,
      answer: `${res.mixedText} m³`,
      workingSteps: [
        `Volume = ${b.l.display} × ${b.w.display} × ${b.h.display} m³.`,
        ...buildCrossCancelSteps([b.l, b.w, b.h]),
      ],
      marks: 3,
    },
  };
}

function buildChallengeMissingFactor(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { f1: makeProper(2, 3), f2: makeMixed(1, 1, 2), missing: makeProper(3, 4) },
    { f1: makeMixed(1, 1, 4), f2: makeProper(4, 5), missing: makeMixed(1, 1, 2) },
    { f1: makeProper(3, 5), f2: makeImproper(10, 9), missing: makeMixed(1, 1, 2) },
    { f1: makeMixed(2, 1, 2), f2: makeProper(2, 5), missing: makeProper(5, 6) },
    { f1: makeProper(4, 7), f2: makeMixed(1, 3, 4), missing: makeProper(3, 5) },
    { f1: makeImproper(9, 4), f2: makeProper(2, 3), missing: makeProper(4, 9) },
  ] as const;
  const c = rng.pick(cases);
  const prod12 = multiplyFractions(c.f1.frac, c.f2.frac);
  const target = multiplyMany([c.f1.frac, c.f2.frac, c.missing.frac]);
  const ansSimp = simplifyFraction(c.missing.frac.num, c.missing.frac.den);

  return {
    signature: `chal-miss:${c.f1.display}x${c.f2.display}=${target.mixedText}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Find the missing fraction in simplest form: ${c.f1.display} × ${c.f2.display} × ___ = ${target.mixedText}.`,
      answerLines: 3,
      answer: c.missing.display,
      workingSteps: [
        `First multiply the two known fractions: ${c.f1.display} × ${c.f2.display} = ${prod12.mixedText} (${prod12.text}).`,
        `Divide ${target.mixedText} by ${prod12.text}: (${target.num}/${target.den}) × (${prod12.den}/${prod12.num}) = ${ansSimp.text} = ${c.missing.display}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeNestedFractionStory(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { start: makeMixed(2, 2, 5), p1: makeProper(5, 6), p2: makeProper(3, 4), unit: 'kg', item: 'fresh tuna' },
    { start: makeMixed(3, 1, 3), p1: makeProper(3, 5), p2: makeProper(1, 2), unit: 'litres', item: 'kurumba juice' },
    { start: makeMixed(4, 1, 2), p1: makeProper(2, 3), p2: makeProper(5, 6), unit: 'm', item: 'cotton fabric' },
    { start: makeMixed(2, 5, 8), p1: makeProper(4, 7), p2: makeProper(2, 3), unit: 'kg', item: 'basmati rice' },
    { start: makeMixed(3, 3, 5), p1: makeProper(5, 9), p2: makeProper(3, 4), unit: 'litres', item: 'coconut oil' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyMany([c.start.frac, c.p1.frac, c.p2.frac]);

  return {
    signature: `chal-nest:${c.start.display}x${c.p1.display}x${c.p2.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${c.start.display} ${c.unit} of ${c.item}. They set aside ${c.p1.display} of it for a school event, and then use ${c.p2.display} of that portion before noon. How many ${c.unit} were used before noon? Give your answer in simplest form.`,
      answerLines: 3,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `Quantity used = ${c.start.display} × ${c.p1.display} × ${c.p2.display} ${c.unit}.`,
        ...buildCrossCancelSteps([c.start, c.p1, c.p2]),
      ],
      marks: 3,
    },
  };
}

function buildChallengeImproperMixedChain(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly [FactorSpec, FactorSpec, FactorSpec][] = [
    [makeImproper(9, 4), makeMixed(1, 5, 9), makeImproper(10, 7)],
    [makeImproper(12, 5), makeMixed(2, 1, 12), makeProper(4, 5)],
    [makeMixed(2, 2, 3), makeImproper(9, 8), makeImproper(7, 6)],
    [makeImproper(15, 8), makeMixed(1, 3, 5), makeProper(5, 9)],
    [makeMixed(3, 1, 5), makeImproper(5, 8), makeImproper(7, 4)],
  ];
  const [f1, f2, f3] = rng.pick(pool);
  const res = multiplyMany([f1.frac, f2.frac, f3.frac]);

  return {
    signature: `chal-imc:${f1.display}x${f2.display}x${f3.display}`,
    question: {
      id: `naf613-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${f1.display} × ${f2.display} × ${f3.display} using cross-cancellation. Express your answer as a simplified mixed number or whole number.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: buildCrossCancelSteps([f1, f2, f3]),
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportVisualBarProduct,
    buildSupportThreeProperChain,
    buildSupportVisualModelProduct,
    buildSupportProperAndImproper,
    buildSupportProperMixedProper,
    buildSupportRecipeWord,
  ],
  core: [
    buildCoreProperImproperMixed,
    buildCoreTwoMixedOneProper,
    buildCoreTwoImproperOneProper,
    buildCoreThreeMixed,
    buildCoreGardenAreaScaling,
    buildCoreRecipeScaling,
  ],
  challenge: [
    buildChallengeThreeMixedLarge,
    buildChallengeFourFractions,
    buildChallengeVolumeCuboid,
    buildChallengeMissingFactor,
    buildChallengeNestedFractionStory,
    buildChallengeImproperMixedChain,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Multiply the three fractions. Use cross-cancellation where possible and write every answer in its simplest form.',
  core:
    'Convert mixed numbers to improper fractions, cross-cancel common factors, and write each product in its simplest form.',
  challenge:
    'Use cross-cancellation to multiply three or four fractions and mixed numbers in multi-step scaling, area, and volume problems.',
};

export const naf613Generator: GeneratorModule = {
  outcomeCode: 'NAF613',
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
        'Why does cross-cancelling before multiplying give the exact same answer as simplifying at the end?',
        'Why must you convert mixed numbers to improper fractions before multiplying three fractions together?',
        'When you multiply three proper fractions, is the product smaller or larger than each starting fraction? Explain why.',
      ],
    };
  },
};
