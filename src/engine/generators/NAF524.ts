import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
import { formatScaledDecimal } from '../fractions';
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
 * NAF524 (Grade 5 — Fractions and decimals (F), NIE p. 52):
 * "Apply the knowledge of decimals to create, describe and continue number sequences."
 *
 * Covers:
 * - Continuing ascending & descending decimal sequences (tenths & hundredths,
 *   e.g. 0.2, 0.4, 0.6, 0.8, 1.0)
 * - Filling missing interior, trailing, and starting decimal terms
 * - Stating decimal sequence rules
 * - Visualizing decimal jumps on `number-line`
 * - Non-uniform / alternating decimal patterns & Maldivian MVR / temperature contexts
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng, pass: number) => BuiltQuestion;

function buildArithSeq(startH: number, stepH: number, length: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < length; i++) {
    out.push(startH + i * stepH);
  }
  return out;
}

function fmtSeq(valH: number, dp: 1 | 2): string {
  return dp === 1
    ? formatScaledDecimal(Math.round(valH / 10), 1, false)
    : formatScaledDecimal(valH, 2, false);
}

function formatRule(stepH: number, dp: 1 | 2): string {
  const absStep = Math.abs(stepH);
  const stepStr = fmtSeq(absStep, dp);
  return stepH >= 0 ? `+${stepStr}` : `−${stepStr}`;
}

