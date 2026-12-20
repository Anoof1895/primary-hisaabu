import { AlertTriangle, Check, Plus, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  getEffectiveCellFlag,
  parseScoreInput,
} from '../../engine/markbookCalc';
import type {
  ClassSummary,
  MarkbookClass,
  MarkbookStudent,
  MarkbookTest,
  StudentTier,
} from '../../engine/markbookTypes';

export interface MarkbookGridProps {
  markbook: MarkbookClass;
  summary: ClassSummary;
  onUpdateScore: (
    studentId: string,
    testId: string,
    score: number | null,
  ) => void;
  onVerifyCell: (studentId: string, testId: string) => void;
  onUpdateStudentName: (studentId: string, name: string) => void;
  onDeleteStudent: (studentId: string) => void;
  onUpdateTestLabel: (testId: string, label: string) => void;
  onUpdateTestMaxMarks: (testId: string, maxMarks: number) => void;
  onDeleteTest?: (testId: string) => void;
  onAddStudent?: () => void;
  focusCellRequest?: { studentId: string; testId: string; nonce: number } | null;
  focusStudentRequest?: { studentId: string; nonce: number } | null;
  focusTestRequest?: { testId: string; nonce: number } | null;
  compact?: boolean;
  showTierColumn?: boolean;
}

const TIER_STYLES: Record<StudentTier, string> = {
  Support: 'bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]',
  Core: 'bg-accent-soft text-accent-hover border border-[#c5dfef]',
  Challenge: 'bg-ready-bg text-ready border border-[#b7e2ce]',
};

interface ScoreCellInputProps {
  student: MarkbookStudent;
  test: MarkbookTest;
  rowIndex: number;
  colIndex: number;
  totalRows: number;
  totalCols: number;
  registerRef: (key: string, el: HTMLInputElement | null) => void;
  focusCell: (rowIdx: number, colIdx: number) => void;
  onCommit: (score: number | null) => void;
  onVerify: () => void;
}

function MaxMarksInput({
  value,
  label,
  onCommit,
}: {
  value: number;
  label: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);
  const skipCommitRef = useRef(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setDraft(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(500, parsed);
    if (clamped !== value) {
      onCommit(clamped);
    }
    setDraft(String(clamped));
  };

  return (
    <input
      type="number"
      min={1}
      max={500}
      step="any"
      value={draft}
      aria-label={`Marks out of for test ${label}`}
      onChange={(e) => {
        skipCommitRef.current = false;
        setDraft(e.target.value);
      }}
      onFocus={(e) => {
        skipCommitRef.current = false;
        setIsFocused(true);
        e.currentTarget.select();
      }}
      onBlur={() => {
        setIsFocused(false);
        if (skipCommitRef.current) {
          skipCommitRef.current = false;
          return;
        }
        commitDraft();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitDraft();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          skipCommitRef.current = true;
          setDraft(String(value));
          e.currentTarget.blur();
        }
      }}
      className="tabular-nums h-8 w-full min-w-[52px] bg-transparent px-1 text-center text-[13px] font-semibold text-ink-muted focus:bg-surface-elevated focus:text-ink focus:ring-2 focus:ring-inset focus:ring-accent focus:outline-none"
    />
  );
}

