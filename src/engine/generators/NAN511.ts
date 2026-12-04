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
 * NAN511 (Grade 5 — Number concept (N)):
 * "Find the highest common factor (HCF) and lowest common multiple (LCM)
 * of whole numbers and use them to solve problems."
 *
 * Covers prime factorization, Venn diagrams for HCF & LCM of 2 whole numbers
 * (matching NIE Grade 5 p. 46), and Maldivian factor/multiple word problems
 * (cookie points, island ferry/dhoni schedules, equal gift packs, square tiles).
 */

export interface VennPartition {
  a: number;
  b: number;
  leftOnly: number[];
  intersection: number[];
  rightOnly: number[];
  hcf: number;
  lcm: number;
}

/**
 * Returns the prime factors of a positive integer >= 2 in ascending order
 * (with multiplicity).
 */
export function primeFactorize(n: number): number[] {
  if (!Number.isInteger(n) || n < 2) {
    throw new RangeError(`primeFactorize requires an integer >= 2 (got ${n})`);
  }
  const factors: number[] = [];
  let rem = n;
  let d = 2;
  while (d * d <= rem) {
    while (rem % d === 0) {
      factors.push(d);
      rem /= d;
    }
    d = d === 2 ? 3 : d + 2;
  }
  if (rem > 1) {
    factors.push(rem);
  }
  return factors;
}

/**
 * Computes the Highest Common Factor (GCD) of two positive integers.
 */
export function computeGcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

/**
 * Computes the Lowest Common Multiple (LCM) of two positive integers.
 */
export function computeLcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return (Math.abs(a) / computeGcd(a, b)) * Math.abs(b);
}

/**
 * Computes the Lowest Common Multiple (LCM) of three positive integers.
 */
export function computeLcm3(a: number, b: number, c: number): number {
  return computeLcm(computeLcm(a, b), c);
}

/**
 * Partitions the prime factors of `a` and `b` into exact Venn diagram regions
 * so that:
 * - product(leftOnly) * product(intersection) === a
 * - product(rightOnly) * product(intersection) === b
 * - product(intersection) === HCF(a, b)
 * - product(leftOnly) * product(intersection) * product(rightOnly) === LCM(a, b)
 */
export function partitionPrimeFactors(a: number, b: number): VennPartition {
  const fa = primeFactorize(a);
  const fb = primeFactorize(b);

  const countA = new Map<number, number>();
  const countB = new Map<number, number>();
  const primes = new Set<number>();

  for (const p of fa) {
    countA.set(p, (countA.get(p) ?? 0) + 1);
    primes.add(p);
  }
  for (const p of fb) {
    countB.set(p, (countB.get(p) ?? 0) + 1);
    primes.add(p);
  }

  const sortedPrimes = Array.from(primes).sort((x, y) => x - y);
  const leftOnly: number[] = [];
  const intersection: number[] = [];
  const rightOnly: number[] = [];

  for (const p of sortedPrimes) {
    const ca = countA.get(p) ?? 0;
    const cb = countB.get(p) ?? 0;
    const shared = Math.min(ca, cb);
    for (let i = 0; i < shared; i++) intersection.push(p);
    for (let i = 0; i < ca - shared; i++) leftOnly.push(p);
    for (let i = 0; i < cb - shared; i++) rightOnly.push(p);
  }

  const hcf = computeGcd(a, b);
  const lcm = computeLcm(a, b);

  return { a, b, leftOnly, intersection, rightOnly, hcf, lcm };
}

function maxPrimeFactor(n: number): number {
  const factors = primeFactorize(n);
  return factors[factors.length - 1];
}

