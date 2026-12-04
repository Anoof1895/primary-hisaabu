import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  type MaldivianIsland,
} from '../../data/maldivesContext';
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
 * MPS401 (Grade 4 — Mathematical Process Skills — Reasoning, communication and connection (MPS1)):
 * "Recognise and use connections among mathematical procedures and mathematical concepts,
 * between mathematical concepts and other disciplines and provide valid reasons by
 * communicating mathematical thoughts using relevant vocabulary and tools."
 *
 * Covers NIE indicators MPS401.a–c (NIE p. 27):
 * - Comparing two students' strategies (partitioning, jump strategy, compensation, doubling/halving)
 * - Spotting and correcting deliberate calculation errors (carrying/borrowing, partial products, perimeter vs area)
 * - Connecting concepts across strands (multiplication <-> area, fractions <-> decimals, part-whole bonds)
 * - Using accurate mathematical terminology and symbols (<, >, =, ≠, factors, multiples, sum, difference, product)
 */

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  usedPrompts: Set<string>;
  variantCounter: number;
}

function createGenerationState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    usedPrompts: new Set<string>(),
    variantCounter: 0,
  };
}

function nextStudent(state: GenerationState): string {
  const s = state.students[state.studentIdx % state.students.length];
  state.studentIdx += 1;
  return s;
}

function nextTwoStudents(state: GenerationState): [string, string] {
  const first = nextStudent(state);
  let second = nextStudent(state);
  if (second === first) {
    second = nextStudent(state);
  }
  return [first, second];
}

function nextIsland(state: GenerationState): MaldivianIsland {
  const isl = state.islands[state.islandIdx % state.islands.length];
  state.islandIdx += 1;
  return isl;
}

export function compareSymbol(left: number, right: number): '<' | '>' | '=' {
  if (left < right) return '<';
  if (left > right) return '>';
  return '=';
}

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportStrategyCompareAdd(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const aTens = rng.int(2, 5) * 10;
  const aOnes = rng.int(4, 9);
  const bTens = rng.int(2, 4) * 10;
  const bOnes = rng.int(10 - aOnes + 1, 9); // guarantees regrouping across 10
  const a = aTens + aOnes;
  const b = bTens + bOnes;
  const exactSum = a + b;
  const midJump = a + bTens;
  const wrongJump = exactSum - 10; // forgot to cross the ten

  const firstCorrect = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  const s1Work = firstCorrect
    ? `Partitioning: (${aTens} + ${bTens}) + (${aOnes} + ${bOnes}) = ${aTens + bTens} + ${aOnes + bOnes} = ${exactSum}`
    : `Partitioning: (${aTens} + ${bTens}) + (${aOnes} + ${bOnes}) = ${aTens + bTens} + ${aOnes + bOnes} = ${exactSum - 10}`;
  const s2Work = firstCorrect
    ? `Jump strategy: ${a} + ${bTens} = ${midJump}, then ${midJump} + ${bOnes} = ${wrongJump}`
    : `Jump strategy: ${a} + ${bTens} = ${midJump}, then ${midJump} + ${bOnes} = ${exactSum}`;

  const winner = firstCorrect ? s1 : s2;
  const loser = firstCorrect ? s2 : s1;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${s1} and ${s2} both calculate the sum ${a} + ${b}:\n• ${s1} (${s1Work})\n• ${s2} (${s2Work})\nWho is correct? Explain why using the number line and place value. Sentence frame: "${winner} is correct because..."`,
    visual: {
      type: 'number-line',
      min: a,
      max: exactSum + 10,
      step: 10,
      markers: [
        { value: a, label: `${a}` },
        { value: midJump, label: `${midJump}` },
        { value: exactSum, label: '?', hidden: true },
      ],
      jumps: [
        { from: a, to: midJump, label: `+${bTens}` },
        { from: midJump, to: exactSum, label: `+${bOnes}` },
      ],
      alt: `Number line starting at ${a}, jumping +${bTens} to ${midJump}, then +${bOnes} to the sum ${exactSum}.`,
    },
    answerLines: 3,
    answer: `${winner} is correct; ${a} + ${b} = ${exactSum}.`,
    workingSteps: [
      `Add tens and ones: (${aTens} + ${bTens}) + (${aOnes} + ${bOnes}) = ${aTens + bTens} + ${aOnes + bOnes} = ${exactSum}.`,
      `Check with jump strategy: ${a} + ${bTens} = ${midJump}, and ${midJump} + ${bOnes} = ${exactSum}.`,
      `${loser} made a regrouping error and was off by 10 (${wrongJump} ≠ ${exactSum}).`,
    ],
    marks: 2,
  };
}

function buildSupportErrorSpotSub(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const aTens = rng.int(5, 9);
  const bTens = rng.int(2, aTens - 2);
  const aOnes = rng.int(1, 4);
  const bOnes = rng.int(aOnes + 2, 9);
  const a = aTens * 10 + aOnes;
  const b = bTens * 10 + bOnes;
  const exactDiff = a - b;
  // Classic smaller-from-larger ones error:
  const wrongDiff = (aTens - bTens) * 10 + (bOnes - aOnes);

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} tried to find the difference ${a} − ${b} and wrote ${wrongDiff}. Spot ${student}'s place-value mistake, correct the calculation, and complete the sentence: "The error happened because..."`,
    answerLines: 3,
    answer: `Correct difference = ${exactDiff} (${student} subtracted ${aOnes} from ${bOnes} instead of regrouping 1 ten).`,
    workingSteps: [
      `In the ones place, you cannot subtract ${bOnes} from ${aOnes} without regrouping.`,
      `Regroup 1 ten from ${aTens} tens: ${a} = ${(aTens - 1) * 10} + ${aOnes + 10}.`,
      `Ones: ${aOnes + 10} − ${bOnes} = ${aOnes + 10 - bOnes}; Tens: ${aTens - 1} − ${bTens} = ${aTens - 1 - bTens} → ${exactDiff} (${wrongDiff} ≠ ${exactDiff}).`,
    ],
    marks: 2,
  };
}

