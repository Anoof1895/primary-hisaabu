import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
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
 * NAF615 (Grade 6 — Fractions, decimals and percentages (F), NIE p. 57):
 * "Multiply and divide decimals (up to 2 decimal places) by 10, 100, and 1000."
 *
 * Covers:
 * - Multiplying and dividing decimals (up to 2 d.p.) by 10, 100, and 1000
 * - Metric decimal conversions: km <-> m, m <-> cm, kg <-> g, L <-> ml
 * - Decimal place-value shift tables (`decimal-place-value`)
 * - Strictly integer-scaled formatting (`formatScaledDecimal`) with zero floating-point drift
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function mulPower10Text(scaled: number, dp: number, exp: 1 | 2 | 3): string {
  if (exp <= dp) {
    return formatScaledDecimal(scaled, dp - exp);
  }
  return formatScaledDecimal(scaled * 10 ** (exp - dp), 0);
}

function divPower10Text(scaled: number, dp: number, exp: 1 | 2 | 3): string {
  return formatScaledDecimal(scaled, dp + exp);
}

function placesWord(exp: 1 | 2 | 3): string {
  return exp === 1 ? '1 place' : `${exp} places`;
}

/**
 * Splits a decimal number (scaled / 10^dp) into digit cells aligned to columns
 * where `decimalPointAfterIndex` is the index of the Ones column.
 */
