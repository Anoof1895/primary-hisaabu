import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { QuestionVisual } from '../../engine/types';
import { DecimalPlaceValueSVG } from './DecimalPlaceValueSVG';
import { PartWholeBondSVG, splitBondLabel } from './DecimalVisualsSVG';
import { FractionBarSVG } from './FractionBarSVG';
import { NumberLineSVG } from './NumberLineSVG';
import { QuestionVisualRenderer } from './QuestionVisualRenderer';

describe('FractionBarSVG', () => {
  it('renders shaded, second-shaded (hatched), and unshaded cells with top total bracket', () => {
    const visual: Extract<QuestionVisual, { type: 'fraction-bar' }> = {
      type: 'fraction-bar',
      bars: [{ denominator: 8, shaded: 3, secondShaded: 2, label: '5/8' }],
      totalBracketLabel: 'MVR 80',
      alt: 'Fraction bar showing 3/8 plus 2/8 out of MVR 80',
    };

    const { container } = render(
      <FractionBarSVG visual={visual} mode="question" />,
    );
    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('class')).toContain('max-w-[320px]');
    expect(screen.getByTestId('fraction-bar-bracket')).toHaveTextContent(
      'MVR 80',
    );
    expect(screen.getByTestId('fraction-bar-label')).toHaveTextContent('5/8');

    const shadedCells = container.querySelectorAll('[data-fill="shaded"]');
    const secondCells = container.querySelectorAll(
      '[data-fill="second-shaded"]',
    );
    const unshadedCells = container.querySelectorAll('[data-fill="unshaded"]');
    expect(shadedCells).toHaveLength(3);
    expect(secondCells).toHaveLength(2);
    expect(unshadedCells).toHaveLength(3);
  });

  it('generates unique hatch pattern IDs across multiple instances on the same page', () => {
    const visual: Extract<QuestionVisual, { type: 'fraction-bar' }> = {
      type: 'fraction-bar',
      bars: [{ denominator: 4, shaded: 1, secondShaded: 1 }],
      alt: 'Two-shade bar',
    };

    const { container } = render(
      <div>
        <FractionBarSVG visual={visual} mode="question" />
        <FractionBarSVG visual={visual} mode="question" />
      </div>,
    );

    const patterns = Array.from(container.querySelectorAll('pattern'));
    expect(patterns).toHaveLength(2);
    const id0 = patterns[0].getAttribute('id');
    const id1 = patterns[1].getAttribute('id');
    expect(id0).toBeTruthy();
    expect(id1).toBeTruthy();
    expect(id0).not.toBe(id1);
  });

  it('renders multi-whole bars when total shaded exceeds denominator', () => {
    const visual: Extract<QuestionVisual, { type: 'fraction-bar' }> = {
      type: 'fraction-bar',
      bars: [{ denominator: 3, shaded: 4, secondShaded: 1 }],
      alt: 'Multi-whole bar for 5/3',
    };

    const { container } = render(
      <FractionBarSVG visual={visual} mode="question" />,
    );
    expect(
      screen.getByTestId('fraction-bar-whole-0-0'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('fraction-bar-whole-0-1'),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-fill="shaded"]')).toHaveLength(4);
    expect(
      container.querySelectorAll('[data-fill="second-shaded"]'),
    ).toHaveLength(1);
    expect(container.querySelectorAll('[data-fill="unshaded"]')).toHaveLength(
      1,
    );
  });

  it('hides label as ? in question/interactive mode and reveals in answer mode when hideLabel is true', () => {
    const visual: Extract<QuestionVisual, { type: 'fraction-bar' }> = {
      type: 'fraction-bar',
      bars: [
        { denominator: 2, shaded: 1, label: '1/2' },
        { denominator: 6, shaded: 3, label: '3/6', hideLabel: true },
      ],
      alt: 'Equivalent fraction bars 1/2 and 3/6',
    };

    const { rerender } = render(
      <FractionBarSVG visual={visual} mode="question" />,
    );
    expect(
      screen.getAllByTestId('fraction-bar-label').map((el) => el.textContent),
    ).toEqual(['1/2', '?']);

    rerender(<FractionBarSVG visual={visual} mode="interactive" />);
    expect(
      screen.getAllByTestId('fraction-bar-label').map((el) => el.textContent),
    ).toEqual(['1/2', '?']);

    rerender(<FractionBarSVG visual={visual} mode="answer" />);
    expect(
      screen.getAllByTestId('fraction-bar-label').map((el) => el.textContent),
    ).toEqual(['1/2', '3/6']);
  });
});

