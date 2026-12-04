import { describe, expect, it } from 'vitest';
import syllabusRaw from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import {
  cmToMetresDecimal,
  formatScaledDecimal,
  gToKgDecimal,
  mgm422Generator,
  mlToLitresDecimal,
  mToKmDecimal,
} from './MGM422';
import {
  calcLShapeMetrics,
  calcRectArea,
  calcRectPerimeter,
  calcRightTriangleArea,
  calcUnitGridPerimeter,
  mgm423Generator,
} from './MGM423';
import {
  calcPolygonPerimeter,
  mgm424Generator,
  rectanglesWithPerimeter,
} from './MGM424';
import {
  addMinutesToTime,
  format24Hour,
  formatDuration,
  mgt425Generator,
  minutesBetween,
  to12Hour,
  to24Hour,
} from './MGT425';
import {
  hoursToMinutes,
  hoursToSeconds,
  mgt426Generator,
  minutesToHoursAndMinutes,
  minutesToSeconds,
  secondsToMinutesAndSeconds,
} from './MGT426';
import {
  estimateGridArea,
  formatHalfArea,
  mgm427Generator,
} from './MGM427';

const SYLLABUS = syllabusRaw as SyllabusOutcome[];
const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];

const ALL_GENERATORS: readonly GeneratorModule[] = [
  mgm422Generator,
  mgm423Generator,
  mgm424Generator,
  mgt425Generator,
  mgt426Generator,
  mgm427Generator,
];

