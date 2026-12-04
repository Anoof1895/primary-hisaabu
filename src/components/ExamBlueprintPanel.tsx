import {
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  Minus,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  getSectionLetter,
  MAX_TOPIC_QUESTIONS,
  MIN_TOPIC_QUESTIONS,
} from '../engine/examBuilder';
import type { ExamBlueprint, SyllabusOutcome } from '../engine/types';

export interface ExamBlueprintPanelProps {
  blueprint: ExamBlueprint;
  presets: readonly ExamBlueprint[];
  savedBlueprints: readonly ExamBlueprint[];
  outcomeByCode: ReadonlyMap<string, SyllabusOutcome>;
  totalQuestions: number;
  totalMarks: number;
  onLoadBlueprint: (blueprint: ExamBlueprint) => void;
  onUpdateItemCount: (outcomeCode: string, nextCount: number) => void;
  onMoveItem: (index: number, direction: -1 | 1) => void;
  onRemoveItem: (outcomeCode: string) => void;
  onToggleSectionHeaders: (show: boolean) => void;
  onSaveBlueprint: () => void;
  onDeleteSavedBlueprint: (id: string) => void;
  onClearBlueprint: () => void;
}

export function ExamBlueprintPanel({
  blueprint,
  presets,
  savedBlueprints,
  outcomeByCode,
  totalQuestions,
  totalMarks,
  onLoadBlueprint,
  onUpdateItemCount,
  onMoveItem,
  onRemoveItem,
  onToggleSectionHeaders,
  onSaveBlueprint,
  onDeleteSavedBlueprint,
  onClearBlueprint,
}: ExamBlueprintPanelProps) {
  const [justSaved, setJustSaved] = useState(false);

  const gradeSaved = savedBlueprints.filter((b) => b.grade === blueprint.grade);
  const allOptions = [...presets, ...gradeSaved];
  const isCurrentSaved = gradeSaved.some((b) => b.id === blueprint.id);

  const handleSaveClick = () => {
    onSaveBlueprint();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  return (
    <section
      aria-label="Exam Paper Blueprint"
      data-testid="exam-blueprint-panel"
      className="border-b border-border bg-stage/40 px-4 py-3"
    >
      {/* Preset & Saved Blueprint Picker */}
      <div className="flex items-center gap-1.5">
        <label htmlFor="exam-preset-select" className="sr-only">
          Load Unit Test Preset or Saved Blueprint
        </label>
        <select
          id="exam-preset-select"
          value={
            allOptions.some((b) => b.id === blueprint.id) ? blueprint.id : ''
          }
          onChange={(e) => {
            const target = allOptions.find((b) => b.id === e.target.value);
            if (target) onLoadBlueprint(target);
          }}
          className="min-w-0 flex-1 truncate rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
        >
          <option value="" disabled>
            Load Grade {blueprint.grade} Preset...
          </option>
          <optgroup label={`Grade ${blueprint.grade} Unit Test Presets`}>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </optgroup>
          {gradeSaved.length > 0 && (
            <optgroup label="Saved Blueprints">
              {gradeSaved.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {isCurrentSaved && (
          <button
            type="button"
            onClick={() => onDeleteSavedBlueprint(blueprint.id)}
            title="Delete saved blueprint"
            aria-label="Delete saved blueprint"
            className="studio-transition shrink-0 rounded-lg border border-border bg-surface-elevated p-1.5 text-ink-muted hover:border-[#fecaca] hover:bg-[#fef2f2] hover:text-[#991b1b]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Live Totals + Save / Clear Actions */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div
          data-testid="exam-blueprint-totals"
          className="tabular-nums text-[12px] font-semibold text-ink"
        >
          {totalQuestions} {totalQuestions === 1 ? 'Q' : 'Qs'} · {totalMarks}{' '}
          {totalMarks === 1 ? 'mark' : 'marks'}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleSaveClick}
            disabled={blueprint.items.length === 0}
            title="Save blueprint to this browser"
            className="studio-transition inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-1 text-[11.5px] font-semibold text-ink hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
          >
            {justSaved ? (
              <>
                <BookmarkCheck className="h-3 w-3 text-ready" />
                <span className="text-ready">Saved</span>
              </>
            ) : (
              <>
                <Save className="h-3 w-3" />
                <span>Save</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClearBlueprint}
            disabled={blueprint.items.length === 0}
            title="Clear all selected topics"
            className="studio-transition rounded-md border border-border bg-surface-elevated px-2 py-1 text-[11.5px] font-medium text-ink-muted hover:border-border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Part A/B/C Section Headers Toggle */}
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12px] font-medium text-ink select-none">
        <input
          type="checkbox"
          checked={blueprint.showSectionHeaders}
          onChange={(e) => onToggleSectionHeaders(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
        />
        <span>Part A / B / C Section Headers</span>
      </label>

      {/* Selected Topics List */}
      {blueprint.items.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed border-border-strong bg-surface px-2.5 py-2 text-center text-[11.5px] text-ink-muted">
          Click outcomes below to add topics, or load a preset above.
        </p>
      ) : (
        <ul
          aria-label="Selected exam topics"
          className="mt-2 max-h-[168px] space-y-1.5 overflow-y-auto pr-0.5"
        >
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
                    className="p-0.5 text-ink-muted hover:text-ink disabled:opacity-35"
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
                    className="p-0.5 text-ink-muted hover:text-ink disabled:opacity-35"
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
                    className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, 1)}
                    disabled={idx === blueprint.items.length - 1}
                    aria-label={`Move ${item.outcomeCode} down`}
                    title="Move down"
                    className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.outcomeCode)}
                    aria-label={`Remove ${item.outcomeCode} from exam`}
                    title="Remove topic"
                    className="rounded p-0.5 text-ink-muted hover:bg-[#fef2f2] hover:text-[#991b1b]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
