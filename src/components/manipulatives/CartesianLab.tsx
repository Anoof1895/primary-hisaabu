import { useEffect, useId, useRef, useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

interface GridPoint {
  x: number;
  y: number;
}

type PlaneMode = 'q1' | '4q';
type GridSize = 8 | 10;
type Q1PresetId = 'rectangle' | 'right-triangle' | 'fourth-vertex';
type Q4PresetId = '4q-rectangle' | '4q-reflection-y' | '4q-diamond';
type PresetId = Q1PresetId | Q4PresetId | null;

const FOURTH_VERTEX_TARGET: GridPoint = { x: 2, y: 6 };
const FOUR_QUADRANT_LIMIT = 5;
const FOUR_QUADRANT_TICKS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const;

function isFourQuadrantOutcome(outcomeCode?: string): boolean {
  return outcomeCode?.trim().toUpperCase() === 'NAA606';
}

function getPointLabel(index: number): string {
  if (index < 26) {
    return String.fromCharCode(65 + index);
  }
  return `P${index + 1}`;
}

function samePoint(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function getQuadrantTag(pt: GridPoint): string {
  if (pt.x === 0 && pt.y === 0) return 'Origin';
  if (pt.x === 0) return 'y-axis';
  if (pt.y === 0) return 'x-axis';
  if (pt.x > 0 && pt.y > 0) return 'Q I';
  if (pt.x < 0 && pt.y > 0) return 'Q II';
  if (pt.x < 0 && pt.y < 0) return 'Q III';
  return 'Q IV';
}

export function CartesianLab({ theme, outcomeCode }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gridClipId = `cartesian-lab-clip-${safeId}`;

  const [planeMode, setPlaneMode] = useState<PlaneMode>(() =>
    isFourQuadrantOutcome(outcomeCode) ? '4q' : 'q1',
  );
  const [gridMax, setGridMax] = useState<GridSize>(8);
  const [points, setPoints] = useState<GridPoint[]>([]);
  const [history, setHistory] = useState<GridPoint[][]>([]);
  const [connectShape, setConnectShape] = useState<boolean>(false);
  const [showCoordinates, setShowCoordinates] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<PresetId>(null);
  const [hovered, setHovered] = useState<GridPoint | null>(null);
  const [focusedGridPt, setFocusedGridPt] = useState<GridPoint>({ x: 0, y: 0 });
  const gridPointRefs = useRef<Map<string, SVGCircleElement>>(new Map());

  const prevOutcomeRef = useRef<string | undefined>(outcomeCode);
  useEffect(() => {
    if (prevOutcomeRef.current === outcomeCode) return;
    prevOutcomeRef.current = outcomeCode;
    const nextMode: PlaneMode = isFourQuadrantOutcome(outcomeCode) ? '4q' : 'q1';
    setPlaneMode(nextMode);
    setPoints([]);
    setHistory([]);
    setActivePreset(null);
    setHovered(null);
  }, [outcomeCode]);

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

  const handleModeChange = (nextMode: PlaneMode) => {
    if (nextMode === planeMode) return;
    setPlaneMode(nextMode);
    setHovered(null);
    setActivePreset(null);

    const filtered =
      nextMode === '4q'
        ? points.filter(
            (pt) =>
              pt.x >= -FOUR_QUADRANT_LIMIT &&
              pt.x <= FOUR_QUADRANT_LIMIT &&
              pt.y >= -FOUR_QUADRANT_LIMIT &&
              pt.y <= FOUR_QUADRANT_LIMIT,
          )
        : points.filter(
            (pt) => pt.x >= 0 && pt.x <= gridMax && pt.y >= 0 && pt.y <= gridMax,
          );

    if (filtered.length !== points.length) {
      setHistory((prev) => [...prev, points]);
      setPoints(filtered);
    }
  };

  const handleGridSizeChange = (nextSize: GridSize) => {
    if (nextSize === gridMax) return;
    setGridMax(nextSize);
    const filtered = points.filter(
      (pt) => pt.x >= 0 && pt.x <= nextSize && pt.y >= 0 && pt.y <= nextSize,
    );
    if (filtered.length !== points.length) {
      commitPoints(filtered);
    }
  };

  const handleQ1Preset = (preset: Q1PresetId) => {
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

  const handleQ4Preset = (preset: Q4PresetId) => {
    if (preset === '4q-rectangle') {
      commitPoints(
        [
          { x: -3, y: 2 },
          { x: 3, y: 2 },
          { x: 3, y: -2 },
          { x: -3, y: -2 },
        ],
        '4q-rectangle',
      );
      setConnectShape(true);
      return;
    }

    if (preset === '4q-reflection-y') {
      commitPoints(
        [
          { x: -3, y: 1 },
          { x: -1, y: 4 },
          { x: 1, y: 4 },
          { x: 3, y: 1 },
        ],
        '4q-reflection-y',
      );
      setConnectShape(true);
      return;
    }

    commitPoints(
      [
        { x: 0, y: 4 },
        { x: 4, y: 0 },
        { x: 0, y: -4 },
        { x: -4, y: 0 },
      ],
      '4q-diamond',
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
    planeMode === 'q1' &&
    activePreset === 'fourth-vertex' &&
    points.some((pt) => samePoint(pt, FOURTH_VERTEX_TARGET));

  // Square SVG geometry (generous top/side margins so axis labels stay strictly inside viewBox)
  const viewSize = 460;
  const is4Q = planeMode === '4q';

  const padLeft = is4Q ? 46 : 48;
  const padRight = is4Q ? 46 : 42;
  const padTop = 46;
  const plotSpan = viewSize - padLeft - padRight; // 368 (4Q) or 370 (Q1)
  const step = is4Q ? plotSpan / (FOUR_QUADRANT_LIMIT * 2) : plotSpan / gridMax;

  const originX = is4Q ? padLeft + FOUR_QUADRANT_LIMIT * step : padLeft;
  const originY = is4Q ? padTop + FOUR_QUADRANT_LIMIT * step : padTop + plotSpan;

  const toSvgX = (x: number) => originX + x * step;
  const toSvgY = (y: number) => originY - y * step;

  const ticks: readonly number[] = is4Q
    ? FOUR_QUADRANT_TICKS
    : Array.from({ length: gridMax + 1 }, (_, i) => i);

  const minCoord = is4Q ? -FOUR_QUADRANT_LIMIT : 0;
  const maxCoord = is4Q ? FOUR_QUADRANT_LIMIT : gridMax;
  const activeFocusedPt: GridPoint = {
    x: Math.max(minCoord, Math.min(maxCoord, focusedGridPt.x)),
    y: Math.max(minCoord, Math.min(maxCoord, focusedGridPt.y)),
  };
  const polygonPointsAttr = points
    .map((pt) => `${toSvgX(pt.x)},${toSvgY(pt.y)}`)
    .join(' ');
  const hitRadius = Math.max(12, Math.min(18, step * 0.44));

  return (
    <div
      className="h-full w-full min-w-0 flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
      data-testid="cartesian-lab"
      data-plane-mode={planeMode}
    >
      {/* Top Control Band (flat editorial toolbar, zero nested cards) */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1px solid ${tokens.border}`,
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {/* Quadrant Mode Toggle */}
          <div
            className="inline-flex items-center gap-1 rounded-lg p-0.5"
            style={{
              backgroundColor: tokens.panelAltBg,
              border: `1px solid ${tokens.border}`,
            }}
            role="group"
            aria-label="Coordinate plane mode"
          >
            <button
              type="button"
              onClick={() => handleModeChange('q1')}
              className="rounded-md px-2.5 py-1 text-xs sm:text-sm transition-colors"
              style={getLabButtonStyle(theme, planeMode === 'q1' ? 'primary' : 'secondary')}
              aria-pressed={planeMode === 'q1'}
            >
              First Quadrant (G5)
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('4q')}
              className="rounded-md px-2.5 py-1 text-xs sm:text-sm transition-colors"
              style={getLabButtonStyle(theme, planeMode === '4q' ? 'primary' : 'secondary')}
              aria-pressed={planeMode === '4q'}
            >
              4 Quadrants (G6)
            </button>
          </div>

          {/* Grid Size Toggle (Q1 mode) or Domain Badge (4Q mode) */}
          {planeMode === 'q1' ? (
            <div
              className="inline-flex items-center gap-1 rounded-lg p-0.5"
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
                className="rounded-md px-2.5 py-1 text-xs sm:text-sm tabular-nums transition-colors"
                style={getLabButtonStyle(theme, gridMax === 8 ? 'primary' : 'secondary')}
                aria-pressed={gridMax === 8}
              >
                0..8
              </button>
              <button
                type="button"
                onClick={() => handleGridSizeChange(10)}
                className="rounded-md px-2.5 py-1 text-xs sm:text-sm tabular-nums transition-colors"
                style={getLabButtonStyle(theme, gridMax === 10 ? 'primary' : 'secondary')}
                aria-pressed={gridMax === 10}
              >
                0..10
              </button>
            </div>
          ) : (
            <span
              className="rounded-md px-2.5 py-1 text-xs sm:text-sm font-semibold tabular-nums"
              style={{
                backgroundColor: tokens.panelAltBg,
                border: `1px solid ${tokens.border}`,
                color: tokens.inkMuted,
              }}
            >
              −5..+5
            </span>
          )}

          <button
            type="button"
            onClick={() => setConnectShape((prev) => !prev)}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, connectShape ? 'active' : 'secondary')}
            aria-pressed={connectShape}
          >
            Connect Shape
          </button>

          <button
            type="button"
            onClick={() => setShowCoordinates((prev) => !prev)}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, showCoordinates ? 'active' : 'secondary')}
            aria-pressed={showCoordinates}
          >
            {showCoordinates ? 'Hide Coordinates' : 'Show Coordinates'}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-opacity disabled:opacity-45"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={points.length === 0 && activePreset === null}
            className="rounded-lg px-3 py-1 text-xs sm:text-sm transition-opacity disabled:opacity-45"
            style={getLabButtonStyle(theme, 'danger')}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 min-w-0 flex flex-col md:flex-row gap-3">
        {/* Coordinate Plane Diagram Plate */}
        <div
          className="relative flex-1 min-h-[260px] md:min-h-0 min-w-0 rounded-xl p-2 flex items-center justify-center overflow-hidden"
          style={{
            backgroundColor: tokens.svgBg,
            border: `1.5px solid ${tokens.border}`,
          }}
        >
          <svg
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            preserveAspectRatio="xMidYMid meet"
            className="block aspect-square w-full max-w-[420px] h-auto md:absolute md:inset-2 md:m-auto md:h-[calc(100%-16px)] md:w-[calc(100%-16px)] md:max-h-full md:max-w-full"
            role="img"
            aria-label={
              is4Q
                ? 'Four-quadrant coordinate plane from -5 to 5'
                : `First-quadrant coordinate plane from 0 to ${gridMax}`
            }
          >
            <defs>
              <clipPath id={gridClipId}>
                <rect
                  x={padLeft - 1}
                  y={padTop - 1}
                  width={plotSpan + 2}
                  height={plotSpan + 2}
                />
              </clipPath>
            </defs>

            {/* Plot Background */}
            <rect
              x={padLeft}
              y={padTop}
              width={plotSpan}
              height={plotSpan}
              fill={tokens.svgBg}
            />

            {/* Gridlines */}
            <g clipPath={`url(#${gridClipId})`}>
              {ticks.map((val) => {
                if (val === 0) return null;
                const xPos = toSvgX(val);
                const yPos = toSvgY(val);
                return (
                  <g key={`grid-${val}`}>
                    <line
                      x1={xPos}
                      y1={padTop}
                      x2={xPos}
                      y2={padTop + plotSpan}
                      stroke={tokens.svgGridLine}
                      strokeWidth={1.25}
                    />
                    <line
                      x1={padLeft}
                      y1={yPos}
                      x2={padLeft + plotSpan}
                      y2={yPos}
                      stroke={tokens.svgGridLine}
                      strokeWidth={1.25}
                    />
                  </g>
                );
              })}
            </g>

            {/* Subtle Quadrant Labels in 4-Quadrant Mode */}
            {is4Q && (
              <g data-testid="cartesian-quadrant-labels" pointerEvents="none">
                <text
                  x={padLeft + plotSpan - 8}
                  y={padTop + 17}
                  textAnchor="end"
                  fill={tokens.inkMuted}
                  fillOpacity={0.72}
                  fontSize={12}
                  fontWeight={700}
                >
                  Quadrant I
                </text>
                <text
                  x={padLeft + 8}
                  y={padTop + 17}
                  textAnchor="start"
                  fill={tokens.inkMuted}
                  fillOpacity={0.72}
                  fontSize={12}
                  fontWeight={700}
                >
                  Quadrant II
                </text>
                <text
                  x={padLeft + 8}
                  y={padTop + plotSpan - 8}
                  textAnchor="start"
                  fill={tokens.inkMuted}
                  fillOpacity={0.72}
                  fontSize={12}
                  fontWeight={700}
                >
                  Quadrant III
                </text>
                <text
                  x={padLeft + plotSpan - 8}
                  y={padTop + plotSpan - 8}
                  textAnchor="end"
                  fill={tokens.inkMuted}
                  fillOpacity={0.72}
                  fontSize={12}
                  fontWeight={700}
                >
                  Quadrant IV
                </text>
              </g>
            )}

            {/* Axes */}
            {is4Q ? (
              <g data-testid="cartesian-4q-axes">
                {/* Horizontal x-axis with left & right arrowheads */}
                <line
                  x1={padLeft - 14}
                  y1={originY}
                  x2={padLeft + plotSpan + 14}
                  y2={originY}
                  stroke={tokens.svgAxisLine}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${padLeft + plotSpan + 19},${originY} ${padLeft + plotSpan + 10},${originY - 5} ${padLeft + plotSpan + 10},${originY + 5}`}
                  fill={tokens.svgAxisLine}
                />
                <polygon
                  points={`${padLeft - 19},${originY} ${padLeft - 10},${originY - 5} ${padLeft - 10},${originY + 5}`}
                  fill={tokens.svgAxisLine}
                />
                <text
                  x={padLeft + plotSpan + 24}
                  y={originY + 5}
                  fill={tokens.svgLabel}
                  fontSize={15}
                  fontWeight={700}
                  fontStyle="italic"
                >
                  x
                </text>

                {/* Vertical y-axis with top & bottom arrowheads */}
                <line
                  x1={originX}
                  y1={padTop + plotSpan + 14}
                  x2={originX}
                  y2={padTop - 14}
                  stroke={tokens.svgAxisLine}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${originX},${padTop - 19} ${originX - 5},${padTop - 10} ${originX + 5},${padTop - 10}`}
                  fill={tokens.svgAxisLine}
                />
                <polygon
                  points={`${originX},${padTop + plotSpan + 19} ${originX - 5},${padTop + plotSpan + 10} ${originX + 5},${padTop + plotSpan + 10}`}
                  fill={tokens.svgAxisLine}
                />
                <text
                  x={originX}
                  y={padTop - 25}
                  fill={tokens.svgLabel}
                  fontSize={15}
                  fontWeight={700}
                  fontStyle="italic"
                  textAnchor="middle"
                >
                  y
                </text>

                {/* Origin label */}
                <text
                  x={originX - 10}
                  y={originY + 16}
                  fill={tokens.svgLabel}
                  stroke={tokens.svgBg}
                  strokeWidth={3.5}
                  paintOrder="stroke"
                  fontSize={12.5}
                  fontWeight={700}
                  textAnchor="end"
                  className="tabular-nums"
                >
                  0
                </text>

                {/* Integer tick marks & labels (-5..5 excluding 0) */}
                {ticks
                  .filter((v) => v !== 0)
                  .map((val) => {
                    const xPos = toSvgX(val);
                    const yPos = toSvgY(val);
                    return (
                      <g key={`ticks-4q-${val}`}>
                        <line
                          x1={xPos}
                          y1={originY - 4}
                          x2={xPos}
                          y2={originY + 4}
                          stroke={tokens.svgAxisLine}
                          strokeWidth={1.75}
                        />
                        <text
                          x={xPos}
                          y={originY + 18}
                          fill={tokens.svgLabel}
                          stroke={tokens.svgBg}
                          strokeWidth={3.5}
                          paintOrder="stroke"
                          fontSize={12}
                          fontWeight={600}
                          textAnchor="middle"
                          className="tabular-nums"
                        >
                          {val}
                        </text>

                        <line
                          x1={originX - 4}
                          y1={yPos}
                          x2={originX + 4}
                          y2={yPos}
                          stroke={tokens.svgAxisLine}
                          strokeWidth={1.75}
                        />
                        <text
                          x={originX - 10}
                          y={yPos + 4}
                          fill={tokens.svgLabel}
                          stroke={tokens.svgBg}
                          strokeWidth={3.5}
                          paintOrder="stroke"
                          fontSize={12}
                          fontWeight={600}
                          textAnchor="end"
                          className="tabular-nums"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}
              </g>
            ) : (
              <g data-testid="cartesian-q1-axes">
                {/* Q1 x-axis */}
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
                  x={padLeft + plotSpan + 23}
                  y={padTop + plotSpan + 5}
                  fill={tokens.svgLabel}
                  fontSize={15}
                  fontWeight={700}
                  fontStyle="italic"
                >
                  x
                </text>

                {/* Q1 y-axis */}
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
                  x={padLeft}
                  y={padTop - 25}
                  fill={tokens.svgLabel}
                  fontSize={15}
                  fontWeight={700}
                  fontStyle="italic"
                  textAnchor="middle"
                >
                  y
                </text>

                {/* Q1 Origin & Tick Labels */}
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
                    <g key={`ticks-q1-${val}`}>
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
              </g>
            )}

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

            {/* Interactive Grid Intersection Targets (roving tabIndex for single Tab stop) */}
            {ticks.map((x) =>
              ticks.map((y) => {
                const cx = toSvgX(x);
                const cy = toSvgY(y);
                const isRovingTarget =
                  x === activeFocusedPt.x && y === activeFocusedPt.y;
                const moveFocus = (nx: number, ny: number) => {
                  const clampedX = Math.max(minCoord, Math.min(maxCoord, nx));
                  const clampedY = Math.max(minCoord, Math.min(maxCoord, ny));
                  setFocusedGridPt({ x: clampedX, y: clampedY });
                  setHovered({ x: clampedX, y: clampedY });
                  gridPointRefs.current.get(`${clampedX},${clampedY}`)?.focus();
                };
                return (
                  <circle
                    key={`pt-${x}-${y}`}
                    ref={(el) => {
                      const key = `${x},${y}`;
                      if (el) {
                        gridPointRefs.current.set(key, el);
                      } else {
                        gridPointRefs.current.delete(key);
                      }
                    }}
                    data-testid={`grid-pt-${x}-${y}`}
                    role="button"
                    tabIndex={isRovingTarget ? 0 : -1}
                    aria-label={`Grid point (${x}, ${y})`}
                    cx={cx}
                    cy={cy}
                    r={hitRadius}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onFocus={() => setFocusedGridPt({ x, y })}
                    onMouseEnter={() => setHovered({ x, y })}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => handleTogglePoint(x, y)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleTogglePoint(x, y);
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        moveFocus(x + 1, y);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        moveFocus(x - 1, y);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        moveFocus(x, y + 1);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        moveFocus(x, y - 1);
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
              const anchorEnd = pt.x >= maxCoord - 1;
              const shiftDown = pt.y >= maxCoord;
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
                    stroke={tokens.svgBg}
                    strokeWidth={3.5}
                    paintOrder="stroke"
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

        {/* Right Classroom Rail (single flat tonal band with hairline divider) */}
        <aside
          className="w-full md:w-72 shrink-0 flex flex-col min-h-0 rounded-xl overflow-hidden"
          style={{
            backgroundColor: tokens.panelBg,
            border: `1px solid ${tokens.border}`,
          }}
        >
          {/* Quick Presets Section */}
          <div
            className="p-3 flex flex-col gap-2"
            style={{ borderBottom: `1px solid ${tokens.border}` }}
          >
            <div
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: tokens.inkMuted }}
            >
              {is4Q ? 'Grade 6 · 4-Quadrant Presets' : 'Classroom Presets'}
            </div>

            {is4Q ? (
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQ4Preset('4q-rectangle')}
                  className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                  style={getLabButtonStyle(
                    theme,
                    activePreset === '4q-rectangle' ? 'active' : 'secondary',
                  )}
                >
                  4-Quadrant Rectangle
                </button>
                <button
                  type="button"
                  onClick={() => handleQ4Preset('4q-reflection-y')}
                  className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                  style={getLabButtonStyle(
                    theme,
                    activePreset === '4q-reflection-y' ? 'active' : 'secondary',
                  )}
                >
                  Reflection Across y-Axis
                </button>
                <button
                  type="button"
                  onClick={() => handleQ4Preset('4q-diamond')}
                  className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                  style={getLabButtonStyle(
                    theme,
                    activePreset === '4q-diamond' ? 'active' : 'secondary',
                  )}
                >
                  4-Quadrant Diamond
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQ1Preset('rectangle')}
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
                  onClick={() => handleQ1Preset('right-triangle')}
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
                  onClick={() => handleQ1Preset('fourth-vertex')}
                  className="rounded-lg px-3 py-2 text-sm text-left transition-colors"
                  style={getLabButtonStyle(
                    theme,
                    activePreset === 'fourth-vertex' ? 'active' : 'secondary',
                  )}
                >
                  Find 4th Vertex
                </button>
              </div>
            )}

            {!is4Q && activePreset === 'fourth-vertex' && (
              <div
                data-testid="fourth-vertex-hint"
                className="rounded-lg px-3 py-2 text-xs font-semibold leading-snug"
                style={{
                  backgroundColor: fourthVertexSolved
                    ? tokens.positiveBg
                    : tokens.highlightBg,
                  border: `1.5px solid ${
                    fourthVertexSolved
                      ? tokens.positiveBorder
                      : tokens.highlightBorder
                  }`,
                  color: fourthVertexSolved
                    ? tokens.positiveInk
                    : tokens.highlightInk,
                }}
              >
                {fourthVertexSolved
                  ? '4th vertex plotted! The square is complete.'
                  : 'Challenge: Plot the missing 4th vertex on the grid to complete the square.'}
              </div>
            )}
          </div>

          {/* Plotted Points List Section */}
          <div className="flex-1 min-h-0 p-3 flex flex-col gap-2">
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
                  border: `1px dashed ${tokens.borderStrong}`,
                  color: tokens.inkMuted,
                }}
              >
                Click any grid intersection to plot a point.
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto divide-y pr-0.5" style={{ borderColor: tokens.border }}>
                {points.map((pt, index) => {
                  const label = getPointLabel(index);
                  return (
                    <li
                      key={`list-${pt.x}-${pt.y}`}
                      className="flex items-center justify-between gap-2 py-1.5 text-sm font-semibold tabular-nums"
                      style={{
                        borderColor: tokens.border,
                        color: tokens.ink,
                      }}
                    >
                      <span className="min-w-0 truncate">
                        <span style={{ color: tokens.accent }}>{label}</span>
                        {' : '}
                        {showCoordinates ? `(${pt.x}, ${pt.y})` : '(?, ?)'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {is4Q && showCoordinates && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: tokens.panelAltBg,
                              color: tokens.inkMuted,
                            }}
                          >
                            {getQuadrantTag(pt)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTogglePoint(pt.x, pt.y)}
                          aria-label={`Remove point ${label}`}
                          className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-sm font-bold"
                          style={{
                            color: tokens.inkMuted,
                            backgroundColor: tokens.panelAltBg,
                            cursor: 'pointer',
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
