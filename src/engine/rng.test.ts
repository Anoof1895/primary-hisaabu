import { describe, expect, it } from 'vitest';
import {
  createRng,
  generateWorksheetSeed,
  hashSeed,
  normalizeSeed,
} from './rng';

describe('rng (Mulberry32 seeded PRNG)', () => {
  it('produces identical sequences for identical seeds', () => {
    const rngA = createRng('MV-4K9P');
    const rngB = createRng('MV-4K9P');

    const seqA = Array.from({ length: 20 }, () => rngA.next());
    const seqB = Array.from({ length: 20 }, () => rngB.next());

    expect(seqA).toEqual(seqB);
    expect(rngA.int(10_000, 999_999)).toBe(rngB.int(10_000, 999_999));
    expect(rngA.uniqueInts(5, 1, 50)).toEqual(rngB.uniqueInts(5, 1, 50));
    expect(rngA.shuffle([1, 2, 3, 4, 5, 6])).toEqual(
      rngB.shuffle([1, 2, 3, 4, 5, 6]),
    );
  });

  it('normalizes whitespace and casing identically', () => {
    expect(normalizeSeed('  mv-4k9p  ')).toBe('MV-4K9P');
    expect(hashSeed('mv-4k9p')).toBe(hashSeed('MV-4K9P'));

    const rngLower = createRng('  mv-4k9p ');
    const rngUpper = createRng('MV-4K9P');
    expect(Array.from({ length: 10 }, () => rngLower.int(1, 1000))).toEqual(
      Array.from({ length: 10 }, () => rngUpper.int(1, 1000)),
    );
  });

  it('diverges for distinct seeds', () => {
    const rngA = createRng('MV-4K9P');
    const rngB = createRng('MV-7R2M');

    const seqA = Array.from({ length: 12 }, () => rngA.int(1, 1_000_000));
    const seqB = Array.from({ length: 12 }, () => rngB.int(1, 1_000_000));
    expect(seqA).not.toEqual(seqB);
  });

  it('keeps int(min, max) within inclusive bounds and throws on invalid range', () => {
    const rng = createRng('MV-8T3Q');
    for (let i = 0; i < 200; i++) {
      const value = rng.int(10, 15);
      expect(value).toBeGreaterThanOrEqual(10);
      expect(value).toBeLessThanOrEqual(15);
      expect(Number.isInteger(value)).toBe(true);
    }
    expect(rng.int(7, 7)).toBe(7);
    expect(() => rng.int(10, 5)).toThrow(RangeError);
  });

  it('picks deterministically and throws on empty arrays', () => {
    const items = ['Hithadhoo', 'Naifaru', 'Thinadhoo', 'Fuvahmulah'] as const;
    const rngA = createRng('MV-2N6C');
    const rngB = createRng('MV-2N6C');

    for (let i = 0; i < 15; i++) {
      const picked = rngA.pick(items);
      expect(items).toContain(picked);
      expect(picked).toBe(rngB.pick(items));
    }
    expect(() => rngA.pick([])).toThrow(RangeError);
  });

  it('shuffles without mutating the source array', () => {
    const original = [10, 20, 30, 40, 50, 60];
    const rng = createRng('MV-5H9W');
    const shuffled = rng.shuffle(original);

    expect(original).toEqual([10, 20, 30, 40, 50, 60]);
    expect(shuffled).toHaveLength(original.length);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(original);
  });

  it('returns exact count of unique integers for both small and large ranges', () => {
    const rng = createRng('MV-9D4X');

    const small = rng.uniqueInts(6, 0, 9);
    expect(small).toHaveLength(6);
    expect(new Set(small).size).toBe(6);
    for (const v of small) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(9);
    }

    const large = rng.uniqueInts(8, 1000, 9999);
    expect(large).toHaveLength(8);
    expect(new Set(large).size).toBe(8);
    for (const v of large) {
      expect(v).toBeGreaterThanOrEqual(1000);
      expect(v).toBeLessThanOrEqual(9999);
    }

    expect(() => rng.uniqueInts(5, 1, 3)).toThrow(RangeError);
  });

  it('generates readable MV-XXXX worksheet seeds using unambiguous characters', () => {
    const pattern = /^MV-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;
    for (let i = 0; i < 30; i++) {
      expect(generateWorksheetSeed()).toMatch(pattern);
    }
  });
});