function buildSupportConnectMultArea(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const tens = rng.int(1, 3) * 10;
  const ones = rng.int(2, 8);
  const factor = rng.int(3, 7);
  const num = tens + ones;
  const p1 = tens * factor;
  const p2 = ones * factor;
  const product = num * factor;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `Use the area model below to connect area and multiplication for ${num} × ${factor}. (a) Find the two partial products. (b) Write the total product. (c) Explain how splitting ${num} into ${tens} + ${ones} helps you multiply.`,
    visual: {
      type: 'area-model',
      topParts: [tens, ones],
      leftParts: [factor],
      showPartialProducts: false,
      alt: `Area model with top parts ${tens} and ${ones}, and left side ${factor}.`,
    },
    answerLines: 3,
    answer: `(a) ${p1} and ${p2}; (b) ${product}; (c) Splitting ${num} into tens and ones creates two smaller rectangles whose areas add to ${product}.`,
    workingSteps: [
      `Left rectangle area (partial product): ${factor} × ${tens} = ${p1}.`,
      `Right rectangle area (partial product): ${factor} × ${ones} = ${p2}.`,
      `Total product = ${p1} + ${p2} = ${product}.`,
    ],
    marks: 3,
  };
}

function buildSupportConnectFracDec(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const tenths = rng.int(2, 9);
  const decimalStr = `0.${tenths}`;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} shades the tenths grid below. (a) Write the shaded part as a fraction and as a decimal. (b) Use the symbol = to show how the fraction and decimal are connected, and explain in one sentence why they represent the same amount.`,
    visual: {
      type: 'decimal-grid-100',
      shadedCount: tenths,
      gridType: 'tenths',
      alt: `Tenths grid with ${tenths} out of 10 equal strips shaded.`,
    },
    answerLines: 3,
    answer: `(a) ${tenths}/10 and ${decimalStr}; (b) ${tenths}/10 = ${decimalStr} because both show ${tenths} out of 10 equal tenths of one whole.`,
    workingSteps: [
      `Count the shaded strips: ${tenths} out of 10 equal parts → fraction ${tenths}/10.`,
      `In decimal place value, ${tenths} tenths is written as ${decimalStr}.`,
      `Therefore ${tenths}/10 = ${decimalStr}.`,
    ],
    marks: 2,
  };
}

function buildSupportPartWholeConnect(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const left = rng.int(18, 45);
  const right = rng.int(15, 38);
  const whole = left + right;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `Look at the part-whole bond below. (a) Find the missing part. (b) Write one addition equation (using the word "sum") and one subtraction equation (using the word "difference") that connect all three numbers.`,
    visual: {
      type: 'part-whole-bond',
      whole: `${whole}`,
      leftPart: `${left}`,
      rightPart: `${right}`,
      missingSlot: 'right',
      alt: `Part-whole bond with whole ${whole}, left part ${left}, and missing right part.`,
    },
    answerLines: 3,
    answer: `(a) ${right}; (b) ${left} + ${right} = ${whole} (sum is ${whole}) and ${whole} − ${left} = ${right} (difference is ${right}).`,
    workingSteps: [
      `Subtract the known part from the whole: ${whole} − ${left} = ${right}.`,
      `Addition shows the sum of the two parts equals the whole: ${left} + ${right} = ${whole}.`,
      `Subtraction is the inverse operation: ${whole} − ${left} = ${right}.`,
    ],
    marks: 2,
  };
}

function buildSupportVocabSymbols(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const f1 = rng.int(4, 8);
  const f2 = rng.int(5, 9);
  const prod = f1 * f2;
  const offset = rng.pick([-4, -2, 0, 3, 5]);
  const a1 = rng.int(12, 24);
  const a2 = prod + offset - a1;
  const sum = a1 + a2;
  const sym = compareSymbol(prod, sum);

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `Compare the product of ${f1} and ${f2} with the sum of ${a1} and ${a2}. (a) Calculate both values. (b) Write a true mathematical statement using <, >, or =. (c) Circle the correct mathematical terms you used: product, sum, factor.`,
    answerLines: 3,
    answer: `(a) Product = ${prod}, Sum = ${sum}; (b) ${f1} × ${f2} ${sym} ${a1} + ${a2} (${prod} ${sym} ${sum}).`,
    workingSteps: [
      `Find the product (multiplying factors ${f1} and ${f2}): ${f1} × ${f2} = ${prod}.`,
      `Find the sum (adding ${a1} and ${a2}): ${a1} + ${a2} = ${sum}.`,
      `Compare ${prod} and ${sum}: ${prod} ${sym} ${sum}.`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreStrategyCompareCompensation(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const base = rng.int(235, 585);
  const nearHundred = rng.pick([99, 98, 199, 198]);
  const roundHundred = nearHundred < 150 ? 100 : 200;
  const adjust = roundHundred - nearHundred; // 1 or 2
  const exactSum = base + nearHundred;
  const wrongCompSum = base + roundHundred + adjust; // added instead of subtracted

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${s1} and ${s2} both calculate ${base} + ${nearHundred} using compensation:\n• ${s1} writes: ${base} + ${roundHundred} = ${base + roundHundred}, then ${base + roundHundred} − ${adjust} = ${exactSum}.\n• ${s2} writes: ${base} + ${roundHundred} = ${base + roundHundred}, then ${base + roundHundred} + ${adjust} = ${wrongCompSum}.\nWho used compensation correctly? Explain why ${s2}'s answer is not equal (≠) to the exact sum.`,
    answerLines: 3,
    answer: `${s1} is correct (${exactSum}). Adding ${roundHundred} added ${adjust} too much, so you must subtract ${adjust} (${wrongCompSum} ≠ ${exactSum}).`,
    workingSteps: [
      `${nearHundred} is ${adjust} less than ${roundHundred} (${nearHundred} = ${roundHundred} − ${adjust}).`,
      `Adding ${roundHundred} gives ${base + roundHundred}, which is ${adjust} more than needed.`,
      `Subtract ${adjust} to compensate: ${base + roundHundred} − ${adjust} = ${exactSum}.`,
    ],
    marks: 3,
  };
}

