import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { QuestionVisual } from '../../engine/types';
import { CartesianQ1SVG } from './CartesianQ1SVG';
import { CompassGridSVG } from './CompassGridSVG';
import { CompositeGridSVG } from './CompositeGridSVG';
import { IsometricCubesSVG } from './IsometricCubesSVG';
import { QuestionVisualRenderer } from './QuestionVisualRenderer';
import { ShapeGeometrySVG } from './ShapeGeometrySVG';
import { TimelineSVG } from './TimelineSVG';

describe('CompositeGridSVG', () => {
  it('renders unit-grid with shaded cells, half-cells, and unitLabel', () => {
    const visual: Extract<QuestionVisual, { type: 'composite-grid' }> = {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: 5,
      gridRows: 4,
      shadedCells: [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
      halfCells: [
        [2, 0, 'tl'],
        [1, 1, 'br'],
      ],
      unitLabel: '1 square = 1 cm²',
      alt: 'Unit grid with 3 shaded squares and 2 half squares',
    };

    render(<CompositeGridSVG visual={visual} mode="question" />);
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getAllByTestId('shaded-cell')).toHaveLength(3);
    expect(screen.getAllByTestId('half-cell')).toHaveLength(2);
    expect(screen.getByTestId('unit-label')).toHaveTextContent(
      '1 square = 1 cm²',
    );
  });

  it('renders dimensioned rectangle with length and width labels', () => {
    const visual: Extract<QuestionVisual, { type: 'composite-grid' }> = {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'rectangle',
      dimensions: { length: '12 cm', width: '5 cm' },
      alt: 'Rectangle 12 cm by 5 cm',
    };

    render(<CompositeGridSVG visual={visual} mode="question" />);
    expect(screen.getByTestId('dimensioned-rectangle')).toBeInTheDocument();
    const labels = screen
      .getAllByTestId('dimension-label')
      .map((el) => el.textContent);
    expect(labels).toEqual(['12 cm', '5 cm']);
  });

  it('renders dimensioned l-shape with missing ? dimension and splitLine only in answer mode', () => {
    const visual: Extract<QuestionVisual, { type: 'composite-grid' }> = {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'l-shape',
      dimensions: {
        left: '8 cm',
        bottom: '10 cm',
        topLeft: '4 cm',
        innerVert: '5 cm',
        innerHoriz: '?',
        right: '3 cm',
      },
      splitLine: true,
      alt: 'L-shape with missing inner horizontal side',
    };

    const { rerender } = render(
      <CompositeGridSVG visual={visual} mode="question" />,
    );
    expect(screen.getByTestId('dimensioned-l-shape')).toBeInTheDocument();
    expect(screen.queryByTestId('l-shape-split-line')).not.toBeInTheDocument();
    expect(screen.getByText('?').getAttribute('data-missing')).toBe('true');

    rerender(<CompositeGridSVG visual={visual} mode="answer" />);
    expect(screen.getByTestId('l-shape-split-line')).toBeInTheDocument();
  });

  it('renders dimensioned right triangle polygon with right-angle mark when base & height used', () => {
    const visual: Extract<QuestionVisual, { type: 'composite-grid' }> = {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: { base: '8 cm', height: '6 cm', hypotenuse: '10 cm' },
      alt: 'Right triangle with base 8 cm and height 6 cm',
    };

    render(<CompositeGridSVG visual={visual} mode="question" />);
    expect(screen.getByTestId('dimensioned-polygon')).toBeInTheDocument();
    expect(screen.getByTestId('polygon-right-angle')).toBeInTheDocument();
    expect(
      screen.getAllByTestId('dimension-label').map((e) => e.textContent),
    ).toEqual(['8 cm', '10 cm', '6 cm']);
  });

  it('renders dimensioned pentagon and hexagon polygons', () => {
    const pentagon: Extract<QuestionVisual, { type: 'composite-grid' }> = {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: { s1: '5 cm', s2: '5 cm', s3: '5 cm', s4: '5 cm', s5: '5 cm' },
      alt: 'Regular pentagon',
    };
    const { rerender } = render(
      <CompositeGridSVG visual={pentagon} mode="question" />,
    );
    expect(screen.getAllByTestId('dimension-label')).toHaveLength(5);

    const hexagon: Extract<QuestionVisual, { type: 'composite-grid' }> = {
      type: 'composite-grid',
      variant: 'dimensioned',
      shape: 'polygon',
      dimensions: {
        s1: '4 m',
        s2: '4 m',
        s3: '4 m',
        s4: '4 m',
        s5: '4 m',
        s6: '4 m',
      },
      alt: 'Regular hexagon',
    };
    rerender(<CompositeGridSVG visual={hexagon} mode="question" />);
    expect(screen.getAllByTestId('dimension-label')).toHaveLength(6);
  });
});

