import { useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

type QuadrantId = 'row0-col0' | 'row0-col1' | 'row1-col0' | 'row1-col1';

type ShapeKind =
  | 'square'
  | 'rectangle'
  | 'right-trapezium'
  | 'right-kite'
  | 'parallelogram'
  | 'rhombus'
  | 'isosceles-trapezium'
  | 'kite'
  | 'dart';

interface CarrollItem {
  id: string;
  label: string;
  correctQuadrant: QuadrantId;
  shape?: ShapeKind;
}

interface CarrollPreset {
  id: string;
  buttonLabel: string;
  colLabels: readonly [string, string];
  rowLabels: readonly [string, string];
  items: readonly CarrollItem[];
}

const CARROLL_PRESETS: readonly CarrollPreset[] = [
  {
    id: 'even-mult5',
    buttonLabel: 'Even × Mult of 5',
    colLabels: ['Even', 'Not Even'],
    rowLabels: ['Multiple of 5', 'Not Multiple of 5'],
    items: [
      { id: 'n-15', label: '15', correctQuadrant: 'row0-col1' },
      { id: 'n-12', label: '12', correctQuadrant: 'row1-col0' },
      { id: 'n-10', label: '10', correctQuadrant: 'row0-col0' },
      { id: 'n-27', label: '27', correctQuadrant: 'row1-col1' },
      { id: 'n-24', label: '24', correctQuadrant: 'row1-col0' },
      { id: 'n-25', label: '25', correctQuadrant: 'row0-col1' },
      { id: 'n-30', label: '30', correctQuadrant: 'row0-col0' },
      { id: 'n-13', label: '13', correctQuadrant: 'row1-col1' },
    ],
  },
  {
    id: 'prime-gt15',
    buttonLabel: 'Prime × > 15',
    colLabels: ['Prime', 'Not Prime'],
    rowLabels: ['Greater than 15', '15 or less'],
    items: [
      { id: 'p-18', label: '18', correctQuadrant: 'row0-col1' },
      { id: 'p-7', label: '7', correctQuadrant: 'row1-col0' },
      { id: 'p-23', label: '23', correctQuadrant: 'row0-col0' },
      { id: 'p-15', label: '15', correctQuadrant: 'row1-col1' },
      { id: 'p-17', label: '17', correctQuadrant: 'row0-col0' },
      { id: 'p-9', label: '9', correctQuadrant: 'row1-col1' },
      { id: 'p-25', label: '25', correctQuadrant: 'row0-col1' },
      { id: 'p-13', label: '13', correctQuadrant: 'row1-col0' },
    ],
  },
  {
    id: 'square-even',
    buttonLabel: 'Square × Even',
    colLabels: ['Square Number', 'Not Square'],
    rowLabels: ['Even', 'Odd'],
    items: [
      { id: 's-9', label: '9', correctQuadrant: 'row1-col0' },
      { id: 's-10', label: '10', correctQuadrant: 'row0-col1' },
      { id: 's-16', label: '16', correctQuadrant: 'row0-col0' },
      { id: 's-21', label: '21', correctQuadrant: 'row1-col1' },
      { id: 's-4', label: '4', correctQuadrant: 'row0-col0' },
      { id: 's-25', label: '25', correctQuadrant: 'row1-col0' },
      { id: 's-20', label: '20', correctQuadrant: 'row0-col1' },
      { id: 's-15', label: '15', correctQuadrant: 'row1-col1' },
    ],
  },
  {
    id: 'quadrilaterals',
    buttonLabel: '2D Quadrilaterals',
    colLabels: ['Has Right Angles', 'No Right Angles'],
    rowLabels: ['Has Parallel Sides', 'No Parallel Sides'],
    items: [
      {
        id: 'q-parallelogram',
        label: 'Parallelogram',
        correctQuadrant: 'row0-col1',
        shape: 'parallelogram',
      },
      {
        id: 'q-square',
        label: 'Square',
        correctQuadrant: 'row0-col0',
        shape: 'square',
      },
      {
        id: 'q-kite',
        label: 'Kite',
        correctQuadrant: 'row1-col1',
        shape: 'kite',
      },
      {
        id: 'q-right-kite',
        label: 'Right-Angled Kite',
        correctQuadrant: 'row1-col0',
        shape: 'right-kite',
      },
      {
        id: 'q-rhombus',
        label: 'Rhombus',
        correctQuadrant: 'row0-col1',
        shape: 'rhombus',
      },
      {
        id: 'q-rectangle',
        label: 'Rectangle',
        correctQuadrant: 'row0-col0',
        shape: 'rectangle',
      },
      {
        id: 'q-dart',
        label: 'Arrowhead Dart',
        correctQuadrant: 'row1-col1',
        shape: 'dart',
      },
      {
        id: 'q-right-trapezium',
        label: 'Right Trapezium',
        correctQuadrant: 'row0-col0',
        shape: 'right-trapezium',
      },
      {
        id: 'q-iso-trapezium',
        label: 'Isosceles Trapezium',
        correctQuadrant: 'row0-col1',
        shape: 'isosceles-trapezium',
      },
    ],
  },
];

function ShapeThumbnail({
  shape,
  stroke,
  fill,
}: {
  shape: ShapeKind;
  stroke: string;
  fill: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-7 w-7 shrink-0"
      aria-hidden="true"
    >
      {shape === 'square' && (
        <>
          <rect
            x={10}
            y={10}
            width={28}
            height={28}
            fill={fill}
            stroke={stroke}
            strokeWidth={2.5}
          />
          <polyline
            points="10,32 16,32 16,38"
            fill="none"
            stroke={stroke}
            strokeWidth={1.75}
          />
        </>
      )}
      {shape === 'rectangle' && (
        <>
          <rect
            x={6}
            y={14}
            width={36}
            height={20}
            fill={fill}
            stroke={stroke}
            strokeWidth={2.5}
          />
          <polyline
            points="6,28 12,28 12,34"
            fill="none"
            stroke={stroke}
            strokeWidth={1.75}
          />
        </>
      )}
      {shape === 'right-trapezium' && (
        <>
          <polygon
            points="9,11 29,11 39,37 9,37"
            fill={fill}
            stroke={stroke}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <polyline
            points="9,31 15,31 15,37"
            fill="none"
            stroke={stroke}
            strokeWidth={1.75}
          />
        </>
      )}
      {shape === 'right-kite' && (
        <>
          {/* Exact 90° angles at (38.4, 11.2) and (9.6, 11.2) */}
          <polygon
            points="24,4 38.4,11.2 24,40 9.6,11.2"
            fill={fill}
            stroke={stroke}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <polyline
            points="33.5,8.8 31.1,13.6 35.9,16.0"
            fill="none"
            stroke={stroke}
            strokeWidth={1.75}
          />
        </>
      )}
      {shape === 'parallelogram' && (
        <polygon
          points="14,13 42,13 34,35 6,35"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {shape === 'rhombus' && (
        <polygon
          points="24,6 40,24 24,42 8,24"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {shape === 'isosceles-trapezium' && (
        <polygon
          points="14,13 34,13 42,35 6,35"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {shape === 'kite' && (
        <polygon
          points="24,5 38,18 24,43 10,18"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {shape === 'dart' && (
        <polygon
          points="24,5 40,41 24,28 8,41"
          fill={fill}
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

const QUADRANTS: readonly { id: QuadrantId; row: 0 | 1; col: 0 | 1 }[] = [
  { id: 'row0-col0', row: 0, col: 0 },
  { id: 'row0-col1', row: 0, col: 1 },
  { id: 'row1-col0', row: 1, col: 0 },
  { id: 'row1-col1', row: 1, col: 1 },
];

export function CarrollDiagramLab({ theme }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [presetIndex, setPresetIndex] = useState<number>(0);
  const [placements, setPlacements] = useState<Partial<Record<string, QuadrantId>>>({});
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isChecked, setIsChecked] = useState<boolean>(false);

  const preset = CARROLL_PRESETS[presetIndex];

  const handleSelectPreset = (idx: number) => {
    setPresetIndex(idx);
    setPlacements({});
    setSelectedItemId(null);
    setIsChecked(false);
  };

  const handleChipSelect = (itemId: string) => {
    setSelectedItemId((prev) => (prev === itemId ? null : itemId));
  };

  const handlePlaceInQuadrant = (quadrant: QuadrantId) => {
    if (!selectedItemId) return;
    setPlacements((prev) => ({
      ...prev,
      [selectedItemId]: quadrant,
    }));
    setSelectedItemId(null);
    setIsChecked(false);
  };

  const handleReturnToTray = (itemId: string) => {
    setPlacements((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setIsChecked(false);
  };

  const handleCheckAnswers = () => {
    setSelectedItemId(null);
    setIsChecked(true);
  };

  const handleRevealSolution = () => {
    const solved: Partial<Record<string, QuadrantId>> = {};
    for (const item of preset.items) {
      solved[item.id] = item.correctQuadrant;
    }
    setPlacements(solved);
    setSelectedItemId(null);
    setIsChecked(true);
  };

  const handleReset = () => {
    setPlacements({});
    setSelectedItemId(null);
    setIsChecked(false);
  };

  const unsortedItems = preset.items.filter((item) => !placements[item.id]);
  const totalCount = preset.items.length;
  const placedCount = totalCount - unsortedItems.length;
  const correctCount = preset.items.filter(
    (item) => placements[item.id] === item.correctQuadrant,
  ).length;

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
    >
      {/* Top Bar: Presets + Actions */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Carroll diagram presets"
        >
          {CARROLL_PRESETS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(idx)}
              className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
              style={getLabButtonStyle(theme, idx === presetIndex ? 'primary' : 'secondary')}
              aria-pressed={idx === presetIndex}
            >
              {p.buttonLabel}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isChecked && (
            <div
              data-testid="carroll-score"
              className="rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold tabular-nums"
              style={{
                backgroundColor:
                  correctCount === totalCount ? tokens.positiveBg : tokens.highlightBg,
                border: `1.5px solid ${
                  correctCount === totalCount ? tokens.positiveBorder : tokens.highlightBorder
                }`,
                color:
                  correctCount === totalCount ? tokens.positiveInk : tokens.highlightInk,
              }}
            >
              {correctCount} / {totalCount} correct
            </div>
          )}

          <button
            type="button"
            onClick={handleCheckAnswers}
            disabled={placedCount === 0}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-opacity disabled:opacity-45"
            style={getLabButtonStyle(theme, 'answer')}
          >
            Check Answers
          </button>
          <button
            type="button"
            onClick={handleRevealSolution}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, 'active')}
          >
            Reveal Solution
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={placedCount === 0 && !isChecked && !selectedItemId}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-opacity disabled:opacity-45"
            style={getLabButtonStyle(theme, 'danger')}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Unsorted Chip Tray */}
      <div
        data-testid="carroll-tray"
        className="rounded-xl px-2.5 py-2 flex flex-col gap-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: tokens.inkMuted }}
          >
            Unsorted Chips ({unsortedItems.length} left)
          </span>
          <span className="text-xs font-medium" style={{ color: tokens.inkMuted }}>
            {selectedItemId
              ? 'Now click a quadrant below to place the selected chip.'
              : 'Click a chip to select it, then click a quadrant. Click a placed chip to return it.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-h-[34px]">
          {unsortedItems.length === 0 ? (
            <span className="text-xs sm:text-sm font-medium" style={{ color: tokens.inkMuted }}>
              All chips placed! Click Check Answers to verify.
            </span>
          ) : (
            unsortedItems.map((item) => {
              const isSelected = selectedItemId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`carroll-chip-${item.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleChipSelect(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold tabular-nums transition-all"
                  style={{
                    backgroundColor: isSelected ? tokens.highlightBg : tokens.cardBg,
                    border: `${isSelected ? '2.5px' : '1.5px'} solid ${
                      isSelected ? tokens.highlightBorder : tokens.borderStrong
                    }`,
                    color: isSelected ? tokens.highlightInk : tokens.ink,
                    boxShadow: isSelected ? `0 0 0 2px ${tokens.highlightBorder}` : 'none',
                    cursor: 'pointer',
                  }}
                >
                  {item.shape && (
                    <ShapeThumbnail
                      shape={item.shape}
                      stroke={isSelected ? tokens.highlightInk : tokens.accent}
                      fill={isSelected ? tokens.accentSoft : tokens.svgSubtleFill}
                    />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 2x2 Carroll Diagram Grid */}
      <div className="flex-1 min-h-0 overflow-x-auto pb-1">
        <div
          className="h-full min-w-[440px] grid gap-2"
          style={{
            gridTemplateColumns: 'minmax(108px, 160px) 1fr 1fr',
            gridTemplateRows: 'auto minmax(110px, 1fr) minmax(110px, 1fr)',
          }}
        >
          {/* Top-left corner cell */}
          <div
            className="rounded-xl px-3 py-2 flex items-center justify-center text-center text-xs font-bold uppercase tracking-wider"
            style={{
              backgroundColor: tokens.panelAltBg,
              border: `1.5px solid ${tokens.border}`,
              color: tokens.inkMuted,
            }}
          >
            Carroll Board
          </div>

          {/* Column Headers */}
          {preset.colLabels.map((colLabel, colIdx) => (
            <div
              key={`col-${colIdx}`}
              className="rounded-xl px-3 py-2 flex items-center justify-center text-center text-base font-bold"
              style={{
                backgroundColor: tokens.panelAltBg,
                border: `1.5px solid ${tokens.borderStrong}`,
                color: tokens.ink,
              }}
            >
              {colLabel}
            </div>
          ))}

          {/* Row 0 & Row 1 */}
          {[0, 1].map((rowIdx) => (
            <div key={`row-group-${rowIdx}`} className="contents">
              {/* Row Header */}
              <div
                className="rounded-xl px-3 py-2 flex items-center justify-center text-center text-base font-bold"
                style={{
                  backgroundColor: tokens.panelAltBg,
                  border: `1.5px solid ${tokens.borderStrong}`,
                  color: tokens.ink,
                }}
              >
                {preset.rowLabels[rowIdx]}
              </div>

              {/* Two Quadrants in this Row */}
              {QUADRANTS.filter((q) => q.row === rowIdx).map((quadrant) => {
                const cellItems = preset.items.filter(
                  (item) => placements[item.id] === quadrant.id,
                );
                const cellAriaLabel = `${preset.rowLabels[quadrant.row]} and ${preset.colLabels[quadrant.col]}`;

                return (
                  <div
                    key={quadrant.id}
                    data-testid={`carroll-cell-${quadrant.id}`}
                    role="group"
                    aria-label={`Quadrant: ${cellAriaLabel}`}
                    onClick={() => handlePlaceInQuadrant(quadrant.id)}
                    className="min-h-[110px] rounded-xl p-2 flex flex-wrap content-start items-start gap-1.5 transition-colors"
                    style={{
                      backgroundColor: selectedItemId ? tokens.accentSoft : tokens.cardBg,
                      border: `2px ${selectedItemId ? 'dashed' : 'solid'} ${
                        selectedItemId ? tokens.accent : tokens.borderStrong
                      }`,
                      cursor: selectedItemId ? 'pointer' : 'default',
                    }}
                  >
                    {selectedItemId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlaceInQuadrant(quadrant.id);
                        }}
                        aria-label={`Place selected chip in ${cellAriaLabel}`}
                        className="w-full rounded-lg border border-dashed px-2 py-1 text-center text-xs font-bold transition-opacity hover:opacity-90"
                        style={{
                          borderColor: tokens.accent,
                          backgroundColor: tokens.cardBg,
                          color: tokens.accent,
                        }}
                      >
                        Click here to place
                      </button>
                    )}

                    {cellItems.length === 0 ? (
                      !selectedItemId && (
                        <div
                          className="w-full h-full flex items-center justify-center text-xs font-medium text-center"
                          style={{ color: tokens.inkMuted }}
                        >
                          Empty
                        </div>
                      )
                    ) : (
                      cellItems.map((item) => {
                        const isCorrect = item.correctQuadrant === quadrant.id;
                        const chipBg = isChecked
                          ? isCorrect
                            ? tokens.positiveBg
                            : tokens.negativeBg
                          : tokens.panelBg;
                        const chipBorder = isChecked
                          ? isCorrect
                            ? tokens.positiveBorder
                            : tokens.negativeBorder
                          : tokens.borderStrong;
                        const chipInk = isChecked
                          ? isCorrect
                            ? tokens.positiveInk
                            : tokens.negativeInk
                          : tokens.ink;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`carroll-placed-${item.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReturnToTray(item.id);
                            }}
                            title="Click to return to tray"
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold tabular-nums transition-colors"
                            style={{
                              backgroundColor: chipBg,
                              border: `1.5px solid ${chipBorder}`,
                              color: chipInk,
                              cursor: 'pointer',
                            }}
                          >
                            {item.shape && (
                              <ShapeThumbnail
                                shape={item.shape}
                                stroke={chipInk}
                                fill={tokens.svgSubtleFill}
                              />
                            )}
                            <span>{item.label}</span>
                            {isChecked && (
                              <span
                                aria-label={isCorrect ? 'Correct' : 'Needs moving'}
                                className="ml-0.5 text-base leading-none"
                              >
                                {isCorrect ? '✓' : '✗'}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
