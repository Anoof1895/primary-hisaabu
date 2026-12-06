import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type DoubleNumberLineVisual = Extract<
  QuestionVisual,
  { type: 'double-number-line' }
>;

export interface DoubleNumberLineSVGProps {
  visual: DoubleNumberLineVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function DoubleNumberLineSVG({
  visual,
  mode = 'question',
}: DoubleNumberLineSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hatchId = `dnl-hatch-${safeId}`;

  const ticks = visual.ticks.length > 0 ? visual.ticks : [];
  const tickCount = Math.max(2, ticks.length);

  if (visual.variant === 'percent-bar') {
    const viewW = 340;
    const padX = 18;
    const barX = padX;
    const barW = viewW - padX * 2;
    const barH = 26;
    const hasTopBracket =
      visual.shadedPercent !== undefined && visual.shadedPercent > 0;
    const topBracketH = hasTopBracket ? 24 : 8;
    const barY = topBracketH + 6;
    const pctLabelY = barY + barH + 14;
    const bottomBracketY = pctLabelY + 12;
    const hasBottomScale = Boolean(visual.bottomLabel) || ticks.some((t) => t.bottomValue);
    const viewH = hasBottomScale ? bottomBracketY + 22 : pctLabelY + 14;

    const segments = Math.max(1, tickCount - 1);
    const segW = barW / segments;
    const clampedPct = Math.max(0, Math.min(100, visual.shadedPercent ?? 0));
    const shadedW = (clampedPct / 100) * barW;

    const isBracketHidden =
      Boolean(visual.bracketHiddenInQuestion) && mode !== 'answer';
    const topBracketText = isBracketHidden
      ? '?'
      : (visual.bracketLabel ?? `${clampedPct}%`);

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMid meet"
        width="100%"
        className="block"
        style={{ maxWidth: '350px' }}
        role="img"
        aria-label={visual.alt}
        data-visual-type="double-number-line"
        data-variant="percent-bar"
        data-mode={mode}
      >
        <defs>
          <pattern
            id={hatchId}
            width={6}
            height={6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width={6} height={6} fill="#E5E7EB" />
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={6}
              stroke="#525252"
              strokeWidth={1.6}
            />
          </pattern>
        </defs>

        {/* Top shaded bracket (e.g. ? in question -> 66 kg in answer) */}
        {hasTopBracket && (
          <g data-testid="dnl-percent-bracket">
            <path
              d={`M ${fmt(barX)} ${fmt(barY - 4)} L ${fmt(barX)} ${fmt(barY - 10)} L ${fmt(barX + shadedW)} ${fmt(barY - 10)} L ${fmt(barX + shadedW)} ${fmt(barY - 4)}`}
              fill="none"
              stroke="#111111"
              strokeWidth={1.2}
            />
            {isBracketHidden ? (
              <g>
                <rect
                  x={barX + shadedW / 2 - 11}
                  y={barY - 26}
                  width={22}
                  height={14}
                  rx={2.5}
                  fill="#FFFFFF"
                  stroke="#111111"
                  strokeWidth={1}
                  strokeDasharray="2 1.5"
                />
                <text
                  x={barX + shadedW / 2}
                  y={barY - 19}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="dnl-bracket-label"
                >
                  ?
                </text>
              </g>
            ) : (
              <text
                x={barX + shadedW / 2}
                y={barY - 17}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={9.5}
                fontWeight={700}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="dnl-bracket-label"
              >
                {topBracketText}
              </text>
            )}
          </g>
        )}

        {/* Shaded percentage region */}
        {shadedW > 0 && (
          <rect
            x={barX}
            y={barY}
            width={shadedW}
            height={barH}
            fill={`url(#${hatchId})`}
            data-testid="dnl-shaded-bar"
          />
        )}

        {/* Segmented bar cells & outer border */}
        {Array.from({ length: segments }, (_, i) => (
          <rect
            key={`seg-${i}`}
            x={barX + i * segW}
            y={barY}
            width={segW}
            height={barH}
            fill="none"
            stroke="#111111"
            strokeWidth={0.9}
          />
        ))}
        <rect
          x={barX}
          y={barY}
          width={barW}
          height={barH}
          fill="none"
          stroke="#111111"
          strokeWidth={1.5}
        />

        {/* Aligned percentage & quantity ticks */}
        {ticks.map((tick, idx) => {
          const x = barX + (idx / Math.max(1, tickCount - 1)) * barW;
          const hideTop = Boolean(tick.hideTopInQuestion) && mode !== 'answer';
          const hideBot = Boolean(tick.hideBottomInQuestion) && mode !== 'answer';
          return (
            <g key={`ptick-${idx}`} data-testid="dnl-tick">
              <line
                x1={x}
                y1={barY + barH}
                x2={x}
                y2={barY + barH + 4}
                stroke="#111111"
                strokeWidth={1.1}
              />
              <text
                x={x}
                y={pctLabelY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={tickCount > 7 ? 7.4 : 8.5}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
              >
                {hideTop ? '?' : tick.topValue}
              </text>
              {tick.bottomValue && (
                <text
                  x={x}
                  y={bottomBracketY + 12}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={8.5}
                  fontWeight={tick.highlight ? 700 : 600}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                >
                  {hideBot ? '?' : tick.bottomValue}
                </text>
              )}
            </g>
          );
        })}

        {/* Total quantity bottom bracket when bottomLabel provided and ticks don't repeat all bottom values */}
        {visual.bottomLabel && !ticks.some((t) => t.bottomValue) && (
          <g data-testid="dnl-total-bracket">
            <path
              d={`M ${fmt(barX)} ${fmt(bottomBracketY - 2)} L ${fmt(barX)} ${fmt(bottomBracketY + 4)} L ${fmt(barX + barW)} ${fmt(bottomBracketY + 4)} L ${fmt(barX + barW)} ${fmt(bottomBracketY - 2)}`}
              fill="none"
              stroke="#111111"
              strokeWidth={1.15}
            />
            <text
              x={barX + barW / 2}
              y={bottomBracketY + 14}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={9.5}
              fontWeight={700}
              fill="#111111"
              fontFamily={FONT_FAMILY}
            >
              {visual.bottomLabel}
            </text>
          </g>
        )}
      </svg>
    );
  }

  // Variant: 'ratio' — Two parallel aligned number lines
  const maxLabelChars = Math.max(
    visual.topLabel.length,
    visual.bottomLabel.length,
    4,
  );
  const labelW = Math.min(92, Math.max(48, maxLabelChars * 5.6 + 10));
  const lineStartX = labelW + 10;
  const lineW = Math.max(190, Math.min(240, (tickCount - 1) * 44));
  const rightPad = 24;
  const viewW = lineStartX + lineW + rightPad;
  const viewH = 104;

  const topLineY = 34;
  const botLineY = 72;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 360)}px` }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="double-number-line"
      data-variant="ratio"
      data-mode={mode}
    >
      <defs>
        <pattern
          id={hatchId}
          width={5}
          height={5}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={5} height={5} fill="#F3F4F6" />
          <line x1={0} y1={0} x2={0} y2={5} stroke="#9CA3AF" strokeWidth={1.2} />
        </pattern>
      </defs>

      {/* Left scale titles */}
      <text
        x={labelW}
        y={topLineY}
        textAnchor="end"
        dominantBaseline="central"
        fontSize={9.2}
        fontWeight={700}
        fill="#111111"
        fontFamily={FONT_FAMILY}
        data-testid="dnl-top-label"
      >
        {visual.topLabel}
      </text>
      <text
        x={labelW}
        y={botLineY}
        textAnchor="end"
        dominantBaseline="central"
        fontSize={9.2}
        fontWeight={700}
        fill="#111111"
        fontFamily={FONT_FAMILY}
        data-testid="dnl-bottom-label"
      >
        {visual.bottomLabel}
      </text>

      {/* Top horizontal axis + arrowhead */}
      <line
        x1={lineStartX}
        y1={topLineY}
        x2={lineStartX + lineW + 12}
        y2={topLineY}
        stroke="#111111"
        strokeWidth={1.6}
      />
      <polygon
        points={`${fmt(lineStartX + lineW + 16)},${fmt(topLineY)} ${fmt(lineStartX + lineW + 9)},${fmt(topLineY - 3.2)} ${fmt(lineStartX + lineW + 9)},${fmt(topLineY + 3.2)}`}
        fill="#111111"
      />

      {/* Bottom horizontal axis + arrowhead */}
      <line
        x1={lineStartX}
        y1={botLineY}
        x2={lineStartX + lineW + 12}
        y2={botLineY}
        stroke="#111111"
        strokeWidth={1.6}
      />
      <polygon
        points={`${fmt(lineStartX + lineW + 16)},${fmt(botLineY)} ${fmt(lineStartX + lineW + 9)},${fmt(botLineY - 3.2)} ${fmt(lineStartX + lineW + 9)},${fmt(botLineY + 3.2)}`}
        fill="#111111"
      />

      {/* Vertically aligned ticks & values */}
      {ticks.map((tick, idx) => {
        const x = lineStartX + (idx / Math.max(1, tickCount - 1)) * lineW;
        const hideTop = Boolean(tick.hideTopInQuestion) && mode !== 'answer';
        const hideBot = Boolean(tick.hideBottomInQuestion) && mode !== 'answer';
        const showGuide =
          Boolean(tick.highlight) ||
          Boolean(tick.hideTopInQuestion) ||
          Boolean(tick.hideBottomInQuestion);

        return (
          <g key={`rtick-${idx}`} data-testid="dnl-tick">
            {showGuide && (
              <line
                x1={x}
                y1={topLineY + 4}
                x2={x}
                y2={botLineY - 4}
                stroke="#525252"
                strokeWidth={1}
                strokeDasharray="3 2.5"
              />
            )}

            {/* Top tick mark */}
            <line
              x1={x}
              y1={topLineY - 4}
              x2={x}
              y2={topLineY + 4}
              stroke="#111111"
              strokeWidth={1.4}
            />
            {hideTop ? (
              <g data-testid="dnl-hidden-slot">
                <rect
                  x={x - 11}
                  y={topLineY - 24}
                  width={22}
                  height={15}
                  rx={2.5}
                  fill="#FFFFFF"
                  stroke="#111111"
                  strokeWidth={1}
                  strokeDasharray="2 1.5"
                />
                <text
                  x={x}
                  y={topLineY - 16.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                >
                  ?
                </text>
              </g>
            ) : (
              <g>
                {tick.hideTopInQuestion && mode === 'answer' && (
                  <rect
                    x={x - 13}
                    y={topLineY - 24}
                    width={26}
                    height={15}
                    rx={2.5}
                    fill={`url(#${hatchId})`}
                    stroke="#111111"
                    strokeWidth={1.1}
                  />
                )}
                <text
                  x={x}
                  y={topLineY - 16.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9}
                  fontWeight={tick.hideTopInQuestion || tick.highlight ? 700 : 600}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                >
                  {tick.topValue}
                </text>
              </g>
            )}

            {/* Bottom tick mark */}
            <line
              x1={x}
              y1={botLineY - 4}
              x2={x}
              y2={botLineY + 4}
              stroke="#111111"
              strokeWidth={1.4}
            />
            {hideBot ? (
              <g data-testid="dnl-hidden-slot">
                <rect
                  x={x - 11}
                  y={botLineY + 9}
                  width={22}
                  height={15}
                  rx={2.5}
                  fill="#FFFFFF"
                  stroke="#111111"
                  strokeWidth={1}
                  strokeDasharray="2 1.5"
                />
                <text
                  x={x}
                  y={botLineY + 16.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                >
                  ?
                </text>
              </g>
            ) : (
              <g>
                {tick.hideBottomInQuestion && mode === 'answer' && (
                  <rect
                    x={x - 13}
                    y={botLineY + 9}
                    width={26}
                    height={15}
                    rx={2.5}
                    fill={`url(#${hatchId})`}
                    stroke="#111111"
                    strokeWidth={1.1}
                  />
                )}
                <text
                  x={x}
                  y={botLineY + 16.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9}
                  fontWeight={tick.hideBottomInQuestion || tick.highlight ? 700 : 600}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                >
                  {tick.bottomValue}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
