import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LessonPlanWorkspace } from './LessonPlanWorkspace';

describe('LessonPlanWorkspace UI polish & Undo Auto-Fill guardrails', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  function renderWorkspace() {
    return render(
      <LessonPlanWorkspace
        initialGrade={4}
        initialOutcomeCode="NAN404"
        sidebarCollapsed={false}
        onToggleSidebar={vi.fn()}
        onOpenMatchingWorksheet={vi.fn()}
        onOpenMatchingTeach={vi.fn()}
        onOpenMatchingPuzzle={vi.fn()}
      />,
    );
  }

  it('keeps Teacher Profile and Saved Plans in top-bar controls and updates Profile pill cleanly', () => {
    renderWorkspace();

    // Top bar shows Set Profile pill with amber dot when Teacher Name is empty
    expect(screen.getByTestId('plan-profile-btn')).toHaveTextContent(
      'Set Profile',
    );
    expect(screen.getByTestId('profile-empty-dot')).toBeInTheDocument();

    // Open Profile Modal and enter Teacher Name
    fireEvent.click(screen.getByTestId('plan-profile-btn'));
    fireEvent.change(screen.getByTestId('profile-teacher-name'), {
      target: { value: 'Rugiyya Ahmed' },
    });
    fireEvent.click(screen.getByTestId('profile-modal-done-btn'));

    expect(screen.getByTestId('plan-profile-btn')).toHaveTextContent(
      'Rugiyya Ahmed',
    );
    expect(screen.queryByTestId('profile-empty-dot')).not.toBeInTheDocument();

    // Open Saved (0) popover and save current plan
    expect(screen.getByTestId('plan-saved-popover-btn')).toHaveTextContent(
      'Saved (0)',
    );
    fireEvent.click(screen.getByTestId('plan-saved-popover-btn'));
    fireEvent.click(screen.getByTestId('plan-save-week-btn'));
    expect(screen.getByTestId('plan-saved-popover-btn')).toHaveTextContent(
      'Saved',
    );
  });

  it('never jumps back to Grade 4 when switching Grade 4 -> Grade 6, but restores manual Grade 6 edits via Undo Auto-Fill', () => {
    renderWorkspace();

    // Verify initial Grade 4
    expect(screen.getByTestId('plan-cell-grade')).toHaveValue('4');
    expect(screen.queryByTestId('plan-undo-btn')).not.toBeInTheDocument();

    // Switch Grade 4 -> Grade 6
    fireEvent.click(screen.getByTestId('plan-grade-6'));
    expect(screen.getByTestId('plan-cell-grade')).toHaveValue('6');
    expect(screen.queryByTestId('plan-undo-btn')).not.toBeInTheDocument();

    // Clicking Auto-Fill on an untouched Grade 6 plan must NOT show a bogus Undo pill
    fireEvent.click(screen.getByTestId('plan-autofill-top-btn'));
    expect(screen.queryByTestId('plan-undo-btn')).not.toBeInTheDocument();

    // Manually edit a Grade 6 cell, then click Auto-Fill
    const day1Assessment = screen.getByTestId('plan-day-assessment-1');
    fireEvent.change(day1Assessment, {
      target: { value: 'Custom Grade 6 exit check note.' },
    });
    expect(day1Assessment).toHaveValue('Custom Grade 6 exit check note.');

    fireEvent.click(screen.getByTestId('plan-autofill-top-btn'));
    expect(day1Assessment).not.toHaveValue('Custom Grade 6 exit check note.');

    // Undo Auto-Fill appears and restores ONLY the edited Grade 6 plan (still Grade 6!)
    const undoBtn = screen.getByTestId('plan-undo-btn');
    expect(undoBtn).toHaveTextContent('Undo Auto-Fill');
    fireEvent.click(undoBtn);
    expect(screen.getByTestId('plan-cell-grade')).toHaveValue('6');
    expect(screen.getByTestId('plan-day-assessment-1')).toHaveValue(
      'Custom Grade 6 exit check note.',
    );

    // Switching back to Grade 4 clears any Undo state
    fireEvent.click(screen.getByTestId('plan-grade-4'));
    expect(screen.getByTestId('plan-cell-grade')).toHaveValue('4');
    expect(screen.queryByTestId('plan-undo-btn')).not.toBeInTheDocument();
  });

  it('renders tight Starter (3 minutes), Main body (65 minutes), and Closure (2 minutes) labels', () => {
    renderWorkspace();
    expect(screen.getAllByText('Starter (3 minutes)').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Main body (65 minutes)').length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText('Closure (2 minutes)').length).toBeGreaterThan(0);
  });
});
