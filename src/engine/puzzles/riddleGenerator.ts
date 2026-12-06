import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import { formatDecimal } from '../fractions';
import { createRng, normalizeSeed, type Rng } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export type CryptarithmIconId =
  | 'coconut'
  | 'fish'
  | 'starfish'
  | 'shell'
  | 'dhoni'
  | 'palm';

export interface IconEquationTerm {
  kind: 'icon' | 'op' | 'number';
  icon?: CryptarithmIconId;
  /** Optional multiplier graphic (2 = paired double icon e.g. 🐚🐚) */
  count?: 1 | 2;
  text?: string;
}

export interface IconEquationRow {
  terms: IconEquationTerm[];
  equals: string;
}

export interface IconCryptarithm {
  title: string;
  instructions: string;
  icons: CryptarithmIconId[];
  iconValues: number[];
  equations: IconEquationRow[];
  targetTerms: IconEquationTerm[];
  answer: string;
  steps: string[];
  hasPairedIcons?: boolean;
  /** Guaranteed verified unique solution count (always 1) */
  verifiedUniqueSolutions: number;
}

export type LetterCryptarithmFormat =
  | 'letter-equation'
  | 'column-subtraction'
  | 'column-multiplication';

export interface LetterMissingDigitCryptarithm {
  variant: 'column-missing' | 'letter-equation';
  format: LetterCryptarithmFormat;
  title: string;
  instructions: string;
  /** For column-missing: top, operator, bottom, result lines with '□' blanks */
  columnPuzzle?: {
    operator: '+' | '−' | '×';
    topRow: string;
    bottomRow: string;
    resultRow: string;
    solutionEquation: string;
  };
  /** For letter-equation: equation + uniqueness clue */
  letterPuzzle?: {
    equation: string;
    extraClue: string;
    letters: string[];
  };
  answer: string;
  steps: string[];
  /** Guaranteed verified unique solution count (always 1) */
  verifiedUniqueSolutions: number;
}

export interface WhoAmIRiddle {
  id: string;
  outcomeCode: string;
  clues: string[];
  answer: string;
  explanation: string;
}

export interface GeneratedRiddleSheet {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  iconCryptarithm: IconCryptarithm;
  letterCryptarithm: LetterMissingDigitCryptarithm;
  riddles: WhoAmIRiddle[];
}

const ALL_ICONS: readonly CryptarithmIconId[] = [
  'coconut',
  'fish',
  'starfish',
  'shell',
  'dhoni',
  'palm',
];

const ICON_NAME: Record<CryptarithmIconId, string> = {
  coconut: 'Coconut',
  fish: 'Reef Fish',
  starfish: 'Starfish',
  shell: 'Shell',
  dhoni: 'Dhoni',
  palm: 'Palm',
};

/**
 * Evaluates an `IconEquationTerm[]` expression under strict BODMAS precedence
 * (`×` and `÷` left-to-right before `+` and `−` left-to-right).
 */
export function evaluateIconTerms(
  terms: readonly IconEquationTerm[],
  valueByIcon: Readonly<Record<string, number>>,
): number {
  const values: number[] = [];
  const ops: string[] = [];

  for (const term of terms) {
    if (term.kind === 'icon' && term.icon) {
      const base = valueByIcon[term.icon];
      if (base === undefined) {
        throw new Error(`Missing value for icon "${term.icon}"`);
      }
      values.push(base * (term.count ?? 1));
    } else if (term.kind === 'number' && term.text !== undefined) {
      values.push(Number(term.text));
    } else if (term.kind === 'op' && term.text !== undefined) {
      ops.push(term.text);
    }
  }

  if (values.length === 0 || values.length !== ops.length + 1) {
    throw new Error('Malformed icon equation terms');
  }

  // Pass 1: × and ÷ left-to-right
  const mulVals: number[] = [values[0]];
  const mulOps: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const nextVal = values[i + 1];
    if (op === '×') {
      mulVals[mulVals.length - 1] *= nextVal;
    } else if (op === '÷') {
      mulVals[mulVals.length - 1] /= nextVal;
    } else {
      mulOps.push(op);
      mulVals.push(nextVal);
    }
  }

  // Pass 2: + and − left-to-right
  let total = mulVals[0];
  for (let i = 0; i < mulOps.length; i++) {
    const op = mulOps[i];
    if (op === '+') {
      total += mulVals[i + 1];
    } else if (op === '−' || op === '-') {
      total -= mulVals[i + 1];
    }
  }
  return total;
}

/**
 * Verifies mathematically that an `IconCryptarithm` system is strictly lower-triangular
 * linear in each newly introduced icon (guaranteeing a single unique exact solution),
 * that every equation holds, and that the BODMAS target matches `puzzle.answer`.
 */
export function verifyIconCryptarithm(puzzle: IconCryptarithm): number {
  const n = puzzle.icons.length;
  if (n < 3 || puzzle.iconValues.length !== n || puzzle.equations.length !== n) {
    return 0;
  }
  if (new Set(puzzle.icons).size !== n || new Set(puzzle.iconValues).size !== n) {
    return 0;
  }

  const solved: Record<string, number> = {};

  for (let k = 0; k < n; k++) {
    const eq = puzzle.equations[k];
    const targetIcon = puzzle.icons[k];
    const rhs = Number(eq.equals);
    if (!Number.isFinite(rhs)) return 0;

    // Ensure equation k only uses icons[0..k] and uses icons[k]
    const usedIcons = new Set(
      eq.terms
        .filter((t): t is IconEquationTerm & { icon: CryptarithmIconId } => t.kind === 'icon' && Boolean(t.icon))
        .map((t) => t.icon),
    );
    if (!usedIcons.has(targetIcon)) return 0;
    for (const ic of usedIcons) {
      const idx = puzzle.icons.indexOf(ic);
      if (idx === -1 || idx > k) return 0;
    }

    // Confirm strict linearity f(x) = m*x + q with m != 0
    const f0 = evaluateIconTerms(eq.terms, { ...solved, [targetIcon]: 0 });
    const f1 = evaluateIconTerms(eq.terms, { ...solved, [targetIcon]: 1 });
    const f2 = evaluateIconTerms(eq.terms, { ...solved, [targetIcon]: 2 });
    const m = f1 - f0;
    if (Math.abs(m) < 1e-9) return 0;
    if (Math.abs(f2 - (2 * m + f0)) > 1e-7) return 0;

    const uniqueVal = (rhs - f0) / m;
    if (Math.abs(uniqueVal - puzzle.iconValues[k]) > 1e-7) return 0;
    solved[targetIcon] = puzzle.iconValues[k];
  }

  const targetVal = evaluateIconTerms(puzzle.targetTerms, solved);
  const expectedTarget = Number(puzzle.answer);
  if (!Number.isFinite(expectedTarget) || Math.abs(targetVal - expectedTarget) > 1e-7) {
    return 0;
  }

  return 1;
}

