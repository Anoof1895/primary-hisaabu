import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { mgs529Generator } from './MGS529';
import { mgs530Generator, SHAPE_SYMMETRY_TABLE } from './MGS530';
import { isValidAxisAlignedRectangle, mgp532Generator } from './MGP532';

const SYLLABUS = syllabusData as SyllabusOutcome[];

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

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7T2W', 'MV-9X3Q', 'MV-5B8N'] as const;

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'MGS529', mod: mgs529Generator },
  { code: 'MGS530', mod: mgs530Generator },
  { code: 'MGP532', mod: mgp532Generator },
];

function parseDeg(label: string): number {
  const match = label.match(/^(-?\d+(?:\.\d+)?)°$/);
  if (!match) {
    throw new Error(`Invalid degree label: ${label}`);
  }
  return Number(match[1]);
}

describe('Wave 4 Grade 5 Shapes & Coordinates generators (MGS529, MGS530, MGP532)', () => {
  describe('Shared invariants: determinism, uniqueness, tier/count coverage, answers & workingSteps', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code} is strictly deterministic for identical seeds`, () => {
        const outcome = getOutcome(code);
        for (const tier of TIERS) {
          const cfg = makeConfig(code, tier, 10, 'MV-4K9P');
          const ws1 = mod.generate(cfg, outcome, createRng(cfg.seed));
          const ws2 = mod.generate(cfg, outcome, createRng(cfg.seed));
          expect(ws1).toEqual(ws2);
        }
      });

      it(`${code} produces zero duplicate prompts and complete answers/steps across all tiers, counts, and seeds`, () => {
        const outcome = getOutcome(code);
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            for (const seed of SEEDS) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(seed));

              expect(ws.questions).toHaveLength(count);
              expect(ws.outcome.code).toBe(code);
              expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(2);

              const prompts = new Set<string>();
              ws.questions.forEach((q, idx) => {
                expect(q.number).toBe(idx + 1);
                expect(q.prompt.trim().length).toBeGreaterThan(10);
                expect(q.answer.trim().length).toBeGreaterThan(0);
                expect(Array.isArray(q.workingSteps)).toBe(true);
                expect(q.workingSteps!.length).toBeGreaterThan(0);
                prompts.add(q.prompt);
              });

              expect(prompts.size).toBe(count);
            }
          }
        }
      });
    }
  });

  describe('MGS529: Triangles, quadrilaterals & angle sum invariants', () => {
    const TRIANGLE_SHAPES = new Set([
      'equilateral-triangle',
      'isosceles-triangle',
      'scalene-triangle',
      'right-triangle',
    ]);
    const QUAD_SHAPES = new Set([
      'square',
      'rectangle',
      'parallelogram',
      'rhombus',
      'trapezium',
      'kite',
    ]);

    it('strictly satisfies 180° triangle sum, 360° quad sum, all angles > 0°, and shape-specific angle properties', () => {
      const outcome = getOutcome('MGS529');
      let triangleAngleChecks = 0;
      let quadAngleChecks = 0;
      let drawBoxCount = 0;

      for (const tier of TIERS) {
        for (const seed of SEEDS) {
          const cfg = makeConfig('MGS529', tier, 10, seed);
          const ws = mgs529Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            if (q.workspace === 'draw-box') {
              drawBoxCount += 1;
            }
            if (q.visual?.type === 'shape-geometry' && q.visual.angleLabels) {
              const vals = q.visual.angleLabels.map((a) => parseDeg(a.label));
              expect(vals.every((v) => v > 0 && v < 180)).toBe(true);
              expect(
                q.visual.angleLabels.some((a) => a.hiddenInQuestion === true),
              ).toBe(true);

              if (TRIANGLE_SHAPES.has(q.visual.shape)) {
                expect(vals).toHaveLength(3);
                expect(vals[0] + vals[1] + vals[2]).toBe(180);
                triangleAngleChecks += 1;

                if (q.visual.shape === 'right-triangle') {
                  expect(vals[0]).toBe(90);
                }
                if (q.visual.shape === 'isosceles-triangle') {
                  expect(vals[0]).toBe(vals[1]);
                }
              } else if (QUAD_SHAPES.has(q.visual.shape)) {
                expect(vals).toHaveLength(4);
                expect(vals[0] + vals[1] + vals[2] + vals[3]).toBe(360);
                quadAngleChecks += 1;

                if (
                  q.visual.shape === 'parallelogram' ||
                  q.visual.shape === 'rhombus'
                ) {
                  expect(vals[0]).toBe(vals[2]);
                  expect(vals[1]).toBe(vals[3]);
                  expect(vals[0] + vals[1]).toBe(180);
                }
                if (q.visual.shape === 'trapezium') {
                  expect(vals[0]).toBe(vals[1]);
                  expect(vals[2]).toBe(vals[3]);
                  expect(vals[0] + vals[2]).toBe(180);
                }
                if (q.visual.shape === 'kite') {
                  expect(vals[1]).toBe(vals[3]);
                }
              }
            }
          }
        }
      }

      expect(triangleAngleChecks).toBeGreaterThan(10);
      expect(quadAngleChecks).toBeGreaterThan(10);
      expect(drawBoxCount).toBeGreaterThan(0);
    });
  });

  describe('MGS530: Exact line symmetry & rotational symmetry order', () => {
    it('encodes exact mathematical symmetry counts for all 10 shapes', () => {
      const expected: Record<string, { lines: number; order: number }> = {
        square: { lines: 4, order: 4 },
        rectangle: { lines: 2, order: 2 },
        parallelogram: { lines: 0, order: 2 },
        rhombus: { lines: 2, order: 2 },
        trapezium: { lines: 1, order: 1 },
        kite: { lines: 1, order: 1 },
        'equilateral-triangle': { lines: 3, order: 3 },
        'isosceles-triangle': { lines: 1, order: 1 },
        'scalene-triangle': { lines: 0, order: 1 },
        'right-triangle': { lines: 0, order: 1 },
      };

      for (const [shape, exp] of Object.entries(expected)) {
        const entry =
          SHAPE_SYMMETRY_TABLE[shape as keyof typeof SHAPE_SYMMETRY_TABLE];
        expect(entry.lineSymmetry).toBe(exp.lines);
        expect(entry.rotationalOrder).toBe(exp.order);
      }
      expect(SHAPE_SYMMETRY_TABLE.trapezium.displayName).toBe(
        'isosceles trapezium',
      );
    });

    it('emits matching showSymmetryLinesInAnswer, rotationalOrderInAnswer, and draw-box design prompts', () => {
      const outcome = getOutcome('MGS530');
      let visualCount = 0;
      let drawBoxCount = 0;

      for (const tier of TIERS) {
        for (const seed of SEEDS) {
          const cfg = makeConfig('MGS530', tier, 10, seed);
          const ws = mgs530Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            if (q.workspace === 'draw-box') {
              drawBoxCount += 1;
            }
            if (q.visual?.type === 'shape-geometry') {
              visualCount += 1;
              const info = SHAPE_SYMMETRY_TABLE[q.visual.shape];
              expect(q.visual.showSymmetryLinesInAnswer).toBe(true);
              expect(q.visual.rotationalOrderInAnswer).toBe(
                info.rotationalOrder,
              );
            }
          }
        }
      }

      expect(visualCount).toBeGreaterThan(20);
      expect(drawBoxCount).toBeGreaterThan(0);
    });
  });

  describe('MGP532: First-quadrant Cartesian coordinates & 4th-vertex geometry', () => {
    it('keeps all coordinates strictly within [0, maxX] × [0, maxY] with distinct points and valid Challenge rectangles/squares', () => {
      const outcome = getOutcome('MGP532');
      let totalCartesianVisuals = 0;
      let plotOnlyQuestions = 0;
      let missing4thVertexQuestions = 0;

      for (const tier of TIERS) {
        for (const seed of SEEDS) {
          const cfg = makeConfig('MGP532', tier, 10, seed);
          const ws = mgp532Generator.generate(cfg, outcome, createRng(seed));

          for (const q of ws.questions) {
            expect(q.visual?.type).toBe('cartesian-q1');
            if (q.visual?.type !== 'cartesian-q1') continue;

            totalCartesianVisuals += 1;
            const { maxX, maxY, points, connectPoints } = q.visual;
            expect(maxX).toBeGreaterThanOrEqual(6);
            expect(maxY).toBeGreaterThanOrEqual(6);
            expect(points.length).toBeGreaterThan(0);

            const coordSet = new Set<string>();
            for (const pt of points) {
              expect(Number.isInteger(pt.x)).toBe(true);
              expect(Number.isInteger(pt.y)).toBe(true);
              expect(pt.x).toBeGreaterThanOrEqual(0);
              expect(pt.x).toBeLessThanOrEqual(maxX);
              expect(pt.y).toBeGreaterThanOrEqual(0);
              expect(pt.y).toBeLessThanOrEqual(maxY);
              expect(pt.label.trim().length).toBeGreaterThan(0);
              coordSet.add(`${pt.x},${pt.y}`);
            }
            expect(coordSet.size).toBe(points.length);

            if (points.every((p) => p.plotInAnswerOnly === true)) {
              plotOnlyQuestions += 1;
            }

            if (tier === 'challenge' && connectPoints && points.length === 4) {
              const hidden = points.filter((p) => p.plotInAnswerOnly === true);
              const visible = points.filter((p) => !p.plotInAnswerOnly);
              expect(hidden).toHaveLength(1);
              expect(visible).toHaveLength(3);
              expect(isValidAxisAlignedRectangle(points)).toBe(true);
              missing4thVertexQuestions += 1;
            }
          }
        }
      }

      expect(totalCartesianVisuals).toBe(TIERS.length * SEEDS.length * 10);
      expect(plotOnlyQuestions).toBeGreaterThan(5);
      expect(missing4thVertexQuestions).toBeGreaterThan(10);
    });
  });
});
