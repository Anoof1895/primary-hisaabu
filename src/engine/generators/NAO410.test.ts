import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { AreaModelSVG } from '../../components/visuals/AreaModelSVG';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  QuestionCount,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { nao410Generator, partitionNumber } from './NAO410';

const nao410Outcome = (syllabusData as SyllabusOutcome[]).find(
  (o) => o.code === 'NAO410',
)!;

const TIERS: readonly DifficultyTier[] = ['support', 'core', 'challenge'];
const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];
const SEEDS = ['MV-4K9P', 'MV-7X2M', 'MV-9Q3W', 'MV-2H8R'] as const;

function makeConfig(
  tier: DifficultyTier,
  questionCount: QuestionCount,
  seed: string,
): WorksheetConfig {
  return {
    outcomeCode: 'NAO410',
    tier,
    questionCount,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'FAEC',
  };
}

function parseFormattedInt(text: string): number {
  return Number(text.replace(/,/g, ''));
}

describe('NAO410 Generator', () => {
  it('exposes the expected generator metadata and syllabus alignment', () => {
    expect(nao410Outcome).toBeDefined();
    expect(nao410Generator.outcomeCode).toBe('NAO410');
    expect(nao410Generator.defaultLayout).toBe('two-column');
  });

  it('partitions multi-digit whole numbers accurately into non-zero place-value parts', () => {
    expect(partitionNumber(34)).toEqual([30, 4]);
    expect(partitionNumber(245)).toEqual([200, 40, 5]);
    expect(partitionNumber(3045)).toEqual([3000, 40, 5]);
    expect(partitionNumber(7)).toEqual([7]);
  });

  it('is strictly deterministic for identical seeds across all tiers', () => {
    for (const tier of TIERS) {
      const cfg = makeConfig(tier, 10, 'MV-4K9P');
      const run1 = nao410Generator.generate(cfg, nao410Outcome, createRng(cfg.seed));
      const run2 = nao410Generator.generate(cfg, nao410Outcome, createRng(cfg.seed));
      expect(run1).toEqual(run2);
    }

    const diffA = nao410Generator.generate(
      makeConfig('core', 8, 'MV-4K9P'),
      nao410Outcome,
      createRng('MV-4K9P'),
    );
    const diffB = nao410Generator.generate(
      makeConfig('core', 8, 'MV-9Q3W'),
      nao410Outcome,
      createRng('MV-9Q3W'),
    );
    expect(diffA.questions.map((q) => q.prompt)).not.toEqual(
      diffB.questions.map((q) => q.prompt),
    );
  });

  it('respects questionCount (4|6|8|10), produces zero duplicate questions, and emits crisp answers & working steps across all tiers', () => {
    for (const tier of TIERS) {
      for (const count of COUNTS) {
        for (const seed of SEEDS) {
          const cfg = makeConfig(tier, count, seed);
          const worksheet = nao410Generator.generate(
            cfg,
            nao410Outcome,
            createRng(seed),
          );

          expect(worksheet.questions).toHaveLength(count);
          expect(worksheet.mpsPrompts.length).toBeGreaterThanOrEqual(2);
          expect(worksheet.instructions.trim().length).toBeGreaterThan(10);

          const prompts = worksheet.questions.map((q) => q.prompt);
          expect(new Set(prompts).size).toBe(count);

          const ids = worksheet.questions.map((q) => q.id);
          expect(new Set(ids).size).toBe(count);

          worksheet.questions.forEach((q, idx) => {
            expect(q.number).toBe(idx + 1);
            expect(q.id).toBe(`nao410-q${idx + 1}`);
            expect(q.prompt.trim().length).toBeGreaterThan(10);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            expect(q.workingSteps).toBeDefined();
            expect(q.workingSteps!.length).toBeGreaterThanOrEqual(2);
          });
        }
      }
    }
  });

  it('guarantees mathematical correctness for every Area Model question (sum of partial products === exact product)', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const cfg = makeConfig(tier, 10, seed);
        const worksheet = nao410Generator.generate(
          cfg,
          nao410Outcome,
          createRng(seed),
        );

        const areaQuestions = worksheet.questions.filter(
          (q) => q.visual?.type === 'area-model',
        );
        expect(areaQuestions.length).toBeGreaterThanOrEqual(2);

        for (const q of areaQuestions) {
          const visual = q.visual as Extract<
            QuestionVisual,
            { type: 'area-model' }
          >;
          const topSum = visual.topParts.reduce((a, b) => a + b, 0);
          const leftSum = visual.leftParts.reduce((a, b) => a + b, 0);
          const exactProduct = topSum * leftSum;

          let partialSum = 0;
          for (const left of visual.leftParts) {
            for (const top of visual.topParts) {
              partialSum += top * left;
            }
          }
          expect(partialSum).toBe(exactProduct);

          if (q.answer.startsWith('Missing partial product:')) {
            const match = q.answer.match(
              /^Missing partial product: ([\d,]+); Total: ([\d,]+)$/,
            );
            expect(match).not.toBeNull();
            const missingVal = parseFormattedInt(match![1]);
            const reportedTotal = parseFormattedInt(match![2]);
            expect(reportedTotal).toBe(exactProduct);

            const givenMatch = q.prompt.match(
              /already found are ([\d, ]+)\. Find the missing/,
            );
            expect(givenMatch).not.toBeNull();
            const givenValues = givenMatch![1]
              .split(', ')
              .map(parseFormattedInt);
            expect(givenValues).toHaveLength(
              visual.topParts.length * visual.leftParts.length - 1,
            );
            const reconstructedTotal =
              givenValues.reduce((acc, v) => acc + v, 0) + missingVal;
            expect(reconstructedTotal).toBe(exactProduct);
          } else {
            expect(parseFormattedInt(q.answer)).toBe(exactProduct);
          }
        }
      }
    }
  });

  it('verifies tier-specific scope and mathematical accuracy across mental, splitting, doubling/halving, and Maldivian word problems', () => {
    // Support: 2×1 guided area model, 3×1 blank area model, ×10/×100
    const supportWs = nao410Generator.generate(
      makeConfig('support', 10, 'MV-4K9P'),
      nao410Outcome,
      createRng('MV-4K9P'),
    );
    const supportAreaModels = supportWs.questions
      .map((q) => q.visual)
      .filter(
        (v): v is Extract<QuestionVisual, { type: 'area-model' }> =>
          v?.type === 'area-model',
      );
    expect(
      supportAreaModels.some(
        (v) =>
          v.topParts.length === 2 &&
          v.leftParts.length === 1 &&
          v.showPartialProducts === true,
      ),
    ).toBe(true);
    expect(
      supportAreaModels.some(
        (v) =>
          v.topParts.length === 3 &&
          v.leftParts.length === 1 &&
          v.showPartialProducts === false,
      ),
    ).toBe(true);

    // Core: 2×2 and 4×1 area models + MVR word problems
    const coreWs = nao410Generator.generate(
      makeConfig('core', 10, 'MV-4K9P'),
      nao410Outcome,
      createRng('MV-4K9P'),
    );
    const coreAreaModels = coreWs.questions
      .map((q) => q.visual)
      .filter(
        (v): v is Extract<QuestionVisual, { type: 'area-model' }> =>
          v?.type === 'area-model',
      );
    expect(
      coreAreaModels.some(
        (v) => v.topParts.length === 2 && v.leftParts.length === 2,
      ),
    ).toBe(true);
    expect(
      coreAreaModels.some(
        (v) => v.topParts.length === 4 && v.leftParts.length === 1,
      ),
    ).toBe(true);
    expect(coreWs.questions.some((q) => q.answer.startsWith('MVR '))).toBe(true);

    // Challenge: 3×2 area models, missing-cell puzzle, multi-step MVR problem
    const challengeWs = nao410Generator.generate(
      makeConfig('challenge', 10, 'MV-4K9P'),
      nao410Outcome,
      createRng('MV-4K9P'),
    );
    const chalAreaModels = challengeWs.questions
      .map((q) => q.visual)
      .filter(
        (v): v is Extract<QuestionVisual, { type: 'area-model' }> =>
          v?.type === 'area-model',
      );
    expect(
      chalAreaModels.some(
        (v) => v.topParts.length === 3 && v.leftParts.length === 2,
      ),
    ).toBe(true);
    expect(
      challengeWs.questions.some((q) =>
        q.answer.startsWith('Missing partial product:'),
      ),
    ).toBe(true);
    expect(challengeWs.questions.some((q) => q.answer.startsWith('MVR '))).toBe(
      true,
    );

    // Verify all direct A × B numeric prompts across all 3 worksheets compute exact A * B
    for (const ws of [supportWs, coreWs, challengeWs]) {
      for (const q of ws.questions) {
        if (q.visual || q.answer.startsWith('MVR ') || /\s(?:g|mL|chairs)$/.test(q.answer)) {
          continue;
        }
        const multMatch = q.prompt.match(/([\d,]+)\s*×\s*([\d,]+)/);
        expect(multMatch).not.toBeNull();
        const a = parseFormattedInt(multMatch![1]);
        const b = parseFormattedInt(multMatch![2]);
        expect(parseFormattedInt(q.answer)).toBe(a * b);
      }
    }

    // Verify multi-step MVR arithmetic in challenge worksheet
    for (const q of challengeWs.questions) {
      if (!q.answer.startsWith('MVR ')) continue;
      const m = q.prompt.match(
        /buys (\d+) .+ at MVR ([\d,]+\.\d{2}) each and (\d+) .+ at MVR ([\d,]+\.\d{2}) each/,
      );
      expect(m).not.toBeNull();
      const q1 = Number(m![1]);
      const p1 = Number(m![2].replace(/,/g, ''));
      const q2 = Number(m![3]);
      const p2 = Number(m![4].replace(/,/g, ''));
      const expectedTotal = q1 * p1 + q2 * p2;
      const reportedTotal = Number(q.answer.replace('MVR ', '').replace(/,/g, ''));
      expect(reportedTotal).toBe(expectedTotal);
    }
  });
});