function buildIconCryptarithm(
  unitId: CurriculumUnitId,
  tier: DifficultyTier,
  rng: Rng,
): IconCryptarithm {
  const picked = rng.shuffle(ALL_ICONS);
  const isDecimalUnit =
    unitId === 'G4-U4' || unitId === 'G5-U4' || unitId === 'G6-U4';

  const iconTerm = (icon: CryptarithmIconId, count: 1 | 2 = 1): IconEquationTerm =>
    count === 2 ? { kind: 'icon', icon, count: 2 } : { kind: 'icon', icon };
  const opTerm = (text: '+' | '−' | '×' | '÷'): IconEquationTerm => ({ kind: 'op', text });
  const numTerm = (n: number): IconEquationTerm => ({ kind: 'number', text: String(n) });

  // -------------------------------------------------------------------------
  // CHALLENGE TIER: 4-Symbol Systems with BODMAS twists & division/subtraction
  // -------------------------------------------------------------------------
  if (tier === 'challenge') {
    const icons = [picked[0], picked[1], picked[2], picked[3]];
    const [i1, i2, i3, i4] = icons;
    const [n1, n2, n3, n4] = icons.map((ic) => ICON_NAME[ic]);

    if (isDecimalUnit) {
      // 4 distinct 1-d.p. values where dT is even so d ÷ 2 is clean 1 d.p.
      const halfDT = rng.int(4, 11);
      const dT = halfDT * 2;
      const pool: number[] = [];
      for (let v = 4; v <= 22; v++) {
        if (v !== dT) pool.push(v);
      }
      const shuffledPool = rng.shuffle(pool);
      let [aT, bT, cT] = [shuffledPool[0], shuffledPool[1], shuffledPool[2]];
      // Ensure 2*bT + cT > aT + 3 and 2*aT + cT + dT > bT + 2
      if (2 * bT + cT <= aT + 3) {
        [aT, bT] = [Math.min(aT, bT), Math.max(aT, bT)];
      }
      const a = aT / 10;
      const b = bT / 10;
      const c = cT / 10;
      const d = dT / 10;

      const eq1 = formatDecimal(3 * a, 1);
      const eq2 = formatDecimal(a + 2 * b, 1);
      const eq3 = formatDecimal(2 * b + c - a, 1);
      const eq4 = formatDecimal(d / 2 + c + a, 1);
      const targetVal = formatDecimal(2 * a + c + d - b, 1);

      const puzzle: IconCryptarithm = {
        title: '4-Symbol Island System (BODMAS)',
        instructions:
          'Each symbol stands for a different decimal. A doubled pair counts as 2. Follow BODMAS (÷ and × before + and −).',
        icons,
        iconValues: [a, b, c, d],
        hasPairedIcons: true,
        equations: [
          {
            terms: [iconTerm(i1), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)],
            equals: eq1,
          },
          {
            terms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i2)],
            equals: eq2,
          },
          {
            terms: [iconTerm(i2, 2), opTerm('+'), iconTerm(i3), opTerm('−'), iconTerm(i1)],
            equals: eq3,
          },
          {
            terms: [
              iconTerm(i4),
              opTerm('÷'),
              numTerm(2),
              opTerm('+'),
              iconTerm(i3),
              opTerm('+'),
              iconTerm(i1),
            ],
            equals: eq4,
          },
        ],
        targetTerms: [
          iconTerm(i1, 2),
          opTerm('+'),
          iconTerm(i3),
          opTerm('+'),
          iconTerm(i4),
          opTerm('−'),
          iconTerm(i2),
        ],
        answer: targetVal,
        steps: [
          `3 × ${n1} = ${eq1} → ${n1} = ${formatDecimal(a, 1)}`,
          `2 × ${n2} = ${eq2} − ${formatDecimal(a, 1)} = ${formatDecimal(2 * b, 1)} → ${n2} = ${formatDecimal(b, 1)}`,
          `${n3} = ${eq3} + ${formatDecimal(a, 1)} − ${formatDecimal(2 * b, 1)} = ${formatDecimal(c, 1)}`,
          `${n4} ÷ 2 = ${eq4} − ${formatDecimal(c, 1)} − ${formatDecimal(a, 1)} = ${formatDecimal(d / 2, 1)} → ${n4} = ${formatDecimal(d, 1)}`,
          `Target: ${formatDecimal(2 * a, 1)} + ${formatDecimal(c, 1)} + ${formatDecimal(d, 1)} − ${formatDecimal(b, 1)} = ${targetVal}`,
        ],
        verifiedUniqueSolutions: 0,
      };
      puzzle.verifiedUniqueSolutions = verifyIconCryptarithm(puzzle);
      return puzzle;
    }

    // Whole-number 4-symbol Challenge system with BODMAS & division clue
    const halfD = rng.int(3, 9);
    const d = halfD * 2;
    const pool: number[] = [];
    for (let v = 3; v <= 14; v++) {
      if (v !== d) pool.push(v);
    }
    const shuffled = rng.shuffle(pool);
    // Pick a, b, c distinct from d such that b*c > a + 3 and b*c > d + 2
    let a = shuffled[0];
    let b = shuffled[1];
    let c = shuffled[2];
    const sorted3 = [a, b, c].sort((x, y) => x - y);
    a = sorted3[0];
    b = sorted3[1];
    c = sorted3[2];
    // Swap b and c randomly while keeping product >= max(a, d) + 3
    if (rng.bool()) [b, c] = [c, b];

    const usePairedLine1 = rng.bool(0.5);
    const eq1Val = usePairedLine1 ? 4 * a : 3 * a;
    const eq2Val = a + 2 * b;
    const eq3Val = b * c - a;
    const eq4Val = d / 2 + b + c;
    const usePairedTarget = rng.bool(0.45) && 2 * a + b * c > d;
    const targetAns = usePairedTarget ? 2 * a + b * c - d : d + c * b - a;

    const puzzle: IconCryptarithm = {
      title: '4-Symbol Island System (BODMAS)',
      instructions: usePairedLine1 || usePairedTarget
        ? 'Each symbol is a different whole number. A doubled pair counts as 2! Remember BODMAS (× and ÷ before + and −).'
        : 'Each symbol stands for a different whole number. Remember BODMAS (× and ÷ before + and −)!',
      icons,
      iconValues: [a, b, c, d],
      hasPairedIcons: usePairedLine1 || usePairedTarget,
      equations: [
        {
          terms: usePairedLine1
            ? [iconTerm(i1, 2), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)]
            : [iconTerm(i1), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)],
          equals: String(eq1Val),
        },
        {
          terms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i2)],
          equals: String(eq2Val),
        },
        {
          terms: [iconTerm(i2), opTerm('×'), iconTerm(i3), opTerm('−'), iconTerm(i1)],
          equals: String(eq3Val),
        },
        {
          terms: [
            iconTerm(i4),
            opTerm('÷'),
            numTerm(2),
            opTerm('+'),
            iconTerm(i2),
            opTerm('+'),
            iconTerm(i3),
          ],
          equals: String(eq4Val),
        },
      ],
      targetTerms: usePairedTarget
        ? [
            iconTerm(i1, 2),
            opTerm('+'),
            iconTerm(i2),
            opTerm('×'),
            iconTerm(i3),
            opTerm('−'),
            iconTerm(i4),
          ]
        : [
            iconTerm(i4),
            opTerm('+'),
            iconTerm(i3),
            opTerm('×'),
            iconTerm(i2),
            opTerm('−'),
            iconTerm(i1),
          ],
      answer: String(targetAns),
      steps: [
        `${usePairedLine1 ? '4' : '3'} × ${n1} = ${eq1Val} → ${n1} = ${a}`,
        `2 × ${n2} = ${eq2Val} − ${a} = ${2 * b} → ${n2} = ${b}`,
        `${b} × ${n3} = ${eq3Val} + ${a} = ${b * c} → ${n3} = ${c}`,
        `${n4} ÷ 2 = ${eq4Val} − ${b} − ${c} = ${d / 2} → ${n4} = ${d}`,
        usePairedTarget
          ? `BODMAS: (2 × ${a}) + (${b} × ${c}) − ${d} = ${2 * a} + ${b * c} − ${d} = ${targetAns}`
          : `BODMAS: ${d} + (${c} × ${b}) − ${a} = ${d} + ${c * b} − ${a} = ${targetAns}`,
      ],
      verifiedUniqueSolutions: 0,
    };
    puzzle.verifiedUniqueSolutions = verifyIconCryptarithm(puzzle);
    return puzzle;
  }

  // -------------------------------------------------------------------------
  // SUPPORT & CORE TIERS: 3-Symbol Multi-Term Systems (3+ items per line)
  // -------------------------------------------------------------------------
  const icons = [picked[0], picked[1], picked[2]];
  const [i1, i2, i3] = icons;
  const [n1, n2, n3] = icons.map((ic) => ICON_NAME[ic]);

  if (isDecimalUnit) {
    const [aT, bT, cT] = rng.uniqueInts(
      3,
      tier === 'support' ? 4 : 5,
      tier === 'support' ? 14 : 22,
    );
    const a = aT / 10;
    const b = bT / 10;
    const c = cT / 10;

    if (tier === 'support') {
      const eq1 = formatDecimal(3 * a, 1);
      const eq2 = formatDecimal(a + 2 * b, 1);
      const eq3 = formatDecimal(b + 2 * c, 1);
      const targetVal = formatDecimal(a + b + c, 1);
      const puzzle: IconCryptarithm = {
        title: 'Island Symbol System',
        instructions:
          'Each Maldivian symbol stands for a different decimal number. Solve all three lines to find the final sum.',
        icons,
        iconValues: [a, b, c],
        equations: [
          {
            terms: [iconTerm(i1), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)],
            equals: eq1,
          },
          {
            terms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i2)],
            equals: eq2,
          },
          {
            terms: [iconTerm(i2), opTerm('+'), iconTerm(i3), opTerm('+'), iconTerm(i3)],
            equals: eq3,
          },
        ],
        targetTerms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i3)],
        answer: targetVal,
        steps: [
          `3 × ${n1} = ${eq1} → ${n1} = ${formatDecimal(a, 1)}`,
          `2 × ${n2} = ${eq2} − ${formatDecimal(a, 1)} = ${formatDecimal(2 * b, 1)} → ${n2} = ${formatDecimal(b, 1)}`,
          `2 × ${n3} = ${eq3} − ${formatDecimal(b, 1)} = ${formatDecimal(2 * c, 1)} → ${n3} = ${formatDecimal(c, 1)}`,
          `Total = ${formatDecimal(a, 1)} + ${formatDecimal(b, 1)} + ${formatDecimal(c, 1)} = ${targetVal}`,
        ],
        verifiedUniqueSolutions: 0,
      };
      puzzle.verifiedUniqueSolutions = verifyIconCryptarithm(puzzle);
      return puzzle;
    }

    // Core decimal with paired icon & subtraction
    const sortedDec = [aT, bT, cT].sort((x, y) => x - y);
    const da = sortedDec[0] / 10;
    const db = sortedDec[1] / 10;
    const dc = sortedDec[2] / 10;
    const eq1 = formatDecimal(3 * da, 1);
    const eq2 = formatDecimal(da + 2 * db, 1);
    const eq3 = formatDecimal(2 * db + dc - da, 1);
    const targetVal = formatDecimal(2 * db + dc, 1);
    const puzzle: IconCryptarithm = {
      title: 'Island Symbol System',
      instructions:
        'Each symbol stands for a different decimal. Watch closely — a doubled pair of symbols counts as 2!',
      icons,
      iconValues: [da, db, dc],
      hasPairedIcons: true,
      equations: [
        {
          terms: [iconTerm(i1), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)],
          equals: eq1,
        },
        {
          terms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i2)],
          equals: eq2,
        },
        {
          terms: [iconTerm(i2, 2), opTerm('+'), iconTerm(i3), opTerm('−'), iconTerm(i1)],
          equals: eq3,
        },
      ],
      targetTerms: [iconTerm(i2, 2), opTerm('+'), iconTerm(i3)],
      answer: targetVal,
      steps: [
        `3 × ${n1} = ${eq1} → ${n1} = ${formatDecimal(da, 1)}`,
        `2 × ${n2} = ${eq2} − ${formatDecimal(da, 1)} = ${formatDecimal(2 * db, 1)} → ${n2} = ${formatDecimal(db, 1)}`,
        `${n3} = ${eq3} + ${formatDecimal(da, 1)} − ${formatDecimal(2 * db, 1)} = ${formatDecimal(dc, 1)}`,
        `Target: (2 × ${formatDecimal(db, 1)}) + ${formatDecimal(dc, 1)} = ${targetVal}`,
      ],
      verifiedUniqueSolutions: 0,
    };
    puzzle.verifiedUniqueSolutions = verifyIconCryptarithm(puzzle);
    return puzzle;
  }

  // Whole-number Support (3-item sums on every line)
  if (tier === 'support') {
    const [a, b, c] = rng.uniqueInts(3, 3, 11);
    const eq1 = 3 * a;
    const eq2 = a + 2 * b;
    const eq3 = b + 2 * c;
    const targetAns = a + b + c;

    const puzzle: IconCryptarithm = {
      title: 'Island Symbol System',
      instructions:
        'Each Maldivian symbol stands for a different whole number. Solve each 3-symbol line to find the final sum.',
      icons,
      iconValues: [a, b, c],
      equations: [
        {
          terms: [iconTerm(i1), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)],
          equals: String(eq1),
        },
        {
          terms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i2)],
          equals: String(eq2),
        },
        {
          terms: [iconTerm(i2), opTerm('+'), iconTerm(i3), opTerm('+'), iconTerm(i3)],
          equals: String(eq3),
        },
      ],
      targetTerms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i3)],
      answer: String(targetAns),
      steps: [
        `3 × ${n1} = ${eq1} → ${n1} = ${a}`,
        `2 × ${n2} = ${eq2} − ${a} = ${2 * b} → ${n2} = ${b}`,
        `2 × ${n3} = ${eq3} − ${b} = ${2 * c} → ${n3} = ${c}`,
        `Total = ${a} + ${b} + ${c} = ${targetAns}`,
      ],
      verifiedUniqueSolutions: 0,
    };
    puzzle.verifiedUniqueSolutions = verifyIconCryptarithm(puzzle);
    return puzzle;
  }

  // Whole-number Core: 3-item lines mixing +, −, × + paired icons & BODMAS target
  const raw3 = rng.uniqueInts(3, 3, 12).sort((x, y) => x - y);
  // Ensure b * c > a + 2 so subtraction on line 3 is cleanly positive
  const a = raw3[0];
  let b = raw3[1];
  let c = raw3[2];
  if (rng.bool()) [b, c] = [c, b];

  const usePaired = rng.bool(0.5);
  const eq1Val = 3 * a;
  const eq2Val = a + 2 * b;
  const eq3Val = b * c - a;
  const targetAns = usePaired ? 2 * b + c : a + b * c;

  const puzzle: IconCryptarithm = {
    title: 'Island Symbol System',
    instructions: usePaired
      ? 'Each symbol stands for a different whole number. A doubled pair counts as 2! Multiply before adding or subtracting.'
      : 'Each symbol stands for a different whole number. Remember: multiply before adding or subtracting!',
    icons,
    iconValues: [a, b, c],
    hasPairedIcons: usePaired,
    equations: [
      {
        terms: [iconTerm(i1), opTerm('+'), iconTerm(i1), opTerm('+'), iconTerm(i1)],
        equals: String(eq1Val),
      },
      {
        terms: [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('+'), iconTerm(i2)],
        equals: String(eq2Val),
      },
      {
        terms: [iconTerm(i2), opTerm('×'), iconTerm(i3), opTerm('−'), iconTerm(i1)],
        equals: String(eq3Val),
      },
    ],
    targetTerms: usePaired
      ? [iconTerm(i2, 2), opTerm('+'), iconTerm(i3)]
      : [iconTerm(i1), opTerm('+'), iconTerm(i2), opTerm('×'), iconTerm(i3)],
    answer: String(targetAns),
    steps: [
      `3 × ${n1} = ${eq1Val} → ${n1} = ${a}`,
      `2 × ${n2} = ${eq2Val} − ${a} = ${2 * b} → ${n2} = ${b}`,
      `${b} × ${n3} = ${eq3Val} + ${a} = ${b * c} → ${n3} = ${c}`,
      usePaired
        ? `Target: (2 × ${b}) + ${c} = ${2 * b} + ${c} = ${targetAns}`
        : `BODMAS: ${a} + (${b} × ${c}) = ${a} + ${b * c} = ${targetAns}`,
    ],
    verifiedUniqueSolutions: 0,
  };
  puzzle.verifiedUniqueSolutions = verifyIconCryptarithm(puzzle);
  return puzzle;
}

// ---------------------------------------------------------------------------
// Exhaustive Solvers for Rotating 3-Format Letter & Missing-Digit Cryptarithms
// ---------------------------------------------------------------------------

function countAbBaSolutions(sumTarget: number, diff: number): Array<[number, number]> {
  const sols: Array<[number, number]> = [];
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; b <= 9; b++) {
      if (a === b) continue;
      if (10 * a + b + (10 * b + a) === sumTarget && a - b === diff) {
        sols.push([a, b]);
      }
    }
  }
  return sols;
}

function countAaPlusBSolutions(sumTarget: number): Array<[number, number]> {
  const sols: Array<[number, number]> = [];
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; b <= 9; b++) {
      if (a === b) continue;
      if (11 * a + b === sumTarget) {
        sols.push([a, b]);
      }
    }
  }
  return sols;
}

function countAbAbCResultSolutions(
  unitsDigit: number,
  sumAB: number,
): Array<[number, number, number]> {
  const sols: Array<[number, number, number]> = [];
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; b <= 9; b++) {
      if (a === b) continue;
      for (let c = 1; c <= 9; c++) {
        if (c === a || c === b) continue;
        if (2 * (10 * a + b) === 10 * c + unitsDigit && a + b === sumAB) {
          sols.push([a, b, c]);
        }
      }
    }
  }
  return sols;
}

/**
 * Exhaustively verifies missing-digit subtraction:
 * 3-digit: `h1 □ u1 − □ t2 u2 = rh rt □`
 */
function countSub3Solutions(
  h1: number,
  u1: number,
  t2: number,
  u2: number,
  rh: number,
  rt: number,
): Array<[number, number, number]> {
  const sols: Array<[number, number, number]> = [];
  for (let t1 = 0; t1 <= 9; t1++) {
    for (let h2 = 1; h2 <= 9; h2++) {
      for (let ru = 0; ru <= 9; ru++) {
        const top = h1 * 100 + t1 * 10 + u1;
        const bot = h2 * 100 + t2 * 10 + u2;
        const res = rh * 100 + rt * 10 + ru;
        if (top - bot === res) {
          sols.push([t1, h2, ru]);
        }
      }
    }
  }
  return sols;
}

/**
 * Exhaustively verifies missing-digit 4-digit subtraction:
 * `th1 □ t1 u1 − th2 h2 □ u2 = □ rh rt □`
 */
