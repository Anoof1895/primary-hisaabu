import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import { formatMvr } from '../dhivehi';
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
 * NAO409 (Grade 4 — Four operations (O)):
 * "Solve problems involving addition (up to 4-digit numerals) and the corresponding
 * subtraction by using personal strategies and explain the process."
 *
 * Covers complements to 10/100/1,000, jump strategy on `number-line` SVGs,
 * place-value partitioning & regrouping, `part-whole-bond` models, subtraction
 * across zeros, compensation, and Maldivian MVR shopping / best-buy / classroom
 * resource-saving problems.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

interface WholeShopBundleItem {
  name: string;
  priceMvr: number;
}

const SHOP_ITEMS_A: readonly WholeShopBundleItem[] = [
  { name: 'school backpack', priceMvr: 245 },
  { name: 'cricket bat', priceMvr: 320 },
  { name: 'study lamp', priceMvr: 285 },
  { name: 'dictionary set', priceMvr: 195 },
  { name: 'drawing kit', priceMvr: 165 },
  { name: 'lunchbox set', priceMvr: 145 },
] as const;

const SHOP_ITEMS_B: readonly WholeShopBundleItem[] = [
  { name: 'water bottle', priceMvr: 65 },
  { name: 'geometry set', priceMvr: 42 },
  { name: 'storybook', priceMvr: 75 },
  { name: 'pencil case', priceMvr: 55 },
  { name: 'pack of markers', priceMvr: 48 },
  { name: 'notebook pack', priceMvr: 85 },
] as const;

const CLASSROOM_RESOURCES = [
  { item: 'sheets of A4 paper', unit: 'sheets' },
  { item: 'reusable plastic folders', unit: 'folders' },
  { item: 'whiteboard markers', unit: 'markers' },
  { item: 'recycled craft cards', unit: 'cards' },
  { item: 'library book covers', unit: 'covers' },
] as const;

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function niceStep(span: number): number {
  if (span <= 120) return 20;
  if (span <= 250) return 50;
  if (span <= 600) return 100;
  return 200;
}

function buildJumpAdditionVisual(start: number, addend: number) {
  const hundreds = Math.floor(addend / 100) * 100;
  const tens = Math.floor((addend % 100) / 10) * 10;
  const ones = addend % 10;

  const jumps: Array<{ from: number; to: number; label: string }> = [];
  let cursor = start;
  if (hundreds > 0) {
    jumps.push({ from: cursor, to: cursor + hundreds, label: `+${hundreds}` });
    cursor += hundreds;
  }
  if (tens > 0) {
    jumps.push({ from: cursor, to: cursor + tens, label: `+${tens}` });
    cursor += tens;
  }
  if (ones > 0) {
    jumps.push({ from: cursor, to: cursor + ones, label: `+${ones}` });
    cursor += ones;
  }

  const step = niceStep(addend);
  const min = Math.floor(start / step) * step;
  const max = Math.ceil(cursor / step) * step;

  return {
    end: cursor,
    jumps,
    visual: {
      type: 'number-line' as const,
      min,
      max: max === min ? min + step : max,
      step,
      jumps,
      markers: [{ value: cursor, label: '?', hidden: true }],
      alt: `Number line jump strategy starting at ${start} with jumps ${jumps.map((j) => j.label).join(', ')} to find ${start} + ${addend}.`,
    },
  };
}

