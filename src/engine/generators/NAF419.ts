import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  MET_SERVICE_HOTTEST_DAY_2024,
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX,
  MVR_SHOP_ITEMS,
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
 * NAF419 (Grade 4 — Fractions and decimals (F), NIE p. 36):
 * "Represent decimals on number line and compare decimals up to 2 decimal places."
 *
 * Covers:
 * - Support: 1 d.p. tenths on labelled number lines, direct comparisons, ordering,
 *   Maldives Meteorological Service temperatures, and height/length comparisons.
 * - Core: 2 d.p. decimals on hundredths number lines, trailing-zero comparisons
 *   (e.g. 0.4 vs 0.38), mixed 1 d.p./2 d.p. ordering, MVR prices, and swim times.
 * - Challenge: Tightly spaced 2 d.p. decimals on unmarked intervals, missing-digit
 *   comparison puzzles, midpoint decimals, and real-world price/measurement ordering.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function fmt1dp(tenths: number): string {
  return formatScaledDecimal(tenths, 1, false);
}

function fmt2dp(hundredths: number): string {
  return formatScaledDecimal(hundredths, 2, false);
}

function fmtClean2dp(hundredths: number): string {
  return formatScaledDecimal(hundredths, 2, true);
}

function compareSym(a: number, b: number): '<' | '>' | '=' {
  if (a < b) return '<';
  if (a > b) return '>';
  return '=';
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS (1 d.p. tenths)
// ---------------------------------------------------------------------------

function buildSupportNumberLineIdentify(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 6);
  const tenth = rng.int(1, 9);
  const totalTenths = whole * 10 + tenth;
  const decStr = fmt1dp(totalTenths);
  const value = totalTenths / 10;

  return {
    signature: `sup-nl-id:${totalTenths}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `What decimal is shown by the hidden marker (?) on the number line between ${whole} and ${whole + 1}?`,
      visual: {
        type: 'number-line',
        min: whole,
        max: whole + 1,
        step: 0.1,
        markers: [{ value, label: '?', hidden: true }],
        alt: `Number line from ${whole} to ${whole + 1} in steps of 0.1 with a hidden marker at ${decStr}.`,
      },
      answerLines: 1,
      answer: decStr,
      workingSteps: [
        `Each interval between ${whole} and ${whole + 1} is 1 tenth (0.1).`,
        `Counting ${tenth} ${tenth === 1 ? 'tick' : 'ticks'} past ${whole} gives ${decStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportNumberLineCompare(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 5);
  const aTenth = rng.int(1, 8);
  const candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
    (t) => Math.abs(t - aTenth) >= 2,
  );
  const bTenth = rng.pick(candidates);
  const aTotal = whole * 10 + aTenth;
  const bTotal = whole * 10 + bTenth;
  const aStr = fmt1dp(aTotal);
  const bStr = fmt1dp(bTotal);
  const sym = compareSym(aTotal, bTotal);

  return {
    signature: `sup-nl-cmp:${aTotal}:${bTotal}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Use the number line to compare ${aStr} and ${bStr} using < or >.`,
      visual: {
        type: 'number-line',
        min: whole,
        max: whole + 1,
        step: 0.1,
        markers: [
          { value: aTotal / 10, label: aStr },
          { value: bTotal / 10, label: bStr },
        ],
        alt: `Number line from ${whole} to ${whole + 1} with markers at ${aStr} and ${bStr}.`,
      },
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        `Numbers further to the right on a number line are greater.`,
        `Since ${aTotal > bTotal ? aStr : bStr} is to the right of ${aTotal > bTotal ? bStr : aStr}, ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportDirectCompareTenths(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const sameWhole = rng.bool(0.7);
  const wA = rng.int(0, 9);
  const wB = sameWhole ? wA : rng.pick([Math.max(0, wA - 1), wA + 1]);
  const tA = rng.int(1, 9);
  const tB = sameWhole
    ? rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((t) => t !== tA))
    : rng.int(1, 9);

  const aTotal = wA * 10 + tA;
  const bTotal = wB * 10 + tB;
  const aStr = fmt1dp(aTotal);
  const bStr = fmt1dp(bTotal);
  const sym = compareSym(aTotal, bTotal);

  return {
    signature: `sup-cmp:${aTotal}:${bTotal}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Compare the decimals using <, >, or =: ${aStr} ___ ${bStr}`,
      answerLines: 1,
      answer: `${aStr} ${sym} ${bStr}`,
      workingSteps: [
        sameWhole
          ? `Both numbers have ${wA} ones, so compare the tenths digits: ${tA} vs ${tB}.`
          : `Compare the ones digits first: ${wA} vs ${wB}.`,
        `Therefore, ${aStr} ${sym} ${bStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildSupportOrderTenths(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(1, 7);
  const tenths = rng.uniqueInts(4, 1, 9);
  const values = tenths.map((t) => whole * 10 + t);
  const ascending = rng.bool(0.5);
  const sorted = [...values].sort((a, b) => (ascending ? a - b : b - a));
  const dirLabel = ascending
    ? 'smallest to largest'
    : 'largest to smallest';

  return {
    signature: `sup-ord:${whole}:${values.join(',')}:${ascending ? 'asc' : 'desc'}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Order these decimals from ${dirLabel}: ${values.map(fmt1dp).join(', ')}`,
      answerLines: 1,
      answer: sorted.map(fmt1dp).join(', '),
      workingSteps: [
        `All four decimals have ${whole} in the ones place, so compare their tenths digits.`,
        `Ordered from ${dirLabel}: ${sorted.map(fmt1dp).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportMetTempCompare(qNum: number, rng: Rng): BuiltQuestion {
  const useHottest = rng.bool(0.45);
  if (useHottest) {
    const picked = rng.shuffle(MET_SERVICE_HOTTEST_DAY_2024.readings).slice(0, 3);
    const askWarmest = rng.bool(0.5);
    const sorted = [...picked].sort((a, b) =>
      askWarmest ? b.tempC - a.tempC : a.tempC - b.tempC,
    );
    const listText = picked
      .map((r) => `${r.island} (${r.tempC.toFixed(1)}°C)`)
      .join(', ');
    const target = sorted[0];

    return {
      signature: `sup-met-hot:${picked.map((r) => r.island).sort().join('|')}:${askWarmest ? 'max' : 'min'}`,
      question: {
        id: `naf419-q${qNum}`,
        number: qNum,
        prompt: `Maldives Meteorological Service recorded these feels-like temperatures: ${listText}. Which island was the ${askWarmest ? 'warmest' : 'coolest'}?`,
        answerLines: 1,
        answer: `${target.island} (${target.tempC.toFixed(1)}°C)`,
        workingSteps: [
          `Compare the whole-number degrees first, then the tenths digit.`,
          `${target.island} has the ${askWarmest ? 'greatest' : 'lowest'} reading at ${target.tempC.toFixed(1)}°C.`,
        ],
        marks: 1,
      },
    };
  }

  // Pick 3 months from L. Gan with distinct temperatures
  const uniqueTempMonths = MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months.filter(
    (m, idx, arr) => arr.findIndex((x) => x.tempC === m.tempC) === idx,
  );
  const picked = rng.shuffle(uniqueTempMonths).slice(0, 3);
  const sorted = [...picked].sort((a, b) => a.tempC - b.tempC);
  const listText = picked
    .map((m) => `${m.month} (${m.tempC.toFixed(1)}°C)`)
    .join(', ');

  return {
    signature: `sup-met-gan:${picked.map((m) => m.month).sort().join('|')}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `L. Gan recorded these maximum temperatures: ${listText}. Order the temperatures from coolest to warmest.`,
      answerLines: 1,
      answer: sorted.map((m) => `${m.tempC.toFixed(1)}°C`).join(', '),
      workingSteps: [
        `Compare the ones digits (30 vs 31) and then the tenths digits.`,
        `From coolest to warmest: ${sorted.map((m) => `${m.month} ${m.tempC.toFixed(1)}°C`).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportRealLifeHeightLength(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2] = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 2);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const aT = rng.int(12, 24);
  const bT = rng.pick(
    [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].filter(
      (x) => x !== aT,
    ),
  );
  const aStr = fmt1dp(aT);
  const bStr = fmt1dp(bT);
  const winner = aT > bT ? s1 : s2;
  const winStr = aT > bT ? aStr : bStr;

  return {
    signature: `sup-len:${aT}:${bT}:${s1}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `At a school sports day in ${island.display}, ${s1} jumped ${aStr} m and ${s2} jumped ${bStr} m. Who jumped further?`,
      answerLines: 1,
      answer: `${winner} (${winStr} m)`,
      workingSteps: [
        `Compare ${aStr} m and ${bStr} m by checking ones first, then tenths.`,
        `${winStr} m is greater, so ${winner} jumped further.`,
      ],
      marks: 1,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS (2 d.p. including trailing-zero comparisons)
// ---------------------------------------------------------------------------

function buildCoreNumberLine2dp(qNum: number, rng: Rng): BuiltQuestion {
  const baseTenths = rng.int(1, 28); // e.g. 0.1..2.8
  const offsetH = rng.int(1, 9);
  const minH = baseTenths * 10;
  const maxH = (baseTenths + 1) * 10;
  const valH = minH + offsetH;
  const minStr = fmt1dp(baseTenths);
  const maxStr = fmt1dp(baseTenths + 1);
  const valStr = fmt2dp(valH);

  return {
    signature: `core-nl-2dp:${valH}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `What 2-decimal-place number is marked by (?) on the number line between ${minStr} and ${maxStr}?`,
      visual: {
        type: 'number-line',
        min: minH / 100,
        max: maxH / 100,
        step: 0.01,
        markers: [{ value: valH / 100, label: '?', hidden: true }],
        alt: `Number line from ${minStr} to ${maxStr} in steps of 0.01 with a hidden marker at ${valStr}.`,
      },
      answerLines: 1,
      answer: valStr,
      workingSteps: [
        `The interval from ${minStr} (${fmt2dp(minH)}) to ${maxStr} (${fmt2dp(maxH)}) is split into 10 hundredths (step 0.01).`,
        `Counting ${offsetH} hundredths past ${fmt2dp(minH)} gives ${valStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreTrailingZeroCompare(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 6);
  const tenth = rng.int(2, 9);
  const mode = rng.pick(['less-close', 'greater-close', 'equal'] as const);

  const aH = whole * 100 + tenth * 10;
  const bH =
    mode === 'equal'
      ? aH
      : mode === 'less-close'
        ? aH - rng.int(1, 9) // e.g. 0.4 vs 0.38
        : aH + rng.int(1, 9); // e.g. 0.4 vs 0.43

  const swap = rng.bool(0.5);
  const leftVal = swap ? bH : aH;
  const rightVal = swap ? aH : bH;
  const leftStr = swap
    ? fmt2dp(bH)
    : fmt1dp(whole * 10 + tenth);
  const rightStr = swap
    ? fmt1dp(whole * 10 + tenth)
    : fmt2dp(bH);
  const sym = compareSym(leftVal, rightVal);

  return {
    signature: `core-trail:${leftStr}:${rightStr}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Compare ${leftStr} and ${rightStr} using <, >, or =. Rewrite both to hundredths to check.`,
      answerLines: 1,
      answer: `${leftStr} ${sym} ${rightStr}`,
      workingSteps: [
        `Write both with 2 decimal places: ${fmt2dp(leftVal)} and ${fmt2dp(rightVal)}.`,
        `Compare hundredths: ${leftVal} ${sym} ${rightVal}, so ${leftStr} ${sym} ${rightStr}.`,
      ],
      marks: 1,
    },
  };
}

function buildCoreOrder2dpMixed(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 5);
  const t = rng.int(2, 8);
  // Mix 1 d.p., zero-tenths, and nearby 2 d.p. numbers
  const poolH = [
    whole * 100 + t * 10, // e.g. 1.4
    whole * 100 + t, // e.g. 1.04
    whole * 100 + t * 10 - rng.int(1, 5), // e.g. 1.37
    whole * 100 + t * 10 + rng.int(2, 8), // e.g. 1.46
  ];
  const shuffled = rng.shuffle(poolH);
  const ascending = rng.bool(0.5);
  const sorted = [...poolH].sort((a, b) => (ascending ? a - b : b - a));
  const dirLabel = ascending
    ? 'smallest to largest'
    : 'largest to smallest';

  const formatItem = (h: number) =>
    h % 10 === 0 ? fmtClean2dp(h) : fmt2dp(h);

  return {
    signature: `core-ord:${whole}:${t}:${poolH.join(',')}:${ascending ? 'asc' : 'desc'}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Order these decimals from ${dirLabel}: ${shuffled.map(formatItem).join(', ')}`,
      answerLines: 1,
      answer: sorted.map(formatItem).join(', '),
      workingSteps: [
        `Rewrite all decimals to 2 decimal places: ${shuffled.map(fmt2dp).join(', ')}.`,
        `Order from ${dirLabel}: ${sorted.map(formatItem).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreNumberLineCloser(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 4);
  const midH = whole * 100 + 50;
  const distA = rng.pick([4, 6, 8, 12, 15, 18] as const);
  const distB = rng.pick(
    [5, 7, 10, 14, 16, 22, 25].filter((d) => d !== distA),
  );
  const aH = midH - distA;
  const bH = midH + distB;
  const aStr = fmt2dp(aH);
  const bStr = fmt2dp(bH);
  const midStr = fmt1dp(whole * 10 + 5);
  const closerStr = distA < distB ? aStr : bStr;

  return {
    signature: `core-nl-close:${aH}:${bH}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Points ${aStr} and ${bStr} are shown on the number line. Which decimal is closer to ${midStr}?`,
      visual: {
        type: 'number-line',
        min: whole,
        max: whole + 1,
        step: 0.1,
        markers: [
          { value: aH / 100, label: aStr },
          { value: bH / 100, label: bStr },
        ],
        alt: `Number line from ${whole} to ${whole + 1} with markers at ${aStr} and ${bStr}.`,
      },
      answerLines: 1,
      answer: closerStr,
      workingSteps: [
        `Distance from ${aStr} to ${fmt2dp(midH)} is 0.${String(distA).padStart(2, '0')}; distance from ${fmt2dp(midH)} to ${bStr} is 0.${String(distB).padStart(2, '0')}.`,
        `${closerStr} has the smaller distance to ${midStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreMvrPriceCompare(qNum: number, rng: Rng): BuiltQuestion {
  const item = rng.pick(MVR_SHOP_ITEMS);
  const baseLaari = Math.round(item.priceMvr * 100);
  const deltas = rng.shuffle([-45, -15, 0, 25, 55, 85]).slice(0, 3);
  const shops = rng.shuffle(['Harbour Mart', 'Atoll Store', 'Coral Corner', 'Island Plaza']).slice(0, 3);
  const offers = shops.map((shop, idx) => ({
    shop,
    laari: baseLaari + deltas[idx],
  }));
  const sorted = [...offers].sort((a, b) => a.laari - b.laari);
  const listText = offers
    .map((o) => `${o.shop}: ${formatMvr(o.laari / 100)}`)
    .join(', ');

  return {
    signature: `core-mvr:${item.name}:${offers.map((o) => o.laari).sort().join(',')}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Three shops sell a ${item.name.toLowerCase()} at these prices: ${listText}. Order the prices from cheapest to most expensive.`,
      answerLines: 1,
      answer: sorted.map((o) => formatMvr(o.laari / 100)).join(', '),
      workingSteps: [
        `Compare the Rufiyaa (whole number) part first, then the Laari (hundredths).`,
        `Cheapest to most expensive: ${sorted.map((o) => `${formatMvr(o.laari / 100)} (${o.shop})`).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreSwimTimeCompare(qNum: number, rng: Rng): BuiltQuestion {
  const [s1, s2, s3] = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 3);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const baseSec = rng.int(28, 42);
  const t = rng.int(3, 8);
  const hPool = rng.shuffle([
    baseSec * 100 + t * 10, // trailing-zero time e.g. 34.6 s
    baseSec * 100 + t * 10 - rng.int(2, 8), // faster e.g. 34.55 s
    baseSec * 100 + t * 10 + rng.int(2, 9), // slower e.g. 34.64 s
  ]);
  const racers = [
    { name: s1, h: hPool[0] },
    { name: s2, h: hPool[1] },
    { name: s3, h: hPool[2] },
  ];
  const sorted = [...racers].sort((a, b) => a.h - b.h);
  const fmtTime = (h: number) => `${h % 10 === 0 ? fmtClean2dp(h) : fmt2dp(h)} s`;
  const listText = racers.map((r) => `${r.name} (${fmtTime(r.h)})`).join(', ');

  return {
    signature: `core-swim:${baseSec}:${hPool.sort().join(',')}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `In a 50 m swim race in ${island.display}, three students recorded: ${listText}. Who won 1st place (fastest time)? Explain why.`,
      answerLines: 2,
      answer: `${sorted[0].name} (${fmtTime(sorted[0].h)})`,
      workingSteps: [
        `In a race, the smallest decimal time is the fastest.`,
        `Comparing hundredths: ${sorted.map((r) => `${fmt2dp(r.h)} s`).join(' < ')}, so ${sorted[0].name} finished 1st.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS (tightly spaced 2 d.p. & real-world reasoning)
// ---------------------------------------------------------------------------

function buildChallengeTightNumberLine(qNum: number, rng: Rng): BuiltQuestion {
  const baseTenths = rng.int(12, 48); // 1.2 .. 4.8
  const minH = baseTenths * 10;
  const maxH = (baseTenths + 1) * 10;
  const midH = minH + 5;
  const offsetH = rng.pick([1, 2, 3, 4, 6, 7, 8, 9] as const);
  const valH = minH + offsetH;
  const minStr = fmt2dp(minH);
  const midStr = fmt2dp(midH);
  const maxStr = fmt2dp(maxH);
  const valStr = fmt2dp(valH);

  // Hide intermediate tick labels so students count hundredths on unmarked intervals
  const tickLabels: Record<string, string> = {};
  for (let i = 0; i <= 10; i++) {
    const tH = minH + i;
    const key = fmtClean2dp(tH);
    if (i === 0) {
      tickLabels[key] = minStr;
    } else if (i === 5) {
      tickLabels[key] = midStr;
    } else if (i === 10) {
      tickLabels[key] = maxStr;
    } else if (tH !== valH) {
      tickLabels[key] = '';
    }
  }

  return {
    signature: `chal-nl-tight:${valH}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Only the endpoints and midpoint are labelled on this hundredths number line. Identify the exact 2-decimal-place value at (?).`,
      visual: {
        type: 'number-line',
        min: minH / 100,
        max: maxH / 100,
        step: 0.01,
        tickLabels,
        markers: [{ value: valH / 100, label: '?', hidden: true }],
        alt: `Unmarked hundredths number line from ${minStr} to ${maxStr} with midpoint ${midStr} and hidden marker at ${valStr}.`,
      },
      answerLines: 1,
      answer: valStr,
      workingSteps: [
        `There are 10 equal intervals between ${minStr} and ${maxStr}, so each tick increases by 0.01.`,
        `Counting ${offsetH} ticks right from ${minStr} lands on ${valStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOrderTight2dp(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(2, 9);
  const d = rng.int(2, 8);
  const valsH = [
    whole * 100 + d, // e.g. 4.06
    whole * 100 + d + 1, // e.g. 4.07
    whole * 100 + d * 10, // e.g. 4.6
    whole * 100 + d * 10 - 1, // e.g. 4.59
    whole * 100 + d * 10 + 1, // e.g. 4.61
  ];
  const shuffled = rng.shuffle(valsH);
  const ascending = rng.bool(0.5);
  const sorted = [...valsH].sort((a, b) => (ascending ? a - b : b - a));
  const dirLabel = ascending
    ? 'least to greatest'
    : 'greatest to least';
  const fmtItem = (h: number) => (h % 10 === 0 ? fmtClean2dp(h) : fmt2dp(h));

  return {
    signature: `chal-ord:${whole}:${d}:${ascending ? 'asc' : 'desc'}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Order these tightly spaced decimals from ${dirLabel}: ${shuffled.map(fmtItem).join(', ')}`,
      answerLines: 2,
      answer: sorted.map(fmtItem).join(', '),
      workingSteps: [
        `Align all five numbers to 2 decimal places: ${shuffled.map(fmt2dp).join(', ')}.`,
        `Order from ${dirLabel}: ${sorted.map(fmtItem).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeMissingDigitCompare(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const whole = rng.int(1, 8);
  const tenth = rng.int(2, 7);
  const askSmallest = rng.bool(0.5);

  if (askSmallest) {
    const h = rng.int(2, 8);
    const ansDigit = h + 1;
    const rhs = `${whole}.${tenth}${h}`;
    return {
      signature: `chal-dig-min:${whole}:${tenth}:${h}`,
      question: {
        id: `naf419-q${qNum}`,
        number: qNum,
        prompt: `Find the smallest digit that can replace □ to make the statement true: ${whole}.${tenth}□ > ${rhs}`,
        answerLines: 1,
        answer: String(ansDigit),
        workingSteps: [
          `The ones (${whole}) and tenths (${tenth}) digits match, so the hundredths digit □ must be greater than ${h}.`,
          `The smallest digit greater than ${h} is ${ansDigit} (${whole}.${tenth}${ansDigit} > ${rhs}).`,
        ],
        marks: 2,
      },
    };
  }

  const h = rng.int(1, 8);
  const ansDigit = tenth - 1;
  const rhs = `${whole}.${tenth}${h}`;
  return {
    signature: `chal-dig-max:${whole}:${tenth}:${h}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Find the largest digit that can replace □ to make the statement true: ${whole}.□${h} < ${rhs}`,
      answerLines: 1,
      answer: String(ansDigit),
      workingSteps: [
        `The ones (${whole}) and hundredths (${h}) digits match, so the tenths digit □ must be less than ${tenth}.`,
        `The largest digit less than ${tenth} is ${ansDigit} (${whole}.${ansDigit}${h} < ${rhs}).`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDecimalBetween(qNum: number, rng: Rng): BuiltQuestion {
  const whole = rng.int(0, 6);
  const aH = whole * 100 + rng.int(10, 74);
  const gap = rng.pick([4, 6, 8, 10, 12, 14] as const); // even gap -> exact hundredth midpoint
  const bH = aH + gap;
  const midH = (aH + bH) / 2;
  const aStr = aH % 10 === 0 ? fmtClean2dp(aH) : fmt2dp(aH);
  const bStr = bH % 10 === 0 ? fmtClean2dp(bH) : fmt2dp(bH);
  const midStr = fmt2dp(midH);

  return {
    signature: `chal-mid:${aH}:${bH}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Write the 2-decimal-place number that lies halfway between ${aStr} and ${bStr}.`,
      answerLines: 1,
      answer: midStr,
      workingSteps: [
        `Write both in hundredths: ${fmt2dp(aH)} and ${fmt2dp(bH)} (difference is ${gap} hundredths).`,
        `Add half of ${gap} (${gap / 2} hundredths) to ${fmt2dp(aH)} to get ${midStr}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRealWorldShopOrdering(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const baseRufiyaa = rng.pick([14, 18, 22, 26, 32, 38, 45] as const);
  const t = rng.pick([4, 5, 6, 7] as const);
  const pricesLaari = [
    baseRufiyaa * 100 + t, // e.g. 18.05
    baseRufiyaa * 100 + t * 10 - 5, // e.g. 18.45
    baseRufiyaa * 100 + t * 10, // e.g. 18.50
    baseRufiyaa * 100 + t * 10 + 5, // e.g. 18.55
  ];
  const shuffled = rng.shuffle(pricesLaari);
  const sorted = [...pricesLaari].sort((a, b) => a - b);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `chal-shop:${baseRufiyaa}:${t}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Four shops in ${island.display} list a stationery pack at: ${shuffled.map((p) => formatMvr(p / 100)).join(', ')}. Order the prices from cheapest to most expensive.`,
      answerLines: 2,
      answer: sorted.map((p) => formatMvr(p / 100)).join(', '),
      workingSteps: [
        `All prices have MVR ${baseRufiyaa}, so compare the Laari (hundredths): ${shuffled.map((p) => p % 100).join(', ')}.`,
        `Cheapest to most expensive: ${sorted.map((p) => formatMvr(p / 100)).join(', ')}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeRealWorldMeasurement(
  qNum: number,
  rng: Rng,
): BuiltQuestion {
  const [s1, s2, s3, s4] = rng.shuffle(MALDIVIAN_STUDENTS).slice(0, 4);
  const baseM = rng.int(2, 3);
  const t = rng.int(3, 7);
  const jumpsH = rng.shuffle([
    baseM * 100 + t * 10, // trailing zero e.g. 2.5 m
    baseM * 100 + t * 10 - 2, // 2.48 m
    baseM * 100 + t * 10 - 5, // 2.45 m
    baseM * 100 + t * 10 + 3, // 2.53 m
  ]);
  const entries = [
    { name: s1, h: jumpsH[0] },
    { name: s2, h: jumpsH[1] },
    { name: s3, h: jumpsH[2] },
    { name: s4, h: jumpsH[3] },
  ];
  const sorted = [...entries].sort((a, b) => b.h - a.h);
  const fmtM = (h: number) => `${h % 10 === 0 ? fmtClean2dp(h) : fmt2dp(h)} m`;

  return {
    signature: `chal-meas:${baseM}:${t}:${s1}`,
    question: {
      id: `naf419-q${qNum}`,
      number: qNum,
      prompt: `Four Grade 4 athletes recorded these long-jump distances: ${entries.map((e) => `${e.name} ${fmtM(e.h)}`).join(', ')}. Order the distances from longest to shortest.`,
      answerLines: 2,
      answer: sorted.map((e) => fmtM(e.h)).join(', '),
      workingSteps: [
        `Rewrite ${fmtClean2dp(baseM * 100 + t * 10)} m as ${fmt2dp(baseM * 100 + t * 10)} m so all distances show hundredths.`,
        `Longest to shortest: ${sorted.map((e) => `${fmtM(e.h)} (${e.name})`).join(', ')}.`,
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
    buildSupportNumberLineIdentify,
    buildSupportNumberLineCompare,
    buildSupportDirectCompareTenths,
    buildSupportOrderTenths,
    buildSupportMetTempCompare,
    buildSupportRealLifeHeightLength,
  ],
  core: [
    buildCoreNumberLine2dp,
    buildCoreTrailingZeroCompare,
    buildCoreOrder2dpMixed,
    buildCoreNumberLineCloser,
    buildCoreMvrPriceCompare,
    buildCoreSwimTimeCompare,
  ],
  challenge: [
    buildChallengeTightNumberLine,
    buildChallengeOrderTight2dp,
    buildChallengeMissingDigitCompare,
    buildChallengeDecimalBetween,
    buildChallengeRealWorldShopOrdering,
    buildChallengeRealWorldMeasurement,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Read tenths decimals on the labelled number lines, compare using < or >, and order real-life measurements.',
  core:
    'Compare and order decimals up to 2 decimal places (including trailing zeros like 0.4 and 0.38) using number lines and real-life Maldivian contexts.',
  challenge:
    'Locate tightly spaced 2-decimal-place values on unmarked intervals, solve missing-digit comparisons, and order real-world prices and measurements.',
};

export const naf419Generator: GeneratorModule = {
  outcomeCode: 'NAF419',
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
        'Why is 0.4 greater than 0.38 even though 38 has more digits than 4?',
        'How does a number line help you decide which of two decimals is closer to a benchmark like 0.5?',
        'In a swimming race, why does the smallest decimal time win instead of the largest?',
      ],
    };
  },
};
