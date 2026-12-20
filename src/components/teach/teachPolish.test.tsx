import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getOutcomeByCode, SYLLABUS_OUTCOMES } from '../../data/syllabus';
import { hasGenerator } from '../../engine/generators/registry';
import { exportLessonPptx } from '../../engine/pptxExport';
import { TeachWorkspace } from './TeachWorkspace';

vi.mock('../../engine/pptxExport', () => ({
  exportLessonPptx: vi.fn(async () => 'FAEC-NAN404.pptx'),
}));

function renderTeach(code = 'NAN404', initialLabId: 'area-model' | null = null) {
  const outcome = getOutcomeByCode(code);
  if (!outcome) {
    throw new Error(`Expected syllabus outcome ${code} to exist`);
  }
  const outcomes = SYLLABUS_OUTCOMES.filter((o) => o.grade === outcome.grade);

  return render(
    <TeachWorkspace
      grade={outcome.grade}
      onGradeChange={vi.fn()}
      strandId="ALL"
      onStrandChange={vi.fn()}
      searchQuery=""
      onSearchChange={vi.fn()}
      outcomes={outcomes}
      selectedOutcome={outcome}
      onSelectOutcome={vi.fn()}
      seed="PH2PTEST"
      onSeedChange={vi.fn()}
      onRegenerateSeed={vi.fn()}
      schoolName="Test Primary School"
      initialLabId={initialLabId}
    />,
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('TeachWorkspace UI/UX polish', () => {
  it('keeps single stage mount across fullscreen toggle, preserving lab state and keeping BoardToolsPicker inside presenter root', () => {
    renderTeach('NAO410', 'area-model');

    // Reveal one partial product cell before entering fullscreen
    const cellBefore = screen.getByTestId('area-cell-0-0');
    fireEvent.click(cellBefore);
    expect(cellBefore).toHaveAttribute('aria-pressed', 'true');

    // Enter fullscreen
    fireEvent.click(screen.getByRole('button', { name: 'Present Fullscreen' }));
    const presenter = screen.getByTestId('fullscreen-presenter');

    // Exactly one AreaModelLab input ID exists (no duplicate mount)
    expect(document.querySelectorAll('#area-factor-a')).toHaveLength(1);
    expect(within(presenter).getByTestId('area-cell-0-0')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Slide nav/reveal controls are hidden while manipulative is open
    expect(within(presenter).queryByRole('button', { name: 'Previous slide' })).toBeNull();
    expect(within(presenter).queryByRole('button', { name: 'Next slide' })).toBeNull();

    // BoardToolsPicker renders inside FullscreenPresenter rootRef (visible in native :fullscreen)
    fireEvent.click(within(presenter).getByRole('button', { name: 'Board Tools' }));
    const picker = within(presenter).getByTestId('board-tools-picker');
    expect(picker).toBeInTheDocument();

    // First Escape closes only BoardToolsPicker
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(within(presenter).queryByTestId('board-tools-picker')).toBeNull();
    expect(within(presenter).getByTestId('manipulative-host')).toBeInTheDocument();

    // Open Timer -> Escape closes Timer first, then manipulative, then fullscreen
    fireEvent.click(within(presenter).getByRole('button', { name: 'Timer' }));
    expect(within(presenter).getByRole('region', { name: 'Classroom countdown timer' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(within(presenter).queryByRole('region', { name: 'Classroom countdown timer' })).toBeNull();
    expect(within(presenter).getByTestId('manipulative-host')).toBeInTheDocument();

    // Exit fullscreen button preserves manipulative state
    fireEvent.click(within(presenter).getByRole('button', { name: 'Exit' }));
    expect(screen.queryByTestId('fullscreen-presenter')).toBeNull();
    expect(screen.getByTestId('area-cell-0-0')).toHaveAttribute('aria-pressed', 'true');
  });

  it('guards Space on focused buttons and pauses slide shortcuts while Teach Options or mobile drawer is open', () => {
    renderTeach('NAN404');

    const canvas = screen.getByTestId('lesson-slide-canvas');
    expect(canvas).toHaveAttribute('data-slide-number', '1');

    // Space on a focused radio button must not advance slide
    const themeBtn = screen.getByTestId('teach-theme-chalkboard-botanical');
    themeBtn.focus();
    fireEvent.keyDown(themeBtn, { key: ' ' });
    expect(canvas).toHaveAttribute('data-slide-number', '1');

    // Open Teach Options popover -> ArrowRight & Space are ignored
    fireEvent.click(screen.getByRole('button', { name: 'Teach Options' }));
    const dialog = screen.getByRole('dialog', { name: 'Teach Options' });
    expect(within(dialog).getByRole('button', { name: 'Close Teach Options' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(canvas).toHaveAttribute('data-slide-number', '1');

    // Escape closes Teach Options
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Teach Options' })).toBeNull();

    // Open mobile syllabus drawer -> ArrowRight ignored, Escape closes drawer
    fireEvent.click(screen.getByRole('button', { name: 'Open syllabus menu' }));
    expect(screen.getByRole('dialog', { name: 'Syllabus navigation' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(canvas).toHaveAttribute('data-slide-number', '1');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Syllabus navigation' })).toBeNull();

    // Now normal ArrowRight advances to Slide 2
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('lesson-slide-canvas')).toHaveAttribute('data-slide-number', '2');
  });

  it('closes only Teach Options (not active manipulative) on Escape in Studio mode', () => {
    renderTeach('NAO410', 'area-model');

    fireEvent.click(screen.getByRole('button', { name: 'Teach Options' }));
    expect(screen.getByRole('dialog', { name: 'Teach Options' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Teach Options' })).toBeNull();
    expect(screen.getByTestId('manipulative-host')).toBeInTheDocument();
  });

  it('ignores slide shortcuts on Coming Soon outcomes', () => {
    const comingSoon = SYLLABUS_OUTCOMES.find(
      (o) => !hasGenerator(o.code) && o.code !== 'NAN404',
    );
    if (!comingSoon) return;
    renderTeach(comingSoon.code);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.queryByTestId('lesson-slide-canvas')).toBeNull();
  });

  it('renders a dismissible export status banner and auto-dismisses success after 6s', async () => {
    vi.useFakeTimers();
    renderTeach('NAN404');

    const exportBtn = screen.getByRole('button', { name: 'Export PowerPoint (.pptx)' });
    await act(async () => {
      fireEvent.click(exportBtn);
    });
    expect(exportLessonPptx).toHaveBeenCalledTimes(1);

    const status = screen.getByTestId('pptx-export-status');
    expect(status).toHaveTextContent('Exported FAEC-NAN404.pptx');

    // Manual dismiss button works immediately
    fireEvent.click(within(status).getByRole('button', { name: 'Dismiss export status' }));
    expect(screen.queryByTestId('pptx-export-status')).toBeNull();

    // Re-export and verify auto-dismiss after 6 seconds
    await act(async () => {
      fireEvent.click(exportBtn);
    });
    expect(screen.getByTestId('pptx-export-status')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByTestId('pptx-export-status')).toBeNull();
  });

  it('keeps presenter bottom bar controls non-wrapping (shrink-0 whitespace-nowrap)', () => {
    renderTeach('NAN404');
    fireEvent.click(screen.getByRole('button', { name: 'Present Fullscreen' }));
    const presenter = screen.getByTestId('fullscreen-presenter');

    for (const label of ['Previous slide', 'Next slide', 'Board Tools', 'Timer', 'Exit']) {
      const btn = within(presenter).getByRole('button', { name: label });
      expect(btn.className).toContain('shrink-0');
      expect(btn.className).toContain('whitespace-nowrap');
    }
  });
});
