import { describe, expect, it } from 'vitest';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  GeneratorModule,
  QuestionCount,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { cdc630Generator } from './CDC630';
import {
  buildValidatedPieDataset,
  cdh631Generator,
  CLEAN_PIE_TOTALS,
} from './CDH631';
import { cdh632Generator } from './CDH632';
import { GRADE6_ASN_BANK, mps601Generator } from './MPS601';
import { mps602Generator } from './MPS602';
import {
  GRADE6_RIDDLE_BANK,
  mps603Generator,
  solveGrade6Riddle,
} from './MPS603';

const outcomesByCode = new Map<string, SyllabusOutcome>(
  (syllabusData as SyllabusOutcome[]).map((o) => [o.code, o]),
);

const GENERATORS: ReadonlyArray<{ code: string; mod: GeneratorModule }> = [
  { code: 'CDC630', mod: cdc630Generator },
  { code: 'CDH631', mod: cdh631Generator },
  { code: 'CDH632', mod: cdh632Generator },
  { code: 'MPS601', mod: mps601Generator },
  { code: 'MPS602', mod: mps602Generator },
  { code: 'MPS603', mod: mps603Generator },
];

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-9R2T', 'MV-G6D1', 'MV-G6D2', 'MV-G6M3'] as const;

const FLOAT_GLITCH_RE = /\.\d{5,}/;

function getOutcome(code: string): SyllabusOutcome {
  const found = outcomesByCode.get(code);
  if (!found) {
    throw new Error(`Outcome ${code} not found in syllabus.json`);
  }
  return found;
}

function makeConfig(
  outcomeCode: string,
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode,
    tier: 'core',
    questionCount: 6,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Aminiya School',
    ...overrides,
  };
}

function collectQuestionStrings(q: QuestionItem): string[] {
  const out: string[] = [q.prompt, q.answer];
  if (q.dhivehiText) out.push(q.dhivehiText);
  if (q.workingSteps) out.push(...q.workingSteps);
  if (q.visual) out.push(JSON.stringify(q.visual));
  return out;
}