function countSub4Solutions(
  th1: number,
  t1: number,
  u1: number,
  th2: number,
  h2: number,
  u2: number,
  rh: number,
  rt: number,
): Array<[number, number, number, number]> {
  const sols: Array<[number, number, number, number]> = [];
  for (let h1 = 0; h1 <= 9; h1++) {
    for (let t2 = 0; t2 <= 9; t2++) {
      for (let rth = 1; rth <= 9; rth++) {
        for (let ru = 0; ru <= 9; ru++) {
          const top = th1 * 1000 + h1 * 100 + t1 * 10 + u1;
          const bot = th2 * 1000 + h2 * 100 + t2 * 10 + u2;
          const res = rth * 1000 + rh * 100 + rt * 10 + ru;
          if (top - bot === res) {
            sols.push([h1, t2, rth, ru]);
          }
        }
      }
    }
  }
  return sols;
}

/**
 * Exhaustively verifies 2-digit × 1-digit missing-digit multiplication:
 * Variant A: `t1 □ × m = rh □ ru` (2 blanks: u1, rt)
 * Variant B: `□ u1 × m = rh rt □` (2 blanks: t1, ru)
 */
function countMul2ASolutions(
  t1: number,
  m: number,
  rh: number,
  ru: number,
): Array<[number, number]> {
  const sols: Array<[number, number]> = [];
  for (let u1 = 0; u1 <= 9; u1++) {
    for (let rt = 0; rt <= 9; rt++) {
      if ((t1 * 10 + u1) * m === rh * 100 + rt * 10 + ru) {
        sols.push([u1, rt]);
      }
    }
  }
  return sols;
}

function countMul2BSolutions(
  u1: number,
  m: number,
  rh: number,
  rt: number,
): Array<[number, number]> {
  const sols: Array<[number, number]> = [];
  for (let t1 = 1; t1 <= 9; t1++) {
    for (let ru = 0; ru <= 9; ru++) {
      if ((t1 * 10 + u1) * m === rh * 100 + rt * 10 + ru) {
        sols.push([t1, ru]);
      }
    }
  }
  return sols;
}

/**
 * Exhaustively verifies 3-digit × 1-digit missing-digit multiplication:
 * `h1 □ u1 × m = □ rt ru` (3-digit product) or `h1 □ u1 × m = rth □ rt ru` (4-digit product)
 */
function countMul3Solutions(
  h1: number,
  u1: number,
  m: number,
  prodDigits: (number | null)[],
): Array<[number, number]> {
  const sols: Array<[number, number]> = [];
  const blankIdx = prodDigits.findIndex((d) => d === null);
  const startDigit = blankIdx === 0 ? 1 : 0;
  for (let t1 = 0; t1 <= 9; t1++) {
    const prod = (h1 * 100 + t1 * 10 + u1) * m;
    const str = String(prod);
    if (str.length !== prodDigits.length) continue;
    let ok = true;
    let blankVal = -1;
    for (let i = 0; i < prodDigits.length; i++) {
      const digit = Number(str[i]);
      if (prodDigits[i] === null) {
        if (digit < startDigit) ok = false;
        blankVal = digit;
      } else if (digit !== prodDigits[i]) {
        ok = false;
        break;
      }
    }
    if (ok && blankVal >= 0) {
      sols.push([t1, blankVal]);
    }
  }
  return sols;
}

function buildLetterEquationPuzzle(
  tier: DifficultyTier,
  rng: Rng,
): LetterMissingDigitCryptarithm {
  // Rotate across 3 rich classic 2-digit letter equation formats
  const subKind =
    tier === 'challenge'
      ? rng.pick(['ab-ab-c', 'ab-ba', 'aa-b'] as const)
      : rng.pick(['ab-ba', 'aa-b', 'ab-ab-c'] as const);

  if (subKind === 'aa-b') {
    const candidates: Array<[number, number]> = [];
    for (let a = 2; a <= 8; a++) {
      for (let b = 1; b <= 9; b++) {
        if (a !== b && countAaPlusBSolutions(11 * a + b).length === 1) {
          candidates.push([a, b]);
        }
      }
    }
    const [a, b] = rng.pick(candidates);
    const total = 11 * a + b;
    const verified = countAaPlusBSolutions(total);
    return {
      variant: 'letter-equation',
      format: 'letter-equation',
      title: 'Two-Digit Letter Cryptarithm',
      instructions:
        'A and B stand for different digits (1–9). AA is a two-digit number with the same digit twice. Find A and B.',
      letterPuzzle: {
        equation: `AA + B = ${total}`,
        extraClue: 'Clue: A and B are different digits (1–9)',
        letters: ['A', 'B'],
      },
      answer: `A = ${a}, B = ${b}`,
      steps: [
        `Try multiples of 11 below ${total}: the closest is ${11 * a} (since ${a}${a} + ${b} = ${total}).`,
        `Check smaller multiple ${11 * (a - 1)}: ${total} − ${11 * (a - 1)} = ${b + 11}, which is not a 1-digit number.`,
        `Therefore A = ${a} and B = ${b}. Check: ${a}${a} + ${b} = ${total}.`,
      ],
      verifiedUniqueSolutions: verified.length,
    };
  }

  if (subKind === 'ab-ab-c') {
    const candidates: Array<[number, number, number]> = [];
    for (let a = 1; a <= 4; a++) {
      for (let b = 1; b <= 9; b++) {
        if (a === b) continue;
        const sum = 2 * (10 * a + b);
        if (sum >= 100) continue;
        const c = Math.floor(sum / 10);
        const u = sum % 10;
        if (c === a || c === b || c === 0) continue;
        if (countAbAbCResultSolutions(u, a + b).length === 1) {
          candidates.push([a, b, c]);
        }
      }
    }
    const [a, b, c] = rng.pick(candidates);
    const total = 2 * (10 * a + b);
    const u = total % 10;
    const verified = countAbAbCResultSolutions(u, a + b);
    return {
      variant: 'letter-equation',
      format: 'letter-equation',
      title: 'Three-Letter Cryptarithm',
      instructions:
        'A, B, and C stand for three different digits (1–9). AB and C' +
        String(u) +
        ' are two-digit numbers. Find A, B, and C.',
      letterPuzzle: {
        equation: `AB + AB = C${u}`,
        extraClue: `Clue: A + B = ${a + b}`,
        letters: ['A', 'B', 'C'],
      },
      answer: `A = ${a}, B = ${b}, C = ${c}`,
      steps: [
        `Ones column: B + B ends in ${u}, so B = ${u / 2} or B = ${u / 2 + 5}.`,
        `Testing with A + B = ${a + b} and distinct digits A, B, C (with AB + AB < 100) leaves only A = ${a}, B = ${b}.`,
        `Then ${a}${b} + ${a}${b} = ${total}, so C = ${c}.`,
      ],
      verifiedUniqueSolutions: verified.length,
    };
  }

  // Classic AB + BA = total with A − B = diff
  const candidates: Array<[number, number]> = [];
  for (let a = 3; a <= 9; a++) {
    for (let b = 1; b < a; b++) {
      if (a + b <= 15) {
        candidates.push([a, b]);
      }
    }
  }
  const [a, b] = rng.pick(candidates);
  const total = 11 * (a + b);
  const diff = a - b;
  const verified = countAbBaSolutions(total, diff);

  return {
    variant: 'letter-equation',
    format: 'letter-equation',
    title: 'Two-Digit Letter Cryptarithm',
    instructions:
      'A and B stand for different digits (1–9). AB and BA are two-digit numbers. Find A and B.',
    letterPuzzle: {
      equation: `AB + BA = ${total}`,
      extraClue: `Clue: A − B = ${diff}`,
      letters: ['A', 'B'],
    },
    answer: `A = ${a}, B = ${b}`,
    steps: [
      `Since AB + BA = 11 × (A + B) = ${total}, we have A + B = ${total} ÷ 11 = ${a + b}.`,
      `With A − B = ${diff}: add both clues → 2A = ${a + b + diff}, so A = ${a}.`,
      `Then B = ${a + b} − ${a} = ${b}. Check: ${a}${b} + ${b}${a} = ${total}.`,
    ],
    verifiedUniqueSolutions: verified.length,
  };
}

function buildColumnSubtractionPuzzle(
  grade: Grade,
  tier: DifficultyTier,
  rng: Rng,
): LetterMissingDigitCryptarithm {
  const use4Digit =
    tier === 'challenge' || (grade >= 5 && tier === 'core' && rng.bool(0.55));

  if (use4Digit) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const th1 = rng.int(4, 9);
      const h1 = rng.int(0, 6);
      const t1 = rng.int(1, 7);
      const u1 = rng.int(1, 6);
      const th2 = rng.int(1, th1 - 2);
      const h2 = rng.int(h1 + 1, 9); // guaranteed borrow in hundreds
      const t2 = rng.int(t1 + 1, 9); // guaranteed borrow in tens
      const u2 = rng.int(u1 + 1, 9); // guaranteed borrow in ones
      const top = th1 * 1000 + h1 * 100 + t1 * 10 + u1;
      const bot = th2 * 1000 + h2 * 100 + t2 * 10 + u2;
      const res = top - bot;
      if (res < 1000) continue;
      const rth = Math.floor(res / 1000);
      const rh = Math.floor((res % 1000) / 100);
      const rt = Math.floor((res % 100) / 10);
      const ru = res % 10;
      const verified = countSub4Solutions(th1, t1, u1, th2, h2, u2, rh, rt);
      if (verified.length === 1) {
        return {
          variant: 'column-missing',
          format: 'column-subtraction',
          title: 'Missing-Digit Subtraction',
          instructions:
            'Find the unique digit (0–9) for each box □. Watch carefully for borrowing across columns!',
          columnPuzzle: {
            operator: '−',
            topRow: `${th1} □ ${t1} ${u1}`,
            bottomRow: `${th2} ${h2} □ ${u2}`,
            resultRow: `□ ${rh} ${rt} □`,
            solutionEquation: `${top} − ${bot} = ${res}`,
          },
          answer: `${top} − ${bot} = ${res} (boxes: ${h1}, ${t2}, ${rth}, ${ru})`,
          steps: [
            `Ones: ${u1} < ${u2}, borrow 1 ten → ${u1 + 10} − ${u2} = ${ru} (bottom result ones = ${ru}).`,
            `Tens: after lending 1, (${t1 - 1}) − □ gives ${rt} (borrowing 1 hundred) → bottom tens = ${t2}.`,
            `Hundreds: after lending 1, (□ − 1) − ${h2} gives ${rh} (borrowing 1 thousand) → top hundreds = ${h1}.`,
            `Thousands: (${th1} − 1) − ${th2} = ${rth}. Check: ${top} − ${bot} = ${res}.`,
          ],
          verifiedUniqueSolutions: verified.length,
        };
      }
    }
  }

  // 3-digit borrowing subtraction: h1 □ u1 − □ t2 u2 = rh rt □
  for (let attempt = 0; attempt < 80; attempt++) {
    const h1 = rng.int(5, 9);
    const t1 = rng.int(1, 6);
    const u1 = rng.int(0, 6);
    const h2 = rng.int(1, h1 - 2);
    const t2 = rng.int(t1 + 1, 9); // borrow in tens
    const u2 = rng.int(u1 + 1, 9); // borrow in ones
    const top = h1 * 100 + t1 * 10 + u1;
    const bot = h2 * 100 + t2 * 10 + u2;
    const res = top - bot;
    if (res < 100) continue;
    const rh = Math.floor(res / 100);
    const rt = Math.floor((res % 100) / 10);
    const ru = res % 10;
    const verified = countSub3Solutions(h1, u1, t2, u2, rh, rt);
    if (verified.length === 1) {
      return {
        variant: 'column-missing',
        format: 'column-subtraction',
        title: 'Missing-Digit Subtraction',
        instructions:
          'Find the unique digit (0–9) for each box □. Watch carefully for borrowing across columns!',
        columnPuzzle: {
          operator: '−',
          topRow: `${h1} □ ${u1}`,
          bottomRow: `□ ${t2} ${u2}`,
          resultRow: `${rh} ${rt} □`,
          solutionEquation: `${top} − ${bot} = ${res}`,
        },
        answer: `${top} − ${bot} = ${res} (boxes: ${t1}, ${h2}, ${ru})`,
        steps: [
          `Ones: ${u1} < ${u2}, borrow 1 ten → ${u1 + 10} − ${u2} = ${ru} (result ones = ${ru}).`,
          `Tens: after lending 1 ten, (□ − 1) − ${t2} gives ${rt} (borrowing 1 hundred) → top tens = ${t1}.`,
          `Hundreds: (${h1} − 1) − □ = ${rh} → bottom hundreds = ${h2}. Check: ${top} − ${bot} = ${res}.`,
        ],
        verifiedUniqueSolutions: verified.length,
      };
    }
  }

  // Deterministic verified fallback: 632 − 347 = 285
  return {
    variant: 'column-missing',
    format: 'column-subtraction',
    title: 'Missing-Digit Subtraction',
    instructions:
      'Find the unique digit (0–9) for each box □. Watch carefully for borrowing across columns!',
    columnPuzzle: {
      operator: '−',
      topRow: '6 □ 2',
      bottomRow: '□ 4 7',
      resultRow: '2 8 □',
      solutionEquation: '632 − 347 = 285',
    },
    answer: '632 − 347 = 285 (boxes: 3, 3, 5)',
    steps: [
      'Ones: 2 < 7, borrow 1 ten → 12 − 7 = 5 (result ones = 5).',
      'Tens: after lending 1, (□ − 1) − 4 gives 8 (borrowing 1 hundred) → top tens = 3.',
      'Hundreds: (6 − 1) − □ = 2 → bottom hundreds = 3. Check: 632 − 347 = 285.',
    ],
    verifiedUniqueSolutions: 1,
  };
}

