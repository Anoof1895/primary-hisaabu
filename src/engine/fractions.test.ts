import { describe, expect, it } from 'vitest';
import {
  addFractions,
  compareFractions,
  formatDecimal,
  formatFixedDecimal,
  formatScaledDecimal,
  gcd,
  lcm,
  multiplyFractions,
  simplifyFraction,
  subtractFractions,
  toMixedNumber,
} from './fractions';

describe('gcd & lcm', () => {
  it('computes gcd cleanly for positive, negative, and zero inputs', () => {
    expect(gcd(12, 18)).toBe(6);
    expect(gcd(17, 13)).toBe(1);
    expect(gcd(-12, 18)).toBe(6);
    expect(gcd(12, -18)).toBe(6);
    expect(gcd(-12, -18)).toBe(6);
    expect(gcd(0, 7)).toBe(7);
    expect(gcd(7, 0)).toBe(7);
    expect(gcd(0, -9)).toBe(9);
    expect(gcd(0, 0)).toBe(1);
  });

  it('computes lcm cleanly for positive, negative, and zero inputs', () => {
    expect(lcm(4, 6)).toBe(12);
    expect(lcm(3, 5)).toBe(15);
    expect(lcm(-4, 6)).toBe(12);
    expect(lcm(0, 5)).toBe(0);
    expect(lcm(5, 0)).toBe(0);
  });
});

describe('simplifyFraction', () => {
  it('reduces fractions and normalizes signs onto numerator', () => {
    expect(simplifyFraction(4, 8)).toEqual({ num: 1, den: 2, text: '1/2' });
    expect(simplifyFraction(6, 3)).toEqual({ num: 2, den: 1, text: '2' });
    expect(simplifyFraction(0, 5)).toEqual({ num: 0, den: 1, text: '0' });
    expect(simplifyFraction(0, -5)).toEqual({ num: 0, den: 1, text: '0' });
    expect(simplifyFraction(3, -6)).toEqual({ num: -1, den: 2, text: '-1/2' });
    expect(simplifyFraction(-3, -6)).toEqual({ num: 1, den: 2, text: '1/2' });
    expect(simplifyFraction(-10, 5)).toEqual({ num: -2, den: 1, text: '-2' });
  });

  it('throws on zero denominator', () => {
    expect(() => simplifyFraction(1, 0)).toThrow();
  });
});

describe('toMixedNumber', () => {
  it('converts improper, whole, proper, zero, and negative fractions', () => {
    expect(toMixedNumber(5, 3)).toEqual({
      whole: 1,
      num: 2,
      den: 3,
      text: '1 2/3',
    });
    expect(toMixedNumber(6, 3)).toEqual({
      whole: 2,
      num: 0,
      den: 1,
      text: '2',
    });
    expect(toMixedNumber(2, 4)).toEqual({
      whole: 0,
      num: 1,
      den: 2,
      text: '1/2',
    });
    expect(toMixedNumber(0, 5)).toEqual({
      whole: 0,
      num: 0,
      den: 1,
      text: '0',
    });
    expect(toMixedNumber(10, 4)).toEqual({
      whole: 2,
      num: 1,
      den: 2,
      text: '2 1/2',
    });
    expect(toMixedNumber(-5, 3)).toEqual({
      whole: -1,
      num: 2,
      den: 3,
      text: '-1 2/3',
    });
    expect(toMixedNumber(-2, 4)).toEqual({
      whole: 0,
      num: -1,
      den: 2,
      text: '-1/2',
    });
    expect(toMixedNumber(-6, 3)).toEqual({
      whole: -2,
      num: 0,
      den: 1,
      text: '-2',
    });
  });
});