function assertVisualContract(visual: QuestionVisual, contextLabel: string): void {
  expect(visual.alt.trim().length, `${contextLabel} missing alt text`).toBeGreaterThan(5);

  switch (visual.type) {
    case 'pie-chart': {
      expect(visual.sectors.length, `${contextLabel} pie sectors`).toBeGreaterThanOrEqual(3);
      const total = visual.sectors.reduce((acc, s) => acc + s.value, 0);
      expect(total, `${contextLabel} pie total > 0`).toBeGreaterThan(0);
      expect(
        360 % total,
        `${contextLabel} pie total ${total} must divide 360 cleanly`,
      ).toBe(0);

      let degSum = 0;
      let pctSum = 0;
      for (const s of visual.sectors) {
        expect(Number.isInteger(s.value) && s.value > 0, `${contextLabel} sector ${s.label} positive int`).toBe(true);
        expect(
          (s.value * 360) % total,
          `${contextLabel} sector ${s.label} (${s.value}/${total}) must yield exact integer degrees`,
        ).toBe(0);
        degSum += (s.value * 360) / total;

        if (visual.showPercentInAnswer) {
          expect(
            (s.value * 100) % total,
            `${contextLabel} sector ${s.label} (${s.value}/${total}) must yield exact integer percent`,
          ).toBe(0);
          pctSum += (s.value * 100) / total;
        }
      }
      expect(degSum, `${contextLabel} sector degrees sum === 360`).toBe(360);
      if (visual.showPercentInAnswer) {
        expect(pctSum, `${contextLabel} sector percents sum === 100`).toBe(100);
      }
      break;
    }

    case 'bar-chart': {
      expect(visual.bars.length, `${contextLabel} bar count`).toBeGreaterThanOrEqual(3);
      expect(visual.yStep, `${contextLabel} yStep > 0`).toBeGreaterThan(0);
      expect(visual.yMax, `${contextLabel} yMax > 0`).toBeGreaterThan(0);
      for (const bar of visual.bars) {
        expect(bar.value, `${contextLabel} bar <= yMax`).toBeLessThanOrEqual(visual.yMax);
        expect(bar.value, `${contextLabel} bar >= 0`).toBeGreaterThanOrEqual(0);
      }
      break;
    }

    case 'line-graph': {
      expect(visual.points.length, `${contextLabel} line points`).toBeGreaterThanOrEqual(4);
      expect(visual.yStep, `${contextLabel} line yStep > 0`).toBeGreaterThan(0);
      expect(visual.yMax, `${contextLabel} line yMax > yMin`).toBeGreaterThan(visual.yMin);
      for (const pt of visual.points) {
        expect(pt.value).toBeGreaterThanOrEqual(visual.yMin);
        expect(pt.value).toBeLessThanOrEqual(visual.yMax);
      }
      break;
    }

    case 'venn-diagram': {
      expect(visual.leftLabel.trim().length).toBeGreaterThan(0);
      expect(visual.rightLabel.trim().length).toBeGreaterThan(0);
      const totalEntries =
        visual.leftOnly.length + visual.intersection.length + visual.rightOnly.length;
      expect(totalEntries, `${contextLabel} venn non-empty`).toBeGreaterThan(0);
      break;
    }

    case 'likelihood-scale': {
      expect(visual.markers.length, `${contextLabel} likelihood markers`).toBeGreaterThanOrEqual(1);
      for (const m of visual.markers) {
        expect(m.position).toBeGreaterThanOrEqual(0);
        expect(m.position).toBeLessThanOrEqual(1);
        expect(m.label.trim().length).toBeGreaterThan(0);
      }
      break;
    }

    case 'double-number-line': {
      expect(visual.ticks.length).toBeGreaterThanOrEqual(2);
      break;
    }

    case 'displacement-cylinder': {
      expect(visual.afterMl).toBeGreaterThan(visual.beforeMl);
      expect(visual.afterMl).toBeLessThanOrEqual(visual.maxMl);
      break;
    }

    case 'timeline': {
      expect(visual.points.length).toBeGreaterThanOrEqual(2);
      expect(visual.jumps.length).toBeGreaterThanOrEqual(1);
      break;
    }

    case 'cartesian-4q': {
      expect(visual.points.length).toBeGreaterThanOrEqual(3);
      break;
    }

    default:
      break;
  }
}

describe('Grade 6 Wave B Data & MPS Generators (CDC630, CDH631, CDH632, MPS601–MPS603) — Shared Contract', () => {
  it('registers expected metadata, syllabus entries, and single-column defaultLayout', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = getOutcome(code);
      expect(outcome.grade).toBe(6);
      expect(mod.outcomeCode).toBe(code);
      expect(mod.defaultLayout).toBe('single-column');
    }
  });

  it('is strictly deterministic for identical normalized seeds and differs across distinct seeds', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = getOutcome(code);
      for (const tier of TIERS) {
        const ws1 = mod.generate(makeConfig(code, { tier, questionCount: 8, seed: 'MV-4K9P' }), outcome, createRng('MV-4K9P'));
        const ws2 = mod.generate(makeConfig(code, { tier, questionCount: 8, seed: 'mv-4k9p' }), outcome, createRng('mv-4k9p'));
        const ws3 = mod.generate(makeConfig(code, { tier, questionCount: 8, seed: 'MV-9R2T' }), outcome, createRng('MV-9R2T'));

        expect(ws1.questions).toEqual(ws2.questions);
        expect(ws1.questions.map((q) => q.prompt)).not.toEqual(ws3.questions.map((q) => q.prompt));
      }
    }
  });

  it('supports all 3 tiers × all 4 counts (4, 6, 8, 10) × multiple seeds with zero duplicates, zero float drift, and valid visuals', () => {
    for (const { code, mod } of GENERATORS) {
      const outcome = getOutcome(code);
      for (const tier of TIERS) {
        for (const questionCount of COUNTS) {
          for (const seed of SEEDS) {
            const cfg = makeConfig(code, { tier, questionCount, seed });
            const ws = mod.generate(cfg, outcome, createRng(seed));

            expect(ws.questions).toHaveLength(questionCount);
            expect(ws.layout).toBe('single-column');
            expect(ws.title).toBe(outcome.shortTitle);
            expect(ws.instructions.trim().length).toBeGreaterThan(15);
            expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(3);
            for (const p of ws.mpsPrompts) {
              expect(p.trim().length).toBeGreaterThan(10);
            }

            const seenPrompts = new Set<string>();
            const seenIds = new Set<string>();

            ws.questions.forEach((q, idx) => {
              const ctx = `${code}[${tier}, n=${questionCount}, seed=${seed}, q=${idx + 1}]`;
              expect(q.number, `${ctx} number`).toBe(idx + 1);
              expect(q.id, `${ctx} id`).toBe(`${code.toLowerCase()}-q${idx + 1}`);
              expect(seenIds.has(q.id), `${ctx} unique id`).toBe(false);
              seenIds.add(q.id);

              expect(q.prompt.trim().length, `${ctx} prompt`).toBeGreaterThan(15);
              expect(seenPrompts.has(q.prompt), `${ctx} duplicate prompt: ${q.prompt}`).toBe(false);
              seenPrompts.add(q.prompt);

              expect(q.answer.trim().length, `${ctx} answer`).toBeGreaterThan(0);
              expect(Array.isArray(q.workingSteps) && q.workingSteps.length >= 1, `${ctx} workingSteps`).toBe(true);
              expect((q.marks ?? 0) >= 1, `${ctx} marks`).toBe(true);
              expect((q.answerLines ?? 0) >= 1, `${ctx} answerLines`).toBe(true);

              for (const str of collectQuestionStrings(q)) {
                expect(
                  FLOAT_GLITCH_RE.test(str),
                  `${ctx} float drift detected in: ${str}`,
                ).toBe(false);
              }

              if (q.visual) {
                assertVisualContract(q.visual, ctx);
              }
            });
          }
        }
      }
    }
  });
});

