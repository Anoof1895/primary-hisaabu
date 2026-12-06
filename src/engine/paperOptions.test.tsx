import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AnswerKeyPage } from '../components/AnswerKeyPage';
import { StudentWorksheetPage } from '../components/StudentWorksheetPage';
import { TopActionBar } from '../components/TopActionBar';
import { getOutcomeByCode } from '../data/syllabus';
import { generateWorksheet } from './generators/registry';
import {
  countActivePaperCustomizations,
  DEFAULT_PAPER_OPTIONS,
  getPrintMarginMm,
  loadPaperOptions,
  PAPER_OPTIONS_STORAGE_KEY,
  resolveAnswerLineCount,
  resolveQuestionColumns,
  sanitizePaperOptions,
  savePaperOptions,
} from './paperOptions';
import type { PaperOptions, QuestionCount, WorksheetConfig } from './types';

function buildSampleWorksheet(
  outcomeCode = 'NAN404',
  questionCount: QuestionCount = 6,
) {
  const outcome = getOutcomeByCode(outcomeCode);
  if (!outcome) throw new Error(`Outcome ${outcomeCode} not found`);
  const config: WorksheetConfig = {
    outcomeCode,
    tier: 'core',
    questionCount,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
  const worksheet = generateWorksheet(config, outcome);
  if (!worksheet) throw new Error(`Generator missing for ${outcomeCode}`);
  return worksheet;
}

describe('PaperOptions defaults, persistence, and layout helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults to minimalist Portrait A4 with standard spacing/answerLines, IBM Plex 12pt, marks OFF, schoolName FAEC, all optional flags false, and no showDhivehiHeader', () => {
    expect(DEFAULT_PAPER_OPTIONS.orientation).toBe('portrait');
    expect(DEFAULT_PAPER_OPTIONS.columnLayout).toBe('auto');
    expect(DEFAULT_PAPER_OPTIONS.spacing).toBe('standard');
    expect(DEFAULT_PAPER_OPTIONS.answerLines).toBe('standard');
    expect(DEFAULT_PAPER_OPTIONS.fontFamily).toBe('ibm-plex');
    expect(DEFAULT_PAPER_OPTIONS.fontSizePt).toBe(12);
    expect(DEFAULT_PAPER_OPTIONS.showQuestionMarks).toBe(false);
    expect(DEFAULT_PAPER_OPTIONS.schoolName).toBe('FAEC');
    expect(DEFAULT_PAPER_OPTIONS.showSchoolHeader).toBe(false);
    expect(DEFAULT_PAPER_OPTIONS.showDateField).toBe(false);
    expect(DEFAULT_PAPER_OPTIONS.showCodeAndDirections).toBe(false);
    expect(DEFAULT_PAPER_OPTIONS.showDifficultyBadge).toBe(false);
    expect(DEFAULT_PAPER_OPTIONS.showFooterAndSeed).toBe(false);
    expect(DEFAULT_PAPER_OPTIONS.showMpsReflection).toBe(false);
    expect('showDhivehiHeader' in DEFAULT_PAPER_OPTIONS).toBe(false);
    expect(countActivePaperCustomizations(DEFAULT_PAPER_OPTIONS)).toBe(0);
  });

  it('persists PaperOptions (including typography & marks) to localStorage and falls back safely on corrupt data', () => {
    const custom: PaperOptions = {
      ...DEFAULT_PAPER_OPTIONS,
      orientation: 'landscape',
      columnLayout: '2-col',
      spacing: 'compact',
      answerLines: 'tight',
      fontFamily: 'andika',
      fontSizePt: 16,
      showQuestionMarks: true,
      showSchoolHeader: true,
      schoolName: 'FAEC Primary',
    };
    savePaperOptions(custom);
    expect(loadPaperOptions()).toEqual(custom);
    expect(countActivePaperCustomizations(custom)).toBe(8);

    window.localStorage.setItem(PAPER_OPTIONS_STORAGE_KEY, '{not-valid-json');
    expect(loadPaperOptions()).toEqual(DEFAULT_PAPER_OPTIONS);

    const sanitized = sanitizePaperOptions({
      orientation: 'invalid',
      columnLayout: '3-col',
      spacing: 'ultra-dense',
      answerLines: 'five',
      fontFamily: 'comic-sans',
      fontSizePt: 99,
      showQuestionMarks: 'yes',
      showSchoolHeader: 'yes',
      showDhivehiHeader: true,
    });
    expect(sanitized).toEqual(DEFAULT_PAPER_OPTIONS);
    expect('showDhivehiHeader' in sanitized).toBe(false);
  });

  it('resolves margins, answer line counts, and columns accurately', () => {
    expect(getPrintMarginMm('compact')).toBe(8);
    expect(getPrintMarginMm('standard')).toBe(11);
    expect(getPrintMarginMm('spacious')).toBe(13);

    expect(resolveAnswerLineCount(2, 'standard')).toBe(2);
    expect(resolveAnswerLineCount(2, 'tight')).toBe(1);
    expect(resolveAnswerLineCount(2, 'none')).toBe(0);
    expect(resolveAnswerLineCount(undefined, 'standard')).toBe(2);
    expect(resolveAnswerLineCount(undefined, 'tight')).toBe(1);
    expect(resolveAnswerLineCount(0, 'tight')).toBe(0);

    expect(
      resolveQuestionColumns(
        { orientation: 'portrait', columnLayout: 'auto' },
        'single-column',
      ),
    ).toBe(1);
    expect(
      resolveQuestionColumns(
        { orientation: 'portrait', columnLayout: 'auto' },
        'two-column',
      ),
    ).toBe(2);
    expect(
      resolveQuestionColumns(
        { orientation: 'landscape', columnLayout: 'auto' },
        'single-column',
      ),
    ).toBe(2);
    expect(
      resolveQuestionColumns(
        { orientation: 'landscape', columnLayout: '1-col' },
        'two-column',
      ),
    ).toBe(1);
    expect(
      resolveQuestionColumns(
        { orientation: 'portrait', columnLayout: '2-col' },
        'single-column',
      ),
    ).toBe(2);
  });
});

