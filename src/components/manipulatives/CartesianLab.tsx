import { useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

interface GridPoint {
  x: number;
  y: number;
}

type GridSize = 8 | 10;
type PresetId = 'rectangle' | 'right-triangle' | 'fourth-vertex' | null;

const FOURTH_VERTEX_TARGET: GridPoint = { x: 2, y: 6 };

function getPointLabel(index: number): string {
  if (index < 26) {
    return String.fromCharCode(65 + index);
  }
  return `P${index + 1}`;
}

function samePoint(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

export function CartesianLab({ theme }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [gridMax, setGridMax] = useState<GridSize>(8);
  const [points, setPoints] = useState<GridPoint[]>([]);
  const [history, setHistory] = useState<GridPoint[][]>([]);
  const [connectShape, setConnectShape] = useState<boolean>(false);
  const [showCoordinates, setShowCoordinates] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<PresetId>(null);
  const [hovered, setHovered] = useState<GridPoint | null>(null);

  const commitPoints = (next: GridPoint[], nextPreset: PresetId = activePreset) => {
    setHistory((prev) => [...prev, points]);
    setPoints(next);
    setActivePreset(nextPreset);
  };

  const handleTogglePoint = (x: number, y: number) => {
    const existingIndex = points.findIndex((pt) => pt.x === x && pt.y === y);
    if (existingIndex >= 0) {
      const next = points.filter((_, idx) => idx !== existingIndex);
      commitPoints(next);
      return;
    }
    commitPoints([...points, { x, y }]);
  };

  const handleGridSizeChange = (nextSize: GridSize) => {
    if (nextSize === gridMax) return;
    setGridMax(nextSize);
    const filtered = points.filter((pt) => pt.x <= nextSize && pt.y <= nextSize);
    if (filtered.length !== points.length) {
      commitPoints(filtered);
    }
  };

  const handlePreset = (preset: Exclude<PresetId, null>) => {
    if (preset === 'rectangle') {
      commitPoints(
        [
          { x: 1, y: 2 },
          { x: 6, y: 2 },
          { x: 6, y: 5 },
          { x: 1, y: 5 },
        ],
        'rectangle',
      );
      setConnectShape(true);
      return;
    }

    if (preset === 'right-triangle') {
      commitPoints(
        [
          { x: 1, y: 1 },
          { x: 6, y: 1 },
          { x: 1, y: 5 },
        ],
        'right-triangle',
      );
      setConnectShape(true);
      return;
    }

    commitPoints(
      [
        { x: 2, y: 2 },
        { x: 6, y: 2 },
        { x: 6, y: 6 },
      ],
      'fourth-vertex',
    );
    setConnectShape(true);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setPoints(previous);
  };

  const handleClear = () => {
    if (points.length === 0 && activePreset === null) return;
    commitPoints([], null);
  };

  const fourthVertexSolved =
    activePreset === 'fourth-vertex' &&
    points.some((pt) => samePoint(pt, FOURTH_VERTEX_TARGET));

  // Square SVG geometry
  const viewSize = 460;
  const padLeft = 48;
  const padRight = 32;
  const padTop = 32;
  const plotSpan = viewSize - padLeft - padRight; // 380
  const step = plotSpan / gridMax;

  const toSvgX = (x: number) => padLeft + x * step;
  const toSvgY = (y: number) => padTop + (gridMax - y) * step;

  const ticks = Array.from({ length: gridMax + 1 }, (_, i) => i);
  const polygonPointsAttr = points.map((pt) => `${toSvgX(pt.x)},${toSvgY(pt.y)}`).join(' ');
  const hitRadius = Math.max(12, Math.min(18, step * 0.44));

  return (
    <div
      className="h-full w-full flex flex-col gap-3 select-none"
      style={{ color: tokens.ink }}
    >
      {/* Top Control Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 rounded-lg p-1"
            style={{
              backgroundColor: tokens.panelAltBg,
              border: `1px solid ${tokens.border}`,
            }}
            role="group"
            aria-label="Grid size"
          >
            <button
              type="button"
              onClick={() => handleGridSizeChange(8)}
              className="rounded-md px-3 py-1.5 text-sm tabular-nums transition-colors"
              style={getLabButtonStyle(theme, gridMax === 8 ? 'primary' : 'secondary')}
              aria-pressed={gridMax === 8}
            >
              0..8
            </button>
            <button
              type="button"
              onClick={() => handleGridSizeChange(10)}
              className="rounded-md px-3 py-1.5 text-sm tabular-nums transition-colors"
              style={getLabButtonStyle(theme, gridMax === 10 ? 'primary' : 'secondary')}
              aria-pressed={gridMax === 10}
            >
              0..10
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConnectShape((prev) => !prev)}
            className="rounded-lg px-3.5 py-2 text-sm transition-colors"
            style={getLabButtonStyle(theme, connectShape ? 'active' : 'secondary')}
            aria-pressed={connectShape}
          >
            Connect Shape
          </button>

          <button
            type="button"
            onClick={() => setShowCoordinates((prev) => !prev)}
            className="rounded-lg px-3.5 py-2 text-sm transition-colors"
            style={getLabButtonStyle(theme, showCoordinates ? 'active' : 'secondary')}
            aria-pressed={showCoordinates}
          >
            {showCoordinates ? 'Hide Coordinates' : 'Show Coordinates'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="rounded-lg px-3.5 py-2 text-sm transition-opacity disabled:opacity-45"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={points.length === 0 && activePreset === null}
            className="rounded-lg px-3.5 py-2 text-sm transition-opacity disabled:opacity-45"
            style={getLabButtonStyle(theme, 'danger')}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3">
        {/* Coordinate Plane Canvas */}
        <div
          className="flex-1 min-h-0 rounded-xl p-2 flex items-center justify-center"
          style={{
            backgroundColor: tokens.svgBg,
            border: `1.5px solid ${tokens.border}`,
          }}
        >
          <svg
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            className="h-full w-full max-h-full max-w-full"
            role="img"
            aria-label={`First-quadrant coordinate plane from 0 to ${gridMax}`}
          >
            {/* Background */}
            <rect
              x={padLeft}
              y={padTop}
              width={plotSpan}
              height={plotSpan}
              fill={tokens.svgBg}
            />

            {/* Gridlines */}
            {ticks.map((val) => {
              const xPos = toSvgX(val);
              const yPos = toSvgY(val);
              return (
                <g key={`grid-${val}`}>
                  {val > 0 && (
                    <line
                      x1={xPos}
                      y1={padTop}
                      x2={xPos}
                      y2={padTop + plotSpan}
                      stroke={tokens.svgGridLine}
                      strokeWidth={1.25}
                    />
                  )}
                  {val > 0 && (
                    <line
                      x1={padLeft}
                      y1={yPos}
                      x2={padLeft + plotSpan}
                      y2={yPos}
                      stroke={tokens.svgGridLine}
                      strokeWidth={1.25}
                    />
                  )}
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={padLeft}
              y1={padTop + plotSpan}
              x2={padLeft + plotSpan + 14}
              y2={padTop + plotSpan}
              stroke={tokens.svgAxisLine}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <polygon
              points={`${padLeft + plotSpan + 18},${padTop + plotSpan} ${padLeft + plotSpan + 9},${padTop + plotSpan - 5} ${padLeft + plotSpan + 9},${padTop + plotSpan + 5}`}
              fill={tokens.svgAxisLine}
            />
            <text
              x={padLeft + plotSpan + 21}
              y={padTop + plotSpan + 5}
              fill={tokens.svgLabel}
              fontSize={16}
              fontWeight={700}
              fontStyle="italic"
            >
              x
            </text>

            <line
              x1={padLeft}
              y1={padTop + plotSpan}
              x2={padLeft}
              y2={padTop - 14}
              stroke={tokens.svgAxisLine}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <polygon
              points={`${padLeft},${padTop - 18} ${padLeft - 5},${padTop - 9} ${padLeft + 5},${padTop - 9}`}
              fill={tokens.svgAxisLine}
            />
            <text
              x={padLeft - 4}
              y={padTop - 21}
              fill={tokens.svgLabel}
              fontSize={16}
              fontWeight={700}
              fontStyle="italic"
              textAnchor="middle"
            >
              y
            </text>

            {/* Axis Tick Labels */}
            <text
              x={padLeft - 12}
              y={padTop + plotSpan + 18}
              fill={tokens.svgLabel}
              fontSize={13}
              fontWeight={700}
              textAnchor="middle"
              className="tabular-nums"
            >
              0
            </text>
            {ticks
              .filter((v) => v > 0)
              .map((val) => (
                <g key={`ticks-${val}`}>
                  <text
                    x={toSvgX(val)}
                    y={padTop + plotSpan + 22}
                    fill={tokens.svgLabel}
                    fontSize={13}
                    fontWeight={600}
                    textAnchor="middle"
                    className="tabular-nums"
                  >
                    {val}
                  </text>
                  <text
                    x={padLeft - 14}
                    y={toSvgY(val) + 5}
                    fill={tokens.svgLabel}
                    fontSize={13}
                    fontWeight={600}
                    textAnchor="end"
                    className="tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              ))}

            {/* Connected Shape Overlay */}
            {connectShape && points.length >= 3 && (
              <polygon
                data-testid="cartesian-polygon"
                points={polygonPointsAttr}
                fill={tokens.accent}
                fillOpacity={tokens.isDark ? 0.24 : 0.16}
                stroke={tokens.accent}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            )}
            {connectShape && points.length === 2 && (
              <line
                data-testid="cartesian-edge"
                x1={toSvgX(points[0].x)}
                y1={toSvgY(points[0].y)}
                x2={toSvgX(points[1].x)}
                y2={toSvgY(points[1].y)}
                stroke={tokens.accent}
                strokeWidth={3}
                strokeLinecap="round"
              />
            )}

            {/* Hover Preview */}
            {hovered && (
              <circle
                cx={toSvgX(hovered.x)}
                cy={toSvgY(hovered.y)}
                r={9}
                fill={tokens.accentSoft}
                fillOpacity={0.75}
                stroke={tokens.accent}
                strokeWidth={2}
                strokeDasharray="3 2"
                pointerEvents="none"
              />
            )}

            {/* Interactive Grid Intersection Targets */}
            {ticks.map((x) =>
              ticks.map((y) => {
                const cx = toSvgX(x);
                const cy = toSvgY(y);
                return (
                  <circle
                    key={`pt-${x}-${y}`}
                    data-testid={`grid-pt-${x}-${y}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Grid point (${x}, ${y})`}
                    cx={cx}
                    cy={cy}
                    r={hitRadius}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHovered({ x, y })}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => handleTogglePoint(x, y)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleTogglePoint(x, y);
                      }
                    }}
                  />
                );
              }),
            )}

            {/* Plotted Points & Labels */}
            {points.map((pt, index) => {
              const cx = toSvgX(pt.x);
              const cy = toSvgY(pt.y);
              const label = getPointLabel(index);
              const textLabel = showCoordinates ? `${label} (${pt.x}, ${pt.y})` : label;
              const anchorEnd = pt.x >= gridMax - 1;
              const shiftDown = pt.y >= gridMax;
              const labelX = anchorEnd ? cx - 12 : cx + 12;
              const labelY = shiftDown ? cy + 20 : cy - 11;

              return (
                <g key={`plotted-${pt.x}-${pt.y}`} pointerEvents="none">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={8}
                    fill={tokens.accent}
                    stroke={tokens.svgBg}
                    strokeWidth={2.5}
                  />
                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor={anchorEnd ? 'end' : 'start'}
                    fill={tokens.svgLabel}
                    fontSize={13}
                    fontWeight={700}
                    className="tabular-nums"
                  >
                    {textLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Classroom Panel */}
        <div className="w-full md:w-72 shrink-0 flex flex-col gap-3 min-h-0">
          {/* Quick Presets */}
          <div
            className="rounded-xl p-3 flex flex-col gap-2"
            style={{
              backgroundColor: tokens.panelBg,
              border: `1.5px solid ${tokens.border}`,
            }}
          >
            <div
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: tokens.inkMuted }}
            >
              Classroom Presets
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handlePreset('rectangle')}
                className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                style={getLabButtonStyle(
                  theme,
                  activePreset === 'rectangle' ? 'active' : 'secondary',
                )}
              >
                Rectangle
              </button>
              <button
                type="button"
                onClick={() => handlePreset('right-triangle')}
                className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                style={getLabButtonStyle(
                  theme,
                  activePreset === 'right-triangle' ? 'active' : 'secondary',
                )}
              >
                Right Triangle
              </button>
              <button
                type="button"
                onClick={() => handlePreset('fourth-vertex')}
                className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                style={getLabButtonStyle(
                  theme,
                  activePreset === 'fourth-vertex' ? 'active' : 'secondary',
                )}
              >
                Find 4th Vertex
              </button>
            </div>

            {activePreset === 'fourth-vertex' && (
              <div
                data-testid="fourth-vertex-hint"
                className="rounded-lg px-3 py-2 text-xs font-semibold leading-snug"
                style={{
                  backgroundColor: fourthVertexSolved ? tokens.positiveBg : tokens.highlightBg,
                  border: `1.5px solid ${
                    fourthVertexSolved ? tokens.positiveBorder : tokens.highlightBorder
                  }`,
                  color: fourthVertexSolved ? tokens.positiveInk : tokens.highlightInk,
                }}
              >
                {fourthVertexSolved
                  ? '4th vertex plotted! The square is complete.'
                  : 'Challenge: Plot the missing 4th vertex on the grid to complete the square.'}
              </div>
            )}
          </div>

          {/* Plotted Points List */}
          <div
            className="flex-1 min-h-0 rounded-xl p-3 flex flex-col gap-2"
            style={{
              backgroundColor: tokens.panelBg,
              border: `1.5px solid ${tokens.border}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: tokens.inkMuted }}
              >
                Plotted Points
              </span>
              <span
                className="rounded-full px-2 py-0.5 text-xs font-bold tabular-nums"
                style={{
                  backgroundColor: tokens.panelAltBg,
                  color: tokens.ink,
                }}
              >
                {points.length}
              </span>
            </div>

            {points.length === 0 ? (
              <div
                className="flex-1 flex items-center justify-center rounded-lg p-3 text-center text-sm"
                style={{
                  backgroundColor: tokens.cardBg,
                  border: `1px dashed ${tokens.borderStrong}`,
                  color: tokens.inkMuted,
                }}
              >
                Click any grid intersection to plot a point.
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                {points.map((pt, index) => {
                  const label = getPointLabel(index);
                  return (
                    <li
                      key={`list-${pt.x}-${pt.y}`}
                      className="flex items-center justify-between rounded-lg px-3 py-1.5 text-sm font-semibold tabular-nums"
                      style={{
                        backgroundColor: tokens.cardBg,
                        border: `1px solid ${tokens.border}`,
                        color: tokens.ink,
                      }}
                    >
                      <span>
                        <span style={{ color: tokens.accent }}>{label}</span>
                        {' : '}
                        {showCoordinates ? `(${pt.x}, ${pt.y})` : '(?, ?)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTogglePoint(pt.x, pt.y)}
                        aria-label={`Remove point ${label}`}
                        className="rounded px-1.5 py-0.5 text-xs font-bold"
                        style={{
                          color: tokens.inkMuted,
                          backgroundColor: tokens.panelAltBg,
                          cursor: 'pointer',
                        }}
                      >
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
