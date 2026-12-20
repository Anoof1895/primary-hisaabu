import {
  ArrowDown,
  ArrowUp,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import {
  getSectionLetter,
  MAX_TOPIC_QUESTIONS,
  MIN_TOPIC_QUESTIONS,
} from '../engine/examBuilder';
import type { ExamBlueprint, SyllabusOutcome } from '../engine/types';

export interface ExamBlueprintPanelProps {
  blueprint: ExamBlueprint;
  outcomeByCode: ReadonlyMap<string, SyllabusOutcome>;
  totalQuestions: number;
  totalMarks: number;
  onUpdateItemCount: (outcomeCode: string, nextCount: number) => void;
  onMoveItem: (index: number, direction: -1 | 1) => void;
  onRemoveItem: (outcomeCode: string) => void;
  onToggleSectionHeaders: (show: boolean) => void;
  onBrowseTopics?: () => void;
}

export function ExamBlueprintPanel({
  blueprint,
  outcomeByCode,
  totalQuestions,
  totalMarks,
  onUpdateItemCount,
  onMoveItem,
  onRemoveItem,
  onToggleSectionHeaders,
  onBrowseTopics,
}: ExamBlueprintPanelProps) {
  return (
    <section
      aria-label="Exam Paper Blueprint"
      data-testid="exam-blueprint-panel"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 py-3"
    >
      {/* Live Totals + Section Headers Toggle */}
      <div className="flex items-center justify-between gap-2 pb-2">
        <div
          data-testid="exam-blueprint-totals"
          className="tabular-nums text-[12.5px] font-semibold text-ink"
        >
          {totalQuestions} {totalQuestions === 1 ? 'Q' : 'Qs'} · {totalMarks}{' '}
          {totalMarks === 1 ? 'mark' : 'marks'}
        </div>
        <span className="tabular-nums rounded-md bg-stage px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
          {blueprint.items.length}{' '}
          {blueprint.items.length === 1 ? 'part' : 'parts'}
        </span>
      </div>

      <label className="mb-2.5 flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink select-none">
        <input
          type="checkbox"
          checked={blueprint.showSectionHeaders}
          onChange={(e) => onToggleSectionHeaders(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
        />
        <span>Part A / B / C Section Headers</span>
      </label>

      {/* Full-Height Selected Topics List (Zero Nested Scrollbars) */}
      {blueprint.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface-elevated px-3 py-5 text-center">
          <p className="text-[12.5px] font-medium text-ink">
            No topics in this exam yet
          </p>
          <p className="mt-1 text-[11.5px] leading-snug text-ink-muted">
            Add outcomes from Browse Topics or load a preset from the top bar.
          </p>
        </div>
      ) : (
        <ul aria-label="Selected exam topics" className="space-y-1.5">
          {blueprint.items.map((item, idx) => {
            const outcome = outcomeByCode.get(item.outcomeCode.toUpperCase());
            const partLetter = getSectionLetter(idx);
            return (
              <li
                key={item.outcomeCode}
                data-testid={`blueprint-item-${item.outcomeCode}`}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2 py-1.5"
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-ink text-[10.5px] font-bold text-white">
                  {partLetter}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="tabular-nums truncate text-[11.5px] font-bold leading-tight text-ink">
                    {item.outcomeCode}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-ink-muted">
                    {outcome?.shortTitle ?? item.outcomeCode}
                  </p>
                </div>

                {/* Count Stepper (1-6) */}
                <div className="flex shrink-0 items-center rounded border border-border bg-surface">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItemCount(item.outcomeCode, item.count - 1)
                    }
                    disabled={item.count <= MIN_TOPIC_QUESTIONS}
                    aria-label={`Decrease questions for ${item.outcomeCode}`}
                    className="p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 lg:p-1"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    data-testid={`blueprint-count-${item.outcomeCode}`}
                    className="tabular-nums min-w-[16px] text-center text-[11.5px] font-bold text-ink"
                  >
                    {item.count}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItemCount(item.outcomeCode, item.count + 1)
                    }
                    disabled={item.count >= MAX_TOPIC_QUESTIONS}
                    aria-label={`Increase questions for ${item.outcomeCode}`}
                    className="p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 lg:p-1"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {/* Reorder & Remove */}
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${item.outcomeCode} up`}
                    title="Move up"
                    className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30 lg:p-1"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, 1)}
                    disabled={idx === blueprint.items.length - 1}
                    aria-label={`Move ${item.outcomeCode} down`}
                    title="Move down"
                    className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30 lg:p-1"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.outcomeCode)}
                    aria-label={`Remove ${item.outcomeCode} from exam`}
                    title="Remove topic"
                    className="ml-1 rounded p-1.5 text-ink-muted hover:bg-[#fef2f2] hover:text-[#991b1b] lg:p-1"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Quick "+ Add More Topics" button */}
      {onBrowseTopics && (
        <button
          type="button"
          onClick={onBrowseTopics}
          data-testid="exam-add-more-topics-btn"
          className="studio-transition mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-accent/60 bg-accent-soft/60 px-3 py-2 text-[12px] font-semibold text-accent hover:border-accent hover:bg-accent hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>
            {blueprint.items.length === 0
              ? 'Browse & Add Topics'
              : 'Add More Topics'}
          </span>
        </button>
      )}
    </section>
  );
}
