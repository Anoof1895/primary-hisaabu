import { createElement } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DecimalGridSVG,
  PartWholeBondSVG,
} from '../../components/visuals/DecimalVisualsSVG';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  QuestionCount,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { naf418Generator } from './NAF418';

const naf418Outcome = (syllabusData as SyllabusOutcome[]).find(
  (o) => o.code === 'NAF418',
)!;

function makeConfig(
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode: 'NAF418',
    tier: 'core',
    questionCount: 6,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'FAEC',
    ...overrides,
  };
}

/**
 * Parses a decimal ("0.25"), simple fraction ("75/100", "3/4"),
 * or mixed fraction ("2 3/4") into exact hundredths (integer or float).
 */
function parseToHundredths(raw: string): number {
  const token = raw.trim();
  const mixedMatch = token.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    return Math.round((whole + num / den) * 100);
  }
  const fracMatch = token.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    return Math.round((num / den) * 100);
  }
  return Math.round(Number(token) * 100);
}

/**
 * Evaluates a sum expression like "6 + 2/10 + 5/100" or "4 + 7/100" into integer hundredths.
 */
function parseSumToHundredths(expr: string): number {
  return expr
    .split('+')
    .map((part) => parseToHundredths(part))
    .reduce((acc, v) => acc + v, 0);
}

afterEach(() => {
  cleanup();
});