function buildPairPool(opts: {
  minA: number;
  maxB: number;
  minB: number;
  minHcf: number;
  maxLcm: number;
  maxPrime: number;
  maxRegionSize: number;
}): readonly [number, number][] {
  const pairs: [number, number][] = [];
  for (let a = opts.minA; a < opts.maxB; a++) {
    if (maxPrimeFactor(a) > opts.maxPrime) continue;
    for (let b = Math.max(a + 1, opts.minB); b <= opts.maxB; b++) {
      if (maxPrimeFactor(b) > opts.maxPrime) continue;
      if (b % a === 0) continue;
      const hcf = computeGcd(a, b);
      if (hcf < opts.minHcf) continue;
      const lcm = computeLcm(a, b);
      if (lcm > opts.maxLcm) continue;
      const part = partitionPrimeFactors(a, b);
      if (
        part.leftOnly.length >= 1 &&
        part.intersection.length >= 1 &&
        part.rightOnly.length >= 1 &&
        part.leftOnly.length <= opts.maxRegionSize &&
        part.intersection.length <= opts.maxRegionSize &&
        part.rightOnly.length <= opts.maxRegionSize
      ) {
        pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

const SUPPORT_PAIRS = buildPairPool({
  minA: 12,
  minB: 14,
  maxB: 36,
  minHcf: 2,
  maxLcm: 180,
  maxPrime: 7,
  maxRegionSize: 4,
});

const CORE_PAIRS = buildPairPool({
  minA: 18,
  minB: 36,
  maxB: 72,
  minHcf: 4,
  maxLcm: 360,
  maxPrime: 7,
  maxRegionSize: 5,
});

const CHALLENGE_PAIRS = buildPairPool({
  minA: 40,
  minB: 72,
  maxB: 120,
  minHcf: 6,
  maxLcm: 720,
  maxPrime: 7,
  maxRegionSize: 5,
});

const CHALLENGE_DHONI_TRIPLES: readonly [number, number, number][] = [
  [12, 15, 20],
  [12, 18, 24],
  [14, 21, 28],
  [15, 18, 30],
  [15, 20, 24],
  [16, 24, 36],
  [10, 15, 25],
  [18, 20, 30],
  [12, 16, 20],
  [15, 24, 40],
  [12, 18, 45],
  [20, 24, 30],
] as const;

const GROUPING_ITEM_PAIRS: readonly [string, string, string][] = [
  ['notebooks', 'pencils', 'school study packs'],
  ['kurumba coconuts', 'mango juice packs', 'island picnic baskets'],
  ['storybooks', 'bookmarks', 'class library bundles'],
  ['packets of biscuits', 'water bottles', 'Eid gift bags'],
  ['rulers', 'erasers', 'stationery kits'],
] as const;

const TILE_SURFACES = [
  'school hall mosaic panel',
  'library display wall',
  'courtyard veranda floor',
  'classroom art board',
  'community centre entrance mat',
] as const;

const START_HOURS = [7, 8, 9, 10] as const;

function formatTime24(totalMinutes: number): string {
  const minsInDay = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(minsInDay / 60)).padStart(2, '0');
  const mm = String(minsInDay % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatProduct(factors: readonly number[]): string {
  return factors.join(' × ');
}

interface SessionPools {
  pairs: [number, number][];
  usedPairKeys: Set<string>;
  triples: [number, number, number][];
  tripleCursor: number;
  students: string[];
  studentCursor: number;
  islands: MaldivianIsland[];
  islandCursor: number;
  groupingItems: [string, string, string][];
  groupingCursor: number;
  tileSurfaces: string[];
  tileCursor: number;
}

function createSessionPools(tier: DifficultyTier, rng: Rng): SessionPools {
  const basePairs =
    tier === 'support'
      ? SUPPORT_PAIRS
      : tier === 'core'
        ? CORE_PAIRS
        : CHALLENGE_PAIRS;

  return {
    pairs: rng.shuffle(basePairs),
    usedPairKeys: new Set<string>(),
    triples: rng.shuffle(CHALLENGE_DHONI_TRIPLES),
    tripleCursor: 0,
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentCursor: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandCursor: 0,
    groupingItems: rng.shuffle(GROUPING_ITEM_PAIRS),
    groupingCursor: 0,
    tileSurfaces: rng.shuffle(TILE_SURFACES),
    tileCursor: 0,
  };
}

function drawPair(
  pools: SessionPools,
  predicate?: (a: number, b: number) => boolean,
): [number, number] {
  for (let i = 0; i < pools.pairs.length; i++) {
    const candidate = pools.pairs[i];
    const key = `${candidate[0]}-${candidate[1]}`;
    if (pools.usedPairKeys.has(key)) continue;
    if (predicate && !predicate(candidate[0], candidate[1])) continue;
    pools.usedPairKeys.add(key);
    return candidate;
  }
  // Fallback: first unused pair if predicate was overly restrictive
  for (let i = 0; i < pools.pairs.length; i++) {
    const candidate = pools.pairs[i];
    const key = `${candidate[0]}-${candidate[1]}`;
    if (!pools.usedPairKeys.has(key)) {
      pools.usedPairKeys.add(key);
      return candidate;
    }
  }
  throw new Error('NAN511 pair pool exhausted');
}

function drawStudent(pools: SessionPools): string {
  const s = pools.students[pools.studentCursor % pools.students.length];
  pools.studentCursor += 1;
  return s;
}

function drawTwoStudents(pools: SessionPools): [string, string] {
  const s1 = drawStudent(pools);
  let s2 = drawStudent(pools);
  if (s2 === s1) {
    s2 = drawStudent(pools);
  }
  return [s1, s2];
}

function drawIsland(pools: SessionPools): MaldivianIsland {
  const island = pools.islands[pools.islandCursor % pools.islands.length];
  pools.islandCursor += 1;
  return island;
}

function drawGroupingItem(pools: SessionPools): [string, string, string] {
  const item =
    pools.groupingItems[pools.groupingCursor % pools.groupingItems.length];
  pools.groupingCursor += 1;
  return item;
}

function drawTileSurface(pools: SessionPools): string {
  const surface =
    pools.tileSurfaces[pools.tileCursor % pools.tileSurfaces.length];
  pools.tileCursor += 1;
  return surface;
}

function drawDhoniTriple(pools: SessionPools): [number, number, number] {
  const triple = pools.triples[pools.tripleCursor % pools.triples.length];
  pools.tripleCursor += 1;
  return triple;
}

function buildPrefilledVennQuestion(
  qNum: number,
  tier: DifficultyTier,
  pools: SessionPools,
  variantIndex: number,
): QuestionItem {
  const [a, b] = drawPair(pools);
  const part = partitionPrimeFactors(a, b);
  const allEntries = [
    ...part.leftOnly,
    ...part.intersection,
    ...part.rightOnly,
  ];

  const prompt =
    tier === 'support'
      ? variantIndex % 2 === 0
        ? `The Venn diagram shows the prime factors of ${a} and ${b}. Multiply the shared factors in the middle to find the HCF, then multiply all factors in the diagram to find the LCM.`
        : `Study the prime-factor Venn diagram for ${a} and ${b}. Read off the HCF and LCM of ${a} and ${b}.`
      : `The Venn diagram below shows the prime factors of ${a} and ${b}. Use the diagram to find the HCF and LCM of ${a} and ${b}.`;

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'venn-diagram',
      leftLabel: String(a),
      rightLabel: String(b),
      leftOnly: part.leftOnly,
      intersection: part.intersection,
      rightOnly: part.rightOnly,
      hideEntries: false,
      alt: `Prime-factor Venn diagram for ${a} and ${b} with left-only [${part.leftOnly.join(', ')}], shared intersection [${part.intersection.join(', ')}], and right-only [${part.rightOnly.join(', ')}].`,
    },
    answerLines: 2,
    answer: `HCF = ${part.hcf}; LCM = ${part.lcm}`,
    workingSteps: [
      `Prime factorization: ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}.`,
      `HCF (shared intersection): ${formatProduct(part.intersection)} = ${part.hcf}.`,
      `LCM (all entries): ${formatProduct(allEntries)} = ${part.lcm}.`,
      `Check: HCF × LCM = ${part.hcf} × ${part.lcm} = ${a * b} = ${a} × ${b}.`,
    ],
    marks: 2,
  };
}

function buildBlankVennQuestion(
  qNum: number,
  tier: DifficultyTier,
  pools: SessionPools,
  variantIndex: number,
): QuestionItem {
  const [a, b] = drawPair(pools);
  const part = partitionPrimeFactors(a, b);
  const allEntries = [
    ...part.leftOnly,
    ...part.intersection,
    ...part.rightOnly,
  ];

  const prompt =
    tier === 'challenge'
      ? variantIndex % 2 === 0
        ? `Express ${a} and ${b} as products of their prime factors. Complete the Venn diagram, then find the HCF and LCM of ${a} and ${b}.`
        : `Use prime factorization to fill in the Venn diagram for ${a} and ${b}. Find the HCF and LCM, and verify that HCF × LCM = ${a} × ${b}.`
      : `Find the prime factors of ${a} and ${b} using a factor tree. Complete the Venn diagram below, then state the HCF and LCM.`;

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt,
    visual: {
      type: 'venn-diagram',
      leftLabel: String(a),
      rightLabel: String(b),
      leftOnly: part.leftOnly,
      intersection: part.intersection,
      rightOnly: part.rightOnly,
      hideEntries: true,
      alt: `Blank prime-factor Venn diagram for ${a} and ${b} to be completed by the student.`,
    },
    answerLines: 2,
    answer: `HCF = ${part.hcf}; LCM = ${part.lcm} (Venn: ${a} only [${part.leftOnly.join(', ')}], shared [${part.intersection.join(', ')}], ${b} only [${part.rightOnly.join(', ')}])`,
    workingSteps: [
      `Factor trees: ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}.`,
      `Place shared prime factors [${part.intersection.join(', ')}] in the overlap → HCF = ${formatProduct(part.intersection)} = ${part.hcf}.`,
      `Place remaining factors [${part.leftOnly.join(', ')}] in ${a} only and [${part.rightOnly.join(', ')}] in ${b} only.`,
      `LCM = ${formatProduct(allEntries)} = ${part.lcm} (check: ${part.hcf} × ${part.lcm} = ${a * b}).`,
    ],
    marks: 3,
  };
}

function buildCookiePointsLcmQuestion(
  qNum: number,
  tier: DifficultyTier,
  pools: SessionPools,
): QuestionItem {
  const [a, b] = drawPair(pools, (x, y) => computeLcm(x, y) <= 240);
  const part = partitionPrimeFactors(a, b);
  const [s1, s2] = drawTwoStudents(pools);
  const count1 = part.lcm / a;
  const count2 = part.lcm / b;
  const includeScaffoldVenn = tier === 'support';
  const allEntries = [
    ...part.leftOnly,
    ...part.intersection,
    ...part.rightOnly,
  ];

  const prompt = includeScaffoldVenn
    ? `${s1} earns ${a} points for every cookie card collected and ${s2} earns ${b} points for every cookie card collected. Use the pre-filled Venn diagram of ${a} and ${b} to find the smallest total at which both students will have the exact same number of points.`
    : `${s1} earns ${a} points for every cookie card collected and ${s2} earns ${b} points for every cookie card collected. What is the smallest number of points at which they will both have the same total, and how many cards will each student need?`;

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt,
    visual: includeScaffoldVenn
      ? {
          type: 'venn-diagram',
          leftLabel: String(a),
          rightLabel: String(b),
          leftOnly: part.leftOnly,
          intersection: part.intersection,
          rightOnly: part.rightOnly,
          hideEntries: false,
          alt: `Prime-factor Venn diagram for ${a} and ${b} supporting the cookie-points LCM problem.`,
        }
      : undefined,
    answerLines: 2,
    answer: includeScaffoldVenn
      ? `${part.lcm} points`
      : `${part.lcm} points (${s1}: ${count1} cards, ${s2}: ${count2} cards)`,
    workingSteps: [
      `Find LCM(${a}, ${b}) using prime factors: ${a} = ${formatProduct(primeFactorize(a))}, ${b} = ${formatProduct(primeFactorize(b))}.`,
      `LCM = ${formatProduct(allEntries)} = ${part.lcm} points.`,
      `${s1} needs ${part.lcm} ÷ ${a} = ${count1} cards; ${s2} needs ${part.lcm} ÷ ${b} = ${count2} cards.`,
    ],
    marks: includeScaffoldVenn ? 2 : 3,
  };
}

function buildEqualGroupingHcfQuestion(
  qNum: number,
  tier: DifficultyTier,
  pools: SessionPools,
): QuestionItem {
  const [a, b] = drawPair(pools);
  const part = partitionPrimeFactors(a, b);
  const student = drawStudent(pools);
  const island = drawIsland(pools);
  const [item1, item2, packName] = drawGroupingItem(pools);
  const perPack1 = a / part.hcf;
  const perPack2 = b / part.hcf;
  const includeScaffoldVenn = tier === 'support';

  const prompt = includeScaffoldVenn
    ? `${student} is making equal ${packName} in ${island.display} using ${a} ${item1} and ${b} ${item2} with none left over. Use the pre-filled Venn diagram to find the greatest number of identical packs ${student} can make.`
    : `${student} is preparing equal ${packName} in ${island.display} with ${a} ${item1} and ${b} ${item2}. Every pack must hold the same number of ${item1} and the same number of ${item2} with none left over. What is the greatest number of packs ${student} can make, and how many of each item go into one pack?`;

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt,
    visual: includeScaffoldVenn
      ? {
          type: 'venn-diagram',
          leftLabel: String(a),
          rightLabel: String(b),
          leftOnly: part.leftOnly,
          intersection: part.intersection,
          rightOnly: part.rightOnly,
          hideEntries: false,
          alt: `Prime-factor Venn diagram for ${a} and ${b} supporting the equal grouping HCF problem.`,
        }
      : undefined,
    answerLines: 2,
    answer: includeScaffoldVenn
      ? `${part.hcf} packs`
      : `${part.hcf} packs (${perPack1} ${item1} and ${perPack2} ${item2} per pack)`,
    workingSteps: [
      `Find HCF(${a}, ${b}): ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}.`,
      `Shared prime factors: ${formatProduct(part.intersection)} = ${part.hcf} packs.`,
      `Each pack gets ${a} ÷ ${part.hcf} = ${perPack1} ${item1} and ${b} ÷ ${part.hcf} = ${perPack2} ${item2}.`,
    ],
    marks: includeScaffoldVenn ? 2 : 3,
  };
}