describe('DecimalPlaceValueSVG', () => {
  it('renders comparison-table variant with headers, row labels, values, and decimal point column', () => {
    const visual: Extract<QuestionVisual, { type: 'decimal-place-value' }> = {
      type: 'decimal-place-value',
      variant: 'comparison-table',
      columns: ['T', 'O', '0.1', '0.01'],
      rows: [
        { label: 'A', values: [1, 4, 3, 5] },
        { label: 'B', values: [1, 4, 0, 9] },
      ],
      decimalPointAfterIndex: 1,
      alt: 'Decimal comparison table for 14.35 and 14.09',
    };

    render(<DecimalPlaceValueSVG visual={visual} mode="question" />);
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(
      screen
        .getAllByTestId('decimal-column-header')
        .map((el) => el.textContent),
    ).toEqual(['T', 'O', '0.1', '0.01']);
    expect(
      screen.getAllByTestId('decimal-row-label').map((el) => el.textContent),
    ).toEqual(['A', 'B']);
    expect(screen.getByTestId('decimal-point-column')).toBeInTheDocument();
    expect(screen.getAllByTestId('decimal-point-marker')).toHaveLength(2);
    expect(screen.getByTestId('decimal-cell-0-2')).toHaveTextContent('3');
    expect(screen.getByTestId('decimal-cell-1-3')).toHaveTextContent('9');
  });

  it('renders counters variant with exact counter circles per cell and decimal divider', () => {
    const visual: Extract<QuestionVisual, { type: 'decimal-place-value' }> = {
      type: 'decimal-place-value',
      variant: 'counters',
      columns: ['1', '0.1', '0.01'],
      rows: [{ values: [2, 3, 4] }],
      decimalPointAfterIndex: 0,
      alt: 'Place value counters showing 2.34',
    };

    const { container } = render(
      <DecimalPlaceValueSVG visual={visual} mode="question" />,
    );
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getByTestId('decimal-divider')).toBeInTheDocument();
    expect(screen.getAllByTestId('decimal-counter')).toHaveLength(2 + 3 + 4);

    const tenthsCell = screen.getByTestId('decimal-counter-cell-0-1');
    expect(
      tenthsCell.querySelectorAll('[data-testid="decimal-counter"]'),
    ).toHaveLength(3);
    expect(
      container.querySelectorAll('[data-testid="decimal-counter"] circle'),
    ).toHaveLength(9);
  });

  it('expands column widths dynamically for long headers like Hundredths and Thousandths', () => {
    const visual: Extract<QuestionVisual, { type: 'decimal-place-value' }> = {
      type: 'decimal-place-value',
      variant: 'comparison-table',
      columns: ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
      rows: [
        { values: [6, 2, 5, 3] },
        { values: [6, 2, 3, 5] },
      ],
      decimalPointAfterIndex: 0,
      alt: 'Comparison table with long place value headers',
    };

    render(<DecimalPlaceValueSVG visual={visual} mode="question" />);
    const svg = screen.getByRole('img', { name: visual.alt });
    const [, , viewW] = (svg.getAttribute('viewBox') ?? '')
      .split(' ')
      .map(Number);
    const headers = screen.getAllByTestId('decimal-column-header');
    expect(headers).toHaveLength(4);
    expect(headers[0].getAttribute('font-size')).toBe('8.5');
    // Thousandths (last column) center must sit at least 35px inside the right edge
    const lastCenterX = Number(headers[3].getAttribute('x'));
    expect(viewW - lastCenterX).toBeGreaterThanOrEqual(35);
    // Hundredths and Thousandths centers must be spaced at least 68px apart
    const thirdCenterX = Number(headers[2].getAttribute('x'));
    expect(lastCenterX - thirdCenterX).toBeGreaterThanOrEqual(68);
  });
});

describe('NumberLineSVG Wave 3 upgrades', () => {
  it('renders decimal ticks cleanly with zero floating-point drift', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: 0,
      max: 0.5,
      step: 0.1,
      alt: 'Decimal number line from 0 to 0.5 in tenths',
    };

    const { container } = render(
      <NumberLineSVG visual={visual} mode="question" />,
    );
    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('viewBox')).toBe('0 0 320 82');

    const labels = Array.from(
      container.querySelectorAll('[data-testid="tick-label"]'),
    ).map((el) => el.textContent);
    expect(labels).toEqual(['0', '0.1', '0.2', '0.3', '0.4', '0.5']);
    expect(labels.some((t) => (t ?? '').includes('00000'))).toBe(false);
  });

  it('supports tickLabels for exact/approximate numeric keys and hidden marker answer reveals', () => {
    const visual: Extract<QuestionVisual, { type: 'number-line' }> = {
      type: 'number-line',
      min: 0,
      max: 1,
      step: 1 / 3,
      tickLabels: {
        '0': '0',
        '0.3333': '1/3',
        '0.6667': '2/3',
        '1': '1',
      },
      markers: [{ value: 2 / 3, label: 'P', hidden: true }],
      alt: 'Fraction number line in thirds',
    };

    const { rerender } = render(
      <NumberLineSVG visual={visual} mode="question" />,
    );
    expect(screen.getByText('1/3')).toBeInTheDocument();
    expect(screen.getByTestId('marker-label')).toHaveTextContent('P');
    expect(screen.queryByText('2/3')).not.toBeInTheDocument();

    rerender(<NumberLineSVG visual={visual} mode="answer" />);
    expect(screen.getByTestId('marker-label')).toHaveTextContent('P = 2/3');
  });
});