describe('TimelineSVG', () => {
  it('masks hiddenInQuestion points and jumps as ? in question/interactive mode and reveals in answer mode', () => {
    const visual: Extract<QuestionVisual, { type: 'timeline' }> = {
      type: 'timeline',
      points: [
        { label: '08:15' },
        { label: '09:00' },
        { label: '09:35', hiddenInQuestion: true },
      ],
      jumps: [
        { fromIndex: 0, toIndex: 1, label: '+45 min' },
        { fromIndex: 1, toIndex: 2, label: '+35 min', hiddenInQuestion: true },
      ],
      alt: 'Ferry departure timeline from 08:15 to 09:35',
    };

    const { rerender } = render(
      <TimelineSVG visual={visual} mode="question" />,
    );
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(
      screen.getAllByTestId('timeline-point-label').map((e) => e.textContent),
    ).toEqual(['08:15', '09:00', '?']);
    expect(
      screen.getAllByTestId('timeline-jump-label').map((e) => e.textContent),
    ).toEqual(['+45 min', '?']);

    rerender(<TimelineSVG visual={visual} mode="interactive" />);
    expect(
      screen.getAllByTestId('timeline-point-label').map((e) => e.textContent),
    ).toEqual(['08:15', '09:00', '?']);

    rerender(<TimelineSVG visual={visual} mode="answer" />);
    expect(
      screen.getAllByTestId('timeline-point-label').map((e) => e.textContent),
    ).toEqual(['08:15', '09:00', '09:35']);
    expect(
      screen.getAllByTestId('timeline-jump-label').map((e) => e.textContent),
    ).toEqual(['+45 min', '+35 min']);
  });
});

describe('ShapeGeometrySVG', () => {
  const expectedSymmetryCounts: Array<
    [Extract<QuestionVisual, { type: 'shape-geometry' }>['shape'], number]
  > = [
    ['square', 4],
    ['rectangle', 2],
    ['parallelogram', 0],
    ['rhombus', 2],
    ['trapezium', 1],
    ['kite', 1],
    ['equilateral-triangle', 3],
    ['isosceles-triangle', 1],
    ['scalene-triangle', 0],
    ['right-triangle', 0],
  ];

  it.each(expectedSymmetryCounts)(
    'renders exact symmetry line count in answer mode for %s (%i lines)',
    (shape, expectedCount) => {
      const visual: Extract<QuestionVisual, { type: 'shape-geometry' }> = {
        type: 'shape-geometry',
        shape,
        showSymmetryLinesInAnswer: true,
        alt: `Geometry diagram of ${shape}`,
      };

      const { rerender } = render(
        <ShapeGeometrySVG visual={visual} mode="question" />,
      );
      expect(screen.queryAllByTestId('symmetry-line')).toHaveLength(0);

      rerender(<ShapeGeometrySVG visual={visual} mode="answer" />);
      expect(screen.queryAllByTestId('symmetry-line')).toHaveLength(
        expectedCount,
      );
    },
  );

  it('renders right angles, equal ticks, parallel arrows, angleLabels masking, sideLabels, and rotational callout', () => {
    const visual: Extract<QuestionVisual, { type: 'shape-geometry' }> = {
      type: 'shape-geometry',
      shape: 'rectangle',
      showRightAngles: true,
      showEqualTicks: true,
      showParallelArrows: true,
      rotationalOrderInAnswer: 2,
      angleLabels: [
        { label: '90°' },
        { label: '90°' },
        { label: '90°', hiddenInQuestion: true },
        { label: '90°' },
      ],
      sideLabels: ['8 cm', '5 cm', '8 cm', '5 cm'],
      alt: 'Rectangle with properties and angles',
    };

    const { rerender } = render(
      <ShapeGeometrySVG visual={visual} mode="question" />,
    );
    expect(screen.getAllByTestId('right-angle-mark')).toHaveLength(4);
    expect(screen.getAllByTestId('equal-tick')).toHaveLength(4);
    expect(screen.getAllByTestId('parallel-arrow')).toHaveLength(4);
    expect(screen.getAllByTestId('side-label')).toHaveLength(4);
    expect(
      screen.getAllByTestId('angle-label').map((e) => e.textContent),
    ).toEqual(['90°', '90°', '?', '90°']);
    expect(
      screen.queryByTestId('rotational-symmetry-callout'),
    ).not.toBeInTheDocument();

    rerender(<ShapeGeometrySVG visual={visual} mode="answer" />);
    expect(
      screen.getAllByTestId('angle-label').map((e) => e.textContent),
    ).toEqual(['90°', '90°', '90°', '90°']);
    expect(screen.getByTestId('rotational-symmetry-callout')).toHaveTextContent(
      'Rotational symmetry: order 2',
    );
  });
});

