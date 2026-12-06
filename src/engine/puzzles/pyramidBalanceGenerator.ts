import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import { formatDecimal } from '../fractions';
import { createRng, normalizeSeed, type Rng } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export type PyramidNumberMode = 'whole' | 'decimal' | 'fraction' | 'integer';
export type BalanceItemIcon = 'bag' | 'coconut' | 'shell' | 'box';

export interface NumberPyramidPuzzle {
  id: string;
  label: string;
  rows: 3 | 4;
  mode: PyramidNumberMode;
  /** Denominator when mode === 'fraction', scale (10 or 100) when 'decimal', else 1 */
  unitScale: number;
  /** Exact integer-scaled values (`row 0` is apex, `row rows-1` is base) */
  rawValues: number[][];
  /** Human-readable strings for every brick */
  displayValues: string[][];
  /** True for pre-filled clue bricks, false for student blanks */
  givenMask: boolean[][];
  verifiedUniqueSolvable: boolean;
}

export interface BalanceScalePuzzle {
  id: string;
  label: string;
  itemIcon: BalanceItemIcon;
  itemNameSingular: string;
  itemNamePlural: string;
  unitLabel: string;
  leftItemCount: number;
  leftWeight: number;
  rightItemCount: number;
  rightWeight: number;
  /** Exact weight of 1 mystery item */
  solutionValue: number;
  solutionText: string;
  equationSummary: string;
  workingSteps: string[];
}

export interface GeneratedPyramidBalanceSheet {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  numberMode: PyramidNumberMode;
  pyramids: NumberPyramidPuzzle[];
  balances: BalanceScalePuzzle[];
}

const THREE_ROW_MASKS: readonly (readonly [number, number][])[] = [
  [
    [0, 0],
    [2, 0],
    [2, 1],
  ],
  [
    [0, 0],
    [2, 1],
    [2, 2],
  ],
  [
    [1, 0],
    [1, 1],
    [2, 1],
  ],
  [
    [1, 0],
    [2, 1],
    [2, 2],
  ],
  [
    [1, 1],
    [2, 0],
    [2, 1],
  ],
];

const FOUR_ROW_MASKS: readonly (readonly [number, number][])[] = [
  [
    [0, 0],
    [2, 0],
    [2, 1],
    [3, 1],
  ],
  [
    [0, 0],
    [2, 1],
    [2, 2],
    [3, 2],
  ],
  [
    [1, 0],
    [1, 1],
    [3, 0],
    [3, 1],
  ],
  [
    [1, 0],
    [1, 1],
    [3, 2],
    [3, 3],
  ],
  [
    [1, 0],
    [2, 2],
    [3, 1],
    [3, 2],
  ],
  [
    [0, 0],
    [1, 1],
    [3, 0],
    [3, 1],
  ],
];

function fmtSignedInt(n: number): string {
  if (n < 0) return `−${Math.abs(n)}`;
  return String(n);
}

function formatBrickValue(
  raw: number,
  mode: PyramidNumberMode,
  unitScale: number,
): string {
  if (mode === 'fraction') {
    return `${raw}/${unitScale}`;
  }
  if (mode === 'decimal') {
    const dp = unitScale === 100 ? 2 : 1;
    const str = formatDecimal(raw / unitScale, dp);
    return str.startsWith('-') ? `−${str.slice(1)}` : str;
  }
  if (mode === 'integer') {
    return fmtSignedInt(raw);
  }
  return String(raw);
}

/**
 * Deterministic iterative classroom deduction solver for Brick-Wall Number Pyramids.
 * Repeatedly applies forward sums (`top = left + right`) and backward subtractions
 * (`left = top − right`, `right = top − left`) and verifies that EVERY brick is
 * uniquely deduced and matches `rawValues` with at least one forward and one backward step.
 */
export function solvePyramidStepByStep(
  rawValues: readonly (readonly number[])[],
  givenMask: readonly (readonly boolean[])[],
): {
  solved: boolean;
  forwardSteps: number;
  backwardSteps: number;
  deduced: (number | null)[][];
} {
  const rows = rawValues.length;
  const deduced: (number | null)[][] = rawValues.map((row, r) =>
    row.map((val, c) => (givenMask[r][c] ? val : null)),
  );

  let forwardSteps = 0;
  let backwardSteps = 0;
  let progress = true;

  while (progress) {
    progress = false;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c <= r; c++) {
        const top = deduced[r][c];
        const left = deduced[r + 1][c];
        const right = deduced[r + 1][c + 1];

        if (top === null && left !== null && right !== null) {
          deduced[r][c] = left + right;
          forwardSteps += 1;
          progress = true;
        } else if (top !== null && left === null && right !== null) {
          deduced[r + 1][c] = top - right;
          backwardSteps += 1;
          progress = true;
        } else if (top !== null && left !== null && right === null) {
          deduced[r + 1][c + 1] = top - left;
          backwardSteps += 1;
          progress = true;
        }
      }
    }
  }

  let solved = true;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= r; c++) {
      if (deduced[r][c] !== rawValues[r][c]) {
        solved = false;
      }
    }
  }

  return { solved, forwardSteps, backwardSteps, deduced };
}

