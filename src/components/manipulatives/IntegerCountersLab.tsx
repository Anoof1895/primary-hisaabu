import { useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

interface CounterPreset {
  id: string;
  label: string;
  pos: number;
  neg: number;
}

const PRESETS: readonly CounterPreset[] = [
  { id: 'p4-n2', label: '+4 + (−2)', pos: 4, neg: 2 },
  { id: 'p3-n5', label: '+3 + (−5)', pos: 3, neg: 5 },
  { id: 'p3-n3', label: '+3 + (−3)', pos: 3, neg: 3 },
  { id: 'n2-n5', label: '−2 + (−5)', pos: 0, neg: 7 },
];

const MAX_PER_SIGN = 20;

function formatSigned(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}

export function IntegerCountersLab({ theme }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [posCount, setPosCount] = useState<number>(4);
  const [negCount, setNegCount] = useState<number>(2);
  const [pairedCount, setPairedCount] = useState<number>(0);
  const [showNetValue, setShowNetValue] = useState<boolean>(true);
  const [activePresetId, setActivePresetId] = useState<string | null>('p4-n2');

  const maxPairs = Math.min(posCount, negCount);
  const unmatchedPos = posCount - pairedCount;
  const unmatchedNeg = negCount - pairedCount;
  const netValue = posCount - negCount;

  const applyPreset = (preset: CounterPreset) => {
    setPosCount(preset.pos);
    setNegCount(preset.neg);
    setPairedCount(0);
    setActivePresetId(preset.id);
  };

  const handleClear = () => {
    setPosCount(0);
    setNegCount(0);
    setPairedCount(0);
    setActivePresetId(null);
  };

  const handleAddPos = () => {
    setPosCount((prev) => Math.min(MAX_PER_SIGN, prev + 1));
    setActivePresetId(null);
  };

  const handleAddNeg = () => {
    setNegCount((prev) => Math.min(MAX_PER_SIGN, prev + 1));
    setActivePresetId(null);
  };

  const handleRemovePos = () => {
    setPosCount((prev) => {
      const next = Math.max(0, prev - 1);
      setPairedCount((p) => Math.min(p, next));
      return next;
    });
    setActivePresetId(null);
  };

  const handleRemoveNeg = () => {
    setNegCount((prev) => {
      const next = Math.max(0, prev - 1);
      setPairedCount((p) => Math.min(p, next));
      return next;
    });
    setActivePresetId(null);
  };

  const handlePairZeroPairs = () => {
    setPairedCount(maxPairs);
  };

  const handleCancelZeroPairs = () => {
    if (pairedCount <= 0) return;
    setPosCount((prev) => prev - pairedCount);
    setNegCount((prev) => prev - pairedCount);
    setPairedCount(0);
    setActivePresetId(null);
  };

  const posTerm = posCount > 0 ? `(+${posCount})` : '0';
  const negTerm = negCount > 0 ? `(−${negCount})` : '0';
  const equationText = `${posTerm} + ${negTerm} = ${showNetValue ? formatSigned(netValue) : '?'}`;

  const canPair = maxPairs > 0 && pairedCount < maxPairs;
  const canCancel = pairedCount > 0;

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
    >
      {/* Top Row: Presets + Add/Clear Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="text-[11px] font-bold uppercase tracking-wider mr-0.5"
            style={{ color: tokens.inkMuted }}
          >
            Presets
          </span>
          {PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-lg px-2.5 py-1 text-xs sm:text-sm tabular-nums transition-opacity hover:opacity-90"
                style={getLabButtonStyle(theme, isActive ? 'active' : 'secondary')}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleClear}
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-opacity hover:opacity-90"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Clear
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddPos}
            disabled={posCount >= MAX_PER_SIGN}
            className="rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold tabular-nums transition-opacity disabled:opacity-45"
            style={{
              backgroundColor: tokens.positiveBg,
              border: `2px solid ${tokens.positiveBorder}`,
              color: tokens.positiveInk,
              cursor: posCount >= MAX_PER_SIGN ? 'not-allowed' : 'pointer',
            }}
          >
            + Add (+1)
          </button>
          <button
            type="button"
            onClick={handleAddNeg}
            disabled={negCount >= MAX_PER_SIGN}
            className="rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold tabular-nums transition-opacity disabled:opacity-45"
            style={{
              backgroundColor: tokens.negativeBg,
              border: `2px solid ${tokens.negativeBorder}`,
              color: tokens.negativeInk,
              cursor: negCount >= MAX_PER_SIGN ? 'not-allowed' : 'pointer',
            }}
          >
            + Add (−1)
          </button>
        </div>
      </div>

      {/* Main Projector Counter Mat */}
      <div
        className="flex-1 rounded-2xl px-3.5 py-2.5 flex flex-col justify-between gap-2"
        style={{
          backgroundColor: tokens.cardBg,
          border: `2px solid ${tokens.borderStrong}`,
        }}
      >
        {/* Mat header with live counts */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-semibold tabular-nums">
            <span
              className="rounded-md px-2 py-0.5"
              style={{
                backgroundColor: tokens.positiveBg,
                border: `1.5px solid ${tokens.positiveBorder}`,
                color: tokens.positiveInk,
              }}
            >
              Positive (+1): {posCount}
            </span>
            <span
              className="rounded-md px-2 py-0.5"
              style={{
                backgroundColor: tokens.negativeBg,
                border: `1.5px solid ${tokens.negativeBorder}`,
                color: tokens.negativeInk,
              }}
            >
              Negative (−1): {negCount}
            </span>
            {pairedCount > 0 && (
              <span
                className="rounded-md px-2 py-0.5"
                style={{
                  backgroundColor: tokens.highlightBg,
                  border: `1.5px dashed ${tokens.highlightBorder}`,
                  color: tokens.highlightInk,
                }}
              >
                Zero Pairs: {pairedCount}
              </span>
            )}
          </div>
          <span className="text-xs font-medium" style={{ color: tokens.inkMuted }}>
            Click any counter to remove it
          </span>
        </div>

        {/* Counters Workspace */}
        <div className="flex-1 flex flex-col items-center justify-center gap-2.5 py-1">
          {posCount === 0 && negCount === 0 ? (
            <div
              className="flex flex-col items-center justify-center rounded-2xl px-8 py-5 text-center"
              style={{
                backgroundColor: tokens.panelAltBg,
                border: `2px dashed ${tokens.borderStrong}`,
              }}
              data-testid="empty-mat-zero"
            >
              <div
                className="text-4xl font-extrabold tabular-nums leading-none mb-1.5"
                style={{ color: tokens.ink }}
              >
                0
              </div>
              <div className="text-sm font-semibold" style={{ color: tokens.inkMuted }}>
                Mat is balanced — zero counters remaining
              </div>
            </div>
          ) : (
            <div className="w-full flex flex-col items-center gap-2.5">
              {/* Paired Zero Pairs Row */}
              {pairedCount > 0 && (
                <div className="w-full flex flex-col items-center gap-1.5">
                  <div
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: tokens.highlightInk }}
                  >
                    Paired Zero Pairs (+1 and −1 cancel to 0)
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {Array.from({ length: pairedCount }, (_, idx) => (
                      <div
                        key={`pair-${idx}`}
                        data-testid="zero-pair-group"
                        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5"
                        style={{
                          backgroundColor: tokens.highlightBg,
                          border: `2px dashed ${tokens.highlightBorder}`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={handleRemovePos}
                          aria-label={`Remove paired +1 counter ${idx + 1}`}
                          className="h-10 w-10 rounded-full flex items-center justify-center text-base font-extrabold tabular-nums transition-transform hover:scale-105 cursor-pointer"
                          style={{
                            backgroundColor: tokens.positiveBg,
                            border: `2.5px solid ${tokens.positiveBorder}`,
                            color: tokens.positiveInk,
                          }}
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveNeg}
                          aria-label={`Remove paired −1 counter ${idx + 1}`}
                          className="h-10 w-10 rounded-full flex items-center justify-center text-base font-extrabold tabular-nums transition-transform hover:scale-105 cursor-pointer"
                          style={{
                            backgroundColor: tokens.negativeBg,
                            border: `2.5px solid ${tokens.negativeBorder}`,
                            color: tokens.negativeInk,
                          }}
                        >
                          −1
                        </button>
                        <span
                          className="rounded-full px-2 py-0.5 text-xs font-extrabold tabular-nums"
                          style={{
                            backgroundColor: tokens.cardBg,
                            border: `1.5px solid ${tokens.highlightBorder}`,
                            color: tokens.highlightInk,
                          }}
                        >
                          = 0
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Unmatched Positive Counters */}
              {unmatchedPos > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {Array.from({ length: unmatchedPos }, (_, idx) => (
                    <button
                      key={`pos-${idx}`}
                      type="button"
                      onClick={handleRemovePos}
                      data-testid="pos-counter"
                      aria-label={`Remove +1 counter ${idx + 1}`}
                      className="h-11 w-11 sm:h-12 sm:w-12 rounded-full flex items-center justify-center text-lg font-extrabold tabular-nums shadow-sm transition-transform hover:scale-105 cursor-pointer"
                      style={{
                        backgroundColor: tokens.positiveBg,
                        border: `2.5px solid ${tokens.positiveBorder}`,
                        color: tokens.positiveInk,
                      }}
                    >
                      +1
                    </button>
                  ))}
                </div>
              )}

              {/* Unmatched Negative Counters */}
              {unmatchedNeg > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {Array.from({ length: unmatchedNeg }, (_, idx) => (
                    <button
                      key={`neg-${idx}`}
                      type="button"
                      onClick={handleRemoveNeg}
                      data-testid="neg-counter"
                      aria-label={`Remove −1 counter ${idx + 1}`}
                      className="h-11 w-11 sm:h-12 sm:w-12 rounded-full flex items-center justify-center text-lg font-extrabold tabular-nums shadow-sm transition-transform hover:scale-105 cursor-pointer"
                      style={{
                        backgroundColor: tokens.negativeBg,
                        border: `2.5px solid ${tokens.negativeBorder}`,
                        color: tokens.negativeInk,
                      }}
                    >
                      −1
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Zero-Pair Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={handlePairZeroPairs}
            disabled={!canPair}
            className="rounded-xl px-4 py-1.5 text-sm sm:text-base font-bold transition-opacity disabled:opacity-40"
            style={{
              ...getLabButtonStyle(theme, canPair ? 'primary' : 'secondary'),
              cursor: canPair ? 'pointer' : 'not-allowed',
            }}
          >
            Pair Zero Pairs{maxPairs > 0 ? ` (${maxPairs})` : ''}
          </button>
          <button
            type="button"
            onClick={handleCancelZeroPairs}
            disabled={!canCancel}
            className="rounded-xl px-4 py-1.5 text-sm sm:text-base font-bold transition-opacity disabled:opacity-40"
            style={{
              ...getLabButtonStyle(theme, canCancel ? 'danger' : 'secondary'),
              cursor: canCancel ? 'pointer' : 'not-allowed',
            }}
          >
            Cancel Zero Pairs{pairedCount > 0 ? ` (${pairedCount})` : ''}
          </button>
        </div>
      </div>

      {/* Bottom Live Equation Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2"
        style={{
          backgroundColor: showNetValue ? tokens.answerBg : tokens.panelAltBg,
          border: `2px solid ${showNetValue ? tokens.answerBorder : tokens.borderStrong}`,
          color: showNetValue ? tokens.answerInk : tokens.ink,
        }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: showNetValue ? tokens.answerInk : tokens.inkMuted }}
          >
            Equation
          </span>
          <span
            className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight"
            data-testid="integer-equation"
          >
            {equationText}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowNetValue((prev) => !prev)}
          className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-opacity hover:opacity-90"
          style={getLabButtonStyle(theme, showNetValue ? 'answer' : 'secondary')}
        >
          {showNetValue ? 'Hide Net Value' : 'Show Net Value'}
        </button>
      </div>
    </div>
  );
}
