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
 * NAF520 (Grade 5 — Fractions and decimals (F), NIE p. 50):
 * "Solve problems involving multiplication of fractions (2 proper fractions,
 * 2 improper fractions, proper and improper fraction, mixed number and whole number)."
 *
 * Covers:
 * - All 4 NIE multiplication cases:
 *   1. Proper × proper
 *   2. Improper × improper
 *   3. Proper × improper
 *   4. Mixed number × whole number
 * - Repeated jumps on number-line (e.g., 5 × 1/3 = 1 2/3) and multi-whole fraction-bar models
 * - Dividing a unit or proper fraction by a whole number (e.g., 1/2 ÷ 8 = 1/16, indicator b)
 * - Cross-cancellation before multiplying (indicator c)
 * - Every fraction answer simplified to lowest terms (gcd === 1)
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmtFrac(f: Fraction): string {
  return `${f.num}/${f.den}`;
}

function buildFractionTickLabels(maxTicks: number, den: number): Record<string, string> {
  const labels: Record<string, string> = {};
  for (let i = 0; i <= maxTicks; i++) {
    if (i === 0) {
      labels['0'] = '0';
    } else if (i % den === 0) {
      labels[String(i)] = String(i / den);
    } else {
      const whole = Math.floor(i / den);
      const rem = i % den;
      labels[String(i)] = whole === 0 ? `${rem}/${den}` : `${whole} ${rem}/${den}`;
    }
  }
  return labels;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportNumberLineRepeatedJumps(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { whole: 5, num: 1, den: 3, maxWholes: 2 }, // 5 × 1/3 = 1 2/3
    { whole: 4, num: 1, den: 3, maxWholes: 2 }, // 4 × 1/3 = 1 1/3
    { whole: 5, num: 1, den: 4, maxWholes: 2 }, // 5 × 1/4 = 1 1/4
    { whole: 7, num: 1, den: 4, maxWholes: 2 }, // 7 × 1/4 = 1 3/4
    { whole: 3, num: 1, den: 2, maxWholes: 2 }, // 3 × 1/2 = 1 1/2
    { whole: 5, num: 1, den: 2, maxWholes: 3 }, // 5 × 1/2 = 2 1/2
    { whole: 4, num: 2, den: 5, maxWholes: 2 }, // 4 × 2/5 = 1 3/5
  ] as const;
  const p = rng.pick(pool);
  const res = multiplyFractions({ num: p.whole, den: 1 }, { num: p.num, den: p.den });
  const maxTicks = p.maxWholes * p.den;
  const jumps = Array.from({ length: p.whole }, (_, idx) => ({
    from: idx * p.num,
    to: (idx + 1) * p.num,
    label: `+${p.num}/${p.den}`,
  }));
  const landing = p.whole * p.num;

  return {
    signature: `sup-nl-jump:${p.whole}x${p.num}/${p.den}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Use the repeated jumps on the number line to find ${p.whole} × ${p.num}/${p.den}. Write your answer in simplest form.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: maxTicks,
        step: 1,
        tickLabels: buildFractionTickLabels(maxTicks, p.den),
        jumps,
        markers: [{ value: landing, label: '?', hidden: true }],
        alt: `Number line showing ${p.whole} repeated jumps of ${p.num}/${p.den} landing at a hidden value.`,
      },
      answerLines: 1,
      answer: res.mixedText,
      workingSteps: [
        `Repeated addition: ${p.whole} jumps of ${p.num}/${p.den} = ${landing}/${p.den}.`,
        `Convert to simplest form: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportFractionBarWholeMult(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { whole: 3, num: 2, den: 5 },
    { whole: 4, num: 2, den: 5 },
    { whole: 3, num: 3, den: 4 },
    { whole: 5, num: 2, den: 3 },
    { whole: 4, num: 3, den: 5 },
    { whole: 5, num: 3, den: 4 },
    { whole: 3, num: 5, den: 6 },
  ] as const;
  const p = rng.pick(pool);
  const totalShaded = p.whole * p.num;
  const res = multiplyFractions({ num: p.whole, den: 1 }, { num: p.num, den: p.den });

  return {
    signature: `sup-bar-mul:${p.whole}x${p.num}/${p.den}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `The fraction bars below model ${p.whole} × ${p.num}/${p.den}. Find the product and write your answer in simplest form.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: p.den,
            shaded: totalShaded,
            label: res.mixedText,
            hideLabel: true,
          },
        ],
        alt: `Multi-whole fraction bar showing ${totalShaded} shaded parts in ${p.den}ths.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Multiply the whole number by the numerator: ${p.whole} × ${p.num} = ${totalShaded}, keeping denominator ${p.den} → ${totalShaded}/${p.den}.`,
        `Write in simplest mixed form: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportProperByProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 1, den: 2 }, b: { num: 3, den: 4 } },
    { a: { num: 1, den: 3 }, b: { num: 2, den: 5 } },
    { a: { num: 2, den: 3 }, b: { num: 1, den: 4 } },
    { a: { num: 3, den: 5 }, b: { num: 1, den: 2 } },
    { a: { num: 2, den: 5 }, b: { num: 3, den: 4 } },
    { a: { num: 3, den: 4 }, b: { num: 2, den: 3 } },
    { a: { num: 1, den: 2 }, b: { num: 4, den: 5 } },
    { a: { num: 2, den: 3 }, b: { num: 3, den: 5 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const rawNum = a.num * b.num;
  const rawDen = a.den * b.den;

  return {
    signature: `sup-pp:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Multiply the two proper fractions and simplify your answer: ${fmtFrac(a)} × ${fmtFrac(b)}`,
      answerLines: 1,
      answer: res.mixedText,
      workingSteps: [
        `Multiply numerators and denominators: (${a.num} × ${b.num}) / (${a.den} × ${b.den}) = ${rawNum}/${rawDen}.`,
        res.text !== `${rawNum}/${rawDen}`
          ? `Simplify to lowest terms: ${res.mixedText}.`
          : `Already in lowest terms: ${res.mixedText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDivideUnitFraction(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 1, den: 2, whole: 8 }, // NIE exact example: 1/2 ÷ 8 = 1/16
    { num: 1, den: 2, whole: 4 },
    { num: 1, den: 3, whole: 4 },
    { num: 1, den: 3, whole: 5 },
    { num: 1, den: 4, whole: 3 },
    { num: 1, den: 5, whole: 2 },
    { num: 1, den: 2, whole: 6 },
    { num: 1, den: 4, whole: 5 },
  ] as const;
  const p = rng.pick(pool);
  const res = multiplyFractions({ num: p.num, den: p.den }, { num: 1, den: p.whole });

  return {
    signature: `sup-div:${p.num}/${p.den}div${p.whole}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Divide the fraction by the whole number and write your answer in simplest form: ${p.num}/${p.den} ÷ ${p.whole}`,
      visual: {
        type: 'fraction-bar',
        bars: [{ denominator: p.den, shaded: p.num, label: `${p.num}/${p.den}` }],
        alt: `Fraction bar showing ${p.num}/${p.den} to be shared equally into ${p.whole} parts.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Dividing by ${p.whole} is the same as multiplying by 1/${p.whole}: ${p.num}/${p.den} × 1/${p.whole}.`,
        `Multiply: ${p.num}/(${p.den} × ${p.whole}) = ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMixedByWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { w: 1, num: 1, den: 2, mult: 3 },
    { w: 2, num: 1, den: 4, mult: 2 },
    { w: 1, num: 1, den: 3, mult: 3 },
    { w: 2, num: 1, den: 2, mult: 3 },
    { w: 1, num: 3, den: 4, mult: 2 },
    { w: 1, num: 2, den: 5, mult: 3 },
    { w: 2, num: 1, den: 3, mult: 2 },
  ] as const;
  const p = rng.pick(pool);
  const impNum = p.w * p.den + p.num;
  const res = multiplyFractions({ num: impNum, den: p.den }, { num: p.mult, den: 1 });

  return {
    signature: `sup-mw:${p.w}_${p.num}/${p.den}x${p.mult}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Multiply the mixed number by the whole number and write your answer in simplest form: ${p.w} ${p.num}/${p.den} × ${p.mult}`,
      visual: {
        type: 'fraction-model',
        style: 'pizza',
        denominator: p.den,
        shaded: impNum,
        label: `${p.w} ${p.num}/${p.den}`,
        alt: `Pizza fraction model showing ${p.w} ${p.num}/${p.den} (${impNum}/${p.den}) before multiplying by ${p.mult}.`,
      },
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Convert ${p.w} ${p.num}/${p.den} to an improper fraction: ${impNum}/${p.den}.`,
        `Multiply by ${p.mult}: (${impNum} × ${p.mult})/${p.den} = ${impNum * p.mult}/${p.den} = ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportWordRecipe(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { batches: 4, num: 2, den: 3, unit: 'cups', item: 'grated coconut for a Maldivian sweet recipe' },
    { batches: 5, num: 3, den: 4, unit: 'metres', item: 'ribbon for class badges' },
    { batches: 3, num: 3, den: 5, unit: 'litres', item: 'kurumba juice' },
    { batches: 6, num: 1, den: 4, unit: 'kg', item: 'flour for baking roshi' },
    { batches: 5, num: 1, den: 3, unit: 'litres', item: 'mango juice' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyFractions({ num: c.batches, den: 1 }, { num: c.num, den: c.den });

  return {
    signature: `sup-word:${c.batches}x${c.num}/${c.den}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `${student} needs ${c.num}/${c.den} ${c.unit} of ${c.item} for each batch. How much is needed for ${c.batches} batches? Give your answer in simplest form.`,
      visual: {
        type: 'fraction-model',
        style: fractionModelStyleFor(c.den, qNum),
        denominator: c.den,
        shaded: c.num,
        label: `${c.num}/${c.den} per batch`,
        alt: `Fraction model showing ${c.num}/${c.den} for one batch.`,
      },
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `Multiply ${c.batches} × ${c.num}/${c.den} = ${c.batches * c.num}/${c.den}.`,
        `Simplify: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (all 4 NIE multiplication cases + division + cancellation)
// ---------------------------------------------------------------------------

function buildCoreProperByProper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 3, den: 4 }, b: { num: 2, den: 9 } },
    { a: { num: 4, den: 5 }, b: { num: 5, den: 8 } },
    { a: { num: 5, den: 6 }, b: { num: 3, den: 10 } },
    { a: { num: 2, den: 7 }, b: { num: 7, den: 12 } },
    { a: { num: 3, den: 8 }, b: { num: 4, den: 9 } },
    { a: { num: 5, den: 9 }, b: { num: 3, den: 10 } },
    { a: { num: 4, den: 7 }, b: { num: 5, den: 8 } },
    { a: { num: 6, den: 11 }, b: { num: 5, den: 12 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const d1 = gcd(a.num, b.den);
  const d2 = gcd(b.num, a.den);

  return {
    signature: `core-pp:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Multiply the two proper fractions and give your answer in simplest form: ${fmtFrac(a)} × ${fmtFrac(b)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Cancel common factors before multiplying: (${a.num / d1}/${a.den / d2}) × (${b.num / d2}/${b.den / d1}).`,
        `Multiply to get ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreProperByImproper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 3, den: 4 }, b: { num: 8, den: 5 } },
    { a: { num: 2, den: 3 }, b: { num: 9, den: 4 } },
    { a: { num: 4, den: 5 }, b: { num: 15, den: 8 } },
    { a: { num: 5, den: 6 }, b: { num: 9, den: 5 } },
    { a: { num: 3, den: 7 }, b: { num: 14, den: 5 } },
    { a: { num: 5, den: 8 }, b: { num: 12, den: 7 } },
    { a: { num: 2, den: 5 }, b: { num: 15, den: 4 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const d1 = gcd(a.num, b.den);
  const d2 = gcd(b.num, a.den);

  return {
    signature: `core-pi:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Multiply the proper fraction by the improper fraction and write your answer in simplest form: ${fmtFrac(a)} × ${fmtFrac(b)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Cancel common factors: (${a.num / d1}/${a.den / d2}) × (${b.num / d2}/${b.den / d1}) = ${res.text}.`,
        res.mixedText !== res.text
          ? `Convert to a mixed number: ${res.mixedText}.`
          : `Simplest form: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreImproperByImproper(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 5, den: 4 }, b: { num: 6, den: 5 } },
    { a: { num: 7, den: 3 }, b: { num: 9, den: 7 } },
    { a: { num: 5, den: 2 }, b: { num: 8, den: 5 } },
    { a: { num: 9, den: 4 }, b: { num: 8, den: 3 } },
    { a: { num: 7, den: 4 }, b: { num: 6, den: 5 } },
    { a: { num: 5, den: 3 }, b: { num: 9, den: 4 } },
    { a: { num: 8, den: 5 }, b: { num: 15, den: 4 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const d1 = gcd(a.num, b.den);
  const d2 = gcd(b.num, a.den);

  return {
    signature: `core-ii:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Multiply the two improper fractions and express the answer in simplest form: ${fmtFrac(a)} × ${fmtFrac(b)}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Cross-cancel common factors: (${a.num / d1}/${a.den / d2}) × (${b.num / d2}/${b.den / d1}) = ${res.text}.`,
        `Simplest form: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMixedByWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { w: 2, num: 3, den: 4, mult: 4 },
    { w: 3, num: 2, den: 5, mult: 3 },
    { w: 2, num: 1, den: 3, mult: 4 },
    { w: 1, num: 5, den: 6, mult: 4 },
    { w: 3, num: 1, den: 4, mult: 6 },
    { w: 2, num: 3, den: 8, mult: 4 },
    { w: 4, num: 1, den: 5, mult: 5 },
  ] as const;
  const p = rng.pick(pool);
  const impNum = p.w * p.den + p.num;
  const res = multiplyFractions({ num: impNum, den: p.den }, { num: p.mult, den: 1 });

  return {
    signature: `core-mw:${p.w}_${p.num}/${p.den}x${p.mult}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${p.w} ${p.num}/${p.den} × ${p.mult} and write your answer in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Convert to improper fraction: ${p.w} ${p.num}/${p.den} = ${impNum}/${p.den}.`,
        `Multiply: ${impNum}/${p.den} × ${p.mult} = ${res.text} = ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDivideFractionByWhole(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 1, den: 2, whole: 8 },
    { num: 3, den: 4, whole: 6 },
    { num: 2, den: 5, whole: 4 },
    { num: 4, den: 5, whole: 6 },
    { num: 3, den: 8, whole: 3 },
    { num: 5, den: 6, whole: 5 },
    { num: 2, den: 3, whole: 4 },
    { num: 3, den: 5, whole: 9 },
  ] as const;
  const p = rng.pick(pool);
  const res = multiplyFractions({ num: p.num, den: p.den }, { num: 1, den: p.whole });

  return {
    signature: `core-div:${p.num}/${p.den}div${p.whole}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Divide the fraction by the whole number and simplify to lowest terms: ${p.num}/${p.den} ÷ ${p.whole}`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Rewrite division as multiplication by the unit fraction: ${p.num}/${p.den} × 1/${p.whole}.`,
        `Simplify: ${p.num}/${p.den * p.whole}${res.text !== `${p.num}/${p.den * p.whole}` ? ` = ${res.mixedText}` : ''}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCrossCancellationExplain(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 6, den: 7 }, b: { num: 14, den: 9 } },
    { a: { num: 8, den: 9 }, b: { num: 15, den: 16 } },
    { a: { num: 4, den: 9 }, b: { num: 3, den: 8 } },
    { a: { num: 9, den: 10 }, b: { num: 5, den: 12 } },
    { a: { num: 5, den: 12 }, b: { num: 8, den: 15 } },
    { a: { num: 7, den: 10 }, b: { num: 15, den: 14 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const d1 = gcd(a.num, b.den);
  const d2 = gcd(b.num, a.den);

  return {
    signature: `core-cancel:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Use cross-cancellation BEFORE multiplying to compute ${fmtFrac(a)} × ${fmtFrac(b)}. Explain one advantage of cancelling before multiplying.`,
      answerLines: 3,
      answer: res.mixedText,
      workingSteps: [
        `Cancel common factors (${d1} and ${d2}): (${a.num / d1}/${a.den / d2}) × (${b.num / d2}/${b.den / d1}) = ${res.text} = ${res.mixedText}.`,
        `Advantage: cancelling first keeps the numbers small (avoiding ${a.num * b.num}/${a.den * b.den}) and directly yields lowest terms.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeCrossCancelLarge(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 9, den: 10 }, b: { num: 15, den: 6 } },
    { a: { num: 14, den: 9 }, b: { num: 12, den: 7 } },
    { a: { num: 15, den: 8 }, b: { num: 12, den: 25 } },
    { a: { num: 16, den: 15 }, b: { num: 25, den: 12 } },
    { a: { num: 18, den: 7 }, b: { num: 21, den: 16 } },
    { a: { num: 10, den: 9 }, b: { num: 27, den: 20 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const d1 = gcd(a.num, b.den);
  const d2 = gcd(b.num, a.den);

  return {
    signature: `chal-cancel:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Cancel all common factors before multiplying to evaluate ${fmtFrac(a)} × ${fmtFrac(b)} in simplest form.`,
      answerLines: 2,
      answer: res.mixedText,
      workingSteps: [
        `Cross-cancel (${d1} and ${d2}): (${a.num / d1}/${a.den / d2}) × (${b.num / d2}/${b.den / d1}) = ${res.text}.`,
        `Simplest form: ${res.mixedText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMixedScalingWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { w: 2, num: 3, den: 4, mult: 6, unit: 'metres', item: 'festival bunting ribbon' },
    { w: 3, num: 2, den: 5, mult: 5, unit: 'litres', item: 'kurumba juice for a sports event' },
    { w: 1, num: 5, den: 6, mult: 8, unit: 'kg', item: 'flour for island roshi baking' },
    { w: 2, num: 5, den: 8, mult: 4, unit: 'metres', item: 'rope for dhoni moorings' },
    { w: 4, num: 1, den: 6, mult: 3, unit: 'kg', item: 'dried skipjack tuna' },
  ] as const;
  const c = rng.pick(cases);
  const impNum = c.w * c.den + c.num;
  const res = multiplyFractions({ num: impNum, den: c.den }, { num: c.mult, den: 1 });

  return {
    signature: `chal-scale:${c.w}_${c.num}/${c.den}x${c.mult}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `For a school event in ${island.display}, ${student} prepares ${c.mult} equal portions, each using ${c.w} ${c.num}/${c.den} ${c.unit} of ${c.item}. Find the total amount needed in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `Convert ${c.w} ${c.num}/${c.den} to ${impNum}/${c.den}.`,
        `Multiply: ${impNum}/${c.den} × ${c.mult} = ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDivideSharingWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { num: 3, den: 4, people: 6, unit: 'kg', item: 'bondibai (sweet rice)' },
    { num: 4, den: 5, people: 8, unit: 'litres', item: 'mango juice' },
    { num: 5, den: 6, people: 5, unit: 'metres', item: 'craft ribbon' },
    { num: 2, den: 3, people: 4, unit: 'kg', item: 'halwa' },
    { num: 7, den: 8, people: 7, unit: 'litres', item: 'coconut milk' },
    { num: 3, den: 5, people: 6, unit: 'metres', item: 'cloth' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyFractions({ num: c.num, den: c.den }, { num: 1, den: c.people });

  return {
    signature: `chal-share:${c.num}/${c.den}div${c.people}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `At a community gathering in ${island.display}, ${c.num}/${c.den} ${c.unit} of ${c.item} is shared equally among ${c.people} people. How much does each person receive? Give your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `Divide: ${c.num}/${c.den} ÷ ${c.people} = ${c.num}/${c.den} × 1/${c.people}.`,
        `Cancel common factors and simplify: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeProperOfImproperWord(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const cases = [
    { frac: { num: 3, den: 5 }, amt: { num: 15, den: 4 }, unit: 'litres', item: 'drinking water' },
    { frac: { num: 2, den: 3 }, amt: { num: 9, den: 4 }, unit: 'kg', item: 'flour' },
    { frac: { num: 3, den: 4 }, amt: { num: 16, den: 5 }, unit: 'metres', item: 'ribbon' },
    { frac: { num: 5, den: 6 }, amt: { num: 12, den: 5 }, unit: 'litres', item: 'coconut oil' },
    { frac: { num: 4, den: 7 }, amt: { num: 14, den: 3 }, unit: 'kg', item: 'fresh tuna' },
  ] as const;
  const c = rng.pick(cases);
  const res = multiplyFractions(c.frac, c.amt);

  return {
    signature: `chal-pi-word:${fmtFrac(c.frac)}x${fmtFrac(c.amt)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `${student} has ${fmtFrac(c.amt)} ${c.unit} of ${c.item} and uses ${fmtFrac(c.frac)} of it. How many ${c.unit} did ${student} use? Give your answer in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} ${c.unit}`,
      workingSteps: [
        `Calculate ${fmtFrac(c.frac)} × ${fmtFrac(c.amt)} using cross-cancellation.`,
        `Product in simplest form: ${res.mixedText} ${c.unit}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingFactor(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { a: { num: 3, den: 4 }, b: { num: 2, den: 5 } },
    { a: { num: 2, den: 3 }, b: { num: 5, den: 7 } },
    { a: { num: 4, den: 5 }, b: { num: 3, den: 8 } },
    { a: { num: 5, den: 6 }, b: { num: 3, den: 5 } },
    { a: { num: 3, den: 7 }, b: { num: 7, den: 9 } },
    { a: { num: 5, den: 8 }, b: { num: 4, den: 5 } },
  ] as const;
  const p = rng.pick(pool);
  const prod = multiplyFractions(p.a, p.b);
  const ans = simplifyFraction(p.b.num, p.b.den);

  return {
    signature: `chal-miss:${fmtFrac(p.a)}x?=${prod.text}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `Find the missing proper fraction (in simplest form) to complete the equation: ${fmtFrac(p.a)} × ___ = ${prod.text}`,
      answerLines: 2,
      answer: ans.text,
      workingSteps: [
        `Check what fraction multiplied by ${fmtFrac(p.a)} simplifies to ${prod.text}.`,
        `Verify: ${fmtFrac(p.a)} × ${ans.text} = ${prod.text}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeImproperByImproperWord(qNum: number, rng: Rng): BuiltQuestion {
  const pool: readonly { a: Fraction; b: Fraction }[] = [
    { a: { num: 7, den: 4 }, b: { num: 8, den: 5 } },
    { a: { num: 9, den: 5 }, b: { num: 10, den: 3 } },
    { a: { num: 11, den: 6 }, b: { num: 9, den: 4 } },
    { a: { num: 5, den: 3 }, b: { num: 12, den: 5 } },
    { a: { num: 7, den: 3 }, b: { num: 9, den: 4 } },
  ];
  const { a, b } = rng.pick(pool);
  const res = multiplyFractions(a, b);
  const d1 = gcd(a.num, b.den);
  const d2 = gcd(b.num, a.den);

  return {
    signature: `chal-ii:${fmtFrac(a)}x${fmtFrac(b)}`,
    question: {
      id: `naf520-q${qNum}`,
      number: qNum,
      prompt: `A rectangular garden bed measures ${fmtFrac(a)} m by ${fmtFrac(b)} m. Find its area in square metres (m²) in simplest form.`,
      answerLines: 2,
      answer: `${res.mixedText} m²`,
      workingSteps: [
        `Area = ${fmtFrac(a)} × ${fmtFrac(b)}. Cancel common factors (${d1}, ${d2}) first.`,
        `Area in simplest form: ${res.mixedText} m².`,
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
    buildSupportNumberLineRepeatedJumps,
    buildSupportFractionBarWholeMult,
    buildSupportProperByProper,
    buildSupportDivideUnitFraction,
    buildSupportMixedByWhole,
    buildSupportWordRecipe,
  ],
  core: [
    buildCoreProperByProper,
    buildCoreProperByImproper,
    buildCoreImproperByImproper,
    buildCoreMixedByWhole,
    buildCoreDivideFractionByWhole,
    buildCoreCrossCancellationExplain,
  ],
  challenge: [
    buildChallengeCrossCancelLarge,
    buildChallengeMixedScalingWord,
    buildChallengeDivideSharingWord,
    buildChallengeProperOfImproperWord,
    buildChallengeMissingFactor,
    buildChallengeImproperByImproperWord,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the number lines and fraction bars to multiply fractions and divide unit fractions by whole numbers. Simplify every answer.',
  core:
    'Multiply proper, improper, and mixed fractions, divide fractions by whole numbers, and use cross-cancellation to give answers in simplest form.',
  challenge:
    'Cancel common factors before multiplying, solve scaling and equal-sharing word problems, and give all answers in simplest form.',
};

export const naf520Generator: GeneratorModule = {
  outcomeCode: 'NAF520',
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
        'Why is cancelling common factors before multiplying fractions often faster and less error-prone than multiplying first?',
        'Explain why dividing 1/2 by 8 gives 1/16, which is smaller than 1/2.',
        'When multiplying two proper fractions, is the product always smaller than both fractions? Give an example to support your answer.',
      ],
    };
  },
};
