import type { CurriculumUnitId } from './curriculumUnits';
import { toArabicIndic as convertToArabicIndic } from './dhivehi';
import {
  addFractions,
  formatDecimal,
  formatFixedDecimal,
  gcd,
  lcm,
  multiplyFractions,
  simplifyFraction,
  subtractFractions,
  toMixedNumber,
} from './fractions';
import type { Rng } from './rng';
import type { DifficultyTier } from './types';

export interface PuzzlePair {
  id: string;
  prompt: string;
  answer: string;
  distractorAnswers: string[];
  outcomeCode: string;
  indicatorId: string;
}

interface RawPairCandidate {
  prompt: string;
  answer: string;
  distractorAnswers: string[];
  outcomeCode: string;
  indicatorId: string;
}

type PairFactory = (tier: DifficultyTier, rng: Rng) => RawPairCandidate;

export function toArabicIndic(n: number): string {
  return convertToArabicIndic(Math.trunc(n));
}

const ROMAN_MAP: readonly [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function toRoman(n: number): string {
  let rem = Math.max(1, Math.min(39, Math.trunc(n)));
  let out = '';
  for (const [val, sym] of ROMAN_MAP) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function fmtInt(n: number): string {
  const sign = n < 0 ? '−' : '';
  return `${sign}${Math.abs(Math.trunc(n)).toLocaleString('en-US')}`;
}

function fmtSigned(n: number): string {
  if (n === 0) return '0';
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

function fmtTime12(h24: number, min: number): string {
  const period = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${period}`;
}

function fmtTime24(h24: number, min: number): string {
  return `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/**
 * Computes a strict canonical key for an answer so mathematically equivalent
 * unitless values (e.g. `2/4`, `1/2`, `0.5`, `0.50`, `4,000` vs `4000`, `−5` vs `-5`)
 * are detected as duplicates and NEVER both placed into the same puzzle.
 */
export function canonicalAnswerKey(raw: string): string {
  const normalized = raw
    .trim()
    .replace(/\u2212/g, '-')
    .replace(/,/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();

  // Check pure mixed number: "a b/c"
  const mixedMatch = /^([+-]?)(\d+)\s+(\d+)\/(\d+)$/.exec(normalized);
  if (mixedMatch) {
    const sign = mixedMatch[1] === '-' ? -1 : 1;
    const w = Number(mixedMatch[2]);
    const n = Number(mixedMatch[3]);
    const d = Number(mixedMatch[4]);
    if (d !== 0) {
      const s = simplifyFraction(sign * (w * d + n), d);
      return `num:${s.num}/${s.den}`;
    }
  }

  // Check pure fraction: "a/b"
  const fracMatch = /^([+-]?\d+)\/(\d+)$/.exec(normalized);
  if (fracMatch) {
    const n = Number(fracMatch[1]);
    const d = Number(fracMatch[2]);
    if (d !== 0) {
      const s = simplifyFraction(n, d);
      return `num:${s.num}/${s.den}`;
    }
  }

  // Check pure decimal/integer: "-12.50" or "+5"
  const decMatch = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (decMatch) {
    const sign = decMatch[1] === '-' ? -1 : 1;
    const intPart = decMatch[2];
    const fracPart = decMatch[3] ?? '';
    const den = 10 ** fracPart.length;
    const num = sign * Number(`${intPart}${fracPart}`);
    const s = simplifyFraction(num, den);
    return `num:${s.num}/${s.den}`;
  }

  // Normalize MVR currency amounts like "mvr 12.00" vs "mvr 12"
  const mvrMatch = /^mvr\s+([+-]?\d+(?:\.\d+)?)$/.exec(normalized);
  if (mvrMatch) {
    const val = Math.round(Number(mvrMatch[1]) * 100);
    return `mvr:${val}`;
  }

  return `str:${normalized}`;
}

function dedupeDistractors(
  answer: string,
  candidates: readonly string[],
): string[] {
  const ansKey = canonicalAnswerKey(answer);
  const seen = new Set<string>([ansKey]);
  const out: string[] = [];
  for (const c of candidates) {
    const trimmed = c.trim();
    if (!trimmed) continue;
    const k = canonicalAnswerKey(trimmed);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(trimmed);
    }
  }
  return out;
}

function intDistractors(ans: number, offsets: readonly number[]): string[] {
  return dedupeDistractors(
    fmtInt(ans),
    offsets.map((d) => fmtInt(ans + d)),
  );
}

function decDistractors(ans: number, offsets: readonly number[], maxDp = 3): string[] {
  const ansStr = formatDecimal(ans, maxDp);
  return dedupeDistractors(
    ansStr,
    offsets.map((d) => formatDecimal(ans + d, maxDp)),
  );
}

function fracDistractors(
  num: number,
  den: number,
  useMixed = false,
): string[] {
  const ansStr = useMixed
    ? toMixedNumber(num, den).text
    : simplifyFraction(num, den).text;
  const candidates: string[] = [];
  const deltas = [
    [1, 0],
    [-1, 0],
    [2, 0],
    [0, 1],
    [0, 2],
    [1, 1],
  ];
  for (const [dn, dd] of deltas) {
    const n2 = Math.max(1, num + dn);
    const d2 = Math.max(2, den + dd);
    candidates.push(
      useMixed ? toMixedNumber(n2, d2).text : simplifyFraction(n2, d2).text,
    );
  }
  return dedupeDistractors(ansStr, candidates);
}

// ---------------------------------------------------------------------------
// Unit Factory Banks (24 units, covering all 100 NIE outcomes & indicators)
// ---------------------------------------------------------------------------

const UNIT_FACTORIES: Record<CurriculumUnitId, readonly PairFactory[]> = {
  // =========================================================================
  // GRADE 4 — U1: Number Concept & Numerals (NAN404, NAN405, NAN406, NAN407, NAN408)
  // =========================================================================
  'G4-U1': [
    // NAN404.b — Place value of a digit
    (tier, rng) => {
      const digits =
        tier === 'support'
          ? rng.uniqueInts(5, 1, 9)
          : rng.uniqueInts(6, 1, 9);
      const num = Number(digits.join(''));
      const posFromRight = rng.int(1, digits.length - 1);
      const digit = digits[digits.length - 1 - posFromRight];
      const val = digit * 10 ** posFromRight;
      return {
        prompt: `Value of ${digit} in ${fmtInt(num)}`,
        answer: fmtInt(val),
        distractorAnswers: dedupeDistractors(fmtInt(val), [
          fmtInt(digit * 10 ** Math.max(0, posFromRight - 1)),
          fmtInt(digit * 10 ** (posFromRight + 1)),
          fmtInt(digit),
        ]),
        outcomeCode: 'NAN404',
        indicatorId: 'NAN404.b',
      };
    },
    // NAN404.d — Expanded notation to standard form
    (tier, rng) => {
      const d1 = rng.int(1, 9);
      const d2 = rng.int(1, 9);
      const d3 = rng.int(1, 9);
      const ans =
        tier === 'support'
          ? d1 * 10000 + d2 * 100 + d3
          : d1 * 100000 + d2 * 1000 + d3 * 10;
      const prompt =
        tier === 'support'
          ? `${fmtInt(d1 * 10000)} + ${d2 * 100} + ${d3}`
          : `${fmtInt(d1 * 100000)} + ${fmtInt(d2 * 1000)} + ${d3 * 10}`;
      return {
        prompt,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [90, 900, -90, 1000]),
        outcomeCode: 'NAN404',
        indicatorId: 'NAN404.d',
      };
    },
    // NAN404.a/c — 1000 more / 10,000 more or less
    (tier, rng) => {
      const step = tier === 'support' ? 1000 : rng.pick([1000, 10000]);
      const base = rng.int(12, 85) * 1000 + rng.int(10, 950);
      const add = rng.bool();
      const ans = add ? base + step : base - step;
      return {
        prompt: `${fmtInt(step)} ${add ? 'more' : 'less'} than ${fmtInt(base)}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [
          add ? -2 * step : 2 * step,
          step / 10,
          -step / 10,
        ]),
        outcomeCode: 'NAN404',
        indicatorId: 'NAN404.c',
      };
    },
    // NAN405.b — Rounding to nearest 100, 1,000, or 10,000
    (tier, rng) => {
      const place =
        tier === 'support'
          ? 100
          : tier === 'core'
            ? rng.pick([100, 1000])
            : rng.pick([1000, 10000]);
      const raw = rng.int(12000, 580000);
      const ans = Math.round(raw / place) * place;
      const label = place === 100 ? '100' : place === 1000 ? '1,000' : '10,000';
      return {
        prompt: `Round ${fmtInt(raw)} (${label})`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [place, -place, place * 2]),
        outcomeCode: 'NAN405',
        indicatorId: 'NAN405.b',
      };
    },
    // NAN406.a/c — Arabic-Indic numerals 0–30
    (tier, rng) => {
      const n = tier === 'support' ? rng.int(2, 15) : rng.int(11, 30);
      const toArabic = rng.bool(0.35);
      if (toArabic) {
        const ans = toArabicIndic(n);
        return {
          prompt: `Arabic-Indic for ${n}`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            toArabicIndic(Math.max(1, n - 1)),
            toArabicIndic(Math.min(30, n + 1)),
            toArabicIndic(Math.max(1, n + 2)),
          ]),
          outcomeCode: 'NAN406',
          indicatorId: 'NAN406.c',
        };
      }
      return {
        prompt: `Read Arabic-Indic: ${toArabicIndic(n)}`,
        answer: String(n),
        distractorAnswers: intDistractors(n, [1, -1, 2, -2]),
        outcomeCode: 'NAN406',
        indicatorId: 'NAN406.a',
      };
    },
    // NAN407.a — Roman numerals I–XII
    (tier, rng) => {
      const n = tier === 'support' ? rng.int(1, 9) : rng.int(4, 12);
      const roman = toRoman(n);
      if (rng.bool(0.45)) {
        return {
          prompt: `Roman numeral for ${n}`,
          answer: roman,
          distractorAnswers: dedupeDistractors(roman, [
            toRoman(Math.max(1, n - 1)),
            toRoman(Math.min(12, n + 1)),
            toRoman(n === 4 ? 6 : n === 9 ? 11 : Math.min(12, n + 2)),
          ]),
          outcomeCode: 'NAN407',
          indicatorId: 'NAN407.b',
        };
      }
      return {
        prompt: `Roman numeral ${roman}`,
        answer: String(n),
        distractorAnswers: intDistractors(n, [1, -1, 2]),
        outcomeCode: 'NAN407',
        indicatorId: 'NAN407.a',
      };
    },
    // NAN408.a/b/c — Integers & number line jumps
    (tier, rng) => {
      const start = rng.int(-12, 4);
      const jump = tier === 'support' ? rng.int(2, 6) : rng.int(4, 12);
      const up = rng.bool();
      const ans = up ? start + jump : start - jump;
      const ansStr = fmtInt(ans);
      return {
        prompt: up
          ? `${jump} more than ${fmtInt(start)}`
          : `${jump} less than ${fmtInt(start)}`,
        answer: ansStr,
        distractorAnswers: intDistractors(ans, [1, -1, 2, -2]),
        outcomeCode: 'NAN408',
        indicatorId: up ? 'NAN408.a' : 'NAN408.c',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U2: Four Operations & Patterns (NAO409, NAO410, NAO411, NAO412, NAF413)
  // =========================================================================
  'G4-U2': [
    // NAO409.a — 4-digit addition & subtraction
    (tier, rng) => {
      const add = rng.bool();
      const a =
        tier === 'support'
          ? rng.int(120, 850) * 10
          : rng.int(1420, 6850);
      const b =
        tier === 'support'
          ? rng.int(110, 480) * 10
          : rng.int(650, 3290);
      const hi = Math.max(a, b);
      const lo = Math.min(a, b);
      const ans = add ? hi + lo : hi - lo;
      return {
        prompt: add ? `${fmtInt(hi)} + ${fmtInt(lo)}` : `${fmtInt(hi)} − ${fmtInt(lo)}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [10, -10, 100, -100]),
        outcomeCode: 'NAO409',
        indicatorId: 'NAO409.a',
      };
    },
    // NAO410.b — Multiply by 10, 100, 1000
    (tier, rng) => {
      const mult = tier === 'support' ? rng.pick([10, 100]) : rng.pick([10, 100, 1000]);
      const base = rng.int(14, 98);
      const ans = base * mult;
      return {
        prompt: `${base} × ${fmtInt(mult)}`,
        answer: fmtInt(ans),
        distractorAnswers: dedupeDistractors(fmtInt(ans), [
          fmtInt(base * (mult / 10)),
          fmtInt(base * mult * 10),
          fmtInt((base + 1) * mult),
        ]),
        outcomeCode: 'NAO410',
        indicatorId: 'NAO410.b',
      };
    },
    // NAO410.a/d — Multi-digit multiplication & doubling/halving
    (tier, rng) => {
      const a = tier === 'support' ? rng.int(12, 35) : tier === 'core' ? rng.int(24, 85) : rng.int(32, 96);
      const b = tier === 'support' ? rng.int(3, 7) : tier === 'core' ? rng.int(6, 12) : rng.int(12, 19);
      const ans = a * b;
      return {
        prompt: `${a} × ${b}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [a, -a, b, 10]),
        outcomeCode: 'NAO410',
        indicatorId: 'NAO410.a',
      };
    },
    // NAO411.a — Division with remainders or exact quotients
    (tier, rng) => {
      const div = rng.int(3, 9);
      const q = tier === 'support' ? rng.int(12, 38) : rng.int(25, 115);
      const rem = rng.bool(0.55) ? rng.int(1, div - 1) : 0;
      const dividend = q * div + rem;
      const ans = rem === 0 ? fmtInt(q) : `${q} r ${rem}`;
      return {
        prompt: `${fmtInt(dividend)} ÷ ${div}`,
        answer: ans,
        distractorAnswers:
          rem === 0
            ? intDistractors(q, [1, -1, 2])
            : dedupeDistractors(ans, [
                `${q} r ${(rem % (div - 1)) + 1}`,
                `${q + 1} r ${rem}`,
                `${q - 1} r ${rem}`,
              ]),
        outcomeCode: 'NAO411',
        indicatorId: 'NAO411.a',
      };
    },
    // NAO411.b — Divide by 10, 100, 1000
    (tier, rng) => {
      const div = tier === 'support' ? 10 : rng.pick([10, 100, 1000]);
      const q = rng.int(13, 94);
      const dividend = q * div;
      return {
        prompt: `${fmtInt(dividend)} ÷ ${fmtInt(div)}`,
        answer: fmtInt(q),
        distractorAnswers: dedupeDistractors(fmtInt(q), [
          fmtInt(q * 10),
          fmtInt(q + 10),
          fmtInt(Math.max(1, q - 1)),
        ]),
        outcomeCode: 'NAO411',
        indicatorId: 'NAO411.b',
      };
    },
    // NAO412.b — Rounding to estimate sums/products
    (_tier, rng) => {
      const a = rng.int(21, 89) * 10 + rng.int(1, 9);
      const b = rng.int(11, 79) * 10 + rng.int(1, 9);
      const ra = Math.round(a / 100) * 100;
      const rb = Math.round(b / 100) * 100;
      const ans = ra + rb;
      return {
        prompt: `Est. (100s): ${a} + ${b}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [100, -100, 200]),
        outcomeCode: 'NAO412',
        indicatorId: 'NAO412.b',
      };
    },
    // NAF413.b — Multiplication & division number patterns
    (tier, rng) => {
      const mul = tier === 'support' ? rng.pick([2, 3]) : rng.pick([2, 3, 4]);
      const start = rng.int(2, 7);
      const t1 = start;
      const t2 = t1 * mul;
      const t3 = t2 * mul;
      const ans = t3 * mul;
      return {
        prompt: `Next: ${t1}, ${t2}, ${t3}, ?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [mul, -mul, t3, -t2]),
        outcomeCode: 'NAF413',
        indicatorId: 'NAF413.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U3: Fractions (NAF414, NAF415, NAF416, NAF417)
  // =========================================================================
  'G4-U3': [
    // NAF414.a/b — Simplify / equivalent fraction
    (tier, rng) => {
      const bases: readonly [number, number][] = [
        [1, 2],
        [1, 3],
        [2, 3],
        [1, 4],
        [3, 4],
        [1, 5],
        [2, 5],
        [3, 5],
        [4, 5],
        [1, 6],
        [5, 6],
        [3, 8],
        [5, 8],
        [7, 8],
      ];
      const [n, d] = rng.pick(bases);
      const k = tier === 'support' ? rng.int(2, 3) : rng.int(2, 5);
      const ans = `${n}/${d}`;
      return {
        prompt: `Simplify ${n * k}/${d * k}`,
        answer: ans,
        distractorAnswers: fracDistractors(n, d),
        outcomeCode: 'NAF414',
        indicatorId: 'NAF414.b',
      };
    },
    // NAF414.c — Missing numerator in equivalent fraction
    (tier, rng) => {
      const d = rng.pick([2, 3, 4, 5, 6]);
      const n = rng.int(1, d - 1);
      const k = tier === 'support' ? rng.int(2, 4) : rng.int(3, 6);
      const targetDen = d * k;
      const ans = n * k;
      return {
        prompt: `${n}/${d} = ?/${targetDen}`,
        answer: String(ans),
        distractorAnswers: intDistractors(ans, [1, -1, k, 2]),
        outcomeCode: 'NAF414',
        indicatorId: 'NAF414.c',
      };
    },
    // NAF415.a — Compare unit & like fractions
    (tier, rng) => {
      if (rng.bool()) {
        const [d1, d2] = rng.uniqueInts(2, 2, tier === 'support' ? 8 : 12);
        const largerDen = Math.min(d1, d2);
        const smallerDen = Math.max(d1, d2);
        const askLarger = rng.bool();
        const ans = askLarger ? `1/${largerDen}` : `1/${smallerDen}`;
        return {
          prompt: `${askLarger ? 'Larger' : 'Smaller'}: 1/${d1} or 1/${d2}`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            askLarger ? `1/${smallerDen}` : `1/${largerDen}`,
            `2/${largerDen + smallerDen}`,
          ]),
          outcomeCode: 'NAF415',
          indicatorId: 'NAF415.a',
        };
      }
      const d = rng.pick([5, 6, 7, 8, 9, 10, 12]);
      const [n1, n2] = rng.uniqueInts(2, 1, d - 1);
      const ans = simplifyFraction(Math.max(n1, n2), d).text;
      return {
        prompt: `Larger: ${n1}/${d} or ${n2}/${d}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          simplifyFraction(Math.min(n1, n2), d).text,
          `${Math.min(n1, n2)}/${d}`,
          `1/${d}`,
        ]),
        outcomeCode: 'NAF415',
        indicatorId: 'NAF415.b',
      };
    },
    // NAF416.b — Add & subtract like fractions & mixed numbers
    (tier, rng) => {
      const d = rng.pick([4, 5, 6, 8, 9, 10, 12]);
      const add = rng.bool();
      if (tier === 'challenge' && rng.bool()) {
        const w1 = rng.int(1, 3);
        const n1 = rng.int(1, d - 1);
        const n2 = rng.int(1, d - 1);
        const res = add
          ? addFractions({ num: w1 * d + n1, den: d }, { num: n2, den: d })
          : subtractFractions({ num: w1 * d + n1, den: d }, { num: n2, den: d });
        return {
          prompt: `${w1} ${n1}/${d} ${add ? '+' : '−'} ${n2}/${d}`,
          answer: res.mixedText,
          distractorAnswers: fracDistractors(res.num, res.den, true),
          outcomeCode: 'NAF416',
          indicatorId: 'NAF416.a',
        };
      }
      const a = rng.int(2, d - 1);
      const b = add ? rng.int(1, d - 1) : rng.int(1, a - 1);
      const res = add
        ? addFractions({ num: a, den: d }, { num: b, den: d })
        : subtractFractions({ num: a, den: d }, { num: b, den: d });
      return {
        prompt: `${a}/${d} ${add ? '+' : '−'} ${b}/${d}`,
        answer: res.mixedText,
        distractorAnswers: fracDistractors(res.num, res.den, true),
        outcomeCode: 'NAF416',
        indicatorId: 'NAF416.b',
      };
    },
    // NAF417.a/b — Fraction of a quantity
    (tier, rng) => {
      const d = tier === 'support' ? rng.pick([2, 3, 4, 5]) : rng.pick([3, 4, 5, 6, 8, 10]);
      const n = tier === 'support' ? 1 : rng.int(1, d - 1);
      const unitVal = rng.int(3, tier === 'challenge' ? 16 : 11);
      const total = d * unitVal;
      const ans = n * unitVal;
      return {
        prompt: `${n}/${d} of ${total}`,
        answer: String(ans),
        distractorAnswers: intDistractors(ans, [unitVal, -unitVal, d, 2]),
        outcomeCode: 'NAF417',
        indicatorId: 'NAF417.a',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U4: Decimals & MVR Money (NAF418, NAF419, NAF420, NAF421)
  // =========================================================================
  'G4-U4': [
    // NAF418.a/c — Fraction to decimal (tenths & hundredths)
    (tier, rng) => {
      const den = tier === 'support' ? 10 : rng.pick([10, 100]);
      const num = den === 10 ? rng.int(1, 9) : rng.int(3, 97);
      const val = num / den;
      const ans = formatDecimal(val, 2);
      return {
        prompt: `${num}/${den} as decimal`,
        answer: ans,
        distractorAnswers: decDistractors(val, [0.1, -0.05, 0.01, 0.2], 2),
        outcomeCode: 'NAF418',
        indicatorId: 'NAF418.c',
      };
    },
    // NAF418.b — Partitioning 2 d.p. decimals
    (tier, rng) => {
      const ones = rng.int(1, 9);
      const tenths = rng.int(0, 9);
      const hundredths = tier === 'support' ? 0 : rng.int(1, 9);
      const val = ones + tenths / 10 + hundredths / 100;
      const ans = formatDecimal(val, 2);
      const prompt =
        hundredths === 0
          ? `${ones} + 0.${tenths}`
          : `${ones} + 0.${tenths} + 0.0${hundredths}`;
      return {
        prompt,
        answer: ans,
        distractorAnswers: decDistractors(val, [0.09, -0.09, 0.1, 0.01], 2),
        outcomeCode: 'NAF418',
        indicatorId: 'NAF418.b',
      };
    },
    // NAF419.a — Comparing decimals (2 d.p.)
    (tier, rng) => {
      const whole = rng.int(0, 8);
      const [a, b] = rng.uniqueInts(2, 5, 95);
      const v1 = whole + a / 100;
      const v2 = whole + b / 100;
      const askLarger = tier !== 'support' ? rng.bool() : true;
      const best = askLarger ? Math.max(v1, v2) : Math.min(v1, v2);
      const other = askLarger ? Math.min(v1, v2) : Math.max(v1, v2);
      const ans = formatDecimal(best, 2);
      return {
        prompt: `${askLarger ? 'Greater' : 'Smaller'}: ${formatDecimal(v1, 2)} or ${formatDecimal(v2, 2)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatDecimal(other, 2),
          formatDecimal(best + 0.1, 2),
        ]),
        outcomeCode: 'NAF419',
        indicatorId: 'NAF419.a',
      };
    },
    // NAF420.a — Decimal number bonds to 1
    (tier, rng) => {
      const part =
        tier === 'support'
          ? rng.int(1, 9) * 10
          : rng.int(11, 89);
      const missing = 100 - part;
      const ans = formatDecimal(missing / 100, 2);
      return {
        prompt: `${formatDecimal(part / 100, 2)} + ? = 1`,
        answer: ans,
        distractorAnswers: decDistractors(missing / 100, [0.1, -0.1, 0.05, 0.01], 2),
        outcomeCode: 'NAF420',
        indicatorId: 'NAF420.a',
      };
    },
    // NAF421.a/d — MVR money totals, change & laari conversions
    (tier, rng) => {
      if (rng.bool(0.35)) {
        const laari = rng.int(12, 95) * (tier === 'support' ? 10 : 5);
        const mvr = laari / 100;
        const ans = `MVR ${formatFixedDecimal(mvr, 2)}`;
        return {
          prompt: `${laari} laari in MVR`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `MVR ${formatFixedDecimal(mvr * 10, 2)}`,
            `MVR ${formatFixedDecimal(mvr + 0.5, 2)}`,
            `MVR ${formatFixedDecimal(Math.max(0.05, mvr - 0.5), 2)}`,
          ]),
          outcomeCode: 'NAF421',
          indicatorId: 'NAF421.a',
        };
      }
      const note = rng.pick([20, 50, 100]);
      const costCents =
        tier === 'support'
          ? rng.int(3, note - 2) * 100 + rng.pick([0, 50])
          : rng.int(4, note - 3) * 100 + rng.pick([25, 50, 75]);
      const change = (note * 100 - costCents) / 100;
      const ans = `MVR ${formatFixedDecimal(change, 2)}`;
      return {
        prompt: `MVR ${note} − MVR ${formatFixedDecimal(costCents / 100, 2)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${formatFixedDecimal(change + 1, 2)}`,
          `MVR ${formatFixedDecimal(Math.max(0.25, change - 1), 2)}`,
          `MVR ${formatFixedDecimal(change + 0.5, 2)}`,
        ]),
        outcomeCode: 'NAF421',
        indicatorId: 'NAF421.d',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U5: Measurement & Time (MGM422, MGM423, MGM424, MGT425, MGT426, MGM427)
  // =========================================================================
  'G4-U5': [
    // MGM422.a/b — Metric unit conversions with decimals
    (tier, rng) => {
      const kind = rng.pick(['cm-m', 'km-m', 'kg-g', 'l-ml'] as const);
      if (kind === 'cm-m') {
        const cm = tier === 'support' ? rng.int(12, 48) * 10 : rng.int(115, 685);
        const m = cm / 100;
        const ans = `${formatDecimal(m, 2)} m`;
        return {
          prompt: `${cm} cm = ? m`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${formatDecimal(m * 10, 2)} m`,
            `${formatDecimal(m + 0.1, 2)} m`,
            `${formatDecimal(Math.max(0.1, m - 0.1), 2)} m`,
          ]),
          outcomeCode: 'MGM422',
          indicatorId: 'MGM422.a',
        };
      }
      if (kind === 'km-m') {
        const kmTenths = rng.int(12, 85);
        const meters = kmTenths * 100;
        const ans = `${fmtInt(meters)} m`;
        return {
          prompt: `${formatDecimal(kmTenths / 10, 1)} km = ? m`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${fmtInt(meters / 10)} m`,
            `${fmtInt(meters + 100)} m`,
            `${fmtInt(meters - 100)} m`,
          ]),
          outcomeCode: 'MGM422',
          indicatorId: 'MGM422.b',
        };
      }
      if (kind === 'kg-g') {
        const q = rng.int(11, 75);
        const g = q * 100;
        const ans = `${formatDecimal(q / 10, 1)} kg`;
        return {
          prompt: `${fmtInt(g)} g = ? kg`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${formatDecimal(q / 100, 2)} kg`,
            `${formatDecimal((q + 1) / 10, 1)} kg`,
          ]),
          outcomeCode: 'MGM422',
          indicatorId: 'MGM422.c',
        };
      }
      const lQuarter = rng.int(5, 25);
      const ml = lQuarter * 250;
      const ans = `${fmtInt(ml)} mL`;
      return {
        prompt: `${formatDecimal(lQuarter * 0.25, 2)} L = ? mL`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${fmtInt(ml + 250)} mL`,
          `${fmtInt(Math.max(250, ml - 250))} mL`,
        ]),
        outcomeCode: 'MGM422',
        indicatorId: 'MGM422.d',
      };
    },
    // MGM423.e/f — Area of rectangles & squares
    (tier, rng) => {
      const l = tier === 'support' ? rng.int(3, 9) : rng.int(5, 15);
      const w = tier === 'support' ? rng.int(2, 7) : rng.int(4, 12);
      const area = l * w;
      const ans = `${area} cm²`;
      return {
        prompt: `Area: ${l} cm × ${w} cm`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${2 * (l + w)} cm²`,
          `${area + l} cm²`,
          `${Math.max(2, area - w)} cm²`,
        ]),
        outcomeCode: 'MGM423',
        indicatorId: 'MGM423.e',
      };
    },
    // MGM424.a/b — Perimeter of rectangles & regular polygons
    (tier, rng) => {
      const l = rng.int(4, tier === 'support' ? 12 : 22);
      const w = rng.int(3, tier === 'support' ? 9 : 16);
      const p = 2 * (l + w);
      const ans = `${p} cm`;
      return {
        prompt: `Perimeter: ${l}×${w} cm rect`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${l + w} cm`,
          `${l * w} cm`,
          `${p + 2} cm`,
        ]),
        outcomeCode: 'MGM424',
        indicatorId: 'MGM424.a',
      };
    },
    // MGT425.a — 12-hour to 24-hour time conversion
    (tier, rng) => {
      const h24 = rng.int(13, 23);
      const min = tier === 'support' ? rng.pick([0, 15, 30, 45]) : rng.int(1, 11) * 5;
      const to24 = rng.bool();
      if (to24) {
        const ans = fmtTime24(h24, min);
        return {
          prompt: `24-hr: ${fmtTime12(h24, min)}`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            fmtTime24(h24 - 1, min),
            fmtTime24(Math.min(23, h24 + 1), min),
            fmtTime24(h24 - 12, min),
          ]),
          outcomeCode: 'MGT425',
          indicatorId: 'MGT425.a',
        };
      }
      const ans = fmtTime12(h24, min);
      return {
        prompt: `12-hr: ${fmtTime24(h24, min)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          fmtTime12(h24 - 1, min),
          fmtTime12(h24 === 23 ? 22 : h24 + 1, min),
        ]),
        outcomeCode: 'MGT425',
        indicatorId: 'MGT425.b',
      };
    },
    // MGT426.a — Time unit conversions (h, min, s)
    (tier, rng) => {
      if (rng.bool()) {
        const h = rng.int(1, 5);
        const extraMin = tier === 'support' ? 0 : rng.pick([10, 15, 20, 30, 45]);
        const ans = h * 60 + extraMin;
        return {
          prompt: extraMin === 0 ? `${h} h = ? min` : `${h} h ${extraMin} min = ? min`,
          answer: `${ans} min`,
          distractorAnswers: dedupeDistractors(`${ans} min`, [
            `${ans + 10} min`,
            `${h * 100 + extraMin} min`,
            `${Math.max(10, ans - 15)} min`,
          ]),
          outcomeCode: 'MGT426',
          indicatorId: 'MGT426.a',
        };
      }
      const m = rng.int(2, 7);
      const extraS = tier === 'support' ? 0 : rng.pick([15, 20, 30, 45]);
      const ans = m * 60 + extraS;
      return {
        prompt: extraS === 0 ? `${m} min = ? s` : `${m} min ${extraS} s = ? s`,
        answer: `${ans} s`,
        distractorAnswers: dedupeDistractors(`${ans} s`, [
          `${ans + 60} s`,
          `${m * 100 + extraS} s`,
        ]),
        outcomeCode: 'MGT426',
        indicatorId: 'MGT426.b',
      };
    },
    // MGM427.b — Grid area / composite estimation
    (tier, rng) => {
      const full = rng.int(8, tier === 'support' ? 20 : 38);
      const halves = rng.int(1, 5) * 2;
      const area = full + halves / 2;
      const ans = `${area} sq u`;
      return {
        prompt: `${full} full + ${halves} half sq`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${full + halves} sq u`,
          `${area + 1} sq u`,
          `${Math.max(1, area - 1)} sq u`,
        ]),
        outcomeCode: 'MGM427',
        indicatorId: 'MGM427.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U6: Shapes, Angles & Maps (MGS428, MGS429, MGP430, MGP431)
  // =========================================================================
  'G4-U6': [
    // MGS428.a/b — Quadrilateral facts & properties
    (_tier, rng) => {
      const items: readonly [string, string, string[]][] = [
        ['4 equal sides, 4 right ∠', 'Square', ['Rhombus', 'Rectangle']],
        ['4 equal sides, 0 right ∠', 'Rhombus', ['Square', 'Kite']],
        ['1 pair of parallel sides', 'Trapezium', ['Parallelogram', 'Rhombus']],
        ['2 pairs adj. equal sides', 'Kite', ['Trapezium', 'Square']],
        ['Opp. sides =, 4 right ∠', 'Rectangle', ['Rhombus', 'Trapezium']],
        ['Opp. sides ∥, 0 right ∠', 'Parallelogram', ['Rectangle', 'Kite']],
        ['Sum of sides: 5-sided', 'Pentagon', ['Hexagon', 'Octagon']],
        ['6-sided polygon name', 'Hexagon', ['Pentagon', 'Heptagon']],
        ['8-sided polygon name', 'Octagon', ['Hexagon', 'Nonagon']],
      ];
      const [prompt, answer, distractors] = rng.pick(items);
      return {
        prompt,
        answer,
        distractorAnswers: distractors,
        outcomeCode: 'MGS428',
        indicatorId: 'MGS428.b',
      };
    },
    // MGS429.b — Symmetry lines & perimeter of symmetric shapes
    (_tier, rng) => {
      const facts: readonly [string, string, string[]][] = [
        ['Square symmetry lines', '4 lines', ['2 lines', '8 lines']],
        ['Rectangle (non-sq) sym.', '2 lines', ['4 lines', '1 line']],
        ['Equilateral △ sym. lines', '3 lines', ['1 line', '6 lines']],
        ['Isosceles △ sym. lines', '1 line', ['2 lines', '3 lines']],
        ['Scalene △ sym. lines', '0 lines', ['1 line', '3 lines']],
        ['Regular pentagon sym.', '5 lines', ['4 lines', '10 lines']],
        ['Regular hexagon sym.', '6 lines', ['3 lines', '12 lines']],
      ];
      const [prompt, answer, distractors] = rng.pick(facts);
      return {
        prompt,
        answer,
        distractorAnswers: distractors,
        outcomeCode: 'MGS429',
        indicatorId: 'MGS429.b',
      };
    },
    // MGP430.a/d — Angles up to 180°, right-angle & straight-line complements, turns
    (tier, rng) => {
      if (rng.bool(0.35)) {
        const turns: readonly [string, string, string[]][] = [
          ['1/4 turn in degrees', '90°', ['45°', '180°']],
          ['1/2 turn in degrees', '180°', ['90°', '270°']],
          ['3/4 turn in degrees', '270°', ['180°', '360°']],
          ['1 full turn in degrees', '360°', ['180°', '270°']],
          ['1/8 turn in degrees', '45°', ['90°', '30°']],
          ['3/8 turn in degrees', '135°', ['120°', '150°']],
        ];
        const [prompt, answer, distractors] = rng.pick(turns);
        return {
          prompt,
          answer,
          distractorAnswers: distractors,
          outcomeCode: 'MGP430',
          indicatorId: 'MGP430.d',
        };
      }
      const total = rng.bool() ? 90 : 180;
      const given =
        tier === 'support'
          ? rng.int(2, total / 10 - 2) * 10
          : rng.int(15, total - 15);
      const ans = total - given;
      return {
        prompt: `${total}° − ${given}° = ?`,
        answer: `${ans}°`,
        distractorAnswers: dedupeDistractors(`${ans}°`, [
          `${ans + 10}°`,
          `${Math.max(5, ans - 10)}°`,
          `${Math.abs(total - given - 15)}°`,
        ]),
        outcomeCode: 'MGP430',
        indicatorId: 'MGP430.a',
      };
    },
    // MGP431.a/c — 8-point compass turns
    (_tier, rng) => {
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
      const startIdx = rng.int(0, 7);
      const stepDeg = rng.pick([45, 90, 135, 180]);
      const cw = rng.bool();
      const steps = stepDeg / 45;
      const endIdx = (startIdx + (cw ? steps : -steps) + 8) % 8;
      const ans = dirs[endIdx];
      return {
        prompt: `${dirs[startIdx]} turn ${stepDeg}° ${cw ? 'CW' : 'ACW'}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          dirs[(endIdx + 1) % 8],
          dirs[(endIdx + 7) % 8],
          dirs[(endIdx + 4) % 8],
        ]),
        outcomeCode: 'MGP431',
        indicatorId: 'MGP431.a',
      };
    },
    // MGP431.d — Grid map movement
    (_tier, rng) => {
      const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
      const c = rng.int(1, 4);
      const r = rng.int(2, 5);
      const dc = rng.pick([-1, 1, 2]);
      const dr = rng.pick([-1, 0, 1]);
      const nc = Math.max(0, Math.min(cols.length - 1, c + dc));
      const nr = Math.max(1, Math.min(7, r + dr));
      const horiz = dc > 0 ? `${dc}E` : `${Math.abs(dc)}W`;
      const vert = dr === 0 ? '' : dr > 0 ? `, ${dr}N` : `, ${Math.abs(dr)}S`;
      const ans = `(${cols[nc]}, ${nr})`;
      return {
        prompt: `(${cols[c]},${r}) move ${horiz}${vert}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `(${cols[Math.max(0, Math.min(6, c - dc))]}, ${nr})`,
          `(${cols[nc]}, ${Math.max(1, nr + 1)})`,
          `(${cols[c]}, ${nr})`,
        ]),
        outcomeCode: 'MGP431',
        indicatorId: 'MGP431.d',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U7: Data Handling (CDH432, CDH433)
  // =========================================================================
  'G4-U7': [
    // CDH432.b — Bar chart scale reading
    (tier, rng) => {
      const scale = tier === 'support' ? rng.pick([2, 5, 10]) : rng.pick([4, 5, 6, 8, 10, 12]);
      const units = rng.int(3, 14);
      const ans = scale * units;
      return {
        prompt: `Bar ${units} u (1 u = ${scale})`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [scale, -scale, units]),
        outcomeCode: 'CDH432',
        indicatorId: 'CDH432.b',
      };
    },
    // CDH432.a/b — Survey totals across bars
    (tier, rng) => {
      const a = rng.int(8, tier === 'support' ? 22 : 45);
      const b = rng.int(9, tier === 'support' ? 24 : 48);
      const c = rng.int(6, tier === 'support' ? 18 : 35);
      const ans = a + b + c;
      return {
        prompt: `Bars: ${a}, ${b}, ${c}. Total?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [2, -2, 10, -5]),
        outcomeCode: 'CDH432',
        indicatorId: 'CDH432.a',
      };
    },
    // CDH432.b — Bar difference (how many more?)
    (tier, rng) => {
      const hi = rng.int(28, tier === 'support' ? 65 : 140);
      const lo = rng.int(11, hi - 7);
      const ans = hi - lo;
      return {
        prompt: `Bar diff: ${hi} vs ${lo}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [2, -2, 10, -1]),
        outcomeCode: 'CDH432',
        indicatorId: 'CDH432.c',
      };
    },
    // CDH433.b — Line graph rise / fall / range (Maldives °C & rainfall)
    (tier, rng) => {
      if (tier === 'challenge' || rng.bool(0.5)) {
        const t1 = rng.int(265, 315);
        const rise = rng.int(12, 68);
        const t2 = t1 + rise;
        const ans = `${formatDecimal(rise / 10, 1)}°C`;
        return {
          prompt: `Rise: ${formatDecimal(t1 / 10, 1)}°C to ${formatDecimal(t2 / 10, 1)}°C`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${formatDecimal((rise + 10) / 10, 1)}°C`,
            `${formatDecimal((rise + 2) / 10, 1)}°C`,
            `${formatDecimal(Math.max(1, rise - 2) / 10, 1)}°C`,
          ]),
          outcomeCode: 'CDH433',
          indicatorId: 'CDH433.b',
        };
      }
      const lo = rng.int(12, 35);
      const range = rng.int(8, 34);
      const hi = lo + range;
      return {
        prompt: `Range: min ${lo}, max ${hi}`,
        answer: fmtInt(range),
        distractorAnswers: intDistractors(range, [2, -2, 5]),
        outcomeCode: 'CDH433',
        indicatorId: 'CDH433.a',
      };
    },
    // CDH433.c — Midpoint / halfway reading on line graph scale
    (_tier, rng) => {
      const step = rng.pick([4, 6, 8, 10, 12, 20]);
      const base = rng.int(1, 9) * step;
      const ans = base + step / 2;
      return {
        prompt: `Halfway: ${base} and ${base + step}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [1, -1, 2, step / 2]),
        outcomeCode: 'CDH433',
        indicatorId: 'CDH433.c',
      };
    },
  ],

  // =========================================================================
  // GRADE 4 — U8: Mathematical Thinking (MPS401, MPS402, MPS403)
  // =========================================================================
  'G4-U8': [
    // MPS401.b — Balance equation reasoning
    (tier, rng) => {
      const a = rng.int(14, tier === 'support' ? 40 : 85);
      const b = rng.int(11, tier === 'support' ? 35 : 75);
      const c = rng.int(9, a + b - 6);
      const ans = a + b - c;
      return {
        prompt: `${a} + ${b} = ? + ${c}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [2, -2, 10, -1]),
        outcomeCode: 'MPS401',
        indicatorId: 'MPS401.b',
      };
    },
    // MPS402.a — Working backwards ("I think of a number...")
    (tier, rng) => {
      const x = rng.int(3, tier === 'support' ? 12 : 24);
      const m = rng.int(2, tier === 'support' ? 5 : 8);
      const k = rng.int(3, 18);
      const result = x * m + k;
      return {
        prompt: `? × ${m} + ${k} = ${result}`,
        answer: fmtInt(x),
        distractorAnswers: intDistractors(x, [1, -1, 2, 3]),
        outcomeCode: 'MPS402',
        indicatorId: 'MPS402.a',
      };
    },
    // MPS402.c — Multi-step mental check
    (tier, rng) => {
      const groups = rng.int(3, 9);
      const each = rng.int(4, tier === 'support' ? 9 : 15);
      const extra = rng.int(3, 19);
      const ans = groups * each + extra;
      return {
        prompt: `${groups} packs of ${each} + ${extra}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [each, -each, 2, -2]),
        outcomeCode: 'MPS402',
        indicatorId: 'MPS402.c',
      };
    },
    // MPS403.a — Non-routine pattern rule (growing difference / double+1)
    (tier, rng) => {
      const start = rng.int(2, 9);
      const step = rng.int(2, tier === 'support' ? 5 : 9);
      const t1 = start;
      const t2 = t1 + step;
      const t3 = t2 + step + 1;
      const t4 = t3 + step + 2;
      const ans = t4 + step + 3;
      return {
        prompt: `Next: ${t1}, ${t2}, ${t3}, ${t4}, ?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [1, -1, 2, -2]),
        outcomeCode: 'MPS403',
        indicatorId: 'MPS403.a',
      };
    },
    // MPS403.b — Halving & doubling puzzle
    (_tier, rng) => {
      const half = rng.int(7, 48);
      const add = rng.int(5, 25);
      const ans = half + add;
      return {
        prompt: `Half of ${half * 2}, plus ${add}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [half, -2, 2, 10]),
        outcomeCode: 'MPS403',
        indicatorId: 'MPS403.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U1: Large Numbers & Properties (NAN504–NAN511)
  // =========================================================================
  'G5-U1': [
    // NAN504.b — 7- & 8-digit place value
    (tier, rng) => {
      const digits = rng.uniqueInts(tier === 'support' ? 7 : 8, 1, 9);
      const num = Number(digits.join(''));
      const posFromRight = rng.int(3, digits.length - 1);
      const digit = digits[digits.length - 1 - posFromRight];
      const val = digit * 10 ** posFromRight;
      return {
        prompt: `Value of ${digit} in ${fmtInt(num)}`,
        answer: fmtInt(val),
        distractorAnswers: dedupeDistractors(fmtInt(val), [
          fmtInt(digit * 10 ** (posFromRight - 1)),
          fmtInt(digit * 10 ** (posFromRight + 1)),
        ]),
        outcomeCode: 'NAN504',
        indicatorId: 'NAN504.b',
      };
    },
    // NAN505.b — Rounding to 100,000 or 1,000,000
    (tier, rng) => {
      const place = tier === 'support' ? 100000 : rng.pick([100000, 1000000]);
      const raw = rng.int(1200000, 19800000);
      const ans = Math.round(raw / place) * place;
      const lbl = place === 100000 ? '100k' : '1M';
      return {
        prompt: `Round ${fmtInt(raw)} (${lbl})`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [place, -place, place * 2]),
        outcomeCode: 'NAN505',
        indicatorId: 'NAN505.b',
      };
    },
    // NAN506.a — Arabic-Indic numerals 30–99
    (_tier, rng) => {
      const n = rng.int(31, 98);
      return {
        prompt: `Arabic-Indic: ${toArabicIndic(n)}`,
        answer: String(n),
        distractorAnswers: intDistractors(n, [1, -1, 10, -10]),
        outcomeCode: 'NAN506',
        indicatorId: 'NAN506.a',
      };
    },
    // NAN507.a — Roman numerals up to XXX (13–30)
    (_tier, rng) => {
      const n = rng.int(13, 30);
      const rom = toRoman(n);
      if (rng.bool(0.4)) {
        return {
          prompt: `Roman for ${n}`,
          answer: rom,
          distractorAnswers: dedupeDistractors(rom, [
            toRoman(Math.max(1, n - 1)),
            toRoman(Math.min(30, n + 1)),
            toRoman(Math.max(1, n - 2)),
          ]),
          outcomeCode: 'NAN507',
          indicatorId: 'NAN507.b',
        };
      }
      return {
        prompt: `Roman ${rom}`,
        answer: String(n),
        distractorAnswers: intDistractors(n, [1, -1, 2, 5]),
        outcomeCode: 'NAN507',
        indicatorId: 'NAN507.a',
      };
    },
    // NAN508.a — Square numbers
    (tier, rng) => {
      const n = tier === 'support' ? rng.int(2, 10) : rng.int(4, 15);
      const sq = n * n;
      return {
        prompt: `${n}²`,
        answer: String(sq),
        distractorAnswers: intDistractors(sq, [n, -n, 2 * n, 1]),
        outcomeCode: 'NAN508',
        indicatorId: 'NAN508.a',
      };
    },
    // NAN509.a — Triangular numbers
    (tier, rng) => {
      const n = tier === 'support' ? rng.int(3, 8) : rng.int(4, 12);
      const tri = (n * (n + 1)) / 2;
      return {
        prompt: `${n}th triangular no.`,
        answer: String(tri),
        distractorAnswers: intDistractors(tri, [n, -n, 1, -1]),
        outcomeCode: 'NAN509',
        indicatorId: 'NAN509.a',
      };
    },
    // NAN510.b — Prime numbers
    (_tier, rng) => {
      const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61];
      const idx = rng.int(3, primes.length - 1);
      const prev = primes[idx - 1];
      const ans = primes[idx];
      return {
        prompt: `Next prime after ${prev}`,
        answer: String(ans),
        distractorAnswers: intDistractors(ans, [2, -2, 4, 1]),
        outcomeCode: 'NAN510',
        indicatorId: 'NAN510.b',
      };
    },
    // NAN511.b — HCF & LCM
    (tier, rng) => {
      const askHcf = rng.bool();
      if (askHcf) {
        const g = rng.int(2, tier === 'support' ? 8 : 14);
        const [m1, m2] = rng.pick([
          [2, 3],
          [3, 4],
          [2, 5],
          [3, 5],
          [4, 5],
        ]);
        const a = g * m1;
        const b = g * m2;
        return {
          prompt: `HCF(${a}, ${b})`,
          answer: String(gcd(a, b)),
          distractorAnswers: intDistractors(g, [1, -1, g, 2]),
          outcomeCode: 'NAN511',
          indicatorId: 'NAN511.b',
        };
      }
      const pairs: readonly [number, number][] = [
        [4, 6],
        [6, 8],
        [4, 10],
        [6, 9],
        [8, 12],
        [5, 6],
        [6, 10],
        [9, 12],
        [4, 14],
        [10, 15],
        [8, 10],
        [12, 15],
        [7, 10],
        [6, 14],
      ];
      const [a, b] = rng.pick(pairs);
      const ans = lcm(a, b);
      return {
        prompt: `LCM(${a}, ${b})`,
        answer: String(ans),
        distractorAnswers: intDistractors(ans, [a, -b, 2, a * b - ans || 6]),
        outcomeCode: 'NAN511',
        indicatorId: 'NAN511.a',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U2: Operations, BODMAS & Integers (NAO512–NAO516)
  // =========================================================================
  'G5-U2': [
    // NAO512.a — Multi-digit × 2-digit
    (tier, rng) => {
      const a = tier === 'support' ? rng.int(12, 45) * 10 : rng.int(124, 485);
      const b = tier === 'support' ? rng.int(11, 15) : rng.int(12, 28);
      const ans = a * b;
      return {
        prompt: `${fmtInt(a)} × ${b}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [a, -a, 100, -100]),
        outcomeCode: 'NAO512',
        indicatorId: 'NAO512.a',
      };
    },
    // NAO513.a — 3-digit ÷ 2-digit exact
    (tier, rng) => {
      const div = rng.int(11, tier === 'support' ? 15 : 24);
      const q = rng.int(12, tier === 'support' ? 32 : 46);
      const dividend = div * q;
      return {
        prompt: `${fmtInt(dividend)} ÷ ${div}`,
        answer: String(q),
        distractorAnswers: intDistractors(q, [1, -1, 2, -2]),
        outcomeCode: 'NAO513',
        indicatorId: 'NAO513.a',
      };
    },
    // NAO514.a/b — Brackets & BODMAS
    (tier, rng) => {
      const a = rng.int(3, 12);
      const b = rng.int(2, 9);
      const c = rng.int(2, 7);
      const d = rng.int(1, 9);
      if (tier === 'challenge') {
        const ans = (a + b) * c - d;
        return {
          prompt: `[(${a} + ${b}) × ${c}] − ${d}`,
          answer: String(ans),
          distractorAnswers: intDistractors(ans, [a, d, 2 * d, -c]),
          outcomeCode: 'NAO514',
          indicatorId: 'NAO514.a',
        };
      }
      const useBracket = rng.bool();
      const ans = useBracket ? (a + b) * c : a + b * c;
      return {
        prompt: useBracket ? `(${a} + ${b}) × ${c}` : `${a} + ${b} × ${c}`,
        answer: String(ans),
        distractorAnswers: dedupeDistractors(String(ans), [
          String(useBracket ? a + b * c : (a + b) * c),
          String(ans + c),
          String(Math.max(1, ans - b)),
        ]),
        outcomeCode: 'NAO514',
        indicatorId: 'NAO514.b',
      };
    },
    // NAO515.a/b — Adding & subtracting integers
    (tier, rng) => {
      const lim = tier === 'support' ? 9 : 18;
      const a = rng.int(-lim, lim);
      const b = rng.int(-lim, lim) || 3;
      const add = rng.bool();
      const ans = add ? a + b : a - b;
      const prompt = `(${fmtSigned(a)}) ${add ? '+' : '−'} (${fmtSigned(b)})`;
      return {
        prompt,
        answer: fmtSigned(ans),
        distractorAnswers: dedupeDistractors(fmtSigned(ans), [
          fmtSigned(add ? a - b : a + b),
          fmtSigned(-ans),
          fmtSigned(ans + 2),
          fmtSigned(ans - 2),
        ]),
        outcomeCode: 'NAO515',
        indicatorId: 'NAO515.a',
      };
    },
    // NAO516.b — Best buy / unit cost in MVR
    (tier, rng) => {
      const qty = rng.pick([3, 4, 5, 6, 8]);
      const unit = rng.int(4, tier === 'support' ? 15 : 28);
      const total = qty * unit;
      const ans = `MVR ${unit}`;
      return {
        prompt: `MVR ${total} for ${qty}: 1 costs?`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${unit + 2}`,
          `MVR ${Math.max(1, unit - 2)}`,
          `MVR ${unit + 4}`,
        ]),
        outcomeCode: 'NAO516',
        indicatorId: 'NAO516.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U3: Fractions Mastery (NAF517, NAF518, NAF519, NAF520)
  // =========================================================================
  'G5-U3': [
    // NAF517.c — Improper to mixed / mixed to improper
    (tier, rng) => {
      const d = rng.pick([3, 4, 5, 6, 7, 8]);
      const w = rng.int(1, tier === 'support' ? 3 : 5);
      const r = rng.int(1, d - 1);
      const imp = w * d + r;
      if (rng.bool()) {
        const ans = toMixedNumber(imp, d).text;
        return {
          prompt: `Mixed: ${imp}/${d}`,
          answer: ans,
          distractorAnswers: fracDistractors(imp, d, true),
          outcomeCode: 'NAF517',
          indicatorId: 'NAF517.c',
        };
      }
      const ans = `${imp}/${d}`;
      return {
        prompt: `Improper: ${w} ${r}/${d}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${imp + 1}/${d}`,
          `${Math.max(d + 1, imp - 1)}/${d}`,
          `${w + r}/${d}`,
        ]),
        outcomeCode: 'NAF517',
        indicatorId: 'NAF517.a',
      };
    },
    // NAF518.c — Compare unlike fractions
    (_tier, rng) => {
      const pool: readonly [number, number][] = [
        [1, 3],
        [2, 3],
        [3, 4],
        [2, 5],
        [3, 5],
        [4, 5],
        [5, 6],
        [3, 8],
        [5, 8],
        [7, 8],
        [7, 10],
        [5, 12],
        [7, 12],
      ];
      const [i, j] = rng.uniqueInts(2, 0, pool.length - 1);
      const [n1, d1] = pool[i];
      const [n2, d2] = pool[j];
      const v1 = n1 / d1;
      const v2 = n2 / d2;
      const bigger = v1 >= v2 ? `${n1}/${d1}` : `${n2}/${d2}`;
      const smaller = v1 >= v2 ? `${n2}/${d2}` : `${n1}/${d1}`;
      return {
        prompt: `Larger: ${n1}/${d1} or ${n2}/${d2}`,
        answer: bigger,
        distractorAnswers: dedupeDistractors(bigger, [
          smaller,
          `${n1 + n2}/${d1 + d2}`,
        ]),
        outcomeCode: 'NAF518',
        indicatorId: 'NAF518.c',
      };
    },
    // NAF519.a/b — Add & subtract unlike fractions (LCM)
    (tier, rng) => {
      const denPairs: readonly [number, number][] =
        tier === 'support'
          ? [
              [2, 4],
              [2, 6],
              [3, 6],
              [2, 8],
              [4, 8],
              [3, 9],
              [5, 10],
            ]
          : [
              [3, 4],
              [2, 5],
              [3, 5],
              [4, 6],
              [3, 8],
              [4, 5],
              [6, 8],
              [4, 10],
            ];
      const [d1, d2] = rng.pick(denPairs);
      const n1 = rng.int(1, d1 - 1);
      const n2 = rng.int(1, d2 - 1);
      const add = rng.bool();
      const firstBigger = n1 * d2 > n2 * d1;
      const a = !add && !firstBigger ? { num: n2, den: d2 } : { num: n1, den: d1 };
      const b = !add && !firstBigger ? { num: n1, den: d1 } : { num: n2, den: d2 };
      const res = add ? addFractions(a, b) : subtractFractions(a, b);
      if (res.num === 0) {
        const fallback = addFractions(a, b);
        return {
          prompt: `${a.num}/${a.den} + ${b.num}/${b.den}`,
          answer: fallback.mixedText,
          distractorAnswers: fracDistractors(fallback.num, fallback.den, true),
          outcomeCode: 'NAF519',
          indicatorId: 'NAF519.a',
        };
      }
      return {
        prompt: `${a.num}/${a.den} ${add ? '+' : '−'} ${b.num}/${b.den}`,
        answer: res.mixedText,
        distractorAnswers: fracDistractors(res.num, res.den, true),
        outcomeCode: 'NAF519',
        indicatorId: add ? 'NAF519.a' : 'NAF519.b',
      };
    },
    // NAF520.a/b/c — Multiply & divide fractions
    (tier, rng) => {
      if (rng.bool(0.55)) {
        const d = rng.pick([3, 4, 5, 6, 8]);
        const n = rng.int(1, d - 1);
        const w = tier === 'support' ? rng.int(2, 6) : rng.int(3, 12);
        const res = multiplyFractions({ num: n, den: d }, { num: w, den: 1 });
        return {
          prompt: `${n}/${d} × ${w}`,
          answer: res.mixedText,
          distractorAnswers: fracDistractors(res.num, res.den, true),
          outcomeCode: 'NAF520',
          indicatorId: 'NAF520.a',
        };
      }
      const d = rng.pick([2, 3, 4, 5, 6]);
      const n = rng.int(1, d - 1);
      const w = rng.int(2, 5);
      const res = simplifyFraction(n, d * w);
      return {
        prompt: `${n}/${d} ÷ ${w}`,
        answer: res.text,
        distractorAnswers: fracDistractors(res.num, res.den),
        outcomeCode: 'NAF520',
        indicatorId: 'NAF520.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U4: Decimals to Thousandths (NAF521, NAF522, NAF523, NAF524)
  // =========================================================================
  'G5-U4': [
    // NAF521.a/b — Thousandths fraction to decimal
    (tier, rng) => {
      const n = tier === 'support' ? rng.int(11, 95) * 10 : rng.int(17, 987);
      const val = n / 1000;
      const ans = formatDecimal(val, 3);
      return {
        prompt: `${n}/1000 as decimal`,
        answer: ans,
        distractorAnswers: decDistractors(val, [0.01, -0.01, 0.1, 0.001], 3),
        outcomeCode: 'NAF521',
        indicatorId: 'NAF521.b',
      };
    },
    // NAF521.c — 3 d.p. decimal partitioning
    (_tier, rng) => {
      const o = rng.int(1, 9);
      const t = rng.int(1, 9);
      const th = rng.int(1, 9);
      const val = o + t / 10 + th / 1000;
      const ans = formatDecimal(val, 3);
      return {
        prompt: `${o} + 0.${t} + 0.00${th}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatDecimal(o + t / 10 + th / 100, 3),
          formatDecimal(o + t / 100 + th / 1000, 3),
          formatDecimal(val + 0.01, 3),
        ]),
        outcomeCode: 'NAF521',
        indicatorId: 'NAF521.c',
      };
    },
    // NAF522.a — Comparing 3 d.p. decimals
    (_tier, rng) => {
      const base = rng.int(1, 8);
      const [a, b] = rng.uniqueInts(2, 15, 985);
      const v1 = base + a / 1000;
      const v2 = base + b / 1000;
      const best = Math.max(v1, v2);
      const other = Math.min(v1, v2);
      const ans = formatDecimal(best, 3);
      return {
        prompt: `Max: ${formatDecimal(v1, 3)} or ${formatDecimal(v2, 3)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatDecimal(other, 3),
          formatDecimal(best + 0.01, 3),
        ]),
        outcomeCode: 'NAF522',
        indicatorId: 'NAF522.a',
      };
    },
    // NAF523.b/c — Adding & subtracting decimals (same & different d.p.)
    (tier, rng) => {
      const a = rng.int(12, 95) / 10;
      const b = tier === 'support' ? rng.int(11, 75) / 10 : rng.int(115, 685) / 100;
      const add = rng.bool();
      const hi = Math.max(a, b);
      const lo = Math.min(a, b);
      const val = add ? hi + lo : hi - lo;
      const ans = formatDecimal(val, 2);
      return {
        prompt: `${formatDecimal(hi, 2)} ${add ? '+' : '−'} ${formatDecimal(lo, 2)}`,
        answer: ans,
        distractorAnswers: decDistractors(val, [0.1, -0.1, 0.05, 1], 2),
        outcomeCode: 'NAF523',
        indicatorId: tier === 'support' ? 'NAF523.b' : 'NAF523.c',
      };
    },
    // NAF523.d — Rounding decimals to 1 d.p. or 2 d.p.
    (_tier, rng) => {
      const raw = rng.int(1125, 9875) / 1000;
      const dp = rng.pick([1, 2]);
      const factor = 10 ** dp;
      const rounded = Math.round(raw * factor) / factor;
      const ans = formatFixedDecimal(rounded, dp);
      return {
        prompt: `Round ${formatFixedDecimal(raw, 3)} (${dp} d.p.)`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatFixedDecimal(rounded + 1 / factor, dp),
          formatFixedDecimal(Math.max(0, rounded - 1 / factor), dp),
        ]),
        outcomeCode: 'NAF523',
        indicatorId: 'NAF523.d',
      };
    },
    // NAF524.a — Decimal sequences
    (tier, rng) => {
      const step = tier === 'support' ? rng.pick([0.2, 0.5, 0.3]) : rng.pick([0.15, 0.25, 0.35, 0.4]);
      const start = rng.int(10, 45) / 10;
      const t1 = start;
      const t2 = start + step;
      const t3 = start + 2 * step;
      const ans = start + 3 * step;
      return {
        prompt: `${formatDecimal(t1, 2)}, ${formatDecimal(t2, 2)}, ${formatDecimal(t3, 2)}, ?`,
        answer: formatDecimal(ans, 2),
        distractorAnswers: decDistractors(ans, [step, -step, 0.1, -0.05], 2),
        outcomeCode: 'NAF524',
        indicatorId: 'NAF524.a',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U5: Measurement, Volume & Time (MGM525, MGM526, MGM527, MGM528)
  // =========================================================================
  'G5-U5': [
    // MGM525.a/c — Metric & temperature conversions
    (_tier, rng) => {
      if (rng.bool(0.3)) {
        const lo = rng.int(-8, 6);
        const hi = rng.int(14, 36);
        const diff = hi - lo;
        return {
          prompt: `Temp diff: ${fmtInt(lo)}°C to ${hi}°C`,
          answer: `${diff}°C`,
          distractorAnswers: dedupeDistractors(`${diff}°C`, [
            `${Math.abs(hi + lo)}°C`,
            `${diff + 2}°C`,
            `${Math.max(1, diff - 2)}°C`,
          ]),
          outcomeCode: 'MGM525',
          indicatorId: 'MGM525.c',
        };
      }
      const kmMilli = rng.int(125, 875) * 10;
      const ans = `${formatDecimal(kmMilli / 1000, 3)} km`;
      return {
        prompt: `${fmtInt(kmMilli)} m = ? km`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${formatDecimal(kmMilli / 100, 2)} km`,
          `${formatDecimal((kmMilli + 100) / 1000, 3)} km`,
        ]),
        outcomeCode: 'MGM525',
        indicatorId: 'MGM525.a',
      };
    },
    // MGM526.a/b/d — Volume of cuboids & capacity link (cm³ ↔ L/mL)
    (tier, rng) => {
      if (rng.bool(0.25)) {
        const cm3 = rng.int(12, 65) * 100;
        const ans = `${formatDecimal(cm3 / 1000, 2)} L`;
        return {
          prompt: `${fmtInt(cm3)} cm³ = ? L`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${formatDecimal(cm3 / 100, 2)} L`,
            `${formatDecimal((cm3 + 100) / 1000, 2)} L`,
          ]),
          outcomeCode: 'MGM526',
          indicatorId: 'MGM526.b',
        };
      }
      const l = rng.int(3, tier === 'support' ? 7 : 11);
      const w = rng.int(2, tier === 'support' ? 5 : 8);
      const h = rng.int(2, tier === 'support' ? 5 : 7);
      const vol = l * w * h;
      const ans = `${vol} cm³`;
      return {
        prompt: `Vol: ${l}×${w}×${h} cm`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${l + w + h} cm³`,
          `${l * w} cm³`,
          `${vol + l * w} cm³`,
        ]),
        outcomeCode: 'MGM526',
        indicatorId: 'MGM526.d',
      };
    },
    // MGM527.a/b — Regular polygon perimeter & composite L-shape area
    (tier, rng) => {
      if (rng.bool(0.5)) {
        const sides = rng.pick([5, 6, 7, 8]);
        const len = rng.int(4, tier === 'support' ? 12 : 19);
        const p = sides * len;
        return {
          prompt: `Reg. ${sides}-gon, side ${len} cm: P?`,
          answer: `${p} cm`,
          distractorAnswers: dedupeDistractors(`${p} cm`, [
            `${p + len} cm`,
            `${p - len} cm`,
            `${sides + len} cm`,
          ]),
          outcomeCode: 'MGM527',
          indicatorId: 'MGM527.a',
        };
      }
      const a1 = rng.int(4, 9);
      const b1 = rng.int(3, 6);
      const a2 = rng.int(2, 6);
      const b2 = rng.int(2, 5);
      const area = a1 * b1 + a2 * b2;
      return {
        prompt: `Area: ${a1}×${b1} + ${a2}×${b2} cm`,
        answer: `${area} cm²`,
        distractorAnswers: dedupeDistractors(`${area} cm²`, [
          `${area + 4} cm²`,
          `${Math.max(4, area - 4)} cm²`,
        ]),
        outcomeCode: 'MGM527',
        indicatorId: 'MGM527.b',
      };
    },
    // MGM528.a/b — Time intervals & conversions
    (tier, rng) => {
      const startH = rng.int(8, 16);
      const startM = rng.pick([10, 15, 20, 25, 35, 40, 45, 50]);
      const dur = tier === 'support' ? rng.pick([25, 35, 45, 55]) : rng.pick([50, 65, 75, 85, 95, 110]);
      const endTotal = startH * 60 + startM + dur;
      const endH = Math.floor(endTotal / 60);
      const endM = endTotal % 60;
      const ans = `${dur} min`;
      return {
        prompt: `${fmtTime24(startH, startM)} to ${fmtTime24(endH, endM)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${dur + 10} min`,
          `${Math.max(10, dur - 10)} min`,
          `${dur + 15} min`,
        ]),
        outcomeCode: 'MGM528',
        indicatorId: 'MGM528.a',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U6: Geometry, 360° Angles & Coordinates (MGS529, MGS530, MGP531, MGP532)
  // =========================================================================
  'G5-U6': [
    // MGS529.b — Triangle & quadrilateral interior angle sums
    (tier, rng) => {
      if (rng.bool(0.55)) {
        const a = rng.int(3, 8) * (tier === 'support' ? 10 : 5) + (tier === 'challenge' ? rng.int(1, 4) : 0);
        const b = rng.int(3, 8) * (tier === 'support' ? 10 : 5);
        const clampedB = Math.min(b, 160 - a);
        const c = 180 - a - clampedB;
        return {
          prompt: `△ angles: ${a}°, ${clampedB}°, ?`,
          answer: `${c}°`,
          distractorAnswers: dedupeDistractors(`${c}°`, [
            `${c + 10}°`,
            `${Math.max(5, c - 10)}°`,
            `${360 - a - clampedB}°`,
          ]),
          outcomeCode: 'MGS529',
          indicatorId: 'MGS529.b',
        };
      }
      const a = rng.int(65, 115);
      const b = rng.int(60, 105);
      const c = rng.int(55, 100);
      const d = 360 - a - b - c;
      return {
        prompt: `Quad: ${a}°, ${b}°, ${c}°, ?`,
        answer: `${d}°`,
        distractorAnswers: dedupeDistractors(`${d}°`, [
          `${d + 10}°`,
          `${Math.max(10, d - 10)}°`,
        ]),
        outcomeCode: 'MGS529',
        indicatorId: 'MGS529.a',
      };
    },
    // MGS530.b/c — Line & rotational symmetry orders
    (_tier, rng) => {
      const items: readonly [string, string, string[]][] = [
        ['Square rot. symmetry', 'Order 4', ['Order 2', 'Order 1']],
        ['Rectangle rot. symmetry', 'Order 2', ['Order 4', 'Order 1']],
        ['Equilateral △ rot. sym.', 'Order 3', ['Order 1', 'Order 6']],
        ['Parallelogram rot. sym.', 'Order 2', ['Order 1', 'Order 4']],
        ['Reg. pentagon rot. sym.', 'Order 5', ['Order 1', 'Order 10']],
        ['Reg. hexagon rot. sym.', 'Order 6', ['Order 3', 'Order 12']],
        ['Reg. octagon rot. sym.', 'Order 8', ['Order 4', 'Order 6']],
      ];
      const [prompt, answer, distractors] = rng.pick(items);
      return {
        prompt,
        answer,
        distractorAnswers: distractors,
        outcomeCode: 'MGS530',
        indicatorId: 'MGS530.b',
      };
    },
    // MGP531.a/c — Angles around a point (360°) & reflex complements
    (tier, rng) => {
      const given =
        tier === 'support'
          ? rng.int(4, 17) * 10
          : rng.int(35, 175);
      const reflex = 360 - given;
      return {
        prompt: `Reflex of ${given}°`,
        answer: `${reflex}°`,
        distractorAnswers: dedupeDistractors(`${reflex}°`, [
          `${180 - given}°`,
          `${reflex - 10}°`,
          `${reflex + 10}°`,
        ]),
        outcomeCode: 'MGP531',
        indicatorId: 'MGP531.c',
      };
    },
    // MGP532.c — First-quadrant Cartesian coordinates (translations & midpoints)
    (_tier, rng) => {
      if (rng.bool(0.6)) {
        const x = rng.int(1, 5);
        const y = rng.int(1, 5);
        const dx = rng.int(1, 4);
        const dy = rng.int(1, 4);
        const ans = `(${x + dx}, ${y + dy})`;
        return {
          prompt: `(${x},${y}) + ${dx} right, ${dy} up`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `(${y + dy}, ${x + dx})`,
            `(${x + dy}, ${y + dx})`,
            `(${x + dx + 1}, ${y + dy})`,
          ]),
          outcomeCode: 'MGP532',
          indicatorId: 'MGP532.c',
        };
      }
      const x1 = rng.int(1, 4);
      const y1 = rng.int(1, 4);
      const x2 = x1 + rng.int(1, 3) * 2;
      const y2 = y1 + rng.int(1, 3) * 2;
      const ans = `(${(x1 + x2) / 2}, ${(y1 + y2) / 2})`;
      return {
        prompt: `Midpoint (${x1},${y1}) & (${x2},${y2})`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `(${(y1 + y2) / 2}, ${(x1 + x2) / 2})`,
          `(${(x1 + x2) / 2 + 1}, ${(y1 + y2) / 2})`,
        ]),
        outcomeCode: 'MGP532',
        indicatorId: 'MGP532.a',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U7: Chance, Graphs & Carroll Diagrams (CDH533, CDH534, CDH535)
  // =========================================================================
  'G5-U7': [
    // CDH533.a/b — Probability fractions & chance words
    (_tier, rng) => {
      if (rng.bool(0.3)) {
        const words: readonly [string, string, string[]][] = [
          ['Roll 7 on 1–6 die', 'Impossible', ['Unlikely', 'Certain']],
          ['Sun rises tomorrow', 'Certain', ['Likely', 'Even chance']],
          ['Fair coin lands Heads', 'Even chance', ['Likely', 'Unlikely']],
          ['Pick 9 red of 10 balls', 'Likely', ['Certain', 'Unlikely']],
          ['Pick 1 blue of 12 balls', 'Unlikely', ['Impossible', 'Even chance']],
        ];
        const [prompt, answer, distractors] = rng.pick(words);
        return {
          prompt,
          answer,
          distractorAnswers: distractors,
          outcomeCode: 'CDH533',
          indicatorId: 'CDH533.a',
        };
      }
      const total = rng.pick([6, 8, 10, 12, 15, 20]);
      const fav = rng.int(1, total - 1);
      const s = simplifyFraction(fav, total);
      return {
        prompt: `Chance: ${fav} red of ${total}`,
        answer: s.text,
        distractorAnswers: fracDistractors(s.num, s.den),
        outcomeCode: 'CDH533',
        indicatorId: 'CDH533.c',
      };
    },
    // CDH534.a — Venn diagram region & total counts
    (tier, rng) => {
      const leftOnly = rng.int(5, tier === 'support' ? 14 : 28);
      const both = rng.int(3, tier === 'support' ? 9 : 16);
      const rightOnly = rng.int(4, tier === 'support' ? 13 : 26);
      if (rng.bool()) {
        const total = leftOnly + both + rightOnly;
        return {
          prompt: `Venn: ${leftOnly}, both ${both}, ${rightOnly}`,
          answer: fmtInt(total),
          distractorAnswers: intDistractors(total, [both, -both, 2]),
          outcomeCode: 'CDH534',
          indicatorId: 'CDH534.a',
        };
      }
      const setA = leftOnly + both;
      return {
        prompt: `Set A=${setA}, both=${both}: only A?`,
        answer: fmtInt(leftOnly),
        distractorAnswers: intDistractors(leftOnly, [both, 2, -2]),
        outcomeCode: 'CDH534',
        indicatorId: 'CDH534.b',
      };
    },
    // CDH534.a — Line/Bar graph change & totals
    (_tier, rng) => {
      const a = rng.int(18, 64);
      const b = rng.int(15, 58);
      const ans = a + b;
      return {
        prompt: `Two bars: ${a} & ${b}. Sum?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [4, -4, 10]),
        outcomeCode: 'CDH534',
        indicatorId: 'CDH534.c',
      };
    },
    // CDH535.a/b — Carroll diagram missing cell count & intersection count
    (_tier, rng) => {
      if (rng.bool(0.55)) {
        const total = rng.int(24, 65);
        const c1 = rng.int(4, 14);
        const c2 = rng.int(4, 14);
        const c3 = rng.int(4, 14);
        const missing = total - (c1 + c2 + c3);
        return {
          prompt: `Carroll sum ${total}: ${c1},${c2},${c3},?`,
          answer: fmtInt(missing),
          distractorAnswers: intDistractors(missing, [2, -2, 4, -3]),
          outcomeCode: 'CDH535',
          indicatorId: 'CDH535.a',
        };
      }
      const mult = rng.pick([3, 4, 5, 6]);
      const lim = rng.pick([24, 30, 36, 40, 48, 50, 60]);
      let count = 0;
      for (let x = 1; x <= lim; x++) {
        if (x % 2 === 0 && x % mult === 0) count++;
      }
      const ans = `${count} nos.`;
      return {
        prompt: `Even & ×${mult} in 1–${lim}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${count + 1} nos.`,
          `${Math.max(1, count - 1)} nos.`,
          `${count + 2} nos.`,
        ]),
        outcomeCode: 'CDH535',
        indicatorId: 'CDH535.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 5 — U8: Mathematical Thinking (MPS501, MPS502, MPS503)
  // =========================================================================
  'G5-U8': [
    // MPS501.a/b — Linear equation / algebraic reasoning
    (tier, rng) => {
      const n = rng.int(4, tier === 'support' ? 14 : 26);
      const m = rng.int(2, tier === 'support' ? 5 : 8);
      const sub = rng.int(2, 15);
      const rhs = m * n - sub;
      return {
        prompt: `${m}n − ${sub} = ${rhs}, n = ?`,
        answer: fmtInt(n),
        distractorAnswers: intDistractors(n, [1, -1, 2, -2]),
        outcomeCode: 'MPS501',
        indicatorId: 'MPS501.b',
      };
    },
    // MPS502.a — Ratio / proportional scaling
    (_tier, rng) => {
      const a = rng.int(2, 7);
      const b = rng.int(3, 9);
      const k = rng.int(2, 8);
      const ans = b * k;
      return {
        prompt: `If ${a} → ${b}, then ${a * k} → ?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [b, -b, k, 2]),
        outcomeCode: 'MPS502',
        indicatorId: 'MPS502.a',
      };
    },
    // MPS502.c — Square + prime / number combination reasoning
    (_tier, rng) => {
      const sqBase = rng.int(3, 11);
      const prime = rng.pick([3, 5, 7, 11, 13, 17, 19]);
      const ans = sqBase * sqBase + prime;
      return {
        prompt: `${sqBase}² + ${prime}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [2, -2, sqBase, -sqBase]),
        outcomeCode: 'MPS502',
        indicatorId: 'MPS502.c',
      };
    },
    // MPS503.a — Non-routine consecutive numbers sum
    (_tier, rng) => {
      const mid = rng.int(6, 38);
      const ans = mid * 3;
      return {
        prompt: `Sum: ${mid - 1} + ${mid} + ${mid + 1}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [3, -3, 1, -1]),
        outcomeCode: 'MPS503',
        indicatorId: 'MPS503.a',
      };
    },
    // MPS503.b — Multi-step doubling / halving logic
    (_tier, rng) => {
      const x = rng.int(5, 29);
      const add = rng.int(4, 18);
      const ans = x * 2 + add;
      return {
        prompt: `Double ${x}, add ${add}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [2, -2, x, -4]),
        outcomeCode: 'MPS503',
        indicatorId: 'MPS503.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U1: Rounding & Number Patterns (NAN604, NAA605)
  // =========================================================================
  'G6-U1': [
    // NAN604.a — Round large whole numbers to 1,000 / 10,000 / 100,000
    (tier, rng) => {
      const place =
        tier === 'support'
          ? rng.pick([1000, 10000])
          : rng.pick([1000, 10000, 100000]);
      const raw = rng.int(120000, 940000);
      const ans = Math.round(raw / place) * place;
      const label = place === 1000 ? '1,000' : place === 10000 ? '10,000' : '100,000';
      return {
        prompt: `Round ${fmtInt(raw)} (${label})`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [place, -place, place * 2]),
        outcomeCode: 'NAN604',
        indicatorId: 'NAN604.a',
      };
    },
    // NAN604.b — Round 3-d.p. decimals to 1 d.p. or 2 d.p.
    (tier, rng) => {
      const whole = rng.int(1, 24);
      const thous = rng.int(111, 989);
      const val = whole + thous / 1000;
      const dp = tier === 'support' ? 1 : rng.pick([1, 2]);
      const factor = 10 ** dp;
      const rounded = Math.round(val * factor) / factor;
      const ans = formatFixedDecimal(rounded, dp);
      return {
        prompt: `Round ${formatFixedDecimal(val, 3)} (${dp} d.p.)`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatFixedDecimal(rounded + 1 / factor, dp),
          formatFixedDecimal(Math.max(0.1, rounded - 1 / factor), dp),
          formatFixedDecimal(rounded + 2 / factor, dp),
        ]),
        outcomeCode: 'NAN604',
        indicatorId: 'NAN604.b',
      };
    },
    // NAN604.c — Estimate sums/differences by rounding to nearest 100 or 1,000
    (tier, rng) => {
      const place = tier === 'support' ? 100 : 1000;
      const a = rng.int(12, 68) * place + rng.int(11, place - 11);
      const b = rng.int(11, 49) * place + rng.int(11, place - 11);
      const add = rng.bool(0.65);
      const ra = Math.round(a / place) * place;
      const rb = Math.round(b / place) * place;
      const hi = Math.max(a, b);
      const lo = Math.min(a, b);
      const rHi = Math.max(ra, rb);
      const rLo = Math.min(ra, rb);
      const ans = add ? ra + rb : Math.max(place, rHi - rLo);
      const label = place === 100 ? '100s' : '1,000s';
      return {
        prompt: add
          ? `Est. (${label}): ${fmtInt(a)} + ${fmtInt(b)}`
          : `Est. (${label}): ${fmtInt(hi)} − ${fmtInt(lo)}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [place, -place, place * 2]),
        outcomeCode: 'NAN604',
        indicatorId: 'NAN604.c',
      };
    },
    // NAA605.a — Integer sequences crossing zero
    (tier, rng) => {
      const step = rng.int(tier === 'support' ? 2 : 3, tier === 'challenge' ? 9 : 6);
      const down = rng.bool();
      const start = down ? rng.int(2, 12) : rng.int(-18, -4);
      const d = down ? -step : step;
      const t1 = start;
      const t2 = t1 + d;
      const t3 = t2 + d;
      const ans = t3 + d;
      return {
        prompt: `Next: ${fmtInt(t1)}, ${fmtInt(t2)}, ${fmtInt(t3)}, ?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [step, -step, 1, -2]),
        outcomeCode: 'NAA605',
        indicatorId: 'NAA605.a',
      };
    },
    // NAA605.b — Fraction sequences (mixed & simplified)
    (tier, rng) => {
      const den = rng.pick(tier === 'support' ? [4, 5, 6] : [4, 5, 6, 8, 10]);
      const stepNum = rng.int(1, Math.min(3, den - 1));
      const startNum = rng.int(1, den + 2);
      const f1 = toMixedNumber(startNum, den).text;
      const f2 = toMixedNumber(startNum + stepNum, den).text;
      const f3 = toMixedNumber(startNum + 2 * stepNum, den).text;
      const ansNum = startNum + 3 * stepNum;
      const ans = toMixedNumber(ansNum, den).text;
      return {
        prompt: `Next: ${f1}, ${f2}, ${f3}, ?`,
        answer: ans,
        distractorAnswers: fracDistractors(ansNum, den, true),
        outcomeCode: 'NAA605',
        indicatorId: 'NAA605.b',
      };
    },
    // NAA605.c — Decimal sequences
    (tier, rng) => {
      const stepT = tier === 'support' ? rng.pick([3, 4, 5, 6]) : rng.int(3, 14);
      const startT = rng.int(5, 45);
      const t1 = startT / 10;
      const t2 = (startT + stepT) / 10;
      const t3 = (startT + 2 * stepT) / 10;
      const ansVal = (startT + 3 * stepT) / 10;
      const ans = formatDecimal(ansVal, 1);
      return {
        prompt: `Next: ${formatDecimal(t1, 1)}, ${formatDecimal(t2, 1)}, ${formatDecimal(t3, 1)}, ?`,
        answer: ans,
        distractorAnswers: decDistractors(ansVal, [0.1, -0.1, stepT / 10, 0.2], 1),
        outcomeCode: 'NAA605',
        indicatorId: 'NAA605.c',
      };
    },
    // NAA605.d — nth term of linear pattern
    (tier, rng) => {
      const m = rng.int(2, tier === 'support' ? 5 : 8);
      const c = rng.int(1, 12);
      const add = rng.bool(0.7);
      const n = rng.int(5, tier === 'challenge' ? 15 : 11);
      const ans = add ? m * n + c : m * n - c;
      return {
        prompt: `Rule ${m}n ${add ? '+' : '−'} ${c}: term ${n}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [m, -m, c, 2]),
        outcomeCode: 'NAA605',
        indicatorId: 'NAA605.d',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U2: Algebra, Equations & 4-Quadrant Graphs (NAA606, NAA607, NAA608)
  // =========================================================================
  'G6-U2': [
    // NAA606.a — Table of values y = mx + c
    (tier, rng) => {
      const m = rng.int(2, tier === 'support' ? 5 : 7);
      const c = rng.int(1, 11);
      const x = tier === 'challenge' ? rng.int(-5, 9) : rng.int(2, 10);
      const ans = m * x + c;
      return {
        prompt: `y = ${m}x + ${c}, x = ${fmtInt(x)}: y?`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [m, -m, c, 2]),
        outcomeCode: 'NAA606',
        indicatorId: 'NAA606.a',
      };
    },
    // NAA606.b — 4-quadrant translation / reflection
    (tier, rng) => {
      const x = rng.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
      const y = rng.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
      if (rng.bool(0.45)) {
        const reflectY = rng.bool();
        const nx = reflectY ? -x : x;
        const ny = reflectY ? y : -y;
        const ans = `(${fmtInt(nx)}, ${fmtInt(ny)})`;
        return {
          prompt: `Reflect (${fmtInt(x)}, ${fmtInt(y)}) in ${reflectY ? 'y' : 'x'}-axis`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `(${fmtInt(-nx)}, ${fmtInt(-ny)})`,
            `(${fmtInt(ny)}, ${fmtInt(nx)})`,
            `(${fmtInt(x)}, ${fmtInt(y)})`,
          ]),
          outcomeCode: 'NAA606',
          indicatorId: 'NAA606.b',
        };
      }
      const dx = rng.int(2, tier === 'support' ? 4 : 6) * (rng.bool() ? 1 : -1);
      const dy = rng.int(2, tier === 'support' ? 4 : 6) * (rng.bool() ? 1 : -1);
      const nx = x + dx;
      const ny = y + dy;
      const ans = `(${fmtInt(nx)}, ${fmtInt(ny)})`;
      return {
        prompt: `(${fmtInt(x)}, ${fmtInt(y)}) ${dx > 0 ? 'R' : 'L'}${Math.abs(dx)}, ${dy > 0 ? 'U' : 'D'}${Math.abs(dy)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `(${fmtInt(x - dx)}, ${fmtInt(ny)})`,
          `(${fmtInt(nx)}, ${fmtInt(y - dy)})`,
          `(${fmtInt(ny)}, ${fmtInt(nx)})`,
        ]),
        outcomeCode: 'NAA606',
        indicatorId: 'NAA606.b',
      };
    },
    // NAA606.c — Horizontal/vertical distance between 4-quadrant points
    (_tier, rng) => {
      const horiz = rng.bool();
      const neg = rng.int(-9, -1);
      const pos = rng.int(1, 9);
      const fixed = rng.int(-5, 5);
      const dist = pos - neg;
      const ans = `${dist} units`;
      const prompt = horiz
        ? `Dist: (${fmtInt(neg)}, ${fmtInt(fixed)}) to (${pos}, ${fmtInt(fixed)})`
        : `Dist: (${fmtInt(fixed)}, ${fmtInt(neg)}) to (${fmtInt(fixed)}, ${pos})`;
      return {
        prompt,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${Math.max(1, pos + neg)} units`,
          `${dist + 1} units`,
          `${Math.max(1, dist - 2)} units`,
        ]),
        outcomeCode: 'NAA606',
        indicatorId: 'NAA606.c',
      };
    },
    // NAA607.a — Evaluate worded algebraic expression
    (tier, rng) => {
      const k = rng.int(2, tier === 'support' ? 5 : 8);
      const c = rng.int(3, 15);
      const n = rng.int(3, 12);
      const more = rng.bool();
      const ans = more ? k * n + c : k * n - c;
      return {
        prompt: `${c} ${more ? 'more' : 'less'} than ${k}n (n=${n})`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [k, -k, 2 * c, -2]),
        outcomeCode: 'NAA607',
        indicatorId: 'NAA607.a',
      };
    },
    // NAA607.b — Simplify algebraic expression (like terms)
    (_tier, rng) => {
      const a1 = rng.int(3, 11);
      const a2 = rng.int(2, 9);
      const b1 = rng.int(4, 12);
      const b2 = rng.int(1, b1 - 1);
      const ans = `${a1 + a2}a + ${b1 - b2}b`;
      return {
        prompt: `Simplify: ${a1}a + ${b1}b + ${a2}a − ${b2}b`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${a1 + a2}a + ${b1 + b2}b`,
          `${Math.abs(a1 - a2)}a + ${b1 - b2}b`,
          `${a1 + a2 + 1}a + ${b1 - b2}b`,
        ]),
        outcomeCode: 'NAA607',
        indicatorId: 'NAA607.b',
      };
    },
    // NAA608.a — Collect single-variable terms / expand bracket
    (_tier, rng) => {
      const k = rng.int(2, 7);
      const a = rng.int(2, 9);
      const v = rng.pick(['x', 'n', 'm', 'p']);
      const ans = `${k}${v} + ${k * a}`;
      return {
        prompt: `Expand: ${k}(${v} + ${a})`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${k}${v} + ${a}`,
          `${k}${v} + ${k + a}`,
          `${k + 1}${v} + ${k * a}`,
        ]),
        outcomeCode: 'NAA608',
        indicatorId: 'NAA608.a',
      };
    },
    // NAA608.b — Substitution into 2-step expression
    (tier, rng) => {
      const a = rng.int(3, 9);
      const b = rng.int(2, 14);
      const m = rng.int(tier === 'support' ? 3 : 4, tier === 'challenge' ? 14 : 10);
      const ans = a * m - b;
      return {
        prompt: `${a}m − ${b} when m = ${m}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [b, -a, a, 2]),
        outcomeCode: 'NAA608',
        indicatorId: 'NAA608.b',
      };
    },
    // NAA608.c — Solve 2-step linear equations ax ± b = c
    (tier, rng) => {
      const x = rng.int(3, tier === 'support' ? 14 : 24);
      const a = rng.int(2, tier === 'support' ? 5 : 8);
      const b = rng.int(3, 18);
      const add = rng.bool();
      const rhs = add ? a * x + b : a * x - b;
      return {
        prompt: `${a}x ${add ? '+' : '−'} ${b} = ${rhs}, x = ?`,
        answer: `x = ${x}`,
        distractorAnswers: dedupeDistractors(`x = ${x}`, [
          `x = ${x + 1}`,
          `x = ${Math.max(1, x - 1)}`,
          `x = ${x + 2}`,
        ]),
        outcomeCode: 'NAA608',
        indicatorId: 'NAA608.c',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U3: Integers, MVR Money & Budgets (NAO609, NAO610, NAO611)
  // =========================================================================
  'G6-U3': [
    // NAO609.a — Add & subtract integers across zero
    (tier, rng) => {
      const a = rng.int(tier === 'support' ? -15 : -28, -3);
      const b = rng.int(6, tier === 'challenge' ? 35 : 22);
      const add = rng.bool();
      const ans = add ? a + b : a - b;
      return {
        prompt: add ? `${fmtInt(a)} + ${b}` : `${fmtInt(a)} − ${b}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [2, -2, 4, -4]),
        outcomeCode: 'NAO609',
        indicatorId: 'NAO609.a',
      };
    },
    // NAO609.b — Multiply & divide signed integers
    (tier, rng) => {
      const mul = rng.bool(0.6);
      if (mul) {
        const a = rng.int(3, tier === 'support' ? 9 : 12) * -1;
        const b = rng.int(2, 9) * (rng.bool(0.35) ? -1 : 1);
        const ans = a * b;
        return {
          prompt: b < 0 ? `${fmtInt(a)} × (${fmtInt(b)})` : `${fmtInt(a)} × ${b}`,
          answer: fmtInt(ans),
          distractorAnswers: intDistractors(ans, [-ans * 2, Math.abs(a), -Math.abs(b), 2]),
          outcomeCode: 'NAO609',
          indicatorId: 'NAO609.b',
        };
      }
      const d = rng.int(3, 9);
      const q = rng.int(3, tier === 'challenge' ? 14 : 10) * -1;
      const dividend = q * d;
      return {
        prompt: `${fmtInt(dividend)} ÷ ${d}`,
        answer: fmtInt(q),
        distractorAnswers: intDistractors(q, [-q * 2, 1, -1, 2]),
        outcomeCode: 'NAO609',
        indicatorId: 'NAO609.b',
      };
    },
    // NAO609.d — BODMAS with brackets and squares
    (tier, rng) => {
      const a = rng.int(3, 11);
      const b = rng.int(2, 8);
      const c = rng.int(2, tier === 'support' ? 5 : 7);
      const sub = rng.int(2, 12);
      const ans = (a + b) * c - sub;
      return {
        prompt: `(${a} + ${b}) × ${c} − ${sub}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [c, -c, a + b, sub]),
        outcomeCode: 'NAO609',
        indicatorId: 'NAO609.d',
      };
    },
    // NAO610.a — Rufiyaa & Laari multiplication
    (tier, rng) => {
      const qty = rng.int(3, tier === 'support' ? 7 : 12);
      const unitCents = rng.int(6, 35) * 100 + rng.pick([25, 50, 75]);
      const total = (qty * unitCents) / 100;
      const ans = `MVR ${formatFixedDecimal(total, 2)}`;
      return {
        prompt: `${qty} × MVR ${formatFixedDecimal(unitCents / 100, 2)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${formatFixedDecimal(total + 1, 2)}`,
          `MVR ${formatFixedDecimal(total - 0.5, 2)}`,
          `MVR ${formatFixedDecimal(total + 0.5, 2)}`,
        ]),
        outcomeCode: 'NAO610',
        indicatorId: 'NAO610.a',
      };
    },
    // NAO610.b — MVR change from MVR 100 / 500
    (_tier, rng) => {
      const note = rng.pick([100, 500]);
      const costCents =
        note === 100
          ? rng.int(14, 88) * 100 + rng.pick([25, 50, 75])
          : rng.int(85, 420) * 100 + rng.pick([25, 50, 75]);
      const change = (note * 100 - costCents) / 100;
      const ans = `MVR ${formatFixedDecimal(change, 2)}`;
      return {
        prompt: `MVR ${note} − MVR ${formatFixedDecimal(costCents / 100, 2)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${formatFixedDecimal(change + 1, 2)}`,
          `MVR ${formatFixedDecimal(Math.max(0.25, change - 1), 2)}`,
          `MVR ${formatFixedDecimal(change + 0.5, 2)}`,
        ]),
        outcomeCode: 'NAO610',
        indicatorId: 'NAO610.b',
      };
    },
    // NAO611.a — Simple financial plan balance (Income − Expenses)
    (_tier, rng) => {
      const income = rng.int(35, 95) * 20;
      const spend = rng.int(15, Math.floor(income / 20) - 5) * 20 + rng.pick([0, 10, 15]);
      const left = income - spend;
      const ans = `MVR ${fmtInt(left)}`;
      return {
        prompt: `Budget: +${fmtInt(income)}, −${fmtInt(spend)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${fmtInt(left + 20)}`,
          `MVR ${fmtInt(Math.max(10, left - 20))}`,
          `MVR ${fmtInt(left + 10)}`,
        ]),
        outcomeCode: 'NAO611',
        indicatorId: 'NAO611.a',
      };
    },
    // NAO611.b — Savings plan over weeks
    (_tier, rng) => {
      const weekly = rng.int(15, 75) * 5;
      const weeks = rng.int(4, 12);
      const total = weekly * weeks;
      const ans = `MVR ${fmtInt(total)}`;
      return {
        prompt: `Save MVR ${weekly}/wk × ${weeks} wks`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${fmtInt(total + weekly)}`,
          `MVR ${fmtInt(Math.max(20, total - weekly))}`,
          `MVR ${fmtInt(total + 50)}`,
        ]),
        outcomeCode: 'NAO611',
        indicatorId: 'NAO611.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U4: Fractions & Decimal Operations (NAF612, NAF613, NAF614, NAF615, NAF616)
  // =========================================================================
  'G6-U4': [
    // NAF612.a — Add/subtract 3 fractions
    (tier, rng) => {
      const den = rng.pick(tier === 'support' ? [6, 8, 10] : [8, 10, 12]);
      const a = rng.int(1, den - 1);
      const b = rng.int(1, den - 1);
      const c = rng.int(1, den - 1);
      const addAll = rng.bool(0.65);
      const f1 = simplifyFraction(a, den);
      const f2 = simplifyFraction(b, den);
      const f3 = simplifyFraction(c, den);
      const sum12 = addFractions(f1, f2);
      const res =
        addAll || sum12.num * f3.den <= f3.num * sum12.den
          ? addFractions(sum12, f3)
          : subtractFractions(sum12, f3);
      const op2 = addAll || sum12.num * f3.den <= f3.num * sum12.den ? '+' : '−';
      return {
        prompt: `${f1.text} + ${f2.text} ${op2} ${f3.text}`,
        answer: res.mixedText,
        distractorAnswers: fracDistractors(res.num, res.den, true),
        outcomeCode: 'NAF612',
        indicatorId: 'NAF612.a',
      };
    },
    // NAF613.a — Multiply 2 or 3 fractions
    (tier, rng) => {
      const d1 = rng.pick([3, 4, 5, 6, 8]);
      const d2 = rng.pick([3, 4, 5, 6, 7]);
      const n1 = rng.int(1, d1 - 1);
      const n2 = rng.int(1, d2 - 1);
      const f1 = simplifyFraction(n1, d1);
      const f2 = simplifyFraction(n2, d2);
      if (tier === 'challenge' && rng.bool(0.55)) {
        const d3 = rng.pick([2, 3, 4, 5]);
        const n3 = rng.int(1, d3 - 1);
        const f3 = simplifyFraction(n3, d3);
        const res = multiplyFractions(multiplyFractions(f1, f2), f3);
        return {
          prompt: `${f1.text} × ${f2.text} × ${f3.text}`,
          answer: res.text,
          distractorAnswers: fracDistractors(res.num, res.den),
          outcomeCode: 'NAF613',
          indicatorId: 'NAF613.a',
        };
      }
      const res = multiplyFractions(f1, f2);
      return {
        prompt: `${f1.text} × ${f2.text}`,
        answer: res.text,
        distractorAnswers: fracDistractors(res.num, res.den),
        outcomeCode: 'NAF613',
        indicatorId: 'NAF613.a',
      };
    },
    // NAF614.a — Divide fractions (Keep-Change-Flip)
    (tier, rng) => {
      const d1 = rng.pick([3, 4, 5, 6, 8]);
      const n1 = rng.int(1, d1 - 1);
      const f1 = simplifyFraction(n1, d1);
      if (tier === 'support' || rng.bool(0.45)) {
        const whole = rng.int(2, 6);
        const res = simplifyFraction(f1.num, f1.den * whole);
        return {
          prompt: `${f1.text} ÷ ${whole}`,
          answer: res.text,
          distractorAnswers: fracDistractors(res.num, res.den),
          outcomeCode: 'NAF614',
          indicatorId: 'NAF614.a',
        };
      }
      const d2 = rng.pick([2, 3, 4, 5, 6]);
      const n2 = rng.int(1, d2 - 1);
      const f2 = simplifyFraction(n2, d2);
      const res = multiplyFractions(f1, { num: f2.den, den: f2.num });
      return {
        prompt: `${f1.text} ÷ ${f2.text}`,
        answer: res.mixedText,
        distractorAnswers: fracDistractors(res.num, res.den, true),
        outcomeCode: 'NAF614',
        indicatorId: 'NAF614.b',
      };
    },
    // NAF614.c — Reciprocal of a fraction
    (_tier, rng) => {
      const d = rng.int(3, 12);
      const n = rng.int(2, d - 1);
      const s = simplifyFraction(n, d);
      const rec = `${s.den}/${s.num}`;
      return {
        prompt: `Reciprocal of ${s.text}`,
        answer: rec,
        distractorAnswers: dedupeDistractors(rec, [
          `${s.num}/${s.den}`,
          `${s.den}/${s.num + 1}`,
          `${s.den + 1}/${s.num}`,
        ]),
        outcomeCode: 'NAF614',
        indicatorId: 'NAF614.c',
      };
    },
    // NAF615.a — Multiply decimal by 10, 100, 1,000
    (tier, rng) => {
      const mult = tier === 'support' ? rng.pick([10, 100]) : rng.pick([10, 100, 1000]);
      const base = rng.int(11, 948) / 100;
      const ansVal = Math.round(base * mult * 100) / 100;
      const ans = formatDecimal(ansVal, 2);
      return {
        prompt: `${formatDecimal(base, 2)} × ${fmtInt(mult)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatDecimal(ansVal * 10, 2),
          formatDecimal(ansVal / 10, 3),
          formatDecimal(ansVal + 1, 2),
        ]),
        outcomeCode: 'NAF615',
        indicatorId: 'NAF615.a',
      };
    },
    // NAF615.b — Divide decimal by 10, 100, 1,000
    (tier, rng) => {
      const div = tier === 'support' ? rng.pick([10, 100]) : rng.pick([10, 100, 1000]);
      const base = rng.int(12, 895) / 10;
      const ansVal = base / div;
      const ans = formatDecimal(ansVal, 4);
      return {
        prompt: `${formatDecimal(base, 1)} ÷ ${fmtInt(div)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          formatDecimal(ansVal * 10, 4),
          formatDecimal(ansVal / 10, 5),
          formatDecimal(ansVal + 0.1, 4),
        ]),
        outcomeCode: 'NAF615',
        indicatorId: 'NAF615.b',
      };
    },
    // NAF616.a — Multiply decimal by whole number
    (tier, rng) => {
      const dec = rng.int(12, tier === 'support' ? 48 : 89) / 10;
      const whole = rng.int(3, tier === 'challenge' ? 12 : 8);
      const ansVal = Math.round(dec * whole * 10) / 10;
      const ans = formatDecimal(ansVal, 1);
      return {
        prompt: `${formatDecimal(dec, 1)} × ${whole}`,
        answer: ans,
        distractorAnswers: decDistractors(ansVal, [0.5, -0.5, 1, -1], 1),
        outcomeCode: 'NAF616',
        indicatorId: 'NAF616.a',
      };
    },
    // NAF616.b — Divide decimal by whole number
    (tier, rng) => {
      const div = rng.int(2, tier === 'support' ? 6 : 9);
      const qT = rng.int(11, 79);
      const dividend = (qT * div) / 10;
      const ansVal = qT / 10;
      const ans = formatDecimal(ansVal, 1);
      return {
        prompt: `${formatDecimal(dividend, 1)} ÷ ${div}`,
        answer: ans,
        distractorAnswers: decDistractors(ansVal, [0.2, -0.2, 1, -0.5], 1),
        outcomeCode: 'NAF616',
        indicatorId: 'NAF616.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U5: Percentages, Discounts & Ratios (NAF617, NAF618, NAR619, NAR620)
  // =========================================================================
  'G6-U5': [
    // NAF617.a — Fraction or decimal to percentage
    (_tier, rng) => {
      if (rng.bool(0.5)) {
        const pct = rng.int(4, 96);
        const dec = formatDecimal(pct / 100, 2);
        const ans = `${pct}%`;
        return {
          prompt: `${dec} as %`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${Math.max(1, pct - 5)}%`,
            `${pct + 10}%`,
            `${Math.min(99, pct + 1)}%`,
          ]),
          outcomeCode: 'NAF617',
          indicatorId: 'NAF617.a',
        };
      }
      const den = rng.pick([4, 5, 10, 20, 25, 50]);
      const num = rng.int(1, den - 1);
      const pct = (num * 100) / den;
      const ans = `${pct}%`;
      return {
        prompt: `${num}/${den} as %`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${pct + 5}%`,
          `${Math.max(2, pct - 5)}%`,
          `${pct + 10}%`,
        ]),
        outcomeCode: 'NAF617',
        indicatorId: 'NAF617.b',
      };
    },
    // NAF617.c — Percentage to simplest fraction
    (_tier, rng) => {
      const pct = rng.pick([
        5, 10, 12, 15, 16, 20, 24, 25, 28, 30, 32, 35, 36, 40, 44, 45, 48, 55,
        60, 64, 65, 68, 70, 72, 75, 80, 84, 85, 88, 90, 92, 95,
      ]);
      const s = simplifyFraction(pct, 100);
      return {
        prompt: `${pct}% as fraction`,
        answer: s.text,
        distractorAnswers: fracDistractors(s.num, s.den),
        outcomeCode: 'NAF617',
        indicatorId: 'NAF617.c',
      };
    },
    // NAF618.a — Percentage of a quantity
    (tier, rng) => {
      const pct =
        tier === 'support'
          ? rng.pick([10, 20, 25, 50])
          : rng.pick([5, 10, 15, 20, 25, 30, 40, 60, 75, 80]);
      const base = rng.int(2, 24) * 20;
      const ans = (pct * base) / 100;
      return {
        prompt: `${pct}% of ${fmtInt(base)}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [10, -10, 5, 20]),
        outcomeCode: 'NAF618',
        indicatorId: 'NAF618.a',
      };
    },
    // NAF618.b — MVR sale price after % discount
    (tier, rng) => {
      const pct = tier === 'support' ? rng.pick([10, 20, 25]) : rng.pick([10, 15, 20, 25, 30, 40]);
      const price = rng.int(3, 25) * 20;
      const sale = price - (price * pct) / 100;
      const ans = `MVR ${fmtInt(sale)}`;
      return {
        prompt: `MVR ${price}, ${pct}% off`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `MVR ${fmtInt((price * pct) / 100)}`,
          `MVR ${fmtInt(sale + 10)}`,
          `MVR ${fmtInt(Math.max(10, sale - 10))}`,
        ]),
        outcomeCode: 'NAF618',
        indicatorId: 'NAF618.b',
      };
    },
    // NAR619.a — Share a quantity in a given ratio
    (_tier, rng) => {
      const a = rng.int(2, 7);
      const b = rng.int(3, 9);
      const g = gcd(a, b);
      const ra = a / g;
      const rb = b / g;
      const k = rng.int(3, 14);
      const total = (ra + rb) * k;
      const askLarger = rng.bool();
      const ans = (askLarger ? Math.max(ra, rb) : Math.min(ra, rb)) * k;
      return {
        prompt: `Ratio ${ra}:${rb}, sum ${total}: ${askLarger ? 'larger' : 'smaller'}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [k, -k, 2 * k, 4]),
        outcomeCode: 'NAR619',
        indicatorId: 'NAR619.a',
      };
    },
    // NAR620.a — Simplify ratio to simplest form
    (_tier, rng) => {
      const a = rng.int(2, 11);
      let b = rng.int(2, 11);
      while (b === a) b = rng.int(2, 11);
      const g = gcd(a, b);
      const sa = a / g;
      const sb = b / g;
      const k = rng.int(2, 7);
      const ans = `${sa}:${sb}`;
      return {
        prompt: `Simplify ${sa * k}:${sb * k}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${sb}:${sa}`,
          `${sa + 1}:${sb}`,
          `${sa}:${sb + 1}`,
        ]),
        outcomeCode: 'NAR620',
        indicatorId: 'NAR620.a',
      };
    },
    // NAR620.b — Equivalent ratio missing value
    (_tier, rng) => {
      const a = rng.int(2, 9);
      let b = rng.int(2, 11);
      while (b === a) b = rng.int(2, 11);
      const g = gcd(a, b);
      const sa = a / g;
      const sb = b / g;
      const k = rng.int(3, 11);
      const ans = sa * k;
      return {
        prompt: `${sa}:${sb} = ?:${sb * k}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [k, -k, sa, 2]),
        outcomeCode: 'NAR620',
        indicatorId: 'NAR620.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U6: 3D Nets, Symmetry & Angles (MGS621, MGS622, MGP623, MGP624, MGP625)
  // =========================================================================
  'G6-U6': [
    // MGS621.a — Faces, edges & vertices of n-gonal prisms & pyramids
    (_tier, rng) => {
      const solids: readonly [string, number, number, number][] = [
        ['Triangular prism', 5, 9, 6],
        ['Square pyramid', 5, 8, 5],
        ['Pentagonal prism', 7, 15, 10],
        ['Pentagonal pyramid', 6, 10, 6],
        ['Hexagonal prism', 8, 18, 12],
        ['Hexagonal pyramid', 7, 12, 7],
        ['Heptagonal prism', 9, 21, 14],
        ['Octagonal prism', 10, 24, 16],
        ['Octagonal pyramid', 9, 16, 9],
        ['Decagonal prism', 12, 30, 20],
        ['Cube', 6, 12, 8],
        ['Tetrahedron', 4, 6, 4],
      ];
      const [name, f, e, v] = rng.pick(solids);
      const ask = rng.pick(['faces', 'edges', 'vertices'] as const);
      const val = ask === 'faces' ? f : ask === 'edges' ? e : v;
      const ans = `${val} ${ask}`;
      return {
        prompt: `${name}: ${ask}?`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${val + 2} ${ask}`,
          `${Math.max(3, val - 2)} ${ask}`,
          `${val + 1} ${ask}`,
        ]),
        outcomeCode: 'MGS621',
        indicatorId: 'MGS621.a',
      };
    },
    // MGS621.b — Euler's formula V + F − E = 2
    (_tier, rng) => {
      const n = rng.int(4, 14);
      const f = n + 2;
      const v = 2 * n;
      const e = f + v - 2;
      const ans = `${e} edges`;
      return {
        prompt: `Polyhedron F=${f}, V=${v}: E?`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${e + 2} edges`,
          `${e - 2} edges`,
          `${e + 1} edges`,
        ]),
        outcomeCode: 'MGS621',
        indicatorId: 'MGS621.b',
      };
    },
    // MGS622.a — Symmetry order of regular n-gons
    (_tier, rng) => {
      const polys: readonly [string, number][] = [
        ['Equilateral △', 3],
        ['Square', 4],
        ['Reg. pentagon', 5],
        ['Reg. hexagon', 6],
        ['Reg. heptagon', 7],
        ['Reg. octagon', 8],
        ['Reg. nonagon', 9],
        ['Reg. decagon', 10],
        ['Reg. 12-gon', 12],
      ];
      const [name, order] = rng.pick(polys);
      const askRot = rng.bool();
      const ans = askRot ? `Order ${order}` : `${order} lines`;
      return {
        prompt: askRot ? `Rot. symmetry: ${name}` : `Lines of sym.: ${name}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          askRot ? `Order ${order + 1}` : `${order + 1} lines`,
          askRot ? `Order ${Math.max(1, order - 1)}` : `${Math.max(1, order - 1)} lines`,
          askRot ? `Order ${order * 2}` : `${order * 2} lines`,
        ]),
        outcomeCode: 'MGS622',
        indicatorId: 'MGS622.a',
      };
    },
    // MGP623.a — Angles on a straight line (180°) or around a point (360°)
    (_tier, rng) => {
      if (rng.bool()) {
        const a = rng.int(35, 135);
        const b = rng.int(30, 125);
        const ans = 360 - a - b;
        return {
          prompt: `Around point: ${a}°, ${b}°, ?`,
          answer: `${ans}°`,
          distractorAnswers: dedupeDistractors(`${ans}°`, [
            `${ans + 10}°`,
            `${Math.max(10, ans - 10)}°`,
            `${Math.max(5, Math.abs(180 - a))}°`,
          ]),
          outcomeCode: 'MGP623',
          indicatorId: 'MGP623.a',
        };
      }
      const a = rng.int(22, 158);
      const ans = 180 - a;
      return {
        prompt: `Straight line: ${a}° & ?`,
        answer: `${ans}°`,
        distractorAnswers: dedupeDistractors(`${ans}°`, [
          `${ans + 10}°`,
          `${Math.max(10, ans - 10)}°`,
          `${360 - a}°`,
        ]),
        outcomeCode: 'MGP623',
        indicatorId: 'MGP623.b',
      };
    },
    // MGP624.a — Missing angle in triangle (180°)
    (_tier, rng) => {
      const a = rng.int(25, 82);
      const b = rng.int(28, 135 - a);
      const ans = 180 - a - b;
      return {
        prompt: `△ angles: ${a}°, ${b}°, ?`,
        answer: `${ans}°`,
        distractorAnswers: dedupeDistractors(`${ans}°`, [
          `${ans + 10}°`,
          `${Math.max(10, ans - 10)}°`,
          `${180 - a}°`,
        ]),
        outcomeCode: 'MGP624',
        indicatorId: 'MGP624.a',
      };
    },
    // MGP624.b — Isosceles triangle base angle from apex
    (_tier, rng) => {
      const apex = rng.int(12, 65) * 2;
      const base = (180 - apex) / 2;
      return {
        prompt: `Isosceles △ apex ${apex}°: base?`,
        answer: `${base}°`,
        distractorAnswers: dedupeDistractors(`${base}°`, [
          `${180 - apex}°`,
          `${base + 5}°`,
          `${Math.max(10, base - 5)}°`,
        ]),
        outcomeCode: 'MGP624',
        indicatorId: 'MGP624.b',
      };
    },
    // MGP625.a — Missing 4th angle in quadrilateral (360°)
    (_tier, rng) => {
      const a = rng.int(55, 115);
      const b = rng.int(60, 115);
      const c = rng.int(55, 105);
      const ans = 360 - a - b - c;
      return {
        prompt: `Quad: ${a}°, ${b}°, ${c}°, ?`,
        answer: `${ans}°`,
        distractorAnswers: dedupeDistractors(`${ans}°`, [
          `${ans + 10}°`,
          `${Math.max(15, ans - 10)}°`,
          `${ans + 20}°`,
        ]),
        outcomeCode: 'MGP625',
        indicatorId: 'MGP625.a',
      };
    },
    // MGP625.b — Adjacent interior angle in parallelogram
    (_tier, rng) => {
      const a = rng.int(32, 148);
      const ans = 180 - a;
      return {
        prompt: `Parallelogram: ${a}° & adj.?`,
        answer: `${ans}°`,
        distractorAnswers: dedupeDistractors(`${ans}°`, [
          `${a}°`,
          `${ans + 10}°`,
          `${Math.max(10, ans - 10)}°`,
        ]),
        outcomeCode: 'MGP625',
        indicatorId: 'MGP625.b',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U7: Prisms, Displacement & Timetables (MGM626, MGM627, MGM628, MGM629)
  // =========================================================================
  'G6-U7': [
    // MGM626.a — Volume of rectangular prism
    (tier, rng) => {
      const l = rng.int(4, tier === 'support' ? 10 : 14);
      const w = rng.int(3, 9);
      const h = rng.int(2, 8);
      const vol = l * w * h;
      const ans = `${fmtInt(vol)} cm³`;
      return {
        prompt: `Cuboid ${l}×${w}×${h} cm: vol?`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${fmtInt(vol + l * w)} cm³`,
          `${fmtInt(Math.max(6, vol - l * w))} cm³`,
          `${fmtInt(2 * (l + w + h))} cm³`,
        ]),
        outcomeCode: 'MGM626',
        indicatorId: 'MGM626.a',
      };
    },
    // MGM626.b — Volume of triangular prism ½ × b × h × L
    (tier, rng) => {
      const b = rng.int(2, tier === 'support' ? 6 : 9) * 2;
      const h = rng.int(3, 9);
      const len = rng.int(4, 12);
      const vol = (b * h * len) / 2;
      const ans = `${fmtInt(vol)} cm³`;
      return {
        prompt: `Tri-prism b=${b}, h=${h}, L=${len}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${fmtInt(vol * 2)} cm³`,
          `${fmtInt(vol + b)} cm³`,
          `${fmtInt(Math.max(6, vol - len))} cm³`,
        ]),
        outcomeCode: 'MGM626',
        indicatorId: 'MGM626.b',
      };
    },
    // MGM627.a — Water displacement volume (irregular solid)
    (_tier, rng) => {
      const v1 = rng.int(12, 48) * 10;
      const rock = rng.int(25, 245);
      const v2 = v1 + rock;
      const ans = `${rock} cm³`;
      return {
        prompt: `Water ${v1}→${v2} mL: solid?`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${rock + 10} cm³`,
          `${Math.max(5, rock - 10)} cm³`,
          `${v2} cm³`,
        ]),
        outcomeCode: 'MGM627',
        indicatorId: 'MGM627.a',
      };
    },
    // MGM627.b — Final water level after submerging solid
    (_tier, rng) => {
      const v1 = rng.int(15, 55) * 10;
      const rock = rng.int(24, 185);
      const v2 = v1 + rock;
      const ans = `${v2} mL`;
      return {
        prompt: `${v1} mL + ${rock} cm³ stone`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${v2 + 10} mL`,
          `${v2 - 10} mL`,
          `${Math.max(10, v1 - rock)} mL`,
        ]),
        outcomeCode: 'MGM627',
        indicatorId: 'MGM627.b',
      };
    },
    // MGM628.a — Metric conversions (L↔mL, kg↔g, km↔m)
    (_tier, rng) => {
      const kind = rng.pick(['L', 'kg', 'km'] as const);
      const q = rng.int(11, 95);
      const base = q / 20;
      const small = Math.round(base * 1000);
      const unitSmall = kind === 'L' ? 'mL' : kind === 'kg' ? 'g' : 'm';
      const ans = `${fmtInt(small)} ${unitSmall}`;
      return {
        prompt: `${formatDecimal(base, 2)} ${kind} in ${unitSmall}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${fmtInt(small / 10)} ${unitSmall}`,
          `${fmtInt(small + 100)} ${unitSmall}`,
          `${fmtInt(Math.max(50, small - 100))} ${unitSmall}`,
        ]),
        outcomeCode: 'MGM628',
        indicatorId: 'MGM628.a',
      };
    },
    // MGM629.a — Hours & minutes to total minutes
    (_tier, rng) => {
      const hrs = rng.int(2, 7);
      const mins = rng.int(1, 11) * 5;
      const total = hrs * 60 + mins;
      const ans = `${total} min`;
      return {
        prompt: `${hrs} h ${mins} min in min`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${total + 60} min`,
          `${total - 10} min`,
          `${hrs * 100 + mins} min`,
        ]),
        outcomeCode: 'MGM629',
        indicatorId: 'MGM629.a',
      };
    },
    // MGM629.b — 24-hour ferry/flight timetable arrival
    (_tier, rng) => {
      const sh = rng.int(6, 17);
      const sm = rng.pick([5, 10, 15, 20, 25, 35, 40, 45, 50, 55]);
      const addMin = rng.int(4, 18) * 10 + rng.pick([0, 5]);
      const totalMin = sh * 60 + sm + addMin;
      const eh = Math.floor(totalMin / 60) % 24;
      const em = totalMin % 60;
      const dh = Math.floor(addMin / 60);
      const dm = addMin % 60;
      const durLabel = dh > 0 ? `${dh}h ${dm}m` : `${dm} min`;
      const ans = fmtTime24(eh, em);
      return {
        prompt: `${fmtTime24(sh, sm)} + ${durLabel}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          fmtTime24((eh + 1) % 24, em),
          fmtTime24(eh, (em + 10) % 60),
          fmtTime24(eh, (em + 50) % 60),
        ]),
        outcomeCode: 'MGM629',
        indicatorId: 'MGM629.b',
      };
    },
    // MGM629.c — Timetable elapsed duration
    (_tier, rng) => {
      const sh = rng.int(7, 15);
      const sm = rng.pick([10, 15, 20, 25, 35, 40, 45, 50]);
      const dur = rng.int(5, 22) * 5;
      const endMin = sh * 60 + sm + dur;
      const eh = Math.floor(endMin / 60);
      const em = endMin % 60;
      const ans = `${dur} min`;
      return {
        prompt: `${fmtTime24(sh, sm)} to ${fmtTime24(eh, em)}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${dur + 10} min`,
          `${Math.max(10, dur - 10)} min`,
          `${dur + 15} min`,
        ]),
        outcomeCode: 'MGM629',
        indicatorId: 'MGM629.c',
      };
    },
  ],

  // =========================================================================
  // GRADE 6 — U8: Chance, Pie Charts & Problem Solving (CDC630, CDH631, CDH632, MPS601–603)
  // =========================================================================
  'G6-U8': [
    // CDC630.a — Probability fraction (simplified)
    (_tier, rng) => {
      const fav = rng.int(2, 11);
      const other = rng.int(3, 14);
      const total = fav + other;
      const s = simplifyFraction(fav, total);
      return {
        prompt: `P(red): ${fav} red, ${other} blue`,
        answer: s.text,
        distractorAnswers: fracDistractors(s.num, s.den),
        outcomeCode: 'CDC630',
        indicatorId: 'CDC630.a',
      };
    },
    // CDC630.b — Expected frequency in N trials
    (_tier, rng) => {
      const d = rng.pick([4, 5, 6, 8, 10]);
      const n = rng.int(1, d - 1);
      const s = simplifyFraction(n, d);
      const k = rng.int(3, 18);
      const trials = s.den * k;
      const ans = s.num * k;
      return {
        prompt: `P=${s.text}, ${trials} spins: expect?`,
        answer: `${ans} times`,
        distractorAnswers: dedupeDistractors(`${ans} times`, [
          `${ans + k} times`,
          `${Math.max(1, ans - k)} times`,
          `${ans + 2} times`,
        ]),
        outcomeCode: 'CDC630',
        indicatorId: 'CDC630.b',
      };
    },
    // CDH631.a — Pie chart sector angle from fraction or percentage
    (_tier, rng) => {
      if (rng.bool(0.5)) {
        const pct = rng.pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 55, 60, 65, 70, 75, 80, 85]);
        const deg = (pct * 360) / 100;
        const ans = `${deg}°`;
        return {
          prompt: `Pie sector for ${pct}%`,
          answer: ans,
          distractorAnswers: dedupeDistractors(ans, [
            `${deg + 18}°`,
            `${Math.max(10, deg - 18)}°`,
            `${pct}°`,
          ]),
          outcomeCode: 'CDH631',
          indicatorId: 'CDH631.a',
        };
      }
      const den = rng.pick([6, 8, 9, 10, 12, 15, 18, 20]);
      const num = rng.int(1, den - 1);
      const s = simplifyFraction(num, den);
      const deg = (s.num * 360) / s.den;
      const ans = `${deg}°`;
      return {
        prompt: `Pie sector for ${s.text}`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${deg + 15}°`,
          `${Math.max(10, deg - 15)}°`,
          `${deg + 30}°`,
        ]),
        outcomeCode: 'CDH631',
        indicatorId: 'CDH631.b',
      };
    },
    // CDH631.c — Pie chart count from sector angle & total
    (_tier, rng) => {
      const div = rng.pick([4, 5, 6, 8, 9, 10, 12]);
      const parts = rng.int(1, div - 1);
      const deg = (360 / div) * parts;
      const mult = rng.int(3, 14);
      const total = div * mult;
      const count = parts * mult;
      const ans = `${count} pupils`;
      return {
        prompt: `Pie ${deg}° of ${total} pupils`,
        answer: ans,
        distractorAnswers: dedupeDistractors(ans, [
          `${count + mult} pupils`,
          `${Math.max(2, count - mult)} pupils`,
          `${count + 5} pupils`,
        ]),
        outcomeCode: 'CDH631',
        indicatorId: 'CDH631.c',
      };
    },
    // CDH632.a — Mean (average) of 4 numbers
    (_tier, rng) => {
      const mean = rng.int(12, 58);
      const d1 = rng.int(2, 9);
      const d2 = rng.int(3, 11);
      const nums = [mean - d1, mean + d1, mean - d2, mean + d2];
      return {
        prompt: `Mean: ${nums.join(', ')}`,
        answer: fmtInt(mean),
        distractorAnswers: intDistractors(mean, [2, -2, 4, -3]),
        outcomeCode: 'CDH632',
        indicatorId: 'CDH632.a',
      };
    },
    // CDH632.b — Range of a survey dataset
    (_tier, rng) => {
      const lo = rng.int(8, 35);
      const range = rng.int(14, 65);
      const hi = lo + range;
      const m1 = lo + rng.int(3, Math.max(4, range - 5));
      const m2 = lo + rng.int(4, Math.max(5, range - 3));
      return {
        prompt: `Range: ${m1}, ${hi}, ${lo}, ${m2}`,
        answer: fmtInt(range),
        distractorAnswers: intDistractors(range, [2, -2, 5, -4]),
        outcomeCode: 'CDH632',
        indicatorId: 'CDH632.b',
      };
    },
    // MPS601.a — Algebraic reasoning puzzle
    (_tier, rng) => {
      const x = rng.int(5, 28);
      const m = rng.int(2, 6);
      const add = rng.int(3, 17);
      const rhs = m * x + add;
      return {
        prompt: `${m}x + ${add} = ${rhs}, x = ?`,
        answer: fmtInt(x),
        distractorAnswers: intDistractors(x, [1, -1, 2, -2]),
        outcomeCode: 'MPS601',
        indicatorId: 'MPS601.a',
      };
    },
    // MPS602.a — Multi-step percentage + addition reasoning
    (_tier, rng) => {
      const pct = rng.pick([10, 20, 25, 50]);
      const base = rng.int(4, 18) * 20;
      const extra = rng.int(5, 29);
      const ans = (pct * base) / 100 + extra;
      return {
        prompt: `${pct}% of ${base} + ${extra}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [5, -5, 10, -4]),
        outcomeCode: 'MPS602',
        indicatorId: 'MPS602.a',
      };
    },
    // MPS603.a — Non-routine powers & consecutive sums
    (_tier, rng) => {
      if (rng.bool(0.5)) {
        const c = rng.int(3, 6);
        const s = rng.int(2, 9);
        const ans = c * c * c + s * s;
        return {
          prompt: `${c}³ + ${s}²`,
          answer: fmtInt(ans),
          distractorAnswers: intDistractors(ans, [c, -c, s, 4]),
          outcomeCode: 'MPS603',
          indicatorId: 'MPS603.a',
        };
      }
      const mid = rng.int(12, 48);
      const ans = mid * 3;
      return {
        prompt: `Sum: ${mid - 1} + ${mid} + ${mid + 1}`,
        answer: fmtInt(ans),
        distractorAnswers: intDistractors(ans, [3, -3, 1, -1]),
        outcomeCode: 'MPS603',
        indicatorId: 'MPS603.b',
      };
    },
  ],
};

/**
 * Deterministically generates `count` concise (prompt, answer, distractors) pairs
 * for a chosen Grade 4/5 NIE Curriculum Unit, cycling across all outcomes & indicators
 * and strictly guaranteeing 100% unique canonical answers & prompts within the set.
 */
export function generateUnitPuzzlePairs(
  unitId: CurriculumUnitId,
  tier: DifficultyTier,
  count: number,
  rng: Rng,
): PuzzlePair[] {
  const factories = UNIT_FACTORIES[unitId];
  const results: PuzzlePair[] = [];
  const usedAnswerKeys = new Set<string>();
  const usedPrompts = new Set<string>();

  // Round-robin over shuffled factory order so every outcome in the unit is represented first
  const order = rng.shuffle(factories.map((_, idx) => idx));
  const maxAttempts = Math.max(400, count * 60);
  let cursor = 0;

  for (let attempt = 0; attempt < maxAttempts && results.length < count; attempt++) {
    const factoryIdx = order[cursor % order.length];
    cursor += 1;
    const raw = factories[factoryIdx](tier, rng);

    const promptNorm = raw.prompt.trim().toLowerCase();
    const ansKey = canonicalAnswerKey(raw.answer);

    if (usedPrompts.has(promptNorm) || usedAnswerKeys.has(ansKey)) {
      continue;
    }

    const cleanDistractors = dedupeDistractors(raw.answer, raw.distractorAnswers);
    if (cleanDistractors.length < 2) {
      continue;
    }

    usedPrompts.add(promptNorm);
    usedAnswerKeys.add(ansKey);
    results.push({
      id: `${unitId}-${results.length + 1}`,
      prompt: raw.prompt.trim(),
      answer: raw.answer.trim(),
      distractorAnswers: cleanDistractors.slice(0, 3),
      outcomeCode: raw.outcomeCode,
      indicatorId: raw.indicatorId,
    });
  }

  // Deterministic safety fallback (should rarely trigger; guarantees exact requested count & uniqueness)
  let fallbackCounter = 1;
  while (results.length < count) {
    const a = 11 + fallbackCounter * 3;
    const b = 7 + (fallbackCounter % 5) * 2;
    const ans = a + b;
    const ansStr = fmtInt(ans);
    const key = canonicalAnswerKey(ansStr);
    fallbackCounter += 1;
    if (usedAnswerKeys.has(key)) continue;
    usedAnswerKeys.add(key);
    results.push({
      id: `${unitId}-fb-${results.length + 1}`,
      prompt: `${a} + ${b}`,
      answer: ansStr,
      distractorAnswers: intDistractors(ans, [1, -1, 2]).slice(0, 2),
      outcomeCode: factories[0](tier, rng).outcomeCode,
      indicatorId: factories[0](tier, rng).indicatorId,
    });
  }

  return results;
}
