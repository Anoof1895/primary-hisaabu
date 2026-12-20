import { useLayoutEffect, useRef, useState } from 'react';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import { MathText } from './MathText';

export interface PrintablePuzzleEdits {
  title?: string;
  directions?: string;
  textOverrides: Record<string, string>;
}

export const EMPTY_PRINTABLE_PUZZLE_EDITS: PrintablePuzzleEdits = {
  textOverrides: {},
};

export function hasPrintablePuzzleEdits(edits: PrintablePuzzleEdits): boolean {
  return (
    edits.title !== undefined ||
    edits.directions !== undefined ||
    Object.keys(edits.textOverrides).length > 0
  );
}

export interface PuzzleSheetEditCallbacks {
  edits?: PrintablePuzzleEdits;
  onEditTitle?: (nextTitle: string) => void;
  onEditDirections?: (nextDirections: string) => void;
  onEditTextOverride?: (key: string, nextValue: string) => void;
  onSchoolNameChange?: (nextSchoolName: string) => void;
}

export interface PuzzleSheetHeaderProps {
  defaultTitle: string;
  gradeAndTierLabel: string;
  subtitle?: string;
  options?: PuzzlePaperOptions;
  customTitle?: string;
  onTitleChange?: (nextTitle: string) => void;
  onSchoolNameChange?: (nextSchoolName: string) => void;
  nameLabel?: string;
  compact?: boolean;
  hideStudentRow?: boolean;
}

/**
 * Shared print-safe customizable header for all 9 printable puzzle sheets.
 * Mirrors StudentWorksheetPage's inline-editable Title & School Header with
 * `@media print` mirror elements so printed PDFs never render form borders.
 */
export function PuzzleSheetHeader({
  defaultTitle,
  gradeAndTierLabel,
  subtitle,
  options = DEFAULT_PUZZLE_PAPER_OPTIONS,
  customTitle,
  onTitleChange,
  onSchoolNameChange,
  nameLabel = 'Name',
  compact = false,
  hideStudentRow = false,
}: PuzzleSheetHeaderProps) {
  const showTitleRow = options.showTitle || options.showGradeAndTier;
  const showStudentRow =
    !hideStudentRow && (options.showNameAndClass || options.showDate);
  const showHeader =
    options.showSchoolHeader || showTitleRow || showStudentRow;

  if (!showHeader) return null;

  const titleValue = customTitle !== undefined ? customTitle : defaultTitle;
  const displayTitle = titleValue.trim() ? titleValue : defaultTitle;

  return (
    <header
      data-testid="puzzle-sheet-header"
      className={`shrink-0 border-b-[1.5px] border-[#111111] ${
        compact ? 'pb-1.5' : 'pb-2'
      }`}
    >
      {/* Optional School Name Header */}
      {options.showSchoolHeader && (
        <div className="mb-1 flex items-start justify-between gap-4">
          <input
            type="text"
            value={options.schoolName}
            onChange={(e) => onSchoolNameChange?.(e.target.value)}
            placeholder="School Name"
            aria-label="Puzzle school name"
            spellCheck={false}
            className="no-print sheet-inline-input min-w-0 flex-1 text-[11.5pt] font-bold tracking-[-0.015em] text-[#111111]"
          />
          <p className="hidden min-w-0 flex-1 text-[11.5pt] leading-snug font-bold tracking-[-0.015em] text-[#111111] print:block">
            {options.schoolName}
          </p>
        </div>
      )}

      {/* Title + Grade/Tier Row */}
      {showTitleRow && (
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0 flex-1">
            {options.showTitle && (
              <>
                <input
                  type="text"
                  value={titleValue}
                  onChange={(e) => onTitleChange?.(e.target.value)}
                  placeholder={defaultTitle}
                  aria-label="Puzzle title"
                  data-testid="puzzle-title-input"
                  spellCheck={false}
                  className={`no-print sheet-inline-input w-full font-bold leading-tight text-[#111111] ${
                    compact ? 'text-[14pt]' : 'text-[15.5pt]'
                  }`}
                />
                <h1
                  data-testid="puzzle-title-print"
                  className={`hidden font-bold leading-tight text-[#111111] print:block ${
                    compact ? 'text-[14pt]' : 'text-[15.5pt]'
                  }`}
                >
                  {displayTitle}
                </h1>
              </>
            )}
            {subtitle && options.showGradeAndTier && (
              <p className="mt-0.5 text-[9pt] text-[#333333]">{subtitle}</p>
            )}
          </div>

          {options.showGradeAndTier && (
            <span
              data-testid="puzzle-grade-tier-badge"
              className="shrink-0 text-[9.5pt] font-semibold text-[#111111]"
            >
              {gradeAndTierLabel}
            </span>
          )}
        </div>
      )}

      {/* Student Name / Class / Optional Date Row */}
      {showStudentRow && (
        <div
          data-testid="puzzle-student-details"
          className={`${compact ? 'mt-1.5' : 'mt-2'} flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[10pt] text-[#111111]`}
        >
          {options.showNameAndClass && (
            <>
              <span className="flex min-w-[140px] flex-[2.2] items-baseline gap-1.5">
                <span className="shrink-0 font-semibold">{nameLabel}:</span>
                <span className="flex-1 border-b border-[#111111]" />
              </span>
              <span className="flex min-w-[84px] flex-[1] items-baseline gap-1.5">
                <span className="shrink-0 font-semibold">Class:</span>
                <span className="flex-1 border-b border-[#111111]" />
              </span>
            </>
          )}
          {options.showDate && (
            <span className="flex min-w-[96px] flex-[1] items-baseline gap-1.5">
              <span className="shrink-0 font-semibold">Date:</span>
              <span className="flex-1 border-b border-[#111111]" />
            </span>
          )}
        </div>
      )}
    </header>
  );
}

