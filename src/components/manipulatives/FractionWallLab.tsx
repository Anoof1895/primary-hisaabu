import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

const DENOMINATORS = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const;
type Denominator = (typeof DENOMINATORS)[number];

type LabelMode = 'fractions' | 'decimals' | 'hidden';

interface SnapPreset {
  label: string;
  percent: number;
}

const SNAP_PRESETS: readonly SnapPreset[] = [
  { label: '1/4', percent: 25 },
  { label: '1/3', percent: 100 / 3 },
  { label: '1/2', percent: 50 },
  { label: '2/3', percent: 200 / 3 },
  { label: '3/4', percent: 75 },
];

const DECIMAL_LABELS: Readonly<Record<Denominator, string>> = {
  1: '1.0',
  2: '0.5',
  3: '0.33…',
  4: '0.25',
  5: '0.2',
  6: '0.17…',
  8: '0.125',
  10: '0.1',
  12: '0.08…',
};

const ALIGNMENT_TOLERANCE_PCT = 0.6;

function createEmptyWall(): Record<Denominator, boolean[]> {
  return {
    1: [false],
    2: Array<boolean>(2).fill(false),
    3: Array<boolean>(3).fill(false),
    4: Array<boolean>(4).fill(false),
    5: Array<boolean>(5).fill(false),
    6: Array<boolean>(6).fill(false),
    8: Array<boolean>(8).fill(false),
    10: Array<boolean>(10).fill(false),
    12: Array<boolean>(12).fill(false),
  };
}

function getAlignedFractions(percent: number): string[] {
  if (percent < ALIGNMENT_TOLERANCE_PCT) {
    return [];
  }
  const matches: string[] = [];
  for (const denom of DENOMINATORS) {
    const rawNumerator = (percent / 100) * denom;
    const nearest = Math.round(rawNumerator);
    if (nearest < 1 || nearest > denom) continue;
    const exactPct = (nearest / denom) * 100;
    if (Math.abs(exactPct - percent) <= ALIGNMENT_TOLERANCE_PCT) {
      matches.push(`${nearest}/${denom}`);
    }
  }
  return matches;
}

function formatTileLabel(denom: Denominator, mode: LabelMode): string {
  if (mode === 'hidden') return '';
  if (mode === 'decimals') return DECIMAL_LABELS[denom];
  return denom === 1 ? '1 whole' : `1/${denom}`;
}

