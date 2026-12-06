import type { QuestionVisual } from '../../engine/types';

export type LikelihoodScaleVisual = Extract<
  QuestionVisual,
  { type: 'likelihood-scale' }
>;

export interface LikelihoodScaleSVGProps {
  visual: LikelihoodScaleVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

const ANCHORS = [
  { pos: 0, label: 'Impossible', num: '0' },
  { pos: 0.25, label: 'Unlikely', num: '0.25' },
  { pos: 0.5, label: 'Even Chance', num: '0.5' },
  { pos: 0.75, label: 'Likely', num: '0.75' },
  { pos: 1, label: 'Certain', num: '1' },
] as const;

interface PlacedMarker {
  index: number;
  label: string;
  position: number;
  x: number;
  badgeW: number;
  tier: number;
}

export function LikelihoodScaleSVG({
  visual,
  mode = 'question',
}: LikelihoodScaleSVGProps) {
  const viewW = 360;
  const leftX = 36;
  const rightX = 324;
  const lineW = rightX - leftX; // 288px -> 72px per quarter

  const visibleMarkers = visual.markers
    .map((m, index) => ({
      index,
      label: m.label,
      position: Math.max(0, Math.min(1, m.position)),
      hiddenInQuestion: Boolean(m.hiddenInQuestion),
    }))
    .filter((m) => mode === 'answer' || !m.hiddenInQuestion);

  // Sort left-to-right and stagger vertical stem tiers so badges never collide
  const sorted = [...visibleMarkers].sort(
    (a, b) => a.position - b.position || a.index - b.index,
  );
  const tierRightEdges: number[] = [];
  const placed: PlacedMarker[] = [];

  for (const m of sorted) {
    const x = leftX + m.position * lineW;
    const badgeW = Math.max(18, m.label.length * 6.2 + 10);
    const halfW = badgeW / 2;
    const minLeft = x - halfW;
    const maxRight = x + halfW;

    let assignedTier = 0;
    while (
      assignedTier < tierRightEdges.length &&
      tierRightEdges[assignedTier] + 6 > minLeft
    ) {
      assignedTier++;
    }
    tierRightEdges[assignedTier] = maxRight;

    placed.push({
      index: m.index,
      label: m.label,
      position: m.position,
      x,
      badgeW,
      tier: assignedTier,
    });
  }

  const maxTier = placed.reduce((acc, m) => Math.max(acc, m.tier), 0);
  const badgeH = 16;
  const baseStemH = 20;
  const tierStepH = 22;
  const topSpace =
    placed.length > 0 ? baseStemH + maxTier * tierStepH + badgeH / 2 + 10 : 18;
  const axisY = topSpace;
  const viewH = axisY + 38;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${viewW}px` }}
      role="img"
      aria-label={visual.alt}
      data-mode={mode}
    >
      {/* Main probability continuum line */}
      <line
        x1={leftX}
        y1={axisY}
        x2={rightX}
        y2={axisY}
        stroke="#111111"
        strokeWidth={2}
        data-testid="likelihood-axis"
      />

      {/* Five standard anchors: 0, 0.25, 0.5, 0.75, 1 */}
      <g data-testid="likelihood-anchors">
        {ANCHORS.map((a) => {
          const x = leftX + a.pos * lineW;
          const isEndpoint = a.pos === 0 || a.pos === 1;
          return (
            <g key={`anchor-${a.num}`}>
              <line
                x1={x}
                y1={axisY - (isEndpoint ? 6 : 4.5)}
                x2={x}
                y2={axisY + (isEndpoint ? 6 : 4.5)}
                stroke="#111111"
                strokeWidth={isEndpoint ? 1.8 : 1.3}
              />
              <text
                x={x}
                y={axisY + 17}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.6}
                fontWeight={700}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="likelihood-anchor-label"
              >
                {a.label}
              </text>
              <text
                x={x}
                y={axisY + 29}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8}
                fontWeight={600}
                fill="#525252"
                fontFamily={FONT_FAMILY}
                data-testid="likelihood-anchor-num"
              >
                ({a.num})
              </text>
            </g>
          );
        })}
      </g>

      {/* Plotted markers with collision-free staggered stems */}
      <g data-testid="likelihood-markers">
        {placed.map((m) => {
          const stemH = baseStemH + m.tier * tierStepH;
          const badgeCenterY = axisY - stemH;
          const badgeTopY = badgeCenterY - badgeH / 2;
          const badgeBottomY = badgeCenterY + badgeH / 2;

          return (
            <g
              key={`marker-${m.index}`}
              data-testid="likelihood-marker"
              data-tier={m.tier}
              data-position={m.position}
            >
              {/* Stem */}
              <line
                x1={m.x}
                y1={axisY - 3}
                x2={m.x}
                y2={badgeBottomY}
                stroke="#111111"
                strokeWidth={1.2}
                strokeDasharray={m.tier > 0 ? '2.5 1.5' : undefined}
              />
              {/* Point on continuum */}
              <circle
                cx={m.x}
                cy={axisY}
                r={3.2}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={1.1}
              />
              {/* Badge pill */}
              <rect
                x={m.x - m.badgeW / 2}
                y={badgeTopY}
                width={m.badgeW}
                height={badgeH}
                rx={3}
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth={1.25}
              />
              <text
                x={m.x}
                y={badgeCenterY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.8}
                fontWeight={700}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="likelihood-marker-label"
              >
                {m.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
