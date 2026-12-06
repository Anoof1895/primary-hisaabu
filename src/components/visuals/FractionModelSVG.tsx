import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';
import {
  chocolateGrid,
  type FractionObjectIcon,
} from '../../engine/visualVariety';

export type FractionModelVisual = Extract<
  QuestionVisual,
  { type: 'fraction-model' }
>;

export interface FractionModelSVGProps {
  visual: FractionModelVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function sectorPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polarPoint(cx, cy, r, startDeg);
  const p2 = polarPoint(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} Z`;
}

function renderObjectGlyph(
  icon: FractionObjectIcon,
  cx: number,
  cy: number,
  shaded: boolean,
) {
  const fill = shaded ? '#333333' : '#FFFFFF';
  const stroke = '#111111';
  const detail = shaded ? '#FFFFFF' : '#555555';

  switch (icon) {
    case 'coconut':
      return (
        <g>
          <circle cx={cx} cy={cy} r={8.5} fill={fill} stroke={stroke} strokeWidth={1.3} />
          <circle cx={cx - 2.3} cy={cy - 2} r={1.1} fill={detail} />
          <circle cx={cx + 2.3} cy={cy - 2} r={1.1} fill={detail} />
          <circle cx={cx} cy={cy + 2.2} r={1.1} fill={detail} />
        </g>
      );
    case 'fish':
      return (
        <g>
          <ellipse cx={cx - 1.5} cy={cy} rx={7.5} ry={4.8} fill={fill} stroke={stroke} strokeWidth={1.25} />
          <polygon
            points={`${cx + 5.5},${cy} ${cx + 10.5},${cy - 4.2} ${cx + 10.5},${cy + 4.2}`}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.2}
            strokeLinejoin="round"
          />
          <circle cx={cx - 5.2} cy={cy - 1} r={1.1} fill={detail} />
        </g>
      );
    case 'shell':
      return (
        <g>
          <path
            d={`M ${cx - 8} ${cy + 4} Q ${cx - 9} ${cy - 7} ${cx} ${cy - 8} Q ${cx + 9} ${cy - 7} ${cx + 8} ${cy + 4} L ${cx + 3} ${cy + 7} L ${cx - 3} ${cy + 7} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.25}
            strokeLinejoin="round"
          />
          <line x1={cx} y1={cy - 7.5} x2={cx} y2={cy + 6} stroke={detail} strokeWidth={0.9} />
          <line x1={cx - 4.2} y1={cy - 5.5} x2={cx - 1.8} y2={cy + 6} stroke={detail} strokeWidth={0.9} />
          <line x1={cx + 4.2} y1={cy - 5.5} x2={cx + 1.8} y2={cy + 6} stroke={detail} strokeWidth={0.9} />
        </g>
      );
    case 'bottle':
      return (
        <g>
          <rect x={cx - 2.5} y={cy - 9} width={5} height={3.2} rx={0.8} fill={fill} stroke={stroke} strokeWidth={1.1} />
          <path
            d={`M ${cx - 2.5} ${cy - 5.8} L ${cx - 5.2} ${cy - 2.5} L ${cx - 5.2} ${cy + 8.2} Q ${cx - 5.2} ${cy + 9.2} ${cx - 4} ${cy + 9.2} L ${cx + 4} ${cy + 9.2} Q ${cx + 5.2} ${cy + 9.2} ${cx + 5.2} ${cy + 8.2} L ${cx + 5.2} ${cy - 2.5} L ${cx + 2.5} ${cy - 5.8} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.2}
            strokeLinejoin="round"
          />
          <line x1={cx - 3.6} y1={cy + 1.5} x2={cx + 3.6} y2={cy + 1.5} stroke={detail} strokeWidth={0.9} />
        </g>
      );
    case 'star':
    default: {
      const pts: string[] = [];
      for (let i = 0; i < 10; i += 1) {
        const rad = i % 2 === 0 ? 8.8 : 4;
        const p = polarPoint(cx, cy, rad, i * 36);
        pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      }
      return (
        <polygon
          points={pts.join(' ')}
          fill={fill}
          stroke={stroke}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      );
    }
  }
}

function renderCaption(
  cx: number,
  y: number,
  label: string | undefined,
  hideLabel: boolean | undefined,
  mode: 'question' | 'answer' | 'interactive',
) {
  if (!label && !hideLabel) return null;
  const hidden = Boolean(hideLabel) && mode === 'question';
  if (hidden) {
    return (
      <g>
        <rect
          x={cx - 16}
          y={y - 12}
          width={32}
          height={16}
          rx={3}
          fill="#FFFFFF"
          stroke="#111111"
          strokeWidth={1}
          strokeDasharray="2.5 2"
        />
        <text
          x={cx}
          y={y}
          textAnchor="middle"
          fontFamily={FONT_FAMILY}
          fontSize={11}
          fontWeight={700}
          fill="#111111"
        >
          ?
        </text>
      </g>
    );
  }
  return (
    <text
      x={cx}
      y={y}
      textAnchor="middle"
      fontFamily={FONT_FAMILY}
      fontSize={11.5}
      fontWeight={700}
      fill="#111111"
    >
      {label}
    </text>
  );
}

export function FractionModelSVG({
  visual,
  mode = 'question',
}: FractionModelSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const hatchId = `fm-hatch-${safeId}`;
  const dotsId = `fm-dots-${safeId}`;
  const chocoId = `fm-choco-${safeId}`;

  const den = Math.max(2, Math.min(20, Math.round(visual.denominator)));
  const shaded = Math.max(0, Math.round(visual.shaded));
  const secondShaded = Math.max(0, Math.round(visual.secondShaded ?? 0));

  const defs = (
    <defs>
      <pattern
        id={hatchId}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="6" height="6" fill="#D4D4D4" />
        <line x1="0" y1="0" x2="0" y2="6" stroke="#222222" strokeWidth="1.4" />
      </pattern>
      <pattern
        id={dotsId}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
      >
        <rect width="6" height="6" fill="#E8E8E8" />
        <circle cx="3" cy="3" r="1.35" fill="#111111" />
      </pattern>
      <pattern
        id={chocoId}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="5" height="5" fill="#BEBEBE" />
        <line x1="0" y1="0" x2="0" y2="5" stroke="#111111" strokeWidth="1.1" />
        <line x1="0" y1="0" x2="5" y2="0" stroke="#111111" strokeWidth="1.1" />
      </pattern>
    </defs>
  );

  // =========================================================================
  // STYLE 4: SET OF OBJECTS (Fractions of a Quantity)
  // =========================================================================
  if (visual.style === 'set-objects') {
    const icon: FractionObjectIcon = visual.objectIcon ?? 'coconut';
    const total = Math.max(
      den,
      Math.min(24, Math.round(visual.totalObjects ?? den * 2)),
    );
    const perGroup = total % den === 0 ? total / den : 1;
    const shadedCount =
      total % den === 0
        ? Math.min(total, shaded * perGroup)
        : Math.min(total, shaded);

    const cols = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(total * 1.4))));
    const rows = Math.ceil(total / cols);
    const cellW = 34;
    const cellH = 30;
    const padX = 18;
    const padY = 12;
    const hasLabel = Boolean(visual.label || visual.hideLabel);
    const viewW = Math.max(180, padX * 2 + cols * cellW);
    const viewH = padY * 2 + rows * cellH + (hasLabel ? 20 : 0);

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
        width="100%"
        className="block max-w-[320px]"
        role="img"
        aria-label={visual.alt}
        data-visual-type="fraction-model"
        data-model-style="set-objects"
      >
        {defs}
        <rect
          x={6}
          y={4}
          width={viewW - 12}
          height={rows * cellH + 14}
          rx={8}
          fill="#FFFFFF"
          stroke="#444444"
          strokeWidth={1.1}
          strokeDasharray="4 3"
        />
        {Array.from({ length: total }, (_, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const cx = padX + c * cellW + cellW / 2;
          const cy = padY + r * cellH + cellH / 2;
          const isShaded = idx < shadedCount;
          return (
            <g key={`obj-${idx}`}>
              {isShaded && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={12.5}
                  fill="none"
                  stroke="#111111"
                  strokeWidth={1}
                  strokeDasharray="2.5 2"
                />
              )}
              {renderObjectGlyph(icon, cx, cy, isShaded)}
            </g>
          );
        })}
        {hasLabel &&
          renderCaption(
            viewW / 2,
            viewH - 4,
            visual.label,
            visual.hideLabel,
            mode,
          )}
      </svg>
    );
  }

  // =========================================================================
  // STYLE 3: CHOCOLATE BAR (Scored Rectangular Grid)
  // =========================================================================
  if (visual.style === 'chocolate-bar') {
    const models = visual.compareWith
      ? [
          {
            den,
            shaded,
            secondShaded,
            label: visual.label,
            hideLabel: visual.hideLabel,
          },
          {
            den: Math.max(2, Math.min(20, Math.round(visual.compareWith.denominator))),
            shaded: Math.max(0, Math.round(visual.compareWith.shaded)),
            secondShaded: 0,
            label: visual.compareWith.label,
            hideLabel: visual.compareWith.hideLabel,
          },
        ]
      : [
          {
            den,
            shaded,
            secondShaded,
            label: visual.label,
            hideLabel: visual.hideLabel,
          },
        ];

    const hasLabel = models.some((m) => m.label || m.hideLabel);
    const barW = models.length > 1 ? 132 : 186;
    const barH = 66;
    const gap = 24;
    const padX = 14;
    const padY = 10;
    const viewW = padX * 2 + models.length * barW + (models.length - 1) * gap;
    const viewH = padY * 2 + barH + (hasLabel ? 22 : 0);

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
        width="100%"
        className="block max-w-[320px]"
        role="img"
        aria-label={visual.alt}
        data-visual-type="fraction-model"
        data-model-style="chocolate-bar"
      >
        {defs}
        {models.map((m, mIdx) => {
          const x0 = padX + mIdx * (barW + gap);
          const y0 = padY;
          const { rows, cols } = chocolateGrid(m.den);
          const cellW = barW / cols;
          const cellH = barH / rows;

          return (
            <g key={`choco-${mIdx}`}>
              {/* Outer scored chocolate bar border */}
              <rect
                x={x0 - 2}
                y={y0 - 2}
                width={barW + 4}
                height={barH + 4}
                rx={5}
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth={1.8}
              />
              {Array.from({ length: m.den }, (_, idx) => {
                const r = Math.floor(idx / cols);
                const c = idx % cols;
                const cx = x0 + c * cellW;
                const cy = y0 + r * cellH;
                const isFirst = idx < m.shaded;
                const isSecond =
                  !isFirst && idx < m.shaded + m.secondShaded;
                const fill = isFirst
                  ? `url(#${chocoId})`
                  : isSecond
                    ? `url(#${dotsId})`
                    : '#FFFFFF';

                return (
                  <g key={`sq-${mIdx}-${idx}`}>
                    <rect
                      x={cx}
                      y={cy}
                      width={cellW}
                      height={cellH}
                      fill={fill}
                      stroke="#111111"
                      strokeWidth={1.15}
                    />
                    {/* Inner bevel square typical of scored chocolate bars */}
                    {cellW >= 18 && cellH >= 16 && (
                      <rect
                        x={cx + 3.5}
                        y={cy + 3.5}
                        width={cellW - 7}
                        height={cellH - 7}
                        rx={1.5}
                        fill="none"
                        stroke={isFirst || isSecond ? '#111111' : '#888888'}
                        strokeWidth={0.75}
                      />
                    )}
                  </g>
                );
              })}
              {renderCaption(
                x0 + barW / 2,
                y0 + barH + 18,
                m.label,
                m.hideLabel,
                mode,
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  // =========================================================================
  // STYLES 1 & 2: PIZZA (with crust + toppings & multi-whole support) & PIE
  // =========================================================================
  const isPizza = visual.style === 'pizza';

  const renderCircle = (
    cx: number,
    cy: number,
    r: number,
    circleDen: number,
    circleShaded: number,
    circleSecond: number,
    keyPrefix: string,
  ) => {
    const innerR = isPizza ? r - 5 : r;
    const stepDeg = 360 / circleDen;

    return (
      <g key={keyPrefix}>
        {/* Outer crust ring for pizza */}
        {isPizza && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="#F4F4F4"
            stroke="#111111"
            strokeWidth={2}
          />
        )}
        <circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="#FFFFFF"
          stroke="#111111"
          strokeWidth={isPizza ? 1.1 : 1.7}
        />

        {/* Equal Sectors */}
        {Array.from({ length: circleDen }, (_, sIdx) => {
          const startDeg = sIdx * stepDeg;
          const endDeg = (sIdx + 1) * stepDeg;
          const isFirst = sIdx < circleShaded;
          const isSecond = !isFirst && sIdx < circleShaded + circleSecond;
          const fill = isFirst
            ? isPizza
              ? `url(#${hatchId})`
              : '#A8A8A8'
            : isSecond
              ? `url(#${dotsId})`
              : '#FFFFFF';

          const midDeg = startDeg + stepDeg / 2;
          const top1 = polarPoint(cx, cy, innerR * 0.56, midDeg);
          const top2 = polarPoint(cx, cy, innerR * 0.32, midDeg + stepDeg * 0.12);

          return (
            <g key={`${keyPrefix}-s-${sIdx}`}>
              <path
                d={sectorPath(cx, cy, innerR, startDeg, endDeg)}
                fill={fill}
                stroke="#111111"
                strokeWidth={1.15}
                strokeLinejoin="round"
              />
              {isPizza && (isFirst || isSecond) && (
                <>
                  <circle
                    cx={top1.x}
                    cy={top1.y}
                    r={circleDen >= 10 ? 2.1 : 3}
                    fill="#FFFFFF"
                    stroke="#111111"
                    strokeWidth={1}
                  />
                  {circleDen <= 8 && (
                    <circle
                      cx={top2.x}
                      cy={top2.y}
                      r={2}
                      fill="#222222"
                    />
                  )}
                </>
              )}
            </g>
          );
        })}

        {/* Crisp outer rim */}
        <circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="none"
          stroke="#111111"
          strokeWidth={isPizza ? 1.2 : 1.7}
        />
      </g>
    );
  };

  if (visual.compareWith) {
    const r = 42;
    const gap = 36;
    const padX = 20;
    const padY = 10;
    const hasLabel = Boolean(
      visual.label ||
        visual.hideLabel ||
        visual.compareWith.label ||
        visual.compareWith.hideLabel,
    );
    const cx1 = padX + r;
    const cx2 = padX + r * 3 + gap;
    const cy = padY + r;
    const viewW = padX * 2 + r * 4 + gap;
    const viewH = padY * 2 + r * 2 + (hasLabel ? 22 : 0);

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
        width="100%"
        className="block max-w-[320px]"
        role="img"
        aria-label={visual.alt}
        data-visual-type="fraction-model"
        data-model-style={visual.style}
      >
        {defs}
        {renderCircle(cx1, cy, r, den, shaded, secondShaded, 'cmp-1')}
        {renderCaption(cx1, cy + r + 16, visual.label, visual.hideLabel, mode)}
        {renderCircle(
          cx2,
          cy,
          r,
          Math.max(2, Math.min(20, Math.round(visual.compareWith.denominator))),
          Math.max(0, Math.round(visual.compareWith.shaded)),
          0,
          'cmp-2',
        )}
        {renderCaption(
          cx2,
          cy + r + 16,
          visual.compareWith.label,
          visual.compareWith.hideLabel,
          mode,
        )}
      </svg>
    );
  }

  // Single or multiple wholes (e.g. mixed / improper fractions when shaded + secondShaded > den)
  const totalSlices = shaded + secondShaded;
  const wholeCount = Math.min(4, Math.max(1, Math.ceil(Math.max(1, totalSlices) / den)));
  const r = wholeCount >= 3 ? 34 : 42;
  const gap = 16;
  const padX = 18;
  const padY = 10;
  const hasLabel = Boolean(visual.label || visual.hideLabel);
  const viewW = Math.max(140, padX * 2 + wholeCount * (r * 2) + (wholeCount - 1) * gap);
  const viewH = padY * 2 + r * 2 + (hasLabel ? 22 : 0);
  const startX = (viewW - (wholeCount * r * 2 + (wholeCount - 1) * gap)) / 2 + r;
  const cy = padY + r;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[320px]"
      role="img"
      aria-label={visual.alt}
      data-visual-type="fraction-model"
      data-model-style={visual.style}
    >
      {defs}
      {Array.from({ length: wholeCount }, (_, wIdx) => {
        const cx = startX + wIdx * (r * 2 + gap);
        const firstForWhole = Math.max(
          0,
          Math.min(den, shaded - wIdx * den),
        );
        const prevSecondUsed = Math.max(0, wIdx * den - shaded);
        const remainingSlots = den - firstForWhole;
        const secondForWhole = Math.max(
          0,
          Math.min(remainingSlots, secondShaded - prevSecondUsed),
        );
        return renderCircle(
          cx,
          cy,
          r,
          den,
          firstForWhole,
          secondForWhole,
          `whole-${wIdx}`,
        );
      })}
      {hasLabel &&
        renderCaption(
          viewW / 2,
          cy + r + 16,
          visual.label,
          visual.hideLabel,
          mode,
        )}
    </svg>
  );
}
