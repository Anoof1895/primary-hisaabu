import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { parseBulkStudentNames } from '../../engine/markbookCalc';

export interface BulkPasteModalProps {
  existingCount: number;
  onClose: () => void;
  onApply: (names: string[], mode: 'append' | 'replace') => void;
}

export function BulkPasteModal({
  existingCount,
  onClose,
  onApply,
}: BulkPasteModalProps) {
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>(
    existingCount > 0 ? 'append' : 'replace',
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const parsedNames = useMemo(
    () => parseBulkStudentNames(rawText),
    [rawText],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedNames.length === 0) return;
    onApply(parsedNames, mode);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bulk paste student names"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print safe-pb-modal fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[1px]"
    >
      <div className="max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-[16px] font-bold text-ink">Bulk Paste Names</h2>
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
          <div>
            <label
              htmlFor="bulk-paste-textarea"
              className="mb-1 block text-[13px] font-medium text-ink"
            >
              Paste one student name per line (leading numbers like &quot;1.&quot; are removed automatically)
            </label>
            <textarea
              id="bulk-paste-textarea"
              rows={8}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              spellCheck={false}
              placeholder={'1. Aishath Zoya\n2. Mariyam Laila\n3. Ahmed Rayaan'}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] leading-relaxed text-ink placeholder:text-ink-muted/60 focus:border-accent focus:bg-surface-elevated focus:outline-none"
            />
            <p className="tabular-nums mt-1.5 text-[13px] text-ink-muted">
              {parsedNames.length === 0
                ? 'Waiting for student names...'
                : `${parsedNames.length} ${parsedNames.length === 1 ? 'student' : 'students'} ready to add`}
            </p>
          </div>

          {existingCount > 0 && (
            <div
              role="radiogroup"
              aria-label="Paste behavior"
              className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'append'}
                onClick={() => setMode('append')}
                className={`studio-transition rounded-md py-1.5 text-[13px] font-medium ${
                  mode === 'append'
                    ? 'bg-ink text-white'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Add after existing ({existingCount})
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'replace'}
                onClick={() => setMode('replace')}
                className={`studio-transition rounded-md py-1.5 text-[13px] font-medium ${
                  mode === 'replace'
                    ? 'bg-ink text-white'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Replace class roster
              </button>
            </div>
          )}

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
              disabled={parsedNames.length === 0}
              className="studio-transition rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              {mode === 'replace' ? 'Replace Roster' : 'Add Students'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