describe('compareFractions', () => {
  it('compares fractions via exact cross-multiplication', () => {
    expect(compareFractions({ num: 1, den: 3 }, { num: 2, den: 6 })).toBe(0);
    expect(compareFractions({ num: 2, den: 5 }, { num: 3, den: 7 })).toBe(-1);
    expect(compareFractions({ num: 3, den: 7 }, { num: 2, den: 5 })).toBe(1);
    expect(compareFractions({ num: -1, den: 2 }, { num: 1, den: -3 })).toBe(-1);
    expect(compareFractions({ num: 7, den: 12 }, { num: 5, den: 8 })).toBe(-1);
  });
});

describe('addFractions, subtractFractions, multiplyFractions', () => {
  it('adds fractions accurately and produces both improper and mixed text', () => {
    expect(addFractions({ num: 2, den: 3 }, { num: 3, den: 4 })).toEqual({
      num: 17,
      den: 12,
      text: '17/12',
      mixedText: '1 5/12',
    });
    expect(addFractions({ num: 1, den: 4 }, { num: 3, den: 4 })).toEqual({
      num: 1,
      den: 1,
      text: '1',
      mixedText: '1',
    });
  });

  it('subtracts fractions accurately', () => {
    expect(subtractFractions({ num: 5, den: 6 }, { num: 1, den: 3 })).toEqual({
      num: 1,
      den: 2,
      text: '1/2',
      mixedText: '1/2',
    });
    expect(subtractFractions({ num: 1, den: 4 }, { num: 3, den: 4 })).toEqual({
      num: -1,
      den: 2,
      text: '-1/2',
      mixedText: '-1/2',
    });
  });

  it('multiplies fractions accurately', () => {
    expect(multiplyFractions({ num: 3, den: 4 }, { num: 8, den: 9 })).toEqual({
      num: 2,
      den: 3,
      text: '2/3',
      mixedText: '2/3',
    });
    expect(multiplyFractions({ num: 5, den: 2 }, { num: 3, den: 4 })).toEqual({
      num: 15,
      den: 8,
      text: '15/8',
      mixedText: '1 7/8',
    });
  });
});

describe('decimal formatting helpers', () => {
  it('formatDecimal eliminates float drift, strips trailing zeros, and turns -0 into "0"', () => {
    expect(formatDecimal(0.1 + 0.2)).toBe('0.3');
    expect(formatDecimal(0.1 + 0.2, 4)).toBe('0.3');
    expect(formatDecimal(1.005, 2)).toBe('1.01');
    expect(formatDecimal(3.15, 4)).toBe('3.15');
    expect(formatDecimal(12.0, 3)).toBe('12');
    expect(formatDecimal(-0, 3)).toBe('0');
    expect(formatDecimal(-0.0001, 3)).toBe('0');
    expect(formatDecimal(-2.5, 3)).toBe('-2.5');
    expect(formatDecimal(0.7000000000000001, 4)).toBe('0.7');
  });

  it('formatFixedDecimal keeps exact decimal places and avoids -0', () => {
    expect(formatFixedDecimal(3.1, 2)).toBe('3.10');
    expect(formatFixedDecimal(5, 2)).toBe('5.00');
    expect(formatFixedDecimal(5, 0)).toBe('5');
    expect(formatFixedDecimal(-0.0001, 2)).toBe('0.00');
    expect(formatFixedDecimal(-2.5, 2)).toBe('-2.50');
  });

  it('formatScaledDecimal formats exact integer-scaled decimals', () => {
    expect(formatScaledDecimal(305, 2)).toBe('3.05');
    expect(formatScaledDecimal(300, 2)).toBe('3');
    expect(formatScaledDecimal(300, 2, false)).toBe('3.00');
    expect(formatScaledDecimal(5, 3)).toBe('0.005');
    expect(formatScaledDecimal(-5, 2)).toBe('-0.05');
    expect(formatScaledDecimal(0, 2)).toBe('0');
    expect(formatScaledDecimal(0, 2, false)).toBe('0.00');
    expect(formatScaledDecimal(-0, 2)).toBe('0');
  });
});