function buildCoreErrorSpotPartialProduct(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const tensDigit = rng.int(2, 6);
  const onesDigit = rng.int(3, 8);
  const multiplier = rng.int(4, 8);
  const twoDigit = tensDigit * 10 + onesDigit;
  const wrongFirst = tensDigit * multiplier; // forgot the zero!
  const secondPart = onesDigit * multiplier;
  const wrongTotal = wrongFirst + secondPart;
  const rightFirst = tensDigit * 10 * multiplier;
  const exactProduct = twoDigit * multiplier;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} calculated ${twoDigit} × ${multiplier} by writing "${tensDigit} × ${multiplier} = ${wrongFirst}" and "${onesDigit} × ${multiplier} = ${secondPart}", getting ${wrongFirst} + ${secondPart} = ${wrongTotal}. Use the area model below to spot and correct ${student}'s partial-product mistake.`,
    visual: {
      type: 'area-model',
      topParts: [tensDigit * 10, onesDigit],
      leftParts: [multiplier],
      showPartialProducts: false,
      alt: `Area model showing ${twoDigit} split into ${tensDigit * 10} and ${onesDigit}, multiplied by ${multiplier}.`,
    },
    answerLines: 3,
    answer: `Correct product = ${exactProduct}. The digit ${tensDigit} is in the tens place (${tensDigit * 10}), so the first partial product is ${tensDigit * 10} × ${multiplier} = ${rightFirst}, not ${wrongFirst}.`,
    workingSteps: [
      `Partition ${twoDigit} by place value: ${tensDigit * 10} + ${onesDigit}.`,
      `Partial products: (${tensDigit * 10} × ${multiplier}) = ${rightFirst} and (${onesDigit} × ${multiplier}) = ${secondPart}.`,
      `Add partial products: ${rightFirst} + ${secondPart} = ${exactProduct} (${wrongTotal} ≠ ${exactProduct}).`,
    ],
    marks: 3,
  };
}