function resolveNumberMode(
  unitId: CurriculumUnitId,
  tier: DifficultyTier,
): PyramidNumberMode {
  if (unitId === 'G4-U3' || unitId === 'G5-U3') return 'fraction';
  if (unitId === 'G4-U4' || unitId === 'G5-U4') return 'decimal';
  if (
    unitId === 'G5-U2' ||
    (tier === 'challenge' && (unitId === 'G4-U1' || unitId === 'G5-U1'))
  ) {
    return 'integer';
  }
  return 'whole';
}

function buildSinglePyramid(
  id: string,
  label: string,
  rows: 3 | 4,
  mode: PyramidNumberMode,
  grade: Grade,
  tier: DifficultyTier,
  rng: Rng,
): NumberPyramidPuzzle {
  let unitScale = 1;
  let base: number[] = [];

  if (mode === 'fraction') {
    unitScale = rng.pick(rows === 4 ? [8, 10, 12] : [5, 6, 8, 10]);
    base = Array.from({ length: rows }, () =>
      rng.int(1, rows === 4 ? 3 : 4),
    );
  } else if (mode === 'decimal') {
    unitScale = tier === 'challenge' ? 100 : 10;
    base = Array.from({ length: rows }, () =>
      unitScale === 100
        ? rng.int(4, 24) * 5 // crisp .20 .. 1.20 steps of 0.05
        : rng.int(tier === 'support' ? 4 : 6, tier === 'support' ? 18 : 29),
    );
  } else if (mode === 'integer') {
    // Mix of negative and positive integers on base row
    base = Array.from({ length: rows }, (_, idx) => {
      const sign = idx % 2 === 0 ? -1 : 1;
      return sign * rng.int(2, tier === 'challenge' ? 14 : 9);
    });
    base = rng.shuffle(base);
  } else {
    const lo = tier === 'support' ? 3 : tier === 'core' ? 6 : 11;
    const hi =
      tier === 'support'
        ? grade === 5
          ? 18
          : 14
        : tier === 'core'
          ? grade === 5
            ? 28
            : 22
          : grade === 5
            ? 45
            : 34;
    base = Array.from({ length: rows }, () => rng.int(lo, hi));
  }

  // Build bottom-up exact sums
  const rawValues: number[][] = Array.from({ length: rows }, () => []);
  rawValues[rows - 1] = base;
  for (let r = rows - 2; r >= 0; r--) {
    const prev = rawValues[r + 1];
    const rowVals: number[] = [];
    for (let c = 0; c <= r; c++) {
      rowVals.push(prev[c] + prev[c + 1]);
    }
    rawValues[r] = rowVals;
  }

  const displayValues = rawValues.map((row) =>
    row.map((v) => formatBrickValue(v, mode, unitScale)),
  );

  const maskCoords = rng.pick(rows === 3 ? THREE_ROW_MASKS : FOUR_ROW_MASKS);
  const givenMask: boolean[][] = Array.from({ length: rows }, (_, r) =>
    Array<boolean>(r + 1).fill(false),
  );
  for (const [r, c] of maskCoords) {
    givenMask[r][c] = true;
  }

  const check = solvePyramidStepByStep(rawValues, givenMask);

  return {
    id,
    label,
    rows,
    mode,
    unitScale,
    rawValues,
    displayValues,
    givenMask,
    verifiedUniqueSolvable:
      check.solved && check.forwardSteps >= 1 && check.backwardSteps >= 1,
  };
}

const BALANCE_THEMES: readonly {
  icon: BalanceItemIcon;
  singular: string;
  plural: string;
}[] = [
  { icon: 'bag', singular: 'mystery bag', plural: 'mystery bags' },
  { icon: 'coconut', singular: 'coconut', plural: 'coconuts' },
  { icon: 'shell', singular: 'shell box', plural: 'shell boxes' },
  { icon: 'box', singular: 'parcel', plural: 'parcels' },
];

function fmtWeight(val: number, unitLabel: string): string {
  const numStr = formatDecimal(val, 1);
  return unitLabel ? `${numStr} ${unitLabel}` : numStr;
}

