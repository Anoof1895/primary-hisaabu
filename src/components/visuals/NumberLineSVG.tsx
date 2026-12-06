import { formatDecimal } from '../../engine/fractions';
import type { QuestionVisual } from '../../engine/types';

export type NumberLineVisual = Extract<QuestionVisual, { type: 'number-line' }>;

export interface NumberLineSVGProps {
  visual: NumberLineVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const VIEW_W = 320;
const PAD_X = 24;
const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

interface Interval {
  left: number;
  right: number;
}

function roundClean(n: number): number {
  const rounded = Math.round(n * 1e6) / 1e6;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function formatNumber(n: number): string {
  return formatDecimal(n, 4);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function estimateLabelWidth(text: string, fontSize = 10): number {
  return Math.max(14, text.length * (fontSize * 0.68) + 6);
}

function overlapsAny(
  centerX: number,
  width: number,
  placed: Interval[],
  pad = 4,
): boolean {
  const left = centerX - width / 2 - pad;
  const right = centerX + width / 2 + pad;
  return placed.some((p) => left < p.right && right > p.left);
}

function reserveInterval(
  centerX: number,
  width: number,
  placed: Interval[],
  pad = 2,
): void {
  placed.push({
    left: centerX - width / 2 - pad,
    right: centerX + width / 2 + pad,
  });
}

export function NumberLineSVG({
  visual,
  mode = 'question',
}: NumberLineSVGProps) {
  const { min, max, step, markers = [], jumps = [], tickLabels, alt } = visual;
  const hasJumps = jumps.length > 0;
  const viewH = hasJumps ? 106 : 82;
  const lineY = hasJumps ? 68 : 48;

  const resolveTickLabel = (val: number): string => {
    const formatted = formatNumber(val);
    if (tickLabels) {
      if (Object.prototype.hasOwnProperty.call(tickLabels, formatted)) {
        return tickLabels[formatted];
      }
      for (const [k, v] of Object.entries(tickLabels)) {
        const numKey = Number(k);
        if (
          k.trim() !== '' &&
          Number.isFinite(numKey) &&
          Math.abs(numKey - val) < 1e-3
        ) {
          return v;
        }
      }
    }
    return formatted;
  };

  const safeRange = max > min ? max - min : 1;
  const safeStep = step > 0 ? step : safeRange;
  const usableW = VIEW_W - PAD_X * 2;
  const toX = (v: number) => PAD_X + ((v - min) / safeRange) * usableW;

  // Build evenly spaced ticks from min to max
  const tickCount = Math.min(200, Math.floor(safeRange / safeStep + 1e-9) + 1);
  const ticks: number[] = [];
  for (let i = 0; i < tickCount; i++) {
    ticks.push(roundClean(min + i * safeStep));
  }

  const emphasizeZero = min < 0 && max > 0;
  const labelStride =
    ticks.length > 11 ? Math.ceil((ticks.length - 1) / 10) : 1;

  // Hidden marker values in question/interactive mode must not be spoiled by axis tick labels
  const hiddenValues =
    mode !== 'answer'
      ? markers.filter((m) => m.hidden).map((m) => roundClean(m.value))
      : [];

  const isHiddenMarkerValue = (v: number) =>
    hiddenValues.some((hv) => Math.abs(hv - v) < 1e-6);

  // Precompute marker display geometry
  const markerLayout = markers.map((marker, idx) => {
    const mx = toX(marker.value);
    const isHidden = Boolean(marker.hidden);
    const showAnswerReveal = isHidden && mode === 'answer';

    let displayLabel: string;
    if (isHidden) {
      if (showAnswerReveal) {
        const revealed = resolveTickLabel(marker.value);
        displayLabel =
          marker.label && marker.label !== '?'
            ? `${marker.label} = ${revealed}`
            : revealed;
      } else {
        displayLabel = marker.label ?? '?';
      }
    } else {
      displayLabel = marker.label ?? resolveTickLabel(marker.value);
    }

    const boxW = Math.max(18, estimateLabelWidth(displayLabel, 9.5) + 6);
    const boxH = 16;
    const boxCenterX = clamp(mx, boxW / 2 + 4, VIEW_W - boxW / 2 - 4);
    // When jumps are present, place markers BELOW the line so they never collide with jump arcs/labels above.
    const placedBelowLine = hasJumps;
    const boxY = placedBelowLine ? lineY + 11 : lineY - 30;

    return {
      idx,
      marker,
      value: roundClean(marker.value),
      mx,
      isHidden,
      showAnswerReveal,
      displayLabel,
      boxW,
      boxH,
      boxCenterX,
      boxY,
      placedBelowLine,
    };
  });

  // Track occupied horizontal intervals below the number line so no two labels ever overlap
  const placedBelow: Interval[] = [];

  // Priority 1: Markers rendered below the line
  for (const m of markerLayout) {
    if (m.placedBelowLine) {
      reserveInterval(m.boxCenterX, m.boxW, placedBelow, 4);
    }
  }

  // Unique jump endpoint values (dots always render; labels obey collision guard)
  const jumpEndpointSet = new Set<number>();
  for (const j of jumps) {
    jumpEndpointSet.add(roundClean(j.from));
    jumpEndpointSet.add(roundClean(j.to));
  }
  const jumpEndpoints = Array.from(jumpEndpointSet).sort((a, b) => a - b);

  // Prioritize start and final landing endpoints before intermediate endpoints
  const startVal = jumps.length > 0 ? roundClean(jumps[0].from) : null;
  const endVal =
    jumps.length > 0 ? roundClean(jumps[jumps.length - 1].to) : null;
  const prioritizedJumpEndpoints = [...jumpEndpoints].sort((a, b) => {
    const prio = (v: number) =>
      v === startVal || v === endVal ? 0 : 1;
    return prio(a) - prio(b) || a - b;
  });

  const shownJumpEndpointLabels = new Set<number>();
  for (const val of prioritizedJumpEndpoints) {
    if (isHiddenMarkerValue(val)) continue;
    // Skip if a marker already labels this exact value below the line
    if (
      markerLayout.some(
        (m) => m.placedBelowLine && Math.abs(m.value - val) < 1e-6,
      )
    ) {
      continue;
    }
    const labelText = resolveTickLabel(val);
    const w = estimateLabelWidth(labelText, 10);
    const x = clamp(toX(val), w / 2 + 4, VIEW_W - w / 2 - 4);
    if (!overlapsAny(x, w, placedBelow, 5)) {
      shownJumpEndpointLabels.add(val);
      reserveInterval(x, w, placedBelow, 4);
    }
  }

  // Priority 4 & 5: Emphasized zero first, then strided tick labels
  const shownTickIndices = new Set<number>();
  if (emphasizeZero) {
    const zeroIdx = ticks.findIndex((v) => Math.abs(v) < 1e-6);
    if (zeroIdx >= 0 && !isHiddenMarkerValue(0)) {
      const x = toX(0);
      const w = estimateLabelWidth(resolveTickLabel(0), 10.5);
      if (!overlapsAny(x, w, placedBelow, 5)) {
        shownTickIndices.add(zeroIdx);
        reserveInterval(x, w, placedBelow, 4);
      }
    }
  }

  ticks.forEach((val, idx) => {
    if (shownTickIndices.has(idx) || isHiddenMarkerValue(val)) return;
    const onStride =
      idx % labelStride === 0 ||
      (idx === ticks.length - 1 &&
        (ticks.length - 1) % labelStride >= Math.ceil(labelStride / 2));
    if (!onStride) return;
    const labelText = resolveTickLabel(val);
    const w = estimateLabelWidth(labelText, 9.5);
    const x = toX(val);
    if (!overlapsAny(x, w, placedBelow, 5)) {
      shownTickIndices.add(idx);
      reserveInterval(x, w, placedBelow, 4);
    }
  });

  // Precompute jump arc geometry with proportional arc heights and 3-tier label staggering
  const placedJumpLabelsTier0: Interval[] = [];
  const placedJumpLabelsTier1: Interval[] = [];
  const placedJumpLabelsTier2: Interval[] = [];
  const jumpLayouts = jumps.map((jump, idx) => {
    const x1 = toX(jump.from);
    const x2 = toX(jump.to);
    const y0 = lineY - 4;
    const span = Math.abs(x2 - x1);
    const diff = roundClean(jump.to - jump.from);
    const label =
      jump.label ??
      (diff >= 0 ? `+${formatNumber(diff)}` : formatNumber(diff));
    const labelW = estimateLabelWidth(label, 9.5);
    const rawCx = (x1 + x2) / 2;
    let labelX = clamp(rawCx, labelW / 2 + 6, VIEW_W - labelW / 2 - 6);

    // Scale arc peak height proportionally to pixel width so narrow jumps stay compact (never spiky)
    const peakOffset = clamp(10 + span * 0.16, 12, 28);
    const peakY = lineY - peakOffset;

    // Stagger labels vertically across tiers when narrow adjacent jumps crowd horizontally
    let labelY = Math.max(11, peakY - 5);
    let isStaggered = false;
    if (!overlapsAny(labelX, labelW, placedJumpLabelsTier0, 5)) {
      reserveInterval(labelX, labelW, placedJumpLabelsTier0, 4);
    } else {
      isStaggered = true;
      const tier1Y = Math.max(11, Math.min(peakY - 19, 25));
      if (!overlapsAny(labelX, labelW, placedJumpLabelsTier1, 5)) {
        labelY = tier1Y;
        reserveInterval(labelX, labelW, placedJumpLabelsTier1, 4);
      } else {
        // Try a small horizontal nudge in tier 1 before lifting to tier 2
        const nudgeRight = clamp(
          labelX + labelW * 0.55,
          labelW / 2 + 6,
          VIEW_W - labelW / 2 - 6,
        );
        const nudgeLeft = clamp(
          labelX - labelW * 0.55,
          labelW / 2 + 6,
          VIEW_W - labelW / 2 - 6,
        );
        if (!overlapsAny(nudgeRight, labelW, placedJumpLabelsTier1, 4)) {
          labelX = nudgeRight;
          labelY = tier1Y;
          reserveInterval(labelX, labelW, placedJumpLabelsTier1, 4);
        } else if (!overlapsAny(nudgeLeft, labelW, placedJumpLabelsTier1, 4)) {
          labelX = nudgeLeft;
          labelY = tier1Y;
          reserveInterval(labelX, labelW, placedJumpLabelsTier1, 4);
        } else {
          labelY = 11;
          reserveInterval(labelX, labelW, placedJumpLabelsTier2, 3);
        }
      }
    }

    const cx = rawCx;
    // Quadratic Bezier peak at t=0.5 is (y0 + cy) / 2 => cy = 2 * peakY - y0
    const cy = 2 * peakY - y0;

    // Tangent at t=1 is proportional to (x2 - cx, y0 - cy)
    const dx = x2 - cx;
    const dy = y0 - cy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const arrowLen = span < 18 ? 4.2 : 5.5;
    const arrowHalfW = span < 18 ? 2.2 : 2.8;

    const tipX = x2;
    const tipY = y0;
    const base1X = tipX - ux * arrowLen + px * arrowHalfW;
    const base1Y = tipY - uy * arrowLen + py * arrowHalfW;
    const base2X = tipX - ux * arrowLen - px * arrowHalfW;
    const base2Y = tipY - uy * arrowLen - py * arrowHalfW;

    return {
      idx,
      x1,
      x2,
      y0,
      cx,
      cy,
      peakY,
      label,
      labelX,
      labelY,
      showLeader: isStaggered && peakY - labelY > 9,
      arrowPoints: `${tipX},${tipY} ${base1X},${base1Y} ${base2X},${base2Y}`,
    };
  });

  // Axis endpoints with arrowheads
  const axisLeftX = 10;
  const axisRightX = VIEW_W - 10;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[320px]"
      role="img"
      aria-label={alt}
    >
      {/* Main horizontal number line */}
      <line
        x1={axisLeftX + 4}
        y1={lineY}
        x2={axisRightX - 4}
        y2={lineY}
        stroke="#111111"
        strokeWidth={1.5}
      />

      {/* Left arrowhead */}
      <polygon
        points={`${axisLeftX},${lineY} ${axisLeftX + 6},${lineY - 3.5} ${axisLeftX + 6},${lineY + 3.5}`}
        fill="#111111"
      />

      {/* Right arrowhead */}
      <polygon
        points={`${axisRightX},${lineY} ${axisRightX - 6},${lineY - 3.5} ${axisRightX - 6},${lineY + 3.5}`}
        fill="#111111"
      />

      {/* Ticks and non-overlapping tick labels */}
      {ticks.map((val, idx) => {
        const x = toX(val);
        const isZero = emphasizeZero && Math.abs(val) < 1e-6;
        const tickHalfH = isZero ? 8 : 5;
        const tickStrokeW = isZero ? 1.8 : 1.1;

        return (
          <g key={`tick-${idx}`}>
            <line
              x1={x}
              y1={lineY - tickHalfH}
              x2={x}
              y2={lineY + tickHalfH}
              stroke="#111111"
              strokeWidth={tickStrokeW}
            />
            {shownTickIndices.has(idx) && (
              <text
                x={x}
                y={lineY + 20}
                textAnchor="middle"
                fontSize={isZero ? 10.5 : 9.5}
                fontWeight={isZero ? 700 : 500}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid={isZero ? 'zero-tick-label' : 'tick-label'}
              >
                {resolveTickLabel(val)}
              </text>
            )}
          </g>
        );
      })}

      {/* Jump endpoint dots and non-overlapping landing value labels */}
      {jumpEndpoints.map((val, idx) => {
        const x = toX(val);
        const labelText = resolveTickLabel(val);
        const w = estimateLabelWidth(labelText, 10);
        const labelX = clamp(x, w / 2 + 4, VIEW_W - w / 2 - 4);
        return (
          <g key={`jump-ep-${idx}`}>
            <circle cx={x} cy={lineY} r={3} fill="#111111" />
            {shownJumpEndpointLabels.has(val) && (
              <text
                x={labelX}
                y={lineY + 20}
                textAnchor="middle"
                fontSize={10}
                fontWeight={700}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="jump-endpoint-label"
              >
                {labelText}
              </text>
            )}
          </g>
        );
      })}

      {/* Jump arcs above the number line */}
      {jumpLayouts.map((j) => (
        <g key={`jump-${j.idx}`} data-testid={`jump-arc-${j.idx}`}>
          <path
            d={`M ${j.x1} ${j.y0} Q ${j.cx} ${j.cy} ${j.x2} ${j.y0}`}
            fill="none"
            stroke="#111111"
            strokeWidth={1.35}
          />
          <polygon points={j.arrowPoints} fill="#111111" />
          {j.showLeader && (
            <line
              x1={j.cx}
              y1={j.peakY - 1.5}
              x2={j.labelX}
              y2={j.labelY + 2.5}
              stroke="#666666"
              strokeWidth={0.75}
              strokeDasharray="1.5 1.5"
            />
          )}
          <text
            x={j.labelX}
            y={j.labelY}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={600}
            fill="#111111"
            fontFamily={FONT_FAMILY}
            data-testid="jump-label"
          >
            {j.label}
          </text>
        </g>
      ))}

      {/* Markers (below line when jumps exist; above line otherwise) */}
      {markerLayout.map((m) => (
        <g key={`marker-${m.idx}`} data-testid={`number-line-marker-${m.idx}`}>
          {/* Stem from marker label to dot */}
          <line
            x1={m.mx}
            y1={m.placedBelowLine ? lineY + 4 : m.boxY + m.boxH}
            x2={m.mx}
            y2={m.placedBelowLine ? m.boxY : lineY - 4}
            stroke="#111111"
            strokeWidth={0.9}
            strokeDasharray={
              m.isHidden && !m.showAnswerReveal ? '2 2' : undefined
            }
          />

          {/* Marker dot on line */}
          <circle
            cx={m.mx}
            cy={lineY}
            r={4}
            fill={m.isHidden && !m.showAnswerReveal ? '#FFFFFF' : '#111111'}
            stroke="#111111"
            strokeWidth={1.6}
          />

          {/* Boxed label for hidden markers; clean text for standard markers */}
          {m.isHidden ? (
            <>
              <rect
                x={m.boxCenterX - m.boxW / 2}
                y={m.boxY}
                width={m.boxW}
                height={m.boxH}
                rx={3}
                ry={3}
                fill={m.showAnswerReveal ? '#F5F5F5' : '#FFFFFF'}
                stroke="#111111"
                strokeWidth={1.1}
              />
              <text
                x={m.boxCenterX}
                y={m.boxY + 11.5}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={700}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="marker-label"
              >
                {m.displayLabel}
              </text>
            </>
          ) : (
            <text
              x={m.boxCenterX}
              y={m.boxY + 12}
              textAnchor="middle"
              fontSize={10}
              fontWeight={700}
              fill="#111111"
              fontFamily={FONT_FAMILY}
              data-testid="marker-label"
            >
              {m.displayLabel}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