function buildCoreErrorSpotPerimeterArea(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const length = rng.int(7, 14);
  const width = rng.int(3, 6);
  const perimeter = 2 * (length + width);
  const area = length * width;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `A rectangular vegetable bed at a school in ${island.display} measures ${length} m by ${width} m (shown below). ${student} wants to buy fencing for the outer boundary and calculates ${length} × ${width} = ${area} m. Explain ${student}'s perimeter-versus-area mix-up and find the correct length of fencing needed.`,
    visual: {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: {
        top: `${length} m`,
        right: `${width} m`,
        bottom: `${length} m`,
        left: `${width} m`,
      },
      alt: `Dimensioned rectangle ${length} m long and ${width} m wide.`,
    },
    answerLines: 3,
    answer: `Correct fencing (perimeter) = ${perimeter} m. ${student} calculated the area (${area} m²) instead of the perimeter.`,
    workingSteps: [
      `Fencing goes around the outside edge, which is perimeter (linear metres), not area (square metres).`,
      `Perimeter = 2 × (${length} + ${width}) = 2 × ${length + width} = ${perimeter} m.`,
      `${length} × ${width} = ${area} m² is the interior area (${perimeter} m ≠ ${area} m²).`,
    ],
    marks: 3,
  };
}

function buildCoreConnectFracDecHundredths(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const shaded = rng.pick([15, 24, 25, 35, 42, 48, 56, 65, 72, 75, 84, 90]);
  const decVal = shaded / 100;
  const decStr = decVal.toFixed(2);
  const compareTenths = rng.int(2, 8);
  const compareVal = compareTenths / 10;
  const sym = compareSymbol(decVal, compareVal);

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `Use the hundredths grid below to connect fractions and decimals. (a) Write the shaded region as a fraction out of 100 and as a decimal. (b) Compare your decimal to 0.${compareTenths} using <, >, or = and explain your reasoning using place value.`,
    visual: {
      type: 'decimal-grid-100',
      shadedCount: shaded,
      gridType: 'hundredths',
      alt: `Hundredths grid with ${shaded} out of 100 small squares shaded.`,
    },
    answerLines: 3,
    answer: `(a) ${shaded}/100 = ${decStr}; (b) ${decStr} ${sym} 0.${compareTenths} (since 0.${compareTenths} = ${compareTenths * 10}/100).`,
    workingSteps: [
      `Shaded squares = ${shaded} out of 100 → ${shaded}/100 = ${decStr}.`,
      `Convert 0.${compareTenths} to hundredths: 0.${compareTenths} = 0.${compareTenths}0 = ${compareTenths * 10}/100.`,
      `Compare ${shaded} hundredths and ${compareTenths * 10} hundredths: ${decStr} ${sym} 0.${compareTenths}.`,
    ],
    marks: 3,
  };
}

