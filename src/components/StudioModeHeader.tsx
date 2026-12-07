import {
  CalendarDays,
  ClipboardList,
  FileText,
  Presentation,
  Puzzle,
} from 'lucide-react';

export type StudioMode =
  | 'worksheets'
  | 'teach'
  | 'puzzles'
  | 'plan'
  | 'markbook';

export interface StudioModeHeaderProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
}

const STUDIO_TABS: readonly {
  id: StudioMode;
  label: string;
  mobileLabel: string;
  Icon: typeof FileText;
}[] = [
  { id: 'worksheets', label: 'Worksheets', mobileLabel: 'Sheets', Icon: FileText },
  { id: 'teach', label: 'Teach', mobileLabel: 'Teach', Icon: Presentation },
  { id: 'puzzles', label: 'Puzzles', mobileLabel: 'Puzzles', Icon: Puzzle },
  { id: 'plan', label: 'Plan', mobileLabel: 'Plan', Icon: CalendarDays },
  { id: 'markbook', label: 'Markbook', mobileLabel: 'Marks', Icon: ClipboardList },
];

export function StudioModeHeader({
  mode,
  onModeChange,
}: StudioModeHeaderProps) {
  return (
    <div className="no-print flex shrink-0 flex-col gap-2 border-b border-border bg-surface-elevated px-3 py-2 sm:h-[52px] sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-0 lg:px-5">
      {/* Left: Brand Wordmark + 5-Tab Mode Switcher */}
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 lg:gap-5">
        <div className="flex items-center justify-between gap-2 sm:items-baseline sm:justify-start sm:gap-2.5">
          <h1 className="text-[18px] font-bold tracking-[-0.025em] text-ink leading-none whitespace-nowrap sm:text-[20px]">
            Primary Hisaabu
          </h1>
          <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] font-semibold tracking-tight text-ink-muted sm:hidden">
            G4–6
          </span>
          <span
            className="dhivehi hidden text-[14px] text-ink-muted lg:inline"
            lang="dv"
          >
            ޕްރައިމަރީ ހިސާބު
          </span>
        </div>

        <nav
          role="tablist"
          aria-label="Studio mode"
          className="grid w-full grid-cols-5 rounded-lg border border-border bg-stage/65 p-0.5 sm:inline-flex sm:w-auto sm:shrink-0"
        >
          {STUDIO_TABS.map(({ id, label, mobileLabel, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={label}
                onClick={() => onModeChange(id)}
                className={`studio-transition inline-flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-0.5 py-1 text-[10.5px] font-semibold leading-tight sm:min-h-0 sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[13px] lg:px-3 ${
                  active
                    ? 'bg-ink text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap sm:hidden">{mobileLabel}</span>
                <span className="hidden whitespace-nowrap sm:inline">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Quiet Curriculum Context */}
      <p className="hidden shrink-0 whitespace-nowrap text-[13px] text-ink-muted xl:block">
        NIE Key Stage 2 · Grades 4–6
      </p>
    </div>
  );
}
