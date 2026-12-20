import { Check, Search, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { STRANDS } from '../data/syllabus';
import type {
  ExamBlueprint,
  Grade,
  StrandId,
  SyllabusOutcome,
} from '../engine/types';

export type WorksheetBuilderMode = 'single' | 'exam' | 'drills';
export type ExamSidebarSubTab = 'my-exam' | 'browse';

const COMPACT_STRAND_LABELS: Record<StrandId, string> = {
  NA: 'Number',
  MG: 'Geometry',
  CD: 'Data',
  MPS: 'MPS',
};

export interface StudioSidebarProps {
  grade: Grade;
  onGradeChange: (grade: Grade) => void;
  strandId: StrandId | 'ALL';
  onStrandChange: (strandId: StrandId | 'ALL') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  outcomes: SyllabusOutcome[];
  selectedOutcomeCode: string;
  onSelectOutcome: (code: string) => void;
  onCloseMobile?: () => void;
  hideDesktopMasthead?: boolean;
  /** Optional Worksheets-only mode toggle, Exam Builder blueprint, & Drills panel */
  worksheetMode?: WorksheetBuilderMode;
  onWorksheetModeChange?: (mode: WorksheetBuilderMode) => void;
  examBlueprint?: ExamBlueprint;
  onToggleBlueprintOutcome?: (code: string) => void;
  examPanel?: ReactNode;
  drillsPanel?: ReactNode;
  /** Controlled or uncontrolled Exam Builder 2-tab state (`My Exam` | `Browse Topics`) */
  examSubTab?: ExamSidebarSubTab;
  onExamSubTabChange?: (tab: ExamSidebarSubTab) => void;
}

export function StudioSidebar({
  grade,
  onGradeChange,
  strandId,
  onStrandChange,
  searchQuery,
  onSearchChange,
  outcomes,
  selectedOutcomeCode,
  onSelectOutcome,
  onCloseMobile,
  hideDesktopMasthead = false,
  worksheetMode,
  onWorksheetModeChange,
  examBlueprint,
  onToggleBlueprintOutcome,
  examPanel,
  drillsPanel,
  examSubTab: controlledExamSubTab,
  onExamSubTabChange,
}: StudioSidebarProps) {
  const [internalExamSubTab, setInternalExamSubTab] =
    useState<ExamSidebarSubTab>('my-exam');

  const activeExamSubTab = controlledExamSubTab ?? internalExamSubTab;
  const setExamSubTab = (tab: ExamSidebarSubTab) => {
    if (onExamSubTabChange) {
      onExamSubTabChange(tab);
    } else {
      setInternalExamSubTab(tab);
    }
  };

  const isExamMode = worksheetMode === 'exam' && Boolean(examBlueprint);
  const isDrillsMode = worksheetMode === 'drills';
  const showBrowseOutcomes = !isDrillsMode && (!isExamMode || activeExamSubTab === 'browse');

  const blueprintCountMap = new Map<string, number>();
  if (isExamMode && examBlueprint) {
    for (const item of examBlueprint.items) {
      blueprintCountMap.set(item.outcomeCode.toUpperCase(), item.count);
    }
  }

  return (
    <aside
      aria-label="NIE Syllabus Browser"
      className="no-print flex h-full w-full flex-col border-r border-border bg-surface text-ink"
    >
      {/* Masthead */}
      <div
        className={`flex items-start justify-between border-b border-border px-4 py-3 ${
          hideDesktopMasthead ? 'lg:hidden' : ''
        }`}
      >
        <div>
          <div className="flex items-baseline gap-2">
            <h1 className="text-[19px] font-bold tracking-[-0.025em] text-ink leading-tight">
              Primary Hisaabu
            </h1>
          </div>
          <p className="mt-0.5 text-left text-[13px] text-ink-muted">
            <span className="dhivehi" lang="dv">
              ޕްރައިމަރީ ހިސާބު
            </span>
          </p>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close syllabus sidebar"
            className="studio-transition rounded-md p-1.5 text-ink-muted hover:bg-border/50 hover:text-ink lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Top Controls: Grade + Mode Switch + Optional Exam Sub-Tabs + Search */}
      <div className="border-b border-border px-3.5 py-2.5">
        <div
          role="tablist"
          aria-label="Select grade"
          className="grid grid-cols-3 rounded-lg border border-border bg-stage/60 p-0.5"
        >
          {([4, 5, 6] as const).map((g) => {
            const active = grade === g;
            return (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onGradeChange(g)}
                className={`studio-transition rounded-md px-1 py-1 text-[12.5px] font-semibold whitespace-nowrap ${
                  active
                    ? 'bg-surface-elevated text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Grade {g}
              </button>
            );
          })}
        </div>

        {/* Optional Single Topic | Exam Builder | Drills Segmented Toggle (Worksheets mode only) */}
        {worksheetMode && onWorksheetModeChange && (
          <div
            role="tablist"
            aria-label="Worksheet builder mode"
            className="mt-2 grid grid-cols-[1.12fr_1.12fr_0.76fr] rounded-lg border border-border bg-stage/60 p-0.5"
          >
            {(
              [
                { id: 'single', label: 'Single Topic' },
                { id: 'exam', label: 'Exam Builder' },
                { id: 'drills', label: 'Drills' },
              ] as const
            ).map((tab) => {
              const active = worksheetMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`worksheet-mode-${tab.id}`}
                  onClick={() => onWorksheetModeChange(tab.id)}
                  className={`studio-transition rounded-md px-1 py-1 text-[11.5px] font-semibold whitespace-nowrap ${
                    active
                      ? 'bg-accent text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Exam Builder 2-Tab Switch: My Exam (N) | Browse Topics (Zero Nested Scrollbars) */}
        {isExamMode && examBlueprint && (
          <div
            role="tablist"
            aria-label="Exam builder view"
            className="mt-2 grid grid-cols-2 rounded-lg border border-border bg-stage/55 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeExamSubTab === 'my-exam'}
              data-testid="exam-subtab-my-exam"
              onClick={() => setExamSubTab('my-exam')}
              className={`studio-transition tabular-nums rounded-md px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap ${
                activeExamSubTab === 'my-exam'
                  ? 'bg-ink text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              My Exam ({examBlueprint.items.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeExamSubTab === 'browse'}
              data-testid="exam-subtab-browse"
              onClick={() => setExamSubTab('browse')}
              className={`studio-transition rounded-md px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap ${
                activeExamSubTab === 'browse'
                  ? 'bg-ink text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Browse Topics
            </button>
          </div>
        )}

        {/* Search Input (Single Topic, Teach & Exam Browse Topics only) */}
        {showBrowseOutcomes && (
          <div className="relative mt-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search NIE code or topic..."
              aria-label="Search syllabus outcomes"
              className="studio-transition w-full rounded-lg border border-border bg-surface-elevated py-1.5 pr-7 pl-8 text-[12.5px] text-ink placeholder:text-ink-muted/80 focus:border-accent focus:outline-none"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Single-Scroll Body Area */}
      {isDrillsMode ? (
        drillsPanel
      ) : isExamMode && activeExamSubTab === 'my-exam' ? (
        examPanel
      ) : (
        <>
          {/* Compact Single-Row Strand Filter Strip */}
          <div
            role="tablist"
            aria-label="Filter by NIE strand"
            data-testid="sidebar-strand-strip"
            className="grid grid-cols-5 gap-0.5 border-b border-border bg-surface px-2.5 py-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={strandId === 'ALL'}
              onClick={() => onStrandChange('ALL')}
              title="All strands"
              className={`studio-transition rounded-md px-1 py-1 text-center text-[11px] font-semibold whitespace-nowrap ${
                strandId === 'ALL'
                  ? 'bg-ink text-white'
                  : 'text-ink-muted hover:bg-border/50 hover:text-ink'
              }`}
            >
              All
            </button>
            {STRANDS.map((strand) => {
              const active = strandId === strand.id;
              return (
                <button
                  key={strand.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onStrandChange(strand.id)}
                  title={strand.name}
                  className={`studio-transition rounded-md px-1 py-1 text-center text-[11px] font-semibold whitespace-nowrap ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:bg-border/50 hover:text-ink'
                  }`}
                >
                  {COMPACT_STRAND_LABELS[strand.id]}
                </button>
              );
            })}
          </div>

          {/* Full-Height Outcome List (Single Scroll Container) */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {outcomes.length === 0 ? (
              <div className="px-4 py-8 text-center text-[13px] text-ink-muted">
                No syllabus outcomes match this filter.
              </div>
            ) : (
              <ul
                className="divide-y divide-border"
                aria-label="Syllabus outcomes"
              >
                {outcomes.map((outcome) => {
                  const blueprintCount = isExamMode
                    ? blueprintCountMap.get(outcome.code.toUpperCase())
                    : undefined;
                  const isSelected = isExamMode
                    ? blueprintCount !== undefined
                    : outcome.code === selectedOutcomeCode;
                  const isReady = outcome.status === 'ready';

                  return (
                    <li key={outcome.code}>
                      <button
                        type="button"
                        aria-current={
                          !isExamMode && isSelected ? 'true' : undefined
                        }
                        aria-pressed={isExamMode ? isSelected : undefined}
                        onClick={() => {
                          if (isExamMode && onToggleBlueprintOutcome) {
                            onToggleBlueprintOutcome(outcome.code);
                          } else {
                            onSelectOutcome(outcome.code);
                            onCloseMobile?.();
                          }
                        }}
                        className={`studio-transition relative block w-full px-4 py-2.5 text-left ${
                          isSelected
                            ? 'bg-accent-soft'
                            : 'bg-surface hover:bg-surface-elevated'
                        }`}
                      >
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="absolute top-0 bottom-0 left-0 w-[3px] bg-accent"
                          />
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="tabular-nums text-[12.5px] font-bold text-ink">
                            {outcome.code}
                          </span>
                          {isExamMode ? (
                            blueprintCount !== undefined ? (
                              <span className="tabular-nums inline-flex items-center gap-1 rounded bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">
                                <Check className="h-3 w-3" />
                                <span>
                                  {blueprintCount}{' '}
                                  {blueprintCount === 1 ? 'Q' : 'Qs'}
                                </span>
                              </span>
                            ) : (
                              <span className="rounded bg-stage px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                                + Add
                              </span>
                            )
                          ) : (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                isReady
                                  ? 'bg-ready-bg text-ready'
                                  : 'bg-stage text-ink-muted'
                              }`}
                            >
                              {isReady ? 'Ready' : 'Coming Soon'}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[13px] font-medium leading-snug text-ink">
                          {outcome.shortTitle}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-ink-muted">
                          {outcome.subStrand}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}

      {/* Compact Curriculum Reference Footer */}
      <div className="border-t border-border px-4 py-2 text-[11.5px] text-ink-muted">
        NIE Revised National Curriculum · KS2
      </div>
    </aside>
  );
}