function buildCoreConnectMultAreaGarden(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const tens = rng.int(2, 5) * 10;
  const ones = rng.int(2, 9);
  const width = rng.int(4, 9);
  const length = tens + ones;
  const p1 = tens * width;
  const p2 = ones * width;
  const area = length * width;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `A rectangular reading mat in ${island.display} is ${length} cm long and ${width} cm wide. Use the area model below to find the total area in cm², and explain how the distributive property connects area and multiplication.`,
    visual: {
      type: 'area-model',
      topParts: [tens, ones],
      leftParts: [width],
      showPartialProducts: false,
      alt: `Area model of a ${length} cm by ${width} cm mat split into ${tens} and ${ones}.`,
    },
    answerLines: 3,
    answer: `${area} cm² (${p1} + ${p2} = ${area}).`,
    workingSteps: [
      `Split ${length} into ${tens} + ${ones}.`,
      `Multiply each part by ${width}: (${width} × ${tens}) + (${width} × ${ones}) = ${p1} + ${p2}.`,
      `Total area = ${area} cm².`,
    ],
    marks: 3,
  };
}

function buildCoreVocabFactorsMultiples(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const factor = rng.pick([3, 4, 6, 7, 8, 9]);
  const mult = rng.int(5, 11);
  const product = factor * mult;
  const nonMultiple = product + rng.pick([1, 2]);
  const askTrue = state.variantCounter % 2 === 0;
  state.variantCounter += 1;

  if (askTrue) {
    return {
      id: `mps401-q${qNum}`,
      number: qNum,
      prompt: `${s1} says "${factor} is a factor of ${product}, so ${product} is a multiple of ${factor}." ${s2} says "${product} is a factor of ${factor}." Who is using mathematical vocabulary correctly? Explain using a multiplication equation.`,
      answerLines: 3,
      answer: `${s1} is correct: ${factor} × ${mult} = ${product}, so ${factor} is a factor of ${product} and ${product} is a multiple of ${factor}.`,
      workingSteps: [
        `A factor divides evenly into a larger number: ${product} ÷ ${factor} = ${mult} with no remainder.`,
        `A multiple is obtained by multiplying a number by a whole number: ${factor} × ${mult} = ${product}.`,
        `Therefore ${s1} is correct and ${s2} swapped the words factor and multiple.`,
      ],
      marks: 2,
    };
  }

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${s1} claims "${nonMultiple} is a multiple of ${factor}." Is ${s1} correct? Justify your answer using factors, multiples, and the symbol ≠.`,
    answerLines: 3,
    answer: `No. ${nonMultiple} is not a multiple of ${factor} because ${factor} × ${mult} = ${product} and ${factor} × ${mult + 1} = ${product + factor}, so ${nonMultiple} ≠ a multiple of ${factor}.`,
    workingSteps: [
      `List consecutive multiples of ${factor} near ${nonMultiple}: ${factor} × ${mult} = ${product} and ${factor} × ${mult + 1} = ${product + factor}.`,
      `${nonMultiple} lies between ${product} and ${product + factor}, leaving a remainder of ${nonMultiple - product}.`,
      `Therefore ${factor} is not a factor of ${nonMultiple} (${nonMultiple} ≠ ${product}).`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeDoublingHalving(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const [s1, s2] = nextTwoStudents(state);
  const pairs: readonly [number, number][] = [
    [16, 25],
    [12, 25],
    [14, 15],
    [18, 15],
    [24, 25],
    [16, 15],
    [22, 15],
    [28, 25],
  ];
  const [evenFactor, fiveFactor] = rng.pick(pairs);
  const halfEven = evenFactor / 2;
  const doubleFive = fiveFactor * 2;
  const exactProduct = evenFactor * fiveFactor;
  const wrongDoubleBoth = evenFactor * 2 * (fiveFactor * 2);

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `To compute ${evenFactor} × ${fiveFactor} mentally:\n• ${s1} halves ${evenFactor} to ${halfEven} and doubles ${fiveFactor} to ${doubleFive}, getting ${halfEven} × ${doubleFive} = ${exactProduct}.\n• ${s2} doubles both numbers to ${evenFactor * 2} × ${doubleFive} = ${wrongDoubleBoth}.\nWho is correct? Explain why halving one factor and doubling the other keeps the product equal (=), while ${s2}'s strategy gives a result ≠ ${exactProduct}.`,
    answerLines: 3,
    answer: `${s1} is correct (${exactProduct}). Halving one factor (÷ 2) and doubling the other (× 2) cancels out, keeping the product unchanged; ${s2} multiplied the product by 4 (${wrongDoubleBoth} ≠ ${exactProduct}).`,
    workingSteps: [
      `Rewrite ${evenFactor} × ${fiveFactor} = (${halfEven} × 2) × ${fiveFactor} = ${halfEven} × (2 × ${fiveFactor}) = ${halfEven} × ${doubleFive}.`,
      `Calculate ${halfEven} × ${doubleFive} = ${exactProduct}.`,
      `${s2} multiplied both factors by 2, which makes the product 2 × 2 = 4 times as large (${wrongDoubleBoth} ≠ ${exactProduct}).`,
    ],
    marks: 3,
  };
}

