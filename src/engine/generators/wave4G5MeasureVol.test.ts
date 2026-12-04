import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import {
  MET_SERVICE_HOTTEST_DAY_2024,
  MET_SERVICE_LAAMU_GAN_MONTHLY_MAX,
} from '../../data/maldivesContext';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import {
  convertMetricExact,
  formatScaledDecimal,
  mgm525Generator,
  toTenths,
} from './MGM525';
import {
  calculateCuboidVolume,
  cm3ToLitresExact,
  cm3ToMl,
  mgm526Generator,
} from './MGM526';
import {
  createLShapeGeometry,
  lShapeArea,
  lShapePerimeter,
  mgm527Generator,
  polygonPerimeter,
} from './MGM527';
import {
  buildBridgeTimeline,
  formatClock12,
  formatDurationHM,
  hoursMinToMinutes,
  mgm528Generator,
  minsSecToSeconds,
  minutesToHoursMin,
  secondsToMinsSec,
} from './MGM528';

const outcomes = syllabusData as SyllabusOutcome[];

function getOutcome(code: string): SyllabusOutcome {
  const found = outcomes.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Missing syllabus outcome ${code}`);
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

const GENERATORS: readonly GeneratorModule[] = [
  mgm525Generator,
  mgm526Generator,
  mgm527Generator,
  mgm528Generator,
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7T2W', 'MV-9X3Q'] as const;

describe('Wave 4 Grade 5 Measurement & Volume — Shared Generator Invariants', () => {
  for (const gen of GENERATORS) {
    it(`${gen.outcomeCode}: is strictly deterministic for identical seeds`, () => {
      const outcome = getOutcome(gen.outcomeCode);
      for (const tier of TIERS) {
        const cfg = makeConfig(gen.outcomeCode, tier, 10, 'MV-4K9P');
        const runA = gen.generate(cfg, outcome, createRng(cfg.seed));
        const runB = gen.generate(cfg, outcome, createRng(cfg.seed));
        expect(runA).toEqual(runB);
      }
    });

    it(`${gen.outcomeCode}: covers all tiers & counts with zero duplicate prompts and complete answers/working`, () => {
      const outcome = getOutcome(gen.outcomeCode);
      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const cfg = makeConfig(gen.outcomeCode, tier, count, seed);
            const ws = gen.generate(cfg, outcome, createRng(cfg.seed));
            expect(ws.questions).toHaveLength(count);
            expect(ws.outcome.code).toBe(gen.outcomeCode);

            const seenPrompts = new Set<string>();
            for (let i = 0; i < ws.questions.length; i++) {
              const q = ws.questions[i];
              expect(q.number).toBe(i + 1);
              expect(q.prompt.trim().length).toBeGreaterThan(10);
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(q.workingSteps && q.workingSteps.length).toBeGreaterThan(0);
              expect(
                seenPrompts.has(q.prompt),
                `Duplicate prompt in ${gen.outcomeCode} (${tier}, n=${count}, seed=${seed}): ${q.prompt}`,
              ).toBe(false);
              seenPrompts.add(q.prompt);
            }
          }
        }
      }
    });
  }
});

describe('MGM525 — Metric Conversions & Zero Floating-Point Drift', () => {
  it('formats and converts scaled decimals with zero IEEE-754 drift', () => {
    expect(formatScaledDecimal(245, 100)).toBe('2.45');
    expect(formatScaledDecimal(250, 100, true)).toBe('2.5');
    expect(formatScaledDecimal(250, 100, false)).toBe('2.50');
    expect(formatScaledDecimal(3000, 1000, true)).toBe('3');
    expect(convertMetricExact(245, 100, 100, 'larger-to-smaller')).toBe('245');
    expect(convertMetricExact(375, 1, 100, 'smaller-to-larger')).toBe('3.75');
    expect(convertMetricExact(1250, 1, 1000, 'smaller-to-larger')).toBe('1.25');
    expect(convertMetricExact(3475, 1000, 1000, 'larger-to-smaller')).toBe(
      '3,475',
    );
  });

  it('computes Maldives Met Service temperature differences with exact 1 d.p. tenths', () => {
    const hulhule = MET_SERVICE_HOTTEST_DAY_2024.readings[0]; // 46.3
    const gan = MET_SERVICE_HOTTEST_DAY_2024.readings[3]; // 40.8
    const diffT = toTenths(hulhule.tempC) - toTenths(gan.tempC);
    expect(formatScaledDecimal(diffT, 10, false)).toBe('5.5');

    const mar = MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months[2]; // 31.6
    const sep = MET_SERVICE_LAAMU_GAN_MONTHLY_MAX.months[8]; // 30.5
    expect(formatScaledDecimal(toTenths(mar.tempC) - toTenths(sep.tempC), 10, false)).toBe(
      '1.1',
    );
  });

  it('never produces floating-point drift strings across all tiers and seeds', () => {
    const outcome = getOutcome('MGM525');
    const floatArtifactRegex = /\.\d*(0000|9999)\d*/;
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const cfg = makeConfig('MGM525', tier, 10, seed);
        const ws = mgm525Generator.generate(cfg, outcome, createRng(cfg.seed));
        for (const q of ws.questions) {
          expect(q.prompt).not.toMatch(floatArtifactRegex);
          expect(q.answer).not.toMatch(floatArtifactRegex);
          for (const step of q.workingSteps ?? []) {
            expect(step).not.toMatch(floatArtifactRegex);
          }
        }
      }
    }
  });
});

describe('MGM526 — Volume & Capacity of Cubes and Cuboids', () => {
  it('verifies V = l * w * h and 1 cm³ = 1 ml, 1,000 cm³ = 1 L', () => {
    expect(calculateCuboidVolume(3, 2, 2)).toBe(12);
    expect(calculateCuboidVolume(4, 2, 3)).toBe(24);
    expect(calculateCuboidVolume(3, 3, 3)).toBe(27);
    expect(cm3ToMl(450)).toBe(450);
    expect(cm3ToLitresExact(1000)).toBe('1');
    expect(cm3ToLitresExact(2500)).toBe('2.5');
    expect(cm3ToLitresExact(3750)).toBe('3.75');
  });

  it('generates clean countable isometric-cubes visuals whose volume matches l * w * h', () => {
    const outcome = getOutcome('MGM526');
    for (const tier of TIERS) {
      const cfg = makeConfig('MGM526', tier, 10, 'MV-4K9P');
      const ws = mgm526Generator.generate(cfg, outcome, createRng(cfg.seed));
      const cubeQuestions = ws.questions.filter(
        (q) => q.visual?.type === 'isometric-cubes',
      );
      expect(cubeQuestions.length).toBeGreaterThan(0);

      for (const q of cubeQuestions) {
        if (q.visual?.type !== 'isometric-cubes') continue;
        const { length, width, height } = q.visual;
        expect(length).toBeGreaterThanOrEqual(2);
        expect(length).toBeLessThanOrEqual(5);
        expect(width).toBeGreaterThanOrEqual(2);
        expect(width).toBeLessThanOrEqual(5);
        expect(height).toBeGreaterThanOrEqual(2);
        expect(height).toBeLessThanOrEqual(5);

        const expectedVol = length * width * height;
        expect(q.answer).toContain(String(expectedVol));
      }
    }
  });
});

describe('MGM527 — Polygons & L-Shape Composite Geometry', () => {
  it('enforces exact L-shape geometry, area, and perimeter identities', () => {
    const g = createLShapeGeometry(4, 6, 5, 3);
    expect(g.topLeft + g.innerHoriz).toBe(g.bottom);
    expect(g.innerVert + g.right).toBe(g.left);
    expect(g.bottom).toBe(10);
    expect(g.left).toBe(8);

    const areaVerticalSplit = g.topLeft * g.left + g.innerHoriz * g.right;
    const areaSubtraction = g.bottom * g.left - g.innerHoriz * g.innerVert;
    expect(lShapeArea(g)).toBe(areaVerticalSplit);
    expect(lShapeArea(g)).toBe(areaSubtraction);
    expect(lShapeArea(g)).toBe(50);

    expect(lShapePerimeter(g)).toBe(2 * (g.left + g.bottom));
    expect(lShapePerimeter(g)).toBe(36);
    expect(polygonPerimeter([5, 6, 7, 8])).toBe(26);
  });

  it('produces consistent L-shape visuals with splitLine and deduced missing edges in Core/Challenge', () => {
    const outcome = getOutcome('MGM527');
    for (const tier of TIERS) {
      const cfg = makeConfig('MGM527', tier, 10, 'MV-4K9P');
      const ws = mgm527Generator.generate(cfg, outcome, createRng(cfg.seed));

      const lShapes = ws.questions.filter(
        (q) => q.visual?.type === 'composite-grid' && q.visual.shape === 'l-shape',
      );
      expect(lShapes.length).toBeGreaterThan(0);

      for (const q of lShapes) {
        if (q.visual?.type !== 'composite-grid') continue;
        expect(q.visual.variant).toBe('dimensioned');
        expect(q.visual.splitLine).toBe(true);
        const dims = q.visual.dimensions ?? {};
        const keys = ['left', 'bottom', 'topLeft', 'innerVert', 'innerHoriz', 'right'];
        for (const k of keys) {
          expect(dims[k]).toBeDefined();
        }
        const values = keys.map((k) => dims[k]);
        if (tier === 'core' || tier === 'challenge') {
          expect(values.includes('?')).toBe(true);
        } else {
          // Support tier shows all 6 numeric edges and obeys exact L-shape sums
          const parseNum = (s: string) => Number.parseInt(s, 10);
          expect(parseNum(dims.topLeft) + parseNum(dims.innerHoriz)).toBe(
            parseNum(dims.bottom),
          );
          expect(parseNum(dims.innerVert) + parseNum(dims.right)).toBe(
            parseNum(dims.left),
          );
        }
      }

      const polygons = ws.questions.filter(
        (q) => q.visual?.type === 'composite-grid' && q.visual.shape === 'polygon',
      );
      expect(polygons.length).toBeGreaterThan(0);
      for (const q of polygons) {
        if (q.visual?.type !== 'composite-grid') continue;
        const sideKeys = Object.keys(q.visual.dimensions ?? {});
        expect(sideKeys.length).toBeGreaterThanOrEqual(3);
        expect(sideKeys.length).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe('MGM528 — Exact Base-60 Time Conversions & Timeline Intervals', () => {
  it('performs exact base-60 conversions matching NIE syllabus examples', () => {
    // Syllabus example 1: 2 mins 14 seconds = 134 seconds
    expect(minsSecToSeconds(2, 14)).toBe(134);
    expect(secondsToMinsSec(134)).toEqual({ mins: 2, secs: 14 });

    // Syllabus example 2: 423 minutes = 7 hours 3 minutes
    expect(minutesToHoursMin(423)).toEqual({ hours: 7, mins: 3 });
    expect(hoursMinToMinutes(7, 3)).toBe(423);

    // Round-trip verification across 0..1000
    for (let total = 0; total <= 600; total += 17) {
      const hm = minutesToHoursMin(total);
      expect(hm.mins).toBeGreaterThanOrEqual(0);
      expect(hm.mins).toBeLessThan(60);
      expect(hoursMinToMinutes(hm.hours, hm.mins)).toBe(total);

      const ms = secondsToMinsSec(total);
      expect(ms.secs).toBeGreaterThanOrEqual(0);
      expect(ms.secs).toBeLessThan(60);
      expect(minsSecToSeconds(ms.mins, ms.secs)).toBe(total);
    }
  });

  it('builds exact bridge-to-hour timelines (e.g. 3:45 pm to 6:00 pm = 2 h 15 min)', () => {
    const start = 15 * 60 + 45; // 3:45 pm
    const end = 18 * 60; // 6:00 pm
    const { visual, totalMinutes } = buildBridgeTimeline(start, end);
    expect(totalMinutes).toBe(135);
    expect(formatDurationHM(totalMinutes)).toBe('2 h 15 min');
    expect(visual.points.map((p) => p.label)).toEqual([
      '3:45 pm',
      '4:00 pm',
      '6:00 pm',
    ]);
    expect(visual.jumps.map((j) => j.label)).toEqual(['+15 min', '+2 h']);
    expect(formatClock12(12 * 60)).toBe('12:00 pm');
    expect(formatClock12(0)).toBe('12:00 am');
  });

  it('produces valid timeline visuals with in-bounds jump indices across all tiers', () => {
    const outcome = getOutcome('MGM528');
    for (const tier of TIERS) {
      const cfg = makeConfig('MGM528', tier, 10, 'MV-4K9P');
      const ws = mgm528Generator.generate(cfg, outcome, createRng(cfg.seed));
      const timelines = ws.questions.filter((q) => q.visual?.type === 'timeline');
      expect(timelines.length).toBeGreaterThan(0);

      for (const q of timelines) {
        if (q.visual?.type !== 'timeline') continue;
        expect(q.visual.points.length).toBeGreaterThanOrEqual(2);
        expect(q.visual.jumps.length).toBeGreaterThanOrEqual(1);
        for (const jump of q.visual.jumps) {
          expect(jump.fromIndex).toBeGreaterThanOrEqual(0);
          expect(jump.fromIndex).toBeLessThan(q.visual.points.length);
          expect(jump.toIndex).toBeGreaterThanOrEqual(0);
          expect(jump.toIndex).toBeLessThan(q.visual.points.length);
          expect(jump.fromIndex).not.toBe(jump.toIndex);
        }
      }
    }
  });
});
