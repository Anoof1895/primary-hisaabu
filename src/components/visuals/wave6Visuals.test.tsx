import { render } from '@testing-library/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getOutcomeByCode } from '../../data/syllabus';
import { naf414Generator } from '../../engine/generators/NAF414';
import { naf417Generator } from '../../engine/generators/NAF417';
import { naf421Generator } from '../../engine/generators/NAF421';
import { naf517Generator } from '../../engine/generators/NAF517';
import { createRng } from '../../engine/rng';
import { prepareStandaloneSvgMarkup } from '../../engine/svgToPng';
import type { QuestionVisual, WorksheetConfig } from '../../engine/types';
import { mvrBreakdown } from '../../engine/visualVariety';
import { QuestionVisualRenderer } from './QuestionVisualRenderer';

function makeConfig(code: string, tier: 'support' | 'core' | 'challenge', seed: string): WorksheetConfig {
  return {
    outcomeCode: code,
    tier,
    questionCount: 10,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
}

describe('Phase 1 Visual Variety — FractionModelSVG & MvrMoneySVG', () => {
  it('renders pizza (single & multi-whole), pie, chocolate-bar, and set-objects with unique useId() pattern IDs', () => {
    const visuals: QuestionVisual[] = [
      {
        type: 'fraction-model',
        style: 'pizza',
        denominator: 4,
        shaded: 7,
        label: '1 3/4',
        hideLabel: true,
        alt: 'Two pizzas showing 1 3/4',
      },
      {
        type: 'fraction-model',
        style: 'pie',
        denominator: 6,
        shaded: 2,
        compareWith: { denominator: 3, shaded: 1, label: '1/3' },
        label: '2/6',
        alt: 'Two pies comparing 2/6 and 1/3',
      },
      {
        type: 'fraction-model',
        style: 'chocolate-bar',
        denominator: 8,
        shaded: 3,
        secondShaded: 2,
        alt: 'Chocolate bar 2x4 with 3 and 2 shaded',
      },
      {
        type: 'fraction-model',
        style: 'set-objects',
        denominator: 4,
        shaded: 1,
        totalObjects: 12,
        objectIcon: 'coconut',
        label: '1/4 of 12',
        alt: '12 coconuts with 1/4 circled',
      },
    ];

    for (const v of visuals) {
      const { container } = render(
        <QuestionVisualRenderer visual={v} mode="question" />,
      );
      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('data-visual-type')).toBe('fraction-model');

      // Verify svgToPng standalone extraction succeeds for PPTX export
      const html = renderToStaticMarkup(
        createElement(QuestionVisualRenderer, { visual: v, mode: 'question' }),
      );
      const prepared = prepareStandaloneSvgMarkup(html);
      expect(prepared).not.toBeNull();
      expect(prepared!.svgMarkup).toContain('xmlns="http://www.w3.org/2000/svg"');
    }

    // Question mode hides label ('?'), answer mode reveals '1 3/4'
    const qRender = render(
      <QuestionVisualRenderer visual={visuals[0]} mode="question" />,
    );
    expect(qRender.container.textContent).toContain('?');
    expect(qRender.container.textContent).not.toContain('1 3/4');

    const aRender = render(
      <QuestionVisualRenderer visual={visuals[0]} mode="answer" />,
    );
    expect(aRender.container.textContent).toContain('1 3/4');

    // Two instances rendered together must have distinct pattern IDs
    const { container: dual } = render(
      <div>
        <QuestionVisualRenderer visual={visuals[0]} mode="question" />
        <QuestionVisualRenderer visual={visuals[0]} mode="question" />
      </div>,
    );
    const patternIds = Array.from(dual.querySelectorAll('pattern')).map(
      (p) => p.id,
    );
    expect(new Set(patternIds).size).toBe(patternIds.length);
  });

  it('renders MvrMoneySVG notes, coins, count badges, and extracts cleanly for PPTX', () => {
    const items = mvrBreakdown(17575); // MVR 175.75 = 100 + 50 + 20 + 5 + 50L + 25L
    const visual: QuestionVisual = {
      type: 'mvr-money',
      items,
      alt: 'MVR 175.75 in notes and coins',
    };

    const { container } = render(
      <QuestionVisualRenderer visual={visual} mode="question" />,
    );
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('data-visual-type')).toBe('mvr-money');
    expect(container.textContent).toContain('100');
    expect(container.textContent).toContain('50');
    expect(container.textContent).toContain('50 L');
    expect(container.textContent).toContain('25 L');

    const html = renderToStaticMarkup(
      createElement(QuestionVisualRenderer, { visual, mode: 'question' }),
    );
    const prepared = prepareStandaloneSvgMarkup(html);
    expect(prepared).not.toBeNull();
    expect(prepared!.width).toBeGreaterThan(100);
  });

  it('produces fraction-model and mvr-money visuals across NAF414, NAF417, NAF517, and NAF421', () => {
    const naf414 = naf414Generator.generate(
      makeConfig('NAF414', 'support', 'MV-4K9P'),
      getOutcomeByCode('NAF414')!,
      createRng('MV-4K9P'),
    );
    expect(naf414.questions.some((q) => q.visual?.type === 'fraction-model')).toBe(
      true,
    );

    const naf417 = naf417Generator.generate(
      makeConfig('NAF417', 'support', 'MV-4K9P'),
      getOutcomeByCode('NAF417')!,
      createRng('MV-4K9P'),
    );
    const setObjQ = naf417.questions.find(
      (q) =>
        q.visual?.type === 'fraction-model' && q.visual.style === 'set-objects',
    );
    expect(setObjQ).toBeDefined();
    if (setObjQ?.visual?.type === 'fraction-model') {
      expect(
        (setObjQ.visual.totalObjects ?? 0) % setObjQ.visual.denominator,
      ).toBe(0);
    }

    const naf517 = naf517Generator.generate(
      makeConfig('NAF517', 'support', 'MV-4K9P'),
      getOutcomeByCode('NAF517')!,
      createRng('MV-4K9P'),
    );
    expect(
      naf517.questions.some(
        (q) =>
          q.visual?.type === 'fraction-model' && q.visual.style === 'pizza',
      ),
    ).toBe(true);

    const naf421 = naf421Generator.generate(
      makeConfig('NAF421', 'support', 'MV-4K9P'),
      getOutcomeByCode('NAF421')!,
      createRng('MV-4K9P'),
    );
    expect(naf421.questions.some((q) => q.visual?.type === 'mvr-money')).toBe(
      true,
    );
  });
});
