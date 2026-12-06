import { render } from '@testing-library/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { prepareStandaloneSvgMarkup } from '../../engine/svgToPng';
import type { QuestionVisual } from '../../engine/types';
import { QuestionVisualRenderer } from './QuestionVisualRenderer';

const GRADE6_SAMPLES: readonly QuestionVisual[] = [
  {
    type: 'cartesian-4q',
    maxX: 5,
    maxY: 5,
    points: [
      { x: -3, y: 2, label: 'A' },
      { x: 4, y: -2, label: 'B', plotInAnswerOnly: true },
    ],
    connectPoints: true,
    showQuadrantLabels: true,
    alt: 'Four-quadrant Cartesian plane with points A and B',
  },
  {
    type: 'double-number-line',
    variant: 'ratio',
    topLabel: 'Sugar (cups)',
    bottomLabel: 'Flour (cups)',
    ticks: [
      { topValue: '0', bottomValue: '0' },
      { topValue: '2', bottomValue: '5' },
      { topValue: '4', bottomValue: '10' },
      { topValue: '6', bottomValue: '15', hideBottomInQuestion: true },
      { topValue: '8', bottomValue: '20' },
    ],
    alt: 'Ratio double number line comparing sugar and flour',
  },
  {
    type: 'double-number-line',
    variant: 'percent-bar',
    topLabel: 'Percentage',
    bottomLabel: '220 kg',
    ticks: Array.from({ length: 11 }, (_, i) => ({
      topValue: `${i * 10}%`,
      bottomValue: '',
    })),
    shadedPercent: 30,
    bracketLabel: '66 kg',
    bracketHiddenInQuestion: true,
    alt: 'Percentage bar model for 30% of 220 kg',
  },
  {
    type: 'solid-net',
    solid: 'cube-cross',
    showSolidNameInAnswer: true,
    alt: 'Cross net of a cube',
  },
  {
    type: 'prism-3d',
    shape: 'triangular-prism',
    baseLabel: '6 cm',
    heightLabel: '4 cm',
    lengthLabel: '10 cm',
    baseAreaLabel: 'Base Area = 12 cm²',
    shadeBase: true,
    answerVolumeLabel: 'Volume = 120 cm³',
    alt: 'Triangular prism with base 6 cm, height 4 cm, and length 10 cm',
  },
  {
    type: 'displacement-cylinder',
    maxMl: 200,
    stepMl: 50,
    beforeMl: 100,
    afterMl: 145,
    objectKind: 'coral',
    hideReadingsInQuestion: true,
    alt: 'Graduated cylinders showing water displacement from 100 ml to 145 ml',
  },
  {
    type: 'pie-chart',
    title: 'School Transport Survey',
    totalLabel: 'Total: 40 students',
    sectors: [
      { label: 'Walk', value: 20 },
      { label: 'Bicycle', value: 10, hideValueInQuestion: true },
      { label: 'Bus', value: 6 },
      { label: 'Boat', value: 4 },
    ],
    showDegreesInAnswer: true,
    showPercentInAnswer: true,
    alt: 'Pie chart of school transport survey for 40 students',
  },
];

