export interface Fraction {
  num: number;
  den: number;
}

export interface SimplifiedFraction {
  num: number;
  den: number;
  text: string;
}

export interface MixedNumber {
  whole: number;
  num: number;
  den: number;
  text: string;
}

export interface FractionResult {
  num: number;
  den: number;
  text: string;
  mixedText: string;
}

/**
 * Greatest common divisor of two integers.
 * Handles 0 and negative inputs cleanly; returns a positive integer >= 1,
 * with gcd(0, 0) === 1.
 */
export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  if (x === 0 && y === 0) return 1;
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Least common multiple of two integers.
 * Returns 0 if either input is 0; otherwise returns a positive integer.
 */
export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a));
  const y = Math.abs(Math.trunc(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}

function assertNonZeroDen(den: number): void {
  if (Math.trunc(den) === 0) {
    throw new Error('Denominator must not be zero');
  }
}

/**
 * Simplifies a fraction to lowest terms, normalizing sign onto `num` with `den > 0`.
 * `text` is `${num}` when `den === 1`, otherwise `${num}/${den}`.
 */
export function simplifyFraction(num: number, den: number): SimplifiedFraction {
  assertNonZeroDen(den);
  const n = Math.trunc(num);
  const d = Math.trunc(den);

  if (n === 0) {
    return { num: 0, den: 1, text: '0' };
  }

  const sign = (n < 0) !== (d < 0) ? -1 : 1;
  const absNum = Math.abs(n);
  const absDen = Math.abs(d);
  const divisor = gcd(absNum, absDen);

  const sNum = sign * (absNum / divisor);
  const sDen = absDen / divisor;
  const text = sDen === 1 ? `${sNum}` : `${sNum}/${sDen}`;

  return { num: sNum, den: sDen, text };
}

/**
 * Converts a fraction to a simplified mixed number representation.
 * Examples: 5/3 -> "1 2/3", 6/3 -> "2", 2/4 -> "1/2", 0/5 -> "0".
 */
export function toMixedNumber(num: number, den: number): MixedNumber {
  const s = simplifyFraction(num, den);
  if (s.num === 0) {
    return { whole: 0, num: 0, den: 1, text: '0' };
  }

  const sign = s.num < 0 ? -1 : 1;
  const absNum = Math.abs(s.num);
  const wholeAbs = Math.floor(absNum / s.den);
  const rem = absNum % s.den;

  if (rem === 0) {
    const whole = sign * wholeAbs;
    return { whole, num: 0, den: 1, text: `${whole}` };
  }

  if (wholeAbs === 0) {
    const signedRem = sign * rem;
    return { whole: 0, num: signedRem, den: s.den, text: `${signedRem}/${s.den}` };
  }

  const whole = sign * wholeAbs;
  return { whole, num: rem, den: s.den, text: `${whole} ${rem}/${s.den}` };
}

/**
 * Compares two fractions via exact integer cross-multiplication (zero float error).
 * Returns -1 if a < b, 0 if a === b, 1 if a > b.
 */
export function compareFractions(a: Fraction, b: Fraction): -1 | 0 | 1 {
  const sa = simplifyFraction(a.num, a.den);
  const sb = simplifyFraction(b.num, b.den);
  const lhs = BigInt(sa.num) * BigInt(sb.den);
  const rhs = BigInt(sb.num) * BigInt(sa.den);
  if (lhs < rhs) return -1;
  if (lhs > rhs) return 1;
  return 0;
}

/**
 * Adds two fractions using exact integer arithmetic.
 */
export function addFractions(a: Fraction, b: Fraction): FractionResult {
  const sa = simplifyFraction(a.num, a.den);
  const sb = simplifyFraction(b.num, b.den);
  const commonDen = lcm(sa.den, sb.den);
  const num = sa.num * (commonDen / sa.den) + sb.num * (commonDen / sb.den);
  const simp = simplifyFraction(num, commonDen);
  const mixed = toMixedNumber(simp.num, simp.den);
  return {
    num: simp.num,
    den: simp.den,
    text: simp.text,
    mixedText: mixed.text,
  };
}

/**
 * Subtracts fraction `b` from fraction `a` using exact integer arithmetic.
 */
export function subtractFractions(a: Fraction, b: Fraction): FractionResult {
  return addFractions(a, { num: -b.num, den: b.den });
}

/**
 * Multiplies two fractions using exact integer arithmetic.
 */
export function multiplyFractions(a: Fraction, b: Fraction): FractionResult {
  const sa = simplifyFraction(a.num, a.den);
  const sb = simplifyFraction(b.num, b.den);
  const simp = simplifyFraction(sa.num * sb.num, sa.den * sb.den);
  const mixed = toMixedNumber(simp.num, simp.den);
  return {
    num: simp.num,
    den: simp.den,
    text: simp.text,
    mixedText: mixed.text,
  };
}

/**
 * Formats an exact integer-scaled decimal value (`intValue / 10^dp`).
 * Strips trailing zeros after the decimal point when `trimTrailingZeros` is true,
 * and never emits `-0`.
 */
export function formatScaledDecimal(
  intValue: number,
  dp: number,
  trimTrailingZeros = true,
): string {
  const safeDp = Math.max(0, Math.trunc(dp));
  const roundedInt = Math.round(intValue);

  if (roundedInt === 0) {
    if (safeDp === 0 || trimTrailingZeros) return '0';
    return `0.${'0'.repeat(safeDp)}`;
  }

  const sign = roundedInt < 0 ? '-' : '';
  const absStr = String(Math.abs(roundedInt));

  if (safeDp === 0) {
    return `${sign}${absStr}`;
  }

  const padded = absStr.padStart(safeDp + 1, '0');
  const intPart = padded.slice(0, padded.length - safeDp);
  let fracPart = padded.slice(padded.length - safeDp);

  if (trimTrailingZeros) {
    fracPart = fracPart.replace(/0+$/, '');
  }

  return fracPart.length > 0 ? `${sign}${intPart}.${fracPart}` : `${sign}${intPart}`;
}

/**
 * Formats a number to at most `maxDp` decimal places using integer scaling
 * (`Math.round(Math.abs(value) * 10**maxDp)` and string assembly).
 * Strips trailing zeros, converts `-0` to `"0"`, and eliminates float artifacts.
 */
export function formatDecimal(value: number, maxDp = 3): string {
  const safeDp = Math.max(0, Math.trunc(maxDp));
  const factor = 10 ** safeDp;
  const scaled = Math.abs(value) * factor;
  const scaledAbs = Math.round(scaled + Number.EPSILON * Math.max(1, scaled));
  if (scaledAbs === 0) return '0';
  const signedInt = value < 0 ? -scaledAbs : scaledAbs;
  return formatScaledDecimal(signedInt, safeDp, true);
}

/**
 * Formats a number to exactly `dp` decimal places using integer scaling.
 * Never emits `-0` or `-0.00`.
 */
export function formatFixedDecimal(value: number, dp: number): string {
  const safeDp = Math.max(0, Math.trunc(dp));
  const factor = 10 ** safeDp;
  const scaled = Math.abs(value) * factor;
  const scaledAbs = Math.round(scaled + Number.EPSILON * Math.max(1, scaled));
  const signedInt = scaledAbs === 0 ? 0 : value < 0 ? -scaledAbs : scaledAbs;
  return formatScaledDecimal(signedInt, safeDp, false);
}
