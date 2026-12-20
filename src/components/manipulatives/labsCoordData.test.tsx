import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SLIDE_THEMES } from '../../engine/lessonDeck';
import { CartesianLab } from './CartesianLab';
import { CarrollDiagramLab } from './CarrollDiagramLab';

describe('CartesianLab', () => {
  it('plots auto-labeled points A, B, C on click and removes when clicked again', () => {
    render(<CartesianLab theme={SLIDE_THEMES['maldives-editorial']} />);

    fireEvent.click(screen.getByTestId('grid-pt-2-3'));
    fireEvent.click(screen.getByTestId('grid-pt-5-3'));
    fireEvent.click(screen.getByTestId('grid-pt-5-6'));

    expect(screen.getByText('A (2, 3)')).toBeInTheDocument();
    expect(screen.getByText('B (5, 3)')).toBeInTheDocument();
    expect(screen.getByText('C (5, 6)')).toBeInTheDocument();

    // Clicking an already-plotted intersection removes it
    fireEvent.click(screen.getByTestId('grid-pt-5-3'));
    expect(screen.queryByText('(5, 3)')).not.toBeInTheDocument();
    expect(screen.getByText('A (2, 3)')).toBeInTheDocument();
    expect(screen.getByText('B (5, 6)')).toBeInTheDocument();
  });

  it('draws a closed polygon when Connect Shape is toggled on with >= 3 points', () => {
    render(<CartesianLab theme={SLIDE_THEMES['warm-studio']} />);

    fireEvent.click(screen.getByTestId('grid-pt-1-1'));
    fireEvent.click(screen.getByTestId('grid-pt-4-1'));
    fireEvent.click(screen.getByTestId('grid-pt-4-4'));

    expect(screen.queryByTestId('cartesian-polygon')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Connect Shape' }));
    expect(screen.getByTestId('cartesian-polygon')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Connect Shape' }));
    expect(screen.queryByTestId('cartesian-polygon')).not.toBeInTheDocument();
  });

  it('toggles (x, y) coordinate visibility on the plane and in the list', () => {
    render(<CartesianLab theme={SLIDE_THEMES['chalkboard-botanical']} />);

    fireEvent.click(screen.getByTestId('grid-pt-3-4'));
    expect(screen.getByText('A (3, 4)')).toBeInTheDocument();
    expect(screen.getAllByText(/\(3, 4\)/)).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Hide Coordinates' }));
    expect(screen.queryAllByText(/\(3, 4\)/)).toHaveLength(0);
    expect(screen.getAllByText('A')).toHaveLength(2);
    expect(screen.getByText(/\(\?, \?\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show Coordinates' }));
    expect(screen.getAllByText(/\(3, 4\)/)).toHaveLength(2);
  });

  it('toggles between 0..8 and 0..10 grids', () => {
    render(<CartesianLab theme={SLIDE_THEMES['maldives-editorial']} />);

    expect(screen.getByTestId('grid-pt-8-8')).toBeInTheDocument();
    expect(screen.queryByTestId('grid-pt-10-10')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '0..10' }));
    expect(screen.getByTestId('grid-pt-10-10')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('grid-pt-9-9'));
    expect(screen.getByText('A (9, 9)')).toBeInTheDocument();

    // Switching back to 0..8 removes points outside 0..8
    fireEvent.click(screen.getByRole('button', { name: '0..8' }));
    expect(screen.queryByTestId('grid-pt-10-10')).not.toBeInTheDocument();
    expect(screen.queryByText('A (9, 9)')).not.toBeInTheDocument();
  });

  it('supports Rectangle, Right Triangle, and Find 4th Vertex presets plus Undo and Clear', () => {
    render(<CartesianLab theme={SLIDE_THEMES['maldives-editorial']} />);

    fireEvent.click(screen.getByRole('button', { name: 'Rectangle' }));
    expect(screen.getByTestId('cartesian-polygon')).toBeInTheDocument();
    expect(screen.getByText('A (1, 2)')).toBeInTheDocument();
    expect(screen.getByText('D (1, 5)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Right Triangle' }));
    expect(screen.getByText('A (1, 1)')).toBeInTheDocument();
    expect(screen.getByText('C (1, 5)')).toBeInTheDocument();
    expect(screen.queryByText('D (1, 5)')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Find 4th Vertex' }));
    expect(screen.getByTestId('fourth-vertex-hint')).toHaveTextContent(/missing 4th vertex/i);

    // Plot the missing 4th vertex (2, 6)
    fireEvent.click(screen.getByTestId('grid-pt-2-6'));
    expect(screen.getByTestId('fourth-vertex-hint')).toHaveTextContent(/complete/i);

    // Undo removes (2, 6)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByText('D (2, 6)')).not.toBeInTheDocument();

    // Clear removes all points
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByTestId('cartesian-polygon')).not.toBeInTheDocument();
    expect(screen.getByText(/Click any grid intersection/i)).toBeInTheDocument();
  });

  it('auto-selects 4 Quadrants (G6) for NAA606, reacts to outcomeCode changes, and allows manual toggling', () => {
    const { rerender } = render(
      <CartesianLab theme={SLIDE_THEMES['midnight-keynote']} outcomeCode="NAA606" />,
    );

    expect(screen.getByTestId('cartesian-lab')).toHaveAttribute('data-plane-mode', '4q');
    expect(screen.getByRole('button', { name: '4 Quadrants (G6)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('grid-pt--5--5')).toBeInTheDocument();
    expect(screen.getByTestId('grid-pt-5-5')).toBeInTheDocument();
    expect(screen.getByTestId('cartesian-quadrant-labels')).toHaveTextContent('Quadrant I');
    expect(screen.getByTestId('cartesian-quadrant-labels')).toHaveTextContent('Quadrant III');

    // Manual toggle back to First Quadrant (G5)
    fireEvent.click(screen.getByRole('button', { name: 'First Quadrant (G5)' }));
    expect(screen.getByTestId('cartesian-lab')).toHaveAttribute('data-plane-mode', 'q1');
    expect(screen.queryByTestId('grid-pt--5--5')).not.toBeInTheDocument();

    // Changing outcomeCode prop from MGP532 to NAA606 switches cleanly back to 4Q
    rerender(<CartesianLab theme={SLIDE_THEMES['midnight-keynote']} outcomeCode="MGP532" />);
    expect(screen.getByTestId('cartesian-lab')).toHaveAttribute('data-plane-mode', 'q1');

    rerender(<CartesianLab theme={SLIDE_THEMES['midnight-keynote']} outcomeCode="NAA606" />);
    expect(screen.getByTestId('cartesian-lab')).toHaveAttribute('data-plane-mode', '4q');
  });

  it('plots across all 4 quadrants, connects polygons, hides coordinates, and loads Grade 6 presets', () => {
    render(<CartesianLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="NAA606" />);

    fireEvent.click(screen.getByTestId('grid-pt--3-2'));
    fireEvent.click(screen.getByTestId('grid-pt-3-2'));
    fireEvent.click(screen.getByTestId('grid-pt-0--4'));

    expect(screen.getByText('A (-3, 2)')).toBeInTheDocument();
    expect(screen.getByText('B (3, 2)')).toBeInTheDocument();
    expect(screen.getByText('C (0, -4)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Connect Shape' }));
    expect(screen.getByTestId('cartesian-polygon')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide Coordinates' }));
    expect(screen.queryByText('A (-3, 2)')).not.toBeInTheDocument();
    expect(screen.getAllByText(/\(\?, \?\)/)).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Show Coordinates' }));
    expect(screen.getByText('A (-3, 2)')).toBeInTheDocument();

    // Grade 6 presets
    fireEvent.click(screen.getByRole('button', { name: '4-Quadrant Rectangle' }));
    expect(screen.getByTestId('cartesian-polygon')).toBeInTheDocument();
    expect(screen.getByText('A (-3, 2)')).toBeInTheDocument();
    expect(screen.getByText('C (3, -2)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reflection Across y-Axis' }));
    expect(screen.getByText('A (-3, 1)')).toBeInTheDocument();
    expect(screen.getByText('D (3, 1)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '4-Quadrant Diamond' }));
    expect(screen.getByText('A (0, 4)')).toBeInTheDocument();
    expect(screen.getByText('C (0, -4)')).toBeInTheDocument();
  });

  it('keeps x and y axis labels strictly inside the 460x460 SVG viewBox in both Q1 and 4Q modes', () => {
    render(<CartesianLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="NAA606" />);

    const assertAxisLabelsInViewBox = () => {
      const yLabel = screen.getByText('y');
      const xLabel = screen.getByText('x');
      const yPos = Number(yLabel.getAttribute('y'));
      const yFont = Number(yLabel.getAttribute('font-size'));
      const xPos = Number(xLabel.getAttribute('x'));
      const xFont = Number(xLabel.getAttribute('font-size'));

      expect(yPos).toBeGreaterThanOrEqual(yFont);
      expect(yPos).toBeLessThan(460);
      expect(xPos + xFont).toBeLessThanOrEqual(460);
    };

    // 4-Quadrant mode
    assertAxisLabelsInViewBox();

    // First Quadrant mode
    fireEvent.click(screen.getByRole('button', { name: 'First Quadrant (G5)' }));
    assertAxisLabelsInViewBox();
  });

  it('uses roving tabIndex on grid intersections and provides accessible remove button size', () => {
    render(<CartesianLab theme={SLIDE_THEMES['maldives-editorial']} />);

    const gridButtons = screen.getAllByRole('button', { name: /Grid point \(/ });
    const tabbable = gridButtons.filter((el) => el.getAttribute('tabindex') === '0');
    expect(tabbable).toHaveLength(1);
    expect(tabbable[0]).toHaveAttribute('data-testid', 'grid-pt-0-0');

    fireEvent.keyDown(tabbable[0], { key: 'ArrowRight' });
    expect(screen.getByTestId('grid-pt-1-0')).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('grid-pt-0-0')).toHaveAttribute('tabindex', '-1');

    fireEvent.click(screen.getByTestId('grid-pt-1-0'));
    const removeBtn = screen.getByRole('button', { name: 'Remove point A' });
    expect(removeBtn.className).toContain('min-h-[32px]');
    expect(removeBtn.className).toContain('min-w-[32px]');
  });
});

describe('CarrollDiagramLab', () => {
  it('switches across all 4 classroom presets with expected labels and items', () => {
    render(<CarrollDiagramLab theme={SLIDE_THEMES['maldives-editorial']} />);

    // Preset 1 (default): Even / Not Even x Multiple of 5 / Not Multiple of 5
    expect(screen.getByText('Even')).toBeInTheDocument();
    expect(screen.getByText('Not Even')).toBeInTheDocument();
    expect(screen.getByText('Multiple of 5')).toBeInTheDocument();
    expect(screen.getByText('Not Multiple of 5')).toBeInTheDocument();

    // Preset 2: Prime / Not Prime x Greater than 15 / 15 or less
    fireEvent.click(screen.getByRole('button', { name: 'Prime × > 15' }));
    expect(screen.getByText('Prime')).toBeInTheDocument();
    expect(screen.getByText('Not Prime')).toBeInTheDocument();
    expect(screen.getByText('Greater than 15')).toBeInTheDocument();
    expect(screen.getByText('15 or less')).toBeInTheDocument();

    // Preset 3: Square Number / Not Square x Even / Odd
    fireEvent.click(screen.getByRole('button', { name: 'Square × Even' }));
    expect(screen.getByText('Square Number')).toBeInTheDocument();
    expect(screen.getByText('Not Square')).toBeInTheDocument();
    expect(screen.getByText('Odd')).toBeInTheDocument();

    // Preset 4: 2D Quadrilaterals
    fireEvent.click(screen.getByRole('button', { name: '2D Quadrilaterals' }));
    expect(screen.getByText('Has Right Angles')).toBeInTheDocument();
    expect(screen.getByText('No Right Angles')).toBeInTheDocument();
    expect(screen.getByText('Has Parallel Sides')).toBeInTheDocument();
    expect(screen.getByText('No Parallel Sides')).toBeInTheDocument();
    expect(screen.getByText('Right-Angled Kite')).toBeInTheDocument();
    expect(screen.getByText('Arrowhead Dart')).toBeInTheDocument();
  });

  it('selects a chip, places it in a quadrant, returns it on click, checks answers, reveals solution, and resets', () => {
    render(<CarrollDiagramLab theme={SLIDE_THEMES['chalkboard-botanical']} />);

    // Select chip "10" (Even & Multiple of 5 -> row0-col0) and place it correctly
    fireEvent.click(screen.getByTestId('carroll-chip-n-10'));
    fireEvent.click(screen.getByTestId('carroll-cell-row0-col0'));

    const cell00 = screen.getByTestId('carroll-cell-row0-col0');
    expect(within(cell00).getByText('10')).toBeInTheDocument();

    // Select chip "15" (Not Even & Multiple of 5 -> row0-col1) and place it WRONGLY in row0-col0
    fireEvent.click(screen.getByTestId('carroll-chip-n-15'));
    fireEvent.click(screen.getByTestId('carroll-cell-row0-col0'));
    expect(within(cell00).getByText('15')).toBeInTheDocument();

    // Check Answers shows ✓, ✗, and score summary
    fireEvent.click(screen.getByRole('button', { name: 'Check Answers' }));
    expect(within(screen.getByTestId('carroll-placed-n-10')).getByText('✓')).toBeInTheDocument();
    expect(within(screen.getByTestId('carroll-placed-n-15')).getByText('✗')).toBeInTheDocument();
    expect(screen.getByTestId('carroll-score')).toHaveTextContent('1 / 8 correct');

    // Click placed chip "15" to return it to tray
    fireEvent.click(screen.getByTestId('carroll-placed-n-15'));
    expect(within(screen.getByTestId('carroll-tray')).getByText('15')).toBeInTheDocument();

    // Reveal Solution places all 8 chips correctly
    fireEvent.click(screen.getByRole('button', { name: 'Reveal Solution' }));
    expect(screen.getByTestId('carroll-score')).toHaveTextContent('8 / 8 correct');
    expect(screen.getAllByText('✓')).toHaveLength(8);
    expect(screen.queryByText('✗')).not.toBeInTheDocument();

    // Reset returns all chips to the unsorted tray
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.queryByTestId('carroll-score')).not.toBeInTheDocument();
    expect(screen.getByText(/Unsorted Chips \(8 left\)/i)).toBeInTheDocument();

    // Quadrants use role="group" (no invalid nested interactive button inside role="button")
    expect(screen.getByTestId('carroll-cell-row0-col0')).toHaveAttribute('role', 'group');
  });
});