describe('TopActionBar Sheet Options popover', () => {
  it('shows Spacing, Answer Space, Typography (Font & Size), and Question Marks controls, omits Dhivehi Banner, and resets to Minimal', () => {
    let currentOptions: PaperOptions = {
      ...DEFAULT_PAPER_OPTIONS,
      spacing: 'compact',
      answerLines: 'none',
      fontFamily: 'andika',
      fontSizePt: 16,
      showQuestionMarks: true,
    };
    const handleChange = vi.fn((updater: (prev: PaperOptions) => PaperOptions) => {
      currentOptions = updater(currentOptions);
    });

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
        paperOptions={currentOptions}
        onPaperOptionsChange={handleChange}
        canPrint={true}
        onPrint={() => {}}
        onOpenMobileSidebar={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Sheet Options/i }));
    expect(screen.getByRole('radiogroup', { name: 'Print spacing' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Compact' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Spacious' })).toBeInTheDocument();

    expect(screen.getByRole('radiogroup', { name: 'Answer space' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '2 Lines' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1 Line' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'None' })).toHaveAttribute('aria-checked', 'true');

    expect(screen.getByRole('radiogroup', { name: 'Worksheet font' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Andika \(Primary\)/i })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /Times New Roman \(Classic\)/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Source Serif \(Exam\)/i })).toBeInTheDocument();

    expect(screen.getByRole('radiogroup', { name: 'Font size' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '11pt' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '16pt' })).toHaveAttribute('aria-checked', 'true');

    const marksCheckbox = screen.getByLabelText(/Question Marks & Score Box/i);
    expect(marksCheckbox).toBeChecked();

    expect(screen.queryByText(/Dhivehi Banner/i)).not.toBeInTheDocument();
    expect(screen.queryByText('ހިސާބު ވޯކްޝީޓް')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset to Minimal/i }));
    expect(currentOptions).toEqual(DEFAULT_PAPER_OPTIONS);
    expect(currentOptions.spacing).toBe('standard');
    expect(currentOptions.answerLines).toBe('standard');
    expect(currentOptions.fontFamily).toBe('ibm-plex');
    expect(currentOptions.fontSizePt).toBe(12);
    expect(currentOptions.showQuestionMarks).toBe(false);
  });
});

