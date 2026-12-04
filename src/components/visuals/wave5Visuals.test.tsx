import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { QuestionVisual } from '../../engine/types';
import { BarChartSVG } from './BarChartSVG';
import { CarrollDiagramSVG } from './CarrollDiagramSVG';
import { LikelihoodScaleSVG } from './LikelihoodScaleSVG';
import { LineGraphSVG } from './LineGraphSVG';
import { QuestionVisualRenderer } from './QuestionVisualRenderer';

describe('BarChartSVG', () => {
  it('renders title, rotated yLabel, optional xLabel, clean ticks, wrapped x-labels, and bars', () => {
    const visual: Extract<QuestionVisual, { type: 'bar-chart' }> = {
      type: 'bar-chart',
      title: 'Favourite Island Fruits',
      yLabel: 'Number of Students',
      xLabel: 'Fruit Type',
      yMax: 10,
      yStep: 2,
      bars: [
        { label: 'Mango', value: 6 },
        { label: 'Water Apple', value: 8 },
        { label: 'Passion Fruit', value: 4 },
        { label: 'Banana', value: 10 },
      ],
      alt: 'Bar chart of favourite island fruits',
    };

    render(<BarChartSVG visual={visual} mode="question" />);
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getByTestId('bar-chart-title')).toHaveTextContent(
      'Favourite Island Fruits',
    );
    expect(screen.getByTestId('bar-chart-ylabel')).toHaveTextContent(
      'Number of Students',
    );
    expect(screen.getByTestId('bar-chart-xlabel')).toHaveTextContent(
      'Fruit Type',
    );
    expect(
      screen.getAllByTestId('bar-chart-y-tick').map((el) => el.textContent),
    ).toEqual(['0', '2', '4', '6', '8', '10']);
    expect(screen.getAllByTestId('bar-rect')).toHaveLength(4);

    // Multi-word long label wraps onto 2 tspans
    const xLabels = screen.getAllByTestId('bar-chart-x-label');
    expect(xLabels[2].querySelectorAll('tspan')).toHaveLength(2);
  });

  it('hides bars in question and interactive modes when blankBarsInQuestion is true and reveals in answer mode', () => {
    const visual: Extract<QuestionVisual, { type: 'bar-chart' }> = {
      type: 'bar-chart',
      title: 'Books Borrowed',
      yLabel: 'Books',
      yMax: 2.5,
      yStep: 0.5,
      bars: [
        { label: 'Sun', value: 1.5 },
        { label: 'Mon', value: 2 },
        { label: 'Tue', value: 1 },
      ],
      blankBarsInQuestion: true,
      alt: 'Blank bar chart for student completion',
    };

    const { rerender } = render(
      <BarChartSVG visual={visual} mode="question" />,
    );
    expect(screen.queryAllByTestId('bar-rect')).toHaveLength(0);
    expect(
      screen.getAllByTestId('bar-chart-y-tick').map((el) => el.textContent),
    ).toEqual(['0.0', '0.5', '1.0', '1.5', '2.0', '2.5']);

    rerender(<BarChartSVG visual={visual} mode="interactive" />);
    expect(screen.queryAllByTestId('bar-rect')).toHaveLength(0);

    rerender(<BarChartSVG visual={visual} mode="answer" />);
    expect(screen.getAllByTestId('bar-rect')).toHaveLength(3);
  });

  it('maintains >= 14px vertical tick pitch for high tick counts (e.g. yMax=55, yStep=5)', () => {
    const visual: Extract<QuestionVisual, { type: 'bar-chart' }> = {
      type: 'bar-chart',
      title: 'Favourite Healthy Canteen Snacks',
      yLabel: 'Students',
      yMax: 55,
      yStep: 5,
      bars: [
        { label: 'Fruit Cup', value: 45 },
        { label: 'Roshi', value: 30 },
        { label: 'Nuts', value: 20 },
      ],
      alt: 'High tick count bar chart',
    };

    render(<BarChartSVG visual={visual} mode="answer" />);
    const tickEls = screen.getAllByTestId('bar-chart-y-tick');
    expect(tickEls).toHaveLength(12);
    const ys = tickEls.map((el) => Number(el.getAttribute('y')));
    for (let i = 1; i < ys.length; i++) {
      expect(Math.abs(ys[i - 1] - ys[i])).toBeGreaterThanOrEqual(13.99);
    }
  });
});

