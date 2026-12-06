import { createRng, normalizeSeed, type Rng } from './rng';
import type { Grade, PaperOptions } from './types';

export type ArithmeticOperator =
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'division';

export type DrillQuestionCount = 8 | 12 | 16 | 20 | 24 | 30;

export type DrillDisplayStyle =
  | 'horizontal'
  | 'vertical'
  | 'long-division'
  | 'mixed';

export type DrillItemStyle = 'horizontal' | 'vertical' | 'long-division';

export type AdditionCarryMode = 'mixed' | 'no-carry' | 'require-carry';

export type SubtractionBorrowMode =
  | 'mixed'
  | 'no-borrow'
  | 'require-borrow'
  | 'across-zeros';

export type DivisionRemainderMode = 'exact' | 'with-remainders' | 'mixed';

export type DivisionAnswerFormat = 'remainder' | 'decimal';

export type DrillProblemType = 'standard' | 'missing-number';

export type DrillDecimalPlaces = 0 | 1 | 2;

export type DrillPresetId =
  | 'g4-standard'
  | 'g5-standard'
  | 'g6-extended'
  | 'times-tables';

export type DrillColumnOption = 'auto' | 2 | 3 | 4;

export interface ArithmeticDrillConfig {
  operators: ArithmeticOperator[];
  questionCount: DrillQuestionCount;
  addition: {
    firstDigits: 1 | 2 | 3 | 4 | 5;
    secondDigits: 1 | 2 | 3 | 4 | 5;
  };
  subtraction: {
    firstDigits: 1 | 2 | 3 | 4 | 5;
    secondDigits: 1 | 2 | 3 | 4 | 5;
  };
  multiplication: {
    firstDigits: 1 | 2 | 3 | 4;
    secondDigits: 1 | 2;
  };
  division: {
    dividendDigits: 1 | 2 | 3 | 4;
    divisorDigits: 1 | 2;
  };
  chosenMultipliers: number[];
  customMultipliersRaw: string;
  chosenDivisors: number[];
  customDivisorsRaw: string;
  timesTablesMode: boolean;
  additionCarry: AdditionCarryMode;
  subtractionBorrow: SubtractionBorrowMode;
  allowNegatives: boolean;
  divisionRemainder: DivisionRemainderMode;
  divisionAnswerFormat: DivisionAnswerFormat;
  problemType: DrillProblemType;
  decimalPlaces: DrillDecimalPlaces;
  displayStyle: DrillDisplayStyle;
  columnOverride: DrillColumnOption;
  showGridBoxes: boolean;
  showTimedSprintStrip: boolean;
}

export interface ArithmeticDrillItem {
  id: string;
  number: number;
  operator: ArithmeticOperator;
  operatorSymbol: '+' | '−' | '×' | '÷';
  /** Scaled integer representation of operand A (divide by 10^decimalPlaces for real value). */
  aScaled: number;
  /** Scaled integer representation of operand B (whole number for × and ÷, scaled for + and −). */
  bScaled: number;
  /** Scaled integer representation of result (or quotient for division). */
  resultScaled: number;
  /** Division remainder (0 for non-division or exact division). */
  remainder: number;
  /** Decimal places used for A and result (0 for integer drills). */
  decimalPlaces: DrillDecimalPlaces;
  /** Display string for operand A (e.g. "4,328" or "42.7"). */
  aDisplay: string;
  /** Display string for operand B (e.g. "1,895" or "4"). */
  bDisplay: string;
  /** Display string for the full result (e.g. "6,223" or "118 R 1"). */
  resultDisplay: string;
  /** Raw ungrouped string for A (no thousands commas) for exact vertical grid placement. */
  aRaw: string;
  /** Raw ungrouped string for B (no thousands commas) for exact vertical grid placement. */
  bRaw: string;
  /** Raw ungrouped string for result (no thousands commas) for vertical missing-number alignment. */
  resultRaw: string;
  /** Standard (`a op b = ___`) or Missing-Number (`___ op b = c` / `a op ___ = c`). */
  problemType: DrillProblemType;
  /** Which operand is hidden when problemType === 'missing-number'. */
  missingSlot?: 'first' | 'second';
  /** Exact answer shown in the Teacher Answer Key. */
  answerDisplay: string;
  /** Optional concise verification note in Answer Key (e.g. quotient × divisor + remainder = dividend). */
  answerCheck?: string;
  /** Default visual style assigned by the sheet configuration. */
  defaultStyle: DrillItemStyle;
  /** Optional per-question visual style override toggled on the A4 canvas. */
  styleOverride?: DrillItemStyle;
  /** Canonical deduplication signature. */
  canonicalKey: string;
}

export interface GeneratedDrillSheet {
  config: ArithmeticDrillConfig;
  seed: string;
  grade: Grade;
  title: string;
  directions: string;
  items: ArithmeticDrillItem[];
}

export const DRILL_QUESTION_COUNTS: readonly DrillQuestionCount[] = [
  8, 12, 16, 20, 24, 30,
];

export const STANDARD_TABLE_NUMBERS: readonly number[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
];

export const OPERATOR_SYMBOLS: Record<ArithmeticOperator, '+' | '−' | '×' | '÷'> =
  {
    addition: '+',
    subtraction: '−',
    multiplication: '×',
    division: '÷',
  };

export const OPERATOR_LABELS: Record<ArithmeticOperator, string> = {
  addition: 'Addition',
  subtraction: 'Subtraction',
  multiplication: 'Multiplication',
  division: 'Division',
};

export interface DrillPresetDefinition {
  id: DrillPresetId;
  label: string;
  shortDesc: string;
  grade?: Grade;
}

export const DRILL_PRESETS: readonly DrillPresetDefinition[] = [
  {
    id: 'g4-standard',
    label: 'G4 Standard',
    shortDesc: '+/− 4×4 · × 3×2 · ÷ 3÷1',
    grade: 4,
  },
  {
    id: 'g5-standard',
    label: 'G5 Standard',
    shortDesc: '+/− 4×4 · × 4×2 · ÷ 3÷2',
    grade: 5,
  },
  {
    id: 'g6-extended',
    label: 'G6 Extended',
    shortDesc: '+/− 5×5 · × 4×2 · ÷ 4÷2',
    grade: 6,
  },
  {
    id: 'times-tables',
    label: 'Times Tables',
    shortDesc: '2–12 quick facts sprint',
  },
];

