import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';

describe('Arithmetic Drills UI, Sidebar Integration & Answer Key Sync', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('switches Worksheets sidebar cleanly between Single Topic, Exam Builder, and Drills, and updates TopActionBar Qs to 8..30', () => {
    render(<App />);

    const drillsTab = screen.getByTestId('worksheet-mode-drills');
    expect(drillsTab).toBeInTheDocument();
    fireEvent.click(drillsTab);

    expect(screen.getByTestId('arithmetic-drill-panel')).toBeInTheDocument();
    expect(screen.getByTestId('drill-student-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('drill-answer-key-page')).toBeInTheDocument();

    // TopActionBar shows 8 | 12 | 16 | 20 | 24 | 30 Qs selector in Drills mode
    for (const count of [8, 12, 16, 20, 24, 30]) {
      expect(screen.getByTestId(`drill-count-${count}`)).toBeInTheDocument();
    }

    // Switching count to 24 updates both Student Sheet and Page 2 Answer Key
    fireEvent.click(screen.getByTestId('drill-count-24'));
    expect(screen.getAllByTestId(/^drill-card-\d+$/)).toHaveLength(24);
    expect(screen.getAllByTestId(/^drill-answer-item-\d+$/)).toHaveLength(24);
  });

  it('supports Place-Value Grid Boxes, Long Division bus-stop brackets, Chosen Multipliers, and Timed Sprint Strip', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('worksheet-mode-drills'));

    // Advanced Options is collapsed by default for clean laptop screens
    expect(
      screen.queryByTestId('drill-grid-boxes-checkbox'),
    ).not.toBeInTheDocument();

    // Expand Advanced Options and enable Place-Value Grid Boxes for Addition vertical stack
    fireEvent.click(screen.getByTestId('drill-advanced-toggle'));
    fireEvent.click(screen.getByTestId('drill-grid-boxes-checkbox'));
    expect(screen.getByTestId('drill-advanced-badge')).toHaveTextContent('1');
    expect(screen.getByTestId('drill-render-vertical-grid-1')).toBeInTheDocument();

    // Switch to Times Tables Sprint preset -> enables Horizontal + Timed Sprint Strip + 24 Qs
    fireEvent.click(screen.getByTestId('drill-preset-times-tables'));
    expect(screen.getByTestId('drill-timed-sprint-strip')).toBeInTheDocument();
    expect(screen.getByTestId('drill-render-horizontal-1')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^drill-card-\d+$/)).toHaveLength(24);

    // Switch to Division + Long Division style + Chosen Divisors [2, 3, 4]
    fireEvent.click(screen.getByTestId('drill-op-division'));
    fireEvent.click(screen.getByTestId('drill-op-multiplication'));
    fireEvent.click(screen.getByTestId('drill-style-long-division'));
    fireEvent.click(screen.getByTestId('drill-div-chip-2'));
    fireEvent.click(screen.getByTestId('drill-div-chip-3'));
    fireEvent.click(screen.getByTestId('drill-div-chip-4'));
    expect(screen.getByTestId('drill-render-long-division-1')).toBeInTheDocument();
  });

  it('syncs per-question style override, single-problem swap, removal, and startNumber with Page 2 Teacher Answer Key', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('worksheet-mode-drills'));
    fireEvent.click(screen.getByTestId('drill-count-8'));

    // Default style is vertical -> clicking cycle style flips ONLY question 1 to horizontal
    expect(screen.getByTestId('drill-card-0')).toHaveAttribute(
      'data-style',
      'vertical',
    );
    expect(screen.getByTestId('drill-card-1')).toHaveAttribute(
      'data-style',
      'vertical',
    );
    fireEvent.click(screen.getByTestId('drill-cycle-style-0'));
    expect(screen.getByTestId('drill-card-0')).toHaveAttribute(
      'data-style',
      'horizontal',
    );
    expect(screen.getByTestId('drill-card-1')).toHaveAttribute(
      'data-style',
      'vertical',
    );

    // Swap single question 1 -> updates Page 2 Answer Key item 0 while keeping item 1 unchanged
    const answer0Before = screen.getByTestId('drill-answer-item-0').textContent;
    const answer1Before = screen.getByTestId('drill-answer-item-1').textContent;
    fireEvent.click(screen.getByTestId('drill-swap-0'));
    const answer0After = screen.getByTestId('drill-answer-item-0').textContent;
    const answer1After = screen.getByTestId('drill-answer-item-1').textContent;
    expect(answer0After).not.toEqual(answer0Before);
    expect(answer1After).toEqual(answer1Before);

    // Remove question 1 -> 7 problems remain, renumbered cleanly 1..7 on both Student Sheet & Answer Key
    fireEvent.click(screen.getByTestId('drill-remove-0'));
    expect(screen.getAllByTestId(/^drill-card-\d+$/)).toHaveLength(7);
    expect(screen.getAllByTestId(/^drill-answer-item-\d+$/)).toHaveLength(7);
    expect(screen.getByTestId('drill-number-0')).toHaveTextContent('1.');
    expect(screen.getByTestId('drill-answer-item-0')).toHaveTextContent('1.');

    // Reusing PaperOptions: change Start Numbering to 5 and verify both Student Sheet & Answer Key start at 5
    fireEvent.click(screen.getByLabelText('Sheet Options'));
    const startInput = screen.getByLabelText('Start question number');
    fireEvent.change(startInput, { target: { value: '5' } });
    expect(screen.getByTestId('drill-number-0')).toHaveTextContent('5.');
    expect(screen.getByTestId('drill-answer-item-0')).toHaveTextContent('5.');

    // Toggling Answer Key off hides Page 2 cleanly
    const keySwitch = screen.getByRole('switch');
    fireEvent.click(keySwitch);
    expect(
      screen.queryByTestId('drill-answer-key-page'),
    ).not.toBeInTheDocument();
  });

  it('enforces operator-aware Long Division disabling/fallback, true math symbols, Grid Columns selector, and dimmed Chosen override state', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('worksheet-mode-drills'));

    // Default operator is pure Addition -> Long Division button MUST be disabled with tooltip
    const longDivBtn = screen.getByTestId('drill-style-long-division');
    expect(longDivBtn).toBeDisabled();
    expect(longDivBtn).toHaveAttribute(
      'title',
      'Select Division (÷) to use Long Division',
    );

    // Enable Division -> Long Division becomes enabled and selectable
    fireEvent.click(screen.getByTestId('drill-op-division'));
    expect(longDivBtn).not.toBeDisabled();
    fireEvent.click(longDivBtn);
    expect(longDivBtn).toHaveAttribute('aria-checked', 'true');

    // Deselect Division while Addition remains active -> automatically falls back to Vertical Stack & disables Long Division
    fireEvent.click(screen.getByTestId('drill-op-division'));
    expect(longDivBtn).toBeDisabled();
    expect(screen.getByTestId('drill-style-vertical')).toHaveAttribute(
      'aria-checked',
      'true',
    );

    // Switch to 3x2 Multiplication -> true × symbol (\u00D7), 3-column Auto layout, and dimmed/disabled 2nd-digit select on Chosen Multipliers
    fireEvent.click(screen.getByTestId('drill-op-multiplication'));
    fireEvent.click(screen.getByTestId('drill-op-addition'));
    expect(screen.getByTestId('drill-op-slot-1')).toHaveTextContent('×');
    expect(screen.getByTestId('drill-student-sheet')).toHaveAttribute(
      'data-columns',
      '3',
    );

    // Grid Columns manual override (Auto | 2 | 3 | 4)
    fireEvent.click(screen.getByTestId('drill-cols-2'));
    expect(screen.getByTestId('drill-student-sheet')).toHaveAttribute(
      'data-columns',
      '2',
    );
    fireEvent.click(screen.getByTestId('drill-cols-4'));
    expect(screen.getByTestId('drill-student-sheet')).toHaveAttribute(
      'data-columns',
      '4',
    );
    fireEvent.click(screen.getByTestId('drill-cols-auto'));
    expect(screen.getByTestId('drill-student-sheet')).toHaveAttribute(
      'data-columns',
      '3',
    );

    // Chosen Multipliers dims/disables 2nd-digit dropdown and displays quiet "Chosen" indicator
    const mulD2 = screen.getByTestId('drill-mul-d2');
    expect(mulD2).not.toBeDisabled();
    expect(
      screen.queryByTestId('drill-mul-chosen-indicator'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('drill-mul-chip-3'));
    expect(mulD2).toBeDisabled();
    expect(screen.getByTestId('drill-mul-chosen-indicator')).toHaveTextContent(
      'Chosen',
    );

    fireEvent.click(screen.getByTestId('drill-clear-multipliers'));
    expect(mulD2).not.toBeDisabled();
    expect(
      screen.queryByTestId('drill-mul-chosen-indicator'),
    ).not.toBeInTheDocument();

    // Chosen Divisors dims/disables divisor dropdown and displays quiet "Chosen" indicator
    fireEvent.click(screen.getByTestId('drill-op-division'));
    const divD2 = screen.getByTestId('drill-div-d2');
    expect(divD2).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('drill-div-chip-4'));
    expect(divD2).toBeDisabled();
    expect(screen.getByTestId('drill-div-chosen-indicator')).toHaveTextContent(
      'Chosen',
    );

    // Subtraction uses true Unicode minus (−, \u2212)
    fireEvent.click(screen.getByTestId('drill-op-subtraction'));
    fireEvent.click(screen.getByTestId('drill-op-multiplication'));
    fireEvent.click(screen.getByTestId('drill-op-division'));
    expect(screen.getByTestId('drill-op-slot-1')).toHaveTextContent('−');
  });
});
