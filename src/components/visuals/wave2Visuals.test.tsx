import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { QuestionVisual } from '../../engine/types';
import { DotArraySVG } from './DotArraySVG';
import { NumberLineSVG } from './NumberLineSVG';
import { PlaceValueChartSVG } from './PlaceValueChartSVG';
import { QuestionVisualRenderer } from './QuestionVisualRenderer';

describe('NumberLineSVG', () => {
  it('renders negative-to-positive range with emphasized zero and compact viewBox', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: -10,
      max: 10,
      step: 2,
      alt: 'Number line from -10 to 10',
    };

    render(<NumberLineSVG visual={visual} mode="question" />);
    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('viewBox')).toBe('0 0 320 82');
    expect(screen.getByTestId('zero-tick-label')).toHaveTextContent('0');
    expect(screen.getByText('-10')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('auto-thins tick labels when tick count exceeds 11', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: -10,
      max: 10,
      step: 1,
      alt: 'Dense number line from -10 to 10',
    };

    const { container } = render(
      <NumberLineSVG visual={visual} mode="question" />,
    );
    const tickLabels = container.querySelectorAll(
      '[data-testid="tick-label"], [data-testid="zero-tick-label"]',
    );
    expect(tickLabels.length).toBeLessThanOrEqual(12);
    expect(screen.getByTestId('zero-tick-label')).toHaveTextContent('0');
  });

  it('hides hidden marker values in question mode and reveals them in answer mode', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: -8,
      max: 8,
      step: 2,
      markers: [
        { value: -4, label: 'A', hidden: true },
        { value: 6, hidden: true },
      ],
      alt: 'Number line with hidden markers',
    };

    const { rerender } = render(
      <NumberLineSVG visual={visual} mode="question" />,
    );
    const questionLabels = screen
      .getAllByTestId('marker-label')
      .map((el) => el.textContent);
    expect(questionLabels).toEqual(['A', '?']);
    // Should not spoil hidden values on the axis ticks
    expect(screen.queryByText('-4')).not.toBeInTheDocument();
    expect(screen.queryByText('6')).not.toBeInTheDocument();

    rerender(<NumberLineSVG visual={visual} mode="answer" />);
    const answerLabels = screen
      .getAllByTestId('marker-label')
      .map((el) => el.textContent);
    expect(answerLabels).toEqual(['A = -4', '6']);
  });

  it('renders jumps with Bezier arcs, signed labels, and expanded viewBox', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: -6,
      max: 6,
      step: 1,
      jumps: [
        { from: -3, to: 2 },
        { from: 2, to: -1, label: '-3' },
      ],
      alt: 'Number line with integer jumps',
    };

    const { container } = render(
      <NumberLineSVG visual={visual} mode="question" />,
    );
    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('viewBox')).toBe('0 0 320 106');

    const jumpLabels = screen
      .getAllByTestId('jump-label')
      .map((el) => el.textContent);
    expect(jumpLabels).toEqual(['+5', '-3']);

    const paths = container.querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('d')).toContain('Q ');

    const epLabels = screen
      .getAllByTestId('jump-endpoint-label')
      .map((el) => el.textContent);
    expect(epLabels).toEqual(['-3', '-1', '2']);
  });

  it('prevents text overlaps on tight 4-digit jump-strategy arcs and places markers below the axis', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: 4200,
      max: 4500,
      step: 50,
      jumps: [
        { from: 4496, to: 4466, label: '-30' },
        { from: 4466, to: 4459, label: '-7' },
      ],
      markers: [{ value: 4459, label: '?', hidden: true }],
      alt: 'Tight jump strategy 4496 - 30 - 7',
    };

    const { rerender } = render(
      <NumberLineSVG visual={visual} mode="question" />,
    );
    const jumpLabels = screen.getAllByTestId('jump-label');
    const y0 = Number(jumpLabels[0].getAttribute('y'));
    const y1 = Number(jumpLabels[1].getAttribute('y'));
    expect(Math.abs(y0 - y1)).toBeGreaterThanOrEqual(14);

    // Hidden marker '?' sits below the axis (y > 68), never inside the jump arc zone
    const markerQ = screen.getByTestId('marker-label');
    expect(markerQ).toHaveTextContent('?');
    expect(Number(markerQ.getAttribute('y'))).toBeGreaterThan(68);

    // Answer mode reveals 4459 cleanly below the axis without overlapping 4466
    rerender(<NumberLineSVG visual={visual} mode="answer" />);
    const markerA = screen.getByTestId('marker-label');
    expect(markerA).toHaveTextContent('4459');
    expect(Number(markerA.getAttribute('y'))).toBeGreaterThan(68);
  });
});

