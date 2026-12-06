import type { QuestionVisual } from '../../engine/types';

export type ShapeGeometryVisual = Extract<
  QuestionVisual,
  { type: 'shape-geometry' }
>;

export interface ShapeGeometrySVGProps {
  visual: ShapeGeometryVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

interface Pt {
  x: number;
  y: number;
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function sub(a: Pt, b: Pt): Pt {
  return { x: a.x - b.x, y: a.y - b.y };
}

function unit(v: Pt): Pt {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}

function dot(a: Pt, b: Pt): number {
  return a.x * b.x + a.y * b.y;
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function mid(a: Pt, b: Pt): Pt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Mathematically accurate vertices for all 10 shapes.
 * Vertex ordering:
 * - Triangles: [bottomLeft, bottomRight, top]
 * - Quads (non-kite): [bottomLeft, bottomRight, topRight, topLeft]
 * - Kite: [bottom, right, top, left]
 */
function getShapeVertices(shape: ShapeGeometryVisual['shape']): Pt[] {
  switch (shape) {
    case 'square':
      return [
        { x: -52, y: 52 },
        { x: 52, y: 52 },
        { x: 52, y: -52 },
        { x: -52, y: -52 },
      ];
    case 'rectangle':
      return [
        { x: -72, y: 42 },
        { x: 72, y: 42 },
        { x: 72, y: -42 },
        { x: -72, y: -42 },
      ];
    case 'parallelogram':
      return [
        { x: -77, y: 38 },
        { x: 43, y: 38 },
        { x: 77, y: -38 },
        { x: -43, y: -38 },
      ];
    case 'rhombus': {
      // Side length 96, interior angle 60°/120°: all 4 sides strictly equal, opposite sides parallel
      const halfH = (96 * Math.sqrt(3)) / 4; // 41.57
      return [
        { x: -72, y: halfH },
        { x: 24, y: halfH },
        { x: 72, y: -halfH },
        { x: -24, y: -halfH },
      ];
    }
    case 'trapezium':
      // Symmetric isosceles trapezium: 1 vertical symmetry line
      return [
        { x: -74, y: 42 },
        { x: 74, y: 42 },
        { x: 42, y: -42 },
        { x: -42, y: -42 },
      ];
    case 'kite':
      // [bottom, right, top, left]: 1 vertical symmetry line
      return [
        { x: 0, y: 64 },
        { x: 48, y: -12 },
        { x: 0, y: -56 },
        { x: -48, y: -12 },
      ];
    case 'equilateral-triangle': {
      const s = 120;
      const h = (s * Math.sqrt(3)) / 2;
      return [
        { x: -s / 2, y: h / 2 },
        { x: s / 2, y: h / 2 },
        { x: 0, y: -h / 2 },
      ];
    }
    case 'isosceles-triangle':
      return [
        { x: -50, y: 54 },
        { x: 50, y: 54 },
        { x: 0, y: -58 },
      ];
    case 'scalene-triangle':
      return [
        { x: -66, y: 48 },
        { x: 66, y: 48 },
        { x: -18, y: -52 },
      ];
    case 'right-triangle':
      // 3-4-5 proportions (120 x 90 x 150), 0 symmetry lines
      return [
        { x: -60, y: 45 },
        { x: 60, y: 45 },
        { x: -60, y: -45 },
      ];
  }
}

function extendSegment(a: Pt, b: Pt, ext = 14): [Pt, Pt] {
  const u = unit(sub(b, a));
  return [
    { x: a.x - u.x * ext, y: a.y - u.y * ext },
    { x: b.x + u.x * ext, y: b.y + u.y * ext },
  ];
}

function getSymmetryLines(
  shape: ShapeGeometryVisual['shape'],
  v: Pt[],
): Array<[Pt, Pt]> {
  switch (shape) {
    case 'square':
      return [
        extendSegment(mid(v[0], v[1]), mid(v[2], v[3])),
        extendSegment(mid(v[1], v[2]), mid(v[3], v[0])),
        extendSegment(v[0], v[2]),
        extendSegment(v[1], v[3]),
      ];
    case 'rectangle':
      return [
        extendSegment(mid(v[0], v[1]), mid(v[2], v[3])),
        extendSegment(mid(v[1], v[2]), mid(v[3], v[0])),
      ];
    case 'rhombus':
      return [extendSegment(v[0], v[2]), extendSegment(v[1], v[3])];
    case 'trapezium':
      return [extendSegment(mid(v[0], v[1]), mid(v[2], v[3]))];
    case 'kite':
      return [extendSegment(v[0], v[2])];
    case 'equilateral-triangle':
      return [
        extendSegment(v[0], mid(v[1], v[2])),
        extendSegment(v[1], mid(v[2], v[0])),
        extendSegment(v[2], mid(v[0], v[1])),
      ];
    case 'isosceles-triangle':
      return [extendSegment(v[2], mid(v[0], v[1]))];
    case 'parallelogram':
    case 'scalene-triangle':
    case 'right-triangle':
      return [];
  }
}

export function ShapeGeometrySVG({
  visual,
  mode = 'question',
}: ShapeGeometrySVGProps) {
  const vertices = getShapeVertices(visual.shape);
  const n = vertices.length;
  const centroid: Pt = {
    x: vertices.reduce((s, p) => s + p.x, 0) / n,
    y: vertices.reduce((s, p) => s + p.y, 0) / n,
  };

  // Precompute edge info
  const edges = vertices.map((a, i) => {
    const b = vertices[(i + 1) % n];
    const len = dist(a, b);
    const u = unit(sub(b, a));
    const m = mid(a, b);
    // Outward normal
    let nx = -u.y;
    let ny = u.x;
    if (nx * (m.x - centroid.x) + ny * (m.y - centroid.y) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return { index: i, a, b, len, u, m, normal: { x: nx, y: ny } };
  });

  // Group congruent sides (equal length within 0.5px)
  const equalTickCounts = new Map<number, number>();
  if (visual.showEqualTicks) {
    const groups: number[][] = [];
    for (const e of edges) {
      const found = groups.find(
        (g) => Math.abs(edges[g[0]].len - e.len) < 0.6,
      );
      if (found) found.push(e.index);
      else groups.push([e.index]);
    }
    let tickMark = 1;
    for (const g of groups) {
      if (g.length >= 2) {
        for (const edgeIdx of g) equalTickCounts.set(edgeIdx, tickMark);
        tickMark += 1;
      }
    }
  }

  // Group parallel edges (|cross| < 0.02)
  const parallelChevronCounts = new Map<number, number>();
  if (visual.showParallelArrows) {
    const groups: number[][] = [];
    for (const e of edges) {
      const found = groups.find((g) => {
        const ref = edges[g[0]].u;
        return Math.abs(ref.x * e.u.y - ref.y * e.u.x) < 0.02;
      });
      if (found) found.push(e.index);
      else groups.push([e.index]);
    }
    let chevMark = 1;
    for (const g of groups) {
      if (g.length >= 2) {
        for (const edgeIdx of g) parallelChevronCounts.set(edgeIdx, chevMark);
        chevMark += 1;
      }
    }
  }

  // Identify 90-degree corners
  const rightAngleVertices = new Set<number>();
  for (let i = 0; i < n; i++) {
    const prev = vertices[(i - 1 + n) % n];
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];
    const u1 = unit(sub(prev, curr));
    const u2 = unit(sub(next, curr));
    if (Math.abs(dot(u1, u2)) < 0.02) {
      rightAngleVertices.add(i);
    }
  }

  const symmetryLines =
    visual.showSymmetryLinesInAnswer && mode === 'answer'
      ? getSymmetryLines(visual.shape, vertices)
      : [];

  const sideLabels = visual.sideLabels ?? [];
  const angleLabels = visual.angleLabels ?? [];
  const showRotationalCallout =
    visual.rotationalOrderInAnswer !== undefined && mode === 'answer';

  // Compute tight viewBox
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const include = (p: Pt, px = 0, py = 0) => {
    minX = Math.min(minX, p.x - px);
    maxX = Math.max(maxX, p.x + px);
    minY = Math.min(minY, p.y - py);
    maxY = Math.max(maxY, p.y + py);
  };

  for (const v of vertices) include(v, 10, 10);
  for (const [p1, p2] of symmetryLines) {
    include(p1, 4, 4);
    include(p2, 4, 4);
  }
  edges.forEach((e, idx) => {
    const lbl = sideLabels[idx];
    if (lbl) {
      const pos = {
        x: e.m.x + e.normal.x * 16,
        y: e.m.y + e.normal.y * 16,
      };
      include(pos, Math.max(12, lbl.length * 3.8), 10);
    }
  });

  const pad = 10;
  const shiftX = -Math.floor(minX - pad);
  const shiftY = -Math.floor(minY - pad);
  const baseW = Math.ceil(maxX + pad) + shiftX;
  const viewW = showRotationalCallout ? Math.max(baseW, 185) : baseW;
  const extraX = (viewW - baseW) / 2;
  const sx = shiftX + extraX;
  const sy = shiftY;
  const baseH = Math.ceil(maxY + pad) + shiftY;
  const viewH = baseH + (showRotationalCallout ? 20 : 0);

  const polygonPoints = vertices
    .map((v) => `${fmt(v.x + sx)},${fmt(v.y + sy)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="shape-geometry"
      data-shape={visual.shape}
      data-mode={mode}
    >
      {/* Main polygon */}
      <polygon
        points={polygonPoints}
        fill="#F4F4F4"
        stroke="#111111"
        strokeWidth={1.8}
        strokeLinejoin="round"
        data-testid="shape-polygon"
      />

      {/* Right-angle corner squares */}
      {visual.showRightAngles &&
        Array.from(rightAngleVertices).map((idx) => {
          const prev = vertices[(idx - 1 + n) % n];
          const curr = vertices[idx];
          const next = vertices[(idx + 1) % n];
          const u1 = unit(sub(prev, curr));
          const u2 = unit(sub(next, curr));
          const s = 11;
          const p1 = { x: curr.x + sx + u1.x * s, y: curr.y + sy + u1.y * s };
          const p2 = {
            x: curr.x + sx + (u1.x + u2.x) * s,
            y: curr.y + sy + (u1.y + u2.y) * s,
          };
          const p3 = { x: curr.x + sx + u2.x * s, y: curr.y + sy + u2.y * s };
          return (
            <path
              key={`ra-${idx}`}
              d={`M ${fmt(p1.x)} ${fmt(p1.y)} L ${fmt(p2.x)} ${fmt(p2.y)} L ${fmt(p3.x)} ${fmt(p3.y)}`}
              fill="none"
              stroke="#111111"
              strokeWidth={1.25}
              data-testid="right-angle-mark"
            />
          );
        })}

      {/* Interior angle arcs & labels */}
      {angleLabels.map((item, idx) => {
        if (!item || idx >= n) return null;
        const prev = vertices[(idx - 1 + n) % n];
        const curr = vertices[idx];
        const next = vertices[(idx + 1) % n];
        const u1 = unit(sub(prev, curr));
        const u2 = unit(sub(next, curr));
        const bisector = unit({ x: u1.x + u2.x, y: u1.y + u2.y });
        const isRight = rightAngleVertices.has(idx);

        const arcR = 17;
        const a1 = { x: curr.x + sx + u1.x * arcR, y: curr.y + sy + u1.y * arcR };
        const a2 = { x: curr.x + sx + u2.x * arcR, y: curr.y + sy + u2.y * arcR };
        // Cross product determines sweep direction for interior arc (< 180 deg)
        const cross = u1.x * u2.y - u1.y * u2.x;
        const sweepFlag = cross >= 0 ? 1 : 0;

        const isHidden = Boolean(item.hiddenInQuestion) && mode !== 'answer';
        const displayLabel = isHidden ? '?' : item.label;
        const labelR = isRight ? 26 : 29;
        const lx = curr.x + sx + bisector.x * labelR;
        const ly = curr.y + sy + bisector.y * labelR;

        return (
          <g key={`ang-${idx}`} data-testid={`angle-vertex-${idx}`}>
            {!isRight && (
              <path
                d={`M ${fmt(a1.x)} ${fmt(a1.y)} A ${arcR} ${arcR} 0 0 ${sweepFlag} ${fmt(a2.x)} ${fmt(a2.y)}`}
                fill="none"
                stroke="#111111"
                strokeWidth={1.2}
                data-testid="angle-arc"
              />
            )}
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={isHidden ? 11.5 : 9.5}
              fontWeight={700}
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth={3}
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily={FONT_FAMILY}
              data-testid="angle-label"
            >
              {displayLabel}
            </text>
          </g>
        );
      })}

      {/* Equal side tick marks */}
      {visual.showEqualTicks &&
        edges.map((e) => {
          const count = equalTickCounts.get(e.index);
          if (!count) return null;
          // Shift slightly along edge if parallel arrows are also shown
          const baseShift = parallelChevronCounts.has(e.index) ? -10 : 0;
          const offsets = count === 1 ? [baseShift] : [baseShift - 3, baseShift + 3];
          return (
            <g key={`ticks-${e.index}`} data-testid="equal-tick">
              {offsets.map((off, tIdx) => {
                const cx = e.m.x + sx + e.u.x * off;
                const cy = e.m.y + sy + e.u.y * off;
                return (
                  <line
                    key={`t-${tIdx}`}
                    x1={cx - e.normal.x * 5}
                    y1={cy - e.normal.y * 5}
                    x2={cx + e.normal.x * 5}
                    y2={cy + e.normal.y * 5}
                    stroke="#111111"
                    strokeWidth={1.4}
                  />
                );
              })}
            </g>
          );
        })}

      {/* Parallel edge chevron arrows */}
      {visual.showParallelArrows &&
        edges.map((e) => {
          const count = parallelChevronCounts.get(e.index);
          if (!count) return null;
          const baseShift = equalTickCounts.has(e.index) ? 10 : 0;
          const offsets = count === 1 ? [baseShift] : [baseShift - 3.5, baseShift + 3.5];
          // Canonicalize arrow direction so parallel edges point the same visual way
          const dirSign =
            e.u.x > 0.01 || (Math.abs(e.u.x) <= 0.01 && e.u.y > 0) ? 1 : -1;
          const ux = e.u.x * dirSign;
          const uy = e.u.y * dirSign;
          return (
            <g key={`par-${e.index}`} data-testid="parallel-arrow">
              {offsets.map((off, cIdx) => {
                const tipX = e.m.x + sx + e.u.x * off + ux * 2.5;
                const tipY = e.m.y + sy + e.u.y * off + uy * 2.5;
                const tail1X = tipX - ux * 5.5 + e.normal.x * 4;
                const tail1Y = tipY - uy * 5.5 + e.normal.y * 4;
                const tail2X = tipX - ux * 5.5 - e.normal.x * 4;
                const tail2Y = tipY - uy * 5.5 - e.normal.y * 4;
                return (
                  <polyline
                    key={`c-${cIdx}`}
                    points={`${fmt(tail1X)},${fmt(tail1Y)} ${fmt(tipX)},${fmt(tipY)} ${fmt(tail2X)},${fmt(tail2Y)}`}
                    fill="none"
                    stroke="#111111"
                    strokeWidth={1.4}
                    strokeLinejoin="miter"
                  />
                );
              })}
            </g>
          );
        })}

      {/* Symmetry lines in answer mode */}
      {symmetryLines.length > 0 && (
        <g data-testid="symmetry-lines">
          {symmetryLines.map(([p1, p2], idx) => (
            <line
              key={`sym-${idx}`}
              x1={p1.x + sx}
              y1={p1.y + sy}
              x2={p2.x + sx}
              y2={p2.y + sy}
              stroke="#111111"
              strokeWidth={1.35}
              strokeDasharray="4 3"
              data-testid="symmetry-line"
            />
          ))}
        </g>
      )}

      {/* Side labels at outward normal midpoints */}
      {edges.map((e, idx) => {
        const lbl = sideLabels[idx];
        if (!lbl) return null;
        const lx = e.m.x + sx + e.normal.x * 16;
        const ly = e.m.y + sy + e.normal.y * 16;
        return (
          <text
            key={`side-${idx}`}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={10}
            fontWeight={600}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={FONT_FAMILY}
            data-testid="side-label"
          >
            {lbl}
          </text>
        );
      })}

      {/* Rotational symmetry callout in answer mode */}
      {showRotationalCallout && (
        <text
          x={viewW / 2}
          y={viewH - 7}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={600}
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="rotational-symmetry-callout"
        >
          {`Rotational symmetry: order ${visual.rotationalOrderInAnswer}`}
        </text>
      )}
    </svg>
  );
}