export function FractionWallLab({ theme }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [shaded, setShaded] = useState<Record<Denominator, boolean[]>>(createEmptyWall);
  const [labelMode, setLabelMode] = useState<LabelMode>('fractions');
  const [guideVisible, setGuideVisible] = useState<boolean>(true);
  const [guidePercent, setGuidePercent] = useState<number>(50);

  const barsContainerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<boolean>(false);

  const toggleTile = (denom: Denominator, tileIdx: number) => {
    setShaded((prev) => {
      const nextRow = [...prev[denom]];
      nextRow[tileIdx] = !nextRow[tileIdx];
      return { ...prev, [denom]: nextRow };
    });
  };

  const handleClearWall = () => {
    setShaded(createEmptyWall());
  };

  const updateGuideFromClientX = (clientX: number) => {
    const container = barsContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(0, Math.min(100, rawPct));
    const snapped = Math.round(clamped * 2) / 2;
    setGuidePercent(snapped);
  };

  const handleGuidePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    isDraggingRef.current = true;
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic or unsupported touch events
      }
    }
    updateGuideFromClientX(event.clientX);
  };

  const handleGuidePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    event.preventDefault();
    updateGuideFromClientX(event.clientX);
  };

  const handleGuidePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (typeof event.currentTarget.releasePointerCapture === 'function') {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture was already released
      }
    }
  };

  const alignedFractions = getAlignedFractions(guidePercent);
  const formattedPct =
    Math.abs(guidePercent - Math.round(guidePercent)) < 0.05
      ? `${Math.round(guidePercent)}%`
      : `${guidePercent.toFixed(1)}%`;

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
    >
      {/* Top Controls Bar: Label Mode + Guide Controls + Clear Wall */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        {/* Label Mode Switcher */}
        <div className="flex items-center gap-1" role="group" aria-label="Tile label mode">
          <span
            className="text-[11px] font-bold uppercase tracking-wider mr-1"
            style={{ color: tokens.inkMuted }}
          >
            Labels
          </span>
          {(
            [
              { id: 'fractions', label: 'Fractions' },
              { id: 'decimals', label: 'Decimals' },
              { id: 'hidden', label: 'Hidden' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setLabelMode(mode.id)}
              aria-pressed={labelMode === mode.id}
              className="rounded-lg px-2.5 py-1 text-xs transition-opacity hover:opacity-90"
              style={getLabButtonStyle(theme, labelMode === mode.id ? 'active' : 'secondary')}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Equivalence Guide Quick Snaps & Visibility */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setGuideVisible((prev) => !prev)}
            className="rounded-lg px-2.5 py-1 text-xs transition-opacity hover:opacity-90"
            style={getLabButtonStyle(theme, guideVisible ? 'primary' : 'secondary')}
          >
            {guideVisible ? 'Hide Guide' : 'Show Guide'}
          </button>

          {SNAP_PRESETS.map((snap) => {
            const isActive =
              guideVisible && Math.abs(guidePercent - snap.percent) <= ALIGNMENT_TOLERANCE_PCT;
            return (
              <button
                key={snap.label}
                type="button"
                onClick={() => {
                  setGuideVisible(true);
                  setGuidePercent(snap.percent);
                }}
                className="rounded-lg px-2 py-1 text-xs tabular-nums transition-opacity hover:opacity-90"
                style={getLabButtonStyle(theme, isActive ? 'active' : 'secondary')}
              >
                {snap.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleClearWall}
            className="rounded-lg px-2.5 py-1 text-xs transition-opacity hover:opacity-90 ml-0.5"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Clear Wall
          </button>
        </div>
      </div>

      {/* Main Fraction Wall Panel */}
      <div
        className="flex-1 min-h-0 overflow-x-auto rounded-2xl px-3 pt-2 pb-2.5 flex flex-col gap-1.5"
        style={{
          backgroundColor: tokens.cardBg,
          border: `2px solid ${tokens.borderStrong}`,
        }}
      >
        <div className="flex min-h-0 min-w-[480px] flex-1 flex-col gap-1.5">
        {/* Wall Rows + Right Total Column */}
        <div className="flex-1 min-h-0 flex items-stretch">
          {/* Stacked Fraction Bars + Vertical Equivalence Guide Overlay */}
          <div
            ref={barsContainerRef}
            className="relative flex-1 min-w-0 flex flex-col gap-1 pt-6"
          >
            {DENOMINATORS.map((denom, rowIdx) => {
              const rowStyle = tokens.fractionRows[rowIdx % tokens.fractionRows.length];
              const rowShaded = shaded[denom];
              const tileText = formatTileLabel(denom, labelMode);

              return (
                <div
                  key={denom}
                  data-testid={`fraction-row-${denom}`}
                  className="flex-1 min-h-[34px] flex gap-1"
                >
                  {rowShaded.map((isShaded, tileIdx) => (
                    <button
                      key={`${denom}-${tileIdx}`}
                      type="button"
                      onClick={() => toggleTile(denom, tileIdx)}
                      aria-pressed={isShaded}
                      aria-label={
                        denom === 1
                          ? '1 whole tile'
                          : `1/${denom} tile ${tileIdx + 1} of ${denom}`
                      }
                      className="flex-1 min-w-0 min-h-[34px] overflow-hidden rounded-md flex items-center justify-center font-bold tabular-nums leading-none whitespace-nowrap transition-colors cursor-pointer px-0.5"
                      style={{
                        backgroundColor: isShaded ? rowStyle.bg : tokens.panelBg,
                        border: `1.5px solid ${isShaded ? rowStyle.border : tokens.border}`,
                        color: isShaded ? rowStyle.ink : tokens.inkMuted,
                        fontSize: denom >= 10 ? '0.72rem' : denom >= 8 ? '0.78rem' : '0.84rem',
                      }}
                    >
                      <span>{tileText}</span>
                    </button>
                  ))}
                </div>
              );
            })}

            {/* Interactive Vertical Equivalence Guide Line (pill sits in pt-6 gutter above 1 whole) */}
            {guideVisible && (
              <div
                data-testid="equivalence-guide-line"
                className="absolute top-0 bottom-0 z-20 pointer-events-none"
                style={{
                  left: `${guidePercent}%`,
                  transform: 'translateX(-50%)',
                }}
              >
                {/* Crisp vertical line starting at top of 1 whole row */}
                <div
                  className="absolute top-6 bottom-0 left-1/2 -translate-x-1/2 w-1 rounded-full"
                  style={{
                    backgroundColor: tokens.highlightBorder,
                    boxShadow: `0 0 0 1px ${tokens.cardBg}`,
                  }}
                />
                {/* Draggable handle cleanly above 1 whole row */}
                <div
                  role="presentation"
                  data-testid="equivalence-guide-handle"
                  onPointerDown={handleGuidePointerDown}
                  onPointerMove={handleGuidePointerMove}
                  onPointerUp={handleGuidePointerUp}
                  onPointerCancel={handleGuidePointerUp}
                  onLostPointerCapture={() => {
                    isDraggingRef.current = false;
                  }}
                  title="Drag to align equivalent fractions"
                  className="pointer-events-auto touch-none absolute top-0 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums leading-tight shadow cursor-ew-resize whitespace-nowrap"
                  style={{
                    backgroundColor: tokens.highlightBg,
                    border: `2px solid ${tokens.highlightBorder}`,
                    color: tokens.highlightInk,
                    touchAction: 'none',
                  }}
                >
                  {formattedPct}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Shaded Total for Each Row */}
          <div className="w-16 pl-2 pt-6 flex flex-col gap-1 shrink-0">
            {DENOMINATORS.map((denom, rowIdx) => {
              const activeCount = shaded[denom].filter(Boolean).length;
              const rowStyle = tokens.fractionRows[rowIdx % tokens.fractionRows.length];
              const hasShaded = activeCount > 0;

              return (
                <div
                  key={`total-${denom}`}
                  data-testid={`row-total-${denom}`}
                  className="flex-1 min-h-[34px] rounded-md flex items-center justify-center text-xs sm:text-sm font-extrabold tabular-nums leading-none"
                  style={{
                    backgroundColor: hasShaded ? rowStyle.bg : tokens.panelAltBg,
                    border: `1.5px solid ${hasShaded ? rowStyle.border : tokens.border}`,
                    color: hasShaded ? rowStyle.ink : tokens.inkMuted,
                  }}
                >
                  {activeCount}/{denom}
                </div>
              );
            })}
          </div>
        </div>

        {/* Range Slider Row aligned directly under the bars */}
        <div className="flex items-center">
          <div className="flex-1 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={guidePercent}
              onChange={(e) => {
                setGuideVisible(true);
                setGuidePercent(Number(e.target.value));
              }}
              aria-label="Equivalence guide position"
              className="w-full h-2.5 rounded-lg cursor-pointer"
              style={{
                accentColor: tokens.accent,
              }}
            />
          </div>
          <div
            className="w-16 pl-2 text-center text-xs font-bold tabular-nums shrink-0"
            style={{ color: tokens.inkMuted }}
          >
            {formattedPct}
          </div>
        </div>
        </div>
      </div>

      {/* Bottom Live Equivalence Callout Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-1.5"
        style={{
          backgroundColor:
            guideVisible && alignedFractions.length > 0 ? tokens.answerBg : tokens.panelAltBg,
          border: `2px solid ${
            guideVisible && alignedFractions.length > 0 ? tokens.answerBorder : tokens.borderStrong
          }`,
          color: guideVisible && alignedFractions.length > 0 ? tokens.answerInk : tokens.ink,
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="text-xs font-bold uppercase tracking-wider"
            style={{
              color:
                guideVisible && alignedFractions.length > 0 ? tokens.answerInk : tokens.inkMuted,
            }}
          >
            Aligned Equivalents
          </span>
          <span
            className="text-base sm:text-lg font-extrabold tabular-nums"
            data-testid="equivalence-readout"
          >
            {!guideVisible
              ? 'Guide hidden — click Show Guide to compare'
              : alignedFractions.length > 0
                ? alignedFractions.join(' = ')
                : 'Move guide to align equivalent fractions'}
          </span>
        </div>
        <span
          className="text-xs font-semibold tabular-nums"
          style={{
            color:
              guideVisible && alignedFractions.length > 0 ? tokens.answerInk : tokens.inkMuted,
          }}
        >
          Guide: {formattedPct}
        </span>
      </div>
    </div>
  );
}
