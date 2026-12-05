import { ClipboardList, FileText, Presentation } from 'lucide-react';

export type StudioMode = 'worksheets' | 'teach' | 'markbook';

export interface StudioModeHeaderProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
}

export function StudioModeHeader({
  mode,
  onModeChange,
}: StudioModeHeaderProps) {
  return (
    <div className="no-print flex shrink-0 flex-col gap-2 border-b border-border bg-surface-elevated px-3 py-2 sm:h-[52px] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4 sm:py-0 lg:px-5">
      {/* Left: Brand Wordmark + Mode Switcher */}
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex items-center justify-between gap-2 sm:items-baseline sm:justify-start sm:gap-2.5">
          <h1 className="text-[18px] font-bold tracking-[-0.025em] text-ink leading-none whitespace-nowrap sm:text-[20px]">
            Primary Hisaabu
          </h1>
          <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] font-semibold tracking-tight text-ink-muted sm:hidden">
            G4–5
          </span>
          <span
            className="dhivehi hidden text-[14px] text-ink-muted sm:inline"
            lang="dv"
          >
            ޕްރައިމަރީ ހިސާބު
          </span>
        </div>

        <nav
          role="tablist"
          aria-label="Studio mode"
          className="grid w-full grid-cols-3 rounded-lg border border-border bg-stage/65 p-0.5 sm:inline-flex sm:w-auto sm:shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'worksheets'}
            onClick={() => onModeChange('worksheets')}
            className={`studio-transition inline-flex min-h-[44px] items-center justify-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-semibold sm:min-h-0 sm:gap-1.5 sm:px-3 sm:text-[13px] ${
              mode === 'worksheets'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Worksheets</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'teach'}
            onClick={() => onModeChange('teach')}
            className={`studio-transition inline-flex min-h-[44px] items-center justify-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-semibold sm:min-h-0 sm:gap-1.5 sm:px-3 sm:text-[13px] ${
              mode === 'teach'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Presentation className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Teach</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'markbook'}
            onClick={() => onModeChange('markbook')}
            className={`studio-transition inline-flex min-h-[44px] items-center justify-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-semibold sm:min-h-0 sm:gap-1.5 sm:px-3 sm:text-[13px] ${
              mode === 'markbook'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Markbook</span>
          </button>
        </nav>
      </div>

      {/* Right: Quiet Curriculum Context */}
      <p className="hidden text-[13px] text-ink-muted md:block">
        NIE Key Stage 2 · Grades 4 &amp; 5
      </p>
    </div>
  );
}
