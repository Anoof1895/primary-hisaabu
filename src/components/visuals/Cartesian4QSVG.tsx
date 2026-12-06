import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type Cartesian4QVisual = Extract<
  QuestionVisual,
  { type: 'cartesian-4q' }
>;

export interface Cartesian4QSVGProps {
  visual: Cartesian4QVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function boxesOverlap(a: Box, b: Box, gap = 0): boolean {
  return (
    a.x1 - gap < b.x2 &&
    a.x2 + gap > b.x1 &&
    a.y1 - gap < b.y2 &&
    a.y2 + gap > b.y1
  );
}

function overlapArea(a: Box, b: Box, gap = 0): number {
  const ox = Math.min(a.x2 + gap, b.x2) - Math.max(a.x1 - gap, b.x1);
  const oy = Math.min(a.y2 + gap, b.y2) - Math.max(a.y1 - gap, b.y1);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

function makeTextBox(
  text: string,
  x: number,
  y: number,
  fontSize: number,
  anchor: 'start' | 'middle' | 'end',
): Box {
  // Generous width/height estimate matching Chromium IBM Plex Sans line-box metrics
  const charW = fontSize * 0.64;
  const w = Math.max(fontSize * 0.72, text.length * charW + 2);
  const h = fontSize * 1.32;
  const x1 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return {
    x1,
    y1: y - h / 2,
    x2: x1 + w,
    y2: y + h / 2,
  };
}

export function Cartesian4QSVG({
  visual,
  mode = 'question',
}: Cartesian4QSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `cartesian-4q-clip-${safeId}`;

  const maxX = Math.max(2, Math.min(8, Math.floor(visual.maxX ?? 5)));
  const maxY = Math.max(2, Math.min(8, Math.floor(visual.maxY ?? 5)));
  // Keep grid step >= 21 so X-axis -1, Y-axis -1, and Origin 0 never collide
  const step = Math.min(
    24,
    Math.max(21, Math.floor(252 / (2 * Math.max(maxX, maxY)))),
  );

  const halfW = maxX * step;
  const halfH = maxY * step;

  const padLeft = 28;
  const padRight = 32;
  const padTop = 26;
  const padBottom = 26;

  const originX = padLeft + halfW;
  const originY = padTop + halfH;
  const viewW = padLeft + halfW * 2 + padRight;
  const viewH = padTop + halfH * 2 + padBottom;

  const gridLeft = originX - halfW;
  const gridRight = originX + halfW;
  const gridTop = originY - halfH;
  const gridBottom = originY + halfH;

  const toSvg = (x: number, y: number) => ({
    x: originX + x * step,
    y: originY - y * step,
  });

  const hasAnswerOnly = visual.points.some((p) => p.plotInAnswerOnly);
  const visiblePoints = visual.points.filter(
    (p) => !p.plotInAnswerOnly || mode === 'answer',
  );
  const shouldConnect =
    Boolean(visual.connectPoints) &&
    visiblePoints.length >= 2 &&
    (!hasAnswerOnly || mode === 'answer');

  const connectPolyline = visiblePoints
    .map((p) => {
      const pt = toSvg(p.x, p.y);
      return `${fmt(pt.x)},${fmt(pt.y)}`;
    })
    .join(' ');

  // Deduplicate closing vertices (e.g. polygon returning to start with empty label)
  const uniquePoints: typeof visiblePoints = [];
  const seenCoords = new Set<string>();
  for (const pt of visiblePoints) {
    const coordKey = `${pt.x},${pt.y}`;
    if (seenCoords.has(coordKey)) {
      continue;
    }
    seenCoords.add(coordKey);
    uniquePoints.push(pt);
  }

  const xTicks: number[] = [];
  for (let v = -maxX; v <= maxX; v += 1) {
    if (v !== 0) xTicks.push(v);
  }
  const yTicks: number[] = [];
  for (let v = -maxY; v <= maxY; v += 1) {
    if (v !== 0) yTicks.push(v);
  }

  const arrowExt = 9;
  const tickFontSize = 7.2;
  const xTickY = originY + 8.5;
  const yTickX = originX - 5.5;
  const originLabelX = originX - 5;
  const originLabelY = originY + 8.5;

  // Register all fixed text elements and point dots as obstacles for collision-free placement
  const obstacles: Box[] = [
    // Axis labels x and y
    makeTextBox('x', gridRight + arrowExt + 10, originY, 10.5, 'middle'),
    makeTextBox('y', originX, gridTop - arrowExt - 9, 10.5, 'middle'),
    // Origin 0
    makeTextBox('0', originLabelX, originLabelY, 7.2, 'end'),
  ];

  for (const v of xTicks) {
    obstacles.push(
      makeTextBox(String(v), originX + v * step, xTickY, tickFontSize, 'middle'),
    );
  }
  for (const v of yTicks) {
    obstacles.push(
      makeTextBox(String(v), yTickX, originY - v * step, tickFontSize, 'end'),
    );
  }

  const pointDotBoxes: Box[] = uniquePoints.map((pt) => {
    const pos = toSvg(pt.x, pt.y);
    return { x1: pos.x - 5, y1: pos.y - 5, x2: pos.x + 5, y2: pos.y + 5 };
  });

  // Choose clean outer-corner positions for quadrant Roman numerals avoiding point dots
  const quadrantCandidates: Array<{
    label: string;
    options: Array<{ x: number; y: number }>;
  }> = [
    {
      label: 'I',
      options: [
        { x: gridRight - 9, y: gridTop + 9 },
        { x: gridRight - 9, y: gridTop + step + 9 },
        { x: gridRight - step - 9, y: gridTop + 9 },
      ],
    },
    {
      label: 'II',
      options: [
        { x: gridLeft + 10, y: gridTop + 9 },
        { x: gridLeft + 10, y: gridTop + step + 9 },
        { x: gridLeft + step + 10, y: gridTop + 9 },
      ],
    },
    {
      label: 'III',
      options: [
        { x: gridLeft + 11, y: gridBottom - 9 },
        { x: gridLeft + 11, y: gridBottom - step - 9 },
        { x: gridLeft + step + 11, y: gridBottom - 9 },
      ],
    },
    {
      label: 'IV',
      options: [
        { x: gridRight - 11, y: gridBottom - 9 },
        { x: gridRight - 11, y: gridBottom - step - 9 },
        { x: gridRight - step - 11, y: gridBottom - 9 },
      ],
    },
  ];

  const placedQuadrants = visual.showQuadrantLabels
    ? quadrantCandidates.map((q) => {
        let best = q.options[0];
        let bestScore = Infinity;
        for (const opt of q.options) {
          const box = makeTextBox(q.label, opt.x, opt.y, 8.5, 'middle');
          let score = 0;
          for (const dot of pointDotBoxes) {
            score += overlapArea(box, dot, 3) * 10;
          }
          for (const obs of obstacles) {
            score += overlapArea(box, obs, 2) * 10;
          }
          if (score < bestScore) {
            bestScore = score;
            best = opt;
          }
          if (score === 0) break;
        }
        obstacles.push(makeTextBox(q.label, best.x, best.y, 8.5, 'middle'));
        return { label: q.label, x: best.x, y: best.y };
      })
    : [];

  // Place each plotted point label using collision-free obstacle avoidance
  const pointLabelFontSize = 8.2;
  const placedPoints = uniquePoints.map((pt) => {
    const pos = toSvg(pt.x, pt.y);
    const trimmedLabel = pt.label.trim();
    const displayText =
      trimmedLabel.length === 0
        ? ''
        : pt.plotInAnswerOnly && mode === 'answer' && !trimmedLabel.includes('(')
          ? `${trimmedLabel} (${pt.x}, ${pt.y})`
          : trimmedLabel;

    if (!displayText) {
      return { pt, pos, displayText: '', lx: pos.x, ly: pos.y, anchor: 'start' as const };
    }

    // Prefer offsets pointing away from axes and edges
    const preferLeft = pt.x >= maxX - 1 || (pt.x < 0 && pt.x >= -2);
    const preferBelow = pt.y >= maxY - 1 || (pt.y < 0 && pt.y >= -1);

    const candidateDefs: Array<{
      dx: number;
      dy: number;
      anchor: 'start' | 'middle' | 'end';
      bias: number;
    }> = [
      { dx: 6, dy: -8, anchor: 'start', bias: (preferLeft ? 2 : 0) + (preferBelow ? 2 : 0) },
      { dx: -6, dy: -8, anchor: 'end', bias: (!preferLeft ? 2 : 0) + (preferBelow ? 2 : 0) },
      { dx: 6, dy: 9, anchor: 'start', bias: (preferLeft ? 2 : 0) + (!preferBelow ? 2 : 0) },
      { dx: -6, dy: 9, anchor: 'end', bias: (!preferLeft ? 2 : 0) + (!preferBelow ? 2 : 0) },
      { dx: 0, dy: -10, anchor: 'middle', bias: preferBelow ? 3 : 1 },
      { dx: 0, dy: 11, anchor: 'middle', bias: !preferBelow ? 3 : 1 },
      { dx: 7, dy: 0, anchor: 'start', bias: preferLeft ? 3 : 1.5 },
      { dx: -7, dy: 0, anchor: 'end', bias: !preferLeft ? 3 : 1.5 },
      // Secondary slightly further offsets as fallback for dense clusters
      { dx: 6, dy: -14, anchor: 'start', bias: 4 },
      { dx: -6, dy: -14, anchor: 'end', bias: 4 },
      { dx: 6, dy: 15, anchor: 'start', bias: 4 },
      { dx: -6, dy: 15, anchor: 'end', bias: 4 },
    ];

    candidateDefs.sort((a, b) => a.bias - b.bias);

    let best = { lx: pos.x + 6, ly: pos.y - 8, anchor: 'start' as 'start' | 'middle' | 'end' };
    let bestCost = Infinity;

    for (const c of candidateDefs) {
      const lx = pos.x + c.dx;
      const ly = pos.y + c.dy;
      const box = makeTextBox(displayText, lx, ly, pointLabelFontSize, c.anchor);

      let cost = c.bias * 0.2;

      // Hard penalty for clipping outside SVG viewBox
      if (box.x1 < 3) cost += (3 - box.x1) * 200;
      if (box.x2 > viewW - 3) cost += (box.x2 - (viewW - 3)) * 200;
      if (box.y1 < 3) cost += (3 - box.y1) * 200;
      if (box.y2 > viewH - 3) cost += (box.y2 - (viewH - 3)) * 200;

      // Strong penalty for overlapping any text obstacle (ticks, origin, quadrants, other point labels)
      for (const obs of obstacles) {
        if (boxesOverlap(box, obs, 2)) {
          cost += 120 + overlapArea(box, obs, 2) * 15;
        }
      }

      // Penalty for overlapping any plotted point dot
      for (const dot of pointDotBoxes) {
        if (boxesOverlap(box, dot, 1)) {
          cost += 80 + overlapArea(box, dot, 1) * 10;
        }
      }

      // Soft preference not to straddle the thick x or y axis lines
      if (box.x1 < originX + 1.5 && box.x2 > originX - 1.5) cost += 6;
      if (box.y1 < originY + 1.5 && box.y2 > originY - 1.5) cost += 6;

      if (cost < bestCost) {
        bestCost = cost;
        best = { lx, ly, anchor: c.anchor };
      }
    }

    obstacles.push(
      makeTextBox(displayText, best.lx, best.ly, pointLabelFontSize, best.anchor),
    );

    return { pt, pos, displayText, lx: best.lx, ly: best.ly, anchor: best.anchor };
  });

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 320)}px` }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="cartesian-4q"
      data-mode={mode}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={gridLeft - 1}
            y={gridTop - 1}
            width={halfW * 2 + 2}
            height={halfH * 2 + 2}
          />
        </clipPath>
      </defs>

      {/* Light 4-quadrant gridlines */}
      <g data-testid="cartesian-4q-grid" clipPath={`url(#${clipId})`}>
        {xTicks.map((v) => {
          const x = originX + v * step;
          return (
            <line
              key={`gx-${v}`}
              x1={x}
              y1={gridTop}
              x2={x}
              y2={gridBottom}
              stroke="#D4D4D4"
              strokeWidth={0.85}
            />
          );
        })}
        {yTicks.map((v) => {
          const y = originY - v * step;
          return (
            <line
              key={`gy-${v}`}
              x1={gridLeft}
              y1={y}
              x2={gridRight}
              y2={y}
              stroke="#D4D4D4"
              strokeWidth={0.85}
            />
          );
        })}
      </g>

      {/* Optional subtle quadrant Roman numerals */}
      {placedQuadrants.length > 0 && (
        <g data-testid="cartesian-4q-quadrants">
          {placedQuadrants.map((q) => (
            <text
              key={q.label}
              x={q.x}
              y={q.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={8.5}
              fontWeight={600}
              fill="#737373"
              fontFamily={FONT_FAMILY}
            >
              {q.label}
            </text>
          ))}
        </g>
      )}

      {/* Bold centered x and y axes with arrowheads on all 4 ends */}
      <g data-testid="cartesian-4q-axes">
        {/* X-axis */}
        <line
          x1={gridLeft - arrowExt}
          y1={originY}
          x2={gridRight + arrowExt}
          y2={originY}
          stroke="#111111"
          strokeWidth={1.8}
        />
        <polygon
          points={`${fmt(gridRight + arrowExt + 4)},${fmt(originY)} ${fmt(gridRight + arrowExt - 2.5)},${fmt(originY - 3.2)} ${fmt(gridRight + arrowExt - 2.5)},${fmt(originY + 3.2)}`}
          fill="#111111"
        />
        <polygon
          points={`${fmt(gridLeft - arrowExt - 4)},${fmt(originY)} ${fmt(gridLeft - arrowExt + 2.5)},${fmt(originY - 3.2)} ${fmt(gridLeft - arrowExt + 2.5)},${fmt(originY + 3.2)}`}
          fill="#111111"
        />

        {/* Y-axis */}
        <line
          x1={originX}
          y1={gridBottom + arrowExt}
          x2={originX}
          y2={gridTop - arrowExt}
          stroke="#111111"
          strokeWidth={1.8}
        />
        <polygon
          points={`${fmt(originX)},${fmt(gridTop - arrowExt - 4)} ${fmt(originX - 3.2)},${fmt(gridTop - arrowExt + 2.5)} ${fmt(originX + 3.2)},${fmt(gridTop - arrowExt + 2.5)}`}
          fill="#111111"
        />
        <polygon
          points={`${fmt(originX)},${fmt(gridBottom + arrowExt + 4)} ${fmt(originX - 3.2)},${fmt(gridBottom + arrowExt - 2.5)} ${fmt(originX + 3.2)},${fmt(gridBottom + arrowExt - 2.5)}`}
          fill="#111111"
        />

        {/* Axis labels x and y */}
        <text
          x={gridRight + arrowExt + 10}
          y={originY}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={10.5}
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
          y={gridTop - arrowExt - 9}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={10.5}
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
          x={originLabelX}
          y={originLabelY}
          textAnchor="end"
          dominantBaseline="central"
          fontSize={tickFontSize}
          fontWeight={600}
          fill="#111111"
          stroke="#FFFFFF"
          strokeWidth={2.5}
          paintOrder="stroke"
          fontFamily={FONT_FAMILY}
          data-testid="origin-label"
        >
          0
        </text>

        {/* X ticks (-maxX..+maxX) */}
        {xTicks.map((v) => {
          const x = originX + v * step;
          return (
            <g key={`tx-${v}`}>
              <line
                x1={x}
                y1={originY - 2.4}
                x2={x}
                y2={originY + 2.4}
                stroke="#111111"
                strokeWidth={1.15}
              />
              <text
                x={x}
                y={xTickY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={tickFontSize}
                fontWeight={600}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={2.5}
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="x-tick-label"
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Y ticks (-maxY..+maxY) */}
        {yTicks.map((v) => {
          const y = originY - v * step;
          return (
            <g key={`ty-${v}`}>
              <line
                x1={originX - 2.4}
                y1={y}
                x2={originX + 2.4}
                y2={y}
                stroke="#111111"
                strokeWidth={1.15}
              />
              <text
                x={yTickX}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={tickFontSize}
                fontWeight={600}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={2.5}
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="y-tick-label"
              >
                {v}
              </text>
            </g>
          );
        })}
      </g>

      {/* Optional connecting polyline */}
      {shouldConnect && (
        <polyline
          points={connectPolyline}
          fill="none"
          stroke="#111111"
          strokeWidth={1.45}
          strokeLinejoin="round"
          data-testid="cartesian-4q-connect-line"
        />
      )}

      {/* Plotted points */}
      <g data-testid="cartesian-4q-points">
        {placedPoints.map(({ pos, displayText, lx, ly, anchor }, idx) => (
          <g key={`pt-${idx}`} data-testid="cartesian-4q-point">
            <circle
              cx={pos.x}
              cy={pos.y}
              r={3.5}
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth={1}
            />
            {displayText && (
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="central"
                fontSize={pointLabelFontSize}
                fontWeight={700}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
                data-testid="cartesian-4q-point-label"
              >
                {displayText}
              </text>
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
