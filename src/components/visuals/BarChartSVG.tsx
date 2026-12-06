import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type BarChartVisual = Extract<QuestionVisual, { type: 'bar-chart' }>;

export interface BarChartSVGProps {
  visual: BarChartVisual;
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

function wrapLabelToTwoLines(label: string, maxCharsPerLine: number): string[] {
  const trimmed = label.trim();
  if (trimmed.length <= maxCharsPerLine || !trimmed.includes(' ')) {
    return [trimmed];
  }
  const words = trimmed.split(/\s+/);
  let bestSplit = 1;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const line1 = words.slice(0, i).join(' ');
    const line2 = words.slice(i).join(' ');
    const score = Math.max(line1.length, line2.length);
    if (score < bestScore) {
      bestScore = score;
      bestSplit = i;
    }
  }
  return [
    words.slice(0, bestSplit).join(' '),
    words.slice(bestSplit).join(' '),
  ];
}

export function BarChartSVG({ visual, mode = 'question' }: BarChartSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hatchId = `bar-hatch-${safeId}`;

  const yStep = visual.yStep > 0 ? visual.yStep : 1;
  const rawYMax = visual.yMax > 0 ? visual.yMax : yStep;
  const tickCount = Math.max(1, Math.ceil((rawYMax - 1e-9) / yStep));
  const effectiveYMax = tickCount * yStep;
  const decimals = getDecimalPlaces(yStep);

  const bars = visual.bars;
  const barCount = Math.max(1, bars.length);

  const plotW = Math.max(196, Math.min(320, barCount * 48));
  const plotH = Math.max(112, tickCount * 14);
  const yTickFontSize = tickCount >= 9 ? 7.8 : 8.5;
  const slotW = plotW / barCount;

  const maxCharsPerLine = Math.max(8, Math.min(11, Math.floor(slotW / 5.2)));
  const wrappedLabels = bars.map((b) =>
    wrapLabelToTwoLines(b.label, maxCharsPerLine),
  );
  const hasTwoLineX = wrappedLabels.some((lines) => lines.length > 1);
  const longestLine = wrappedLabels.reduce(
    (acc, lines) => Math.max(acc, ...lines.map((l) => l.length)),
    0,
  );
  const xLabelFontSize =
    longestLine * 5.1 > slotW - 4
      ? Math.max(6.8, Number(((slotW - 4) / (longestLine * 0.62)).toFixed(1)))
      : 8.5;

  const leftPad = 50;
  const rightPad = 14;
  const topPad = 24;
  const xLabelsH = hasTwoLineX ? 25 : 15;
  const xTitleH = visual.xLabel ? 14 : 0;
  const bottomPad = xLabelsH + xTitleH + 6;

  const viewW = leftPad + plotW + rightPad;
  const viewH = topPad + plotH + bottomPad;
  const axisY = topPad + plotH;

  const barW = Math.max(14, Math.min(34, slotW * 0.58));
  const showBars = mode === 'answer' || !visual.blankBarsInQuestion;

  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const val = i * yStep;
    const y = axisY - (i / tickCount) * plotH;
    return { i, val, y, text: formatTickValue(val, decimals) };
  });

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 360)}px` }}
      role="img"
      aria-label={visual.alt}
      data-mode={mode}
    >
      <defs>
        <pattern
          id={hatchId}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={6} height={6} fill="#E5E7EB" />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={6}
            stroke="#525252"
            strokeWidth={2.2}
          />
        </pattern>
      </defs>

      {/* Chart title */}
      <text
        x={leftPad + plotW / 2}
        y={12}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={10.5}
        fontWeight={700}
        fill="#111111"
        fontFamily={FONT_FAMILY}
        data-testid="bar-chart-title"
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
        data-testid="bar-chart-ylabel"
      >
        {visual.yLabel}
      </text>

      {/* Horizontal gridlines and Y-axis ticks */}
      <g data-testid="bar-chart-grid">
        {yTicks.map((tick) => (
          <g key={`ytick-${tick.i}`}>
            {tick.i > 0 && (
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
              data-testid="bar-chart-y-tick"
            >
              {tick.text}
            </text>
          </g>
        ))}
      </g>

      {/* Bars */}
      {showBars && (
        <g data-testid="bar-chart-bars">
          {bars.map((bar, idx) => {
            const clampedVal = Math.max(0, Math.min(effectiveYMax, bar.value));
            const h = (clampedVal / effectiveYMax) * plotH;
            const cx = leftPad + (idx + 0.5) * slotW;
            const x = cx - barW / 2;
            const y = axisY - h;

            return (
              <rect
                key={`bar-${idx}`}
                x={x}
                y={y}
                width={barW}
                height={Math.max(0, h)}
                fill={`url(#${hatchId})`}
                stroke="#111111"
                strokeWidth={1.2}
                data-testid="bar-rect"
                data-value={bar.value}
              />
            );
          })}
        </g>
      )}

      {/* Axes */}
      <g data-testid="bar-chart-axes">
        <line
          x1={leftPad}
          y1={topPad}
          x2={leftPad}
          y2={axisY}
          stroke="#111111"
          strokeWidth={1.5}
        />
        <line
          x1={leftPad}
          y1={axisY}
          x2={leftPad + plotW}
          y2={axisY}
          stroke="#111111"
          strokeWidth={1.5}
        />
      </g>

      {/* X-axis category labels */}
      <g data-testid="bar-chart-x-labels">
        {bars.map((_, idx) => {
          const cx = leftPad + (idx + 0.5) * slotW;
          const lines = wrappedLabels[idx];
          return (
            <g key={`xlabel-${idx}`}>
              <line
                x1={cx}
                y1={axisY}
                x2={cx}
                y2={axisY + 3}
                stroke="#111111"
                strokeWidth={1}
              />
              <text
                x={cx}
                y={axisY + 11}
                textAnchor="middle"
                fontSize={xLabelFontSize}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="bar-chart-x-label"
              >
                {lines.map((line, li) => (
                  <tspan
                    key={`line-${li}`}
                    x={cx}
                    dy={li === 0 ? 0 : 9.5}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </g>

      {/* Optional X-axis title */}
      {visual.xLabel && (
        <text
          x={leftPad + plotW / 2}
          y={viewH - 6}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={8.8}
          fontWeight={600}
          fill="#525252"
          fontFamily={FONT_FAMILY}
          data-testid="bar-chart-xlabel"
        >
          {visual.xLabel}
        </text>
      )}
    </svg>
  );
}