describe('CDC630 — Chance Experiments & Independent Events Specifics', () => {
  const outcome = getOutcome('CDC630');

  it('covers independent events, repeated-trial variation, and likelihood-scale visuals across all tiers', () => {
    for (const tier of TIERS) {
      const ws = cdc630Generator.generate(
        makeConfig('CDC630', { tier, questionCount: 10, seed: 'MV-4K9P' }),
        outcome,
        createRng('MV-4K9P'),
      );
      const allText = ws.questions.map((q) => `${q.prompt} ${q.answer}`).join(' ').toLowerCase();
      expect(allText).toMatch(/independent/);
      expect(allText).toMatch(/variation|vary|trial|expected/);

      const hasLikelihood = ws.questions.some((q) => q.visual?.type === 'likelihood-scale');
      expect(hasLikelihood).toBe(true);
    }
  });
});

describe('CDH631 — Pie Charts Strict 360° & Percentage Invariants', () => {
  const outcome = getOutcome('CDH631');

  it('validates clean pie totals divide 360 and rejects non-dividing totals', () => {
    for (const t of CLEAN_PIE_TOTALS) {
      expect(360 % t).toBe(0);
    }
    expect(() =>
      buildValidatedPieDataset([
        { label: 'A', value: 7 },
        { label: 'B', value: 6 },
      ]),
    ).toThrow();
  });

  it('emits pie-chart visuals in every question with exact whole-number degrees summing to 360°', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const ws = cdh631Generator.generate(
          makeConfig('CDH631', { tier, questionCount: 10, seed }),
          outcome,
          createRng(seed),
        );
        for (const q of ws.questions) {
          expect(q.visual?.type).toBe('pie-chart');
          if (q.visual?.type === 'pie-chart') {
            const total = q.visual.sectors.reduce((s, sec) => s + sec.value, 0);
            expect(360 % total).toBe(0);
            const degSum = q.visual.sectors.reduce((s, sec) => {
              expect((sec.value * 360) % total).toBe(0);
              return s + (sec.value * 360) / total;
            }, 0);
            expect(degSum).toBe(360);
          }
        }
      }
    }
  });
});

