import type { QuestionVisual } from '../../engine/types';

export type CartesianQ1Visual = Extract<
  QuestionVisual,
  { type: 'cartesian-q1' }
>;

export interface CartesianQ1SVGProps {
  visual: CartesianQ1Visual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function CartesianQ1SVG({
  visual,
  mode = 'question',
}: CartesianQ1SVGProps) {
  const maxX = Math.max(1, Math.floor(visual.maxX));
  const maxY = Math.max(1, Math.floor(visual.maxY));
  const step = Math.min(24, Math.max(14, Math.floor(156 / Math.max(maxX, maxY))));

  const gridW = maxX * step;
  const gridH = maxY * step;

  const originX = 30;
  const topPad = 24;
  const originY = topPad + gridH;
  const rightPad = 28;
  const bottomPad = 26;

  const viewW = originX + gridW + rightPad;
  const viewH = originY + bottomPad;

  const toSvg = (x: number, y: number) => ({
    x: originX + x * step,
    y: originY - y * step,
  });

  const hasAnswerOnlyPoints = visual.points.some((p) => p.plotInAnswerOnly);
  const visiblePoints = visual.points.filter(
    (p) => !p.plotInAnswerOnly || mode === 'answer',
  );
  const shouldConnect =
    Boolean(visual.connectPoints) &&
    visiblePoints.length >= 2 &&
    (!hasAnswerOnlyPoints || mode === 'answer');

  const connectPolyline = visiblePoints
    .map((p) => {
      const pt = toSvg(p.x, p.y);
      return `${fmt(pt.x)},${fmt(pt.y)}`;
    })
    .join(' ');

  const xAxisEnd = originX + gridW + 12;
  const yAxisEnd = topPad - 12;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-mode={mode}
    >
      {/* Light gridlines */}
      <g data-testid="cartesian-grid">
        {Array.from({ length: maxX }, (_, i) => {
          const x = originX + (i + 1) * step;
          return (
            <line
              key={`gx-${i + 1}`}
              x1={x}
              y1={topPad}
              x2={x}
              y2={originY}
              stroke="#D4D4D4"
              strokeWidth={0.9}
            />
          );
        })}
        {Array.from({ length: maxY }, (_, i) => {
          const y = originY - (i + 1) * step;
          return (
            <line
              key={`gy-${i + 1}`}
              x1={originX}
              y1={y}
              x2={originX + gridW}
              y2={y}
              stroke="#D4D4D4"
              strokeWidth={0.9}
            />
          );
        })}
      </g>

      {/* Bold x and y axes with polygon arrowheads */}
      <g data-testid="cartesian-axes">
        <line
          x1={originX}
          y1={originY}
          x2={xAxisEnd}
          y2={originY}
          stroke="#111111"
          strokeWidth={1.8}
        />
        <polygon
          points={`${fmt(xAxisEnd + 4)},${fmt(originY)} ${fmt(xAxisEnd - 3)},${fmt(originY - 3.5)} ${fmt(xAxisEnd - 3)},${fmt(originY + 3.5)}`}
          fill="#111111"
        />

        <line
          x1={originX}
          y1={originY}
          x2={originX}
          y2={yAxisEnd}
          stroke="#111111"
          strokeWidth={1.8}
        />
        <polygon
          points={`${fmt(originX)},${fmt(yAxisEnd - 4)} ${fmt(originX - 3.5)},${fmt(yAxisEnd + 3)} ${fmt(originX + 3.5)},${fmt(yAxisEnd + 3)}`}
          fill="#111111"
        />

        {/* Bold italic x and y axis labels */}
        <text
          x={xAxisEnd + 10}
          y={originY}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={11}
          fontWeight={700}
          fontStyle="italic"
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="axis-label-x"
        >
          x
        </text>
        <text
          x={originX}
          y={yAxisEnd - 10}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={11}
          fontWeight={700}
          fontStyle="italic"
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="axis-label-y"
        >
          y
        </text>

        {/* Origin 0 */}
        <text
          x={originX - 8}
          y={originY + 11}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={9}
          fontWeight={600}
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="origin-label"
        >
          0
        </text>

        {/* Integer ticks 1..maxX */}
        {Array.from({ length: maxX }, (_, i) => {
          const val = i + 1;
          const x = originX + val * step;
          return (
            <g key={`tx-${val}`}>
              <line
                x1={x}
                y1={originY - 2.5}
                x2={x}
                y2={originY + 2.5}
                stroke="#111111"
                strokeWidth={1.2}
              />
              <text
                x={x}
                y={originY + 12}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.8}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="x-tick-label"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Integer ticks 1..maxY */}
        {Array.from({ length: maxY }, (_, i) => {
          const val = i + 1;
          const y = originY - val * step;
          return (
            <g key={`ty-${val}`}>
              <line
                x1={originX - 2.5}
                y1={y}
                x2={originX + 2.5}
                y2={y}
                stroke="#111111"
                strokeWidth={1.2}
              />
              <text
                x={originX - 11}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.8}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="y-tick-label"
              >
                {val}
              </text>
            </g>
          );
        })}
      </g>

      {/* Optional connecting segments */}
      {shouldConnect && (
        <polyline
          points={connectPolyline}
          fill="none"
          stroke="#111111"
          strokeWidth={1.5}
          strokeLinejoin="round"
          data-testid="cartesian-connect-line"
        />
      )}

      {/* Plotted points */}
      <g data-testid="cartesian-points">
        {visiblePoints.map((pt, idx) => {
          const pos = toSvg(pt.x, pt.y);
          const nearRight = pt.x >= maxX - 1;
          const nearTop = pt.y >= maxY;
          const lx = nearRight ? pos.x - 6 : pos.x + 6;
          const ly = nearTop ? pos.y + 10 : pos.y - 8;
          const anchor = nearRight ? 'end' : 'start';
          const displayText =
            pt.plotInAnswerOnly && mode === 'answer' && !pt.label.includes('(')
              ? `${pt.label} (${pt.x}, ${pt.y})`
              : pt.label;

          return (
            <g key={`pt-${idx}`} data-testid="cartesian-point">
              <circle
                cx={pos.x}
                cy={pos.y}
                r={3.6}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={1}
              />
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="central"
                fontSize={9}
                fontWeight={700}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="cartesian-point-label"
              >
                {displayText}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
