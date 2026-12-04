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
import { cdh432Generator } from './CDH432';
import { cdh433Generator } from './CDH433';
import { cdh533Generator } from './CDH533';
import { cdh534Generator } from './CDH534';
import { CARROLL_SHAPES, cdh535Generator, isPrime, isSquare } from './CDH535';

const outcomes = syllabusData as SyllabusOutcome[];

function getOutcome(code: string): SyllabusOutcome {
  const found = outcomes.find((o) => o.code === code);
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
    schoolName: 'Aminiya School',
  };
}

const GENERATORS: readonly { code: string; mod: GeneratorModule }[] = [
  { code: 'CDH432', mod: cdh432Generator },
  { code: 'CDH433', mod: cdh433Generator },
  { code: 'CDH533', mod: cdh533Generator },
  { code: 'CDH534', mod: cdh534Generator },
  { code: 'CDH535', mod: cdh535Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-9R2T', 'MV-7H3W'];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : round1(n).toFixed(1);
}

/**
 * Independent predicate evaluator for Carroll diagram headers used to verify
 * that 100% of every cell entry matches both its row and column header.
 */
function evaluateCarrollPredicate(header: string, entry: string): boolean {
  const shape = CARROLL_SHAPES.find((s) => s.name === entry);
  if (shape) {
    switch (header) {
      case 'Right angle':
        return shape.rightAngle;
      case 'No right angle':
        return !shape.rightAngle;
      case 'Parallel sides':
        return shape.parallel;
      case 'No parallel':
        return !shape.parallel;
      case 'Symmetrical':
        return shape.symmetrical;
      case 'No symmetry':
        return !shape.symmetrical;
      case '4 sides':
        return shape.fourSides;
      case 'Not 4 sides':
        return !shape.fourSides;
      case 'All sides eq.':
        return shape.allSidesEqual;
      case 'Not all equal':
        return !shape.allSidesEqual;
      default:
        throw new Error(`Unknown shape Carroll header: "${header}"`);
    }
  }

  const num = Number(entry);
  if (!Number.isNaN(num) && entry.trim() !== '') {
    if (header === 'Even') return num % 2 === 0;
    if (header === 'Not even') return num % 2 !== 0;
    if (header === 'Odd') return num % 2 === 1;
    if (header === 'Not odd') return num % 2 === 0;
    if (header === 'Prime') return isPrime(num);
    if (header === 'Not prime') return !isPrime(num);
    if (header === 'Square') return isSquare(num);
    if (header === 'Not square') return !isSquare(num);

    const multMatch = /^Multiple of (\d+)$/.exec(header);
    if (multMatch) return num % Number(multMatch[1]) === 0;

    const notMultMatch = /^Not mult\. of (\d+)$/.exec(header);
    if (notMultMatch) return num % Number(notMultMatch[1]) !== 0;

    const gtMatch = /^> (\d+)$/.exec(header);
    if (gtMatch) return num > Number(gtMatch[1]);

    const lteMatch = /^≤ (\d+)$/.exec(header);
    if (lteMatch) return num <= Number(lteMatch[1]);

    throw new Error(`Unknown numeric Carroll header: "${header}"`);
  }

  throw new Error(`Unrecognized Carroll entry "${entry}" for header "${header}"`);
}

describe('Wave 5 Strand 4 (Chance & Handling Data) Generators — Common Contract', () => {
  for (const { code, mod } of GENERATORS) {
    describe(code, () => {
      const outcome = getOutcome(code);

      it('uses single-column defaultLayout and returned layout', () => {
        expect(mod.defaultLayout).toBe('single-column');
        const ws = mod.generate(makeConfig(code, 'core', 6, 'MV-4K9P'), outcome, createRng('MV-4K9P'));
        expect(ws.layout).toBe('single-column');
      });

      it('is deterministic for identical normalized seeds and differs for different seeds', () => {
        for (const tier of TIERS) {
          const ws1 = mod.generate(makeConfig(code, tier, 6, 'MV-4K9P'), outcome, createRng('MV-4K9P'));
          const ws2 = mod.generate(makeConfig(code, tier, 6, 'mv-4k9p'), outcome, createRng('mv-4k9p'));
          const ws3 = mod.generate(makeConfig(code, tier, 6, 'MV-9R2T'), outcome, createRng('MV-9R2T'));

          expect(ws1.questions).toEqual(ws2.questions);
          expect(ws1.questions.map((q) => q.prompt)).not.toEqual(ws3.questions.map((q) => q.prompt));
        }
      });

      it('supports all 3 tiers × all 4 counts with zero duplicate prompts and valid answers/workingSteps', () => {
        for (const tier of TIERS) {
          for (const count of COUNTS) {
            const ws = mod.generate(makeConfig(code, tier, count, 'MV-4K9P'), outcome, createRng('MV-4K9P'));
            expect(ws.questions).toHaveLength(count);

            const prompts = ws.questions.map((q) => q.prompt);
            expect(new Set(prompts).size).toBe(count);

            for (const q of ws.questions) {
              expect(q.answer.trim().length).toBeGreaterThan(0);
              expect(Array.isArray(q.workingSteps)).toBe(true);
              expect((q.workingSteps ?? []).length).toBeGreaterThan(0);
              expect(q.visual).toBeDefined();
            }
          }
        }
      });

      it('keeps SVG x-axis / header labels concise (<= 14 chars) to prevent print overlap', () => {
        for (const tier of TIERS) {
          const ws = mod.generate(makeConfig(code, tier, 10, 'MV-4K9P'), outcome, createRng('MV-4K9P'));
          for (const q of ws.questions) {
            const v = q.visual;
            if (!v) continue;
            if (v.type === 'bar-chart') {
              for (const b of v.bars) {
                expect(b.label.length).toBeLessThanOrEqual(14);
              }
            } else if (v.type === 'carroll-diagram') {
              for (const h of [...v.rowHeaders, ...v.colHeaders]) {
                expect(h.length).toBeLessThanOrEqual(14);
              }
            } else if (v.type === 'venn-diagram') {
              expect(v.leftLabel.length).toBeLessThanOrEqual(14);
              expect(v.rightLabel.length).toBeLessThanOrEqual(14);
            }
          }
        }
      });
    });
  }
});

describe('CDH432 Mathematical & Content Verification', () => {
  const outcome = getOutcome('CDH432');

  it('mathematically verifies every bar-chart total, max, min, and difference across all tiers and seeds', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = cdh432Generator.generate(makeConfig('CDH432', tier, 10, seed), outcome, createRng(seed));
        let hasBlankBarTask = false;
        let hasMet2024 = false;

        for (const q of ws.questions) {
          expect(q.visual?.type).toBe('bar-chart');
          if (q.visual?.type !== 'bar-chart') continue;

          const { bars, yMax, yStep, blankBarsInQuestion } = q.visual;
          expect(bars.length).toBeGreaterThanOrEqual(4);
          expect(yStep).toBeGreaterThan(0);

          if (blankBarsInQuestion) hasBlankBarTask = true;
          if (bars.some((b) => b.label === "Hulhule'" && b.value === 46.3)) hasMet2024 = true;

          let total = 0;
          let maxVal = -Infinity;
          let minVal = Infinity;
          for (const b of bars) {
            expect(b.value).toBeGreaterThanOrEqual(0);
            expect(b.value).toBeLessThanOrEqual(yMax);
            total = round1(total + b.value);
            if (b.value > maxVal) maxVal = b.value;
            if (b.value < minVal) minVal = b.value;
          }
          const range = round1(maxVal - minVal);

          // Verify any stated Total or Range/Difference in answer matches plotted bar values
          if (/\bTotal\s*=\s*/i.test(q.answer) || /total number of/i.test(q.prompt)) {
            expect(q.answer).toContain(fmtNum(total));
          }
          if (/\bRange\s*=\s*/i.test(q.answer)) {
            expect(q.answer).toContain(fmtNum(range));
          }
          if (/highest.*lowest|range between the hottest and coolest/i.test(q.prompt)) {
            if (/difference|range/i.test(q.prompt)) {
              expect(q.answer).toContain(fmtNum(range));
            }
          }
        }

        expect(hasBlankBarTask).toBe(true);
        expect(hasMet2024).toBe(true);
      }
    }
  });
});

