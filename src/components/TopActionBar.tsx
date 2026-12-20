import {
  BookmarkCheck,
  Check,
  ChevronDown,
  FolderOpen,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import {
  DRILL_QUESTION_COUNTS,
  type DrillColumnOption,
  type DrillQuestionCount,
} from '../engine/arithmeticDrills';
import {
  clampStartNumber,
  countActivePaperCustomizations,
  DEFAULT_PAPER_OPTIONS,
  getSheetFontFamilyCss,
  MAX_START_NUMBER,
  MIN_START_NUMBER,
  SHEET_FONT_OPTIONS,
  SHEET_FONT_SIZES,
} from '../engine/paperOptions';
import type {
  AnswerLinesOption,
  ColumnLayoutOption,
  DifficultyTier,
  ExamBlueprint,
  PaperOptions,
  PaperOrientation,
  PaperSpacing,
  QuestionCount,
  SheetFontFamily,
  SheetFontSizePt,
} from '../engine/types';

export interface TopActionBarProps {
  tier: DifficultyTier;
  onTierChange: (tier: DifficultyTier) => void;
  questionCount: QuestionCount;
  onQuestionCountChange: (count: QuestionCount) => void;
  seed: string;
  onSeedChange: (seed: string) => void;
  onRegenerateSeed: () => void;
  includeAnswerKey: boolean;
  onToggleAnswerKey: () => void;
  paperOptions: PaperOptions;
  onPaperOptionsChange: (updater: (prev: PaperOptions) => PaperOptions) => void;
  canPrint: boolean;
  onPrint: () => void;
  onOpenMobileSidebar: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  /** Optional Exam Builder summary & Presets/Saved popover props */
  isExamBuilder?: boolean;
  examQuestionCount?: number;
  examTopicCount?: number;
  examBlueprint?: ExamBlueprint;
  examPresets?: readonly ExamBlueprint[];
  examSavedBlueprints?: readonly ExamBlueprint[];
  onLoadExamBlueprint?: (blueprint: ExamBlueprint) => void;
  onSaveExamBlueprint?: () => void;
  onDeleteSavedExamBlueprint?: (id: string) => void;
  onClearExamBlueprint?: () => void;
  /** Optional Arithmetic Drills mode props (swaps Qs to 8..30 and hides tier) */
  isDrillsMode?: boolean;
  drillQuestionCount?: DrillQuestionCount;
  drillColumnOverride?: DrillColumnOption;
  onDrillQuestionCountChange?: (count: DrillQuestionCount) => void;
  /** Opens the AI Worksheet Remix modal for the active worksheet */
  onOpenAiRemix?: () => void;
  canAiRemix?: boolean;
}

const TIERS: readonly { id: DifficultyTier; label: string }[] = [
  { id: 'support', label: 'Support' },
  { id: 'core', label: 'Core' },
  { id: 'challenge', label: 'Challenge' },
];

const COUNTS: readonly QuestionCount[] = [4, 6, 8, 10];

const ORIENTATIONS: readonly { id: PaperOrientation; label: string }[] = [
  { id: 'portrait', label: 'Portrait' },
  { id: 'landscape', label: 'Landscape' },
];

const COLUMN_OPTIONS: readonly { id: ColumnLayoutOption; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: '1-col', label: '1 Col' },
  { id: '2-col', label: '2 Col' },
];

const SPACING_OPTIONS: readonly { id: PaperSpacing; label: string }[] = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'spacious', label: 'Spacious' },
];

const ANSWER_LINES_OPTIONS: readonly {
  id: AnswerLinesOption;
  label: string;
}[] = [
  { id: 'standard', label: '2 Lines' },
  { id: 'tight', label: '1 Line' },
  { id: 'none', label: 'None' },
];

type HeaderElementKey =
  | 'showTopicTitle'
  | 'showGradeLabel'
  | 'showNameAndClass';

const HEADER_ELEMENTS: readonly {
  key: HeaderElementKey;
  label: string;
}[] = [
  { key: 'showTopicTitle', label: 'Topic Title' },
  { key: 'showGradeLabel', label: 'Grade Label' },
  { key: 'showNameAndClass', label: 'Name & Class Row' },
];

type OptionalElementKey =
  | 'showSchoolHeader'
  | 'showDateField'
  | 'showQuestionMarks'
  | 'showCodeAndDirections'
  | 'showDifficultyBadge'
  | 'showFooterAndSeed'
  | 'showMpsReflection';

const OPTIONAL_ELEMENTS: readonly {
  key: OptionalElementKey;
  label: string;
}[] = [
  { key: 'showSchoolHeader', label: 'School Header' },
  { key: 'showDateField', label: 'Date Field' },
  { key: 'showQuestionMarks', label: 'Question Marks & Score Box' },
  { key: 'showCodeAndDirections', label: 'NIE Code & Directions' },
  { key: 'showDifficultyBadge', label: 'Difficulty Badge' },
  { key: 'showFooterAndSeed', label: 'Page Footer & Seed' },
  { key: 'showMpsReflection', label: 'MPS Reflection Box' },
];

