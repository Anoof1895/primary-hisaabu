import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MarkbookGrade } from '../../engine/markbookTypes';

export interface NewClassModalProps {
  onClose: () => void;
  onCreate: (params: {
    className: string;
    grade: MarkbookGrade;
    title: string;
    testCount: number;
    defaultMaxMarks: number;
  }) => void;
}

function clampIntFromDraft(
  draft: string,
  fallback: number,
  min: number,
  max: number,
): number {
  if (draft.trim() === '') return fallback;
  const parsed = Number(draft);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

export function NewClassModal({ onClose, onCreate }: NewClassModalProps) {
  const [className, setClassName] = useState('4A');
  const [grade, setGrade] = useState<MarkbookGrade>(4);
  const [title, setTitle] = useState('Mental Maths');
  const [testCountDraft, setTestCountDraft] = useState('10');
  const [defaultMaxDraft, setDefaultMaxDraft] = useState('10');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      className: className.trim() || `Grade ${grade}`,
      grade,
      title: title.trim() || 'Mental Maths',
      testCount: clampIntFromDraft(testCountDraft, 10, 1, 30),
      defaultMaxMarks: clampIntFromDraft(defaultMaxDraft, 10, 1, 200),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create new class markbook"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print safe-pb-modal fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[1px]"
    >
      <div className="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-[16px] font-bold text-ink">New Class Markbook</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="studio-transition rounded-md p-1 text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-class-name"
                className="mb-1 block text-[13px] font-medium text-ink"
              >
                Class name
              </label>
              <input
                id="new-class-name"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. 4A, 5C, 6B"
                spellCheck={false}
                required
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1 block text-[13px] font-medium text-ink">
                Grade
              </span>
              <div
                role="radiogroup"
                aria-label="Class grade"
                className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5"
              >
                {([4, 5, 6] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={grade === g}
                    aria-label={`Grade ${g}`}
                    onClick={() => setGrade(g)}
                    className={`studio-transition rounded-md py-1.5 text-[13px] font-semibold ${
                      grade === g
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    G{g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-class-title"
              className="mb-1 block text-[13px] font-medium text-ink"
            >
              Sheet title
            </label>
            <input
              id="new-class-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mental Maths"
              spellCheck={false}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-class-tests"
                className="mb-1 block text-[13px] font-medium text-ink"
              >
                Number of tests
              </label>
              <input
                id="new-class-tests"
                type="number"
                min={1}
                max={30}
                value={testCountDraft}
                onChange={(e) => setTestCountDraft(e.target.value)}
                onBlur={() =>
                  setTestCountDraft(
                    String(clampIntFromDraft(testCountDraft, 10, 1, 30)),
                  )
                }
                className="tabular-nums w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-class-max"
                className="mb-1 block text-[13px] font-medium text-ink"
              >
                Default marks out of
              </label>
              <input
                id="new-class-max"
                type="number"
                min={1}
                max={200}
                value={defaultMaxDraft}
                onChange={(e) => setDefaultMaxDraft(e.target.value)}
                onBlur={() =>
                  setDefaultMaxDraft(
                    String(clampIntFromDraft(defaultMaxDraft, 10, 1, 200)),
                  )
                }
                className="tabular-nums w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="studio-transition rounded-lg border border-border bg-surface px-3.5 py-2 text-[13px] font-medium text-ink hover:border-border-strong"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="studio-transition rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover"
            >
              Create Class
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