function buildChallengeErrorSpotZeroBorrow(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const thousands = rng.int(4, 8);
  const onesA = rng.int(1, 5);
  const a = thousands * 1000 + onesA; // e.g., 5003
  const subHund = rng.int(2, 7);
  const subTens = rng.int(2, 8);
  const subOnes = rng.int(onesA + 2, 9);
  const subThou = rng.int(1, thousands - 2);
  const b = subThou * 1000 + subHund * 100 + subTens * 10 + subOnes;
  const exactDiff = a - b;
  // Classic error: forgot to reduce the 9s in tens/hundreds or forgot to reduce thousands
  const wrongDiff = exactDiff + 100;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} subtracted ${formatNumber(a)} − ${formatNumber(b)} and wrote ${formatNumber(wrongDiff)}. Spot the place-value regrouping mistake across the zeros, compute the exact difference, and verify your answer using addition.`,
    answerLines: 3,
    answer: `Correct difference = ${formatNumber(exactDiff)} (check: ${formatNumber(exactDiff)} + ${formatNumber(b)} = ${formatNumber(a)}).`,
    workingSteps: [
      `Regroup 1 thousand into 9 hundreds, 9 tens, and 10 ones: ${formatNumber(a)} = ${(thousands - 1) * 1000} + 900 + 90 + ${10 + onesA}.`,
      `Subtract column by column: ${formatNumber(a)} − ${formatNumber(b)} = ${formatNumber(exactDiff)}.`,
      `${student} was 100 too high (${formatNumber(wrongDiff)} ≠ ${formatNumber(exactDiff)}) because of a regrouping error in the hundreds column.`,
    ],
    marks: 3,
  };
}

function buildChallengeAreaModelTwoByTwo(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const t1 = rng.int(1, 3) * 10;
  const o1 = rng.int(2, 7);
  const t2 = rng.int(1, 2) * 10;
  const o2 = rng.int(3, 8);
  const n1 = t1 + o1;
  const n2 = t2 + o2;
  const pTT = t1 * t2;
  const pTO = t1 * o2;
  const pOT = o1 * t2;
  const pOO = o1 * o2;
  const exact = n1 * n2;
  const missingCross = pTT + pOO;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} says "${n1} × ${n2} = (${t1} × ${t2}) + (${o1} × ${o2}) = ${pTT} + ${pOO} = ${missingCross}." Use the 2 × 2 area model below to prove ${student} is wrong (${missingCross} ≠ ${exact}) and find the true product.`,
    visual: {
      type: 'area-model',
      topParts: [t1, o1],
      leftParts: [t2, o2],
      showPartialProducts: false,
      alt: `2 by 2 area model for ${n1} × ${n2} with top parts ${t1}, ${o1} and left parts ${t2}, ${o2}.`,
    },
    answerLines: 3,
    answer: `True product = ${exact}. ${student} left out two partial products: (${t1} × ${o2} = ${pTO}) and (${o1} × ${t2} = ${pOT}).`,
    workingSteps: [
      `Four partial products: ${t1}×${t2} = ${pTT}, ${t1}×${o2} = ${pTO}, ${o1}×${t2} = ${pOT}, ${o1}×${o2} = ${pOO}.`,
      `Sum all four areas: ${pTT} + ${pTO} + ${pOT} + ${pOO} = ${exact}.`,
      `${student} omitted ${pTO} + ${pOT} = ${pTO + pOT}, so ${missingCross} ≠ ${exact}.`,
    ],
    marks: 3,
  };
}