function buildFerryScheduleLcmQuestion(
  qNum: number,
  pools: SessionPools,
  rng: Rng,
): QuestionItem {
  const [a, b] = drawPair(pools, (x, y) => computeLcm(x, y) <= 240);
  const part = partitionPrimeFactors(a, b);
  const island = drawIsland(pools);
  const startHour = rng.pick(START_HOURS);
  const startMins = startHour * 60;
  const nextTime = formatTime24(startMins + part.lcm);
  const startTime = formatTime24(startMins);
  const allEntries = [
    ...part.leftOnly,
    ...part.intersection,
    ...part.rightOnly,
  ];

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt: `Two island ferries leave ${island.display} jetty together at ${startTime}. Ferry A departs every ${a} minutes and Ferry B departs every ${b} minutes. After how many minutes will both ferries next leave together, and at what time?`,
    answerLines: 2,
    answer: `After ${part.lcm} minutes (at ${nextTime})`,
    workingSteps: [
      `Prime factors: ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}.`,
      `LCM(${a}, ${b}) = ${formatProduct(allEntries)} = ${part.lcm} minutes.`,
      `Add ${part.lcm} minutes to ${startTime} → ${nextTime}.`,
    ],
    marks: 3,
  };
}

function buildDhoniSyncChallengeQuestion(
  qNum: number,
  pools: SessionPools,
  rng: Rng,
  useThreeDhonis: boolean,
): QuestionItem {
  const island = drawIsland(pools);
  const startHour = rng.pick(START_HOURS);
  const startMins = startHour * 60;
  const startTime = formatTime24(startMins);

  if (useThreeDhonis) {
    const [a, b, c] = drawDhoniTriple(pools);
    const lcmAll = computeLcm3(a, b, c);
    const nextTime = formatTime24(startMins + lcmAll);

    return {
      id: `nan511-q${qNum}`,
      number: qNum,
      prompt: `At ${island.display} harbour, three supply dhonis arrive together at ${startTime}. Dhoni A arrives every ${a} minutes, Dhoni B every ${b} minutes, and Dhoni C every ${c} minutes. After how many minutes will all three dhonis next arrive together, and at what time?`,
      answerLines: 3,
      answer: `After ${lcmAll} minutes (at ${nextTime})`,
      workingSteps: [
        `Prime factors: ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}; ${c} = ${formatProduct(primeFactorize(c))}.`,
        `LCM(${a}, ${b}) = ${computeLcm(a, b)}, then LCM(${computeLcm(a, b)}, ${c}) = ${lcmAll} minutes.`,
        `Add ${lcmAll} minutes to ${startTime} → ${nextTime}.`,
      ],
      marks: 3,
    };
  }

  const [a, b] = drawPair(pools, (x, y) => computeLcm(x, y) <= 360);
  const part = partitionPrimeFactors(a, b);
  const nextTime = formatTime24(startMins + part.lcm);
  const tripsA = part.lcm / a;
  const tripsB = part.lcm / b;
  const allEntries = [
    ...part.leftOnly,
    ...part.intersection,
    ...part.rightOnly,
  ];

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt: `Two express dhonis arrive at ${island.display} harbour together at ${startTime}. Dhoni A arrives every ${a} minutes and Dhoni B arrives every ${b} minutes. At what time will both dhonis next arrive together, and how many trips will each dhoni have completed by then?`,
    answerLines: 3,
    answer: `${nextTime} (after ${part.lcm} minutes; Dhoni A: ${tripsA} trips, Dhoni B: ${tripsB} trips)`,
    workingSteps: [
      `Prime factors: ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}.`,
      `LCM(${a}, ${b}) = ${formatProduct(allEntries)} = ${part.lcm} minutes → ${startTime} + ${part.lcm} min = ${nextTime}.`,
      `Trips completed: Dhoni A = ${part.lcm} ÷ ${a} = ${tripsA}; Dhoni B = ${part.lcm} ÷ ${b} = ${tripsB}.`,
    ],
    marks: 3,
  };
}

