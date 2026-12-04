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
    <div className="no-print flex h-[52px] shrink-0 items-center justify-between gap-4 border-b border-border bg-surface-elevated px-4 lg:px-5">
      {/* Left: Brand Wordmark + Mode Switcher */}
      <div className="flex min-w-0 items-center gap-4 sm:gap-6">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-bold tracking-[-0.025em] text-ink leading-none whitespace-nowrap sm:text-[20px]">
            Primary Hisaabu
          </h1>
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
          className="inline-flex shrink-0 rounded-lg border border-border bg-stage/65 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'worksheets'}
            onClick={() => onModeChange('worksheets')}
            className={`studio-transition inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-semibold ${
              mode === 'worksheets'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Worksheets</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'teach'}
            onClick={() => onModeChange('teach')}
            className={`studio-transition inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-semibold ${
              mode === 'teach'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span>Teach</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'markbook'}
            onClick={() => onModeChange('markbook')}
            className={`studio-transition inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-semibold ${
              mode === 'markbook'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Markbook</span>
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
