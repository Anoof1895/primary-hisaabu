import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { gcd, simplifyFraction } from '../fractions';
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
 * NAF414 (Grade 4 — Fractions and decimals (F), NIE p. 33):
 * "Recognise and use diagrams to show families of common equivalent fractions
 * (denominators 2-12) and explain the role of the numerator and denominator."
 *
 * Covers:
 * - Equivalent fraction strip diagrams (`fraction-bar` with `hideLabel: true`)
 * - Missing numerator and missing denominator equivalences (denominators strictly 2–12)
 * - Equivalent fraction patterns and chains
 * - Explaining the roles of numerator and denominator
 * - Maldivian roshi and island fruit tray sharing contexts
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface FractionSpec {
  num: number;
  den: number;
}

interface EquivFamily {
  base: FractionSpec;
  members: readonly FractionSpec[];
}

/**
 * All common equivalent fraction families whose denominators are strictly in 2..12.
 */
const EQUIV_FAMILIES: readonly EquivFamily[] = [
  {
    base: { num: 1, den: 2 },
    members: [
      { num: 1, den: 2 },
      { num: 2, den: 4 },
      { num: 3, den: 6 },
      { num: 4, den: 8 },
      { num: 5, den: 10 },
      { num: 6, den: 12 },
    ],
  },
  {
    base: { num: 1, den: 3 },
    members: [
      { num: 1, den: 3 },
      { num: 2, den: 6 },
      { num: 3, den: 9 },
      { num: 4, den: 12 },
    ],
  },
  {
    base: { num: 2, den: 3 },
    members: [
      { num: 2, den: 3 },
      { num: 4, den: 6 },
      { num: 6, den: 9 },
      { num: 8, den: 12 },
    ],
  },
  {
    base: { num: 1, den: 4 },
    members: [
      { num: 1, den: 4 },
      { num: 2, den: 8 },
      { num: 3, den: 12 },
    ],
  },
  {
    base: { num: 3, den: 4 },
    members: [
      { num: 3, den: 4 },
      { num: 6, den: 8 },
      { num: 9, den: 12 },
    ],
  },
  {
    base: { num: 1, den: 5 },
    members: [
      { num: 1, den: 5 },
      { num: 2, den: 10 },
    ],
  },
  {
    base: { num: 2, den: 5 },
    members: [
      { num: 2, den: 5 },
      { num: 4, den: 10 },
    ],
  },
  {
    base: { num: 3, den: 5 },
    members: [
      { num: 3, den: 5 },
      { num: 6, den: 10 },
    ],
  },
  {
    base: { num: 4, den: 5 },
    members: [
      { num: 4, den: 5 },
      { num: 8, den: 10 },
    ],
  },
  {
    base: { num: 1, den: 6 },
    members: [
      { num: 1, den: 6 },
      { num: 2, den: 12 },
    ],
  },
  {
    base: { num: 5, den: 6 },
    members: [
      { num: 5, den: 6 },
      { num: 10, den: 12 },
    ],
  },
] as const;

const SUPPORT_FAMILIES = EQUIV_FAMILIES.slice(0, 5); // 1/2, 1/3, 2/3, 1/4, 3/4
const RICH_FAMILIES = EQUIV_FAMILIES.filter((f) => f.members.length >= 3);

function fmtFrac(f: FractionSpec): string {
  return `${f.num}/${f.den}`;
}

