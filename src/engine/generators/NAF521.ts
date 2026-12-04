import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatScaledDecimal, simplifyFraction } from '../fractions';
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
 * NAF521 (Grade 5 — Fractions and decimals (F), NIE p. 50–51):
 * "Recognise that the place value system can be extended to tenths, hundredths
 * and thousandths and make connections between fractions and decimal notation."
 *
 * Covers:
 * - Thousandths place-value charts (`decimal-place-value` comparison-table)
 * - Fraction <-> decimal notation for thousandths (459/1000 = 0.459, 0.369 = 369/1000)
 * - Partitioning decimals up to 3 d.p. (6.253 = 6 + 2/10 + 5/100 + 3/1000)
 * - Part-whole decimal models (`part-whole-bond`)
 * - Zero placeholders in Challenge (e.g. 4.027, 6.008) & metric kg/g, L/mL links
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng, pass: number) => BuiltQuestion;

function split3dp(thousandths: number): {
  whole: number;
  tenths: number;
  hundredths: number;
  thousandthsDigit: number;
} {
  const whole = Math.floor(thousandths / 1000);
  const rem = thousandths % 1000;
  const tenths = Math.floor(rem / 100);
  const hundredths = Math.floor((rem % 100) / 10);
  const thousandthsDigit = rem % 10;
  return { whole, tenths, hundredths, thousandthsDigit };
}

function expandedFractionForm(thousandths: number): string {
  const { whole, tenths, hundredths, thousandthsDigit } = split3dp(thousandths);
  const parts: string[] = [];
  if (whole > 0) parts.push(`${whole}`);
  if (tenths > 0) parts.push(`${tenths}/10`);
  if (hundredths > 0) parts.push(`${hundredths}/100`);
  if (thousandthsDigit > 0) parts.push(`${thousandthsDigit}/1000`);
  return parts.length > 0 ? parts.join(' + ') : '0';
}