function buildBalanceScale(
  id: string,
  label: string,
  theme: (typeof BALANCE_THEMES)[number],
  twoSided: boolean,
  isDecimalUnit: boolean,
  grade: Grade,
  tier: DifficultyTier,
  rng: Rng,
): BalanceScalePuzzle {
  const unitLabel = 'kg';

  // Pick exact weight x (either whole integer or clean .5 on decimal units)
  const useHalf = isDecimalUnit && rng.bool(0.65);
  const x = useHalf
    ? rng.int(tier === 'support' ? 3 : 5, tier === 'challenge' ? 19 : 13) / 2
    : rng.int(
        tier === 'support' ? 4 : 5,
        tier === 'support' ? 12 : grade === 5 ? 19 : 15,
      );

  const rightItemCount = twoSided ? rng.int(1, tier === 'challenge' ? 2 : 1) : 0;
  const diffItems = rng.int(2, tier === 'support' ? 3 : 4);
  const leftItemCount = rightItemCount + diffItems;

  const leftWeight = useHalf
    ? rng.int(3, 13) / 2
    : rng.int(tier === 'support' ? 3 : 4, tier === 'challenge' ? 16 : 12);

  // Total on left = leftItemCount * x + leftWeight; right = rightItemCount * x + rightWeight
  const rightWeight = Math.round((diffItems * x + leftWeight) * 10) / 10;

  const leftStr = `${leftItemCount} ${theme.plural} + ${fmtWeight(leftWeight, unitLabel)}`;
  const rightStr =
    rightItemCount > 0
      ? `${rightItemCount} ${rightItemCount === 1 ? theme.singular : theme.plural} + ${fmtWeight(rightWeight, unitLabel)}`
      : fmtWeight(rightWeight, unitLabel);

  const equationSummary = `${leftStr} = ${rightStr}`;
  const solutionText = fmtWeight(x, unitLabel);

  const workingSteps: string[] = [];
  if (rightItemCount > 0) {
    workingSteps.push(
      `Remove ${rightItemCount} ${rightItemCount === 1 ? theme.singular : theme.plural} from both pans → ${diffItems} ${theme.plural} + ${fmtWeight(leftWeight, unitLabel)} = ${fmtWeight(rightWeight, unitLabel)}.`,
    );
  }
  const remWeight = Math.round((rightWeight - leftWeight) * 10) / 10;
  workingSteps.push(
    `Subtract ${fmtWeight(leftWeight, unitLabel)} from both pans → ${diffItems} ${theme.plural} = ${fmtWeight(remWeight, unitLabel)}.`,
  );
  workingSteps.push(
    `Divide by ${diffItems} → 1 ${theme.singular} = ${fmtWeight(remWeight, '')} ÷ ${diffItems} = ${solutionText}.`,
  );

  return {
    id,
    label,
    itemIcon: theme.icon,
    itemNameSingular: theme.singular,
    itemNamePlural: theme.plural,
    unitLabel,
    leftItemCount,
    leftWeight,
    rightItemCount,
    rightWeight,
    solutionValue: x,
    solutionText,
    equationSummary,
    workingSteps,
  };
}

/**
 * Generates a 1-page printable Number Pyramids & Balance Scales reasoning sheet
 * adapting cleanly to the active NIE unit (whole numbers, decimals, like fractions, or integers).
 */
export function generatePyramidBalanceSheet(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  seed: string;
}): GeneratedPyramidBalanceSheet {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const rng = createRng(
    `${normalizedSeed}-PYRBAL-${options.unitId}-${options.tier}`,
  );

  const numberMode = resolveNumberMode(options.unitId, options.tier);
  const isDecimalUnit = options.unitId === 'G4-U4' || options.unitId === 'G5-U4';

  const pyramids: NumberPyramidPuzzle[] = [];
  if (options.tier === 'support') {
    pyramids.push(
      buildSinglePyramid('pyr-1', 'Pyramid A', 3, numberMode, unit.grade, options.tier, rng),
      buildSinglePyramid('pyr-2', 'Pyramid B', 3, numberMode, unit.grade, options.tier, rng),
      buildSinglePyramid('pyr-3', 'Pyramid C', 3, numberMode, unit.grade, options.tier, rng),
    );
  } else if (options.tier === 'core') {
    pyramids.push(
      buildSinglePyramid('pyr-1', 'Pyramid A (3-Row)', 3, numberMode, unit.grade, options.tier, rng),
      buildSinglePyramid('pyr-2', 'Pyramid B (4-Row)', 4, numberMode, unit.grade, options.tier, rng),
    );
  } else {
    pyramids.push(
      buildSinglePyramid('pyr-1', 'Pyramid A (4-Row)', 4, numberMode, unit.grade, options.tier, rng),
      buildSinglePyramid('pyr-2', 'Pyramid B (4-Row)', 4, numberMode, unit.grade, options.tier, rng),
    );
  }

  const themes = rng.shuffle(BALANCE_THEMES);
  const balances: BalanceScalePuzzle[] = [
    buildBalanceScale(
      'bal-1',
      'Balance Scale 1',
      themes[0],
      options.tier === 'challenge',
      isDecimalUnit,
      unit.grade,
      options.tier,
      rng,
    ),
    buildBalanceScale(
      'bal-2',
      'Balance Scale 2',
      themes[1],
      options.tier !== 'support',
      isDecimalUnit,
      unit.grade,
      options.tier,
      rng,
    ),
  ];

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    numberMode,
    pyramids,
    balances,
  };
}
