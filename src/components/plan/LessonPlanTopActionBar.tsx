import {
  Check,
  ChevronDown,
  Copy,
  FileDown,
  FolderOpen,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  TeacherPlanProfile,
  WeeklyLessonPlan,
} from '../../engine/lessonPlanTypes';

export interface LessonPlanTopActionBarProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileSidebar: () => void;
  profile: TeacherPlanProfile;
  onOpenProfileModal: () => void;
  savedPlans: readonly WeeklyLessonPlan[];
  activePlanId: string;
  onSaveWeek: () => void;
  justSaved: boolean;
  onLoadPlan: (plan: WeeklyLessonPlan) => void;
  onDuplicatePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  deletedPlanLabel?: string | null;
  onRestoreDeletedPlan?: () => void;
  onAutoFill: () => void;
  onOpenAiEnhance: () => void;
  undoLabel: string | null;
  onUndo: () => void;
  onPrint: () => void;
  onExportDocx: () => void;
  isExportingDocx: boolean;
  exportSuccessMessage: string | null;
}

export function LessonPlanTopActionBar({
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileSidebar,
  profile,
  onOpenProfileModal,
  savedPlans,
  activePlanId,
  onSaveWeek,
  justSaved,
  onLoadPlan,
  onDuplicatePlan,
  onDeletePlan,
  deletedPlanLabel = null,
  onRestoreDeletedPlan,
  onAutoFill,
  onOpenAiEnhance,
  undoLabel,
  onUndo,
  onPrint,
  onExportDocx,
  isExportingDocx,
  exportSuccessMessage,
}: LessonPlanTopActionBarProps) {
  const [savedOpen, setSavedOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const savedPopoverRef = useRef<HTMLDivElement>(null);
  const savedButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!savedOpen) {
      setPopoverCoords(null);
      return;
    }

    const updatePosition = () => {
      const btn = savedButtonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPopoverCoords(null);
        return;
      }
      const margin = 12;
      const width = Math.min(290, Math.max(220, window.innerWidth - margin * 2));
      const left = Math.max(
        margin,
        Math.min(rect.left, window.innerWidth - width - margin),
      );
      const top = Math.min(
        rect.bottom + 6,
        Math.max(margin, window.innerHeight - 160),
      );
      setPopoverCoords({ top, left, width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [savedOpen]);

  const teacherNameTrimmed = profile.teacherName.trim();
  const hasTeacherName = teacherNameTrimmed.length > 0;

  useEffect(() => {
    if (!savedOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        savedPopoverRef.current &&
        !savedPopoverRef.current.contains(event.target as Node)
      ) {
        setSavedOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSavedOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [savedOpen]);

  return (
    <header className="no-print border-b border-border bg-surface-elevated px-2.5 py-2 sm:px-3.5 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-1.5 2xl:flex-nowrap">
        {/* Left group: Sidebar toggle + Profile + Saved (N) + Auto-Fill + AI Enhance + Undo */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open lesson plan menu"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink hover:border-border-strong lg:hidden"
          >
            <Menu className="h-4 w-4" />
            <span>Plan Setup</span>
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            data-testid="plan-toggle-sidebar-btn"
            className="studio-transition hidden shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[12px] font-medium text-ink hover:border-border-strong lg:inline-flex"
            title={sidebarCollapsed ? 'Show Sidebar' : 'Hide Sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 text-ink-muted" />
            ) : (
              <PanelLeftClose className="h-4 w-4 text-ink-muted" />
            )}
            <span className="hidden 2xl:inline">
              {sidebarCollapsed ? 'Show Sidebar' : 'Hide Sidebar'}
            </span>
          </button>

          {/* Teacher Profile Modal Trigger */}
          <button
            type="button"
            onClick={onOpenProfileModal}
            data-testid="plan-profile-btn"
            title="Teacher Profile & FAEC Schedule"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink hover:border-accent hover:text-accent"
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="max-w-[110px] truncate">
              {hasTeacherName ? teacherNameTrimmed : 'Set Profile'}
            </span>
            {!hasTeacherName && (
              <span
                aria-label="Profile incomplete"
                data-testid="profile-empty-dot"
                className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
              />
            )}
          </button>

          {/* Saved Plans Popover Trigger */}
          <div ref={savedPopoverRef} className="relative">
            <button
              ref={savedButtonRef}
              type="button"
              onClick={() => setSavedOpen((v) => !v)}
              aria-expanded={savedOpen}
              aria-haspopup="dialog"
              data-testid="plan-saved-popover-btn"
              className={`studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium ${
                savedOpen
                  ? 'border-accent bg-accent-soft text-accent'
                  : justSaved
                    ? 'border-ready/40 bg-ready-bg text-ready'
                    : 'border-border bg-surface-elevated text-ink hover:border-border-strong'
              }`}
            >
              {justSaved ? (
                <Check className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              )}
              <span className="tabular-nums">
                {justSaved ? 'Saved' : `Saved (${savedPlans.length})`}
              </span>
              <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
            </button>

            {savedOpen && (
              <div
                role="dialog"
                aria-label="Saved Weekly Plans"
                data-testid="plan-saved-popover"
                style={
                  popoverCoords
                    ? {
                        position: 'fixed',
                        top: popoverCoords.top,
                        left: popoverCoords.left,
                        width: popoverCoords.width,
                      }
                    : undefined
                }
                className={`z-40 rounded-xl border border-border-strong bg-surface-elevated p-2.5 shadow-lg ${
                  popoverCoords
                    ? ''
                    : 'absolute right-0 top-full mt-1.5 w-[290px] max-w-[calc(100vw-24px)] sm:left-0 sm:right-auto'
                }`}
              >
                <button
                  type="button"
                  onClick={onSaveWeek}
                  data-testid="plan-save-week-btn"
                  className={`studio-transition inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${
                    justSaved
                      ? 'bg-ready text-white'
                      : 'bg-ink text-white hover:bg-ink/90'
                  }`}
                >
                  {justSaved ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{justSaved ? 'Saved Current Plan ✓' : 'Save Current Plan'}</span>
                </button>

                {deletedPlanLabel && onRestoreDeletedPlan && (
                  <div
                    role="status"
                    className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-[11.5px] text-ink"
                  >
                    <span className="truncate">Deleted {deletedPlanLabel}</span>
                    <button
                      type="button"
                      onClick={onRestoreDeletedPlan}
                      className="shrink-0 font-semibold text-accent hover:underline"
                    >
                      Undo
                    </button>
                  </div>
                )}

                <div className="mt-2.5 border-t border-border pt-2">
                  {savedPlans.length === 0 ? (
                    <p className="py-3 text-center text-[12px] text-ink-muted">
                      No saved weekly plans yet.
                    </p>
                  ) : (
                    <ul className="max-h-[240px] space-y-1.5 overflow-y-auto pr-0.5">
                      {savedPlans.map((sp) => {
                        const isActive = sp.id === activePlanId;
                        return (
                          <li
                            key={sp.id}
                            className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-[12px] ${
                              isActive
                                ? 'border-accent/50 bg-accent-soft'
                                : 'border-border bg-surface'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onLoadPlan(sp);
                                setSavedOpen(false);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="truncate font-semibold text-ink tabular-nums">
                                W{sp.weekNumber} · G{sp.grade} ·{' '}
                                {sp.primaryOutcomeCode}
                              </div>
                              <div className="truncate text-[11px] text-ink-muted">
                                {sp.dateRange || sp.subStrandLabel}
                              </div>
                            </button>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onDuplicatePlan(sp.id)}
                                title="Duplicate plan"
                                aria-label={`Duplicate Week ${sp.weekNumber} plan`}
                                className="rounded p-1 text-ink-muted hover:bg-surface-elevated hover:text-ink"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeletePlan(sp.id)}
                                title="Delete plan"
                                aria-label={`Delete Week ${sp.weekNumber} plan`}
                                className="rounded p-1 text-ink-muted hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onAutoFill}
            data-testid="plan-autofill-top-btn"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink hover:border-accent hover:text-accent"
          >
            <Wand2 className="h-3.5 w-3.5 text-accent" />
            <span className="hidden 2xl:inline">Auto-Fill from Syllabus</span>
            <span className="2xl:hidden">Auto-Fill</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiEnhance}
            data-testid="plan-ai-enhance-btn"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-[12px] font-semibold text-accent hover:border-accent hover:bg-accent hover:text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Enhance</span>
          </button>

          {undoLabel && (
            <button
              type="button"
              onClick={onUndo}
              data-testid="plan-undo-btn"
              className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-[12px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Undo {undoLabel}</span>
            </button>
          )}
        </div>

        {/* Right group: Print / Save PDF + Export Word (.docx) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onPrint}
            data-testid="plan-print-btn"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink hover:border-border-strong"
          >
            <Printer className="h-3.5 w-3.5 text-ink-muted" />
            <span className="hidden sm:inline">Print / PDF</span>
            <span className="sm:hidden">Print</span>
          </button>

          <button
            type="button"
            onClick={onExportDocx}
            disabled={isExportingDocx}
            data-testid="plan-export-docx-btn"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-white shadow-xs hover:bg-accent-hover disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" />
            <span>
              {isExportingDocx
                ? 'Exporting…'
                : exportSuccessMessage
                  ? 'Exported ✓'
                  : 'Export Word (.docx)'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
