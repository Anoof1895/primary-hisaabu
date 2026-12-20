import {
  Blocks,
  ChevronDown,
  Download,
  Loader2,
  Maximize2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SLIDE_THEME_LIST,
  type SlideThemeId,
} from '../../engine/lessonDeck';
import {
  countActiveTeachCustomizations,
  DEFAULT_TEACH_OPTIONS,
  getSlideFontFamilyCss,
  SLIDE_FONT_OPTIONS,
  type SlideFontFamily,
  type TeachOptions,
} from '../../engine/teachOptions';

export interface TeachTopActionBarProps {
  seed: string;
  onSeedChange: (seed: string) => void;
  onRegenerateSeed: () => void;
  themeId: SlideThemeId;
  onThemeChange: (themeId: SlideThemeId) => void;
  hasEdits: boolean;
  onResetEdits: () => void;
  onPresentFullscreen: () => void;
  onExportPptx: () => void;
  isExporting: boolean;
  onOpenMobileSidebar: () => void;
  onOpenBoardTools: () => void;
  hasActiveManipulative?: boolean;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  teachOptions?: TeachOptions;
  onTeachOptionsChange?: (updater: (prev: TeachOptions) => TeachOptions) => void;
  canPresent?: boolean;
  optionsOpen?: boolean;
  onOptionsOpenChange?: (open: boolean) => void;
}

type OptionalSlideKey =
  | 'includeWarmup'
  | 'includeBoardSlide'
  | 'includeWhiteboard'
  | 'includeExitTicket';

const OPTIONAL_SLIDES: readonly { key: OptionalSlideKey; label: string }[] = [
  { key: 'includeWarmup', label: 'Warm-Up Starter' },
  { key: 'includeBoardSlide', label: 'Interactive Board Slide (PPTX)' },
  { key: 'includeWhiteboard', label: 'Mini-Whiteboard Challenge' },
  { key: 'includeExitTicket', label: 'Exit Ticket & Reflection' },
];

