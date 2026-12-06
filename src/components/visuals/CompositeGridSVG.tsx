import type { QuestionVisual } from '../../engine/types';

export type CompositeGridVisual = Extract<
  QuestionVisual,
  { type: 'composite-grid' }
>;

export interface CompositeGridSVGProps {
  visual: CompositeGridVisual;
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

function renderHaloText(
  key: string,
  x: number,
  y: number,
  text: string,
  opts?: {
    testId?: string;
    anchor?: 'start' | 'middle' | 'end';
    fontSize?: number;
    bold?: boolean;
    missing?: boolean;
  },
) {
  const isMissing = opts?.missing ?? text.trim() === '?';
  return (
    <text
      key={key}
      x={x}
      y={y}
      textAnchor={opts?.anchor ?? 'middle'}
      dominantBaseline="central"
      fontSize={isMissing ? (opts?.fontSize ?? 12.5) : (opts?.fontSize ?? 10.5)}
      fontWeight={isMissing || opts?.bold ? 700 : 600}
      fill="#111111"
      stroke="#FFFFFF"
      strokeWidth={3.2}
      strokeLinejoin="round"
      paintOrder="stroke"
      fontFamily={FONT_FAMILY}
      data-testid={opts?.testId ?? 'dimension-label'}
      data-missing={isMissing ? 'true' : undefined}
    >
      {text}
    </text>
  );
}

function renderUnitGrid(visual: CompositeGridVisual) {
  const cols = Math.max(1, Math.floor(visual.gridCols ?? 6));
  const rows = Math.max(1, Math.floor(visual.gridRows ?? 4));
  const cellSize = Math.min(26, Math.max(16, Math.floor(220 / Math.max(cols, rows))));

  const gridW = cols * cellSize;
  const gridH = rows * cellSize;
  const padX = 14;
  const padTop = 10;
  const unitLabelH = visual.unitLabel ? 22 : 10;
  const viewW = Math.max(140, gridW + padX * 2);
  const viewH = padTop + gridH + unitLabelH;
  const startX = (viewW - gridW) / 2;
  const startY = padTop;

  const shadedSet = new Set(
    (visual.shadedCells ?? []).map(([c, r]) => `${c},${r}`),
  );

  const halfCells = visual.halfCells ?? [];

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-variant="unit-grid"
    >
      {/* Base grid cells */}
      <g data-testid="unit-grid-cells">
        {Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => {
            const isShaded = shadedSet.has(`${c},${r}`);
            return (
              <rect
                key={`cell-${c}-${r}`}
                x={startX + c * cellSize}
                y={startY + r * cellSize}
                width={cellSize}
                height={cellSize}
                fill={isShaded ? '#CCCCCC' : '#FFFFFF'}
                stroke="#111111"
                strokeWidth={0.85}
                data-testid={isShaded ? 'shaded-cell' : 'grid-cell'}
                data-col={c}
                data-row={r}
              />
            );
          }),
        )}
      </g>

      {/* Half-square diagonal triangles */}
      {halfCells.length > 0 && (
        <g data-testid="half-cells">
          {halfCells.map(([c, r, corner], idx) => {
            if (c < 0 || c >= cols || r < 0 || r >= rows) return null;
            const x = startX + c * cellSize;
            const y = startY + r * cellSize;
            const s = cellSize;

            let points: string;
            let h1: Pt;
            let h2: Pt;

            switch (corner) {
              case 'tl':
                points = `${fmt(x)},${fmt(y)} ${fmt(x + s)},${fmt(y)} ${fmt(x)},${fmt(y + s)}`;
                h1 = { x: x + s, y };
                h2 = { x, y: y + s };
                break;
              case 'tr':
                points = `${fmt(x)},${fmt(y)} ${fmt(x + s)},${fmt(y)} ${fmt(x + s)},${fmt(y + s)}`;
                h1 = { x, y };
                h2 = { x: x + s, y: y + s };
                break;
              case 'bl':
                points = `${fmt(x)},${fmt(y)} ${fmt(x)},${fmt(y + s)} ${fmt(x + s)},${fmt(y + s)}`;
                h1 = { x, y };
                h2 = { x: x + s, y: y + s };
                break;
              case 'br':
                points = `${fmt(x + s)},${fmt(y)} ${fmt(x + s)},${fmt(y + s)} ${fmt(x)},${fmt(y + s)}`;
                h1 = { x: x + s, y };
                h2 = { x, y: y + s };
                break;
            }

            return (
              <g key={`half-${c}-${r}-${corner}-${idx}`} data-testid="half-cell" data-corner={corner}>
                <polygon
                  points={points}
                  fill="#CCCCCC"
                  stroke="#111111"
                  strokeWidth={0.85}
                />
                <line
                  x1={h1.x}
                  y1={h1.y}
                  x2={h2.x}
                  y2={h2.y}
                  stroke="#111111"
                  strokeWidth={1.15}
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Crisp outer border */}
      <rect
        x={startX}
        y={startY}
        width={gridW}
        height={gridH}
        fill="none"
        stroke="#111111"
        strokeWidth={1.6}
      />

      {/* Optional unit label */}
      {visual.unitLabel && (
        <text
          x={viewW / 2}
          y={startY + gridH + 14}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={9.5}
          fontWeight={500}
          fill="#333333"
          fontFamily={FONT_FAMILY}
          data-testid="unit-label"
        >
          {visual.unitLabel}
        </text>
      )}
    </svg>
  );
}

function renderDimensionedRectangle(visual: CompositeGridVisual) {
  const dims = visual.dimensions ?? {};
  const topLabel = dims.top ?? dims.length;
  const rightLabel = dims.right ?? dims.width;
  const bottomLabel = dims.bottom;
  const leftLabel = dims.left;

  const rectW = 156;
  const rectH = 84;
  const x0 = leftLabel ? 56 : 24;
  const y0 = topLabel ? 26 : 16;
  const rightPad = rightLabel ? 56 : 24;
  const bottomPad = bottomLabel ? 26 : visual.unitLabel ? 26 : 16;

  const viewW = x0 + rectW + rightPad;
  const viewH = y0 + rectH + bottomPad + (bottomLabel && visual.unitLabel ? 16 : 0);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-variant="dimensioned"
      data-shape="rectangle"
    >
      <rect
        x={x0}
        y={y0}
        width={rectW}
        height={rectH}
        fill="#F4F4F4"
        stroke="#111111"
        strokeWidth={1.8}
        data-testid="dimensioned-rectangle"
      />

      {topLabel && renderHaloText('top', x0 + rectW / 2, y0 - 12, topLabel)}
      {bottomLabel &&
        renderHaloText('bottom', x0 + rectW / 2, y0 + rectH + 13, bottomLabel)}
      {leftLabel &&
        renderHaloText('left', x0 - 10, y0 + rectH / 2, leftLabel, {
          anchor: 'end',
        })}
      {rightLabel &&
        renderHaloText('right', x0 + rectW + 10, y0 + rectH / 2, rightLabel, {
          anchor: 'start',
        })}

      {visual.unitLabel && (
        <text
          x={viewW / 2}
          y={viewH - 8}
          textAnchor="middle"
          fontSize={9.5}
          fill="#333333"
          fontFamily={FONT_FAMILY}
          data-testid="unit-label"
        >
          {visual.unitLabel}
        </text>
      )}
    </svg>
  );
}

function renderDimensionedLShape(
  visual: CompositeGridVisual,
  mode: 'question' | 'answer' | 'interactive',
) {
  const dims = visual.dimensions ?? {};
  const totalW = 160;
  const totalH = 104;
  const barW = 62;
  const footH = 44;

  const x0 = 54;
  const y0 = 26;
  const viewW = x0 + totalW + 54;
  const viewH = y0 + totalH + (visual.unitLabel ? 40 : 28);

  const stepY = y0 + totalH - footH;
  const stepX = x0 + barW;

  const points = [
    `${x0},${y0}`,
    `${stepX},${y0}`,
    `${stepX},${stepY}`,
    `${x0 + totalW},${stepY}`,
    `${x0 + totalW},${y0 + totalH}`,
    `${x0},${y0 + totalH}`,
  ].join(' ');

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-variant="dimensioned"
      data-shape="l-shape"
      data-mode={mode}
    >
      <polygon
        points={points}
        fill="#F4F4F4"
        stroke="#111111"
        strokeWidth={1.8}
        strokeLinejoin="miter"
        data-testid="dimensioned-l-shape"
      />

      {/* Dashed decomposition split line in answer mode */}
      {visual.splitLine && mode === 'answer' && (
        <line
          x1={stepX}
          y1={stepY}
          x2={stepX}
          y2={y0 + totalH}
          stroke="#111111"
          strokeWidth={1.4}
          strokeDasharray="4 3"
          data-testid="l-shape-split-line"
        />
      )}

      {dims.left &&
        renderHaloText('left', x0 - 10, y0 + totalH / 2, dims.left, {
          anchor: 'end',
        })}
      {dims.bottom &&
        renderHaloText('bottom', x0 + totalW / 2, y0 + totalH + 14, dims.bottom)}
      {dims.topLeft &&
        renderHaloText('topLeft', x0 + barW / 2, y0 - 12, dims.topLeft)}
      {dims.innerVert &&
        renderHaloText(
          'innerVert',
          stepX + 10,
          y0 + (totalH - footH) / 2,
          dims.innerVert,
          { anchor: 'start' },
        )}
      {dims.innerHoriz &&
        renderHaloText(
          'innerHoriz',
          stepX + (totalW - barW) / 2,
          stepY - 12,
          dims.innerHoriz,
        )}
      {dims.right &&
        renderHaloText(
          'right',
          x0 + totalW + 10,
          stepY + footH / 2,
          dims.right,
          { anchor: 'start' },
        )}

      {visual.unitLabel && (
        <text
          x={viewW / 2}
          y={viewH - 8}
          textAnchor="middle"
          fontSize={9.5}
          fill="#333333"
          fontFamily={FONT_FAMILY}
          data-testid="unit-label"
        >
          {visual.unitLabel}
        </text>
      )}
    </svg>
  );
}

function buildPolygonVerticesAndLabels(dims: Record<string, string>): {
  vertices: Pt[];
  edgeLabels: Array<string | undefined>;
  showRightAngleAtZero: boolean;
} {
  const hasBaseHeight =
    dims.base !== undefined ||
    dims.height !== undefined ||
    dims.hypotenuse !== undefined;

  if (hasBaseHeight) {
    // 3-sided right triangle: bottom-left (right angle), bottom-right, top-left
    const vertices: Pt[] = [
      { x: -65, y: 46 },
      { x: 65, y: 46 },
      { x: -65, y: -46 },
    ];
    // Edge 0: bottom (V0->V1 = base), Edge 1: hypotenuse (V1->V2), Edge 2: left (V2->V0 = height)
    const edgeLabels = [dims.base, dims.hypotenuse, dims.height];
    return {
      vertices,
      edgeLabels,
      showRightAngleAtZero:
        dims.base !== undefined && dims.height !== undefined,
    };
  }

  // Gather s1..s6 in order, or fall back to Object.values
  const numbered: string[] = [];
  for (let i = 1; i <= 6; i++) {
    const val = dims[`s${i}`];
    if (val !== undefined) numbered.push(val);
  }
  const labels = numbered.length >= 3 ? numbered : Object.values(dims);
  const sideCount = Math.min(6, Math.max(3, labels.length));

  if (sideCount === 3) {
    // Scalene triangle
    const vertices: Pt[] = [
      { x: -66, y: 46 },
      { x: 66, y: 46 },
      { x: -16, y: -50 },
    ];
    return { vertices, edgeLabels: labels.slice(0, 3), showRightAngleAtZero: false };
  }

  if (sideCount === 4) {
    // General quadrilateral
    const vertices: Pt[] = [
      { x: -70, y: 42 },
      { x: 70, y: 42 },
      { x: 48, y: -42 },
      { x: -54, y: -36 },
    ];
    return { vertices, edgeLabels: labels.slice(0, 4), showRightAngleAtZero: false };
  }

  // Regular pentagon (5) or hexagon (6)
  const r = 56;
  const startAngle = sideCount === 5 ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / 6;
  const vertices: Pt[] = Array.from({ length: sideCount }, (_, i) => {
    const theta = startAngle + (i * 2 * Math.PI) / sideCount;
    return { x: r * Math.cos(theta), y: r * Math.sin(theta) };
  });
  return {
    vertices,
    edgeLabels: labels.slice(0, sideCount),
    showRightAngleAtZero: false,
  };
}

function renderDimensionedPolygon(visual: CompositeGridVisual) {
  const dims = visual.dimensions ?? {};
  const { vertices, edgeLabels, showRightAngleAtZero } =
    buildPolygonVerticesAndLabels(dims);

  const cx = vertices.reduce((s, p) => s + p.x, 0) / vertices.length;
  const cy = vertices.reduce((s, p) => s + p.y, 0) / vertices.length;

  const labelPositions: Array<{ pos: Pt; text: string }> = [];
  for (let i = 0; i < vertices.length; i++) {
    const text = edgeLabels[i];
    if (!text) continue;
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Candidate normal
    let nx = -dy / len;
    let ny = dx / len;
    // Ensure outward direction away from centroid
    if (nx * (mx - cx) + ny * (my - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const offset = 16;
    labelPositions.push({
      pos: { x: mx + nx * offset, y: my + ny * offset },
      text,
    });
  }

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
  for (const v of vertices) include(v, 8, 8);
  for (const l of labelPositions) {
    const halfW = Math.max(12, l.text.length * 3.8);
    include(l.pos, halfW, 10);
  }

  const pad = 10;
  const shiftX = -Math.floor(minX - pad);
  const shiftY = -Math.floor(minY - pad);
  const viewW = Math.ceil(maxX + pad) + shiftX;
  const viewH = Math.ceil(maxY + pad) + shiftY + (visual.unitLabel ? 16 : 0);

  const ptsStr = vertices
    .map((v) => `${fmt(v.x + shiftX)},${fmt(v.y + shiftY)}`)
    .join(' ');

  const v0 = vertices[0];
  const raSize = 11;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-variant="dimensioned"
      data-shape="polygon"
    >
      <polygon
        points={ptsStr}
        fill="#F4F4F4"
        stroke="#111111"
        strokeWidth={1.8}
        strokeLinejoin="round"
        data-testid="dimensioned-polygon"
      />

      {showRightAngleAtZero && (
        <path
          d={`M ${fmt(v0.x + shiftX + raSize)} ${fmt(v0.y + shiftY)} L ${fmt(v0.x + shiftX + raSize)} ${fmt(v0.y + shiftY - raSize)} L ${fmt(v0.x + shiftX)} ${fmt(v0.y + shiftY - raSize)}`}
          fill="none"
          stroke="#111111"
          strokeWidth={1.2}
          data-testid="polygon-right-angle"
        />
      )}

      {labelPositions.map((l, idx) =>
        renderHaloText(
          `poly-lbl-${idx}`,
          l.pos.x + shiftX,
          l.pos.y + shiftY,
          l.text,
        ),
      )}

      {visual.unitLabel && (
        <text
          x={viewW / 2}
          y={viewH - 7}
          textAnchor="middle"
          fontSize={9.5}
          fill="#333333"
          fontFamily={FONT_FAMILY}
          data-testid="unit-label"
        >
          {visual.unitLabel}
        </text>
      )}
    </svg>
  );
}

export function CompositeGridSVG({
  visual,
  mode = 'question',
}: CompositeGridSVGProps) {
  if (visual.variant === 'unit-grid') {
    return renderUnitGrid(visual);
  }
  if (visual.shape === 'l-shape') {
    return renderDimensionedLShape(visual, mode);
  }
  if (visual.shape === 'polygon') {
    return renderDimensionedPolygon(visual);
  }
  return renderDimensionedRectangle(visual);
}
