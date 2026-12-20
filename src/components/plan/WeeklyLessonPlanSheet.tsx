import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  FAEC_COLORS,
  type DayLessonContent,
  type ReflectionRows,
  type WeeklyLessonPlan,
} from '../../engine/lessonPlanTypes';

/** 297mm at 96 CSS DPI ≈ 1122.5px */
const A4_LANDSCAPE_WIDTH_PX = 1123;

interface EditablePlanCellProps {
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
  spellCheck?: boolean;
  align?: 'left' | 'center' | 'right';
  minRows?: number;
  testId?: string;
}

/**
 * Click-to-edit auto-growing textarea on screen (`no-print`) paired with a
 * clean semantic print mirror (`.plan-print-only`) so `@media print` never
 * renders scrollbars, dashed borders, or clipped textareas.
 */
function EditablePlanCell({
  value,
  onChange,
  ariaLabel,
  placeholder,
  className = '',
  spellCheck = true,
  align = 'left',
  minRows = 1,
  testId,
}: EditablePlanCellProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, minRows * 19)}px`;
  }, [value, minRows]);

  const alignClass =
    align === 'center'
      ? 'text-center'
      : align === 'right'
        ? 'text-right'
        : 'text-left';

  return (
    <>
      <textarea
        ref={ref}
        rows={minRows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        placeholder={placeholder}
        spellCheck={spellCheck}
        data-testid={testId}
        className={`no-print plan-inline-textarea ${alignClass} ${className}`}
      />
      <div
        className={`plan-print-only ${alignClass} ${className}`}
        style={{ minHeight: minRows > 1 ? `${minRows * 1.32}em` : undefined }}
      >
        {value || '\u00A0'}
      </div>
    </>
  );
}

interface EditableInlineFieldProps {
  prefix: string;
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  placeholder?: string;
  spellCheck?: boolean;
  testId?: string;
}

/**
 * Single-row inline label + editable value (e.g. `Teacher: Rugiyya Ahmed`),
 * keeping prefix crisp and value click-to-edit on screen and seamless in print.
 */
function EditableInlineField({
  prefix,
  value,
  onChange,
  ariaLabel,
  placeholder,
  spellCheck = false,
  testId,
}: EditableInlineFieldProps) {
  return (
    <div className="flex items-baseline gap-1">
      <span className="shrink-0 whitespace-nowrap">{prefix}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        placeholder={placeholder}
        spellCheck={spellCheck}
        data-testid={testId}
        className="no-print plan-inline-textarea min-w-0 flex-1"
      />
      <span className="plan-print-only plan-print-inline">{value}</span>
    </div>
  );
}

interface EditableMinutesHeaderProps {
  label: string;
  minutes: number;
  onChangeMinutes: (next: number) => void;
  ariaLabel: string;
}

function EditableMinutesHeader({
  label,
  minutes,
  onChangeMinutes,
  ariaLabel,
}: EditableMinutesHeaderProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(minutes));
  const skipCommitRef = useRef(false);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed !== '') {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) {
        const clamped = Math.max(0, Math.min(180, Math.round(parsed)));
        if (clamped !== minutes) {
          onChangeMinutes(clamped);
        }
      }
    }
    setEditing(false);
  };

  return (
    <div className="font-bold not-italic">
      {editing ? (
        <span className="no-print inline-flex items-baseline">
          <span>{label} (</span>
          <input
            type="number"
            min={0}
            max={180}
            autoFocus
            value={draft}
            onChange={(e) => {
              skipCommitRef.current = false;
              setDraft(e.target.value);
            }}
            onBlur={() => {
              if (skipCommitRef.current) {
                skipCommitRef.current = false;
                return;
              }
              commit();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                skipCommitRef.current = true;
                setDraft(String(minutes));
                setEditing(false);
              }
            }}
            aria-label={ariaLabel}
            style={{ width: `${Math.max(2, draft.length + 1)}ch` }}
            className="plan-inline-minutes border-accent bg-white"
          />
          <span> minutes)</span>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => {
            skipCommitRef.current = false;
            setDraft(String(minutes));
            setEditing(true);
          }}
          aria-label={`${ariaLabel}: ${minutes} minutes`}
          title="Click to edit duration"
          className="no-print rounded px-0.5 text-left font-bold hover:bg-accent-soft/70 focus:outline-none focus:ring-1 focus:ring-accent"
        >
          {label} ({minutes} minutes)
        </button>
      )}
      <span className="plan-print-only plan-print-inline">
        {label} ({minutes} minutes)
      </span>
    </div>
  );
}

export interface WeeklyLessonPlanSheetProps {
  plan: WeeklyLessonPlan;
  onUpdatePlan: (updater: (prev: WeeklyLessonPlan) => WeeklyLessonPlan) => void;
}

const REFLECTION_ROW_SPECS: ReadonlyArray<{
  key: keyof ReflectionRows;
  label: string;
}> = [
  { key: 'objectivesAchieved', label: 'Objectives achieved' },
  { key: 'activitiesEffective', label: 'Learning activities effective' },
  { key: 'implementedAsPlanned', label: 'Implemented as per lesson plan' },
  {
    key: 'strengthsAndImprovements',
    label: 'Strengths and areas for improvement',
  },
];

export function WeeklyLessonPlanSheet({
  plan,
  onUpdatePlan,
}: WeeklyLessonPlanSheetProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [mobileZoomMode, setMobileZoomMode] = useState<'fit' | 'actual'>('fit');
  const [contentHeight, setContentHeight] = useState<number | undefined>(
    undefined,
  );

  useEffect(() => {
    const stageEl = stageRef.current;
    const contentEl = contentRef.current;
    if (!stageEl || !contentEl) return;

    const updateLayout = () => {
      const availableWidth = stageEl.clientWidth - 24;
      const fitScale =
        availableWidth > 0 && availableWidth < A4_LANDSCAPE_WIDTH_PX
          ? Math.max(0.28, availableWidth / A4_LANDSCAPE_WIDTH_PX)
          : 1;
      setScale(fitScale);
      const effectiveScale = mobileZoomMode === 'actual' ? 1 : fitScale;
      const measuredHeight = Math.max(
        contentEl.scrollHeight,
        contentEl.offsetHeight,
      );
      setContentHeight(measuredHeight * effectiveScale);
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
  }, [plan, mobileZoomMode]);

  const updateDay = (
    dayIndex: 0 | 1 | 2,
    updater: (day: DayLessonContent) => DayLessonContent,
  ) => {
    onUpdatePlan((prev) => {
      const nextDays: [DayLessonContent, DayLessonContent, DayLessonContent] = [
        dayIndex === 0 ? updater(prev.days[0]) : prev.days[0],
        dayIndex === 1 ? updater(prev.days[1]) : prev.days[1],
        dayIndex === 2 ? updater(prev.days[2]) : prev.days[2],
      ];
      return { ...prev, days: nextDays };
    });
  };

  const updateReflectionCell = (
    rowKey: keyof ReflectionRows,
    dayIndex: 0 | 1 | 2,
    nextVal: string,
  ) => {
    onUpdatePlan((prev) => {
      const triple = [...prev.reflection[rowKey]] as [string, string, string];
      triple[dayIndex] = nextVal;
      return {
        ...prev,
        reflection: {
          ...prev.reflection,
          [rowKey]: triple,
        },
      };
    });
  };

  const isActualZoom = mobileZoomMode === 'actual';
  const effectiveScale = isActualZoom ? 1 : scale;

  return (
    <div
      ref={stageRef}
      className="a4-preview-stage w-full overflow-x-clip print:overflow-visible"
    >
      <style>{`@page { size: A4 landscape; margin: 12mm; }`}</style>
      <div className="no-print mb-2 flex items-center justify-end px-1 md:hidden">
        <div
          role="radiogroup"
          aria-label="Mobile sheet zoom"
          className="inline-flex rounded-lg border border-border-strong bg-surface-elevated p-0.5 shadow-xs"
        >
          <button
            type="button"
            role="radio"
            aria-checked={mobileZoomMode === 'fit'}
            onClick={() => setMobileZoomMode('fit')}
            className={`studio-transition rounded-md px-2.5 py-1 text-[12px] font-semibold ${
              mobileZoomMode === 'fit'
                ? 'bg-ink text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Fit
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mobileZoomMode === 'actual'}
            onClick={() => setMobileZoomMode('actual')}
            className={`studio-transition rounded-md px-2.5 py-1 text-[12px] font-semibold ${
              mobileZoomMode === 'actual'
                ? 'bg-ink text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            100% Scroll
          </button>
        </div>
      </div>
      <div
        className={`a4-scale-container mx-auto flex items-start print:overflow-visible ${
          isActualZoom
            ? 'justify-start overflow-x-auto pb-2'
            : 'justify-center overflow-x-clip'
        }`}
        style={{
          height:
            !isActualZoom && contentHeight
              ? `${Math.ceil(contentHeight)}px`
              : undefined,
        }}
      >
        <div
          ref={contentRef}
          className="a4-scale-wrapper flex h-max shrink-0 flex-col items-center"
          style={{
            width: `${A4_LANDSCAPE_WIDTH_PX}px`,
            transform: effectiveScale < 1 ? `scale(${effectiveScale})` : undefined,
            transformOrigin: isActualZoom ? 'top left' : 'top center',
          }}
        >
          <article
            data-testid="weekly-lesson-plan-sheet"
            className="a4-sheet a4-landscape"
            style={{
              fontFamily: '"Times New Roman", Times, Georgia, serif',
              fontSize: '11pt',
              padding: '12mm',
              color: FAEC_COLORS.bodyText,
            }}
          >
            {/* Top Centered 3-Line FAEC Header (All 3 lines click-to-edit) */}
            <div className="mb-2.5 flex flex-col items-center text-center leading-snug">
              <div className="w-full max-w-[520px]">
                <EditablePlanCell
                  value={plan.headerTitleLine}
                  onChange={(val) =>
                    onUpdatePlan((prev) => ({ ...prev, headerTitleLine: val }))
                  }
                  ariaLabel="Weekly plan year title"
                  align="center"
                  spellCheck={false}
                  testId="plan-header-title"
                />
              </div>
              <div className="w-full max-w-[560px]">
                <EditablePlanCell
                  value={plan.headerWeekLine}
                  onChange={(val) =>
                    onUpdatePlan((prev) => ({ ...prev, headerWeekLine: val }))
                  }
                  ariaLabel="Week number and date range header"
                  align="center"
                  spellCheck={false}
                  testId="plan-header-week"
                />
              </div>
              <div className="w-full max-w-[320px]">
                <EditablePlanCell
                  value={plan.headerSemesterLine}
                  onChange={(val) =>
                    onUpdatePlan((prev) => ({
                      ...prev,
                      headerSemesterLine: val,
                    }))
                  }
                  ariaLabel="Semester header"
                  align="center"
                  spellCheck={false}
                  testId="plan-header-semester"
                />
              </div>
            </div>

            {/* Main 4-Column FAEC Lesson Plan & Reflection Table */}
            <table className="plan-sheet-table">
              <colgroup>
                <col style={{ width: '14.32%' }} />
                <col style={{ width: '28.55%' }} />
                <col style={{ width: '28.55%' }} />
                <col style={{ width: '28.58%' }} />
              </colgroup>
              <tbody>
                {/* Row 1: Grade / Subject / Teacher / Supervisor */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    <EditableInlineField
                      prefix="Grade:"
                      value={plan.gradeDisplay}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({ ...prev, gradeDisplay: val }))
                      }
                      ariaLabel="Grade"
                      testId="plan-cell-grade"
                    />
                  </td>
                  <td
                    style={{
                      backgroundColor: FAEC_COLORS.headerFill,
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    <EditableInlineField
                      prefix="Subject:"
                      value={plan.subject}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({ ...prev, subject: val }))
                      }
                      ariaLabel="Subject"
                      testId="plan-cell-subject"
                    />
                  </td>
                  <td
                    style={{
                      backgroundColor: FAEC_COLORS.headerFill,
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    <EditableInlineField
                      prefix="Teacher:"
                      value={plan.teacherName}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({ ...prev, teacherName: val }))
                      }
                      ariaLabel="Teacher name"
                      placeholder="Enter teacher name"
                      testId="plan-cell-teacher"
                    />
                  </td>
                  <td
                    style={{
                      backgroundColor: FAEC_COLORS.headerFill,
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    <EditableInlineField
                      prefix="Supervisor:"
                      value={plan.supervisorName}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          supervisorName: val,
                          supervisor: { ...prev.supervisor, name: val },
                        }))
                      }
                      ariaLabel="Supervisor name"
                      placeholder="Enter supervisor name"
                      testId="plan-cell-supervisor"
                    />
                  </td>
                </tr>

                {/* Row 2: Day Headers */}
                <tr>
                  <td style={{ verticalAlign: 'middle' }}>&nbsp;</td>
                  {plan.days.map((day, idx) => (
                    <td
                      key={day.dayNumber}
                      style={{
                        backgroundColor: FAEC_COLORS.headerFill,
                        color: FAEC_COLORS.labelBlue,
                        verticalAlign: 'middle',
                      }}
                    >
                      <EditablePlanCell
                        value={day.schedule.label}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            schedule: { ...d.schedule, label: val },
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} header label`}
                        spellCheck={false}
                        testId={`plan-day-header-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 3: Strand */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Strand
                  </td>
                  <td colSpan={3} style={{ verticalAlign: 'middle' }}>
                    <EditablePlanCell
                      value={plan.strandLabel}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({ ...prev, strandLabel: val }))
                      }
                      ariaLabel="Strand"
                      align="center"
                      className="font-bold"
                      testId="plan-cell-strand"
                    />
                  </td>
                </tr>

                {/* Row 4: Sub strand */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Sub strand
                  </td>
                  <td colSpan={3} style={{ verticalAlign: 'middle' }}>
                    <EditablePlanCell
                      value={plan.subStrandLabel}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          subStrandLabel: val,
                        }))
                      }
                      ariaLabel="Sub strand"
                      align="center"
                      className="font-bold"
                      testId="plan-cell-substrand"
                    />
                  </td>
                </tr>

                {/* Row 5: Outcomes */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Outcomes
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <EditablePlanCell
                        value={day.outcomeCode}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            outcomeCode: val,
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} outcome code`}
                        className="font-bold"
                        spellCheck={false}
                        testId={`plan-day-outcome-code-${day.dayNumber}`}
                      />
                      <EditablePlanCell
                        value={day.outcomeText}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            outcomeText: val,
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} outcome description`}
                        className="italic"
                        testId={`plan-day-outcome-text-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 6: Indicators */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Indicators
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <EditablePlanCell
                        value={day.indicatorsText}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            indicatorsText: val,
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} indicators`}
                        className="italic"
                        testId={`plan-day-indicators-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 7: Learning intention */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Learning intention
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <div className="font-bold">We are learning:</div>
                      <EditablePlanCell
                        value={day.learningIntention}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            learningIntention: val,
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} learning intention`}
                        className="italic"
                        testId={`plan-day-li-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 8: Success Criteria */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Success Criteria
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <div className="font-bold">
                        I will be successful if I can:
                      </div>
                      <EditablePlanCell
                        value={day.successCriteria.join('\n')}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            successCriteria: val.split(/\r?\n/),
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} success criteria`}
                        className="italic"
                        testId={`plan-day-sc-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 9: Resources/materials */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Resources/materials
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <EditablePlanCell
                        value={day.resources}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            resources: val,
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} resources`}
                        className="italic"
                        testId={`plan-day-resources-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 10: Prior knowledge */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Prior knowledge
                  </td>
                  <td colSpan={3}>
                    <EditablePlanCell
                      value={plan.priorKnowledge}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          priorKnowledge: val,
                        }))
                      }
                      ariaLabel="Prior knowledge"
                      className="italic"
                      testId="plan-cell-prior-knowledge"
                    />
                  </td>
                </tr>

                {/* Row 11: Targeted vocabulary */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Targeted vocabulary
                  </td>
                  <td colSpan={3}>
                    <EditablePlanCell
                      value={plan.targetedVocabulary}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          targetedVocabulary: val,
                        }))
                      }
                      ariaLabel="Targeted vocabulary"
                      className="italic"
                      testId="plan-cell-vocabulary"
                    />
                  </td>
                </tr>

                {/* Row 12: Activities */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Activities
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <div className="space-y-1.5">
                        <div>
                          <EditableMinutesHeader
                            label="Starter"
                            minutes={day.schedule.starterMin}
                            onChangeMinutes={(mins) =>
                              updateDay(idx as 0 | 1 | 2, (d) => ({
                                ...d,
                                schedule: {
                                  ...d.schedule,
                                  starterMin: mins,
                                  totalMinutes:
                                    mins +
                                    d.schedule.mainMin +
                                    d.schedule.closureMin,
                                },
                              }))
                            }
                            ariaLabel={`Day ${day.dayNumber} starter minutes`}
                          />
                          <EditablePlanCell
                            value={day.starterActivities}
                            onChange={(val) =>
                              updateDay(idx as 0 | 1 | 2, (d) => ({
                                ...d,
                                starterActivities: val,
                              }))
                            }
                            ariaLabel={`Day ${day.dayNumber} starter activities`}
                            className="italic"
                            testId={`plan-day-starter-${day.dayNumber}`}
                          />
                        </div>

                        <div>
                          <EditableMinutesHeader
                            label="Main body"
                            minutes={day.schedule.mainMin}
                            onChangeMinutes={(mins) =>
                              updateDay(idx as 0 | 1 | 2, (d) => ({
                                ...d,
                                schedule: {
                                  ...d.schedule,
                                  mainMin: mins,
                                  totalMinutes:
                                    d.schedule.starterMin +
                                    mins +
                                    d.schedule.closureMin,
                                },
                              }))
                            }
                            ariaLabel={`Day ${day.dayNumber} main body minutes`}
                          />
                          <EditablePlanCell
                            value={day.mainBodyActivities}
                            onChange={(val) =>
                              updateDay(idx as 0 | 1 | 2, (d) => ({
                                ...d,
                                mainBodyActivities: val,
                              }))
                            }
                            ariaLabel={`Day ${day.dayNumber} main body activities`}
                            className="italic"
                            minRows={3}
                            testId={`plan-day-main-${day.dayNumber}`}
                          />
                        </div>

                        <div>
                          <EditableMinutesHeader
                            label="Closure"
                            minutes={day.schedule.closureMin}
                            onChangeMinutes={(mins) =>
                              updateDay(idx as 0 | 1 | 2, (d) => ({
                                ...d,
                                schedule: {
                                  ...d.schedule,
                                  closureMin: mins,
                                  totalMinutes:
                                    d.schedule.starterMin +
                                    d.schedule.mainMin +
                                    mins,
                                },
                              }))
                            }
                            ariaLabel={`Day ${day.dayNumber} closure minutes`}
                          />
                          <EditablePlanCell
                            value={day.closureActivities}
                            onChange={(val) =>
                              updateDay(idx as 0 | 1 | 2, (d) => ({
                                ...d,
                                closureActivities: val,
                              }))
                            }
                            ariaLabel={`Day ${day.dayNumber} closure activities`}
                            className="italic"
                            testId={`plan-day-closure-${day.dayNumber}`}
                          />
                        </div>
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Row 13: Assessment */}
                <tr>
                  <td
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Assessment
                  </td>
                  {plan.days.map((day, idx) => (
                    <td key={day.dayNumber}>
                      <EditablePlanCell
                        value={day.assessment}
                        onChange={(val) =>
                          updateDay(idx as 0 | 1 | 2, (d) => ({
                            ...d,
                            assessment: val,
                          }))
                        }
                        ariaLabel={`Day ${day.dayNumber} assessment`}
                        className="italic"
                        testId={`plan-day-assessment-${day.dayNumber}`}
                      />
                    </td>
                  ))}
                </tr>

                {/* Row 14: Reflection Banner */}
                <tr>
                  <td
                    colSpan={4}
                    className="text-center font-bold"
                    style={{
                      color: FAEC_COLORS.labelBlue,
                      verticalAlign: 'middle',
                    }}
                  >
                    Reflection
                  </td>
                </tr>

                {/* Rows 15–18: 4 Reflection Rows (blank by default, click-to-edit) */}
                {REFLECTION_ROW_SPECS.map(({ key, label }) => (
                  <tr key={key}>
                    <td
                      style={{
                        color: FAEC_COLORS.labelBlue,
                        verticalAlign: 'middle',
                      }}
                    >
                      {label}
                    </td>
                    {[0, 1, 2].map((dayIdx) => (
                      <td key={dayIdx} style={{ verticalAlign: 'middle' }}>
                        <EditablePlanCell
                          value={plan.reflection[key][dayIdx]}
                          onChange={(val) =>
                            updateReflectionCell(key, dayIdx as 0 | 1 | 2, val)
                          }
                          ariaLabel={`${label} — Day ${dayIdx + 1}`}
                          testId={`plan-reflection-${key}-${dayIdx + 1}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Separate Bottom 6-Column FOR SUPERVISORS USE ONLY Table */}
            <table className="plan-sheet-table plan-supervisor-table mt-3">
              <colgroup>
                <col style={{ width: '6.5%' }} />
                <col style={{ width: '23.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '20.5%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '23%' }} />
              </colgroup>
              <tbody>
                <tr>
                  <td
                    colSpan={6}
                    className="text-center font-bold"
                    style={{
                      backgroundColor: FAEC_COLORS.supervisorHeaderBg,
                      color: FAEC_COLORS.supervisorHeaderText,
                      verticalAlign: 'middle',
                      padding: '5px 6px',
                    }}
                  >
                    FOR SUPERVISORS USE ONLY
                  </td>
                </tr>
                <tr>
                  <td className="text-right" style={{ verticalAlign: 'middle' }}>
                    Name:
                  </td>
                  <td style={{ verticalAlign: 'middle' }}>
                    <EditablePlanCell
                      value={plan.supervisor.name}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          supervisorName: val,
                          supervisor: { ...prev.supervisor, name: val },
                        }))
                      }
                      ariaLabel="Supervisor signature name"
                      spellCheck={false}
                      testId="plan-supervisor-name"
                    />
                  </td>
                  <td className="text-right" style={{ verticalAlign: 'middle' }}>
                    Designation:
                  </td>
                  <td style={{ verticalAlign: 'middle' }}>
                    <EditablePlanCell
                      value={plan.supervisor.designation}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          supervisor: { ...prev.supervisor, designation: val },
                        }))
                      }
                      ariaLabel="Supervisor designation"
                      spellCheck={false}
                      testId="plan-supervisor-designation"
                    />
                  </td>
                  <td className="text-right" style={{ verticalAlign: 'middle' }}>
                    Checked Date:
                  </td>
                  <td style={{ verticalAlign: 'middle' }}>
                    <EditablePlanCell
                      value={plan.supervisor.checkedDate}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          supervisor: { ...prev.supervisor, checkedDate: val },
                        }))
                      }
                      ariaLabel="Supervisor checked date"
                      spellCheck={false}
                      testId="plan-supervisor-date"
                    />
                  </td>
                </tr>
                <tr>
                  <td
                    colSpan={6}
                    className="text-center font-bold"
                    style={{
                      backgroundColor: FAEC_COLORS.supervisorCommentBg,
                      color: FAEC_COLORS.bodyText,
                      verticalAlign: 'middle',
                      padding: '4px 6px',
                    }}
                  >
                    SUPERVISORS COMMENT
                  </td>
                </tr>
                <tr>
                  <td colSpan={6}>
                    <EditablePlanCell
                      value={plan.supervisor.comment}
                      onChange={(val) =>
                        onUpdatePlan((prev) => ({
                          ...prev,
                          supervisor: { ...prev.supervisor, comment: val },
                        }))
                      }
                      ariaLabel="Supervisors comment"
                      minRows={3}
                      testId="plan-supervisor-comment"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </article>
        </div>
      </div>
    </div>
  );
}
