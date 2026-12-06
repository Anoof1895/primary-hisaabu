import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import { formatDecimal } from '../fractions';
import { createRng, normalizeSeed, type Rng } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export type CrossNumberDirection = 'across' | 'down';

export interface CrossNumberCell {
  row: number;
  col: number;
  blocked: boolean;
  /** Digit 0–9 for white cells; null for blocked cells */
  digit: number | null;
  /** Standard crossword clue number (1, 2, ...) if this cell starts an Across or Down entry */
  clueNumber: number | null;
}

export interface CrossNumberClue {
  number: number;
  direction: CrossNumberDirection;
  row: number;
  col: number;
  length: number;
  /** Exact multi-digit integer answer (10..9999, never starts with 0) */
  answer: number;
  answerText: string;
  prompt: string;
  outcomeCode: string;
}

export interface GeneratedCrossNumberPuzzle {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  rows: number;
  cols: number;
  grid: CrossNumberCell[][];
  acrossClues: CrossNumberClue[];
  downClues: CrossNumberClue[];
}

interface RawSlot {
  number: number;
  direction: CrossNumberDirection;
  row: number;
  col: number;
  length: number;
}

// Curated 100%-connected, 180°-symmetric crossword masks where every run has length 2..4
const SUPPORT_MASKS: readonly (readonly string[])[] = [
  [
    '...###',
    '.#....',
    '...#.#',
    '#.#...',
    '....#.',
    '###...',
  ],
  // Transpose of mask 1 for fresh visual silhouette across seeds
  [
    '...#.#',
    '.#..#.',
    '...#..',
    '#.#...',
    '#..#..',
    '#.###.',
  ].slice(0, 0), // replaced cleanly below via transpose helper
].filter((m) => m.length > 0);

const CORE_MASKS: readonly (readonly string[])[] = [
  [
    '....#..',
    '.#####.',
    '...#...',
    '##...##',
    '...#...',
    '.#####.',
    '..#....',
  ],
  [
    '...#...',
    '.#####.',
    '...#...',
    '##...##',
    '...#...',
    '.#####.',
    '...#...',
  ],
];

const CHALLENGE_MASKS: readonly (readonly string[])[] = [
  [
    '....#####',
    '.##.#####',
    '....#....',
    '###...##.',
    '####.####',
    '.##...###',
    '....#....',
    '#####.##.',
    '#####....',
  ],
];

function transposeMask(mask: readonly string[]): string[] {
  const rows = mask.length;
  const cols = mask[0].length;
  const out: string[] = [];
  for (let c = 0; c < cols; c++) {
    let row = '';
    for (let r = 0; r < rows; r++) {
      row += mask[r][c];
    }
    out.push(row);
  }
  return out;
}

function mirrorHorizontal(mask: readonly string[]): string[] {
  return mask.map((row) => row.split('').reverse().join(''));
}

function selectMask(tier: DifficultyTier, rng: Rng): string[] {
  const baseList =
    tier === 'support'
      ? SUPPORT_MASKS
      : tier === 'core'
        ? CORE_MASKS
        : CHALLENGE_MASKS;
  let mask = [...rng.pick(baseList)];
  if (rng.bool(0.5)) mask = transposeMask(mask);
  if (rng.bool(0.5)) mask = mirrorHorizontal(mask);
  return mask;
}

function extractSlots(mask: readonly string[]): {
  slots: RawSlot[];
  clueNumbers: (number | null)[][];
} {
  const rows = mask.length;
  const cols = mask[0].length;
  const clueNumbers: (number | null)[][] = Array.from({ length: rows }, () =>
    Array<number | null>(cols).fill(null),
  );
  const slots: RawSlot[] = [];
  let nextNum = 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c] === '#') continue;

      const startsAcross =
        (c === 0 || mask[r][c - 1] === '#') &&
        c + 1 < cols &&
        mask[r][c + 1] !== '#';
      const startsDown =
        (r === 0 || mask[r - 1][c] === '#') &&
        r + 1 < rows &&
        mask[r + 1][c] !== '#';

      if (!startsAcross && !startsDown) continue;

      const num = nextNum++;
      clueNumbers[r][c] = num;

      if (startsAcross) {
        let len = 0;
        while (c + len < cols && mask[r][c + len] !== '#') len++;
        slots.push({ number: num, direction: 'across', row: r, col: c, length: len });
      }
      if (startsDown) {
        let len = 0;
        while (r + len < rows && mask[r + len][c] !== '#') len++;
        slots.push({ number: num, direction: 'down', row: r, col: c, length: len });
      }
    }
  }

  return { slots, clueNumbers };
}