export function TeachTopActionBar({
  seed,
  onSeedChange,
  onRegenerateSeed,
  themeId,
  onThemeChange,
  hasEdits,
  onResetEdits,
  onPresentFullscreen,
  onExportPptx,
  isExporting,
  onOpenMobileSidebar,
  onOpenBoardTools,
  hasActiveManipulative = false,
  sidebarCollapsed = false,
  onToggleSidebar,
  teachOptions = DEFAULT_TEACH_OPTIONS,
  onTeachOptionsChange,
  canPresent = true,
  optionsOpen: controlledOptionsOpen,
  onOptionsOpenChange,
}: TeachTopActionBarProps) {
  const [internalOptionsOpen, setInternalOptionsOpen] = useState(false);
  const optionsOpen = controlledOptionsOpen ?? internalOptionsOpen;
  const setOptionsOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const value = typeof next === 'function' ? next(optionsOpen) : next;
      if (onOptionsOpenChange) {
        onOptionsOpenChange(value);
      } else {
        setInternalOptionsOpen(value);
      }
    },
    [onOptionsOpenChange, optionsOpen],
  );
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [desktopPos, setDesktopPos] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);

  const activeCount = countActiveTeachCustomizations(teachOptions);

  useEffect(() => {
    if (!optionsOpen) {
      setDesktopPos(null);
      return;
    }

    const updatePosition = () => {
      if (typeof window === 'undefined' || window.innerWidth < 640) {
        setDesktopPos(null);
        return;
      }
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = 300;
      const left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - width - 12),
      );
      const top = rect.bottom + 8;
      const maxHeight = Math.max(220, window.innerHeight - rect.bottom - 16);
      setDesktopPos({ top, left, maxHeight });
    };

    updatePosition();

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
        event.preventDefault();
        event.stopPropagation();
        setOptionsOpen(false);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen, setOptionsOpen]);

  const toggleTeachFlag = (
    key: OptionalSlideKey | 'includeLiveLabLink',
  ) => {
    onTeachOptionsChange?.((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setSlideFont = (slideFont: SlideFontFamily) => {
    onTeachOptionsChange?.((prev) => ({ ...prev, slideFont }));
  };

  const handleResetOptions = () => {
    onTeachOptionsChange?.(() => ({ ...DEFAULT_TEACH_OPTIONS }));
  };

  return (
    <header className="no-print border-b border-border bg-surface-elevated px-2.5 py-1.5 sm:px-3 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-1.5 xl:gap-2">
        {/* Left & Center Controls */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:flex-initial">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open syllabus menu"
            className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[12px] font-medium text-ink hover:border-border-strong sm:gap-1.5 sm:px-2.5 sm:text-[13px] lg:hidden"
          >
            <Menu className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Syllabus</span>
          </button>

          {/* Desktop collapsible left sidebar toggle (lg+ only) */}
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
              aria-pressed={sidebarCollapsed}
              title={
                sidebarCollapsed
                  ? 'Show syllabus sidebar'
                  : 'Hide syllabus sidebar'
              }
              data-testid="desktop-sidebar-toggle"
              className="studio-transition hidden shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1 text-[12.5px] font-medium text-ink hover:border-border-strong lg:inline-flex"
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

          {/* Seed Input + New Examples */}
          <div className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border border-border bg-surface-elevated focus-within:border-accent">
            <label htmlFor="teach-seed-input" className="sr-only">
              Lesson deck seed
            </label>
            <input
              id="teach-seed-input"
              type="text"
              value={seed}
              onChange={(e) => onSeedChange(e.target.value.toUpperCase())}
              maxLength={12}
              spellCheck={false}
              aria-label="Lesson deck seed"
              className="tabular-nums hidden w-[68px] bg-transparent px-2 py-1 text-[12px] font-semibold text-ink focus:outline-none sm:block 2xl:w-[76px] 2xl:px-2.5 2xl:text-[13px]"
            />
            <button
              type="button"
              onClick={onRegenerateSeed}
              title="Generate fresh lesson examples across all slides"
              className="studio-transition inline-flex items-center gap-1 bg-surface px-2 py-1 text-[12px] font-medium text-ink hover:bg-stage/70 sm:border-l sm:border-border sm:px-2 2xl:gap-1.5 2xl:px-2.5 2xl:text-[13px]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">New Examples</span>
              <span className="2xl:hidden">New</span>
            </button>
          </div>

          {/* Teach Options Popover (placed before themes on mobile so Row 1 stays [Syllabus][New][Options]) */}
          {onTeachOptionsChange && (
            <div ref={popoverRef} className="relative order-2 sm:order-3">
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setOptionsOpen((open) => !open)}
                aria-expanded={optionsOpen}
                aria-haspopup="dialog"
                aria-label="Teach Options"
                className={`studio-transition inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[12px] font-medium whitespace-nowrap sm:px-2.5 sm:text-[12px] 2xl:gap-1.5 2xl:text-[12.5px] ${
                  optionsOpen || activeCount > 0
                    ? 'border-accent/50 bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink hover:border-border-strong'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span className="2xl:hidden">Options</span>
                <span className="hidden 2xl:inline">Teach Options</span>
                {activeCount > 0 && (
                  <span
                    data-testid="teach-options-badge"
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
                  <div
                    aria-hidden="true"
                    onClick={() => setOptionsOpen(false)}
                    className="fixed inset-0 z-40 bg-ink/35 sm:hidden"
                  />
                  <div
                    role="dialog"
                    aria-label="Teach Options"
                    style={
                      desktopPos
                        ? {
                            position: 'fixed',
                            top: `${desktopPos.top}px`,
                            left: `${desktopPos.left}px`,
                            width: '300px',
                            maxHeight: `${desktopPos.maxHeight}px`,
                          }
                        : undefined
                    }
                    className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[80dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-3.5 shadow-xl sm:inset-x-auto sm:pb-3.5 sm:shadow-lg"
                  >
                    <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2 sm:hidden">
                      <span className="text-[13px] font-bold text-ink">
                        Teach Options
                      </span>
                      <button
                        type="button"
                        onClick={() => setOptionsOpen(false)}
                        aria-label="Close Teach Options"
                        className="studio-transition inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                        Optional Slides (Live &amp; PPTX)
                      </p>
                      <div className="space-y-1">
                        {OPTIONAL_SLIDES.map((item) => (
                          <label
                            key={item.key}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[13px] text-ink hover:bg-surface select-none"
                          >
                            <input
                              type="checkbox"
                              checked={teachOptions[item.key]}
                              onChange={() => toggleTeachFlag(item.key)}
                              className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 border-t border-border pt-2.5">
                      <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                        PowerPoint Export
                      </p>
                      <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[13px] text-ink hover:bg-surface select-none">
                        <input
                          type="checkbox"
                          checked={teachOptions.includeLiveLabLink}
                          onChange={() => toggleTeachFlag('includeLiveLabLink')}
                          className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                        />
                        <span>Include &quot;Open Live Lab&quot; link in PPTX</span>
                      </label>
                    </div>

                    <div className="mt-3 border-t border-border pt-2.5">
                      <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                        Slide Font
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Slide font"
                        className="grid grid-cols-1 gap-1"
                      >
                        {SLIDE_FONT_OPTIONS.map((item) => {
                          const active = teachOptions.slideFont === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setSlideFont(item.id)}
                              style={{
                                fontFamily: getSlideFontFamilyCss(item.id),
                              }}
                              className={`studio-transition flex items-center justify-between rounded-md border px-2.5 py-1 text-left text-[13px] ${
                                active
                                  ? 'border-ink bg-ink font-semibold text-white'
                                  : 'border-border bg-surface text-ink hover:border-border-strong'
                              }`}
                            >
                              <span>{item.label}</span>
                              <span className="text-[11px] opacity-75">
                                Aa 123
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-3 border-t border-border pt-2.5">
                      <button
                        type="button"
                        onClick={handleResetOptions}
                        disabled={activeCount === 0}
                        className="studio-transition inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink-muted hover:border-border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset to Default</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Connected Segmented Slide Theme Selector (4 Curated Studio Themes) */}
          <div
            role="radiogroup"
            aria-label="Slide theme"
            className="order-3 inline-flex w-full shrink-0 rounded-lg border border-border bg-surface p-0.5 sm:order-2 sm:w-auto"
          >
            {SLIDE_THEME_LIST.map((theme) => {
              const active = themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`teach-theme-${theme.id}`}
                  title={theme.label}
                  onClick={() => onThemeChange(theme.id)}
                  className={`studio-transition inline-flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] font-medium whitespace-nowrap sm:flex-initial sm:px-2 sm:text-[11.5px] 2xl:gap-1.5 2xl:px-2.5 2xl:text-[12.5px] ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border"
                    style={{
                      backgroundColor: theme.swatchBg,
                      borderColor: theme.swatchAccent,
                      boxShadow: `inset 0 0 0 2px ${theme.swatchAccent}`,
                    }}
                  />
                  <span className="2xl:hidden">{theme.compactLabel}</span>
                  <span className="hidden 2xl:inline">{theme.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {hasEdits && (
            <button
              type="button"
              onClick={onResetEdits}
              className="studio-transition order-4 inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[12px] font-medium text-ink-muted hover:border-border-strong hover:text-ink 2xl:gap-1.5 2xl:px-2.5 2xl:text-[13px]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Edits</span>
            </button>
          )}
        </div>

        {/* Right Actions: Board Tools + Present + Single Primary Export CTA */}
        <div className="flex w-full items-center gap-1.5 sm:w-auto sm:shrink-0 2xl:gap-2">
          <button
            type="button"
            onClick={onOpenBoardTools}
            aria-pressed={hasActiveManipulative}
            className={`studio-transition inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[12px] font-semibold sm:flex-initial sm:px-2.5 sm:py-1.5 2xl:gap-1.5 2xl:px-3 2xl:text-[13px] ${
              hasActiveManipulative
                ? 'border-accent bg-accent/12 text-accent'
                : 'border-border-strong bg-surface-elevated text-ink hover:border-ink hover:bg-surface'
            }`}
          >
            <Blocks className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">Board Tools</span>
          </button>

          <button
            type="button"
            onClick={onPresentFullscreen}
            disabled={!canPresent}
            aria-label="Present Fullscreen"
            className="studio-transition inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-border-strong bg-surface-elevated px-2 py-1 text-[12px] font-semibold text-ink hover:border-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial sm:px-2.5 sm:py-1.5 2xl:gap-1.5 2xl:px-3 2xl:text-[13px]"
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap 2xl:hidden" aria-hidden="true">
              Present
            </span>
            <span className="hidden whitespace-nowrap 2xl:inline">
              Present Fullscreen
            </span>
          </button>

          <button
            type="button"
            onClick={onExportPptx}
            disabled={isExporting || !canPresent}
            aria-label={
              isExporting ? 'Exporting .pptx…' : 'Export PowerPoint (.pptx)'
            }
            className="studio-transition inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-accent px-2 py-1 text-[12px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55 sm:flex-initial sm:px-2.5 sm:py-1.5 2xl:gap-1.5 2xl:px-3.5 2xl:text-[13px]"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin 2xl:h-4 2xl:w-4" />
            ) : (
              <Download className="h-3.5 w-3.5 shrink-0 2xl:h-4 2xl:w-4" />
            )}
            <span className="whitespace-nowrap 2xl:hidden" aria-hidden="true">
              {isExporting ? 'Exporting…' : 'Export .pptx'}
            </span>
            <span className="hidden whitespace-nowrap 2xl:inline">
              {isExporting ? 'Exporting .pptx…' : 'Export PowerPoint (.pptx)'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
