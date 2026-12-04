/**
 * Deterministic Seeded PRNG (Mulberry32) for reproducible worksheets.
 * Identical normalized seed strings always produce identical sequences.
 */

export interface Rng {
  /** Normalized seed string used to initialize this generator. */
  readonly seed: string;
  /** Returns a uniform floating-point number in [0, 1). */
  next(): number;
  /** Returns an inclusive integer in [min, max]. */
  int(min: number, max: number): number;
  /** Picks a single item from a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** Returns a new shuffled copy of the input array (non-mutating). */
  shuffle<T>(items: readonly T[]): T[];
  /** Returns `count` distinct integers in the inclusive range [min, max]. */
  uniqueInts(count: number, min: number, max: number): number[];
  /** Returns true with the given probability (default 0.5). */
  bool(probability?: number): boolean;
}

/**
 * Unambiguous alphanumeric alphabet (omits 0, O, 1, I) so printed seed codes
 * on A4 worksheets are easy for teachers to read and re-enter accurately.
 */
const SEED_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Normalizes a human-entered worksheet seed string.
 */
export function normalizeSeed(seed: string): string {
  const cleaned = seed.trim().toUpperCase();
  return cleaned.length > 0 ? cleaned : 'MV-4K9P';
}

/**
 * Hashes an arbitrary string into a 32-bit unsigned integer (FNV-1a + avalanche mix).
 */
export function hashSeed(seed: string): number {
  const normalized = normalizeSeed(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Murmur3 finalizer avalanche
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Mulberry32 core step generator returning floats in [0, 1).
 */
function mulberry32(initialState: number): () => number {
  let state = initialState >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a deterministic seeded PRNG from a worksheet seed string (e.g. "MV-4K9P").
 */
export function createRng(seed: string): Rng {
  const normalized = normalizeSeed(seed);
  const nextFloat = mulberry32(hashSeed(normalized));

  const int = (min: number, max: number): number => {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    if (low > high) {
      throw new RangeError(`Invalid integer range: min (${min}) > max (${max})`);
    }
    return low + Math.floor(nextFloat() * (high - low + 1));
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty array.');
    }
    return items[Math.floor(nextFloat() * items.length)];
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(nextFloat() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const uniqueInts = (count: number, min: number, max: number): number[] => {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    const span = high - low + 1;
    if (count < 0) {
      throw new RangeError(`Count must be non-negative (received ${count}).`);
    }
    if (low > high || count > span) {
      throw new RangeError(
        `Cannot sample ${count} unique integers from [${low}, ${high}].`,
      );
    }

    // For small spans, Fisher-Yates partial shuffle is exact and O(span).
    if (span <= 256) {
      const pool: number[] = [];
      for (let v = low; v <= high; v++) {
        pool.push(v);
      }
      for (let i = 0; i < count; i++) {
        const j = i + Math.floor(nextFloat() * (pool.length - i));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      return pool.slice(0, count);
    }

    // For large spans, Floyd's algorithm guarantees exact uniqueness in O(count).
    const chosen = new Set<number>();
    for (let j = high - count + 1; j <= high; j++) {
      const t = int(low, j);
      chosen.add(chosen.has(t) ? j : t);
    }
    return shuffle(Array.from(chosen));
  };

  const bool = (probability = 0.5): boolean => nextFloat() < probability;

  return {
    seed: normalized,
    next: nextFloat,
    int,
    pick,
    shuffle,
    uniqueInts,
    bool,
  };
}

/**
 * Generates a readable 6-alphanumeric worksheet seed formatted as `MV-XXXX` (e.g. `MV-4K9P`).
 */
export function generateWorksheetSeed(): string {
  const bytes = new Uint8Array(4);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += SEED_ALPHABET[bytes[i] % SEED_ALPHABET.length];
  }
  return `MV-${suffix}`;
}