function buildSquareTilesHcfQuestion(
  qNum: number,
  pools: SessionPools,
): QuestionItem {
  const [a, b] = drawPair(pools);
  const part = partitionPrimeFactors(a, b);
  const island = drawIsland(pools);
  const surface = drawTileSurface(pools);
  const alongA = a / part.hcf;
  const alongB = b / part.hcf;
  const totalTiles = alongA * alongB;

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt: `A rectangular ${surface} in ${island.display} measures ${a} cm by ${b} cm. It is to be covered completely using the largest possible identical square tiles with no cutting or gaps. Find the side length of each square tile and the total number of tiles needed.`,
    answerLines: 3,
    answer: `Side length: ${part.hcf} cm; Total tiles: ${totalTiles} tiles`,
    workingSteps: [
      `Prime factors: ${a} = ${formatProduct(primeFactorize(a))}; ${b} = ${formatProduct(primeFactorize(b))}.`,
      `Largest square tile side = HCF(${a}, ${b}) = ${formatProduct(part.intersection)} = ${part.hcf} cm.`,
      `Tiles along each side: (${a} ÷ ${part.hcf}) = ${alongA} and (${b} ÷ ${part.hcf}) = ${alongB}.`,
      `Total square tiles = ${alongA} × ${alongB} = ${totalTiles} tiles.`,
    ],
    marks: 3,
  };
}