function fmtInt(n: number): string {
  return Math.trunc(n).toLocaleString('en-US');
}

function findNiceFactor(n: number, rng: Rng): number | null {
  const factors: number[] = [];
  for (let f = 3; f <= 12; f++) {
    if (n % f === 0 && n / f >= 4) {
      factors.push(f);
    }
  }
  return factors.length > 0 ? rng.pick(factors) : null;
}

/**
 * Generates a concise Grade 4/5 unit-aligned math clue whose exact integer answer is `target` (10..9999).
 */
function buildClueForTarget(
  target: number,
  unitId: CurriculumUnitId,
  tier: DifficultyTier,
  rng: Rng,
  usedPrompts: Set<string>,
): { prompt: string; outcomeCode: string } {
  const unit = getUnitById(unitId);
  const fallbackCode = unit.outcomeCodes[0];

  const makeCandidates = (): Array<{ prompt: string; outcomeCode: string }> => {
    const list: Array<{ prompt: string; outcomeCode: string }> = [];

    // Unit-tailored authentic clues first
    switch (unitId) {
      case 'G4-U1':
      case 'G5-U1': {
        const code = unitId === 'G4-U1' ? 'NAN404' : 'NAN504';
        // Expanded form
        const digits = String(target).split('').map(Number);
        const expandedParts: string[] = [];
        for (let i = 0; i < digits.length; i++) {
          const place = 10 ** (digits.length - 1 - i);
          if (digits[i] > 0) expandedParts.push(fmtInt(digits[i] * place));
        }
        if (expandedParts.length >= 2) {
          list.push({ prompt: expandedParts.join(' + '), outcomeCode: code });
        }
        // More / less than by 100 or 1000
        const step = target >= 1200 ? 1000 : target >= 120 ? 100 : 10;
        const add = rng.bool();
        list.push({
          prompt: add
            ? `${fmtInt(step)} more than ${fmtInt(target - step)}`
            : `${fmtInt(step)} less than ${fmtInt(target + step)}`,
          outcomeCode: code,
        });
        // Square + offset for Grade 5 (NAN510)
        if (unitId === 'G5-U1' && target >= 20 && target <= 300) {
          const sq = Math.min(12, Math.max(3, Math.floor(Math.sqrt(target - 5))));
          const rem = target - sq * sq;
          if (rem > 0) {
            list.push({ prompt: `${sq}² + ${rem}`, outcomeCode: 'NAN510' });
          }
        }
        // Double / half
        if (target % 2 === 0) {
          list.push({ prompt: `Double ${fmtInt(target / 2)}`, outcomeCode: code });
        }
        list.push({ prompt: `Half of ${fmtInt(target * 2)}`, outcomeCode: code });
        break;
      }

      case 'G4-U2':
      case 'G5-U2': {
        const addCode = unitId === 'G4-U2' ? 'NAO409' : 'NAO512';
        const mulCode = unitId === 'G4-U2' ? 'NAO410' : 'NAO513';
        const divCode = unitId === 'G4-U2' ? 'NAO411' : 'NAO514';
        const f = findNiceFactor(target, rng);
        if (f !== null) {
          list.push({ prompt: `${fmtInt(target / f)} × ${f}`, outcomeCode: mulCode });
        }
        if (unitId === 'G5-U2' && target >= 25 && target <= 500) {
          const m1 = rng.int(4, 12);
          const m2 = Math.max(2, Math.min(15, Math.floor((target - 5) / m1)));
          const rem = target - m1 * m2;
          if (rem > 0) {
            list.push({ prompt: `${m1} × ${m2} + ${rem}`, outcomeCode: 'NAO515' });
          }
        }
        const div = rng.int(3, 8);
        if (target * div <= 9999) {
          list.push({ prompt: `${fmtInt(target * div)} ÷ ${div}`, outcomeCode: divCode });
        }
        const part = rng.int(Math.max(5, Math.floor(target * 0.2)), Math.max(6, Math.floor(target * 0.65)));
        list.push({ prompt: `${fmtInt(part)} + ${fmtInt(target - part)}`, outcomeCode: addCode });
        const extra = rng.int(12, Math.min(850, Math.max(25, Math.floor(target * 0.5))));
        list.push({ prompt: `${fmtInt(target + extra)} − ${fmtInt(extra)}`, outcomeCode: addCode });
        break;
      }

      case 'G4-U3':
      case 'G5-U3': {
        const fracCode = unitId === 'G4-U3' ? 'NAF417' : 'NAF520';
        const d = rng.pick([2, 3, 4, 5]);
        list.push({ prompt: `1/${d} of ${fmtInt(target * d)}`, outcomeCode: fracCode });
        if (target % 2 === 0) {
          list.push({ prompt: `2/3 of ${fmtInt((target / 2) * 3)}`, outcomeCode: fracCode });
        }
        if (target % 3 === 0) {
          list.push({ prompt: `3/4 of ${fmtInt((target / 3) * 4)}`, outcomeCode: fracCode });
        }
        if (target % 5 === 0) {
          list.push({ prompt: `5/6 of ${fmtInt((target / 5) * 6)}`, outcomeCode: fracCode });
        }
        break;
      }

      case 'G4-U4':
      case 'G5-U4': {
        const decCode = unitId === 'G4-U4' ? 'NAF418' : 'NAF523';
        const moneyCode = unitId === 'G4-U4' ? 'NAF421' : 'NAF522';
        list.push({
          prompt: `${formatDecimal(target / 10, 1)} × 10`,
          outcomeCode: decCode,
        });
        list.push({
          prompt: `${formatDecimal(target / 100, 2)} × 100`,
          outcomeCode: decCode,
        });
        const a = rng.int(4, Math.max(5, Math.floor(target * 0.55)));
        const b = target - a;
        list.push({
          prompt: `${a - 0.5} + ${b + 0.5}`,
          outcomeCode: moneyCode,
        });
        const extra = rng.int(15, 250);
        list.push({
          prompt: `MVR ${fmtInt(target + extra)} − MVR ${fmtInt(extra)} (in MVR)`,
          outcomeCode: moneyCode,
        });
        break;
      }

      case 'G4-U5':
      case 'G5-U5': {
        const mCode = unitId === 'G4-U5' ? 'MGM422' : 'MGM525';
        const aCode = unitId === 'G4-U5' ? 'MGM423' : 'MGM526';
        if (target >= 100 && target <= 999) {
          list.push({
            prompt: `${formatDecimal(target / 100, 2)} m in cm`,
            outcomeCode: mCode,
          });
        }
        if (target >= 1000) {
          list.push({
            prompt: `${formatDecimal(target / 1000, 3)} km in m`,
            outcomeCode: mCode,
          });
        }
        if (target >= 65 && target <= 420) {
          const hrs = Math.floor(target / 60);
          const mins = target % 60;
          list.push({
            prompt: `${hrs} h ${mins} min in minutes`,
            outcomeCode: unitId === 'G4-U5' ? 'MGT426' : 'MGM528',
          });
        }
        if (target % 2 === 0 && target >= 16 && target <= 400) {
          const half = target / 2;
          const w = rng.int(3, Math.max(4, Math.floor(half * 0.4)));
          const l = half - w;
          list.push({
            prompt: `Perimeter of ${l} cm × ${w} cm rect. (cm)`,
            outcomeCode: aCode,
          });
        }
        const f = findNiceFactor(target, rng);
        if (f !== null && target / f <= 40) {
          list.push({
            prompt: `Area of ${target / f} cm × ${f} cm rect. (cm²)`,
            outcomeCode: aCode,
          });
        }
        break;
      }

      case 'G4-U6':
      case 'G5-U6': {
        const angCode = unitId === 'G4-U6' ? 'MGP430' : 'MGP531';
        if (target >= 15 && target <= 165) {
          list.push({
            prompt: `Straight-line angle: 180° − ${180 - target}° (°)`,
            outcomeCode: angCode,
          });
        }
        if (target >= 185 && target <= 345) {
          list.push({
            prompt: `Full-turn angle: 360° − ${360 - target}° (°)`,
            outcomeCode: angCode,
          });
        }
        if (target % 4 === 0 && target >= 16) {
          list.push({
            prompt: `Perimeter of square with side ${target / 4}`,
            outcomeCode: unitId === 'G4-U6' ? 'MGS428' : 'MGS529',
          });
        }
        if (target % 3 === 0 && target >= 15) {
          list.push({
            prompt: `Perimeter of eq. triangle, side ${target / 3}`,
            outcomeCode: unitId === 'G4-U6' ? 'MGS428' : 'MGS529',
          });
        }
        break;
      }

      case 'G4-U7':
      case 'G5-U7': {
        const dCode = unitId === 'G4-U7' ? 'CDH432' : 'CDH534';
        const p1 = rng.int(Math.max(4, Math.floor(target * 0.25)), Math.max(5, Math.floor(target * 0.55)));
        const p2 = target - p1;
        list.push({
          prompt: `Two bars: ${fmtInt(p1)} and ${fmtInt(p2)}. Total?`,
          outcomeCode: dCode,
        });
        const spread = rng.int(4, Math.min(45, Math.max(6, Math.floor(target * 0.25))));
        list.push({
          prompt: `Halfway between ${fmtInt(target - spread)} and ${fmtInt(target + spread)}`,
          outcomeCode: unitId === 'G4-U7' ? 'CDH433' : 'CDH534',
        });
        const f = findNiceFactor(target, rng);
        if (f !== null) {
          list.push({
            prompt: `Bar of ${target / f} units (1 unit = ${f})`,
            outcomeCode: dCode,
          });
        }
        break;
      }

      case 'G4-U8':
      case 'G5-U8': {
        const mpsCode = unitId === 'G4-U8' ? 'MPS402' : 'MPS501';
        const c = rng.int(12, Math.min(250, Math.max(20, Math.floor(target * 0.45))));
        const a = rng.int(10, Math.max(15, Math.floor((target + c) * 0.55)));
        const b = target + c - a;
        list.push({
          prompt: `${fmtInt(a)} + ${fmtInt(b)} = ? + ${fmtInt(c)}`,
          outcomeCode: mpsCode,
        });
        const k = rng.int(4, 24);
        if (target % 2 === 0) {
          list.push({
            prompt: `Double ${fmtInt((target - 2 * k) / 2)} + ${2 * k}`,
            outcomeCode: mpsCode,
          });
        }
        if (target % 3 === 0 && target >= 18) {
          const mid = target / 3;
          list.push({
            prompt: `Sum: ${mid - 1} + ${mid} + ${mid + 1}`,
            outcomeCode: unitId === 'G4-U8' ? 'MPS403' : 'MPS503',
          });
        }
        break;
      }
    }

    // Universal Grade 4/5 arithmetic fallbacks (always exact = target!)
    const partA = rng.int(
      Math.max(4, Math.floor(target * 0.22)),
      Math.max(5, Math.floor(target * 0.68)),
    );
    const partB = target - partA;
    list.push({
      prompt: `${fmtInt(partA)} + ${fmtInt(partB)}`,
      outcomeCode: fallbackCode,
    });

    const subAdd = rng.int(
      tier === 'support' ? 11 : 24,
      Math.min(950, Math.max(35, Math.floor(target * 0.65))),
    );
    list.push({
      prompt: `${fmtInt(target + subAdd)} − ${fmtInt(subAdd)}`,
      outcomeCode: fallbackCode,
    });

    const mult = rng.int(2, 6);
    list.push({
      prompt: `${fmtInt(target * mult)} ÷ ${mult}`,
      outcomeCode: fallbackCode,
    });

    return list;
  };

  for (let retry = 0; retry < 12; retry++) {
    const candidates = makeCandidates();
    for (const c of candidates) {
      const norm = c.prompt.trim().toLowerCase();
      if (!usedPrompts.has(norm)) {
        usedPrompts.add(norm);
        return c;
      }
    }
  }

  const offset = 13 + usedPrompts.size;
  const fallback = `${fmtInt(target + offset)} − ${offset}`;
  usedPrompts.add(fallback.toLowerCase());
  return { prompt: fallback, outcomeCode: fallbackCode };
}

