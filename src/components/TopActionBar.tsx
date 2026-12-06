import {
  ChevronDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  DRILL_QUESTION_COUNTS,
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
  /** Optional Exam Builder summary displayed in place of single-topic Qs selector */
  isExamBuilder?: boolean;
  examQuestionCount?: number;
  examTopicCount?: number;
  /** Optional Arithmetic Drills mode props (swaps Qs to 8..30 and hides tier) */
  isDrillsMode?: boolean;
  drillQuestionCount?: DrillQuestionCount;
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
  isDrillsMode = false,
  drillQuestionCount = 16,
  onDrillQuestionCountChange,
  onOpenAiRemix,
  canAiRemix,
}: TopActionBarProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const activeCount = countActivePaperCustomizations(paperOptions);
  const hasAnyCustomization =
    activeCount > 0 ||
    paperOptions.schoolName !== DEFAULT_PAPER_OPTIONS.schoolName;

  useEffect(() => {
    if (!optionsOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setOptionsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOptionsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen]);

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
    <header className="no-print border-b border-border bg-surface-elevated px-2.5 py-2 sm:px-3.5 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2 sm:gap-1.5 2xl:gap-2 xl:flex-nowrap">
        {/* Mobile sidebar button (Row 1 on <640px, hidden on lg+) */}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open syllabus menu"
          className="studio-transition order-1 inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink hover:border-border-strong sm:text-[13px] lg:hidden"
        >
          <Menu className="h-4 w-4" />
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
          <div
            data-testid="exam-toolbar-summary"
            className="tabular-nums order-7 inline-flex shrink-0 items-center rounded-lg border border-border bg-surface px-2 py-1 text-[11.5px] font-semibold text-ink sm:order-2 sm:px-2.5 sm:text-[12.5px]"
          >
            {examQuestionCount} {examQuestionCount === 1 ? 'Q' : 'Qs'} ·{' '}
            {examTopicCount} {examTopicCount === 1 ? 'Topic' : 'Topics'}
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
          <span className="whitespace-nowrap sm:hidden">Key</span>
          <span className="hidden whitespace-nowrap sm:inline">Answer Key</span>
        </label>

        {/* Sheet Options Popover Trigger & Panel (Row 1 on <640px) */}
        <div ref={popoverRef} className="relative order-2 sm:order-5">
          <button
            type="button"
            onClick={() => setOptionsOpen((open) => !open)}
            aria-expanded={optionsOpen}
            aria-haspopup="dialog"
            aria-label="Sheet Options"
            className={`studio-transition inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[12px] font-medium whitespace-nowrap sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[12.5px] ${
              optionsOpen || activeCount > 0
                ? 'border-accent/50 bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink hover:border-border-strong'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden" aria-hidden="true">
              Options
            </span>
            <span className="hidden sm:inline">Sheet Options</span>
            {activeCount > 0 && (
              <span
                data-testid="sheet-options-badge"
                className="tabular-nums inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white"
              >
                {activeCount}
              </span>
            )}
            <ChevronDown
              className={`studio-transition h-3.5 w-3.5 shrink-0 ${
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
                className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[80dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-3.5 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-auto sm:left-0 sm:mt-2 sm:max-h-[calc(100dvh-112px)] sm:w-[312px] sm:pb-3.5 sm:shadow-lg lg:right-0 lg:left-auto"
              >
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
                      className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5"
                    >
                      {COLUMN_OPTIONS.map((item) => {
                        const active = paperOptions.columnLayout === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setColumnLayout(item.id)}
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

                  {/* Answer Space Selector */}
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
                            value={paperOptions.startNumber}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              if (!Number.isNaN(parsed)) {
                                setStartNumber(parsed);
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
                      {OPTIONAL_ELEMENTS.map((item) => {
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
                                  onChange={(e) =>
                                    onPaperOptionsChange((prev) => ({
                                      ...prev,
                                      schoolName: e.target.value,
                                    }))
                                  }
                                  placeholder="FAEC"
                                  spellCheck={false}
                                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1 text-[12.5px] text-ink placeholder:text-ink-muted/60 focus:border-accent focus:bg-white focus:outline-none"
                                />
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
            title="Remix worksheet questions with AI"
            className="studio-transition order-3 inline-flex shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2 py-1.5 text-[12px] font-semibold text-accent whitespace-nowrap hover:border-accent hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-45 sm:order-6 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[12.5px] lg:ml-auto"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>AI Remix</span>
          </button>
        )}

        {/* Single Primary CTA (Row 1 on <640px, pushed right on lg+) */}
        <button
          type="button"
          onClick={onPrint}
          disabled={!canPrint}
          aria-label="Print / Save PDF"
          className={`studio-transition order-4 inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 sm:order-7 sm:px-3 sm:text-[12.5px] ${
            onOpenAiRemix ? '' : 'lg:ml-auto'
          }`}
        >
          <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span className="whitespace-nowrap 2xl:hidden" aria-hidden="true">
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