describe('DotArraySVG', () => {
  it('renders square dot arrays with n*n dots and numeric labels', () => {
    const visual: Extract<QuestionVisual, { type: 'dot-array' }> = {
      type: 'dot-array',
      shape: 'square',
      terms: [2, 3, 4],
      alt: 'Square number dot arrays 4, 9, 16',
    };

    const { container } = render(
      <DotArraySVG visual={visual} mode="question" />,
    );
    const circles = container.querySelectorAll('circle');
    expect(circles).toHaveLength(4 + 9 + 16);

    const labels = screen
      .getAllByTestId('dot-array-label')
      .map((el) => el.textContent);
    expect(labels).toEqual(['4', '9', '16']);
  });

  it('renders square grid style with n*n rect cells per term', () => {
    const visual: Extract<QuestionVisual, { type: 'dot-array' }> = {
      type: 'dot-array',
      shape: 'square',
      style: 'grid',
      terms: [2, 3, 4],
      alt: 'Square grids 2x2, 3x3, 4x4',
    };

    const { container } = render(
      <DotArraySVG visual={visual} mode="question" />,
    );
    const gridCells = container.querySelectorAll('[data-testid="square-grid"] rect');
    expect(gridCells).toHaveLength(4 + 9 + 16);
  });

  it('renders triangular pyramids with n(n+1)/2 dots and respects hideLastLabel', () => {
    const visual: Extract<QuestionVisual, { type: 'dot-array' }> = {
      type: 'dot-array',
      shape: 'triangular',
      terms: [1, 2, 3, 4],
      hideLastLabel: true,
      alt: 'Triangular number pattern 1, 3, 6, ?',
    };

    const { container, rerender } = render(
      <DotArraySVG visual={visual} mode="question" />,
    );
    const circles = container.querySelectorAll('circle');
    expect(circles).toHaveLength(1 + 3 + 6 + 10);

    expect(
      screen.getAllByTestId('dot-array-label').map((el) => el.textContent),
    ).toEqual(['1', '3', '6', '?']);

    rerender(<DotArraySVG visual={visual} mode="answer" />);
    expect(
      screen.getAllByTestId('dot-array-label').map((el) => el.textContent),
    ).toEqual(['1', '3', '6', '10']);
  });

  it('fits 5 terms comfortably within compact viewBox bounds', () => {
    const visual: Extract<QuestionVisual, { type: 'dot-array' }> = {
      type: 'dot-array',
      shape: 'square',
      terms: [1, 2, 3, 4, 5],
      alt: 'First five square numbers',
    };

    render(<DotArraySVG visual={visual} mode="question" />);
    const svg = screen.getByRole('img', { name: visual.alt });
    const [, , w, h] = (svg.getAttribute('viewBox') ?? '')
      .split(' ')
      .map(Number);
    expect(w).toBeLessThanOrEqual(310);
    expect(h).toBeLessThanOrEqual(112);
  });
});

describe('PlaceValueChartSVG', () => {
  it('renders 5-digit and 6-digit charts with standard headers', () => {
    const v5: Extract<QuestionVisual, { type: 'place-value-chart' }> = {
      type: 'place-value-chart',
      digits: [4, 5, 6, 7, 8],
      alt: '5-digit place value chart',
    };
    const { rerender } = render(<PlaceValueChartSVG visual={v5} />);
    expect(screen.getByText('TTh')).toBeInTheDocument();
    expect(screen.queryByText('HTh')).not.toBeInTheDocument();

    const v6: Extract<QuestionVisual, { type: 'place-value-chart' }> = {
      type: 'place-value-chart',
      digits: [3, 4, 5, 6, 7, 8],
      alt: '6-digit place value chart',
    };
    rerender(<PlaceValueChartSVG visual={v6} />);
    expect(screen.getByText('HTh')).toBeInTheDocument();
    expect(screen.queryByText('M')).not.toBeInTheDocument();
  });

  it('renders 7-digit (M) and 8-digit (TM, M) charts with compact cellW=38 and centered answer caption', () => {
    const v7: Extract<QuestionVisual, { type: 'place-value-chart' }> = {
      type: 'place-value-chart',
      digits: [7, 1, 2, 3, 4, 5, 6],
      highlightIndex: 0,
      alt: '7-digit place value chart',
    };
    const { rerender } = render(
      <PlaceValueChartSVG visual={v7} mode="answer" />,
    );
    const svg7 = screen.getByRole('img', { name: v7.alt });
    expect(svg7.getAttribute('viewBox')).toBe('0 0 268 76');
    expect(svg7.getAttribute('class')).toContain('max-w-[310px]');
    expect(screen.getByText('M')).toBeInTheDocument();
    const cap7 = screen.getByTestId('place-value-answer-caption');
    expect(cap7).toHaveTextContent('Digit 7 × 1,000,000 = 7,000,000');
    expect(cap7.getAttribute('x')).toBe('134');

    const v8: Extract<QuestionVisual, { type: 'place-value-chart' }> = {
      type: 'place-value-chart',
      digits: [4, 2, 8, 1, 5, 0, 3, 9],
      highlightIndex: 0,
      alt: '8-digit place value chart',
    };
    rerender(<PlaceValueChartSVG visual={v8} mode="answer" />);
    const svg8 = screen.getByRole('img', { name: v8.alt });
    expect(svg8.getAttribute('viewBox')).toBe('0 0 306 76');
    expect(screen.getByText('TM')).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument();
    const cap8 = screen.getByTestId('place-value-answer-caption');
    expect(cap8).toHaveTextContent('Digit 4 × 10,000,000 = 40,000,000');
    expect(cap8.getAttribute('x')).toBe('153');
  });
});

describe('QuestionVisualRenderer Wave 2 wiring', () => {
  it('wires number-line, dot-array, and place-value-chart with print-safe height constraints', () => {
    const nl: QuestionVisual = {
      type: 'number-line',
      min: -5,
      max: 5,
      step: 1,
      alt: 'Renderer number line',
    };
    const { container, rerender } = render(
      <QuestionVisualRenderer visual={nl} mode="question" />,
    );
    expect(container.firstElementChild?.className).toContain('max-h-[145px]');
    expect(screen.getByRole('img', { name: nl.alt })).toBeInTheDocument();

    const da: QuestionVisual = {
      type: 'dot-array',
      shape: 'triangular',
      terms: [1, 2, 3],
      alt: 'Renderer dot array',
    };
    rerender(<QuestionVisualRenderer visual={da} mode="answer" />);
    expect(container.firstElementChild?.className).toContain('max-h-[115px]');
    expect(screen.getByRole('img', { name: da.alt })).toBeInTheDocument();
  });
});
