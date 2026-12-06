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
  ALL_QUADRILATERALS,
  QUADRILATERAL_PROPERTIES,
  mgs428Generator,
} from './MGS428';
import {
  ALL_SYMMETRY_SHAPES,
  SHAPE_SYMMETRY_COUNTS,
  mgs429Generator,
} from './MGS429';
import {
  FRACTIONAL_TURNS,
  classifyGrade4Angle,
  mgp430Generator,
} from './MGP430';
import {
  COMPASS_DIRECTIONS,
  COMPASS_VECTORS,
  exactDirectionBetween,
  mgp431Generator,
  rotateCompass,
  stepCompass,
} from './MGP431';

const syllabus = syllabusRaw as SyllabusOutcome[];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7X2Q', 'MV-9B5M'] as const;

function getOutcome(code: string): SyllabusOutcome {
  const found = syllabus.find((o) => o.code === code);
  if (!found) {
    throw new Error(`Outcome ${code} not found in syllabus.json`);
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
    schoolName: 'Test Atoll School',
  };
}

function runSharedSuite(generator: GeneratorModule, code: string) {
  const outcome = getOutcome(code);

  it(`${code}: is strictly deterministic for identical seeds`, () => {
    for (const tier of TIERS) {
      const cfg = makeConfig(code, tier, 10, 'MV-4K9P');
      const ws1 = generator.generate(cfg, outcome, createRng(cfg.seed));
      const ws2 = generator.generate(cfg, outcome, createRng(cfg.seed));
      expect(ws1).toEqual(ws2);
    }
  });

  it(`${code}: produces unique prompts with complete answers and workingSteps across all tiers and counts`, () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        for (const count of COUNTS) {
          const cfg = makeConfig(code, tier, count, seed);
          const ws = generator.generate(cfg, outcome, createRng(cfg.seed));

          expect(ws.questions).toHaveLength(count);
          expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          const prompts = new Set<string>();
          ws.questions.forEach((q, idx) => {
            expect(q.number).toBe(idx + 1);
            expect(q.prompt.trim().length).toBeGreaterThan(10);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            expect(q.workingSteps).toBeDefined();
            expect(q.workingSteps!.length).toBeGreaterThan(0);
            expect(prompts.has(q.prompt)).toBe(false);
            prompts.add(q.prompt);
          });
        }
      }
    }
  });
}