/**
 * Shared inline-editable Directions block with print-safe mirror for all 9 printable puzzle sheets.
 */
export function PuzzleSheetDirections({
  defaultDirections,
  customDirections,
  onDirectionsChange,
  options = DEFAULT_PUZZLE_PAPER_OPTIONS,
  label = 'Directions:',
  boxed = false,
  className = '',
}: {
  defaultDirections: string;
  customDirections?: string;
  onDirectionsChange?: (nextDirections: string) => void;
  options?: PuzzlePaperOptions;
  label?: string;
  boxed?: boolean;
  className?: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const value =
    customDirections !== undefined ? customDirections : defaultDirections;
  const displayValue = value.trim() ? value : defaultDirections;

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value]);

  if (!options.showDirections) return null;

  return (
    <div
      data-testid="puzzle-directions-block"
      className={`${
        boxed
          ? 'mt-2.5 rounded border border-[#111111] px-3 py-2'
          : 'mt-2'
      } text-[9.3pt] leading-snug text-[#222222] ${className}`}
    >
      <div className="no-print flex items-baseline gap-1.5">
        <strong className="shrink-0 text-[#111111]">{label}</strong>
        <textarea
          ref={textareaRef}
          value={value}
          rows={Math.max(1, Math.ceil(value.length / 82))}
          spellCheck={false}
          onChange={(e) => onDirectionsChange?.(e.target.value)}
          aria-label="Puzzle directions"
          data-testid="puzzle-directions-input"
          className="sheet-inline-input min-w-0 flex-1 resize-none overflow-hidden leading-snug text-[#222222]"
        />
      </div>
      <p className="hidden leading-snug text-[#222222] print:block">
        <strong className="text-[#111111]">{label}</strong>{' '}
        <MathText text={displayValue} />
      </p>
    </div>
  );
}

/**
 * Shared optional Footer & Seed row (hidden by default matching Worksheets mode).
 */
export function PuzzleSheetFooter({
  leftText,
  rightText,
  options = DEFAULT_PUZZLE_PAPER_OPTIONS,
  className = '',
}: {
  leftText: string;
  rightText: string;
  options?: PuzzlePaperOptions;
  className?: string;
}) {
  if (!options.showFooterAndSeed) return null;

  return (
    <footer
      data-testid="puzzle-sheet-footer"
      className={`mt-2 flex items-center justify-between border-t border-[#cccccc] pt-1.5 text-[8.5pt] text-[#444444] ${className}`}
    >
      <span>{leftText}</span>
      <span className="tabular-nums">{rightText}</span>
    </footer>
  );
}

/**
 * Click-to-edit inline text item for text-based puzzle sheets
 * (Cryptarithms & Riddles, Secret Codebreaker, Cross-Number clues).
 * Renders formatted `<MathText>` at rest & in `@media print`, and switches to
 * a clean borderless `<input>` on click/focus.
 */
export function InlineEditableClue({
  value,
  onChange,
  ariaLabel,
  className = '',
  testId,
}: {
  value: string;
  onChange?: (nextValue: string) => void;
  ariaLabel: string;
  className?: string;
  testId?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const initialValueRef = useRef(value);
  const skipCommitRef = useRef(false);

  if (!onChange) {
    return (
      <span className={className}>
        <MathText text={value} />
      </span>
    );
  }

  const startEditing = () => {
    initialValueRef.current = value;
    setDraft(value);
    skipCommitRef.current = false;
    setEditing(true);
  };

  const commitEdit = () => {
    if (skipCommitRef.current) {
      skipCommitRef.current = false;
      return;
    }
    setEditing(false);
    if (draft !== initialValueRef.current) {
      onChange(draft);
    }
  };

  const cancelEdit = () => {
    skipCommitRef.current = true;
    setDraft(initialValueRef.current);
    setEditing(false);
  };

  if (editing) {
    return (
      <>
        <input
          type="text"
          value={draft}
          autoFocus
          spellCheck={false}
          aria-label={ariaLabel}
          data-testid={testId ? `${testId}-input` : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              skipCommitRef.current = true;
              setEditing(false);
              if (draft !== initialValueRef.current) {
                onChange(draft);
              }
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancelEdit();
            }
          }}
          className={`no-print sheet-inline-input w-full ${className}`}
        />
        <span className={`hidden print:inline ${className}`}>
          <MathText text={draft} />
        </span>
      </>
    );
  }

  const isEmpty = value.trim().length === 0;

  return (
    <span
      role="button"
      tabIndex={0}
      title="Click to edit"
      aria-label={ariaLabel}
      data-testid={testId}
      onClick={startEditing}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startEditing();
        }
      }}
      className={`cursor-text rounded-[3px] border border-dashed px-0.5 -mx-0.5 hover:border-[#b8c4ce] hover:bg-[#f6f8fa] print:border-transparent print:bg-transparent ${
        isEmpty
          ? 'inline-block min-w-[5.5rem] border-[#d0d7de]'
          : 'border-transparent'
      } ${className}`}
    >
      {isEmpty ? (
        <span className="italic text-[#7a8794] print:hidden">
          Click to add…
        </span>
      ) : (
        <MathText text={value} />
      )}
    </span>
  );
}
