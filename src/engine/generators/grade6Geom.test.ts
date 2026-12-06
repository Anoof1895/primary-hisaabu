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
import { classifyAngle, mgp623Generator } from './MGP623';
import { isValidTriangleAngles, mgp624Generator } from './MGP624';
import { isValidQuadAngles, mgp625Generator } from './MGP625';
import { checkEulerFormula, mgs621Generator, SOLID_SPECS } from './MGS621';
import {
  mgs622Generator,
  REGULAR_POLYGON_SYMMETRY,
  SHAPE_GEOMETRY_SYMMETRY,
} from './MGS622';

const ALL_OUTCOMES = syllabusData as SyllabusOutcome[];

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'MGS621', mod: mgs621Generator },
  { code: 'MGS622', mod: mgs622Generator },
  { code: 'MGP623', mod: mgp623Generator },
  { code: 'MGP624', mod: mgp624Generator },
  { code: 'MGP625', mod: mgp625Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const FLOAT_GLITCH_RE = /\.\d{5,}/;

const VALID_SOLID_NETS = new Set([
  'cube-cross',
  'cube-t',
  'cube-invalid',
  'cuboid',
  'triangular-prism',
  'square-pyramid',
  'cylinder',
  'cone',
]);

const VALID_SHAPE_GEOMETRY = new Set([
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'trapezium',
  'kite',
  'equilateral-triangle',
  'isosceles-triangle',
  'scalene-triangle',
  'right-triangle',
]);

function getOutcome(code: string): SyllabusOutcome {
  const found = ALL_OUTCOMES.find((o) => o.code === code);
  if (!found) throw new Error(`Missing outcome ${code} in syllabus.json`);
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
    schoolName: 'Malé Primary School',
  };
}

function parseDegreeLabel(label: string): number {
  const m = label.match(/^(\d+)°$/);
  if (!m) throw new Error(`Expected integer degree label like "60°", got "${label}"`);
  return Number(m[1]);
}

function collectAllStrings(ws: GeneratedWorksheet): string[] {
  const out: string[] = [ws.title, ws.instructions, ...ws.mpsPrompts];
  for (const q of ws.questions) {
    out.push(q.prompt, q.answer);
    if (q.workingSteps) out.push(...q.workingSteps);
    if (q.visual) {
      out.push(q.visual.alt);
      if (q.visual.type === 'shape-geometry') {
        for (const a of q.visual.angleLabels ?? []) out.push(a.label);
        for (const s of q.visual.sideLabels ?? []) out.push(s);
      } else if (q.visual.type === 'solid-net') {
        for (const f of q.visual.faceLabels ?? []) out.push(f);
      } else if (q.visual.type === 'protractor-angle') {
        if (q.visual.label) out.push(q.visual.label);
        if (q.visual.vertexLabels) out.push(...q.visual.vertexLabels);
      }
    }
  }
  return out;
}

