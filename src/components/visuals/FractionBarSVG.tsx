import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type FractionBarVisual = Extract<
  QuestionVisual,
  { type: 'fraction-bar' }
>;

export interface FractionBarSVGProps {
  visual: FractionBarVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const VIEW_W = 320;
const PAD_X = 10;
const PAD_Y = 8;
const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

export function FractionBarSVG({
  visual,
  mode = 'question',
}: FractionBarSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const hatchPatternId = `fraction-bar-hatch-${safeId}`;

  const bars = visual.bars.length > 0 ? visual.bars : [];
  const hasLabels = bars.some(
    (bar) => bar.label !== undefined || bar.hideLabel,
  );
  const maxLabelChars = bars.reduce((max, bar) => {
    const len = bar.label ? bar.label.length : 1;
    return Math.max(max, len);
  }, 1);

  const labelAreaW = hasLabels
    ? Math.min(68, Math.max(30, maxLabelChars * 6.5 + 10))
    : 0;
  const barStartX = PAD_X + labelAreaW;
  const barAreaW = VIEW_W - barStartX - PAD_X;

  const hasBracket = Boolean(visual.totalBracketLabel);
  const bracketH = hasBracket ? 22 : 0;

  const barH = bars.length >= 4 ? 20 : 24;
  const rowGap = bars.length >= 4 ? 8 : 10;

  const contentH =
    bars.length > 0
      ? bars.length * barH + (bars.length - 1) * rowGap
      : barH;
  const viewH = Math.ceil(PAD_Y * 2 + bracketH + contentH);
  const barsTopY = PAD_Y + bracketH;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[320px]"
      role="img"
      aria-label={visual.alt}
    >
      <defs>
        <pattern
          id={hatchPatternId}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={6} height={6} fill="#FFFFFF" />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={6}
            stroke="#111111"
            strokeWidth={1.6}
          />
        </pattern>
      </defs>

      {/* Optional top total bracket spanning the bar width */}
      {hasBracket && visual.totalBracketLabel && (
        <g data-testid="fraction-bar-bracket">
          <text
            x={barStartX + barAreaW / 2}
            y={PAD_Y + 9}
            textAnchor="middle"
            fontSize={10}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
          >
            {visual.totalBracketLabel}
          </text>
          <path
            d={`M ${barStartX} ${barsTopY - 3} L ${barStartX} ${barsTopY - 8} L ${barStartX + barAreaW} ${barsTopY - 8} L ${barStartX + barAreaW} ${barsTopY - 3}`}
            fill="none"
            stroke="#111111"
            strokeWidth={1.1}
          />
        </g>
      )}

      {/* Fraction bar rows */}
      {bars.map((bar, rowIdx) => {
        const y = barsTopY + rowIdx * (barH + rowGap);
        const safeDen = Math.max(1, Math.floor(bar.denominator));
        const shaded = Math.max(0, Math.floor(bar.shaded));
        const secondShaded = Math.max(0, Math.floor(bar.secondShaded ?? 0));
        const totalShaded = shaded + secondShaded;
        const wholesCount = Math.max(1, Math.ceil(totalShaded / safeDen));

        const wholeGap = wholesCount > 1 ? 8 : 0;
        const wholeW = (barAreaW - (wholesCount - 1) * wholeGap) / wholesCount;
        const cellW = wholeW / safeDen;

        const isHidden = Boolean(bar.hideLabel) && mode !== 'answer';
        const showLabel = bar.label !== undefined || bar.hideLabel;
        const displayLabel = isHidden ? '?' : (bar.label ?? '');

        return (
          <g key={`bar-row-${rowIdx}`} data-testid={`fraction-bar-row-${rowIdx}`}>
            {showLabel && (
              <g>
                {isHidden && (
                  <rect
                    x={barStartX - 24}
                    y={y + barH / 2 - 8.5}
                    width={18}
                    height={17}
                    rx={2.5}
                    ry={2.5}
                    fill="#FFFFFF"
                    stroke="#111111"
                    strokeWidth={1}
                    strokeDasharray="2 1.5"
                  />
                )}
                <text
                  x={isHidden ? barStartX - 15 : barStartX - 6}
                  y={y + barH / 2 + 3.5}
                  textAnchor={isHidden ? 'middle' : 'end'}
                  fontSize={10}
                  fontWeight={isHidden ? 700 : 600}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="fraction-bar-label"
                >
                  {displayLabel}
                </text>
              </g>
            )}

            {/* Render one or more whole bars */}
            {Array.from({ length: wholesCount }, (_, wholeIdx) => {
              const wholeX = barStartX + wholeIdx * (wholeW + wholeGap);

              return (
                <g
                  key={`whole-${wholeIdx}`}
                  data-testid={`fraction-bar-whole-${rowIdx}-${wholeIdx}`}
                >
                  {Array.from({ length: safeDen }, (_, cellIdx) => {
                    const globalIdx = wholeIdx * safeDen + cellIdx;
                    let fill = '#FFFFFF';
                    let fillKind: 'shaded' | 'second-shaded' | 'unshaded' =
                      'unshaded';

                    if (globalIdx < shaded) {
                      fill = '#B8B8B8';
                      fillKind = 'shaded';
                    } else if (globalIdx < totalShaded) {
                      fill = `url(#${hatchPatternId})`;
                      fillKind = 'second-shaded';
                    }

                    const cx = wholeX + cellIdx * cellW;
                    return (
                      <rect
                        key={`cell-${cellIdx}`}
                        x={cx}
                        y={y}
                        width={cellW}
                        height={barH}
                        fill={fill}
                        stroke="#111111"
                        strokeWidth={0.85}
                        data-testid="fraction-bar-cell"
                        data-fill={fillKind}
                      />
                    );
                  })}

                  {/* Crisp outer border for each whole bar */}
                  <rect
                    x={wholeX}
                    y={y}
                    width={wholeW}
                    height={barH}
                    fill="none"
                    stroke="#111111"
                    strokeWidth={1.4}
                  />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
