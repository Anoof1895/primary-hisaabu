import { Check, Pencil, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PAPER_OPTIONS,
  getPrintableHeightPx,
  getSheetFontFamilyCss,
  resolveAnswerLineCount,
  resolveQuestionColumns,
} from '../engine/paperOptions';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  PaperOptions,
  PaperSpacing,
  QuestionItem,
} from '../engine/types';
import { ArabicIndicText } from './puzzles/MathText';
import { QuestionVisualRenderer } from './visuals/QuestionVisualRenderer';

export interface StudentWorksheetPageProps {
  worksheet: GeneratedWorksheet;
  paperOptions?: PaperOptions;
  customTitle?: string;
  onCustomTitleChange?: (title: string) => void;
  onSchoolNameChange?: (name: string) => void;
  onTightenToFitOnePage?: () => void;
  onSwapQuestion?: (index: number) => void;
  onRemixQuestion?: (index: number) => void;
  onEditQuestionPrompt?: (index: number, prompt: string) => void;
  onResetQuestionPrompt?: (index: number) => void;
  onRemoveQuestion?: (index: number) => void;
  canRemoveQuestion?: boolean;
  editedQuestionIndices?: ReadonlySet<number>;
}

const TIER_LABEL: Record<DifficultyTier, string> = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
};

interface SpacingStyles {
  headerPb: string;
  detailsMt: string;
  directionsMt: string;
  grid: string;
  sectionGap: string;
  sectionGrid: string;
  cardPt: string;
  numberText: string;
  promptText: string;
  dhivehiMt: string;
  visualWrap: string;
  drawBoxWrap: string;
  drawBoxH: string;
  linesWrap: string;
  lineH: string;
  mpsBox: string;
  footerPt: string;
}

const SPACING_STYLES: Record<PaperSpacing, SpacingStyles> = {
  compact: {
    headerPb: 'pb-1.5',
    detailsMt: 'mt-1.5',
    directionsMt: 'mt-1.5',
    grid: 'mt-2 mb-1 gap-x-5 gap-y-2',
    sectionGap: 'mt-2 mb-1 space-y-2.5',
    sectionGrid: 'mt-1.5 gap-x-5 gap-y-2',
    cardPt: 'pt-1.5',
    numberText: 'text-[0.96em]',
    promptText: 'text-[0.94em] leading-[1.35]',
    dhivehiMt: 'mt-1.5 py-0.5',
    visualWrap: 'mt-1.5 pl-4',
    drawBoxWrap: 'mt-1.5 pl-4',
    drawBoxH: 'h-[76px]',
    linesWrap: 'mt-1.5 space-y-2 pl-4',
    lineH: 'h-2.5',
    mpsBox: 'mb-2 p-2',
    footerPt: 'pt-1.5',
  },
  standard: {
    headerPb: 'pb-2.5',
    detailsMt: 'mt-2.5',
    directionsMt: 'mt-2',
    grid: 'mt-3 mb-2 gap-x-6 gap-y-3.5',
    sectionGap: 'mt-3 mb-2 space-y-4',
    sectionGrid: 'mt-2 gap-x-6 gap-y-3.5',
    cardPt: 'pt-2.5',
    numberText: 'text-[1em]',
    promptText: 'text-[1em] leading-snug',
    dhivehiMt: 'mt-2 py-1',
    visualWrap: 'mt-2 pl-5',
    drawBoxWrap: 'mt-2 pl-5',
    drawBoxH: 'h-[98px]',
    linesWrap: 'mt-2 space-y-2.5 pl-5',
    lineH: 'h-3.5',
    mpsBox: 'mb-3 p-2.5',
    footerPt: 'pt-2',
  },
  spacious: {
    headerPb: 'pb-3',
    detailsMt: 'mt-3.5',
    directionsMt: 'mt-2.5',
    grid: 'mt-4 mb-3 gap-x-7 gap-y-5',
    sectionGap: 'mt-4 mb-3 space-y-5',
    sectionGrid: 'mt-2.5 gap-x-7 gap-y-5',
    cardPt: 'pt-3.5',
    numberText: 'text-[1.04em]',
    promptText: 'text-[1.04em] leading-relaxed',
    dhivehiMt: 'mt-2.5 py-1.5',
    visualWrap: 'mt-2.5 pl-5',
    drawBoxWrap: 'mt-2.5 pl-5',
    drawBoxH: 'h-[118px]',
    linesWrap: 'mt-3 space-y-4 pl-5',
    lineH: 'h-[18px]',
    mpsBox: 'mb-4 p-3',
    footerPt: 'pt-2.5',
  },
};