function digitsForTable(
  scaled: number,
  dp: number,
  colCount: number,
  onesIndex: number,
): string[] {
  const cells = Array.from({ length: colCount }, () => '');
  const str = formatScaledDecimal(scaled, dp);
  const [intPart, fracPart = ''] = str.split('.');

  for (let i = 0; i < intPart.length; i++) {
    const colIdx = onesIndex - (intPart.length - 1 - i);
    if (colIdx >= 0 && colIdx < colCount) {
      cells[colIdx] = intPart[i];
    }
  }
  for (let j = 0; j < fracPart.length; j++) {
    const colIdx = onesIndex + 1 + j;
    if (colIdx >= 0 && colIdx < colCount) {
      cells[colIdx] = fracPart[j];
    }
  }
  return cells;
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (place-value shift charts, ×10/×100, ÷10/÷100, basic metric)
// ---------------------------------------------------------------------------

function buildSupportPlaceValueShiftMul(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2] as const);
  const factor = 10 ** exp;
  // Pick 1-d.p. or 2-d.p. decimal in 0.25..9.85 (no trailing zero in hundredths if 2 d.p.)
  const scaled = rng.int(12, 985);
  const startText = formatScaledDecimal(scaled, 2);
  const ansText = mulPower10Text(scaled, 2, exp);
  const columns = ['H', 'T', 'O', 't', 'h'];
  const onesIndex = 2;

  return {
    signature: `sup-pv-mul:${startText}x${factor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Use the decimal place-value chart below to work out ${startText} × ${factor}.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns,
        decimalPointAfterIndex: onesIndex,
        rows: [
          { label: 'Start', values: digitsForTable(scaled, 2, columns.length, onesIndex) },
          { label: `× ${factor}`, values: columns.map(() => '') },
        ],
        alt: `Decimal place-value chart showing ${startText} ready to shift digits left for multiplying by ${factor}.`,
      },
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Multiplying by ${factor} shifts every digit ${placesWord(exp)} to the left on the place-value chart.`,
        `${startText} × ${factor} = ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPlaceValueShiftDiv(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2] as const);
  const divisor = 10 ** exp;
  // Keep dp + exp <= 3 so it fits cleanly in ['T', 'O', 't', 'h', 'th']
  const dp = exp === 1 ? rng.pick([1, 2] as const) : 1;
  const scaled = dp === 1 ? rng.int(12, 95) : rng.int(105, 985);
  const startText = formatScaledDecimal(scaled, dp);
  const ansText = divPower10Text(scaled, dp, exp);
  const columns = ['T', 'O', 't', 'h', 'th'];
  const onesIndex = 1;

  return {
    signature: `sup-pv-div:${startText}/${divisor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Use the decimal place-value chart below to work out ${startText} ÷ ${divisor}.`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns,
        decimalPointAfterIndex: onesIndex,
        rows: [
          { label: 'Start', values: digitsForTable(scaled, dp, columns.length, onesIndex) },
          { label: `÷ ${divisor}`, values: columns.map(() => '') },
        ],
        alt: `Decimal place-value chart showing ${startText} ready to shift digits right for dividing by ${divisor}.`,
      },
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Dividing by ${divisor} shifts every digit ${placesWord(exp)} to the right on the place-value chart.`,
        `${startText} ÷ ${divisor} = ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDirectMul10_100(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2] as const);
  const factor = 10 ** exp;
  const scaled = rng.int(5, 4950);
  const startText = formatScaledDecimal(scaled, 2);
  const ansText = mulPower10Text(scaled, 2, exp);

  return {
    signature: `sup-mul:${startText}x${factor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${startText} × ${factor}.`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Shift the digits ${placesWord(exp)} to the left (decimal point moves ${placesWord(exp)} right).`,
        `${startText} × ${factor} = ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDirectDiv10_100(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2] as const);
  const divisor = 10 ** exp;
  const dp = exp === 1 ? 2 : 1;
  const scaled = dp === 2 ? rng.int(15, 6500) : rng.int(12, 895);
  const startText = formatScaledDecimal(scaled, dp);
  const ansText = divPower10Text(scaled, dp, exp);

  return {
    signature: `sup-div:${startText}/${divisor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${startText} ÷ ${divisor}.`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Shift the digits ${placesWord(exp)} to the right (decimal point moves ${placesWord(exp)} left).`,
        `${startText} ÷ ${divisor} = ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMetricToSmaller(qNum: number, rng: Rng): BuiltQuestion {
  const conversions = [
    { from: 'm', to: 'cm', exp: 2 as const, factor: 100 },
    { from: 'km', to: 'm', exp: 3 as const, factor: 1000 },
    { from: 'kg', to: 'g', exp: 3 as const, factor: 1000 },
    { from: 'L', to: 'ml', exp: 3 as const, factor: 1000 },
  ] as const;
  const conv = rng.pick(conversions);
  const scaled = rng.int(12, 895);
  const startText = formatScaledDecimal(scaled, 2);
  const ansText = mulPower10Text(scaled, 2, conv.exp);

  return {
    signature: `sup-m2s:${startText}${conv.from}->${conv.to}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Convert ${startText} ${conv.from} into ${conv.to}. (Remember: 1 ${conv.from} = ${conv.factor} ${conv.to}.)`,
      answerLines: 1,
      answer: `${ansText} ${conv.to}`,
      workingSteps: [
        `To convert from ${conv.from} to ${conv.to}, multiply by ${conv.factor}.`,
        `${startText} × ${conv.factor} = ${ansText} ${conv.to}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportMetricToLarger(qNum: number, rng: Rng): BuiltQuestion {
  const conversions = [
    { from: 'cm', to: 'm', exp: 2 as const, factor: 100, min: 35, max: 650 },
    { from: 'm', to: 'km', exp: 3 as const, factor: 1000, min: 250, max: 4500 },
    { from: 'g', to: 'kg', exp: 3 as const, factor: 1000, min: 250, max: 4800 },
    { from: 'ml', to: 'L', exp: 3 as const, factor: 1000, min: 150, max: 3750 },
  ] as const;
  const conv = rng.pick(conversions);
  const raw = rng.int(conv.min, conv.max);
  // Keep clean 10-multiples for Support
  const cleanVal = Math.round(raw / 10) * 10;
  const ansText = divPower10Text(cleanVal, 0, conv.exp);

  return {
    signature: `sup-m2l:${cleanVal}${conv.from}->${conv.to}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Convert ${cleanVal} ${conv.from} into ${conv.to} as a decimal. (Remember: ${conv.factor} ${conv.from} = 1 ${conv.to}.)`,
      answerLines: 1,
      answer: `${ansText} ${conv.to}`,
      workingSteps: [
        `To convert from ${conv.from} to ${conv.to}, divide by ${conv.factor}.`,
        `${cleanVal} ÷ ${conv.factor} = ${ansText} ${conv.to}.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (×/÷ 10, 100, 1000 up to 2 d.p. + all 4 metric pairs)
// ---------------------------------------------------------------------------

function buildCoreMulPower10(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2, 3] as const);
  const factor = 10 ** exp;
  const scaled = rng.int(4, 9985);
  const startText = formatScaledDecimal(scaled, 2);
  const ansText = mulPower10Text(scaled, 2, exp);

  return {
    signature: `core-mul:${startText}x${factor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Work out ${startText} × ${factor}.`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Multiplying by ${factor} moves every digit ${placesWord(exp)} to the left.`,
        `${startText} × ${factor} = ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreDivPower10(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2, 3] as const);
  const divisor = 10 ** exp;
  // Ensure result has at most 4 decimal places (dp + exp <= 4)
  const dp = exp === 3 ? rng.pick([0, 1] as const) : 2;
  const scaled =
    dp === 0
      ? rng.int(15, 8950)
      : dp === 1
        ? rng.int(15, 4500)
        : rng.int(12, 9850);
  const startText = formatScaledDecimal(scaled, dp);
  const ansText = divPower10Text(scaled, dp, exp);

  return {
    signature: `core-div:${startText}/${divisor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Work out ${startText} ÷ ${divisor}.`,
      answerLines: 1,
      answer: ansText,
      workingSteps: [
        `Dividing by ${divisor} moves every digit ${placesWord(exp)} to the right.`,
        `${startText} ÷ ${divisor} = ${ansText}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreConvertKmM(qNum: number, rng: Rng): BuiltQuestion {
  const islandA = rng.pick(MALDIVIAN_ISLANDS);
  const islandB = rng.pick(MALDIVIAN_ISLANDS.filter((i) => i.name !== islandA.name));
  const toMeters = rng.bool();

  if (toMeters) {
    const scaled = rng.int(105, 2485); // 1.05 km .. 24.85 km
    const kmText = formatScaledDecimal(scaled, 2);
    const mText = mulPower10Text(scaled, 2, 3);
    return {
      signature: `core-km2m:${kmText}`,
      question: {
        id: `naf615-q${qNum}`,
        number: qNum,
        prompt: `A ferry route near ${islandA.display} towards ${islandB.display} measures ${kmText} km. Express this distance in metres (m).`,
        answerLines: 1,
        answer: `${mText} m`,
        workingSteps: [
          `1 km = 1000 m, so multiply by 1000.`,
          `${kmText} × 1000 = ${mText} m.`,
        ],
        marks: 1,
      },
    };
  }

  const meters = rng.int(125, 9850);
  const kmText = divPower10Text(meters, 0, 3);
  return {
    signature: `core-m2km:${meters}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `The coastal road around ${islandA.display} is ${meters} m long. Write this distance in kilometres (km).`,
      answerLines: 1,
      answer: `${kmText} km`,
      workingSteps: [
        `1000 m = 1 km, so divide by 1000.`,
        `${meters} ÷ 1000 = ${kmText} km.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreConvertMCm(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const toCm = rng.bool();

  if (toCm) {
    const scaled = rng.int(45, 985); // 0.45 m .. 9.85 m
    const mText = formatScaledDecimal(scaled, 2);
    const cmText = mulPower10Text(scaled, 2, 2);
    return {
      signature: `core-m2cm:${mText}`,
      question: {
        id: `naf615-q${qNum}`,
        number: qNum,
        prompt: `${student} measures a roll of banner cloth that is ${mText} m long. What is this length in centimetres (cm)?`,
        answerLines: 1,
        answer: `${cmText} cm`,
        workingSteps: [
          `1 m = 100 cm, so multiply by 100.`,
          `${mText} × 100 = ${cmText} cm.`,
        ],
        marks: 1,
      },
    };
  }

  const cm = rng.int(18, 975);
  const mText = divPower10Text(cm, 0, 2);
  return {
    signature: `core-cm2m:${cm}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `${student} cuts a piece of ribbon measuring ${cm} cm. Write this length in metres (m).`,
      answerLines: 1,
      answer: `${mText} m`,
      workingSteps: [
        `100 cm = 1 m, so divide by 100.`,
        `${cm} ÷ 100 = ${mText} m.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreConvertKgG(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const toGrams = rng.bool();

  if (toGrams) {
    const scaled = rng.int(35, 1285); // 0.35 kg .. 12.85 kg
    const kgText = formatScaledDecimal(scaled, 2);
    const gText = mulPower10Text(scaled, 2, 3);
    return {
      signature: `core-kg2g:${kgText}`,
      question: {
        id: `naf615-q${qNum}`,
        number: qNum,
        prompt: `${student} weighs a fresh skipjack tuna at ${kgText} kg. Convert this mass to grams (g).`,
        answerLines: 1,
        answer: `${gText} g`,
        workingSteps: [
          `1 kg = 1000 g, so multiply by 1000.`,
          `${kgText} × 1000 = ${gText} g.`,
        ],
        marks: 1,
      },
    };
  }

  const grams = rng.int(85, 8750);
  const kgText = divPower10Text(grams, 0, 3);
  return {
    signature: `core-g2kg:${grams}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `A basket of dried fish weighs ${grams} g. Express this mass in kilograms (kg).`,
      answerLines: 1,
      answer: `${kgText} kg`,
      workingSteps: [
        `1000 g = 1 kg, so divide by 1000.`,
        `${grams} ÷ 1000 = ${kgText} kg.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreConvertLMl(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const toMl = rng.bool();

  if (toMl) {
    const scaled = rng.int(25, 975); // 0.25 L .. 9.75 L
    const lText = formatScaledDecimal(scaled, 2);
    const mlText = mulPower10Text(scaled, 2, 3);
    return {
      signature: `core-l2ml:${lText}`,
      question: {
        id: `naf615-q${qNum}`,
        number: qNum,
        prompt: `A water dispenser at a school in ${island.display} holds ${lText} L of drinking water. How many millilitres (ml) is this?`,
        answerLines: 1,
        answer: `${mlText} ml`,
        workingSteps: [
          `1 L = 1000 ml, so multiply by 1000.`,
          `${lText} × 1000 = ${mlText} ml.`,
        ],
        marks: 1,
      },
    };
  }

  const ml = rng.int(120, 7650);
  const lText = divPower10Text(ml, 0, 3);
  return {
    signature: `core-ml2l:${ml}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `A jug contains ${ml} ml of kurumba water. Write this capacity in litres (L).`,
      answerLines: 1,
      answer: `${lText} L`,
      workingSteps: [
        `1000 ml = 1 L, so divide by 1000.`,
        `${ml} ÷ 1000 = ${lText} L.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (missing power-of-10, chained ops, mixed-unit problems)
// ---------------------------------------------------------------------------

function buildChallengeMissingPowerMul(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2, 3] as const);
  const factor = 10 ** exp;
  const scaled = rng.int(13, 987);
  const startText = formatScaledDecimal(scaled, 2);
  const resultText = mulPower10Text(scaled, 2, exp);

  return {
    signature: `chal-missmul:${startText}x${factor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Find the missing power of 10: ${startText} × ___ = ${resultText}.`,
      answerLines: 1,
      answer: String(factor),
      workingSteps: [
        `Compare the place value of the digits in ${startText} and ${resultText}: each digit shifted ${placesWord(exp)} to the left.`,
        `Therefore the missing factor is ${factor}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingPowerDiv(qNum: number, rng: Rng): BuiltQuestion {
  const exp = rng.pick([1, 2, 3] as const);
  const divisor = 10 ** exp;
  const dp = exp === 3 ? rng.pick([0, 1] as const) : 2;
  const scaled =
    dp === 0
      ? rng.int(25, 8950)
      : dp === 1
        ? rng.int(14, 4950)
        : rng.int(15, 9850);
  const startText = formatScaledDecimal(scaled, dp);
  const resultText = divPower10Text(scaled, dp, exp);

  return {
    signature: `chal-missdiv:${startText}/${divisor}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Find the missing power of 10: ${startText} ÷ ___ = ${resultText}.`,
      answerLines: 1,
      answer: String(divisor),
      workingSteps: [
        `Compare ${startText} and ${resultText}: each digit shifted ${placesWord(exp)} to the right.`,
        `Therefore the missing divisor is ${divisor}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeChainedOp(qNum: number, rng: Rng): BuiltQuestion {
  const chains = [
    { mulExp: 2 as const, divExp: 1 as const },
    { mulExp: 3 as const, divExp: 2 as const },
    { mulExp: 3 as const, divExp: 1 as const },
    { mulExp: 1 as const, divExp: 2 as const },
    { mulExp: 1 as const, divExp: 3 as const },
    { mulExp: 2 as const, divExp: 3 as const },
  ] as const;
  const ch = rng.pick(chains);
  const scaled = rng.int(14, 985);
  const startText = formatScaledDecimal(scaled, 2);
  const midText = mulPower10Text(scaled, 2, ch.mulExp);
  const netShift = ch.mulExp - ch.divExp; // between -2 and +2
  const finalText =
    netShift >= 0
      ? formatScaledDecimal(scaled * 10 ** Math.max(0, netShift - 2), Math.max(0, 2 - netShift))
      : formatScaledDecimal(scaled, 2 - netShift);

  return {
    signature: `chal-chain:${startText}x${10 ** ch.mulExp}/${10 ** ch.divExp}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Work out (${startText} × ${10 ** ch.mulExp}) ÷ ${10 ** ch.divExp}.`,
      answerLines: 2,
      answer: finalText,
      workingSteps: [
        `First multiply: ${startText} × ${10 ** ch.mulExp} = ${midText}.`,
        `Then divide by ${10 ** ch.divExp}: ${midText} ÷ ${10 ** ch.divExp} = ${finalText}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCompareUnits(qNum: number, rng: Rng): BuiltQuestion {
  const units = [
    { big: 'km', small: 'm', factor: 1000, exp: 3 as const, context: 'ferry distances' },
    { big: 'kg', small: 'g', factor: 1000, exp: 3 as const, context: 'tuna masses' },
    { big: 'L', small: 'ml', factor: 1000, exp: 3 as const, context: 'water tank volumes' },
    { big: 'm', small: 'cm', factor: 100, exp: 2 as const, context: 'ribbon lengths' },
  ] as const;
  const u = rng.pick(units);
  const bigScaled = rng.int(115, 785); // 1.15 .. 7.85
  const bigInSmall = bigScaled * (u.factor / 100);
  const delta = rng.pick([-150, -75, -40, 40, 85, 120] as const);
  const smallVal = Math.max(50, bigInSmall + delta);
  const bigText = formatScaledDecimal(bigScaled, 2);
  const diffSmall = Math.abs(bigInSmall - smallVal);
  const winner = bigInSmall > smallVal ? `${bigText} ${u.big}` : `${smallVal} ${u.small}`;

  return {
    signature: `chal-cmp:${bigText}${u.big}-vs-${smallVal}${u.small}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Compare these two ${u.context}: ${bigText} ${u.big} and ${smallVal} ${u.small}. Which is greater, and by how many ${u.small}?`,
      answerLines: 2,
      answer: `${winner} is greater by ${diffSmall} ${u.small}`,
      workingSteps: [
        `Convert ${bigText} ${u.big} to ${u.small}: ${bigText} × ${u.factor} = ${bigInSmall} ${u.small}.`,
        `Compare ${bigInSmall} ${u.small} and ${smallVal} ${u.small}: difference = ${diffSmall} ${u.small}, so ${winner} is greater.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTotalInLargerUnit(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const units = [
    { big: 'L', small: 'ml', factor: 1000, exp: 3 as const, item: 'mango juice' },
    { big: 'kg', small: 'g', factor: 1000, exp: 3 as const, item: 'fresh tuna' },
    { big: 'km', small: 'm', factor: 1000, exp: 3 as const, item: 'cycling distance' },
    { big: 'm', small: 'cm', factor: 100, exp: 2 as const, item: 'ribbon' },
  ] as const;
  const u = rng.pick(units);
  const bigScaled = rng.int(115, 585); // 2 d.p.
  const smallVal = u.factor === 1000 ? rng.int(12, 89) * 10 : rng.int(15, 95);
  const bigText = formatScaledDecimal(bigScaled, 2);
  const smallInBigText = divPower10Text(smallVal, 0, u.exp);
  const totalInSmall = bigScaled * (u.factor / 100) + smallVal;
  const totalInBigText = divPower10Text(totalInSmall, 0, u.exp);

  return {
    signature: `chal-tot:${bigText}${u.big}+${smallVal}${u.small}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `${student} combines ${bigText} ${u.big} and ${smallVal} ${u.small} of ${u.item}. Find the total in ${u.big}.`,
      answerLines: 2,
      answer: `${totalInBigText} ${u.big}`,
      workingSteps: [
        `Convert ${smallVal} ${u.small} to ${u.big}: ${smallVal} ÷ ${u.factor} = ${smallInBigText} ${u.big}.`,
        `Add: ${bigText} + ${smallInBigText} = ${totalInBigText} ${u.big}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePlaceValueOperation(qNum: number, rng: Rng): BuiltQuestion {
  const ops = [
    { label: '× 10', isMul: true, exp: 1 as const },
    { label: '× 100', isMul: true, exp: 2 as const },
    { label: '÷ 10', isMul: false, exp: 1 as const },
    { label: '÷ 100', isMul: false, exp: 2 as const },
  ] as const;
  const op = rng.pick(ops);
  const columns = ['H', 'T', 'O', 't', 'h', 'th'];
  const onesIndex = 2;

  // Choose start so both start and result fit cleanly in ['H', 'T', 'O', 't', 'h', 'th']
  const startDp = op.isMul ? 2 : 1;
  const scaled = op.isMul
    ? op.exp === 2
      ? rng.int(112, 895) // 1.12 .. 8.95 -> 112 .. 895
      : rng.int(112, 985) // 1.12 .. 9.85 -> 11.2 .. 98.5
    : rng.int(12, 95); // 1.2 .. 9.5 -> 0.12 .. 0.95 or 0.012 .. 0.095

  const startText = formatScaledDecimal(scaled, startDp);
  const endScaled = op.isMul ? scaled : scaled;
  const endDp = op.isMul ? startDp - op.exp : startDp + op.exp;
  const endText = formatScaledDecimal(endScaled, endDp);

  return {
    signature: `chal-pvop:${startText}->${endText}`,
    question: {
      id: `naf615-q${qNum}`,
      number: qNum,
      prompt: `Look at Row A (${startText}) and Row B (${endText}) in the place-value chart below. What single operation (× 10, × 100, ÷ 10, or ÷ 100) turns Row A into Row B?`,
      visual: {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns,
        decimalPointAfterIndex: onesIndex,
        rows: [
          { label: 'Row A', values: digitsForTable(scaled, startDp, columns.length, onesIndex) },
          { label: 'Row B', values: digitsForTable(endScaled, endDp, columns.length, onesIndex) },
        ],
        alt: `Decimal place-value chart comparing Row A (${startText}) and Row B (${endText}).`,
      },
      answerLines: 1,
      answer: op.label,
      workingSteps: [
        `Each digit in Row A (${startText}) shifted ${placesWord(op.exp)} to the ${op.isMul ? 'left' : 'right'} to form Row B (${endText}).`,
        `Therefore the operation is ${op.label}.`,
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
    buildSupportPlaceValueShiftMul,
    buildSupportPlaceValueShiftDiv,
    buildSupportDirectMul10_100,
    buildSupportDirectDiv10_100,
    buildSupportMetricToSmaller,
    buildSupportMetricToLarger,
  ],
  core: [
    buildCoreMulPower10,
    buildCoreDivPower10,
    buildCoreConvertKmM,
    buildCoreConvertMCm,
    buildCoreConvertKgG,
    buildCoreConvertLMl,
  ],
  challenge: [
    buildChallengeMissingPowerMul,
    buildChallengeMissingPowerDiv,
    buildChallengeChainedOp,
    buildChallengeCompareUnits,
    buildChallengeTotalInLargerUnit,
    buildChallengePlaceValueOperation,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use place-value shifts to multiply and divide decimals by 10 and 100, and convert between metric units.',
  core:
    'Multiply and divide decimals by 10, 100, and 1000, and convert accurately between km/m, m/cm, kg/g, and L/ml.',
  challenge:
    'Solve missing-factor powers-of-10 puzzles, chained decimal operations, and multi-unit metric conversion problems.',
};

export const naf615Generator: GeneratorModule = {
  outcomeCode: 'NAF615',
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
        'Explain why the digits shift to the left on a place-value chart when multiplying by 10, 100, or 1000.',
        'Why do you divide by 1000 to convert grams to kilograms, but divide by 100 to convert centimetres to metres?',
        'Without calculating fully, how can you tell whether 4.25 × 100 or 4250 ÷ 10 is larger?',
      ],
    };
  },
};