/**
 * Verifies that every Across & Down clue in a Cross-Number puzzle:
 * 1. Reads the exact digits stored in the grid (`10..9999`, zero leading zeros)
 * 2. Matches identical digits at every shared Across × Down intersection cell
 * 3. Contains no duplicate prompts
 */
export function verifyCrossNumberIntersections(puzzle: GeneratedCrossNumberPuzzle): {
  valid: boolean;
  intersectionCount: number;
  reason?: string;
} {
  const acrossDigitAt = new Map<string, number>();
  const prompts = new Set<string>();
  let intersectionCount = 0;

  for (const clue of puzzle.acrossClues) {
    if (clue.answer < 10 || clue.answer > 9999) {
      return { valid: false, intersectionCount, reason: `Out of range across answer ${clue.answer}` };
    }
    if (clue.answerText.startsWith('0')) {
      return { valid: false, intersectionCount, reason: `Leading zero in ${clue.answerText}` };
    }
    if (clue.answerText.length !== clue.length) {
      return { valid: false, intersectionCount, reason: `Length mismatch for ${clue.number}A` };
    }
    const pNorm = clue.prompt.trim().toLowerCase();
    if (prompts.has(pNorm)) {
      return { valid: false, intersectionCount, reason: `Duplicate prompt "${clue.prompt}"` };
    }
    prompts.add(pNorm);

    for (let i = 0; i < clue.length; i++) {
      const r = clue.row;
      const c = clue.col + i;
      const cell = puzzle.grid[r]?.[c];
      const expectedDigit = Number(clue.answerText[i]);
      if (!cell || cell.blocked || cell.digit !== expectedDigit) {
        return { valid: false, intersectionCount, reason: `Grid mismatch at (${r},${c}) for ${clue.number}A` };
      }
      acrossDigitAt.set(`${r},${c}`, expectedDigit);
    }
  }

  for (const clue of puzzle.downClues) {
    if (clue.answer < 10 || clue.answer > 9999) {
      return { valid: false, intersectionCount, reason: `Out of range down answer ${clue.answer}` };
    }
    if (clue.answerText.startsWith('0')) {
      return { valid: false, intersectionCount, reason: `Leading zero in ${clue.answerText}` };
    }
    if (clue.answerText.length !== clue.length) {
      return { valid: false, intersectionCount, reason: `Length mismatch for ${clue.number}D` };
    }
    const pNorm = clue.prompt.trim().toLowerCase();
    if (prompts.has(pNorm)) {
      return { valid: false, intersectionCount, reason: `Duplicate prompt "${clue.prompt}"` };
    }
    prompts.add(pNorm);

    for (let i = 0; i < clue.length; i++) {
      const r = clue.row + i;
      const c = clue.col;
      const cell = puzzle.grid[r]?.[c];
      const expectedDigit = Number(clue.answerText[i]);
      if (!cell || cell.blocked || cell.digit !== expectedDigit) {
        return { valid: false, intersectionCount, reason: `Grid mismatch at (${r},${c}) for ${clue.number}D` };
      }
      const key = `${r},${c}`;
      if (acrossDigitAt.has(key)) {
        if (acrossDigitAt.get(key) !== expectedDigit) {
          return { valid: false, intersectionCount, reason: `Intersection conflict at (${r},${c})` };
        }
        intersectionCount += 1;
      }
    }
  }

  if (intersectionCount === 0) {
    return { valid: false, intersectionCount, reason: 'No Across/Down intersections found' };
  }
  return { valid: true, intersectionCount };
}