describe('CDH433 Mathematical & Content Verification', () => {
  const outcome = getOutcome('CDH433');

  it('mathematically verifies every line-graph range, bounds, L. Gan Met dataset, and blank plotting tasks', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = cdh433Generator.generate(makeConfig('CDH433', tier, 10, seed), outcome, createRng(seed));
        let hasBlankPlotTask = false;
        let hasLaamuGan = false;

        for (const q of ws.questions) {
          expect(q.visual?.type).toBe('line-graph');
          if (q.visual?.type !== 'line-graph') continue;

          const { points, yMin, yMax, yStep, blankPointsInQuestion } = q.visual;
          expect(points.length).toBeGreaterThanOrEqual(5);
          expect(yStep).toBeGreaterThan(0);
          expect(yMax).toBeGreaterThan(yMin);

          if (blankPointsInQuestion) hasBlankPlotTask = true;
          if (points.length === 12 && points[0].label === 'Jan' && points[2].value === 31.6) {
            hasLaamuGan = true;
            expect(yMin).toBe(30.4);
            expect(yMax).toBe(31.8);
            expect(yStep).toBe(0.2);
          }

          let maxVal = -Infinity;
          let minVal = Infinity;
          for (const p of points) {
            expect(p.value).toBeGreaterThanOrEqual(yMin);
            expect(p.value).toBeLessThanOrEqual(yMax);
            if (p.value > maxVal) maxVal = p.value;
            if (p.value < minVal) minVal = p.value;
          }
          const range = round1(maxVal - minVal);

          if (/\bRange\s*=\s*/i.test(q.answer) || /temperature range|rainfall range|water levels/i.test(q.prompt)) {
            expect(q.answer).toContain(fmtNum(range));
          }
        }

        expect(hasBlankPlotTask).toBe(true);
        expect(hasLaamuGan).toBe(true);
      }
    }
  });
});

