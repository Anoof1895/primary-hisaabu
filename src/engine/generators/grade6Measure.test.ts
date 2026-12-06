import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import {
  cm3ToLitresExact,
  mgm626Generator,
  prismVolumeFromBaseArea,
  rectangularPrismVolume,
  triangularBaseArea,
  triangularPrismVolume,
} from './MGM626';
import { calculateDisplacedVolume, mgm627Generator } from './MGM627';
import {
  computeGridPerimeter,
  estimateGridArea,
  formatHalfArea,
  gridAreaBounds,
  mgm628Generator,
} from './MGM628';
import {
  buildBridgeTimeline24,
  formatDurationHM,
  formatTime12,
  formatTime24,
  mgm629Generator,
  minutesToDecimalHoursExact,
  quarterHoursToMinutes,
} from './MGM629';

const ALL_OUTCOMES = syllabusData as SyllabusOutcome[];

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'MGM626', mod: mgm626Generator },
  { code: 'MGM627', mod: mgm627Generator },
  { code: 'MGM628', mod: mgm628Generator },
  { code: 'MGM629', mod: mgm629Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7T2W', 'MV-9X3Q', 'MV-6M8B'] as const;
const FLOAT_GLITCH_RE = /\.\d*(0000|9999)\d*/;

function getOutcome(code: string): SyllabusOutcome {
  const found = ALL_OUTCOMES.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Missing outcome ${code} in syllabus.json`);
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
    schoolName: 'Iskandhar School',
  };
}

function collectAllStrings(ws: GeneratedWorksheet): string[] {
  const out: string[] = [ws.title, ws.instructions, ...ws.mpsPrompts];
  for (const q of ws.questions) {
    out.push(q.prompt, q.answer);
    if (q.workingSteps) out.push(...q.workingSteps);
    if (q.dhivehiText) out.push(q.dhivehiText);
    if (q.visual) {
      out.push(q.visual.alt);
      if (q.visual.type === 'prism-3d') {
        if (q.visual.baseLabel) out.push(q.visual.baseLabel);
        if (q.visual.heightLabel) out.push(q.visual.heightLabel);
        if (q.visual.lengthLabel) out.push(q.visual.lengthLabel);
        if (q.visual.baseAreaLabel) out.push(q.visual.baseAreaLabel);
        if (q.visual.answerVolumeLabel) out.push(q.visual.answerVolumeLabel);
      } else if (q.visual.type === 'displacement-cylinder') {
        if (q.visual.beforeLabel) out.push(q.visual.beforeLabel);
        if (q.visual.afterLabel) out.push(q.visual.afterLabel);
      } else if (q.visual.type === 'composite-grid') {
        if (q.visual.unitLabel) out.push(q.visual.unitLabel);
      } else if (q.visual.type === 'timeline') {
        for (const p of q.visual.points) out.push(p.label);
        for (const j of q.visual.jumps) out.push(j.label);
      }
    }
  }
  return out;
}

describe('Grade 6 Wave B Measurement Generators (MGM626–MGM629)', () => {
  describe('Shared invariants across all 4 generators', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code}: is strictly deterministic and diverges across different seeds`, () => {
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
        const outcome = getOutcome(code);

        for (const tier of TIERS) {
          const cfgA = makeConfig(code, tier, 10, 'MV-4K9P');
          const run1 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          const run2 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(run1).toEqual(run2);
          expect(run1.mpsPrompts.length).toBeGreaterThanOrEqual(2);
          for (const prompt of run1.mpsPrompts) {
            expect(prompt.trim().length).toBeGreaterThan(15);
          }

          const cfgB = makeConfig(code, tier, 10, 'MV-9X3Q');
          const runB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
          expect(run1.questions).not.toEqual(runB.questions);
        }
      });

      it(`${code}: covers all tiers, counts (4, 6, 8, 10), seeds with zero duplicate prompts, complete answers/working, and zero float drift`, () => {
        const outcome = getOutcome(code);
        for (const seed of SEEDS) {
          for (const tier of TIERS) {
            for (const count of COUNTS) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(cfg.seed));

              expect(ws.questions).toHaveLength(count);
              expect(ws.outcome.code).toBe(code);

              const seenPrompts = new Set<string>();
              for (let i = 0; i < ws.questions.length; i++) {
                const q = ws.questions[i];
                expect(q.number).toBe(i + 1);
                expect(q.prompt.trim().length).toBeGreaterThan(15);
                expect(q.answer.trim().length).toBeGreaterThan(0);
                expect(q.workingSteps && q.workingSteps.length >= 1).toBe(true);
                expect(q.marks).toBeGreaterThanOrEqual(1);
                expect(
                  seenPrompts.has(q.prompt),
                  `Duplicate prompt in ${code} (${tier}, n=${count}, seed=${seed}): ${q.prompt}`,
                ).toBe(false);
                seenPrompts.add(q.prompt);
              }

              for (const str of collectAllStrings(ws)) {
                expect(str, `Float drift in ${code} (${tier}): "${str}"`).not.toMatch(
                  FLOAT_GLITCH_RE,
                );
              }
            }
          }
        }
      });
    }
  });

  describe('MGM626: Volumes & capacities of triangular and rectangular prisms', () => {
    it('computes exact whole-number triangular base areas, prism volumes, and cm³ ↔ L conversions', () => {
      expect(triangularBaseArea(6, 5)).toBe(15);
      expect(triangularBaseArea(8, 7)).toBe(28);
      expect(triangularPrismVolume(6, 5, 10)).toBe(150);
      expect(prismVolumeFromBaseArea(24, 9)).toBe(216);
      expect(rectangularPrismVolume(25, 20, 12)).toBe(6000);
      expect(cm3ToLitresExact(1000)).toBe('1');
      expect(cm3ToLitresExact(2500)).toBe('2.5');
      expect(cm3ToLitresExact(3750)).toBe('3.75');
      expect(() => triangularBaseArea(5, 7)).toThrow();
    });

    it('emits valid prism-3d visuals (triangular & rectangular) with strictly whole-number base areas and volumes', () => {
      const outcome = getOutcome('MGM626');
      let triCount = 0;
      let rectCount = 0;
      let cubesCount = 0;
      let verifiedTriMath = 0;
      let verifiedBaseAreaMath = 0;

      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          const ws = mgm626Generator.generate(
            makeConfig('MGM626', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual?.type === 'isometric-cubes') {
              cubesCount++;
              const { length, width, height } = q.visual;
              expect((length * width * height) % 2).toBe(0);
            }

            if (q.visual?.type === 'prism-3d') {
              expect(q.visual.alt.length).toBeGreaterThan(10);
              if (q.visual.shape === 'triangular-prism') {
                triCount++;
                // When b, h, and length are all numeric labels, verify b*h is even and V is exact
                const bM = q.visual.baseLabel?.match(/^(\d+)\s*(cm|m)$/);
                const hM = q.visual.heightLabel?.match(/^(\d+)\s*(cm|m)$/);
                const lM = q.visual.lengthLabel?.match(/^(\d+)\s*(cm|m)$/);
                if (bM && hM && lM) {
                  const b = Number(bM[1]);
                  const h = Number(hM[1]);
                  const len = Number(lM[1]);
                  expect((b * h) % 2).toBe(0);
                  const expectedVol = ((b * h) / 2) * len;
                  expect(Number.isInteger(expectedVol)).toBe(true);
                  const volStr = expectedVol.toLocaleString('en-US');
                  expect(q.answer).toContain(volStr);
                  verifiedTriMath++;
                }

                // When Base Area and Length are given, verify V = BaseArea * Length
                const baM = q.visual.baseAreaLabel?.match(/Base Area = (\d+)\s*cm²/);
                if (baM && lM) {
                  const ba = Number(baM[1]);
                  const len = Number(lM[1]);
                  const expectedVol = ba * len;
                  expect(q.answer).toContain(expectedVol.toLocaleString('en-US'));
                  verifiedBaseAreaMath++;
                }
              } else {
                rectCount++;
                const baM = q.visual.baseAreaLabel?.match(/Base Area = (\d+)\s*cm²/);
                const hM = q.visual.heightLabel?.match(/^(\d+)\s*cm$/);
                if (baM && hM) {
                  const expectedVol = Number(baM[1]) * Number(hM[1]);
                  expect(q.answer).toContain(expectedVol.toLocaleString('en-US'));
                  verifiedBaseAreaMath++;
                }
              }
            }
          }
        }
      }

      expect(triCount).toBeGreaterThanOrEqual(20);
      expect(rectCount).toBeGreaterThanOrEqual(12);
      expect(cubesCount).toBeGreaterThanOrEqual(4);
      expect(verifiedTriMath).toBeGreaterThanOrEqual(12);
      expect(verifiedBaseAreaMath).toBeGreaterThanOrEqual(8);
    });
  });

  describe('MGM627: Volume of irregular solids via water displacement', () => {
    it('enforces strict 0 < beforeMl < afterMl <= maxMl, tick alignment, and exact afterMl - beforeMl across all tiers & seeds', () => {
      expect(calculateDisplacedVolume(40, 65)).toBe(25);
      expect(() => calculateDisplacedVolume(0, 20)).toThrow();
      expect(() => calculateDisplacedVolume(60, 60)).toThrow();

      const outcome = getOutcome('MGM627');
      const seenKinds = new Set<string>();
      let cylinderCount = 0;

      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          const ws = mgm627Generator.generate(
            makeConfig('MGM627', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual?.type === 'displacement-cylinder') {
              cylinderCount++;
              const { maxMl, stepMl, beforeMl, afterMl, objectKind } = q.visual;

              // Strict range invariant
              expect(beforeMl).toBeGreaterThan(0);
              expect(afterMl).toBeGreaterThan(beforeMl);
              expect(afterMl).toBeLessThanOrEqual(maxMl);

              // Clean scale & tick alignment
              expect(maxMl % stepMl).toBe(0);
              const majorTickCount = maxMl / stepMl;
              expect(majorTickCount).toBeGreaterThanOrEqual(5);
              expect(majorTickCount).toBeLessThanOrEqual(10);

              if (tier === 'support') {
                expect(beforeMl % stepMl).toBe(0);
                expect(afterMl % stepMl).toBe(0);
              } else {
                const halfStep = stepMl / 2;
                expect(Number.isInteger(halfStep)).toBe(true);
                expect(beforeMl % halfStep).toBe(0);
                expect(afterMl % halfStep).toBe(0);
              }

              if (objectKind) {
                expect(['stone', 'coral', 'shell']).toContain(objectKind);
                seenKinds.add(objectKind);
              }

              // Exact displacement math check in answer or workingSteps
              const delta = afterMl - beforeMl;
              expect(Number.isInteger(delta)).toBe(true);
              const combinedText = `${q.answer} ${(q.workingSteps ?? []).join(' ')}`;
              expect(combinedText).toContain(String(delta));
            }
          }
        }
      }

      expect(cylinderCount).toBeGreaterThanOrEqual(30);
      expect(seenKinds.has('stone')).toBe(true);
      expect(seenKinds.has('coral')).toBe(true);
      expect(seenKinds.has('shell')).toBe(true);
    });
  });

  describe('MGM628: Estimating length, mass, capacity, area, perimeter & time', () => {
    it('computes exact grid areas, lower/upper bounds, and rectilinear perimeters', () => {
      expect(estimateGridArea(8, 4)).toBe(10);
      expect(estimateGridArea(9, 5)).toBe(11.5);
      expect(formatHalfArea(9, 5)).toBe('11.5');
      expect(formatHalfArea(11, 4)).toBe('13');
      expect(gridAreaBounds(8, 4)).toEqual({ lower: 8, upper: 12, best: 10 });
      expect(
        computeGridPerimeter([
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]),
      ).toBe(8);
    });

    it('produces valid composite-grid unit-grid visuals with in-bounds, disjoint full & half cells and covers metric estimation units', () => {
      const outcome = getOutcome('MGM628');
      let gridCount = 0;
      let halfCellVisuals = 0;
      const metricUnitsSeen = new Set<string>();

      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          const ws = mgm628Generator.generate(
            makeConfig('MGM628', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            const text = `${q.prompt} ${q.answer}`;
            for (const unit of ['mm', 'cm', 'm', 'km', 'g', 'kg', 'ml', 'L', 'cm²', 'm²', 's', 'min', 'h']) {
              const escaped = unit.replace('²', '²');
              if (new RegExp(`(^|[^a-zA-Z])${escaped}([^a-zA-Z]|$)`).test(text)) {
                metricUnitsSeen.add(unit);
              }
            }

            if (q.visual?.type === 'composite-grid') {
              gridCount++;
              expect(q.visual.variant).toBe('unit-grid');
              const cols = q.visual.gridCols ?? 0;
              const rows = q.visual.gridRows ?? 0;
              expect(cols).toBeGreaterThanOrEqual(4);
              expect(rows).toBeGreaterThanOrEqual(4);

              const shadedKeys = new Set<string>();
              for (const [c, r] of q.visual.shadedCells ?? []) {
                expect(c).toBeGreaterThanOrEqual(0);
                expect(c).toBeLessThan(cols);
                expect(r).toBeGreaterThanOrEqual(0);
                expect(r).toBeLessThan(rows);
                const key = `${c},${r}`;
                expect(shadedKeys.has(key)).toBe(false);
                shadedKeys.add(key);
              }

              const halfKeys = new Set<string>();
              for (const [c, r, corner] of q.visual.halfCells ?? []) {
                expect(c).toBeGreaterThanOrEqual(0);
                expect(c).toBeLessThan(cols);
                expect(r).toBeGreaterThanOrEqual(0);
                expect(r).toBeLessThan(rows);
                expect(['tl', 'tr', 'bl', 'br']).toContain(corner);
                const key = `${c},${r}`;
                expect(shadedKeys.has(key)).toBe(false);
                expect(halfKeys.has(key)).toBe(false);
                halfKeys.add(key);
              }

              if ((q.visual.halfCells?.length ?? 0) > 0) {
                halfCellVisuals++;
                const full = q.visual.shadedCells?.length ?? 0;
                const half = q.visual.halfCells?.length ?? 0;
                const areaStr = formatHalfArea(full, half);
                const combined = `${q.answer} ${(q.workingSteps ?? []).join(' ')}`;
                expect(combined).toContain(areaStr);
              }
            }
          }
        }
      }

      expect(gridCount).toBeGreaterThanOrEqual(20);
      expect(halfCellVisuals).toBeGreaterThanOrEqual(15);
      // Verify wide metric unit coverage across length, mass, capacity, area, time
      for (const required of ['cm', 'm', 'g', 'kg', 'ml', 'L', 'cm²', 'm²', 'min']) {
        expect(metricUnitsSeen.has(required), `Expected unit ${required} in MGM628`).toBe(true);
      }
    });
  });

  describe('MGM629: Time conversions, timetables & schedules', () => {
    it('performs exact fractional/decimal hour conversions and 24-hour/12-hour timeline math', () => {
      expect(quarterHoursToMinutes(6)).toBe(90);
      expect(quarterHoursToMinutes(9)).toBe(135);
      expect(quarterHoursToMinutes(3)).toBe(45);
      expect(minutesToDecimalHoursExact(90)).toBe('1.5');
      expect(minutesToDecimalHoursExact(135)).toBe('2.25');
      expect(minutesToDecimalHoursExact(105)).toBe('1.75');
      expect(minutesToDecimalHoursExact(120)).toBe('2');
      expect(() => minutesToDecimalHoursExact(50)).toThrow();

      expect(formatTime24(495)).toBe('08:15');
      expect(formatTime24(930)).toBe('15:30');
      expect(formatTime12(720)).toBe('12:00 pm');
      expect(formatTime12(495)).toBe('8:15 am');
      expect(formatDurationHM(135)).toBe('2 h 15 min');

      const tl = buildBridgeTimeline24(500, 590); // 08:20 -> 09:50 (90 min)
      expect(tl.totalMinutes).toBe(90);
      expect(tl.visual.points.map((p) => p.label)).toEqual(['08:20', '09:00', '09:50']);
      expect(tl.visual.jumps.map((j) => j.label)).toEqual(['+40 min', '+50 min']);
    });

    it('verifies timeline visual contracts, Maldivian timetables, and fractional/decimal hour accuracy', () => {
      const outcome = getOutcome('MGM629');
      let timelineCount = 0;
      let ferryOrFlightCount = 0;
      let fractionalConvChecked = 0;

      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          const ws = mgm629Generator.generate(
            makeConfig('MGM629', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (/MTCC|ferry|Maldivian|flight|seaplane|Hulhumalé|Villingili|Addu|Kulhudhuffushi|Fuvahmulah/i.test(q.prompt)) {
              ferryOrFlightCount++;
            }

            // Check direct decimal-hour conversion prompts
            const decHrMatch = q.prompt.match(/Convert (\d+\.\d+) hours into/);
            if (decHrMatch) {
              const expectedMin = Math.round(Number(decHrMatch[1]) * 60);
              expect(q.answer).toContain(`${expectedMin} min`);
              fractionalConvChecked++;
            }

            // Check direct reverse minutes -> decimal hours prompts
            const revMinMatch = q.prompt.match(/(?:Convert|Express) (\d+) minutes (?:into hours|as \(a\) hours)/);
            if (revMinMatch) {
              const mins = Number(revMinMatch[1]);
              if (mins % 15 === 0) {
                expect(q.answer).toContain(`${minutesToDecimalHoursExact(mins)} h`);
                fractionalConvChecked++;
              }
            }

            if (q.visual?.type === 'timeline') {
              timelineCount++;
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
        }
      }

      expect(timelineCount).toBeGreaterThanOrEqual(24);
      expect(ferryOrFlightCount).toBeGreaterThanOrEqual(20);
      expect(fractionalConvChecked).toBeGreaterThanOrEqual(8);
    });
  });
});
