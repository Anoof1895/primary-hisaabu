import { describe, expect, it } from 'vitest';
import {
  applyDrillPreset,
  createDefaultDrillConfig,
  cycleDrillItemStyle,
  digitBounds,
  formatDivisionDecimal,
  formatScaledInteger,
  generateArithmeticDrillSheet,
  generateReplacementDrillItem,
  hasAdditionCarry,
  hasBorrowAcrossZero,
  hasSubtractionBorrow,
  parseCustomNumberList,
  resolveDrillAutoColumns,
  resolveDrillItemStyle,
  type ArithmeticDrillConfig,
} from './arithmeticDrills';

const SEEDS = ['MV-4K9P', 'MV-7T2W', 'MV-9X3Q', 'MV-2M8N', 'MV-6H5R'];

function numDigits(n: number): number {
  return String(Math.abs(Math.trunc(n))).length;
}

describe('Arithmetic Drills Engine — Digit Guards', () => {
  it('enforces exact digit counts for Addition across 1×1 through 5×5', () => {
    const combos: Array<[1 | 2 | 3 | 4 | 5, 1 | 2 | 3 | 4 | 5]> = [
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 2],
      [3, 3],
      [4, 3],
      [4, 4],
      [5, 4],
      [5, 5],
    ];
    for (const [d1, d2] of combos) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(4),
        operators: ['addition'],
        questionCount: 16,
        addition: { firstDigits: d1, secondDigits: d2 },
        additionCarry: 'mixed',
        decimalPlaces: 0,
      };
      const sheet = generateArithmeticDrillSheet(config, 'MV-4K9P', 4);
      expect(sheet.items).toHaveLength(16);
      for (const item of sheet.items) {
        expect(numDigits(item.aScaled)).toBe(d1);
        expect(numDigits(item.bScaled)).toBe(d2);
        expect(item.resultScaled).toBe(item.aScaled + item.bScaled);
      }
    }
  });

  it('enforces exact digit counts and non-negative guarantee (a >= b) for Subtraction across 1×1 through 5×5', () => {
    const combos: Array<[1 | 2 | 3 | 4 | 5, 1 | 2 | 3 | 4 | 5]> = [
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 2],
      [3, 3],
      [4, 3],
      [4, 4],
      [5, 4],
      [5, 5],
    ];
    for (const [d1, d2] of combos) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(4),
        operators: ['subtraction'],
        questionCount: 16,
        subtraction: { firstDigits: d1, secondDigits: d2 },
        subtractionBorrow: 'mixed',
        allowNegatives: false,
        decimalPlaces: 0,
      };
      const sheet = generateArithmeticDrillSheet(config, 'MV-7T2W', 4);
      expect(sheet.items).toHaveLength(16);
      for (const item of sheet.items) {
        expect(numDigits(item.aScaled)).toBe(d1);
        expect(numDigits(item.bScaled)).toBe(d2);
        expect(item.aScaled).toBeGreaterThanOrEqual(item.bScaled);
        expect(item.resultScaled).toBe(item.aScaled - item.bScaled);
      }
    }
  });

  it('enforces exact digit counts for Multiplication across 1×1 through 4×2', () => {
    const combos: Array<[1 | 2 | 3 | 4, 1 | 2]> = [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [2, 2],
      [3, 2],
      [4, 2],
    ];
    for (const [d1, d2] of combos) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(5),
        operators: ['multiplication'],
        questionCount: 16,
        multiplication: { firstDigits: d1, secondDigits: d2 },
        chosenMultipliers: [],
        customMultipliersRaw: '',
        timesTablesMode: false,
        decimalPlaces: 0,
      };
      const sheet = generateArithmeticDrillSheet(config, 'MV-9X3Q', 5);
      expect(sheet.items).toHaveLength(16);
      for (const item of sheet.items) {
        expect(numDigits(item.aScaled)).toBe(d1);
        expect(numDigits(item.bScaled)).toBe(d2);
        expect(item.resultScaled).toBe(item.aScaled * item.bScaled);
      }
    }
  });

  it('enforces exact digit counts for Division across 1÷1 through 4÷2', () => {
    const combos: Array<[1 | 2 | 3 | 4, 1 | 2]> = [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [2, 2],
      [3, 2],
      [4, 2],
    ];
    for (const [d1, d2] of combos) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(6),
        operators: ['division'],
        questionCount: 12,
        division: { dividendDigits: d1, divisorDigits: d2 },
        chosenDivisors: [],
        customDivisorsRaw: '',
        divisionRemainder: 'exact',
        decimalPlaces: 0,
      };
      const sheet = generateArithmeticDrillSheet(config, 'MV-2M8N', 6);
      expect(sheet.items).toHaveLength(12);
      for (const item of sheet.items) {
        expect(numDigits(item.aScaled)).toBe(d1);
        expect(numDigits(item.bScaled)).toBe(d2);
        expect(item.aScaled % item.bScaled).toBe(0);
        expect(item.resultScaled * item.bScaled).toBe(item.aScaled);
      }
    }
  });
});