describe('Grade 6 Wave B Geometry Generators (MGS621–MGP625)', () => {
  describe('Shared invariants across all 5 generators', () => {
    for (const { code, mod } of GENERATORS) {
      it(`${code}: is strictly deterministic and diverges across different seeds (MV-4K9P vs MV-9R2T)`, () => {
        expect(mod.outcomeCode).toBe(code);
        expect(mod.defaultLayout).toBe('two-column');
        const outcome = getOutcome(code);

        for (const tier of TIERS) {
          const cfgA = makeConfig(code, tier, 8, 'MV-4K9P');
          const ws1 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          const ws2 = mod.generate(cfgA, outcome, createRng(cfgA.seed));
          expect(ws1).toEqual(ws2);
          expect(ws1.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          const cfgB = makeConfig(code, tier, 8, 'MV-9R2T');
          const wsB = mod.generate(cfgB, outcome, createRng(cfgB.seed));
          expect(ws1.questions).not.toEqual(wsB.questions);
        }
      });

      it(`${code}: produces exact counts (4, 6, 8, 10), zero duplicate prompts, valid fields, and zero float drift`, () => {
        const outcome = getOutcome(code);
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            for (const seed of [
              'MV-4K9P',
              'MV-9R2T',
              `MV-${tier.slice(0, 2).toUpperCase()}${count}`,
            ]) {
              const cfg = makeConfig(code, tier, count, seed);
              const ws = mod.generate(cfg, outcome, createRng(cfg.seed));

              expect(ws.questions).toHaveLength(count);
              const prompts = ws.questions.map((q) => q.prompt);
              expect(new Set(prompts).size).toBe(count);

              ws.questions.forEach((q, idx) => {
                expect(q.number).toBe(idx + 1);
                expect(q.prompt.trim().length).toBeGreaterThan(15);
                expect(q.answer.trim().length).toBeGreaterThan(0);
                expect(q.workingSteps && q.workingSteps.length >= 1).toBe(true);
                expect(q.marks).toBeGreaterThanOrEqual(1);
              });

              for (const s of collectAllStrings(ws)) {
                expect(s, `Float drift in ${code} (${tier}): "${s}"`).not.toMatch(
                  FLOAT_GLITCH_RE,
                );
              }
            }
          }
        }
      });
    }
  });

  describe('MGS621: 3D Solid Nets & Euler relation', () => {
    it('satisfies Euler formula V - E + F = 2 for all polyhedra in SOLID_SPECS', () => {
      for (const spec of Object.values(SOLID_SPECS)) {
        if (spec.isPolyhedron) {
          expect(
            checkEulerFormula(spec.vertices, spec.edges, spec.faces),
            `Euler failed for ${spec.name}`,
          ).toBe(true);
        }
      }
    });

    it('uses valid solid-net visuals across all 8 solid kinds including cube-invalid and labeled Challenge nets', () => {
      const outcome = getOutcome('MGS621');
      const seenSolids = new Set<string>();
      let sawLabeledNet = false;
      let sawEulerQuestion = false;
      let saw2D3DQuestion = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-621A', 'MV-621B', 'MV-621C', 'MV-621D']) {
          const ws = mgs621Generator.generate(
            makeConfig('MGS621', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual) {
              expect(q.visual.type).toBe('solid-net');
              if (q.visual.type === 'solid-net') {
                expect(VALID_SOLID_NETS.has(q.visual.solid)).toBe(true);
                seenSolids.add(q.visual.solid);
                if (q.visual.faceLabels && q.visual.faceLabels.length === 6) {
                  sawLabeledNet = true;
                }
              }
            }
            if (/V\s*[−-]\s*E\s*\+\s*F\s*=\s*2/i.test(q.prompt)) {
              sawEulerQuestion = true;
            }
            if (/2D/i.test(q.prompt) && /3D/i.test(q.prompt)) {
              saw2D3DQuestion = true;
            }
          }
        }
      }

      expect(seenSolids.has('cube-cross')).toBe(true);
      expect(seenSolids.has('cube-t')).toBe(true);
      expect(seenSolids.has('cube-invalid')).toBe(true);
      expect(seenSolids.has('cuboid')).toBe(true);
      expect(seenSolids.has('triangular-prism')).toBe(true);
      expect(seenSolids.has('square-pyramid')).toBe(true);
      expect(seenSolids.has('cylinder')).toBe(true);
      expect(seenSolids.has('cone')).toBe(true);
      expect(sawLabeledNet).toBe(true);
      expect(sawEulerQuestion).toBe(true);
      expect(saw2D3DQuestion).toBe(true);
    });
  });

  describe('MGS622: Line & Rotational Symmetry of Polygons', () => {
    it('reuses valid shape-geometry visuals with exact rotationalOrderInAnswer and showSymmetryLinesInAnswer, plus regular pentagon/hexagon/octagon', () => {
      const outcome = getOutcome('MGS622');
      const seenShapes = new Set<string>();
      let sawPentagon = false;
      let sawHexagon = false;
      let sawOctagon = false;

      // Verify regular polygon table math
      for (const poly of REGULAR_POLYGON_SYMMETRY) {
        expect(poly.lineSymmetry).toBe(poly.sides);
        expect(poly.rotationalOrder).toBe(poly.sides);
        expect(360 % poly.rotationalOrder).toBe(0);
      }

      for (const tier of TIERS) {
        for (const seed of ['MV-622A', 'MV-622B', 'MV-622C', 'MV-622D']) {
          const ws = mgs622Generator.generate(
            makeConfig('MGS622', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual) {
              expect(q.visual.type).toBe('shape-geometry');
              if (q.visual.type === 'shape-geometry') {
                expect(VALID_SHAPE_GEOMETRY.has(q.visual.shape)).toBe(true);
                seenShapes.add(q.visual.shape);
                expect(q.visual.showSymmetryLinesInAnswer).toBe(true);
                const expectedSpec = SHAPE_GEOMETRY_SYMMETRY[q.visual.shape];
                expect(q.visual.rotationalOrderInAnswer).toBe(
                  expectedSpec.rotationalOrder,
                );
              }
            }
            if (/regular pentagon/i.test(q.prompt) || /regular pentagon/i.test(q.answer)) {
              sawPentagon = true;
            }
            if (/regular hexagon/i.test(q.prompt) || /regular hexagon/i.test(q.answer)) {
              sawHexagon = true;
            }
            if (/regular octagon/i.test(q.prompt) || /regular octagon/i.test(q.answer)) {
              sawOctagon = true;
            }
          }
        }
      }

      expect(seenShapes.size).toBeGreaterThanOrEqual(8);
      expect(sawPentagon).toBe(true);
      expect(sawHexagon).toBe(true);
      expect(sawOctagon).toBe(true);
    });
  });

  describe('MGP623: Measuring & Constructing Angles & Shapes', () => {
    it('classifies angles accurately and covers protractor-angle visuals, reflex angles, and workspace draw-box across all 3 tiers', () => {
      expect(classifyAngle(30)).toBe('acute');
      expect(classifyAngle(90)).toBe('right');
      expect(classifyAngle(120)).toBe('obtuse');
      expect(classifyAngle(180)).toBe('straight');
      expect(classifyAngle(240)).toBe('reflex');

      const outcome = getOutcome('MGP623');
      let sawReflexVisual = false;
      let sawRotatedVisual = false;
      let sawScalene35And10 = false;

      for (const tier of TIERS) {
        let tierDrawBoxCount = 0;
        let tierProtractorCount = 0;

        for (const seed of ['MV-623A', 'MV-623B', 'MV-623C', 'MV-623D']) {
          const ws = mgp623Generator.generate(
            makeConfig('MGP623', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.workspace === 'draw-box') {
              tierDrawBoxCount++;
            }
            if (q.visual) {
              expect(q.visual.type).toBe('protractor-angle');
              if (q.visual.type === 'protractor-angle') {
                tierProtractorCount++;
                expect(q.visual.degrees).toBeGreaterThan(0);
                expect(q.visual.degrees).toBeLessThan(360);
                if (q.visual.degrees > 180) sawReflexVisual = true;
                if (q.visual.startAngleDeg !== 0) sawRotatedVisual = true;
                expect(q.answer).toContain(`${q.visual.degrees}°`);
                expect(q.answer.toLowerCase()).toContain(
                  classifyAngle(q.visual.degrees),
                );
              }
            }
            if (q.prompt.includes('35°') && q.prompt.includes('10 cm')) {
              sawScalene35And10 = true;
            }
          }
        }

        expect(tierDrawBoxCount, `Expected draw-box prompts in ${tier}`).toBeGreaterThanOrEqual(4);
        expect(tierProtractorCount, `Expected protractor-angle visuals in ${tier}`).toBeGreaterThanOrEqual(4);
      }

      expect(sawReflexVisual).toBe(true);
      expect(sawRotatedVisual).toBe(true);
      expect(sawScalene35And10).toBe(true);
    });
  });

  describe('MGP624: Unknown Angles in Triangles (Strict 180° Sum)', () => {
    it('strictly guarantees every triangle visual has 3 positive integer angles summing to 180° and matching shape geometry', () => {
      const outcome = getOutcome('MGP624');
      let triangleVisualCount = 0;
      let sawRightTri = false;
      let sawIsosceles = false;
      let sawScalene = false;
      let sawExteriorConnection = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-624A', 'MV-624B', 'MV-624C', 'MV-624D']) {
          const ws = mgp624Generator.generate(
            makeConfig('MGP624', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual) {
              expect(q.visual.type).toBe('shape-geometry');
              if (q.visual.type === 'shape-geometry') {
                expect(VALID_SHAPE_GEOMETRY.has(q.visual.shape)).toBe(true);
                expect(q.visual.angleLabels).toBeDefined();
                expect(q.visual.angleLabels).toHaveLength(3);

                const degs = q.visual.angleLabels!.map((a) =>
                  parseDegreeLabel(a.label),
                );
                expect(
                  isValidTriangleAngles(degs[0], degs[1], degs[2]),
                  `Invalid triangle sum in ${tier} (${seed}): ${degs.join(' + ')}`,
                ).toBe(true);
                expect(degs[0] + degs[1] + degs[2]).toBe(180);

                if (q.visual.shape === 'right-triangle') {
                  sawRightTri = true;
                  expect(degs[0]).toBe(90);
                } else if (q.visual.shape === 'isosceles-triangle') {
                  sawIsosceles = true;
                  expect(degs[0]).toBe(degs[1]);
                } else if (q.visual.shape === 'equilateral-triangle') {
                  expect(degs).toEqual([60, 60, 60]);
                } else if (q.visual.shape === 'scalene-triangle') {
                  sawScalene = true;
                }

                // At least one angle must be hidden in question mode
                expect(
                  q.visual.angleLabels!.some((a) => a.hiddenInQuestion === true),
                ).toBe(true);
                triangleVisualCount++;
              }
            }

            if (/exterior angle/i.test(q.prompt) && /straight line/i.test(q.prompt)) {
              sawExteriorConnection = true;
            }
          }
        }
      }

      expect(triangleVisualCount).toBeGreaterThanOrEqual(80);
      expect(sawRightTri).toBe(true);
      expect(sawIsosceles).toBe(true);
      expect(sawScalene).toBe(true);
      expect(sawExteriorConnection).toBe(true);
    });
  });

  describe('MGP625: Unknown Angles in Quadrilaterals (Strict 360° Sum)', () => {
    it('strictly guarantees every quadrilateral visual has 4 positive integer angles summing to 360° and matching shape geometry', () => {
      const outcome = getOutcome('MGP625');
      let quadVisualCount = 0;
      let sawParallelogram = false;
      let sawRhombus = false;
      let sawTrapezium = false;
      let sawKite = false;

      for (const tier of TIERS) {
        for (const seed of ['MV-625A', 'MV-625B', 'MV-625C', 'MV-625D']) {
          const ws = mgp625Generator.generate(
            makeConfig('MGP625', tier, 10, seed),
            outcome,
            createRng(seed),
          );

          for (const q of ws.questions) {
            if (q.visual) {
              expect(q.visual.type).toBe('shape-geometry');
              if (q.visual.type === 'shape-geometry') {
                expect(VALID_SHAPE_GEOMETRY.has(q.visual.shape)).toBe(true);
                expect(q.visual.angleLabels).toBeDefined();
                expect(q.visual.angleLabels).toHaveLength(4);

                const degs = q.visual.angleLabels!.map((a) =>
                  parseDegreeLabel(a.label),
                );
                expect(
                  isValidQuadAngles(degs[0], degs[1], degs[2], degs[3]),
                  `Invalid quad sum in ${tier} (${seed}): ${degs.join(' + ')}`,
                ).toBe(true);
                expect(degs[0] + degs[1] + degs[2] + degs[3]).toBe(360);

                if (q.visual.shape === 'parallelogram') {
                  sawParallelogram = true;
                  expect(degs[0]).toBe(degs[2]);
                  expect(degs[1]).toBe(degs[3]);
                  expect(degs[0] + degs[1]).toBe(180);
                  expect(degs[0]).toBeLessThan(90);
                  expect(degs[1]).toBeGreaterThan(90);
                } else if (q.visual.shape === 'rhombus') {
                  sawRhombus = true;
                  expect(degs[0]).toBe(degs[2]);
                  expect(degs[1]).toBe(degs[3]);
                  expect(degs[0] + degs[1]).toBe(180);
                } else if (q.visual.shape === 'trapezium') {
                  sawTrapezium = true;
                  expect(degs[0] + degs[3]).toBe(180);
                  expect(degs[1] + degs[2]).toBe(180);
                } else if (q.visual.shape === 'kite') {
                  sawKite = true;
                  expect(degs[1]).toBe(degs[3]);
                } else if (
                  q.visual.shape === 'square' ||
                  q.visual.shape === 'rectangle'
                ) {
                  expect(degs).toEqual([90, 90, 90, 90]);
                }

                expect(
                  q.visual.angleLabels!.some((a) => a.hiddenInQuestion === true),
                ).toBe(true);
                quadVisualCount++;
              }
            }
          }
        }
      }

      expect(quadVisualCount).toBeGreaterThanOrEqual(80);
      expect(sawParallelogram).toBe(true);
      expect(sawRhombus).toBe(true);
      expect(sawTrapezium).toBe(true);
      expect(sawKite).toBe(true);
    });
  });
});