function buildTickLabelsFromH(
  minH: number,
  maxH: number,
  stepH: number,
  dp: 1 | 2,
): Record<string, string> {
  const labels: Record<string, string> = {};
  for (let v = minH; v <= maxH; v += stepH) {
    const key = formatScaledDecimal(v, 2, true);
    labels[key] = fmtSeq(v, dp);
  }
  return labels;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (Tenths: +0.1, +0.2, +0.5, -0.1, -0.2)
// ---------------------------------------------------------------------------

function buildSupportContinueAscTenths(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([10, 20, 50] as const); // 0.1, 0.2, 0.5
  const startH = rng.int(1, 9) * 10;
  const seq = buildArithSeq(startH, stepH, 6);
  const shown = seq
    .slice(0, 4)
    .map((v) => fmtSeq(v, 1))
    .join(', ');
  const nextTwo = `${fmtSeq(seq[4], 1)}, ${fmtSeq(seq[5], 1)}`;
  const stepStr = fmtSeq(stepH, 1);

  return {
    signature: `sup-cont-asc:${startH}:+${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Continue the decimal sequence by writing the next two terms: ${shown}, ___, ___`,
      answerLines: 1,
      answer: nextTwo,
      workingSteps: [
        `Each term increases by ${stepStr} (rule: +${stepStr}).`,
        `${fmtSeq(seq[3], 1)} + ${stepStr} = ${fmtSeq(seq[4], 1)}, then ${fmtSeq(seq[4], 1)} + ${stepStr} = ${fmtSeq(seq[5], 1)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportStateRuleTenths(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([10, 20, 30, 50] as const);
  const startH = rng.int(2, 12) * 10;
  const seq = buildArithSeq(startH, stepH, 5);
  const stepStr = fmtSeq(stepH, 1);

  return {
    signature: `sup-rule:${startH}:+${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Describe the rule for this decimal number sequence: ${seq.map((v) => fmtSeq(v, 1)).join(', ')}`,
      answerLines: 1,
      answer: `Add ${stepStr} (+${stepStr})`,
      workingSteps: [
        `Find the difference between consecutive terms: ${fmtSeq(seq[1], 1)} − ${fmtSeq(seq[0], 1)} = ${stepStr}.`,
        `The rule is add ${stepStr} (+${stepStr}) each time.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLineTenths(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([20, 50] as const); // +0.2 or +0.5
  const startH = stepH === 20 ? rng.int(1, 5) * 20 : rng.int(1, 4) * 50;
  const seq = buildArithSeq(startH, stepH, 4); // 3 jumps
  const minH = Math.max(0, startH - stepH);
  const maxH = seq[3] + stepH;
  const label = formatRule(stepH, 1);

  return {
    signature: `sup-nl:${startH}:+${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Follow the ${label} jumps on the number line starting at ${fmtSeq(seq[0], 1)}. What is the missing decimal at ?`,
      visual: {
        type: 'number-line',
        min: minH / 100,
        max: maxH / 100,
        step: stepH / 100,
        tickLabels: buildTickLabelsFromH(minH, maxH, stepH, 1),
        jumps: [
          { from: seq[0] / 100, to: seq[1] / 100, label },
          { from: seq[1] / 100, to: seq[2] / 100, label },
          { from: seq[2] / 100, to: seq[3] / 100, label },
        ],
        markers: [{ value: seq[3] / 100, label: '?', hidden: true }],
        alt: `Number line showing three ${label} jumps starting at ${fmtSeq(seq[0], 1)} and landing at a hidden decimal.`,
      },
      answerLines: 1,
      answer: fmtSeq(seq[3], 1),
      workingSteps: [
        `Count on by ${fmtSeq(stepH, 1)}: ${fmtSeq(seq[0], 1)} → ${fmtSeq(seq[1], 1)} → ${fmtSeq(seq[2], 1)}.`,
        `Final jump: ${fmtSeq(seq[2], 1)} + ${fmtSeq(stepH, 1)} = ${fmtSeq(seq[3], 1)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMissingInteriorTenths(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const stepH = rng.pick([10, 20, 50] as const);
  const startH = rng.int(3, 14) * 10;
  const seq = buildArithSeq(startH, stepH, 5);
  const hideIdx = rng.pick([2, 3] as const);
  const display = seq
    .map((v, idx) => (idx === hideIdx ? '___' : fmtSeq(v, 1)))
    .join(', ');

  return {
    signature: `sup-miss:${startH}:+${stepH}:h${hideIdx}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Write the missing decimal in this sequence: ${display}`,
      answerLines: 1,
      answer: fmtSeq(seq[hideIdx], 1),
      workingSteps: [
        `Rule: +${fmtSeq(stepH, 1)} each term.`,
        `Missing term: ${fmtSeq(seq[hideIdx - 1], 1)} + ${fmtSeq(stepH, 1)} = ${fmtSeq(seq[hideIdx], 1)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDescendingTenths(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([-10, -20, -50] as const);
  const absStep = Math.abs(stepH);
  const endH = rng.int(1, 6) * 10;
  const startH = endH + absStep * 5;
  const seq = buildArithSeq(startH, stepH, 6);
  const shown = seq
    .slice(0, 4)
    .map((v) => fmtSeq(v, 1))
    .join(', ');
  const nextTwo = `${fmtSeq(seq[4], 1)}, ${fmtSeq(seq[5], 1)}`;

  return {
    signature: `sup-desc:${startH}:${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Continue this decreasing decimal sequence by writing the next two terms: ${shown}, ___, ___`,
      answerLines: 1,
      answer: nextTwo,
      workingSteps: [
        `Rule: subtract ${fmtSeq(absStep, 1)} (−${fmtSeq(absStep, 1)}) each step.`,
        `${fmtSeq(seq[3], 1)} − ${fmtSeq(absStep, 1)} = ${fmtSeq(seq[4], 1)}, then − ${fmtSeq(absStep, 1)} = ${fmtSeq(seq[5], 1)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportContextPlantGrowth(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const stepH = rng.pick([20, 30, 50] as const);
  const startH = rng.int(10, 25) * 10;
  const seq = buildArithSeq(startH, stepH, 5);

  return {
    signature: `sup-ctx:${startH}:+${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `${student} measures a mango seedling each week. Its height starts at ${fmtSeq(seq[0], 1)} cm in Week 1 and grows by ${fmtSeq(stepH, 1)} cm each week (${seq.slice(0, 3).map((v) => fmtSeq(v, 1)).join(', ')}, ...). What is its height in Week 5?`,
      answerLines: 2,
      answer: `${fmtSeq(seq[4], 1)} cm`,
      workingSteps: [
        `Rule: +${fmtSeq(stepH, 1)} cm per week.`,
        `Week 4 = ${fmtSeq(seq[3], 1)} cm, Week 5 = ${fmtSeq(seq[4], 1)} cm.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (2 d.p. sequences, ascending & descending, number line)
// ---------------------------------------------------------------------------

function buildCoreMissingInteriorAsc2dp(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([5, 12, 15, 25] as const); // 0.05, 0.12, 0.15, 0.25
  const startH = rng.int(1, 5) * 100 + rng.pick([5, 10, 15, 20, 25, 35]);
  const seq = buildArithSeq(startH, stepH, 5);
  const hideIdx = rng.pick([2, 3] as const);
  const display = seq
    .map((v, idx) => (idx === hideIdx ? '___' : fmtSeq(v, 2)))
    .join(', ');

  return {
    signature: `core-miss-asc:${startH}:+${stepH}:h${hideIdx}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Find the missing decimal in this increasing sequence: ${display}`,
      answerLines: 1,
      answer: fmtSeq(seq[hideIdx], 2),
      workingSteps: [
        `Find the step from adjacent terms: ${fmtSeq(seq[1], 2)} − ${fmtSeq(seq[0], 2)} = ${fmtSeq(stepH, 2)} (rule: +${fmtSeq(stepH, 2)}).`,
        `Missing term: ${fmtSeq(seq[hideIdx - 1], 2)} + ${fmtSeq(stepH, 2)} = ${fmtSeq(seq[hideIdx], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMissingInteriorDesc2dp(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const absStep = rng.pick([15, 25, 35, 12] as const);
  const endH = rng.int(1, 3) * 100 + rng.pick([10, 20, 25, 40]);
  const startH = endH + absStep * 4;
  const seq = buildArithSeq(startH, -absStep, 5);
  const hideIdx = rng.pick([1, 2, 3] as const);
  const display = seq
    .map((v, idx) => (idx === hideIdx ? '___' : fmtSeq(v, 2)))
    .join(', ');

  return {
    signature: `core-miss-desc:${startH}:-${absStep}:h${hideIdx}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Find the missing decimal in this decreasing sequence: ${display}`,
      answerLines: 1,
      answer: fmtSeq(seq[hideIdx], 2),
      workingSteps: [
        `Rule: subtract ${fmtSeq(absStep, 2)} (−${fmtSeq(absStep, 2)}) each term.`,
        `Missing term: ${fmtSeq(seq[hideIdx - 1], 2)} − ${fmtSeq(absStep, 2)} = ${fmtSeq(seq[hideIdx], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreRuleAndNextTwo2dp(qNum: number, rng: Rng): BuiltQuestion {
  const isDesc = rng.bool(0.4);
  const absStep = rng.pick([15, 25, 40, 18] as const);
  const stepH = isDesc ? -absStep : absStep;
  const startH = isDesc
    ? rng.int(1, 2) * 100 + absStep * 5 + 20
    : rng.int(1, 4) * 100 + rng.pick([5, 10, 25, 30]);
  const seq = buildArithSeq(startH, stepH, 6);
  const shown = seq
    .slice(0, 4)
    .map((v) => fmtSeq(v, 2))
    .join(', ');
  const rule = formatRule(stepH, 2);
  const nextTwo = `${fmtSeq(seq[4], 2)}, ${fmtSeq(seq[5], 2)}`;

  return {
    signature: `core-rule2:${startH}:${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `State the rule and write the next two terms: ${shown}, ___, ___`,
      answerLines: 2,
      answer: `Rule: ${rule}; Next: ${nextTwo}`,
      workingSteps: [
        `Compare consecutive terms: the rule is ${rule}.`,
        `Next two terms: ${nextTwo}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreNumberLine2dpJumps(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([25, 15] as const); // +0.25 or +0.15
  const startH = stepH === 25 ? rng.int(4, 12) * 25 : rng.int(4, 10) * 15;
  const seq = buildArithSeq(startH, stepH, 4); // 3 jumps
  const minH = startH;
  const maxH = seq[3] + stepH;
  const label = formatRule(stepH, 2);

  return {
    signature: `core-nl-2dp:${startH}:+${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Each jump on the number line adds ${fmtSeq(stepH, 2)} starting from ${fmtSeq(seq[0], 2)}. Find the missing decimal at ?`,
      visual: {
        type: 'number-line',
        min: minH / 100,
        max: maxH / 100,
        step: stepH / 100,
        tickLabels: buildTickLabelsFromH(minH, maxH, stepH, 2),
        jumps: [
          { from: seq[0] / 100, to: seq[1] / 100, label },
          { from: seq[1] / 100, to: seq[2] / 100, label },
          { from: seq[2] / 100, to: seq[3] / 100, label },
        ],
        markers: [{ value: seq[3] / 100, label: '?', hidden: true }],
        alt: `Number line showing three ${label} jumps starting at ${fmtSeq(seq[0], 2)} to a hidden marker.`,
      },
      answerLines: 2,
      answer: fmtSeq(seq[3], 2),
      workingSteps: [
        `Follow the ${label} jumps: ${fmtSeq(seq[0], 2)} → ${fmtSeq(seq[1], 2)} → ${fmtSeq(seq[2], 2)}.`,
        `3rd jump lands at ${fmtSeq(seq[2], 2)} + ${fmtSeq(stepH, 2)} = ${fmtSeq(seq[3], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMissingFirstTerm(qNum: number, rng: Rng): BuiltQuestion {
  const isDesc = rng.bool(0.5);
  const absStep = rng.pick([15, 25, 35, 20] as const);
  const stepH = isDesc ? -absStep : absStep;
  const startH = isDesc
    ? rng.int(2, 4) * 100 + absStep * 4
    : rng.int(1, 5) * 100 + rng.pick([10, 15, 25, 45]);
  const seq = buildArithSeq(startH, stepH, 5);
  const shown = seq
    .slice(1)
    .map((v) => fmtSeq(v, 2))
    .join(', ');

  return {
    signature: `core-first:${startH}:${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Work backwards to find the missing first term of this decimal sequence: ___, ${shown}`,
      answerLines: 1,
      answer: fmtSeq(seq[0], 2),
      workingSteps: [
        `Forward rule is ${formatRule(stepH, 2)}, so work backwards using ${formatRule(-stepH, 2)}.`,
        `First term: ${fmtSeq(seq[1], 2)} ${isDesc ? '+' : '−'} ${fmtSeq(absStep, 2)} = ${fmtSeq(seq[0], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrSavingsContext(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const startH = rng.pick([500, 750, 1000, 1250]); // MVR 5.00 .. 12.50
  const stepH = rng.pick([225, 250, 350, 425]); // MVR 2.25 .. 4.25
  const seq = buildArithSeq(startH, stepH, 6);

  return {
    signature: `core-mvr-sav:${startH}:+${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `For a school trip in ${island.display}, ${student} saves ${formatMvr(seq[0] / 100)} in Week 1 and increases the total savings by ${formatMvr(stepH / 100)} each week (${seq.slice(0, 3).map((v) => formatMvr(v / 100)).join(', ')}, ...). How much will ${student} have saved by Week 6?`,
      answerLines: 2,
      answer: formatMvr(seq[5] / 100),
      workingSteps: [
        `Rule: add ${formatMvr(stepH / 100)} each week.`,
        `Week 4 = ${formatMvr(seq[3] / 100)}, Week 5 = ${formatMvr(seq[4] / 100)}, Week 6 = ${formatMvr(seq[5] / 100)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeDistantTerm(qNum: number, rng: Rng): BuiltQuestion {
  const stepH = rng.pick([15, 25, 35, 45] as const);
  const startH = rng.int(1, 5) * 100 + rng.pick([5, 10, 20, 25]);
  const targetPos = rng.pick([8, 10] as const);
  const seq = buildArithSeq(startH, stepH, targetPos);
  const shown = seq
    .slice(0, 4)
    .map((v) => fmtSeq(v, 2))
    .join(', ');

  return {
    signature: `chal-dist:${startH}:+${stepH}:t${targetPos}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Find the ${targetPos}th term of this decimal sequence: ${shown}, ...`,
      answerLines: 2,
      answer: fmtSeq(seq[targetPos - 1], 2),
      workingSteps: [
        `Rule: +${fmtSeq(stepH, 2)} each step. From the 1st term to the ${targetPos}th term there are ${targetPos - 1} steps.`,
        `${fmtSeq(startH, 2)} + (${targetPos - 1} × ${fmtSeq(stepH, 2)}) = ${fmtSeq(startH, 2)} + ${fmtSeq((targetPos - 1) * stepH, 2)} = ${fmtSeq(seq[targetPos - 1], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeGrowingStepPattern(qNum: number, rng: Rng): BuiltQuestion {
  // Non-uniform step: +d, +2d, +3d, +4d, +5d
  const baseStepH = rng.pick([5, 10, 15] as const); // 0.05, 0.10, 0.15
  const startH = rng.int(1, 4) * 100 + rng.pick([0, 10, 20, 25]);
  const seq = [startH];
  for (let k = 1; k <= 5; k++) {
    seq.push(seq[k - 1] + k * baseStepH);
  }
  const shown = seq
    .slice(0, 4)
    .map((v) => fmtSeq(v, 2))
    .join(', ');
  const nextTwo = `${fmtSeq(seq[4], 2)}, ${fmtSeq(seq[5], 2)}`;

  return {
    signature: `chal-grow:${startH}:${baseStepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Look at how the difference grows between terms: ${shown}, ___, ___. Find the next two terms and describe the pattern.`,
      answerLines: 2,
      answer: nextTwo,
      workingSteps: [
        `Differences are +${fmtSeq(baseStepH, 2)}, +${fmtSeq(2 * baseStepH, 2)}, +${fmtSeq(3 * baseStepH, 2)} (increasing by ${fmtSeq(baseStepH, 2)} each time).`,
        `Next two jumps: +${fmtSeq(4 * baseStepH, 2)} → ${fmtSeq(seq[4], 2)}, then +${fmtSeq(5 * baseStepH, 2)} → ${fmtSeq(seq[5], 2)}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeSpotWrongTerm(qNum: number, rng: Rng): BuiltQuestion {
  const absStep = rng.pick([15, 25, 30, 18] as const);
  const isDesc = rng.bool(0.5);
  const stepH = isDesc ? -absStep : absStep;
  const startH = isDesc
    ? rng.int(2, 4) * 100 + absStep * 5
    : rng.int(1, 4) * 100 + rng.pick([10, 15, 25]);
  const seq = buildArithSeq(startH, stepH, 5);
  const wrongIdx = 3; // 4th term
  const wrongH = seq[wrongIdx] + (isDesc ? -10 : 10);
  const displayed = seq
    .map((v, idx) => (idx === wrongIdx ? fmtSeq(wrongH, 2) : fmtSeq(v, 2)))
    .join(', ');

  return {
    signature: `chal-wrong:${startH}:${stepH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `One term in this decimal sequence is wrong: ${displayed}. Identify the wrong term and write the correct decimal.`,
      answerLines: 2,
      answer: `${fmtSeq(wrongH, 2)} should be ${fmtSeq(seq[wrongIdx], 2)}`,
      workingSteps: [
        `From the first three terms, the rule is ${formatRule(stepH, 2)}.`,
        `Applying ${formatRule(stepH, 2)} to ${fmtSeq(seq[2], 2)} gives ${fmtSeq(seq[wrongIdx], 2)}, not ${fmtSeq(wrongH, 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNumberLineDesc2dp(qNum: number, rng: Rng): BuiltQuestion {
  const absStep = rng.pick([25, 15] as const);
  const endH = absStep === 25 ? rng.int(4, 10) * 25 : rng.int(4, 9) * 15;
  const startH = endH + absStep * 3;
  const seq = buildArithSeq(startH, -absStep, 4);
  const minH = endH - absStep;
  const maxH = startH;
  const label = formatRule(-absStep, 2);

  return {
    signature: `chal-nl-desc:${startH}:-${absStep}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `Follow the three backward ${label} jumps on the number line starting at ${fmtSeq(seq[0], 2)}. What is the final landing decimal at ?`,
      visual: {
        type: 'number-line',
        min: minH / 100,
        max: maxH / 100,
        step: absStep / 100,
        tickLabels: buildTickLabelsFromH(minH, maxH, absStep, 2),
        jumps: [
          { from: seq[0] / 100, to: seq[1] / 100, label },
          { from: seq[1] / 100, to: seq[2] / 100, label },
          { from: seq[2] / 100, to: seq[3] / 100, label },
        ],
        markers: [{ value: seq[3] / 100, label: '?', hidden: true }],
        alt: `Number line showing three backward ${label} jumps starting at ${fmtSeq(seq[0], 2)} to a hidden marker.`,
      },
      answerLines: 2,
      answer: fmtSeq(seq[3], 2),
      workingSteps: [
        `Subtract ${fmtSeq(absStep, 2)} three times: ${fmtSeq(seq[0], 2)} → ${fmtSeq(seq[1], 2)} → ${fmtSeq(seq[2], 2)} → ${fmtSeq(seq[3], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeAlternatingRule(qNum: number, rng: Rng): BuiltQuestion {
  const pair = rng.pick([
    { addH: 40, subH: 15 },
    { addH: 50, subH: 20 },
    { addH: 35, subH: 10 },
    { addH: 45, subH: 15 },
  ] as const);
  const startH = rng.int(1, 4) * 100 + rng.pick([10, 20, 25]);
  const seq = [startH];
  for (let i = 1; i < 6; i++) {
    const prev = seq[i - 1];
    seq.push(i % 2 === 1 ? prev + pair.addH : prev - pair.subH);
  }
  const shown = seq
    .slice(0, 4)
    .map((v) => fmtSeq(v, 2))
    .join(', ');
  const nextTwo = `${fmtSeq(seq[4], 2)}, ${fmtSeq(seq[5], 2)}`;

  return {
    signature: `chal-alt:${startH}:+${pair.addH}-${pair.subH}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `This decimal sequence uses an alternating rule (+${fmtSeq(pair.addH, 2)}, then −${fmtSeq(pair.subH, 2)}): ${shown}, ___, ___. Find the next two terms.`,
      answerLines: 2,
      answer: nextTwo,
      workingSteps: [
        `5th term (+${fmtSeq(pair.addH, 2)}): ${fmtSeq(seq[3], 2)} + ${fmtSeq(pair.addH, 2)} = ${fmtSeq(seq[4], 2)}.`,
        `6th term (−${fmtSeq(pair.subH, 2)}): ${fmtSeq(seq[4], 2)} − ${fmtSeq(pair.subH, 2)} = ${fmtSeq(seq[5], 2)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTempTargetDay(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const startH = rng.pick([2820, 2850, 2910, 2940]); // 28.20 .. 29.40°C
  const stepH = rng.pick([25, 30, 35]); // +0.25 .. +0.35°C per day
  const targetDay = rng.pick([6, 7] as const);
  const seq = buildArithSeq(startH, stepH, targetDay);

  return {
    signature: `chal-temp:${startH}:+${stepH}:d${targetDay}`,
    question: {
      id: `naf524-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, the noon temperature rises by ${fmtSeq(stepH, 2)}°C each day, starting at ${fmtSeq(seq[0], 2)}°C on Day 1 (${seq.slice(0, 3).map((v) => `${fmtSeq(v, 2)}°C`).join(', ')}, ...). On which day does the temperature reach ${fmtSeq(seq[targetDay - 1], 2)}°C?`,
      answerLines: 2,
      answer: `Day ${targetDay}`,
      workingSteps: [
        `Total increase needed: ${fmtSeq(seq[targetDay - 1], 2)} − ${fmtSeq(seq[0], 2)} = ${fmtSeq((targetDay - 1) * stepH, 2)}°C.`,
        `Number of +${fmtSeq(stepH, 2)}°C steps: ${(targetDay - 1) * stepH} ÷ ${stepH} = ${targetDay - 1} steps after Day 1 → Day ${targetDay}.`,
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
    buildSupportContinueAscTenths,
    buildSupportStateRuleTenths,
    buildSupportNumberLineTenths,
    buildSupportMissingInteriorTenths,
    buildSupportDescendingTenths,
    buildSupportContextPlantGrowth,
  ],
  core: [
    buildCoreMissingInteriorAsc2dp,
    buildCoreMissingInteriorDesc2dp,
    buildCoreRuleAndNextTwo2dp,
    buildCoreNumberLine2dpJumps,
    buildCoreMissingFirstTerm,
    buildCoreMvrSavingsContext,
  ],
  challenge: [
    buildChallengeDistantTerm,
    buildChallengeGrowingStepPattern,
    buildChallengeSpotWrongTerm,
    buildChallengeNumberLineDesc2dp,
    buildChallengeAlternatingRule,
    buildChallengeTempTargetDay,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Identify the tenths rule in each decimal sequence, follow the number-line jumps, and fill in the missing terms.',
  core:
    'Find missing terms in increasing and decreasing 2-decimal-place sequences, state each rule, and work backwards when the first term is missing.',
  challenge:
    'Predict distant terms, analyse growing and alternating decimal step rules, and spot errors in decimal sequences.',
};

export const naf524Generator: GeneratorModule = {
  outcomeCode: 'NAF524',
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
      const builderIdx = i % builders.length;
      const pass = Math.floor(i / builders.length);
      const builder = builders[builderIdx];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 30; attempt++) {
        const candidate = builder(i + 1, rng, pass);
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
          const candidate = fallbackBuilder(i + 1, rng, pass + 1);
          if (
            !seenSignatures.has(candidate.signature) &&
            !seenPrompts.has(candidate.question.prompt)
          ) {
            chosen = candidate;
            break;
          }
        }
      }

      if (!chosen) {
        chosen = builder(i + 1, rng, pass + 2);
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
        'In the sequence 0.2, 0.4, 0.6, 0.8, ___, why is the next term 1.0 and not 0.10?',
        'How can you find the 10th term of a decimal sequence without listing every single term?',
        'Create your own decreasing 2-decimal-place sequence of 5 terms and explain its rule.',
      ],
    };
  },
};