describe('LineGraphSVG', () => {
  it('supports non-zero yMin with scale-break zigzag, clean decimal ticks, and 12 months', () => {
    const visual: Extract<QuestionVisual, { type: 'line-graph' }> = {
      type: 'line-graph',
      title: 'Malé Average Monthly High Temperature',
      yLabel: 'Temp (°C)',
      yMin: 30.4,
      yMax: 31.8,
      yStep: 0.2,
      points: [
        { label: 'Jan', value: 30.6 },
        { label: 'Feb', value: 30.8 },
        { label: 'Mar', value: 31.2 },
        { label: 'Apr', value: 31.6 },
        { label: 'May', value: 31.4 },
        { label: 'Jun', value: 31.0 },
        { label: 'Jul', value: 30.8 },
        { label: 'Aug', value: 30.8 },
        { label: 'Sep', value: 30.6 },
        { label: 'Oct', value: 30.8 },
        { label: 'Nov', value: 30.6 },
        { label: 'Dec', value: 30.4 },
      ],
      alt: 'Line graph of monthly temperatures in Malé',
    };

    render(<LineGraphSVG visual={visual} mode="question" />);
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getByTestId('line-graph-scale-break')).toBeInTheDocument();
    expect(screen.getByTestId('line-graph-origin-zero')).toHaveTextContent('0');
    expect(
      screen.getAllByTestId('line-graph-y-tick').map((el) => el.textContent),
    ).toEqual(['30.4', '30.6', '30.8', '31.0', '31.2', '31.4', '31.6', '31.8']);
    expect(
      screen.getAllByTestId('line-graph-x-label').map((el) => el.textContent),
    ).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]);
    expect(screen.getByTestId('line-graph-polyline')).toBeInTheDocument();
    expect(screen.getAllByTestId('line-graph-point')).toHaveLength(12);
  });

  it('omits scale-break when yMin is 0 and hides points/polyline in question & interactive modes when blankPointsInQuestion is true', () => {
    const visual: Extract<QuestionVisual, { type: 'line-graph' }> = {
      type: 'line-graph',
      title: 'Plant Height',
      yLabel: 'Height (cm)',
      yMin: 0,
      yMax: 20,
      yStep: 5,
      points: [
        { label: 'Wk 1', value: 5 },
        { label: 'Wk 2', value: 10 },
        { label: 'Wk 3', value: 15 },
      ],
      blankPointsInQuestion: true,
      alt: 'Blank line graph of plant height',
    };

    const { rerender } = render(
      <LineGraphSVG visual={visual} mode="question" />,
    );
    expect(
      screen.queryByTestId('line-graph-scale-break'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('line-graph-polyline'),
    ).not.toBeInTheDocument();
    expect(screen.queryAllByTestId('line-graph-point')).toHaveLength(0);

    rerender(<LineGraphSVG visual={visual} mode="interactive" />);
    expect(screen.queryAllByTestId('line-graph-point')).toHaveLength(0);

    rerender(<LineGraphSVG visual={visual} mode="answer" />);
    expect(screen.getByTestId('line-graph-polyline')).toBeInTheDocument();
    expect(screen.getAllByTestId('line-graph-point')).toHaveLength(3);
  });
});

describe('CarrollDiagramSVG', () => {
  it('renders title, wrapped headers, and hides interior cells in question/interactive modes when hideCellsInQuestion is true', () => {
    const visual: Extract<QuestionVisual, { type: 'carroll-diagram' }> = {
      type: 'carroll-diagram',
      title: 'Sorting Whole Numbers',
      rowHeaders: ['Multiple of 3', 'Not a Multiple of 3'],
      colHeaders: ['Even Numbers', 'Not Even Numbers'],
      cells: [
        [
          ['6', '12', '18'],
          ['9', '15'],
        ],
        [
          ['4', '8', '10'],
          ['5', '7', '11'],
        ],
      ],
      hideCellsInQuestion: true,
      alt: 'Carroll diagram sorting numbers by evenness and multiples of 3',
    };

    const { rerender } = render(
      <CarrollDiagramSVG visual={visual} mode="question" />,
    );
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getByTestId('carroll-title')).toHaveTextContent(
      'Sorting Whole Numbers',
    );
    expect(
      screen
        .getByTestId('carroll-row-header-1')
        .querySelectorAll('tspan').length,
    ).toBe(2);
    expect(
      screen
        .getByTestId('carroll-col-header-1')
        .querySelectorAll('tspan').length,
    ).toBe(2);
    expect(screen.queryAllByTestId('carroll-cell-entry')).toHaveLength(0);

    rerender(<CarrollDiagramSVG visual={visual} mode="interactive" />);
    expect(screen.queryAllByTestId('carroll-cell-entry')).toHaveLength(0);

    rerender(<CarrollDiagramSVG visual={visual} mode="answer" />);
    expect(
      screen.getAllByTestId('carroll-cell-entry').length,
    ).toBeGreaterThanOrEqual(4);
    expect(screen.getByTestId('carroll-cell-0-0')).toHaveTextContent(
      '6, 12, 18',
    );
    expect(screen.getByTestId('carroll-cell-1-1')).toHaveTextContent(
      '5, 7, 11',
    );
  });
});