describe('CDH533 Mathematical & Scale Verification', () => {
  const outcome = getOutcome('CDH533');

  it('verifies every likelihood-scale marker position lies strictly in [0, 1]', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = cdh533Generator.generate(makeConfig('CDH533', tier, 10, seed), outcome, createRng(seed));
        let hasHidden = false;

        for (const q of ws.questions) {
          expect(q.visual?.type).toBe('likelihood-scale');
          if (q.visual?.type !== 'likelihood-scale') continue;

          expect(q.visual.markers.length).toBeGreaterThanOrEqual(1);
          for (const m of q.visual.markers) {
            expect(Number.isFinite(m.position)).toBe(true);
            expect(m.position).toBeGreaterThanOrEqual(0);
            expect(m.position).toBeLessThanOrEqual(1);
            expect(m.label.trim().length).toBeGreaterThan(0);
            if (m.hiddenInQuestion) hasHidden = true;
          }
        }

        expect(hasHidden).toBe(true);
      }
    }
  });
});

describe('CDH534 Multi-Visual & Mathematical Verification', () => {
  const outcome = getOutcome('CDH534');

  it('uses bar-chart, line-graph, and venn-diagram in every tier and verifies all calculations', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        // Even at questionCount: 4, all 3 visual types should appear
        const ws4 = cdh534Generator.generate(makeConfig('CDH534', tier, 4, seed), outcome, createRng(seed));
        const types4 = new Set(ws4.questions.map((q) => q.visual?.type));
        expect(types4.has('bar-chart')).toBe(true);
        expect(types4.has('line-graph')).toBe(true);
        expect(types4.has('venn-diagram')).toBe(true);

        const ws = cdh534Generator.generate(makeConfig('CDH534', tier, 10, seed), outcome, createRng(seed));
        let hasMet2024 = false;
        let hasLaamuGan = false;

        for (const q of ws.questions) {
          const v = q.visual;
          expect(v).toBeDefined();
          if (!v) continue;

          if (v.type === 'bar-chart') {
            if (v.bars.some((b) => b.label === "Hulhule'" && b.value === 46.3)) {
              hasMet2024 = true;
            }
            const total = round1(v.bars.reduce((acc, b) => acc + b.value, 0));
            const maxVal = Math.max(...v.bars.map((b) => b.value));
            const minVal = Math.min(...v.bars.map((b) => b.value));
            const range = round1(maxVal - minVal);
            if (/\bTotal\s*=\s*/i.test(q.answer)) {
              expect(q.answer).toContain(fmtNum(total));
            }
            if (/\bRange\s*=\s*/i.test(q.answer)) {
              expect(q.answer).toContain(fmtNum(range));
            }
          } else if (v.type === 'line-graph') {
            if (v.points.length === 12 && v.points[2].value === 31.6) {
              hasLaamuGan = true;
              expect(v.yMin).toBe(30.4);
              expect(v.yMax).toBe(31.8);
              expect(v.yStep).toBe(0.2);
            }
            const maxVal = Math.max(...v.points.map((p) => p.value));
            const minVal = Math.min(...v.points.map((p) => p.value));
            const range = round1(maxVal - minVal);
            if (/\bRange\s*=\s*/i.test(q.answer)) {
              expect(q.answer).toContain(fmtNum(range));
            }
          } else if (v.type === 'venn-diagram') {
            // If numeric counts [n] are stored in each region, verify grand total matches
            if (
              v.leftOnly.length === 1 &&
              v.intersection.length === 1 &&
              v.rightOnly.length === 1 &&
              typeof v.leftOnly[0] === 'number' &&
              typeof v.intersection[0] === 'number' &&
              typeof v.rightOnly[0] === 'number'
            ) {
              const total = v.leftOnly[0] + v.intersection[0] + v.rightOnly[0];
              expect(q.answer).toContain(String(total));
            } else {
              // Item-listed Venn: verify intersection items appear in answer
              for (const item of v.intersection) {
                expect(q.answer).toContain(String(item));
              }
            }
          }
        }

        expect(hasMet2024).toBe(true);
        expect(hasLaamuGan).toBe(true);
      }
    }
  });
});