const FOOD_ITEMS = [
  'roshi',
  'island fruit tray',
  'banana cake',
  'mango tart',
  'coconut flatbread',
  'tuna pie',
] as const;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportStripMatch(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(SUPPORT_FAMILIES);
  const top = family.base;
  const bottom = rng.pick(family.members.slice(1));
  const scale = bottom.den / top.den;

  return {
    signature: `sup-strip:${fmtFrac(top)}=${fmtFrac(bottom)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Look at the two equivalent fraction strips below. The top strip shows ${fmtFrac(top)}. Write the equivalent fraction shown by the bottom strip.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: top.den,
            shaded: top.num,
            label: fmtFrac(top),
          },
          {
            denominator: bottom.den,
            shaded: bottom.num,
            label: fmtFrac(bottom),
            hideLabel: true,
          },
        ],
        alt: `Two stacked fraction strips of equal length: top bar shows ${top.num} of ${top.den} shaded (${fmtFrac(top)}); bottom bar shows ${bottom.num} of ${bottom.den} shaded with hidden label.`,
      },
      answerLines: 1,
      answer: fmtFrac(bottom),
      workingSteps: [
        `Count the total equal parts in the bottom strip (denominator): ${bottom.den}.`,
        `Count the shaded parts (numerator): ${bottom.num}.`,
        `Since both strips have the same shaded length, ${fmtFrac(top)} = ${fmtFrac(bottom)} (both multiplied by ${scale}).`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMissingNumerator(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(SUPPORT_FAMILIES);
  const base = family.base;
  const target = rng.pick(family.members.slice(1));
  const scale = target.den / base.den;
  const modelStyle = fractionModelStyleFor(target.den, qNum);

  return {
    signature: `sup-miss-num:${fmtFrac(base)}=?/${target.den}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Find the missing numerator to make the fractions equivalent: ${fmtFrac(base)} = ___ / ${target.den}`,
      visual: {
        type: 'fraction-model',
        style: modelStyle,
        denominator: base.den,
        shaded: base.num,
        label: fmtFrac(base),
        compareWith: {
          denominator: target.den,
          shaded: target.num,
          label: fmtFrac(target),
          hideLabel: true,
        },
        alt: `Two equal ${modelStyle} fraction models showing ${fmtFrac(base)} and an equivalent shaded amount divided into ${target.den} equal parts.`,
      },
      answerLines: 1,
      answer: `${target.num} (${fmtFrac(target)})`,
      workingSteps: [
        `Compare denominators: ${base.den} × ${scale} = ${target.den}.`,
        `Multiply the numerator by the same number (${scale}): ${base.num} × ${scale} = ${target.num}.`,
        `So ${fmtFrac(base)} = ${fmtFrac(target)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportContinuePattern(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(RICH_FAMILIES);
  const first = family.members[0];
  const second = family.members[1];
  const third = family.members[2];

  return {
    signature: `sup-pat:${fmtFrac(first)}-${fmtFrac(third)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Continue this equivalent fraction pattern by writing the next fraction: ${fmtFrac(first)}, ${fmtFrac(second)}, ___`,
      answerLines: 1,
      answer: fmtFrac(third),
      workingSteps: [
        `The numerators increase by ${first.num} each step: ${first.num}, ${second.num}, ${third.num}.`,
        `The denominators increase by ${first.den} each step: ${first.den}, ${second.den}, ${third.den}.`,
        `Next equivalent fraction: ${fmtFrac(third)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRoleExplanation(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(SUPPORT_FAMILIES);
  const target = rng.pick(family.members.slice(1));

  return {
    signature: `sup-role:${fmtFrac(target)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Look at the fraction ${fmtFrac(target)} shown in the strip below. What does the denominator (${target.den}) tell us, and what does the numerator (${target.num}) tell us?`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: target.den,
            shaded: target.num,
            label: fmtFrac(target),
          },
        ],
        alt: `Fraction bar divided into ${target.den} equal parts with ${target.num} parts shaded.`,
      },
      answerLines: 2,
      answer: `Denominator ${target.den} = total equal parts in 1 whole; Numerator ${target.num} = shaded parts counted.`,
      workingSteps: [
        `The denominator (${target.den}) shows the whole is split into ${target.den} equal parts.`,
        `The numerator (${target.num}) shows that ${target.num} of those equal parts are shaded.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportContextRoshi(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(
    MALDIVIAN_STUDENTS.filter((name) => name !== studentA),
  );
  const food = rng.pick(FOOD_ITEMS);
  const family = rng.pick(SUPPORT_FAMILIES);
  const base = family.base;
  const target = rng.pick(family.members.slice(1));
  const scale = target.den / base.den;

  return {
    signature: `sup-ctx:${fmtFrac(base)}=${fmtFrac(target)}:${food}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `${studentA} cuts a ${food} into ${base.den} equal pieces and eats ${base.num} (${fmtFrac(base)}). ${studentB} cuts an identical ${food} into ${target.den} equal pieces. How many pieces must ${studentB} eat to have the same amount?`,
      visual: {
        type: 'fraction-model',
        style: 'pie',
        denominator: base.den,
        shaded: base.num,
        label: fmtFrac(base),
        compareWith: {
          denominator: target.den,
          shaded: target.num,
          label: fmtFrac(target),
          hideLabel: true,
        },
        alt: `Two pie models comparing ${fmtFrac(base)} with an equivalent fraction in ${target.den} equal pieces.`,
      },
      answerLines: 2,
      answer: `${target.num} pieces (${fmtFrac(target)})`,
      workingSteps: [
        `Find an equivalent fraction to ${fmtFrac(base)} with denominator ${target.den}.`,
        `Since ${base.den} × ${scale} = ${target.den}, multiply the numerator by ${scale}: ${base.num} × ${scale} = ${target.num}.`,
        `${studentB} must eat ${target.num} pieces (${fmtFrac(target)}).`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMatchChoice(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(SUPPORT_FAMILIES);
  const base = family.base;
  const correct = rng.pick(family.members.slice(1));

  // Build two non-equivalent distractors with denominators in 2..12
  const distractors: FractionSpec[] = [];
  const candidateDistractors: FractionSpec[] = [
    { num: correct.num + 1 <= correct.den - 1 ? correct.num + 1 : 1, den: correct.den },
    { num: base.num + 1, den: Math.min(12, base.den + 2) },
    { num: 2, den: 5 },
    { num: 3, den: 7 },
    { num: 5, den: 8 },
    { num: 4, den: 9 },
    { num: 5, den: 12 },
  ];

  for (const cand of rng.shuffle(candidateDistractors)) {
    if (
      cand.num > 0 &&
      cand.num < cand.den &&
      cand.den >= 2 &&
      cand.den <= 12 &&
      cand.num * base.den !== base.num * cand.den &&
      !distractors.some((d) => d.num === cand.num && d.den === cand.den)
    ) {
      distractors.push(cand);
      if (distractors.length === 2) break;
    }
  }

  const options = rng.shuffle([correct, ...distractors]).map(fmtFrac);

  return {
    signature: `sup-choice:${fmtFrac(base)}->${fmtFrac(correct)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Circle or write the fraction that is equivalent to ${fmtFrac(base)}:   ${options.join(',   ')}`,
      answerLines: 1,
      answer: fmtFrac(correct),
      workingSteps: [
        `Check which fraction simplifies to ${fmtFrac(base)}.`,
        `${fmtFrac(correct)} ÷ ${correct.den / base.den} on top and bottom gives ${fmtFrac(base)}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreStripDiagram(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(EQUIV_FAMILIES);
  const top = family.base;
  const bottom = rng.pick(family.members.slice(1));
  const scale = bottom.den / top.den;

  return {
    signature: `core-strip:${fmtFrac(top)}=${fmtFrac(bottom)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction strip model below to write the equivalent fraction for ${fmtFrac(top)}, and state the multiplier used for both numerator and denominator.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: top.den,
            shaded: top.num,
            label: fmtFrac(top),
          },
          {
            denominator: bottom.den,
            shaded: bottom.num,
            label: fmtFrac(bottom),
            hideLabel: true,
          },
        ],
        alt: `Two stacked equivalent fraction strips: top bar shows ${fmtFrac(top)}; bottom bar has ${bottom.den} equal parts with ${bottom.num} shaded and hidden label.`,
      },
      answerLines: 2,
      answer: `${fmtFrac(bottom)} (×${scale})`,
      workingSteps: [
        `The bottom bar has ${bottom.num} shaded parts out of ${bottom.den} equal parts = ${fmtFrac(bottom)}.`,
        `Both numerator and denominator were multiplied by ${scale}: (${top.num}×${scale})/(${top.den}×${scale}) = ${fmtFrac(bottom)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMissingDenominator(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(EQUIV_FAMILIES);
  const base = family.base;
  const target = rng.pick(family.members.slice(1));
  const scale = target.den / base.den;

  return {
    signature: `core-miss-den:${fmtFrac(base)}=${target.num}/?`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Find the missing denominator in this equivalence: ${fmtFrac(base)} = ${target.num} / ___`,
      answerLines: 1,
      answer: `${target.den} (${fmtFrac(target)})`,
      workingSteps: [
        `Compare numerators: ${base.num} × ${scale} = ${target.num}.`,
        `Multiply the denominator by ${scale}: ${base.den} × ${scale} = ${target.den}.`,
        `So ${fmtFrac(base)} = ${fmtFrac(target)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreEquivalentPattern(qNum: number, rng: Rng): BuiltQuestion {
  // Families with at least 4 members: 1/2, 1/3, 2/3
  const fourPlus = EQUIV_FAMILIES.filter((f) => f.members.length >= 4);
  const family = rng.pick(fourPlus);
  const shown = family.members.slice(0, 3).map(fmtFrac).join(', ');
  const next = family.members[3];

  return {
    signature: `core-pat:${fmtFrac(family.base)}->${fmtFrac(next)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Continue this equivalent fraction pattern (denominators up to 12) and describe the pattern: ${shown}, ___`,
      answerLines: 2,
      answer: fmtFrac(next),
      workingSteps: [
        `Each step adds ${family.base.num} to the numerator and ${family.base.den} to the denominator (equivalent to multiplying ${fmtFrac(family.base)} by 1, 2, 3, 4).`,
        `4th term: (${family.base.num} × 4) / (${family.base.den} × 4) = ${fmtFrac(next)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreGenerateFamily(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(RICH_FAMILIES);
  const base = family.base;
  const others = family.members.slice(1).map(fmtFrac);

  return {
    signature: `core-fam:${fmtFrac(base)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Write two fractions equivalent to ${fmtFrac(base)} using denominators between 2 and 12.`,
      answerLines: 2,
      answer: `Any two of: ${others.join(', ')}`,
      workingSteps: [
        `Multiply both numerator and denominator of ${fmtFrac(base)} by 2 and by 3.`,
        `Valid equivalent fractions with denominators ≤ 12: ${others.join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSimplifyFraction(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(EQUIV_FAMILIES);
  const target = rng.pick(family.members.slice(1));
  const simplified = simplifyFraction(target.num, target.den);
  const d = gcd(target.num, target.den);

  return {
    signature: `core-simp:${fmtFrac(target)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Write ${fmtFrac(target)} as an equivalent fraction in its simplest form.`,
      answerLines: 1,
      answer: simplified.text,
      workingSteps: [
        `Find the greatest common factor of ${target.num} and ${target.den}, which is ${d}.`,
        `Divide numerator and denominator by ${d}: (${target.num} ÷ ${d}) / (${target.den} ÷ ${d}) = ${simplified.text}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreContextFruitTray(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const family = rng.pick(EQUIV_FAMILIES);
  const base = family.base;
  const target = rng.pick(family.members.slice(1));
  const scale = target.den / base.den;

  return {
    signature: `core-ctx:${fmtFrac(base)}=${fmtFrac(target)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `For a family gathering in ${island.display}, ${student} prepares an island fruit tray with ${target.den} equal slices and serves ${target.num} slices. Show that ${fmtFrac(target)} of the tray is equivalent to ${fmtFrac(base)}.`,
      answerLines: 2,
      answer: `${fmtFrac(target)} = ${fmtFrac(base)} (divide numerator and denominator by ${scale})`,
      workingSteps: [
        `Divide both numerator and denominator of ${fmtFrac(target)} by ${scale}.`,
        `${target.num} ÷ ${scale} = ${base.num} and ${target.den} ÷ ${scale} = ${base.den}, so ${fmtFrac(target)} = ${fmtFrac(base)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeEquivalenceChain(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(RICH_FAMILIES);
  const a = family.members[0];
  const b = family.members[1];
  const c = family.members[family.members.length - 1];

  return {
    signature: `chal-chain:${fmtFrac(a)}=${fmtFrac(b)}=${fmtFrac(c)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Complete the equivalent fraction chain: ${fmtFrac(a)} = ___ / ${b.den} = ${c.num} / ___`,
      answerLines: 2,
      answer: `${b.num} and ${c.den} (${fmtFrac(a)} = ${fmtFrac(b)} = ${fmtFrac(c)})`,
      workingSteps: [
        `For the first blank: ${a.den} × ${b.den / a.den} = ${b.den}, so ${a.num} × ${b.den / a.den} = ${b.num}.`,
        `For the second blank: ${a.num} × ${c.num / a.num} = ${c.num}, so ${a.den} × ${c.num / a.num} = ${c.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeThreeBarVisual(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(RICH_FAMILIES);
  const first = family.members[0];
  const second = family.members[1];
  const third = family.members[2];

  return {
    signature: `chal-3bar:${fmtFrac(first)}-${fmtFrac(third)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `The three strips below represent the same shaded amount. Identify the hidden equivalent fraction on the bottom strip and explain how the numerator and denominator change from the top strip.`,
      visual: {
        type: 'fraction-bar',
        bars: [
          {
            denominator: first.den,
            shaded: first.num,
            label: fmtFrac(first),
          },
          {
            denominator: second.den,
            shaded: second.num,
            label: fmtFrac(second),
          },
          {
            denominator: third.den,
            shaded: third.num,
            label: fmtFrac(third),
            hideLabel: true,
          },
        ],
        alt: `Three stacked equivalent fraction strips showing ${fmtFrac(first)}, ${fmtFrac(second)}, and a bottom strip with ${third.num} of ${third.den} parts shaded and hidden label.`,
      },
      answerLines: 2,
      answer: `${fmtFrac(third)} (both multiplied by ${third.den / first.den})`,
      workingSteps: [
        `The bottom bar has ${third.den} equal parts with ${third.num} shaded, giving ${fmtFrac(third)}.`,
        `From ${fmtFrac(first)} to ${fmtFrac(third)}, each part was split into ${third.den / first.den} smaller equal parts, multiplying both numerator and denominator by ${third.den / first.den}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOddOneOut(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(RICH_FAMILIES);
  const threeEquiv = family.members.slice(0, 3);
  const base = family.base;

  // Pick a plausible non-equivalent fraction with denominator in 4..12
  const oddCandidates: FractionSpec[] = [
    { num: base.num + 1, den: base.den + 2 },
    { num: base.num + 2, den: Math.min(12, base.den + 3) },
    { num: 5, den: 8 },
    { num: 5, den: 9 },
    { num: 7, den: 10 },
    { num: 7, den: 12 },
    { num: 4, den: 7 },
  ].filter(
    (c) =>
      c.num > 0 &&
      c.num < c.den &&
      c.den >= 2 &&
      c.den <= 12 &&
      c.num * base.den !== base.num * c.den,
  );
  const odd = rng.pick(oddCandidates);
  const list = rng.shuffle([...threeEquiv, odd]).map(fmtFrac);

  return {
    signature: `chal-odd:${fmtFrac(base)}:odd-${fmtFrac(odd)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Three of these fractions are equivalent and one is the odd one out: ${list.join(', ')}. Which fraction does NOT belong, and why?`,
      answerLines: 2,
      answer: `${fmtFrac(odd)} (the other three all equal ${fmtFrac(base)})`,
      workingSteps: [
        `Simplify each fraction: ${threeEquiv.map(fmtFrac).join(', ')} all simplify to ${fmtFrac(base)}.`,
        `${fmtFrac(odd)} does not simplify to ${fmtFrac(base)}, so it is the odd one out.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingInteriorPattern(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const fourPlus = EQUIV_FAMILIES.filter((f) => f.members.length >= 4);
  const family = rng.pick(fourPlus);
  const seq = family.members.slice(0, 4);
  const hideIdx = rng.pick([1, 2] as const);
  const hidden = seq[hideIdx];
  const display = seq
    .map((f, idx) => (idx === hideIdx ? '___' : fmtFrac(f)))
    .join(', ');

  return {
    signature: `chal-midpat:${fmtFrac(family.base)}:h${hideIdx}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `Find the missing equivalent fraction in this pattern and state the rule: ${display}`,
      answerLines: 2,
      answer: fmtFrac(hidden),
      workingSteps: [
        `Every term is equivalent to ${fmtFrac(family.base)}, multiplying top and bottom by 1, 2, 3, 4.`,
        `Term ${hideIdx + 1}: (${family.base.num} × ${hideIdx + 1}) / (${family.base.den} × ${hideIdx + 1}) = ${fmtFrac(hidden)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRoleReasoning(qNum: number, rng: Rng): BuiltQuestion {
  const family = rng.pick(EQUIV_FAMILIES);
  const base = family.base;
  const target = rng.pick(family.members.slice(1));
  const scale = target.den / base.den;

  return {
    signature: `chal-reason:${fmtFrac(base)}=${fmtFrac(target)}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `A classmate says "${fmtFrac(target)} must be bigger than ${fmtFrac(base)} because ${target.num} and ${target.den} are larger numbers." Explain why they are mistaken using the roles of the numerator and denominator.`,
      answerLines: 3,
      answer: `They are equal (${fmtFrac(base)} = ${fmtFrac(target)}): the denominator is ${scale}× larger (pieces are ${scale}× smaller) and the numerator is ${scale}× larger (${scale}× as many pieces).`,
      workingSteps: [
        `Increasing the denominator from ${base.den} to ${target.den} splits each piece into ${scale} smaller equal parts.`,
        `Increasing the numerator from ${base.num} to ${target.num} takes ${scale} times as many of those smaller parts, covering the exact same total amount.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeContextCompare(qNum: number, rng: Rng): BuiltQuestion {
  const studentA = rng.pick(MALDIVIAN_STUDENTS);
  const studentB = rng.pick(
    MALDIVIAN_STUDENTS.filter((name) => name !== studentA),
  );
  const food = rng.pick(FOOD_ITEMS);
  const family = rng.pick(EQUIV_FAMILIES);
  const base = family.base;
  const target = rng.pick(family.members.slice(1));
  const scale = target.den / base.den;

  return {
    signature: `chal-ctx:${fmtFrac(base)}-${fmtFrac(target)}:${food}`,
    question: {
      id: `naf414-q${qNum}`,
      number: qNum,
      prompt: `${studentA} eats ${fmtFrac(base)} of a ${food}. ${studentB} cuts an identical ${food} into ${target.den} equal pieces and eats ${target.num} pieces. Did they eat the same amount? Prove your answer using equivalent fractions.`,
      answerLines: 2,
      answer: `Yes — ${fmtFrac(base)} = ${fmtFrac(target)}`,
      workingSteps: [
        `Convert ${fmtFrac(base)} to denominator ${target.den}: (${base.num} × ${scale}) / (${base.den} × ${scale}) = ${fmtFrac(target)}.`,
        `Both students ate the exact same fraction of a ${food}.`,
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
    buildSupportStripMatch,
    buildSupportMissingNumerator,
    buildSupportContinuePattern,
    buildSupportRoleExplanation,
    buildSupportContextRoshi,
    buildSupportMatchChoice,
  ],
  core: [
    buildCoreStripDiagram,
    buildCoreMissingDenominator,
    buildCoreEquivalentPattern,
    buildCoreGenerateFamily,
    buildCoreSimplifyFraction,
    buildCoreContextFruitTray,
  ],
  challenge: [
    buildChallengeEquivalenceChain,
    buildChallengeThreeBarVisual,
    buildChallengeOddOneOut,
    buildChallengeMissingInteriorPattern,
    buildChallengeRoleReasoning,
    buildChallengeContextCompare,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use the fraction strip diagrams and multiplication patterns to find equivalent fractions (denominators 2–12).',
  core:
    'Generate equivalent fraction families across denominators 2 to 12, find missing numbers, and simplify fractions.',
  challenge:
    'Complete equivalence chains, spot non-equivalent fractions, and explain how numerators and denominators work together.',
};

export const naf414Generator: GeneratorModule = {
  outcomeCode: 'NAF414',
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
        'How does a fraction strip diagram prove that 2/3 and 4/6 are equivalent fractions?',
        'Why must we multiply or divide BOTH the numerator and the denominator by the same number to keep a fraction equivalent?',
        'How many fractions equivalent to 1/2 can you write using denominators from 2 to 12?',
      ],
    };
  },
};
