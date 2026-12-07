import { useEffect, useState } from 'react';
import { getOutcomeByCode } from '../../data/syllabus';
import {
  applyAiPlanEnhancement,
  type AiPlanEnhancementProposal,
  type PlanApplySelection,
} from '../../engine/lessonPlanAi';
import { exportLessonPlanDocx } from '../../engine/lessonPlanDocx';
import {
  distributeIndicatorsAcrossDays,
  generateWeeklyLessonPlan,
  getOutcomesForSelection,
  getSubStrandsForGradeAndStrand,
  type DayAssignmentOverride,
} from '../../engine/lessonPlanGenerator';
import {
  deleteLessonPlan,
  duplicateLessonPlan,
  loadSavedLessonPlans,
  loadTeacherProfile,
  resetProfileToFaecSchedule,
  saveLessonPlan,
  saveTeacherProfile,
} from '../../engine/lessonPlanStorage';
import {
  buildHeaderSemesterLine,
  buildHeaderTitleLine,
  buildHeaderWeekLine,
  cloneWeeklyLessonPlan,
  type TeacherPlanProfile,
  type WeeklyLessonPlan,
} from '../../engine/lessonPlanTypes';
import {
  fetchProxyStatus,
  UNCONFIGURED_PROXY_STATUS,
  type ProxyStatus,
} from '../../engine/marksheetScanner';
import type { Grade, StrandId } from '../../engine/types';
import { LessonPlanAiModal } from './LessonPlanAiModal';
import { LessonPlanProfileModal } from './LessonPlanProfileModal';
import { LessonPlanSidebar } from './LessonPlanSidebar';
import { LessonPlanTopActionBar } from './LessonPlanTopActionBar';
import { WeeklyLessonPlanSheet } from './WeeklyLessonPlanSheet';

export interface LessonPlanWorkspaceProps {
  initialGrade: Grade;
  initialOutcomeCode: string;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMatchingWorksheet: (grade: Grade, outcomeCode: string) => void;
  onOpenMatchingTeach: (grade: Grade, outcomeCode: string) => void;
  onOpenMatchingPuzzle: (grade: Grade, outcomeCode: string) => void;
}

interface UndoSnapshot {
  label: 'Auto-Fill' | 'AI';
  plan: WeeklyLessonPlan;
}

function buildAssignmentsFromPlan(
  plan: WeeklyLessonPlan,
): [DayAssignmentOverride, DayAssignmentOverride, DayAssignmentOverride] {
  return [
    {
      outcomeCode: plan.days[0].outcomeCode || plan.primaryOutcomeCode,
      indicatorCodes: [...plan.days[0].indicatorCodes],
    },
    {
      outcomeCode: plan.days[1].outcomeCode || plan.primaryOutcomeCode,
      indicatorCodes: [...plan.days[1].indicatorCodes],
    },
    {
      outcomeCode: plan.days[2].outcomeCode || plan.primaryOutcomeCode,
      indicatorCodes: [...plan.days[2].indicatorCodes],
    },
  ];
}

function resolveDefaultDayAssignments(
  primaryCode: string,
  secondaryCode?: string,
): [DayAssignmentOverride, DayAssignmentOverride, DayAssignmentOverride] {
  const primary = getOutcomeByCode(primaryCode);
  if (!primary) {
    return [
      { outcomeCode: primaryCode, indicatorCodes: [] },
      { outcomeCode: primaryCode, indicatorCodes: [] },
      { outcomeCode: primaryCode, indicatorCodes: [] },
    ];
  }
  const secondary = secondaryCode ? getOutcomeByCode(secondaryCode) : undefined;
  const dist = distributeIndicatorsAcrossDays(primary, secondary);
  return [
    {
      outcomeCode: dist[0].outcome.code,
      indicatorCodes: dist[0].indicators.map((i) => i.code),
    },
    {
      outcomeCode: dist[1].outcome.code,
      indicatorCodes: dist[1].indicators.map((i) => i.code),
    },
    {
      outcomeCode: dist[2].outcome.code,
      indicatorCodes: dist[2].indicators.map((i) => i.code),
    },
  ];
}

