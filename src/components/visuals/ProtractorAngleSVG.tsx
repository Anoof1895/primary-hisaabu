import type { QuestionVisual } from '../../engine/types';

export type ProtractorAngleVisual = Extract<
  QuestionVisual,
  { type: 'protractor-angle' }
>;

export interface ProtractorAngleSVGProps {
  visual: ProtractorAngleVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

interface Point {
  x: number;
  y: number;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Converts standard mathematical polar coordinates (0° = right, positive = counter-clockwise)
 * into SVG coordinates where the Y-axis is inverted (positive Y points downward).
 */
function polarToSvg(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): Point {
  const rad = degToRad(angleDeg);
  return {
    x: cx + radius * Math.cos(rad),
    y: cy - radius * Math.sin(rad),
  };
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

/**
 * Builds polygon points for a crisp arrowhead at the tip of a ray without
 * relying on global SVG <marker> IDs (preventing ID collisions on multi-question sheets).
 */
function buildArrowheadPoints(
  tip: Point,
  angleDeg: number,
  length = 9,
  halfWidth = 4,
): string {
  const rad = degToRad(angleDeg);
  const dx = Math.cos(rad);
  const dy = -Math.sin(rad);
  const px = -dy;
  const py = dx;

  const baseX = tip.x - length * dx;
  const baseY = tip.y - length * dy;

  const leftX = baseX + halfWidth * px;
  const leftY = baseY + halfWidth * py;
  const rightX = baseX - halfWidth * px;
  const rightY = baseY - halfWidth * py;

  return `${fmt(tip.x)},${fmt(tip.y)} ${fmt(leftX)},${fmt(leftY)} ${fmt(rightX)},${fmt(rightY)}`;
}

/**
 * Builds an SVG arc path sweeping counter-clockwise from startAngleDeg by sweepDeg.
 * In SVG's inverted-Y plane, sweep-flag = 0 moves counter-clockwise.
 */
function buildCounterClockwiseArcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  sweepDeg: number,
): string {
  const start = polarToSvg(cx, cy, radius, startAngleDeg);
  const end = polarToSvg(cx, cy, radius, startAngleDeg + sweepDeg);
  const largeArcFlag = sweepDeg > 180 ? 1 : 0;
  return `M ${fmt(start.x)} ${fmt(start.y)} A ${fmt(radius)} ${fmt(radius)} 0 ${largeArcFlag} 0 ${fmt(end.x)} ${fmt(end.y)}`;
}

function buildSectorFillPath(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  sweepDeg: number,
): string {
  const start = polarToSvg(cx, cy, radius, startAngleDeg);
  const end = polarToSvg(cx, cy, radius, startAngleDeg + sweepDeg);
  const largeArcFlag = sweepDeg > 180 ? 1 : 0;
  return `M ${fmt(cx)} ${fmt(cy)} L ${fmt(start.x)} ${fmt(start.y)} A ${fmt(radius)} ${fmt(radius)} 0 ${largeArcFlag} 0 ${fmt(end.x)} ${fmt(end.y)} Z`;
}

function buildRightAngleSquarePath(
  cx: number,
  cy: number,
  size: number,
  startAngleDeg: number,
): string {
  const r1 = degToRad(startAngleDeg);
  const r2 = degToRad(startAngleDeg + 90);
  const u1x = Math.cos(r1);
  const u1y = -Math.sin(r1);
  const u2x = Math.cos(r2);
  const u2y = -Math.sin(r2);

  const p1x = cx + size * u1x;
  const p1y = cy + size * u1y;
  const p2x = cx + size * (u1x + u2x);
  const p2y = cy + size * (u1y + u2y);
  const p3x = cx + size * u2x;
  const p3y = cy + size * u2y;

  return `M ${fmt(p1x)} ${fmt(p1y)} L ${fmt(p2x)} ${fmt(p2y)} L ${fmt(p3x)} ${fmt(p3y)}`;
}

function resolveDisplayedArcLabel(
  label: string | undefined,
  degrees: number,
  mode: 'question' | 'answer' | 'interactive',
): string | undefined {
  if (mode === 'answer') {
    if (label && label !== '?' && !label.includes('°')) {
      return `${label} = ${degrees}°`;
    }
    return `${degrees}°`;
  }
  return label;
}

export function ProtractorAngleSVG({
  visual,
  mode = 'question',
}: ProtractorAngleSVGProps) {
  const degrees = Math.max(1, Math.min(360, visual.degrees));
  const startAngleDeg = visual.startAngleDeg;
  const endAngleDeg = startAngleDeg + degrees;
  const showProtractor = Boolean(visual.showProtractor);
  const isReflex = degrees > 180;
  const isRightAngle = degrees === 90;
  const isFullCircle = degrees >= 360;

  const protractorOuterR = 94;
  const protractorInnerR = 60;
  const protractorLabelR = 76;

  const rayLen = showProtractor ? 108 : 116;
  const rayLineEnd = rayLen - 5.5;
  const endpointLabelR = rayLen + 14;

  const arcR = isReflex ? 28 : degrees < 25 ? 36 : 30;
  const rightSquareSize = 15;

  // Midpoint bisector of the angle sweep
  const midAngleDeg = startAngleDeg + degrees / 2;
  const midRad = degToRad(midAngleDeg);

  const displayedArcLabel = resolveDisplayedArcLabel(
    visual.label,
    degrees,
    mode,
  );
  const arcLabelFontSize =
    mode === 'answer' && displayedArcLabel && displayedArcLabel.length >= 6
      ? 10
      : mode === 'answer'
        ? 10.5
        : 11.5;

  // Compute radial clearance for the arc label so wide answer labels (e.g. "n = 265°")
  // never touch or collide with the curved arc or right-angle square.
  const labelCharW = arcLabelFontSize * 0.62;
  const labelHalfW = displayedArcLabel
    ? Math.max(6, (displayedArcLabel.length * labelCharW) / 2)
    : 0;
  const labelHalfH = arcLabelFontSize * 0.6;
  const radialTextHalfExtent =
    Math.abs(Math.cos(midRad)) * labelHalfW +
    Math.abs(Math.sin(midRad)) * labelHalfH;
  const baseArcClearanceR = isRightAngle
    ? rightSquareSize * Math.SQRT2
    : arcR;
  const minClearArcLabelR = baseArcClearanceR + radialTextHalfExtent + 7;

  const arcLabelR = showProtractor
    ? Math.min(
        protractorInnerR - 10,
        Math.max(
          isRightAngle ? 37 : arcR + 15,
          baseArcClearanceR + radialTextHalfExtent + 4,
        ),
      )
    : Math.max(
        isRightAngle ? 38 : degrees < 30 ? arcR + 22 : arcR + 16,
        minClearArcLabelR,
      );

  // Vertex label local offsets (vertex at origin (0, 0) prior to bounding-box fit)
  const vertexLabels = visual.vertexLabels;
  const innerGapDeg = 360 - degrees;
  const vertexBLocal =
    isReflex && innerGapDeg < 40
      ? polarToSvg(0, 0, 16, midAngleDeg)
      : polarToSvg(0, 0, 20, midAngleDeg + 180);

  // Tighten viewBox bounds around all rendered geometry (rays, arcs, protractor, labels)
  // with comfortable padding on all 4 sides so bottom/top vertex labels never clip.
  let minX = -10;
  let maxX = 10;
  let minY = -10;
  let maxY = 10;

  const includePoint = (pt: Point, padX = 0, padY = 0) => {
    if (pt.x - padX < minX) minX = pt.x - padX;
    if (pt.x + padX > maxX) maxX = pt.x + padX;
    if (pt.y - padY < minY) minY = pt.y - padY;
    if (pt.y + padY > maxY) maxY = pt.y + padY;
  };

  // Include both ray tips with arrowhead clearance
  includePoint(polarToSvg(0, 0, rayLen, startAngleDeg), 8, 8);
  includePoint(polarToSvg(0, 0, rayLen, endAngleDeg), 8, 8);

  // Include angle arc / right-angle square extrema
  if (isRightAngle) {
    includePoint(
      polarToSvg(0, 0, rightSquareSize * Math.SQRT2, midAngleDeg),
      4,
      4,
    );
  } else {
    const step = 15;
    for (let d = 0; d <= degrees; d += step) {
      includePoint(polarToSvg(0, 0, arcR, startAngleDeg + d), 4, 4);
    }
    includePoint(polarToSvg(0, 0, arcR, endAngleDeg), 4, 4);
  }

  // Include protractor ring bounds when active
  if (showProtractor) {
    if (isReflex) {
      includePoint({ x: -protractorOuterR, y: -protractorOuterR }, 8, 8);
      includePoint({ x: protractorOuterR, y: protractorOuterR }, 8, 8);
    } else {
      for (let d = 0; d <= 180; d += 10) {
        includePoint(
          polarToSvg(0, 0, protractorOuterR, startAngleDeg + d),
          8,
          8,
        );
      }
    }
  }

  // Include arc label bounds
  if (displayedArcLabel) {
    includePoint(
      polarToSvg(0, 0, arcLabelR, midAngleDeg),
      labelHalfW + 5,
      labelHalfH + 5,
    );
  }

  // Include vertex & endpoint labels with generous clearance
  if (vertexLabels) {
    includePoint(polarToSvg(0, 0, endpointLabelR, endAngleDeg), 13, 13);
    includePoint(polarToSvg(0, 0, endpointLabelR, startAngleDeg), 13, 13);
    includePoint(vertexBLocal, 13, 13);
  }

  const pad = 10;
  const viewMinX = Math.floor(minX - pad);
  const viewMinY = Math.floor(minY - pad);
  const width = Math.ceil(maxX + pad) - viewMinX;
  const height = Math.ceil(maxY + pad) - viewMinY;
  const cx = -viewMinX;
  const cy = -viewMinY;

  // World-coordinate geometry shifted by (cx, cy)
  const ray1End = polarToSvg(cx, cy, rayLineEnd, startAngleDeg);
  const ray1Tip = polarToSvg(cx, cy, rayLen, startAngleDeg);
  const ray2End = polarToSvg(cx, cy, rayLineEnd, endAngleDeg);
  const ray2Tip = polarToSvg(cx, cy, rayLen, endAngleDeg);
  const arcLabelPos = polarToSvg(cx, cy, arcLabelR, midAngleDeg);

  const labelAPos = polarToSvg(cx, cy, endpointLabelR, endAngleDeg);
  const labelCPos = polarToSvg(cx, cy, endpointLabelR, startAngleDeg);
  const vertexBPos = { x: cx + vertexBLocal.x, y: cy + vertexBLocal.y };

  // Protractor ticks & labels (180° semicircle if degrees <= 180, 360° full circle if reflex)
  const protractorMaxDeg = isReflex ? 360 : 180;
  const tickAngles: number[] = [];
  if (showProtractor) {
    const upperBound = isReflex ? 355 : 180;
    for (let deg = 0; deg <= upperBound; deg += 5) {
      tickAngles.push(deg);
    }
  }

  const protractorLabelAngles: number[] = [];
  if (showProtractor) {
    const upperBound = isReflex ? 330 : 180;
    for (let deg = 0; deg <= upperBound; deg += 30) {
      protractorLabelAngles.push(deg);
    }
  }

  const protractorBaseStart = polarToSvg(
    cx,
    cy,
    protractorOuterR,
    startAngleDeg,
  );
  const protractorBaseEnd = polarToSvg(
    cx,
    cy,
    protractorOuterR,
    startAngleDeg + 180,
  );

  const labelFont = 'IBM Plex Sans, sans-serif';
  const maxRenderWidth = Math.min(width, 280);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${maxRenderWidth}px` }}
      role="img"
      aria-label={visual.alt}
      data-angle-degrees={degrees}
      data-start-angle={startAngleDeg}
      data-mode={mode}
    >
      {/* Layer 1: Optional monochrome protractor body & tick marks (180° or 360°) */}
      {showProtractor && (
        <g data-testid="protractor-overlay">
          {isReflex ? (
            <>
              {/* 360° protractor ring */}
              <circle
                cx={cx}
                cy={cy}
                r={protractorOuterR}
                fill="#FAFAFA"
                stroke="#222222"
                strokeWidth={1.1}
              />
              <circle
                cx={cx}
                cy={cy}
                r={protractorInnerR}
                fill="#FFFFFF"
                stroke="#777777"
                strokeWidth={0.8}
              />
            </>
          ) : (
            <>
              {/* 180° semicircular protractor body */}
              <path
                d={`${buildCounterClockwiseArcPath(cx, cy, protractorOuterR, startAngleDeg, 180)} L ${fmt(protractorBaseStart.x)} ${fmt(protractorBaseStart.y)} Z`}
                fill="#FAFAFA"
                stroke="#222222"
                strokeWidth={1.1}
              />
              <path
                d={buildCounterClockwiseArcPath(
                  cx,
                  cy,
                  protractorInnerR,
                  startAngleDeg,
                  180,
                )}
                fill="#FFFFFF"
                stroke="#777777"
                strokeWidth={0.8}
              />
              <line
                x1={protractorBaseEnd.x}
                y1={protractorBaseEnd.y}
                x2={protractorBaseStart.x}
                y2={protractorBaseStart.y}
                stroke="#555555"
                strokeWidth={0.9}
              />
            </>
          )}

          {/* Tick marks every 5°, emphasized every 10° and 30° */}
          {tickAngles.map((deg) => {
            const worldDeg = startAngleDeg + deg;
            const isMajor30 = deg % 30 === 0;
            const isMajor10 = deg % 10 === 0;
            const tickLen = isMajor30 ? 10 : isMajor10 ? 7.5 : 4.5;
            const outerPt = polarToSvg(cx, cy, protractorOuterR, worldDeg);
            const innerPt = polarToSvg(
              cx,
              cy,
              protractorOuterR - tickLen,
              worldDeg,
            );
            return (
              <line
                key={deg}
                x1={outerPt.x}
                y1={outerPt.y}
                x2={innerPt.x}
                y2={innerPt.y}
                stroke={isMajor10 ? '#111111' : '#555555'}
                strokeWidth={isMajor30 ? 1.15 : isMajor10 ? 0.9 : 0.65}
              />
            );
          })}

          {/* Subtle center crosshair under vertex */}
          <circle
            cx={cx}
            cy={cy}
            r={6}
            fill="none"
            stroke="#888888"
            strokeWidth={0.7}
            strokeDasharray="2 2"
          />
          <title>{`${protractorMaxDeg}° protractor scale`}</title>
        </g>
      )}

      {/* Layer 2: Angle sector highlight & arc (or right-angle square for 90°) */}
      {isRightAngle ? (
        <path
          data-testid="right-angle-symbol"
          d={buildRightAngleSquarePath(cx, cy, rightSquareSize, startAngleDeg)}
          fill="#EFEFEF"
          fillOpacity={0.7}
          stroke="#111111"
          strokeWidth={1.5}
          strokeLinejoin="miter"
        />
      ) : isFullCircle ? (
        <circle
          data-testid="angle-arc"
          cx={cx}
          cy={cy}
          r={arcR}
          fill="#EFEFEF"
          fillOpacity={0.55}
          stroke="#111111"
          strokeWidth={1.5}
        />
      ) : (
        <g>
          <path
            d={buildSectorFillPath(cx, cy, arcR, startAngleDeg, degrees)}
            fill="#EAEAEA"
            fillOpacity={0.65}
          />
          <path
            data-testid="angle-arc"
            d={buildCounterClockwiseArcPath(
              cx,
              cy,
              arcR,
              startAngleDeg,
              degrees,
            )}
            fill="none"
            stroke="#111111"
            strokeWidth={1.6}
          />
        </g>
      )}

      {/* Layer 3: Two rays, arrowheads, and vertex dot */}
      <g data-testid="angle-rays">
        <line
          x1={cx}
          y1={cy}
          x2={ray1End.x}
          y2={ray1End.y}
          stroke="#111111"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <polygon
          points={buildArrowheadPoints(ray1Tip, startAngleDeg)}
          fill="#111111"
        />

        <line
          x1={cx}
          y1={cy}
          x2={ray2End.x}
          y2={ray2End.y}
          stroke="#111111"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <polygon
          points={buildArrowheadPoints(ray2Tip, endAngleDeg)}
          fill="#111111"
        />

        <circle cx={cx} cy={cy} r={3.2} fill="#111111" />
      </g>

      {/* Layer 4: Protractor degree labels rendered AFTER rays so white halo prevents strike-through */}
      {showProtractor && (
        <g data-testid="protractor-labels">
          {protractorLabelAngles.map((deg) => {
            // Nudge 0° and 180° slightly off the baseline ray just like a physical protractor
            const adjustedDeg =
              deg === 0 ? 5.5 : !isReflex && deg === 180 ? 174.5 : deg;
            const worldDeg = startAngleDeg + adjustedDeg;
            const pt = polarToSvg(cx, cy, protractorLabelR, worldDeg);
            return (
              <text
                key={`lbl-${deg}`}
                x={pt.x}
                y={pt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.2}
                fontWeight={deg % 90 === 0 ? 700 : 500}
                fill="#111111"
                stroke="#FFFFFF"
                strokeWidth={4.2}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily={labelFont}
              >
                {deg}
              </text>
            );
          })}
        </g>
      )}

      {/* Layer 5: Angle arc label (optional visual.label or exact degree value in answer mode) */}
      {displayedArcLabel && (
        <text
          data-testid="angle-label"
          x={arcLabelPos.x}
          y={arcLabelPos.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={arcLabelFontSize}
          fontWeight={700}
          fontStyle={
            mode === 'question' &&
            displayedArcLabel.length === 1 &&
            /[a-z]/.test(displayedArcLabel)
              ? 'italic'
              : 'normal'
          }
          fill="#111111"
          stroke="#FFFFFF"
          strokeWidth={3}
          strokeLinejoin="round"
          paintOrder="stroke"
          fontFamily={labelFont}
        >
          {displayedArcLabel}
        </text>
      )}

      {/* Layer 6: Vertex & ray point labels: [A, B, C] for ∠ABC */}
      {vertexLabels && (
        <g data-testid="vertex-labels">
          <text
            x={labelAPos.x}
            y={labelAPos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            fontWeight={700}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={labelFont}
          >
            {vertexLabels[0]}
          </text>
          <text
            x={vertexBPos.x}
            y={vertexBPos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            fontWeight={700}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={labelFont}
          >
            {vertexLabels[1]}
          </text>
          <text
            x={labelCPos.x}
            y={labelCPos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            fontWeight={700}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily={labelFont}
          >
            {vertexLabels[2]}
          </text>
        </g>
      )}
    </svg>
  );
}