function pluralize(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportChartToDecimal(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const whole = rng.int(0, 8);
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);

  const prompt =
    pass === 0
      ? `Read the decimal number shown in the place-value chart below (Ones = ${whole}, Tenths = ${t}, Hundredths = ${h}, Thousandths = ${th}) and write it in standard decimal form.`
      : `Use the place-value chart below to write the 3-decimal-place number in standard decimal form (Row A).`;

  return {
    signature: `sup-chart:${totalTh}:${pass}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        rows: [{ label: pass === 0 ? 'Number' : 'Row A', values: [whole, t, h, th] }],
        decimalPointAfterIndex: 0,
        alt: `Decimal place-value chart showing ${whole} ones, ${t} tenths, ${h} hundredths, and ${th} thousandths.`,
      },
      answerLines: 1,
      answer: dec,
      workingSteps: [
        `Read left to right across the decimal point: ${whole} ones, then .${t}${h}${th}.`,
        `Standard decimal form: ${dec}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportFracToDecimal(qNum: number, rng: Rng): BuiltQuestion {
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const num = t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(num, 3, false);

  return {
    signature: `sup-f2d:${num}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Write the fraction ${num}/1000 as a decimal.`,
      answerLines: 1,
      answer: dec,
      workingSteps: [
        `The denominator 1000 means the last digit goes in the thousandths place (3 decimal places).`,
        `${num}/1000 = ${dec}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDecimalToFrac(qNum: number, rng: Rng): BuiltQuestion {
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const num = t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(num, 3, false);

  return {
    signature: `sup-d2f:${num}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Express the decimal ${dec} as a fraction with denominator 1000.`,
      answerLines: 1,
      answer: `${num}/1000`,
      workingSteps: [
        `${dec} has 3 decimal places, so it represents ${num} thousandths.`,
        `As a fraction: ${num}/1000.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDigitValue(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 9);
  const digits = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
  const [t, h, th] = digits;
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  const targetPlace = rng.pick(['tenths', 'hundredths', 'thousandths'] as const);
  const targetDigit =
    targetPlace === 'tenths' ? t : targetPlace === 'hundredths' ? h : th;
  const fracVal =
    targetPlace === 'tenths'
      ? `${t}/10`
      : targetPlace === 'hundredths'
        ? `${h}/100`
        : `${th}/1000`;
  const decVal =
    targetPlace === 'tenths'
      ? formatScaledDecimal(t * 100, 3, true)
      : targetPlace === 'hundredths'
        ? formatScaledDecimal(h * 10, 3, true)
        : formatScaledDecimal(th, 3, false);

  return {
    signature: `sup-val:${totalTh}:${targetPlace}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `In the decimal ${dec}, what is the place value of the digit ${targetDigit}? Write your answer as a fraction and as a decimal.`,
      answerLines: 1,
      answer: `${fracVal} (${decVal})`,
      workingSteps: [
        `The digit ${targetDigit} is in the ${targetPlace} place.`,
        `Its value is ${fracVal}, or ${decVal}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPartWholeBond(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const whole = rng.int(1, 7);
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const rightTh = t * 100 + h * 10 + th;

  const wholeStr = formatScaledDecimal(totalTh, 3, false);
  const leftStr = String(whole);
  const rightStr = formatScaledDecimal(rightTh, 3, false);
  const missingSlot = pass === 0 ? 'right' : 'whole';
  const answer = missingSlot === 'right' ? rightStr : wholeStr;

  return {
    signature: `sup-bond:${totalTh}:${missingSlot}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt:
        missingSlot === 'right'
          ? `Complete the part-whole bond for ${wholeStr}. Find the missing decimal part.`
          : `Combine the whole number ${leftStr} and the decimal part ${rightStr} in the part-whole bond below.`,
      visual: {
        type: 'part-whole-bond',
        whole: wholeStr,
        leftPart: leftStr,
        rightPart: rightStr,
        missingSlot,
        alt: `Part-whole bond with whole ${missingSlot === 'whole' ? 'missing' : wholeStr}, left part ${leftStr}, and right part ${missingSlot === 'right' ? 'missing' : rightStr}.`,
      },
      answerLines: 1,
      answer,
      workingSteps:
        missingSlot === 'right'
          ? [
              `Split ${wholeStr} into its whole part (${leftStr}) and fractional part (${rightStr}).`,
              `Check: ${leftStr} + ${rightStr} = ${wholeStr}.`,
            ]
          : [
              `Add the whole part and thousandths part: ${leftStr} + ${rightStr} = ${wholeStr}.`,
            ],
      marks: 1,
    },
  };
}

function buildSupportMetricLink(qNum: number, rng: Rng): BuiltQuestion {
  const isLitres = rng.bool(0.5);
  const unitSmall = isLitres ? 'mL' : 'g';
  const unitLarge = isLitres ? 'L' : 'kg';
  const amount = rng.pick([125, 250, 375, 450, 625, 750, 825, 345, 512, 684]);
  const dec = formatScaledDecimal(amount, 3, true);

  return {
    signature: `sup-metric:${unitLarge}:${amount}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `There are 1000 ${unitSmall} in 1 ${unitLarge}. Write ${amount} ${unitSmall} as a fraction of a ${unitLarge} and as a decimal in ${unitLarge}.`,
      answerLines: 1,
      answer: `${amount}/1000 ${unitLarge} = ${dec} ${unitLarge}`,
      workingSteps: [
        `${amount} ${unitSmall} out of 1000 ${unitSmall} is ${amount}/1000 ${unitLarge}.`,
        `Write ${amount}/1000 as a decimal: ${dec} ${unitLarge}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCorePartition3dp(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 14);
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  const expanded = expandedFractionForm(totalTh);

  return {
    signature: `core-part:${totalTh}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Use place value to partition ${dec} into ones, tenths, hundredths, and thousandths using fraction notation.`,
      answerLines: 2,
      answer: expanded,
      workingSteps: [
        `Identify each place: ${pluralize(whole, 'one')}, ${pluralize(t, 'tenth')}, ${pluralize(h, 'hundredth')}, and ${pluralize(th, 'thousandth')}.`,
        `${dec} = ${expanded}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCombineExpanded(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(2, 19);
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  const expanded = expandedFractionForm(totalTh);

  return {
    signature: `core-comb:${totalTh}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Write the standard decimal number represented by: ${expanded}.`,
      answerLines: 1,
      answer: dec,
      workingSteps: [
        `Ones = ${whole}, tenths = ${t}, hundredths = ${h}, thousandths = ${th}.`,
        `Standard decimal form: ${dec}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreChartPartition(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const tens = rng.int(1, 4);
  const ones = rng.int(0, 9);
  const t = rng.int(1, 9);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  const whole = tens * 10 + ones;
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  const expanded = `${tens * 10}${ones > 0 ? ` + ${ones}` : ''} + ${t}/10 + ${h}/100 + ${th}/1000`;

  return {
    signature: `core-chart:${totalTh}:${pass}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt:
        pass === 0
          ? `Read the number in the place-value table (${tens} tens, ${ones} ones, ${t} tenths, ${h} hundredths, ${th} thousandths). Write it as a decimal and in expanded fraction form.`
          : `Write the decimal shown in the place-value chart below (Set B) and partition its digits into place-value fractions.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['Tens', 'Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        rows: [{ label: pass === 0 ? 'Set A' : 'Set B', values: [tens, ones, t, h, th] }],
        decimalPointAfterIndex: 1,
        alt: `Decimal place-value table showing ${tens} tens, ${ones} ones, ${t} tenths, ${h} hundredths, and ${th} thousandths.`,
      },
      answerLines: 2,
      answer: `${dec} = ${expanded}`,
      workingSteps: [
        `Whole part: ${tens * 10} + ${ones} = ${whole}. Decimal part: .${t}${h}${th}.`,
        `Expanded form: ${expanded}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePartWholeBond(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const whole = rng.int(1, 6);
  const t = rng.int(1, 8);
  const h = rng.int(1, 8);
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const leftTh = whole * 1000 + t * 100;
  const rightTh = h * 10 + th;

  const wholeStr = formatScaledDecimal(totalTh, 3, false);
  const leftStr = formatScaledDecimal(leftTh, 3, true);
  const rightStr = formatScaledDecimal(rightTh, 3, false);
  const missingSlot = pass === 0 ? 'right' : 'left';
  const answer = missingSlot === 'right' ? rightStr : leftStr;

  return {
    signature: `core-bond:${totalTh}:${missingSlot}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt:
        missingSlot === 'right'
          ? `Find the missing decimal part in the part-whole bond for ${wholeStr} (left part = ${leftStr}).`
          : `Find the missing left part in the part-whole bond for ${wholeStr} (right part = ${rightStr}).`,
      visual: {
        type: 'part-whole-bond',
        whole: wholeStr,
        leftPart: leftStr,
        rightPart: rightStr,
        missingSlot,
        alt: `Part-whole bond with whole ${wholeStr}, left part ${missingSlot === 'left' ? 'missing' : leftStr}, and right part ${missingSlot === 'right' ? 'missing' : rightStr}.`,
      },
      answerLines: 2,
      answer,
      workingSteps: [
        `Subtract the known part from the whole in thousandths: ${totalTh} − ${missingSlot === 'right' ? leftTh : rightTh} = ${missingSlot === 'right' ? rightTh : leftTh} thousandths.`,
        `Missing part: ${answer}. Check: ${leftStr} + ${rightStr} = ${wholeStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMixedFractionThousandths(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 5);
  const num = rng.pick([125, 250, 375, 425, 625, 750, 875, 369, 459, 614]);
  const totalTh = whole * 1000 + num;
  const dec = formatScaledDecimal(totalTh, 3, true);
  const simp = simplifyFraction(num, 1000);
  const isToDec = rng.bool(0.5);

  if (isToDec) {
    return {
      signature: `core-mix-f2d:${totalTh}`,
      question: {
        id: `naf521-q${qNum}`,
        number: qNum,
        prompt: `Write the mixed number ${whole} ${num}/1000 as a decimal.`,
        answerLines: 1,
        answer: dec,
        workingSteps: [
          `${num}/1000 = ${formatScaledDecimal(num, 3, true)}.`,
          `Combine with ${whole}: ${whole} + ${formatScaledDecimal(num, 3, true)} = ${dec}.`,
        ],
        marks: 1,
      },
    };
  }

  return {
    signature: `core-mix-d2f:${totalTh}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Write ${dec} as a mixed number with denominator 1000${simp.den < 1000 ? ' (and also simplify the fraction part if possible)' : ''}.`,
      answerLines: 2,
      answer:
        simp.den < 1000
          ? `${whole} ${num}/1000 (or ${whole} ${simp.text})`
          : `${whole} ${num}/1000`,
      workingSteps: [
        `Whole part = ${whole}; decimal part = ${num} thousandths = ${num}/1000.`,
        simp.den < 1000
          ? `Simplify ${num}/1000 to ${simp.text}, giving ${whole} ${simp.text}.`
          : `Mixed number: ${whole} ${num}/1000.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMaldivesMetricContext(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const isWater = rng.bool(0.5);
  const whole = rng.int(1, 3);
  const frac = rng.pick([125, 245, 375, 468, 535, 625, 785, 845]);
  const totalTh = whole * 1000 + frac;
  const dec = formatScaledDecimal(totalTh, 3, false);

  if (isWater) {
    return {
      signature: `core-ctx-L:${totalTh}`,
      question: {
        id: `naf521-q${qNum}`,
        number: qNum,
        prompt: `At a school science lab in ${island.display}, ${student} measures ${totalTh} mL of rainwater. Write this volume in litres as a decimal and partition it into ones, tenths, hundredths, and thousandths.`,
        answerLines: 2,
        answer: `${dec} L = ${expandedFractionForm(totalTh)}`,
        workingSteps: [
          `Divide by 1000 to convert mL to L: ${totalTh} mL = ${totalTh}/1000 L = ${dec} L.`,
          `Partition: ${expandedFractionForm(totalTh)}.`,
        ],
        marks: 2,
      },
    };
  }

  return {
    signature: `core-ctx-kg:${totalTh}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `At the fish market in ${island.display}, ${student} weighs a reef fish of mass ${totalTh} g. Write this mass in kilograms as a decimal and partition it using fraction notation.`,
      answerLines: 2,
      answer: `${dec} kg = ${expandedFractionForm(totalTh)}`,
      workingSteps: [
        `Since 1000 g = 1 kg, ${totalTh} g = ${dec} kg.`,
        `Partition: ${expandedFractionForm(totalTh)}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (Zero Placeholders & Flexible Partitioning)
// ---------------------------------------------------------------------------

function buildChallengeZeroPlaceholderPartition(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const pattern = rng.pick(['zero-tenths', 'zero-hundredths', 'zero-both'] as const);
  const whole = rng.int(2, 12);
  let t = 0;
  let h = 0;
  let th = rng.int(1, 9);

  if (pattern === 'zero-tenths') {
    t = 0;
    h = rng.int(1, 9);
  } else if (pattern === 'zero-hundredths') {
    t = rng.int(1, 9);
    h = 0;
  } else {
    t = 0;
    h = 0;
  }

  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  const expanded = expandedFractionForm(totalTh);

  return {
    signature: `chal-zero-part:${totalTh}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Partition ${dec} using place-value fractions, and identify which decimal place(s) hold a zero placeholder.`,
      answerLines: 2,
      answer: expanded,
      workingSteps: [
        `Places in ${dec}: ${whole} ones, ${t} tenths, ${h} hundredths, ${th} thousandths.`,
        `Expanded fraction form (skipping zero places): ${expanded}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeZeroPlaceholderCombine(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const pattern = rng.pick(['zero-tenths', 'zero-hundredths', 'zero-both'] as const);
  const whole = rng.int(1, 15);
  const t = pattern === 'zero-hundredths' ? rng.int(1, 9) : 0;
  const h = pattern === 'zero-tenths' ? rng.int(1, 9) : 0;
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  const expanded = expandedFractionForm(totalTh);

  return {
    signature: `chal-zero-comb:${totalTh}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `Write the standard 3-decimal-place number equal to ${expanded}. Watch the zero placeholder(s) carefully!`,
      answerLines: 1,
      answer: dec,
      workingSteps: [
        `Place each digit in its column: Ones = ${whole}, Tenths = ${t}, Hundredths = ${h}, Thousandths = ${th}.`,
        `Write 0 in any empty place-value column: ${dec}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeFlexiblePartWholeBond(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const whole = rng.int(2, 8);
  const h = rng.int(1, 9);
  const th = rng.int(1, 9);
  // Zero-tenths number like 4.027 split flexibly into (whole + th/1000) and (h/100)
  // OR (whole - 1 + 0.5) and remainder
  const totalTh = whole * 1000 + h * 10 + th;
  const leftTh =
    pass === 0 ? whole * 1000 + th : (whole - 1) * 1000 + 500 + th;
  const rightTh = totalTh - leftTh;

  const wholeStr = formatScaledDecimal(totalTh, 3, false);
  const leftStr = formatScaledDecimal(leftTh, 3, false);
  const rightStr = formatScaledDecimal(rightTh, 3, true);
  const missingSlot = pass === 0 ? 'right' : 'left';
  const answer = missingSlot === 'right' ? rightStr : leftStr;

  return {
    signature: `chal-bond:${totalTh}:${leftTh}:${missingSlot}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt:
        missingSlot === 'right'
          ? `Complete this flexible part-whole bond for ${wholeStr} (known part = ${leftStr}). Write the missing decimal part.`
          : `Find the missing part in this flexible part-whole bond for ${wholeStr} (known part = ${rightStr}).`,
      visual: {
        type: 'part-whole-bond',
        whole: wholeStr,
        leftPart: leftStr,
        rightPart: rightStr,
        missingSlot,
        alt: `Flexible part-whole bond for ${wholeStr} with one part missing.`,
      },
      answerLines: 2,
      answer,
      workingSteps: [
        `Convert both numbers to thousandths: ${totalTh} − ${missingSlot === 'right' ? leftTh : rightTh} = ${missingSlot === 'right' ? rightTh : leftTh} thousandths.`,
        `Missing part: ${answer}. Check: ${leftStr} + ${rightStr} = ${wholeStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeChartZeroPlaceholder(
  qNum: number,
  rng: Rng,
  pass: number,
): BuiltQuestion {
  const whole = rng.int(0, 9);
  const isZeroTenths = pass === 0;
  const t = isZeroTenths ? 0 : rng.int(1, 9);
  const h = isZeroTenths ? rng.int(1, 9) : 0;
  const th = rng.int(1, 9);
  const totalTh = whole * 1000 + t * 100 + h * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);

  return {
    signature: `chal-chart:${totalTh}:${pass}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt:
        pass === 0
          ? `Read the decimal in Chart A below (with 0 tenths) and write it both as a decimal and as a fraction over 1000.`
          : `Read the decimal in Chart B below (with 0 hundredths) and write it both as a decimal and as a fraction over 1000.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        rows: [{ label: pass === 0 ? 'Chart A' : 'Chart B', values: [whole, t, h, th] }],
        decimalPointAfterIndex: 0,
        alt: `Decimal place-value chart showing ${whole} ones, ${t} tenths, ${h} hundredths, and ${th} thousandths.`,
      },
      answerLines: 2,
      answer: `${dec} = ${totalTh}/1000`,
      workingSteps: [
        `Combine digits across the decimal point: ${dec}.`,
        `${dec} equals ${totalTh} thousandths = ${totalTh}/1000.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRecomposeNonStandard(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  // e.g. 14 tenths + 6 thousandths = 1.406, or 3 ones + 25 hundredths + 4 thousandths = 3.254
  const variant = rng.bool(0.5);
  if (variant) {
    const tenths = rng.int(11, 24);
    const th = rng.int(1, 9);
    const totalTh = tenths * 100 + th;
    const dec = formatScaledDecimal(totalTh, 3, false);
    return {
      signature: `chal-nonstd-t:${tenths}:${th}`,
      question: {
        id: `naf521-q${qNum}`,
        number: qNum,
        prompt: `What decimal number is equal to ${tenths} tenths and ${th} thousandths?`,
        answerLines: 2,
        answer: dec,
        workingSteps: [
          `${tenths} tenths = ${formatScaledDecimal(tenths * 100, 3, true)} (since 10 tenths = 1 whole).`,
          `Add ${th} thousandths (0.00${th}): ${formatScaledDecimal(tenths * 100, 3, true)} + 0.00${th} = ${dec}.`,
        ],
        marks: 2,
      },
    };
  }

  const ones = rng.int(1, 6);
  const hundredths = rng.int(12, 39);
  const th = rng.int(1, 9);
  const totalTh = ones * 1000 + hundredths * 10 + th;
  const dec = formatScaledDecimal(totalTh, 3, false);
  return {
    signature: `chal-nonstd-h:${ones}:${hundredths}:${th}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `What decimal number is equal to ${pluralize(ones, 'one')}, ${hundredths} hundredths, and ${pluralize(th, 'thousandth')}?`,
      answerLines: 2,
      answer: dec,
      workingSteps: [
        `${hundredths} hundredths = ${formatScaledDecimal(hundredths * 10, 3, true)}.`,
        `Combine: ${ones} + ${formatScaledDecimal(hundredths * 10, 3, true)} + 0.00${th} = ${dec}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMetricZeroPlaceholder(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const grams = rng.pick([18, 25, 36, 45, 54, 62, 75, 85, 94]);
  const wholeKg = rng.int(1, 4);
  const totalG = wholeKg * 1000 + grams;
  const decKg = formatScaledDecimal(totalG, 3, false);

  return {
    signature: `chal-metric-z:${totalG}`,
    question: {
      id: `naf521-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, ${student} weighs a parcel of dried tuna with mass ${wholeKg} kg and ${grams} g. Express the total mass in kilograms as a decimal and as a fraction over 1000.`,
      answerLines: 2,
      answer: `${decKg} kg = ${totalG}/1000 kg`,
      workingSteps: [
        `${grams} g = ${grams}/1000 kg = ${formatScaledDecimal(grams, 3, false)} kg (note the 0 in the tenths place).`,
        `Total mass: ${wholeKg} + ${formatScaledDecimal(grams, 3, false)} = ${decKg} kg = ${totalG}/1000 kg.`,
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
    buildSupportChartToDecimal,
    buildSupportFracToDecimal,
    buildSupportDecimalToFrac,
    buildSupportPartWholeBond,
    buildSupportDigitValue,
    buildSupportMetricLink,
  ],
  core: [
    buildCorePartition3dp,
    buildCoreCombineExpanded,
    buildCoreChartPartition,
    buildCorePartWholeBond,
    buildCoreMixedFractionThousandths,
    buildCoreMaldivesMetricContext,
  ],
  challenge: [
    buildChallengeZeroPlaceholderPartition,
    buildChallengeZeroPlaceholderCombine,
    buildChallengeFlexiblePartWholeBond,
    buildChallengeChartZeroPlaceholder,
    buildChallengeRecomposeNonStandard,
    buildChallengeMetricZeroPlaceholder,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Read each thousandths place-value chart, match /1000 fractions with 3-decimal-place numbers, and complete the part-whole bonds.',
  core:
    'Partition and recombine decimals up to 3 decimal places using fraction notation, place-value charts, and part-whole models.',
  challenge:
    'Partition decimals with zero placeholders carefully, complete flexible part-whole bonds, and recompose non-standard decimal place values.',
};

export const naf521Generator: GeneratorModule = {
  outcomeCode: 'NAF521',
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
        'Why is 4.027 different from 4.27? Explain using tenths, hundredths, and thousandths.',
        'How many thousandths make one tenth? Show how you know using fractions or a place-value chart.',
        'Explain how converting grams to kilograms (or millilitres to litres) uses thousandths.',
      ],
    };
  },
};
