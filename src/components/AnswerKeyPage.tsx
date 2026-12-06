import { type CSSProperties, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PAPER_OPTIONS,
  getPrintableHeightPx,
  getSheetFontFamilyCss,
} from '../engine/paperOptions';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  PaperOptions,
  QuestionItem,
} from '../engine/types';
import { ArabicIndicText } from './puzzles/MathText';
import { QuestionVisualRenderer } from './visuals/QuestionVisualRenderer';

export interface AnswerKeyPageProps {
  worksheet: GeneratedWorksheet;
  paperOptions?: PaperOptions;
  customTitle?: string;
}

const TIER_LABEL: Record<DifficultyTier, string> = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
};

export function AnswerKeyPage({
  worksheet,
  paperOptions = DEFAULT_PAPER_OPTIONS,
  customTitle,
}: AnswerKeyPageProps) {
  const { outcome, config, questions } = worksheet;
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks ?? 1), 0);
  const isLandscape = paperOptions.orientation === 'landscape';
  const spacing = paperOptions.spacing;
  const printableHeightPx = getPrintableHeightPx(
    paperOptions.orientation,
    spacing,
    4,
  );
  const displayTitle =
    customTitle && customTitle.trim() ? customTitle.trim() : worksheet.title;
  const showSchool =
    paperOptions.showSchoolHeader && paperOptions.schoolName.trim().length > 0;

  const sheetTypographyStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(paperOptions.fontFamily),
    '--sheet-font-size': `${paperOptions.fontSizePt}pt`,
  } as CSSProperties;

  const sheetRef = useRef<HTMLElement>(null);
  const [pageBreakOffsets, setPageBreakOffsets] = useState<number[]>([]);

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
        : 0;

      const contentNodes = el.querySelectorAll(
        'header, .exam-section-header, .answer-key-item, .mps-reflection-box, footer',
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
  }, [
    printableHeightPx,
    questions,
    paperOptions.orientation,
    spacing,
    paperOptions.fontFamily,
    paperOptions.fontSizePt,
  ]);

  return (
    <article
      ref={sheetRef}
      style={sheetTypographyStyle}
      className={`a4-sheet answer-key-page ${
        isLandscape ? 'a4-landscape' : 'a4-portrait'
      } a4-spacing-${spacing}`}
      data-orientation={paperOptions.orientation}
      data-spacing={spacing}
      data-font-family={paperOptions.fontFamily}
      data-font-size-pt={paperOptions.fontSizePt}
      aria-label={`Teacher Answer Key ${outcome.code}`}
    >
      {/* Screen-only calibrated dashed page-break guide lines */}
      {pageBreakOffsets.map((topPx, idx) => (
        <div
          key={topPx}
          aria-hidden="true"
          className="no-print pointer-events-none absolute right-0 left-0 z-10 flex items-center"
          style={{ top: `${topPx}px`, fontFamily: 'var(--font-sans)' }}
        >
          <div className="w-full border-t border-dashed border-[#94A3B8]/85" />
          <span className="absolute right-3 -translate-y-1/2 rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-medium tracking-[0.02em] text-[#64748B] ring-1 ring-[#CBD5E1]/85">
            Page {idx + 2}
          </span>
        </div>
      ))}

      {/* Teacher Answer Key Header */}
      <header className="shrink-0 border-b-[1.5px] border-[#111111] pb-2.5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[0.8em] font-bold tracking-[0.06em] text-[#111111] uppercase">
              Teacher Answer Key
            </p>
            <h2 className="mt-0.5 text-[1.2em] font-bold text-[#111111]">
              {worksheet.isMultiTopic
                ? displayTitle
                : `${outcome.code}: ${displayTitle}`}
            </h2>
            <p className="mt-0.5 text-[0.84em] text-[#444444]">
              {showSchool ? `${paperOptions.schoolName.trim()} · ` : ''}Grade{' '}
              {outcome.grade} · {outcome.strandName} ({outcome.subStrand})
              {worksheet.isMultiTopic ? ` · ${outcome.code}` : ''}
            </p>
          </div>

          <div className="shrink-0 text-right text-[0.8em] text-[#111111]">
            <div className="inline-block border border-[#111111] px-2 py-0.5 font-semibold">
              {TIER_LABEL[config.tier]}
            </div>
            <p className="tabular-nums mt-0.5 font-semibold">
              Seed: {config.seed}
            </p>
            <p className="tabular-nums text-[#444444]">
              {questions.length} questions · {totalMarks} marks
            </p>
          </div>
        </div>
      </header>

      {/* Answer List (Grouped by Part/NIE Code for Multi-Topic Exams) */}
      {(() => {
        const renderAnswerCard = (question: QuestionItem) => (
          <section
            key={question.id}
            className="answer-key-item min-w-0 border-t border-[#CCCCCC] pt-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="tabular-nums text-[0.92em] font-bold text-[#111111]">
                Question {question.number}
              </span>
              {question.marks && (
                <span className="tabular-nums text-[0.78em] text-[#444444]">
                  {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[0.94em] leading-snug font-bold text-[#111111]">
              <ArabicIndicText text={question.answer} />
            </p>
            {question.visual && (
              <div className="mt-1.5 min-w-0">
                <QuestionVisualRenderer
                  visual={question.visual}
                  mode="answer"
                  spacing={spacing}
                />
              </div>
            )}
            {question.workingSteps && question.workingSteps.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-[0.84em] leading-snug text-[#444444]">
                {question.workingSteps.map((step, idx) => (
                  <li key={idx}>
                    • <ArabicIndicText text={step} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );

        const isGrouped =
          Boolean(worksheet.isMultiTopic) ||
          questions.some((q) => Boolean(q.sectionTitle || q.sectionCode));

        if (!isGrouped) {
          return (
            <div className="mt-3 mb-4 grid flex-1 content-start grid-cols-2 gap-x-6 gap-y-3">
              {questions.map(renderAnswerCard)}
            </div>
          );
        }

        const groups: Array<{
          key: string;
          title: string;
          code: string;
          marks: number;
          items: QuestionItem[];
        }> = [];

        questions.forEach((question) => {
          const code = question.sectionCode ?? outcome.code;
          const title = question.sectionTitle ?? code;
          const last = groups[groups.length - 1];
          if (last && last.title === title && last.code === code) {
            last.items.push(question);
            last.marks += question.marks ?? 1;
          } else {
            groups.push({
              key: `${groups.length}-${code}-${title}`,
              title,
              code,
              marks: question.marks ?? 1,
              items: [question],
            });
          }
        });

        return (
          <div className="mt-3 mb-4 flex-1 space-y-3.5">
            {groups.map((group, groupIdx) => (
              <div key={group.key} className="exam-section">
                <div
                  data-testid={`answer-key-section-${groupIdx}`}
                  className="exam-section-header flex items-baseline justify-between gap-2 border-b-[1.5px] border-[#111111] pb-1"
                >
                  <h3 className="text-[0.9em] font-bold text-[#111111]">
                    {group.title}
                  </h3>
                  <span className="tabular-nums shrink-0 text-[0.78em] font-semibold text-[#444444]">
                    {group.code} · {group.marks}{' '}
                    {group.marks === 1 ? 'mark' : 'marks'}
                  </span>
                </div>
                <div className="mt-2 grid content-start grid-cols-2 gap-x-6 gap-y-3">
                  {group.items.map(renderAnswerCard)}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Official NIE Outcome & Indicators Reference */}
      {worksheet.isMultiTopic &&
      worksheet.includedOutcomes &&
      worksheet.includedOutcomes.length > 0 ? (
        <section className="mps-reflection-box mb-3 shrink-0 border border-[#CCCCCC] p-2.5">
          <h3 className="text-[0.84em] font-bold text-[#111111]">
            NIE Syllabus Outcomes Covered ({worksheet.includedOutcomes.length})
          </h3>
          <ul className="mt-1 space-y-0.5 text-[0.8em] leading-snug text-[#444444]">
            {worksheet.includedOutcomes.map((item) => (
              <li key={item.code}>
                <span className="tabular-nums font-semibold text-[#111111]">
                  {item.code}:
                </span>{' '}
                {item.outcomeText}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="mps-reflection-box mb-3 shrink-0 border border-[#CCCCCC] p-2.5">
          <h3 className="text-[0.84em] font-bold text-[#111111]">
            NIE Syllabus Reference ({outcome.code})
          </h3>
          <p className="mt-0.5 text-[0.84em] leading-snug text-[#111111]">
            {outcome.outcomeText}
          </p>
          {outcome.indicators.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 text-[0.8em] leading-snug text-[#444444]">
              {outcome.indicators.map((ind) => (
                <li key={ind.code}>
                  <span className="tabular-nums font-semibold text-[#111111]">
                    {ind.code}:
                  </span>{' '}
                  {ind.text}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Footer */}
      <footer className="mt-auto flex shrink-0 items-center justify-between border-t border-[#CCCCCC] pt-2 text-[0.75em] text-[#444444]">
        <span>Teacher Copy · Do not distribute with student sheet</span>
        <span className="tabular-nums">
          {outcome.code} · {TIER_LABEL[config.tier]} · Seed {config.seed}
        </span>
      </footer>
    </article>
  );
}
