import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  formatScaledDecimal,
  gcd,
  simplifyFraction,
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

/**
 * NAF617 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 58–59):
 * "Make connections between equivalent fractions, decimals and percentages
 * and represent decimals as fractions and percentages and vice versa."
 *
 * Covers:
 * - Meaning of `%` as "out of 100"
 * - 100-square grids (`decimal-grid-100`, `gridType: 'hundredths'`)
 * - Aligned equivalence models (`double-number-line`)
 * - Exact integer-based fraction / decimal / percentage conversions (zero float drift)
 * - Ordering and comparing mixed lists of fractions, decimals, and percentages
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface FdpTriple {
  pct: number;
  fracNum: number;
  fracDen: number;
  fracText: string;
  decText: string;
  pctText: string;
}

function fdpFromPercent(pct: number): FdpTriple {
  const simp = simplifyFraction(pct, 100);
  return {
    pct,
    fracNum: simp.num,
    fracDen: simp.den,
    fracText: simp.text,
    decText: formatScaledDecimal(pct, 2, true),
    pctText: `${pct}%`,
  };
}

function questionKey(q: QuestionItem): string {
  return `${q.prompt}||${q.dhivehiText ?? ''}||${q.visual ? JSON.stringify(q.visual) : ''}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (benchmark percentages & 100-square grids)
// ---------------------------------------------------------------------------

function buildSupportGridReadAllThree(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90] as const);
  const fdp = fdpFromPercent(pct);

  return {
    signature: `sup-grid:${pct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Look at the 100-square grid below. Write the shaded region as a percentage, a decimal, and a fraction in simplest form.`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: pct,
        gridType: 'hundredths',
        alt: `100-square hundredths grid with ${pct} squares shaded.`,
      },
      answerLines: 2,
      answer: `${fdp.pctText}, ${fdp.decText}, ${fdp.fracText}`,
      workingSteps: [
        `${pct} out of 100 squares are shaded, which is ${fdp.pctText}.`,
        `As a decimal: ${pct}/100 = ${fdp.decText}.`,
        `Simplify ${pct}/100 by dividing numerator and denominator by ${gcd(pct, 100)}: ${fdp.fracText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPercentMeaning(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const contexts = [
    { item: 'a solar battery is charged to', unit: 'parts out of 100' },
    { item: 'a rainwater tank is filled to', unit: 'parts out of 100' },
    { item: 'scored', unit: 'marks out of 100 on a quiz' },
    { item: 'completed', unit: 'out of 100 reading challenges' },
    { item: 'planted', unit: 'out of 100 mangrove seedlings' },
  ] as const;
  const ctx = rng.pick(contexts);
  const pct = rng.pick([10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 90] as const);
  const fdp = fdpFromPercent(pct);

  const prompt =
    ctx.item === 'scored' || ctx.item === 'completed' || ctx.item === 'planted'
      ? `${student} ${ctx.item} ${pct} ${ctx.unit}. Write this amount as a percentage, a decimal, and a simplified fraction.`
      : `In ${student}'s island school, ${ctx.item} ${pct} ${ctx.unit}. Write this as a percentage, a decimal, and a simplified fraction.`;

  return {
    signature: `sup-mean:${pct}:${ctx.item}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt,
      answerLines: 2,
      answer: `${fdp.pctText}, ${fdp.decText}, ${fdp.fracText}`,
      workingSteps: [
        `Percent (%) means "out of 100", so ${pct} out of 100 = ${fdp.pctText}.`,
        `${pct}/100 = ${fdp.decText}, and in simplest form ${pct}/100 = ${fdp.fracText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportPercentToFracDec(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90] as const);
  const fdp = fdpFromPercent(pct);

  return {
    signature: `sup-p2fd:${pct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Convert ${fdp.pctText} into a decimal and a fraction in simplest form.`,
      answerLines: 2,
      answer: `${fdp.decText} and ${fdp.fracText}`,
      workingSteps: [
        `Write ${fdp.pctText} as a fraction out of 100: ${pct}/100.`,
        `As a decimal: ${pct} ÷ 100 = ${fdp.decText}.`,
        `Divide numerator and denominator by ${gcd(pct, 100)}: ${pct}/100 = ${fdp.fracText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportFracToDecPct(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90] as const);
  const fdp = fdpFromPercent(pct);
  const scale = 100 / fdp.fracDen;

  return {
    signature: `sup-f2dp:${fdp.fracText}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Convert the fraction ${fdp.fracText} into a decimal and a percentage.`,
      answerLines: 2,
      answer: `${fdp.decText} and ${fdp.pctText}`,
      workingSteps: [
        `Multiply numerator and denominator by ${scale} to make denominator 100: ${fdp.fracText} = ${pct}/100.`,
        `${pct}/100 = ${fdp.decText} = ${fdp.pctText}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDoubleLineBenchmark(qNum: number, rng: Rng): BuiltQuestion {
  const families = [
    {
      name: 'quarters',
      ticks: [
        { f: '0', p: '0%' },
        { f: '1/4', p: '25%' },
        { f: '1/2', p: '50%' },
        { f: '3/4', p: '75%' },
        { f: '1', p: '100%' },
      ],
      hideCandidates: [1, 2, 3],
    },
    {
      name: 'fifths',
      ticks: [
        { f: '0', p: '0%' },
        { f: '1/5', p: '20%' },
        { f: '2/5', p: '40%' },
        { f: '3/5', p: '60%' },
        { f: '4/5', p: '80%' },
        { f: '1', p: '100%' },
      ],
      hideCandidates: [1, 2, 3, 4],
    },
  ] as const;

  const fam = rng.pick(families);
  const hideIdx = rng.pick(fam.hideCandidates);
  const hideBottom = rng.bool(0.5);
  const target = fam.ticks[hideIdx];

  return {
    signature: `sup-dnl:${fam.name}:${hideIdx}:${hideBottom ? 'p' : 'f'}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: hideBottom
        ? `Use the double number line below to find the missing percentage (?) that is equivalent to ${target.f}.`
        : `Use the double number line below to find the missing fraction (?) in simplest form that is equivalent to ${target.p}.`,
      visual: {
        type: 'double-number-line',
        variant: 'ratio',
        topLabel: 'Fraction',
        bottomLabel: 'Percent',
        ticks: fam.ticks.map((t, idx) => ({
          topValue: t.f,
          bottomValue: t.p,
          hideTopInQuestion: !hideBottom && idx === hideIdx,
          hideBottomInQuestion: hideBottom && idx === hideIdx,
          highlight: idx === hideIdx,
        })),
        alt: `Double number line matching ${fam.name} fractions with percentages, hiding the value for ${target.f} = ${target.p}.`,
      },
      answerLines: 1,
      answer: hideBottom ? target.p : target.f,
      workingSteps: [
        `Each equal step on the double number line represents ${fam.ticks[1].f} = ${fam.ticks[1].p}.`,
        `At step ${hideIdx}, ${target.f} aligns directly with ${target.p}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportGridUnshaded(qNum: number, rng: Rng): BuiltQuestion {
  const shaded = rng.pick([10, 20, 25, 30, 40, 50, 60, 70, 75, 80] as const);
  const unshaded = 100 - shaded;
  const fdp = fdpFromPercent(unshaded);

  return {
    signature: `sup-unshaded:${shaded}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Look at the 100-square grid below. Write the UNSHADED part as a percentage and as a decimal.`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: shaded,
        gridType: 'hundredths',
        alt: `100-square hundredths grid with ${shaded} squares shaded and ${unshaded} squares unshaded.`,
      },
      answerLines: 2,
      answer: `${fdp.pctText} and ${fdp.decText}`,
      workingSteps: [
        `There are ${shaded} shaded squares out of 100, leaving 100 − ${shaded} = ${unshaded} unshaded squares.`,
        `${unshaded} out of 100 = ${fdp.pctText} = ${fdp.decText}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (halves, quarters, fifths, tenths, 20ths, 25ths, 50ths)
// ---------------------------------------------------------------------------

function buildCoreGridNonBenchmark(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([
    12, 15, 16, 24, 28, 35, 36, 45, 48, 55, 64, 65, 72, 76, 84, 85, 92, 95,
  ] as const);
  const fdp = fdpFromPercent(pct);

  return {
    signature: `core-grid:${pct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Write the shaded portion of the 100-square grid below as a percentage, a decimal, and a fraction in simplest form.`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: pct,
        gridType: 'hundredths',
        alt: `100-square grid with ${pct} squares shaded.`,
      },
      answerLines: 2,
      answer: `${fdp.pctText}, ${fdp.decText}, ${fdp.fracText}`,
      workingSteps: [
        `Count shaded squares: ${pct} out of 100 = ${fdp.pctText} = ${fdp.decText}.`,
        `Simplify ${pct}/100 by dividing by ${gcd(pct, 100)}: ${fdp.fracText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreFracToDecPct(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { num: 3, den: 5, pct: 60 },
    { num: 2, den: 5, pct: 40 },
    { num: 3, den: 20, pct: 15 },
    { num: 7, den: 20, pct: 35 },
    { num: 9, den: 20, pct: 45 },
    { num: 11, den: 20, pct: 55 },
    { num: 13, den: 20, pct: 65 },
    { num: 17, den: 20, pct: 85 },
    { num: 19, den: 20, pct: 95 },
    { num: 4, den: 25, pct: 16 },
    { num: 6, den: 25, pct: 24 },
    { num: 9, den: 25, pct: 36 },
    { num: 11, den: 25, pct: 44 },
    { num: 17, den: 25, pct: 68 },
    { num: 19, den: 25, pct: 76 },
    { num: 21, den: 25, pct: 84 },
    { num: 7, den: 50, pct: 14 },
    { num: 19, den: 50, pct: 38 },
    { num: 31, den: 50, pct: 62 },
  ] as const;
  const item = rng.pick(pool);
  const fdp = fdpFromPercent(item.pct);
  const mult = 100 / item.den;

  return {
    signature: `core-f2dp:${item.num}/${item.den}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Convert the fraction ${item.num}/${item.den} to a decimal and a percentage.`,
      answerLines: 2,
      answer: `${fdp.decText} and ${fdp.pctText}`,
      workingSteps: [
        `Scale to denominator 100 by multiplying by ${mult}: ${item.num}/${item.den} = ${item.pct}/100.`,
        `${item.pct}/100 = ${fdp.decText} = ${fdp.pctText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDecToFracPct(qNum: number, rng: Rng): BuiltQuestion {
  const pct = rng.pick([
    4, 5, 8, 12, 15, 24, 35, 40, 45, 55, 60, 65, 68, 72, 84, 85, 92, 95,
  ] as const);
  const fdp = fdpFromPercent(pct);

  return {
    signature: `core-d2fp:${pct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Write the decimal ${fdp.decText} as a percentage and as a fraction in simplest form.`,
      answerLines: 2,
      answer: `${fdp.pctText} and ${fdp.fracText}`,
      workingSteps: [
        `Multiply by 100 to convert to a percentage: ${fdp.decText} × 100 = ${fdp.pctText}.`,
        `Write as ${pct}/100 and divide by ${gcd(pct, 100)}: ${fdp.fracText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDoubleLineDecPct(qNum: number, rng: Rng): BuiltQuestion {
  const configs = [
    {
      name: 'fifths',
      ticks: [
        { d: '0', p: '0%' },
        { d: '0.2', p: '20%' },
        { d: '0.4', p: '40%' },
        { d: '0.6', p: '60%' },
        { d: '0.8', p: '80%' },
        { d: '1', p: '100%' },
      ],
      candidates: [1, 2, 3, 4],
    },
    {
      name: 'quarters',
      ticks: [
        { d: '0', p: '0%' },
        { d: '0.25', p: '25%' },
        { d: '0.5', p: '50%' },
        { d: '0.75', p: '75%' },
        { d: '1', p: '100%' },
      ],
      candidates: [1, 2, 3],
    },
    {
      name: 'tenths-even',
      ticks: [
        { d: '0', p: '0%' },
        { d: '0.1', p: '10%' },
        { d: '0.2', p: '20%' },
        { d: '0.3', p: '30%' },
        { d: '0.4', p: '40%' },
        { d: '0.5', p: '50%' },
      ],
      candidates: [1, 2, 3, 4],
    },
  ] as const;

  const cfg = rng.pick(configs);
  const hideIdx = rng.pick(cfg.candidates);
  const hideBottom = rng.bool(0.5);
  const target = cfg.ticks[hideIdx];

  return {
    signature: `core-dnl:${cfg.name}:${hideIdx}:${hideBottom ? 'p' : 'd'}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: hideBottom
        ? `Find the missing percentage (?) aligned with ${target.d} on the double number line below.`
        : `Find the missing decimal (?) aligned with ${target.p} on the double number line below.`,
      visual: {
        type: 'double-number-line',
        variant: 'ratio',
        topLabel: 'Decimal',
        bottomLabel: 'Percent',
        ticks: cfg.ticks.map((t, idx) => ({
          topValue: t.d,
          bottomValue: t.p,
          hideTopInQuestion: !hideBottom && idx === hideIdx,
          hideBottomInQuestion: hideBottom && idx === hideIdx,
          highlight: idx === hideIdx,
        })),
        alt: `Double number line aligning decimals and percentages with hidden value at ${target.d} = ${target.p}.`,
      },
      answerLines: 1,
      answer: hideBottom ? target.p : target.d,
      workingSteps: [
        `Each step adds ${cfg.ticks[1].d} on the top line and ${cfg.ticks[1].p} on the bottom line.`,
        `Therefore ${target.d} = ${target.p}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreContextConversion(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { num: 13, den: 20, pct: 65, item: 'maths quiz marks' },
    { num: 17, den: 20, pct: 85, item: 'science test marks' },
    { num: 18, den: 25, pct: 72, item: 'spelling test words' },
    { num: 21, den: 25, pct: 84, item: 'solar panels working at peak output' },
    { num: 14, den: 25, pct: 56, item: 'rain gauge capacity' },
    { num: 37, den: 50, pct: 74, item: 'library books returned on time' },
    { num: 43, den: 50, pct: 86, item: 'students attending sports day' },
    { num: 9, den: 20, pct: 45, item: 'coral tiles surveyed' },
    { num: 19, den: 25, pct: 76, item: 'island recycling target' },
  ] as const;
  const c = rng.pick(cases);
  const fdp = fdpFromPercent(c.pct);
  const mult = 100 / c.den;

  return {
    signature: `core-ctx:${c.num}/${c.den}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} records ${c.num} out of ${c.den} (${c.item}). Express ${c.num}/${c.den} as a percentage and as a decimal.`,
      answerLines: 2,
      answer: `${fdp.pctText} and ${fdp.decText}`,
      workingSteps: [
        `Convert ${c.num}/${c.den} to hundredths by multiplying by ${mult}: ${c.pct}/100.`,
        `${c.pct}/100 = ${fdp.pctText} = ${fdp.decText}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreOddOneOut(qNum: number, rng: Rng): BuiltQuestion {
  const groups = [
    { pct: 60, odd: '0.06', oddPct: 6 },
    { pct: 40, odd: '0.04', oddPct: 4 },
    { pct: 25, odd: '2.5%', oddPct: 2.5 },
    { pct: 75, odd: '3/5', oddPct: 60 },
    { pct: 20, odd: '0.02', oddPct: 2 },
    { pct: 50, odd: '0.05', oddPct: 5 },
    { pct: 80, odd: '4/10', oddPct: 40 },
    { pct: 30, odd: '0.03', oddPct: 3 },
    { pct: 15, odd: '3/10', oddPct: 30 },
    { pct: 35, odd: '0.035', oddPct: 3.5 },
  ] as const;
  const g = rng.pick(groups);
  const fdp = fdpFromPercent(g.pct);
  const items = rng.shuffle([fdp.fracText, fdp.decText, fdp.pctText, g.odd]);

  return {
    signature: `core-odd:${g.pct}:${g.odd}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Which value is NOT equivalent to the other three? ${items.join(', ')}. Explain your answer.`,
      answerLines: 2,
      answer: g.odd,
      workingSteps: [
        `${fdp.fracText}, ${fdp.decText}, and ${fdp.pctText} all equal ${fdp.pctText}.`,
        `${g.odd} equals ${g.oddPct}%, so ${g.odd} is the odd one out.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (ordering mixed lists, comparisons, multi-step)
// ---------------------------------------------------------------------------

function buildChallengeOrderMixedAsc(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly { readonly label: string; readonly pct: number }[])[] = [
    [
      { label: '3/5', pct: 60 },
      { label: '0.55', pct: 55 },
      { label: '62%', pct: 62 },
      { label: '13/20', pct: 65 },
    ],
    [
      { label: '1/4', pct: 25 },
      { label: '0.3', pct: 30 },
      { label: '22%', pct: 22 },
      { label: '7/25', pct: 28 },
    ],
    [
      { label: '3/4', pct: 75 },
      { label: '0.72', pct: 72 },
      { label: '78%', pct: 78 },
      { label: '4/5', pct: 80 },
    ],
    [
      { label: '2/5', pct: 40 },
      { label: '0.45', pct: 45 },
      { label: '38%', pct: 38 },
      { label: '21/50', pct: 42 },
    ],
    [
      { label: '0.08', pct: 8 },
      { label: '1/10', pct: 10 },
      { label: '12%', pct: 12 },
      { label: '3/20', pct: 15 },
    ],
    [
      { label: '7/20', pct: 35 },
      { label: '0.32', pct: 32 },
      { label: '36%', pct: 36 },
      { label: '2/5', pct: 40 },
    ],
    [
      { label: '0.85', pct: 85 },
      { label: '4/5', pct: 80 },
      { label: '82%', pct: 82 },
      { label: '22/25', pct: 88 },
    ],
    [
      { label: '9/20', pct: 45 },
      { label: '0.48', pct: 48 },
      { label: '44%', pct: 44 },
      { label: '1/2', pct: 50 },
    ],
  ];

  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const sorted = [...chosen].sort((a, b) => a.pct - b.pct);

  return {
    signature: `chal-ord-asc:${sorted.map((x) => x.pct).join('-')}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Order these values from smallest to largest: ${shuffled.map((x) => x.label).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map((x) => x.label).join(', '),
      workingSteps: [
        `Convert all values to percentages: ${shuffled.map((x) => `${x.label} = ${x.pct}%`).join('; ')}.`,
        `Order from smallest to largest: ${sorted.map((x) => x.label).join(' < ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOrderMixedDesc(qNum: number, rng: Rng): BuiltQuestion {
  const sets: readonly (readonly { readonly label: string; readonly pct: number }[])[] = [
    [
      { label: '0.6', pct: 60 },
      { label: '58%', pct: 58 },
      { label: '13/20', pct: 65 },
      { label: '0.06', pct: 6 },
    ],
    [
      { label: '3/4', pct: 75 },
      { label: '0.7', pct: 70 },
      { label: '74%', pct: 74 },
      { label: '19/25', pct: 76 },
    ],
    [
      { label: '9/25', pct: 36 },
      { label: '0.4', pct: 40 },
      { label: '35%', pct: 35 },
      { label: '21/50', pct: 42 },
    ],
    [
      { label: '17/20', pct: 85 },
      { label: '0.9', pct: 90 },
      { label: '88%', pct: 88 },
      { label: '41/50', pct: 82 },
    ],
    [
      { label: '1/5', pct: 20 },
      { label: '0.24', pct: 24 },
      { label: '18%', pct: 18 },
      { label: '11/50', pct: 22 },
    ],
    [
      { label: '0.52', pct: 52 },
      { label: '1/2', pct: 50 },
      { label: '55%', pct: 55 },
      { label: '14/25', pct: 56 },
    ],
  ];

  const chosen = rng.pick(sets);
  const shuffled = rng.shuffle(chosen);
  const sorted = [...chosen].sort((a, b) => b.pct - a.pct);

  return {
    signature: `chal-ord-desc:${sorted.map((x) => x.pct).join('-')}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Order these values from largest to smallest: ${shuffled.map((x) => x.label).join(', ')}.`,
      answerLines: 2,
      answer: sorted.map((x) => x.label).join(', '),
      workingSteps: [
        `Convert all values to percentages: ${shuffled.map((x) => `${x.label} = ${x.pct}%`).join('; ')}.`,
        `Order from largest to smallest: ${sorted.map((x) => x.label).join(' > ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDoubleLineEighthsOrTwentieths(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const models = [
    {
      name: 'eighths-half',
      topLabel: 'Fraction',
      bottomLabel: 'Percent',
      ticks: [
        { t: '0', b: '0%' },
        { t: '1/8', b: '12.5%' },
        { t: '1/4', b: '25%' },
        { t: '3/8', b: '37.5%' },
        { t: '1/2', b: '50%' },
      ],
      hideIndices: [1, 3],
    },
    {
      name: 'twentieths',
      topLabel: 'Fraction',
      bottomLabel: 'Percent',
      ticks: [
        { t: '0', b: '0%' },
        { t: '1/20', b: '5%' },
        { t: '1/10', b: '10%' },
        { t: '3/20', b: '15%' },
        { t: '1/5', b: '20%' },
      ],
      hideIndices: [1, 3],
    },
    {
      name: 'dec-steps-15',
      topLabel: 'Decimal',
      bottomLabel: 'Percent',
      ticks: [
        { t: '0', b: '0%' },
        { t: '0.15', b: '15%' },
        { t: '0.3', b: '30%' },
        { t: '0.45', b: '45%' },
        { t: '0.6', b: '60%' },
      ],
      hideIndices: [2, 3, 4],
    },
  ] as const;

  const m = rng.pick(models);
  const hideIdx = rng.pick(m.hideIndices);
  const hideBottom = rng.bool(0.5);
  const target = m.ticks[hideIdx];

  return {
    signature: `chal-dnl:${m.name}:${hideIdx}:${hideBottom ? 'b' : 't'}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: hideBottom
        ? `Use the aligned double number line below to find the missing percentage (?) for ${target.t}.`
        : `Use the aligned double number line below to find the missing ${m.topLabel.toLowerCase()} (?) for ${target.b}.`,
      visual: {
        type: 'double-number-line',
        variant: 'ratio',
        topLabel: m.topLabel,
        bottomLabel: m.bottomLabel,
        ticks: m.ticks.map((tk, idx) => ({
          topValue: tk.t,
          bottomValue: tk.b,
          hideTopInQuestion: !hideBottom && idx === hideIdx,
          hideBottomInQuestion: hideBottom && idx === hideIdx,
          highlight: idx === hideIdx,
        })),
        alt: `Double number line aligning ${m.topLabel} and ${m.bottomLabel}, hiding ${target.t} = ${target.b}.`,
      },
      answerLines: 1,
      answer: hideBottom ? target.b : target.t,
      workingSteps: [
        `Each equal jump increases the bottom scale by ${m.ticks[1].b}.`,
        `Counting ${hideIdx} jumps from 0 gives ${target.t} = ${target.b}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCompareTwo(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(MALDIVIAN_STUDENTS.filter((s) => s !== studentA));
  const pairs = [
    { aLabel: '17/25', aPct: 68, bLabel: '65%', bPct: 65 },
    { aLabel: '13/20', aPct: 65, bLabel: '0.68', bPct: 68 },
    { aLabel: '19/25', aPct: 76, bLabel: '72%', bPct: 72 },
    { aLabel: '7/20', aPct: 35, bLabel: '0.38', bPct: 38 },
    { aLabel: '41/50', aPct: 82, bLabel: '0.8', bPct: 80 },
    { aLabel: '3/5', aPct: 60, bLabel: '58%', bPct: 58 },
    { aLabel: '11/20', aPct: 55, bLabel: '0.52', bPct: 52 },
    { aLabel: '18/25', aPct: 72, bLabel: '75%', bPct: 75 },
  ] as const;
  const p = rng.pick(pairs);
  const diff = Math.abs(p.aPct - p.bPct);
  const winner = p.aPct > p.bPct ? studentA : studentB;

  return {
    signature: `chal-cmp:${p.aPct}-vs-${p.bPct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `On a school quiz, ${studentA} got ${p.aLabel} correct and ${studentB} got ${p.bLabel} correct. Who had the higher score, and by how many percentage points?`,
      answerLines: 2,
      answer: `${winner} by ${diff}%`,
      workingSteps: [
        `Convert both to percentages: ${studentA} = ${p.aPct}%, ${studentB} = ${p.bPct}%.`,
        `Difference: ${Math.max(p.aPct, p.bPct)}% − ${Math.min(p.aPct, p.bPct)}% = ${diff}%, so ${winner} scored higher by ${diff}%.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeComplementWord(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const cases = [
    { fracText: '3/20', fracPct: 15, decText: '0.45', decPct: 45 },
    { fracText: '1/4', fracPct: 25, decText: '0.35', decPct: 35 },
    { fracText: '2/5', fracPct: 40, decText: '0.25', decPct: 25 },
    { fracText: '7/20', fracPct: 35, decText: '0.4', decPct: 40 },
    { fracText: '3/10', fracPct: 30, decText: '0.45', decPct: 45 },
    { fracText: '1/5', fracPct: 20, decText: '0.55', decPct: 55 },
    { fracText: '9/25', fracPct: 36, decText: '0.4', decPct: 40 },
  ] as const;
  const c = rng.pick(cases);
  const remPct = 100 - c.fracPct - c.decPct;
  const fdp = fdpFromPercent(remPct);

  return {
    signature: `chal-comp:${c.fracPct}:${c.decPct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `At a school in ${island.display}, ${c.fracText} of the students walk to school, ${c.decText} travel by bicycle, and the rest come by ferry. Express the portion who come by ferry as a percentage, a decimal, and a fraction in simplest form.`,
      answerLines: 2,
      answer: `${fdp.pctText}, ${fdp.decText}, ${fdp.fracText}`,
      workingSteps: [
        `Convert both given parts to percentages: ${c.fracText} = ${c.fracPct}% and ${c.decText} = ${c.decPct}%.`,
        `Subtract from 100%: 100% − (${c.fracPct}% + ${c.decPct}%) = ${remPct}%.`,
        `${remPct}% = ${fdp.decText} = ${fdp.fracText}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeGridCompare(qNum: number, rng: Rng): BuiltQuestion {
  const cases = [
    { shaded: 64, fracText: '3/5', fracPct: 60 },
    { shaded: 38, fracText: '2/5', fracPct: 40 },
    { shaded: 72, fracText: '3/4', fracPct: 75 },
    { shaded: 28, fracText: '1/4', fracPct: 25 },
    { shaded: 46, fracText: '9/20', fracPct: 45 },
    { shaded: 82, fracText: '4/5', fracPct: 80 },
    { shaded: 54, fracText: '11/20', fracPct: 55 },
  ] as const;
  const c = rng.pick(cases);
  const diff = Math.abs(c.shaded - c.fracPct);
  const cmpWord = c.shaded > c.fracPct ? 'greater than' : 'less than';

  return {
    signature: `chal-grid-cmp:${c.shaded}-vs-${c.fracPct}`,
    question: {
      id: `naf617-q${qNum}`,
      number: qNum,
      prompt: `Is the shaded region in the 100-square grid below greater than or less than ${c.fracText}? State the difference in percentage points.`,
      visual: {
        type: 'decimal-grid-100',
        shadedCount: c.shaded,
        gridType: 'hundredths',
        alt: `100-square hundredths grid with ${c.shaded} squares shaded.`,
      },
      answerLines: 2,
      answer: `${cmpWord} ${c.fracText} by ${diff}%`,
      workingSteps: [
        `The grid shows ${c.shaded}/100 = ${c.shaded}%.`,
        `Convert ${c.fracText} to a percentage: ${c.fracPct}%.`,
        `${c.shaded}% is ${cmpWord} ${c.fracPct}% by ${diff}%.`,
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
    buildSupportGridReadAllThree,
    buildSupportDoubleLineBenchmark,
    buildSupportPercentToFracDec,
    buildSupportFracToDecPct,
    buildSupportPercentMeaning,
    buildSupportGridUnshaded,
  ],
  core: [
    buildCoreGridNonBenchmark,
    buildCoreDoubleLineDecPct,
    buildCoreFracToDecPct,
    buildCoreDecToFracPct,
    buildCoreContextConversion,
    buildCoreOddOneOut,
  ],
  challenge: [
    buildChallengeOrderMixedAsc,
    buildChallengeDoubleLineEighthsOrTwentieths,
    buildChallengeCompareTwo,
    buildChallengeComplementWord,
    buildChallengeOrderMixedDesc,
    buildChallengeGridCompare,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the 100-square grids and double number lines to connect equivalent fractions, decimals, and percentages.',
  core:
    'Convert fluently among fractions, decimals, and percentages. Always write fractions in simplest form.',
  challenge:
    'Convert, compare, and order mixed lists of fractions, decimals, and percentages, showing your percentage or hundredths working.',
};

export const naf617Generator: GeneratorModule = {
  outcomeCode: 'NAF617',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenKeys = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = builder(i + 1, rng);
        const key = questionKey(candidate.question);
        if (!seenSignatures.has(candidate.signature) && !seenKeys.has(key)) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 20; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
            const key = questionKey(candidate.question);
            if (!seenSignatures.has(candidate.signature) && !seenKeys.has(key)) {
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
      seenKeys.add(questionKey(chosen.question));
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
        'Explain why 3/5, 0.6, and 60% all represent the exact same portion of a 100-square grid.',
        'Why is 0.08 NOT equal to 80%? Use hundredths to justify your reasoning.',
        'When ordering a mixed list of fractions, decimals, and percentages, which common form do you convert to first and why?',
      ],
    };
  },
};