describe('naf418Generator', () => {
  const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
  const counts: QuestionCount[] = [4, 6, 8, 10];
  const seeds = ['MV-4K9P', 'MV-7X2Q', 'MV-9B5N', 'MV-3H8W', 'MV-6D4R'];

  it('exposes the expected NIE outcome metadata and default layout', () => {
    expect(naf418Outcome).toBeDefined();
    expect(naf418Generator.outcomeCode).toBe('NAF418');
    expect(naf418Generator.defaultLayout).toBe('two-column');
  });

  it('is strictly deterministic for identical seeds across all tiers', () => {
    for (const tier of tiers) {
      const cfg = makeConfig({ tier, questionCount: 10, seed: 'MV-8T3M' });
      const ws1 = naf418Generator.generate(cfg, naf418Outcome, createRng(cfg.seed));
      const ws2 = naf418Generator.generate(cfg, naf418Outcome, createRng(cfg.seed));
      expect(ws1).toEqual(ws2);
    }
  });

  it('produces varied worksheets across distinct seeds', () => {
    for (const tier of tiers) {
      const cfgA = makeConfig({ tier, questionCount: 8, seed: 'MV-2A2A' });
      const cfgB = makeConfig({ tier, questionCount: 8, seed: 'MV-9Z9Z' });
      const wsA = naf418Generator.generate(cfgA, naf418Outcome, createRng(cfgA.seed));
      const wsB = naf418Generator.generate(cfgB, naf418Outcome, createRng(cfgB.seed));
      const answersA = wsA.questions.map((q) => q.answer);
      const answersB = wsB.questions.map((q) => q.answer);
      expect(answersA).not.toEqual(answersB);
    }
  });

  it('produces zero duplicate questions and respects every tier and questionCount', () => {
    for (const tier of tiers) {
      for (const questionCount of counts) {
        for (const seed of seeds) {
          const cfg = makeConfig({ tier, questionCount, seed });
          const ws = naf418Generator.generate(cfg, naf418Outcome, createRng(seed));

          expect(ws.questions).toHaveLength(questionCount);
          expect(ws.title).toBe(naf418Outcome.shortTitle);
          expect(ws.instructions.length).toBeGreaterThan(10);
          expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          const prompts = new Set<string>();
          const ids = new Set<string>();
          const visualSigs = new Set<string>();

          ws.questions.forEach((q, idx) => {
            expect(q.number).toBe(idx + 1);
            expect(q.id).toBe(`naf418-q${idx + 1}`);
            expect(q.prompt.trim().length).toBeGreaterThan(0);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            expect(q.workingSteps && q.workingSteps.length).toBeGreaterThan(0);

            expect(ids.has(q.id)).toBe(false);
            ids.add(q.id);

            expect(prompts.has(q.prompt)).toBe(false);
            prompts.add(q.prompt);

            if (q.visual) {
              const sig = JSON.stringify(q.visual);
              expect(visualSigs.has(sig)).toBe(false);
              visualSigs.add(sig);
            }
          });
        }
      }
    }
  });

  it('generates mathematically valid part-whole bonds across all tiers and seeds', () => {
    for (const tier of tiers) {
      for (const seed of seeds) {
        const cfg = makeConfig({ tier, questionCount: 10, seed });
        const ws = naf418Generator.generate(cfg, naf418Outcome, createRng(seed));
        const bondQuestions = ws.questions.filter(
          (q) => q.visual?.type === 'part-whole-bond',
        );

        expect(bondQuestions.length).toBeGreaterThanOrEqual(2);

        for (const q of bondQuestions) {
          const v = q.visual as Extract<QuestionVisual, { type: 'part-whole-bond' }>;
          const wholeH = parseToHundredths(v.whole);
          const leftH = parseToHundredths(v.leftPart);
          const rightH = parseToHundredths(v.rightPart);

          expect(leftH + rightH).toBe(wholeH);
          expect(leftH).toBeGreaterThan(0);
          expect(rightH).toBeGreaterThan(0);

          const expectedSlotValue =
            v.missingSlot === 'whole'
              ? v.whole
              : v.missingSlot === 'left'
                ? v.leftPart
                : v.rightPart;
          expect(parseToHundredths(q.answer)).toBe(
            parseToHundredths(expectedSlotValue),
          );
        }
      }
    }
  });

  it('generates mathematically consistent decimal grids matching tier scope', () => {
    for (const tier of tiers) {
      for (const seed of seeds) {
        const cfg = makeConfig({ tier, questionCount: 10, seed });
        const ws = naf418Generator.generate(cfg, naf418Outcome, createRng(seed));
        const gridQuestions = ws.questions.filter(
          (q) => q.visual?.type === 'decimal-grid-100',
        );

        expect(gridQuestions.length).toBeGreaterThanOrEqual(2);

        gridQuestions.forEach((q, idx) => {
          const v = q.visual as Extract<QuestionVisual, { type: 'decimal-grid-100' }>;
          if (tier === 'support') {
            expect(v.gridType).toBe('tenths');
            expect(v.shadedCount).toBeGreaterThanOrEqual(1);
            expect(v.shadedCount).toBeLessThanOrEqual(9);
            expect(q.answer).toContain(`${v.shadedCount}/10`);
            expect(q.answer).toContain(`0.${v.shadedCount}`);
          } else {
            expect(v.gridType).toBe('hundredths');
            expect(v.shadedCount).toBeGreaterThanOrEqual(1);
            expect(v.shadedCount).toBeLessThanOrEqual(99);
            expect(q.answer).toContain(`${v.shadedCount}/100`);

            if (tier === 'challenge' && idx === 0) {
              // First challenge grid specifically tests zero-tenths placeholder
              expect(v.shadedCount).toBeLessThan(10);
              expect(q.answer).toContain(`0.0${v.shadedCount}`);
            }
          }
        });
      }
    }
  });

  it('verifies decimal partitioning, fraction-decimal equivalence, and Maldivian MVR/metric math', () => {
    for (const tier of tiers) {
      for (const seed of seeds) {
        const cfg = makeConfig({ tier, questionCount: 10, seed });
        const ws = naf418Generator.generate(cfg, naf418Outcome, createRng(seed));

        // Question 2 (index 1) is always partitioning
        const partQ = ws.questions[1];
        const decimalMatch = partQ.prompt.match(/\b(\d+\.\d+)\b/);
        expect(decimalMatch).not.toBeNull();
        expect(parseSumToHundredths(partQ.answer)).toBe(
          parseToHundredths(decimalMatch![1]),
        );

        // Question 8 (index 7) is always reverse composition (parts -> decimal)
        const composeQ = ws.questions[7];
        const exprMatch = composeQ.prompt.match(
          /(\d+\s*\+\s*\d+\/\d+(?:\s*\+\s*\d+\/\d+)?)/,
        );
        expect(exprMatch).not.toBeNull();
        expect(parseToHundredths(composeQ.answer)).toBe(
          parseSumToHundredths(exprMatch![1]),
        );

        // Challenge partitioning specifically exercises zero-tenths placeholders (e.g. 4.07)
        if (tier === 'challenge') {
          expect(decimalMatch![1]).toMatch(/^\d+\.0[1-9]$/);
          expect(composeQ.answer).toMatch(/^\d+\.0[1-9]$/);
        }

        // Question 4 (index 3) is always fraction-decimal equivalence
        const equivQ = ws.questions[3];
        if (tier === 'support') {
          const frac = equivQ.prompt.match(/(\d+\/10)/)![1];
          expect(parseToHundredths(equivQ.answer)).toBe(parseToHundredths(frac));
        } else if (tier === 'core') {
          const frac = equivQ.prompt.match(/(\d+\/\d+)/)![1];
          const [hundredthsFrac, dec] = equivQ.answer.split('=').map((s) => s.trim());
          expect(parseToHundredths(hundredthsFrac)).toBe(parseToHundredths(frac));
          expect(parseToHundredths(dec)).toBe(parseToHundredths(frac));
        } else {
          const mixed = equivQ.prompt.match(/(\d+\s+\d+\/\d+)/)![1];
          expect(parseToHundredths(equivQ.answer)).toBe(parseToHundredths(mixed));
        }

        // Question 5 (index 4) is Maldivian MVR / metric decimal context
        const mvQ = ws.questions[4];
        if (tier === 'core' || tier === 'challenge') {
          expect(mvQ.prompt).toContain('Rufiyaa');
          expect(mvQ.prompt).toContain('Laari');
          expect(mvQ.answer).toContain('MVR');
          const mvrMatch = mvQ.answer.match(/MVR\s+(\d+\.\d{2})/);
          const mixedMatch = mvQ.answer.match(/^(\d+\s+\d+\/100)\s+MVR/);
          expect(mvrMatch).not.toBeNull();
          expect(mixedMatch).not.toBeNull();
          expect(parseToHundredths(mvrMatch![1])).toBe(
            parseToHundredths(mixedMatch![1]),
          );
          if (tier === 'challenge') {
            expect(mvrMatch![1]).toMatch(/^\d+\.0[1-9]$/);
          }
        }
      }
    }
  });

  it('uses grammatically correct singular/plural phrasing across prompts, workingSteps, and alt text', () => {
    const badPluralPattern =
      /\b1\s+(?:tenths|hundredths|ones|full columns|extra squares|whole metres|metres|parts)\b/i;

    for (const tier of tiers) {
      for (const seed of seeds) {
        const cfg = makeConfig({ tier, questionCount: 10, seed });
        const ws = naf418Generator.generate(cfg, naf418Outcome, createRng(seed));

        for (const q of ws.questions) {
          expect(q.prompt).not.toMatch(badPluralPattern);
          if (q.visual) {
            expect(q.visual.alt).not.toMatch(badPluralPattern);
          }
          for (const step of q.workingSteps ?? []) {
            expect(step).not.toMatch(badPluralPattern);
            expect(step).not.toMatch(/\bThere are 1\b/);
          }
        }
      }
    }
  });
});