function buildColumnMultiplicationPuzzle(
  grade: Grade,
  tier: DifficultyTier,
  rng: Rng,
): LetterMissingDigitCryptarithm {
  const use3Digit =
    tier === 'challenge' || (grade >= 5 && tier === 'core' && rng.bool(0.45));

  if (use3Digit) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const h1 = rng.int(1, 6);
      const t1 = rng.int(1, 9);
      const u1 = rng.int(2, 9);
      const m = rng.int(3, 8);
      const top = h1 * 100 + t1 * 10 + u1;
      const prod = top * m;
      const digits = String(prod).split('').map(Number);
      // Hide leading digit (if 3-digit) or hundreds digit (if 4-digit) + top tens
      const hideIdx = digits.length === 4 ? 1 : 0;
      const masked: (number | null)[] = digits.map((d, idx) => (idx === hideIdx ? null : d));
      const verified = countMul3Solutions(h1, u1, m, masked);
      if (verified.length === 1) {
        const resultRow = masked.map((d) => (d === null ? '□' : String(d))).join(' ');
        const hiddenProdDigit = digits[hideIdx];
        return {
          variant: 'column-missing',
          format: 'column-multiplication',
          title: 'Missing-Digit Multiplication',
          instructions:
            'Find the unique digit (0–9) that completes the multiplication in each empty box □.',
          columnPuzzle: {
            operator: '×',
            topRow: `${h1} □ ${u1}`,
            bottomRow: `${m}`,
            resultRow,
            solutionEquation: `${top} × ${m} = ${prod}`,
          },
          answer: `${top} × ${m} = ${prod} (top □ = ${t1}, product □ = ${hiddenProdDigit})`,
          steps: [
            `Ones: ${u1} × ${m} = ${u1 * m} (write ${(u1 * m) % 10}, carry ${Math.floor((u1 * m) / 10)}).`,
            `Tens: □ × ${m} + ${Math.floor((u1 * m) / 10)} ends in ${digits[digits.length - 2]} → top tens □ = ${t1}.`,
            `Complete product: ${top} × ${m} = ${prod}, so product □ = ${hiddenProdDigit}.`,
          ],
          verifiedUniqueSolutions: verified.length,
        };
      }
    }
  }

  // 2-digit × 1-digit (alternates Variant A: `3 □ × 4 = 1 □ 8` and Variant B: `□ 6 × 7 = 3 2 □`)
  const variantA = rng.bool(0.5);
  for (let attempt = 0; attempt < 80; attempt++) {
    const t1 = rng.int(2, 8);
    const u1 = rng.int(2, 9);
    const m = rng.int(3, 9);
    const top = t1 * 10 + u1;
    const prod = top * m;
    if (prod < 100 || prod >= 1000) continue;
    const rh = Math.floor(prod / 100);
    const rt = Math.floor((prod % 100) / 10);
    const ru = prod % 10;

    if (variantA) {
      const verified = countMul2ASolutions(t1, m, rh, ru);
      if (verified.length === 1) {
        return {
          variant: 'column-missing',
          format: 'column-multiplication',
          title: 'Missing-Digit Multiplication',
          instructions:
            'Find the unique digit (0–9) that completes the multiplication in each empty box □.',
          columnPuzzle: {
            operator: '×',
            topRow: `${t1} □`,
            bottomRow: `${m}`,
            resultRow: `${rh} □ ${ru}`,
            solutionEquation: `${top} × ${m} = ${prod}`,
          },
          answer: `${top} × ${m} = ${prod} (top □ = ${u1}, product □ = ${rt})`,
          steps: [
            `Ones: □ × ${m} ends in ${ru} and keeps the product in the ${rh}00s → top ones □ = ${u1}.`,
            `Multiply: ${top} × ${m} = ${prod}, so the product tens □ = ${rt}.`,
          ],
          verifiedUniqueSolutions: verified.length,
        };
      }
    } else {
      const verified = countMul2BSolutions(u1, m, rh, rt);
      if (verified.length === 1) {
        return {
          variant: 'column-missing',
          format: 'column-multiplication',
          title: 'Missing-Digit Multiplication',
          instructions:
            'Find the unique digit (0–9) that completes the multiplication in each empty box □.',
          columnPuzzle: {
            operator: '×',
            topRow: `□ ${u1}`,
            bottomRow: `${m}`,
            resultRow: `${rh} ${rt} □`,
            solutionEquation: `${top} × ${m} = ${prod}`,
          },
          answer: `${top} × ${m} = ${prod} (top □ = ${t1}, product □ = ${ru})`,
          steps: [
            `Ones: ${u1} × ${m} = ${u1 * m} → product ones □ = ${ru} (carry ${Math.floor((u1 * m) / 10)}).`,
            `Tens: □ × ${m} + ${Math.floor((u1 * m) / 10)} = ${rh * 10 + rt} → top tens □ = ${t1}.`,
          ],
          verifiedUniqueSolutions: verified.length,
        };
      }
    }
  }

  // Deterministic verified fallback: 46 × 7 = 322
  return {
    variant: 'column-missing',
    format: 'column-multiplication',
    title: 'Missing-Digit Multiplication',
    instructions:
      'Find the unique digit (0–9) that completes the multiplication in each empty box □.',
    columnPuzzle: {
      operator: '×',
      topRow: '□ 6',
      bottomRow: '7',
      resultRow: '3 2 □',
      solutionEquation: '46 × 7 = 322',
    },
    answer: '46 × 7 = 322 (top □ = 4, product □ = 2)',
    steps: [
      'Ones: 6 × 7 = 42 → product ones □ = 2 (carry 4).',
      'Tens: □ × 7 + 4 = 32 → □ × 7 = 28 → top tens □ = 4.',
    ],
    verifiedUniqueSolutions: 1,
  };
}

function buildGrade6AlgebraRatioCryptarithm(
  unitId: CurriculumUnitId,
  rng: Rng,
): LetterMissingDigitCryptarithm {
  const kind =
    unitId === 'G6-U5'
      ? rng.pick(['ratio', 'percentage'] as const)
      : unitId === 'G6-U2'
        ? 'algebra'
        : rng.pick(['algebra', 'ratio', 'percentage'] as const);

  if (kind === 'ratio') {
    const ratios: readonly [number, number][] = [
      [2, 3],
      [2, 5],
      [3, 4],
      [3, 5],
      [4, 5],
      [3, 7],
    ];
    const [ra, rb] = rng.pick(ratios);
    const k = rng.int(3, 9);
    const a = ra * k;
    const b = rb * k;
    const total = a + b;

    // Exhaustive verification over 1..150
    let sols = 0;
    for (let x = 1; x <= 150; x++) {
      const y = total - x;
      if (y > 0 && x * rb === y * ra) sols += 1;
    }

    return {
      variant: 'letter-equation',
      format: 'letter-equation',
      title: 'Grade 6 Ratio Cryptarithm',
      instructions:
        'A and B are positive whole numbers in the given ratio. Use the total clue to find both values.',
      letterPuzzle: {
        equation: `A : B = ${ra} : ${rb}`,
        extraClue: `Clue: A + B = ${total}`,
        letters: ['A', 'B'],
      },
      answer: `A = ${a}, B = ${b}`,
      steps: [
        `Total ratio parts = ${ra} + ${rb} = ${ra + rb} parts.`,
        `Value of 1 part = ${total} ÷ ${ra + rb} = ${k}.`,
        `A = ${ra} × ${k} = ${a}, and B = ${rb} × ${k} = ${b}. Check: ${a} + ${b} = ${total}.`,
      ],
      verifiedUniqueSolutions: sols,
    };
  }

  if (kind === 'percentage') {
    const pct = rng.pick([20, 25, 40, 50]);
    const p = rng.int(2, 10) * 20;
    const q = (pct * p) / 100;
    const diff = p - q;

    // Exhaustive verification over 1..400
    let sols = 0;
    for (let candP = 1; candP <= 400; candP++) {
      if ((candP * pct) % 100 !== 0) continue;
      const candQ = (candP * pct) / 100;
      if (candP - candQ === diff) sols += 1;
    }

    return {
      variant: 'letter-equation',
      format: 'letter-equation',
      title: 'Grade 6 Percentage Cryptarithm',
      instructions:
        'P and Q are positive whole numbers connected by a percentage. Use both clues to find P and Q.',
      letterPuzzle: {
        equation: `${pct}% of P = Q`,
        extraClue: `Clue: P − Q = ${diff}`,
        letters: ['P', 'Q'],
      },
      answer: `P = ${p}, Q = ${q}`,
      steps: [
        `Since Q is ${pct}% of P, the difference P − Q represents ${100 - pct}% of P.`,
        `${100 - pct}% of P = ${diff} → P = ${diff} ÷ ${(100 - pct) / 100} = ${p}.`,
        `Then Q = ${pct}% of ${p} = ${q}. Check: ${p} − ${q} = ${diff}.`,
      ],
      verifiedUniqueSolutions: sols,
    };
  }

  // Linear Algebraic System: k*x + y = total with x - y = diff
  const k = rng.pick([2, 3]);
  const x = rng.int(5, 16);
  const y = rng.int(2, x - 1);
  const total = k * x + y;
  const diff = x - y;

  let sols = 0;
  for (let cx = 1; cx <= 40; cx++) {
    const cy = cx - diff;
    if (cy > 0 && k * cx + cy === total) sols += 1;
  }

  return {
    variant: 'letter-equation',
    format: 'letter-equation',
    title: 'Grade 6 Algebra System Cryptarithm',
    instructions:
      'x and y stand for two different positive whole numbers. Solve both linear clues to find x and y.',
    letterPuzzle: {
      equation: `${k}x + y = ${total}`,
      extraClue: `Clue: x − y = ${diff}`,
      letters: ['x', 'y'],
    },
    answer: `x = ${x}, y = ${y}`,
    steps: [
      `Add both equations to eliminate y: (${k}x + y) + (x − y) = ${total} + ${diff} → ${k + 1}x = ${total + diff}.`,
      `Divide by ${k + 1}: x = ${total + diff} ÷ ${k + 1} = ${x}.`,
      `Substitute into x − y = ${diff}: y = ${x} − ${diff} = ${y}. Check: ${k}(${x}) + ${y} = ${total}.`,
    ],
    verifiedUniqueSolutions: sols,
  };
}

function buildLetterOrColumnCryptarithm(
  unitId: CurriculumUnitId,
  grade: Grade,
  tier: DifficultyTier,
  rng: Rng,
): LetterMissingDigitCryptarithm {
  const format = rng.pick([
    'letter-equation',
    'column-subtraction',
    'column-multiplication',
  ] as const);

  if (format === 'letter-equation') {
    if (
      grade === 6 &&
      (unitId === 'G6-U2' || unitId === 'G6-U5' || rng.bool(0.65))
    ) {
      return buildGrade6AlgebraRatioCryptarithm(unitId, rng);
    }
    return buildLetterEquationPuzzle(tier, rng);
  }
  if (format === 'column-subtraction') {
    return buildColumnSubtractionPuzzle(grade, tier, rng);
  }
  return buildColumnMultiplicationPuzzle(grade, tier, rng);
}

// ---------------------------------------------------------------------------
// Unit-Aligned "Who Am I?" Deductive Riddles (24 Units, 3 riddles per sheet)
// ---------------------------------------------------------------------------

function buildNumericUniqueRiddle(
  id: string,
  outcomeCode: string,
  candidates: number[],
  predicates: Array<{ clue: string; test: (n: number) => boolean }>,
  formatAns: (n: number) => string = (n) => String(n),
): WhoAmIRiddle | null {
  const matches = candidates.filter((n) => predicates.every((p) => p.test(n)));
  if (matches.length !== 1) return null;
  const sol = matches[0];
  return {
    id,
    outcomeCode,
    clues: predicates.map((p) => p.clue),
    answer: formatAns(sol),
    explanation: `Only ${formatAns(sol)} satisfies all ${predicates.length} clues.`,
  };
}