function buildReverseHcfLcmQuestion(
  qNum: number,
  pools: SessionPools,
): QuestionItem {
  const [a, b] = drawPair(pools);
  const part = partitionPrimeFactors(a, b);

  return {
    id: `nan511-q${qNum}`,
    number: qNum,
    prompt: `Two whole numbers have an HCF of ${part.hcf} and an LCM of ${part.lcm}. One of the numbers is ${a}. Find the other number and explain how you checked your answer.`,
    answerLines: 3,
    answer: `${b}`,
    workingSteps: [
      `Use the rule: First number × Second number = HCF × LCM.`,
      `${a} × second number = ${part.hcf} × ${part.lcm} = ${a * b}.`,
      `Second number = ${a * b} ÷ ${a} = ${b}.`,
      `Check: HCF(${a}, ${b}) = ${part.hcf} and LCM(${a}, ${b}) = ${part.lcm}.`,
    ],
    marks: 3,
  };
}

export const nan511Generator: GeneratorModule = {
  outcomeCode: 'NAN511',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const pools = createSessionPools(config.tier, rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const qNum = i + 1;
      const slot = i % 4;
      const cycle = Math.floor(i / 4);

      if (config.tier === 'support') {
        if (slot === 0 || slot === 1) {
          questions.push(
            buildPrefilledVennQuestion(qNum, config.tier, pools, i),
          );
        } else if (slot === 2) {
          questions.push(buildCookiePointsLcmQuestion(qNum, config.tier, pools));
        } else {
          questions.push(buildEqualGroupingHcfQuestion(qNum, config.tier, pools));
        }
      } else if (config.tier === 'core') {
        if (slot === 0) {
          questions.push(
            buildPrefilledVennQuestion(qNum, config.tier, pools, cycle),
          );
        } else if (slot === 1) {
          questions.push(
            buildBlankVennQuestion(qNum, config.tier, pools, cycle),
          );
        } else if (slot === 2) {
          if (cycle % 2 === 0) {
            questions.push(
              buildCookiePointsLcmQuestion(qNum, config.tier, pools),
            );
          } else {
            questions.push(buildFerryScheduleLcmQuestion(qNum, pools, rng));
          }
        } else {
          questions.push(buildEqualGroupingHcfQuestion(qNum, config.tier, pools));
        }
      } else {
        // Challenge tier: pairs up to 120, blank Venn diagrams, and multi-step LCM/HCF word problems
        if (slot === 0) {
          questions.push(
            buildBlankVennQuestion(qNum, config.tier, pools, cycle),
          );
        } else if (slot === 1) {
          questions.push(
            buildDhoniSyncChallengeQuestion(qNum, pools, rng, cycle % 2 === 0),
          );
        } else if (slot === 2) {
          questions.push(buildSquareTilesHcfQuestion(qNum, pools));
        } else {
          if (cycle % 2 === 0) {
            questions.push(
              buildBlankVennQuestion(qNum, config.tier, pools, cycle + 1),
            );
          } else {
            questions.push(buildReverseHcfLcmQuestion(qNum, pools));
          }
        }
      }
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use each pre-filled prime-factor Venn diagram to find the HCF (multiply the shared factors in the overlap) and the LCM (multiply all factors in the diagram).',
      core:
        'Use prime factorization and Venn diagrams to find the HCF and LCM of each pair of numbers, and solve the real-life problems clearly showing your working.',
      challenge:
        'Use prime factorization, Venn diagrams, and the HCF/LCM relationships to solve each problem. Show every step clearly, including unit labels and time or tile counts.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How does placing prime factors in a Venn diagram help you find both the HCF and the LCM from the same picture?',
        'How do you decide whether a word problem asks for the HCF or the LCM?',
        'How can you use HCF × LCM = first number × second number to check whether your answer is reasonable?',
      ],
    };
  },
};