describe('Grade 6 Monochrome SVG Primitives', () => {
  it('renders all 6 new SVG primitives in question, answer, and fitContainer modes with preserveAspectRatio and PPTX extraction', () => {
    for (const visual of GRADE6_SAMPLES) {
      for (const mode of ['question', 'answer'] as const) {
        const { container } = render(
          <QuestionVisualRenderer visual={visual} mode={mode} fitContainer />,
        );
        const svg = container.querySelector('svg');
        expect(svg, `Missing SVG for ${visual.type} (${mode})`).not.toBeNull();
        expect(svg?.getAttribute('viewBox')).toBeTruthy();
        expect(svg?.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
        expect(svg?.getAttribute('data-visual-type')).toBe(visual.type);
        expect(svg?.getAttribute('data-mode')).toBe(mode);
        expect(svg?.getAttribute('aria-label')).toBe(visual.alt);

        const html = renderToStaticMarkup(
          createElement(QuestionVisualRenderer, { visual, mode }),
        );
        const prepared = prepareStandaloneSvgMarkup(html);
        expect(prepared).not.toBeNull();
        expect(prepared!.svgMarkup).toContain('xmlns="http://www.w3.org/2000/svg"');
        expect(prepared!.width).toBeGreaterThan(80);
        expect(prepared!.height).toBeGreaterThan(50);
      }
    }
  });

  it('generates unique <defs> pattern/clipPath IDs when two instances of any primitive render together', () => {
    for (const visual of GRADE6_SAMPLES) {
      const { container } = render(
        <div>
          <QuestionVisualRenderer visual={visual} mode="question" />
          <QuestionVisualRenderer visual={visual} mode="answer" />
        </div>,
      );
      const defIds = Array.from(
        container.querySelectorAll('defs [id]'),
      ).map((el) => el.id);
      expect(defIds.length).toBeGreaterThanOrEqual(2);
      expect(
        new Set(defIds).size,
        `Duplicate defs ID in ${visual.type}`,
      ).toBe(defIds.length);
    }
  });

  it('reveals answer-only coordinates, hidden slots, displacement delta, and pie degrees/percentages only in answer mode', () => {
    // 1. Cartesian4Q: B hidden in question, revealed with coordinates in answer
    const c4q = GRADE6_SAMPLES[0];
    const c4qQ = render(<QuestionVisualRenderer visual={c4q} mode="question" />);
    expect(c4qQ.container.textContent).toContain('-5');
    expect(c4qQ.container.textContent).toContain('0');
    expect(c4qQ.container.textContent).not.toContain('B (4, -2)');

    const c4qA = render(<QuestionVisualRenderer visual={c4q} mode="answer" />);
    expect(c4qA.container.textContent).toContain('B (4, -2)');

    // 2. DoubleNumberLine ratio & percent-bar
    const ratio = GRADE6_SAMPLES[1];
    const ratioQ = render(<QuestionVisualRenderer visual={ratio} mode="question" />);
    expect(ratioQ.container.textContent).toContain('?');
    expect(ratioQ.container.textContent).not.toContain('15');
    const ratioA = render(<QuestionVisualRenderer visual={ratio} mode="answer" />);
    expect(ratioA.container.textContent).toContain('15');

    const pct = GRADE6_SAMPLES[2];
    const pctQ = render(<QuestionVisualRenderer visual={pct} mode="question" />);
    expect(pctQ.container.textContent).toContain('?');
    expect(pctQ.container.textContent).not.toContain('66 kg');
    const pctA = render(<QuestionVisualRenderer visual={pct} mode="answer" />);
    expect(pctA.container.textContent).toContain('66 kg');

    // 3. SolidNet: all 8 solid shapes render valid SVG with fold lines
    const solids = [
      'cube-cross',
      'cube-t',
      'cube-invalid',
      'cuboid',
      'triangular-prism',
      'square-pyramid',
      'cylinder',
      'cone',
    ] as const;
    for (const solid of solids) {
      const { container } = render(
        <QuestionVisualRenderer
          visual={{
            type: 'solid-net',
            solid,
            showSolidNameInAnswer: true,
            alt: `Net of ${solid}`,
          }}
          mode="answer"
        />,
      );
      expect(container.querySelectorAll('[data-testid="net-fold-line"]').length).toBeGreaterThan(0);
      expect(container.querySelector('[data-testid="solid-net-answer-badge"]')).not.toBeNull();
    }

    // 4. Prism3D: both triangular-prism and rectangular-prism
    const rectPrism: QuestionVisual = {
      type: 'prism-3d',
      shape: 'rectangular-prism',
      baseLabel: '8 cm',
      heightLabel: '5 cm',
      lengthLabel: '12 cm',
      shadeBase: true,
      answerVolumeLabel: 'Volume = 480 cm³',
      alt: 'Rectangular prism 8 cm by 5 cm by 12 cm',
    };
    const rpQ = render(<QuestionVisualRenderer visual={rectPrism} mode="question" />);
    expect(rpQ.container.textContent).not.toContain('480 cm³');
    const rpA = render(<QuestionVisualRenderer visual={rectPrism} mode="answer" />);
    expect(rpA.container.textContent).toContain('480 cm³');

    // 5. DisplacementCylinder: submerged object + ΔV answer reveal
    const disp = GRADE6_SAMPLES[5];
    const dispQ = render(<QuestionVisualRenderer visual={disp} mode="question" />);
    expect(dispQ.container.querySelector('[data-testid="submerged-object"]')).not.toBeNull();
    expect(dispQ.container.textContent).not.toContain('45 cm³');
    const dispA = render(<QuestionVisualRenderer visual={disp} mode="answer" />);
    expect(dispA.container.textContent).toContain('45 ml');
    expect(dispA.container.textContent).toContain('45 cm³');

    // 6. PieChart: hidden value in question, degrees & percent in answer, plus single-sector 100% edge case
    const pie = GRADE6_SAMPLES[6];
    const pieQ = render(<QuestionVisualRenderer visual={pie} mode="question" />);
    expect(pieQ.container.textContent).toContain('?');
    expect(pieQ.container.textContent).not.toContain('180°');
    const pieA = render(<QuestionVisualRenderer visual={pie} mode="answer" />);
    expect(pieA.container.textContent).toContain('180°');
    expect(pieA.container.textContent).toContain('50%');

    const singlePie = render(
      <QuestionVisualRenderer
        visual={{
          type: 'pie-chart',
          sectors: [{ label: 'Only', value: 10 }],
          alt: 'Single sector pie chart',
        }}
        mode="question"
      />,
    );
    expect(singlePie.container.querySelector('circle[data-testid="pie-sector"]')).not.toBeNull();
  });
});