function ScoreCellInput({
  student,
  test,
  rowIndex,
  colIndex,
  totalRows,
  totalCols,
  registerRef,
  focusCell,
  onCommit,
  onVerify,
}: ScoreCellInputProps) {
  const score = student.scores[test.id] ?? null;
  const flag = getEffectiveCellFlag(student, test);
  const displayValue = score === null ? '-' : String(score);

  const [draft, setDraft] = useState<string>(displayValue);
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [invalidFlash, setInvalidFlash] = useState(false);
  const [tooltipCoords, setTooltipCoords] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const skipCommitRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const tdRef = useRef<HTMLTableCellElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setDraft(displayValue);
    }
  }, [displayValue, isFocused]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const showTooltip = Boolean(flag && (isHovered || isFocused));

  useLayoutEffect(() => {
    if (!showTooltip || !tdRef.current) {
      setTooltipCoords(null);
      return;
    }

    const updatePosition = () => {
      const el = tdRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setTooltipCoords(null);
        return;
      }
      const tooltipWidth = 224;
      const estimatedHeight = 96;
      const margin = 12;
      const left = Math.max(
        margin,
        Math.min(
          rect.left + rect.width / 2 - tooltipWidth / 2,
          window.innerWidth - tooltipWidth - margin,
        ),
      );
      const placeBelow = rowIndex < 2 || rect.top < estimatedHeight + margin;
      const top = placeBelow
        ? Math.min(rect.bottom + 6, window.innerHeight - estimatedHeight - margin)
        : Math.max(margin, rect.top - estimatedHeight - 6);
      setTooltipCoords({ top, left });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [showTooltip, rowIndex]);

  const commitDraft = () => {
    const parsed = parseScoreInput(draft);
    if (parsed === 'invalid') {
      setDraft(displayValue);
      setInvalidFlash(true);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setInvalidFlash(false);
        flashTimerRef.current = null;
      }, 1200);
      return;
    }
    if (parsed !== score) {
      onCommit(parsed);
    } else {
      setDraft(parsed === null ? '-' : String(parsed));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitDraft();
      const nextRow = e.shiftKey ? rowIndex - 1 : rowIndex + 1;
      if (nextRow >= 0 && nextRow < totalRows) {
        focusCell(nextRow, colIndex);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      commitDraft();
      if (rowIndex + 1 < totalRows) {
        focusCell(rowIndex + 1, colIndex);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      commitDraft();
      if (rowIndex - 1 >= 0) {
        focusCell(rowIndex - 1, colIndex);
      }
    } else if (e.key === 'ArrowRight') {
      const el = e.currentTarget;
      if (el.selectionStart === el.value.length && colIndex + 1 < totalCols) {
        e.preventDefault();
        commitDraft();
        focusCell(rowIndex, colIndex + 1);
      }
    } else if (e.key === 'ArrowLeft') {
      const el = e.currentTarget;
      if (el.selectionStart === 0 && colIndex - 1 >= 0) {
        e.preventDefault();
        commitDraft();
        focusCell(rowIndex, colIndex - 1);
      }
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      skipCommitRef.current = true;
      setDraft(displayValue);
      e.currentTarget.blur();
    }
  };

  const fallbackAlignClass =
    colIndex === 0
      ? 'left-0'
      : colIndex === totalCols - 1
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <td
      ref={tdRef}
      className={`relative border-r border-b border-border p-0 text-center ${
        flag
          ? 'bg-[#fef3c7]/80'
          : 'bg-surface-elevated group-hover/row:bg-[#f1f7fb]'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
    >
      <input
        ref={(el) => registerRef(`${rowIndex}:${colIndex}`, el)}
        type="text"
        inputMode="decimal"
        size={1}
        value={draft}
        aria-label={`${student.name || `Student ${student.rollNo}`}, Test ${test.label}`}
        aria-invalid={invalidFlash || undefined}
        data-testid={`score-cell-${student.id}-${test.id}`}
        data-flagged={flag ? 'true' : 'false'}
        onChange={(e) => {
          skipCommitRef.current = false;
          setDraft(e.target.value);
        }}
        onFocus={(e) => {
          skipCommitRef.current = false;
          setIsFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          if (skipCommitRef.current) {
            skipCommitRef.current = false;
            return;
          }
          commitDraft();
        }}
        onKeyDown={handleKeyDown}
        className={`tabular-nums studio-transition h-9 w-full min-w-[52px] scroll-mt-20 bg-transparent px-1 text-center text-[13.5px] focus:outline-none ${
          invalidFlash
            ? 'bg-[#fef2f2] font-medium text-[#991b1b] ring-2 ring-inset ring-red-400'
            : flag
              ? 'font-semibold text-[#92400e] ring-1 ring-inset ring-[#d97706] focus:bg-[#fffbeb] focus:ring-2'
              : score === null
                ? 'text-ink-muted/70 focus:bg-accent-soft/60 focus:text-ink focus:ring-2 focus:ring-inset focus:ring-accent'
                : 'font-medium text-ink focus:bg-accent-soft/60 focus:ring-2 focus:ring-inset focus:ring-accent'
        }`}
      />

      {flag && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#d97706]"
        />
      )}

      {showTooltip && flag && (
        <div
          role="tooltip"
          style={
            tooltipCoords
              ? {
                  position: 'fixed',
                  top: tooltipCoords.top,
                  left: tooltipCoords.left,
                }
              : undefined
          }
          className={`z-50 w-56 rounded-lg border border-[#d97706]/40 bg-[#fffbeb] p-2.5 text-left shadow-lg ${
            tooltipCoords
              ? ''
              : `absolute ${fallbackAlignClass} ${
                  rowIndex < 2 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                }`
          }`}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="flex items-start gap-1.5 text-[12px] leading-snug text-[#78350f]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b45309]" />
            <span>{flag.reason}</span>
          </div>
          <button
            type="button"
            onClick={onVerify}
            className="studio-transition mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md bg-[#b45309] px-2 py-1 text-[12px] font-semibold text-white hover:bg-[#92400e] focus:outline-none focus:ring-2 focus:ring-[#92400e]/40"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Mark Verified</span>
          </button>
        </div>
      )}
    </td>
  );
}

export function MarkbookGrid({
  markbook,
  summary,
  onUpdateScore,
  onVerifyCell,
  onUpdateStudentName,
  onDeleteStudent,
  onUpdateTestLabel,
  onUpdateTestMaxMarks,
  onDeleteTest,
  onAddStudent,
  focusCellRequest,
  focusStudentRequest,
  focusTestRequest,
  compact = false,
  showTierColumn = true,
}: MarkbookGridProps) {
  const cellRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const studentNameRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const testLabelRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const registerRef = (key: string, el: HTMLInputElement | null) => {
    if (el) {
      cellRefs.current.set(key, el);
    } else {
      cellRefs.current.delete(key);
    }
  };

  const registerStudentNameRef = (
    studentId: string,
    el: HTMLInputElement | null,
  ) => {
    if (el) {
      studentNameRefs.current.set(studentId, el);
    } else {
      studentNameRefs.current.delete(studentId);
    }
  };

  const registerTestLabelRef = (testId: string, el: HTMLInputElement | null) => {
    if (el) {
      testLabelRefs.current.set(testId, el);
    } else {
      testLabelRefs.current.delete(testId);
    }
  };

  const focusCell = (rowIdx: number, colIdx: number) => {
    const el = cellRefs.current.get(`${rowIdx}:${colIdx}`);
    if (el) {
      el.scrollIntoView?.({ block: 'nearest', inline: 'center' });
      el.focus();
      el.select();
    }
  };

  useEffect(() => {
    if (!focusCellRequest) return;
    const rowIdx = markbook.students.findIndex(
      (s) => s.id === focusCellRequest.studentId,
    );
    const colIdx = markbook.tests.findIndex(
      (t) => t.id === focusCellRequest.testId,
    );
    if (rowIdx >= 0 && colIdx >= 0) {
      focusCell(rowIdx, colIdx);
    }
  }, [focusCellRequest, markbook.students, markbook.tests]);

  useEffect(() => {
    if (!focusStudentRequest) return;
    const el = studentNameRefs.current.get(focusStudentRequest.studentId);
    if (el) {
      el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      el.focus();
      el.select();
    }
  }, [focusStudentRequest]);

  useEffect(() => {
    if (!focusTestRequest) return;
    const el = testLabelRefs.current.get(focusTestRequest.testId);
    if (el) {
      el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      el.focus();
      el.select();
    }
  }, [focusTestRequest]);

  const totalMaxPossible = markbook.tests.reduce(
    (sum, test) => sum + test.maxMarks,
    0,
  );
  const stickyNoWidthClass =
    'w-[36px] min-w-[36px] max-w-[36px] sm:w-[46px] sm:min-w-[46px] sm:max-w-[46px]';
  const stickyNameWidthClass = compact
    ? 'w-[138px] min-w-[138px] max-w-[148px] sm:w-auto sm:min-w-[155px] sm:max-w-none'
    : 'w-[145px] min-w-[145px] max-w-[155px] sm:w-auto sm:min-w-[185px] sm:max-w-none';
  const stickyNameInnerWidthClass = compact
    ? 'w-[138px] max-w-[148px] sm:w-auto sm:max-w-none'
    : 'w-[145px] max-w-[155px] sm:w-auto sm:max-w-none';
  const stickyDividerClass =
    'border-r border-r-border-strong shadow-[inset_-1px_0_0_var(--color-border-strong),2px_0_4px_-2px_rgba(15,36,55,0.12)]';
  const scrollContainerClass = compact
    ? 'overflow-x-auto'
    : 'max-h-[calc(100dvh-230px)] overflow-auto print:max-h-none print:overflow-visible';
  const headRow1StickyClass = compact ? '' : 'sticky top-0 z-20';
  const headRow1CornerStickyClass = compact ? 'z-20' : 'top-0 z-30';
  const headRow2StickyClass = compact ? '' : 'sticky top-[40px] z-20';
  const headRow2CornerStickyClass = compact ? 'z-20' : 'top-[40px] z-30';

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-xs">
      <div
        data-testid="markbook-grid-scroll"
        className={scrollContainerClass}
      >
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            {/* Row 1: Column Labels */}
            <tr className="h-10 bg-surface text-ink">
              <th
                scope="col"
                className={`sticky left-0 ${headRow1CornerStickyClass} h-10 ${stickyNoWidthClass} whitespace-nowrap border-r border-b border-border bg-surface px-1 py-0 text-center text-[12.5px] font-semibold text-ink-muted sm:px-2 sm:text-[13px]`}
              >
                No.
              </th>
              <th
                scope="col"
                className={`sticky left-[36px] ${headRow1CornerStickyClass} h-10 ${stickyNameWidthClass} ${stickyDividerClass} whitespace-nowrap border-b border-b-border bg-surface px-1.5 py-0 text-[12.5px] font-semibold text-ink sm:left-[46px] sm:px-3 sm:text-[13px]`}
              >
                Student Name
              </th>

              {markbook.tests.map((test) => {
                const canDeleteTest = Boolean(
                  onDeleteTest && markbook.tests.length > 1,
                );
                return (
                  <th
                    key={test.id}
                    scope="col"
                    className={`group relative ${headRow1StickyClass} h-10 border-r border-b border-border bg-surface px-1 py-0 text-center ${
                      canDeleteTest ? 'min-w-[60px] sm:min-w-[56px]' : 'min-w-[54px]'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-0.5">
                      <input
                        ref={(el) => registerTestLabelRef(test.id, el)}
                        type="text"
                        size={1}
                        value={test.label}
                        aria-label={`Test ${test.label} label`}
                        spellCheck={false}
                        onChange={(e) =>
                          onUpdateTestLabel(test.id, e.target.value)
                        }
                        className="tabular-nums w-full min-w-0 flex-1 rounded bg-transparent px-0.5 py-0.5 text-center text-[13px] font-semibold text-ink focus:bg-surface-elevated focus:ring-1 focus:ring-accent focus:outline-none"
                      />
                      {canDeleteTest && onDeleteTest && (
                        <button
                          type="button"
                          onClick={() => onDeleteTest(test.id)}
                          title={`Remove test column ${test.label}`}
                          aria-label={`Remove test column ${test.label}`}
                          className="studio-transition shrink-0 rounded p-0.5 text-ink-muted/65 opacity-60 hover:bg-border/60 hover:text-[#991b1b] focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}

              <th
                scope="col"
                className={`${headRow1StickyClass} h-10 min-w-[66px] whitespace-nowrap border-r border-b border-border bg-[#f2f5f6] px-2.5 py-0 text-right text-[13px] font-semibold text-ink sm:min-w-[56px] sm:px-2`}
              >
                Total
              </th>
              <th
                scope="col"
                className={`${headRow1StickyClass} h-10 min-w-[74px] whitespace-nowrap border-r border-b border-border bg-[#f2f5f6] px-2.5 py-0 text-center text-[13px] font-semibold text-ink sm:min-w-[74px] sm:px-2`}
              >
                Attended
              </th>
              <th
                scope="col"
                className={`${headRow1StickyClass} h-10 min-w-[62px] whitespace-nowrap border-r border-b border-border bg-[#f2f5f6] px-2.5 py-0 text-right text-[13px] font-semibold text-ink sm:min-w-[52px] sm:px-2`}
              >
                Avg
              </th>
              <th
                scope="col"
                className={`${headRow1StickyClass} h-10 min-w-[62px] whitespace-nowrap ${showTierColumn ? 'border-r' : ''} border-b border-border bg-[#f2f5f6] px-2.5 py-0 text-right text-[13px] font-semibold text-ink sm:min-w-[52px] sm:px-2`}
              >
                %
              </th>
              {showTierColumn && (
                <th
                  scope="col"
                  className={`${headRow1StickyClass} h-10 min-w-[96px] whitespace-nowrap border-b border-border bg-[#f2f5f6] px-2.5 py-0 text-center text-[13px] font-semibold text-ink sm:min-w-[90px] sm:px-2`}
                >
                  Tier
                </th>
              )}
            </tr>

            {/* Row 2: Editable Marks out of row */}
            <tr className="bg-surface text-ink-muted">
              <th
                colSpan={2}
                scope="row"
                className={`sticky left-0 ${headRow2CornerStickyClass} ${stickyDividerClass} border-b border-b-border-strong bg-surface px-2 py-1.5 text-right text-[12.5px] font-medium text-ink-muted sm:px-3 sm:text-[13px]`}
              >
                Marks out of
              </th>
              {markbook.tests.map((test) => (
                <td
                  key={test.id}
                  className={`${headRow2StickyClass} border-r border-b border-border-strong bg-[#f9fafb] p-0 text-center`}
                >
                  <MaxMarksInput
                    value={test.maxMarks}
                    label={test.label}
                    onCommit={(val) => onUpdateTestMaxMarks(test.id, val)}
                  />
                </td>
              ))}
              <td
                className={`tabular-nums ${headRow2StickyClass} border-r border-b border-border-strong bg-[#f6f7f9] px-2.5 py-1.5 text-right text-[13px] font-semibold text-ink-muted sm:px-2`}
              >
                {totalMaxPossible}
              </td>
              <td
                className={`tabular-nums ${headRow2StickyClass} border-r border-b border-border-strong bg-[#f6f7f9] px-2.5 py-1.5 text-center text-[13px] text-ink-muted sm:px-2`}
              >
                {markbook.tests.length}
              </td>
              <td
                colSpan={showTierColumn ? 3 : 2}
                className={`${headRow2StickyClass} border-b border-border-strong bg-[#f6f7f9] px-2.5 py-1.5 text-center text-[12.5px] text-ink-muted sm:px-2`}
              >
                Auto-calculated
              </td>
            </tr>
          </thead>

          <tbody>
            {markbook.students.length === 0 ? (
              <tr>
                <td
                  colSpan={markbook.tests.length + (showTierColumn ? 7 : 6)}
                  className="px-6 py-10 text-center text-[14px] text-ink-muted"
                >
                  <p>No students in this class yet.</p>
                  {onAddStudent && (
                    <button
                      type="button"
                      onClick={onAddStudent}
                      className="studio-transition mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-ink hover:border-border-strong hover:bg-stage/40"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add first student</span>
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              markbook.students.map((student, rowIndex) => {
                const stats = summary.studentStatsById[student.id];
                return (
                  <tr
                    key={student.id}
                    className="group/row bg-surface-elevated"
                  >
                    <td
                      className={`tabular-nums sticky left-0 z-10 ${stickyNoWidthClass} border-r border-b border-border bg-surface-elevated px-1 py-1.5 text-center text-[12.5px] text-ink-muted group-hover/row:bg-[#f1f7fb] sm:px-2.5 sm:text-[13px]`}
                    >
                      {student.rollNo}
                    </td>

                    <td
                      className={`sticky left-[36px] z-10 ${stickyNameWidthClass} ${stickyDividerClass} border-b border-b-border bg-surface-elevated p-0 group-hover/row:bg-[#f1f7fb] sm:left-[46px]`}
                    >
                      <div
                        className={`flex ${stickyNameInnerWidthClass} items-center overflow-hidden`}
                      >
                        <input
                          ref={(el) => registerStudentNameRef(student.id, el)}
                          type="text"
                          size={1}
                          value={student.name}
                          spellCheck={false}
                          title={student.name || undefined}
                          placeholder={`Student ${student.rollNo}`}
                          aria-label={`Student ${student.rollNo} name`}
                          onChange={(e) =>
                            onUpdateStudentName(student.id, e.target.value)
                          }
                          className="h-9 w-full min-w-0 flex-1 scroll-mt-20 truncate text-ellipsis bg-transparent px-1.5 text-[12.5px] font-medium text-ink placeholder:text-ink-muted/50 focus:bg-accent-soft/50 focus:outline-none sm:px-3 sm:text-[13.5px]"
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(student.id)}
                          title={`Remove ${student.name || `Student ${student.rollNo}`}`}
                          aria-label={`Remove ${student.name || `Student ${student.rollNo}`}`}
                          className="studio-transition mr-0.5 shrink-0 rounded p-1 text-ink-muted/65 opacity-60 hover:bg-stage hover:text-[#991b1b] focus:opacity-100 sm:mr-1.5 sm:opacity-0 sm:group-hover/row:opacity-100 sm:focus:opacity-100"
                        >
                          <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </div>
                    </td>

                    {markbook.tests.map((test, colIndex) => (
                      <ScoreCellInput
                        key={test.id}
                        student={student}
                        test={test}
                        rowIndex={rowIndex}
                        colIndex={colIndex}
                        totalRows={markbook.students.length}
                        totalCols={markbook.tests.length}
                        registerRef={registerRef}
                        focusCell={focusCell}
                        onCommit={(nextScore) =>
                          onUpdateScore(student.id, test.id, nextScore)
                        }
                        onVerify={() => onVerifyCell(student.id, test.id)}
                      />
                    ))}

                    <td className="tabular-nums border-r border-b border-border bg-surface/65 px-2.5 py-1.5 text-right text-[13.5px] font-semibold text-ink group-hover/row:bg-[#eef4f8] sm:px-2">
                      {stats ? stats.totalMarks : 0}
                    </td>
                    <td className="tabular-nums border-r border-b border-border bg-surface/65 px-2.5 py-1.5 text-center text-[13px] text-ink-muted group-hover/row:bg-[#eef4f8] sm:px-2">
                      {stats
                        ? `${stats.testsAttempted}/${markbook.tests.length}`
                        : `0/${markbook.tests.length}`}
                    </td>
                    <td className="tabular-nums border-r border-b border-border bg-surface/65 px-2.5 py-1.5 text-right text-[13.5px] font-medium text-ink group-hover/row:bg-[#eef4f8] sm:px-2">
                      {stats && stats.avgAttended !== null
                        ? stats.avgAttended.toFixed(1)
                        : '-'}
                    </td>
                    <td
                      className={`tabular-nums ${showTierColumn ? 'border-r' : ''} border-b border-border bg-surface/65 px-2.5 py-1.5 text-right text-[13.5px] font-medium text-ink group-hover/row:bg-[#eef4f8] sm:px-2`}
                    >
                      {stats && stats.percentage !== null
                        ? `${Math.round(stats.percentage)}%`
                        : '-'}
                    </td>
                    {showTierColumn && (
                      <td className="border-b border-border bg-surface/65 px-2 py-1.5 text-center group-hover/row:bg-[#eef4f8] sm:px-1.5">
                        {stats?.tier ? (
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold sm:px-2 ${TIER_STYLES[stats.tier]}`}
                          >
                            {stats.tier}
                          </span>
                        ) : (
                          <span className="text-[13px] text-ink-muted">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>

          {markbook.students.length > 0 && (
            <tfoot>
              <tr className="bg-surface font-medium text-ink">
                <td
                  colSpan={2}
                  className={`sticky left-0 z-10 ${stickyDividerClass} border-t border-t-border-strong bg-surface px-2 py-2 text-right text-[13px] font-semibold text-ink sm:px-3`}
                >
                  Class Average
                </td>
                {markbook.tests.map((test) => {
                  const tStats = summary.testStatsById[test.id];
                  return (
                    <td
                      key={test.id}
                      title={
                        tStats && tStats.attendedCount > 0
                          ? `Attended: ${tStats.attendedCount} | High: ${tStats.highest} | Low: ${tStats.lowest}`
                          : 'No scores entered'
                      }
                      className="tabular-nums border-t border-r border-border-strong px-1.5 py-2 text-center text-[13px] font-semibold text-ink"
                    >
                      {tStats && tStats.classAvg !== null
                        ? tStats.classAvg.toFixed(1)
                        : '-'}
                    </td>
                  );
                })}
                <td
                  colSpan={3}
                  className="border-t border-r border-border-strong bg-stage/40 px-2.5 py-2 text-right text-[12.5px] text-ink-muted sm:px-2"
                >
                  Overall Avg
                </td>
                <td
                  className={`tabular-nums border-t ${showTierColumn ? 'border-r' : ''} border-border-strong bg-stage/40 px-2.5 py-2 text-right text-[13px] font-bold text-ink sm:px-2`}
                >
                  {summary.overallClassAvgPct !== null
                    ? `${Math.round(summary.overallClassAvgPct)}%`
                    : '-'}
                </td>
                {showTierColumn && (
                  <td className="border-t border-border-strong bg-stage/40 px-2 py-2 text-center text-[12px] text-ink-muted sm:px-1.5">
                    {markbook.students.length} total
                  </td>
                )}
              </tr>
              <tr className="bg-surface/60 text-ink-muted">
                <td
                  colSpan={2}
                  className={`sticky left-0 z-10 ${stickyDividerClass} border-b border-b-border bg-surface px-2 py-1.5 text-right text-[12.5px] text-ink-muted sm:px-3`}
                >
                  High / Low (Attended)
                </td>
                {markbook.tests.map((test) => {
                  const tStats = summary.testStatsById[test.id];
                  return (
                    <td
                      key={test.id}
                      className="tabular-nums border-r border-border px-1 py-1.5 text-center text-[11.5px] text-ink-muted"
                    >
                      {tStats && tStats.attendedCount > 0
                        ? `${tStats.highest}/${tStats.lowest}`
                        : '-'}
                    </td>
                  );
                })}
                <td
                  colSpan={showTierColumn ? 5 : 4}
                  className="bg-stage/25 px-2.5 py-1.5 text-right text-[12px] text-ink-muted"
                >
                  Press Enter to move down, Tab to move right, leave blank or type &quot;-&quot; for absent
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