export function StudentWorksheetPage({
  worksheet,
  paperOptions = DEFAULT_PAPER_OPTIONS,
  customTitle,
  onCustomTitleChange,
  onSchoolNameChange,
  onTightenToFitOnePage,
  onSwapQuestion,
  onRemixQuestion,
  onEditQuestionPrompt,
  onResetQuestionPrompt,
  onRemoveQuestion,
  canRemoveQuestion = false,
  editedQuestionIndices,
}: StudentWorksheetPageProps) {
  const { outcome, config, questions, instructions, layout, mpsPrompts } =
    worksheet;
  const isLandscape = paperOptions.orientation === 'landscape';
  const spacing = paperOptions.spacing;
  const styles = SPACING_STYLES[spacing];
  const printableHeightPx = getPrintableHeightPx(
    paperOptions.orientation,
    spacing,
    4,
  );
  const columns = resolveQuestionColumns(paperOptions, layout);
  const titleValue = customTitle !== undefined ? customTitle : worksheet.title;
  const displayTitle = titleValue.trim() ? titleValue : worksheet.title;
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks ?? 1), 0);

  const sheetTypographyStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(paperOptions.fontFamily),
    '--sheet-font-size': `${paperOptions.fontSizePt}pt`,
  } as CSSProperties;

  const canTighten =
    Boolean(onTightenToFitOnePage) &&
    (paperOptions.spacing !== 'compact' ||
      paperOptions.answerLines === 'standard');

  const sheetRef = useRef<HTMLElement>(null);
  const [pageBreakOffsets, setPageBreakOffsets] = useState<number[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const questionIdsKey = questions.map((q) => q.id).join('|');

  // Close inline prompt editor when worksheet config or question order/IDs change
  useEffect(() => {
    setEditingIndex(null);
  }, [
    config.outcomeCode,
    config.tier,
    config.questionCount,
    config.seed,
    questionIdsKey,
  ]);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const updateGuides = () => {
      const elRect = el.getBoundingClientRect();
      if (elRect.height === 0 || el.offsetHeight === 0) {
        setPageBreakOffsets((prev) => (prev.length === 0 ? prev : []));
        return;
      }
      const scaleY = elRect.height / el.offsetHeight;
      const headerEl = el.querySelector('header');
      const contentStartY = headerEl
        ? (headerEl.getBoundingClientRect().top - elRect.top) / scaleY
        : parseFloat(getComputedStyle(el).paddingTop) || 0;

      const contentNodes = el.querySelectorAll(
        'header, .exam-section-header, .question-card, .mps-reflection-box, footer',
      );
      let maxContentBottom = contentStartY;
      contentNodes.forEach((node) => {
        const r = node.getBoundingClientRect();
        if (r.height === 0) return;
        const bottom = (r.bottom - elRect.top) / scaleY;
        if (bottom > maxContentBottom) {
          maxContentBottom = bottom;
        }
      });

      const usedContentHeight = maxContentBottom - contentStartY;
      if (usedContentHeight <= printableHeightPx) {
        setPageBreakOffsets((prev) => (prev.length === 0 ? prev : []));
        return;
      }

      const nextOffsets: number[] = [];
      for (
        let offset = printableHeightPx;
        offset < usedContentHeight;
        offset += printableHeightPx
      ) {
        nextOffsets.push(Math.round(contentStartY + offset));
      }
      setPageBreakOffsets((prev) =>
        prev.length === nextOffsets.length &&
        prev.every((v, i) => v === nextOffsets[i])
          ? prev
          : nextOffsets,
      );
    };

    let cancelled = false;
    updateGuides();
    const rafId =
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(updateGuides)
        : undefined;

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) updateGuides();
      });
    }

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        cancelled = true;
        if (rafId !== undefined) cancelAnimationFrame(rafId);
      };
    }
    const observer = new ResizeObserver(updateGuides);
    observer.observe(el);
    return () => {
      cancelled = true;
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [printableHeightPx, questions, columns, paperOptions]);

  return (
    <article
      ref={sheetRef}
      style={sheetTypographyStyle}
      className={`a4-sheet ${isLandscape ? 'a4-landscape' : 'a4-portrait'} a4-spacing-${spacing}`}
      data-orientation={paperOptions.orientation}
      data-columns={columns}
      data-spacing={spacing}
      data-answer-lines={paperOptions.answerLines}
      data-font-family={paperOptions.fontFamily}
      data-font-size-pt={paperOptions.fontSizePt}
      aria-label={`Student Worksheet ${outcome.code}`}
    >
      {/* Screen-only calibrated dashed page-break fold lines */}
      {pageBreakOffsets.map((topPx, idx) => (
        <div
          key={topPx}
          data-testid={`page-break-guide-${idx + 2}`}
          className="no-print pointer-events-none absolute right-0 left-0 z-10 flex items-center"
          style={{ top: `${topPx}px`, fontFamily: 'var(--font-sans)' }}
        >
          <div
            aria-hidden="true"
            className="w-full border-t border-dashed border-[#94A3B8]/85"
          />
          <div className="pointer-events-auto absolute right-3 -translate-y-1/2 flex items-center gap-1.5">
            {idx === 0 && canTighten && (
              <button
                type="button"
                data-testid="tighten-to-fit-btn"
                onClick={onTightenToFitOnePage}
                className="studio-transition rounded bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent ring-1 ring-accent/30 hover:bg-accent hover:text-white"
              >
                Tighten to fit 1 page
              </button>
            )}
            <span className="rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-medium tracking-[0.02em] text-[#64748B] ring-1 ring-[#CBD5E1]/85">
              Page {idx + 2}
            </span>
          </div>
        </div>
      ))}

      {/* Worksheet Header (hidden completely when all header elements are turned OFF) */}
      {(() => {
        const showTitleRow =
          paperOptions.showTopicTitle ||
          paperOptions.showGradeLabel ||
          paperOptions.showDifficultyBadge;
        const showStudentDetailsRow =
          paperOptions.showNameAndClass ||
          paperOptions.showDateField ||
          paperOptions.showQuestionMarks;
        const showHeader =
          paperOptions.showSchoolHeader ||
          showTitleRow ||
          paperOptions.showCodeAndDirections ||
          showStudentDetailsRow;

        if (!showHeader) return null;

        return (
          <header
            className={`shrink-0 border-b-[1.5px] border-[#111111] ${styles.headerPb}`}
          >
            {/* Optional School Name Row */}
            {paperOptions.showSchoolHeader && (
              <div className="mb-1 flex items-start justify-between gap-4">
                <input
                  type="text"
                  value={paperOptions.schoolName}
                  onChange={(e) => onSchoolNameChange?.(e.target.value)}
                  placeholder="School Name"
                  aria-label="School Name"
                  spellCheck={false}
                  className="no-print sheet-inline-input min-w-0 flex-1 text-[1.12em] font-bold tracking-[-0.015em] text-[#111111]"
                />
                <p className="hidden min-w-0 flex-1 text-[1.12em] leading-snug font-bold tracking-[-0.015em] text-[#111111] print:block">
                  {paperOptions.schoolName}
                </p>
              </div>
            )}

            {/* Minimalist Topic Header: Inline-Editable Topic Title + Subtle Grade Label */}
            {showTitleRow && (
              <div className="flex items-baseline justify-between gap-4">
                {paperOptions.showTopicTitle ? (
                  <>
                    <input
                      type="text"
                      value={titleValue}
                      onChange={(e) => onCustomTitleChange?.(e.target.value)}
                      placeholder={worksheet.title}
                      aria-label="Worksheet title"
                      spellCheck={false}
                      className="no-print sheet-inline-input min-w-0 flex-1 text-[1.35em] font-bold tracking-[-0.015em] text-[#111111]"
                    />
                    <h1 className="hidden min-w-0 flex-1 text-[1.35em] leading-snug font-bold tracking-[-0.015em] text-[#111111] print:block">
                      {displayTitle}
                    </h1>
                  </>
                ) : (
                  <div className="min-w-0 flex-1" aria-hidden="true" />
                )}

                {(paperOptions.showGradeLabel ||
                  paperOptions.showDifficultyBadge) && (
                  <div className="flex shrink-0 items-center gap-2">
                    {paperOptions.showGradeLabel && (
                      <span className="text-[0.86em] font-medium text-[#555555]">
                        Grade {outcome.grade}
                      </span>
                    )}
                    {paperOptions.showDifficultyBadge && (
                      <span className="border border-[#111111] px-2 py-0.5 text-[0.78em] font-semibold text-[#111111]">
                        {TIER_LABEL[config.tier]}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Optional NIE Code & Strand Subtitle */}
            {paperOptions.showCodeAndDirections && (
              <p className="mt-0.5 text-[0.82em] text-[#444444]">
                <span className="tabular-nums font-bold text-[#111111]">
                  {outcome.code}
                </span>
                {' · '}Key Stage 2 Mathematics · {outcome.strandName}
              </p>
            )}

            {/* Student Details Row: Optional Name & Class (+ optional Date and Score Box) */}
            {showStudentDetailsRow && (
              <div
                data-testid="student-details-row"
                className={`${styles.detailsMt} flex items-baseline gap-x-4 text-[#111111] ${
                  paperOptions.showDateField || paperOptions.showQuestionMarks
                    ? 'text-[0.86em]'
                    : 'text-[0.9em]'
                }`}
              >
                {paperOptions.showNameAndClass && (
                  <>
                    <div className="flex min-w-0 flex-[2.2] items-baseline gap-2">
                      <span className="shrink-0 font-semibold">Name:</span>
                      <span className="flex-1 border-b border-[#444444]" />
                    </div>
                    <div className="flex min-w-0 flex-[1] items-baseline gap-2">
                      <span className="shrink-0 font-semibold">Class:</span>
                      <span className="flex-1 border-b border-[#444444]" />
                    </div>
                  </>
                )}
                {paperOptions.showDateField && (
                  <div className="flex min-w-0 flex-[1] items-baseline gap-1.5">
                    <span className="shrink-0 font-semibold">Date:</span>
                    <span className="flex-1 border-b border-[#444444]" />
                  </div>
                )}
                {paperOptions.showQuestionMarks && (
                  <div
                    data-testid="student-score-box"
                    className="tabular-nums ml-auto shrink-0 whitespace-nowrap border border-[#111111] px-2 py-0.5 font-semibold"
                  >
                    Score: ____ / {totalMarks}
                  </div>
                )}
              </div>
            )}
          </header>
        );
      })()}

      {/* Optional Directions Strip */}
      {paperOptions.showCodeAndDirections && (
        <p
          className={`${styles.directionsMt} shrink-0 text-[0.9em] leading-snug text-[#111111]`}
        >
          <span className="font-semibold">Directions: </span>
          <ArabicIndicText text={instructions} />
        </p>
      )}

      {/* Question Grid (or Sectioned Multi-Topic Exam Grid) */}
      {(() => {
        const renderQuestionCard = (question: QuestionItem, index: number) => {
          const workspace = question.workspace ?? 'lines';
          const lineCount = resolveAnswerLineCount(
            question.answerLines,
            paperOptions.answerLines,
          );
          const marks = question.marks ?? 1;
          const isEditing = editingIndex === index;
          const isEdited = editedQuestionIndices?.has(index) ?? false;
          const hasQuestionActions = Boolean(
            onRemixQuestion ||
              onSwapQuestion ||
              onEditQuestionPrompt ||
              onRemoveQuestion,
          );

          return (
            <section
              key={question.id}
              className={`question-card group relative flex min-w-0 flex-col justify-between border-t border-[#CCCCCC] ${styles.cardPt}`}
            >
              {/* Screen-only subtle hover controls (AI Remix, Edit, Swap, Remove) */}
              {hasQuestionActions && !isEditing && (
                <div
                  style={{ fontFamily: 'var(--font-sans)' }}
                  className="no-print pointer-events-none absolute top-1 right-0 z-10 flex items-center gap-0.5 rounded-md border border-border bg-white/95 p-0.5 opacity-0 shadow-xs transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-95"
                >
                  {onRemixQuestion && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIndex(null);
                        onRemixQuestion(index);
                      }}
                      aria-label={`AI Remix question ${question.number}`}
                      title="AI Remix this question"
                      data-testid={`remix-question-btn-${index}`}
                      className="studio-transition inline-flex h-6 w-6 items-center justify-center rounded text-accent hover:bg-accent-soft"
                    >
                      <Sparkles className="h-3 w-3" />
                    </button>
                  )}
                  {onEditQuestionPrompt && (
                    <button
                      type="button"
                      onClick={() => setEditingIndex(index)}
                      aria-label={`Edit question ${question.number}`}
                      title="Edit question text"
                      className="studio-transition inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-accent-soft hover:text-accent"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  {onSwapQuestion && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIndex(null);
                        onSwapQuestion(index);
                      }}
                      aria-label={`Swap question ${question.number}`}
                      title="Swap with a new question"
                      className="studio-transition inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-accent-soft hover:text-accent"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                  )}
                  {onRemoveQuestion && (
                    <button
                      type="button"
                      disabled={!canRemoveQuestion}
                      onClick={() => {
                        setEditingIndex(null);
                        onRemoveQuestion(index);
                      }}
                      aria-label={`Remove question ${question.number}`}
                      title={
                        canRemoveQuestion
                          ? 'Remove question'
                          : 'At least 1 question is required'
                      }
                      className="studio-transition inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`tabular-nums shrink-0 font-bold text-[#111111] ${styles.numberText}`}
                  >
                    {question.number}.
                  </span>

                  {isEditing ? (
                    <div className="min-w-0 flex-1">
                      {/* Screen-only inline textarea editor */}
                      <div className="no-print">
                        <textarea
                          value={question.prompt}
                          onChange={(e) =>
                            onEditQuestionPrompt?.(index, e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingIndex(null);
                            }
                          }}
                          rows={Math.max(
                            2,
                            Math.min(6, Math.ceil(question.prompt.length / 52)),
                          )}
                          aria-label={`Edit question ${question.number} text`}
                          autoFocus
                          className={`w-full resize-y rounded border border-accent bg-white px-2 py-1 text-[#111111] focus:outline-none ${styles.promptText}`}
                          style={{ fontFamily: 'inherit' }}
                        />
                        <div
                          style={{ fontFamily: 'var(--font-sans)' }}
                          className="mt-1 flex items-center gap-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => setEditingIndex(null)}
                            className="studio-transition inline-flex items-center gap-1 rounded bg-accent px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-accent-hover"
                          >
                            <Check className="h-3 w-3" />
                            <span>Done</span>
                          </button>
                          {onResetQuestionPrompt && (
                            <button
                              type="button"
                              onClick={() => {
                                onResetQuestionPrompt(index);
                                setEditingIndex(null);
                              }}
                              disabled={!isEdited}
                              className="studio-transition inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:border-border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Print-only mirror so @media print never renders a textarea */}
                      <p
                        className={`hidden min-w-0 text-[#111111] print:block ${styles.promptText}`}
                      >
                        <ArabicIndicText text={question.prompt} />
                      </p>
                    </div>
                  ) : (
                    <p
                      className={`min-w-0 flex-1 text-[#111111] ${styles.promptText}`}
                    >
                      <ArabicIndicText text={question.prompt} />
                    </p>
                  )}

                  {paperOptions.showQuestionMarks && (
                    <span
                      data-testid={`question-marks-${question.number}`}
                      className="tabular-nums shrink-0 whitespace-nowrap text-[0.78em] font-medium text-[#444444]"
                    >
                      [{marks} {marks === 1 ? 'mark' : 'marks'}]
                    </span>
                  )}
                </div>

                {question.dhivehiText && (
                  <div
                    className={`border-r-2 border-[#111111] bg-white pr-3 pl-2 text-right ${styles.dhivehiMt}`}
                  >
                    <p className="text-[1.04em] text-[#111111]">
                      <span className="dhivehi" lang="dv">
                        {question.dhivehiText}
                      </span>
                    </p>
                  </div>
                )}

                {question.visual && (
                  <div
                    className={`min-w-0 overflow-visible ${styles.visualWrap}`}
                  >
                    <QuestionVisualRenderer
                      visual={question.visual}
                      mode="question"
                      spacing={spacing}
                    />
                  </div>
                )}
              </div>

              {/* Dedicated Monochrome Workspace: Drawing Box, Answer Lines, or None */}
              {workspace === 'draw-box' ? (
                <div className={styles.drawBoxWrap}>
                  <div
                    className={`relative w-full rounded-[2px] border border-dashed border-[#9CA3AF] bg-white ${styles.drawBoxH}`}
                    aria-label="Drawing workspace"
                    data-testid="draw-box-workspace"
                  >
                    <span className="pointer-events-none absolute top-1 right-1.5 text-[9px] font-medium text-[#9CA3AF] select-none">
                      Draw here
                    </span>
                  </div>
                  {lineCount > 0 &&
                    question.answerLines &&
                    question.answerLines > 0 && (
                      <div
                        className="mt-1.5 space-y-2"
                        aria-hidden="true"
                        data-testid="answer-lines-workspace"
                      >
                        {Array.from({
                          length: Math.min(lineCount, 2),
                        }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`${styles.lineH} border-b border-[#BDBDBD]`}
                          />
                        ))}
                      </div>
                    )}
                </div>
              ) : workspace === 'lines' && lineCount > 0 ? (
                <div
                  className={styles.linesWrap}
                  aria-hidden="true"
                  data-testid="answer-lines-workspace"
                >
                  {Array.from({ length: lineCount }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`${styles.lineH} border-b border-[#BDBDBD]`}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          );
        };

        const hasSections = questions.some((q) => Boolean(q.sectionTitle));
        if (!hasSections) {
          return (
            <div
              className={`grid flex-1 content-start ${styles.grid} ${
                columns === 2 ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {questions.map((question, index) =>
                renderQuestionCard(question, index),
              )}
            </div>
          );
        }

        const sections: Array<{
          key: string;
          title: string;
          code: string;
          marks: number;
          items: Array<{ question: QuestionItem; index: number }>;
        }> = [];

        questions.forEach((question, index) => {
          const title = question.sectionTitle ?? '';
          const code = question.sectionCode ?? '';
          const last = sections[sections.length - 1];
          if (last && last.title === title && last.code === code) {
            last.items.push({ question, index });
            last.marks += question.marks ?? 1;
          } else {
            sections.push({
              key: `${sections.length}-${code}-${title}`,
              title,
              code,
              marks: question.marks ?? 1,
              items: [{ question, index }],
            });
          }
        });

        return (
          <div className={`flex-1 ${styles.sectionGap}`}>
            {sections.map((section, sectionIdx) => (
              <div key={section.key} className="exam-section">
                {section.title && (
                  <div
                    data-testid={`exam-section-header-${sectionIdx}`}
                    className="exam-section-header flex items-baseline justify-between gap-2 border-b-[1.5px] border-[#111111] pb-1"
                  >
                    <h2 className="text-[0.95em] font-bold tracking-[-0.01em] text-[#111111]">
                      {section.title}
                    </h2>
                    <span className="tabular-nums shrink-0 text-[0.78em] font-semibold text-[#444444]">
                      {section.code}
                      {paperOptions.showQuestionMarks
                        ? ` · ${section.marks} ${section.marks === 1 ? 'mark' : 'marks'}`
                        : ''}
                    </span>
                  </div>
                )}
                <div
                  className={`grid content-start ${styles.sectionGrid} ${
                    columns === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {section.items.map(({ question, index }) =>
                    renderQuestionCard(question, index),
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Optional NIE MPS Reflection Box */}
      {paperOptions.showMpsReflection && (
        <section
          className={`mps-reflection-box shrink-0 border border-[#111111] ${styles.mpsBox}`}
          aria-label="Mathematical Process Skills Reflection"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[#CCCCCC] pb-0.5">
            <h2 className="text-[0.9em] font-bold text-[#111111]">
              Think &amp; Reflect (Mathematical Process Skills)
            </h2>
            <span className="text-[0.86em] text-[#111111]">
              <span className="dhivehi" lang="dv">
                ވިސްނައި ފިކުރުކުރޭ
              </span>
            </span>
          </div>
          <ul className="mt-1.5 space-y-2 text-[0.85em] text-[#111111]">
            {mpsPrompts.slice(0, 2).map((prompt, index) => (
              <li key={index}>
                <p className="leading-tight">
                  <span className="mr-1.5 font-semibold">•</span>
                  <ArabicIndicText text={prompt} />
                </p>
                <div className="mt-2 h-2.5 border-b border-[#BDBDBD]" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Optional Print Footer & Seed */}
      {paperOptions.showFooterAndSeed && (
        <footer
          className={`mt-auto flex shrink-0 items-center justify-between border-t border-[#CCCCCC] text-[0.75em] text-[#444444] ${styles.footerPt}`}
        >
          <span>
            Primary Hisaabu · NIE Revised National Curriculum · Grade{' '}
            {outcome.grade}
          </span>
          <span className="tabular-nums">
            {outcome.code} · {TIER_LABEL[config.tier]} · Seed {config.seed}
          </span>
        </footer>
      )}
    </article>
  );
}
