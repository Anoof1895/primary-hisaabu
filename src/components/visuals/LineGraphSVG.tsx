import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type LineGraphVisual = Extract<QuestionVisual, { type: 'line-graph' }>;

export interface LineGraphSVGProps {
  visual: LineGraphVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function getDecimalPlaces(n: number): number {
  const s = Number(n.toFixed(6)).toString();
  const dot = s.indexOf('.');
  return dot === -1 ? 0 : s.length - dot - 1;
}

function formatTickValue(val: number, decimals: number): string {
  const cleaned = Math.abs(val) < 1e-9 ? 0 : val;
  return decimals > 0 ? cleaned.toFixed(decimals) : Math.round(cleaned).toString();
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function LineGraphSVG({ visual, mode = 'question' }: LineGraphSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `line-plot-clip-${safeId}`;

  const yStep = visual.yStep > 0 ? visual.yStep : 1;
  const yMin = visual.yMin;
  const rawRange = visual.yMax - yMin;
  const tickCount = Math.max(
    1,
    Math.ceil(((rawRange > 0 ? rawRange : yStep) - 1e-9) / yStep),
  );
  const effectiveYMax = yMin + tickCount * yStep;
  const decimals = Math.max(getDecimalPlaces(yStep), getDecimalPlaces(yMin));
  const hasScaleBreak = yMin > 0;

  const points = visual.points;
  const pointCount = Math.max(1, points.length);

  const leftPad = decimals > 0 ? 54 : 48;
  const rightPad = 16;
  const topPad = 24;
  const breakZoneH = hasScaleBreak ? 14 : 0;
  const dataH = Math.max(104, tickCount * 13.5);
  const yTickFontSize = tickCount >= 9 ? 7.6 : 8.2;
  const plotH = dataH + breakZoneH;
  const bottomPad = 22;

  const plotW = Math.max(216, Math.min(336, Math.max(pointCount - 1, 1) * 26 + 24));
  const xInset = 12;
  const usableW = plotW - xInset * 2;

  const viewW = leftPad + plotW + rightPad;
  const viewH = topPad + plotH + bottomPad;
  const axisY = topPad + plotH;
  const yMinY = axisY - breakZoneH;

  const xForIndex = (idx: number) =>
    pointCount === 1
      ? leftPad + plotW / 2
      : leftPad + xInset + (idx / (pointCount - 1)) * usableW;

  const yForValue = (val: number) => {
    const clamped = Math.max(yMin, Math.min(effectiveYMax, val));
    const ratio = (clamped - yMin) / (effectiveYMax - yMin);
    return yMinY - ratio * dataH;
  };

  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const val = yMin + i * yStep;
    const y = yMinY - (i / tickCount) * dataH;
    return { i, val, y, text: formatTickValue(val, decimals) };
  });

  const maxLabelLen = points.reduce((acc, p) => Math.max(acc, p.label.length), 0);
  const minSlotGap = pointCount > 1 ? usableW / (pointCount - 1) : plotW;
  const xLabelFontSize =
    maxLabelLen * 4.8 > minSlotGap - 2
      ? Math.max(6.8, Number(((minSlotGap - 2) / (maxLabelLen * 0.62)).toFixed(1)))
      : 8.2;

  const showPoints = mode === 'answer' || !visual.blankPointsInQuestion;

  const plottedCoords = points.map((pt, idx) => ({
    x: xForIndex(idx),
    y: yForValue(pt.value),
    label: pt.label,
    value: pt.value,
  }));

  const polylinePoints = plottedCoords
    .map((pt) => `${fmt(pt.x)},${fmt(pt.y)}`)
    .join(' ');

