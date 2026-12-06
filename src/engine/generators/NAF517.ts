import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  compareFractions,
  gcd,
  simplifyFraction,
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
 * NAF517 (Grade 5 — Fractions and decimals (F), NIE p. 48):
 * "Identify the relationship between mixed numbers and improper fractions
 * and use models and number lines to represent fractions."
 *
 * Covers:
 * - Multi-whole fraction-bar diagrams (shaded > denominator)
 * - Number lines using exact integer tick coordinates 0..N paired with tickLabels
 * - Converting improper fractions <-> mixed numbers (simplified to lowest terms)
 * - Maldivian daily-life measurement examples (e.g., 2 1/2 litres, 1 3/4 kg)
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function buildFractionTickLabels(
  maxTicks: number,
  den: number,
  style: 'mixed' | 'improper',
): Record<string, string> {
  const labels: Record<string, string> = {};
  for (let i = 0; i <= maxTicks; i++) {
    if (i === 0) {
      labels['0'] = '0';
    } else if (i % den === 0) {
      labels[String(i)] = String(i / den);
    } else if (style === 'improper') {
      labels[String(i)] = `${i}/${den}`;
    } else {
      const whole = Math.floor(i / den);
      const rem = i % den;
      labels[String(i)] = whole === 0 ? `${rem}/${den}` : `${whole} ${rem}/${den}`;
    }
  }
  return labels;
}

function unitWord(den: number): string {
  const map: Record<number, string> = {
    2: 'half',
    3: 'third',
    4: 'quarter',
    5: 'fifth',
    6: 'sixth',
    8: 'eighth',
    10: 'tenth',
    12: 'twelfth',
  };
  return map[den] ?? `1/${den}`;
}

