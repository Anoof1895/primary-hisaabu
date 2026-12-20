import { useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

interface Pt {
  x: number;
  y: number;
}

const COS30 = Math.sqrt(3) / 2;
const SIN30 = 0.5;
const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function ptsToStr(pts: Pt[]): string {
  return pts.map((p) => `${fmt(p.x)},${fmt(p.y)}`).join(' ');
}

export function CubeVolumeLab({ theme }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [length, setLength] = useState<number>(3);
  const [width, setWidth] = useState<number>(2);
  const [height, setHeight] = useState<number>(3);
  const [highlightLayer, setHighlightLayer] = useState<boolean>(false);
  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [showCapacity, setShowCapacity] = useState<boolean>(true);

  const cubesPerLayer = length * width;
  const volume = length * width * height;
  const repeatedAddition = `${Array.from({ length: height }, () => cubesPerLayer).join(' + ')} = ${volume}`;

  const clampDim = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  const applyPreset = (l: number, w: number, h: number) => {
    setLength(l);
    setWidth(w);
    setHeight(h);
  };

  const applyRandomPreset = () => {
    let nextL = length;
    let nextW = width;
    let nextH = height;
    for (let attempt = 0; attempt < 8; attempt++) {
      nextL = Math.floor(Math.random() * 6) + 1;
      nextW = Math.floor(Math.random() * 6) + 1;
      nextH = Math.floor(Math.random() * 5) + 1;
      if (nextL !== length || nextW !== width || nextH !== height) {
        break;
      }
    }
    setLength(nextL);
    setWidth(nextW);
    setHeight(nextH);
  };

  // True 30° isometric projection scaled to fit cleanly in the 16:9 stage
  const span = Math.max(length + width, height * 1.7, 5);
  const u = Math.min(44, Math.max(22, Math.floor(250 / span)));

  const project = (x: number, y: number, z: number): Pt => ({
    x: (x - y) * u * COS30,
    y: (x + y) * u * SIN30 - z * u,
  });

  const outerCorners: Pt[] = [
    project(0, 0, 0),
    project(length, 0, 0),
    project(0, width, 0),
    project(length, width, 0),
    project(0, 0, height),
    project(length, 0, height),
    project(0, width, height),
    project(length, width, height),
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

  const padX = 56;
  const padTop = 24;
  const padBottom = 36;

  const shiftX = -Math.floor(minX - padX);
  const shiftY = -Math.floor(minY - padTop);
  const viewW = Math.ceil(maxX + padX) + shiftX;
  const viewH = Math.ceil(maxY + padBottom) + shiftY;

  const pShift = (x: number, y: number, z: number): Pt => {
    const p = project(x, y, z);
    return { x: p.x + shiftX, y: p.y + shiftY };
  };

  // Build cubes in strict painter's order: bottom-to-top (iz), back-to-front (ix, iy)
  const cubes: Array<{ ix: number; iy: number; iz: number }> = [];
  for (let iz = 0; iz < height; iz++) {
    for (let ix = 0; ix < length; ix++) {
      for (let iy = 0; iy < width; iy++) {
        cubes.push({ ix, iy, iz });
      }
    }
  }

  // External dimension label anchors
  const lenStart = pShift(0, width, 0);
  const lenEnd = pShift(length, width, 0);
  const lenMid = {
    x: (lenStart.x + lenEnd.x) / 2 - 18,
    y: (lenStart.y + lenEnd.y) / 2 + 18,
  };

  const widStart = pShift(length, width, 0);
  const widEnd = pShift(length, 0, 0);
  const widMid = {
    x: (widStart.x + widEnd.x) / 2 + 18,
    y: (widStart.y + widEnd.y) / 2 + 18,
  };

  const hgtStart = pShift(length, 0, 0);
  const hgtEnd = pShift(length, 0, height);
  const hgtMid = {
    x: hgtStart.x + 22,
    y: (hgtStart.y + hgtEnd.y) / 2,
  };

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
      data-testid="cube-volume-lab"
    >
      {/* Top Presets & Layer Highlight Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: tokens.inkMuted }}>
            Presets
          </span>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(
              theme,
              length === 3 && width === 3 && height === 3 ? 'active' : 'secondary',
            )}
            onClick={() => applyPreset(3, 3, 3)}
          >
            Cube 3×3×3
          </button>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(
              theme,
              length === 3 && width === 2 && height === 3 ? 'active' : 'secondary',
            )}
            onClick={() => applyPreset(3, 2, 3)}
          >
            NIE 3×2×3
          </button>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(
              theme,
              length === 4 && width === 3 && height === 1 ? 'active' : 'secondary',
            )}
            onClick={() => applyPreset(4, 3, 1)}
          >
            Flat 4×3×1
          </button>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, 'secondary')}
            onClick={applyRandomPreset}
          >
            Random
          </button>
        </div>

        <button
          type="button"
          className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
          style={getLabButtonStyle(theme, highlightLayer ? 'active' : 'secondary')}
          aria-pressed={highlightLayer}
          onClick={() => setHighlightLayer((v) => !v)}
        >
          Highlight 1 Layer
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2.5">
        {/* 3D Isometric Cube Stage */}
        <div
          className="flex-1 min-h-[260px] min-w-0 rounded-xl flex flex-col items-center justify-center p-2.5 gap-1.5 overflow-hidden"
          style={{
            backgroundColor: tokens.svgBg,
            border: `1.5px solid ${tokens.borderStrong}`,
          }}
        >
          <svg
            viewBox={`0 0 ${viewW} ${viewH}`}
            className="flex-1 min-h-0 w-full block"
            role="img"
            aria-label={`3D unit cube prism with length ${length} cm, width ${width} cm, and height ${height} cm`}
            data-dimensions={`${length}x${width}x${height}`}
            data-testid="cube-volume-svg"
          >
            <g data-testid="cube-stack">
              {cubes.map(({ ix, iy, iz }) => {
                const isHighlighted = highlightLayer && iz === height - 1;
                const faces = isHighlighted ? tokens.cubeHighlightFaces : tokens.cubeFaces;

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
                  <g
                    key={`cube-${ix}-${iy}-${iz}`}
                    data-testid="unit-cube"
                    data-highlighted={isHighlighted ? 'true' : 'false'}
                  >
                    <polygon
                      points={ptsToStr(topFace)}
                      fill={faces.top}
                      stroke={faces.stroke}
                      strokeWidth={1.15}
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={ptsToStr(leftFace)}
                      fill={faces.left}
                      stroke={faces.stroke}
                      strokeWidth={1.15}
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={ptsToStr(rightFace)}
                      fill={faces.right}
                      stroke={faces.stroke}
                      strokeWidth={1.15}
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}
            </g>

            {/* Dimension Labels */}
            <g data-testid="dimension-labels">
              <text
                x={fmt(lenMid.x)}
                y={fmt(lenMid.y)}
                fill={tokens.svgLabel}
                fontSize={14}
                fontWeight={700}
                fontFamily={FONT_FAMILY}
                textAnchor="middle"
              >
                L = {length} cm
              </text>
              <text
                x={fmt(widMid.x)}
                y={fmt(widMid.y)}
                fill={tokens.svgLabel}
                fontSize={14}
                fontWeight={700}
                fontFamily={FONT_FAMILY}
                textAnchor="middle"
              >
                W = {width} cm
              </text>
              <text
                x={fmt(hgtMid.x)}
                y={fmt(hgtMid.y)}
                fill={tokens.svgLabel}
                fontSize={14}
                fontWeight={700}
                fontFamily={FONT_FAMILY}
                textAnchor="start"
                dominantBaseline="central"
              >
                H = {height} cm
              </text>
            </g>
          </svg>

          {/* Highlighted Layer Repeated-Addition Callout */}
          {highlightLayer && (
            <div
              className="w-full rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-sm"
              style={{
                backgroundColor: tokens.highlightBg,
                border: `1.5px solid ${tokens.highlightBorder}`,
                color: tokens.highlightInk,
              }}
              data-testid="layer-breakdown"
            >
              <span className="font-bold">
                1 Layer = {length} × {width} = {cubesPerLayer} cubes ({height}{' '}
                {height === 1 ? 'layer' : 'layers'})
              </span>
              <span className="font-extrabold tabular-nums">{repeatedAddition}</span>
            </div>
          )}
        </div>

        {/* Right Controls & Reveal Badges */}
        <div
          className="w-full lg:w-80 shrink-0 flex flex-col gap-2.5 rounded-xl p-3"
          style={{
            backgroundColor: tokens.panelBg,
            border: `1.5px solid ${tokens.border}`,
          }}
        >
          {/* Dimension Controls */}
          <DimensionControl
            id="cube-length"
            label="Length (cm)"
            value={length}
            min={1}
            max={6}
            theme={theme}
            onChange={(v) => setLength(clampDim(v, 1, 6))}
          />
          <DimensionControl
            id="cube-width"
            label="Width (cm)"
            value={width}
            min={1}
            max={6}
            theme={theme}
            onChange={(v) => setWidth(clampDim(v, 1, 6))}
          />
          <DimensionControl
            id="cube-height"
            label="Height / Layers (cm)"
            value={height}
            min={1}
            max={5}
            theme={theme}
            onChange={(v) => setHeight(clampDim(v, 1, 5))}
          />

          {/* Toggleable Volume & Capacity Reveal Badges */}
          <div className="mt-auto flex flex-col gap-2">
            <button
              type="button"
              className="w-full rounded-xl p-3 text-left transition-colors"
              style={getLabButtonStyle(theme, showVolume ? 'answer' : 'secondary')}
              aria-pressed={showVolume}
              onClick={() => setShowVolume((v) => !v)}
              data-testid="volume-badge"
            >
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide">
                <span>Volume (cm³)</span>
                <span>{showVolume ? 'Hide' : 'Reveal'}</span>
              </div>
              {showVolume ? (
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-extrabold tabular-nums">{volume} cm³</span>
                  <span className="text-xs font-semibold tabular-nums">
                    {length} × {width} × {height}
                  </span>
                </div>
              ) : (
                <div className="mt-1 text-sm font-semibold" style={{ color: tokens.inkMuted }}>
                  Hidden — click to reveal
                </div>
              )}
            </button>

            <button
              type="button"
              className="w-full rounded-xl p-3 text-left transition-colors"
              style={getLabButtonStyle(theme, showCapacity ? 'active' : 'secondary')}
              aria-pressed={showCapacity}
              onClick={() => setShowCapacity((v) => !v)}
              data-testid="capacity-badge"
            >
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide">
                <span>Capacity (ml)</span>
                <span>{showCapacity ? 'Hide' : 'Reveal'}</span>
              </div>
              {showCapacity ? (
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-extrabold tabular-nums">{volume} ml</span>
                  <span className="text-xs font-semibold">1 cm³ = 1 ml</span>
                </div>
              ) : (
                <div className="mt-1 text-sm font-semibold" style={{ color: tokens.inkMuted }}>
                  Hidden — click to reveal
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DimensionControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  theme: ManipulativeLabProps['theme'];
  onChange: (next: number) => void;
}

function DimensionControl({ id, label, value, min, max, theme, onChange }: DimensionControlProps) {
  const tokens = getManipulativeThemeTokens(theme);

  return (
    <div
      className="rounded-lg p-2.5 flex flex-col gap-1.5"
      style={{
        backgroundColor: tokens.cardBg,
        border: `1.5px solid ${tokens.border}`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-bold uppercase tracking-wide" style={{ color: tokens.inkMuted }}>
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="h-9 w-9 rounded-md text-base flex items-center justify-center disabled:opacity-40"
            style={getLabButtonStyle(theme, 'secondary')}
            aria-label={`Decrease ${label}`}
            disabled={value <= min}
            onClick={() => onChange(value - 1)}
          >
            −
          </button>
          <span
            className="w-6 text-center text-base font-extrabold tabular-nums"
            style={{ color: tokens.ink }}
          >
            {value}
          </span>
          <button
            type="button"
            className="h-9 w-9 rounded-md text-base flex items-center justify-center disabled:opacity-40"
            style={getLabButtonStyle(theme, 'secondary')}
            aria-label={`Increase ${label}`}
            disabled={value >= max}
            onClick={() => onChange(value + 1)}
          >
            +
          </button>
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-current"
        style={{ color: tokens.accent }}
      />
    </div>
  );
}
