import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_GRADING_BANDS,
  sanitizeGradingBands,
} from '../../engine/markbookCalc';
import type { GradingBands } from '../../engine/markbookTypes';

export interface GradingBandsModalProps {
  bands: GradingBands;
  onSave: (next: GradingBands) => void;
  onClose: () => void;
}

export function GradingBandsModal({
  bands,
  onSave,
  onClose,
}: GradingBandsModalProps) {
  const [supportDraft, setSupportDraft] = useState<string>(() =>
    String(bands.supportMaxPct),
  );
  const [challengeDraft, setChallengeDraft] = useState<string>(() =>
    String(bands.challengeMinPct),
  );
  const [showTierColumn, setShowTierColumn] = useState<boolean>(
    bands.showTierColumn,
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

  const supportMaxPct =
    supportDraft.trim() === '' ? NaN : Number(supportDraft);
  const challengeMinPct =
    challengeDraft.trim() === '' ? NaN : Number(challengeDraft);

  const isInvalid =
    !Number.isFinite(supportMaxPct) ||
    !Number.isFinite(challengeMinPct) ||
    supportMaxPct < 1 ||
    supportMaxPct > 99 ||
    challengeMinPct < 2 ||
    challengeMinPct > 100 ||
    supportMaxPct >= challengeMinPct;

  const coreUpper = isInvalid ? 0 : Math.max(supportMaxPct, challengeMinPct - 1);

  const handleSave = () => {
    if (isInvalid) return;
    onSave(
      sanitizeGradingBands({
        supportMaxPct,
        challengeMinPct,
        showTierColumn,
      }),
    );
    onClose();
  };

  const handleReset = () => {
    setSupportDraft(String(DEFAULT_GRADING_BANDS.supportMaxPct));
    setChallengeDraft(String(DEFAULT_GRADING_BANDS.challengeMinPct));
    setShowTierColumn(DEFAULT_GRADING_BANDS.showTierColumn);
  };

  return (
    <div
      className="no-print safe-pb-modal fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Grading Bands"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-[420px] overflow-y-auto rounded-2xl border border-border-strong bg-surface-elevated p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-accent" />
            <h2 className="text-[16px] font-bold text-ink">Grading Bands</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close grading bands settings"
            className="studio-transition rounded-lg p-1 text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
          Customize how student percentages map to Support, Core, and Challenge
          tiers across the markbook grid and Excel/CSV exports.
        </p>

        <div className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="grading-support-max"
                className="block text-[12px] font-semibold text-ink"
              >
                Support below (%)
              </label>
              <input
                id="grading-support-max"
                type="number"
                min={1}
                max={99}
                value={supportDraft}
                onChange={(e) => setSupportDraft(e.target.value)}
                onBlur={() => {
                  if (supportDraft.trim() === '') return;
                  const parsed = Number(supportDraft);
                  if (Number.isFinite(parsed)) {
                    setSupportDraft(
                      String(Math.max(1, Math.min(99, Math.round(parsed)))),
                    );
                  }
                }}
                className="tabular-nums mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] font-semibold text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="grading-challenge-min"
                className="block text-[12px] font-semibold text-ink"
              >
                Challenge from (%)
              </label>
              <input
                id="grading-challenge-min"
                type="number"
                min={2}
                max={100}
                value={challengeDraft}
                onChange={(e) => setChallengeDraft(e.target.value)}
                onBlur={() => {
                  if (challengeDraft.trim() === '') return;
                  const parsed = Number(challengeDraft);
                  if (Number.isFinite(parsed)) {
                    setChallengeDraft(
                      String(Math.max(2, Math.min(100, Math.round(parsed)))),
                    );
                  }
                }}
                className="tabular-nums mt-1 w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] font-semibold text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {isInvalid ? (
            <p className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] font-medium text-[#991b1b]">
              Support max % must be less than Challenge min % (between 1 and
              100).
            </p>
          ) : (
            <div className="tabular-nums flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-[12.5px] text-ink-muted">
              <span>
                Support: <strong className="text-[#991b1b]">&lt; {supportMaxPct}%</strong>
              </span>
              <span>
                Core:{' '}
                <strong className="text-accent-hover">
                  {supportMaxPct}%–{coreUpper}%
                </strong>
              </span>
              <span>
                Challenge:{' '}
                <strong className="text-ready">&ge; {challengeMinPct}%</strong>
              </span>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2.5 text-[13px] font-medium text-ink select-none">
            <span>Show Tier column (grid &amp; Excel/CSV)</span>
            <input
              type="checkbox"
              checked={showTierColumn}
              onChange={(e) => setShowTierColumn(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong accent-accent"
            />
          </label>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3.5">
          <button
            type="button"
            onClick={handleReset}
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-muted hover:border-border-strong hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="studio-transition rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-ink hover:border-border-strong"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isInvalid}
              className="studio-transition rounded-lg bg-accent px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              Save Bands
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
