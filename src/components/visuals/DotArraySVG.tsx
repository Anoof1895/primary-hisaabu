import type { QuestionVisual } from '../../engine/types';

export type DotArrayVisual = Extract<QuestionVisual, { type: 'dot-array' }>;

export interface DotArraySVGProps {
  visual: DotArrayVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const MAX_VIEW_W = 310;
const PAD_X = 12;
const PAD_TOP = 10;
const LABEL_BAND_H = 24;
const TERM_GAP = 16;
const MIN_BLOCK_W = 22;
const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function termTotal(shape: 'square' | 'triangular', n: number): number {
  return shape === 'square' ? n * n : (n * (n + 1)) / 2;
}

export function DotArraySVG({ visual, mode = 'question' }: DotArraySVGProps) {
  const { shape, alt, hideLastLabel = false } = visual;
  const style = visual.style ?? 'dots';
  const terms = visual.terms
    .map((n) => Math.max(1, Math.floor(n)))
    .filter((n) => Number.isFinite(n));

  if (terms.length === 0) {
    return null;
  }

  const maxN = Math.max(...terms);
  const sumN = terms.reduce((sum, n) => sum + n, 0);
  const termGap = terms.length >= 5 ? 14 : TERM_GAP;
  const totalGaps = Math.max(0, terms.length - 1) * termGap;
  const availW = Math.max(80, MAX_VIEW_W - PAD_X * 2 - totalGaps);
  const maxShapeH = 74;

  let unit = Math.max(
    8.5,
    Math.min(15.5, availW / Math.max(1, sumN), maxShapeH / Math.max(1, maxN)),
  );
  // If any narrow term hits MIN_BLOCK_W, shrink unit for the remaining terms so total width stays <= MAX_VIEW_W
  const minClampedCount = terms.filter((n) => n * unit < MIN_BLOCK_W).length;
  if (minClampedCount > 0) {
    const flexSumN = terms
      .filter((n) => n * unit >= MIN_BLOCK_W)
      .reduce((sum, n) => sum + n, 0);
    if (flexSumN > 0) {
      const remainingAvailW = Math.max(
        40,
        availW - minClampedCount * MIN_BLOCK_W,
      );
      unit = Math.max(8.5, Math.min(unit, remainingAvailW / flexSumN));
    }
  }

  const dotR = Math.max(2.4, Math.min(4.6, unit * 0.31));
  const triRowStep = unit * 0.92;

  const blocks = terms.map((n) => {
    const shapeW = n * unit;
    const shapeH =
      shape === 'triangular' ? (n - 1) * triRowStep + dotR * 2 : n * unit;
    const blockW = Math.max(MIN_BLOCK_W, shapeW);
    return { n, shapeW, shapeH, blockW };
  });

  const maxTermH = Math.max(...blocks.map((b) => b.shapeH));
  const contentW =
    PAD_X * 2 +
    blocks.reduce((sum, b) => sum + b.blockW, 0) +
    totalGaps;
  const viewW = Math.ceil(Math.max(140, contentW));
  const viewH = Math.ceil(PAD_TOP + maxTermH + LABEL_BAND_H);

  const startOffsetX = (viewW - contentW) / 2 + PAD_X;
  const baselineY = PAD_TOP + maxTermH;

  let cursorX = startOffsetX;
  const placed = blocks.map((b, idx) => {
    const x = cursorX;
    cursorX += b.blockW + termGap;
    return {
      ...b,
      idx,
      x,
      centerX: x + b.blockW / 2,
      topY: baselineY - b.shapeH,
      total: termTotal(shape, b.n),
    };
  });

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, MAX_VIEW_W)}px` }}
      role="img"
      aria-label={alt}
    >
      {placed.map((term) => {
        const isLast = term.idx === placed.length - 1;
        const isHiddenSlot = hideLastLabel && isLast;
        const showQuestionMark = isHiddenSlot && mode !== 'answer';
        const labelText = showQuestionMark ? '?' : String(term.total);
        const shapeLeftX = term.centerX - term.shapeW / 2;

        return (
          <g key={`term-${term.idx}`} data-testid={`dot-array-term-${term.idx}`}>
            {shape === 'square' && style === 'grid' && (
              <g data-testid="square-grid">
                {Array.from({ length: term.n }, (_, row) =>
                  Array.from({ length: term.n }, (_, col) => (
                    <rect
                      key={`cell-${row}-${col}`}
                      x={shapeLeftX + col * unit}
                      y={term.topY + row * unit}
                      width={unit}
                      height={unit}
                      fill={(row + col) % 2 === 0 ? '#FFFFFF' : '#F5F5F5'}
                      stroke="#111111"
                      strokeWidth={1.05}
                    />
                  )),
                )}
              </g>
            )}

            {shape === 'square' && style === 'dots' && (
              <g data-testid="square-dots">
                {Array.from({ length: term.n }, (_, row) =>
                  Array.from({ length: term.n }, (_, col) => (
                    <circle
                      key={`dot-${row}-${col}`}
                      cx={shapeLeftX + col * unit + unit / 2}
                      cy={term.topY + row * unit + unit / 2}
                      r={dotR}
                      fill="#111111"
                    />
                  )),
                )}
              </g>
            )}

            {shape === 'triangular' && (
              <g data-testid="triangular-dots">
                {Array.from({ length: term.n }, (_, rowIdx) => {
                  const dotsInRow = rowIdx + 1;
                  const rowSpan = (dotsInRow - 1) * unit;
                  const rowStartX = term.centerX - rowSpan / 2;
                  const cy = term.topY + dotR + rowIdx * triRowStep;
                  return Array.from({ length: dotsInRow }, (_, colIdx) => (
                    <circle
                      key={`tri-${rowIdx}-${colIdx}`}
                      cx={rowStartX + colIdx * unit}
                      cy={cy}
                      r={dotR}
                      fill="#111111"
                    />
                  ));
                })}
              </g>
            )}

            {/* Numeric label (or '?' when hideLastLabel in question mode) */}
            {isHiddenSlot ? (
              <g>
                <rect
                  x={term.centerX - 13}
                  y={baselineY + 5}
                  width={26}
                  height={16}
                  rx={3}
                  ry={3}
                  fill={showQuestionMark ? '#FFFFFF' : '#F5F5F5'}
                  stroke="#111111"
                  strokeWidth={1.05}
                />
                <text
                  x={term.centerX}
                  y={baselineY + 16.5}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="dot-array-label"
                >
                  {labelText}
                </text>
              </g>
            ) : (
              <text
                x={term.centerX}
                y={baselineY + 16.5}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="dot-array-label"
              >
                {labelText}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
