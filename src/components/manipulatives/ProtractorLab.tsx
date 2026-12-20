import { useRef, useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

type ScaleMode = '180' | '360';

export type AngleClassification =
  | 'Zero'
  | 'Acute'
  | 'Right'
  | 'Obtuse'
  | 'Straight'
  | 'Reflex'
  | 'Full Turn';

const VIEW_W = 600;
const VIEW_H = 420;
const CX = 300;
const CY = 210;
const PROTRACTOR_R = 160;
const RAY_LEN = 182;
const ARC_R = 54;
const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

const STEP_DELTAS = [-15, -5, -1, 1, 5, 15] as const;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = toRad(deg);
  return {
    x: cx + r * Math.cos(rad),
    y: cy - r * Math.sin(rad),
  };
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function classifyAngle(deg: number): AngleClassification {
  if (deg <= 0) return 'Zero';
  if (deg < 90) return 'Acute';
  if (deg === 90) return 'Right';
  if (deg < 180) return 'Obtuse';
  if (deg === 180) return 'Straight';
  if (deg < 360) return 'Reflex';
  return 'Full Turn';
}

function getDefaultScaleMode(outcomeCode?: string): ScaleMode {
  const code = outcomeCode?.trim().toUpperCase();
  if (code === 'MGP531' || code === 'MGS529') {
    return '360';
  }
  return '180';
}

function formatStepLabel(delta: number): string {
  return delta < 0 ? `−${Math.abs(delta)}°` : `+${delta}°`;
}

export function ProtractorLab({ theme, outcomeCode }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [scaleMode, setScaleMode] = useState<ScaleMode>(() => getDefaultScaleMode(outcomeCode));
  const [angle, setAngle] = useState<number>(65);
  const [baseRotation, setBaseRotation] = useState<number>(0);
  const [snapTo5, setSnapTo5] = useState<boolean>(false);
  const [showProtractor, setShowProtractor] = useState<boolean>(true);
  const [showDegrees, setShowDegrees] = useState<boolean>(true);
  const [showClassification, setShowClassification] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const maxAngle = scaleMode === '180' ? 180 : 360;
  const classification = classifyAngle(angle);

  const clampAngle = (value: number, mode: ScaleMode = scaleMode): number => {
    const limit = mode === '180' ? 180 : 360;
    return Math.max(0, Math.min(limit, Math.round(value)));
  };

  const handleScaleChange = (nextMode: ScaleMode) => {
    setScaleMode(nextMode);
    if (nextMode === '180') {
      setAngle((prev) => Math.min(prev, 180));
    }
  };

  const handleStep = (delta: number) => {
    setAngle((prev) => clampAngle(prev + delta));
  };

  const handleReset = () => {
    setAngle(65);
    setBaseRotation(0);
  };

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Map client coordinates to SVG viewBox accounting for preserveAspectRatio="xMidYMid meet"
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const offsetX = (rect.width - VIEW_W * scale) / 2;
    const offsetY = (rect.height - VIEW_H * scale) / 2;
    const svgX = (clientX - rect.left - offsetX) / scale;
    const svgY = (clientY - rect.top - offsetY) / scale;

    const rawDeg = (Math.atan2(CY - svgY, svgX - CX) * 180) / Math.PI;
    let rel = ((rawDeg - baseRotation) % 360 + 360) % 360;

    if (scaleMode === '180') {
      if (rel > 270) {
        rel = 0;
      } else if (rel > 180) {
        rel = 180;
      }
    }

    const snapped = snapTo5 ? Math.round(rel / 5) * 5 : Math.round(rel);
    setAngle(clampAngle(snapped));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic or unsupported touch events
    }
    setIsDragging(true);
    updateAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    updateAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGElement>) => {
    if (isDragging) {
      setIsDragging(false);
    }
    if (e && typeof e.currentTarget.releasePointerCapture === 'function') {
      try {
        if (
          typeof e.currentTarget.hasPointerCapture !== 'function' ||
          e.currentTarget.hasPointerCapture(e.pointerId)
        ) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if pointer capture was already released
      }
    }
  };

  const baseEnd = polar(CX, CY, RAY_LEN, baseRotation);
  const movableAngleDeg = baseRotation + angle;
  const movableEnd = polar(CX, CY, RAY_LEN, movableAngleDeg);

  // Build protractor outer body path
  const protractorStart = polar(CX, CY, PROTRACTOR_R, baseRotation);
  const protractor180End = polar(CX, CY, PROTRACTOR_R, baseRotation + 180);
  const semiPath = `M ${fmt(protractorStart.x)} ${fmt(protractorStart.y)} A ${PROTRACTOR_R} ${PROTRACTOR_R} 0 0 0 ${fmt(protractor180End.x)} ${fmt(protractor180End.y)} Z`;

  // Build angle sector / arc path
  const arcStart = polar(CX, CY, ARC_R, baseRotation);
  const arcEnd = polar(CX, CY, ARC_R, movableAngleDeg);
  const largeArcFlag = angle > 180 ? 1 : 0;
  const sectorPath =
    angle === 0
      ? ''
      : angle === 360
        ? ''
        : `M ${CX} ${CY} L ${fmt(arcStart.x)} ${fmt(arcStart.y)} A ${ARC_R} ${ARC_R} 0 ${largeArcFlag} 0 ${fmt(arcEnd.x)} ${fmt(arcEnd.y)} Z`;
  const arcStrokePath =
    angle === 0 || angle === 360
      ? ''
      : `M ${fmt(arcStart.x)} ${fmt(arcStart.y)} A ${ARC_R} ${ARC_R} 0 ${largeArcFlag} 0 ${fmt(arcEnd.x)} ${fmt(arcEnd.y)}`;

  // Right-angle square marker when angle === 90
  const sqSize = 22;
  const sqP1 = polar(CX, CY, sqSize, baseRotation);
  const sqP2 = {
    x: sqP1.x + sqSize * Math.cos(toRad(baseRotation + 90)),
    y: sqP1.y - sqSize * Math.sin(toRad(baseRotation + 90)),
  };
  const sqP3 = polar(CX, CY, sqSize, baseRotation + 90);

  // Degree label positioned along the angle bisector
  const midAngleDeg = baseRotation + angle / 2;
  const badgePos = polar(CX, CY, ARC_R + 28, midAngleDeg);

  // Ticks
  const tickMax = scaleMode === '180' ? 180 : 359;
  const labelStep = scaleMode === '180' ? 10 : 15;
  const ticks: Array<{
    deg: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    isMajor: boolean;
    isMedium: boolean;
    labelPos?: { x: number; y: number };
  }> = [];

  for (let d = 0; d <= tickMax; d++) {
    const isMajor = d % labelStep === 0;
    const isMedium = !isMajor && d % 5 === 0;
    const tickLen = isMajor ? 16 : isMedium ? 11 : 6;
    const absDeg = baseRotation + d;
    const outer = polar(CX, CY, PROTRACTOR_R, absDeg);
    const inner = polar(CX, CY, PROTRACTOR_R - tickLen, absDeg);
    ticks.push({
      deg: d,
      x1: outer.x,
      y1: outer.y,
      x2: inner.x,
      y2: inner.y,
      isMajor,
      isMedium,
      labelPos: isMajor ? polar(CX, CY, PROTRACTOR_R - 29, absDeg) : undefined,
    });
  }

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
      data-testid="protractor-lab"
    >
      {/* Top Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: tokens.inkMuted }}>
            Scale
          </span>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, scaleMode === '180' ? 'active' : 'secondary')}
            aria-pressed={scaleMode === '180'}
            onClick={() => handleScaleChange('180')}
          >
            180° (G4)
          </button>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, scaleMode === '360' ? 'active' : 'secondary')}
            aria-pressed={scaleMode === '360'}
            onClick={() => handleScaleChange('360')}
          >
            360° (G5)
          </button>
        </div>

        {/* Live Teacher Quiz Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, showProtractor ? 'active' : 'secondary')}
            aria-pressed={showProtractor}
            onClick={() => setShowProtractor((v) => !v)}
          >
            {showProtractor ? 'Hide Protractor' : 'Show Protractor'}
          </button>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, showDegrees ? 'active' : 'secondary')}
            aria-pressed={showDegrees}
            onClick={() => setShowDegrees((v) => !v)}
          >
            {showDegrees ? 'Hide Degrees' : 'Show Degrees'}
          </button>
          <button
            type="button"
            className="rounded-lg px-2.5 py-1 text-xs sm:text-sm transition-colors"
            style={getLabButtonStyle(theme, showClassification ? 'active' : 'secondary')}
            aria-pressed={showClassification}
            onClick={() => setShowClassification((v) => !v)}
          >
            {showClassification ? 'Hide Classification' : 'Show Classification'}
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2.5">
        {/* Interactive Protractor SVG Stage */}
        <div
          className="flex-1 min-h-[260px] min-w-0 rounded-xl flex items-center justify-center p-2 relative overflow-hidden"
          style={{
            backgroundColor: tokens.svgBg,
            border: `1.5px solid ${tokens.borderStrong}`,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="h-full w-full block touch-none"
            style={{ touchAction: 'none' }}
            role="img"
            aria-label={`Interactive ${scaleMode} degree virtual protractor showing ${angle} degrees`}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            data-testid="protractor-svg"
          >
            <defs>
              <marker
                id="protractor-arrow-base"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={tokens.ink} />
              </marker>
              <marker
                id="protractor-arrow-movable"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={tokens.accent} />
              </marker>
            </defs>

            {/* Protractor Body & Ticks */}
            {showProtractor && (
              <g data-testid="protractor-overlay">
                {scaleMode === '180' ? (
                  <>
                    <path
                      d={semiPath}
                      fill={tokens.svgSubtleFill}
                      fillOpacity={tokens.isDark ? 0.52 : 0.72}
                      stroke={tokens.svgAxisLine}
                      strokeWidth={2}
                    />
                    {/* Inner decorative semicircle */}
                    <path
                      d={`M ${fmt(polar(CX, CY, PROTRACTOR_R - 42, baseRotation).x)} ${fmt(polar(CX, CY, PROTRACTOR_R - 42, baseRotation).y)} A ${PROTRACTOR_R - 42} ${PROTRACTOR_R - 42} 0 0 0 ${fmt(polar(CX, CY, PROTRACTOR_R - 42, baseRotation + 180).x)} ${fmt(polar(CX, CY, PROTRACTOR_R - 42, baseRotation + 180).y)}`}
                      fill="none"
                      stroke={tokens.svgGridLine}
                      strokeWidth={1.25}
                    />
                  </>
                ) : (
                  <>
                    <circle
                      cx={CX}
                      cy={CY}
                      r={PROTRACTOR_R}
                      fill={tokens.svgSubtleFill}
                      fillOpacity={tokens.isDark ? 0.52 : 0.72}
                      stroke={tokens.svgAxisLine}
                      strokeWidth={2}
                    />
                    <circle
                      cx={CX}
                      cy={CY}
                      r={PROTRACTOR_R - 42}
                      fill="none"
                      stroke={tokens.svgGridLine}
                      strokeWidth={1.25}
                    />
                  </>
                )}

                {/* Center crosshair */}
                <line
                  x1={CX - 14}
                  y1={CY}
                  x2={CX + 14}
                  y2={CY}
                  stroke={tokens.svgAxisLine}
                  strokeWidth={1.25}
                  strokeOpacity={0.75}
                />
                <line
                  x1={CX}
                  y1={CY - 14}
                  x2={CX}
                  y2={CY + 14}
                  stroke={tokens.svgAxisLine}
                  strokeWidth={1.25}
                  strokeOpacity={0.75}
                />

                {/* 1°, 5°, and 10°/15° ticks & degree labels */}
                {ticks.map((t) => (
                  <g key={t.deg}>
                    <line
                      x1={fmt(t.x1)}
                      y1={fmt(t.y1)}
                      x2={fmt(t.x2)}
                      y2={fmt(t.y2)}
                      stroke={t.isMajor ? tokens.svgLabel : tokens.svgAxisLine}
                      strokeWidth={t.isMajor ? 1.8 : t.isMedium ? 1.3 : 0.85}
                      strokeOpacity={t.isMajor ? 0.95 : t.isMedium ? 0.82 : 0.55}
                    />
                    {t.labelPos && (
                      <text
                        x={fmt(t.labelPos.x)}
                        y={fmt(t.labelPos.y)}
                        fill={tokens.svgLabel}
                        fontSize={scaleMode === '180' ? 11 : 10}
                        fontWeight={600}
                        fontFamily={FONT_FAMILY}
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        {t.deg}
                      </text>
                    )}
                  </g>
                ))}
              </g>
            )}

            {/* Angle Sector & Arc */}
            {angle === 360 ? (
              <circle
                cx={CX}
                cy={CY}
                r={ARC_R}
                fill={tokens.accent}
                fillOpacity={tokens.isDark ? 0.24 : 0.18}
                stroke={tokens.accent}
                strokeWidth={2.5}
              />
            ) : (
              angle > 0 && (
                <>
                  <path
                    d={sectorPath}
                    fill={tokens.accent}
                    fillOpacity={tokens.isDark ? 0.24 : 0.18}
                  />
                  <path
                    d={arcStrokePath}
                    fill="none"
                    stroke={tokens.accent}
                    strokeWidth={2.5}
                  />
                </>
              )
            )}

            {/* Right-angle square marker */}
            {angle === 90 && (
              <polyline
                points={`${fmt(sqP1.x)},${fmt(sqP1.y)} ${fmt(sqP2.x)},${fmt(sqP2.y)} ${fmt(sqP3.x)},${fmt(sqP3.y)}`}
                fill="none"
                stroke={tokens.accent}
                strokeWidth={2.2}
              />
            )}

            {/* Base Ray */}
            <line
              x1={CX}
              y1={CY}
              x2={fmt(baseEnd.x)}
              y2={fmt(baseEnd.y)}
              stroke={tokens.ink}
              strokeWidth={3}
              strokeLinecap="round"
              markerEnd="url(#protractor-arrow-base)"
              data-testid="base-ray"
            />

            {/* Movable Ray */}
            <line
              x1={CX}
              y1={CY}
              x2={fmt(movableEnd.x)}
              y2={fmt(movableEnd.y)}
              stroke={tokens.accent}
              strokeWidth={3.5}
              strokeLinecap="round"
              markerEnd="url(#protractor-arrow-movable)"
              data-testid="movable-ray"
            />

            {/* Vertex Pivot */}
            <circle
              cx={CX}
              cy={CY}
              r={6}
              fill={tokens.cardBg}
              stroke={tokens.ink}
              strokeWidth={2.5}
            />

            {/* On-SVG Degree Pill */}
            {showDegrees && (
              <g data-testid="svg-degree-label">
                <rect
                  x={fmt(badgePos.x - 26)}
                  y={fmt(badgePos.y - 13)}
                  width={52}
                  height={26}
                  rx={13}
                  fill={tokens.cardBg}
                  stroke={tokens.accent}
                  strokeWidth={1.75}
                />
                <text
                  x={fmt(badgePos.x)}
                  y={fmt(badgePos.y)}
                  fill={tokens.svgLabel}
                  fontSize={13}
                  fontWeight={700}
                  fontFamily={FONT_FAMILY}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {angle}°
                </text>
              </g>
            )}

            {/* Draggable Handle on Movable Ray */}
            <g
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={() => setIsDragging(false)}
              className="touch-none"
              style={{ cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
              data-testid="ray-drag-handle"
              role="slider"
              tabIndex={0}
              aria-label="Drag angle ray handle"
              aria-valuemin={0}
              aria-valuemax={maxAngle}
              aria-valuenow={angle}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  handleStep(e.shiftKey ? 5 : 1);
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  handleStep(e.shiftKey ? -5 : -1);
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  setAngle(0);
                } else if (e.key === 'End') {
                  e.preventDefault();
                  setAngle(maxAngle);
                }
              }}
            >
              <circle
                cx={fmt(movableEnd.x)}
                cy={fmt(movableEnd.y)}
                r={18}
                fill={tokens.accent}
                fillOpacity={isDragging ? 0.3 : 0.16}
              />
              <circle
                cx={fmt(movableEnd.x)}
                cy={fmt(movableEnd.y)}
                r={10}
                fill={tokens.accent}
                stroke={tokens.cardBg}
                strokeWidth={2.5}
              />
              <circle cx={fmt(movableEnd.x)} cy={fmt(movableEnd.y)} r={3} fill={tokens.accentInk} />
            </g>
          </svg>
        </div>

        {/* Right Control Column */}
        <div
          className="w-full lg:w-72 shrink-0 flex flex-col gap-2.5 rounded-xl p-3"
          style={{
            backgroundColor: tokens.panelBg,
            border: `1.5px solid ${tokens.border}`,
          }}
        >
          {/* Angle & Classification Readout */}
          <div
            className="rounded-lg p-3 flex items-center justify-between gap-2"
            style={{
              backgroundColor: tokens.cardBg,
              border: `1.5px solid ${tokens.borderStrong}`,
            }}
          >
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: tokens.inkMuted }}>
                Measured Angle
              </div>
              <div
                className="text-3xl font-extrabold tabular-nums leading-tight mt-0.5"
                style={{ color: showDegrees ? tokens.ink : tokens.inkMuted }}
                data-testid="angle-readout"
              >
                {showDegrees ? `${angle}°` : 'Hidden'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: tokens.inkMuted }}>
                Type
              </div>
              {showClassification ? (
                <span
                  className="inline-block mt-1 rounded-full px-3 py-1 text-sm font-bold"
                  style={{
                    backgroundColor: tokens.answerBg,
                    border: `1.5px solid ${tokens.answerBorder}`,
                    color: tokens.answerInk,
                  }}
                  data-testid="classification-badge"
                >
                  {classification}
                </span>
              ) : (
                <span
                  className="inline-block mt-1 rounded-full px-3 py-1 text-sm font-semibold"
                  style={{
                    backgroundColor: tokens.panelAltBg,
                    border: `1.5px solid ${tokens.border}`,
                    color: tokens.inkMuted,
                  }}
                  data-testid="classification-hidden"
                >
                  Hidden
                </span>
              )}
            </div>
          </div>

          {/* Exact Angle Steppers */}
          <div className="flex flex-col gap-1.5">
            <div className="text-xs font-bold uppercase tracking-wide" style={{ color: tokens.inkMuted }}>
              Step Angle (0°–{maxAngle}°)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {STEP_DELTAS.map((delta) => {
                const isDisabled =
                  (delta < 0 && angle <= 0) || (delta > 0 && angle >= maxAngle);
                return (
                  <button
                    key={delta}
                    type="button"
                    disabled={isDisabled}
                    className="rounded-lg py-2 text-sm tabular-nums transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    style={getLabButtonStyle(theme, 'secondary')}
                    onClick={() => handleStep(delta)}
                  >
                    {formatStepLabel(delta)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Snap to 5° Toggle */}
          <button
            type="button"
            className="w-full rounded-lg px-3 py-2 text-sm flex items-center justify-between transition-colors"
            style={getLabButtonStyle(theme, snapTo5 ? 'active' : 'secondary')}
            aria-pressed={snapTo5}
            onClick={() => setSnapTo5((v) => !v)}
          >
            <span>Snap to 5°</span>
            <span className="text-xs font-bold uppercase">{snapTo5 ? 'ON' : 'OFF'}</span>
          </button>

          {/* Rotate Base Ray Slider */}
          <div
            className="rounded-lg p-2.5 flex flex-col gap-1.5"
            style={{
              backgroundColor: tokens.cardBg,
              border: `1.5px solid ${tokens.border}`,
            }}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <label htmlFor="base-ray-rotation" style={{ color: tokens.inkMuted }}>
                Rotate Base Ray
              </label>
              <span className="tabular-nums font-bold" style={{ color: tokens.ink }}>
                {baseRotation}°
              </span>
            </div>
            <input
              id="base-ray-rotation"
              type="range"
              min={0}
              max={355}
              step={5}
              value={baseRotation}
              onChange={(e) => setBaseRotation(Number(e.target.value))}
              className="w-full accent-current"
              style={{ color: tokens.accent }}
            />
          </div>

          {/* Reset Button */}
          <button
            type="button"
            className="mt-auto rounded-lg px-3 py-2 text-sm transition-colors"
            style={getLabButtonStyle(theme, 'secondary')}
            onClick={handleReset}
          >
            Reset to 65°
          </button>
        </div>
      </div>
    </div>
  );
}