describe('CDH632 — Community Environmental Surveys Across All 4 Graph Types', () => {
  const outcome = getOutcome('CDH632');

  it('includes bar-chart, line-graph, venn-diagram, AND pie-chart in every tier (count >= 6)', () => {
    for (const tier of TIERS) {
      const ws = cdh632Generator.generate(
        makeConfig('CDH632', { tier, questionCount: 6, seed: 'MV-4K9P' }),
        outcome,
        createRng('MV-4K9P'),
      );
      const visualTypes = new Set(ws.questions.map((q) => q.visual?.type));
      expect(visualTypes.has('bar-chart')).toBe(true);
      expect(visualTypes.has('line-graph')).toBe(true);
      expect(visualTypes.has('venn-diagram')).toBe(true);
      expect(visualTypes.has('pie-chart')).toBe(true);

      // Strictly verify every pie-chart in CDH632
      for (const q of ws.questions) {
        if (q.visual?.type === 'pie-chart') {
          const total = q.visual.sectors.reduce((s, sec) => s + sec.value, 0);
          expect(360 % total).toBe(0);
          const degSum = q.visual.sectors.reduce((s, sec) => {
            expect((sec.value * 360) % total).toBe(0);
            return s + (sec.value * 360) / total;
          }, 0);
          expect(degSum).toBe(360);
        }
      }
    }
  });
});

describe('MPS601, MPS602, MPS603 — Grade 6 Mathematical Process Skills Specifics', () => {
  it('MPS601 ASN bank covers all 6 Grade 6 topics and all 3 tiers with valid verdicts', () => {
    const topics = new Set(GRADE6_ASN_BANK.map((i) => i.topic));
    expect(topics).toEqual(
      new Set(['ratios', 'percentages', 'integers', 'prisms', 'pie-charts', 'angles']),
    );
    for (const tier of TIERS) {
      expect(GRADE6_ASN_BANK.filter((i) => i.tier === tier).length).toBeGreaterThanOrEqual(6);
    }
    const ws = mps601Generator.generate(
      makeConfig('MPS601', { tier: 'core', questionCount: 10, seed: 'MV-4K9P' }),
      getOutcome('MPS601'),
      createRng('MV-4K9P'),
    );
    const combined = ws.questions.map((q) => q.prompt).join(' ');
    expect(combined).toMatch(/Always, Sometimes, or Never/i);
    expect(combined).toMatch(/Spot the Error/i);
  });

  it('MPS602 combines Maldivian MVR/GST, prism/displacement, timetable, ratio, and pie-chart scenarios with reasonableness checks', () => {
    for (const tier of TIERS) {
      const ws = mps602Generator.generate(
        makeConfig('MPS602', { tier, questionCount: 10, seed: 'MV-4K9P' }),
        getOutcome('MPS602'),
        createRng('MV-4K9P'),
      );
      const visualTypes = new Set(ws.questions.map((q) => q.visual?.type));
      expect(visualTypes.has('double-number-line')).toBe(true);
      expect(visualTypes.has('timeline')).toBe(true);
      expect(visualTypes.has('pie-chart')).toBe(true);
      expect(
        visualTypes.has('prism-3d') || visualTypes.has('displacement-cylinder'),
      ).toBe(true);

      for (const q of ws.questions) {
        const text = `${q.prompt} ${q.answer}`.toLowerCase();
        expect(text).toMatch(/reasonable|unreasonable|check|conclude|conclusion|impossible|wrong/);
      }
    }
  });

  it('MPS603 multi-clue riddles all have strictly UNIQUE verified integer solutions', () => {
    expect(GRADE6_RIDDLE_BANK.length).toBeGreaterThanOrEqual(9);
    for (const riddle of GRADE6_RIDDLE_BANK) {
      const sols = solveGrade6Riddle(riddle.min, riddle.max, riddle.clues);
      expect(
        sols,
        `Riddle ${riddle.id} must have unique solution [${riddle.answer}], got [${sols.join(', ')}]`,
      ).toEqual([riddle.answer]);
    }

    for (const tier of TIERS) {
      const ws = mps603Generator.generate(
        makeConfig('MPS603', { tier, questionCount: 10, seed: 'MV-4K9P' }),
        getOutcome('MPS603'),
        createRng('MV-4K9P'),
      );
      expect(ws.questions.some((q) => q.visual?.type === 'cartesian-4q')).toBe(true);
    }
  });
});
