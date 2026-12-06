import { AlertTriangle, Check, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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

  useEffect(() => {
    if (!isFocused) {
      setDraft(displayValue);
    }
  }, [displayValue, isFocused]);

  const commitDraft = () => {
    const parsed = parseScoreInput(draft);
    if (parsed === 'invalid') {
      setDraft(displayValue);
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
      setDraft(displayValue);
      e.currentTarget.blur();
    }
  };

  const showTooltip = Boolean(flag && (isHovered || isFocused));

  return (
    <td
      className={`relative border-r border-b border-border p-0 text-center ${
        flag ? 'bg-[#fef3c7]/80' : 'bg-surface-elevated'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <input
        ref={(el) => registerRef(`${rowIndex}:${colIndex}`, el)}
        type="text"
        inputMode="decimal"
        value={draft}
        aria-label={`${student.name || `Student ${student.rollNo}`}, Test ${test.label}`}
        data-testid={`score-cell-${student.id}-${test.id}`}
        data-flagged={flag ? 'true' : 'false'}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => {
          setIsFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setIsFocused(false);
          commitDraft();
        }}
        onKeyDown={handleKeyDown}
        className={`tabular-nums studio-transition h-9 w-full min-w-[52px] bg-transparent px-1 text-center text-[13.5px] focus:outline-none ${
          flag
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
          className={`absolute left-1/2 z-40 w-56 -translate-x-1/2 rounded-lg border border-[#d97706]/40 bg-[#fffbeb] p-2.5 text-left shadow-md ${
            rowIndex < 2 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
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
            className="studio-transition mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md bg-[#b45309] px-2 py-1 text-[12px] font-semibold text-white hover:bg-[#92400e]"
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
  compact = false,
  showTierColumn = true,
}: MarkbookGridProps) {
  const cellRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const registerRef = (key: string, el: HTMLInputElement | null) => {
    if (el) {
      cellRefs.current.set(key, el);
    } else {
      cellRefs.current.delete(key);
    }
  };

  const focusCell = (rowIdx: number, colIdx: number) => {
    const el = cellRefs.current.get(`${rowIdx}:${colIdx}`);
    if (el) {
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

  const totalMaxPossible = markbook.tests.reduce(
    (sum, test) => sum + test.maxMarks,
    0,
  );

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            {/* Row 1: Column Labels */}
            <tr className="bg-surface text-ink">
              <th
                scope="col"
                className="sticky left-0 z-20 w-[36px] border-r border-b border-border bg-surface px-1.5 py-2.5 text-center text-[12.5px] font-semibold text-ink-muted sm:w-[46px] sm:px-2.5 sm:text-[13px]"
              >
                No.
              </th>
              <th
                scope="col"
                className={`sticky left-[36px] z-20 border-r border-b border-border bg-surface px-2.5 py-2.5 text-[12.5px] font-semibold text-ink shadow-[2px_0_4px_-2px_rgba(15,36,55,0.1)] sm:left-[46px] sm:px-3 sm:text-[13px] ${
                  compact
                    ? 'min-w-[120px] sm:min-w-[155px]'
                    : 'min-w-[130px] sm:min-w-[185px]'
                }`}
              >
                Student Name
              </th>

              {markbook.tests.map((test) => (
                <th
                  key={test.id}
                  scope="col"
                  className="group relative min-w-[54px] border-r border-b border-border bg-surface px-1 py-1.5 text-center"
                >
                  <input
                    type="text"
                    value={test.label}
                    aria-label={`Test ${test.label} label`}
                    spellCheck={false}
                    onChange={(e) => onUpdateTestLabel(test.id, e.target.value)}
                    className="tabular-nums w-full rounded bg-transparent px-1 py-0.5 text-center text-[13px] font-semibold text-ink focus:bg-surface-elevated focus:ring-1 focus:ring-accent focus:outline-none"
                  />
                  {onDeleteTest && markbook.tests.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteTest(test.id)}
                      title={`Remove test column ${test.label}`}
                      aria-label={`Remove test column ${test.label}`}
                      className="studio-transition absolute top-0.5 right-0.5 rounded p-0.5 text-ink-muted/60 opacity-0 group-hover:opacity-100 hover:bg-border/60 hover:text-ink focus:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </th>
              ))}

              <th
                scope="col"
                className="min-w-[66px] border-r border-b border-border bg-stage/55 px-2.5 py-2.5 text-right text-[13px] font-semibold text-ink"
              >
                Total
              </th>
              <th
                scope="col"
                className="min-w-[74px] border-r border-b border-border bg-stage/55 px-2.5 py-2.5 text-center text-[13px] font-semibold text-ink"
              >
                Attended
              </th>
              <th
                scope="col"
                className="min-w-[62px] border-r border-b border-border bg-stage/55 px-2.5 py-2.5 text-right text-[13px] font-semibold text-ink"
              >
                Avg
              </th>
              <th
                scope="col"
                className={`min-w-[62px] ${showTierColumn ? 'border-r' : ''} border-b border-border bg-stage/55 px-2.5 py-2.5 text-right text-[13px] font-semibold text-ink`}
              >
                %
              </th>
              {showTierColumn && (
                <th
                  scope="col"
                  className="min-w-[96px] border-b border-border bg-stage/55 px-2.5 py-2.5 text-center text-[13px] font-semibold text-ink"
                >
                  Tier
                </th>
              )}
            </tr>

            {/* Row 2: Editable Marks out of row */}
            <tr className="bg-surface/75 text-ink-muted">
              <th
                colSpan={2}
                scope="row"
                className="sticky left-0 z-20 border-r border-b border-border-strong bg-surface px-3 py-1.5 text-right text-[13px] font-medium text-ink-muted"
              >
                Marks out of
              </th>
              {markbook.tests.map((test) => (
                <td
                  key={test.id}
                  className="border-r border-b border-border-strong bg-surface/80 p-0 text-center"
                >
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step="any"
                    value={test.maxMarks}
                    aria-label={`Marks out of for test ${test.label}`}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        onUpdateTestMaxMarks(test.id, val);
                      }
                    }}
                    className="tabular-nums h-8 w-full min-w-[52px] bg-transparent px-1 text-center text-[13px] font-semibold text-ink-muted focus:bg-surface-elevated focus:text-ink focus:ring-2 focus:ring-inset focus:ring-accent focus:outline-none"
                  />
                </td>
              ))}
              <td className="tabular-nums border-r border-b border-border-strong bg-stage/40 px-2.5 py-1.5 text-right text-[13px] font-semibold text-ink-muted">
                {totalMaxPossible}
              </td>
              <td className="tabular-nums border-r border-b border-border-strong bg-stage/40 px-2.5 py-1.5 text-center text-[13px] text-ink-muted">
                {markbook.tests.length}
              </td>
              <td
                colSpan={showTierColumn ? 3 : 2}
                className="border-b border-border-strong bg-stage/40 px-2.5 py-1.5 text-center text-[12.5px] text-ink-muted"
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
                    className="group/row hover:bg-accent-soft/20"
                  >
                    <td className="tabular-nums sticky left-0 z-10 border-r border-b border-border bg-surface-elevated px-1.5 py-1.5 text-center text-[12.5px] text-ink-muted sm:px-2.5 sm:text-[13px]">
                      {student.rollNo}
                    </td>

                    <td className="sticky left-[36px] z-10 border-r border-b border-border bg-surface-elevated p-0 shadow-[2px_0_4px_-2px_rgba(15,36,55,0.1)] sm:left-[46px]">
                      <div className="flex items-center">
                        <input
                          type="text"
                          value={student.name}
                          spellCheck={false}
                          placeholder={`Student ${student.rollNo}`}
                          aria-label={`Student ${student.rollNo} name`}
                          onChange={(e) =>
                            onUpdateStudentName(student.id, e.target.value)
                          }
                          className="h-9 w-full bg-transparent px-2.5 text-[13px] font-medium text-ink placeholder:text-ink-muted/50 focus:bg-accent-soft/50 focus:outline-none sm:px-3 sm:text-[13.5px]"
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(student.id)}
                          title={`Remove ${student.name || `Student ${student.rollNo}`}`}
                          aria-label={`Remove ${student.name || `Student ${student.rollNo}`}`}
                          className="studio-transition mr-1.5 rounded p-1 text-ink-muted/60 opacity-0 group-hover/row:opacity-100 hover:bg-stage hover:text-[#991b1b] focus:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

                    <td className="tabular-nums border-r border-b border-border bg-surface/65 px-2.5 py-1.5 text-right text-[13.5px] font-semibold text-ink">
                      {stats ? stats.totalMarks : 0}
                    </td>
                    <td className="tabular-nums border-r border-b border-border bg-surface/65 px-2.5 py-1.5 text-center text-[13px] text-ink-muted">
                      {stats
                        ? `${stats.testsAttempted}/${markbook.tests.length}`
                        : `0/${markbook.tests.length}`}
                    </td>
                    <td className="tabular-nums border-r border-b border-border bg-surface/65 px-2.5 py-1.5 text-right text-[13.5px] font-medium text-ink">
                      {stats && stats.avgAttended !== null
                        ? stats.avgAttended.toFixed(1)
                        : '-'}
                    </td>
                    <td
                      className={`tabular-nums ${showTierColumn ? 'border-r' : ''} border-b border-border bg-surface/65 px-2.5 py-1.5 text-right text-[13.5px] font-medium text-ink`}
                    >
                      {stats && stats.percentage !== null
                        ? `${Math.round(stats.percentage)}%`
                        : '-'}
                    </td>
                    {showTierColumn && (
                      <td className="border-b border-border bg-surface/65 px-2 py-1.5 text-center">
                        {stats?.tier ? (
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${TIER_STYLES[stats.tier]}`}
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
                  className="sticky left-0 z-10 border-t border-r border-border-strong bg-surface px-3 py-2 text-right text-[13px] font-semibold text-ink"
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
                  className="border-t border-r border-border-strong bg-stage/40 px-2.5 py-2 text-right text-[12.5px] text-ink-muted"
                >
                  Overall Avg
                </td>
                <td
                  className={`tabular-nums border-t ${showTierColumn ? 'border-r' : ''} border-border-strong bg-stage/40 px-2.5 py-2 text-right text-[13px] font-bold text-ink`}
                >
                  {summary.overallClassAvgPct !== null
                    ? `${Math.round(summary.overallClassAvgPct)}%`
                    : '-'}
                </td>
                {showTierColumn && (
                  <td className="border-t border-border-strong bg-stage/40 px-2 py-2 text-center text-[12px] text-ink-muted">
                    {markbook.students.length} total
                  </td>
                )}
              </tr>
              <tr className="bg-surface/60 text-ink-muted">
                <td
                  colSpan={2}
                  className="sticky left-0 z-10 border-r border-border bg-surface px-3 py-1.5 text-right text-[12.5px] text-ink-muted"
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
                  Press Enter to move down, Tab to move right, type &quot;-&quot; for absent
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