function unitWordPlural(den: number): string {
  const map: Record<number, string> = {
    2: 'halves',
    3: 'thirds',
    4: 'quarters',
    5: 'fifths',
    6: 'sixths',
    8: 'eighths',
    10: 'tenths',
    12: 'twelfths',
  };
  return map[den] ?? `${den}ths`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (denominators 2, 3, 4)
// ---------------------------------------------------------------------------

function buildSupportBarBothForms(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 2, num: 3 },
    { den: 2, num: 5 },
    { den: 3, num: 4 },
    { den: 3, num: 5 },
    { den: 3, num: 7 },
    { den: 3, num: 8 },
    { den: 4, num: 5 },
    { den: 4, num: 7 },
    { den: 4, num: 9 },
    { den: 4, num: 11 },
  ] as const;
  const { den, num } = rng.pick(pool);
  const mixed = toMixedNumber(num, den);
  const whole = Math.floor(num / den);
  const rem = num % den;

  return {
    signature: `sup-bar:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Look at the shaded fraction bars below. Each whole bar is divided into ${den} equal parts. Write the total shaded amount as an improper fraction and as a mixed number.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: den,
            shaded: num,
            label: mixed.text,
            hideLabel: true,
          },
        ],
        alt: `Fraction bars divided into ${unitWordPlural(den)} with ${num} parts shaded out of ${Math.ceil(num / den)} whole bars.`,
      },
      answerLines: 2,
      answer: `${num}/${den} and ${mixed.text}`,
      workingSteps: [
        `Count all shaded ${unitWordPlural(den)}: ${num} parts shaded, so the improper fraction is ${num}/${den}.`,
        `Group into whole bars (${den}/${den} = 1): ${whole} full ${whole === 1 ? 'bar' : 'bars'} and ${rem}/${den} left over = ${mixed.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportNumberLineRead(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 2, num: 3, maxWholes: 3 },
    { den: 2, num: 5, maxWholes: 3 },
    { den: 3, num: 4, maxWholes: 2 },
    { den: 3, num: 5, maxWholes: 2 },
    { den: 3, num: 7, maxWholes: 3 },
    { den: 3, num: 8, maxWholes: 3 },
    { den: 4, num: 5, maxWholes: 2 },
    { den: 4, num: 7, maxWholes: 2 },
  ] as const;
  const { den, num, maxWholes } = rng.pick(pool);
  const maxTicks = maxWholes * den;
  const mixed = toMixedNumber(num, den);
  const tickLabels = buildFractionTickLabels(maxTicks, den, 'mixed');

  return {
    signature: `sup-nl:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Each whole on the number line below is split into ${den} equal ${unitWordPlural(den)}. Write the fraction marked by ? as a mixed number and as an improper fraction.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: maxTicks,
        step: 1,
        tickLabels,
        markers: [{ value: num, label: '?', hidden: true }],
        alt: `Number line from 0 to ${maxWholes} marked in ${unitWordPlural(den)} with a hidden marker at ${mixed.text}.`,
      },
      answerLines: 2,
      answer: `${mixed.text} and ${num}/${den}`,
      workingSteps: [
        `Count ${num} equal steps of 1/${den} from 0 to reach ${num}/${den}.`,
        `${num} ÷ ${den} = ${mixed.whole} remainder ${mixed.num}, so ${num}/${den} = ${mixed.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportImproperToMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 5, den: 2 },
    { num: 7, den: 2 },
    { num: 9, den: 2 },
    { num: 5, den: 3 },
    { num: 7, den: 3 },
    { num: 8, den: 3 },
    { num: 10, den: 3 },
    { num: 5, den: 4 },
    { num: 7, den: 4 },
    { num: 9, den: 4 },
    { num: 11, den: 4 },
  ] as const;
  const { num, den } = rng.pick(pool);
  const mixed = toMixedNumber(num, den);

  return {
    signature: `sup-imp2mix:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Convert the improper fraction ${num}/${den} into a mixed number.`,
      answerLines: 1,
      answer: mixed.text,
      workingSteps: [
        `Divide the numerator by the denominator: ${num} ÷ ${den} = ${mixed.whole} remainder ${mixed.num}.`,
        `Write the whole number with the remainder over ${den}: ${mixed.text}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMixedToImproper(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { whole: 1, rem: 1, den: 2 },
    { whole: 2, rem: 1, den: 2 },
    { whole: 3, rem: 1, den: 2 },
    { whole: 1, rem: 2, den: 3 },
    { whole: 2, rem: 1, den: 3 },
    { whole: 2, rem: 2, den: 3 },
    { whole: 3, rem: 1, den: 3 },
    { whole: 1, rem: 3, den: 4 },
    { whole: 2, rem: 1, den: 4 },
    { whole: 2, rem: 3, den: 4 },
    { whole: 3, rem: 1, den: 4 },
  ] as const;
  const { whole, rem, den } = rng.pick(pool);
  const num = whole * den + rem;

  return {
    signature: `sup-mix2imp:${whole}_${rem}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Convert the mixed number ${whole} ${rem}/${den} into an improper fraction.`,
      answerLines: 1,
      answer: `${num}/${den}`,
      workingSteps: [
        `Multiply the whole number by the denominator and add the numerator: (${whole} × ${den}) + ${rem} = ${num}.`,
        `Keep the same denominator: ${num}/${den}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDailyLife(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const scenarios = [
    { whole: 2, rem: 1, den: 2, unit: 'litres', item: 'kurumba juice' },
    { whole: 1, rem: 3, den: 4, unit: 'kg', item: 'fresh tuna' },
    { whole: 2, rem: 1, den: 4, unit: 'kg', item: 'flour for roshi' },
    { whole: 1, rem: 2, den: 3, unit: 'litres', item: 'mango juice' },
    { whole: 3, rem: 1, den: 2, unit: 'litres', item: 'drinking water' },
    { whole: 2, rem: 3, den: 4, unit: 'kg', item: 'bananas from the island market' },
  ] as const;
  const sc = rng.pick(scenarios);
  const num = sc.whole * sc.den + sc.rem;

  return {
    signature: `sup-life:${sc.whole}_${sc.rem}/${sc.den}:${sc.unit}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `${student} buys ${sc.whole} ${sc.rem}/${sc.den} ${sc.unit} of ${sc.item}. Write this daily-life measurement as an improper fraction (in ${unitWordPlural(sc.den)} of a ${sc.unit === 'litres' ? 'litre' : 'kg'}).`,
      visual: {
        type: 'fraction-model',
        style: 'pizza',
        denominator: sc.den,
        shaded: num,
        label: `${sc.whole} ${sc.rem}/${sc.den}`,
        alt: `Multi-whole pizza fraction model showing ${sc.whole} full wholes and ${sc.rem}/${sc.den} shaded (${num}/${sc.den}).`,
      },
      answerLines: 2,
      answer: `${num}/${sc.den} ${sc.unit}`,
      workingSteps: [
        `Each 1 ${sc.unit === 'litres' ? 'litre' : 'kg'} equals ${sc.den}/${sc.den}.`,
        `${sc.whole} × ${sc.den} + ${sc.rem} = ${num}, so ${sc.whole} ${sc.rem}/${sc.den} ${sc.unit} = ${num}/${sc.den} ${sc.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportBarFromMixed(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { whole: 1, rem: 1, den: 3 },
    { whole: 2, rem: 1, den: 3 },
    { whole: 1, rem: 3, den: 4 },
    { whole: 2, rem: 1, den: 4 },
    { whole: 2, rem: 1, den: 2 },
    { whole: 3, rem: 1, den: 2 },
  ] as const;
  const { whole, rem, den } = rng.pick(pool);
  const num = whole * den + rem;

  return {
    signature: `sup-bar-count:${whole}_${rem}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `The ${fractionModelStyleFor(den, qNum) === 'pizza' ? 'pizza' : 'pie'} diagram below models the mixed number ${whole} ${rem}/${den}. How many ${unitWord(den)}-sized parts are shaded in total? Write your answer as an improper fraction.`,
      visual: {
        type: 'fraction-model',
        style: fractionModelStyleFor(den, qNum) === 'pizza' ? 'pizza' : 'pie',
        denominator: den,
        shaded: num,
        label: `${whole} ${rem}/${den}`,
        alt: `Fraction model showing ${whole} ${rem}/${den} shaded in ${unitWordPlural(den)}.`,
      },
      answerLines: 1,
      answer: `${num}/${den}`,
      workingSteps: [
        `${whole} full ${whole === 1 ? 'bar gives' : 'bars give'} ${whole} × ${den} = ${whole * den} parts.`,
        `Add the extra ${rem} ${rem === 1 ? 'part' : 'parts'}: ${whole * den} + ${rem} = ${num} parts = ${num}/${den}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (denominators 3..12)
// ---------------------------------------------------------------------------

function buildCoreImproperToMixed(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([5, 6, 7, 8, 9, 10, 12] as const);
  const whole = rng.int(1, 4);
  const coprimeRems: number[] = [];
  for (let r = 1; r < den; r++) {
    if (gcd(r, den) === 1) coprimeRems.push(r);
  }
  const rem = rng.pick(coprimeRems);
  const num = whole * den + rem;
  const mixed = toMixedNumber(num, den);

  return {
    signature: `core-imp2mix:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Convert the improper fraction ${num}/${den} into a mixed number.`,
      answerLines: 1,
      answer: mixed.text,
      workingSteps: [
        `Divide: ${num} ÷ ${den} = ${whole} with remainder ${rem}.`,
        `Mixed number: ${mixed.text}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreMixedToImproper(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([5, 6, 7, 8, 9, 10, 12] as const);
  const whole = rng.int(2, 5);
  const coprimeRems: number[] = [];
  for (let r = 1; r < den; r++) {
    if (gcd(r, den) === 1) coprimeRems.push(r);
  }
  const rem = rng.pick(coprimeRems);
  const num = whole * den + rem;

  return {
    signature: `core-mix2imp:${whole}_${rem}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Convert the mixed number ${whole} ${rem}/${den} into an improper fraction.`,
      answerLines: 1,
      answer: `${num}/${den}`,
      workingSteps: [
        `Multiply whole by denominator and add numerator: (${whole} × ${den}) + ${rem} = ${num}.`,
        `Improper fraction: ${num}/${den}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 5, num: 7, maxWholes: 2 },
    { den: 5, num: 8, maxWholes: 2 },
    { den: 5, num: 9, maxWholes: 2 },
    { den: 4, num: 7, maxWholes: 2 },
    { den: 4, num: 9, maxWholes: 3 },
    { den: 4, num: 11, maxWholes: 3 },
    { den: 6, num: 7, maxWholes: 2 },
    { den: 6, num: 11, maxWholes: 2 },
    { den: 3, num: 7, maxWholes: 3 },
    { den: 3, num: 8, maxWholes: 3 },
  ] as const;
  const { den, num, maxWholes } = rng.pick(pool);
  const maxTicks = maxWholes * den;
  const mixed = toMixedNumber(num, den);
  const tickLabels = buildFractionTickLabels(maxTicks, den, 'improper');

  return {
    signature: `core-nl:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `The number line below is marked in ${unitWordPlural(den)} from 0 to ${maxWholes}. Write the position marked ? as an improper fraction and as a mixed number.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: maxTicks,
        step: 1,
        tickLabels,
        markers: [{ value: num, label: '?', hidden: true }],
        alt: `Number line from 0 to ${maxWholes} divided into ${unitWordPlural(den)} with hidden marker at ${num}/${den}.`,
      },
      answerLines: 2,
      answer: `${num}/${den} and ${mixed.text}`,
      workingSteps: [
        `Each step represents 1/${den}. Counting ${num} steps from 0 gives ${num}/${den}.`,
        `Convert to a mixed number: ${num} ÷ ${den} = ${mixed.whole} remainder ${mixed.num}, giving ${mixed.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreBarModel(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 5, num: 7 },
    { den: 5, num: 9 },
    { den: 5, num: 12 },
    { den: 6, num: 7 },
    { den: 6, num: 11 },
    { den: 6, num: 13 },
    { den: 8, num: 11 },
    { den: 8, num: 13 },
    { den: 8, num: 15 },
  ] as const;
  const { den, num } = rng.pick(pool);
  const mixed = toMixedNumber(num, den);

  return {
    signature: `core-bar:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Each whole bar below is split into ${den} equal parts. Express the shaded region as an improper fraction and as a mixed number.`,
      visual: {
        type: 'fraction-bar',
        bars: [{ denominator: den, shaded: num, label: mixed.text, hideLabel: true }],
        alt: `Multi-whole fraction bar split into ${den} parts per whole with ${num} parts shaded.`,
      },
      answerLines: 2,
      answer: `${num}/${den} and ${mixed.text}`,
      workingSteps: [
        `Total shaded parts: ${num} out of ${den} per whole = ${num}/${den}.`,
        `${mixed.whole} full ${mixed.whole === 1 ? 'whole' : 'wholes'} plus ${mixed.num}/${den} = ${mixed.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDailyLife(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { num: 13, den: 4, unit: 'litres', item: 'water for a sports day' },
    { num: 17, den: 5, unit: 'kg', item: 'skipjack tuna at the fish market' },
    { num: 19, den: 6, unit: 'metres', item: 'ribbon for Independence Day bunting' },
    { num: 23, den: 8, unit: 'kg', item: 'rice for a family feast' },
    { num: 17, den: 4, unit: 'litres', item: 'mango juice for a class picnic' },
    { num: 29, den: 10, unit: 'metres', item: 'cotton cloth for uniforms' },
    { num: 25, den: 8, unit: 'litres', item: 'coconut oil' },
  ] as const;
  const c = rng.pick(cases);
  const mixed = toMixedNumber(c.num, c.den);

  return {
    signature: `core-life:${c.num}/${c.den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} measures ${c.num}/${c.den} ${c.unit} of ${c.item}. Write this quantity as a mixed number.`,
      answerLines: 2,
      answer: `${mixed.text} ${c.unit}`,
      workingSteps: [
        `Divide ${c.num} by ${c.den}: ${c.num} ÷ ${c.den} = ${mixed.whole} remainder ${mixed.num}.`,
        `So ${c.num}/${c.den} ${c.unit} = ${mixed.text} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMissingPart(qNum: number, rng: Rng): BuiltQuestion {
  const den = rng.pick([4, 5, 6, 7, 8, 9, 10, 12] as const);
  const whole = rng.int(2, 5);
  const coprimeRems: number[] = [];
  for (let r = 1; r < den; r++) {
    if (gcd(r, den) === 1) coprimeRems.push(r);
  }
  const rem = rng.pick(coprimeRems);
  const num = whole * den + rem;

  return {
    signature: `core-miss:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Find the missing numerator to make the statement true: ___/${den} = ${whole} ${rem}/${den}.`,
      answerLines: 1,
      answer: String(num),
      workingSteps: [
        `Convert ${whole} ${rem}/${den} to an improper fraction: (${whole} × ${den}) + ${rem} = ${num}.`,
        `Therefore the missing numerator is ${num}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeSimplifyConvert(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 18, den: 8 }, // 9/4 = 2 1/4
    { num: 22, den: 8 }, // 11/4 = 2 3/4
    { num: 26, den: 8 }, // 13/4 = 3 1/4
    { num: 20, den: 6 }, // 10/3 = 3 1/3
    { num: 28, den: 6 }, // 14/3 = 4 2/3
    { num: 30, den: 12 }, // 5/2 = 2 1/2
    { num: 42, den: 12 }, // 7/2 = 3 1/2
    { num: 26, den: 10 }, // 13/5 = 2 3/5
    { num: 34, den: 10 }, // 17/5 = 3 2/5
    { num: 21, den: 9 }, // 7/3 = 2 1/3
    { num: 33, den: 9 }, // 11/3 = 3 2/3
    { num: 32, den: 12 }, // 8/3 = 2 2/3
  ] as const;
  const { num, den } = rng.pick(pool);
  const simp = simplifyFraction(num, den);
  const mixed = toMixedNumber(num, den);
  const d = gcd(num, den);

  return {
    signature: `chal-simp:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Convert ${num}/${den} into a mixed number and simplify the fractional part to lowest terms.`,
      answerLines: 2,
      answer: mixed.text,
      workingSteps: [
        `Simplify first by dividing numerator and denominator by ${d}: ${num}/${den} = ${simp.text}.`,
        `Convert ${simp.text} to a mixed number: ${simp.num} ÷ ${simp.den} = ${mixed.whole} remainder ${mixed.num} → ${mixed.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCompareMeasurement(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const pairs = [
    { impNum: 17, impDen: 6, mixW: 2, mixN: 5, mixD: 6, unit: 'litres', item: 'juice' },
    { impNum: 23, impDen: 8, mixW: 2, mixN: 3, mixD: 4, unit: 'kg', item: 'tuna' },
    { impNum: 19, impDen: 6, mixW: 3, mixN: 1, mixD: 3, unit: 'metres', item: 'rope' },
    { impNum: 27, impDen: 8, mixW: 3, mixN: 1, mixD: 2, unit: 'litres', item: 'water' },
    { impNum: 19, impDen: 5, mixW: 3, mixN: 7, mixD: 10, unit: 'kg', item: 'flour' },
    { impNum: 29, impDen: 12, mixW: 2, mixN: 1, mixD: 2, unit: 'litres', item: 'milk' },
    { impNum: 15, impDen: 4, mixW: 3, mixN: 3, mixD: 4, unit: 'kg', item: 'bananas' },
  ] as const;
  const p = rng.pick(pairs);
  const mixAsImpNum = p.mixW * p.mixD + p.mixN;
  const cmp = compareFractions(
    { num: p.impNum, den: p.impDen },
    { num: mixAsImpNum, den: p.mixD },
  );
  const impMixed = toMixedNumber(p.impNum, p.impDen);
  const symbol = cmp === 0 ? '=' : cmp > 0 ? '>' : '<';
  const verdict =
    cmp === 0
      ? `Equal (${p.impNum}/${p.impDen} = ${p.mixW} ${p.mixN}/${p.mixD})`
      : cmp > 0
        ? `${studentA} (${p.impNum}/${p.impDen} > ${p.mixW} ${p.mixN}/${p.mixD})`
        : `${studentB} (${p.mixW} ${p.mixN}/${p.mixD} > ${p.impNum}/${p.impDen})`;

  return {
    signature: `chal-cmp:${p.impNum}/${p.impDen}-vs-${p.mixW}_${p.mixN}/${p.mixD}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `${studentA} has ${p.impNum}/${p.impDen} ${p.unit} of ${p.item}, while ${studentB} has ${p.mixW} ${p.mixN}/${p.mixD} ${p.unit}. Who has more (or do they have the same amount)? Show your conversion.`,
      answerLines: 2,
      answer: verdict,
      workingSteps: [
        `Convert ${p.impNum}/${p.impDen} to a mixed number: ${impMixed.text}.`,
        `Compare ${impMixed.text} and ${p.mixW} ${p.mixN}/${p.mixD}: ${p.impNum}/${p.impDen} ${symbol} ${p.mixW} ${p.mixN}/${p.mixD}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePackagingWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { num: 19, den: 4, unit: 'litre', container: '1-litre bottles', item: 'mango juice' },
    { num: 23, den: 5, unit: 'kg', container: '1-kg bags', item: 'dried fish' },
    { num: 29, den: 6, unit: 'metre', container: '1-metre strips', item: 'bunting cloth' },
    { num: 31, den: 8, unit: 'litre', container: '1-litre jugs', item: 'kurumba water' },
    { num: 25, den: 4, unit: 'kg', container: '1-kg packs', item: 'spices' },
    { num: 35, den: 8, unit: 'litre', container: '1-litre bottles', item: 'coconut oil' },
  ] as const;
  const c = rng.pick(cases);
  const mixed = toMixedNumber(c.num, c.den);
  const neededToFill = mixed.den - mixed.num;

  return {
    signature: `chal-pack:${c.num}/${c.den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `A shop in ${island.display} has ${c.num}/${c.den} ${c.unit}s of ${c.item} to pour into ${c.container}. How many full containers can be filled, and what fraction of the next container is filled?`,
      answerLines: 2,
      answer: `${mixed.whole} full containers and ${mixed.num}/${mixed.den} of the next`,
      workingSteps: [
        `Convert ${c.num}/${c.den} to a mixed number: ${c.num} ÷ ${c.den} = ${mixed.whole} remainder ${mixed.num} → ${mixed.text}.`,
        `This fills ${mixed.whole} full containers with ${mixed.num}/${mixed.den} in the next (${neededToFill}/${mixed.den} more would fill another whole).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeBarNextWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 4, num: 9 },
    { den: 4, num: 11 },
    { den: 5, num: 11 },
    { den: 5, num: 13 },
    { den: 6, num: 13 },
    { den: 6, num: 17 },
    { den: 8, num: 19 },
    { den: 8, num: 21 },
  ] as const;
  const { den, num } = rng.pick(pool);
  const mixed = toMixedNumber(num, den);
  const nextWhole = mixed.whole + 1;
  const missing = simplifyFraction(nextWhole * den - num, den);

  return {
    signature: `chal-bar-next:${num}/${den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Write the shaded amount below as a mixed number and as an improper fraction. Then state what fraction is needed to reach ${nextWhole} whole bars.`,
      visual: {
        type: 'fraction-bar',
        bars: [{ denominator: den, shaded: num, label: mixed.text, hideLabel: true }],
        alt: `Multi-whole fraction bar split into ${den} parts per whole with ${num} parts shaded.`,
      },
      answerLines: 2,
      answer: `${mixed.text} (${num}/${den}); needs ${missing.text}`,
      workingSteps: [
        `Shaded amount: ${num}/${den} = ${mixed.text}.`,
        `Unshaded part of the last bar: ${nextWhole} − ${mixed.text} = ${missing.text}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeNumberLineTwoMarkers(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 4, a: 5, b: 11, maxWholes: 3 },
    { den: 4, a: 7, b: 9, maxWholes: 3 },
    { den: 3, a: 4, b: 8, maxWholes: 3 },
    { den: 3, a: 5, b: 7, maxWholes: 3 },
    { den: 5, a: 6, b: 9, maxWholes: 2 },
    { den: 5, a: 7, b: 8, maxWholes: 2 },
    { den: 6, a: 7, b: 11, maxWholes: 2 },
  ] as const;
  const { den, a, b, maxWholes } = rng.pick(pool);
  const maxTicks = maxWholes * den;
  const mixedA = toMixedNumber(a, den);
  const mixedB = toMixedNumber(b, den);
  const tickLabels = buildFractionTickLabels(maxTicks, den, 'mixed');

  return {
    signature: `chal-nl2:${den}:${a}-${b}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `On the number line below (split into ${unitWordPlural(den)}), write the mixed number for A and the improper fraction for B.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: maxTicks,
        step: 1,
        tickLabels,
        markers: [
          { value: a, label: 'A', hidden: true },
          { value: b, label: 'B', hidden: true },
        ],
        alt: `Number line from 0 to ${maxWholes} marked in ${unitWordPlural(den)} with hidden markers A and B.`,
      },
      answerLines: 2,
      answer: `A = ${mixedA.text}, B = ${b}/${den}`,
      workingSteps: [
        `Point A is at ${a} steps of 1/${den}: ${a}/${den} = ${mixedA.text}.`,
        `Point B is at ${b} steps of 1/${den}: ${b}/${den} (or ${mixedB.text}).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeFindBetween(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { whole: 2, lo: 1, hi: 3, den: 4, midNum: 10, midDen: 4, simpMid: '5/2' },
    { whole: 1, lo: 1, hi: 2, den: 3, midNum: 9, midDen: 6, simpMid: '3/2' },
    { whole: 2, lo: 1, hi: 2, den: 3, midNum: 15, midDen: 6, simpMid: '5/2' },
    { whole: 3, lo: 1, hi: 3, den: 4, midNum: 14, midDen: 4, simpMid: '7/2' },
    { whole: 2, lo: 2, hi: 4, den: 5, midNum: 13, midDen: 5, simpMid: '13/5' },
    { whole: 1, lo: 3, hi: 5, den: 6, midNum: 10, midDen: 6, simpMid: '5/3' },
  ] as const;
  const c = rng.pick(pool);
  const targetDen = c.midDen;
  const loImp = (c.whole * c.den + c.lo) * (targetDen / c.den);
  const hiImp = (c.whole * c.den + c.hi) * (targetDen / c.den);

  return {
    signature: `chal-between:${c.whole}:${c.lo}-${c.hi}/${c.den}`,
    question: {
      id: `naf517-q${qNum}`,
      number: qNum,
      prompt: `Find the improper fraction with denominator ${targetDen} that lies exactly halfway between ${c.whole} ${c.lo}/${c.den} and ${c.whole} ${c.hi}/${c.den}.`,
      answerLines: 2,
      answer: `${c.midNum}/${targetDen}${c.simpMid !== `${c.midNum}/${targetDen}` ? ` (simplifies to ${c.simpMid})` : ''}`,
      workingSteps: [
        `Convert both mixed numbers to denominator ${targetDen}: ${loImp}/${targetDen} and ${hiImp}/${targetDen}.`,
        `Halfway between ${loImp} and ${hiImp} is ${c.midNum}, giving ${c.midNum}/${targetDen}.`,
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
    buildSupportBarBothForms,
    buildSupportNumberLineRead,
    buildSupportImproperToMixed,
    buildSupportMixedToImproper,
    buildSupportDailyLife,
    buildSupportBarFromMixed,
  ],
  core: [
    buildCoreImproperToMixed,
    buildCoreMixedToImproper,
    buildCoreNumberLine,
    buildCoreBarModel,
    buildCoreDailyLife,
    buildCoreMissingPart,
  ],
  challenge: [
    buildChallengeSimplifyConvert,
    buildChallengeCompareMeasurement,
    buildChallengePackagingWordProblem,
    buildChallengeBarNextWhole,
    buildChallengeNumberLineTwoMarkers,
    buildChallengeFindBetween,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the fraction bars and number lines to write fractions greater than 1 as both improper fractions and mixed numbers.',
  core:
    'Convert between improper fractions and mixed numbers accurately, and locate them on number lines and in daily-life measurements.',
  challenge:
    'Simplify and convert improper fractions and mixed numbers, compare measurements, and solve multi-step reasoning problems.',
};

export const naf517Generator: GeneratorModule = {
  outcomeCode: 'NAF517',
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
        'How does a fraction bar model help you see why 7/4 and 1 3/4 represent the exact same amount?',
        'Explain in your own words how division with remainders converts an improper fraction into a mixed number.',
        'Give two examples of mixed numbers you might see at a Maldivian market or kitchen (such as litres or kilograms).',
      ],
    };
  },
};
