import {
  Blocks,
  Download,
  Loader2,
  Maximize2,
  Menu,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  SLIDE_THEME_LIST,
  type SlideThemeId,
} from '../../engine/lessonDeck';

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
}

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
}: TeachTopActionBarProps) {
  return (
    <header className="no-print border-b border-border bg-surface-elevated px-2.5 py-2 sm:px-3.5 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-nowrap">
        {/* Left & Center Controls */}
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2 lg:flex-nowrap">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open syllabus menu"
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink hover:border-border-strong sm:text-[13px] lg:hidden"
          >
            <Menu className="h-4 w-4" />
            <span>Syllabus</span>
          </button>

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
              className="tabular-nums hidden w-[76px] bg-transparent px-2.5 py-1 text-[13px] font-semibold text-ink focus:outline-none sm:block"
            />
            <button
              type="button"
              onClick={onRegenerateSeed}
              title="Generate fresh lesson examples across all slides"
              className="studio-transition inline-flex items-center gap-1.5 bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink hover:bg-stage/70 sm:border-l sm:border-border sm:py-1 sm:text-[13px]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>New Examples</span>
            </button>
          </div>

          {/* Connected Segmented Slide Theme Selector */}
          <div
            role="radiogroup"
            aria-label="Slide theme"
            className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5"
          >
            {SLIDE_THEME_LIST.map((theme) => {
              const active = themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={theme.label}
                  onClick={() => onThemeChange(theme.id)}
                  className={`studio-transition rounded-md px-2 py-1 text-[12px] font-medium whitespace-nowrap sm:px-2.5 sm:text-[13px] ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {theme.shortLabel}
                </button>
              );
            })}
          </div>

          {hasEdits && (
            <button
              type="button"
              onClick={onResetEdits}
              className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[12.5px] font-medium text-ink-muted hover:border-border-strong hover:text-ink sm:text-[13px]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Edits</span>
            </button>
          )}
        </div>

        {/* Right Actions: Board Tools + Present + Single Primary Export CTA */}
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0 sm:gap-2">
          <button
            type="button"
            onClick={onOpenBoardTools}
            aria-pressed={hasActiveManipulative}
            className={`studio-transition inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-semibold sm:px-3 sm:text-[13px] ${
              hasActiveManipulative
                ? 'border-accent bg-accent/12 text-accent'
                : 'border-border-strong bg-surface-elevated text-ink hover:border-ink hover:bg-surface'
            }`}
          >
            <Blocks className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">Board Tools</span>
          </button>

          <button
            type="button"
            onClick={onPresentFullscreen}
            aria-label="Present Fullscreen"
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface-elevated px-2.5 py-1.5 text-[12.5px] font-semibold text-ink hover:border-ink hover:bg-surface sm:px-3 sm:text-[13px]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap sm:hidden" aria-hidden="true">
              Present
            </span>
            <span className="hidden whitespace-nowrap sm:inline">
              Present Fullscreen
            </span>
          </button>

          <button
            type="button"
            onClick={onExportPptx}
            disabled={isExporting}
            aria-label={
              isExporting ? 'Exporting .pptx…' : 'Export PowerPoint (.pptx)'
            }
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-accent-hover disabled:cursor-wait disabled:opacity-65 sm:px-3.5 sm:text-[13px]"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span className="whitespace-nowrap sm:hidden" aria-hidden="true">
              {isExporting ? 'Exporting…' : 'Export .pptx'}
            </span>
            <span className="hidden whitespace-nowrap sm:inline">
              {isExporting ? 'Exporting .pptx…' : 'Export PowerPoint (.pptx)'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
