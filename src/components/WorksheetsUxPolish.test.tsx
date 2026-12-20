import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { getOutcomeByCode } from '../data/syllabus';
import { generateWorksheet } from '../engine/generators/registry';
import { DEFAULT_PAPER_OPTIONS } from '../engine/paperOptions';
import type { PaperOptions, WorksheetConfig } from '../engine/types';
import { ComingSoonPreview } from './ComingSoonPreview';
import { StudentWorksheetPage } from './StudentWorksheetPage';
import { TopActionBar } from './TopActionBar';
import { WorksheetRemixModal } from './WorksheetRemixModal';

function makeNan404Worksheet() {
  const outcome = getOutcomeByCode('NAN404')!;
  const config: WorksheetConfig = {
    outcomeCode: 'NAN404',
    tier: 'core',
    questionCount: 6,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
  return generateWorksheet(config, outcome)!;
}

describe('Worksheets UI/UX Polish (P1 & P2 fixes)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1024,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      writable: true,
      value: 768,
    });
  });

  it('clamps Sheet Options and Presets popovers inside viewport and handles pointerdown + mutual exclusion', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 768,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      writable: true,
      value: 700,
    });

    const examBlueprint = {
      id: 'preset-g4-1',
      title: 'Grade 4 Mid-Term',
      grade: 4 as const,
      showSectionHeaders: true,
      items: [{ outcomeCode: 'NAN404', count: 3 }],
    };
    const savedBlueprint = {
      ...examBlueprint,
      id: 'saved-g4-custom',
      title: 'My Saved Test',
    };
    const onDelete = vi.fn();
    const onClear = vi.fn();

    render(
      <TopActionBar
        tier="core"
        onTierChange={() => {}}
        questionCount={6}
        onQuestionCountChange={() => {}}
        seed="MV-4K9P"
        onSeedChange={() => {}}
        onRegenerateSeed={() => {}}
        includeAnswerKey={true}
        onToggleAnswerKey={() => {}}
        paperOptions={DEFAULT_PAPER_OPTIONS}
        onPaperOptionsChange={() => {}}
        canPrint={true}
        onPrint={() => {}}
        onOpenMobileSidebar={() => {}}
        isExamBuilder={true}
        examQuestionCount={3}
        examTopicCount={1}
        examBlueprint={examBlueprint}
        examPresets={[examBlueprint]}
        examSavedBlueprints={[savedBlueprint]}
        onLoadExamBlueprint={() => {}}
        onSaveExamBlueprint={() => {}}
        onDeleteSavedExamBlueprint={onDelete}
        onClearExamBlueprint={onClear}
      />,
    );

    const optionsBtn = screen.getByRole('button', { name: 'Sheet Options' });
    vi.spyOn(optionsBtn, 'getBoundingClientRect').mockReturnValue({
      left: 600,
      right: 710,
      top: 10,
      bottom: 142,
      width: 110,
      height: 132,
      x: 600,
      y: 10,
      toJSON: () => {},
    });

    const presetsBtn = screen.getByTestId('exam-presets-popover-btn');
    vi.spyOn(presetsBtn, 'getBoundingClientRect').mockReturnValue({
      left: 520,
      right: 630,
      top: 10,
      bottom: 142,
      width: 110,
      height: 132,
      x: 520,
      y: 10,
      toJSON: () => {},
    });

    // Open Presets popover -> clamped inside 768px viewport with height from rect.bottom
    fireEvent.click(presetsBtn);
    const presetsDialog = screen.getByTestId('exam-presets-popover');
    expect(presetsDialog.style.position).toBe('fixed');
    expect(parseFloat(presetsDialog.style.left)).toBe(768 - 300 - 12);
    expect(parseFloat(presetsDialog.style.maxHeight)).toBe(700 - 142 - 16);

    // 2-click delete confirmation resets on close
    fireEvent.click(screen.getByRole('button', { name: 'Delete My Saved Test' }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Confirm delete My Saved Test' }),
    ).toBeInTheDocument();

    // Opening Options closes Presets mutually (keyboard/click)
    fireEvent.click(optionsBtn);
    expect(screen.queryByTestId('exam-presets-popover')).not.toBeInTheDocument();
    const optionsDialog = screen.getByRole('dialog', { name: 'Sheet Options' });
    expect(optionsDialog.style.position).toBe('fixed');
    expect(parseFloat(optionsDialog.style.left)).toBe(710 - 312);
    expect(parseFloat(optionsDialog.style.maxHeight)).toBe(700 - 142 - 16);

    // pointerdown outside closes Options
    fireEvent.pointerDown(document.body);
    expect(
      screen.queryByRole('dialog', { name: 'Sheet Options' }),
    ).not.toBeInTheDocument();

    // Re-open Presets -> delete confirmation was reset
    fireEvent.click(presetsBtn);
    expect(
      screen.getByRole('button', { name: 'Delete My Saved Test' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete My Saved Test' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm delete My Saved Test' }),
    );
    expect(onDelete).toHaveBeenCalledWith('saved-g4-custom');
  });

  it('allows clearing Start Numbering draft while typing and clamps/restores on blur', () => {
    let options: PaperOptions = { ...DEFAULT_PAPER_OPTIONS, startNumber: 1 };
    const handleChange = vi.fn((updater: (prev: PaperOptions) => PaperOptions) => {
      options = updater(options);
    });

    const { rerender } = render(
      <TopActionBar
        tier="core"
        onTierChange={() => {}}
        questionCount={6}
        onQuestionCountChange={() => {}}
        seed="MV-4K9P"
        onSeedChange={() => {}}
        onRegenerateSeed={() => {}}
        includeAnswerKey={true}
        onToggleAnswerKey={() => {}}
        paperOptions={options}
        onPaperOptionsChange={handleChange}
        canPrint={true}
        onPrint={() => {}}
        onOpenMobileSidebar={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sheet Options' }));
    const input = screen.getByLabelText('Start question number') as HTMLInputElement;
    expect(input.value).toBe('1');

    // Backspacing to empty keeps draft empty without snapping back to 1
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    expect(options.startNumber).toBe(1);

    // Typing valid number commits immediately
    fireEvent.change(input, { target: { value: '15' } });
    expect(options.startNumber).toBe(15);
    rerender(
      <TopActionBar
        tier="core"
        onTierChange={() => {}}
        questionCount={6}
        onQuestionCountChange={() => {}}
        seed="MV-4K9P"
        onSeedChange={() => {}}
        onRegenerateSeed={() => {}}
        includeAnswerKey={true}
        onToggleAnswerKey={() => {}}
        paperOptions={options}
        onPaperOptionsChange={handleChange}
        canPrint={true}
        onPrint={() => {}}
        onOpenMobileSidebar={() => {}}
      />,
    );
    expect(input.value).toBe('15');

    // Out-of-range input clamps on blur
    fireEvent.change(input, { target: { value: '99' } });
    expect(input.value).toBe('99');
    fireEvent.blur(input);
    expect(options.startNumber).toBe(50);
    expect(input.value).toBe('50');
  });

  it('hides non-functional Sheet Options controls in Drills mode and disables School Name when unchecked', () => {
    render(
      <TopActionBar
        tier="core"
        onTierChange={() => {}}
        questionCount={6}
        onQuestionCountChange={() => {}}
        seed="MV-4K9P"
        onSeedChange={() => {}}
        onRegenerateSeed={() => {}}
        includeAnswerKey={true}
        onToggleAnswerKey={() => {}}
        paperOptions={{ ...DEFAULT_PAPER_OPTIONS, showSchoolHeader: false }}
        onPaperOptionsChange={() => {}}
        canPrint={true}
        onPrint={() => {}}
        onOpenMobileSidebar={() => {}}
        isDrillsMode={true}
        drillQuestionCount={16}
        drillColumnOverride={3}
        onDrillQuestionCountChange={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sheet Options' }));
    expect(
      screen.queryByRole('radiogroup', { name: 'Answer space' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Difficulty Badge')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('MPS Reflection Box')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Overridden by Drills Grid Columns \(3\)/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1 Col' })).toBeDisabled();
    expect(screen.getByLabelText('School Name')).toBeDisabled();
  });

  it('preserves Exam edits on section header toggle & Save Blueprint, restores removed items, and closes mobile drawer on Escape', () => {
    const { container } = render(<App />);

    // Uses overflow-x-clip on studio-main and A4 containers (no phantom scrollbar)
    expect(container.querySelector('.studio-main')?.className).toContain(
      'overflow-x-clip',
    );
    expect(container.querySelector('.a4-preview-stage')?.className).toContain(
      'overflow-x-clip',
    );
    expect(container.querySelector('.a4-scale-container')?.className).toContain(
      'overflow-x-clip',
    );

    // Mobile drawer closes on Escape
    fireEvent.click(screen.getByLabelText('Open syllabus menu'));
    expect(
      screen.getByRole('dialog', { name: 'Syllabus navigation' }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Syllabus navigation' }),
    ).not.toBeInTheDocument();

    // Switch to Exam Builder
    fireEvent.click(screen.getByTestId('worksheet-mode-exam'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit question 1' }));
    const editor = screen.getByLabelText('Edit question 1 text');
    fireEvent.change(editor, { target: { value: 'Custom Teacher Prompt XYZ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Custom Teacher Prompt XYZ')).toBeInTheDocument();

    // Toggling Part A/B/C section headers preserves the edited prompt
    fireEvent.click(screen.getByLabelText(/Part A \/ B \/ C Section Headers/i));
    expect(screen.getByText('Custom Teacher Prompt XYZ')).toBeInTheDocument();

    // Saving blueprint (mints saved-g4 ID) preserves the edited prompt
    fireEvent.click(screen.getByTestId('exam-presets-popover-btn'));
    fireEvent.click(screen.getByTestId('exam-save-blueprint-btn'));
    expect(screen.getByText('Custom Teacher Prompt XYZ')).toBeInTheDocument();

    // Clearing blueprint shows no-print empty state with Browse Topics & no stale Steps 2 & 3 copy
    fireEvent.click(screen.getByTestId('exam-clear-blueprint-btn'));
    fireEvent.click(screen.getByTestId('exam-clear-blueprint-btn'));
    const browseBtn = screen.getByTestId('exam-empty-browse-btn');
    expect(browseBtn.closest('.no-print')).not.toBeNull();
    expect(screen.queryByText(/Steps 2 & 3/i)).not.toBeInTheDocument();
    fireEvent.click(browseBtn);
    expect(screen.getByTestId('exam-subtab-browse')).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Switch to Single Topic, remove a question, then Restore it
    fireEvent.click(screen.getByTestId('worksheet-mode-single'));
    const beforeCount = container.querySelectorAll('.question-card').length;
    fireEvent.click(screen.getByRole('button', { name: 'Remove question 1' }));
    expect(container.querySelectorAll('.question-card').length).toBe(
      beforeCount - 1,
    );
    expect(screen.getByTestId('restore-removed-questions-btn')).toHaveTextContent(
      'Restore 1 removed',
    );
    fireEvent.click(screen.getByTestId('restore-removed-questions-btn'));
    expect(container.querySelectorAll('.question-card').length).toBe(beforeCount);
  });

  it('closes inline editor when question IDs change and uses touch-safe toolbar + padding fallback', () => {
    const worksheet = makeNan404Worksheet();
    const { container, rerender } = render(
      <StudentWorksheetPage
        worksheet={worksheet}
        paperOptions={DEFAULT_PAPER_OPTIONS}
        onEditQuestionPrompt={() => {}}
      />,
    );

    // Floating toolbar has touch-safe pointer-events classes
    const editBtn = screen.getByRole('button', { name: 'Edit question 1' });
    expect(editBtn.parentElement?.className).toContain('pointer-events-none');
    expect(editBtn.parentElement?.className).toContain(
      '[@media(hover:none)]:pointer-events-auto',
    );
    expect(editBtn.parentElement?.className).toContain(
      '[@media(hover:none)]:opacity-95',
    );

    // Open inline editor on question 1
    fireEvent.click(editBtn);
    expect(screen.getByLabelText('Edit question 1 text')).toBeInTheDocument();

    // Changing question IDs (e.g. exam reorder or AI remix) closes the editor
    const reordered = {
      ...worksheet,
      questions: worksheet.questions.map((q, i) =>
        i === 0 ? { ...q, id: `${q.id}-reordered` } : q,
      ),
    };
    rerender(
      <StudentWorksheetPage
        worksheet={reordered}
        paperOptions={DEFAULT_PAPER_OPTIONS}
        onEditQuestionPrompt={() => {}}
      />,
    );
    expect(
      screen.queryByLabelText('Edit question 1 text'),
    ).not.toBeInTheDocument();

    // Verify no stale Steps 2 & 3 copy in ComingSoonPreview
    const g6Outcome = getOutcomeByCode('NAN601') ?? worksheet.outcome;
    render(<ComingSoonPreview outcome={g6Outcome} onJumpToReady={() => {}} />);
    expect(container.textContent).not.toMatch(/Steps 2 & 3/i);
    expect(screen.queryByText(/Steps 2 & 3/i)).not.toBeInTheDocument();
  });

  it('fixes StudioSidebar ARIA, Drills operator labels/presets, and horizontal grid boxes toggle', () => {
    render(<App />);

    // StudioSidebar has no invalid role="listbox" or role="option"
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /NAN404/i })).toHaveAttribute(
      'aria-current',
      'true',
    );

    // Switch to Drills mode
    fireEvent.click(screen.getByTestId('worksheet-mode-drills'));

    // Operator toggle has accessible name & last-active title hint
    const addBtn = screen.getByTestId('drill-op-addition');
    expect(addBtn).toHaveAttribute('aria-label', 'Addition');
    expect(addBtn).toHaveAttribute(
      'title',
      'At least one operation must remain active',
    );

    // Grade Quick Presets highlight when clicked and clear on manual edit
    const g5Preset = screen.getByTestId('drill-preset-g5-standard');
    fireEvent.click(g5Preset);
    expect(g5Preset).toHaveAttribute('aria-pressed', 'true');

    // Open Advanced Options and enable Place-Value Grid Boxes
    fireEvent.click(screen.getByTestId('drill-advanced-toggle'));
    const gridCheckbox = screen.getByTestId('drill-grid-boxes-checkbox');
    fireEvent.click(gridCheckbox);
    expect(g5Preset).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('drill-advanced-badge')).toHaveTextContent('1');

    // Switching to Horizontal disables Grid Boxes and excludes it from badge count
    fireEvent.click(screen.getByTestId('drill-style-horizontal'));
    expect(gridCheckbox).toBeDisabled();
    expect(screen.queryByTestId('drill-advanced-badge')).not.toBeInTheDocument();
  });

  it('suppresses missing-keys flash while checking proxy, manages focus, and guards backdrop/Escape in WorksheetRemixModal', async () => {
    const worksheet = makeNan404Worksheet();
    const onCancel = vi.fn();

    const opener = document.createElement('button');
    opener.textContent = 'Open Remix';
    document.body.appendChild(opener);
    opener.focus();

    const { rerender, unmount } = render(
      <WorksheetRemixModal
        worksheet={worksheet}
        scope={{ kind: 'worksheet' }}
        isCheckingProxy={true}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );

    // Dialog receives focus on open and suppresses false missing-keys warning while checking
    const dialog = screen.getByTestId('worksheet-remix-modal');
    expect(document.activeElement).toBe(dialog);
    expect(
      screen.queryByText(/No Gemini API keys detected/i),
    ).not.toBeInTheDocument();

    // Backdrop click in Stage A closes modal
    fireEvent.click(dialog);
    expect(onCancel).toHaveBeenCalledTimes(1);

    // After proxy check finishes with no keys, warning renders
    rerender(
      <WorksheetRemixModal
        worksheet={worksheet}
        scope={{ kind: 'worksheet' }}
        isCheckingProxy={false}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );
    expect(
      screen.getByText(/No Gemini API keys detected/i),
    ).toBeInTheDocument();

    // Enter Stage B with a mocked proposal
    global.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          text: JSON.stringify({
            questions: worksheet.questions.map((q) => ({
              number: q.number,
              prompt: `Updated ${q.number}`,
              workingSteps: ['Step'],
              answer: q.answer,
              marks: q.marks ?? 1,
              workspace: 'lines',
              answerLines: 2,
              visualMode: 'none',
            })),
          }),
          modelUsed: 'gemini-2.5-flash',
          keyIndexUsed: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    onCancel.mockClear();
    rerender(
      <WorksheetRemixModal
        worksheet={worksheet}
        scope={{ kind: 'worksheet' }}
        proxyStatus={{
          configured: true,
          keyCount: 1,
          defaultModel: 'gemini-2.5-flash',
        }}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
    fireEvent.click(screen.getByTestId('generate-preview-btn'));
    await screen.findByTestId('remix-apply-btn');

    // Escape while focused in refine input blurs first without closing or prompting
    const refineInput = screen.getByTestId('refine-proposal-input');
    refineInput.focus();
    expect(document.activeElement).toBe(refineInput);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).not.toBe(refineInput);
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByTestId('remix-discard-confirm')).not.toBeInTheDocument();

    // Second Escape shows inline discard confirmation instead of immediately closing
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('remix-discard-confirm')).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Keep reviewing cancels discard prompt
    fireEvent.click(screen.getByTestId('remix-keep-reviewing-btn'));
    expect(screen.queryByTestId('remix-discard-confirm')).not.toBeInTheDocument();

    // Backdrop click in Stage B shows discard confirmation
    fireEvent.click(dialog);
    expect(screen.getByTestId('remix-discard-confirm')).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Confirm Discard closes modal
    fireEvent.click(screen.getByTestId('remix-confirm-discard-btn'));
    await waitFor(() => {
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    // Unmounting restores focus to opener
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
