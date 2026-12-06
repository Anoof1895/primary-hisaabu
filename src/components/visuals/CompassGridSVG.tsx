import type { QuestionVisual } from '../../engine/types';

export type CompassGridVisual = Extract<
  QuestionVisual,
  { type: 'compass-grid' }
>;

export interface CompassGridSVGProps {
  visual: CompassGridVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function buildStarPoints(cx: number, cy: number, outerR = 5.5, innerR = 2.4): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${fmt(cx + r * Math.cos(angle))},${fmt(cy + r * Math.sin(angle))}`);
  }
  return pts.join(' ');
}

function buildArrowhead(
  tipX: number,
  tipY: number,
  ux: number,
  uy: number,
  length = 7,
  halfWidth = 3.2,
): string {
  const px = -uy;
  const py = ux;
  const baseX = tipX - length * ux;
  const baseY = tipY - length * uy;
  return `${fmt(tipX)},${fmt(tipY)} ${fmt(baseX + halfWidth * px)},${fmt(baseY + halfWidth * py)} ${fmt(baseX - halfWidth * px)},${fmt(baseY - halfWidth * py)}`;
}

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function boxesOverlap(a: Box, b: Box): boolean {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

export function CompassGridSVG({
  visual,
  mode = 'question',
}: CompassGridSVGProps) {
  const cols = Math.max(2, Math.floor(visual.cols));
  const rows = Math.max(2, Math.floor(visual.rows));
  const cellSize = Math.min(28, Math.max(20, Math.floor(148 / Math.max(cols, rows))));

  const gridW = cols * cellSize;
  const gridH = rows * cellSize;
  const gridLeft = 26;
  const gridTop = 14;
  const compassGap = 18;
  const compassPanelW = 108;

  const viewW = gridLeft + gridW + compassGap + compassPanelW;
  const viewH = Math.max(gridTop + gridH + 24, 126);

  // Convert 1-indexed (col, row) with (1,1) at bottom-left to SVG cell center
  const cellCenter = (col: number, row: number) => ({
    x: gridLeft + (col - 0.5) * cellSize,
    y: gridTop + (rows - row + 0.5) * cellSize,
  });

  // Collision-aware landmark label placement
  const placedBoxes: Box[] = [];
  const landmarkMarkers = visual.landmarks.map((lm) => {
    const pt = cellCenter(lm.col, lm.row);
    // Reserve small box around the marker dot/star itself
    placedBoxes.push({
      x1: pt.x - 5,
      y1: pt.y - 5,
      x2: pt.x + 5,
      y2: pt.y + 5,
    });
    return { ...lm, pt };
  });

  const landmarkPlacements = landmarkMarkers.map((lm) => {
    const estW = Math.max(20, lm.name.length * 5.2);
    const estH = 11;
    const candidates: Array<{
      x: number;
      y: number;
      anchor: 'start' | 'middle' | 'end';
    }> = [
      { x: lm.pt.x, y: lm.pt.y - 10, anchor: 'middle' },
      { x: lm.pt.x, y: lm.pt.y + 11, anchor: 'middle' },
      { x: lm.pt.x + 8, y: lm.pt.y, anchor: 'start' },
      { x: lm.pt.x - 8, y: lm.pt.y, anchor: 'end' },
    ];

    let chosen = candidates[0];
    let bestScore = Infinity;

    for (const c of candidates) {
      const bx1 =
        c.anchor === 'start'
          ? c.x
          : c.anchor === 'end'
            ? c.x - estW
            : c.x - estW / 2;
      const bx2 = bx1 + estW;
      const by1 = c.y - estH / 2;
      const by2 = c.y + estH / 2;
      const box: Box = { x1: bx1, y1: by1, x2: bx2, y2: by2 };

      let penalty = 0;
      if (bx1 < gridLeft - 4) penalty += 10;
      if (bx2 > gridLeft + gridW + 6) penalty += 10;
      if (by1 < 2) penalty += 10;
      if (by2 > gridTop + gridH + 4) penalty += 10;
      for (const existing of placedBoxes) {
        if (boxesOverlap(box, existing)) penalty += 5;
      }
      if (penalty < bestScore) {
        bestScore = penalty;
        chosen = c;
      }
    }

    const bx1 =
      chosen.anchor === 'start'
        ? chosen.x
        : chosen.anchor === 'end'
          ? chosen.x - estW
          : chosen.x - estW / 2;
    placedBoxes.push({
      x1: bx1,
      y1: chosen.y - estH / 2,
      x2: bx1 + estW,
      y2: chosen.y + estH / 2,
    });

    return { ...lm, labelPos: chosen };
  });

  // Compass rose geometry to the right of the grid
  const compassCx = gridLeft + gridW + compassGap + compassPanelW / 2;
  const compassCy = gridTop + gridH / 2;
  const cardR = 25;
  const interR = 16;
  const labelR = 36;

  const directions: Array<{
    label: string;
    bearingDeg: number;
    cardinal: boolean;
  }> = [
    { label: 'N', bearingDeg: 0, cardinal: true },
    { label: 'NE', bearingDeg: 45, cardinal: false },
    { label: 'E', bearingDeg: 90, cardinal: true },
    { label: 'SE', bearingDeg: 135, cardinal: false },
    { label: 'S', bearingDeg: 180, cardinal: true },
    { label: 'SW', bearingDeg: 225, cardinal: false },
    { label: 'W', bearingDeg: 270, cardinal: true },
    { label: 'NW', bearingDeg: 315, cardinal: false },
  ];

  // Qibla arrow: ~298 deg compass bearing (WNW from Maldives)
  const qiblaBearingRad = (298 * Math.PI) / 180;
  const qUx = Math.sin(qiblaBearingRad);
  const qUy = -Math.cos(qiblaBearingRad);
  const qLen = 28;
  const qTipX = compassCx + qUx * qLen;
  const qTipY = compassCy + qUy * qLen;

  const route = visual.highlightRoute ?? [];
  const routePoints = route
    .map(([c, r]) => {
      const p = cellCenter(c, r);
      return `${fmt(p.x)},${fmt(p.y)}`;
    })
    .join(' ');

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
      {/* Numbered grid */}
      <g data-testid="compass-grid">
        <rect
          x={gridLeft}
          y={gridTop}
          width={gridW}
          height={gridH}
          fill="#FFFFFF"
          stroke="#111111"
          strokeWidth={1.5}
        />
        {Array.from({ length: cols - 1 }, (_, i) => {
          const x = gridLeft + (i + 1) * cellSize;
          return (
            <line
              key={`v-${i}`}
              x1={x}
              y1={gridTop}
              x2={x}
              y2={gridTop + gridH}
              stroke="#CCCCCC"
              strokeWidth={0.9}
            />
          );
        })}
        {Array.from({ length: rows - 1 }, (_, i) => {
          const y = gridTop + (i + 1) * cellSize;
          return (
            <line
              key={`h-${i}`}
              x1={gridLeft}
              y1={y}
              x2={gridLeft + gridW}
              y2={y}
              stroke="#CCCCCC"
              strokeWidth={0.9}
            />
          );
        })}

        {/* Column numbers 1..cols along bottom */}
        {Array.from({ length: cols }, (_, i) => (
          <text
            key={`col-${i + 1}`}
            x={gridLeft + (i + 0.5) * cellSize}
            y={gridTop + gridH + 12}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={9}
            fontWeight={600}
            fill="#111111"
            fontFamily={FONT_FAMILY}
            data-testid="grid-col-label"
          >
            {i + 1}
          </text>
        ))}

        {/* Row numbers 1..rows along left (bottom-to-top) */}
        {Array.from({ length: rows }, (_, i) => {
          const rowNum = i + 1;
          return (
            <text
              key={`row-${rowNum}`}
              x={gridLeft - 10}
              y={gridTop + (rows - rowNum + 0.5) * cellSize}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={9}
              fontWeight={600}
              fill="#111111"
              fontFamily={FONT_FAMILY}
              data-testid="grid-row-label"
            >
              {rowNum}
            </text>
          );
        })}
      </g>

      {/* Highlight route */}
      {route.length >= 2 && (
        <polyline
          points={routePoints}
          fill="none"
          stroke="#111111"
          strokeWidth={2}
          strokeDasharray="4 2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          data-testid="compass-route"
        />
      )}

      {/* Landmarks */}
      <g data-testid="compass-landmarks">
        {landmarkPlacements.map((lm, idx) => (
          <g key={`lm-${idx}`} data-testid={`landmark-${idx}`}>
            {lm.marker === 'star' ? (
              <polygon
                points={buildStarPoints(lm.pt.x, lm.pt.y)}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={0.8}
                data-marker="star"
              />
            ) : (
              <circle
                cx={lm.pt.x}
                cy={lm.pt.y}
                r={3.5}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={1}
                data-marker="dot"
              />
            )}
            <text
              x={lm.labelPos.x}
              y={lm.labelPos.y}
              textAnchor={lm.labelPos.anchor}
              dominantBaseline="central"
              fontSize={8.5}
              fontWeight={600}
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth={3}
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily={FONT_FAMILY}
              data-testid="landmark-label"
            >
              {lm.name}
            </text>
          </g>
        ))}
      </g>

      {/* 8-point compass rose */}
      <g data-testid="compass-rose">
        <circle
          cx={compassCx}
          cy={compassCy}
          r={cardR + 2}
          fill="#FAFAFA"
          stroke="#CCCCCC"
          strokeWidth={0.9}
        />

        {directions.map((dir) => {
          const rad = (dir.bearingDeg * Math.PI) / 180;
          const dx = Math.sin(rad);
          const dy = -Math.cos(rad);
          const r = dir.cardinal ? cardR : interR;
          const tipX = compassCx + dx * r;
          const tipY = compassCy + dy * r;
          const lx = compassCx + dx * labelR;
          const ly = compassCy + dy * labelR;

          // Build subtle diamond needle for cardinal points
          const perpX = -dy;
          const perpY = dx;
          const halfW = dir.cardinal ? 3.2 : 1.8;

          return (
            <g key={dir.label}>
              {dir.cardinal ? (
                <polygon
                  points={`${fmt(compassCx)},${fmt(compassCy)} ${fmt(compassCx + perpX * halfW)},${fmt(compassCy + perpY * halfW)} ${fmt(tipX)},${fmt(tipY)} ${fmt(compassCx - perpX * halfW)},${fmt(compassCy - perpY * halfW)}`}
                  fill={dir.label === 'N' ? '#111111' : '#FFFFFF'}
                  stroke="#111111"
                  strokeWidth={1}
                />
              ) : (
                <line
                  x1={compassCx}
                  y1={compassCy}
                  x2={tipX}
                  y2={tipY}
                  stroke="#555555"
                  strokeWidth={1}
                />
              )}
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={dir.cardinal ? 8.8 : 7.2}
                fontWeight={dir.label === 'N' ? 800 : dir.cardinal ? 700 : 500}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="compass-dir-label"
              >
                {dir.label}
              </text>
            </g>
          );
        })}

        <circle cx={compassCx} cy={compassCy} r={2.2} fill="#111111" />

        {/* Optional Qibla (WNW) arrow in answer mode */}
        {visual.showQiblaArrowInAnswer && mode === 'answer' && (
          <g data-testid="qibla-arrow">
            <line
              x1={compassCx}
              y1={compassCy}
              x2={qTipX - qUx * 4}
              y2={qTipY - qUy * 4}
              stroke="#111111"
              strokeWidth={2}
            />
            <polygon
              points={buildArrowhead(qTipX, qTipY, qUx, qUy, 7.5, 3.5)}
              fill="#111111"
            />
            <text
              x={compassCx}
              y={compassCy + labelR + 14}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={8.2}
              fontWeight={700}
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth={2.5}
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily={FONT_FAMILY}
              data-testid="qibla-label"
            >
              Qibla (WNW)
            </text>
          </g>
        )}
      </g>
    </svg>
  );
}