describe('CompassGridSVG', () => {
  it('renders numbered grid, 8-point compass rose, landmarks, route, and Qibla arrow only in answer mode', () => {
    const visual: Extract<QuestionVisual, { type: 'compass-grid' }> = {
      type: 'compass-grid',
      cols: 5,
      rows: 4,
      landmarks: [
        { col: 1, row: 1, name: 'Jetty', marker: 'dot' },
        { col: 4, row: 3, name: 'Mosque', marker: 'star' },
      ],
      highlightRoute: [
        [1, 1],
        [4, 1],
        [4, 3],
      ],
      showQiblaArrowInAnswer: true,
      alt: 'Island map grid with Jetty and Mosque',
    };

    const { rerender } = render(
      <CompassGridSVG visual={visual} mode="question" />,
    );
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(
      screen.getAllByTestId('grid-col-label').map((e) => e.textContent),
    ).toEqual(['1', '2', '3', '4', '5']);
    expect(
      screen.getAllByTestId('grid-row-label').map((e) => e.textContent),
    ).toEqual(['1', '2', '3', '4']);
    expect(
      screen.getAllByTestId('compass-dir-label').map((e) => e.textContent),
    ).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
    expect(screen.getByTestId('compass-route')).toBeInTheDocument();
    expect(screen.getAllByTestId('landmark-label')).toHaveLength(2);
    expect(screen.queryByTestId('qibla-arrow')).not.toBeInTheDocument();

    rerender(<CompassGridSVG visual={visual} mode="answer" />);
    expect(screen.getByTestId('qibla-arrow')).toBeInTheDocument();
    expect(screen.getByTestId('qibla-label')).toHaveTextContent('Qibla (WNW)');
  });
});

describe('IsometricCubesSVG', () => {
  it('renders L x W x H isometric cubes with monochrome faces and external dimensions', () => {
    const visual: Extract<QuestionVisual, { type: 'isometric-cubes' }> = {
      type: 'isometric-cubes',
      length: 3,
      width: 2,
      height: 2,
      showDimensions: true,
      unitLabel: 'cm',
      alt: 'Cuboid of 3 by 2 by 2 unit cubes',
    };

    render(<IsometricCubesSVG visual={visual} mode="question" />);
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getAllByTestId('isometric-cube')).toHaveLength(3 * 2 * 2);
    expect(screen.getByTestId('dim-length')).toHaveTextContent('3 cm');
    expect(screen.getByTestId('dim-width')).toHaveTextContent('2 cm');
    expect(screen.getByTestId('dim-height')).toHaveTextContent('2 cm');
  });
});