describe('Arithmetic Drills Engine — Chosen Multipliers & Chosen Divisors', () => {
  it('strictly draws second factor from Chosen Multipliers [2, 3, 4] while keeping First digits = 3 across all seeds', () => {
    const allowed = new Set([2, 3, 4]);
    for (const seed of SEEDS) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(4),
        operators: ['multiplication'],
        questionCount: 20,
        multiplication: { firstDigits: 3, secondDigits: 2 },
        chosenMultipliers: [2, 3, 4],
        customMultipliersRaw: '',
        timesTablesMode: false,
      };
      const sheet = generateArithmeticDrillSheet(config, seed, 4);
      expect(sheet.items).toHaveLength(20);
      for (const item of sheet.items) {
        expect(item.aScaled).toBeGreaterThanOrEqual(100);
        expect(item.aScaled).toBeLessThanOrEqual(999);
        expect(allowed.has(item.bScaled)).toBe(true);
        expect(item.resultScaled).toBe(item.aScaled * item.bScaled);
      }
    }
  });

  it('supports custom comma-separated multipliers like [10, 25, 100] at any first digit length', () => {
    expect(parseCustomNumberList('10, 25, 100, abc, 0, -5, 25')).toEqual([
      10, 25, 100,
    ]);
    const allowed = new Set([10, 25, 100]);
    for (const seed of SEEDS) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(5),
        operators: ['multiplication'],
        questionCount: 16,
        multiplication: { firstDigits: 4, secondDigits: 1 },
        chosenMultipliers: [],
        customMultipliersRaw: '10, 25, 100',
        timesTablesMode: false,
      };
      const sheet = generateArithmeticDrillSheet(config, seed, 5);
      for (const item of sheet.items) {
        expect(numDigits(item.aScaled)).toBe(4);
        expect(allowed.has(item.bScaled)).toBe(true);
        expect(item.resultScaled).toBe(item.aScaled * item.bScaled);
      }
    }
  });

  it('strictly draws divisors from Chosen Divisors [2, 3, 4] and custom divisors for 3-digit division across all seeds', () => {
    const allowed = new Set([2, 3, 4, 25]);
    for (const seed of SEEDS) {
      const config: ArithmeticDrillConfig = {
        ...createDefaultDrillConfig(5),
        operators: ['division'],
        questionCount: 20,
        division: { dividendDigits: 3, divisorDigits: 2 },
        chosenDivisors: [2, 3, 4],
        customDivisorsRaw: '25',
        divisionRemainder: 'mixed',
      };
      const sheet = generateArithmeticDrillSheet(config, seed, 5);
      for (const item of sheet.items) {
        expect(numDigits(item.aScaled)).toBe(3);
        expect(allowed.has(item.bScaled)).toBe(true);
        expect(item.resultScaled * item.bScaled + item.remainder).toBe(
          item.aScaled,
        );
        expect(item.remainder).toBeGreaterThanOrEqual(0);
        expect(item.remainder).toBeLessThan(item.bScaled);
      }
    }
  });
});