describe('StudentWorksheetPage minimalist default, spacing modes, and answer space options', () => {
  it('renders ONLY Topic Title (+ print mirror) + Grade, Name & Class, and Questions by default', () => {
    const worksheet = buildSampleWorksheet('NAN404', 6);
    const { container } = render(
      <StudentWorksheetPage
        worksheet={worksheet}
        paperOptions={DEFAULT_PAPER_OPTIONS}
      />,
    );

    const titleInput = screen.getByLabelText('Worksheet title');
    expect(titleInput).toHaveValue(worksheet.title);
    expect(titleInput).toHaveAttribute('spellcheck', 'false');
    expect(container.querySelector('h1.print\\:block')).toHaveTextContent(
      worksheet.title,
    );

    expect(screen.getByText('Grade 4')).toBeInTheDocument();
    expect(screen.getByText('Name:')).toBeInTheDocument();
    expect(screen.getByText('Class:')).toBeInTheDocument();

    expect(screen.queryByLabelText('School Name')).not.toBeInTheDocument();
    expect(screen.queryByText('FAEC')).not.toBeInTheDocument();
    expect(screen.queryByText('Date:')).not.toBeInTheDocument();
    expect(screen.queryByText('NAN404')).not.toBeInTheDocument();
    expect(screen.queryByText(/Directions:/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Core')).not.toBeInTheDocument();
    expect(screen.queryByText(/Primary Hisaabu/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Seed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Think & Reflect/i)).not.toBeInTheDocument();

    const article = container.querySelector('article.a4-sheet');
    expect(article).toHaveClass('a4-portrait');
    expect(article).toHaveClass('a4-spacing-standard');
  });

  it('omits writing lines in Answer Space: None while preserving draw-box workspaces on MGP531', () => {
    const nanSheet = buildSampleWorksheet('NAN404', 6);
    const { container: nanContainer } = render(
      <StudentWorksheetPage
        worksheet={nanSheet}
        paperOptions={{ ...DEFAULT_PAPER_OPTIONS, answerLines: 'none' }}
      />,
    );
    expect(
      nanContainer.querySelectorAll('[data-testid="answer-lines-workspace"]')
        .length,
    ).toBe(0);

    const mgpSheet = buildSampleWorksheet('MGP531', 6);
    const { container: mgpContainer } = render(
      <StudentWorksheetPage
        worksheet={mgpSheet}
        paperOptions={{
          ...DEFAULT_PAPER_OPTIONS,
          spacing: 'compact',
          answerLines: 'none',
        }}
      />,
    );
    const drawBoxes = mgpContainer.querySelectorAll(
      '[data-testid="draw-box-workspace"]',
    );
    expect(drawBoxes.length).toBeGreaterThanOrEqual(1);
    expect(drawBoxes[0]).toHaveClass('h-[76px]');
    expect(
      mgpContainer.querySelectorAll('[data-testid="answer-lines-workspace"]')
        .length,
    ).toBe(0);
    // Compact mode scales proportionally from --sheet-font-size (default 12pt)
    const promptEl = mgpContainer.querySelector('.question-card p');
    expect(promptEl?.className).toContain('text-[0.94em]');
    const article = mgpContainer.querySelector('article.a4-sheet');
    expect(article).toHaveAttribute('data-font-size-pt', '12');
  });

  it('applies typography CSS custom properties and toggles Question Marks & Score Box cleanly', () => {
    const worksheet = buildSampleWorksheet('NAN404', 6);
    const totalMarks = worksheet.questions.reduce(
      (sum, q) => sum + (q.marks ?? 1),
      0,
    );

    const { container, rerender } = render(
      <StudentWorksheetPage
        worksheet={worksheet}
        paperOptions={DEFAULT_PAPER_OPTIONS}
      />,
    );

    expect(screen.queryByTestId('student-score-box')).not.toBeInTheDocument();
    expect(screen.queryByTestId('question-marks-1')).not.toBeInTheDocument();

    rerender(
      <StudentWorksheetPage
        worksheet={worksheet}
        paperOptions={{
          ...DEFAULT_PAPER_OPTIONS,
          fontFamily: 'source-serif',
          fontSizePt: 16,
          showQuestionMarks: true,
        }}
      />,
    );

    const article = container.querySelector('article.a4-sheet') as HTMLElement;
    expect(article.style.getPropertyValue('--sheet-font-family')).toContain(
      'Source Serif 4',
    );
    expect(article.style.getPropertyValue('--sheet-font-size')).toBe('16pt');
    expect(screen.getByTestId('student-score-box')).toHaveTextContent(
      `Score: ____ / ${totalMarks}`,
    );
    expect(screen.getByTestId('question-marks-1')).toBeInTheDocument();
  });

  it('uses identical non-compact sizing for 10 questions as for 6 questions in standard mode', () => {
    const sheet6 = buildSampleWorksheet('MGP531', 6);
    const sheet10 = buildSampleWorksheet('MGP531', 10);

    const { container: c6 } = render(
      <StudentWorksheetPage
        worksheet={sheet6}
        paperOptions={DEFAULT_PAPER_OPTIONS}
      />,
    );
    const { container: c10 } = render(
      <StudentWorksheetPage
        worksheet={sheet10}
        paperOptions={DEFAULT_PAPER_OPTIONS}
      />,
    );

    const p6 = c6.querySelector('.question-card p');
    const p10 = c10.querySelector('.question-card p');
    expect(p10?.className).toBe(p6?.className);

    const drawBox6 = c6.querySelector('[data-testid="draw-box-workspace"]');
    const drawBox10 = c10.querySelector('[data-testid="draw-box-workspace"]');
    expect(drawBox10?.className).toBe(drawBox6?.className);
  });
});

describe('AnswerKeyPage metadata and School Header visibility', () => {
  it('keeps NIE code, tier, and seed visible, and hides School Name unless showSchoolHeader is enabled', () => {
    const worksheet = buildSampleWorksheet('NAN404', 6);
    const { rerender } = render(
      <AnswerKeyPage
        worksheet={worksheet}
        paperOptions={DEFAULT_PAPER_OPTIONS}
      />,
    );

    expect(screen.getByText(/NAN404:/)).toBeInTheDocument();
    expect(screen.getByText('Core')).toBeInTheDocument();
    expect(screen.getByText(/Seed: MV-4K9P/)).toBeInTheDocument();
    expect(screen.queryByText(/FAEC/)).not.toBeInTheDocument();

    rerender(
      <AnswerKeyPage
        worksheet={worksheet}
        paperOptions={{ ...DEFAULT_PAPER_OPTIONS, showSchoolHeader: true }}
      />,
    );
    expect(screen.getByText(/FAEC · Grade 4/)).toBeInTheDocument();
  });
});
