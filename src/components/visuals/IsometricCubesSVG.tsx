import type { QuestionVisual } from '../../engine/types';

export type IsometricCubesVisual = Extract<
  QuestionVisual,
  { type: 'isometric-cubes' }
>;

export interface IsometricCubesSVGProps {
  visual: IsometricCubesVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

interface Pt {
  x: number;
  y: number;
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';
const COS30 = Math.sqrt(3) / 2;
const SIN30 = 0.5;

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function ptsToStr(pts: Pt[]): string {
  return pts.map((p) => `${fmt(p.x)},${fmt(p.y)}`).join(' ');
}

export function IsometricCubesSVG({
  visual,
  mode = 'question',
}: IsometricCubesSVGProps) {
  const L = Math.max(1, Math.min(10, Math.floor(visual.length)));
  const W = Math.max(1, Math.min(10, Math.floor(visual.width)));
  const H = Math.max(1, Math.min(10, Math.floor(visual.height)));
  const unitLabel = visual.unitLabel ?? 'cm';

  // Scale unit cube edge so large prisms still fit cleanly inside print bounds
  const span = Math.max(L + W, H * 1.6);
  const u = Math.min(24, Math.max(12, Math.floor(150 / span)));

  const project = (x: number, y: number, z: number): Pt => ({
    x: (x - y) * u * COS30,
    y: (x + y) * u * SIN30 - z * u,
  });

  // Compute bounding box of the whole prism (all 8 outer corners)
  const outerCorners: Pt[] = [
    project(0, 0, 0),
    project(L, 0, 0),
    project(0, W, 0),
    project(L, W, 0),
    project(0, 0, H),
    project(L, 0, H),
    project(0, W, H),
    project(L, W, H),
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of outerCorners) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  const dimPadX = visual.showDimensions ? 38 : 12;
  const dimPadBottom = visual.showDimensions ? 24 : 12;
  const padTop = 12;

  const shiftX = -Math.floor(minX - dimPadX);
  const shiftY = -Math.floor(minY - padTop);
  const viewW = Math.ceil(maxX + dimPadX) + shiftX;
  const viewH = Math.ceil(maxY + dimPadBottom) + shiftY;

  const pShift = (x: number, y: number, z: number): Pt => {
    const p = project(x, y, z);
    return { x: p.x + shiftX, y: p.y + shiftY };
  };

  // Build cubes in strict painter's order: bottom-to-top (z), back-to-front (x, y)
  const cubes: Array<{ ix: number; iy: number; iz: number }> = [];
  for (let iz = 0; iz < H; iz++) {
    for (let ix = 0; ix < L; ix++) {
      for (let iy = 0; iy < W; iy++) {
        cubes.push({ ix, iy, iz });
      }
    }
  }

  // External dimension midpoints along bottom-left (length), bottom-right (width), right-vertical (height)
  const lenStart = pShift(0, W, 0);
  const lenEnd = pShift(L, W, 0);
  const lenMid = {
    x: (lenStart.x + lenEnd.x) / 2 - 14,
    y: (lenStart.y + lenEnd.y) / 2 + 12,
  };

  const widStart = pShift(L, W, 0);
  const widEnd = pShift(L, 0, 0);
  const widMid = {
    x: (widStart.x + widEnd.x) / 2 + 14,
    y: (widStart.y + widEnd.y) / 2 + 12,
  };

  const hgtStart = pShift(L, 0, 0);
  const hgtEnd = pShift(L, 0, H);
  const hgtMid = {
    x: hgtStart.x + 12,
    y: (hgtStart.y + hgtEnd.y) / 2,
  };

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 300)}px` }}
      role="img"
      aria-label={visual.alt}
      data-dimensions={`${L}x${W}x${H}`}
      data-mode={mode}
    >
      <g data-testid="isometric-cubes">
        {cubes.map(({ ix, iy, iz }) => {
          const topFace = [
            pShift(ix, iy, iz + 1),
            pShift(ix + 1, iy, iz + 1),
            pShift(ix + 1, iy + 1, iz + 1),
            pShift(ix, iy + 1, iz + 1),
          ];
          const leftFace = [
            pShift(ix, iy + 1, iz),
            pShift(ix + 1, iy + 1, iz),
            pShift(ix + 1, iy + 1, iz + 1),
            pShift(ix, iy + 1, iz + 1),
          ];
          const rightFace = [
            pShift(ix + 1, iy + 1, iz),
            pShift(ix + 1, iy, iz),
            pShift(ix + 1, iy, iz + 1),
            pShift(ix + 1, iy + 1, iz + 1),
          ];

          return (
            <g key={`c-${ix}-${iy}-${iz}`} data-testid="isometric-cube">
              <polygon
                points={ptsToStr(topFace)}
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth={0.95}
                strokeLinejoin="round"
              />
              <polygon
                points={ptsToStr(leftFace)}
                fill="#D4D4D4"
                stroke="#111111"
                strokeWidth={0.95}
                strokeLinejoin="round"
              />
              <polygon
                points={ptsToStr(rightFace)}
                fill="#A3A3A3"
                stroke="#111111"
                strokeWidth={0.95}
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </g>

      {/* External dimension labels */}
      {visual.showDimensions && (
        <g data-testid="isometric-dimensions">
          <text
            x={lenMid.x}
            y={lenMid.y}
            textAnchor="end"
            dominantBaseline="central"
            fontSize={10}
            fontWeight={600}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={FONT_FAMILY}
            data-testid="dim-length"
          >
            {`${L} ${unitLabel}`}
          </text>
          <text
            x={widMid.x}
            y={widMid.y}
            textAnchor="start"
            dominantBaseline="central"
            fontSize={10}
            fontWeight={600}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={FONT_FAMILY}
            data-testid="dim-width"
          >
            {`${W} ${unitLabel}`}
          </text>
          <text
            x={hgtMid.x}
            y={hgtMid.y}
            textAnchor="start"
            dominantBaseline="central"
            fontSize={10}
            fontWeight={600}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={FONT_FAMILY}
            data-testid="dim-height"
          >
            {`${H} ${unitLabel}`}
          </text>
        </g>
      )}
    </svg>
  );
}