function buildJumpSubtractionVisual(start: number, subtrahend: number) {
  const hundreds = Math.floor(subtrahend / 100) * 100;
  const tens = Math.floor((subtrahend % 100) / 10) * 10;
  const ones = subtrahend % 10;

  const jumps: Array<{ from: number; to: number; label: string }> = [];
  let cursor = start;
  if (hundreds > 0) {
    jumps.push({ from: cursor, to: cursor - hundreds, label: `-${hundreds}` });
    cursor -= hundreds;
  }
  if (tens > 0) {
    jumps.push({ from: cursor, to: cursor - tens, label: `-${tens}` });
    cursor -= tens;
  }
  if (ones > 0) {
    jumps.push({ from: cursor, to: cursor - ones, label: `-${ones}` });
    cursor -= ones;
  }

  const step = niceStep(subtrahend);
  const min = Math.floor(cursor / step) * step;
  const max = Math.ceil(start / step) * step;

  return {
    end: cursor,
    jumps,
    visual: {
      type: 'number-line' as const,
      min,
      max: max === min ? min + step : max,
      step,
      jumps,
      markers: [{ value: cursor, label: '?', hidden: true }],
      alt: `Number line jump strategy starting at ${start} with backward jumps ${jumps.map((j) => j.label).join(', ')} to find ${start} − ${subtrahend}.`,
    },
  };
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportComplement(qNum: number, rng: Rng): BuiltQuestion {
  const target = rng.pick([10, 100, 100, 1000, 1000] as const);
  let part: number;
  if (target === 10) {
    part = rng.int(2, 8);
  } else if (target === 100) {
    part = rng.bool(0.5) ? rng.int(1, 9) * 10 : rng.int(12, 88);
  } else {
    part = rng.int(12, 88) * 10;
  }
  const missing = target - part;

  return {
    signature: `sup-comp:${target}:${part}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Use complements to ${fmt(target)} to find the missing number: ${fmt(part)} + ___ = ${fmt(target)}`,
      answerLines: 1,
      answer: fmt(missing),
      workingSteps: [
        `Count on from ${fmt(part)} to reach ${fmt(target)}.`,
        `${fmt(target)} − ${fmt(part)} = ${fmt(missing)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportJumpAddition(qNum: number, rng: Rng): BuiltQuestion {
  const start = rng.int(21, 68) * 10 + rng.int(1, 8);
  const h = rng.int(1, 2) * 100;
  const t = rng.int(1, 4) * 10;
  const o = rng.int(2, 7);
  const addend = h + t + o;
  const { end, jumps, visual } = buildJumpAdditionVisual(start, addend);
  const chain = [
    String(start),
    ...jumps.map((j) => `${j.to} (${j.label})`),
  ].join(' → ');

  return {
    signature: `sup-jump-add:${start}+${addend}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Follow the jump strategy on the number line to calculate ${start} + ${addend}.`,
      visual,
      answerLines: 1,
      answer: fmt(end),
      workingSteps: [
        `Split ${addend} into ${h} + ${t} + ${o}.`,
        `Jump forward: ${chain}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPartWhole(qNum: number, rng: Rng): BuiltQuestion {
  const isAddition = rng.bool(0.55);
  // Minimal regrouping: pick digits that do not carry
  const h1 = rng.int(1, 4);
  const t1 = rng.int(1, 4);
  const o1 = rng.int(1, 4);
  const h2 = rng.int(1, 9 - h1);
  const t2 = rng.int(1, 9 - t1);
  const o2 = rng.int(1, 9 - o1);
  const left = h1 * 100 + t1 * 10 + o1;
  const right = h2 * 100 + t2 * 10 + o2;
  const whole = left + right;

  if (isAddition) {
    return {
      signature: `sup-pw-add:${left}:${right}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Find the missing whole in the part-whole model.`,
        visual: {
          type: 'part-whole-bond',
          whole: fmt(whole),
          leftPart: fmt(left),
          rightPart: fmt(right),
          missingSlot: 'whole',
          alt: `Part-whole bond with parts ${left} and ${right} and missing whole.`,
        },
        answerLines: 1,
        answer: fmt(whole),
        workingSteps: [
          `Add the two parts: ${left} + ${right}.`,
          `Combine hundreds, tens, and ones: ${fmt(whole)}.`,
        ],
        marks: 1,
      },
    };
  }

  return {
    signature: `sup-pw-sub:${whole}:${left}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Find the missing part in the part-whole model.`,
      visual: {
        type: 'part-whole-bond',
        whole: fmt(whole),
        leftPart: fmt(left),
        rightPart: fmt(right),
        missingSlot: 'right',
        alt: `Part-whole bond with whole ${whole}, left part ${left}, and missing right part.`,
      },
      answerLines: 1,
      answer: fmt(right),
      workingSteps: [
        `Subtract the known part from the whole: ${whole} − ${left}.`,
        `Missing part = ${fmt(right)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportPartitionNoRegroup(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.5);
  const th1 = rng.int(1, 4);
  const h1 = rng.int(1, 4);
  const t1 = rng.int(1, 4);
  const o1 = rng.int(1, 4);
  const th2 = rng.int(1, 8 - th1);
  const h2 = rng.int(1, 9 - h1);
  const t2 = rng.int(1, 9 - t1);
  const o2 = rng.int(1, 9 - o1);
  const a = th1 * 1000 + h1 * 100 + t1 * 10 + o1;
  const b = th2 * 1000 + h2 * 100 + t2 * 10 + o2;

  if (isAdd) {
    const sum = a + b;
    return {
      signature: `sup-part-add:${a}+${b}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Use place-value partitioning to calculate: ${fmt(a)} + ${fmt(b)}`,
        answerLines: 2,
        answer: fmt(sum),
        workingSteps: [
          `Add each place value: ${fmt((th1 + th2) * 1000)} + ${(h1 + h2) * 100} + ${(t1 + t2) * 10} + ${o1 + o2}.`,
          `Total = ${fmt(sum)}.`,
        ],
        marks: 1,
      },
    };
  }

  const whole = a + b;
  return {
    signature: `sup-part-sub:${whole}-${b}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Use place-value partitioning to calculate: ${fmt(whole)} − ${fmt(b)}`,
      answerLines: 2,
      answer: fmt(a),
      workingSteps: [
        `Subtract thousands, hundreds, tens, and ones separately.`,
        `${fmt(whole)} − ${fmt(b)} = ${fmt(a)}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportRelatedFact(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(125, 485);
  const b = rng.int(110, 395);
  const sum = a + b;
  const askFirst = rng.bool(0.5);
  const subtrahend = askFirst ? b : a;
  const answer = askFirst ? a : b;

  return {
    signature: `sup-fact:${a}+${b}-${subtrahend}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Given that ${a} + ${b} = ${sum}, use the related subtraction fact to find ${sum} − ${subtrahend}.`,
      answerLines: 1,
      answer: fmt(answer),
      workingSteps: [
        `Addition and subtraction are inverse operations.`,
        `Since ${a} + ${b} = ${sum}, ${sum} − ${subtrahend} = ${answer}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportWordProblem(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  if (rng.bool(0.5)) {
    const itemA = rng.pick(SHOP_ITEMS_A);
    const itemB = rng.pick(SHOP_ITEMS_B);
    const total = itemA.priceMvr + itemB.priceMvr;
    return {
      signature: `sup-word-mvr:${itemA.name}:${itemB.name}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `${student} buys a ${itemA.name} (${formatMvr(itemA.priceMvr)}) and a ${itemB.name} (${formatMvr(itemB.priceMvr)}) in ${island.display}. What is the total cost?`,
        answerLines: 2,
        answer: formatMvr(total),
        workingSteps: [
          `Add the two prices: ${itemA.priceMvr} + ${itemB.priceMvr}.`,
          `Total cost = ${formatMvr(total)}.`,
        ],
        marks: 2,
      },
    };
  }

  const res = rng.pick(CLASSROOM_RESOURCES);
  const term1 = rng.int(12, 38) * 10 + rng.int(1, 5);
  const term2 = rng.int(11, 34) * 10 + rng.int(1, 4);
  const total = term1 + term2;
  return {
    signature: `sup-word-res:${res.unit}:${term1}:${term2}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `To save classroom resources in ${island.display}, ${student}'s class reused ${term1} ${res.item} in Term 1 and ${term2} in Term 2. How many ${res.unit} were saved altogether?`,
      answerLines: 2,
      answer: `${fmt(total)} ${res.unit}`,
      workingSteps: [
        `Add the amounts saved: ${term1} + ${term2}.`,
        `Total saved = ${fmt(total)} ${res.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreJumpStrategy(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.55);
  if (isAdd) {
    const start = rng.int(112, 645) * 10 + rng.int(3, 9);
    const h = rng.int(1, 3) * 100;
    const t = rng.int(2, 7) * 10;
    const o = rng.int(3, 9);
    const addend = h + t + o;
    const { end, jumps, visual } = buildJumpAdditionVisual(start, addend);
    const chain = [
      fmt(start),
      ...jumps.map((j) => `${fmt(j.to)} (${j.label})`),
    ].join(' → ');

    return {
      signature: `core-jump-add:${start}+${addend}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Use the jump strategy shown on the number line to calculate ${fmt(start)} + ${addend}.`,
        visual,
        answerLines: 1,
        answer: fmt(end),
        workingSteps: [
          `Break ${addend} into ${h} + ${t} + ${o}.`,
          `Jump forward: ${chain}.`,
        ],
        marks: 2,
      },
    };
  }

  const start = rng.int(145, 785) * 10 + rng.int(1, 6);
  const h = rng.int(1, 3) * 100;
  const t = rng.int(2, 7) * 10;
  const o = rng.int(4, 9);
  const subtrahend = h + t + o;
  const { end, jumps, visual } = buildJumpSubtractionVisual(start, subtrahend);
  const chain = [
    fmt(start),
    ...jumps.map((j) => `${fmt(j.to)} (${j.label})`),
  ].join(' → ');

  return {
    signature: `core-jump-sub:${start}-${subtrahend}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Use the backward jump strategy on the number line to calculate ${fmt(start)} − ${subtrahend}.`,
      visual,
      answerLines: 1,
      answer: fmt(end),
      workingSteps: [
        `Break ${subtrahend} into ${h} + ${t} + ${o}.`,
        `Jump backward: ${chain}.`,
      ],
      marks: 2,
    },
  };
}

function buildCorePartWhole(qNum: number, rng: Rng): BuiltQuestion {
  const left = rng.int(1245, 4689);
  const right = rng.int(1156, 3875);
  const whole = left + right;
  const missingSlot = rng.pick(['whole', 'left', 'right'] as const);
  const answer =
    missingSlot === 'whole' ? whole : missingSlot === 'left' ? left : right;

  return {
    signature: `core-pw:${missingSlot}:${left}:${right}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt:
        missingSlot === 'whole'
          ? `Find the missing whole in the part-whole model.`
          : `Use subtraction to find the missing part in the part-whole model.`,
      visual: {
        type: 'part-whole-bond',
        whole: fmt(whole),
        leftPart: fmt(left),
        rightPart: fmt(right),
        missingSlot,
        alt: `Part-whole bond with whole ${fmt(whole)}, left part ${fmt(left)}, and right part ${fmt(right)}; missing ${missingSlot}.`,
      },
      answerLines: 1,
      answer: fmt(answer),
      workingSteps:
        missingSlot === 'whole'
          ? [
              `Add both parts: ${fmt(left)} + ${fmt(right)}.`,
              `Whole = ${fmt(whole)}.`,
            ]
          : [
              `Subtract the known part from the whole: ${fmt(whole)} − ${fmt(missingSlot === 'left' ? right : left)}.`,
              `Missing part = ${fmt(answer)}.`,
            ],
      marks: 2,
    },
  };
}

function buildCoreRegroupingAddSub(qNum: number, rng: Rng): BuiltQuestion {
  const isAdd = rng.bool(0.5);
  if (isAdd) {
    // Ensure regrouping in ones or tens
    const a = rng.int(13, 58) * 100 + rng.int(5, 9) * 10 + rng.int(5, 9);
    const b = rng.int(12, 37) * 100 + rng.int(5, 9) * 10 + rng.int(5, 9);
    const sum = a + b;
    return {
      signature: `core-reg-add:${a}+${b}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Calculate ${fmt(a)} + ${fmt(b)} using regrouping or partitioning. Show your working.`,
        answerLines: 2,
        answer: fmt(sum),
        workingSteps: [
          `Add ones and tens with regrouping, then hundreds and thousands.`,
          `${fmt(a)} + ${fmt(b)} = ${fmt(sum)}.`,
        ],
        marks: 2,
      },
    };
  }

  // Subtraction with regrouping
  const b = rng.int(11, 39) * 100 + rng.int(5, 9) * 10 + rng.int(5, 9);
  const diff = rng.int(12, 45) * 100 + rng.int(6, 9) * 10 + rng.int(6, 9);
  const a = b + diff;
  return {
    signature: `core-reg-sub:${a}-${b}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${fmt(a)} − ${fmt(b)} using regrouping. Show your working.`,
      answerLines: 2,
      answer: fmt(diff),
      workingSteps: [
        `Regroup where needed across ones, tens, and hundreds.`,
        `${fmt(a)} − ${fmt(b)} = ${fmt(diff)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreComplementCalc(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.bool(0.5);
  if (mode) {
    const a = rng.int(125, 875);
    const diff = 1000 - a;
    return {
      signature: `core-comp-1000:${a}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Use complements to 1,000 to calculate mentally: 1,000 − ${a}`,
        answerLines: 1,
        answer: fmt(diff),
        workingSteps: [
          `Count on from ${a} to the next hundred, then to 1,000.`,
          `${a} + ${diff} = 1,000, so 1,000 − ${a} = ${diff}.`,
        ],
        marks: 1,
      },
    };
  }

  const base = rng.int(1, 7) * 1000;
  const tail = rng.int(15, 85) * 10;
  const comp = 1000 - tail;
  const a = base + tail;
  const total = a + comp;
  return {
    signature: `core-comp-add:${a}+${comp}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Use complements to 1,000 to solve mentally: ${fmt(a)} + ${comp}`,
      answerLines: 1,
      answer: fmt(total),
      workingSteps: [
        `Notice ${tail} + ${comp} = 1,000.`,
        `${fmt(base)} + 1,000 = ${fmt(total)}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreBestBuyMvr(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const itemA = rng.pick(SHOP_ITEMS_A);
  const itemB = rng.pick(SHOP_ITEMS_B);
  const separateTotal = itemA.priceMvr + itemB.priceMvr;
  const discount = rng.int(15, 45);
  const bundlePrice = separateTotal - discount;

  return {
    signature: `core-bestbuy:${itemA.name}:${itemB.name}:${discount}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `In ${island.display}, Shop A sells a ${itemA.name} (${formatMvr(itemA.priceMvr)}) and a ${itemB.name} (${formatMvr(itemB.priceMvr)}) separately. Shop B sells both as a bundle for ${formatMvr(bundlePrice)}. How much does ${student} save by choosing the best buy?`,
      answerLines: 2,
      answer: formatMvr(discount),
      workingSteps: [
        `Shop A total: ${itemA.priceMvr} + ${itemB.priceMvr} = ${formatMvr(separateTotal)}.`,
        `Savings at Shop B: ${separateTotal} − ${bundlePrice} = ${formatMvr(discount)}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreClassroomResource(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const res = rng.pick(CLASSROOM_RESOURCES);
  const startStock = rng.int(22, 65) * 100 + rng.int(15, 85);
  const used = rng.int(11, 21) * 100 + rng.int(25, 95);
  const remaining = startStock - used;

  return {
    signature: `core-res:${res.unit}:${startStock}-${used}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `A school in ${island.display} started the year with ${fmt(startStock)} ${res.item}. After careful conservation, only ${fmt(used)} were used. How many ${res.unit} remain?`,
      answerLines: 2,
      answer: `${fmt(remaining)} ${res.unit}`,
      workingSteps: [
        `Subtract the amount used from the starting stock: ${fmt(startStock)} − ${fmt(used)}.`,
        `Remaining: ${fmt(remaining)} ${res.unit}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeAcrossZeros(qNum: number, rng: Rng): BuiltQuestion {
  const thousands = rng.int(3, 9);
  const hasLastDigit = rng.bool(0.4);
  const minuend = thousands * 1000 + (hasLastDigit ? rng.int(1, 4) : 0);
  const subtrahend =
    rng.int(1, thousands - 1) * 1000 +
    rng.int(1, 9) * 100 +
    rng.int(2, 9) * 10 +
    rng.int(5, 9);
  const diff = minuend - subtrahend;

  return {
    signature: `chal-zeros:${minuend}-${subtrahend}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Calculate ${fmt(minuend)} − ${fmt(subtrahend)} by regrouping across zeros (or counting on). Show your strategy.`,
      answerLines: 2,
      answer: fmt(diff),
      workingSteps: [
        `Regroup across zeros (or subtract 1 from both numbers to avoid zeros).`,
        `${fmt(minuend)} − ${fmt(subtrahend)} = ${fmt(diff)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeJumpAcrossThousand(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const isAdd = rng.bool(0.5);
  if (isAdd) {
    const start = rng.int(1, 5) * 1000 + rng.int(72, 89) * 10 + rng.int(3, 9);
    const addend = rng.int(2, 4) * 100 + rng.int(3, 8) * 10 + rng.int(4, 9);
    const { end, jumps, visual } = buildJumpAdditionVisual(start, addend);
    const chain = [
      fmt(start),
      ...jumps.map((j) => `${fmt(j.to)} (${j.label})`),
    ].join(' → ');

    return {
      signature: `chal-jump-add:${start}+${addend}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Follow the jump strategy crossing a thousand boundary to find ${fmt(start)} + ${addend}.`,
        visual,
        answerLines: 1,
        answer: fmt(end),
        workingSteps: [
          `Jump by hundreds, tens, and ones across the thousand boundary.`,
          `${chain}.`,
        ],
        marks: 2,
      },
    };
  }

  const start = rng.int(2, 7) * 1000 + rng.int(11, 28) * 10 + rng.int(1, 5);
  const subtrahend = rng.int(2, 4) * 100 + rng.int(3, 8) * 10 + rng.int(6, 9);
  const { end, jumps, visual } = buildJumpSubtractionVisual(start, subtrahend);
  const chain = [
    fmt(start),
    ...jumps.map((j) => `${fmt(j.to)} (${j.label})`),
  ].join(' → ');

  return {
    signature: `chal-jump-sub:${start}-${subtrahend}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Follow the backward jump strategy crossing a thousand boundary to find ${fmt(start)} − ${subtrahend}.`,
      visual,
      answerLines: 1,
      answer: fmt(end),
      workingSteps: [
        `Jump backward by hundreds, tens, and ones across the thousand boundary.`,
        `${chain}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengePartWhole(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(5, 9) * 1000 + rng.int(0, 2) * 100 + rng.int(1, 4) * 10 + rng.int(1, 4);
  const known = rng.int(1, 3) * 1000 + rng.int(5, 9) * 100 + rng.int(5, 9) * 10 + rng.int(6, 9);
  const missing = whole - known;
  const hideLeft = rng.bool(0.5);
  const left = hideLeft ? missing : known;
  const right = hideLeft ? known : missing;

  return {
    signature: `chal-pw:${whole}:${known}:${hideLeft ? 'L' : 'R'}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Find the missing 4-digit part in the part-whole model.`,
      visual: {
        type: 'part-whole-bond',
        whole: fmt(whole),
        leftPart: fmt(left),
        rightPart: fmt(right),
        missingSlot: hideLeft ? 'left' : 'right',
        alt: `Part-whole bond with whole ${fmt(whole)} and known part ${fmt(known)}; find missing part.`,
      },
      answerLines: 1,
      answer: fmt(missing),
      workingSteps: [
        `Subtract the known part from the whole: ${fmt(whole)} − ${fmt(known)}.`,
        `Missing part = ${fmt(missing)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingNumber(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.bool(0.5);
  if (mode) {
    const known = rng.int(1345, 3876);
    const missing = rng.int(1285, 3695);
    const total = known + missing;
    return {
      signature: `chal-miss-add:${known}:${total}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Find the missing number: ___ + ${fmt(known)} = ${fmt(total)}`,
        answerLines: 2,
        answer: fmt(missing),
        workingSteps: [
          `Use the inverse operation: ${fmt(total)} − ${fmt(known)}.`,
          `Missing number = ${fmt(missing)}.`,
        ],
        marks: 2,
      },
    };
  }

  const minuend = rng.int(4200, 8500);
  const diff = rng.int(1345, 3285);
  const missing = minuend - diff;
  return {
    signature: `chal-miss-sub:${minuend}:${diff}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Find the missing number: ${fmt(minuend)} − ___ = ${fmt(diff)}`,
      answerLines: 2,
      answer: fmt(missing),
      workingSteps: [
        `Subtract the difference from the starting number: ${fmt(minuend)} − ${fmt(diff)}.`,
        `Missing number = ${fmt(missing)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeCompensation(qNum: number, rng: Rng): BuiltQuestion {
  const friendly = rng.pick([1000, 2000, 3000] as const);
  const offset = rng.int(2, 5);
  const nearNum = friendly - offset;
  const isAdd = rng.bool(0.5);

  if (isAdd) {
    const a = rng.int(2145, 5876);
    const ans = a + nearNum;
    return {
      signature: `chal-comp-add:${a}+${nearNum}`,
      question: {
        id: `nao409-q${qNum}`,
        number: qNum,
        prompt: `Use compensation (friendly numbers) to calculate mentally: ${fmt(a)} + ${fmt(nearNum)}`,
        answerLines: 2,
        answer: fmt(ans),
        workingSteps: [
          `Add ${fmt(friendly)} instead of ${fmt(nearNum)}: ${fmt(a)} + ${fmt(friendly)} = ${fmt(a + friendly)}.`,
          `Compensate by subtracting ${offset}: ${fmt(a + friendly)} − ${offset} = ${fmt(ans)}.`,
        ],
        marks: 2,
      },
    };
  }

  const a = rng.int(friendly + 1235, friendly + 4875);
  const ans = a - nearNum;
  return {
    signature: `chal-comp-sub:${a}-${nearNum}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `Use compensation (friendly numbers) to calculate mentally: ${fmt(a)} − ${fmt(nearNum)}`,
      answerLines: 2,
      answer: fmt(ans),
      workingSteps: [
        `Subtract ${fmt(friendly)} instead of ${fmt(nearNum)}: ${fmt(a)} − ${fmt(friendly)} = ${fmt(a - friendly)}.`,
        `Compensate by adding ${offset} back: ${fmt(a - friendly)} + ${offset} = ${fmt(ans)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMultiStepMvr(qNum: number, rng: Rng): BuiltQuestion {
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const budget = rng.pick([1500, 2000, 2500, 3000] as const);
  const cost1 = rng.int(425, 895);
  const cost2 = rng.int(315, 585);
  const spent = cost1 + cost2;
  const change = budget - spent;

  return {
    signature: `chal-mvr:${budget}:${cost1}:${cost2}`,
    question: {
      id: `nao409-q${qNum}`,
      number: qNum,
      prompt: `${student}'s class in ${island.display} has a ${formatMvr(budget)} budget for eco-friendly supplies. They spend ${formatMvr(cost1)} on refillable markers and ${formatMvr(cost2)} on recycled paper. How much money is left?`,
      answerLines: 2,
      answer: formatMvr(change),
      workingSteps: [
        `Total spent: ${formatMvr(cost1)} + ${formatMvr(cost2)} = ${formatMvr(spent)}.`,
        `Remaining budget: ${formatMvr(budget)} − ${formatMvr(spent)} = ${formatMvr(change)}.`,
      ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportComplement,
    buildSupportJumpAddition,
    buildSupportPartWhole,
    buildSupportPartitionNoRegroup,
    buildSupportWordProblem,
    buildSupportRelatedFact,
  ],
  core: [
    buildCoreJumpStrategy,
    buildCorePartWhole,
    buildCoreRegroupingAddSub,
    buildCoreComplementCalc,
    buildCoreBestBuyMvr,
    buildCoreClassroomResource,
  ],
  challenge: [
    buildChallengeAcrossZeros,
    buildChallengeJumpAcrossThousand,
    buildChallengePartWhole,
    buildChallengeMissingNumber,
    buildChallengeCompensation,
    buildChallengeMultiStepMvr,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Use complements to 10, 100, and 1,000, number-line jumps, and part-whole models to add and subtract accurately.',
  core:
    'Solve each 4-digit addition and subtraction using jump strategies, part-whole models, or regrouping. Show your steps clearly.',
  challenge:
    'Apply regrouping across zeros, compensation, missing-number reasoning, and multi-step MVR problem solving. Check your answers.',
};

export const nao409Generator: GeneratorModule = {
  outcomeCode: 'NAO409',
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

      for (let attempt = 0; attempt < 30; attempt++) {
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
          const candidate = fallbackBuilder(i + 1, rng);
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
        'Which strategy (jump strategy, complements, or partitioning) felt fastest for you today, and why?',
        'How can you use addition to check whether a 4-digit subtraction answer is correct?',
        'Explain how comparing prices or tracking classroom supplies helps your family or school save resources.',
      ],
    };
  },
};