describe('CDH535 Carroll Diagram Predicate Verification', () => {
  const outcome = getOutcome('CDH535');

  it('guarantees 100% of every cell entry satisfies BOTH its row header and column header across all tiers and seeds', () => {
    for (const seed of SEEDS) {
      for (const tier of TIERS) {
        const ws = cdh535Generator.generate(makeConfig('CDH535', tier, 10, seed), outcome, createRng(seed));
        let hasHidden = false;
        let hasPopulated = false;

        for (const q of ws.questions) {
          expect(q.visual?.type).toBe('carroll-diagram');
          if (q.visual?.type !== 'carroll-diagram') continue;

          const { rowHeaders, colHeaders, cells, hideCellsInQuestion } = q.visual;
          if (hideCellsInQuestion) hasHidden = true;
          else hasPopulated = true;

          expect(rowHeaders).toHaveLength(2);
          expect(colHeaders).toHaveLength(2);
          expect(cells).toHaveLength(2);
          expect(cells[0]).toHaveLength(2);
          expect(cells[1]).toHaveLength(2);

          let totalEntries = 0;
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 2; c++) {
              for (const entry of cells[r][c]) {
                totalEntries += 1;
                expect(
                  evaluateCarrollPredicate(rowHeaders[r], entry),
                  `Entry "${entry}" failed row predicate "${rowHeaders[r]}" in ${q.id}`,
                ).toBe(true);
                expect(
                  evaluateCarrollPredicate(colHeaders[c], entry),
                  `Entry "${entry}" failed col predicate "${colHeaders[c]}" in ${q.id}`,
                ).toBe(true);
              }
            }
          }
          expect(totalEntries).toBeGreaterThanOrEqual(6);
        }

        expect(hasHidden).toBe(true);
        expect(hasPopulated).toBe(true);
      }
    }
  });
});
