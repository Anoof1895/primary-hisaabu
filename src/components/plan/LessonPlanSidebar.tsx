import {
  ArrowUpRight,
  Calendar,
  Plus,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getOutcomeByCode, STRANDS } from '../../data/syllabus';
import {
  getOutcomesForSelection,
  getSubStrandsForGradeAndStrand,
  type DayAssignmentOverride,
} from '../../engine/lessonPlanGenerator';
import { formatWeekDateRange } from '../../engine/lessonPlanStorage';
import type { Grade, StrandId } from '../../engine/types';

export interface LessonPlanSidebarProps {
  grade: Grade;
  onGradeChange: (grade: Grade) => void;
  weekNumber: number;
  onWeekNumberChange: (week: number) => void;
  dateRange: string;
  onDateRangeChange: (dates: string) => void;
  strandId: StrandId;
  onStrandChange: (strandId: StrandId) => void;
  subStrand: string;
  onSubStrandChange: (subStrand: string) => void;
  primaryOutcomeCode: string;
  onPrimaryOutcomeChange: (code: string) => void;
  secondaryOutcomeCode: string;
  onSecondaryOutcomeChange: (code: string) => void;
  dayAssignments: [
    DayAssignmentOverride,
    DayAssignmentOverride,
    DayAssignmentOverride,
  ];
  onDayAssignmentChange: (
    dayIndex: 0 | 1 | 2,
    next: DayAssignmentOverride,
  ) => void;
  hasPendingIndicators?: boolean;
  onAutoFill: () => void;
  onOpenMatchingWorksheet: () => void;
  onOpenMatchingTeach: () => void;
  onOpenMatchingPuzzle: () => void;
  onCloseMobile?: () => void;
}

const GRADES: readonly Grade[] = [4, 5, 6];

