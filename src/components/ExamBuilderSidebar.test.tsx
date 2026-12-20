import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';

describe('Exam Builder 2-Tab Sidebar, Top-Bar Presets Popover & Compact Strand Strip', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders a compact 5-item single-row strand strip in Single Topic mode', () => {
    render(<App />);
    const strip = screen.getByTestId('sidebar-strand-strip');
    expect(strip).toHaveTextContent('All');
    expect(strip).toHaveTextContent('Number');
    expect(strip).toHaveTextContent('Geometry');
    expect(strip).toHaveTextContent('Data');
    expect(strip).toHaveTextContent('MPS');
  });

  it('switches Exam Builder cleanly between My Exam (N) and Browse Topics with zero nested scrollboxes', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('worksheet-mode-exam'));

    // Defaults to My Exam (N) tab with full-height ExamBlueprintPanel
    const myExamTab = screen.getByTestId('exam-subtab-my-exam');
    const browseTab = screen.getByTestId('exam-subtab-browse');
    expect(myExamTab).toHaveAttribute('aria-selected', 'true');
    expect(browseTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByTestId('exam-blueprint-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('sidebar-strand-strip')).not.toBeInTheDocument();

    // Clicking "+ Add More Topics" switches straight to Browse Topics
    fireEvent.click(screen.getByTestId('exam-add-more-topics-btn'));
    expect(browseTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('exam-blueprint-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('sidebar-strand-strip')).toBeInTheDocument();

    // Toggling an outcome not in the default preset (CDH432) adds it and updates My Exam (N) count cleanly
    const initialLabel = myExamTab.textContent ?? '';
    const cdh432Btn = screen.getByRole('button', { name: /CDH432/i });
    fireEvent.click(cdh432Btn);
    expect(myExamTab.textContent).not.toBe(initialLabel);

    // Switching back to My Exam shows the added outcome
    fireEvent.click(myExamTab);
    expect(screen.getByTestId('blueprint-item-CDH432')).toBeInTheDocument();
  });

  it('manages Presets, Save Blueprint, Delete, and Clear from the TopActionBar Presets popover', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('worksheet-mode-exam'));

    const presetsBtn = screen.getByTestId('exam-presets-popover-btn');
    expect(presetsBtn).toBeInTheDocument();

    // Open Presets popover and save current blueprint
    fireEvent.click(presetsBtn);
    expect(screen.getByTestId('exam-presets-popover')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('exam-save-blueprint-btn'));
    expect(
      screen.getByText(/Saved Blueprints \(1\)/i),
    ).toBeInTheDocument();

    // Clear exam from popover requires inline 2-click confirmation
    fireEvent.click(screen.getByTestId('exam-clear-blueprint-btn'));
    expect(screen.getByTestId('exam-clear-blueprint-btn')).toHaveTextContent(
      'Confirm Clear',
    );
    expect(screen.getByTestId('exam-subtab-my-exam')).not.toHaveTextContent(
      'My Exam (0)',
    );
    fireEvent.click(screen.getByTestId('exam-clear-blueprint-btn'));
    expect(screen.getByTestId('exam-subtab-my-exam')).toHaveTextContent(
      'My Exam (0)',
    );

    // Re-open popover and load a built-in Grade 4 preset
    fireEvent.click(presetsBtn);
    const presetButtons = screen.getAllByTestId(/^exam-preset-item-/);
    expect(presetButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(presetButtons[0]);
    expect(screen.getByTestId('exam-subtab-my-exam')).not.toHaveTextContent(
      'My Exam (0)',
    );
  });
});