const TERMINATING_DIVISORS_1D: readonly number[] = [2, 4, 5, 8];
const TERMINATING_DIVISORS_2D: readonly number[] = [10, 16, 20, 25, 40, 50, 80];

/**
 * Parses a comma/space/semicolon-separated custom number string into deduplicated positive integers.
 * Accepts values in [minVal, maxVal] (defaults to [1, 10000]).
 */
export function parseCustomNumberList(
  raw: string,
  minVal = 1,
  maxVal = 10000,
): number[] {
  if (!raw || !raw.trim()) return [];
  const tokens = raw.split(/[\s,;]+/).filter(Boolean);
  const seen = new Set<number>();
  const result: number[] = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) continue;
    const n = Number.parseInt(token, 10);
    if (Number.isInteger(n) && n >= minVal && n <= maxVal && !seen.has(n)) {
      seen.add(n);
      result.push(n);
    }
  }
  return result;
}

/**
 * Returns the deduplicated effective chosen multiplier pool (chips + custom input).
 */
export function resolveEffectiveMultipliers(
  config: Pick<
    ArithmeticDrillConfig,
    'chosenMultipliers' | 'customMultipliersRaw'
  >,
): number[] {
  const seen = new Set<number>();
  const result: number[] = [];
  for (const n of config.chosenMultipliers) {
    if (Number.isInteger(n) && n >= 1 && !seen.has(n)) {
      seen.add(n);
      result.push(n);
    }
  }
  for (const n of parseCustomNumberList(config.customMultipliersRaw, 1, 10000)) {
    if (!seen.has(n)) {
      seen.add(n);
      result.push(n);
    }
  }
  return result;
}

/**
 * Returns the deduplicated effective chosen divisor pool (chips + custom input).
 */
export function resolveEffectiveDivisors(
  config: Pick<ArithmeticDrillConfig, 'chosenDivisors' | 'customDivisorsRaw'>,
): number[] {
  const seen = new Set<number>();
  const result: number[] = [];
  for (const n of config.chosenDivisors) {
    if (Number.isInteger(n) && n >= 1 && !seen.has(n)) {
      seen.add(n);
      result.push(n);
    }
  }
  for (const n of parseCustomNumberList(config.customDivisorsRaw, 1, 10000)) {
    if (!seen.has(n)) {
      seen.add(n);
      result.push(n);
    }
  }
  return result;
}

/**
 * Exact integer formatter for scaled integers (value = intVal / 10^dp) with ZERO floating-point drift.
 */
export function formatScaledInteger(
  intVal: number,
  dp: DrillDecimalPlaces,
  useThousandsSeparator = true,
): string {
  const negative = intVal < 0;
  const abs = Math.abs(Math.trunc(intVal));
  const prefix = negative ? '−' : '';

  if (dp === 0) {
    const str = String(abs);
    const grouped =
      useThousandsSeparator && abs >= 1000 ? addThousandsCommas(str) : str;
    return `${prefix}${grouped}`;
  }

  const scale = 10 ** dp;
  const whole = Math.floor(abs / scale);
  const frac = String(abs % scale).padStart(dp, '0');
  const wholeStr =
    useThousandsSeparator && whole >= 1000
      ? addThousandsCommas(String(whole))
      : String(whole);
  return `${prefix}${wholeStr}.${frac}`;
}