describe('Wave 4 Grade 4 Shapes & Position Generators', () => {
  describe('MGS428 — Properties & Classification of Quadrilaterals', () => {
    runSharedSuite(mgs428Generator, 'MGS428');

    it('has exact mathematical quadrilateral property definitions', () => {
      expect(QUADRILATERAL_PROPERTIES.square).toMatchObject({
        rightAngles: 4,
        parallelPairs: 2,
        allSidesEqual: true,
        oppositeSidesEqual: true,
      });
      expect(QUADRILATERAL_PROPERTIES.rectangle).toMatchObject({
        rightAngles: 4,
        parallelPairs: 2,
        allSidesEqual: false,
        oppositeSidesEqual: true,
      });
      expect(QUADRILATERAL_PROPERTIES.parallelogram).toMatchObject({
        rightAngles: 0,
        parallelPairs: 2,
        allSidesEqual: false,
        oppositeSidesEqual: true,
      });
      expect(QUADRILATERAL_PROPERTIES.rhombus).toMatchObject({
        rightAngles: 0,
        parallelPairs: 2,
        allSidesEqual: true,
        oppositeSidesEqual: true,
      });
      expect(QUADRILATERAL_PROPERTIES.trapezium).toMatchObject({
        rightAngles: 0,
        parallelPairs: 1,
        allSidesEqual: false,
      });
      expect(QUADRILATERAL_PROPERTIES.kite).toMatchObject({
        rightAngles: 0,
        parallelPairs: 0,
        allSidesEqual: false,
        adjacentEqualPairs: true,
      });
    });

    it('uses valid shape-geometry quadrilateral visuals and matches answers to shape properties', () => {
      const outcome = getOutcome('MGS428');
      const validSet = new Set<string>(ALL_QUADRILATERALS);

      for (const tier of TIERS) {
        const cfg = makeConfig('MGS428', tier, 10, 'MV-4K9P');
        const ws = mgs428Generator.generate(cfg, outcome, createRng(cfg.seed));

        const shapeVisuals = ws.questions.filter(
          (q) => q.visual?.type === 'shape-geometry',
        );
        expect(shapeVisuals.length).toBeGreaterThan(0);

        for (const q of shapeVisuals) {
          if (q.visual?.type === 'shape-geometry') {
            expect(validSet.has(q.visual.shape)).toBe(true);
            const props =
              QUADRILATERAL_PROPERTIES[
                q.visual.shape as keyof typeof QUADRILATERAL_PROPERTIES
              ];
            expect(q.answer.toLowerCase()).toContain(props.name.toLowerCase());
          }
        }

        expect(ws.questions.some((q) => q.workspace === 'draw-box')).toBe(true);
      }
    });
  });

  describe('MGS429 — Line Symmetry of Triangles & Quadrilaterals', () => {
    runSharedSuite(mgs429Generator, 'MGS429');

    it('matches exact canonical symmetry counts for all 10 shapes', () => {
      expect(SHAPE_SYMMETRY_COUNTS).toEqual({
        square: 4,
        rectangle: 2,
        parallelogram: 0,
        rhombus: 2,
        trapezium: 1,
        kite: 1,
        'equilateral-triangle': 3,
        'isosceles-triangle': 1,
        'scalene-triangle': 0,
        'right-triangle': 0,
      });
      expect(ALL_SYMMETRY_SHAPES).toHaveLength(10);
    });

    it('sets showSymmetryLinesInAnswer on shape-geometry visuals and reports exact counts', () => {
      const outcome = getOutcome('MGS429');

      for (const tier of TIERS) {
        for (const seed of SEEDS) {
          const cfg = makeConfig('MGS429', tier, 10, seed);
          const ws = mgs429Generator.generate(cfg, outcome, createRng(cfg.seed));

          const shapeQs = ws.questions.filter(
            (q) => q.visual?.type === 'shape-geometry',
          );
          expect(shapeQs.length).toBeGreaterThan(0);

          for (const q of shapeQs) {
            if (q.visual?.type === 'shape-geometry') {
              expect(q.visual.showSymmetryLinesInAnswer).toBe(true);
              const expectedCount =
                SHAPE_SYMMETRY_COUNTS[
                  q.visual.shape as keyof typeof SHAPE_SYMMETRY_COUNTS
                ];
              expect(q.answer).toContain(String(expectedCount));

              // Always write "isosceles trapezium" when referring to trapezium's 1 line of symmetry
              if (q.visual.shape === 'trapezium') {
                expect(
                  `${q.prompt} ${q.answer}`.toLowerCase(),
                ).toContain('isosceles trapezium');
              }
            }
          }

          expect(ws.questions.some((q) => q.workspace === 'draw-box')).toBe(true);
        }
      }
    });

    it('never spoils the shape name in Core identification prompts while naming the shape in answers', () => {
      const outcome = getOutcome('MGS429');
      const spoilerTerms = [
        'square',
        'rectangle',
        'parallelogram',
        'rhombus',
        'trapezium',
        'kite',
        'equilateral',
        'isosceles',
        'scalene',
        'right-angled',
      ];

      for (const seed of SEEDS) {
        const cfg = makeConfig('MGS429', 'core', 10, seed);
        const ws = mgs429Generator.generate(cfg, outcome, createRng(cfg.seed));

        const visualQs = ws.questions.filter(
          (q) => q.visual?.type === 'shape-geometry',
        );
        expect(visualQs.length).toBeGreaterThanOrEqual(2);

        for (const q of visualQs) {
          const lowerPrompt = q.prompt.toLowerCase();
          for (const term of spoilerTerms) {
            expect(
              lowerPrompt,
              `Core visual prompt "${q.prompt}" must not spoil "${term}"`,
            ).not.toContain(term);
          }
          // Answer must identify the shape AND report the exact symmetry count
          if (q.visual?.type === 'shape-geometry') {
            const expectedCount =
              SHAPE_SYMMETRY_COUNTS[
                q.visual.shape as keyof typeof SHAPE_SYMMETRY_COUNTS
              ];
            expect(q.answer).toContain(String(expectedCount));
            expect(q.answer).toContain(';');
          }
        }
      }
    });
  });

  describe('MGP430 — Measuring & Naming Angles (Up to 180°) and Turns', () => {
    runSharedSuite(mgp430Generator, 'MGP430');

    it('classifies angles <= 180° accurately and rejects reflex angles (> 180°)', () => {
      expect(classifyGrade4Angle(1)).toBe('acute');
      expect(classifyGrade4Angle(89)).toBe('acute');
      expect(classifyGrade4Angle(90)).toBe('right');
      expect(classifyGrade4Angle(91)).toBe('obtuse');
      expect(classifyGrade4Angle(179)).toBe('obtuse');
      expect(classifyGrade4Angle(180)).toBe('straight');

      expect(() => classifyGrade4Angle(0)).toThrow(RangeError);
      expect(() => classifyGrade4Angle(181)).toThrow(RangeError);
      expect(() => classifyGrade4Angle(270)).toThrow(RangeError);
      expect(() => classifyGrade4Angle(360)).toThrow(RangeError);
    });

    it('has exact fractional turn values (1/4=90°, 1/2=180°, 3/4=270°, full=360°)', () => {
      expect(FRACTIONAL_TURNS.map((t) => [t.fraction, t.degrees])).toEqual([
        ['1/4', 90],
        ['1/2', 180],
        ['3/4', 270],
        ['1', 360],
      ]);
    });

    it('strictly excludes reflex angles across all tiers, counts, and seeds', () => {
      const outcome = getOutcome('MGP430');

      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const cfg = makeConfig('MGP430', tier, count, seed);
            const ws = mgp430Generator.generate(
              cfg,
              outcome,
              createRng(cfg.seed),
            );

            for (const q of ws.questions) {
              expect(q.prompt.toLowerCase()).not.toContain('reflex');
              expect(q.answer.toLowerCase()).not.toContain('reflex');
              for (const step of q.workingSteps ?? []) {
                expect(step.toLowerCase()).not.toContain('reflex');
              }

              if (q.visual?.type === 'protractor-angle') {
                expect(q.visual.degrees).toBeGreaterThan(0);
                expect(q.visual.degrees).toBeLessThanOrEqual(180);
                const expectedType = classifyGrade4Angle(q.visual.degrees);
                expect(q.answer.toLowerCase()).toContain(expectedType);
              }
            }
          }
        }
      }
    });

    it('includes draw-box prompts, ∠ABC / ∠a notation, and turn questions', () => {
      const outcome = getOutcome('MGP430');
      for (const tier of TIERS) {
        const cfg = makeConfig('MGP430', tier, 10, 'MV-4K9P');
        const ws = mgp430Generator.generate(cfg, outcome, createRng(cfg.seed));

        expect(ws.questions.some((q) => q.workspace === 'draw-box')).toBe(true);
        expect(ws.questions.some((q) => /∠[A-Z]{3}/.test(q.prompt))).toBe(true);
        expect(ws.questions.some((q) => /turn/i.test(q.prompt))).toBe(true);
      }
    });
  });

  describe('MGP431 — 8-Point Compass, Qibla & Grid Maps', () => {
    runSharedSuite(mgp431Generator, 'MGP431');

    it('verifies exact 8-point compass direction vectors, opposites, and rotations', () => {
      const origin = { col: 3, row: 3 };
      const expectedVectors: Record<string, [number, number]> = {
        N: [0, 1],
        NE: [1, 1],
        E: [1, 0],
        SE: [1, -1],
        S: [0, -1],
        SW: [-1, -1],
        W: [-1, 0],
        NW: [-1, 1],
      };

      for (const dir of COMPASS_DIRECTIONS) {
        const [dc, dr] = expectedVectors[dir];
        expect(COMPASS_VECTORS[dir].dCol).toBe(dc);
        expect(COMPASS_VECTORS[dir].dRow).toBe(dr);

        const dest = stepCompass(origin, dir, 2);
        expect(dest).toEqual({ col: 3 + dc * 2, row: 3 + dr * 2 });
        expect(exactDirectionBetween(origin, dest)).toBe(dir);

        const opp = COMPASS_VECTORS[dir].opposite;
        expect(exactDirectionBetween(dest, origin)).toBe(opp);
        expect(rotateCompass(dir, 180, true)).toBe(opp);
        expect(rotateCompass(dir, 360, true)).toBe(dir);
      }

      expect(rotateCompass('NE', 135, true)).toBe('S');
      expect(rotateCompass('NW', 90, false)).toBe('SW');
    });

    it('keeps all landmarks in bounds, distinct, and well-spaced, and all routes mathematically valid', () => {
      const outcome = getOutcome('MGP431');

      for (const seed of SEEDS) {
        for (const tier of TIERS) {
          const cfg = makeConfig('MGP431', tier, 10, seed);
          const ws = mgp431Generator.generate(cfg, outcome, createRng(cfg.seed));

          const gridQs = ws.questions.filter(
            (q) => q.visual?.type === 'compass-grid',
          );
          expect(gridQs.length).toBeGreaterThan(0);

          let hasQiblaVisual = false;
          for (const q of gridQs) {
            if (q.visual?.type === 'compass-grid') {
              const { cols, rows, landmarks, highlightRoute } = q.visual;
              expect(cols).toBeGreaterThanOrEqual(5);
              expect(rows).toBeGreaterThanOrEqual(5);

              if (q.visual.showQiblaArrowInAnswer) {
                hasQiblaVisual = true;
                expect(`${q.prompt} ${q.answer}`).toContain('WNW');
              }

              const seenCoords = new Set<string>();
              const seenNames = new Set<string>();
              for (const lm of landmarks) {
                expect(lm.col).toBeGreaterThanOrEqual(1);
                expect(lm.col).toBeLessThanOrEqual(cols);
                expect(lm.row).toBeGreaterThanOrEqual(1);
                expect(lm.row).toBeLessThanOrEqual(rows);

                const coordKey = `${lm.col},${lm.row}`;
                expect(seenCoords.has(coordKey)).toBe(false);
                seenCoords.add(coordKey);

                expect(seenNames.has(lm.name)).toBe(false);
                seenNames.add(lm.name);
              }

              // Ensure landmarks are well-spaced (Chebyshev distance >= 2)
              for (let i = 0; i < landmarks.length; i++) {
                for (let j = i + 1; j < landmarks.length; j++) {
                  const chebyshev = Math.max(
                    Math.abs(landmarks[i].col - landmarks[j].col),
                    Math.abs(landmarks[i].row - landmarks[j].row),
                  );
                  expect(chebyshev).toBeGreaterThanOrEqual(2);
                }
              }

              if (highlightRoute) {
                expect(highlightRoute.length).toBeGreaterThanOrEqual(2);
                for (let k = 0; k < highlightRoute.length; k++) {
                  const [c, r] = highlightRoute[k];
                  expect(c).toBeGreaterThanOrEqual(1);
                  expect(c).toBeLessThanOrEqual(cols);
                  expect(r).toBeGreaterThanOrEqual(1);
                  expect(r).toBeLessThanOrEqual(rows);

                  if (k > 0) {
                    const [pc, pr] = highlightRoute[k - 1];
                    const dir = exactDirectionBetween(
                      { col: pc, row: pr },
                      { col: c, row: r },
                    );
                    expect(dir).not.toBeNull();
                  }
                }
              }
            }
          }

          expect(hasQiblaVisual).toBe(true);
        }
      }
    });
  });
});