describe('DecimalVisualsSVG components', () => {
  it('renders DecimalGridSVG for tenths in question and answer modes', () => {
    const visual: Extract<QuestionVisual, { type: 'decimal-grid-100' }> = {
      type: 'decimal-grid-100',
      shadedCount: 4,
      gridType: 'tenths',
      alt: 'Tenths strip with 4 parts shaded',
    };

    const { rerender, container } = render(
      createElement(DecimalGridSVG, { visual, mode: 'question' }),
    );

    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('viewBox')).toBeTruthy();

    const allCells = container.querySelectorAll('rect[data-cell-index]');
    const shadedCells = container.querySelectorAll('rect[data-shaded="true"]');
    const unshadedCells = container.querySelectorAll('rect[data-shaded="false"]');

    expect(allCells).toHaveLength(10);
    expect(shadedCells).toHaveLength(4);
    expect(unshadedCells).toHaveLength(6);
    expect(shadedCells[0].getAttribute('fill')).toBe('#B8B8B8');
    expect(shadedCells[0].getAttribute('stroke')).toBe('#111111');
    expect(unshadedCells[0].getAttribute('fill')).toBe('#FFFFFF');
    expect(container.textContent).not.toContain('4/10 = 0.4');

    rerender(createElement(DecimalGridSVG, { visual, mode: 'answer' }));
    expect(container.textContent).toContain('4/10 = 0.4');
  });

  it('renders DecimalGridSVG for hundredths in question and answer modes', () => {
    const visual: Extract<QuestionVisual, { type: 'decimal-grid-100' }> = {
      type: 'decimal-grid-100',
      shadedCount: 7,
      gridType: 'hundredths',
      alt: 'Hundredths grid with 7 squares shaded',
    };

    const { rerender, container } = render(
      createElement(DecimalGridSVG, { visual, mode: 'question' }),
    );

    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('viewBox')).toBeTruthy();

    const allCells = container.querySelectorAll('rect[data-cell-index]');
    const shadedCells = container.querySelectorAll('rect[data-shaded="true"]');
    expect(allCells).toHaveLength(100);
    expect(shadedCells).toHaveLength(7);
    expect(container.textContent).not.toContain('7/100 = 0.07');

    rerender(createElement(DecimalGridSVG, { visual, mode: 'answer' }));
    expect(container.textContent).toContain('7/100 = 0.07');
  });

  it('renders PartWholeBondSVG hiding missingSlot in question mode and revealing it in answer mode', () => {
    const slots: Array<'whole' | 'left' | 'right'> = ['whole', 'left', 'right'];

    for (const missingSlot of slots) {
      const visual: Extract<QuestionVisual, { type: 'part-whole-bond' }> = {
        type: 'part-whole-bond',
        whole: '75/100',
        leftPart: '0.25',
        rightPart: '0.5',
        missingSlot,
        alt: `Part-whole bond missing ${missingSlot}`,
      };

      const { rerender, container } = render(
        createElement(PartWholeBondSVG, { visual, mode: 'question' }),
      );

      const svg = screen.getByRole('img', { name: visual.alt });
      expect(svg.getAttribute('viewBox')).toBeTruthy();
      expect(container.querySelectorAll('circle')).toHaveLength(3);
      expect(container.querySelectorAll('line')).toHaveLength(2);

      const missingGroup = container.querySelector(`g[data-slot="${missingSlot}"]`);
      expect(missingGroup?.textContent).toBe('?');

      const secretVal =
        missingSlot === 'whole'
          ? visual.whole
          : missingSlot === 'left'
            ? visual.leftPart
            : visual.rightPart;
      expect(container.textContent).not.toContain(secretVal);

      rerender(createElement(PartWholeBondSVG, { visual, mode: 'answer' }));
      expect(missingGroup?.textContent).toBe(secretVal);
      expect(container.textContent).not.toContain('?');

      cleanup();
    }
  });

  it('renders PartWholeBondSVG with all values shown when missingSlot is none', () => {
    const visual: Extract<QuestionVisual, { type: 'part-whole-bond' }> = {
      type: 'part-whole-bond',
      whole: '1',
      leftPart: '1/4',
      rightPart: '0.75',
      missingSlot: 'none',
      alt: 'Complete part-whole bond showing 1 split into 1/4 and 0.75',
    };

    const { container } = render(
      createElement(PartWholeBondSVG, { visual, mode: 'question' }),
    );
    expect(container.textContent).toContain('1');
    expect(container.textContent).toContain('1/4');
    expect(container.textContent).toContain('0.75');
    expect(container.textContent).not.toContain('?');
  });
});