  // Scale-break zigzag centered in [yMinY + 2, axisY - 2]
  const breakMidY = (yMinY + axisY) / 2;
  const scaleBreakPath = `M ${fmt(leftPad)} ${fmt(yMinY + 2)} L ${fmt(leftPad - 4)} ${fmt(breakMidY - 2.5)} L ${fmt(leftPad + 4)} ${fmt(breakMidY + 2.5)} L ${fmt(leftPad)} ${fmt(axisY - 2)}`;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 380)}px` }}
      role="img"
      aria-label={visual.alt}
      data-mode={mode}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={leftPad - 6}
            y={topPad - 6}
            width={plotW + 12}
            height={plotH + 12}
          />
        </clipPath>
      </defs>

      {/* Title */}
      <text
        x={leftPad + plotW / 2}
        y={12}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={10.5}
        fontWeight={700}
        fill="#111111"
        fontFamily={FONT_FAMILY}
        data-testid="line-graph-title"
      >
        {visual.title}
      </text>

      {/* Rotated Y-axis label */}
      <text
        x={12}
        y={topPad + plotH / 2}
        textAnchor="middle"
        dominantBaseline="central"
        transform={`rotate(-90 12 ${topPad + plotH / 2})`}
        fontSize={8.8}
        fontWeight={600}
        fill="#525252"
        fontFamily={FONT_FAMILY}
        data-testid="line-graph-ylabel"
      >
        {visual.yLabel}
      </text>

      {/* Vertical light guide lines */}
      <g data-testid="line-graph-vgrid">
        {points.map((_, idx) => {
          const x = xForIndex(idx);
          return (
            <line
              key={`vg-${idx}`}
              x1={x}
              y1={topPad}
              x2={x}
              y2={axisY}
              stroke="#E5E7EB"
              strokeWidth={0.75}
            />
          );
        })}
      </g>

      {/* Horizontal gridlines & Y-ticks */}
      <g data-testid="line-graph-hgrid">
        {yTicks.map((tick) => (
          <g key={`yt-${tick.i}`}>
            {(tick.i > 0 || hasScaleBreak) && (
              <line
                x1={leftPad}
                y1={tick.y}
                x2={leftPad + plotW}
                y2={tick.y}
                stroke="#D4D4D4"
                strokeWidth={0.85}
              />
            )}
            <line
              x1={leftPad - 3}
              y1={tick.y}
              x2={leftPad}
              y2={tick.y}
              stroke="#111111"
              strokeWidth={1.1}
            />
            <text
              x={leftPad - 6}
              y={tick.y}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={yTickFontSize}
              fontWeight={600}
              fill="#111111"
              fontFamily={FONT_FAMILY}
              data-testid="line-graph-y-tick"
            >
              {tick.text}
            </text>
          </g>
        ))}

        {/* Origin 0 label when scale break is present */}
        {hasScaleBreak && (
          <text
            x={leftPad - 6}
            y={axisY}
            textAnchor="end"
            dominantBaseline="central"
            fontSize={8}
            fontWeight={600}
            fill="#525252"
            fontFamily={FONT_FAMILY}
            data-testid="line-graph-origin-zero"
          >
            0
          </text>
        )}
      </g>

      {/* Axes */}
      <g data-testid="line-graph-axes">
        {hasScaleBreak ? (
          <>
            <line
              x1={leftPad}
              y1={topPad}
              x2={leftPad}
              y2={yMinY + 2}
              stroke="#111111"
              strokeWidth={1.5}
            />
            <path
              d={scaleBreakPath}
              fill="none"
              stroke="#111111"
              strokeWidth={1.4}
              strokeLinejoin="round"
              data-testid="line-graph-scale-break"
            />
            <line
              x1={leftPad}
              y1={axisY - 2}
              x2={leftPad}
              y2={axisY}
              stroke="#111111"
              strokeWidth={1.5}
            />
          </>
        ) : (
          <line
            x1={leftPad}
            y1={topPad}
            x2={leftPad}
            y2={axisY}
            stroke="#111111"
            strokeWidth={1.5}
          />
        )}

        <line
          x1={leftPad}
          y1={axisY}
          x2={leftPad + plotW}
          y2={axisY}
          stroke="#111111"
          strokeWidth={1.5}
        />
      </g>

      {/* X-axis ticks & labels */}
      <g data-testid="line-graph-x-labels">
        {points.map((pt, idx) => {
          const x = xForIndex(idx);
          return (
            <g key={`xt-${idx}`}>
              <line
                x1={x}
                y1={axisY}
                x2={x}
                y2={axisY + 3}
                stroke="#111111"
                strokeWidth={1}
              />
              <text
                x={x}
                y={axisY + 12}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={xLabelFontSize}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="line-graph-x-label"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </g>

      {/* Data polyline & plotted dots */}
      {showPoints && plottedCoords.length > 0 && (
        <g clipPath={`url(#${clipId})`} data-testid="line-graph-series">
          {plottedCoords.length >= 2 && (
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#111111"
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              data-testid="line-graph-polyline"
            />
          )}
          {plottedCoords.map((pt, idx) => (
            <circle
              key={`pt-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r={3.2}
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth={1.2}
              data-testid="line-graph-point"
              data-value={pt.value}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