export function LessonPlanWorkspace({
  initialGrade,
  initialOutcomeCode,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMatchingWorksheet,
  onOpenMatchingTeach,
  onOpenMatchingPuzzle,
}: LessonPlanWorkspaceProps) {
  const [profile, setProfile] = useState<TeacherPlanProfile>(() =>
    loadTeacherProfile(),
  );
  const [savedPlans, setSavedPlans] = useState<WeeklyLessonPlan[]>(() =>
    loadSavedLessonPlans(),
  );

  const resolvedInitialOutcome =
    getOutcomeByCode(initialOutcomeCode) ??
    getOutcomesForSelection({ grade: initialGrade })[0];

  const [grade, setGrade] = useState<Grade>(
    () => resolvedInitialOutcome?.grade ?? initialGrade,
  );
  const [strandId, setStrandId] = useState<StrandId>(
    () => resolvedInitialOutcome?.strandId ?? 'NA',
  );
  const [subStrand, setSubStrand] = useState<string>(
    () => resolvedInitialOutcome?.subStrand ?? '',
  );
  const [primaryOutcomeCode, setPrimaryOutcomeCode] = useState<string>(
    () => resolvedInitialOutcome?.code ?? initialOutcomeCode,
  );
  const [secondaryOutcomeCode, setSecondaryOutcomeCode] = useState<string>('');
  const [weekNumber, setWeekNumber] = useState<number>(1);
  const [dateRange, setDateRange] = useState<string>('');
  const [dayAssignments, setDayAssignments] = useState<
    [DayAssignmentOverride, DayAssignmentOverride, DayAssignmentOverride]
  >(() =>
    resolveDefaultDayAssignments(
      resolvedInitialOutcome?.code ?? initialOutcomeCode,
    ),
  );

  const [plan, setPlan] = useState<WeeklyLessonPlan>(() =>
    generateWeeklyLessonPlan({
      grade: resolvedInitialOutcome?.grade ?? initialGrade,
      primaryOutcomeCode: resolvedInitialOutcome?.code ?? initialOutcomeCode,
      weekNumber: 1,
      dateRange: '',
      profile: loadTeacherProfile(),
    }),
  );

  /** Tracks whether the current plan has manual inline edits worth protecting via Undo */
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [proxyStatus, setProxyStatus] = useState<ProxyStatus>(
    UNCONFIGURED_PROXY_STATUS,
  );
  const [justSaved, setJustSaved] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!aiModalOpen) return;
    let cancelled = false;
    void fetchProxyStatus().then((status) => {
      if (!cancelled) setProxyStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [aiModalOpen]);

  /**
   * Navigates cleanly to a newly chosen Grade / Strand / Sub-strand / Outcome:
   * clears any prior Undo snapshot & dirty flag (fresh navigation is NOT an accidental overwrite)
   * and updates the live preview immediately so Undo can never jump back to a previous grade.
   */
  const navigateToSelection = (params: {
    nextGrade: Grade;
    nextStrandId: StrandId;
    nextSubStrand: string;
    nextPrimaryCode: string;
    nextSecondaryCode: string;
    nextAssignments: [
      DayAssignmentOverride,
      DayAssignmentOverride,
      DayAssignmentOverride,
    ];
  }) => {
    setGrade(params.nextGrade);
    setStrandId(params.nextStrandId);
    setSubStrand(params.nextSubStrand);
    setPrimaryOutcomeCode(params.nextPrimaryCode);
    setSecondaryOutcomeCode(params.nextSecondaryCode);
    setDayAssignments(params.nextAssignments);
    setUndoSnapshot(null);
    setIsDirty(false);
    setPlan((prev) =>
      generateWeeklyLessonPlan({
        grade: params.nextGrade,
        primaryOutcomeCode: params.nextPrimaryCode,
        secondaryOutcomeCode: params.nextSecondaryCode || undefined,
        weekNumber,
        dateRange,
        year: profile.year,
        semester: profile.semester,
        profile,
        dayAssignments: params.nextAssignments,
        planId: prev.id,
      }),
    );
  };

  const handleInlinePlanUpdate = (
    updater: (prev: WeeklyLessonPlan) => WeeklyLessonPlan,
  ) => {
    setPlan(updater);
    setIsDirty(true);
  };

  const handleProfileChange = (next: TeacherPlanProfile) => {
    const saved = saveTeacherProfile(next);
    setProfile(saved);
    setPlan((prev) => ({
      ...prev,
      year: saved.year,
      semester: saved.semester,
      headerTitleLine: buildHeaderTitleLine(saved.year),
      headerSemesterLine: buildHeaderSemesterLine(saved.semester),
      teacherName: saved.teacherName,
      supervisorName: saved.supervisorName,
      supervisor: {
        ...prev.supervisor,
        name: saved.supervisorName,
        designation: saved.supervisorDesignation,
      },
      days: [
        {
          ...prev.days[0],
          schedule: { ...saved.daySchedule[0] },
          starterActivities: saved.defaultStarterText,
        },
        {
          ...prev.days[1],
          schedule: { ...saved.daySchedule[1] },
          starterActivities: saved.defaultStarterText,
        },
        {
          ...prev.days[2],
          schedule: { ...saved.daySchedule[2] },
          starterActivities: saved.defaultStarterText,
        },
      ],
    }));
  };

  const handleResetFaecSchedule = () => {
    handleProfileChange(resetProfileToFaecSchedule(profile));
  };

  const handleGradeChange = (nextGrade: Grade) => {
    const nextOutcomes = getOutcomesForSelection({ grade: nextGrade });
    const first = nextOutcomes[0];
    if (!first) return;
    navigateToSelection({
      nextGrade,
      nextStrandId: first.strandId,
      nextSubStrand: first.subStrand,
      nextPrimaryCode: first.code,
      nextSecondaryCode: '',
      nextAssignments: resolveDefaultDayAssignments(first.code),
    });
  };

  const handleStrandChange = (nextStrand: StrandId) => {
    const subStrands = getSubStrandsForGradeAndStrand(grade, nextStrand);
    const nextSub = subStrands[0] ?? '';
    const outcomes = getOutcomesForSelection({
      grade,
      strandId: nextStrand,
      subStrand: nextSub,
    });
    const first = outcomes[0];
    if (!first) return;
    navigateToSelection({
      nextGrade: grade,
      nextStrandId: nextStrand,
      nextSubStrand: nextSub,
      nextPrimaryCode: first.code,
      nextSecondaryCode: '',
      nextAssignments: resolveDefaultDayAssignments(first.code),
    });
  };

  const handleSubStrandChange = (nextSub: string) => {
    const outcomes = getOutcomesForSelection({
      grade,
      strandId,
      subStrand: nextSub,
    });
    const first = outcomes[0];
    if (!first) return;
    navigateToSelection({
      nextGrade: grade,
      nextStrandId: strandId,
      nextSubStrand: nextSub,
      nextPrimaryCode: first.code,
      nextSecondaryCode: '',
      nextAssignments: resolveDefaultDayAssignments(first.code),
    });
  };

  const handlePrimaryOutcomeChange = (nextCode: string) => {
    const nextSecondary =
      secondaryOutcomeCode === nextCode ? '' : secondaryOutcomeCode;
    navigateToSelection({
      nextGrade: grade,
      nextStrandId: strandId,
      nextSubStrand: subStrand,
      nextPrimaryCode: nextCode,
      nextSecondaryCode: nextSecondary,
      nextAssignments: resolveDefaultDayAssignments(
        nextCode,
        nextSecondary || undefined,
      ),
    });
  };

  const handleSecondaryOutcomeChange = (nextSecondary: string) => {
    navigateToSelection({
      nextGrade: grade,
      nextStrandId: strandId,
      nextSubStrand: subStrand,
      nextPrimaryCode: primaryOutcomeCode,
      nextSecondaryCode: nextSecondary,
      nextAssignments: resolveDefaultDayAssignments(
        primaryOutcomeCode,
        nextSecondary || undefined,
      ),
    });
  };

  const handleWeekNumberChange = (nextWeek: number) => {
    setWeekNumber(nextWeek);
    setPlan((prev) => ({
      ...prev,
      weekNumber: nextWeek,
      headerWeekLine: buildHeaderWeekLine(nextWeek, prev.dateRange),
    }));
  };

  const handleDateRangeChange = (nextRange: string) => {
    setDateRange(nextRange);
    setPlan((prev) => ({
      ...prev,
      dateRange: nextRange,
      headerWeekLine: buildHeaderWeekLine(prev.weekNumber, nextRange),
    }));
  };

  const handleDayAssignmentChange = (
    dayIndex: 0 | 1 | 2,
    next: DayAssignmentOverride,
  ) => {
    setDayAssignments((prev) => {
      const updated: [
        DayAssignmentOverride,
        DayAssignmentOverride,
        DayAssignmentOverride,
      ] = [prev[0], prev[1], prev[2]];
      updated[dayIndex] = next;
      return updated;
    });
  };

  const handleAutoFill = () => {
    // Only snapshot for Undo when overwriting manual edits on the active plan
    if (isDirty) {
      setUndoSnapshot({
        label: 'Auto-Fill',
        plan: cloneWeeklyLessonPlan(plan),
      });
    } else {
      setUndoSnapshot(null);
    }

    const regenerated = generateWeeklyLessonPlan({
      grade,
      primaryOutcomeCode,
      secondaryOutcomeCode: secondaryOutcomeCode || undefined,
      weekNumber,
      dateRange,
      year: profile.year,
      semester: profile.semester,
      profile,
      dayAssignments,
      planId: plan.id,
    });

    setPlan(regenerated);
    setIsDirty(false);
    setMobileSidebarOpen(false);
  };

  const handleApplyAiProposal = (
    proposal: AiPlanEnhancementProposal,
    selection: PlanApplySelection,
  ) => {
    setUndoSnapshot({
      label: 'AI',
      plan: cloneWeeklyLessonPlan(plan),
    });
    setPlan((prev) => applyAiPlanEnhancement(prev, proposal, selection));
    setIsDirty(true);
    setAiModalOpen(false);
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    const restored = cloneWeeklyLessonPlan(undoSnapshot.plan);
    setPlan(restored);
    setDayAssignments(buildAssignmentsFromPlan(restored));
    setIsDirty(true);
    setUndoSnapshot(null);
  };

  const handleSavePlan = () => {
    const nextArchive = saveLessonPlan(plan);
    setSavedPlans(nextArchive);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  const handleLoadPlan = (loaded: WeeklyLessonPlan) => {
    const copy = cloneWeeklyLessonPlan(loaded);
    setPlan(copy);
    setGrade(copy.grade);
    setStrandId(copy.strandId);
    const matched = getOutcomeByCode(copy.primaryOutcomeCode);
    if (matched) {
      setSubStrand(matched.subStrand);
    }
    setPrimaryOutcomeCode(copy.primaryOutcomeCode);
    setSecondaryOutcomeCode(copy.secondaryOutcomeCode ?? '');
    setWeekNumber(copy.weekNumber);
    setDateRange(copy.dateRange);
    setDayAssignments(buildAssignmentsFromPlan(copy));
    setUndoSnapshot(null);
    setIsDirty(false);
    setMobileSidebarOpen(false);
  };

  const handleDuplicatePlan = (planId: string) => {
    const { plans, duplicated } = duplicateLessonPlan(planId);
    setSavedPlans(plans);
    if (duplicated) {
      handleLoadPlan(duplicated);
    }
  };

  const handleDeletePlan = (planId: string) => {
    const next = deleteLessonPlan(planId);
    setSavedPlans(next);
  };

  const handleExportDocx = async () => {
    setIsExportingDocx(true);
    setExportSuccess(null);
    try {
      const filename = await exportLessonPlanDocx(plan);
      setExportSuccess(filename);
      setTimeout(() => setExportSuccess(null), 2400);
    } finally {
      setIsExportingDocx(false);
    }
  };

  const sidebarProps = {
    grade,
    onGradeChange: handleGradeChange,
    weekNumber,
    onWeekNumberChange: handleWeekNumberChange,
    dateRange,
    onDateRangeChange: handleDateRangeChange,
    strandId,
    onStrandChange: handleStrandChange,
    subStrand,
    onSubStrandChange: handleSubStrandChange,
    primaryOutcomeCode,
    onPrimaryOutcomeChange: handlePrimaryOutcomeChange,
    secondaryOutcomeCode,
    onSecondaryOutcomeChange: handleSecondaryOutcomeChange,
    dayAssignments,
    onDayAssignmentChange: handleDayAssignmentChange,
    onAutoFill: handleAutoFill,
    onOpenMatchingWorksheet: () =>
      onOpenMatchingWorksheet(plan.grade, plan.primaryOutcomeCode),
    onOpenMatchingTeach: () =>
      onOpenMatchingTeach(plan.grade, plan.primaryOutcomeCode),
    onOpenMatchingPuzzle: () =>
      onOpenMatchingPuzzle(plan.grade, plan.primaryOutcomeCode),
  };

  return (
    <div className="studio-shell flex min-h-0 flex-1 w-full overflow-hidden">
      {/* Desktop Collapsible Sidebar */}
      {!sidebarCollapsed && (
        <div
          data-testid="plan-desktop-sidebar"
          className="no-print hidden h-full w-[296px] shrink-0 lg:block"
        >
          <LessonPlanSidebar {...sidebarProps} />
        </div>
      )}

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Weekly Lesson Plan Setup"
        >
          <div
            className="fixed inset-0 bg-ink/55 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="safe-pb relative z-10 h-full w-[300px] max-w-[85vw] bg-surface-elevated">
            <LessonPlanSidebar
              {...sidebarProps}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Column: Top Action Bar + Live A4 Landscape Sheet */}
      <div className="studio-main flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <LessonPlanTopActionBar
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={onToggleSidebar}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          profile={profile}
          onOpenProfileModal={() => setProfileModalOpen(true)}
          savedPlans={savedPlans}
          activePlanId={plan.id}
          onSaveWeek={handleSavePlan}
          justSaved={justSaved}
          onLoadPlan={handleLoadPlan}
          onDuplicatePlan={handleDuplicatePlan}
          onDeletePlan={handleDeletePlan}
          onAutoFill={handleAutoFill}
          onOpenAiEnhance={() => setAiModalOpen(true)}
          undoLabel={undoSnapshot?.label ?? null}
          onUndo={handleUndo}
          onPrint={() => window.print()}
          onExportDocx={() => void handleExportDocx()}
          isExportingDocx={isExportingDocx}
          exportSuccessMessage={exportSuccess}
        />

        <main className="print-stage flex-1 overflow-y-auto px-3 py-5 sm:px-6 lg:py-6">
          <div className="no-print mx-auto mb-3 flex max-w-[1123px] flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
            <span>
              Click any cell on the FAEC weekly plan sheet to edit directly
              before printing or exporting to Word (.docx).
            </span>
            <span className="tabular-nums">
              A4 Landscape · Times New Roman 11pt ·{' '}
              {plan.days.map((d) => `${d.schedule.totalMinutes}m`).join(' / ')}
            </span>
          </div>

          <WeeklyLessonPlanSheet
            plan={plan}
            onUpdatePlan={handleInlinePlanUpdate}
          />
        </main>
      </div>

      {profileModalOpen && (
        <LessonPlanProfileModal
          profile={profile}
          onProfileChange={handleProfileChange}
          onResetFaecSchedule={handleResetFaecSchedule}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {aiModalOpen && (
        <LessonPlanAiModal
          plan={plan}
          proxyStatus={proxyStatus}
          onApply={handleApplyAiProposal}
          onCancel={() => setAiModalOpen(false)}
        />
      )}
    </div>
  );
}