describe('AreaModelSVG', () => {
  const sample3x2: Extract<QuestionVisual, { type: 'area-model' }> = {
    type: 'area-model',
    topParts: [200, 40, 5],
    leftParts: [10, 6],
    showPartialProducts: false,
    alt: 'Area model for 245 times 16',
  };

  it('renders monochrome print-safe SVG with explicit viewBox, aria-label, headers, and blank writing cells in question mode', () => {
    const { container } = render(
      createElement(AreaModelSVG, { visual: sample3x2, mode: 'question' }),
    );

    const svg = screen.getByRole('img', { name: sample3x2.alt });
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/);

    // Monochrome print-safe checks
    const rects = Array.from(container.querySelectorAll('rect'));
    expect(rects.some((r) => r.getAttribute('fill') === '#F3F4F6')).toBe(true);
    expect(rects.every((r) => r.getAttribute('stroke') === '#111111')).toBe(true);

    // Top and left partitioned headers + plus signs
    expect(svg.textContent).toContain('200');
    expect(svg.textContent).toContain('40');
    expect(svg.textContent).toContain('5');
    expect(svg.textContent).toContain('10');
    expect(svg.textContent).toContain('6');
    expect(svg.textContent).toContain('×');
    expect(svg.textContent).toContain('+');

    // Blank cells in question mode when showPartialProducts is false
    const cells = container.querySelectorAll('g[data-cell]');
    expect(cells).toHaveLength(6);
    cells.forEach((cell) => {
      expect(cell.querySelector('text')).toBeNull();
    });
    expect(svg.textContent).not.toContain('2,000');
    expect(svg.textContent).not.toContain('Total =');
  });

  it('shows exact partial products in question mode when showPartialProducts is true', () => {
    const guided2x1: Extract<QuestionVisual, { type: 'area-model' }> = {
      type: 'area-model',
      topParts: [30, 4],
      leftParts: [7],
      showPartialProducts: true,
      alt: 'Guided area model for 34 times 7',
    };

    const { container } = render(
      createElement(AreaModelSVG, { visual: guided2x1, mode: 'question' }),
    );
    const svg = screen.getByRole('img', { name: guided2x1.alt });

    const cellTexts = Array.from(
      container.querySelectorAll('g[data-cell] text'),
    ).map((el) => el.textContent);
    expect(cellTexts).toEqual(['210', '28']);
    expect(svg.textContent).not.toContain('Total =');
  });

  it('displays every exact partial product and the total in answer mode', () => {
    const { container } = render(
      createElement(AreaModelSVG, { visual: sample3x2, mode: 'answer' }),
    );
    const svg = screen.getByRole('img', { name: sample3x2.alt });

    const cellTexts = Array.from(
      container.querySelectorAll('g[data-cell] text'),
    ).map((el) => el.textContent);
    expect(cellTexts).toEqual(['2,000', '400', '50', '1,200', '240', '30']);
    expect(svg.textContent).toContain('Total = 3,920');
  });

  it('renders 4×1 area models cleanly in interactive and answer modes', () => {
    const visual4x1: Extract<QuestionVisual, { type: 'area-model' }> = {
      type: 'area-model',
      topParts: [3000, 400, 20, 6],
      leftParts: [7],
      showPartialProducts: false,
      alt: 'Area model for 3,426 times 7',
    };

    const { rerender, container } = render(
      createElement(AreaModelSVG, { visual: visual4x1, mode: 'interactive' }),
    );
    expect(container.querySelectorAll('g[data-cell] text')).toHaveLength(0);

    rerender(createElement(AreaModelSVG, { visual: visual4x1, mode: 'answer' }));
    const cellTexts = Array.from(
      container.querySelectorAll('g[data-cell] text'),
    ).map((el) => el.textContent);
    expect(cellTexts).toEqual(['21,000', '2,800', '140', '42']);
    expect(
      screen.getByRole('img', { name: visual4x1.alt }).textContent,
    ).toContain('Total = 23,982');
  });
});
