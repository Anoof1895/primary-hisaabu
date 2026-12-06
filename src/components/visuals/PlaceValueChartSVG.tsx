import type { QuestionVisual } from '../../engine/types';

export type PlaceValueChartVisual = Extract<
  QuestionVisual,
  { type: 'place-value-chart' }
>;

export interface PlaceValueChartSVGProps {
  visual: PlaceValueChartVisual;
  mode?: 'question' | 'answer' | 'interactive';
  onColumnSelect?: (index: number) => void;
}

const LABELS_BY_COLS: Record<number, readonly string[]> = {
  5: ['TTh', 'Th', 'H', 'T', 'O'],
  6: ['HTh', 'TTh', 'Th', 'H', 'T', 'O'],
  7: ['M', 'HTh', 'TTh', 'Th', 'H', 'T', 'O'],
  8: ['TM', 'M', 'HTh', 'TTh', 'Th', 'H', 'T', 'O'],
};

const MULTIPLIERS_BY_COLS: Record<number, readonly string[]> = {
  5: ['10,000', '1,000', '100', '10', '1'],
  6: ['100,000', '10,000', '1,000', '100', '10', '1'],
  7: ['1,000,000', '100,000', '10,000', '1,000', '100', '10', '1'],
  8: ['10,000,000', '1,000,000', '100,000', '10,000', '1,000', '100', '10', '1'],
};

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

export function PlaceValueChartSVG({
  visual,
  mode = 'question',
  onColumnSelect,
}: PlaceValueChartSVGProps) {
  const cols = visual.digits.length;
  const labels =
    LABELS_BY_COLS[cols] ??
    LABELS_BY_COLS[8].slice(Math.max(0, 8 - cols));
  const multipliers =
    MULTIPLIERS_BY_COLS[cols] ??
    MULTIPLIERS_BY_COLS[8].slice(Math.max(0, 8 - cols));

  const isWide = cols >= 7;
  const cellW = isWide ? 38 : 46;
  const headerFontSize = isWide ? 9.5 : 10.5;
  const digitFontSize = isWide ? 14.5 : 16;
  const maxWidthClass = isWide ? 'block max-w-[310px]' : 'block max-w-[290px]';

  const headerH = 22;
  const bodyH = 34;

  const hasValidHighlight =
    typeof visual.highlightIndex === 'number' &&
    visual.highlightIndex >= 0 &&
    visual.highlightIndex < cols;
  const showAnswerCaption = mode === 'answer' && hasValidHighlight;
  const footerH = showAnswerCaption ? 18 : 0;

  const totalW = cols * cellW + 2;
  const totalH = headerH + bodyH + footerH + 2;
  const showColumnLabels = mode === 'answer' || visual.showLabels !== false;
  const isInteractive =
    mode === 'interactive' && typeof onColumnSelect === 'function';

  let answerCaption = '';
  if (showAnswerCaption && visual.highlightIndex !== undefined) {
    const idx = visual.highlightIndex;
    const digit = visual.digits[idx];
    const multLabel =
      multipliers[idx] ?? Math.pow(10, cols - 1 - idx).toLocaleString('en-US');
    const numericValue = digit * Math.pow(10, cols - 1 - idx);
    answerCaption = `Digit ${digit} × ${multLabel} = ${numericValue.toLocaleString('en-US')}`;
  }

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className={maxWidthClass}
      role="img"
      aria-label={visual.alt}
    >
      {/* Outer chart border */}
      <rect
        x={1}
        y={1}
        width={cols * cellW}
        height={headerH + bodyH}
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth={1.25}
      />

      {visual.digits.map((digit, index) => {
        const x = 1 + index * cellW;
        const isHighlighted = visual.highlightIndex === index;

        return (
          <g
            key={index}
            onClick={isInteractive ? () => onColumnSelect(index) : undefined}
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            onKeyDown={
              isInteractive
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onColumnSelect(index);
                    }
                  }
                : undefined
            }
            style={isInteractive ? { cursor: 'pointer' } : undefined}
          >
            {/* Header cell */}
            <rect
              x={x}
              y={1}
              width={cellW}
              height={headerH}
              fill={isHighlighted ? '#E6E6E6' : '#F5F5F5'}
              stroke="#111111"
              strokeWidth={0.85}
            />
            <text
              x={x + cellW / 2}
              y={1 + headerH / 2 + 3.5}
              textAnchor="middle"
              fontSize={headerFontSize}
              fontWeight={isHighlighted ? 700 : 600}
              fill="#111111"
              fontFamily={FONT_FAMILY}
            >
              {showColumnLabels ? (labels[index] ?? '') : '?'}
            </text>

            {/* Digit cell */}
            <rect
              x={x}
              y={1 + headerH}
              width={cellW}
              height={bodyH}
              fill={isHighlighted ? '#EBEBEB' : '#FFFFFF'}
              stroke="#111111"
              strokeWidth={isHighlighted ? 1.8 : 0.85}
            />
            <text
              x={x + cellW / 2}
              y={1 + headerH + bodyH / 2 + 5.5}
              textAnchor="middle"
              fontSize={digitFontSize}
              fontWeight={isHighlighted ? 700 : 500}
              fill="#111111"
              fontFamily={FONT_FAMILY}
            >
              {digit}
            </text>
          </g>
        );
      })}

      {/* Full-width centered answer-mode multiplier caption (never clips at edge columns) */}
      {showAnswerCaption && (
        <text
          x={totalW / 2}
          y={1 + headerH + bodyH + 14}
          textAnchor="middle"
          fontSize={isWide ? 9 : 9.5}
          fontWeight={600}
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="place-value-answer-caption"
        >
          {answerCaption}
        </text>
      )}
    </svg>
  );
}