function getOutcome(code: string): SyllabusOutcome {
  const found = SYLLABUS.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Syllabus outcome ${code} not found`);
  }
  return found;
}

function makeConfig(
  outcomeCode: string,
  tier: DifficultyTier,
  questionCount: QuestionCount,
  seed: string,
): WorksheetConfig {
  return {
    outcomeCode,
    tier,
    questionCount,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Aminiya School',
  };
}

describe('Wave 4 Grade 4 Measurement & Time — Shared Generator Contracts', () => {
  for (const gen of ALL_GENERATORS) {
    describe(gen.outcomeCode, () => {
      const outcome = getOutcome(gen.outcomeCode);

      it('is strictly deterministic for identical seeds and varies for different seeds', () => {
        for (const tier of TIERS) {
          const cfgA = makeConfig(gen.outcomeCode, tier, 8, 'MV-7P4K');
          const ws1 = gen.generate(cfgA, outcome, createRng(cfgA.seed));
          const ws2 = gen.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(ws1).toEqual(ws2);

          const cfgB = makeConfig(gen.outcomeCode, tier, 8, 'MV-9Q2W');
          const ws3 = gen.generate(cfgB, outcome, createRng(cfgB.seed));
          const prompts1 = ws1.questions.map((q) => q.prompt);
          const prompts3 = ws3.questions.map((q) => q.prompt);
          expect(prompts1).not.toEqual(prompts3);
        }
      });

      it('produces zero duplicate prompts and complete answers/workingSteps across all tiers and counts', () => {
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const cfg = makeConfig(
              gen.outcomeCode,
              tier,
              count,
              `MV-${tier.slice(0, 2).toUpperCase()}${count}`,
            );
            const ws = gen.generate(cfg, outcome, createRng(cfg.seed));

            expect(ws.questions).toHaveLength(count);
            const promptSet = new Set(ws.questions.map((q) => q.prompt));
            expect(promptSet.size).toBe(count);

            ws.questions.forEach((q, idx) => {
              expect(q.number).toBe(idx + 1);
              expect(q.prompt.trim().length).toBeGreaterThan(10);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.workingSteps).toBeDefined();
              expect((q.workingSteps ?? []).length).toBeGreaterThan(0);
            });
          }
        }
      });
    });
  }
});

describe('MGM422 — Metric Units & Decimal Representations (Zero Floating-Point Drift)', () => {
  it('formats integer-scaled decimals accurately with zero drift', () => {
    expect(cmToMetresDecimal(150, true)).toBe('1.50');
    expect(cmToMetresDecimal(150, false)).toBe('1.5');
    expect(cmToMetresDecimal(165, true)).toBe('1.65');
    expect(cmToMetresDecimal(208, true)).toBe('2.08');
    expect(mToKmDecimal(1200)).toBe('1.2');
    expect(mToKmDecimal(2045)).toBe('2.045');
    expect(mlToLitresDecimal(375)).toBe('0.375');
    expect(mlToLitresDecimal(1250)).toBe('1.25');
    expect(gToKgDecimal(1009)).toBe('1.009');
    expect(formatScaledDecimal(300, 3, true)).toBe('0.3');
  });

  it('never contains floating-point drift artifacts in any generated text across seeds and tiers', () => {
    const outcome = getOutcome('MGM422');
    const driftRegex = /\d+\.\d*(0000|9999)\d+/;
    const seeds = ['MV-2A3B', 'MV-4C5D', 'MV-6E7F', 'MV-8G9H'];

    for (const tier of TIERS) {
      for (const seed of seeds) {
        const ws = mgm422Generator.generate(
          makeConfig('MGM422', tier, 10, seed),
          outcome,
          createRng(seed),
        );
        for (const q of ws.questions) {
          const combined = [q.prompt, q.answer, ...(q.workingSteps ?? [])].join(
            ' ',
          );
          expect(combined).not.toMatch(driftRegex);
        }
      }
    }
  });
});

describe('MGM423 — Area & Perimeter of Shapes and Composites', () => {
  it('computes exact rectangle, right-triangle, and L-shape area and perimeter', () => {
    expect(calcRectArea(8, 5)).toBe(40);
    expect(calcRectPerimeter(8, 5)).toBe(26);
    expect(calcRightTriangleArea(10, 6)).toBe(30);

    const l = calcLShapeMetrics(12, 8, 5, 3);
    expect(l.innerHoriz).toBe(7);
    expect(l.innerVert).toBe(5);
    expect(l.area).toBe(5 * 8 + 7 * 3); // 61
    expect(l.perimeter).toBe(2 * (12 + 8)); // 40
    expect(l.area).toBe(12 * 8 - 7 * 5); // 96 - 35 = 61
  });

  it('validates every generated composite-grid visual against exact area/perimeter math', () => {
    const outcome = getOutcome('MGM423');

    for (const tier of TIERS) {
      const ws = mgm423Generator.generate(
        makeConfig('MGM423', tier, 10, `MV-A423${tier[0].toUpperCase()}`),
        outcome,
        createRng(`MV-A423${tier[0].toUpperCase()}`),
      );

      for (const q of ws.questions) {
        if (!q.visual || q.visual.type !== 'composite-grid') continue;

        if (q.visual.variant === 'unit-grid' && q.visual.shadedCells) {
          const area = q.visual.shadedCells.length;
          const perim = calcUnitGridPerimeter(q.visual.shadedCells);
          expect(q.answer).toContain(`Area = ${area}`);
          expect(q.answer).toContain(`Perimeter = ${perim}`);
        }

        if (
          q.visual.variant === 'dimensioned' &&
          q.visual.shape === 'l-shape' &&
          q.visual.dimensions
        ) {
          expect(q.visual.splitLine).toBe(true);
          const parseNum = (s?: string) =>
            s && s !== '?' ? Number.parseInt(s, 10) : Number.NaN;
          const totalH = parseNum(q.visual.dimensions.left);
          const totalW = parseNum(q.visual.dimensions.bottom);
          const topLeftW = parseNum(q.visual.dimensions.topLeft);
          const rightH = parseNum(q.visual.dimensions.right);
          const m = calcLShapeMetrics(totalW, totalH, topLeftW, rightH);

          if (q.visual.dimensions.innerVert !== '?') {
            expect(parseNum(q.visual.dimensions.innerVert)).toBe(m.innerVert);
          }
          if (q.visual.dimensions.innerHoriz !== '?') {
            expect(parseNum(q.visual.dimensions.innerHoriz)).toBe(m.innerHoriz);
          }
          expect(q.answer).toContain(`Area = ${m.area}`);
          expect(q.answer).toContain(`Perimeter = ${m.perimeter}`);
        }

        if (
          q.visual.variant === 'dimensioned' &&
          q.visual.shape === 'polygon' &&
          q.visual.dimensions?.base &&
          q.visual.dimensions?.height
        ) {
          const base = Number.parseInt(q.visual.dimensions.base, 10);
          const height = Number.parseInt(q.visual.dimensions.height, 10);
          const triArea = calcRightTriangleArea(base, height);
          expect(q.answer).toContain(`${triArea}`);
        }
      }
    }
  });
});

describe('MGM424 — Linear Perimeters & Equal-Perimeter Shapes', () => {
  it('enumerates all distinct rectangles for a given even perimeter accurately', () => {
    const p18 = rectanglesWithPerimeter(18);
    expect(p18).toEqual([
      [8, 1],
      [7, 2],
      [6, 3],
      [5, 4],
    ]);
    for (const [l, w] of p18) {
      expect(calcPolygonPerimeter([l, w, l, w])).toBe(18);
    }
  });

  it('NEVER uses square units (cm², m², cm^2, m^2, sq cm, sq m) anywhere in any MGM424 worksheet', () => {
    const outcome = getOutcome('MGM424');
    const forbiddenSquareUnits = /(cm²|m²|cm\^2|m\^2|\bsq\s*cm\b|\bsq\s*m\b)/i;

    for (const tier of TIERS) {
      for (const seed of ['MV-P424A', 'MV-P424B', 'MV-P424C']) {
        const ws = mgm424Generator.generate(
          makeConfig('MGM424', tier, 10, seed),
          outcome,
          createRng(seed),
        );

        expect(ws.instructions).not.toMatch(forbiddenSquareUnits);
        for (const p of ws.mpsPrompts) {
          expect(p).not.toMatch(forbiddenSquareUnits);
        }

        for (const q of ws.questions) {
          const texts = [
            q.prompt,
            q.answer,
            ...(q.workingSteps ?? []),
            q.visual?.type === 'composite-grid' ? (q.visual.unitLabel ?? '') : '',
            q.visual?.alt ?? '',
          ];
          for (const t of texts) {
            expect(t).not.toMatch(forbiddenSquareUnits);
          }
        }
      }
    }
  });
});

describe('MGT425 — 12-Hour / 24-Hour Time & Timelines', () => {
  it('converts 12-hour and 24-hour times accurately including midday and midnight edges', () => {
    expect(to24Hour(12, 0, 'am')).toBe('00:00');
    expect(to24Hour(12, 15, 'am')).toBe('00:15');
    expect(to24Hour(7, 30, 'am')).toBe('07:30');
    expect(to24Hour(12, 0, 'pm')).toBe('12:00');
    expect(to24Hour(12, 45, 'pm')).toBe('12:45');
    expect(to24Hour(3, 35, 'pm')).toBe('15:35');
    expect(to24Hour(11, 55, 'pm')).toBe('23:55');

    expect(to12Hour(0, 0)).toBe('12:00 am');
    expect(to12Hour(0, 15)).toBe('12:15 am');
    expect(to12Hour(12, 0)).toBe('12:00 pm');
    expect(to12Hour(12, 45)).toBe('12:45 pm');
    expect(to12Hour(18, 10)).toBe('6:10 pm');
  });

  it('calculates elapsed durations accurately including crossing midnight', () => {
    expect(minutesBetween(7, 30, 9, 15)).toBe(105);
    expect(formatDuration(105)).toBe('1 h 45 min');
    expect(minutesBetween(22, 40, 1, 15)).toBe(155);
    expect(formatDuration(155)).toBe('2 h 35 min');

    const next = addMinutesToTime(23, 20, 75);
    expect(next).toEqual({ hour24: 0, minute: 35, crossedMidnight: true });
    expect(format24Hour(next.hour24, next.minute)).toBe('00:35');
  });

  it('generates valid timeline visuals with in-bounds jump indices across tiers', () => {
    const outcome = getOutcome('MGT425');

    for (const tier of TIERS) {
      const ws = mgt425Generator.generate(
        makeConfig('MGT425', tier, 10, `MV-T425${tier[0].toUpperCase()}`),
        outcome,
        createRng(`MV-T425${tier[0].toUpperCase()}`),
      );
      const timelines = ws.questions.filter(
        (q) => q.visual?.type === 'timeline',
      );
      expect(timelines.length).toBeGreaterThan(0);

      for (const q of timelines) {
        if (q.visual?.type !== 'timeline') continue;
        expect(q.visual.points.length).toBeGreaterThanOrEqual(2);
        expect(q.visual.jumps.length).toBeGreaterThanOrEqual(1);
        for (const j of q.visual.jumps) {
          expect(j.fromIndex).toBeGreaterThanOrEqual(0);
          expect(j.toIndex).toBeLessThan(q.visual.points.length);
          expect(j.fromIndex).not.toBe(j.toIndex);
        }
      }
    }
  });
});

describe('MGT426 — Converting Units of Time (× 60 / ÷ 60)', () => {
  it('computes exact hours <-> minutes <-> seconds conversions', () => {
    expect(hoursToMinutes(4)).toBe(240);
    expect(minutesToSeconds(5)).toBe(300);
    expect(hoursToSeconds(2)).toBe(7200);
    expect(minutesToHoursAndMinutes(155)).toEqual({ hours: 2, minutes: 35 });
    expect(secondsToMinutesAndSeconds(215)).toEqual({
      minutes: 3,
      seconds: 35,
    });
  });

  it('explicitly teaches × 60 / ÷ 60 operations in support tier', () => {
    const outcome = getOutcome('MGT426');
    const ws = mgt426Generator.generate(
      makeConfig('MGT426', 'support', 6, 'MV-T426S'),
      outcome,
      createRng('MV-T426S'),
    );

    const mentionsOp = ws.questions.filter((q) =>
      [q.prompt, q.answer, ...(q.workingSteps ?? [])]
        .join(' ')
        .match(/(× 60|÷ 60)/),
    );
    expect(mentionsOp.length).toBeGreaterThanOrEqual(5);
  });
});

describe('MGM427 — Estimating Measurements & Grid Area (Whole + 0.5 × Half)', () => {
  it('computes exact grid area from whole and half squares', () => {
    expect(estimateGridArea(4, 2)).toBe(5);
    expect(formatHalfArea(4, 2)).toBe('5');
    expect(estimateGridArea(3, 3)).toBe(4.5);
    expect(formatHalfArea(3, 3)).toBe('4.5');
    expect(estimateGridArea(9, 7)).toBe(12.5);
    expect(formatHalfArea(9, 7)).toBe('12.5');
  });

  it('validates every MGM427 grid visual has non-overlapping in-bounds cells and exact whole + 0.5*half area', () => {
    const outcome = getOutcome('MGM427');

    for (const tier of TIERS) {
      const ws = mgm427Generator.generate(
        makeConfig('MGM427', tier, 10, `MV-E427${tier[0].toUpperCase()}`),
        outcome,
        createRng(`MV-E427${tier[0].toUpperCase()}`),
      );

      const gridQuestions = ws.questions.filter(
        (q) => q.visual?.type === 'composite-grid',
      );
      expect(gridQuestions.length).toBeGreaterThan(0);

      for (const q of gridQuestions) {
        if (q.visual?.type !== 'composite-grid') continue;
        const cols = q.visual.gridCols ?? 0;
        const rows = q.visual.gridRows ?? 0;
        const shaded = q.visual.shadedCells ?? [];
        const halves = q.visual.halfCells ?? [];

        expect(shaded.length).toBeGreaterThan(0);
        expect(halves.length).toBeGreaterThan(0);

        const shadedSet = new Set<string>();
        for (const [c, r] of shaded) {
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThan(cols);
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThan(rows);
          const key = `${c},${r}`;
          expect(shadedSet.has(key)).toBe(false);
          shadedSet.add(key);
        }

        const halfSet = new Set<string>();
        for (const [c, r] of halves) {
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThan(cols);
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThan(rows);
          const key = `${c},${r}`;
          expect(shadedSet.has(key)).toBe(false);
          expect(halfSet.has(key)).toBe(false);
          halfSet.add(key);
        }

        const expectedArea = formatHalfArea(shaded.length, halves.length);
        expect(q.answer).toContain(expectedArea);
      }
    }
  });
});