describe('QuestionVisualRenderer Wave 3 wiring', () => {
  it('wires fraction-bar and decimal-place-value with print-safe height constraints', () => {
    const fb: QuestionVisual = {
      type: 'fraction-bar',
      bars: [{ denominator: 5, shaded: 2 }],
      alt: 'Renderer fraction bar',
    };
    const { container, rerender } = render(
      <QuestionVisualRenderer visual={fb} mode="question" spacing="standard" />,
    );
    expect(container.firstElementChild?.className).toContain('max-h-[145px]');
    expect(screen.getByRole('img', { name: fb.alt })).toBeInTheDocument();

    const dpv: QuestionVisual = {
      type: 'decimal-place-value',
      variant: 'comparison-table',
      columns: ['O', '0.1', '0.01'],
      rows: [{ values: [3, 1, 5] }],
      decimalPointAfterIndex: 0,
      alt: 'Renderer decimal place value',
    };
    rerender(
      <QuestionVisualRenderer visual={dpv} mode="answer" spacing="compact" />,
    );
    expect(container.firstElementChild?.className).toContain('max-h-[95px]');
    expect(screen.getByRole('img', { name: dpv.alt })).toBeInTheDocument();

    rerender(
      <QuestionVisualRenderer visual={dpv} mode="question" spacing="spacious" />,
    );
    expect(container.firstElementChild?.className).toContain('max-h-[165px]');

    // Projector/Slide fitContainer mode uses proportional full-container sizing without print caps
    rerender(
      <QuestionVisualRenderer
        visual={dpv}
        mode="question"
        spacing="spacious"
        fitContainer
      />,
    );
    expect(container.firstElementChild?.className).toContain('h-full');
    expect(container.firstElementChild?.className).toContain('[&>svg]:max-h-full');
    expect(container.firstElementChild?.className).not.toContain('max-h-[165px]');
  });
});

describe('PartWholeBondSVG long-label wrapping (MPS403 & currency bonds)', () => {
  it('splits long labels cleanly onto 2 centered lines at natural semantic boundaries', () => {
    expect(splitBondLabel('120')).toEqual(['120']);
    expect(splitBondLabel('Smaller (□)')).toEqual(['Smaller', '(□)']);
    expect(splitBondLabel('Larger (□ + 13)')).toEqual(['Larger', '(□ + 13)']);
    expect(splitBondLabel('Aisha: 3 × □')).toEqual(['Aisha:', '3 × □']);
    expect(splitBondLabel('4 × MVR 15.50')).toEqual(['4 ×', 'MVR 15.50']);
  });

  it('renders 2 centered <tspan> lines inside widened circles with scaled font size so labels never overflow', () => {
    const visual: Extract<QuestionVisual, { type: 'part-whole-bond' }> = {
      type: 'part-whole-bond',
      whole: '85',
      leftPart: 'Smaller (□)',
      rightPart: 'Larger (□ + 13)',
      missingSlot: 'none',
      alt: 'Part-whole bond with whole 85, Smaller (□), and Larger (□ + 13)',
    };

    const { container } = render(
      <PartWholeBondSVG visual={visual} mode="question" />,
    );

    const svg = screen.getByRole('img', { name: visual.alt });
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');

    // Widened circle radius >= 36 for long labels
    const circles = container.querySelectorAll('circle');
    expect(circles).toHaveLength(3);
    const radius = Number(circles[2].getAttribute('r'));
    expect(radius).toBeGreaterThanOrEqual(36);

    // Right slot renders 2 <tspan> lines cleanly
    const rightGroup = container.querySelector('g[data-slot="right"]')!;
    const tspans = rightGroup.querySelectorAll('tspan');
    expect(tspans).toHaveLength(2);
    expect(tspans[0].textContent).toBe('Larger');
    expect(tspans[1].textContent).toBe('(□ + 13)');

    // Font size scales down so longest line fits well inside the circle diameter with padding
    const textEl = rightGroup.querySelector('text')!;
    const fontSize = Number(textEl.getAttribute('font-size'));
    expect(fontSize).toBeLessThanOrEqual(10);
    const maxLineChars = Math.max(
      tspans[0].textContent!.length,
      tspans[1].textContent!.length,
    );
    const estWidth = maxLineChars * fontSize * 0.58;
    expect(estWidth).toBeLessThan(radius * 2 - 14);
  });
});