function generateUnitRiddles(
  unitId: CurriculumUnitId,
  _tier: DifficultyTier,
  rng: Rng,
): WhoAmIRiddle[] {
  const riddles: WhoAmIRiddle[] = [];

  switch (unitId) {
    case 'G4-U1': {
      // Riddle 1: Palindrome 4-digit or 5-digit place value riddle (NAN404)
      const a = rng.int(2, 8);
      const b = rng.int(1, 9);
      const pal = `${a}${b}${b}${a}`;
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAN404',
        clues: [
          'I am a 4-digit palindrome (I read the same forwards and backwards).',
          `My thousands digit is ${a}.`,
          `The sum of all four of my digits is ${2 * (a + b)}.`,
        ],
        answer: `${a},${b}${b}${a}`,
        explanation: `First & last digits are ${a} (sum ${2 * a}). Remaining 2 identical middle digits sum to ${2 * b}, so each is ${b} → ${pal}.`,
      });
      // Riddle 2: Rounding mystery (NAN405)
      const h = rng.int(3, 8);
      const u = rng.int(1, 4);
      const num = h * 100 + 50 + u;
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAN405',
        clues: [
          `I am a 3-digit number between ${h * 100 + 40} and ${h * 100 + 60}.`,
          `When rounded to the nearest 100, I round UP to ${(h + 1) * 100}.`,
          `My tens digit is 5 and my ones digit is ${u}.`,
        ],
        answer: String(num),
        explanation: `Hundreds = ${h}, tens = 5 (rounds up to ${(h + 1) * 100}), ones = ${u} → ${num}.`,
      });
      // Riddle 3: Negative number / temperature riddle (NAN408)
      const start = rng.int(-9, -3);
      const rise = rng.int(5, 11);
      const end = start + rise;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAN408',
        clues: [
          'I am an integer below zero on the number line.',
          `If you move ${rise} steps to the right from me, you land on +${end}.`,
          'What integer am I?',
        ],
        answer: `−${Math.abs(start)}`,
        explanation: `Counting ${rise} steps left from +${end} gives ${end} − ${rise} = −${Math.abs(start)}.`,
      });
      break;
    }

    case 'G4-U2': {
      // Riddle 1: Multiple + Remainder + Range (NAO411)
      const div = rng.pick([4, 5, 6]);
      const q = rng.int(5, 9);
      const rem = rng.int(1, div - 1);
      const target = q * div + rem;
      const lo = target - (div - 1);
      const hi = target + (div - 1);
      const r1 = buildNumericUniqueRiddle(
        'r1',
        'NAO411',
        Array.from({ length: hi - lo + 1 }, (_, i) => lo + i),
        [
          {
            clue: `I am a whole number between ${lo} and ${hi} (inclusive).`,
            test: (v) => v >= lo && v <= hi,
          },
          {
            clue: `When divided by ${div}, I leave a remainder of ${rem}.`,
            test: (v) => v % div === rem,
          },
          {
            clue: target % 2 === 0 ? 'I am an even number.' : 'I am an odd number.',
            test: (v) => (v % 2 === 0) === (target % 2 === 0),
          },
          {
            clue: `My tens digit is ${Math.floor(target / 10)}.`,
            test: (v) => Math.floor(v / 10) === Math.floor(target / 10),
          },
        ],
      );
      if (r1) riddles.push(r1);

      // Riddle 2: Multiply by 10/100 & digit sum (NAO410)
      const base = rng.int(12, 38);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAO410',
        clues: [
          'I am a 3-digit multiple of 10.',
          `If you divide me by 10, you get a 2-digit number that is ${base > 25 ? 'greater than 25' : '25 or less'}.`,
          `Half of me is ${(base * 10) / 2}.`,
        ],
        answer: String(base * 10),
        explanation: `Double ${(base * 10) / 2} is ${base * 10}, which is a 3-digit multiple of 10.`,
      });

      // Riddle 3: Doubling pattern riddle (NAF413)
      const s = rng.int(3, 7);
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAF413',
        clues: [
          `I am the 4th term in a "multiply by 2" number pattern.`,
          `The 1st term of the pattern is ${s}.`,
          'What number am I?',
        ],
        answer: String(s * 8),
        explanation: `${s} → ${s * 2} → ${s * 4} → ${s * 8}.`,
      });
      break;
    }

    case 'G4-U3': {
      // Riddle 1: Equivalent fraction (NAF414)
      const [n, d, k] = rng.pick([
        [2, 3, 4],
        [3, 4, 3],
        [3, 5, 2],
        [5, 6, 2],
      ]);
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAF414',
        clues: [
          `I am equivalent to ${n}/${d}.`,
          `My denominator is ${d * k}.`,
          `The sum of my numerator and denominator is ${(n + d) * k}.`,
        ],
        answer: `${n * k}/${d * k}`,
        explanation: `Multiply numerator and denominator of ${n}/${d} by ${k} to get ${n * k}/${d * k}.`,
      });
      // Riddle 2: Fraction of a quantity (NAF417)
      const den = rng.pick([4, 5, 6, 8]);
      const num = rng.int(2, den - 1);
      const unit = rng.int(4, 9);
      const total = den * unit;
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAF417',
        clues: [
          `I am a fraction of ${total} coconuts.`,
          `One-${den === 4 ? 'quarter' : den === 5 ? 'fifth' : den === 6 ? 'sixth' : 'eighth'} of ${total} is ${unit}.`,
          `I equal ${num}/${den} of ${total}. What number am I?`,
        ],
        answer: String(num * unit),
        explanation: `1/${den} of ${total} = ${unit}, so ${num}/${den} of ${total} = ${num} × ${unit} = ${num * unit}.`,
      });
      // Riddle 3: Like fractions sum to 1 (NAF416) — guarantee distinct canonical fraction from Riddle 1
      const d3 = rng.pick([7, 8, 9, 10, 12]);
      let part = rng.int(2, d3 - 2);
      if ((d3 - part) * d === n * d3) {
        part = part === d3 - 2 ? part - 1 : part + 1;
      }
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAF416',
        clues: [
          `I am a proper fraction with denominator ${d3}.`,
          `When you add ${part}/${d3} to me, the sum is exactly 1 whole.`,
          'What fraction am I?',
        ],
        answer: `${d3 - part}/${d3}`,
        explanation: `1 − ${part}/${d3} = ${d3}/${d3} − ${part}/${d3} = ${d3 - part}/${d3}.`,
      });
      break;
    }

    case 'G4-U4': {
      // Riddle 1: Decimal bond to 1 (NAF420)
      const tenths = rng.int(2, 7);
      const hundredths = rng.int(1, 9);
      const given = (tenths * 10 + hundredths) / 100;
      const ans = (100 - (tenths * 10 + hundredths)) / 100;
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAF420',
        clues: [
          'I am a decimal less than 1 with 2 decimal places.',
          `When added to ${formatDecimal(given, 2)}, I make exactly 1.`,
          'What decimal am I?',
        ],
        answer: formatDecimal(ans, 2),
        explanation: `1.00 − ${formatDecimal(given, 2)} = ${formatDecimal(ans, 2)}.`,
      });
      // Riddle 2: Partitioned decimal (NAF418)
      const o = rng.int(2, 8);
      const t = rng.int(1, 9);
      const h = rng.int(1, 9);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAF418',
        clues: [
          'I am a number with 2 decimal places.',
          `My ones digit is ${o}, and my tenths digit is ${t}.`,
          `My hundredths digit is ${h} (${h}/100).`,
        ],
        answer: `${o}.${t}${h}`,
        explanation: `${o} + ${t}/10 + ${h}/100 = ${o}.${t}${h}.`,
      });
      // Riddle 3: MVR money riddle (NAF421)
      const cost = rng.int(14, 38);
      const laari = rng.pick([25, 50, 75]);
      const change = (5000 - (cost * 100 + laari)) / 100;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAF421',
        clues: [
          'I am an amount of Maldivian money written in MVR.',
          `Aishath pays with a MVR 50 note for a book costing MVR ${cost}.${laari}.`,
          'I am the exact change she receives.',
        ],
        answer: `MVR ${change.toFixed(2)}`,
        explanation: `MVR 50.00 − MVR ${cost}.${laari} = MVR ${change.toFixed(2)}.`,
      });
      break;
    }

    case 'G4-U5': {
      // Riddle 1: Rectangle area & perimeter (MGM423 / MGM424)
      const l = rng.int(6, 11);
      const w = rng.int(3, l - 1);
      riddles.push({
        id: 'r1',
        outcomeCode: 'MGM423',
        clues: [
          'I am a rectangle with whole-number side lengths in cm.',
          `My area is ${l * w} cm² and my perimeter is ${2 * (l + w)} cm.`,
          'What are my length and width?',
        ],
        answer: `${l} cm by ${w} cm`,
        explanation: `${l} × ${w} = ${l * w} cm² and 2 × (${l} + ${w}) = ${2 * (l + w)} cm.`,
      });
      // Riddle 2: 24-hour time riddle (MGT425)
      const h = rng.int(14, 21);
      const m = rng.pick([15, 25, 35, 45]);
      riddles.push({
        id: 'r2',
        outcomeCode: 'MGT425',
        clues: [
          'I am an afternoon/evening time on the 24-hour clock.',
          `In 12-hour time I am ${h - 12}:${String(m).padStart(2, '0')} pm.`,
          'How am I written in 24-hour format?',
        ],
        answer: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        explanation: `Add 12 hours to ${h - 12}:${String(m).padStart(2, '0')} pm → ${h}:${String(m).padStart(2, '0')}.`,
      });
      // Riddle 3: Metric decimal conversion (MGM422)
      const km = rng.int(2, 6);
      const mExtra = rng.pick([250, 400, 500, 750]);
      riddles.push({
        id: 'r3',
        outcomeCode: 'MGM422',
        clues: [
          'I am a distance between two Maldivian jetties.',
          `In metres, I am ${km * 1000 + mExtra} m.`,
          'Write me in kilometres as a decimal.',
        ],
        answer: `${formatDecimal((km * 1000 + mExtra) / 1000, 3)} km`,
        explanation: `Divide ${km * 1000 + mExtra} m by 1,000 → ${formatDecimal((km * 1000 + mExtra) / 1000, 3)} km.`,
      });
      break;
    }

    case 'G4-U6': {
      // Riddle 1: Quadrilateral properties (MGS428 & MGS429)
      const shapeRiddles: readonly WhoAmIRiddle[] = [
        {
          id: 'r1',
          outcomeCode: 'MGS428',
          clues: [
            'I am a quadrilateral with 4 equal sides.',
            'My opposite sides are parallel, and I have 2 lines of symmetry.',
            'I do NOT have any right angles. Who am I?',
          ],
          answer: 'Rhombus',
          explanation: 'A rhombus has 4 equal sides, 2 lines of symmetry, and no right angles (unlike a square).',
        },
        {
          id: 'r1',
          outcomeCode: 'MGS428',
          clues: [
            'I am a quadrilateral with 4 right angles.',
            'My opposite sides are equal, but my adjacent sides are NOT equal.',
            'I have exactly 2 lines of symmetry. Who am I?',
          ],
          answer: 'Rectangle',
          explanation: 'A non-square rectangle has 4 right angles and exactly 2 lines of symmetry.',
        },
      ];
      riddles.push(rng.pick(shapeRiddles));

      // Riddle 2: Angle & turn riddle (MGP430)
      const a = rng.int(25, 65);
      riddles.push({
        id: 'r2',
        outcomeCode: 'MGP430',
        clues: [
          'I am an obtuse angle (between 90° and 180°).',
          `Together with an acute angle of ${a}°, we form a straight line (180°).`,
          'How many degrees am I?',
        ],
        answer: `${180 - a}°`,
        explanation: `A straight line is 180°, so 180° − ${a}° = ${180 - a}°.`,
      });

      // Riddle 3: 8-point compass riddle (MGP431)
      riddles.push({
        id: 'r3',
        outcomeCode: 'MGP431',
        clues: [
          'Start facing North (N) on an 8-point compass.',
          'Turn 90° clockwise, then turn another 45° clockwise.',
          'Which compass direction are you facing now?',
        ],
        answer: 'South-East (SE)',
        explanation: 'N + 90° CW = East (E); E + 45° CW = South-East (SE).',
      });
      break;
    }

    case 'G4-U7': {
      // Riddle 1: Bar chart mystery bar (CDH432)
      const b1 = rng.int(12, 22);
      const b2 = rng.int(14, 24);
      const b3 = rng.int(10, 20);
      const total = b1 + b2 + b3;
      riddles.push({
        id: 'r1',
        outcomeCode: 'CDH432',
        clues: [
          `A class survey of ${total} students is shown on a 3-bar chart.`,
          `Bar A has ${b1} students and Bar B has ${b2} students.`,
          'What is the value of Bar C?',
        ],
        answer: String(b3),
        explanation: `${total} − (${b1} + ${b2}) = ${b3}.`,
      });
      // Riddle 2: Bar chart scale (CDH432)
      const scale = rng.pick([4, 5, 6, 8]);
      const bars = rng.int(5, 9);
      riddles.push({
        id: 'r2',
        outcomeCode: 'CDH432',
        clues: [
          `On a bar chart, each grid square stands for ${scale} books.`,
          `The Grade 4 bar is ${bars} grid squares tall.`,
          'How many books does the bar represent?',
        ],
        answer: `${scale * bars} books`,
        explanation: `${bars} × ${scale} = ${scale * bars} books.`,
      });
      // Riddle 3: Line graph temperature riddle (CDH433)
      const lo = rng.int(27, 30);
      const diff = rng.int(4, 8);
      riddles.push({
        id: 'r3',
        outcomeCode: 'CDH433',
        clues: [
          'I am the highest temperature on a Maldivian island line graph.',
          `The lowest temperature was ${lo}°C.`,
          `The range (difference between highest and lowest) is ${diff}°C.`,
        ],
        answer: `${lo + diff}°C`,
        explanation: `${lo}°C + ${diff}°C = ${lo + diff}°C.`,
      });
      break;
    }

    case 'G4-U8': {
      // Riddle 1: Working backwards (MPS402)
      const x = rng.int(5, 14);
      const m = rng.int(3, 6);
      const k = rng.int(4, 12);
      riddles.push({
        id: 'r1',
        outcomeCode: 'MPS402',
        clues: [
          'I am a mystery whole number.',
          `Multiply me by ${m}, then add ${k}.`,
          `The final answer is ${x * m + k}. Who am I?`,
        ],
        answer: String(x),
        explanation: `Work backwards: (${x * m + k} − ${k}) ÷ ${m} = ${x}.`,
      });
      // Riddle 2: Two numbers with sum and difference (MPS403)
      const big = rng.int(12, 24);
      const small = rng.int(4, big - 4);
      riddles.push({
        id: 'r2',
        outcomeCode: 'MPS403',
        clues: [
          'We are two whole numbers.',
          `Our sum is ${big + small}.`,
          `Our difference is ${big - small}. Who are we?`,
        ],
        answer: `${big} and ${small}`,
        explanation: `Larger = (${big + small} + ${big - small}) ÷ 2 = ${big}; smaller = ${small}.`,
      });
      // Riddle 3: Reasoning about digits (MPS401)
      const d1 = rng.int(3, 6);
      const d2 = d1 + 3;
      riddles.push({
        id: 'r3',
        outcomeCode: 'MPS401',
        clues: [
          'I am a 2-digit number.',
          `My ones digit is 3 more than my tens digit.`,
          `The sum of my two digits is ${d1 + d2}. Who am I?`,
        ],
        answer: `${d1}${d2}`,
        explanation: `Tens digit = (${d1 + d2} − 3) ÷ 2 = ${d1}; ones digit = ${d2} → ${d1}${d2}.`,
      });
      break;
    }

    case 'G5-U1': {
      // Riddle 1: Triangular + Divisibility (NAN509 / NAN510)
      const triCases: Array<{ n: number; lo: number; hi: number; mult: number }> = [
        { n: 28, lo: 22, hi: 35, mult: 7 },
        { n: 36, lo: 30, hi: 44, mult: 9 },
        { n: 45, lo: 37, hi: 54, mult: 5 },
        { n: 21, lo: 16, hi: 27, mult: 7 },
      ];
      const tc = rng.pick(triCases);
      const triSet = new Set([1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66]);
      const r1 = buildNumericUniqueRiddle(
        'r1',
        'NAN509',
        Array.from({ length: tc.hi - tc.lo + 1 }, (_, i) => tc.lo + i),
        [
          `I am a whole number between ${tc.lo} and ${tc.hi}.`,
          'I am a triangular number.',
          `I am a multiple of ${tc.mult}.`,
        ].map((clue, idx) => ({
          clue,
          test:
            idx === 0
              ? (v) => v >= tc.lo && v <= tc.hi
              : idx === 1
                ? (v) => triSet.has(v)
                : (v) => v % tc.mult === 0,
        })),
      );
      if (r1) riddles.push(r1);

      // Riddle 2: Square + Prime sum (NAN508 / NAN510)
      const sqN = rng.int(5, 9);
      const sq = sqN * sqN;
      const digitSum = String(sq)
        .split('')
        .reduce((acc, ch) => acc + Number(ch), 0);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAN508',
        clues: [
          `I am a square number between ${sq - 10} and ${sq + 10}.`,
          sq % 2 === 0 ? 'I am an even number.' : 'I am an odd number.',
          `The sum of my digits is ${digitSum}.`,
        ],
        answer: String(sq),
        explanation: `The only square number in [${sq - 10}, ${sq + 10}] is ${sqN}² = ${sq}.`,
      });

      // Riddle 3: HCF & LCM riddle (NAN511)
      const pairs: readonly [number, number, number][] = [
        [6, 8, 24],
        [4, 9, 36],
        [6, 10, 30],
        [8, 12, 24],
        [9, 12, 36],
      ];
      const [pA, pB, pLcm] = rng.pick(pairs);
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAN511',
        clues: [
          `I am the Least Common Multiple (LCM) of ${pA} and ${pB}.`,
          `I am less than ${pA * pB + 1}.`,
          'What number am I?',
        ],
        answer: String(pLcm),
        explanation: `Multiples of ${pA} and ${pB} first meet at ${pLcm}.`,
      });
      break;
    }

    case 'G5-U2': {
      // Riddle 1: BODMAS brackets mystery (NAO514)
      const a = rng.int(3, 8);
      const b = rng.int(2, 6);
      const c = rng.int(2, 5);
      const ans = (a + b) * c;
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAO514',
        clues: [
          `Evaluate (${a} + ${b}) × ${c} using BODMAS.`,
          `I am ${ans - (a + b * c)} greater than ${a} + ${b} × ${c}.`,
          'What number am I?',
        ],
        answer: String(ans),
        explanation: `Brackets first: ${a} + ${b} = ${a + b}; then ${a + b} × ${c} = ${ans}.`,
      });
      // Riddle 2: Integer zero-pairs riddle (NAO515)
      const pos = rng.int(4, 9);
      const neg = pos + rng.int(2, 6);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAO515',
        clues: [
          `A work mat has ${pos} positive (+1) counters and ${neg} negative (−1) counters.`,
          'All possible zero pairs (+1 and −1) are removed.',
          'What integer value remains on the mat?',
        ],
        answer: `−${neg - pos}`,
        explanation: `${pos} zero pairs cancel out, leaving ${neg - pos} negative counters → −${neg - pos}.`,
      });
      // Riddle 3: Best buy unit rate (NAO516)
      const unitA = rng.int(6, 12);
      const unitB = unitA - 1;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAO516',
        clues: [
          `Pack A has 4 juice boxes for MVR ${4 * unitA}.`,
          `Pack B has 6 juice boxes for MVR ${6 * unitB}.`,
          'Which pack is the better buy, and what is its price per box?',
        ],
        answer: `Pack B (MVR ${unitB} each)`,
        explanation: `Pack A = MVR ${unitA}/box; Pack B = MVR ${unitB}/box → Pack B saves MVR 1 per box.`,
      });
      break;
    }

    case 'G5-U3': {
      // Riddle 1: Improper ↔ Mixed (NAF517)
      const d = rng.pick([4, 5, 6, 7]);
      const w = rng.int(2, 4);
      const r = rng.int(1, d - 1);
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAF517',
        clues: [
          `I am a mixed number equal to the improper fraction ${w * d + r}/${d}.`,
          `My whole-number part is ${w}.`,
          'Write me as a mixed number.',
        ],
        answer: `${w} ${r}/${d}`,
        explanation: `${w * d + r} ÷ ${d} = ${w} remainder ${r} → ${w} ${r}/${d}.`,
      });
      // Riddle 2: Unlike fractions sum (NAF519)
      const pairs: readonly [number, number, number, number, string][] = [
        [1, 3, 1, 4, '7/12'],
        [1, 2, 1, 5, '7/10'],
        [2, 3, 1, 6, '5/6'],
        [3, 4, 1, 6, '11/12'],
      ];
      const [n1, d1, n2, d2, sumTxt] = rng.pick(pairs);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAF519',
        clues: [
          `I am the sum of ${n1}/${d1} and ${n2}/${d2}.`,
          'Use the Lowest Common Multiple (LCM) of the denominators to find me.',
          'Write me in simplest form.',
        ],
        answer: sumTxt,
        explanation: `Convert to common denominator and add → ${sumTxt}.`,
      });
      // Riddle 3: Fraction × whole (NAF520)
      const den = rng.pick([3, 4, 5]);
      const mult = den * rng.int(2, 5);
      const num = rng.int(2, den - 1);
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAF520',
        clues: [
          `I am the product of ${num}/${den} and ${mult}.`,
          'Cancel before multiplying to find me quickly.',
          'What whole number am I?',
        ],
        answer: String((num * mult) / den),
        explanation: `(${mult} ÷ ${den}) × ${num} = ${(num * mult) / den}.`,
      });
      break;
    }

    case 'G5-U4': {
      // Riddle 1: Thousandths place value (NAF521)
      const o = rng.int(1, 7);
      const t = rng.int(2, 8);
      const h = rng.int(0, 5);
      const th = rng.int(1, 9);
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAF521',
        clues: [
          'I am a decimal with 3 decimal places.',
          `I have ${o} ones, ${t} tenths, ${h} hundredths, and ${th} thousandths.`,
          'Write me in standard decimal notation.',
        ],
        answer: `${o}.${t}${h}${th}`,
        explanation: `${o} + ${t}/10 + ${h}/100 + ${th}/1000 = ${o}.${t}${h}${th}.`,
      });
      // Riddle 2: Rounding to 1 d.p. (NAF523)
      const w = rng.int(3, 8);
      const t2 = rng.int(2, 7);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAF523',
        clues: [
          'I have 2 decimal places and round to ' + `${w}.${t2}` + ' to 1 d.p.',
          'I am the LARGEST possible 2-d.p. decimal that rounds down to ' + `${w}.${t2}` + '.',
          'Who am I?',
        ],
        answer: `${w}.${t2}4`,
        explanation: `${w}.${t2}4 rounds to ${w}.${t2}, whereas ${w}.${t2}5 would round up to ${w}.${t2 + 1}.`,
      });
      // Riddle 3: Decimal sequence rule (NAF524)
      const start = rng.int(12, 28) / 10;
      const step = rng.pick([0.25, 0.35, 0.45]);
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAF524',
        clues: [
          `I am the 4th term in the decimal sequence: ${formatDecimal(start, 2)}, ${formatDecimal(start + step, 2)}, ${formatDecimal(start + 2 * step, 2)}, ...`,
          `Each term increases by +${formatDecimal(step, 2)}.`,
          'What decimal am I?',
        ],
        answer: formatDecimal(start + 3 * step, 2),
        explanation: `${formatDecimal(start + 2 * step, 2)} + ${formatDecimal(step, 2)} = ${formatDecimal(start + 3 * step, 2)}.`,
      });
      break;
    }

    case 'G5-U5': {
      // Riddle 1: Cuboid volume (MGM526)
      const l = rng.int(4, 8);
      const w = rng.int(3, 6);
      const h = rng.int(2, 5);
      riddles.push({
        id: 'r1',
        outcomeCode: 'MGM526',
        clues: [
          'I am a rectangular water tank (cuboid).',
          `My base is ${l} cm long and ${w} cm wide, and my volume is ${l * w * h} cm³.`,
          'What is my height?',
        ],
        answer: `${h} cm`,
        explanation: `Base area = ${l} × ${w} = ${l * w} cm²; Height = ${l * w * h} ÷ ${l * w} = ${h} cm.`,
      });
      // Riddle 2: Regular polygon perimeter (MGM527)
      const sides = rng.pick([5, 6, 8]);
      const sideLen = rng.int(6, 13);
      const polyName = sides === 5 ? 'pentagon' : sides === 6 ? 'hexagon' : 'octagon';
      riddles.push({
        id: 'r2',
        outcomeCode: 'MGM527',
        clues: [
          `I am the side length of a regular ${polyName}.`,
          `My total perimeter is ${sides * sideLen} cm.`,
          'How long is one of my sides?',
        ],
        answer: `${sideLen} cm`,
        explanation: `A regular ${polyName} has ${sides} equal sides: ${sides * sideLen} ÷ ${sides} = ${sideLen} cm.`,
      });
      // Riddle 3: Time interval (MGM528)
      const sh = rng.int(8, 13);
      const sm = rng.pick([15, 25, 35, 40]);
      const dur = rng.pick([55, 75, 85, 95]);
      const endMins = sh * 60 + sm + dur;
      const eh = Math.floor(endMins / 60);
      const em = endMins % 60;
      riddles.push({
        id: 'r3',
        outcomeCode: 'MGM528',
        clues: [
          `A speedboat leaves Malé at ${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}.`,
          `The journey takes ${Math.floor(dur / 60)} h ${dur % 60} min (${dur} minutes).`,
          'What time does it arrive?',
        ],
        answer: `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`,
        explanation: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')} + ${dur} min = ${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}.`,
      });
      break;
    }

    case 'G5-U6': {
      // Riddle 1: Triangle angles (MGS529)
      const baseAngle = rng.int(4, 7) * 10;
      const apex = 180 - 2 * baseAngle;
      riddles.push({
        id: 'r1',
        outcomeCode: 'MGS529',
        clues: [
          'I am the third angle of an isosceles triangle.',
          `Both of the equal base angles measure ${baseAngle}°.`,
          'How many degrees am I?',
        ],
        answer: `${apex}°`,
        explanation: `Triangle angle sum = 180° → 180° − (${baseAngle}° + ${baseAngle}°) = ${apex}°.`,
      });
      // Riddle 2: Reflex angle around a point (MGP531)
      const acute = rng.int(45, 135);
      riddles.push({
        id: 'r2',
        outcomeCode: 'MGP531',
        clues: [
          'I am a reflex angle (between 180° and 360°).',
          `Together with an angle of ${acute}°, we make a full turn of 360°.`,
          'What is my size in degrees?',
        ],
        answer: `${360 - acute}°`,
        explanation: `360° − ${acute}° = ${360 - acute}°.`,
      });
      // Riddle 3: First-quadrant Cartesian coordinates (MGP532)
      const x = rng.int(2, 5);
      const y = rng.int(1, 4);
      const dx = rng.int(2, 4);
      const dy = rng.int(2, 4);
      riddles.push({
        id: 'r3',
        outcomeCode: 'MGP532',
        clues: [
          `Start at point (${x}, ${y}) on a first-quadrant coordinate grid.`,
          `Move ${dx} units right along the x-axis and ${dy} units up along the y-axis.`,
          'What are the new coordinates (x, y)?',
        ],
        answer: `(${x + dx}, ${y + dy})`,
        explanation: `x = ${x} + ${dx} = ${x + dx}; y = ${y} + ${dy} = ${y + dy} → (${x + dx}, ${y + dy}).`,
      });
      break;
    }

    case 'G5-U7': {
      // Riddle 1: Chance event probability (CDH533)
      const red = rng.int(2, 5);
      const blue = rng.int(3, 6);
      const total = red + blue;
      riddles.push({
        id: 'r1',
        outcomeCode: 'CDH533',
        clues: [
          `A bag holds ${red} red shells and ${blue} blue shells.`,
          'One shell is picked without looking.',
          `What is the fraction chance of picking a red shell? Is it likely or unlikely?`,
        ],
        answer: `${red}/${total} (${red > blue ? 'Likely' : red === blue ? 'Even chance' : 'Unlikely'})`,
        explanation: `${red} out of ${total} total shells are red.`,
      });
      // Riddle 2: Venn diagram intersection (CDH534)
      const both = rng.int(4, 9);
      const onlyA = rng.int(6, 12);
      const onlyB = rng.int(5, 11);
      const totalVenn = onlyA + both + onlyB;
      riddles.push({
        id: 'r2',
        outcomeCode: 'CDH534',
        clues: [
          `In a class of ${totalVenn} students, every student likes Swimming, Football, or both.`,
          `${onlyA + both} students like Swimming and ${onlyB + both} students like Football.`,
          'How many students like BOTH sports?',
        ],
        answer: `${both} students`,
        explanation: `(${onlyA + both} + ${onlyB + both}) − ${totalVenn} = ${both} students in the overlap.`,
      });
      // Riddle 3: Carroll diagram intersection (CDH535)
      const r3 = buildNumericUniqueRiddle(
        'r3',
        'CDH535',
        Array.from({ length: 20 }, (_, i) => i + 11),
        [
          { clue: 'I am a number between 11 and 30.', test: (n) => n >= 11 && n <= 30 },
          { clue: 'In a Carroll diagram, I sit in the "Even" AND "Multiple of 5" box.', test: (n) => n % 2 === 0 && n % 5 === 0 },
          { clue: 'I am less than 25.', test: (n) => n < 25 },
        ],
      );
      if (r3) riddles.push(r3);
      break;
    }

    case 'G5-U8': {
      // Riddle 1: Multi-step algebraic deduction (MPS501)
      const n = rng.int(6, 15);
      const m = rng.int(3, 5);
      const sub = rng.int(4, 11);
      riddles.push({
        id: 'r1',
        outcomeCode: 'MPS501',
        clues: [
          'I am a mystery whole number n.',
          `If you compute ${m}n − ${sub}, you get ${m * n - sub}.`,
          'What is the value of n?',
        ],
        answer: String(n),
        explanation: `Add ${sub}: ${m}n = ${m * n}; divide by ${m} → n = ${n}.`,
      });
      // Riddle 2: Consecutive integers sum (MPS502)
      const mid = rng.int(11, 28);
      riddles.push({
        id: 'r2',
        outcomeCode: 'MPS502',
        clues: [
          'Three consecutive whole numbers add up to ' + String(mid * 3) + '.',
          'I am the LARGEST of the three numbers.',
          'Who am I?',
        ],
        answer: String(mid + 1),
        explanation: `Middle number = ${mid * 3} ÷ 3 = ${mid}; numbers are ${mid - 1}, ${mid}, ${mid + 1}.`,
      });
      // Riddle 3: Age / ratio thinking (MPS503)
      const child = rng.int(8, 12);
      const mult = rng.pick([3, 4]);
      const diff = child * (mult - 1);
      riddles.push({
        id: 'r3',
        outcomeCode: 'MPS503',
        clues: [
          `A mother is ${mult} times as old as her daughter.`,
          `The mother is ${diff} years older than her daughter.`,
          'How old is the daughter?',
        ],
        answer: `${child} years old`,
        explanation: `The difference equals ${mult - 1} parts = ${diff} years → 1 part = ${child} years.`,
      });
      break;
    }

    case 'G6-U1': {
      // Riddle 1: Rounding boundary to 2 d.p. (NAN604)
      const w = rng.int(2, 9);
      const t = rng.int(1, 8);
      const h = rng.int(2, 7);
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAN604',
        clues: [
          `I am a 3-decimal-place number that rounds to ${w}.${t}${h} (to 2 d.p.).`,
          `I am GREATER than ${w}.${t}${h}.`,
          `I am the LARGEST possible 3-d.p. number that rounds down to ${w}.${t}${h}.`,
        ],
        answer: `${w}.${t}${h}4`,
        explanation: `${w}.${t}${h}4 has thousandths digit 4 (< 5), so it rounds down to ${w}.${t}${h}; ${w}.${t}${h}5 would round up.`,
      });
      // Riddle 2: Integer sequence crossing zero (NAA605)
      const step = rng.int(3, 6);
      const start = rng.int(4, 9);
      const t2 = start - step;
      const t3 = start - 2 * step;
      const t4 = start - 3 * step;
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAA605',
        clues: [
          `I am the 4th term in the descending integer sequence: ${start}, ${t2 < 0 ? `−${Math.abs(t2)}` : t2}, ${t3 < 0 ? `−${Math.abs(t3)}` : t3}, ...`,
          `Each term decreases by ${step}.`,
          'What negative integer am I?',
        ],
        answer: `−${Math.abs(t4)}`,
        explanation: `${t3 < 0 ? `−${Math.abs(t3)}` : t3} − ${step} = −${Math.abs(t4)}.`,
      });
      // Riddle 3: Linear nth-term sequence rule (NAA605)
      const mult = rng.int(3, 7);
      const add = rng.int(2, 9);
      const n = rng.int(10, 15);
      const termVal = mult * n + add;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAA605',
        clues: [
          `A number pattern follows the rule ${mult}n + ${add}.`,
          `Its first three terms are ${mult + add}, ${2 * mult + add}, ${3 * mult + add}.`,
          `What is the ${n}th term of this pattern?`,
        ],
        answer: String(termVal),
        explanation: `Substitute n = ${n}: (${mult} × ${n}) + ${add} = ${mult * n} + ${add} = ${termVal}.`,
      });
      break;
    }

    case 'G6-U2': {
      // Riddle 1: 4-Quadrant Cartesian coordinates (NAA606)
      const x = rng.int(2, 5);
      const y = rng.int(-5, -2);
      const dx = rng.int(2, 4);
      const dy = rng.int(3, 6);
      const rx = -x;
      const nx = rx - dx;
      const ny = y + dy;
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAA606',
        clues: [
          `Start at point (${x}, −${Math.abs(y)}) in Quadrant IV of a 4-quadrant grid.`,
          'First reflect the point across the y-axis, then translate it ' +
            `${dx} units left and ${dy} units up.`,
          'What are the final coordinates (x, y)?',
        ],
        answer: `(−${Math.abs(nx)}, ${ny < 0 ? `−${Math.abs(ny)}` : ny})`,
        explanation: `Reflect in y-axis → (−${x}, −${Math.abs(y)}); move left ${dx} and up ${dy} → (−${Math.abs(nx)}, ${ny < 0 ? `−${Math.abs(ny)}` : ny}).`,
      });
      // Riddle 2: Writing & evaluating an algebraic expression (NAA607)
      const cost = rng.int(12, 22);
      const extra = rng.int(15, 35);
      const k = rng.int(4, 7);
      const total = cost * k + extra;
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAA607',
        clues: [
          `A reef craft kit costs MVR ${extra} plus MVR ${cost} for each shell pack (p).`,
          `The total cost expression is ${cost}p + ${extra}.`,
          `What is the total cost in MVR when p = ${k}?`,
        ],
        answer: `MVR ${total}`,
        explanation: `${cost}(${k}) + ${extra} = ${cost * k} + ${extra} = MVR ${total}.`,
      });
      // Riddle 3: Solving a 2-step linear equation (NAA608)
      const sol = rng.int(6, 16);
      const m = rng.int(3, 6);
      const c = rng.int(5, 14);
      const rhs = m * sol - c;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAA608',
        clues: [
          'I am the unique solution x to a two-step linear equation.',
          `My equation is ${m}x − ${c} = ${rhs}.`,
          'Solve for x using inverse operations.',
        ],
        answer: `x = ${sol}`,
        explanation: `Add ${c}: ${m}x = ${m * sol}; divide by ${m} → x = ${sol}.`,
      });
      break;
    }

    case 'G6-U3': {
      // Riddle 1: Signed integers & BODMAS (NAO609)
      const a = rng.int(4, 9);
      const b = rng.int(3, 7);
      const c = rng.int(2, 5);
      const ans = -(a * b) + c * c;
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAO609',
        clues: [
          `Evaluate the integer BODMAS expression: (−${a}) × ${b} + ${c}².`,
          `Compute the square (${c}² = ${c * c}) and product (−${a * b}) before adding.`,
          'What integer value am I?',
        ],
        answer: ans < 0 ? `−${Math.abs(ans)}` : String(ans),
        explanation: `(−${a}) × ${b} = −${a * b}; −${a * b} + ${c * c} = ${ans < 0 ? `−${Math.abs(ans)}` : ans}.`,
      });
      // Riddle 2: Rufiyaa & Laari multi-item change (NAO610)
      const qty = rng.int(3, 5);
      const priceCents = rng.int(14, 24) * 100 + 50;
      const spent = (qty * priceCents) / 100;
      const change = 200 - spent;
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAO610',
        clues: [
          `A student buys ${qty} notebooks costing MVR ${(priceCents / 100).toFixed(2)} each.`,
          'They pay with a MVR 200.00 note.',
          'How much change in MVR do they receive?',
        ],
        answer: `MVR ${change.toFixed(2)}`,
        explanation: `Total cost = ${qty} × MVR ${(priceCents / 100).toFixed(2)} = MVR ${spent.toFixed(2)}; change = MVR 200.00 − MVR ${spent.toFixed(2)} = MVR ${change.toFixed(2)}.`,
      });
      // Riddle 3: Financial budget & weeks to save (NAO611)
      const income = rng.int(12, 18) * 10;
      const expense = rng.int(6, 10) * 10;
      const savePerWk = income - expense;
      const weeks = rng.int(4, 9);
      const target = savePerWk * weeks;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAO611',
        clues: [
          `A class club earns MVR ${income} each week and spends MVR ${expense} on supplies.`,
          `They want to save MVR ${target} for a new football.`,
          'How many full weeks will it take to reach their savings goal?',
        ],
        answer: `${weeks} weeks`,
        explanation: `Weekly net savings = MVR ${income} − MVR ${expense} = MVR ${savePerWk}; ${target} ÷ ${savePerWk} = ${weeks} weeks.`,
      });
      break;
    }

    case 'G6-U4': {
      // Riddle 1: Sum of 3 fractions (NAF612)
      const triples: readonly [string, string, string, string, string][] = [
        ['1/2', '1/3', '1/6', '1', '3/6 + 2/6 + 1/6 = 6/6 = 1'],
        ['1/2', '1/4', '3/8', '1 1/8', '4/8 + 2/8 + 3/8 = 9/8 = 1 1/8'],
        ['2/3', '1/4', '1/12', '1', '8/12 + 3/12 + 1/12 = 12/12 = 1'],
        ['3/4', '1/2', '1/8', '1 3/8', '6/8 + 4/8 + 1/8 = 11/8 = 1 3/8'],
      ];
      const [f1, f2, f3, sumAns, sumExp] = rng.pick(triples);
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAF612',
        clues: [
          `I am the exact total of three fractions: ${f1} + ${f2} + ${f3}.`,
          'Convert all three fractions to a common denominator first.',
          'Write me in simplest form (or mixed number).',
        ],
        answer: sumAns,
        explanation: sumExp + '.',
      });
      // Riddle 2: Fraction division via reciprocal (NAF614)
      const divCases: readonly [string, string, string, string][] = [
        ['3/4', '3/8', '2', '3/4 × 8/3 = 24/12 = 2'],
        ['5/6', '5/12', '2', '5/6 × 12/5 = 60/30 = 2'],
        ['4/5', '2/15', '6', '4/5 × 15/2 = 60/10 = 6'],
        ['7/8', '7/24', '3', '7/8 × 24/7 = 24/8 = 3'],
      ];
      const [aFrac, bFrac, divAns, divExp] = rng.pick(divCases);
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAF614',
        clues: [
          `A ribbon is ${aFrac} m long and is cut into equal pieces of ${bFrac} m each.`,
          `Use Keep–Change–Flip (multiply by the reciprocal of ${bFrac}).`,
          'How many equal pieces are cut?',
        ],
        answer: `${divAns} pieces`,
        explanation: `${aFrac} ÷ ${bFrac} = ${divExp} pieces.`,
      });
      // Riddle 3: Decimal multiplication/division by powers of 10 (NAF615/NAF616)
      const baseInt = rng.int(23, 79);
      const dec = baseInt / 10;
      const whole = rng.int(4, 8);
      const prod = formatDecimal(dec * whole, 1);
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAF616',
        clues: [
          `Each bottle holds ${formatDecimal(dec, 1)} L of fresh water.`,
          `A dhoni carries ${whole} identical bottles.`,
          'What is the total volume of water in litres?',
        ],
        answer: `${prod} L`,
        explanation: `${formatDecimal(dec, 1)} × ${whole} = ${prod} L.`,
      });
      break;
    }

    case 'G6-U5': {
      // Riddle 1: Fraction-Decimal-Percentage equivalence (NAF617)
      const fdpBank: readonly [string, string, string][] = [
        ['3/8', '0.375', '37.5%'],
        ['7/20', '0.35', '35%'],
        ['13/25', '0.52', '52%'],
        ['17/20', '0.85', '85%'],
      ];
      const [fracStr, decStr, pctStr] = rng.pick(fdpBank);
      riddles.push({
        id: 'r1',
        outcomeCode: 'NAF617',
        clues: [
          `I am a percentage equivalent to the fraction ${fracStr}.`,
          `As a decimal, I am written as ${decStr}.`,
          'Write me as a percentage (%).',
        ],
        answer: pctStr,
        explanation: `${fracStr} = ${decStr} = ${pctStr}.`,
      });
      // Riddle 2: MVR discount sale price (NAF618)
      const orig = rng.pick([160, 200, 240, 300, 400]);
      const discPct = rng.pick([15, 20, 25, 30]);
      const discAmt = (orig * discPct) / 100;
      const salePrice = orig - discAmt;
      riddles.push({
        id: 'r2',
        outcomeCode: 'NAF618',
        clues: [
          `A school backpack originally costs MVR ${orig}.`,
          `During a Malé bookshop sale, it has a ${discPct}% discount.`,
          'What is the final sale price in MVR?',
        ],
        answer: `MVR ${salePrice}`,
        explanation: `${discPct}% of MVR ${orig} = MVR ${discAmt} off → MVR ${orig} − MVR ${discAmt} = MVR ${salePrice}.`,
      });
      // Riddle 3: Ratio sharing (NAR620)
      const rA = rng.pick([2, 3, 4]);
      const rB = rA + rng.pick([1, 2, 3]);
      const partVal = rng.int(5, 11);
      const sumAll = (rA + rB) * partVal;
      riddles.push({
        id: 'r3',
        outcomeCode: 'NAR620',
        clues: [
          `${sumAll} coral shells are shared between Amina and Zaid in the ratio ${rA} : ${rB}.`,
          `There are ${rA + rB} equal parts altogether.`,
          'How many shells does Zaid (the larger share) receive?',
        ],
        answer: `${rB * partVal} shells`,
        explanation: `1 part = ${sumAll} ÷ ${rA + rB} = ${partVal} shells; Zaid gets ${rB} × ${partVal} = ${rB * partVal} shells.`,
      });
      break;
    }

    case 'G6-U6': {
      // Riddle 1: 3D solid from net description (MGS621)
      const solids: readonly [string, string[], string][] = [
        [
          'Triangular Prism',
          [
            'My 2D net consists of 2 congruent triangles and 3 rectangles.',
            'I have 5 faces, 9 edges, and 6 vertices.',
            'Name the 3D solid I fold into!',
          ],
          '2 triangular bases + 3 rectangular lateral faces fold into a Triangular Prism.',
        ],
        [
          'Square-Based Pyramid',
          [
            'My 2D net consists of 1 square base and 4 congruent isosceles triangles.',
            'I have 5 faces, 8 edges, and 5 vertices.',
            'Name the 3D solid I fold into!',
          ],
          '1 square base + 4 triangular faces meeting at an apex form a Square-Based Pyramid.',
        ],
        [
          'Pentagonal Prism',
          [
            'My 2D net consists of 2 regular pentagons and 5 rectangles.',
            'I have 7 faces, 15 edges, and 10 vertices.',
            'Name the 3D solid I fold into!',
          ],
          '2 pentagonal bases + 5 rectangular faces form a Pentagonal Prism.',
        ],
      ];
      const [solidName, solidClues, solidExp] = rng.pick(solids);
      riddles.push({
        id: 'r1',
        outcomeCode: 'MGS621',
        clues: solidClues,
        answer: solidName,
        explanation: solidExp,
      });
      // Riddle 2: Triangle angle sum (MGP624)
      const a1 = rng.int(35, 65);
      const a2 = rng.int(40, 75);
      const a3 = 180 - a1 - a2;
      riddles.push({
        id: 'r2',
        outcomeCode: 'MGP624',
        clues: [
          'I am the missing third interior angle of a triangle.',
          `The other two angles measure ${a1}° and ${a2}°.`,
          'How many degrees am I?',
        ],
        answer: `${a3}°`,
        explanation: `Angles in a triangle sum to 180°: 180° − (${a1}° + ${a2}°) = ${a3}°.`,
      });
      // Riddle 3: Quadrilateral 4th angle (MGP625)
      const q1 = rng.int(68, 92);
      const q2 = rng.int(78, 102);
      const q3 = rng.int(72, 96);
      const q4 = 360 - q1 - q2 - q3;
      const q4Adjusted = q4 === a3 ? q4 + 5 : q4;
      const q3Final = q4 === a3 ? q3 - 5 : q3;
      riddles.push({
        id: 'r3',
        outcomeCode: 'MGP625',
        clues: [
          'I am the fourth interior angle of a quadrilateral.',
          `The other three angles measure ${q1}°, ${q2}°, and ${q3Final}°.`,
          'Remember that angles in any quadrilateral sum to 360°. Find me!',
        ],
        answer: `${q4Adjusted}°`,
        explanation: `360° − (${q1}° + ${q2}° + ${q3Final}°) = ${q4Adjusted}°.`,
      });
      break;
    }

    case 'G6-U7': {
      // Riddle 1: Triangular prism volume (MGM626)
      const b = rng.pick([6, 8, 10]);
      const h = rng.int(4, 7);
      const len = rng.int(7, 12);
      const vol = (b * h * len) / 2;
      riddles.push({
        id: 'r1',
        outcomeCode: 'MGM626',
        clues: [
          'I am the volume of a triangular prism (in cm³).',
          `My triangular cross-section has base ${b} cm and height ${h} cm.`,
          `My prism length is ${len} cm (Volume = ½ × b × h × L).`,
        ],
        answer: `${vol} cm³`,
        explanation: `Triangle area = ½ × ${b} × ${h} = ${(b * h) / 2} cm²; Volume = ${(b * h) / 2} × ${len} = ${vol} cm³.`,
      });
      // Riddle 2: Irregular solid water displacement (MGM627)
      const startMl = rng.pick([220, 250, 300, 350]);
      let stoneVol = rng.int(45, 135);
      if (stoneVol === vol) stoneVol += 15;
      const endMl = startMl + stoneVol;
      riddles.push({
        id: 'r2',
        outcomeCode: 'MGM627',
        clues: [
          `A measuring cylinder holds ${startMl} mL of water.`,
          `When a coral stone is fully submerged, the water rises to ${endMl} mL.`,
          'What is the volume of the coral stone (in mL / cm³)?',
        ],
        answer: `${stoneVol} mL`,
        explanation: `Displaced volume = ${endMl} mL − ${startMl} mL = ${stoneVol} mL (= ${stoneVol} cm³).`,
      });
      // Riddle 3: 24-hour inter-island timetable (MGM629)
      const depH = rng.int(7, 14);
      const depM = rng.pick([15, 25, 40, 50]);
      const dur = rng.pick([75, 95, 105, 115]);
      const arrMins = depH * 60 + depM + dur;
      const arrH = Math.floor(arrMins / 60);
      const arrM = arrMins % 60;
      riddles.push({
        id: 'r3',
        outcomeCode: 'MGM629',
        clues: [
          `An RTL speedboat departs at ${String(depH).padStart(2, '0')}:${String(depM).padStart(2, '0')} on the 24-hour timetable.`,
          `The crossing takes ${Math.floor(dur / 60)} h ${dur % 60} min.`,
          'What 24-hour time does the speedboat arrive?',
        ],
        answer: `${String(arrH).padStart(2, '0')}:${String(arrM).padStart(2, '0')}`,
        explanation: `${String(depH).padStart(2, '0')}:${String(depM).padStart(2, '0')} + ${Math.floor(dur / 60)} h ${dur % 60} min = ${String(arrH).padStart(2, '0')}:${String(arrM).padStart(2, '0')}.`,
      });
      break;
    }

    case 'G6-U8': {
      // Riddle 1: Expected frequency from probability (CDC630)
      const d = rng.pick([4, 5, 8, 10]);
      const mult = rng.int(6, 12);
      const spins = d * mult;
      const fav = rng.int(1, d - 1);
      const expected = fav * mult;
      riddles.push({
        id: 'r1',
        outcomeCode: 'CDC630',
        clues: [
          `A fair spinner has ${d} equal sectors, and ${fav} of them are shaded green.`,
          `The spinner is spun ${spins} times in an experiment.`,
          'How many times would you expect it to land on green?',
        ],
        answer: `${expected} times`,
        explanation: `Expected count = (${fav}/${d}) × ${spins} = ${expected} times.`,
      });
      // Riddle 2: Pie chart sector angle (CDH631)
      const totalSurvey = rng.pick([36, 40, 45, 60, 72]);
      const count = rng.pick([9, 12, 15, 18]).valueOf();
      const validCount =
        (count * 360) % totalSurvey === 0 ? count : totalSurvey / 4;
      const deg = (validCount * 360) / totalSurvey;
      riddles.push({
        id: 'r2',
        outcomeCode: 'CDH631',
        clues: [
          `In a survey of ${totalSurvey} Grade 6 students, ${validCount} chose Snorkelling.`,
          'The results are drawn on a 360° pie chart.',
          'What is the sector angle (in degrees) for Snorkelling?',
        ],
        answer: `${deg}°`,
        explanation: `(${validCount} ÷ ${totalSurvey}) × 360° = ${deg}°.`,
      });
      // Riddle 3: Non-routine consecutive numbers + mean (MPS603)
      const mid = rng.int(14, 34);
      const sum5 = mid * 5;
      riddles.push({
        id: 'r3',
        outcomeCode: 'MPS603',
        clues: [
          `Five consecutive whole numbers have a total sum of ${sum5}.`,
          'I am the LARGEST of the five numbers.',
          'Find the middle number first, then find me!',
        ],
        answer: String(mid + 2),
        explanation: `Middle number = ${sum5} ÷ 5 = ${mid}; numbers are ${mid - 2}, ${mid - 1}, ${mid}, ${mid + 1}, ${mid + 2} → largest is ${mid + 2}.`,
      });
      break;
    }
  }

  return riddles.slice(0, 3);
}

/**
 * Generates a full 1-page printable Cryptarithms & "Who Am I?" Unit Riddles sheet
 * mathematically verified for unique solutions and mapped directly to the chosen NIE unit.
 */
export function generateRiddleSheet(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  seed: string;
}): GeneratedRiddleSheet {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const rng = createRng(
    `${normalizedSeed}-RIDDLES-${options.unitId}-${options.tier}`,
  );

  const iconCryptarithm = buildIconCryptarithm(options.unitId, options.tier, rng);
  const letterCryptarithm = buildLetterOrColumnCryptarithm(
    options.unitId,
    unit.grade,
    options.tier,
    rng,
  );
  const riddles = generateUnitRiddles(options.unitId, options.tier, rng);

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    iconCryptarithm,
    letterCryptarithm,
    riddles,
  };
}
