import type { QuestionVisual } from '../../engine/types';

export type TimelineVisual = Extract<QuestionVisual, { type: 'timeline' }>;

export interface TimelineSVGProps {
  visual: TimelineVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

/**
 * Polygon arrowhead at `tip` pointing along unit vector (ux, uy).
 */
function buildArrowhead(
  tipX: number,
  tipY: number,
  ux: number,
  uy: number,
  length = 7.5,
  halfWidth = 3.5,
): string {
  const px = -uy;
  const py = ux;
  const baseX = tipX - length * ux;
  const baseY = tipY - length * uy;
  const lX = baseX + halfWidth * px;
  const lY = baseY + halfWidth * py;
  const rX = baseX - halfWidth * px;
  const rY = baseY - halfWidth * py;
  return `${fmt(tipX)},${fmt(tipY)} ${fmt(lX)},${fmt(lY)} ${fmt(rX)},${fmt(rY)}`;
}

export function TimelineSVG({ visual, mode = 'question' }: TimelineSVGProps) {
  const points = visual.points;
  const jumps = visual.jumps;
  const count = Math.max(2, points.length);

  // Dynamically space points based on label lengths so adjacent labels never overlap
  const maxPointChars = points.reduce(
    (max, pt) => Math.max(max, pt.label.length),
    4,
  );
  const maxJumpChars = jumps.reduce(
    (max, j) => Math.max(max, j.label.length),
    4,
  );
  const minStep = Math.max(66, maxPointChars * 7.2 + 16, maxJumpChars * 6.5 + 18);
  const padX = Math.max(34, Math.ceil((maxPointChars * 6.8) / 2) + 12);

  const spanW = (count - 1) * minStep;
  const viewW = Math.max(280, Math.ceil(spanW + padX * 2));
  const actualStep = (viewW - padX * 2) / (count - 1);

  const maxSpan = jumps.reduce(
    (m, j) => Math.max(m, Math.abs(j.toIndex - j.fromIndex)),
    1,
  );
  const maxArcH = jumps.length === 0 ? 0 : 28 + (maxSpan - 1) * 14;
  const axisY = jumps.length === 0 ? 28 : maxArcH + 26;
  const viewH = axisY + 34;

  const getPointX = (idx: number) =>
    padX + Math.max(0, Math.min(count - 1, idx)) * actualStep;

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
      {/* Horizontal time axis */}
      <line
        x1={padX - 14}
        y1={axisY}
        x2={viewW - padX + 14}
        y2={axisY}
        stroke="#111111"
        strokeWidth={1.8}
        data-testid="timeline-axis"
      />
      {/* Subtle right arrow on the time axis */}
      <polygon
        points={buildArrowhead(viewW - padX + 18, axisY, 1, 0, 7, 3.2)}
        fill="#111111"
      />

      {/* Curved quadratic Bezier jump arcs above axis */}
      <g data-testid="timeline-jumps">
        {jumps.map((jump, idx) => {
          if (
            jump.fromIndex < 0 ||
            jump.fromIndex >= points.length ||
            jump.toIndex < 0 ||
            jump.toIndex >= points.length ||
            jump.fromIndex === jump.toIndex
          ) {
            return null;
          }
          const x1 = getPointX(jump.fromIndex);
          const x2 = getPointX(jump.toIndex);
          const span = Math.abs(jump.toIndex - jump.fromIndex);
          const arcH = 26 + (span - 1) * 14;
          const midX = (x1 + x2) / 2;
          const startY = axisY - 5;
          const endY = axisY - 6;
          // Quadratic Bezier peak at t=0.5 is (startY + 2*ctrlY + endY)/4 => ctrlY = axisY - 5 - 2*arcH
          const ctrlY = axisY - 5 - arcH * 1.85;
          const peakY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;

          // Tangent at t=1 is (x2 - midX, endY - ctrlY)
          const tx = x2 - midX;
          const ty = endY - ctrlY;
          const tLen = Math.hypot(tx, ty) || 1;
          const ux = tx / tLen;
          const uy = ty / tLen;

          const isHidden = Boolean(jump.hiddenInQuestion) && mode !== 'answer';
          const displayLabel = isHidden ? '?' : jump.label;

          return (
            <g key={`jump-${idx}`} data-testid={`timeline-jump-${idx}`}>
              <path
                d={`M ${fmt(x1)} ${fmt(startY)} Q ${fmt(midX)} ${fmt(ctrlY)} ${fmt(x2)} ${fmt(endY)}`}
                fill="none"
                stroke="#111111"
                strokeWidth={1.45}
                data-testid="timeline-jump-arc"
              />
              <polygon
                points={buildArrowhead(x2, endY, ux, uy, 7, 3.2)}
                fill="#111111"
              />
              <text
                x={midX}
                y={peakY - 8}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isHidden ? 11.5 : 9.8}
                fontWeight={isHidden ? 700 : 600}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="timeline-jump-label"
              >
                {displayLabel}
              </text>
            </g>
          );
        })}
      </g>

      {/* Milestone dots & labels below axis */}
      <g data-testid="timeline-points">
        {points.map((pt, idx) => {
          const x = getPointX(idx);
          const isHidden = Boolean(pt.hiddenInQuestion) && mode !== 'answer';
          const displayLabel = isHidden ? '?' : pt.label;

          return (
            <g key={`pt-${idx}`} data-testid={`timeline-point-${idx}`}>
              <circle
                cx={x}
                cy={axisY}
                r={4.2}
                fill={isHidden ? '#FFFFFF' : '#111111'}
                stroke="#111111"
                strokeWidth={1.6}
              />
              {isHidden && (
                <rect
                  x={x - 10}
                  y={axisY + 10}
                  width={20}
                  height={16}
                  rx={2.5}
                  fill="#FFFFFF"
                  stroke="#111111"
                  strokeWidth={1}
                  strokeDasharray="2 1.5"
                />
              )}
              <text
                x={x}
                y={axisY + 18}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isHidden ? 11.5 : 10}
                fontWeight={isHidden ? 700 : 600}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={2.8}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="timeline-point-label"
              >
                {displayLabel}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