/**
 * Generates an interlocking monochrome Cross-Number Math Crossword aligned to the
 * active Grade & NIE Unit, with guaranteed matching intersection digits.
 */
export function generateCrossNumberPuzzle(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  seed: string;
}): GeneratedCrossNumberPuzzle {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const rng = createRng(
    `${normalizedSeed}-CROSSNUM-${options.unitId}-${options.tier}`,
  );

  const mask = selectMask(options.tier, rng);
  const rows = mask.length;
  const cols = mask[0].length;
  const { slots, clueNumbers } = extractSlots(mask);

  // Track which cells start any Across or Down slot so they NEVER receive digit 0
  const leadingCells = new Set<string>();
  for (const s of slots) {
    leadingCells.add(`${s.row},${s.col}`);
  }

  // Fill every white cell with a single digit (1..9 for leading cells, 0..9 otherwise)
  const digits: (number | null)[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (__, c) => {
      if (mask[r][c] === '#') return null;
      const isLeading = leadingCells.has(`${r},${c}`);
      return isLeading ? rng.int(1, 9) : rng.int(0, 9);
    }),
  );

  const grid: CrossNumberCell[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (__, c) => ({
      row: r,
      col: c,
      blocked: mask[r][c] === '#',
      digit: digits[r][c],
      clueNumber: clueNumbers[r][c],
    })),
  );

  const usedPrompts = new Set<string>();
  const acrossClues: CrossNumberClue[] = [];
  const downClues: CrossNumberClue[] = [];

  for (const slot of slots) {
    let ansText = '';
    for (let i = 0; i < slot.length; i++) {
      const r = slot.direction === 'down' ? slot.row + i : slot.row;
      const c = slot.direction === 'across' ? slot.col + i : slot.col;
      ansText += String(digits[r][c]);
    }
    const ansNum = Number(ansText);
    const { prompt, outcomeCode } = buildClueForTarget(
      ansNum,
      options.unitId,
      options.tier,
      rng,
      usedPrompts,
    );

    const clue: CrossNumberClue = {
      number: slot.number,
      direction: slot.direction,
      row: slot.row,
      col: slot.col,
      length: slot.length,
      answer: ansNum,
      answerText: ansText,
      prompt,
      outcomeCode,
    };

    if (slot.direction === 'across') {
      acrossClues.push(clue);
    } else {
      downClues.push(clue);
    }
  }

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    rows,
    cols,
    grid,
    acrossClues,
    downClues,
  };
}
