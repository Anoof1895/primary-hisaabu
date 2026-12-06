import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type PieChartVisual = Extract<QuestionVisual, { type: 'pie-chart' }>;

export interface PieChartSVGProps {
  visual: PieChartVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number,
) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSectorPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const sweep = endDeg - startDeg;
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${fmt(cx)} ${fmt(cy)} L ${fmt(start.x)} ${fmt(start.y)} A ${fmt(r)} ${fmt(r)} 0 ${largeArc} 1 ${fmt(end.x)} ${fmt(end.y)} Z`;
}

export function PieChartSVG({ visual, mode = 'question' }: PieChartSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const diagId = `pie-diag-${safeId}`;
  const crossId = `pie-cross-${safeId}`;
  const dotId = `pie-dot-${safeId}`;

  const sectorFills = [
    '#FFFFFF',
    '#D4D4D4',
    `url(#${diagId})`,
    '#9CA3AF',
    `url(#${crossId})`,
    `url(#${dotId})`,
  ];

  const sectors = visual.sectors.filter((s) => s.value > 0);
  const total = sectors.reduce((sum, s) => sum + s.value, 0);
  const showLegend = visual.showLegend ?? true;

  const hasTitle = Boolean(visual.title);
  const topOffset = hasTitle ? 22 : 8;
  const r = 56;
  const cx = 74;
  const cy = topOffset + r + 10;

  const legendX = cx + r + 24;
  const legendRowH = 18;
  const legendStartY = topOffset + 14;
  const legendHeight = sectors.length * legendRowH + (visual.totalLabel ? 18 : 0);

  const viewW = showLegend ? 316 : 168;
  const viewH = Math.max(cy + r + 16, legendStartY + legendHeight + 10);

  let runningAngle = 0;
  const computed = sectors.map((sector, idx) => {
    const fraction = total > 0 ? sector.value / total : 0;
    const degrees = fraction * 360;
    const percent = fraction * 100;
    const startDeg = runningAngle;
    const endDeg = runningAngle + degrees;
    const midDeg = startDeg + degrees / 2;
    runningAngle = endDeg;

    return {
      ...sector,
      idx,
      fill: sectorFills[idx % sectorFills.length],
      startDeg,
      endDeg,
      midDeg,
      degrees: Math.round(degrees * 10) / 10,
      percent: Math.round(percent * 10) / 10,
    };
  });

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 350)}px` }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="pie-chart"
      data-mode={mode}
    >
      <defs>
        <pattern
          id={diagId}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={6} height={6} fill="#FFFFFF" />
          <line x1={0} y1={0} x2={0} y2={6} stroke="#111111" strokeWidth={1.6} />
        </pattern>

        <pattern
          id={crossId}
          width={7}
          height={7}
          patternUnits="userSpaceOnUse"
        >
          <rect width={7} height={7} fill="#F3F4F6" />
          <line x1={0} y1={0} x2={7} y2={7} stroke="#404040" strokeWidth={1.1} />
          <line x1={7} y1={0} x2={0} y2={7} stroke="#404040" strokeWidth={1.1} />
        </pattern>

        <pattern
          id={dotId}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
        >
          <rect width={6} height={6} fill="#FFFFFF" />
          <circle cx={3} cy={3} r={1.25} fill="#111111" />
        </pattern>
      </defs>

      {/* Optional Chart Title */}
      {visual.title && (
        <text
          x={viewW / 2}
          y={12}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={10.5}
          fontWeight={700}
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="pie-chart-title"
        >
          {visual.title}
        </text>
      )}

      {/* Pie Sectors */}
      <g data-testid="pie-chart-sectors">
        {computed.length === 1 ? (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill={computed[0].fill}
            stroke="#111111"
            strokeWidth={1.6}
            data-testid="pie-sector"
          />
        ) : (
          computed.map((s) => (
            <path
              key={`sec-${s.idx}`}
              d={describeSectorPath(cx, cy, r, s.startDeg, s.endDeg)}
              fill={s.fill}
              stroke="#111111"
              strokeWidth={1.35}
              strokeLinejoin="round"
              data-testid="pie-sector"
            />
          ))
        )}

        {/* Crisp outer ring */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#111111"
          strokeWidth={1.6}
        />

        {/* Compact in-sector degree/percentage callouts for large sectors */}
        {computed.map((s) => {
          if (s.endDeg - s.startDeg < 34) return null;
          const pos = polarToCartesian(cx, cy, r * 0.62, s.midDeg);
          const isHidden = Boolean(s.hideValueInQuestion) && mode !== 'answer';
          const text = isHidden
            ? '?'
            : mode === 'answer' && visual.showDegreesInAnswer
              ? `${s.degrees}°`
              : mode === 'answer' && visual.showPercentInAnswer
                ? `${s.percent}%`
                : `${s.value}`;
          return (
            <text
              key={`sec-lbl-${s.idx}`}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={8.5}
              fontWeight={700}
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth={3}
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily={FONT_FAMILY}
              data-testid="pie-sector-value"
            >
              {text}
            </text>
          );
        })}
      </g>

      {/* Monochrome Pattern Legend */}
      {showLegend && (
        <g data-testid="pie-chart-legend">
          {computed.map((s) => {
            const rowY = legendStartY + s.idx * legendRowH;
            const isHidden = Boolean(s.hideValueInQuestion) && mode !== 'answer';
            const valuePart = isHidden
              ? '?'
              : [
                  `${s.value}`,
                  mode === 'answer' && visual.showPercentInAnswer
                    ? `${s.percent}%`
                    : null,
                  mode === 'answer' && visual.showDegreesInAnswer
                    ? `${s.degrees}°`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ');

            return (
              <g key={`leg-${s.idx}`} data-testid="pie-legend-item">
                <rect
                  x={legendX}
                  y={rowY - 5.5}
                  width={11}
                  height={11}
                  rx={1.5}
                  fill={s.fill}
                  stroke="#111111"
                  strokeWidth={1.1}
                />
                <text
                  x={legendX + 16}
                  y={rowY}
                  textAnchor="start"
                  dominantBaseline="central"
                  fontSize={8.5}
                  fontWeight={600}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                >
                  {`${s.label}: ${valuePart}`}
                </text>
              </g>
            );
          })}

          {visual.totalLabel && (
            <text
              x={legendX}
              y={legendStartY + computed.length * legendRowH + 8}
              textAnchor="start"
              dominantBaseline="central"
              fontSize={8.5}
              fontWeight={700}
              fill="#525252"
              fontFamily={FONT_FAMILY}
              data-testid="pie-chart-total"
            >
              {visual.totalLabel}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}