function useClampedPopoverStyle(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  preferredWidth: number,
  align: 'left' | 'auto-right' = 'left',
): CSSProperties | undefined {
  const [style, setStyle] = useState<CSSProperties | undefined>(undefined);

  useLayoutEffect(() => {
    if (!open) {
      setStyle(undefined);
      return;
    }

    const update = () => {
      if (typeof window === 'undefined' || window.innerWidth < 640) {
        setStyle(undefined);
        return;
      }
      const triggerEl = triggerRef.current;
      if (!triggerEl) return;
      const rect = triggerEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;
      const width = Math.min(preferredWidth, Math.max(200, vw - margin * 2));
      const preferredLeft =
        align === 'auto-right' && rect.left + width > vw - margin
          ? rect.right - width
          : rect.left;
      const left = Math.round(
        Math.max(margin, Math.min(preferredLeft, vw - width - margin)),
      );
      const top = Math.round(Math.max(margin, rect.bottom + 6));
      const maxHeight = Math.round(Math.max(220, vh - rect.bottom - 16));
      setStyle({
        position: 'fixed',
        top,
        left,
        width,
        maxHeight,
      });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, triggerRef, preferredWidth, align]);

  return style;
}

export function TopActionBar({
  tier,
  onTierChange,
  questionCount,
  onQuestionCountChange,
  seed,
  onSeedChange,
  onRegenerateSeed,
  includeAnswerKey,
  onToggleAnswerKey,
  paperOptions,
  onPaperOptionsChange,
  canPrint,
  onPrint,
  onOpenMobileSidebar,
  sidebarCollapsed = false,
  onToggleSidebar,
  isExamBuilder = false,
  examQuestionCount = 0,
  examTopicCount = 0,
  examBlueprint,
  examPresets = [],
  examSavedBlueprints = [],
  onLoadExamBlueprint,
  onSaveExamBlueprint,
  onDeleteSavedExamBlueprint,
  onClearExamBlueprint,
  isDrillsMode = false,
  drillQuestionCount = 16,
  drillColumnOverride = 'auto',
  onDrillQuestionCountChange,
  onOpenAiRemix,
  canAiRemix,
}: TopActionBarProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [justSavedExam, setJustSavedExam] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [startNumberDraft, setStartNumberDraft] = useState<string>(() =>
    String(paperOptions.startNumber),
  );
  const popoverRef = useRef<HTMLDivElement>(null);
  const optionsTriggerRef = useRef<HTMLButtonElement>(null);
  const presetsPopoverRef = useRef<HTMLDivElement>(null);
  const presetsTriggerRef = useRef<HTMLButtonElement>(null);

  const optionsPopoverStyle = useClampedPopoverStyle(
    optionsOpen,
    optionsTriggerRef,
    312,
    'auto-right',
  );
  const presetsPopoverStyle = useClampedPopoverStyle(
    presetsOpen,
    presetsTriggerRef,
    300,
    'left',
  );

  useEffect(() => {
    setStartNumberDraft(String(paperOptions.startNumber));
  }, [paperOptions.startNumber]);

  useEffect(() => {
    if (!presetsOpen) {
      setConfirmClear(false);
      setConfirmDeleteId(null);
    }
  }, [presetsOpen]);

  const activeCount = countActivePaperCustomizations(paperOptions);
  const hasAnyCustomization =
    activeCount > 0 ||
    paperOptions.schoolName !== DEFAULT_PAPER_OPTIONS.schoolName;
  const visibleOptionalElements = isDrillsMode
    ? OPTIONAL_ELEMENTS.filter(
        (item) =>
          item.key !== 'showDifficultyBadge' && item.key !== 'showMpsReflection',
      )
    : OPTIONAL_ELEMENTS;
  const isColumnsOverriddenByDrills =
    isDrillsMode && drillColumnOverride !== 'auto';

  const gradeSavedBlueprints = examBlueprint
    ? examSavedBlueprints.filter((b) => b.grade === examBlueprint.grade)
    : [];

  useEffect(() => {
    if (!optionsOpen && !presetsOpen) return;

    const handlePointerDown = (event: Event) => {
      const target = event.target as Node | null;
      if (
        optionsOpen &&
        popoverRef.current &&
        target &&
        !popoverRef.current.contains(target)
      ) {
        setOptionsOpen(false);
      }
      if (
        presetsOpen &&
        presetsPopoverRef.current &&
        target &&
        !presetsPopoverRef.current.contains(target)
      ) {
        setPresetsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOptionsOpen(false);
        setPresetsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen, presetsOpen]);

  const handleSaveExamClick = () => {
    if (!onSaveExamBlueprint) return;
    onSaveExamBlueprint();
    setJustSavedExam(true);
    window.setTimeout(() => setJustSavedExam(false), 1800);
  };

  const setOrientation = (orientation: PaperOrientation) => {
    onPaperOptionsChange((prev) => ({ ...prev, orientation }));
  };

  const setColumnLayout = (columnLayout: ColumnLayoutOption) => {
    onPaperOptionsChange((prev) => ({ ...prev, columnLayout }));
  };

  const setSpacing = (spacing: PaperSpacing) => {
    onPaperOptionsChange((prev) => ({ ...prev, spacing }));
  };

  const setAnswerLines = (answerLines: AnswerLinesOption) => {
    onPaperOptionsChange((prev) => ({ ...prev, answerLines }));
  };

  const setFontFamily = (fontFamily: SheetFontFamily) => {
    onPaperOptionsChange((prev) => ({ ...prev, fontFamily }));
  };

  const setFontSizePt = (fontSizePt: SheetFontSizePt) => {
    onPaperOptionsChange((prev) => ({ ...prev, fontSizePt }));
  };

  const toggleOption = (key: OptionalElementKey | HeaderElementKey) => {
    onPaperOptionsChange((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setStartNumber = (next: number) => {
    onPaperOptionsChange((prev) => ({
      ...prev,
      startNumber: clampStartNumber(next),
    }));
  };

  const handleResetToMinimal = () => {
    onPaperOptionsChange(() => ({ ...DEFAULT_PAPER_OPTIONS }));
  };

  return (
    <header className="no-print border-b border-border bg-surface-elevated px-2 py-1.5 sm:px-3.5 sm:py-2 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1.5 sm:gap-1.5 2xl:gap-2 xl:flex-nowrap">
        {/* Mobile sidebar button (Row 1 on <640px, hidden on lg+) */}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open syllabus menu"
          className="studio-transition order-1 inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-[12px] font-medium text-ink hover:border-border-strong sm:gap-1.5 sm:px-2.5 sm:text-[13px] lg:hidden"
        >
          <Menu className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>{isDrillsMode ? 'Drills' : 'Syllabus'}</span>
        </button>

        {/* Desktop collapsible left sidebar toggle (lg+ only) */}
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            aria-pressed={sidebarCollapsed}
            title={sidebarCollapsed ? 'Show syllabus sidebar' : 'Hide syllabus sidebar'}
            data-testid="desktop-sidebar-toggle"
            className="studio-transition order-1 hidden shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1 text-[12.5px] font-medium text-ink hover:border-border-strong lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftClose className="h-3.5 w-3.5" />
            )}
            <span className="hidden 2xl:inline">
              {sidebarCollapsed ? 'Show Sidebar' : 'Hide Sidebar'}
            </span>
          </button>
        )}

        {/* Difficulty Tier Segmented Control (hidden in Drills mode) */}
        {!isDrillsMode && (
          <div
            role="radiogroup"
            aria-label="Difficulty tier"
            className="order-6 inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5 sm:order-1"
          >
            {TIERS.map((item) => {
              const active = tier === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onTierChange(item.id)}
                  className={`studio-transition rounded-md px-1.5 py-1 text-[11.5px] font-medium sm:px-2 sm:text-[12.5px] ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Question Count Segmented Control (Drills 8..30, Exam Summary, or Single Topic 4..10) */}
        {isDrillsMode && onDrillQuestionCountChange ? (
          <div className="order-6 flex shrink-0 items-center gap-1 sm:order-1">
            <span className="hidden text-[12.5px] font-medium text-ink-muted sm:inline">
              Qs
            </span>
            <div
              role="radiogroup"
              aria-label="Drill question count"
              data-testid="drill-count-selector"
              className="inline-flex rounded-lg border border-border bg-surface p-0.5"
            >
              {DRILL_QUESTION_COUNTS.map((count) => {
                const active = drillQuestionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`drill-count-${count}`}
                    onClick={() => onDrillQuestionCountChange(count)}
                    className={`studio-transition tabular-nums rounded-md px-1.5 py-1 text-[11.5px] font-medium sm:px-2 sm:text-[12.5px] ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>
        ) : isExamBuilder ? (
          <div className="order-7 flex shrink-0 items-center gap-1 sm:order-2 sm:gap-1.5">
            <div
              data-testid="exam-toolbar-summary"
              title={`${examQuestionCount} ${examQuestionCount === 1 ? 'Question' : 'Questions'} across ${examTopicCount} ${examTopicCount === 1 ? 'Topic' : 'Topics'}`}
              className="tabular-nums hidden shrink-0 items-center rounded-lg border border-border bg-surface px-2 py-1 text-[12px] font-semibold text-ink sm:inline-flex 2xl:px-2.5 2xl:text-[12.5px]"
            >
              <span className="2xl:hidden">
                {examQuestionCount}Q · {examTopicCount}T
              </span>
              <span className="hidden 2xl:inline">
                {examQuestionCount} {examQuestionCount === 1 ? 'Q' : 'Qs'} ·{' '}
                {examTopicCount} {examTopicCount === 1 ? 'Topic' : 'Topics'}
              </span>
            </div>

            {examBlueprint && onLoadExamBlueprint && (
              <div ref={presetsPopoverRef} className="relative">
                <button
                  ref={presetsTriggerRef}
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    setPresetsOpen((v) => !v);
                  }}
                  aria-expanded={presetsOpen}
                  aria-haspopup="dialog"
                  title={
                    gradeSavedBlueprints.length > 0
                      ? `Unit test presets and ${gradeSavedBlueprints.length} saved ${gradeSavedBlueprints.length === 1 ? 'blueprint' : 'blueprints'}`
                      : 'Unit test presets and saved blueprints'
                  }
                  data-testid="exam-presets-popover-btn"
                  className={`studio-transition inline-flex shrink-0 items-center gap-1 rounded-lg border px-1.5 py-1 text-[11px] font-semibold sm:px-2.5 sm:text-[12.5px] ${
                    presetsOpen
                      ? 'border-accent bg-accent-soft text-accent'
                      : justSavedExam
                        ? 'border-ready/40 bg-ready-bg text-ready'
                        : 'border-border bg-surface text-ink hover:border-border-strong'
                  }`}
                >
                  {justSavedExam ? (
                    <BookmarkCheck className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  )}
                  <span className="whitespace-nowrap sm:hidden">
                    {justSavedExam ? (
                      'Saved'
                    ) : gradeSavedBlueprints.length > 0 ? (
                      <>
                        Presets · {gradeSavedBlueprints.length}
                        <span className="sr-only"> saved</span>
                      </>
                    ) : (
                      `Presets · ${examQuestionCount}Q`
                    )}
                  </span>
                  <span className="hidden whitespace-nowrap sm:inline">
                    {justSavedExam
                      ? 'Saved'
                      : gradeSavedBlueprints.length > 0
                        ? `Presets · ${gradeSavedBlueprints.length} saved`
                        : 'Presets'}
                  </span>
                  <ChevronDown
                    className={`studio-transition hidden h-3 w-3 shrink-0 opacity-75 sm:block ${
                      presetsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {presetsOpen && (
                  <>
                    <div
                      aria-hidden="true"
                      onClick={() => setPresetsOpen(false)}
                      className="fixed inset-0 z-40 bg-ink/35 sm:hidden"
                    />
                    <div
                      role="dialog"
                      aria-label="Exam Presets and Saved Blueprints"
                      data-testid="exam-presets-popover"
                      style={presetsPopoverStyle}
                      className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[78dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-3 shadow-xl sm:inset-auto sm:pb-3 sm:shadow-lg"
                    >
                      {/* Save & Clear Actions */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleSaveExamClick}
                          disabled={examBlueprint.items.length === 0}
                          title={
                            examBlueprint.items.length === 0
                              ? 'Add at least one topic before saving this blueprint'
                              : undefined
                          }
                          data-testid="exam-save-blueprint-btn"
                          className={`studio-transition inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
                            justSavedExam
                              ? 'bg-ready text-white'
                              : 'bg-ink text-white hover:bg-ink/90'
                          }`}
                        >
                          {justSavedExam ? (
                            <>
                              <BookmarkCheck className="h-3.5 w-3.5" />
                              <span>Saved ✓</span>
                            </>
                          ) : (
                            <>
                              <Save className="h-3.5 w-3.5" />
                              <span>Save Blueprint</span>
                            </>
                          )}
                        </button>
                        {onClearExamBlueprint && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (!confirmClear) {
                                  setConfirmClear(true);
                                  setConfirmDeleteId(null);
                                  return;
                                }
                                onClearExamBlueprint();
                                setConfirmClear(false);
                                setPresetsOpen(false);
                              }}
                              disabled={examBlueprint.items.length === 0}
                              data-testid="exam-clear-blueprint-btn"
                              className={`studio-transition rounded-lg border px-2.5 py-1.5 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                                confirmClear
                                  ? 'border-[#dc2626] bg-[#dc2626] font-semibold text-white hover:bg-[#b91c1c]'
                                  : 'border-border bg-surface text-ink-muted hover:border-[#fecaca] hover:bg-[#fef2f2] hover:text-[#991b1b]'
                              }`}
                            >
                              {confirmClear ? 'Confirm Clear' : 'Clear'}
                            </button>
                            {confirmClear && (
                              <button
                                type="button"
                                onClick={() => setConfirmClear(false)}
                                className="studio-transition rounded-lg border border-border bg-surface px-2 py-1.5 text-[12px] font-medium text-ink-muted hover:text-ink"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Curated Grade Unit Test Presets */}
                      <div className="mt-2.5 border-t border-border pt-2.5">
                        <p className="mb-1.5 text-[10.5px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                          Grade {examBlueprint.grade} Unit Test Presets
                        </p>
                        <ul className="space-y-1">
                          {examPresets.map((preset) => {
                            const active = preset.id === examBlueprint.id;
                            const totalPresetQs = preset.items.reduce(
                              (sum, i) => sum + i.count,
                              0,
                            );
                            return (
                              <li key={preset.id}>
                                <button
                                  type="button"
                                  data-testid={`exam-preset-item-${preset.id}`}
                                  onClick={() => {
                                    onLoadExamBlueprint(preset);
                                    setPresetsOpen(false);
                                  }}
                                  className={`studio-transition flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left ${
                                    active
                                      ? 'border-accent/50 bg-accent-soft text-accent'
                                      : 'border-border bg-surface text-ink hover:border-border-strong'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-[12px] font-semibold">
                                      {preset.title}
                                    </div>
                                    <div className="tabular-nums text-[10.5px] text-ink-muted">
                                      {totalPresetQs} Qs · {preset.items.length}{' '}
                                      topics
                                    </div>
                                  </div>
                                  {active && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      {/* Saved Blueprints */}
                      <div className="mt-2.5 border-t border-border pt-2.5">
                        <p className="mb-1.5 text-[10.5px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                          Saved Blueprints ({gradeSavedBlueprints.length})
                        </p>
                        {gradeSavedBlueprints.length === 0 ? (
                          <p className="py-1.5 text-center text-[11.5px] text-ink-muted">
                            No saved Grade {examBlueprint.grade} blueprints yet.
                          </p>
                        ) : (
                          <ul className="space-y-1">
                            {gradeSavedBlueprints.map((saved) => {
                              const active = saved.id === examBlueprint.id;
                              const totalSavedQs = saved.items.reduce(
                                (sum, i) => sum + i.count,
                                0,
                              );
                              return (
                                <li
                                  key={saved.id}
                                  className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 ${
                                    active
                                      ? 'border-accent/50 bg-accent-soft'
                                      : 'border-border bg-surface'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onLoadExamBlueprint(saved);
                                      setPresetsOpen(false);
                                    }}
                                    className="min-w-0 flex-1 text-left"
                                  >
                                    <div className="truncate text-[12px] font-semibold text-ink">
                                      {saved.title}
                                    </div>
                                    <div className="tabular-nums text-[10.5px] text-ink-muted">
                                      {totalSavedQs} Qs · {saved.items.length}{' '}
                                      topics
                                    </div>
                                  </button>
                                  {onDeleteSavedExamBlueprint &&
                                    (confirmDeleteId === saved.id ? (
                                      <div className="flex shrink-0 items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onDeleteSavedExamBlueprint(saved.id);
                                            setConfirmDeleteId(null);
                                          }}
                                          aria-label={`Confirm delete ${saved.title}`}
                                          className="rounded bg-[#dc2626] px-1.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#b91c1c]"
                                        >
                                          Delete?
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(null)}
                                          aria-label={`Cancel delete ${saved.title}`}
                                          className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setConfirmDeleteId(saved.id);
                                          setConfirmClear(false);
                                        }}
                                        title="Delete saved blueprint"
                                        aria-label={`Delete ${saved.title}`}
                                        className="rounded p-1 text-ink-muted hover:bg-[#fef2f2] hover:text-[#991b1b]"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    ))}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="order-7 flex shrink-0 items-center gap-1 sm:order-2">
            <span className="hidden text-[12.5px] font-medium text-ink-muted sm:inline">
              Qs
            </span>
            <div
              role="radiogroup"
              aria-label="Question count"
              className="inline-flex rounded-lg border border-border bg-surface p-0.5"
            >
              {COUNTS.map((count) => {
                const active = questionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onQuestionCountChange(count)}
                    className={`studio-transition tabular-nums rounded-md px-1.5 py-1 text-[11.5px] font-medium sm:text-[12.5px] ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Seed Input + Regenerate (compact icon-only on <640px, full seed + button on sm+) */}
        <div className="order-8 inline-flex shrink-0 items-center overflow-hidden rounded-lg border border-border bg-surface-elevated focus-within:border-accent sm:order-3">
          <label htmlFor="worksheet-seed-input" className="sr-only">
            Worksheet seed
          </label>
          <input
            id="worksheet-seed-input"
            type="text"
            value={seed}
            onChange={(e) => onSeedChange(e.target.value.toUpperCase())}
            maxLength={12}
            spellCheck={false}
            aria-label="Worksheet seed"
            className="tabular-nums hidden w-[68px] bg-transparent px-2 py-1 text-[12.5px] font-semibold text-ink focus:outline-none sm:block 2xl:w-[72px]"
          />
          <button
            type="button"
            onClick={onRegenerateSeed}
            title="Generate a new reproducible worksheet seed"
            aria-label="Regenerate worksheet seed"
            className="studio-transition inline-flex items-center gap-1 bg-surface px-2 py-1.5 text-[12.5px] font-medium text-ink hover:bg-stage/70 sm:border-l sm:border-border sm:py-1"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">Regenerate</span>
          </button>
        </div>

        {/* Answer Key Switch (Row 2 on <640px) */}
        <label className="order-9 inline-flex shrink-0 cursor-pointer items-center gap-1 text-[11.5px] font-medium text-ink select-none sm:order-4 sm:gap-1.5 sm:text-[12.5px] lg:border-l lg:border-border lg:pl-2">
          <button
            type="button"
            role="switch"
            aria-checked={includeAnswerKey}
            aria-label="Include Answer Key"
            onClick={onToggleAnswerKey}
            className={`studio-transition relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border sm:h-5 sm:w-9 ${
              includeAnswerKey
                ? 'border-accent bg-accent'
                : 'border-border-strong bg-stage'
            }`}
          >
            <span
              className={`studio-transition inline-block h-3 w-3 rounded-full bg-white shadow-xs sm:h-3.5 sm:w-3.5 ${
                includeAnswerKey
                  ? 'translate-x-[13px] sm:translate-x-[18px]'
                  : 'translate-x-[1px] sm:translate-x-[2px]'
              }`}
            />
          </button>
          <span className="whitespace-nowrap 2xl:hidden">Key</span>
          <span className="hidden whitespace-nowrap 2xl:inline">Answer Key</span>
        </label>

        {/* Sheet Options Popover Trigger & Panel (Row 1 on <640px) */}
        <div ref={popoverRef} className="relative order-2 sm:order-5">
          <button
            ref={optionsTriggerRef}
            type="button"
            onClick={() => {
              setPresetsOpen(false);
              setOptionsOpen((open) => !open);
            }}
            aria-expanded={optionsOpen}
            aria-haspopup="dialog"
            aria-label="Sheet Options"
            className={`studio-transition inline-flex items-center gap-1 rounded-lg border px-1.5 py-1.5 text-[12px] font-medium whitespace-nowrap sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[12.5px] ${
              optionsOpen || activeCount > 0
                ? 'border-accent/50 bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink hover:border-border-strong'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span className="2xl:hidden" aria-hidden="true">
              Options
            </span>
            <span className="hidden 2xl:inline">Sheet Options</span>
            {activeCount > 0 && (
              <span
                data-testid="sheet-options-badge"
                className="tabular-nums inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white"
              >
                {activeCount}
              </span>
            )}
            <ChevronDown
              className={`studio-transition hidden h-3.5 w-3.5 shrink-0 sm:block ${
                optionsOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {optionsOpen && (
            <>
              {/* Mobile backdrop for centered Sheet Options sheet */}
              <div
                aria-hidden="true"
                onClick={() => setOptionsOpen(false)}
                className="fixed inset-0 z-40 bg-ink/35 sm:hidden"
              />
              <div
                role="dialog"
                aria-label="Sheet Options"
                style={optionsPopoverStyle}
                className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[80dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-3.5 shadow-xl sm:inset-auto sm:pb-3.5 sm:shadow-lg"
              >
                  {/* Mobile-only Seed mirror (top bar hides seed input below sm) */}
                  <div className="mb-3 border-b border-border pb-3 sm:hidden">
                    <label
                      htmlFor="sheet-options-seed-input"
                      className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase"
                    >
                      Seed
                    </label>
                    <div className="flex items-center overflow-hidden rounded-lg border border-border bg-surface focus-within:border-accent">
                      <input
                        id="sheet-options-seed-input"
                        data-testid="sheet-options-seed-input"
                        type="text"
                        value={seed}
                        onChange={(e) =>
                          onSeedChange(e.target.value.toUpperCase())
                        }
                        maxLength={12}
                        spellCheck={false}
                        className="tabular-nums min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-[12.5px] font-semibold text-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={onRegenerateSeed}
                        title="Generate a new reproducible worksheet seed"
                        aria-label="Generate new worksheet seed"
                        data-testid="sheet-options-regenerate-seed-btn"
                        className="studio-transition inline-flex shrink-0 items-center gap-1 border-l border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-stage/70"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>New</span>
                      </button>
                    </div>
                  </div>

                  {/* Orientation Selector */}
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                      Orientation
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Paper orientation"
                      className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
                    >
                      {ORIENTATIONS.map((item) => {
                        const active = paperOptions.orientation === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setOrientation(item.id)}
                            className={`studio-transition rounded-md px-2.5 py-1.5 text-[12.5px] font-medium ${
                              active
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Columns Selector */}
                  <div className="mt-3">
                    <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                      Columns
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Column layout"
                      className={`grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5 ${
                        isColumnsOverriddenByDrills ? 'opacity-55' : ''
                      }`}
                    >
                      {COLUMN_OPTIONS.map((item) => {
                        const active = paperOptions.columnLayout === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={isColumnsOverriddenByDrills}
                            title={
                              isColumnsOverriddenByDrills
                                ? `Overridden by Drills Grid Columns (${drillColumnOverride})`
                                : undefined
                            }
                            onClick={() => setColumnLayout(item.id)}
                            className={`studio-transition rounded-md px-2 py-1.5 text-[12.5px] font-medium disabled:cursor-not-allowed ${
                              active
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink disabled:hover:text-ink-muted'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                    {isColumnsOverriddenByDrills && (
                      <p className="mt-1 text-[10.5px] text-ink-muted">
                        Overridden by Drills Grid Columns ({drillColumnOverride}).
                      </p>
                    )}
                  </div>

                  {/* Print Spacing Selector */}
                  <div className="mt-3">
                    <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                      Spacing
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Print spacing"
                      className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5"
                    >
                      {SPACING_OPTIONS.map((item) => {
                        const active = paperOptions.spacing === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setSpacing(item.id)}
                            className={`studio-transition rounded-md px-2 py-1.5 text-[12.5px] font-medium ${
                              active
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Answer Space Selector (hidden in Drills mode) */}
                  {!isDrillsMode && (
                    <div className="mt-3">
                      <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                        Answer Space
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Answer space"
                        className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5"
                      >
                        {ANSWER_LINES_OPTIONS.map((item) => {
                          const active = paperOptions.answerLines === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setAnswerLines(item.id)}
                              className={`studio-transition rounded-md px-2 py-1.5 text-[12.5px] font-medium ${
                                active
                                  ? 'bg-ink text-white'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Typography Section: Font Family & Size (pt) */}
                  <div className="mt-3.5 border-t border-border pt-3">
                    <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                      Typography
                    </p>

                    {/* Font Selector (previewed in its own typeface) */}
                    <p className="mb-1 text-[11px] font-medium text-ink-muted">
                      Font
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Worksheet font"
                      className="grid grid-cols-1 gap-1"
                    >
                      {SHEET_FONT_OPTIONS.map((item) => {
                        const active = paperOptions.fontFamily === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setFontFamily(item.id)}
                            style={{
                              fontFamily: getSheetFontFamilyCss(item.id),
                            }}
                            className={`studio-transition flex items-center justify-between rounded-md border px-2.5 py-1 text-left text-[13px] ${
                              active
                                ? 'border-ink bg-ink font-semibold text-white'
                                : 'border-border bg-surface text-ink hover:border-border-strong'
                            }`}
                          >
                            <span>{item.label}</span>
                            <span className="text-[11px] opacity-75">Aa 123</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Segmented Font Size Selector */}
                    <p className="mt-2.5 mb-1 text-[11px] font-medium text-ink-muted">
                      Size
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Font size"
                      className="grid grid-cols-5 rounded-lg border border-border bg-surface p-0.5"
                    >
                      {SHEET_FONT_SIZES.map((pt) => {
                        const active = paperOptions.fontSizePt === pt;
                        return (
                          <button
                            key={pt}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setFontSizePt(pt)}
                            className={`studio-transition tabular-nums rounded-md px-1 py-1.5 text-[12px] font-medium ${
                              active
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {pt}pt
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Header & Numbering */}
                  <div className="mt-3.5 border-t border-border pt-3">
                    <p className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                      Header &amp; Numbering
                    </p>
                    <div className="space-y-1.5">
                      {HEADER_ELEMENTS.map((item) => {
                        const checked = paperOptions[item.key];
                        return (
                          <label
                            key={item.key}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1 text-[13px] text-ink hover:bg-surface select-none"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleOption(item.key)}
                                className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                              />
                              <span>{item.label}</span>
                            </span>
                          </label>
                        );
                      })}

                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-1">
                        <label
                          htmlFor="sheet-options-start-number"
                          className="text-[13px] text-ink"
                        >
                          Start Numbering at Q
                        </label>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Decrease start question number"
                            disabled={paperOptions.startNumber <= MIN_START_NUMBER}
                            onClick={() =>
                              setStartNumber(paperOptions.startNumber - 1)
                            }
                            className="studio-transition inline-flex h-6 w-6 items-center justify-center rounded border border-border bg-surface text-[13px] font-semibold text-ink hover:border-border-strong disabled:opacity-40"
                          >
                            −
                          </button>
                          <input
                            id="sheet-options-start-number"
                            type="number"
                            min={MIN_START_NUMBER}
                            max={MAX_START_NUMBER}
                            value={startNumberDraft}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setStartNumberDraft('');
                                return;
                              }
                              if (!/^\d+$/.test(raw)) return;
                              setStartNumberDraft(raw);
                              const parsed = Number.parseInt(raw, 10);
                              if (
                                parsed >= MIN_START_NUMBER &&
                                parsed <= MAX_START_NUMBER
                              ) {
                                setStartNumber(parsed);
                              }
                            }}
                            onBlur={() => {
                              if (startNumberDraft.trim() === '') {
                                setStartNumberDraft(
                                  String(paperOptions.startNumber),
                                );
                                return;
                              }
                              const parsed = Number.parseInt(
                                startNumberDraft,
                                10,
                              );
                              if (Number.isFinite(parsed)) {
                                const clamped = clampStartNumber(parsed);
                                setStartNumber(clamped);
                                setStartNumberDraft(String(clamped));
                              } else {
                                setStartNumberDraft(
                                  String(paperOptions.startNumber),
                                );
                              }
                            }}
                            aria-label="Start question number"
                            className="tabular-nums w-12 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-[12.5px] font-semibold text-ink focus:border-accent focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Increase start question number"
                            disabled={paperOptions.startNumber >= MAX_START_NUMBER}
                            onClick={() =>
                              setStartNumber(paperOptions.startNumber + 1)
                            }
                            className="studio-transition inline-flex h-6 w-6 items-center justify-center rounded border border-border bg-surface text-[13px] font-semibold text-ink hover:border-border-strong disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Optional Student Sheet Elements */}
                  <div className="mt-3.5 border-t border-border pt-3">
                    <p className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                      Optional Sheet Elements
                    </p>
                    <div className="space-y-1.5">
                      {visibleOptionalElements.map((item) => {
                        const checked = paperOptions[item.key];
                        return (
                          <div key={item.key}>
                            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1 text-[13px] text-ink hover:bg-surface select-none">
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleOption(item.key)}
                                  className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                                />
                                <span>{item.label}</span>
                              </span>
                            </label>

                            {item.key === 'showSchoolHeader' && (
                              <div className="mt-1 pl-6 pr-1.5 pb-1">
                                <label
                                  htmlFor="sheet-options-school-name"
                                  className="sr-only"
                                >
                                  School Name
                                </label>
                                <input
                                  id="sheet-options-school-name"
                                  type="text"
                                  value={paperOptions.schoolName}
                                  disabled={!paperOptions.showSchoolHeader}
                                  title={
                                    !paperOptions.showSchoolHeader
                                      ? 'Enable School Header above to show school name'
                                      : undefined
                                  }
                                  onChange={(e) =>
                                    onPaperOptionsChange((prev) => ({
                                      ...prev,
                                      schoolName: e.target.value,
                                    }))
                                  }
                                  placeholder="FAEC"
                                  spellCheck={false}
                                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1 text-[12.5px] text-ink placeholder:text-ink-muted/60 focus:border-accent focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-stage/60 disabled:text-ink-muted disabled:opacity-60"
                                />
                                {!paperOptions.showSchoolHeader && (
                                  <p className="mt-0.5 text-[10.5px] text-ink-muted">
                                    Enable School Header to show on sheet.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Footer Reset Action */}
                  <div className="mt-3 border-t border-border pt-2.5">
                    <button
                      type="button"
                      onClick={handleResetToMinimal}
                      disabled={!hasAnyCustomization}
                      className="studio-transition inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink-muted hover:border-border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset to Minimal</span>
                    </button>
                  </div>
                </div>
              </>
            )}
        </div>

        {/* AI Remix Trigger (Row 1 on <640px, beside Print CTA on desktop) */}
        {onOpenAiRemix && (
          <button
            type="button"
            onClick={onOpenAiRemix}
            disabled={!(canAiRemix ?? canPrint)}
            data-testid="ai-remix-toolbar-btn"
            aria-label="AI Remix worksheet"
            title={
              !(canAiRemix ?? canPrint)
                ? isDrillsMode
                  ? 'AI Remix is not available in Drills mode'
                  : isExamBuilder
                    ? 'Add at least one topic to remix with AI'
                    : 'Select a ready topic to remix with AI'
                : 'Remix worksheet questions with AI'
            }
            className="studio-transition order-3 inline-flex shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-1.5 py-1.5 text-[12px] font-semibold text-accent whitespace-nowrap hover:border-accent hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-45 sm:order-6 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[12.5px] lg:ml-auto"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="2xl:hidden">Remix</span>
            <span className="hidden 2xl:inline">AI Remix</span>
          </button>
        )}

        {/* Single Primary CTA (Row 1 on <640px, pushed right on lg+) */}
        <button
          type="button"
          onClick={onPrint}
          disabled={!canPrint}
          aria-label="Print / Save PDF"
          title={
            !canPrint
              ? isDrillsMode
                ? 'Add at least one drill problem before printing'
                : isExamBuilder
                  ? 'Add at least one topic to this exam before printing'
                  : 'Select a ready topic before printing'
              : 'Print or save as PDF'
          }
          className={`studio-transition order-4 inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent px-2 py-1.5 text-[12px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 sm:order-7 sm:gap-1.5 sm:px-3 sm:text-[12.5px] ${
            onOpenAiRemix ? '' : 'lg:ml-auto'
          }`}
        >
          <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span className="whitespace-nowrap sm:hidden" aria-hidden="true">
            Print
          </span>
          <span
            className="hidden whitespace-nowrap sm:inline 2xl:hidden"
            aria-hidden="true"
          >
            Print / PDF
          </span>
          <span className="hidden whitespace-nowrap 2xl:inline">
            Print / Save PDF
          </span>
        </button>

        {/* Mobile Row Break between Row 1 and Row 2 */}
        <div className="order-5 h-0 basis-full sm:hidden" aria-hidden="true" />
      </div>
    </header>
  );
}