export function LessonPlanSidebar({
  grade,
  onGradeChange,
  weekNumber,
  onWeekNumberChange,
  dateRange,
  onDateRangeChange,
  strandId,
  onStrandChange,
  subStrand,
  onSubStrandChange,
  primaryOutcomeCode,
  onPrimaryOutcomeChange,
  secondaryOutcomeCode,
  onSecondaryOutcomeChange,
  dayAssignments,
  onDayAssignmentChange,
  hasPendingIndicators = false,
  onAutoFill,
  onOpenMatchingWorksheet,
  onOpenMatchingTeach,
  onOpenMatchingPuzzle,
  onCloseMobile,
}: LessonPlanSidebarProps) {
  const [activeDayTab, setActiveDayTab] = useState<0 | 1 | 2>(0);
  const [showSecondaryPicker, setShowSecondaryPicker] = useState<boolean>(
    secondaryOutcomeCode.trim().length > 0,
  );
  const [weekDraft, setWeekDraft] = useState<string>(() => String(weekNumber));
  const [weekFocused, setWeekFocused] = useState(false);
  const skipWeekCommitRef = useRef(false);
  const prevGradeRef = useRef<Grade>(grade);
  const datePickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!weekFocused) {
      setWeekDraft(String(weekNumber));
    }
  }, [weekNumber, weekFocused]);

  useEffect(() => {
    if (prevGradeRef.current !== grade) {
      prevGradeRef.current = grade;
      if (secondaryOutcomeCode.trim().length === 0) {
        setShowSecondaryPicker(false);
      }
    }
  }, [grade, secondaryOutcomeCode]);

  const commitWeekDraft = () => {
    const trimmed = weekDraft.trim();
    if (trimmed === '') {
      setWeekDraft(String(weekNumber));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setWeekDraft(String(weekNumber));
      return;
    }
    const clamped = Math.max(1, Math.min(40, Math.round(parsed)));
    if (clamped !== weekNumber) {
      onWeekNumberChange(clamped);
    }
    setWeekDraft(String(clamped));
  };

  const isSecondaryVisible =
    showSecondaryPicker || secondaryOutcomeCode.trim().length > 0;

  const subStrands = useMemo(
    () => getSubStrandsForGradeAndStrand(grade, strandId),
    [grade, strandId],
  );

  const subStrandOutcomes = useMemo(
    () => getOutcomesForSelection({ grade, strandId, subStrand }),
    [grade, strandId, subStrand],
  );

  const allGradeOutcomes = useMemo(
    () => getOutcomesForSelection({ grade }),
    [grade],
  );

  const activeDayAssignment = dayAssignments[activeDayTab];
  const activeDayOutcome = useMemo(
    () =>
      getOutcomeByCode(activeDayAssignment.outcomeCode) ??
      getOutcomeByCode(primaryOutcomeCode) ??
      subStrandOutcomes[0] ??
      allGradeOutcomes[0],
    [
      activeDayAssignment.outcomeCode,
      primaryOutcomeCode,
      subStrandOutcomes,
      allGradeOutcomes,
    ],
  );

  const toggleDayIndicator = (indicatorCode: string) => {
    const current = activeDayAssignment.indicatorCodes;
    const exists = current.includes(indicatorCode);
    const nextCodes = exists
      ? current.filter((c) => c !== indicatorCode)
      : [...current, indicatorCode];
    onDayAssignmentChange(activeDayTab, {
      outcomeCode: activeDayOutcome.code,
      indicatorCodes: nextCodes,
    });
  };

  const handleOpenDatePicker = () => {
    const el = datePickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    el.focus();
    el.click();
  };

  return (
    <aside className="flex h-full flex-col border-r border-border bg-surface text-ink">
      {/* Mobile Drawer Header */}
      {onCloseMobile && (
        <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-3.5 py-2.5 lg:hidden">
          <span className="text-[14px] font-bold text-ink">
            Weekly Lesson Plan
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close lesson plan menu"
            className="rounded-md p-1 text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Single Clean Scrollable Body — Zero Nested Mini-Scrollbars */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {/* 1. Compact Grade & Week Block */}
        <section className="space-y-2 rounded-lg border border-border bg-surface-elevated p-2.5">
          <div className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onGradeChange(g)}
                data-testid={`plan-grade-${g}`}
                className={`studio-transition rounded-md py-1 text-[12px] font-semibold ${
                  grade === g
                    ? 'bg-ink text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Grade {g}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-[62px_1fr_32px] items-end gap-1.5">
            <div>
              <label className="mb-0.5 block text-[10.5px] font-medium text-ink-muted">
                Week
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={weekDraft}
                onChange={(e) => {
                  skipWeekCommitRef.current = false;
                  setWeekDraft(e.target.value);
                }}
                onFocus={() => {
                  skipWeekCommitRef.current = false;
                  setWeekFocused(true);
                }}
                onBlur={() => {
                  setWeekFocused(false);
                  if (skipWeekCommitRef.current) {
                    skipWeekCommitRef.current = false;
                    return;
                  }
                  commitWeekDraft();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitWeekDraft();
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    skipWeekCommitRef.current = true;
                    setWeekDraft(String(weekNumber));
                    e.currentTarget.blur();
                  }
                }}
                data-testid="plan-week-number"
                className="w-full rounded-md border border-border-strong bg-surface px-2 py-1 text-[12px] tabular-nums text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div className="min-w-0">
              <label className="mb-0.5 block text-[10.5px] font-medium text-ink-muted">
                Dates
              </label>
              <input
                type="text"
                value={dateRange}
                onChange={(e) => onDateRangeChange(e.target.value)}
                placeholder="15th – 19th Nov"
                data-testid="plan-date-range"
                className="w-full rounded-md border border-border-strong bg-surface px-2 py-1 text-[12px] text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={handleOpenDatePicker}
                title="Pick Sunday start date (Sun–Thu week)"
                aria-label="Pick Sun–Thu week start date"
                className="studio-transition flex h-[30px] w-[32px] items-center justify-center rounded-md border border-border-strong bg-surface text-ink-muted hover:border-accent hover:text-accent"
              >
                <Calendar className="h-3.5 w-3.5" />
              </button>
              <input
                ref={datePickerRef}
                type="date"
                tabIndex={-1}
                aria-label="Pick week start date"
                onChange={(e) => {
                  const formatted = formatWeekDateRange(e.target.value);
                  if (formatted) {
                    onDateRangeChange(formatted);
                  }
                }}
                className="sr-only pointer-events-none"
              />
            </div>
          </div>
        </section>

        {/* 2. Clean Curriculum Picker */}
        <section className="space-y-2 rounded-lg border border-border bg-surface-elevated p-2.5">
          <div>
            <label className="mb-0.5 block text-[10.5px] font-medium text-ink-muted">
              Strand
            </label>
            <select
              value={strandId}
              onChange={(e) => onStrandChange(e.target.value as StrandId)}
              data-testid="plan-strand-select"
              className="w-full rounded-md border border-border-strong bg-surface px-2 py-1.5 text-[12px] text-ink focus:border-accent focus:bg-white focus:outline-none"
            >
              {STRANDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-0.5 block text-[10.5px] font-medium text-ink-muted">
              Sub-strand
            </label>
            <select
              value={subStrand}
              onChange={(e) => onSubStrandChange(e.target.value)}
              data-testid="plan-substrand-select"
              className="w-full rounded-md border border-border-strong bg-surface px-2 py-1.5 text-[12px] text-ink focus:border-accent focus:bg-white focus:outline-none"
            >
              {subStrands.map((ss) => (
                <option key={ss} value={ss}>
                  {ss}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-0.5 block text-[10.5px] font-medium text-ink-muted">
              Primary Outcome
            </label>
            <select
              value={primaryOutcomeCode}
              onChange={(e) => onPrimaryOutcomeChange(e.target.value)}
              data-testid="plan-primary-outcome-select"
              className="w-full rounded-md border border-border-strong bg-surface px-2 py-1.5 text-[12px] text-ink focus:border-accent focus:bg-white focus:outline-none"
            >
              {subStrandOutcomes.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.code} — {o.shortTitle}
                </option>
              ))}
            </select>
          </div>

          {!isSecondaryVisible ? (
            <button
              type="button"
              onClick={() => setShowSecondaryPicker(true)}
              data-testid="plan-add-secondary-toggle"
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline"
            >
              <Plus className="h-3 w-3" />
              <span>Add 2nd outcome for this week</span>
            </button>
          ) : (
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between">
                <label className="text-[10.5px] font-medium text-ink-muted">
                  2nd Outcome (2-outcome week)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowSecondaryPicker(false);
                    if (secondaryOutcomeCode) {
                      onSecondaryOutcomeChange('');
                    }
                  }}
                  className="text-[10.5px] font-medium text-ink-muted hover:text-red-700"
                >
                  Remove
                </button>
              </div>
              <select
                value={secondaryOutcomeCode}
                onChange={(e) => onSecondaryOutcomeChange(e.target.value)}
                data-testid="plan-secondary-outcome-select"
                className="w-full rounded-md border border-border-strong bg-surface px-2 py-1.5 text-[11.5px] text-ink focus:border-accent focus:bg-white focus:outline-none"
              >
                <option value="">Choose 2nd outcome…</option>
                {allGradeOutcomes
                  .filter((o) => o.code !== primaryOutcomeCode)
                  .map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.code} — {o.shortTitle}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </section>

        {/* 3. Spacious Day 1 / Day 2 / Day 3 Indicator Checkboxes (Zero Nested Scrollbars) */}
        <section
          data-testid="plan-day-indicators-section"
          className="space-y-2.5 rounded-lg border border-border bg-surface-elevated p-2.5"
        >
          <div className="grid grid-cols-3 gap-1 rounded-md bg-surface p-0.5">
            {([0, 1, 2] as const).map((dayIdx) => {
              const count = dayAssignments[dayIdx].indicatorCodes.length;
              return (
                <button
                  key={dayIdx}
                  type="button"
                  onClick={() => setActiveDayTab(dayIdx)}
                  data-testid={`plan-day-tab-${dayIdx + 1}`}
                  className={`studio-transition rounded py-1 text-[11.5px] font-semibold tabular-nums ${
                    activeDayTab === dayIdx
                      ? 'bg-accent text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Day {dayIdx + 1} ({count})
                </button>
              );
            })}
          </div>

          {isSecondaryVisible && (
            <select
              value={activeDayOutcome.code}
              onChange={(e) => {
                const nextO = getOutcomeByCode(e.target.value);
                if (!nextO) return;
                onDayAssignmentChange(activeDayTab, {
                  outcomeCode: nextO.code,
                  indicatorCodes: nextO.indicators
                    .slice(0, 1)
                    .map((i) => i.code),
                });
              }}
              aria-label={`Day ${activeDayTab + 1} outcome`}
              className="w-full rounded-md border border-border bg-surface px-2 py-1 text-[11.5px] font-semibold text-ink"
            >
              {allGradeOutcomes.map((o) => (
                <option key={o.code} value={o.code}>
                  Day {activeDayTab + 1}: {o.code} — {o.shortTitle}
                </option>
              ))}
            </select>
          )}

          <div
            data-testid="plan-indicator-list"
            className="space-y-1.5"
          >
            {activeDayOutcome.indicators.map((ind) => {
              const checked = activeDayAssignment.indicatorCodes.includes(
                ind.code,
              );
              const letter = ind.code.split('.').pop() ?? '';
              return (
                <label
                  key={ind.code}
                  className={`flex cursor-pointer items-start gap-2 rounded-md border px-2 py-1.5 text-[11.5px] leading-snug ${
                    checked
                      ? 'border-accent/35 bg-accent-soft/60 text-ink'
                      : 'border-transparent bg-surface/70 text-ink-muted hover:bg-surface'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDayIndicator(ind.code)}
                    className="mt-0.5 shrink-0 accent-accent"
                  />
                  <span>
                    <strong className="font-semibold text-ink">
                      {letter}.
                    </strong>{' '}
                    <span>{ind.text}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {hasPendingIndicators && (
            <p
              role="status"
              data-testid="plan-pending-indicators-cue"
              className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900"
            >
              Indicators changed — click Auto-Fill to update sheet
            </p>
          )}

          <button
            type="button"
            onClick={onAutoFill}
            data-testid="plan-sidebar-autofill-btn"
            className={`studio-transition inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold text-white ${
              hasPendingIndicators
                ? 'bg-accent hover:bg-accent-hover'
                : 'bg-ink hover:bg-ink/90'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Auto-Fill Plan</span>
          </button>
        </section>
      </div>

      {/* 4. Compact Single-Row Quick Jump Strip */}
      <div className="border-t border-border bg-surface-elevated px-2.5 py-2">
        <div
          data-testid="plan-quick-jump-strip"
          className="grid grid-cols-3 gap-1.5"
        >
          <button
            type="button"
            onClick={onOpenMatchingWorksheet}
            data-testid="plan-link-worksheet"
            className="studio-transition inline-flex items-center justify-center gap-0.5 rounded-md border border-border bg-surface px-1.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            <span className="truncate">Worksheet</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" />
          </button>
          <button
            type="button"
            onClick={onOpenMatchingTeach}
            data-testid="plan-link-teach"
            className="studio-transition inline-flex items-center justify-center gap-0.5 rounded-md border border-border bg-surface px-1.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            <span className="truncate">Teach PPT</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" />
          </button>
          <button
            type="button"
            onClick={onOpenMatchingPuzzle}
            data-testid="plan-link-puzzle"
            className="studio-transition inline-flex items-center justify-center gap-0.5 rounded-md border border-border bg-surface px-1.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            <span className="truncate">Puzzle</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" />
          </button>
        </div>
      </div>
    </aside>
  );
}
