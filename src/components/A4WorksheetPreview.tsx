import { useEffect, useRef, useState } from 'react';
import { getPrintMarginMm } from '../engine/paperOptions';
import type { GeneratedWorksheet, PaperOptions } from '../engine/types';
import { AnswerKeyPage } from './AnswerKeyPage';
import { StudentWorksheetPage } from './StudentWorksheetPage';

export interface A4WorksheetPreviewProps {
  worksheet: GeneratedWorksheet;
  paperOptions: PaperOptions;
  customTitle: string;
  onCustomTitleChange: (title: string) => void;
  onSchoolNameChange: (name: string) => void;
  onTightenToFitOnePage?: () => void;
  onSwapQuestion?: (index: number) => void;
  onRemixQuestion?: (index: number) => void;
  onEditQuestionPrompt?: (index: number, prompt: string) => void;
  onResetQuestionPrompt?: (index: number) => void;
  onRemoveQuestion?: (index: number) => void;
  canRemoveQuestion?: boolean;
  editedQuestionIndices?: ReadonlySet<number>;
}

/** 210mm at standard 96 CSS DPI = 793.7px */
const A4_PORTRAIT_WIDTH_PX = 794;
/** 297mm at standard 96 CSS DPI = 1122.5px */
const A4_LANDSCAPE_WIDTH_PX = 1123;

export function A4WorksheetPreview({
  worksheet,
  paperOptions,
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
}: A4WorksheetPreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState<number | undefined>(
    undefined,
  );

  const sheetWidthPx =
    paperOptions.orientation === 'landscape'
      ? A4_LANDSCAPE_WIDTH_PX
      : A4_PORTRAIT_WIDTH_PX;
  const marginMm = getPrintMarginMm(paperOptions.spacing);

  useEffect(() => {
    const stageEl = stageRef.current;
    const contentEl = contentRef.current;
    if (!stageEl || !contentEl) return;

    const updateLayout = () => {
      const availableWidth = stageEl.clientWidth - 24;
      const nextScale =
        availableWidth > 0 && availableWidth < sheetWidthPx
          ? Math.max(0.28, availableWidth / sheetWidthPx)
          : 1;
      setScale(nextScale);
      const measuredHeight = Math.max(
        contentEl.scrollHeight,
        contentEl.offsetHeight,
      );
      setContentHeight(measuredHeight * nextScale);
    };

    updateLayout();
    const rafId =
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(updateLayout)
        : undefined;

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (rafId !== undefined) cancelAnimationFrame(rafId);
      };
    }

    const observer = new ResizeObserver(updateLayout);
    observer.observe(stageEl);
    observer.observe(contentEl);
    Array.from(contentEl.children).forEach((child) => observer.observe(child));

    return () => {
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [
    sheetWidthPx,
    worksheet.config.outcomeCode,
    worksheet.config.includeAnswerKey,
    worksheet.config.questionCount,
    worksheet.config.seed,
    worksheet.config.tier,
    worksheet.questions,
    paperOptions.orientation,
    paperOptions.columnLayout,
    paperOptions.spacing,
    paperOptions.answerLines,
    paperOptions.fontFamily,
    paperOptions.fontSizePt,
    paperOptions.showTopicTitle,
    paperOptions.showGradeLabel,
    paperOptions.showNameAndClass,
    paperOptions.startNumber,
    paperOptions.showQuestionMarks,
    paperOptions.showSchoolHeader,
    paperOptions.showDateField,
    paperOptions.showCodeAndDirections,
    paperOptions.showDifficultyBadge,
    paperOptions.showFooterAndSeed,
    paperOptions.showMpsReflection,
  ]);

  return (
    <div ref={stageRef} className="a4-preview-stage w-full overflow-x-hidden print:overflow-visible">
      <style>{`@page { size: A4 ${paperOptions.orientation}; margin: ${marginMm}mm; }`}</style>
      <div
        className="a4-scale-container mx-auto flex items-start justify-center overflow-x-hidden print:overflow-visible"
        style={{
          height: contentHeight ? `${Math.ceil(contentHeight)}px` : undefined,
        }}
      >
        <div
          ref={contentRef}
          className="a4-scale-wrapper flex h-max shrink-0 flex-col items-center gap-8"
          style={{
            width: `${sheetWidthPx}px`,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top center',
          }}
        >
          <StudentWorksheetPage
            worksheet={worksheet}
            paperOptions={paperOptions}
            customTitle={customTitle}
            onCustomTitleChange={onCustomTitleChange}
            onSchoolNameChange={onSchoolNameChange}
            onTightenToFitOnePage={onTightenToFitOnePage}
            onSwapQuestion={onSwapQuestion}
            onRemixQuestion={onRemixQuestion}
            onEditQuestionPrompt={onEditQuestionPrompt}
            onResetQuestionPrompt={onResetQuestionPrompt}
            onRemoveQuestion={onRemoveQuestion}
            canRemoveQuestion={canRemoveQuestion}
            editedQuestionIndices={editedQuestionIndices}
          />
          {worksheet.config.includeAnswerKey && (
            <AnswerKeyPage
              worksheet={worksheet}
              paperOptions={paperOptions}
              customTitle={customTitle}
            />
          )}
        </div>
      </div>
    </div>
  );
}