describe('Arithmetic Drills Engine — Pedagogical Mathematical Invariants', () => {
  it('mathematically enforces no-carry and require-carry per column', () => {
    for (const seed of SEEDS) {
      const noCarry = generateArithmeticDrillSheet(
        {
          ...createDefaultDrillConfig(4),
          operators: ['addition'],
          questionCount: 24,
          addition: { firstDigits: 4, secondDigits: 4 },
          additionCarry: 'no-carry',
        },
        seed,
      );
      for (const item of noCarry.items) {
        expect(hasAdditionCarry(item.aScaled, item.bScaled)).toBe(false);
        expect(item.resultScaled).toBe(item.aScaled + item.bScaled);
      }

      const reqCarry = generateArithmeticDrillSheet(
        {
          ...createDefaultDrillConfig(4),
          operators: ['addition'],
          questionCount: 24,
          addition: { firstDigits: 4, secondDigits: 4 },
          additionCarry: 'require-carry',
        },
        seed,
      );
      for (const item of reqCarry.items) {
        expect(hasAdditionCarry(item.aScaled, item.bScaled)).toBe(true);
        expect(item.resultScaled).toBe(item.aScaled + item.bScaled);
      }
    }
  });

  it('mathematically enforces no-borrow, require-borrow, and across-zeros', () => {
    for (const seed of SEEDS) {
      const noBorrow = generateArithmeticDrillSheet(
        {
          ...createDefaultDrillConfig(4),
          operators: ['subtraction'],
          questionCount: 20,
          subtraction: { firstDigits: 4, secondDigits: 4 },
          subtractionBorrow: 'no-borrow',
        },
        seed,
      );
      for (const item of noBorrow.items) {
        expect(item.aScaled).toBeGreaterThanOrEqual(item.bScaled);
        expect(hasSubtractionBorrow(item.aScaled, item.bScaled)).toBe(false);
      }

      const reqBorrow = generateArithmeticDrillSheet(
        {
          ...createDefaultDrillConfig(4),
          operators: ['subtraction'],
          questionCount: 20,
          subtraction: { firstDigits: 4, secondDigits: 4 },
          subtractionBorrow: 'require-borrow',
        },
        seed,
      );
      for (const item of reqBorrow.items) {
        expect(item.aScaled).toBeGreaterThan(item.bScaled);
        expect(hasSubtractionBorrow(item.aScaled, item.bScaled)).toBe(true);
      }

      const acrossZeros = generateArithmeticDrillSheet(
        {
          ...createDefaultDrillConfig(4),
          operators: ['subtraction'],
          questionCount: 20,
          subtraction: { firstDigits: 4, secondDigits: 4 },
          subtractionBorrow: 'across-zeros',
        },
        seed,
      );
      for (const item of acrossZeros.items) {
        expect(item.aScaled).toBeGreaterThan(item.bScaled);
        expect(hasBorrowAcrossZero(item.aScaled, item.bScaled)).toBe(true);
      }
    }
  });

  it('allows negative subtraction results only when allowNegatives is enabled', () => {
    const sheet = generateArithmeticDrillSheet(
      {
        ...createDefaultDrillConfig(6),
        operators: ['subtraction'],
        questionCount: 30,
        subtraction: { firstDigits: 3, secondDigits: 3 },
        subtractionBorrow: 'mixed',
        allowNegatives: true,
      },
      'MV-4K9P',
      6,
    );
    const negativeItems = sheet.items.filter((i) => i.resultScaled < 0);
    expect(negativeItems.length).toBeGreaterThan(0);
    for (const item of negativeItems) {
      expect(item.answerDisplay.startsWith('−')).toBe(true);
      expect(item.resultScaled).toBe(item.aScaled - item.bScaled);
    }
  });

  it('enforces exact division, with-remainders, and decimal division answers accurately', () => {
    const exactSheet = generateArithmeticDrillSheet(
      {
        ...createDefaultDrillConfig(4),
        operators: ['division'],
        questionCount: 20,
        division: { dividendDigits: 3, divisorDigits: 1 },
        divisionRemainder: 'exact',
      },
      'MV-4K9P',
    );
    for (const item of exactSheet.items) {
      expect(item.aScaled % item.bScaled).toBe(0);
      expect(item.remainder).toBe(0);
      expect(item.answerDisplay).not.toContain('R');
    }

    const remSheet = generateArithmeticDrillSheet(
      {
        ...createDefaultDrillConfig(4),
        operators: ['division'],
        questionCount: 20,
        division: { dividendDigits: 3, divisorDigits: 1 },
        divisionRemainder: 'with-remainders',
        divisionAnswerFormat: 'remainder',
      },
      'MV-7T2W',
    );
    for (const item of remSheet.items) {
      expect(item.remainder).toBeGreaterThan(0);
      expect(item.remainder).toBeLessThan(item.bScaled);
      expect(item.resultScaled * item.bScaled + item.remainder).toBe(
        item.aScaled,
      );
      expect(item.answerDisplay).toBe(
        `${formatScaledInteger(item.resultScaled, 0)} R ${item.remainder}`,
      );
    }

    const decSheet = generateArithmeticDrillSheet(
      {
        ...createDefaultDrillConfig(6),
        operators: ['division'],
        questionCount: 16,
        division: { dividendDigits: 3, divisorDigits: 1 },
        divisionRemainder: 'with-remainders',
        divisionAnswerFormat: 'decimal',
      },
      'MV-9X3Q',
      6,
    );
    for (const item of decSheet.items) {
      expect(item.answerDisplay).toContain('.');
      expect(item.answerDisplay).not.toContain('≈');
    }

    expect(formatDivisionDecimal(473, 4)).toEqual({
      text: '118.25',
      exact: true,
    });
  });

  it('supports decimals (1 d.p. and 2 d.p.) with zero floating-point drift', () => {
    expect(formatScaledInteger(125, 2)).toBe('1.25');
    expect(formatScaledInteger(43250, 2)).toBe('432.50');
    expect(formatScaledInteger(-35, 1)).toBe('−3.5');

    const decAdd = generateArithmeticDrillSheet(
      {
        ...createDefaultDrillConfig(6),
        operators: ['addition', 'subtraction', 'multiplication', 'division'],
        questionCount: 24,
        decimalPlaces: 2,
      },
      'MV-6H5R',
      6,
    );
    for (const item of decAdd.items) {
      expect(item.aDisplay).toMatch(/\.\d{2}$/);
      expect(item.answerDisplay).toMatch(/\.\d{2}$/);
      if (item.operator === 'addition') {
        expect(item.resultScaled).toBe(item.aScaled + item.bScaled);
      } else if (item.operator === 'subtraction') {
        expect(item.resultScaled).toBe(item.aScaled - item.bScaled);
      } else if (item.operator === 'multiplication') {
        expect(item.resultScaled).toBe(item.aScaled * item.bScaled);
      } else {
        expect(item.resultScaled * item.bScaled).toBe(item.aScaled);
      }
    }
  });

  it('supports Times Tables Sprint, Missing-Number equations, zero duplicates, and deterministic seeds', () => {
    const sprintConfig = applyDrillPreset(
      createDefaultDrillConfig(4),
      'times-tables',
    );
    const sheetA = generateArithmeticDrillSheet(sprintConfig, 'MV-4K9P', 4);
    const sheetB = generateArithmeticDrillSheet(sprintConfig, 'MV-4K9P', 4);

    expect(sheetA).toEqual(sheetB);
    expect(sheetA.items).toHaveLength(24);
    const keys = new Set(sheetA.items.map((i) => i.canonicalKey));
    expect(keys.size).toBe(24);
    for (const item of sheetA.items) {
      expect(item.aScaled).toBeGreaterThanOrEqual(1);
      expect(item.aScaled).toBeLessThanOrEqual(12);
      expect(item.bScaled).toBeGreaterThanOrEqual(2);
      expect(item.bScaled).toBeLessThanOrEqual(12);
    }

    const missingConfig: ArithmeticDrillConfig = {
      ...createDefaultDrillConfig(5),
      operators: ['addition', 'subtraction', 'multiplication', 'division'],
      questionCount: 20,
      problemType: 'missing-number',
      divisionRemainder: 'with-remainders', // should still force exact for missing-number
    };
    const missingSheet = generateArithmeticDrillSheet(
      missingConfig,
      'MV-4K9P',
      5,
    );
    for (const item of missingSheet.items) {
      expect(item.problemType).toBe('missing-number');
      expect(['first', 'second']).toContain(item.missingSlot);
      const expectedAnswer =
        item.missingSlot === 'first' ? item.aDisplay : item.bDisplay;
      expect(item.answerDisplay).toBe(expectedAnswer);
      if (item.operator === 'division') {
        expect(item.remainder).toBe(0);
      }
    }

    // Replacement swap returns a distinct valid item
    const existingKeys = new Set(sheetA.items.map((i) => i.canonicalKey));
    const replacement = generateReplacementDrillItem(
      sprintConfig,
      'MV-4K9P',
      0,
      1,
      existingKeys,
      'multiplication',
    );
    expect(existingKeys.has(replacement.canonicalKey)).toBe(false);
    expect(replacement.resultScaled).toBe(
      replacement.aScaled * replacement.bScaled,
    );
  });

  it('cycles per-question styles and resolves smart auto-columns cleanly', () => {
    expect(cycleDrillItemStyle('horizontal', 'addition')).toBe('vertical');
    expect(cycleDrillItemStyle('vertical', 'addition')).toBe('horizontal');
    expect(cycleDrillItemStyle('horizontal', 'division')).toBe('vertical');
    expect(cycleDrillItemStyle('vertical', 'division')).toBe('long-division');
    expect(cycleDrillItemStyle('long-division', 'division')).toBe('horizontal');

    const sprintConfig = applyDrillPreset(
      createDefaultDrillConfig(4),
      'times-tables',
    );
    const sprintSheet = generateArithmeticDrillSheet(sprintConfig, 'MV-4K9P');
    expect(
      resolveDrillAutoColumns(sprintSheet.items, sprintConfig, {
        orientation: 'portrait',
        columnLayout: 'auto',
      }),
    ).toBe(4);

    // 3x2 vertical multiplication (12 and 16 Qs) defaults to 3 columns in Auto
    const mul3x2Config: ArithmeticDrillConfig = {
      ...createDefaultDrillConfig(4),
      operators: ['multiplication'],
      multiplication: { firstDigits: 3, secondDigits: 2 },
      displayStyle: 'vertical',
      questionCount: 12,
      columnOverride: 'auto',
    };
    const mul3x2Sheet = generateArithmeticDrillSheet(mul3x2Config, 'MV-4K9P');
    expect(
      resolveDrillAutoColumns(mul3x2Sheet.items, mul3x2Config, {
        orientation: 'portrait',
        columnLayout: 'auto',
      }),
    ).toBe(3);

    // Explicit columnOverride (2 | 3 | 4) overrides Auto
    expect(
      resolveDrillAutoColumns(
        mul3x2Sheet.items,
        { ...mul3x2Config, columnOverride: 4 },
        { orientation: 'portrait', columnLayout: 'auto' },
      ),
    ).toBe(4);

    // Compact 2x1 vertical stacks default to 4 columns in Auto
    const compactStackConfig: ArithmeticDrillConfig = {
      ...createDefaultDrillConfig(4),
      operators: ['addition'],
      addition: { firstDigits: 2, secondDigits: 1 },
      displayStyle: 'vertical',
      questionCount: 16,
      columnOverride: 'auto',
    };
    const compactStackSheet = generateArithmeticDrillSheet(
      compactStackConfig,
      'MV-4K9P',
    );
    expect(
      resolveDrillAutoColumns(compactStackSheet.items, compactStackConfig, {
        orientation: 'portrait',
        columnLayout: 'auto',
      }),
    ).toBe(4);

    const longDivConfig: ArithmeticDrillConfig = {
      ...createDefaultDrillConfig(4),
      operators: ['division'],
      displayStyle: 'long-division',
      questionCount: 8,
    };
    const longDivSheet = generateArithmeticDrillSheet(longDivConfig, 'MV-4K9P');
    expect(resolveDrillItemStyle(longDivSheet.items[0])).toBe('long-division');
    expect(
      resolveDrillAutoColumns(longDivSheet.items, longDivConfig, {
        orientation: 'portrait',
        columnLayout: 'auto',
      }),
    ).toBe(2);

    expect(digitBounds(3)).toEqual([100, 999]);
  });
});
