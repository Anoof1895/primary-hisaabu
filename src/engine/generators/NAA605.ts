import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import {
  addFractions,
  formatScaledDecimal,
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

/**
 * NAA605 (Grade 6 — Algebra (A), NIE p. 53):
 * "Continue and create patterns involving integers, fractions and decimals
 * and describe the rule used to create the sequence."
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function formatRule(stepText: string, positive: boolean): string {
  return positive ? `Add ${stepText}` : `Subtract ${stepText}`;
}

function buildScaledSeq(
  startScaled: number,
  stepScaled: number,
  count: number,
  dp: number,
  trimTrailing = true,
): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(formatScaledDecimal(startScaled + i * stepScaled, dp, trimTrailing));
  }
  return out;
}

function buildFractionSeq(
  startNum: number,
  stepNum: number,
  den: number,
  count: number,
): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(toMixedNumber(startNum + i * stepNum, den).text);
  }
  return out;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (constant-step integers, simple 1-d.p. decimals & fractions)
// ---------------------------------------------------------------------------

function buildSupportIntNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const step = rng.pick([2, 3, 4] as const);
  const start = -rng.int(2, 4) * step; // negative start, crosses 0
  const terms = Array.from({ length: 6 }, (_, i) => start + i * step);
  const tickLabels: Record<string, string> = {};
  for (let i = 0; i < 6; i++) {
    tickLabels[String(i)] = String(terms[i]);
  }

  return {
    signature: `sup-nl-int:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Look at the integer pattern shown on the number line. Find the missing value marked ? and write the term-to-term rule.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 5,
        step: 1,
        tickLabels,
        jumps: [
          { from: 0, to: 1, label: `+${step}` },
          { from: 1, to: 2, label: `+${step}` },
          { from: 2, to: 3, label: `+${step}` },
        ],
        markers: [{ value: 4, label: '?', hidden: true }],
        alt: `Number line showing integer sequence starting at ${terms[0]} increasing by ${step} each time with a hidden marker at the 5th term.`,
      },
      answerLines: 2,
      answer: `${terms[4]}; Rule: Add ${step}`,
      workingSteps: [
        `Each jump increases by ${step}: ${terms[0]}, ${terms[1]}, ${terms[2]}, ${terms[3]}.`,
        `Add ${step} to ${terms[3]} to get ${terms[4]}. Rule: Add ${step}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportNegativeIntContinue(qNum: number, rng: Rng): BuiltQuestion {
  const increasing = rng.bool();
  const mag = rng.pick([2, 3, 4, 5] as const);
  const step = increasing ? mag : -mag;
  const start = increasing ? rng.int(-12, -4) : rng.int(4, 12);
  const terms = Array.from({ length: 6 }, (_, i) => start + i * step);
  const rule = formatRule(String(mag), increasing);

  return {
    signature: `sup-neg-int:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Continue this integer sequence by writing the next two terms, and describe the rule: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (Rule: ${rule})`,
      workingSteps: [
        `Find the difference between consecutive terms: ${terms[1]} − (${terms[0]}) = ${step > 0 ? `+${step}` : step}.`,
        `Continue applying "${rule}": ${terms[3]} ${increasing ? '+' : '−'} ${mag} = ${terms[4]}, then ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSimpleDecimalContinue(qNum: number, rng: Rng): BuiltQuestion {
  const increasing = rng.bool();
  const magTenths = rng.pick([2, 3, 4, 5] as const);
  const stepScaled = increasing ? magTenths : -magTenths;
  const startScaled = increasing ? rng.int(1, 15) : rng.int(25, 48);
  const terms = buildScaledSeq(startScaled, stepScaled, 6, 1, false);
  const stepText = formatScaledDecimal(magTenths, 1, false);
  const rule = formatRule(stepText, increasing);

  return {
    signature: `sup-dec:${startScaled}:${stepScaled}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Write the next two terms in this decimal pattern and state the rule: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (Rule: ${rule})`,
      workingSteps: [
        `Each term changes by ${increasing ? '+' : '−'}${stepText}.`,
        `Next two terms: ${terms[4]} and ${terms[5]}. Rule: ${rule}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportSimpleFractionContinue(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 4, startNum: 1, stepNum: 1 },
    { den: 4, startNum: 2, stepNum: 1 },
    { den: 3, startNum: 1, stepNum: 1 },
    { den: 3, startNum: 2, stepNum: 1 },
    { den: 5, startNum: 1, stepNum: 1 },
    { den: 5, startNum: 2, stepNum: 1 },
    { den: 2, startNum: 1, stepNum: 1 },
    { den: 2, startNum: 3, stepNum: 1 },
    { den: 4, startNum: 1, stepNum: 3 },
    { den: 5, startNum: 1, stepNum: 2 },
  ] as const;
  const { den, startNum, stepNum } = rng.pick(pool);
  const terms = buildFractionSeq(startNum, stepNum, den, 6);
  const stepStr = simplifyFraction(stepNum, den).text;

  return {
    signature: `sup-frac:${startNum}:${stepNum}:${den}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Continue this fraction pattern by writing the next two terms (simplified): ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (Rule: Add ${stepStr})`,
      workingSteps: [
        `Each step adds ${stepStr}.`,
        `Next two terms: ${terms[4]} and ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportDescribeRule(qNum: number, rng: Rng): BuiltQuestion {
  const isDecimal = rng.bool();
  if (isDecimal) {
    const increasing = rng.bool();
    const mag = rng.pick([2, 3, 5, 6] as const);
    const step = increasing ? mag : -mag;
    const start = increasing ? rng.int(10, 30) : rng.int(40, 65);
    const terms = buildScaledSeq(start, step, 5, 1, false);
    const stepText = formatScaledDecimal(mag, 1, false);
    const rule = formatRule(stepText, increasing);

    return {
      signature: `sup-rule-d:${start}:${step}`,
      question: {
        id: `naa605-q${qNum}`,
        number: qNum,
        prompt: `Describe the term-to-term rule used to create this decimal sequence: ${terms.join(', ')}.`,
        answerLines: 1,
        answer: rule,
        workingSteps: [
          `Compare consecutive terms: ${terms[0]} to ${terms[1]} changes by ${increasing ? '+' : '−'}${stepText}.`,
          `Check the rest of the sequence: every step follows the rule "${rule}".`,
        ],
        marks: 1,
      },
    };
  }

  const increasing = rng.bool();
  const mag = rng.pick([3, 4, 5, 6, 7] as const);
  const step = increasing ? mag : -mag;
  const start = increasing ? rng.int(-15, -3) : rng.int(6, 16);
  const terms = Array.from({ length: 5 }, (_, i) => start + i * step);
  const rule = formatRule(String(mag), increasing);

  return {
    signature: `sup-rule-i:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Describe the term-to-term rule used to create this integer sequence: ${terms.join(', ')}.`,
      answerLines: 1,
      answer: rule,
      workingSteps: [
        `Find the constant difference: ${terms[1]} − (${terms[0]}) = ${step > 0 ? `+${step}` : step}.`,
        `Rule: ${rule}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDecimalNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const stepTenths = rng.pick([2, 3, 4, 5] as const);
  const startTenths = rng.int(2, 18);
  const terms = buildScaledSeq(startTenths, stepTenths, 6, 1, false);
  const tickLabels: Record<string, string> = {};
  for (let i = 0; i < 6; i++) {
    tickLabels[String(i)] = terms[i];
  }
  const stepText = formatScaledDecimal(stepTenths, 1, false);

  return {
    signature: `sup-nl-dec:${startTenths}:${stepTenths}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `The number line shows a decimal pattern increasing by ${stepText} each jump. Find the value at ?.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 5,
        step: 1,
        tickLabels,
        jumps: [
          { from: 0, to: 1, label: `+${stepText}` },
          { from: 1, to: 2, label: `+${stepText}` },
          { from: 2, to: 3, label: `+${stepText}` },
        ],
        markers: [{ value: 4, label: '?', hidden: true }],
        alt: `Number line showing decimal sequence ${terms[0]}, ${terms[1]}, ${terms[2]}, ${terms[3]} with a hidden 5th term.`,
      },
      answerLines: 1,
      answer: terms[4],
      workingSteps: [
        `Start at ${terms[3]} and add ${stepText}.`,
        `${terms[3]} + ${stepText} = ${terms[4]}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (negative integers, fractions, 2-d.p. decimals, creation)
// ---------------------------------------------------------------------------

function buildCoreNegativeRuleAndExtend(qNum: number, rng: Rng): BuiltQuestion {
  const increasing = rng.bool();
  const mag = rng.pick([4, 6, 7, 8, 9, 11] as const);
  const step = increasing ? mag : -mag;
  const start = increasing ? rng.int(-24, -7) : rng.int(5, 18);
  const terms = Array.from({ length: 6 }, (_, i) => start + i * step);
  const rule = formatRule(String(mag), increasing);

  return {
    signature: `core-neg:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Find the next two terms and describe the rule for this integer sequence: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (Rule: ${rule})`,
      workingSteps: [
        `Check the difference: ${terms[1]} − (${terms[0]}) = ${step > 0 ? `+${step}` : step}.`,
        `Apply "${rule}": ${terms[3]} → ${terms[4]} → ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreFractionNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 4, startNum: 1, stepNum: 3 },
    { den: 4, startNum: 3, stepNum: 3 },
    { den: 3, startNum: 1, stepNum: 2 },
    { den: 3, startNum: 2, stepNum: 2 },
    { den: 5, startNum: 2, stepNum: 3 },
    { den: 5, startNum: 3, stepNum: 2 },
    { den: 6, startNum: 1, stepNum: 5 },
    { den: 8, startNum: 3, stepNum: 3 },
  ] as const;
  const { den, startNum, stepNum } = rng.pick(pool);
  const terms = buildFractionSeq(startNum, stepNum, den, 6);
  const stepStr = simplifyFraction(stepNum, den).text;
  const tickLabels: Record<string, string> = {};
  for (let i = 0; i < 6; i++) {
    tickLabels[String(i)] = terms[i];
  }

  return {
    signature: `core-nl-frac:${startNum}:${stepNum}:${den}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Use the fraction number line below to find the hidden term ? and state the term-to-term rule.`,
      visual: {
        type: 'number-line',
        min: 0,
        max: 5,
        step: 1,
        tickLabels,
        jumps: [
          { from: 0, to: 1, label: `+${stepStr}` },
          { from: 1, to: 2, label: `+${stepStr}` },
          { from: 2, to: 3, label: `+${stepStr}` },
        ],
        markers: [{ value: 4, label: '?', hidden: true }],
        alt: `Fraction number line starting at ${terms[0]} jumping by +${stepStr} with hidden 5th term.`,
      },
      answerLines: 2,
      answer: `${terms[4]} (Rule: Add ${stepStr})`,
      workingSteps: [
        `Each jump adds ${stepStr}: ${terms.slice(0, 4).join(', ')}.`,
        `Add ${stepStr} to ${terms[3]} to reach ${terms[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreDecimal2DpSequence(qNum: number, rng: Rng): BuiltQuestion {
  const increasing = rng.bool();
  const mag = rng.pick([15, 25, 35, 45, 12, 18, 22] as const);
  const step = increasing ? mag : -mag;
  const start = increasing ? rng.int(10, 120) : rng.int(220, 480);
  const terms = buildScaledSeq(start, step, 6, 2, false);
  const stepText = formatScaledDecimal(mag, 2, false);
  const rule = formatRule(stepText, increasing);

  return {
    signature: `core-dec2:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Continue this decimal sequence by finding the next two terms and writing the rule: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (Rule: ${rule})`,
      workingSteps: [
        `Consecutive terms change by ${increasing ? '+' : '−'}${stepText}.`,
        `Next two terms: ${terms[4]} and ${terms[5]}. Rule: ${rule}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreFractionExtendAndRule(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 4, startNum: 19, stepNum: -3 },
    { den: 4, startNum: 15, stepNum: -2 },
    { den: 3, startNum: 14, stepNum: -2 },
    { den: 5, startNum: 22, stepNum: -3 },
    { den: 6, startNum: 25, stepNum: -4 },
    { den: 5, startNum: 2, stepNum: 4 },
    { den: 4, startNum: 3, stepNum: 5 },
    { den: 6, startNum: 5, stepNum: 4 },
  ] as const;
  const { den, startNum, stepNum } = rng.pick(pool);
  const terms = buildFractionSeq(startNum, stepNum, den, 6);
  const stepAbs = simplifyFraction(Math.abs(stepNum), den).text;
  const rule = formatRule(stepAbs, stepNum > 0);

  return {
    signature: `core-frac-ext:${startNum}:${stepNum}:${den}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Write the next two terms (as simplified mixed numbers or fractions) and state the rule: ${terms.slice(0, 4).join(', ')}, ___, ___`,
      answerLines: 2,
      answer: `${terms[4]}, ${terms[5]} (Rule: ${rule})`,
      workingSteps: [
        `Each term changes by ${stepNum > 0 ? `+${stepAbs}` : `−${stepAbs}`}.`,
        `Next two terms: ${terms[4]} and ${terms[5]}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMaldivesContextSequence(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const variant = rng.int(0, 1);

  if (variant === 0) {
    // Falling tide height in metres (2 d.p.)
    const startCm = rng.int(160, 210);
    const dropCm = rng.pick([12, 15, 18, 22, 25] as const);
    const terms = buildScaledSeq(startCm, -dropCm, 5, 2, false);
    const dropText = formatScaledDecimal(dropCm, 2, false);

    return {
      signature: `core-mv-tide:${startCm}:${dropCm}`,
      question: {
        id: `naa605-q${qNum}`,
        number: qNum,
        prompt: `At ${island.display} harbour, the tide height drops by ${dropText} m every hour, starting at ${terms[0]} m. Write the first 5 hourly tide heights.`,
        answerLines: 2,
        answer: terms.map((t) => `${t} m`).join(', '),
        workingSteps: [
          `Start at ${terms[0]} m and subtract ${dropText} m each hour.`,
          `Sequence: ${terms.join(', ')} (in metres).`,
        ],
        marks: 2,
      },
    };
  }

  // Tuna cold-storage temperature dropping into negative integers
  const startTemp = rng.int(2, 8);
  const drop = rng.pick([3, 4, 5] as const);
  const terms = Array.from({ length: 5 }, (_, i) => startTemp - i * drop);

  return {
    signature: `core-mv-temp:${startTemp}:${drop}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `A fish cold-storage room in ${island.display} starts at ${startTemp} °C and cools by ${drop} °C every hour. Write the first 5 hourly temperatures.`,
      answerLines: 2,
      answer: terms.map((t) => `${t} °C`).join(', '),
      workingSteps: [
        `Start at ${startTemp} °C and subtract ${drop} °C each hour.`,
        `Sequence: ${terms.join(', ')} (°C).`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCreateSequence(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.int(0, 2);
  if (mode === 0) {
    const start = rng.int(-10, -2);
    const step = rng.pick([3, 4, 5, 6] as const);
    const terms = Array.from({ length: 5 }, (_, i) => start + i * step);
    return {
      signature: `core-create-i:${start}:${step}`,
      question: {
        id: `naa605-q${qNum}`,
        number: qNum,
        prompt: `Create the first 5 terms of the sequence that starts at ${start} and follows the rule "Add ${step}".`,
        answerLines: 1,
        answer: terms.join(', '),
        workingSteps: [
          `Start at ${start} and add ${step} repeatedly: ${terms.join(', ')}.`,
        ],
        marks: 2,
      },
    };
  }
  if (mode === 1) {
    const startScaled = rng.int(250, 450);
    const stepScaled = rng.pick([25, 35, 45, 15] as const);
    const terms = buildScaledSeq(startScaled, -stepScaled, 5, 2, false);
    const stepText = formatScaledDecimal(stepScaled, 2, false);
    return {
      signature: `core-create-d:${startScaled}:${stepScaled}`,
      question: {
        id: `naa605-q${qNum}`,
        number: qNum,
        prompt: `Create the first 5 terms of the decimal sequence that starts at ${terms[0]} and follows the rule "Subtract ${stepText}".`,
        answerLines: 1,
        answer: terms.join(', '),
        workingSteps: [
          `Start at ${terms[0]} and subtract ${stepText} each time: ${terms.join(', ')}.`,
        ],
        marks: 2,
      },
    };
  }

  const den = rng.pick([3, 4, 5, 6] as const);
  const startNum = rng.int(1, den - 1);
  const stepNum = rng.pick([1, 2, 3] as const);
  const terms = buildFractionSeq(startNum, stepNum, den, 5);
  const stepStr = simplifyFraction(stepNum, den).text;
  return {
    signature: `core-create-f:${startNum}:${stepNum}:${den}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Create the first 5 terms of the fraction sequence that starts at ${terms[0]} and follows the rule "Add ${stepStr}".`,
      answerLines: 1,
      answer: terms.join(', '),
      workingSteps: [
        `Start at ${terms[0]} and add ${stepStr} each time, simplifying where possible: ${terms.join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (missing middle terms, distant terms, property patterns)
// ---------------------------------------------------------------------------

function buildChallengeMissingMiddleInt(qNum: number, rng: Rng): BuiltQuestion {
  const increasing = rng.bool();
  const mag = rng.pick([4, 5, 6, 7, 8] as const);
  const step = increasing ? mag : -mag;
  const start = increasing ? rng.int(-20, -6) : rng.int(8, 22);
  const terms = Array.from({ length: 6 }, (_, i) => start + i * step);
  const rule = formatRule(String(mag), increasing);

  return {
    signature: `chal-mid-i:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Find the two missing terms in this linear integer sequence and state the rule: ${terms[0]}, ___, ${terms[2]}, ${terms[3]}, ___, ${terms[5]}`,
      answerLines: 2,
      answer: `${terms[1]} and ${terms[4]} (Rule: ${rule})`,
      workingSteps: [
        `Use consecutive known terms ${terms[2]} and ${terms[3]} to find the step: ${terms[3]} − (${terms[2]}) = ${step > 0 ? `+${step}` : step}.`,
        `2nd term = ${terms[0]} + (${step}) = ${terms[1]}; 5th term = ${terms[3]} + (${step}) = ${terms[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingMiddleDecimal(qNum: number, rng: Rng): BuiltQuestion {
  const increasing = rng.bool();
  const mag = rng.pick([15, 25, 35, 45, 22, 18] as const);
  const step = increasing ? mag : -mag;
  const start = increasing ? rng.int(30, 150) : rng.int(280, 520);
  const terms = buildScaledSeq(start, step, 6, 2, false);
  const stepText = formatScaledDecimal(mag, 2, false);
  const rule = formatRule(stepText, increasing);

  return {
    signature: `chal-mid-d:${start}:${step}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Find the two missing terms in this decimal sequence and state the rule: ${terms[0]}, ___, ${terms[2]}, ${terms[3]}, ___, ${terms[5]}`,
      answerLines: 2,
      answer: `${terms[1]} and ${terms[4]} (Rule: ${rule})`,
      workingSteps: [
        `Find the step between ${terms[2]} and ${terms[3]}: ${rule}.`,
        `Fill the gaps: 2nd term = ${terms[1]}, 5th term = ${terms[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingMiddleFraction(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    { den: 6, startNum: 2, stepNum: 3 }, // 1/3, 5/6, 1 1/3, 1 5/6, 2 1/3, 2 5/6
    { den: 4, startNum: 1, stepNum: 3 }, // 1/4, 1, 1 3/4, 2 1/2, 3 1/4, 4
    { den: 5, startNum: 3, stepNum: 4 },
    { den: 6, startNum: 5, stepNum: 4 },
    { den: 8, startNum: 3, stepNum: 5 },
    { den: 4, startNum: 19, stepNum: -3 },
  ] as const;
  const { den, startNum, stepNum } = rng.pick(pool);
  const terms = buildFractionSeq(startNum, stepNum, den, 6);
  const stepAbs = simplifyFraction(Math.abs(stepNum), den).text;
  const rule = formatRule(stepAbs, stepNum > 0);
  const checkDiff = addFractions(
    { num: startNum + 3 * stepNum, den },
    { num: -(startNum + 2 * stepNum), den },
  );

  return {
    signature: `chal-mid-f:${startNum}:${stepNum}:${den}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Find the two missing terms in this fraction sequence and describe the rule: ${terms[0]}, ___, ${terms[2]}, ${terms[3]}, ___, ${terms[5]}`,
      answerLines: 2,
      answer: `${terms[1]} and ${terms[4]} (Rule: ${rule})`,
      workingSteps: [
        `Difference between ${terms[2]} and ${terms[3]} is ${checkDiff.text}, so the rule is "${rule}".`,
        `2nd term = ${terms[1]}; 5th term = ${terms[4]}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengePredictDistantTerm(qNum: number, rng: Rng): BuiltQuestion {
  const isDecimal = rng.bool();
  const targetN = rng.pick([10, 12] as const);

  if (isDecimal) {
    const startScaled = rng.int(5, 25);
    const stepScaled = rng.pick([15, 25, 30, 40] as const);
    const terms = buildScaledSeq(startScaled, stepScaled, 4, 2, true);
    const nthScaled = startScaled + (targetN - 1) * stepScaled;
    const nthText = formatScaledDecimal(nthScaled, 2, true);
    const stepText = formatScaledDecimal(stepScaled, 2, true);

    return {
      signature: `chal-nth-d:${startScaled}:${stepScaled}:${targetN}`,
      question: {
        id: `naa605-q${qNum}`,
        number: qNum,
        prompt: `A decimal sequence begins: ${terms.join(', ')}, ... Find the ${targetN}th term without listing every term.`,
        answerLines: 2,
        answer: nthText,
        workingSteps: [
          `The 1st term is ${terms[0]} and the constant step is +${stepText}.`,
          `To reach the ${targetN}th term, add ${targetN - 1} steps: ${terms[0]} + (${targetN - 1} × ${stepText}) = ${nthText}.`,
        ],
        marks: 2,
      },
    };
  }

  const start = rng.int(-15, -3);
  const step = rng.pick([3, 4, 5, 6] as const);
  const terms = Array.from({ length: 4 }, (_, i) => start + i * step);
  const nth = start + (targetN - 1) * step;

  return {
    signature: `chal-nth-i:${start}:${step}:${targetN}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `An integer sequence begins: ${terms.join(', ')}, ... Predict the ${targetN}th term and explain your method.`,
      answerLines: 2,
      answer: String(nth),
      workingSteps: [
        `The 1st term is ${start} and each step adds ${step}.`,
        `${targetN}th term = ${start} + (${targetN - 1} × ${step}) = ${start} + ${(targetN - 1) * step} = ${nth}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeNumberPropertyPattern(qNum: number, rng: Rng): BuiltQuestion {
  const pool = [
    {
      terms: ['0.25', '0.5', '1', '2'],
      next: ['4', '8'],
      rule: 'Multiply by 2 (double each term)',
    },
    {
      terms: ['0.15', '0.3', '0.6', '1.2'],
      next: ['2.4', '4.8'],
      rule: 'Multiply by 2 (double each term)',
    },
    {
      terms: ['16', '8', '4', '2'],
      next: ['1', '1/2'],
      rule: 'Divide by 2 (halve each term)',
    },
    {
      terms: ['24', '12', '6', '3'],
      next: ['1 1/2', '3/4'],
      rule: 'Divide by 2 (halve each term)',
    },
    {
      terms: ['1/16', '1/8', '1/4', '1/2'],
      next: ['1', '2'],
      rule: 'Multiply by 2 (double each term)',
    },
    {
      terms: ['2', '3', '5', '8', '12'],
      next: ['17', '23'],
      rule: 'Add 1, then +2, +3, +4, +5, +6 (difference increases by 1)',
    },
    {
      terms: ['-10', '-9', '-7', '-4', '0'],
      next: ['5', '11'],
      rule: 'Add 1, then +2, +3, +4, +5, +6 (difference increases by 1)',
    },
  ] as const;
  const p = rng.pick(pool);

  return {
    signature: `chal-prop:${p.terms.join(',')}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `Look closely at how this pattern grows: ${p.terms.join(', ')}, ___, ___. Find the next two terms and describe the rule.`,
      answerLines: 2,
      answer: `${p.next[0]}, ${p.next[1]} (Rule: ${p.rule})`,
      workingSteps: [
        `Inspect the relationship between consecutive terms: ${p.rule}.`,
        `Applying the rule gives ${p.next[0]} and ${p.next[1]}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeWorkBackwards(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const stepScaled = rng.pick([25, 35, 40, 15, 45] as const);
  const startScaled = rng.int(15, 95);
  const terms = buildScaledSeq(startScaled, stepScaled, 6, 2, false);
  const stepText = formatScaledDecimal(stepScaled, 2, false);

  return {
    signature: `chal-back:${startScaled}:${stepScaled}`,
    question: {
      id: `naa605-q${qNum}`,
      number: qNum,
      prompt: `${student} wrote a constant-step decimal sequence whose 3rd, 4th, 5th, and 6th terms are: ___, ___, ${terms[2]}, ${terms[3]}, ${terms[4]}, ${terms[5]}. Find the 1st and 2nd terms and state the rule.`,
      answerLines: 2,
      answer: `1st term: ${terms[0]}, 2nd term: ${terms[1]} (Rule: Add ${stepText})`,
      workingSteps: [
        `From ${terms[2]} to ${terms[3]}, the sequence adds ${stepText}.`,
        `Work backwards by subtracting ${stepText}: 2nd term = ${terms[1]}, 1st term = ${terms[0]}.`,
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
    buildSupportIntNumberLine,
    buildSupportNegativeIntContinue,
    buildSupportSimpleDecimalContinue,
    buildSupportSimpleFractionContinue,
    buildSupportDescribeRule,
    buildSupportDecimalNumberLine,
  ],
  core: [
    buildCoreNegativeRuleAndExtend,
    buildCoreFractionNumberLine,
    buildCoreDecimal2DpSequence,
    buildCoreFractionExtendAndRule,
    buildCoreMaldivesContextSequence,
    buildCoreCreateSequence,
  ],
  challenge: [
    buildChallengeMissingMiddleInt,
    buildChallengeMissingMiddleDecimal,
    buildChallengeMissingMiddleFraction,
    buildChallengePredictDistantTerm,
    buildChallengeNumberPropertyPattern,
    buildChallengeWorkBackwards,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Continue each integer, fraction, or decimal sequence and describe the term-to-term rule.',
  core:
    'Extend, create, and describe rules for patterns involving negative integers, fractions, and 2-decimal-place numbers.',
  challenge:
    'Find missing middle or earlier terms, predict distant terms, and explain non-linear number property patterns.',
};

export const naa605Generator: GeneratorModule = {
  outcomeCode: 'NAA605',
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
        'How can you check whether a sequence has a constant difference or a multiplying/growing difference?',
        'Why is a number line helpful when a sequence crosses zero from negative to positive numbers?',
        'Explain how to find the 10th term of a constant-step pattern without writing all 10 terms.',
      ],
    };
  },
};