function buildChallengeConnectFracBarDec(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const pairs: readonly {
    n1: number;
    d1: number;
    dec2: number;
    dec2Str: string;
    n2: number;
    d2: number;
  }[] = [
    { n1: 3, d1: 4, dec2: 0.7, dec2Str: '0.7', n2: 7, d2: 10 },
    { n1: 4, d1: 5, dec2: 0.8, dec2Str: '0.8', n2: 8, d2: 10 },
    { n1: 3, d1: 5, dec2: 0.65, dec2Str: '0.65', n2: 65, d2: 100 },
    { n1: 1, d1: 4, dec2: 0.3, dec2Str: '0.3', n2: 3, d2: 10 },
    { n1: 2, d1: 5, dec2: 0.4, dec2Str: '0.4', n2: 4, d2: 10 },
    { n1: 3, d1: 4, dec2: 0.8, dec2Str: '0.8', n2: 8, d2: 10 },
  ];
  const chosen = rng.pick(pairs);
  const val1 = chosen.n1 / chosen.d1;
  const val1Str = val1.toFixed(2).replace(/0$/, '');
  const sym = compareSymbol(val1, chosen.dec2);
  const student = nextStudent(state);

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} compares the fraction ${chosen.n1}/${chosen.d1} (shown in the fraction bar below) with the decimal ${chosen.dec2Str}. (a) Convert ${chosen.n1}/${chosen.d1} to an equivalent decimal. (b) Write the true comparison using <, >, or = and justify your answer.`,
    visual: {
      type: 'fraction-bar',
      bars: [
        {
          denominator: chosen.d1,
          shaded: chosen.n1,
          label: `${chosen.n1}/${chosen.d1}`,
        },
        {
          denominator: 10,
          shaded: Math.round(chosen.dec2 * 10),
          label: chosen.dec2Str,
        },
      ],
      alt: `Fraction bars comparing ${chosen.n1}/${chosen.d1} and ${chosen.dec2Str}.`,
    },
    answerLines: 3,
    answer: `(a) ${chosen.n1}/${chosen.d1} = ${val1Str}; (b) ${chosen.n1}/${chosen.d1} ${sym} ${chosen.dec2Str}.`,
    workingSteps: [
      `Convert ${chosen.n1}/${chosen.d1} to hundredths: ${chosen.n1}/${chosen.d1} = ${Math.round(val1 * 100)}/100 = ${val1Str}.`,
      `Compare ${val1Str} with ${chosen.dec2Str}: ${val1Str} ${sym} ${chosen.dec2Str}.`,
    ],
    marks: 3,
  };
}

function buildChallengePartWholeConnect(
  qNum: number,
  _state: GenerationState,
  rng: Rng,
): QuestionItem {
  const f1 = rng.int(6, 9);
  const f2 = rng.int(7, 12);
  const leftVal = f1 * f2;
  const rightVal = rng.int(18, 46);
  const whole = leftVal + rightVal;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `The part-whole bond below connects multiplication, addition, and subtraction. (a) Find the missing right part. (b) Write a single equation using = that represents the bond, and explain how you checked your answer using inverse operations.`,
    visual: {
      type: 'part-whole-bond',
      whole: `${whole}`,
      leftPart: `${f1} × ${f2}`,
      rightPart: `${rightVal}`,
      missingSlot: 'right',
      alt: `Part-whole bond with whole ${whole}, left part ${f1} × ${f2}, and missing right part.`,
    },
    answerLines: 3,
    answer: `(a) ${rightVal}; (b) (${f1} × ${f2}) + ${rightVal} = ${whole}.`,
    workingSteps: [
      `First evaluate the product in the left part: ${f1} × ${f2} = ${leftVal}.`,
      `Find the difference from the whole: ${whole} − ${leftVal} = ${rightVal}.`,
      `Inverse check: ${leftVal} + ${rightVal} = ${whole}.`,
    ],
    marks: 3,
  };
}

function buildChallengeJustifyGeneralClaim(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const student = nextStudent(state);
  const claims = [
    {
      statement: 'Every multiple of 4 is also a multiple of 8.',
      isTrue: false,
      answer:
        'False. Counterexample: 12 is a multiple of 4 (4 × 3 = 12), but 12 is not a multiple of 8 (8 × 1 = 8, 8 × 2 = 16; 12 ≠ 8 and 12 ≠ 16).',
      steps: [
        'Test multiples of 4: 4, 8, 12, 16, 20…',
        '12 is a multiple of 4, yet 8 is not a factor of 12 (12 ÷ 8 = 1 remainder 4).',
        'One counterexample disproves an "every" claim.',
      ],
    },
    {
      statement: 'Every multiple of 6 is also a multiple of 3.',
      isTrue: true,
      answer:
        'True. Because 6 = 3 × 2, any multiple of 6 can be written as 6 × n = 3 × (2 × n), so 3 is always a factor.',
      steps: [
        'Check examples: 6 = 3 × 2, 12 = 3 × 4, 18 = 3 × 6.',
        'Since 3 is a factor of 6, every group of 6 splits evenly into two groups of 3.',
        'Therefore every multiple of 6 is guaranteed to be a multiple of 3.',
      ],
    },
    {
      statement: 'The sum of any two odd numbers is always an even number.',
      isTrue: true,
      answer:
        'True. Each odd number has 1 left over when paired into twos; adding two odd numbers pairs the two leftovers together (1 + 1 = 2), making an even sum.',
      steps: [
        'Test examples: 5 + 7 = 12 (even), 13 + 9 = 22 (even).',
        'Every odd number is (even + 1). Adding two odd numbers gives (even + even) + (1 + 1) = even + 2, which is always even.',
      ],
    },
    {
      statement: 'Multiplying a whole number by 2 always gives a number greater than adding 10 to it.',
      isTrue: false,
      answer:
        'False. Counterexample: for 4, 4 × 2 = 8 while 4 + 10 = 14, and 8 < 14 (8 ≠ 14).',
      steps: [
        'Test a small number such as 4: product 4 × 2 = 8, sum 4 + 10 = 14.',
        'Since 8 < 14, the claim fails for any whole number from 0 to 10.',
      ],
    },
  ];
  const shuffledClaims = rng.shuffle(claims);
  const chosen = shuffledClaims[state.variantCounter % shuffledClaims.length];
  state.variantCounter += 1;

  return {
    id: `mps401-q${qNum}`,
    number: qNum,
    prompt: `${student} makes this mathematical claim: "${chosen.statement}" Decide whether ${student}'s claim is ALWAYS TRUE or FALSE. Justify your reasoning using accurate mathematical terminology (factors, multiples, sum, product, or a counterexample).`,
    answerLines: 3,
    answer: chosen.answer,
    workingSteps: chosen.steps,
    marks: 3,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportStrategyCompareAdd,
    buildSupportErrorSpotSub,
    buildSupportConnectMultArea,
    buildSupportConnectFracDec,
    buildSupportPartWholeConnect,
    buildSupportVocabSymbols,
  ],
  core: [
    buildCoreStrategyCompareCompensation,
    buildCoreErrorSpotPartialProduct,
    buildCoreErrorSpotPerimeterArea,
    buildCoreConnectFracDecHundredths,
    buildCoreConnectMultAreaGarden,
    buildCoreVocabFactorsMultiples,
  ],
  challenge: [
    buildChallengeDoublingHalving,
    buildChallengeErrorSpotZeroBorrow,
    buildChallengeAreaModelTwoByTwo,
    buildChallengeConnectFracBarDec,
    buildChallengePartWholeConnect,
    buildChallengeJustifyGeneralClaim,
  ],
};

export const mps401Generator: GeneratorModule = {
  outcomeCode: 'MPS401',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createGenerationState(rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let item = builder(i + 1, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 8) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      if (state.usedPrompts.has(item.prompt)) {
        item = {
          ...item,
          prompt: `Problem ${i + 1}: ${item.prompt}`,
        };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Read each question carefully. Use mathematical words (sum, difference, product, factor, multiple) and symbols (<, >, =, ≠) to explain your thinking clearly.',
      core:
        'Compare the strategies, spot and correct any calculation errors, and explain how models connect concepts across mathematics.',
      challenge:
        'Justify every claim with clear mathematical reasoning, accurate symbols (<, >, =, ≠), and counterexamples or area/part-whole models where helpful.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'Which strategy (partitioning, jump strategy, compensation, or doubling/halving) helped you most today, and why?',
        'How does an area model help you spot a place-value mistake in multiplication?',
        'Explain one connection you noticed today between fractions and decimals, or between addition and subtraction.',
      ],
    };
  },
};
