import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeClassSummary } from '../../engine/markbookCalc';
import { createSample4BClass } from '../../engine/markbookStorage';
import * as marksheetScanner from '../../engine/marksheetScanner';
import { BulkPasteModal } from './BulkPasteModal';
import { GradingBandsModal } from './GradingBandsModal';
import { MarkbookGrid } from './MarkbookGrid';
import { MarkbookWorkspace } from './MarkbookWorkspace';
import { NewClassModal } from './NewClassModal';
import { ScannerSettingsModal } from './ScannerSettingsModal';
import { ScanReviewModal } from './ScanReviewModal';

vi.mock('../../engine/marksheetScanner', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../engine/marksheetScanner')>();
  return {
    ...actual,
    prepareMarksheetImage: vi.fn(),
    scanMarksheetWithGemini: vi.fn(),
    scanMarksheetViaProxy: vi.fn(),
  };
});

describe('Markbook UI/UX polish regressions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    global.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('cancels score edit on Escape without committing, stops propagation, and flashes invalid input', () => {
    const cls = createSample4BClass();
    const student = cls.students[0];
    const test = cls.tests[0];
    const onUpdateScore = vi.fn();
    const parentEscape = vi.fn();

    render(
      <div onKeyDown={parentEscape}>
        <MarkbookGrid
          markbook={cls}
          summary={computeClassSummary(cls)}
          onUpdateScore={onUpdateScore}
          onVerifyCell={vi.fn()}
          onUpdateStudentName={vi.fn()}
          onDeleteStudent={vi.fn()}
          onUpdateTestLabel={vi.fn()}
          onUpdateTestMaxMarks={vi.fn()}
        />
      </div>,
    );

    const cell = screen.getByTestId(`score-cell-${student.id}-${test.id}`);
    const originalValue = (cell as HTMLInputElement).value;

    fireEvent.focus(cell);
    fireEvent.change(cell, { target: { value: '3' } });
    fireEvent.keyDown(cell, { key: 'Escape' });
    fireEvent.blur(cell);

    expect(onUpdateScore).not.toHaveBeenCalled();
    expect(parentEscape).not.toHaveBeenCalled();
    expect(cell).toHaveValue(originalValue);

    // Invalid input reverts and flashes aria-invalid
    fireEvent.focus(cell);
    fireEvent.change(cell, { target: { value: '8a' } });
    fireEvent.blur(cell);

    expect(onUpdateScore).not.toHaveBeenCalled();
    expect(cell).toHaveValue(originalValue);
    expect(cell).toHaveAttribute('aria-invalid', 'true');
  });

  it('keeps flagged-cell tooltip open while tabbing focus to Mark Verified button', () => {
    const cls = createSample4BClass();
    const student = cls.students[0];
    const test = cls.tests[0];
    student.flagged = { [test.id]: 'Unclear digit 7 vs 1' };
    const onVerifyCell = vi.fn();

    render(
      <MarkbookGrid
        markbook={cls}
        summary={computeClassSummary(cls)}
        onUpdateScore={vi.fn()}
        onVerifyCell={onVerifyCell}
        onUpdateStudentName={vi.fn()}
        onDeleteStudent={vi.fn()}
        onUpdateTestLabel={vi.fn()}
        onUpdateTestMaxMarks={vi.fn()}
      />,
    );

    const cell = screen.getByTestId(`score-cell-${student.id}-${test.id}`);
    fireEvent.focus(cell);

    const verifyBtn = screen.getByRole('button', { name: /Mark Verified/i });
    expect(verifyBtn).toBeInTheDocument();

    // Move focus from input to Mark Verified button within the same <td>
    fireEvent.blur(cell, { relatedTarget: verifyBtn });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.click(verifyBtn);
    expect(onVerifyCell).toHaveBeenCalledWith(student.id, test.id);
  });

  it('allows clearing number inputs without snapping mid-edit in grid and modals', () => {
    const cls = createSample4BClass();
    const onUpdateTestMaxMarks = vi.fn();
    render(
      <MarkbookGrid
        markbook={cls}
        summary={computeClassSummary(cls)}
        onUpdateScore={vi.fn()}
        onVerifyCell={vi.fn()}
        onUpdateStudentName={vi.fn()}
        onDeleteStudent={vi.fn()}
        onUpdateTestLabel={vi.fn()}
        onUpdateTestMaxMarks={onUpdateTestMaxMarks}
      />,
    );

    const maxInput = screen.getByLabelText(
      `Marks out of for test ${cls.tests[0].label}`,
    );
    fireEvent.focus(maxInput);
    fireEvent.change(maxInput, { target: { value: '' } });
    expect(maxInput).toHaveValue(null);
    fireEvent.change(maxInput, { target: { value: '25' } });
    fireEvent.blur(maxInput);
    expect(onUpdateTestMaxMarks).toHaveBeenCalledWith(cls.tests[0].id, 25);

    cleanup();

    const onCreate = vi.fn();
    render(<NewClassModal onClose={vi.fn()} onCreate={onCreate} />);
    const testsInput = screen.getByLabelText('Number of tests');
    fireEvent.change(testsInput, { target: { value: '' } });
    expect(testsInput).toHaveValue(null);
    fireEvent.change(testsInput, { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Class' }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ testCount: 12 }),
    );
  });

  it('supports Escape, backdrop close, and no-print across Markbook modals', () => {
    const onCloseBands = vi.fn();
    const { container } = render(
      <GradingBandsModal
        bands={{ supportMaxPct: 50, challengeMinPct: 80, showTierColumn: true }}
        onSave={vi.fn()}
        onClose={onCloseBands}
      />,
    );
    const bandsDialog = screen.getByRole('dialog', { name: 'Grading Bands' });
    expect(bandsDialog.className).toContain('no-print');
    const supportInput = screen.getByLabelText('Support below (%)');
    fireEvent.change(supportInput, { target: { value: '' } });
    expect(supportInput).toHaveValue(null);
    fireEvent.click(bandsDialog);
    expect(onCloseBands).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCloseBands).toHaveBeenCalledTimes(2);
    expect(container).toBeTruthy();
    cleanup();

    const onCloseBulk = vi.fn();
    render(
      <BulkPasteModal
        existingCount={2}
        onClose={onCloseBulk}
        onApply={vi.fn()}
      />,
    );
    const bulkDialog = screen.getByRole('dialog', {
      name: 'Bulk paste student names',
    });
    fireEvent.click(bulkDialog);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCloseBulk).toHaveBeenCalledTimes(2);
    cleanup();

    const onCloseSettings = vi.fn();
    render(
      <ScannerSettingsModal
        settings={{ apiKeys: [], model: 'gemini-helium' }}
        onSave={vi.fn()}
        onClose={onCloseSettings}
      />,
    );
    const settingsDialog = screen.getByRole('dialog', {
      name: 'Scanner Settings',
    });
    expect(settingsDialog.className).toContain('z-[60]');
    expect(screen.getByText('Gemini model')).toBeInTheDocument();
    expect(
      screen.getByText(/worksheet remix prompts, and lesson plan requests/i),
    ).toBeInTheDocument();
    fireEvent.click(settingsDialog);
    expect(onCloseSettings).toHaveBeenCalledTimes(1);
  });

  it('supports undo for deleted student & test column and avoids skipping next flagged cell', async () => {
    const sample = createSample4BClass();
    const stu1 = sample.students[0];
    const stu2 = sample.students[1];
    const t1 = sample.tests[0];
    stu1.flagged = { [t1.id]: 'Flag 1' };
    stu2.flagged = { [t1.id]: 'Flag 2' };

    window.localStorage.setItem(
      'primary-hisaabu:markbook:v1',
      JSON.stringify({
        version: 1,
        activeClassId: sample.id,
        classes: [sample],
      }),
    );

    const scrollSpy = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollSpy,
    });

    render(<MarkbookWorkspace />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    // Jump to first flagged cell, verify it, then jump again — must land on second flagged cell (not skip!)
    const jumpBtn = screen.getByRole('button', { name: /2 cells need check/i });
    fireEvent.click(jumpBtn);
    const firstCell = screen.getByTestId(`score-cell-${stu1.id}-${t1.id}`);
    expect(firstCell).toHaveFocus();
    expect(scrollSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Mark Verified/i }));
    fireEvent.click(screen.getByRole('button', { name: /1 cell needs check/i }));
    const secondCell = screen.getByTestId(`score-cell-${stu2.id}-${t1.id}`);
    expect(secondCell).toHaveFocus();

    // Delete student and restore via Undo
    fireEvent.click(
      screen.getByRole('button', { name: `Remove ${stu1.name}` }),
    );
    expect(screen.queryByDisplayValue(stu1.name)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByDisplayValue(stu1.name)).toBeInTheDocument();

    // Delete test column and restore via Undo
    fireEvent.click(
      screen.getByRole('button', { name: `Remove test column ${t1.label}` }),
    );
    expect(
      screen.queryByLabelText(`Test ${t1.label} label`),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByLabelText(`Test ${t1.label} label`)).toBeInTheDocument();
  });

  it('guards ScanReviewModal close in review phase, forwards gradingBands, and shows activeModel', async () => {
    vi.mocked(marksheetScanner.prepareMarksheetImage).mockResolvedValue({
      base64: 'ZmFrZQ==',
      mimeType: 'image/jpeg',
      previewDataUrl: 'data:image/jpeg;base64,ZmFrZQ==',
      width: 600,
      height: 400,
    });
    vi.mocked(marksheetScanner.scanMarksheetWithGemini).mockResolvedValue({
      title: 'Mental Maths',
      className: '4B',
      grade: 4,
      tests: [{ id: 't-1', label: '1', maxMarks: 10 }],
      students: [
        {
          id: 'stu-1',
          rollNo: 1,
          name: 'Aishath Zoya',
          scores: { 't-1': 9 },
        },
      ],
      modelUsed: 'gemini-3.8-flash',
      keyIndexUsed: 0,
    });

    const onClose = vi.fn();
    render(
      <ScanReviewModal
        settings={{ apiKeys: ['KEY_1'], model: 'gemini-3.8-flash' }}
        gradingBands={{
          supportMaxPct: 55,
          challengeMinPct: 85,
          showTierColumn: false,
        }}
        onOpenSettings={vi.fn()}
        onLoadIntoMarkbook={vi.fn()}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('gemini-3.8-flash')).toBeInTheDocument();

    const file = new File(['abc'], 'sheet.png', { type: 'image/png' });
    const event = new Event('paste', {
      bubbles: true,
      cancelable: true,
    }) as ClipboardEvent;
    Object.defineProperty(event, 'clipboardData', {
      value: {
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }],
      },
    });
    act(() => {
      window.dispatchEvent(event);
    });

    await screen.findByText('Verify Scanned Marksheet');
    // Custom gradingBands hides Tier column
    expect(
      screen.queryByRole('columnheader', { name: 'Tier' }),
    ).not.toBeInTheDocument();

    // Pressing Escape in review phase shows confirm discard instead of closing immediately
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole('alertdialog', { name: /Discard scanned review edits/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Discard & Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('constrains mobile sticky columns, collapses input intrinsic widths, and keeps strong divider on headers', () => {
    const cls = createSample4BClass();
    const student = cls.students[0];
    const test = cls.tests[0];

    render(
      <MarkbookGrid
        markbook={cls}
        summary={computeClassSummary(cls)}
        onUpdateScore={vi.fn()}
        onVerifyCell={vi.fn()}
        onUpdateStudentName={vi.fn()}
        onDeleteStudent={vi.fn()}
        onUpdateTestLabel={vi.fn()}
        onUpdateTestMaxMarks={vi.fn()}
        onDeleteTest={vi.fn()}
      />,
    );

    const noHeader = screen.getByRole('columnheader', { name: 'No.' });
    expect(noHeader.className).toContain('w-[36px]');
    expect(noHeader.className).toContain('min-w-[36px]');
    expect(noHeader.className).toContain('max-w-[36px]');
    expect(noHeader.className).toContain('sm:w-[46px]');
    expect(noHeader.className).toContain('sm:min-w-[46px]');
    expect(noHeader.className).toContain('sm:max-w-[46px]');

    const nameHeader = screen.getByRole('columnheader', {
      name: 'Student Name',
    });
    expect(nameHeader.className).toContain('left-[36px]');
    expect(nameHeader.className).toContain('sm:left-[46px]');
    expect(nameHeader.className).toContain('w-[145px]');
    expect(nameHeader.className).toContain('min-w-[145px]');
    expect(nameHeader.className).toContain('max-w-[155px]');
    expect(nameHeader.className).toContain('sm:w-auto');
    expect(nameHeader.className).toContain('sm:min-w-[185px]');
    expect(nameHeader.className).toContain('sm:max-w-none');
    expect(nameHeader.className).toContain('border-r');
    expect(nameHeader.className).toContain('border-r-border-strong');
    expect(nameHeader.className).toContain(
      'inset_-1px_0_0_var(--color-border-strong)',
    );

    const marksOutHeader = screen.getByRole('rowheader', {
      name: 'Marks out of',
    });
    expect(marksOutHeader.className).toContain('border-r');
    expect(marksOutHeader.className).toContain('border-r-border-strong');
    expect(marksOutHeader.className).toContain(
      'inset_-1px_0_0_var(--color-border-strong)',
    );

    const nameInput = screen.getByLabelText(`Student ${student.rollNo} name`);
    expect(nameInput).toHaveAttribute('size', '1');
    expect(nameInput.className).toContain('min-w-0');
    expect(nameInput.className).toContain('flex-1');
    expect(nameInput.className).toContain('truncate');
    expect(nameInput.className).toContain('text-ellipsis');

    const nameCell = nameInput.closest('td');
    expect(nameCell?.className).toContain('left-[36px]');
    expect(nameCell?.className).toContain('sm:left-[46px]');
    expect(nameCell?.className).toContain('w-[145px]');
    expect(nameCell?.className).toContain('max-w-[155px]');
    expect(nameCell?.className).toContain('border-r-border-strong');

    const testLabelInput = screen.getByLabelText(`Test ${test.label} label`);
    expect(testLabelInput).toHaveAttribute('size', '1');
    expect(testLabelInput.className).toContain('w-full');
    expect(testLabelInput.className).toContain('min-w-0');

    const scoreCellInput = screen.getByTestId(
      `score-cell-${student.id}-${test.id}`,
    );
    expect(scoreCellInput).toHaveAttribute('size', '1');

    const noCell = nameCell?.previousElementSibling;
    expect(noCell?.className).toContain('w-[36px]');
    expect(noCell?.className).toContain('max-w-[36px]');
    expect(noCell?.className).toContain('sm:w-[46px]');

    // P3: 1280px fit & sticky thead layering (kept strictly below z-50/z-[60] modals)
    const testHeaderCell = testLabelInput.closest('th');
    expect(testHeaderCell?.className).toContain('min-w-[60px]');
    expect(testHeaderCell?.className).toContain('sm:min-w-[56px]');
    expect(testHeaderCell?.className).toContain('sticky');
    expect(testHeaderCell?.className).toContain('top-0');
    expect(testHeaderCell?.className).toContain('z-20');

    expect(noHeader.className).toContain('top-0');
    expect(noHeader.className).toContain('z-30');
    expect(nameHeader.className).toContain('top-0');
    expect(nameHeader.className).toContain('z-30');
    expect(marksOutHeader.className).toContain('top-[40px]');
    expect(marksOutHeader.className).toContain('z-30');

    const totalHeader = screen.getByRole('columnheader', { name: 'Total' });
    expect(totalHeader.className).toContain('sm:px-2');
    expect(totalHeader.className).toContain('top-0');
    expect(totalHeader.className).toContain('z-20');
    expect(totalHeader.className).toContain('bg-[#f2f5f6]');

    const scrollWrap = screen.getByTestId('markbook-grid-scroll');
    expect(scrollWrap.className).toContain('max-h-[calc(100dvh-230px)]');
    expect(scrollWrap.className).toContain('overflow-auto');
    expect(scrollWrap.className).toContain('print:max-h-none');
    expect(scrollWrap.className).toContain('print:overflow-visible');
  });

  it('auto-focuses and scrolls newly added student name and test label inputs', async () => {
    const scrollSpy = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollSpy,
    });

    render(<MarkbookWorkspace />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    const initialStudents = screen.getAllByRole('textbox', {
      name: /Student \d+ name/,
    }).length;
    fireEvent.click(screen.getByRole('button', { name: /Add Student/i }));
    const newStudentInput = screen.getByLabelText(
      `Student ${initialStudents + 1} name`,
    );
    expect(newStudentInput).toHaveFocus();
    expect(scrollSpy).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });

    scrollSpy.mockClear();
    const initialTests = screen.getAllByRole('textbox', {
      name: /Test .+ label/,
    }).length;
    fireEvent.click(screen.getByRole('button', { name: /Add Test/i }));
    const newTestInput = screen.getByLabelText(
      `Test ${initialTests + 1} label`,
    );
    expect(newTestInput).toHaveFocus();
    expect(scrollSpy).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });
  });

  it('replaces window.confirm with an inline alertdialog when deleting a class', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const cls1 = createSample4BClass();
    const cls2 = {
      ...createSample4BClass(),
      id: 'cls-second',
      className: '5A',
      title: 'Weekly Quiz',
    };

    window.localStorage.setItem(
      'primary-hisaabu:markbook:v1',
      JSON.stringify({
        version: 1,
        activeClassId: cls2.id,
        classes: [cls1, cls2],
      }),
    );

    render(<MarkbookWorkspace />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    const deleteTrigger = screen.getByRole('button', {
      name: 'Delete active class',
    });
    fireEvent.click(deleteTrigger);

    expect(confirmSpy).not.toHaveBeenCalled();
    const alertDialog = screen.getByRole('alertdialog');
    expect(alertDialog).toHaveAttribute('aria-modal', 'true');
    expect(alertDialog.className).toContain('no-print');
    expect(alertDialog.className).toContain('z-[60]');

    // Escape closes without deleting
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Class name')).toHaveValue('5A');

    // Backdrop click closes without deleting
    fireEvent.click(deleteTrigger);
    fireEvent.click(screen.getByRole('alertdialog'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Class name')).toHaveValue('5A');

    // Cancel closes without deleting
    fireEvent.click(deleteTrigger);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Class name')).toHaveValue('5A');

    // Confirm deletes active class
    fireEvent.click(deleteTrigger);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Class' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Class name')).toHaveValue(cls1.className);
  });

  it('hides server key slot index in ScanReviewModal header when Server Proxy is active', async () => {
    vi.mocked(marksheetScanner.prepareMarksheetImage).mockResolvedValue({
      base64: 'ZmFrZQ==',
      mimeType: 'image/jpeg',
      previewDataUrl: 'data:image/jpeg;base64,ZmFrZQ==',
      width: 600,
      height: 400,
    });
    vi.mocked(marksheetScanner.scanMarksheetViaProxy).mockResolvedValue({
      title: 'Mental Maths',
      className: '4B',
      grade: 4,
      tests: [{ id: 't-1', label: '1', maxMarks: 10 }],
      students: [
        {
          id: 'stu-1',
          rollNo: 1,
          name: 'Aishath Zoya',
          scores: { 't-1': 9 },
        },
      ],
      modelUsed: 'gemini-helium',
      keyIndexUsed: 2,
    });

    render(
      <ScanReviewModal
        settings={{ apiKeys: [], model: 'gemini-helium' }}
        proxyStatus={{
          configured: true,
          keyCount: 3,
          defaultModel: 'gemini-helium',
        }}
        onOpenSettings={vi.fn()}
        onLoadIntoMarkbook={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const file = new File(['abc'], 'sheet.png', { type: 'image/png' });
    const event = new Event('paste', {
      bubbles: true,
      cancelable: true,
    }) as ClipboardEvent;
    Object.defineProperty(event, 'clipboardData', {
      value: {
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }],
      },
    });
    act(() => {
      window.dispatchEvent(event);
    });

    await screen.findByText('Verify Scanned Marksheet');
    expect(
      screen.getByText('Server Proxy · gemini-helium'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Key 3/i)).not.toBeInTheDocument();
  });
});
