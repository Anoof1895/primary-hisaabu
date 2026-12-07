import { X } from 'lucide-react';
import {
  getOutcomesForUnit,
  getUnitsByGrade,
  type CurriculumUnitId,
} from '../../engine/curriculumUnits';
import type { Grade } from '../../engine/types';

export interface PuzzlesSidebarProps {
  grade: Grade;
  onGradeChange: (grade: Grade) => void;
  selectedUnitId: CurriculumUnitId;
  onSelectUnit: (unitId: CurriculumUnitId) => void;
  onCloseMobile?: () => void;
  hideDesktopMasthead?: boolean;
}

export function PuzzlesSidebar({
  grade,
  onGradeChange,
  selectedUnitId,
  onSelectUnit,
  onCloseMobile,
  hideDesktopMasthead = false,
}: PuzzlesSidebarProps) {
  const units = getUnitsByGrade(grade);
  const activeOutcomes = getOutcomesForUnit(selectedUnitId);

  return (
    <aside
      aria-label="NIE Curriculum Units"
      className="no-print flex h-full w-full flex-col border-r border-border bg-surface text-ink"
    >
      {/* Mobile Drawer Masthead */}
      <div
        className={`flex items-start justify-between border-b border-border px-5 py-4 ${
          hideDesktopMasthead ? 'lg:hidden' : ''
        }`}
      >
        <div>
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink leading-tight">
            Curriculum Units
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            NIE Key Stage 2 · Grades 4–6
          </p>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close units sidebar"
            className="studio-transition rounded-md p-1.5 text-ink-muted hover:bg-border/50 hover:text-ink lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Grade Segmented Toggle */}
      <div className="border-b border-border px-3.5 py-2.5">
        <div
          role="tablist"
          aria-label="Select puzzle grade"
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
      </div>

      {/* Curriculum Units + Covered Outcomes (Single Smooth Scroll Container) */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
        <h3 className="px-2 pb-1.5 text-[12px] font-semibold text-ink-muted">
          Grade {grade} Curriculum Units
        </h3>
        {units.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface-elevated p-3.5 text-[13px] leading-relaxed text-ink-muted">
            <p className="font-semibold text-ink">
              Grade {grade} Puzzle Units Coming Soon
            </p>
            <p className="mt-1">
              All 32 Grade {grade} NIE outcomes are hydrated in the syllabus. Puzzle &amp; Projector Quiz units will unlock after Grade 6 generators are registered.
            </p>
            <button
              type="button"
              onClick={() => {
                onGradeChange(5);
                onCloseMobile?.();
              }}
              className="studio-transition mt-3 inline-flex items-center rounded-md bg-ink px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-accent"
            >
              Switch to Grade 5 Units
            </button>
          </div>
        ) : (
          <>
            <div role="listbox" aria-label="Curriculum units" className="space-y-0.5">
              {units.map((unit) => {
                const active = unit.id === selectedUnitId;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onSelectUnit(unit.id);
                      onCloseMobile?.();
                    }}
                    className={`studio-transition flex w-full flex-col rounded-lg border px-2.5 py-1.5 text-left ${
                      active
                        ? 'border-accent/45 bg-accent-soft text-ink'
                        : 'border-transparent bg-transparent text-ink hover:border-border hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-[13px] font-semibold leading-snug ${
                          active ? 'text-accent' : 'text-ink'
                        }`}
                      >
                        {unit.shortCode} · {unit.title}
                      </span>
                    </div>
                    <span className="tabular-nums mt-0.5 text-[11.5px] text-ink-muted">
                      {unit.codeRangeLabel} ({unit.outcomeCodes.length} outcomes)
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Included NIE Outcomes Coverage Summary (Same Single Scroll Flow) */}
            <div className="mt-3 border-t border-border px-2 pt-2.5">
              <h4 className="text-[12px] font-semibold text-ink">
                Covered NIE Outcomes ({activeOutcomes.length})
              </h4>
              <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-ink-muted">
                {activeOutcomes.map((o) => (
                  <li key={o.code} className="flex gap-1.5">
                    <span className="tabular-nums shrink-0 font-semibold text-ink">
                      {o.code}
                    </span>
                    <span>{o.shortTitle}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