describe('LikelihoodScaleSVG', () => {
  it('renders 5 probability anchors, clamps positions, staggers close markers, and handles hiddenInQuestion', () => {
    const visual: Extract<QuestionVisual, { type: 'likelihood-scale' }> = {
      type: 'likelihood-scale',
      markers: [
        { position: -0.2, label: 'A' },
        { position: 0.48, label: 'B' },
        { position: 0.5, label: 'C' },
        { position: 0.52, label: 'D', hiddenInQuestion: true },
        { position: 1.3, label: 'E' },
      ],
      alt: 'Likelihood scale from Impossible to Certain with events A through E',
    };

    const { rerender } = render(
      <LikelihoodScaleSVG visual={visual} mode="question" />,
    );
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(
      screen
        .getAllByTestId('likelihood-anchor-label')
        .map((el) => el.textContent),
    ).toEqual(['Impossible', 'Unlikely', 'Even Chance', 'Likely', 'Certain']);
    expect(
      screen
        .getAllByTestId('likelihood-anchor-num')
        .map((el) => el.textContent),
    ).toEqual(['(0)', '(0.25)', '(0.5)', '(0.75)', '(1)']);

    // D is hidden in question and interactive modes
    expect(screen.getAllByTestId('likelihood-marker')).toHaveLength(4);
    const qMarkers = screen.getAllByTestId('likelihood-marker');
    expect(qMarkers[0].getAttribute('data-position')).toBe('0');
    expect(qMarkers[qMarkers.length - 1].getAttribute('data-position')).toBe(
      '1',
    );
    // B (0.48) and C (0.50) are horizontally close -> C must stagger to a higher tier
    const tiersQ = qMarkers.map((el) => Number(el.getAttribute('data-tier')));
    expect(Math.max(...tiersQ)).toBeGreaterThanOrEqual(1);

    rerender(<LikelihoodScaleSVG visual={visual} mode="interactive" />);
    expect(screen.getAllByTestId('likelihood-marker')).toHaveLength(4);

    // Answer mode reveals D and staggers B, C, D across 3 tiers (0, 1, 2)
    rerender(<LikelihoodScaleSVG visual={visual} mode="answer" />);
    const aMarkers = screen.getAllByTestId('likelihood-marker');
    expect(aMarkers).toHaveLength(5);
    const tiersA = aMarkers.map((el) => Number(el.getAttribute('data-tier')));
    expect(Math.max(...tiersA)).toBeGreaterThanOrEqual(2);
  });
});

describe('QuestionVisualRenderer Wave 5 wiring & unique IDs', () => {
  const allWave5Visuals: QuestionVisual[] = [
    {
      type: 'bar-chart',
      title: 'Tuna Catch',
      yLabel: 'Tonnes',
      yMax: 20,
      yStep: 5,
      bars: [
        { label: 'Sun', value: 10 },
        { label: 'Mon', value: 15 },
      ],
      alt: 'W5 bar chart',
    },
    {
      type: 'line-graph',
      title: 'Sea Temp',
      yLabel: '°C',
      yMin: 28,
      yMax: 30,
      yStep: 0.5,
      points: [
        { label: 'Jan', value: 28.5 },
        { label: 'Feb', value: 29.0 },
      ],
      alt: 'W5 line graph',
    },
    {
      type: 'carroll-diagram',
      title: 'Shapes',
      rowHeaders: ['4 Sides', 'Not 4 Sides'],
      colHeaders: ['Right Angle', 'No Right Angle'],
      cells: [
        [['Square'], ['Rhombus']],
        [['Right Triangle'], ['Equilateral']],
      ],
      alt: 'W5 carroll diagram',
    },
    {
      type: 'likelihood-scale',
      markers: [
        { position: 0.25, label: 'A' },
        { position: 0.75, label: 'B' },
      ],
      alt: 'W5 likelihood scale',
    },
  ];

  it('wires all 4 Wave 5 visuals through QuestionVisualRenderer preserving Compact, Standard, and Spacious bounds', () => {
    const spacingToClass = [
      ['compact', 'max-h-[110px]'],
      ['standard', 'max-h-[145px]'],
      ['spacious', 'max-h-[165px]'],
    ] as const;

    for (const visual of allWave5Visuals) {
      for (const [spacing, expectedClass] of spacingToClass) {
        const { container, unmount } = render(
          <QuestionVisualRenderer
            visual={visual}
            mode="question"
            spacing={spacing}
          />,
        );
        expect(container.firstElementChild?.className).toContain(expectedClass);
        expect(container.firstElementChild?.className).toContain('max-w-full');
        expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
        unmount();
      }
    }
  });

  it('produces zero duplicate SVG IDs when multiple instances are rendered on the same sheet', () => {
    const { container } = render(
      <div>
        {allWave5Visuals.map((v, i) => (
          <div key={`sheet-${i}`}>
            <QuestionVisualRenderer visual={v} mode="question" />
            <QuestionVisualRenderer visual={v} mode="answer" />
          </div>
        ))}
      </div>,
    );

    const ids = Array.from(container.querySelectorAll('svg [id]'))
      .map((el) => el.getAttribute('id'))
      .filter((id): id is string => Boolean(id));
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