function addThousandsCommas(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Formats integer division `dividend / divisor` as an exact terminating decimal if it terminates
 * within `maxDecimals` places, otherwise rounds to 2 d.p. with `≈ `. Uses pure integer math.
 */
export function formatDivisionDecimal(
  dividend: number,
  divisor: number,
  maxDecimals = 4,
): { text: string; exact: boolean } {
  const q = Math.floor(dividend / divisor);
  let rem = dividend % divisor;
  if (rem === 0) {
    return { text: formatScaledInteger(q, 0), exact: true };
  }

  const fracDigits: number[] = [];
  for (let i = 0; i < maxDecimals && rem !== 0; i++) {
    rem *= 10;
    fracDigits.push(Math.floor(rem / divisor));
    rem %= divisor;
  }

  if (rem === 0) {
    return {
      text: `${formatScaledInteger(q, 0)}.${fracDigits.join('')}`,
      exact: true,
    };
  }

  // Non-terminating within maxDecimals (only possible with user-forced custom divisors like 3 or 7):
  // round cleanly to 2 decimal places using exact integer rounding.
  const scaled100 = Math.round((dividend * 100) / divisor);
  return {
    text: `≈ ${formatScaledInteger(scaled100, 2)}`,
    exact: false,
  };
}

/**
 * Returns true iff column-by-column base-10 addition of non-negative integers a + b produces any carry.
 */
export function hasAdditionCarry(a: number, b: number): boolean {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  let carry = 0;
  while (x > 0 || y > 0) {
    const sum = (x % 10) + (y % 10) + carry;
    if (sum >= 10) return true;
    carry = 0;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

/**
 * Returns true iff column-by-column base-10 subtraction of non-negative integers a - b (a >= b) requires any borrow.
 */
export function hasSubtractionBorrow(a: number, b: number): boolean {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  if (x < y) return true;
  let borrow = 0;
  while (x > 0 || y > 0) {
    const da = (x % 10) - borrow;
    const db = y % 10;
    if (da < db) return true;
    borrow = 0;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

/**
 * Returns true iff subtracting b from a (a >= b) borrows across a zero digit.
 * - For 3+ digit minuends: a borrow arrives at a column whose minuend digit is 0 (classic across-zero cascade, e.g. 403 − 168 or 4,002 − 1,685).
 * - For 2-digit minuends: minuend ends in 0 and ones column borrows from tens (e.g. 40 − 17).
 */
export function hasBorrowAcrossZero(a: number, b: number): boolean {
  const xInit = Math.abs(Math.trunc(a));
  const yInit = Math.abs(Math.trunc(b));
  if (xInit < yInit) return false;
  const numDigits = String(xInit).length;
  if (numDigits === 2) {
    return xInit % 10 === 0 && yInit % 10 > 0;
  }
  if (numDigits < 2) return false;

  let x = xInit;
  let y = yInit;
  let borrow = 0;
  let col = 0;
  while (x > 0 || y > 0) {
    const da = x % 10;
    const db = y % 10;
    if (col > 0 && borrow === 1 && da === 0) {
      return true;
    }
    borrow = da - borrow < db ? 1 : 0;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
    col += 1;
  }
  return false;
}

/**
 * Inclusive integer bounds [min, max] for a positive integer with exact `digits` base-10 digits.
 */
export function digitBounds(
  digits: number,
  minOneDigit = 1,
): readonly [number, number] {
  const d = Math.max(1, Math.min(6, Math.trunc(digits)));
  if (d === 1) {
    return [minOneDigit, 9];
  }
  return [10 ** (d - 1), 10 ** d - 1];
}

function digitsToInt(digitsLsbFirst: number[]): number {
  let value = 0;
  let mult = 1;
  for (let i = 0; i < digitsLsbFirst.length; i++) {
    value += digitsLsbFirst[i] * mult;
    mult *= 10;
  }
  return value;
}

function generateRandomIntWithDigits(
  rng: Rng,
  digits: number,
  minOneDigit = 1,
): number {
  const [low, high] = digitBounds(digits, minOneDigit);
  return rng.int(low, high);
}

/**
 * Generates an addition pair (a, b) with exact digit counts (d1, d2) strictly satisfying `carryMode`.
 */
function generateAdditionPair(
  rng: Rng,
  d1: number,
  d2: number,
  carryMode: AdditionCarryMode,
): [number, number] {
  if (carryMode === 'mixed') {
    return [
      generateRandomIntWithDigits(rng, d1, 1),
      generateRandomIntWithDigits(rng, d2, 1),
    ];
  }

  const maxD = Math.max(d1, d2);

  if (carryMode === 'no-carry') {
    const aDigits: number[] = [];
    const bDigits: number[] = [];
    for (let i = 0; i < maxD; i++) {
      const hasA = i < d1;
      const hasB = i < d2;
      const isMsbA = i === d1 - 1;
      const isMsbB = i === d2 - 1;
      if (hasA && hasB) {
        const minA = isMsbA ? 1 : 0;
        const minB = isMsbB ? 1 : 0;
        const maxA = 9 - minB;
        const da = rng.int(minA, maxA);
        const db = rng.int(minB, 9 - da);
        aDigits.push(da);
        bDigits.push(db);
      } else if (hasA) {
        aDigits.push(rng.int(isMsbA ? 1 : 0, 9));
      } else if (hasB) {
        bDigits.push(rng.int(isMsbB ? 1 : 0, 9));
      }
    }
    return [digitsToInt(aDigits), digitsToInt(bDigits)];
  }

  // carryMode === 'require-carry'
  const overlap = Math.min(d1, d2);
  const forcedCarryCol = rng.int(0, overlap - 1);
  const aDigits: number[] = [];
  const bDigits: number[] = [];
  for (let i = 0; i < maxD; i++) {
    const hasA = i < d1;
    const hasB = i < d2;
    const isMsbA = i === d1 - 1;
    const isMsbB = i === d2 - 1;
    if (i === forcedCarryCol) {
      const da = rng.int(1, 9);
      const db = rng.int(10 - da, 9);
      aDigits.push(da);
      bDigits.push(db);
    } else {
      if (hasA) aDigits.push(rng.int(isMsbA ? 1 : 0, 9));
      if (hasB) bDigits.push(rng.int(isMsbB ? 1 : 0, 9));
    }
  }
  return [digitsToInt(aDigits), digitsToInt(bDigits)];
}

/**
 * Generates a subtraction pair (a, b) with exact digit counts strictly satisfying borrow & negative rules.
 */
function generateSubtractionPair(
  rng: Rng,
  d1Raw: number,
  d2Raw: number,
  borrowMode: SubtractionBorrowMode,
  allowNegatives: boolean,
): [number, number] {
  const d1 = Math.max(1, d1Raw);
  const d2 = allowNegatives ? Math.max(1, d2Raw) : Math.min(d1, Math.max(1, d2Raw));

  // Optional negative result when enabled in 'mixed' mode
  if (allowNegatives && borrowMode === 'mixed' && rng.bool(0.45)) {
    const [minA, maxA] = digitBounds(d1, 1);
    const [minB, maxB] = digitBounds(d2, 1);
    if (minA < maxB) {
      const b = rng.int(Math.max(minB, minA + 1), maxB);
      const a = rng.int(minA, Math.min(maxA, b - 1));
      return [a, b];
    }
  }

  if (borrowMode === 'mixed') {
    const [minA, maxA] = digitBounds(d1, 1);
    const [minB, maxB] = digitBounds(d2, 1);
    const a = rng.int(Math.max(minA, minB), maxA);
    const bMax = Math.min(maxB, a);
    const b = rng.int(minB, bMax);
    return [a, b];
  }

  if (borrowMode === 'no-borrow') {
    const aDigits: number[] = [];
    const bDigits: number[] = [];
    for (let i = 0; i < d1; i++) {
      const hasB = i < d2;
      const isMsbA = i === d1 - 1;
      const isMsbB = i === d2 - 1;
      if (hasB) {
        const minB = isMsbB ? 1 : 0;
        const minA = Math.max(isMsbA ? 1 : 0, minB);
        const da = rng.int(minA, 9);
        const db = rng.int(minB, da);
        aDigits.push(da);
        bDigits.push(db);
      } else {
        aDigits.push(rng.int(isMsbA ? 1 : 0, 9));
      }
    }
    let a = digitsToInt(aDigits);
    let b = digitsToInt(bDigits);
    // Avoid trivial a - a = 0 when possible
    if (a === b) {
      if (aDigits[0] < 9) {
        aDigits[0] += 1;
        a = digitsToInt(aDigits);
      } else if (bDigits[0] > (d2 === 1 ? 1 : 0)) {
        bDigits[0] -= 1;
        b = digitsToInt(bDigits);
      }
    }
    return [a, b];
  }

  if (borrowMode === 'across-zeros') {
    if (d1 === 1) {
      const a = rng.int(2, 9);
      const b = rng.int(1, a);
      return [a, b];
    }
    if (d1 === 2) {
      const tensA = d2 === 2 ? rng.int(2, 9) : rng.int(1, 9);
      const a = tensA * 10;
      const onesB = rng.int(1, 9);
      const tensB = d2 === 2 ? rng.int(1, tensA - 1) : 0;
      const b = tensB * 10 + onesB;
      return [a, b];
    }

    // d1 >= 3: construct a minuend with at least one internal 0 that a lower column borrows across
    const aDigits = new Array<number>(d1).fill(0);
    const bDigits = new Array<number>(d2).fill(0);

    // Choose the lowest zero column zCol so column (zCol - 1) exists in b (0 <= zCol - 1 < d2)
    const maxStartZeroCol = Math.min(d1 - 2, d2);
    const zCol = rng.int(1, Math.max(1, maxStartZeroCol));

    // Set MSB of a (and b if d1 === d2) so a > b strictly
    if (d1 === d2) {
      aDigits[d1 - 1] = rng.int(2, 9);
      bDigits[d2 - 1] = rng.int(1, aDigits[d1 - 1] - 1);
    } else {
      aDigits[d1 - 1] = rng.int(1, 9);
      bDigits[d2 - 1] = rng.int(1, 9);
    }

    // Fill intermediate digits
    for (let i = 0; i < d1 - 1; i++) {
      aDigits[i] = rng.int(0, 9);
    }
    for (let i = 0; i < d2 - 1; i++) {
      bDigits[i] = rng.int(0, 9);
    }

    // Place the zero at zCol (and occasionally a second consecutive zero above it for 4-5 digit drills)
    aDigits[zCol] = 0;
    if (d1 >= 4 && zCol + 1 <= d1 - 2 && rng.bool(0.45)) {
      aDigits[zCol + 1] = 0;
    }

    // Force a borrow out of column (zCol - 1) into zCol
    const borrowSrcCol = zCol - 1;
    const isSrcMsbB = borrowSrcCol === d2 - 1;
    const daSrc = rng.int(0, 8);
    const dbSrc = rng.int(Math.max(daSrc + 1, isSrcMsbB ? 1 : 0), 9);
    aDigits[borrowSrcCol] = daSrc;
    bDigits[borrowSrcCol] = dbSrc;

    // Make sure MSB of a is still >= 1 and if d1 === d2, a > b
    if (aDigits[d1 - 1] === 0) aDigits[d1 - 1] = rng.int(2, 9);
    if (d1 === d2 && bDigits[d2 - 1] >= aDigits[d1 - 1]) {
      aDigits[d1 - 1] = Math.min(9, bDigits[d2 - 1] + 1);
      if (bDigits[d2 - 1] >= aDigits[d1 - 1]) {
        bDigits[d2 - 1] = aDigits[d1 - 1] - 1;
      }
    }

    return [digitsToInt(aDigits), digitsToInt(bDigits)];
  }

  // borrowMode === 'require-borrow'
  if (d1 === 1) {
    const a = rng.int(2, 9);
    const b = rng.int(1, a);
    return [a, b];
  }

  const aDigits = new Array<number>(d1).fill(0);
  const bDigits = new Array<number>(d2).fill(0);

  if (d1 === d2) {
    aDigits[d1 - 1] = rng.int(2, 9);
    bDigits[d2 - 1] = rng.int(1, aDigits[d1 - 1] - 1);
  } else {
    aDigits[d1 - 1] = rng.int(1, 9);
    bDigits[d2 - 1] = rng.int(1, 9);
  }

  for (let i = 0; i < d1 - 1; i++) {
    aDigits[i] = rng.int(0, 9);
  }
  for (let i = 0; i < d2 - 1; i++) {
    bDigits[i] = rng.int(0, 9);
  }

  const maxBorrowCol = Math.min(d1 - 2, d2 - 1);
  const forcedBorrowCol = rng.int(0, Math.max(0, maxBorrowCol));
  const isMsbB = forcedBorrowCol === d2 - 1;
  const da = rng.int(0, 8);
  const db = rng.int(Math.max(da + 1, isMsbB ? 1 : 0), 9);
  aDigits[forcedBorrowCol] = da;
  bDigits[forcedBorrowCol] = db;

  return [digitsToInt(aDigits), digitsToInt(bDigits)];
}

/**
 * Generates a single arithmetic drill item for a specific operator.
 */
function generateSingleItem(
  rng: Rng,
  config: ArithmeticDrillConfig,
  operator: ArithmeticOperator,
  itemIndex: number,
  idSuffix = '',
): ArithmeticDrillItem {
  const dp: DrillDecimalPlaces = config.timesTablesMode
    ? 0
    : config.decimalPlaces;

  let aScaled = 0;
  let bScaled = 0;
  let resultScaled = 0;
  let remainder = 0;
  let aDisplay = '';
  let bDisplay = '';
  let resultDisplay = '';
  let aRaw = '';
  let bRaw = '';
  let resultRaw = '';
  let answerDisplay = '';
  let answerCheck: string | undefined;

  if (operator === 'addition') {
    const d1 = Math.max(config.addition.firstDigits, dp > 0 ? dp + 1 : 1);
    const d2 = Math.max(config.addition.secondDigits, dp > 0 ? dp + 1 : 1);
    const [a, b] = generateAdditionPair(rng, d1, d2, config.additionCarry);
    aScaled = a;
    bScaled = b;
    resultScaled = a + b;
    aDisplay = formatScaledInteger(a, dp, true);
    bDisplay = formatScaledInteger(b, dp, true);
    resultDisplay = formatScaledInteger(resultScaled, dp, true);
    aRaw = formatScaledInteger(a, dp, false);
    bRaw = formatScaledInteger(b, dp, false);
    resultRaw = formatScaledInteger(resultScaled, dp, false);
    answerDisplay = resultDisplay;
  } else if (operator === 'subtraction') {
    const d1 = Math.max(config.subtraction.firstDigits, dp > 0 ? dp + 1 : 1);
    const d2 = Math.max(config.subtraction.secondDigits, dp > 0 ? dp + 1 : 1);
    const [a, b] = generateSubtractionPair(
      rng,
      d1,
      d2,
      config.subtractionBorrow,
      config.allowNegatives,
    );
    aScaled = a;
    bScaled = b;
    resultScaled = a - b;
    aDisplay = formatScaledInteger(a, dp, true);
    bDisplay = formatScaledInteger(b, dp, true);
    resultDisplay = formatScaledInteger(resultScaled, dp, true);
    aRaw = formatScaledInteger(a, dp, false);
    bRaw = formatScaledInteger(b, dp, false);
    resultRaw = formatScaledInteger(resultScaled, dp, false);
    answerDisplay = resultDisplay;
  } else if (operator === 'multiplication') {
    const chosenPool = resolveEffectiveMultipliers(config);
    if (config.timesTablesMode) {
      const tablePool =
        chosenPool.length > 0 ? chosenPool : [...STANDARD_TABLE_NUMBERS];
      const b = rng.pick(tablePool);
      const a = rng.int(1, 12);
      aScaled = a;
      bScaled = b;
      resultScaled = a * b;
      aDisplay = formatScaledInteger(a, 0, true);
      bDisplay = formatScaledInteger(b, 0, true);
      resultDisplay = formatScaledInteger(resultScaled, 0, true);
      aRaw = String(a);
      bRaw = String(b);
      resultRaw = String(resultScaled);
      answerDisplay = resultDisplay;
    } else {
      const d1 = Math.max(
        config.multiplication.firstDigits,
        dp > 0 ? dp + 1 : 1,
      );
      const a = generateRandomIntWithDigits(
        rng,
        d1,
        dp === 0 && d1 === 1 ? 2 : 1,
      );
      const b =
        chosenPool.length > 0
          ? rng.pick(chosenPool)
          : generateRandomIntWithDigits(
              rng,
              config.multiplication.secondDigits,
              2,
            );
      aScaled = a;
      bScaled = b;
      resultScaled = a * b;
      aDisplay = formatScaledInteger(a, dp, true);
      bDisplay = formatScaledInteger(b, 0, true);
      resultDisplay = formatScaledInteger(resultScaled, dp, true);
      aRaw = formatScaledInteger(a, dp, false);
      bRaw = formatScaledInteger(b, 0, false);
      resultRaw = formatScaledInteger(resultScaled, dp, false);
      answerDisplay = resultDisplay;
    }
  } else {
    // division
    const chosenPool = resolveEffectiveDivisors(config);
    const effectiveDividendDigits = Math.max(
      config.division.dividendDigits,
      dp > 0 ? dp + 1 : 1,
    );
    const [minD, maxD] = digitBounds(effectiveDividendDigits, 1);

    const pickDivisor = (): number => {
      if (chosenPool.length > 0) {
        const feasible = chosenPool.filter((d) => d <= maxD);
        return rng.pick(feasible.length > 0 ? feasible : chosenPool);
      }
      if (
        dp === 0 &&
        config.divisionAnswerFormat === 'decimal' &&
        config.divisionRemainder !== 'exact'
      ) {
        const pool =
          config.division.divisorDigits === 1
            ? TERMINATING_DIVISORS_1D
            : TERMINATING_DIVISORS_2D;
        const feasible = pool.filter((d) => d <= maxD);
        if (feasible.length > 0) return rng.pick(feasible);
      }
      const [minDiv, maxDiv] = digitBounds(config.division.divisorDigits, 2);
      const clampedMaxDiv = Math.min(maxDiv, maxD);
      if (minDiv <= clampedMaxDiv) {
        return rng.int(minDiv, clampedMaxDiv);
      }
      return rng.int(2, Math.max(2, maxD));
    };

    const divisor = pickDivisor();
    const forceExact =
      dp > 0 ||
      config.problemType === 'missing-number' ||
      divisor <= 1 ||
      config.divisionRemainder === 'exact';
    const wantRemainder =
      !forceExact &&
      (config.divisionRemainder === 'with-remainders' ||
        (config.divisionRemainder === 'mixed' && rng.bool(0.5)));

    let dividend = 0;
    let quotient = 0;
    let rem = 0;

    if (!wantRemainder) {
      const qMin = Math.max(1, Math.ceil(minD / divisor));
      const qMax = Math.floor(maxD / divisor);
      if (qMin <= qMax) {
        const preferredMin = qMin === 1 && qMax >= 2 ? 2 : qMin;
        quotient = rng.int(preferredMin, qMax);
        dividend = quotient * divisor;
      } else {
        // Only possible when user explicitly picked a custom divisor larger than maxD (e.g. 1-digit ÷ 12)
        quotient = rng.int(2, 9);
        dividend = quotient * divisor;
      }
      rem = 0;
    } else {
      // With remainders: dividend = quotient * divisor + r with 1 <= r < divisor
      const candidateRem = rng.int(1, divisor - 1);
      const qMin = Math.max(1, Math.ceil((minD - candidateRem) / divisor));
      const qMax = Math.floor((maxD - candidateRem) / divisor);
      if (qMin <= qMax) {
        quotient = rng.int(qMin, qMax);
        rem = candidateRem;
        dividend = quotient * divisor + rem;
      } else {
        // Find any valid (q, r) inside [minD, maxD]
        let found = false;
        for (let r = 1; r < divisor; r++) {
          const lowQ = Math.max(1, Math.ceil((minD - r) / divisor));
          const highQ = Math.floor((maxD - r) / divisor);
          if (lowQ <= highQ) {
            quotient = rng.int(lowQ, highQ);
            rem = r;
            dividend = quotient * divisor + rem;
            found = true;
            break;
          }
        }
        if (!found) {
          quotient = rng.int(2, 9);
          rem = candidateRem;
          dividend = quotient * divisor + rem;
        }
      }
    }

    aScaled = dividend;
    bScaled = divisor;
    resultScaled = quotient;
    remainder = rem;
    aDisplay = formatScaledInteger(dividend, dp, true);
    bDisplay = formatScaledInteger(divisor, 0, true);
    aRaw = formatScaledInteger(dividend, dp, false);
    bRaw = formatScaledInteger(divisor, 0, false);

    if (dp > 0) {
      resultDisplay = formatScaledInteger(quotient, dp, true);
      resultRaw = formatScaledInteger(quotient, dp, false);
      answerDisplay = resultDisplay;
    } else if (rem === 0) {
      resultDisplay = formatScaledInteger(quotient, 0, true);
      resultRaw = formatScaledInteger(quotient, 0, false);
      answerDisplay = resultDisplay;
    } else if (config.divisionAnswerFormat === 'decimal') {
      const dec = formatDivisionDecimal(dividend, divisor);
      resultDisplay = dec.text;
      resultRaw = dec.text.replace(/,/g, '');
      answerDisplay = dec.text;
      answerCheck = `${formatScaledInteger(quotient, 0)} R ${rem}`;
    } else {
      resultDisplay = `${formatScaledInteger(quotient, 0, true)} R ${rem}`;
      resultRaw = `${quotient} R ${rem}`;
      answerDisplay = resultDisplay;
      answerCheck = `${formatScaledInteger(quotient, 0)} × ${formatScaledInteger(divisor, 0)} + ${rem} = ${formatScaledInteger(dividend, 0)}`;
    }
  }

  let missingSlot: 'first' | 'second' | undefined;
  if (config.problemType === 'missing-number') {
    missingSlot = rng.bool(0.5) ? 'first' : 'second';
    answerDisplay = missingSlot === 'first' ? aDisplay : bDisplay;
    answerCheck = `${aDisplay} ${OPERATOR_SYMBOLS[operator]} ${bDisplay} = ${resultDisplay}`;
  }

  const defaultStyle = resolveDefaultItemStyle(
    config.displayStyle,
    operator,
    config.problemType,
    itemIndex,
  );

  const canonicalKey = `${operator}:${aScaled}:${bScaled}:${dp}:${config.problemType}:${missingSlot ?? 'std'}`;

  return {
    id: `drill-${itemIndex}${idSuffix ? `-${idSuffix}` : ''}-${aScaled}-${bScaled}`,
    number: itemIndex + 1,
    operator,
    operatorSymbol: OPERATOR_SYMBOLS[operator],
    aScaled,
    bScaled,
    resultScaled,
    remainder,
    decimalPlaces: dp,
    aDisplay,
    bDisplay,
    resultDisplay,
    aRaw,
    bRaw,
    resultRaw,
    problemType: config.problemType,
    missingSlot,
    answerDisplay,
    answerCheck,
    defaultStyle,
    canonicalKey,
  };
}

export function resolveDefaultItemStyle(
  displayStyle: DrillDisplayStyle,
  operator: ArithmeticOperator,
  problemType: DrillProblemType,
  index: number,
): DrillItemStyle {
  if (displayStyle === 'horizontal') return 'horizontal';
  if (displayStyle === 'vertical') return 'vertical';
  if (displayStyle === 'long-division') {
    if (operator === 'division') {
      return problemType === 'missing-number' ? 'horizontal' : 'long-division';
    }
    return 'vertical';
  }
  // 'mixed': alternate horizontal and stacked/long-division cleanly
  if (index % 2 === 0) return 'horizontal';
  if (operator === 'division' && problemType === 'standard') {
    return 'long-division';
  }
  return 'vertical';
}

export function resolveDrillItemStyle(
  item: Pick<ArithmeticDrillItem, 'operator' | 'defaultStyle' | 'styleOverride' | 'problemType'>,
): DrillItemStyle {
  const chosen = item.styleOverride ?? item.defaultStyle;
  if (chosen === 'long-division' && item.operator !== 'division') {
    return 'vertical';
  }
  if (chosen === 'long-division' && item.problemType === 'missing-number') {
    return 'horizontal';
  }
  return chosen;
}

/**
 * Cycles an individual drill problem's display style when clicked on the A4 hover toolbar.
 */
export function cycleDrillItemStyle(
  current: DrillItemStyle,
  operator: ArithmeticOperator,
  problemType: DrillProblemType = 'standard',
): DrillItemStyle {
  if (operator === 'division' && problemType === 'standard') {
    if (current === 'horizontal') return 'vertical';
    if (current === 'vertical') return 'long-division';
    return 'horizontal';
  }
  return current === 'horizontal' ? 'vertical' : 'horizontal';
}

/**
 * Builds a concise, teacher-ready default worksheet title from the active drill settings.
 */
export function buildDrillSheetTitle(config: ArithmeticDrillConfig): string {
  if (config.timesTablesMode) {
    const chosen = resolveEffectiveMultipliers(config);
    if (chosen.length === 0 || chosen.length === STANDARD_TABLE_NUMBERS.length) {
      return 'Times Tables Sprint (2–12)';
    }
    if (chosen.length <= 5) {
      return `Times Tables Sprint (×${chosen.join(', ×')})`;
    }
    return `Times Tables Sprint (${chosen.length} Tables)`;
  }

  const ops = config.operators;
  const decimalPrefix =
    config.decimalPlaces > 0 ? 'Decimal ' : '';
  const missingSuffix =
    config.problemType === 'missing-number' ? ' — Missing Numbers' : '';

  if (ops.length === 1) {
    const op = ops[0];
    if (op === 'addition') {
      const carryTag =
        config.additionCarry === 'no-carry'
          ? ' (No Carrying)'
          : config.additionCarry === 'require-carry'
            ? ' (With Carrying)'
            : '';
      return `${decimalPrefix}${config.addition.firstDigits}-Digit Addition Drills${carryTag}${missingSuffix}`;
    }
    if (op === 'subtraction') {
      const borrowTag =
        config.subtractionBorrow === 'across-zeros'
          ? ' Across Zeros'
          : config.subtractionBorrow === 'no-borrow'
            ? ' (No Borrowing)'
            : config.subtractionBorrow === 'require-borrow'
              ? ' (With Borrowing)'
              : '';
      return `${decimalPrefix}${config.subtraction.firstDigits}-Digit Subtraction${borrowTag} Drills${missingSuffix}`;
    }
    if (op === 'multiplication') {
      const chosen = resolveEffectiveMultipliers(config);
      if (chosen.length > 0 && chosen.length <= 4) {
        return `${decimalPrefix}${config.multiplication.firstDigits}-Digit × (${chosen.join(', ')}) Multiplication Drills${missingSuffix}`;
      }
      return `${decimalPrefix}${config.multiplication.firstDigits}×${config.multiplication.secondDigits}-Digit Multiplication Drills${missingSuffix}`;
    }
    const chosenDiv = resolveEffectiveDivisors(config);
    const remTag =
      config.divisionRemainder === 'with-remainders'
        ? ' with Remainders'
        : '';
    if (chosenDiv.length > 0 && chosenDiv.length <= 4) {
      return `${decimalPrefix}${config.division.dividendDigits}-Digit ÷ (${chosenDiv.join(', ')}) Division${remTag} Drills${missingSuffix}`;
    }
    return `${decimalPrefix}${config.division.dividendDigits}÷${config.division.divisorDigits}-Digit Division${remTag} Drills${missingSuffix}`;
  }

  if (ops.length === 2 && ops.includes('addition') && ops.includes('subtraction')) {
    return `${decimalPrefix}Addition & Subtraction Drills${missingSuffix}`;
  }
  if (
    ops.length === 2 &&
    ops.includes('multiplication') &&
    ops.includes('division')
  ) {
    return `${decimalPrefix}Multiplication & Division Drills${missingSuffix}`;
  }
  return `${decimalPrefix}Mixed Arithmetic Drills${missingSuffix}`;
}

function buildDrillDirections(config: ArithmeticDrillConfig): string {
  if (config.problemType === 'missing-number') {
    return 'Find the missing number in each equation. Check your answer carefully.';
  }
  if (config.timesTablesMode) {
    return 'Complete each multiplication fact as quickly and accurately as you can.';
  }
  if (
    config.operators.includes('division') &&
    config.divisionRemainder !== 'exact' &&
    config.decimalPlaces === 0
  ) {
    return config.divisionAnswerFormat === 'decimal'
      ? 'Solve each calculation carefully. Give non-exact division answers as decimals.'
      : 'Solve each calculation carefully. Show any division remainders using R (e.g. 14 R 2).';
  }
  return 'Solve each calculation carefully. Show your working neatly in the space provided.';
}

/**
 * Creates the default ArithmeticDrillConfig tailored for a given grade (4, 5, or 6).
 */
export function createDefaultDrillConfig(grade: Grade = 4): ArithmeticDrillConfig {
  const base: ArithmeticDrillConfig = {
    operators: ['addition'],
    questionCount: 16,
    addition: { firstDigits: 4, secondDigits: 4 },
    subtraction: { firstDigits: 4, secondDigits: 4 },
    multiplication: { firstDigits: 3, secondDigits: 2 },
    division: { dividendDigits: 3, divisorDigits: 1 },
    chosenMultipliers: [],
    customMultipliersRaw: '',
    chosenDivisors: [],
    customDivisorsRaw: '',
    timesTablesMode: false,
    additionCarry: 'mixed',
    subtractionBorrow: 'mixed',
    allowNegatives: false,
    divisionRemainder: 'exact',
    divisionAnswerFormat: 'remainder',
    problemType: 'standard',
    decimalPlaces: 0,
    displayStyle: 'vertical',
    columnOverride: 'auto',
    showGridBoxes: false,
    showTimedSprintStrip: false,
  };
  if (grade === 5) return applyDrillPreset(base, 'g5-standard');
  if (grade === 6) return applyDrillPreset(base, 'g6-extended');
  return applyDrillPreset(base, 'g4-standard');
}

/**
 * Applies one of the 4 quick presets to an existing ArithmeticDrillConfig.
 */
export function applyDrillPreset(
  prev: ArithmeticDrillConfig,
  presetId: DrillPresetId,
): ArithmeticDrillConfig {
  if (presetId === 'times-tables') {
    return {
      ...prev,
      operators: ['multiplication'],
      timesTablesMode: true,
      chosenMultipliers: [...STANDARD_TABLE_NUMBERS],
      customMultipliersRaw: '',
      decimalPlaces: 0,
      displayStyle: 'horizontal',
      questionCount: 24,
      showTimedSprintStrip: true,
    };
  }

  const nextOperators: ArithmeticOperator[] =
    prev.operators.length > 0 ? prev.operators : ['addition'];
  const resetMultipliers = prev.timesTablesMode ? [] : prev.chosenMultipliers;
  const nextDisplayStyle: DrillDisplayStyle =
    prev.displayStyle === 'long-division' && !nextOperators.includes('division')
      ? 'vertical'
      : prev.displayStyle;

  if (presetId === 'g4-standard') {
    return {
      ...prev,
      operators: nextOperators,
      displayStyle: nextDisplayStyle,
      timesTablesMode: false,
      chosenMultipliers: resetMultipliers,
      addition: { firstDigits: 4, secondDigits: 4 },
      subtraction: { firstDigits: 4, secondDigits: 4 },
      multiplication: { firstDigits: 3, secondDigits: 2 },
      division: { dividendDigits: 3, divisorDigits: 1 },
      decimalPlaces: 0,
      allowNegatives: false,
      divisionAnswerFormat: 'remainder',
    };
  }

  if (presetId === 'g5-standard') {
    return {
      ...prev,
      operators: nextOperators,
      displayStyle: nextDisplayStyle,
      timesTablesMode: false,
      chosenMultipliers: resetMultipliers,
      addition: { firstDigits: 4, secondDigits: 4 },
      subtraction: { firstDigits: 4, secondDigits: 4 },
      multiplication: { firstDigits: 4, secondDigits: 2 },
      division: { dividendDigits: 3, divisorDigits: 2 },
      decimalPlaces: 0,
      divisionAnswerFormat: 'remainder',
    };
  }

  // g6-extended
  return {
    ...prev,
    operators: nextOperators,
    displayStyle: nextDisplayStyle,
    timesTablesMode: false,
    chosenMultipliers: resetMultipliers,
    addition: { firstDigits: 5, secondDigits: 5 },
    subtraction: { firstDigits: 5, secondDigits: 5 },
    multiplication: { firstDigits: 4, secondDigits: 2 },
    division: { dividendDigits: 4, divisorDigits: 2 },
    decimalPlaces: 0,
  };
}

/**
 * Deterministic generator for a complete Arithmetic Drill Sheet powered by `createRng(seed)`.
 * Guarantees zero duplicate problems whenever the mathematical space allows it.
 */
export function generateArithmeticDrillSheet(
  config: ArithmeticDrillConfig,
  seed: string,
  grade: Grade = 4,
): GeneratedDrillSheet {
  const normalizedSeed = normalizeSeed(seed);
  const rng = createRng(`DRILLS|${normalizedSeed}`);
  const activeOps: ArithmeticOperator[] =
    config.operators.length > 0 ? config.operators : ['addition'];

  // Distribute operators evenly across questionCount, then shuffle deterministically
  const operatorSchedule: ArithmeticOperator[] = [];
  for (let i = 0; i < config.questionCount; i++) {
    operatorSchedule.push(activeOps[i % activeOps.length]);
  }
  const shuffledOps =
    activeOps.length > 1 ? rng.shuffle(operatorSchedule) : operatorSchedule;

  const usedKeys = new Set<string>();
  const items: ArithmeticDrillItem[] = [];

  for (let i = 0; i < config.questionCount; i++) {
    const op = shuffledOps[i];
    let candidate = generateSingleItem(rng, config, op, i);
    for (let attempt = 0; attempt < 60 && usedKeys.has(candidate.canonicalKey); attempt++) {
      candidate = generateSingleItem(rng, config, op, i, `r${attempt}`);
    }
    usedKeys.add(candidate.canonicalKey);
    items.push(candidate);
  }

  return {
    config,
    seed: normalizedSeed,
    grade,
    title: buildDrillSheetTitle(config),
    directions: buildDrillDirections(config),
    items,
  };
}

/**
 * Deterministically generates a single fresh non-duplicate replacement drill item for slot `sourceIndex`.
 */
export function generateReplacementDrillItem(
  config: ArithmeticDrillConfig,
  seed: string,
  sourceIndex: number,
  swapCount: number,
  existingKeys: ReadonlySet<string>,
  operator: ArithmeticOperator,
): ArithmeticDrillItem {
  const normalizedSeed = normalizeSeed(seed);
  const rng = createRng(
    `DRILLS-SWAP|${normalizedSeed}|idx=${sourceIndex}|swap=${swapCount}|op=${operator}`,
  );
  let candidate = generateSingleItem(
    rng,
    config,
    operator,
    sourceIndex,
    `s${swapCount}`,
  );
  for (let attempt = 0; attempt < 80 && existingKeys.has(candidate.canonicalKey); attempt++) {
    candidate = generateSingleItem(
      rng,
      config,
      operator,
      sourceIndex,
      `s${swapCount}-${attempt}`,
    );
  }
  return candidate;
}

/**
 * Smart column count for A4 Drill sheets:
 * - Honors explicit `config.columnOverride` (2 | 3 | 4) first, then `paperOptions.columnLayout` (1-col | 2-col).
 * - In `Auto`:
 *   - Vertical stacks (+, −, ×): 3 columns (4 columns for compact 1×1 / 2×1 stacks), fitting 12–16 drills on 1 A4 page.
 *   - Long division: 2–3 columns (generous subtraction space).
 *   - Horizontal / Times Tables: 3–4 columns so 20–30 drills fit cleanly on 1 single A4 page.
 */
export function resolveDrillAutoColumns(
  items: readonly ArithmeticDrillItem[],
  config: ArithmeticDrillConfig,
  paperOptions: Pick<PaperOptions, 'orientation' | 'columnLayout'>,
): 1 | 2 | 3 | 4 {
  if (config.columnOverride !== 'auto') {
    return config.columnOverride;
  }
  if (paperOptions.columnLayout === '1-col') return 1;
  if (paperOptions.columnLayout === '2-col') return 2;

  const isLandscape = paperOptions.orientation === 'landscape';
  const count = items.length;
  const styles = items.map((item) => resolveDrillItemStyle(item));
  const hasLongDivision = styles.includes('long-division');
  const allHorizontal = styles.every((s) => s === 'horizontal');
  const hasVertical = styles.includes('vertical');

  if (hasLongDivision && !allHorizontal) {
    if (isLandscape) return 3;
    const maxDivDigits = items.reduce(
      (max, item) => Math.max(max, item.aRaw.length),
      0,
    );
    return count >= 12 && maxDivDigits <= 3 ? 3 : 2;
  }

  if (allHorizontal) {
    const maxExprLen = items.reduce(
      (max, item) =>
        Math.max(
          max,
          item.aDisplay.length +
            item.bDisplay.length +
            (item.problemType === 'missing-number'
              ? item.resultDisplay.length
              : 0),
        ),
      0,
    );
    if (config.timesTablesMode || maxExprLen <= 5) {
      if (isLandscape) return 4;
      return count >= 24 ? 4 : 3;
    }
    if (maxExprLen <= 8) {
      return isLandscape ? 4 : 3;
    }
    // 4–5 digit horizontal expressions (e.g. 4,328 + 1,895 = ______)
    return isLandscape ? 3 : 2;
  }

  if (hasVertical) {
    const maxOperandDigits = items.reduce(
      (max, item) => Math.max(max, item.aRaw.length, item.bRaw.length),
      0,
    );
    const hasTwoDigitMul = items.some(
      (item) =>
        item.operator === 'multiplication' &&
        resolveDrillItemStyle(item) === 'vertical' &&
        item.bRaw.replace(/[^0-9]/g, '').length >= 2,
    );
    const isCompactSmallStack =
      maxOperandDigits <= 2 && !hasTwoDigitMul && !config.showGridBoxes;

    if (isLandscape) {
      return maxOperandDigits >= 5 && config.showGridBoxes ? 3 : 4;
    }
    if (isCompactSmallStack) {
      return 4;
    }
    return 3;
  }

  return isLandscape ? 3 : 2;
}
