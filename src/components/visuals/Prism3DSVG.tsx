import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type Prism3DVisual = Extract<QuestionVisual, { type: 'prism-3d' }>;

export interface Prism3DSVGProps {
  visual: Prism3DVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

export function Prism3DSVG({ visual, mode = 'question' }: Prism3DSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hatchId = `prism-base-hatch-${safeId}`;

  const showAnswerBadge =
    Boolean(visual.answerVolumeLabel) && mode === 'answer';
  const viewW = 260;
  const viewH = showAnswerBadge ? 176 : 154;

  // Oblique depth offset
  const dx = 56;
  const dy = -34;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: '290px' }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="prism-3d"
      data-shape={visual.shape}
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
          <line x1={0} y1={0} x2={0} y2={6} stroke="#525252" strokeWidth={1.4} />
        </pattern>
      </defs>

      {visual.shape === 'triangular-prism' ? (
        (() => {
          // Front triangular face vertices
          const A = { x: 42, y: 126 };
          const B = { x: 150, y: 126 };
          const C = { x: 96, y: 54 };
          // Back triangular face vertices
          const A2 = { x: A.x + dx, y: A.y + dy };
          const B2 = { x: B.x + dx, y: B.y + dy };
          const C2 = { x: C.x + dx, y: C.y + dy };

          const showRightAngle =
            visual.showRightAngleMark ?? Boolean(visual.heightLabel);

          return (
            <g data-testid="prism-triangular">
              {/* Shaded front triangular base (optional) */}
              {visual.shadeBase && (
                <polygon
                  points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
                  fill={`url(#${hatchId})`}
                  data-testid="prism-shaded-base"
                />
              )}

              {/* Dashed hidden back edges */}
              <g
                stroke="#525252"
                strokeWidth={1.15}
                strokeDasharray="4 3"
                data-testid="prism-hidden-edges"
              >
                <line x1={A.x} y1={A.y} x2={A2.x} y2={A2.y} />
                <line x1={A2.x} y1={A2.y} x2={B2.x} y2={B2.y} />
                <line x1={A2.x} y1={A2.y} x2={C2.x} y2={C2.y} />
              </g>

              {/* Solid visible edges */}
              <g
                stroke="#111111"
                strokeWidth={1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
                data-testid="prism-visible-edges"
              >
                <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`} />
                <line x1={B.x} y1={B.y} x2={B2.x} y2={B2.y} />
                <line x1={C.x} y1={C.y} x2={C2.x} y2={C2.y} />
                <line x1={B2.x} y1={B2.y} x2={C2.x} y2={C2.y} />
              </g>

              {/* Perpendicular altitude line & right-angle marker */}
              {visual.heightLabel && (
                <g data-testid="prism-altitude">
                  <line
                    x1={C.x}
                    y1={C.y}
                    x2={C.x}
                    y2={A.y}
                    stroke="#111111"
                    strokeWidth={1.1}
                    strokeDasharray="3 2.5"
                  />
                  {showRightAngle && (
                    <polyline
                      points={`${C.x},${A.y - 8} ${C.x + 8},${A.y - 8} ${C.x + 8},${A.y}`}
                      fill="none"
                      stroke="#111111"
                      strokeWidth={1}
                    />
                  )}
                  <text
                    x={C.x - 5}
                    y={(C.y + A.y) / 2 + 4}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize={9.5}
                    fontWeight={700}
                    fill="#111111"
                    stroke="#FFFFFF"
                    strokeWidth={3}
                    paintOrder="stroke"
                    fontFamily={FONT_FAMILY}
                    data-testid="prism-height-label"
                  >
                    {visual.heightLabel}
                  </text>
                </g>
              )}

              {/* Base label */}
              {visual.baseLabel && (
                <text
                  x={(A.x + B.x) / 2}
                  y={A.y + 14}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.8}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-base-label"
                >
                  {visual.baseLabel}
                </text>
              )}

              {/* Length / depth label */}
              {visual.lengthLabel && (
                <text
                  x={(B.x + B2.x) / 2 + 12}
                  y={(B.y + B2.y) / 2 + 10}
                  textAnchor="start"
                  dominantBaseline="central"
                  fontSize={9.8}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-length-label"
                >
                  {visual.lengthLabel}
                </text>
              )}

              {/* Optional Base Area callout */}
              {visual.baseAreaLabel && (
                <text
                  x={(A.x + B.x) / 2}
                  y={C.y - 16}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.2}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-base-area-label"
                >
                  {visual.baseAreaLabel}
                </text>
              )}
            </g>
          );
        })()
      ) : (
        (() => {
          // Rectangular prism (cuboid)
          const x = 44;
          const y = 60;
          const w = 112;
          const h = 66;
          const x2 = x + dx;
          const y2 = y + dy;

          return (
            <g data-testid="prism-rectangular">
              {/* Shaded front or bottom rectangular base */}
              {visual.shadeBase && (
                <polygon
                  points={`${x},${y + h} ${x + w},${y + h} ${x2 + w},${y2 + h} ${x2},${y2 + h}`}
                  fill={`url(#${hatchId})`}
                  data-testid="prism-shaded-base"
                />
              )}

              {/* Dashed hidden back edges */}
              <g
                stroke="#525252"
                strokeWidth={1.15}
                strokeDasharray="4 3"
                data-testid="prism-hidden-edges"
              >
                <line x1={x} y1={y + h} x2={x2} y2={y2 + h} />
                <line x1={x2} y1={y2} x2={x2} y2={y2 + h} />
                <line x1={x2} y1={y2 + h} x2={x2 + w} y2={y2 + h} />
              </g>

              {/* Solid visible edges */}
              <g
                stroke="#111111"
                strokeWidth={1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
                data-testid="prism-visible-edges"
              >
                <rect x={x} y={y} width={w} height={h} />
                <line x1={x} y1={y} x2={x2} y2={y2} />
                <line x1={x + w} y1={y} x2={x2 + w} y2={y2} />
                <line x1={x + w} y1={y + h} x2={x2 + w} y2={y2 + h} />
                <line x1={x2} y1={y2} x2={x2 + w} y2={y2} />
                <line x1={x2 + w} y1={y2} x2={x2 + w} y2={y2 + h} />
              </g>

              {/* Dimension labels */}
              {visual.baseLabel && (
                <text
                  x={x + w / 2}
                  y={y + h + 14}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.8}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-base-label"
                >
                  {visual.baseLabel}
                </text>
              )}
              {visual.lengthLabel && (
                <text
                  x={x + w + dx / 2 + 12}
                  y={y + h + dy / 2 + 10}
                  textAnchor="start"
                  dominantBaseline="central"
                  fontSize={9.8}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-length-label"
                >
                  {visual.lengthLabel}
                </text>
              )}
              {visual.heightLabel && (
                <text
                  x={x - 8}
                  y={y + h / 2}
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={9.8}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-height-label"
                >
                  {visual.heightLabel}
                </text>
              )}
              {visual.baseAreaLabel && (
                <text
                  x={x + w / 2 + 16}
                  y={y2 - 12}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.2}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="prism-base-area-label"
                >
                  {visual.baseAreaLabel}
                </text>
              )}
            </g>
          );
        })()
      )}

      {/* Optional volume badge in answer mode */}
      {showAnswerBadge && visual.answerVolumeLabel && (
        <g data-testid="prism-answer-badge">
          <rect
            x={viewW / 2 - 74}
            y={viewH - 22}
            width={148}
            height={17}
            rx={3}
            fill="#F3F4F6"
            stroke="#111111"
            strokeWidth={1}
          />
          <text
            x={viewW / 2}
            y={viewH - 13.5}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={9}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
          >
            {visual.answerVolumeLabel}
          </text>
        </g>
      )}
    </svg>
  );
}
