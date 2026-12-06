import { ArrowRight } from 'lucide-react';
import type { SyllabusOutcome } from '../engine/types';

export interface ComingSoonPreviewProps {
  outcome: SyllabusOutcome;
  onJumpToReady: () => void;
}

export function ComingSoonPreview({
  outcome,
  onJumpToReady,
}: ComingSoonPreviewProps) {
  return (
    <div className="no-print mx-auto w-full max-w-[720px] rounded-xl border border-border bg-surface-elevated p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink">
            {outcome.code}: {outcome.shortTitle}
          </h2>
          <p className="mt-1 text-[14px] text-ink-muted">
            Grade {outcome.grade} · {outcome.strandName} · {outcome.subStrand}
          </p>
        </div>
        <span className="rounded bg-stage px-2.5 py-1 text-[13px] font-medium text-ink-muted">
          Generator Coming Soon
        </span>
      </div>

      <div className="mt-5 space-y-5">
        <div>
          <h3 className="text-[14px] font-semibold text-ink">
            NIE Syllabus Outcome
          </h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink">
            {outcome.outcomeText}
          </p>
        </div>

        <div>
          <h3 className="text-[14px] font-semibold text-ink">
            Key Indicators
          </h3>
          <ul className="mt-1.5 space-y-1.5 text-[14px] leading-relaxed text-ink-muted">
            {outcome.indicators.map((ind) => (
              <li key={ind.code}>
                <span className="tabular-nums font-semibold text-ink">
                  {ind.code}:
                </span>{' '}
                {ind.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-border pt-4">
          <h3 className="text-[14px] font-semibold text-ink">
            Planned Differentiation Tiers
          </h3>
          <dl className="mt-2.5 grid gap-3 sm:grid-cols-3">
            <div className="border-l-2 border-border-strong pl-3">
              <dt className="text-[13px] font-semibold text-ink">Support</dt>
              <dd className="mt-0.5 text-[13px] leading-snug text-ink-muted">
                {outcome.tierSummary.support}
              </dd>
            </div>
            <div className="border-l-2 border-accent pl-3">
              <dt className="text-[13px] font-semibold text-ink">Core</dt>
              <dd className="mt-0.5 text-[13px] leading-snug text-ink-muted">
                {outcome.tierSummary.core}
              </dd>
            </div>
            <div className="border-l-2 border-ink pl-3">
              <dt className="text-[13px] font-semibold text-ink">Challenge</dt>
              <dd className="mt-0.5 text-[13px] leading-snug text-ink-muted">
                {outcome.tierSummary.challenge}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <p className="text-[13px] text-ink-muted">
            {outcome.grade === 6
              ? 'Grade 6 NIE syllabus hydrated — procedural generators coming in Steps 2 & 3.'
              : 'Procedural generator coming soon.'}
          </p>
          <button
            type="button"
            onClick={onJumpToReady}
            className="studio-transition inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent"
          >
            <span>Open live NAN404 worksheet</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
