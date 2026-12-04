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
    <header className="no-print border-b border-border bg-surface-elevated px-3.5 py-2 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-nowrap">
        {/* Left & Center Controls */}
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:flex-nowrap">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open syllabus menu"
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] font-medium text-ink hover:border-border-strong lg:hidden"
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
              className="tabular-nums w-[76px] bg-transparent px-2.5 py-1 text-[13px] font-semibold text-ink focus:outline-none"
            />
            <button
              type="button"
              onClick={onRegenerateSeed}
              title="Generate fresh lesson examples across all slides"
              className="studio-transition inline-flex items-center gap-1.5 border-l border-border bg-surface px-2.5 py-1 text-[13px] font-medium text-ink hover:bg-stage/70"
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
                  className={`studio-transition rounded-md px-2.5 py-1 text-[13px] font-medium whitespace-nowrap ${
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
              className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[13px] font-medium text-ink-muted hover:border-border-strong hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Edits</span>
            </button>
          )}
        </div>

        {/* Right Actions: Board Tools + Present + Single Primary Export CTA */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenBoardTools}
            aria-pressed={hasActiveManipulative}
            className={`studio-transition inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold ${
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
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface-elevated px-3 py-1.5 text-[13px] font-semibold text-ink hover:border-ink hover:bg-surface"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">Present Fullscreen</span>
          </button>

          <button
            type="button"
            onClick={onExportPptx}
            disabled={isExporting}
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:cursor-wait disabled:opacity-65"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span className="whitespace-nowrap">
              {isExporting ? 'Exporting .pptx…' : 'Export PowerPoint (.pptx)'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
