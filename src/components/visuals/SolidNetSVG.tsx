import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type SolidNetVisual = Extract<QuestionVisual, { type: 'solid-net' }>;

export interface SolidNetSVGProps {
  visual: SolidNetVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

const SOLID_DISPLAY_NAMES: Record<SolidNetVisual['solid'], string> = {
  'cube-cross': 'Cube (Valid Net)',
  'cube-t': 'Cube (Valid T-Net)',
  'cube-invalid': 'Not a Valid Cube Net',
  cuboid: 'Cuboid (Rectangular Prism)',
  'triangular-prism': 'Triangular Prism',
  'square-pyramid': 'Square-Based Pyramid',
  cylinder: 'Cylinder',
  cone: 'Cone',
};

interface FaceRect {
  x: number;
  y: number;
  w: number;
  h: number;
  isBase?: boolean;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function renderRectGridNet(
  rects: FaceRect[],
  foldLines: Segment[],
  baseFill: string,
  faceLabels?: string[],
) {
  return (
    <g data-testid="solid-net-geometry">
      {/* Face fills */}
      {rects.map((r, idx) => (
        <rect
          key={`face-${idx}`}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          fill={r.isBase ? baseFill : '#FFFFFF'}
          stroke="#111111"
          strokeWidth={1.6}
          data-testid="net-face"
        />
      ))}
      {/* Overdraw dashed fold lines cleanly over shared internal edges */}
      {foldLines.map((seg, idx) => (
        <g key={`fold-${idx}`}>
          <line
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke="#FFFFFF"
            strokeWidth={2.2}
          />
          <line
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke="#111111"
            strokeWidth={1.15}
            strokeDasharray="4 3"
            data-testid="net-fold-line"
          />
        </g>
      ))}
      {/* Optional face labels with crisp white backing/halo for dotted base legibility */}
      {faceLabels &&
        rects.map((r, idx) => {
          const label = faceLabels[idx];
          if (!label) return null;
          const cx = r.x + r.w / 2;
          const cy = r.y + r.h / 2;
          const pillW = Math.min(r.w - 8, Math.max(15, label.length * 7.5 + 6));
          const pillH = Math.min(r.h - 8, 15);
          return (
            <g key={`lbl-${idx}`} data-testid="net-face-label">
              {r.isBase && (
                <rect
                  x={cx - pillW / 2}
                  y={cy - pillH / 2}
                  width={pillW}
                  height={pillH}
                  rx={3}
                  fill="#FFFFFF"
                  fillOpacity={0.96}
                />
              )}
              <text
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10.5}
                fontWeight={700}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={3.5}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={FONT_FAMILY}
              >
                {label}
              </text>
            </g>
          );
        })}
    </g>
  );
}

export function SolidNetSVG({ visual, mode = 'question' }: SolidNetSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const basePatternId = `solid-net-base-${safeId}`;
  const baseFill = `url(#${basePatternId})`;

  const showAnswerBadge = Boolean(visual.showSolidNameInAnswer) && mode === 'answer';
  const badgeH = showAnswerBadge ? 22 : 0;

  let viewW = 240;
  let viewH = 156;
  let geometry = null;

  switch (visual.solid) {
    case 'cube-cross': {
      const s = 38;
      const ox = 44;
      const oy = 18;
      const rects: FaceRect[] = [
        { x: ox + s, y: oy, w: s, h: s },
        { x: ox, y: oy + s, w: s, h: s },
        { x: ox + s, y: oy + s, w: s, h: s, isBase: true },
        { x: ox + s * 2, y: oy + s, w: s, h: s },
        { x: ox + s * 3, y: oy + s, w: s, h: s },
        { x: ox + s, y: oy + s * 2, w: s, h: s },
      ];
      const folds: Segment[] = [
        { x1: ox + s, y1: oy + s, x2: ox + s * 2, y2: oy + s },
        { x1: ox + s, y1: oy + s * 2, x2: ox + s * 2, y2: oy + s * 2 },
        { x1: ox + s, y1: oy + s, x2: ox + s, y2: oy + s * 2 },
        { x1: ox + s * 2, y1: oy + s, x2: ox + s * 2, y2: oy + s * 2 },
        { x1: ox + s * 3, y1: oy + s, x2: ox + s * 3, y2: oy + s * 2 },
      ];
      viewW = 240;
      viewH = 150 + badgeH;
      geometry = renderRectGridNet(rects, folds, baseFill, visual.faceLabels);
      break;
    }

    case 'cube-t': {
      const s = 34;
      const ox = 69;
      const oy = 12;
      const rects: FaceRect[] = [
        { x: ox, y: oy, w: s, h: s },
        { x: ox + s, y: oy, w: s, h: s, isBase: true },
        { x: ox + s * 2, y: oy, w: s, h: s },
        { x: ox + s, y: oy + s, w: s, h: s },
        { x: ox + s, y: oy + s * 2, w: s, h: s },
        { x: ox + s, y: oy + s * 3, w: s, h: s },
      ];
      const folds: Segment[] = [
        { x1: ox + s, y1: oy, x2: ox + s, y2: oy + s },
        { x1: ox + s * 2, y1: oy, x2: ox + s * 2, y2: oy + s },
        { x1: ox + s, y1: oy + s, x2: ox + s * 2, y2: oy + s },
        { x1: ox + s, y1: oy + s * 2, x2: ox + s * 2, y2: oy + s * 2 },
        { x1: ox + s, y1: oy + s * 3, x2: ox + s * 2, y2: oy + s * 3 },
      ];
      viewW = 240;
      viewH = 160 + badgeH;
      geometry = renderRectGridNet(rects, folds, baseFill, visual.faceLabels);
      break;
    }

    case 'cube-invalid': {
      // Invalid net: both flaps on the SAME top side of the 4-square strip (faces overlap when folded)
      const s = 38;
      const ox = 44;
      const oy = 32;
      const rects: FaceRect[] = [
        { x: ox + s, y: oy, w: s, h: s },
        { x: ox + s * 2, y: oy, w: s, h: s },
        { x: ox, y: oy + s, w: s, h: s },
        { x: ox + s, y: oy + s, w: s, h: s, isBase: true },
        { x: ox + s * 2, y: oy + s, w: s, h: s },
        { x: ox + s * 3, y: oy + s, w: s, h: s },
      ];
      const folds: Segment[] = [
        { x1: ox + s, y1: oy + s, x2: ox + s * 3, y2: oy + s },
        { x1: ox + s * 2, y1: oy, x2: ox + s * 2, y2: oy + s },
        { x1: ox + s, y1: oy + s, x2: ox + s, y2: oy + s * 2 },
        { x1: ox + s * 2, y1: oy + s, x2: ox + s * 2, y2: oy + s * 2 },
        { x1: ox + s * 3, y1: oy + s, x2: ox + s * 3, y2: oy + s * 2 },
      ];
      viewW = 240;
      viewH = 132 + badgeH;
      geometry = renderRectGridNet(rects, folds, baseFill, visual.faceLabels);
      break;
    }

    case 'cuboid': {
      const l = 52;
      const w = 32;
      const h = 28;
      const ox = 24;
      const oy = 18;
      const rects: FaceRect[] = [
        { x: ox + w, y: oy, w: l, h: w },
        { x: ox, y: oy + w, w: w, h: h },
        { x: ox + w, y: oy + w, w: l, h: h, isBase: true },
        { x: ox + w + l, y: oy + w, w: w, h: h },
        { x: ox + w + l + w, y: oy + w, w: l, h: h },
        { x: ox + w, y: oy + w + h, w: l, h: w },
      ];
      const folds: Segment[] = [
        { x1: ox + w, y1: oy + w, x2: ox + w + l, y2: oy + w },
        { x1: ox + w, y1: oy + w + h, x2: ox + w + l, y2: oy + w + h },
        { x1: ox + w, y1: oy + w, x2: ox + w, y2: oy + w + h },
        { x1: ox + w + l, y1: oy + w, x2: ox + w + l, y2: oy + w + h },
        { x1: ox + w + l + w, y1: oy + w, x2: ox + w + l + w, y2: oy + w + h },
      ];
      viewW = 240;
      viewH = 132 + badgeH;
      geometry = renderRectGridNet(rects, folds, baseFill, visual.faceLabels);
      break;
    }

    case 'triangular-prism': {
      const rw = 42;
      const rh = 64;
      const ox = 57;
      const oy = 46;
      const triH = 34;
      viewW = 240;
      viewH = 156 + badgeH;
      geometry = (
        <g data-testid="solid-net-geometry">
          {/* Top triangle flap */}
          <polygon
            points={`${ox + rw},${oy} ${ox + rw * 2},${oy} ${ox + rw * 1.5},${oy - triH}`}
            fill={baseFill}
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          {/* 3 lateral rectangular faces */}
          {[0, 1, 2].map((i) => (
            <rect
              key={`tp-r-${i}`}
              x={ox + i * rw}
              y={oy}
              width={rw}
              height={rh}
              fill="#FFFFFF"
              stroke="#111111"
              strokeWidth={1.6}
              data-testid="net-face"
            />
          ))}
          {/* Bottom triangle flap */}
          <polygon
            points={`${ox + rw},${oy + rh} ${ox + rw * 2},${oy + rh} ${ox + rw * 1.5},${oy + rh + triH}`}
            fill={baseFill}
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          {/* Dashed fold lines */}
          {[
            { x1: ox + rw, y1: oy, x2: ox + rw * 2, y2: oy },
            { x1: ox + rw, y1: oy + rh, x2: ox + rw * 2, y2: oy + rh },
            { x1: ox + rw, y1: oy, x2: ox + rw, y2: oy + rh },
            { x1: ox + rw * 2, y1: oy, x2: ox + rw * 2, y2: oy + rh },
          ].map((seg, idx) => (
            <g key={`tp-f-${idx}`}>
              <line x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2} stroke="#FFFFFF" strokeWidth={2.2} />
              <line
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="#111111"
                strokeWidth={1.15}
                strokeDasharray="4 3"
                data-testid="net-fold-line"
              />
            </g>
          ))}
        </g>
      );
      break;
    }

    case 'square-pyramid': {
      const s = 46;
      const cx = 120;
      const cy = 78;
      const half = s / 2;
      const tip = 42;
      viewW = 240;
      viewH = 156 + badgeH;
      geometry = (
        <g data-testid="solid-net-geometry">
          {/* 4 triangular lateral faces */}
          <polygon
            points={`${cx - half},${cy - half} ${cx + half},${cy - half} ${cx},${cy - half - tip}`}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          <polygon
            points={`${cx + half},${cy - half} ${cx + half},${cy + half} ${cx + half + tip},${cy}`}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          <polygon
            points={`${cx - half},${cy + half} ${cx + half},${cy + half} ${cx},${cy + half + tip}`}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          <polygon
            points={`${cx - half},${cy - half} ${cx - half},${cy + half} ${cx - half - tip},${cy}`}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          {/* Central shaded square base with dashed fold perimeter */}
          <rect
            x={cx - half}
            y={cy - half}
            width={s}
            height={s}
            fill={baseFill}
            stroke="#FFFFFF"
            strokeWidth={2.2}
            data-testid="net-face"
          />
          <rect
            x={cx - half}
            y={cy - half}
            width={s}
            height={s}
            fill="none"
            stroke="#111111"
            strokeWidth={1.15}
            strokeDasharray="4 3"
            data-testid="net-fold-line"
          />
        </g>
      );
      break;
    }

    case 'cylinder': {
      const r = 24;
      const rw = 148;
      const rh = 44;
      const rx = (240 - rw) / 2;
      const ry = 56;
      const cx = 120;
      viewW = 240;
      viewH = 156 + badgeH;
      geometry = (
        <g data-testid="solid-net-geometry">
          {/* Top circular base */}
          <circle
            cx={cx}
            cy={ry - r}
            r={r}
            fill={baseFill}
            stroke="#111111"
            strokeWidth={1.6}
            data-testid="net-face"
          />
          {/* Curved surface rectangle */}
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={1.6}
            data-testid="net-face"
          />
          {/* Bottom circular base */}
          <circle
            cx={cx}
            cy={ry + rh + r}
            r={r}
            fill={baseFill}
            stroke="#111111"
            strokeWidth={1.6}
            data-testid="net-face"
          />
          {/* Fold tangent indicators */}
          <line
            x1={cx - 10}
            y1={ry}
            x2={cx + 10}
            y2={ry}
            stroke="#111111"
            strokeWidth={1.2}
            strokeDasharray="3 2"
            data-testid="net-fold-line"
          />
          <line
            x1={cx - 10}
            y1={ry + rh}
            x2={cx + 10}
            y2={ry + rh}
            stroke="#111111"
            strokeWidth={1.2}
            strokeDasharray="3 2"
            data-testid="net-fold-line"
          />
        </g>
      );
      break;
    }

    case 'cone': {
      const cx = 120;
      const apexY = 18;
      const R = 74;
      const halfAngleRad = (55 * Math.PI) / 180;
      const leftX = cx - R * Math.sin(halfAngleRad);
      const leftY = apexY + R * Math.cos(halfAngleRad);
      const rightX = cx + R * Math.sin(halfAngleRad);
      const rightY = leftY;
      const baseR = 26;
      const baseCy = apexY + R + baseR;
      viewW = 240;
      viewH = 156 + badgeH;
      geometry = (
        <g data-testid="solid-net-geometry">
          {/* Lateral sector */}
          <path
            d={`M ${cx} ${apexY} L ${leftX.toFixed(2)} ${leftY.toFixed(2)} A ${R} ${R} 0 0 0 ${rightX.toFixed(2)} ${rightY.toFixed(2)} Z`}
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
            data-testid="net-face"
          />
          {/* Circular base tangent to midpoint of arc */}
          <circle
            cx={cx}
            cy={baseCy}
            r={baseR}
            fill={baseFill}
            stroke="#111111"
            strokeWidth={1.6}
            data-testid="net-face"
          />
          <line
            x1={cx - 10}
            y1={apexY + R}
            x2={cx + 10}
            y2={apexY + R}
            stroke="#111111"
            strokeWidth={1.2}
            strokeDasharray="3 2"
            data-testid="net-fold-line"
          />
        </g>
      );
      break;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: '280px' }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="solid-net"
      data-solid={visual.solid}
      data-mode={mode}
    >
      <defs>
        <pattern
          id={basePatternId}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
        >
          <rect width={6} height={6} fill="#F3F4F6" />
          <circle cx={3} cy={3} r={0.9} fill="#525252" />
        </pattern>
      </defs>

      {geometry}

      {showAnswerBadge && (
        <g data-testid="solid-net-answer-badge">
          <rect
            x={viewW / 2 - 74}
            y={viewH - 20}
            width={148}
            height={16}
            rx={3}
            fill="#F3F4F6"
            stroke="#111111"
            strokeWidth={1}
          />
          <text
            x={viewW / 2}
            y={viewH - 12}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={8.8}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
          >
            {SOLID_DISPLAY_NAMES[visual.solid]}
          </text>
        </g>
      )}
    </svg>
  );
}