describe('CartesianQ1SVG', () => {
  it('hides plotInAnswerOnly points and deferred connecting line in question mode and reveals in answer mode', () => {
    const visual: Extract<QuestionVisual, { type: 'cartesian-q1' }> = {
      type: 'cartesian-q1',
      maxX: 6,
      maxY: 5,
      points: [
        { x: 1, y: 2, label: 'A' },
        { x: 4, y: 2, label: 'B' },
        { x: 4, y: 5, label: 'C', plotInAnswerOnly: true },
      ],
      connectPoints: true,
      alt: 'First quadrant coordinate grid with points A, B, and C',
    };

    const { rerender } = render(
      <CartesianQ1SVG visual={visual} mode="question" />,
    );
    expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
    expect(screen.getByTestId('axis-label-x')).toHaveTextContent('x');
    expect(screen.getByTestId('axis-label-y')).toHaveTextContent('y');
    expect(screen.getByTestId('origin-label')).toHaveTextContent('0');
    expect(screen.getAllByTestId('cartesian-point')).toHaveLength(2);
    expect(
      screen.queryByTestId('cartesian-connect-line'),
    ).not.toBeInTheDocument();

    rerender(<CartesianQ1SVG visual={visual} mode="answer" />);
    expect(screen.getAllByTestId('cartesian-point')).toHaveLength(3);
    expect(screen.getByTestId('cartesian-connect-line')).toBeInTheDocument();
    expect(
      screen
        .getAllByTestId('cartesian-point-label')
        .map((e) => e.textContent),
    ).toContain('C (4, 5)');
  });

  it('connects points in both modes when no point is plotInAnswerOnly', () => {
    const visual: Extract<QuestionVisual, { type: 'cartesian-q1' }> = {
      type: 'cartesian-q1',
      maxX: 5,
      maxY: 5,
      points: [
        { x: 1, y: 1, label: 'P' },
        { x: 3, y: 4, label: 'Q' },
      ],
      connectPoints: true,
      alt: 'Connected segment PQ',
    };

    render(<CartesianQ1SVG visual={visual} mode="question" />);
    expect(screen.getByTestId('cartesian-connect-line')).toBeInTheDocument();
  });
});

describe('QuestionVisualRenderer Wave 4 wiring & unique IDs', () => {
  const allWave4Visuals: QuestionVisual[] = [
    {
      type: 'composite-grid',
      variant: 'unit-grid',
      gridCols: 3,
      gridRows: 3,
      shadedCells: [[0, 0]],
      alt: 'W4 composite grid',
    },
    {
      type: 'timeline',
      points: [{ label: '10:00' }, { label: '10:30' }],
      jumps: [{ fromIndex: 0, toIndex: 1, label: '+30 min' }],
      alt: 'W4 timeline',
    },
    {
      type: 'shape-geometry',
      shape: 'kite',
      showSymmetryLinesInAnswer: true,
      alt: 'W4 shape geometry',
    },
    {
      type: 'compass-grid',
      cols: 3,
      rows: 3,
      landmarks: [{ col: 2, row: 2, name: 'School' }],
      alt: 'W4 compass grid',
    },
    {
      type: 'isometric-cubes',
      length: 2,
      width: 2,
      height: 2,
      alt: 'W4 isometric cubes',
    },
    {
      type: 'cartesian-q1',
      maxX: 4,
      maxY: 4,
      points: [{ x: 2, y: 3, label: 'A' }],
      alt: 'W4 cartesian q1',
    },
  ];

  it('wires all 6 Wave 4 visuals through QuestionVisualRenderer with print-safe height constraints', () => {
    for (const visual of allWave4Visuals) {
      const { container, unmount } = render(
        <QuestionVisualRenderer
          visual={visual}
          mode="question"
          spacing="standard"
        />,
      );
      expect(container.firstElementChild?.className).toContain('max-h-[145px]');
      expect(container.firstElementChild?.className).toContain('max-w-full');
      expect(screen.getByRole('img', { name: visual.alt })).toBeInTheDocument();
      unmount();
    }
  });

  it('produces zero duplicate SVG IDs when multiple instances are rendered on the same sheet', () => {
    const { container } = render(
      <div>
        {allWave4Visuals.map((v, i) => (
          <div key={`a-${i}`}>
            <QuestionVisualRenderer visual={v} mode="question" />
            <QuestionVisualRenderer visual={v} mode="answer" />
          </div>
        ))}
      </div>,
    );

    const ids = Array.from(container.querySelectorAll('svg [id]'))
      .map((el) => el.getAttribute('id'))
      .filter((id): id is string => Boolean(id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
